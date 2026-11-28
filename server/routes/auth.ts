import { Router } from 'express';
import { getDb } from '../db/database.js';
import { authenticate, signToken, type AuthRequest, type AuthUser } from '../middleware/auth.js';
import { hashPassword, verifyPassword } from '../utils/crypto.js';

const router = Router();

router.post('/login', (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required' });
    return;
  }

  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, name, email, password_hash, role, department, campus_id, specialization, is_active
       FROM users WHERE lower(email) = lower(?)`
    )
    .get(String(email).trim()) as
    | (AuthUser & { password_hash: string; is_active: number })
    | undefined;

  if (!row || !row.is_active || !verifyPassword(String(password), row.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const user: AuthUser = {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    department: row.department,
    campus_id: row.campus_id,
    specialization: row.specialization,
  };

  const token = signToken(user);
  res.json({ token, user });
});

router.post('/register', (req, res) => {
  const { name, email, password, department, campus_id, phone } = req.body ?? {};
  if (!name || !email || !password) {
    res.status(400).json({ error: 'Name, email, and password are required' });
    return;
  }
  if (String(password).length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters' });
    return;
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const isPresUnivEmail = /^[^\s@]+@(?:student\.)?president\.ac\.id$/i.test(normalizedEmail);
  if (!isPresUnivEmail) {
    res.status(400).json({
      error: 'Registration is restricted to President University campus emails (@student.president.ac.id or @president.ac.id)',
    });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM users WHERE lower(email) = lower(?)')
    .get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists' });
    return;
  }

  const passwordHash = hashPassword(String(password));
  const result = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, role, department, campus_id, phone)
       VALUES (?, ?, ?, 'requester', ?, ?, ?)`
    )
    .run(
      String(name).trim(),
      String(email).trim().toLowerCase(),
      passwordHash,
      department ? String(department).trim() : 'General',
      campus_id ? String(campus_id).trim() : null,
      phone ? String(phone).trim() : null
    );

  const user: AuthUser = {
    id: Number(result.lastInsertRowid),
    name: String(name).trim(),
    email: String(email).trim().toLowerCase(),
    role: 'requester',
    department: department ? String(department).trim() : 'General',
    campus_id: campus_id ? String(campus_id).trim() : null,
    specialization: null,
  };

  const token = signToken(user);
  res.status(201).json({ token, user });
});

router.get('/me', authenticate, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

export default router;

