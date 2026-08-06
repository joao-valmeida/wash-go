import path from 'node:path';

import { PrismaClient } from '@prisma/client';

const isTest = process.env.VITEST === 'true' || process.env.NODE_ENV === 'test';
const defaultDatabaseUrl = isTest
  ? `file:${path.resolve(process.cwd(), 'prisma/test.db').split(path.sep).join('/')}`
  : 'file:./dev.db';
const databaseUrl = process.env.DATABASE_URL || defaultDatabaseUrl;

const prisma = new PrismaClient();

export default prisma;
