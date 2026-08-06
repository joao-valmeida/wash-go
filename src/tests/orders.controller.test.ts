import request from 'supertest';
import { afterAll, describe, it, expect } from 'vitest';
import app from '../app';
import prisma from '../prisma/client';

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Orders controller', () => {
  it('creates an order and returns 201', async () => {
    const machine = await prisma.machine.create({
      data: {
        type: 'WASHER',
        label: 'Integration Washer',
        status: 'DISPONIVEL',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    const payload = {
      userId: '11111111-1111-1111-1111-111111111111',
      machineId: machine.id,
      cycleName: 'Eco',
      cycleDuration: 1800,
      price: 12.5,
    };

    const response = await request(app).post('/orders').send(payload);

    expect(response.status).toBe(201);
    expect(response.body).toHaveProperty('id');
    expect(response.body.status).toBe('PENDENTE');
  });

  it('returns 400 for invalid order payload', async () => {
    const response = await request(app).post('/orders').send({});
    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('message');
  });
});
