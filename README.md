# ClientFlow

Multi-tenant SaaS application with an independent React + TypeScript + Vite frontend and Node.js + Express + TypeScript + Prisma backend.

## Prerequisites

- **Node.js** `v24+` and **npm**
- **XAMPP MySQL** (for database connectivity and migrations)

## Project Structure

```
clientflow/
├── client/        # React + TypeScript + Vite frontend
├── server/        # Express + TypeScript + Prisma backend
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

Build for production:

```bash
cd client
npm run build
```

### 2. Backend (`server/`)

```bash
cd server
npm install
```

Copy `server/.env.example` to `server/.env` and configure your XAMPP MySQL `DATABASE_URL` and `PORT`, then start the development server:

```bash
cd server
npm run dev
```

Build and run in production:

```bash
cd server
npm run build
npm start
```

Health check endpoint: `GET http://localhost:5000/health`
