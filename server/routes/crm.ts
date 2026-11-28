import { Router } from 'express';
import { getDb } from '../db/database.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { hashPassword } from '../utils/crypto.js';

const router = Router();

router.get('/requesters', authenticate, requireRole('staff', 'admin'), (req, res) => {
  const db = getDb();
  const { search } = req.query;
  const searchSql = search
    ? 'AND (u.name LIKE ? OR u.email LIKE ? OR u.department LIKE ? OR u.campus_id LIKE ?)'
    : '';
  const term = search ? `%${String(search).trim()}%` : '';
  const params = search ? [term, term, term, term] : [];

  const requesters = db
    .prepare(
      `SELECT
         u.id, u.name, u.email, u.department, u.campus_id, u.phone, u.notes, u.created_at,
         COUNT(t.id) AS total_tickets,
         SUM(CASE WHEN t.status NOT IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS open_tickets,
         SUM(CASE WHEN t.status IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS resolved_tickets,
         ROUND(AVG(t.csat_rating), 2) AS avg_csat,
         MAX(t.updated_at) AS last_ticket_activity
       FROM users u
       LEFT JOIN tickets t ON t.requester_id = u.id
       WHERE u.role = 'requester' ${searchSql}
       GROUP BY u.id
       ORDER BY open_tickets DESC, total_tickets DESC, u.name ASC`
    )
    .all(...params);

  res.json({ requesters });
});

router.post('/requesters', authenticate, requireRole('staff', 'admin'), (req, res) => {
  const { name, email, department = 'General', campus_id, phone, notes } = req.body ?? {};
  if (!name || !email) {
    res.status(400).json({ error: 'Name and campus email are required' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM users WHERE lower(email) = lower(?)')
    .get(String(email).trim());
  if (existing) {
    res.status(409).json({ error: 'A contact with this email already exists' });
    return;
  }

  const defaultPass = hashPassword('User123!');
  const result = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, role, department, campus_id, phone, notes)
       VALUES (?, ?, ?, 'requester', ?, ?, ?, ?)`
    )
    .run(
      String(name).trim(),
      String(email).trim().toLowerCase(),
      defaultPass,
      String(department || 'General').trim(),
      campus_id ? String(campus_id).trim() : null,
      phone ? String(phone).trim() : null,
      notes ? String(notes).trim() : null
    );

  const created = db
    .prepare(
      `SELECT
         u.id, u.name, u.email, u.department, u.campus_id, u.phone, u.notes, u.created_at,
         0 AS total_tickets, 0 AS open_tickets, 0 AS resolved_tickets, NULL AS avg_csat, NULL AS last_ticket_activity
       FROM users u WHERE u.id = ?`
    )
    .get(Number(result.lastInsertRowid));

  res.status(201).json({ requester: created });
});

router.get('/requesters/:id', authenticate, requireRole('staff', 'admin'), (req, res) => {
  const db = getDb();
  const requesterId = Number(req.params.id);

  const requester = db
    .prepare(
      `SELECT
         u.id, u.name, u.email, u.department, u.campus_id, u.phone, u.notes, u.created_at,
         COUNT(t.id) AS total_tickets,
         SUM(CASE WHEN t.status NOT IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS open_tickets,
         ROUND(AVG(t.csat_rating), 2) AS avg_csat
       FROM users u
       LEFT JOIN tickets t ON t.requester_id = u.id
       WHERE u.id = ? AND u.role = 'requester'
       GROUP BY u.id`
    )
    .get(requesterId);

  if (!requester) {
    res.status(404).json({ error: 'Requester profile not found' });
    return;
  }

  const tickets = db
    .prepare(
      `SELECT t.*, asg.name AS assignee_name
       FROM tickets t
       LEFT JOIN users asg ON asg.id = t.assigned_to
       WHERE t.requester_id = ?
       ORDER BY t.created_at DESC`
    )
    .all(requesterId);

  res.json({ requester, tickets });
});

router.patch('/requesters/:id', authenticate, requireRole('staff', 'admin'), (req, res) => {
  const db = getDb();
  const requesterId = Number(req.params.id);
  const existing = db
    .prepare("SELECT id, department, campus_id, phone, notes FROM users WHERE id = ? AND role = 'requester'")
    .get(requesterId) as
    | { id: number; department: string; campus_id: string | null; phone: string | null; notes: string | null }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Requester profile not found' });
    return;
  }

  const { department, campus_id, phone, notes } = req.body ?? {};
  db.prepare(
    `UPDATE users SET department = ?, campus_id = ?, phone = ?, notes = ? WHERE id = ?`
  ).run(
    department !== undefined ? String(department).trim() : existing.department,
    campus_id !== undefined ? (campus_id ? String(campus_id).trim() : null) : existing.campus_id,
    phone !== undefined ? (phone ? String(phone).trim() : null) : existing.phone,
    notes !== undefined ? (notes ? String(notes).trim() : null) : existing.notes,
    requesterId
  );

  const updated = db
    .prepare(
      `SELECT
         u.id, u.name, u.email, u.department, u.campus_id, u.phone, u.notes, u.created_at,
         COUNT(t.id) AS total_tickets,
         SUM(CASE WHEN t.status NOT IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS open_tickets,
         ROUND(AVG(t.csat_rating), 2) AS avg_csat
       FROM users u
       LEFT JOIN tickets t ON t.requester_id = u.id
       WHERE u.id = ?
       GROUP BY u.id`
    )
    .get(requesterId);

  res.json({ requester: updated });
});

router.get('/staff', authenticate, requireRole('staff', 'admin'), (_req, res) => {
  const db = getDb();
  const staff = db
    .prepare(
      `SELECT
         u.id, u.name, u.email, u.role, u.department, u.specialization, u.campus_id,
         COUNT(t.id) AS total_assigned,
         SUM(CASE WHEN t.status NOT IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS active_workload,
         SUM(CASE WHEN t.status = 'In Progress' THEN 1 ELSE 0 END) AS in_progress_count,
         SUM(CASE WHEN t.status IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS resolved_count,
         SUM(CASE WHEN t.priority IN ('Critical', 'High') AND t.status NOT IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS urgent_count,
         ROUND(AVG(t.csat_rating), 2) AS avg_csat
       FROM users u
       LEFT JOIN tickets t ON t.assigned_to = u.id
       WHERE u.role IN ('staff', 'admin') AND u.is_active = 1
       GROUP BY u.id
       ORDER BY active_workload DESC, u.name ASC`
    )
    .all();

  res.json({ staff });
});

export default router;

