import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import * as orderService from '../services/orderService';
import prisma from '../prisma/client';
import { MachineType, MachineStatus, OrderStatus } from '../domain/enums';

const uuidLike = z.string().regex(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/);
const createOrderSchema = z.object({
  userId: z.union([z.string().uuid(), uuidLike]),
  machineId: z.union([z.string().uuid(), uuidLike]),
  cycleName: z.string().min(1),
  cycleDuration: z.number().int().positive(),
  price: z.number().positive(),
  reservedUntil: z.string().datetime().optional(),
});

const paymentSchema = z.object({
  method: z.enum(['card', 'wallet', 'boleto']),
  simulateOutcome: z.enum(['paid', 'failed']).optional(),
});

export async function listOrders(req: Request, res: Response, next: NextFunction) {
  try {
    const query = z.object({
      userId: z.string().uuid().optional(),
    }).parse(req.query);

    const filters = query.userId ? { userId: query.userId } : undefined;
    const orders = await prisma.order.findMany({ where: filters });
    return res.status(200).json(orders);
  } catch (error) {
    next(error);
  }
}

export async function createOrder(req: Request, res: Response, next: NextFunction) {
  try {
    
    const payload = createOrderSchema.parse(req.body);
    const reservedUntil = payload.reservedUntil ? new Date(payload.reservedUntil) : new Date(Date.now() + 10 * 60 * 1000);

    const order = await orderService.createOrder(
      payload.userId,
      payload.machineId,
      payload.cycleName,
      payload.cycleDuration,
      payload.price,
      reservedUntil,
    );

    return res.status(201).json(order);
  } catch (error) {
    next(error);
  }
}

export async function getOrder(req: Request, res: Response, next: NextFunction) {
  try {
    const params = z.object({ id: z.string().uuid() }).parse(req.params);

    const order = await prisma.order.findUnique({
      where: { id: params.id },
    });

    if (!order) {
      return res.status(404).json({ code: 404, message: 'Order not found' });
    }

    return res.status(200).json(order);
  } catch (error) {
    next(error);
  }
}

export async function cancelOrder(req: Request, res: Response, next: NextFunction) {
  try {
    const params = z.object({ id: z.string().uuid() }).parse(req.params);

    const order = await prisma.order.findUnique({ where: { id: params.id } });
    if (!order) {
      return res.status(404).json({ code: 404, message: 'Order not found' });
    }

    if (order.status === 'ATIVA') {
      return res.status(409).json({ code: 409, message: 'Cannot cancel an active order' });
    }

    const updated = await prisma.order.update({
      where: { id: params.id },
      data: { status: 'CANCELADA', updatedAt: new Date() },
    });

    await prisma.machine.update({
      where: { id: updated.machineId },
      data: {
        status: 'DISPONIVEL',
        currentOrderId: null,
        updatedAt: new Date(),
      },
    });

    return res.status(200).json(updated);
  } catch (error) {
    next(error);
  }
}

export async function payOrder(req: Request, res: Response, next: NextFunction) {
  try {
    const params = z.object({ id: z.string().uuid() }).parse(req.params);
    const payload = paymentSchema.parse(req.body);

    const simulateOutcome = payload.simulateOutcome ?? 'paid';
    const succeeded = simulateOutcome === 'paid';
    const result = await orderService.processPayment(params.id, succeeded);

    if (!succeeded) {
      return res.status(402).json({ code: 402, message: 'Payment failed', ...result });
    }

    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
