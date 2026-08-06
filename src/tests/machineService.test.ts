import { afterAll, describe, it, expect } from 'vitest';
import { getMachineById, validateMachineTransition, reserveMachine, releaseMachineIfExpired } from '../services/machineService';
import prisma from '../prisma/client';

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Machine service', () => {
  it('allows valid state transitions', () => {
    expect(() => validateMachineTransition('DISPONIVEL', 'RESERVADA')).not.toThrow();
    expect(() => validateMachineTransition('RESERVADA', 'EM_USO')).not.toThrow();
    expect(() => validateMachineTransition('EM_USO', 'CONCLUIDA')).not.toThrow();
    expect(() => validateMachineTransition('CONCLUIDA', 'DISPONIVEL')).not.toThrow();
  });

  it('rejects invalid state transitions', () => {
    expect(() => validateMachineTransition('DISPONIVEL', 'EM_USO')).toThrow();
    expect(() => validateMachineTransition('EM_USO', 'RESERVADA')).toThrow();
    expect(() => validateMachineTransition('MANUTENCAO', 'EM_USO')).toThrow();
  });

  it('reserves a machine and prevents double booking', async () => {
    const machine = await prisma.machine.create({
      data: {
        type: 'WASHER',
        label: 'Test Washer',
        status: 'DISPONIVEL',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    const order = await prisma.order.create({
      data: {
        userId: 'user-1',
        machineId: machine.id,
        cycleName: 'Regular',
        cycleDuration: 1800,
        price: 10.0,
        status: 'PENDENTE',
        reservedUntil: new Date(Date.now() + 600000),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    const reserved = await reserveMachine(machine.id, order.id, order.reservedUntil!);
    expect(reserved.status).toBe('RESERVADA');
    expect(reserved.currentOrderId).toBe(order.id);

    await expect(reserveMachine(machine.id, 'other-order', new Date(Date.now() + 600000))).rejects.toThrow();
  });

  it('expires a reserved machine after reservedUntil', async () => {
    const machine = await prisma.machine.create({
      data: {
        type: 'DRYER',
        label: 'Test Dryer',
        status: 'RESERVADA',
        currentOrderId: 'order-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    await prisma.order.create({
      data: {
        id: 'order-1',
        userId: 'user-2',
        machineId: machine.id,
        cycleName: 'Fast',
        cycleDuration: 1200,
        price: 8.0,
        status: 'PENDENTE',
        reservedUntil: new Date(Date.now() - 1000),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    const released = await releaseMachineIfExpired(machine.id);
    expect(released.status).toBe('DISPONIVEL');
    expect(released.currentOrderId).toBeNull();

    const expiredOrder = await prisma.order.findUnique({ where: { id: 'order-1' } });
    expect(expiredOrder?.status).toBe('EXPIRADA');
  });
});
