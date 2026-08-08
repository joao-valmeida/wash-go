import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import prisma from '../prisma/client';
import * as machineService from '../services/machineService';

const machineStatuses = ['AVAILABLE', 'RESERVED', 'IN_USE', 'COMPLETED', 'MAINTENANCE'] as const;

export async function getOverview(req: Request, res: Response, next: NextFunction) {
  try {
    const counts = await Promise.all(
      machineStatuses.map((status) => prisma.machine.count({ where: { status } })),
    );

    const machinesByStatus = Object.fromEntries(
      machineStatuses.map((status, index) => [status, counts[index]]),
    );

    const activeOrders = await prisma.order.count({
      where: {
        status: { in: ['PENDING', 'CONFIRMED', 'ACTIVE'] },
      },
    });

    const completedOrders = await prisma.order.findMany({
      where: { status: 'COMPLETED' },
      select: { cycleDuration: true },
    });

    const avgUseSeconds = completedOrders.length > 0
      ? Math.round(completedOrders.reduce((sum, order) => sum + order.cycleDuration, 0) / completedOrders.length)
      : 0;

    return res.status(200).json({
      machinesByStatus,
      activeOrders,
      totalMachines: counts.reduce((sum, value) => sum + value, 0),
      inUse: counts[2],
      reserved: counts[1],
      maintenance: counts[4],
      avgUseSeconds,
    });
  } catch (error) {
    next(error);
  }
}

export async function getMachineHistory(req: Request, res: Response, next: NextFunction) {
  try {
    const params = z.object({ id: z.string().uuid() }).parse(req.params);
    const machine = await prisma.machine.findUnique({ where: { id: params.id } });

    if (!machine) {
      return res.status(404).json({ code: 404, message: 'Machine not found' });
    }

    return res.status(200).json({ machineId: params.id, events: [] });
  } catch (error) {
    next(error);
  }
}

export async function openMaintenance(req: Request, res: Response, next: NextFunction) {
  try {
    const params = z.object({ id: z.string().uuid() }).parse(req.params);
    const payload = z.object({
      reason: z.string().min(1),
      notes: z.string().optional(),
    }).parse(req.body);

    const machine = await prisma.machine.findUnique({ where: { id: params.id } });
    if (!machine) {
      return res.status(404).json({ code: 404, message: 'Machine not found' });
    }

    if (machine.status === 'IN_USE') {
      return res.status(409).json({ code: 409, message: 'Cannot set MAINTENANCE while machine is IN_USE' });
    }

    const updated = await machineService.changeMachineStatus(params.id, 'MAINTENANCE');
    await prisma.machine.update({
      where: { id: params.id },
      data: {
        notes: payload.notes ?? payload.reason,
        updatedAt: new Date(),
      },
    });

    return res.status(200).json(updated);
  } catch (error) {
    next(error);
  }
}
