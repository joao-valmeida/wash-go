import path from 'node:path';
import { defineConfig } from 'vitest/config';

const testDatabasePath = path.resolve(process.cwd(), 'prisma/test.db').split(path.sep).join('/');
const testDatabaseUrl = `file:${testDatabasePath}`;
process.env.DATABASE_URL = process.env.DATABASE_URL || testDatabaseUrl;
process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.VITEST = process.env.VITEST || 'true';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    setupFiles: ['./src/tests/setup.ts'],
    hookTimeout: 30000,
    fileParallelism: false,
    maxWorkers: 1,
    pool: 'threads',
    env: {
      DATABASE_URL: testDatabaseUrl,
      NODE_ENV: 'test',
      VITEST: 'true',
      PRISMA_CLIENT_ENGINE_TYPE: 'binary',
      PRISMA_CLI_QUERY_ENGINE_TYPE: 'binary',
    },
    sequence: {
      concurrent: false,
    },
  },
});
