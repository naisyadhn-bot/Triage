import { Router } from 'express';
import { getDb } from '../db/database.js';
import { authenticate, signToken, type AuthRequest, type AuthUser } from '../middleware/auth.js';
import {
  generateResetToken,
  hashPassword,
  hashResetToken,
  verifyPassword,
} from '../utils/crypto.js';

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

  const normalizedCampusId =
    campus_id && String(campus_id).trim() ? String(campus_id).trim() : null;

  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM users WHERE lower(email) = lower(?)')
    .get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists' });
    return;
  }

  if (normalizedCampusId) {
    const existingCampusId = db
      .prepare('SELECT id FROM users WHERE campus_id IS NOT NULL AND lower(trim(campus_id)) = lower(?)')
      .get(normalizedCampusId);
    if (existingCampusId) {
      res.status(409).json({ error: 'This Student/Staff ID is already registered.' });
      return;
    }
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
      normalizedCampusId,
      phone ? String(phone).trim() : null
    );

  const user: AuthUser = {
    id: Number(result.lastInsertRowid),
    name: String(name).trim(),
    email: String(email).trim().toLowerCase(),
    role: 'requester',
    department: department ? String(department).trim() : 'General',
    campus_id: normalizedCampusId,
    specialization: null,
  };

  const token = signToken(user);
  res.status(201).json({ token, user });
});

router.get('/me', authenticate, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

router.post('/forgot-password', (req, res) => {
  const { email } = req.body ?? {};
  if (!email || !String(email).trim()) {
    res.status(400).json({ error: 'Campus email is required' });
    return;
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const db = getDb();
  const user = db
    .prepare('SELECT id, email, is_active FROM users WHERE lower(email) = lower(?)')
    .get(normalizedEmail) as { id: number; email: string; is_active: number } | undefined;

  if (!user || !user.is_active) {
    res.status(404).json({
      error: 'No account found with that campus email.',
    });
    return;
  }

  const nowIso = new Date().toISOString();
  db.prepare(
    'UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL'
  ).run(nowIso, user.id);

  const rawToken = generateResetToken();
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  db.prepare(
    `INSERT INTO password_resets (user_id, token_hash, expires_at)
     VALUES (?, ?, ?)`
  ).run(user.id, tokenHash, expiresAt);

  res.json({
    message: 'Account verified. Reset session ready.',
    resetToken: rawToken,
    expiresAt,
  });
});

router.post('/reset-password', (req, res) => {
  const { token, newPassword, confirmPassword } = req.body ?? {};
  if (!token || !newPassword || !confirmPassword) {
    res.status(400).json({
      error: 'Reset token, new password, and password confirmation are required',
    });
    return;
  }

  if (String(newPassword) !== String(confirmPassword)) {
    res.status(400).json({ error: 'New password and confirmation do not match' });
    return;
  }

  if (String(newPassword).length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters' });
    return;
  }

  const db = getDb();
  const tokenHash = hashResetToken(String(token).trim());
  const row = db
    .prepare(
      `SELECT pr.id AS reset_id, pr.user_id, pr.expires_at, pr.used_at,
              u.password_hash, u.is_active
       FROM password_resets pr
       JOIN users u ON u.id = pr.user_id
       WHERE pr.token_hash = ?`
    )
    .get(tokenHash) as
    | {
        reset_id: number;
        user_id: number;
        expires_at: string;
        used_at: string | null;
        password_hash: string;
        is_active: number;
      }
    | undefined;

  if (!row || row.used_at !== null || !row.is_active) {
    res.status(400).json({ error: 'Invalid or already used password reset token' });
    return;
  }

  if (new Date(row.expires_at).getTime() <= Date.now()) {
    res.status(400).json({ error: 'Password reset token has expired' });
    return;
  }

  if (verifyPassword(String(newPassword), row.password_hash)) {
    res.status(400).json({ error: 'New password must differ from your current password' });
    return;
  }

  const nowIso = new Date().toISOString();
  const nextHash = hashPassword(String(newPassword));

  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(nextHash, row.user_id);
  db.prepare('UPDATE password_resets SET used_at = ? WHERE id = ?').run(nowIso, row.reset_id);

  res.json({
    message: 'Password has been reset successfully. You can now sign in with your new password.',
  });
});

export default router;

