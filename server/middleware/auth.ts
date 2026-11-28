import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getDb } from '../db/database.js';

export type UserRole = 'requester' | 'staff' | 'admin';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  campus_id: string | null;
  specialization: string | null;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

export function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'triage-presuniv-2026-secret';
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: '24h' }
  );
}

export function authenticate(req: AuthRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication token is required' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  try {
    const payload = jwt.verify(token, getJwtSecret()) as unknown as { sub: number };
    const db = getDb();
    const user = db
      .prepare(
        `SELECT id, name, email, role, department, campus_id, specialization, is_active
         FROM users WHERE id = ?`
      )
      .get(payload.sub) as (AuthUser & { is_active: number }) | undefined;

    if (!user || !user.is_active) {
      res.status(401).json({ error: 'Invalid or inactive account' });
      return;
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      campus_id: user.campus_id,
      specialization: user.specialization,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Forbidden: insufficient permissions for this action' });
      return;
    }
    next();
  };
}

