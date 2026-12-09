import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../generated/prisma/client.js';

function parseDatabaseUrl(databaseUrl: string | undefined) {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is not set.');
  }

  let parsed: URL;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL is malformed and could not be parsed.');
  }

  const database = parsed.pathname.replace(/^\//, '');
  if (!parsed.hostname || !database) {
    throw new Error('DATABASE_URL must include a valid host and database name.');
  }

  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 3306,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database,
  };
}

const adapter = new PrismaMariaDb(parseDatabaseUrl(process.env.DATABASE_URL));

export const prisma = new PrismaClient({ adapter });
