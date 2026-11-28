import { Router } from 'express';
import { getDb } from '../db/database.js';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

const router = Router();

router.get('/', (req, res) => {
  const db = getDb();
  const { search, category } = req.query;
  const conditions = ['is_published = 1'];
  const params: string[] = [];

  if (category && category !== 'All') {
    conditions.push('category = ?');
    params.push(String(category));
  }
  if (search) {
    const term = `%${String(search).trim()}%`;
    conditions.push('(title LIKE ? OR summary LIKE ? OR content LIKE ?)');
    params.push(term, term, term);
  }

  const articles = db
    .prepare(
      `SELECT a.*, u.name AS author_name
       FROM kb_articles a
       LEFT JOIN users u ON u.id = a.created_by
       WHERE ${conditions.join(' AND ')}
       ORDER BY a.helpful_count DESC, a.views DESC`
    )
    .all(...params);

  res.json({ articles });
});

router.post('/', authenticate, requireRole('staff', 'admin'), (req: AuthRequest, res) => {
  const { title, category, summary, content } = req.body ?? {};
  if (!title || !category || !summary || !content) {
    res.status(400).json({ error: 'Title, category, summary, and content are required' });
    return;
  }

  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO kb_articles (title, category, summary, content, created_by)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(
      String(title).trim(),
      String(category).trim(),
      String(summary).trim(),
      String(content).trim(),
      req.user!.id
    );

  const created = db
    .prepare('SELECT * FROM kb_articles WHERE id = ?')
    .get(Number(result.lastInsertRowid));
  res.status(201).json({ article: created });
});

router.post('/:id/helpful', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const article = db.prepare('SELECT id FROM kb_articles WHERE id = ?').get(id);
  if (!article) {
    res.status(404).json({ error: 'Article not found' });
    return;
  }
  db.prepare('UPDATE kb_articles SET helpful_count = helpful_count + 1, views = views + 1 WHERE id = ?').run(id);
  const updated = db.prepare('SELECT * FROM kb_articles WHERE id = ?').get(id);
  res.json({ article: updated });
});

router.get('/canned-responses', authenticate, requireRole('staff', 'admin'), (_req, res) => {
  const db = getDb();
  const responses = db.prepare('SELECT * FROM canned_responses ORDER BY category ASC, title ASC').all();
  res.json({ cannedResponses: responses });
});

export default router;

