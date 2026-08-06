import { beforeAll, afterAll, beforeEach } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const dbPath = path.resolve(process.cwd(), 'prisma/test.db');
const dbRelativePath = path.relative(process.cwd(), dbPath).split(path.sep).join('/');
const databaseUrl = `file:${dbRelativePath}`;

process.env.DATABASE_URL = databaseUrl;
process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.VITEST = process.env.VITEST || 'true';
process.env.PRISMA_CLIENT_ENGINE_TYPE = process.env.PRISMA_CLIENT_ENGINE_TYPE || 'binary';
process.env.PRISMA_CLI_QUERY_ENGINE_TYPE = process.env.PRISMA_CLI_QUERY_ENGINE_TYPE || 'binary';

const { PrismaClient } = require('@prisma/client');

beforeAll(async () => {
  const tempFiles = fs.readdirSync(path.resolve(process.cwd(), 'node_modules', '.prisma', 'client'))
    .filter((name) => name.endsWith('.tmp'))
    .map((name) => path.resolve(process.cwd(), 'node_modules', '.prisma', 'client', name));

  for (const tempFile of tempFiles) {
    try {
      fs.unlinkSync(tempFile);
    } catch {
      // Ignore files locked by other processes.
    }
  }

  if (!fs.existsSync(dbPath)) {
    const prismaCli = process.platform === 'win32'
      ? path.resolve(process.cwd(), 'node_modules', '.bin', 'prisma.cmd')
      : path.resolve(process.cwd(), 'node_modules', '.bin', 'prisma');
    const prismaArgs = ['db', 'push', '--schema=prisma/schema.prisma'];

    if (process.platform === 'win32') {
      execFileSync('cmd.exe', ['/c', prismaCli, ...prismaArgs], {
        stdio: 'inherit',
        env: { ...process.env, DATABASE_URL: databaseUrl },
      });
    } else {
      execFileSync(prismaCli, prismaArgs, {
        stdio: 'inherit',
        env: { ...process.env, DATABASE_URL: databaseUrl },
      });
    }
  }

  await prisma.$connect();
});

afterAll(async () => {
  await prisma.$disconnect();
  if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
  }
});

beforeEach(async () => {
  await prisma.order.deleteMany();
  await prisma.machine.deleteMany();
});
