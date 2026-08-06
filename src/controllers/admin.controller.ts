import { Request, Response, NextFunction } from 'express';
import prisma from '../prisma/client';

const machineStatuses = ['DISPONIVEL', 'RESERVADA', 'EM_USO', 'CONCLUIDA', 'MANUTENCAO'] as const;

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
        status: { in: ['PENDENTE', 'CONFIRMADA', 'ATIVA'] },
      },
    });

    return res.status(200).json({
      machinesByStatus,
      activeOrders,
      totalMachines: counts.reduce((sum, value) => sum + value, 0),
    });
  } catch (error) {
    next(error);
  }
}
