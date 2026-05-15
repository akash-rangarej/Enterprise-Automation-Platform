import bcrypt from "bcrypt";
import { PrismaClient, RoleName } from "@prisma/client";

const prisma = new PrismaClient();

const permissions = [
  ["users:read", "View users"],
  ["users:write", "Create and update users"],
  ["automation:read", "View automation workflows"],
  ["automation:write", "Create and update automation workflows"],
  ["audit:read", "View audit logs"]
] as const;

async function main() {
  const createdPermissions = await Promise.all(
    permissions.map(([key, description]) =>
      prisma.permission.upsert({
        where: { key },
        update: { description },
        create: { key, description }
      })
    )
  );

  const roleMatrix: Record<RoleName, string[]> = {
    Admin: createdPermissions.map((permission) => permission.id),
    Manager: createdPermissions
      .filter((permission) => permission.key !== "users:write")
      .map((permission) => permission.id),
    User: createdPermissions
      .filter((permission) => permission.key === "automation:read")
      .map((permission) => permission.id)
  };

  for (const roleName of Object.values(RoleName)) {
    const role = await prisma.role.upsert({
      where: { name: roleName },
      update: { description: `${roleName} role` },
      create: { name: roleName, description: `${roleName} role` }
    });

    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: roleMatrix[roleName].map((permissionId) => ({
        roleId: role.id,
        permissionId
      }))
    });
  }

  const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: "Admin" } });
  const passwordHash = await bcrypt.hash("Admin@12345", 12);

  const admin = await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: {
      email: "admin@example.com",
      firstName: "System",
      lastName: "Admin",
      passwordHash
    }
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: admin.id, roleId: adminRole.id } },
    update: {},
    create: { userId: admin.id, roleId: adminRole.id }
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
