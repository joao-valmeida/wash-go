import prisma from '../prisma/client';
import { ConflictError, NotFoundError } from './errors';
import { MachineStatus } from '../domain/enums';
import { notifyMachineTransition } from './notificationService';
import { emitMachineStatusChanged } from './eventEmitter';

const machineTransitions: Record<MachineStatus, MachineStatus[]> = {
  DISPONIVEL: ['RESERVADA', 'MANUTENCAO'],
  RESERVADA: ['EM_USO', 'DISPONIVEL', 'MANUTENCAO'],
  EM_USO: ['CONCLUIDA', 'MANUTENCAO'],
  CONCLUIDA: ['DISPONIVEL', 'MANUTENCAO'],
  MANUTENCAO: ['DISPONIVEL'],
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

  if (currentStatus === 'MANUTENCAO' && nextStatus !== 'DISPONIVEL') {
    throw new ConflictError('Machine in MANUTENCAO can only transition to DISPONIVEL');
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

  if (machine.status !== 'DISPONIVEL' && machine.status !== 'RESERVADA') {
    throw new ConflictError(
      `Machine ${machineId} cannot be reserved from status ${machine.status}`,
    );
  }

  if (machine.status === 'RESERVADA' && machine.currentOrderId !== orderId) {
    throw new ConflictError(`Machine ${machineId} is already reserved by another order`);
  }

  const result = await prisma.machine.updateMany({
    where: {
      id: machineId,
      status: 'DISPONIVEL',
    },
    data: {
      status: 'RESERVADA',
      currentOrderId: orderId,
      updatedAt: new Date(),
    },
  });

  if (result.count === 0 && machine.status === 'DISPONIVEL') {
    throw new ConflictError(`Machine ${machineId} could not be reserved due to concurrent update`);
  }

  notifyMachineTransition(machineId, machine.status as MachineStatus, 'RESERVADA');
  emitMachineStatusChanged({
    machineId,
    fromStatus: machine.status as MachineStatus,
    toStatus: 'RESERVADA',
    timestamp: new Date().toISOString(),
  });

  return getMachineById(machineId);
}

export async function releaseMachineIfExpired(machineId: string) {
  const machine = await getMachineById(machineId);

  if (machine.status !== 'RESERVADA' || !machine.currentOrderId) {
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
      data: { status: 'EXPIRADA', updatedAt: new Date() },
    });

    const updatedMachine = await prisma.machine.update({
      where: { id: machineId },
      data: {
        status: 'DISPONIVEL',
        currentOrderId: null,
        updatedAt: new Date(),
      },
    });

    notifyMachineTransition(machineId, 'RESERVADA', 'DISPONIVEL');
    emitMachineStatusChanged({
      machineId,
      fromStatus: 'RESERVADA',
      toStatus: 'DISPONIVEL',
      timestamp: new Date().toISOString(),
    });

    return updatedMachine;
  }

  return machine;
}
