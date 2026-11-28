import { Router } from 'express';
import { getDb } from '../db/database.js';
import { authenticate, type AuthRequest } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, (req: AuthRequest, res) => {
  const db = getDb();
  const notifications = db
    .prepare(
      `SELECT * FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 30`
    )
    .all(req.user!.id);

  const unread = db
    .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(req.user!.id) as { count: number };

  res.json({ notifications, unreadCount: unread.count });
});

router.patch('/read-all', authenticate, (req: AuthRequest, res) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ ok: true });
});

router.patch('/:id/read', authenticate, (req: AuthRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  res.json({ ok: true });
});

export default router;

