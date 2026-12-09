# ClientFlow

Multi-tenant SaaS application with an independent React + TypeScript + Vite frontend and Node.js + Express + TypeScript + Prisma backend.

## Prerequisites

- **Node.js** (`v24+`) and **npm**
- **XAMPP MySQL** running locally
- An empty MySQL database named `clientflow` created before running database operations

## Project Structure

```
clientflow/
├── client/        # React + TypeScript + Vite frontend
├── server/        # Express + TypeScript + Prisma backend
├── AGENTS.md
├── .gitignore
└── README.md
```

## Getting Started

### 1. Frontend (`client/`)

```bash
cd client
npm install
npm run dev
```

Lint and build for production:

```bash
cd client
npm run lint
npm run build
```

### 2. Backend (`server/`)

```bash
cd server
npm install
npx prisma generate
```

Copy `server/.env.example` to `server/.env` and configure your XAMPP MySQL `DATABASE_URL` and `PORT`, then start the development server:

```bash
cd server
npm run dev
```

> **Note:** Run `npx prisma generate` from `server/` after installing dependencies and whenever `server/prisma/schema.prisma` changes.

Build and run in production:

```bash
cd server
npm run build
npm start
```

Health check endpoint: `GET http://localhost:5000/health`
