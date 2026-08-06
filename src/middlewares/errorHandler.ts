import { Request, Response, NextFunction } from 'express';
import { ConflictError, NotFoundError, DomainError } from '../services/errors';
import { ZodError } from 'zod';

export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      code: 400,
      message: err.issues.map((issue) => issue.message).join(', '),
    });
  }

  if (err instanceof NotFoundError) {
    return res.status(404).json({ code: 404, message: err.message });
  }

  if (err instanceof ConflictError) {
    return res.status(409).json({ code: 409, message: err.message });
  }

  if (err instanceof DomainError) {
    return res.status(422).json({ code: 422, message: err.message });
  }

  console.error(err);
  return res.status(500).json({ code: 500, message: 'Internal server error' });
}
