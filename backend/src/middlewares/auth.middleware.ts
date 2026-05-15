import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../utils/http-error.js";
import { tokenService } from "../services/token.service.js";
import { redisTokenService } from "../services/redis-token.service.js";
import { userRepository } from "../repositories/user.repository.js";

export async function authMiddleware(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : null;

    if (!token) {
      throw new HttpError(401, "Missing access token");
    }

    const payload = tokenService.verifyAccessToken(token);

    if (payload.type !== "access") {
      throw new HttpError(401, "Invalid token type");
    }

    // Redis blacklist check makes logout immediate even though JWTs are stateless by design.
    const isBlacklisted = await redisTokenService.isAccessTokenBlacklisted(payload.jti);
    if (isBlacklisted) {
      throw new HttpError(401, "Access token has been revoked");
    }

    let session = await redisTokenService.getCachedUserSession<{
      id: string;
      email: string;
      roles: typeof payload.roles;
      permissions: string[];
    }>(payload.sub);

    if (!session) {
      const user = await userRepository.findAuthUserById(payload.sub);
      if (!user || !user.isActive) {
        throw new HttpError(401, "User is inactive or no longer exists");
      }

      const authContext = userRepository.toAuthContext(user);
      if (!authContext) {
        throw new HttpError(401, "User context could not be loaded");
      }

      session = {
        id: authContext.id,
        email: authContext.email,
        roles: authContext.roles,
        permissions: authContext.permissions
      };

      await redisTokenService.cacheUserSession(
        session.id,
        session,
        Math.min(300, payload.exp ? payload.exp - Math.floor(Date.now() / 1000) : 300)
      );
    }

    req.user = {
      ...session,
      tokenJti: payload.jti
    };

    next();
  } catch (error) {
    next(error);
  }
}
