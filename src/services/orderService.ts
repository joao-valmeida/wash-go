import prisma from '../prisma/client';
import { ConflictError, NotFoundError } from './errors';
import { MachineStatus, OrderStatus } from '../domain/enums';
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
      status: 'PENDENTE',
      reservedUntil,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  });

  await reserveMachine(machineId, order.id, reservedUntil);
  notifyOrderEvent(order.id, 'PENDENTE', `Order created and machine ${machineId} reserved until ${reservedUntil.toISOString()}`);

  return order;
}

export async function processPayment(orderId: string, succeeded: boolean) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) {
    throw new NotFoundError(`Order ${orderId} not found`);
  }

  if (order.status !== 'PENDENTE' && order.status !== 'CONFIRMADA') {
    throw new ConflictError(`Order ${orderId} cannot be paid from status ${order.status}`);
  }

  const nextStatus: OrderStatus = succeeded ? 'CONFIRMADA' : 'FALHA';

  await prisma.order.update({
    where: { id: orderId },
    data: {
      status: nextStatus,
      updatedAt: new Date(),
    },
  });

  notifyOrderEvent(orderId, nextStatus, `Payment ${succeeded ? 'approved' : 'failed'} for order ${orderId}`);

  return { orderId, status: nextStatus };
}

export async function startOrder(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) {
    throw new NotFoundError(`Order ${orderId} not found`);
  }

  if (order.status !== 'CONFIRMADA') {
    throw new ConflictError(`Order ${orderId} must be CONFIRMADA to start`);
  }

  const machine = await prisma.machine.findUnique({
    where: { id: order.machineId },
  });

  if (!machine) {
    throw new NotFoundError(`Machine ${order.machineId} not found`);
  }

  if (machine.status !== 'RESERVADA') {
    throw new ConflictError(`Machine ${machine.id} must be RESERVADA to start order ${orderId}`);
  }

  await prisma.order.update({
    where: { id: orderId },
    data: {
      status: 'ATIVA',
      startedAt: new Date(),
      updatedAt: new Date(),
    },
  });

  await prisma.machine.update({
    where: { id: machine.id },
    data: {
      status: 'EM_USO',
      updatedAt: new Date(),
    },
  });

  notifyOrderEvent(orderId, 'ATIVA', `Order ${orderId} started on machine ${machine.id}`);

  return order;
}

export async function completeOrder(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) {
    throw new NotFoundError(`Order ${orderId} not found`);
  }

  if (order.status !== 'ATIVA') {
    throw new ConflictError(`Order ${orderId} cannot be completed from status ${order.status}`);
  }

  await prisma.order.update({
    where: { id: orderId },
    data: {
      status: 'CONCLUIDA',
      endedAt: new Date(),
      updatedAt: new Date(),
    },
  });

  await prisma.machine.update({
    where: { id: order.machineId },
    data: {
      status: 'CONCLUIDA',
      currentOrderId: null,
      updatedAt: new Date(),
    },
  });

  notifyOrderEvent(orderId, 'CONCLUIDA', `Order ${orderId} completed and machine ${order.machineId} set to CONCLUIDA`);

  return order;
}

export async function expireOrder(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) {
    throw new NotFoundError(`Order ${orderId} not found`);
  }

  if (order.status !== 'PENDENTE' && order.status !== 'CONFIRMADA') {
    throw new ConflictError(`Order ${orderId} cannot expire from status ${order.status}`);
  }

  await prisma.order.update({
    where: { id: orderId },
    data: {
      status: 'EXPIRADA',
      updatedAt: new Date(),
    },
  });

  await prisma.machine.update({
    where: { id: order.machineId },
    data: {
      status: 'DISPONIVEL',
      currentOrderId: null,
      updatedAt: new Date(),
    },
  });

  notifyOrderEvent(orderId, 'EXPIRADA', `Order ${orderId} expired and machine ${order.machineId} released`);

  return order;
}
