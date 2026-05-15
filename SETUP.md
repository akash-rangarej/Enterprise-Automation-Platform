# Setup And Run Guide

## Prerequisites

Install these first:

- Node.js 20 LTS, 22 LTS, or 24+
- Docker Desktop
- npm

## 1. Start PostgreSQL And Redis

From the project root:

```bash
docker compose up -d
```

This starts:

- PostgreSQL on `localhost:5432`
- Redis on `localhost:6379`

## 2. Create Environment Files

Copy the backend env example:

```bash
cp backend/.env.example backend/.env
```

Copy the frontend env example:

```bash
cp frontend/.env.example frontend/.env
```

On Windows PowerShell, use:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Open `backend/.env` and replace the JWT secrets with long random strings.

## 3. Install Dependencies

```bash
npm install
```

## 4. Generate Prisma Client

```bash
npm run prisma:generate -w backend
```

## 5. Run Database Migration

```bash
npm run prisma:migrate -w backend
```

When Prisma asks for a migration name, use:

```text
init
```

## 6. Seed Roles, Permissions, And Admin User

```bash
npm run prisma:seed -w backend
```

Seed login:

```text
Email: admin@example.com
Password: Admin@12345
```

## 7. Run Backend And Frontend

Run both apps together:

```bash
npm run dev
```

Or run them separately:

```bash
npm run dev -w backend
npm run dev -w frontend
```

Open the app:

```text
http://localhost:5173
```

Backend health check:

```text
http://localhost:5000/health
```

## Useful Commands

Build everything:

```bash
npm run build
```

Run backend lint:

```bash
npm run lint -w backend
```

Run frontend lint:

```bash
npm run lint -w frontend
```

Open Prisma Studio:

```bash
npx prisma studio --schema backend/prisma/schema.prisma
```

## Common Issues

If PostgreSQL connection fails, check that Docker is running and `docker compose up -d` completed successfully.

If login fails after setup, confirm that `npm run prisma:seed -w backend` ran successfully.

If refresh requests fail in the browser, check that the frontend URL in `backend/.env` matches `CLIENT_URL=http://localhost:5173`.
