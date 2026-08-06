import { JwtPayload as JsonWebTokenPayload } from 'jsonwebtoken';

declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        role: 'ADMIN' | 'USER';
        iat?: number;
        exp?: number;
      };
    }
  }
}

export {};
