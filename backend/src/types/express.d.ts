import type { RoleName } from "@prisma/client";

declare global {
  namespace Express {
    interface UserContext {
      id: string;
      email: string;
      roles: RoleName[];
      permissions: string[];
      tokenJti: string;
    }

    interface Request {
      user?: UserContext;
    }
  }
}

export {};
