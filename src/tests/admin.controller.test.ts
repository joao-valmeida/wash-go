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

  it('rejects maintenance while the machine is in use', async () => {
    const loginResponse = await request(app).post('/auth/login').send({
      email: 'admin@washgo.com',
      password: 'admin123',
    });

    const token = loginResponse.body.token;

    const machineResponse = await request(app).post('/machines').send({
      type: 'WASHER',
      label: 'Maintenance Test Washer',
    });

    const machineId = machineResponse.body.id;

    const orderResponse = await request(app).post('/orders').send({
      userId: '11111111-1111-1111-1111-111111111111',
      machineId,
      cycleName: 'Eco',
      cycleDuration: 1800,
      price: 12.5,
    });

    await request(app).post(`/orders/${orderResponse.body.id}/pay`).send({
      method: 'card',
      simulateOutcome: 'paid',
    });

    const startResponse = await request(app)
      .post(`/machines/${machineId}/commands`)
      .send({ action: 'start', orderId: orderResponse.body.id });

    expect(startResponse.status).toBe(200);

    const maintenanceResponse = await request(app)
      .post(`/admin/machines/${machineId}/maintenance`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'Need inspection' });

    expect(maintenanceResponse.status).toBe(409);
    expect(maintenanceResponse.body).toEqual(
      expect.objectContaining({ code: 409, message: expect.any(String) }),
    );
  });
});
