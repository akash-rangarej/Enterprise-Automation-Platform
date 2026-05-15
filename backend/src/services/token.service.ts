import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import type { RoleName } from "@prisma/client";
import { env } from "../config/env.js";

export type AccessTokenPayload = {
  sub: string;
  email: string;
  roles: RoleName[];
  permissions: string[];
  jti: string;
  type: "access";
  exp?: number;
};

export type RefreshTokenPayload = {
  sub: string;
  familyId: string;
  jti: string;
  type: "refresh";
};

const refreshTtlSeconds = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60;

export const tokenService = {
  createAccessToken(input: Omit<AccessTokenPayload, "jti" | "type">) {
    const jti = crypto.randomUUID();
    const token = jwt.sign(
      { ...input, jti, type: "access" satisfies AccessTokenPayload["type"] },
      env.JWT_ACCESS_SECRET,
      { expiresIn: env.ACCESS_TOKEN_TTL_SECONDS }
    );

    return { token, jti, expiresInSeconds: env.ACCESS_TOKEN_TTL_SECONDS };
  },

  createRefreshToken(userId: string, familyId: string = crypto.randomUUID()) {
    const jti = crypto.randomUUID();
    const token = jwt.sign(
      { sub: userId, familyId, jti, type: "refresh" satisfies RefreshTokenPayload["type"] },
      env.JWT_REFRESH_SECRET,
      { expiresIn: refreshTtlSeconds }
    );

    return { token, jti, familyId, expiresInSeconds: refreshTtlSeconds };
  },

  verifyAccessToken(token: string) {
    return jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
  },

  verifyRefreshToken(token: string) {
    return jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshTokenPayload;
  },

  hashToken(token: string) {
    return crypto.createHash("sha256").update(token).digest("hex");
  },

  refreshExpiresAt() {
    return new Date(Date.now() + refreshTtlSeconds * 1000);
  }
};
