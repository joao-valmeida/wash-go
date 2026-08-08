import { Request, Response, NextFunction } from 'express';
import prisma from '../prisma/client';
import { z } from 'zod';
import * as machineService from '../services/machineService';
import * as orderService from '../services/orderService';
import { MachineStatus, MachineType } from '../domain/enums';

const createMachineSchema = z.object({
  type: z.nativeEnum(MachineType),
  label: z.string().min(1),
  model: z.string().optional(),
  location: z.string().optional(),
});

const updateMachineSchema = z.object({
  status: z.nativeEnum(MachineStatus).optional(),
  label: z.string().optional(),
  model: z.string().optional(),
  location: z.string().optional(),
  notes: z.string().optional(),
});

export async function listMachines(req: Request, res: Response, next: NextFunction) {
  try {
    const query = z.object({
      status: z.nativeEnum(MachineStatus).optional(),
      type: z.nativeEnum(MachineType).optional(),
      location: z.string().optional(),
    }).parse(req.query);

    const machines = await prisma.machine.findMany({
      where: {
        status: query.status,
        type: query.type,
        location: query.location,
      },
    });

    return res.status(200).json(machines);
  } catch (error) {
    next(error);
  }
}

export async function createMachine(req: Request, res: Response, next: NextFunction) {
  try {
    const payload = createMachineSchema.parse(req.body);

    const machine = await prisma.machine.create({
      data: {
        type: payload.type,
        label: payload.label,
        model: payload.model,
        location: payload.location,
        status: 'AVAILABLE',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    return res.status(201).json(machine);
  } catch (error) {
    next(error);
  }
}

export async function getMachine(req: Request, res: Response, next: NextFunction) {
  try {
    const params = z.object({ id: z.string().uuid() }).parse(req.params);

    const machine = await prisma.machine.findUnique({
      where: { id: params.id },
    });

    if (!machine) {
      return res.status(404).json({ code: 404, message: 'Machine not found' });
    }

    return res.status(200).json(machine);
  } catch (error) {
    next(error);
  }
}

export async function updateMachine(req: Request, res: Response, next: NextFunction) {
  try {
    const params = z.object({ id: z.string().uuid() }).parse(req.params);
    const payload = updateMachineSchema.parse(req.body);

    if (payload.status) {
      const machine = await machineService.changeMachineStatus(params.id, payload.status);
      return res.status(200).json(machine);
    }

    const machine = await prisma.machine.update({
      where: { id: params.id },
      data: {
        label: payload.label,
        model: payload.model,
        location: payload.location,
        notes: payload.notes,
        updatedAt: new Date(),
      },
    });

    return res.status(200).json(machine);
  } catch (error) {
    next(error);
  }
}

export async function deleteMachine(req: Request, res: Response, next: NextFunction) {
  try {
    const params = z.object({ id: z.string().uuid() }).parse(req.params);

    const activeOrders = await prisma.order.count({
      where: {
        machineId: params.id,
        status: { in: ['PENDING', 'CONFIRMED', 'ACTIVE'] },
      },
    });

    if (activeOrders > 0) {
      return res.status(409).json({ code: 409, message: 'Machine has active or future orders' });
    }

    await prisma.machine.delete({ where: { id: params.id } });
    return res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function executeMachineCommand(req: Request, res: Response, next: NextFunction) {
  try {
    const params = z.object({ id: z.string().uuid() }).parse(req.params);
    const payload = z.object({
      action: z.enum(['start', 'simulate_complete', 'reset']),
      orderId: z.string().uuid().optional(),
      force: z.boolean().optional(),
    }).parse(req.body);

    if (payload.action === 'start') {
      if (!payload.orderId) {
        return res.status(400).json({ code: 400, message: 'orderId is required to start the machine' });
      }
      await orderService.startOrder(payload.orderId, params.id);
      return res.status(200).json({ ok: true, message: 'Machine started' });
    }

    if (payload.action === 'simulate_complete') {
      await machineService.changeMachineStatus(params.id, 'COMPLETED');
      return res.status(200).json({ ok: true, message: 'Machine completed' });
    }

    if (payload.action === 'reset') {
      await machineService.changeMachineStatus(params.id, 'AVAILABLE');
      return res.status(200).json({ ok: true, message: 'Machine reset to AVAILABLE' });
    }

    return res.status(400).json({ code: 400, message: 'Invalid action' });
  } catch (error) {
    next(error);
  }
}
