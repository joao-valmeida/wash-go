import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import jwt from 'jsonwebtoken';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const jwtSecret = process.env.JWT_SECRET || 'wash-go-secret';
const jwtExpiresIn = '2h';

type UserRole = 'ADMIN' | 'USER';

type AuthUser = {
  userId: string;
  email: string;
  password: string;
  role: UserRole;
};

const users: AuthUser[] = [
  {
    userId: '00000000-0000-0000-0000-000000000001',
    email: 'admin@washgo.com',
    password: 'admin123',
    role: 'ADMIN',
  },
  {
    userId: '00000000-0000-0000-0000-000000000002',
    email: 'user@washgo.com',
    password: 'user123',
    role: 'USER',
  },
];

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const payload = loginSchema.parse(req.body);
    const user = users.find(
      (item) => item.email === payload.email && item.password === payload.password,
    );

    if (!user) {
      return res.status(401).json({ code: 401, message: 'Invalid email or password' });
    }

    const token = jwt.sign({ userId: user.userId, role: user.role }, jwtSecret, {
      expiresIn: jwtExpiresIn,
    });

    return res.status(200).json({ token });
  } catch (error) {
    next(error);
  }
}
