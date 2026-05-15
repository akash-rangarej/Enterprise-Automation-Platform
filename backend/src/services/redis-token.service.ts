import { redis } from "../config/redis.js";

const keys = {
  accessBlacklist: (jti: string) => `auth:blacklist:access:${jti}`,
  userSession: (userId: string) => `auth:session:user:${userId}`
};

export const redisTokenService = {
  async blacklistAccessToken(jti: string, ttlSeconds: number) {
    // Logout cannot delete an already-issued JWT, so we cache its jti until it naturally expires.
    await redis.set(keys.accessBlacklist(jti), "revoked", "EX", ttlSeconds);
  },

  async isAccessTokenBlacklisted(jti: string) {
    return (await redis.exists(keys.accessBlacklist(jti))) === 1;
  },

  async cacheUserSession(userId: string, payload: unknown, ttlSeconds: number) {
    // This session cache keeps common user auth data close to the API and reduces repeated DB reads.
    await redis.set(keys.userSession(userId), JSON.stringify(payload), "EX", ttlSeconds);
  },

  async getCachedUserSession<T>(userId: string) {
    const raw = await redis.get(keys.userSession(userId));
    return raw ? (JSON.parse(raw) as T) : null;
  },

  async clearUserSession(userId: string) {
    await redis.del(keys.userSession(userId));
  }
};
