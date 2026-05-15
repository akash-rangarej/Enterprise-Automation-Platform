import type { RoleName } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../utils/http-error.js";

export function requireRoles(...allowedRoles: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new HttpError(401, "Authentication required"));
    }

    const hasRole = req.user.roles.some((role) => allowedRoles.includes(role));
    if (!hasRole) {
      return next(new HttpError(403, "You do not have permission to access this resource"));
    }

    return next();
  };
}

export function requirePermissions(...allowedPermissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new HttpError(401, "Authentication required"));
    }

    const hasPermission = allowedPermissions.every((permission) =>
      req.user!.permissions.includes(permission)
    );

    if (!hasPermission) {
      return next(new HttpError(403, "Missing required permission"));
    }

    return next();
  };
}
