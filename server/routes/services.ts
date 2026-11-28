import { Router } from 'express';
import { getDb } from '../db/database.js';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

const router = Router();

router.get('/', (_req, res) => {
  const db = getDb();
  const services = db.prepare('SELECT * FROM campus_services ORDER BY id ASC').all();
  const incidents = db
    .prepare(
      `SELECT i.*, s.name AS service_name, s.code AS service_code, u.name AS reporter_name
       FROM incidents i
       JOIN campus_services s ON s.id = i.service_id
       LEFT JOIN users u ON u.id = i.reported_by
       ORDER BY CASE WHEN i.resolved_at IS NULL THEN 0 ELSE 1 END, i.started_at DESC`
    )
    .all();

  res.json({ services, incidents });
});

router.post('/:id/incidents', authenticate, requireRole('staff', 'admin'), (req: AuthRequest, res) => {
  const db = getDb();
  const serviceId = Number(req.params.id);
  const service = db.prepare('SELECT * FROM campus_services WHERE id = ?').get(serviceId) as
    | { id: number; name: string }
    | undefined;

  if (!service) {
    res.status(404).json({ error: 'Campus service not found' });
    return;
  }

  const { title, severity = 'Major', description, service_status = 'Degraded' } = req.body ?? {};
  if (!title || !description) {
    res.status(400).json({ error: 'Incident title and description are required' });
    return;
  }

  const validServiceStatus = service_status === 'Outage' ? 'Outage' : 'Degraded';
  const validSeverity = ['Minor', 'Major', 'Critical'].includes(severity) ? severity : 'Major';
  const nowIso = new Date().toISOString();

  db.prepare('UPDATE campus_services SET status = ?, updated_at = ? WHERE id = ?').run(
    validServiceStatus,
    nowIso,
    serviceId
  );

  const result = db
    .prepare(
      `INSERT INTO incidents (service_id, title, severity, status, description, reported_by, started_at)
       VALUES (?, ?, ?, 'Investigating', ?, ?, ?)`
    )
    .run(serviceId, String(title).trim(), validSeverity, String(description).trim(), req.user!.id, nowIso);

  const created = db
    .prepare(
      `SELECT i.*, s.name AS service_name, s.code AS service_code, u.name AS reporter_name
       FROM incidents i
       JOIN campus_services s ON s.id = i.service_id
       LEFT JOIN users u ON u.id = i.reported_by
       WHERE i.id = ?`
    )
    .get(Number(result.lastInsertRowid));

  res.status(201).json({ incident: created });
});

router.patch('/incidents/:incidentId/status', authenticate, requireRole('staff', 'admin'), (req, res) => {
  const db = getDb();
  const incidentId = Number(req.params.incidentId);
  const incident = db.prepare('SELECT * FROM incidents WHERE id = ?').get(incidentId) as
    | { id: number; service_id: number; rca_summary: string | null; capa_action: string | null; stakeholder_update: string | null }
    | undefined;

  if (!incident) {
    res.status(404).json({ error: 'Incident not found' });
    return;
  }

  const { status, rca_summary, capa_action, stakeholder_update } = req.body ?? {};
  const validStatuses = ['Investigating', 'Identified', 'Monitoring', 'Resolved'];
  if (!status || !validStatuses.includes(status)) {
    res.status(400).json({ error: 'Valid incident status is required' });
    return;
  }

  const nowIso = new Date().toISOString();
  const resolvedAt = status === 'Resolved' ? nowIso : null;

  db.prepare(
    `UPDATE incidents
     SET status = ?, rca_summary = ?, capa_action = ?, stakeholder_update = ?, resolved_at = ?
     WHERE id = ?`
  ).run(
    status,
    rca_summary !== undefined ? String(rca_summary).trim() : incident.rca_summary,
    capa_action !== undefined ? String(capa_action).trim() : incident.capa_action,
    stakeholder_update !== undefined ? String(stakeholder_update).trim() : incident.stakeholder_update,
    resolvedAt,
    incidentId
  );

  if (status === 'Resolved') {
    const openForService = db
      .prepare(`SELECT COUNT(*) AS count FROM incidents WHERE service_id = ? AND resolved_at IS NULL`)
      .get(incident.service_id) as { count: number };

    if (openForService.count === 0) {
      db.prepare(`UPDATE campus_services SET status = 'Operational', updated_at = ? WHERE id = ?`).run(
        nowIso,
        incident.service_id
      );
    }
  }

  const updated = db
    .prepare(
      `SELECT i.*, s.name AS service_name, s.code AS service_code, u.name AS reporter_name
       FROM incidents i
       JOIN campus_services s ON s.id = i.service_id
       LEFT JOIN users u ON u.id = i.reported_by
       WHERE i.id = ?`
    )
    .get(incidentId);

  res.json({ incident: updated });
});

router.patch('/incidents/:incidentId/resolve', authenticate, requireRole('staff', 'admin'), (req, res) => {
  const db = getDb();
  const incidentId = Number(req.params.incidentId);
  const incident = db.prepare('SELECT * FROM incidents WHERE id = ?').get(incidentId) as
    | { id: number; service_id: number }
    | undefined;

  if (!incident) {
    res.status(404).json({ error: 'Incident not found' });
    return;
  }

  const rcaSummary = req.body?.rca_summary
    ? String(req.body.rca_summary).trim()
    : 'Service restored and verified via health check.';
  const capaAction = req.body?.capa_action
    ? String(req.body.capa_action).trim()
    : 'Add automated threshold alert and runbook verification step.';
  const stakeholderUpdate = req.body?.stakeholder_update
    ? String(req.body.stakeholder_update).trim()
    : 'All campus IT systems have returned to normal operation.';
  const nowIso = new Date().toISOString();

  db.prepare(
    `UPDATE incidents
     SET status = 'Resolved', rca_summary = ?, capa_action = ?, stakeholder_update = ?, resolved_at = ?
     WHERE id = ?`
  ).run(rcaSummary, capaAction, stakeholderUpdate, nowIso, incidentId);

  const openForService = db
    .prepare(
      `SELECT COUNT(*) AS count FROM incidents WHERE service_id = ? AND resolved_at IS NULL`
    )
    .get(incident.service_id) as { count: number };

  if (openForService.count === 0) {
    db.prepare(`UPDATE campus_services SET status = 'Operational', updated_at = ? WHERE id = ?`).run(
      nowIso,
      incident.service_id
    );
  }

  const updated = db
    .prepare(
      `SELECT i.*, s.name AS service_name, s.code AS service_code, u.name AS reporter_name
       FROM incidents i
       JOIN campus_services s ON s.id = i.service_id
       LEFT JOIN users u ON u.id = i.reported_by
       WHERE i.id = ?`
    )
    .get(incidentId);

  res.json({ incident: updated });
});

export default router;

