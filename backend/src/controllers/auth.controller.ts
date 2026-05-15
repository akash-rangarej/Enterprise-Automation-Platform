import type { Request, Response } from "express";
import { RoleName } from "@prisma/client";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { HttpError } from "../utils/http-error.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { tokenService } from "../services/token.service.js";
import { redisTokenService } from "../services/redis-token.service.js";
import { auditService } from "../services/audit.service.js";
import { userRepository } from "../repositories/user.repository.js";

const refreshCookieName = "refreshToken";

function setRefreshCookie(res: Response, token: string) {
  res.cookie(refreshCookieName, token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "strict",
    domain: env.COOKIE_DOMAIN === "localhost" ? undefined : env.COOKIE_DOMAIN,
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    path: "/api/auth/refresh"
  });
}

function clearRefreshCookie(res: Response) {
  res.clearCookie(refreshCookieName, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "strict",
    domain: env.COOKIE_DOMAIN === "localhost" ? undefined : env.COOKIE_DOMAIN,
    path: "/api/auth/refresh"
  });
}

async function issueTokenPair(userId: string, familyId?: string) {
  const user = await userRepository.findAuthUserById(userId);
  const authContext = userRepository.toAuthContext(user);

  if (!authContext || !user?.isActive) {
    throw new HttpError(401, "User is inactive or no longer exists");
  }

  const access = tokenService.createAccessToken({
    sub: authContext.id,
    email: authContext.email,
    roles: authContext.roles,
    permissions: authContext.permissions
  });
  const refresh = tokenService.createRefreshToken(authContext.id, familyId);

  await redisTokenService.cacheUserSession(
    authContext.id,
    {
      id: authContext.id,
      email: authContext.email,
      roles: authContext.roles,
      permissions: authContext.permissions
    },
    env.ACCESS_TOKEN_TTL_SECONDS
  );

  return { access, refresh, user: authContext };
}

export const authController = {
  async register(req: Request, res: Response) {
    const defaultRole = await prisma.role.findUnique({ where: { name: RoleName.User } });
    if (!defaultRole) {
      throw new HttpError(500, "Default User role is missing. Run the database seed.");
    }

    const existingUser = await prisma.user.findUnique({ where: { email: req.body.email } });
    if (existingUser) {
      throw new HttpError(409, "Email is already registered");
    }

    const user = await prisma.user.create({
      data: {
        email: req.body.email,
        firstName: req.body.firstName,
        lastName: req.body.lastName,
        passwordHash: await hashPassword(req.body.password),
        roles: {
          create: {
            roleId: defaultRole.id
          }
        }
      }
    });

    await auditService.write({
      userId: user.id,
      action: "REGISTER",
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    return res.status(201).json({ message: "Registration successful" });
  },

  async login(req: Request, res: Response) {
    const user = await userRepository.findAuthUserByEmail(req.body.email);
    if (!user || !user.isActive) {
      throw new HttpError(401, "Invalid email or password");
    }

    const isPasswordValid = await verifyPassword(req.body.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new HttpError(401, "Invalid email or password");
    }

    const tokenPair = await issueTokenPair(user.id);
    const refreshRecord = await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: tokenService.hashToken(tokenPair.refresh.token),
        familyId: tokenPair.refresh.familyId,
        expiresAt: tokenService.refreshExpiresAt()
      }
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() }
    });

    setRefreshCookie(res, tokenPair.refresh.token);

    await auditService.write({
      userId: user.id,
      action: "LOGIN",
      metadata: { refreshTokenId: refreshRecord.id },
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    return res.json({
      accessToken: tokenPair.access.token,
      expiresInSeconds: tokenPair.access.expiresInSeconds,
      user: tokenPair.user
    });
  },

  async refresh(req: Request, res: Response) {
    const refreshToken = req.cookies?.[refreshCookieName];
    if (!refreshToken) {
      throw new HttpError(401, "Missing refresh token");
    }

    const payload = tokenService.verifyRefreshToken(refreshToken);
    if (payload.type !== "refresh") {
      throw new HttpError(401, "Invalid token type");
    }

    const tokenHash = tokenService.hashToken(refreshToken);
    const storedToken = await prisma.refreshToken.findUnique({ where: { tokenHash } });

    if (!storedToken || storedToken.revokedAt || storedToken.expiresAt <= new Date()) {
      await prisma.refreshToken.updateMany({
        where: { familyId: payload.familyId, revokedAt: null },
        data: { revokedAt: new Date() }
      });
      await redisTokenService.clearUserSession(payload.sub);
      clearRefreshCookie(res);
      throw new HttpError(401, "Refresh token is invalid or expired");
    }

    // Token rotation: every refresh request invalidates the old refresh token and stores a new one.
    // If an old token is reused later, the whole family can be revoked as a replay protection measure.
    const tokenPair = await issueTokenPair(payload.sub, payload.familyId);
    const newRefresh = await prisma.refreshToken.create({
      data: {
        userId: payload.sub,
        tokenHash: tokenService.hashToken(tokenPair.refresh.token),
        familyId: payload.familyId,
        expiresAt: tokenService.refreshExpiresAt()
      }
    });

    await prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: {
        revokedAt: new Date(),
        replacedById: newRefresh.id
      }
    });

    setRefreshCookie(res, tokenPair.refresh.token);

    await auditService.write({
      userId: payload.sub,
      action: "REFRESH_TOKEN_ROTATED",
      metadata: {
        oldRefreshTokenId: storedToken.id,
        newRefreshTokenId: newRefresh.id
      },
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    return res.json({
      accessToken: tokenPair.access.token,
      expiresInSeconds: tokenPair.access.expiresInSeconds,
      user: tokenPair.user
    });
  },

  async logout(req: Request, res: Response) {
    const refreshToken = req.cookies?.[refreshCookieName];

    if (refreshToken) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: tokenService.hashToken(refreshToken), revokedAt: null },
        data: { revokedAt: new Date() }
      });
    }

    if (req.user) {
      await redisTokenService.blacklistAccessToken(req.user.tokenJti, env.ACCESS_TOKEN_TTL_SECONDS);
      await redisTokenService.clearUserSession(req.user.id);

      await auditService.write({
        userId: req.user.id,
        action: "LOGOUT",
        ipAddress: req.ip,
        userAgent: req.get("user-agent")
      });
    }

    clearRefreshCookie(res);
    return res.status(204).send();
  },

  me(req: Request, res: Response) {
    return res.json({ user: req.user });
  }
};
