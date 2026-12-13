# ClientFlow Agent Instructions

## Architecture

- `client/`: React + TypeScript + Vite
- `server/`: Node.js + Express 5 + TypeScript + Prisma 7 + `@prisma/adapter-mariadb` + MySQL
- Independent package management: `client/` and `server/` each have their own `package.json` and `node_modules/`. Do **not** add a root `package.json`, npm workspaces, or shared `node_modules/`.
- Express 5 error handling: Do **not** wrap async route handlers in `asyncHandler`; Express 5 natively forwards rejected promises to the centralized error-handling middleware.

## Commands

### Frontend (`client/`)
- `npm install` — install frontend dependencies
- `npm run dev` — start Vite development server
- `npm run lint` — run `oxlint`
- `npm run build` — typecheck (`tsc -b`) and build production bundle (`vite build`)
- `npm run preview` — preview production build locally

### Backend (`server/`)
- `npm install` — install backend dependencies
- `npx prisma validate` — validate `prisma/schema.prisma`
- `npx prisma generate` — generate Prisma Client into `src/generated/prisma`
- `npm run dev` — start Express dev server (`tsx watch src/index.ts`)
- `npm run build` — compile TypeScript (`tsc`) to `dist/`
- `npm start` — run compiled server (`node dist/index.js`)

## Security

- ClientFlow is a multi-tenant SaaS application; **tenant isolation is mandatory**.
- Always derive tenant access from authenticated server-side context.
- Never trust client-supplied tenant IDs as proof of authorization.
- Enforce authorization and tenant scoping in backend services and all database queries.
- Prevent any cross-tenant data access.

## MVP Boundaries

Follow the approved project scope. Do not introduce billing, notifications, WebSockets, file attachments, microservices, or other out-of-scope features without explicit approval.

## Agent Expectations

- Inspect existing code before editing.
- Propose a plan before making substantial changes.
- Avoid unnecessary dependencies and abstractions.
- Preserve the independent `client/` and `server/` directory structure.
- Run relevant tests, validation, and builds after changes.
- Report all changed files and actual verification results.
