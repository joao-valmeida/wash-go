import prisma from '../prisma/client';
import { ConflictError, NotFoundError } from './errors';
import { OrderStatus } from '../domain/enums';
import { reserveMachine } from './machineService';
import { notifyOrderEvent } from './notificationService';

export async function createOrder(
  userId: string,
  machineId: string,
  cycleName: string,
  cycleDuration: number,
  price: number,
  reservedUntil: Date,
) {
  if (reservedUntil <= new Date()) {
    throw new ConflictError('reservedUntil must be in the future');
  }

  const order = await prisma.order.create({
    data: {
      userId,
      machineId,
      cycleName,
      cycleDuration,
      price,
      status: 'PENDING',
      reservedUntil,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  });

  await reserveMachine(machineId, order.id, reservedUntil);
  notifyOrderEvent(order.id, 'PENDING', `Order created and machine ${machineId} reserved until ${reservedUntil.toISOString()}`);

  return order;
}

export async function processPayment(orderId: string, succeeded: boolean) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) {
    throw new NotFoundError(`Order ${orderId} not found`);
  }

  if (order.status !== 'PENDING' && order.status !== 'CONFIRMED') {
    throw new ConflictError(`Order ${orderId} cannot be paid from status ${order.status}`);
  }

  const nextStatus: OrderStatus = succeeded ? 'CONFIRMED' : 'FAILED';

  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: {
        status: nextStatus,
        updatedAt: new Date(),
      },
    });

    if (!succeeded) {
      await tx.machine.update({
        where: { id: order.machineId },
        data: {
          status: 'AVAILABLE',
          currentOrderId: null,
          updatedAt: new Date(),
        },
      });
    }
  });

  notifyOrderEvent(orderId, nextStatus, `Payment ${succeeded ? 'approved' : 'failed'} for order ${orderId}`);

  return { orderId, status: nextStatus };
}

export async function startOrder(orderId: string, machineId?: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) {
    throw new NotFoundError(`Order ${orderId} not found`);
  }

  if (machineId && order.machineId !== machineId) {
    throw new ConflictError(`Order ${orderId} does not belong to machine ${machineId}`);
  }

  if (order.status !== 'CONFIRMED') {
    throw new ConflictError(`Order ${orderId} must be CONFIRMED to start`);
  }

  const machine = await prisma.machine.findUnique({
    where: { id: order.machineId },
  });

  if (!machine) {
    throw new NotFoundError(`Machine ${order.machineId} not found`);
  }

  if (machine.status !== 'RESERVED') {
    throw new ConflictError(`Machine ${machine.id} must be RESERVED to start order ${orderId}`);
  }

  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: {
        status: 'ACTIVE',
        startedAt: new Date(),
        updatedAt: new Date(),
      },
    });

    await tx.machine.update({
      where: { id: machine.id },
      data: {
        status: 'IN_USE',
        updatedAt: new Date(),
      },
    });
  });

  notifyOrderEvent(orderId, 'ACTIVE', `Order ${orderId} started on machine ${machine.id}`);

  return order;
}

export async function completeOrder(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) {
    throw new NotFoundError(`Order ${orderId} not found`);
  }

  if (order.status !== 'ACTIVE') {
    throw new ConflictError(`Order ${orderId} cannot be completed from status ${order.status}`);
  }

  await prisma.order.update({
    where: { id: orderId },
    data: {
      status: 'COMPLETED',
      endedAt: new Date(),
      updatedAt: new Date(),
    },
  });

  await prisma.machine.update({
    where: { id: order.machineId },
    data: {
      status: 'COMPLETED',
      currentOrderId: null,
      updatedAt: new Date(),
    },
  });

  notifyOrderEvent(orderId, 'COMPLETED', `Order ${orderId} completed and machine ${order.machineId} set to COMPLETED`);

  return order;
}

export async function expireOrder(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) {
    throw new NotFoundError(`Order ${orderId} not found`);
  }

  if (order.status !== 'PENDING' && order.status !== 'CONFIRMED') {
    throw new ConflictError(`Order ${orderId} cannot expire from status ${order.status}`);
  }

  await prisma.order.update({
    where: { id: orderId },
    data: {
      status: 'EXPIRED',
      updatedAt: new Date(),
    },
  });

  await prisma.machine.update({
    where: { id: order.machineId },
    data: {
      status: 'AVAILABLE',
      currentOrderId: null,
      updatedAt: new Date(),
    },
  });

  notifyOrderEvent(orderId, 'EXPIRED', `Order ${orderId} expired and machine ${order.machineId} released`);

  return order;
}
