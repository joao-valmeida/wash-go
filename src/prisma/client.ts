import path from 'node:path';

process.env.PRISMA_CLIENT_ENGINE_TYPE = process.env.PRISMA_CLIENT_ENGINE_TYPE || 'binary';
process.env.PRISMA_CLI_QUERY_ENGINE_TYPE = process.env.PRISMA_CLI_QUERY_ENGINE_TYPE || 'binary';
process.env.PRISMA_QUERY_ENGINE_BINARY = process.env.PRISMA_QUERY_ENGINE_BINARY || '';
process.env.PRISMA_QUERY_ENGINE_LIBRARY = process.env.PRISMA_QUERY_ENGINE_LIBRARY || '';

import { PrismaClient } from '@prisma/client';

const isTest = process.env.VITEST === 'true' || process.env.NODE_ENV === 'test';
const defaultDatabaseUrl = isTest
  ? `file:${path.resolve(process.cwd(), 'prisma/test.db').split(path.sep).join('/')}`
  : 'file:./dev.db';
const databaseUrl = process.env.DATABASE_URL || defaultDatabaseUrl;

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: databaseUrl,
    },
  },
});

export default prisma;
