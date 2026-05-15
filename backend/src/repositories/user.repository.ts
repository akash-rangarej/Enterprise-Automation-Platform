import type { Prisma, RoleName } from "@prisma/client";
import { prisma } from "../config/prisma.js";

const authUserInclude = {
  roles: {
    include: {
      role: {
        include: {
          permissions: {
            include: {
              permission: true
            }
          }
        }
      }
    }
  }
} satisfies Prisma.UserInclude;

type AuthUserWithRelations = Prisma.UserGetPayload<{ include: typeof authUserInclude }>;

export const userRepository = {
  findAuthUserByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      include: authUserInclude
    });
  },

  findAuthUserById(id: string) {
    return prisma.user.findUnique({
      where: { id },
      include: authUserInclude
    });
  },

  toAuthContext(user: AuthUserWithRelations | null) {
    if (!user) return null;

    const roles = user.roles.map((item) => item.role.name);
    const permissions = [
      ...new Set(
        user.roles.flatMap((item) =>
          item.role.permissions.map((rolePermission) => rolePermission.permission.key)
        )
      )
    ];

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      roles: roles as RoleName[],
      permissions
    };
  }
};
