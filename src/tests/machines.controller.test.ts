import request from 'supertest';
import { afterAll, describe, it, expect } from 'vitest';
import app from '../app';
import prisma from '../prisma/client';

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Machines controller', () => {
  it('creates a machine and returns 201', async () => {
    const response = await request(app).post('/machines').send({
      type: 'WASHER',
      label: 'Integration Washer',
    });

    expect(response.status).toBe(201);
    expect(response.body).toHaveProperty('id');
    expect(response.body.status).toBe('DISPONIVEL');
  });

  it('returns 400 for invalid machine payload', async () => {
    const response = await request(app).post('/machines').send({});
    expect(response.status).toBe(400);
  });

  it('returns 404 for machine not found', async () => {
    const response = await request(app).get('/machines/00000000-0000-0000-0000-000000000000');
    expect(response.status).toBe(404);
  });
});
