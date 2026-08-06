import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const jwtSecret = process.env.JWT_SECRET || 'wash-go-secret';

type JwtPayload = {
  userId: string;
  role: 'ADMIN' | 'USER';
  iat?: number;
  exp?: number;
};

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;

  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ code: 401, message: 'Authorization header missing or invalid' });
  }

  const token = header.split(' ')[1];

  try {
    const payload = jwt.verify(token, jwtSecret) as JwtPayload;
    req.user = payload;
    return next();
  } catch (error) {
    return res.status(401).json({ code: 401, message: 'Invalid or expired token' });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'ADMIN') {
    return res.status(403).json({ code: 403, message: 'Admin access required' });
  }

  return next();
}
