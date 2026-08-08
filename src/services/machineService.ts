import prisma from '../prisma/client';
import { ConflictError, NotFoundError } from './errors';
import { MachineStatus } from '../domain/enums';
import { notifyMachineTransition } from './notificationService';
import { emitMachineStatusChanged } from './eventEmitter';

const machineTransitions: Record<MachineStatus, MachineStatus[]> = {
  AVAILABLE: ['RESERVED', 'MAINTENANCE'],
  RESERVED: ['IN_USE', 'AVAILABLE', 'MAINTENANCE'],
  IN_USE: ['COMPLETED'],
  COMPLETED: ['AVAILABLE'],
  MAINTENANCE: ['AVAILABLE'],
};

export async function getMachineById(machineId: string) {
  const machine = await prisma.machine.findUnique({
    where: { id: machineId },
  });

  if (!machine) {
    throw new NotFoundError(`Machine ${machineId} not found`);
  }

  return machine;
}

export function validateMachineTransition(
  currentStatus: MachineStatus,
  nextStatus: MachineStatus,
) {
  if (currentStatus === nextStatus) {
    return;
  }

  const allowed = machineTransitions[currentStatus] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new ConflictError(
      `Invalid status transition from ${currentStatus} to ${nextStatus}`,
    );
  }

  if (currentStatus === 'IN_USE' && nextStatus === 'MAINTENANCE') {
    throw new ConflictError('Cannot set MAINTENANCE while machine is IN_USE');
  }

  if (currentStatus === 'MAINTENANCE' && nextStatus !== 'AVAILABLE') {
    throw new ConflictError('Machine in MAINTENANCE can only transition to AVAILABLE');
  }
}

export async function changeMachineStatus(
  machineId: string,
  nextStatus: MachineStatus,
) {
  const machine = await getMachineById(machineId);

  validateMachineTransition(machine.status as MachineStatus, nextStatus);

  const updated = await prisma.machine.update({
    where: { id: machineId },
    data: {
      status: nextStatus,
      currentOrderId: nextStatus === 'AVAILABLE' || nextStatus === 'COMPLETED' ? null : machine.currentOrderId,
      updatedAt: new Date(),
    },
  });

  notifyMachineTransition(machineId, machine.status as MachineStatus, nextStatus);
  emitMachineStatusChanged({
    machineId,
    fromStatus: machine.status as MachineStatus,
    toStatus: nextStatus,
    timestamp: new Date().toISOString(),
  });

  return updated;
}

export async function reserveMachine(
  machineId: string,
  orderId: string,
  reservedUntil: Date,
) {
  const machine = await getMachineById(machineId);

  if (machine.status !== 'AVAILABLE' && machine.status !== 'RESERVED') {
    throw new ConflictError(
      `Machine ${machineId} cannot be reserved from status ${machine.status}`,
    );
  }

  if (machine.status === 'RESERVED' && machine.currentOrderId !== orderId) {
    throw new ConflictError(`Machine ${machineId} is already reserved by another order`);
  }

  const result = await prisma.machine.updateMany({
    where: {
      id: machineId,
      status: 'AVAILABLE',
    },
    data: {
      status: 'RESERVED',
      currentOrderId: orderId,
      updatedAt: new Date(),
    },
  });

  if (result.count === 0 && machine.status === 'AVAILABLE') {
    throw new ConflictError(`Machine ${machineId} could not be reserved due to concurrent update`);
  }

  notifyMachineTransition(machineId, machine.status as MachineStatus, 'RESERVED');
  emitMachineStatusChanged({
    machineId,
    fromStatus: machine.status as MachineStatus,
    toStatus: 'RESERVED',
    timestamp: new Date().toISOString(),
  });

  return getMachineById(machineId);
}

export async function startMachineForOrder(machineId: string, orderId: string) {
  const machine = await getMachineById(machineId);

  if (machine.status !== 'RESERVED') {
    throw new ConflictError(`Machine ${machineId} must be RESERVED to start order ${orderId}`);
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) {
    throw new NotFoundError(`Order ${orderId} not found`);
  }

  if (order.machineId !== machineId) {
    throw new ConflictError(`Order ${orderId} does not belong to machine ${machineId}`);
  }

  if (order.status !== 'CONFIRMED') {
    throw new ConflictError(`Order ${orderId} must be CONFIRMED to start`);
  }

  if (machine.currentOrderId !== order.id) {
    throw new ConflictError(`Machine ${machineId} is not linked to order ${orderId}`);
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
      where: { id: machineId },
      data: {
        status: 'IN_USE',
        updatedAt: new Date(),
      },
    });
  });

  notifyMachineTransition(machineId, 'RESERVED', 'IN_USE');
  emitMachineStatusChanged({
    machineId,
    fromStatus: 'RESERVED',
    toStatus: 'IN_USE',
    timestamp: new Date().toISOString(),
  });

  return getMachineById(machineId);
}

export async function releaseMachineIfExpired(machineId: string) {
  const machine = await getMachineById(machineId);

  if (machine.status !== 'RESERVED' || !machine.currentOrderId) {
    return machine;
  }

  const order = await prisma.order.findUnique({
    where: { id: machine.currentOrderId },
  });

  if (!order) {
    throw new NotFoundError(`Order ${machine.currentOrderId} not found`);
  }

  if (order.reservedUntil && order.reservedUntil < new Date()) {
    await prisma.order.update({
      where: { id: order.id },
      data: { status: 'EXPIRED', updatedAt: new Date() },
    });

    const updatedMachine = await prisma.machine.update({
      where: { id: machineId },
      data: {
        status: 'AVAILABLE',
        currentOrderId: null,
        updatedAt: new Date(),
      },
    });

    notifyMachineTransition(machineId, 'RESERVED', 'AVAILABLE');
    emitMachineStatusChanged({
      machineId,
      fromStatus: 'RESERVED',
      toStatus: 'AVAILABLE',
      timestamp: new Date().toISOString(),
    });

    return updatedMachine;
  }

  return machine;
}
