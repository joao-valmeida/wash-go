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

  it('processes payment successfully and transitions a reserved machine to EM_USO', async () => {
    const machineResponse = await request(app).post('/machines').send({
      type: 'WASHER',
      label: 'Payment Test Washer',
    });

    expect(machineResponse.status).toBe(201);
    const machineId = machineResponse.body.id;

    const orderResponse = await request(app).post('/orders').send({
      userId: '11111111-1111-1111-1111-111111111111',
      machineId,
      cycleName: 'Eco',
      cycleDuration: 1800,
      price: 12.5,
    });

    expect(orderResponse.status).toBe(201);
    const orderId = orderResponse.body.id;

    const paymentResponse = await request(app).post(`/orders/${orderId}/pay`).send({
      method: 'card',
      simulateOutcome: 'paid',
    });

    expect(paymentResponse.status).toBe(200);
    expect(paymentResponse.body).toEqual(
      expect.objectContaining({ orderId, status: 'CONFIRMADA' }),
    );

    const commandResponse = await request(app)
      .post(`/machines/${machineId}/commands`)
      .send({ action: 'start', orderId });

    expect(commandResponse.status).toBe(200);

    const machineStatusResponse = await request(app).get(`/machines/${machineId}`);
    expect(machineStatusResponse.status).toBe(200);
    expect(machineStatusResponse.body.status).toBe('EM_USO');
  });

  it('returns 402 when payment is failed', async () => {
    const machineResponse = await request(app).post('/machines').send({
      type: 'WASHER',
      label: 'Failed Payment Washer',
    });

    expect(machineResponse.status).toBe(201);
    const machineId = machineResponse.body.id;

    const orderResponse = await request(app).post('/orders').send({
      userId: '11111111-1111-1111-1111-111111111111',
      machineId,
      cycleName: 'Eco',
      cycleDuration: 1800,
      price: 12.5,
    });

    expect(orderResponse.status).toBe(201);
    const orderId = orderResponse.body.id;

    const paymentResponse = await request(app).post(`/orders/${orderId}/pay`).send({
      method: 'card',
      simulateOutcome: 'failed',
    });

    expect(paymentResponse.status).toBe(402);
    expect(paymentResponse.body).toHaveProperty('code', 402);
    expect(paymentResponse.body).toHaveProperty('message');
  });
});
