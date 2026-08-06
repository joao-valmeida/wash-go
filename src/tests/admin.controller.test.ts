import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import app from '../app';
import prisma from '../prisma/client';

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Admin controller', () => {
  it('returns overview counts for admin user', async () => {
    const loginResponse = await request(app).post('/auth/login').send({
      email: 'admin@washgo.com',
      password: 'admin123',
    });

    expect(loginResponse.status).toBe(200);
    expect(loginResponse.body).toHaveProperty('token');
    const token = loginResponse.body.token;

    const response = await request(app)
      .get('/admin/overview')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(
      expect.objectContaining({
        machinesByStatus: expect.any(Object),
        activeOrders: expect.any(Number),
        totalMachines: expect.any(Number),
      }),
    );

    expect(Object.values(response.body.machinesByStatus)).toEqual(
      expect.arrayContaining([expect.any(Number)]),
    );
  });
});
