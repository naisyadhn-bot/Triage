import { Router } from 'express';
import { getDb } from '../db/database.js';

const router = Router();

router.get('/', (_req, res) => {
  const started = performance.now();
  try {
    const db = getDb();
    const ticketCount = db.prepare('SELECT COUNT(*) AS count FROM tickets').get() as { count: number };
    const usersCount = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
    const incidentsCount = db.prepare('SELECT COUNT(*) AS count FROM incidents').get() as { count: number };
    const kbCount = db.prepare('SELECT COUNT(*) AS count FROM kb_articles').get() as { count: number };
    const serviceRows = db
      .prepare('SELECT status, COUNT(*) AS count FROM campus_services GROUP BY status')
      .all() as { status: string; count: number }[];
    const latencyMs = Number((performance.now() - started).toFixed(2));
    const mem = process.memoryUsage();

    const degradedOrOutage = serviceRows.some((s) => s.status !== 'Operational');

    res.json({
      status: degradedOrOutage ? 'degraded' : 'ok',
      service: 'triage-helpdesk-api',
      version: '2.0.0',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      database: {
        connected: true,
        engine: 'SQLite (node:sqlite)',
        latencyMs,
        ticketCount: ticketCount.count,
        usersCount: usersCount.count,
        incidentsCount: incidentsCount.count,
        kbCount: kbCount.count,
      },
      memory: {
        rssMb: Math.round(mem.rss / 1024 / 1024),
        heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
      },
      servicesSummary: serviceRows,
    });
  } catch (err) {
    res.status(503).json({
      status: 'error',
      service: 'triage-helpdesk-api',
      timestamp: new Date().toISOString(),
      error: err instanceof Error ? err.message : 'Database health check failed',
    });
  }
});

export default router;

