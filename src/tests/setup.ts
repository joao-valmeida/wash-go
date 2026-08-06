import { beforeAll, afterAll } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

// Ensure DATABASE_URL points to test DB (Prisma will use its default engine settings)

const dbPath = path.resolve(__dirname, '../../prisma/test.db');
process.env.DATABASE_URL = `file:${dbPath}`;

const prisma = new PrismaClient();

beforeAll(async () => {
  if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
  }
  execSync('npx prisma db push --force-reset', { stdio: 'ignore' });
  await prisma.$connect();
});

afterAll(async () => {
  await prisma.$disconnect();
  if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
  }
});