# Enterprise Automation PERN Project

This repository is a complete PERN stack starter for an enterprise automation platform. It uses PostgreSQL, Express.js, React, Node.js, TypeScript, Prisma, Redis, JWT authentication, refresh token rotation, and role-based access control.

## Directory Structure

```text
enterprise-automation-pern/
  backend/
    prisma/
      schema.prisma
      seed.ts
    src/
      config/
      controllers/
      middlewares/
      repositories/
      routes/
      services/
      types/
      utils/
      validators/
      app.ts
      server.ts
  frontend/
    src/
      components/
      context/
      lib/
      pages/
      types/
      App.tsx
      main.tsx
  docker-compose.yml
  package.json
  SETUP.md
```

## What This Project Teaches

The backend is built with Express and TypeScript. Express handles HTTP routes, TypeScript gives safer code, Prisma talks to PostgreSQL, and Redis stores fast temporary auth data like blacklisted access token IDs and cached sessions.

The frontend is built with React, TypeScript, Vite, and Tailwind CSS. React renders the UI, Vite runs the local development server, Tailwind provides utility classes, and Axios handles API calls.

## Database Design

The main Prisma models are:

- `User`: stores login identity, password hash, profile fields, active status, and login timestamps.
- `Role`: stores role names: `Admin`, `Manager`, and `User`.
- `Permission`: stores granular abilities like `users:read` or `audit:read`.
- `UserRole`: joins users to roles.
- `RolePermission`: joins roles to permissions.
- `RefreshToken`: stores hashed refresh tokens for rotation and logout.
- `AuditLog`: records important security actions like login, logout, registration, and token rotation.

Passwords are never stored directly. The backend stores only a bcrypt hash.

## Authentication Flow

1. A user logs in with email and password.
2. The server checks the bcrypt password hash.
3. The server creates a short-lived access token and a long-lived refresh token.
4. The access token is returned to the frontend.
5. The refresh token is stored in an HTTP-only cookie, so browser JavaScript cannot read it.
6. The frontend sends the access token in the `Authorization` header.
7. If the access token expires, the Axios interceptor calls `/api/auth/refresh`.
8. The backend verifies the refresh token, revokes the old refresh token, creates a new refresh token, and returns a new access token.

This is called refresh token rotation. It reduces damage if an old refresh token is stolen, because the old token becomes invalid after one use.

## Redis Usage

Redis is used for two auth tasks:

- Access token blacklist: during logout, the server stores the access token `jti` in Redis until the token naturally expires. This makes logout effective immediately.
- Session cache: user roles and permissions are cached briefly so the API does not need to query PostgreSQL on every protected request.

## RBAC

The backend has two middleware helpers:

- `authMiddleware`: verifies JWT access tokens, checks Redis blacklist, loads user context, and attaches `req.user`.
- `requireRoles`: allows a route only if the current user has one of the required roles.

Example:

```ts
userRouter.get("/", authMiddleware, requireRoles("Admin", "Manager"), handler);
```

The frontend has `ProtectedRoute`, which blocks pages from users who are not logged in or do not have the required role.

## Important Files

- `backend/prisma/schema.prisma`: database schema.
- `backend/src/middlewares/auth.middleware.ts`: access token validation.
- `backend/src/middlewares/role.middleware.ts`: RBAC middleware.
- `backend/src/services/redis-token.service.ts`: Redis token blacklist and session cache.
- `backend/src/controllers/auth.controller.ts`: register, login, refresh, logout, and current user logic.
- `frontend/src/lib/api.ts`: Axios interceptor with automatic refresh handling.
- `frontend/src/components/ProtectedRoute.tsx`: role-aware route protection.

## Default Seed User

After running the seed command, you can log in with:

```text
Email: admin@example.com
Password: Admin@12345
```

Use this account only for local development.
