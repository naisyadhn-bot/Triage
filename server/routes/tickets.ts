import { Router } from 'express';
import { getDb } from '../db/database.js';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

const router = Router();

const VALID_PRIORITIES = ['Critical', 'High', 'Medium', 'Low'] as const;
const VALID_STATUSES = [
  'Open',
  'Triaged',
  'In Progress',
  'Waiting on User',
  'Resolved',
  'Closed',
] as const;

interface TicketRow {
  id: number;
  ticket_key: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  location: string | null;
  channel: string;
  asset_tag: string | null;
  service_id: number | null;
  service_name: string | null;
  requester_id: number;
  requester_name: string;
  requester_email: string;
  requester_department: string;
  assigned_to: number | null;
  assignee_name: string | null;
  assignee_email: string | null;
  sla_response_due: string;
  sla_resolution_due: string;
  first_response_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  csat_rating: number | null;
  csat_comment: string | null;
  created_at: string;
  updated_at: string;
}

function computeSlaState(ticket: TicketRow): 'met' | 'on_track' | 'at_risk' | 'breached' {
  if (ticket.status === 'Resolved' || ticket.status === 'Closed') {
    const resolvedAt = ticket.resolved_at ? new Date(ticket.resolved_at).getTime() : Date.now();
    const due = new Date(ticket.sla_resolution_due).getTime();
    return resolvedAt <= due ? 'met' : 'breached';
  }
  const now = Date.now();
  const due = new Date(ticket.sla_resolution_due).getTime();
  if (now > due) return 'breached';
  if (due - now <= 4 * 3600 * 1000) return 'at_risk';
  return 'on_track';
}

function enrichTicket(row: TicketRow) {
  return {
    ...row,
    sla_status: computeSlaState(row),
  };
}

const TICKET_SELECT = `
  SELECT
    t.*,
    s.name AS service_name,
    req.name AS requester_name,
    req.email AS requester_email,
    req.department AS requester_department,
    asg.name AS assignee_name,
    asg.email AS assignee_email
  FROM tickets t
  LEFT JOIN campus_services s ON s.id = t.service_id
  JOIN users req ON req.id = t.requester_id
  LEFT JOIN users asg ON asg.id = t.assigned_to
`;

router.get('/', authenticate, (req: AuthRequest, res) => {
  const db = getDb();
  const { status, priority, category, assigned_to, search, sla_status } = req.query;

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (req.user!.role === 'requester') {
    conditions.push('t.requester_id = ?');
    params.push(req.user!.id);
  }

  if (status && status !== 'All') {
    if (status === 'Unresolved') {
      conditions.push("t.status NOT IN ('Resolved', 'Closed')");
    } else {
      conditions.push('t.status = ?');
      params.push(String(status));
    }
  }

  if (priority && priority !== 'All') {
    conditions.push('t.priority = ?');
    params.push(String(priority));
  }

  if (category && category !== 'All') {
    conditions.push('t.category = ?');
    params.push(String(category));
  }

  if (assigned_to) {
    if (assigned_to === 'unassigned') {
      conditions.push('t.assigned_to IS NULL');
    } else if (assigned_to === 'me') {
      conditions.push('t.assigned_to = ?');
      params.push(req.user!.id);
    } else {
      conditions.push('t.assigned_to = ?');
      params.push(Number(assigned_to));
    }
  }

  if (search) {
    const term = `%${String(search).trim()}%`;
    conditions.push('(t.ticket_key LIKE ? OR t.title LIKE ? OR t.description LIKE ? OR req.name LIKE ?)');
    params.push(term, term, term, term);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `${TICKET_SELECT} ${whereClause}
       ORDER BY
         CASE t.priority WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 ELSE 4 END,
         t.created_at DESC`
    )
    .all(...params) as unknown as TicketRow[];

  let enriched = rows.map(enrichTicket);
  if (sla_status && sla_status !== 'All') {
    enriched = enriched.filter((t) => t.sla_status === sla_status);
  }

  res.json({ tickets: enriched });
});

router.get('/track', (req, res) => {
  const key = String(req.query.key ?? '').trim().toUpperCase();
  const email = String(req.query.email ?? '').trim().toLowerCase();

  if (!key || !email) {
    res.status(400).json({ error: 'Both ticket key and requester email are required' });
    return;
  }

  const db = getDb();
  const ticket = db
    .prepare(
      `${TICKET_SELECT}
       WHERE UPPER(t.ticket_key) = ? AND LOWER(req.email) = ?`
    )
    .get(key, email) as TicketRow | undefined;

  if (!ticket) {
    res.status(404).json({ error: 'No matching ticket found for that Ticket ID and email' });
    return;
  }

  const publicComments = db
    .prepare(
      `SELECT c.id, c.ticket_id, c.body, c.created_at, u.name AS author_name, u.role AS author_role
       FROM ticket_comments c
       JOIN users u ON u.id = c.author_id
       WHERE c.ticket_id = ? AND c.is_internal = 0
       ORDER BY c.created_at ASC`
    )
    .all(ticket.id);

  const history = db
    .prepare(
      `SELECT h.id, h.action, h.field_name, h.old_value, h.new_value, h.created_at, u.name AS actor_name
       FROM ticket_history h
       JOIN users u ON u.id = h.actor_id
       WHERE h.ticket_id = ?
       ORDER BY h.created_at ASC`
    )
    .all(ticket.id);

  res.json({
    ticket: {
      id: ticket.id,
      ticket_key: ticket.ticket_key,
      title: ticket.title,
      description: ticket.description,
      category: ticket.category,
      priority: ticket.priority,
      status: ticket.status,
      location: ticket.location,
      channel: ticket.channel,
      asset_tag: ticket.asset_tag,
      service_name: ticket.service_name,
      requester_name: ticket.requester_name,
      requester_department: ticket.requester_department,
      assignee_name: ticket.assignee_name,
      sla_response_due: ticket.sla_response_due,
      sla_resolution_due: ticket.sla_resolution_due,
      resolved_at: ticket.resolved_at,
      closed_at: ticket.closed_at,
      csat_rating: ticket.csat_rating,
      created_at: ticket.created_at,
      updated_at: ticket.updated_at,
      sla_status: computeSlaState(ticket),
    },
    comments: publicComments,
    history,
  });
});

router.get('/export/csv', authenticate, requireRole('staff', 'admin'), (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(`${TICKET_SELECT} ORDER BY t.created_at DESC`)
    .all() as unknown as TicketRow[];

  const headers = [
    'TicketKey',
    'Title',
    'Category',
    'Priority',
    'Status',
    'SLAStatus',
    'Requester',
    'Department',
    'Assignee',
    'CreatedAt',
    'SLADue',
    'ResolvedAt',
    'CSATRating',
  ];

  const escapeCsv = (val: unknown) => {
    const str = val === null || val === undefined ? '' : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };

  const lines = [
    headers.join(','),
    ...rows.map((r) => {
      const sla = computeSlaState(r);
      return [
        r.ticket_key,
        r.title,
        r.category,
        r.priority,
        r.status,
        sla,
        r.requester_name,
        r.requester_department,
        r.assignee_name || 'Unassigned',
        r.created_at,
        r.sla_resolution_due,
        r.resolved_at || '',
        r.csat_rating ?? '',
      ]
        .map(escapeCsv)
        .join(',');
    }),
  ];

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="triage-tickets-export.csv"');
  res.send(lines.join('\n'));
});

router.post('/', authenticate, (req: AuthRequest, res) => {
  const {
    title,
    description,
    category,
    priority = 'Medium',
    location,
    service_id,
    channel = 'Web Portal',
    asset_tag,
    requester_id,
  } = req.body ?? {};

  if (!title || !description || !category) {
    res.status(400).json({ error: 'Title, description, and category are required' });
    return;
  }

  const normalizedPriority = VALID_PRIORITIES.includes(priority) ? priority : 'Medium';
  const validChannels = ['Web Portal', 'Walk-In Desk', 'Phone', 'Email Migration'];
  const normalizedChannel = validChannels.includes(channel) ? channel : 'Web Portal';
  const db = getDb();

  let targetRequesterId = req.user!.id;
  if (requester_id && req.user!.role !== 'requester') {
    const reqUser = db.prepare('SELECT id FROM users WHERE id = ?').get(Number(requester_id)) as
      | { id: number }
      | undefined;
    if (reqUser) {
      targetRequesterId = reqUser.id;
    }
  }

  const policy = db
    .prepare('SELECT response_hours, resolution_hours FROM sla_policies WHERE priority = ?')
    .get(normalizedPriority) as { response_hours: number; resolution_hours: number } | undefined;

  const responseHours = policy?.response_hours ?? 4;
  const resolutionHours = policy?.resolution_hours ?? 24;
  const now = Date.now();
  const slaResponseDue = new Date(now + responseHours * 3600 * 1000).toISOString();
  const slaResolutionDue = new Date(now + resolutionHours * 3600 * 1000).toISOString();

  const lastRow = db.prepare('SELECT COALESCE(MAX(id), 0) AS maxId FROM tickets').get() as {
    maxId: number;
  };
  const nextNum = String(lastRow.maxId + 1).padStart(4, '0');
  const ticketKey = `TKT-2026-${nextNum}`;

  const nowIso = new Date(now).toISOString();
  const result = db
    .prepare(
      `INSERT INTO tickets (
        ticket_key, title, description, category, priority, status, location, channel, asset_tag,
        service_id, requester_id, sla_response_due, sla_resolution_due, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'Open', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      ticketKey,
      String(title).trim(),
      String(description).trim(),
      String(category).trim(),
      normalizedPriority,
      location ? String(location).trim() : null,
      normalizedChannel,
      asset_tag ? String(asset_tag).trim() : null,
      service_id ? Number(service_id) : null,
      targetRequesterId,
      slaResponseDue,
      slaResolutionDue,
      nowIso,
      nowIso
    );

  const ticketId = Number(result.lastInsertRowid);

  db.prepare(
    `INSERT INTO ticket_history (ticket_id, actor_id, action, field_name, old_value, new_value, created_at)
     VALUES (?, ?, 'Ticket Created', 'status', NULL, 'Open', ?)`
  ).run(ticketId, req.user!.id, nowIso);

  // Notify admins of new ticket
  const admins = db.prepare("SELECT id FROM users WHERE role = 'admin' AND is_active = 1").all() as {
    id: number;
  }[];
  const notifStmt = db.prepare(
    `INSERT INTO notifications (user_id, ticket_id, title, message, type)
     VALUES (?, ?, ?, ?, ?)`
  );
  for (const admin of admins) {
    notifStmt.run(
      admin.id,
      ticketId,
      `New ${normalizedPriority} Ticket: ${ticketKey}`,
      `${req.user!.name} logged "${String(title).trim()}".`,
      normalizedPriority === 'Critical' ? 'alert' : 'info'
    );
  }

  const created = db.prepare(`${TICKET_SELECT} WHERE t.id = ?`).get(ticketId) as unknown as TicketRow;
  res.status(201).json({ ticket: enrichTicket(created) });
});

router.post('/bulk', authenticate, requireRole('staff', 'admin'), (req: AuthRequest, res) => {
  const { ticketIds, status, priority, assigned_to } = req.body ?? {};
  if (!Array.isArray(ticketIds) || ticketIds.length === 0) {
    res.status(400).json({ error: 'ticketIds array is required' });
    return;
  }

  const db = getDb();
  const nowIso = new Date().toISOString();
  const nextStatus = status && VALID_STATUSES.includes(status) ? String(status) : undefined;
  const nextPriority = priority && VALID_PRIORITIES.includes(priority) ? String(priority) : undefined;
  const hasAssignee = assigned_to !== undefined;
  const nextAssignee =
    assigned_to === null || assigned_to === '' ? null : Number(assigned_to);

  const histStmt = db.prepare(
    `INSERT INTO ticket_history (ticket_id, actor_id, action, field_name, old_value, new_value, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  let updatedCount = 0;
  for (const rawId of ticketIds) {
    const id = Number(rawId);
    const existing = db.prepare(`${TICKET_SELECT} WHERE t.id = ?`).get(id) as TicketRow | undefined;
    if (!existing) continue;

    const targetStatus = nextStatus ?? existing.status;
    const targetPriority = nextPriority ?? existing.priority;
    const targetAssignee = hasAssignee ? nextAssignee : existing.assigned_to;

    let resolvedAt = existing.resolved_at;
    let closedAt = existing.closed_at;
    let firstResponseAt = existing.first_response_at;

    if (targetStatus === 'Resolved' && !resolvedAt) resolvedAt = nowIso;
    if (targetStatus === 'Closed') {
      if (!resolvedAt) resolvedAt = nowIso;
      if (!closedAt) closedAt = nowIso;
    }
    if (targetStatus !== 'Open' && !firstResponseAt) firstResponseAt = nowIso;

    db.prepare(
      `UPDATE tickets
       SET status = ?, priority = ?, assigned_to = ?,
           first_response_at = ?, resolved_at = ?, closed_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(targetStatus, targetPriority, targetAssignee, firstResponseAt, resolvedAt, closedAt, nowIso, id);

    if (targetStatus !== existing.status) {
      histStmt.run(id, req.user!.id, 'Bulk Status Updated', 'status', existing.status, targetStatus, nowIso);
    }
    if (targetPriority !== existing.priority) {
      histStmt.run(id, req.user!.id, 'Bulk Priority Updated', 'priority', existing.priority, targetPriority, nowIso);
    }
    if (targetAssignee !== existing.assigned_to) {
      const assigneeRow = targetAssignee
        ? (db.prepare('SELECT name FROM users WHERE id = ?').get(targetAssignee) as { name: string } | undefined)
        : undefined;
      histStmt.run(
        id,
        req.user!.id,
        'Bulk Assigned Agent',
        'assigned_to',
        existing.assignee_name || 'Unassigned',
        assigneeRow?.name || 'Unassigned',
        nowIso
      );
    }
    updatedCount++;
  }

  res.json({ updatedCount });
});

router.get('/:id', authenticate, (req: AuthRequest, res) => {
  const db = getDb();
  const ticketId = Number(req.params.id);
  const ticket = db.prepare(`${TICKET_SELECT} WHERE t.id = ?`).get(ticketId) as
    | TicketRow
    | undefined;

  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found' });
    return;
  }

  if (req.user!.role === 'requester' && ticket.requester_id !== req.user!.id) {
    res.status(403).json({ error: 'Forbidden: you can only view your own tickets' });
    return;
  }

  const includeInternal = req.user!.role !== 'requester';
  const comments = db
    .prepare(
      `SELECT c.*, u.name AS author_name, u.role AS author_role, u.specialization AS author_specialization
       FROM ticket_comments c
       JOIN users u ON u.id = c.author_id
       WHERE c.ticket_id = ? ${includeInternal ? '' : 'AND c.is_internal = 0'}
       ORDER BY c.created_at ASC`
    )
    .all(ticketId);

  const history = db
    .prepare(
      `SELECT h.*, u.name AS actor_name, u.role AS actor_role
       FROM ticket_history h
       JOIN users u ON u.id = h.actor_id
       WHERE h.ticket_id = ?
       ORDER BY h.created_at ASC`
    )
    .all(ticketId);

  const requesterStats = db
    .prepare(
      `SELECT
         u.id, u.name, u.email, u.department, u.campus_id, u.phone,
         COUNT(t.id) AS total_tickets,
         SUM(CASE WHEN t.status NOT IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS open_tickets,
         ROUND(AVG(t.csat_rating), 2) AS avg_csat
       FROM users u
       LEFT JOIN tickets t ON t.requester_id = u.id
       WHERE u.id = ?
       GROUP BY u.id`
    )
    .get(ticket.requester_id);

  res.json({
    ticket: enrichTicket(ticket),
    comments,
    history,
    requesterStats,
  });
});

router.patch('/:id', authenticate, requireRole('staff', 'admin'), (req: AuthRequest, res) => {
  const db = getDb();
  const ticketId = Number(req.params.id);
  const existing = db.prepare(`${TICKET_SELECT} WHERE t.id = ?`).get(ticketId) as
    | TicketRow
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Ticket not found' });
    return;
  }

  const { status, priority, assigned_to, category } = req.body ?? {};
  const nowIso = new Date().toISOString();

  const nextStatus =
    status && VALID_STATUSES.includes(status) ? String(status) : existing.status;
  const nextPriority =
    priority && VALID_PRIORITIES.includes(priority) ? String(priority) : existing.priority;
  const nextCategory = category ? String(category).trim() : existing.category;
  const nextAssignee =
    assigned_to === undefined
      ? existing.assigned_to
      : assigned_to === null || assigned_to === ''
        ? null
        : Number(assigned_to);

  let resolvedAt = existing.resolved_at;
  let closedAt = existing.closed_at;
  let firstResponseAt = existing.first_response_at;

  if (nextStatus === 'Resolved' && !resolvedAt) {
    resolvedAt = nowIso;
  }
  if (nextStatus === 'Closed') {
    if (!resolvedAt) resolvedAt = nowIso;
    if (!closedAt) closedAt = nowIso;
  }
  if (nextStatus !== 'Open' && !firstResponseAt) {
    firstResponseAt = nowIso;
  }

  db.prepare(
    `UPDATE tickets
     SET status = ?, priority = ?, category = ?, assigned_to = ?,
         first_response_at = ?, resolved_at = ?, closed_at = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    nextStatus,
    nextPriority,
    nextCategory,
    nextAssignee,
    firstResponseAt,
    resolvedAt,
    closedAt,
    nowIso,
    ticketId
  );

  const histStmt = db.prepare(
    `INSERT INTO ticket_history (ticket_id, actor_id, action, field_name, old_value, new_value, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  if (nextStatus !== existing.status) {
    histStmt.run(ticketId, req.user!.id, 'Status Updated', 'status', existing.status, nextStatus, nowIso);
    db.prepare(
      `INSERT INTO notifications (user_id, ticket_id, title, message, type)
       VALUES (?, ?, ?, ?, 'status')`
    ).run(
      existing.requester_id,
      ticketId,
      `${existing.ticket_key} is now ${nextStatus}`,
      `Your ticket "${existing.title}" moved from ${existing.status} to ${nextStatus}.`
    );
  }

  if (nextPriority !== existing.priority) {
    histStmt.run(
      ticketId,
      req.user!.id,
      'Priority Updated',
      'priority',
      existing.priority,
      nextPriority,
      nowIso
    );
  }

  if (nextAssignee !== existing.assigned_to) {
    const newAssigneeRow = nextAssignee
      ? (db.prepare('SELECT name FROM users WHERE id = ?').get(nextAssignee) as
          | { name: string }
          | undefined)
      : undefined;
    const oldName = existing.assignee_name || 'Unassigned';
    const newName = newAssigneeRow?.name || 'Unassigned';
    histStmt.run(ticketId, req.user!.id, 'Assigned Agent', 'assigned_to', oldName, newName, nowIso);

    if (nextAssignee && nextAssignee !== req.user!.id) {
      db.prepare(
        `INSERT INTO notifications (user_id, ticket_id, title, message, type)
         VALUES (?, ?, ?, ?, 'assignment')`
      ).run(
        nextAssignee,
        ticketId,
        `Ticket Assigned: ${existing.ticket_key}`,
        `${req.user!.name} assigned "${existing.title}" to you.`
      );
    }
  }

  const updated = db.prepare(`${TICKET_SELECT} WHERE t.id = ?`).get(ticketId) as unknown as TicketRow;
  res.json({ ticket: enrichTicket(updated) });
});

router.post('/:id/comments', authenticate, (req: AuthRequest, res) => {
  const db = getDb();
  const ticketId = Number(req.params.id);
  const ticket = db.prepare(`${TICKET_SELECT} WHERE t.id = ?`).get(ticketId) as
    | TicketRow
    | undefined;

  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found' });
    return;
  }

  if (req.user!.role === 'requester' && ticket.requester_id !== req.user!.id) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const { body, is_internal = false } = req.body ?? {};
  if (!body || !String(body).trim()) {
    res.status(400).json({ error: 'Comment body is required' });
    return;
  }

  const internalFlag = req.user!.role === 'requester' ? 0 : is_internal ? 1 : 0;
  const nowIso = new Date().toISOString();

  const result = db
    .prepare(
      `INSERT INTO ticket_comments (ticket_id, author_id, body, is_internal, created_at)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(ticketId, req.user!.id, String(body).trim(), internalFlag, nowIso);

  if (req.user!.role !== 'requester' && !internalFlag && !ticket.first_response_at) {
    db.prepare('UPDATE tickets SET first_response_at = ?, updated_at = ? WHERE id = ?').run(
      nowIso,
      nowIso,
      ticketId
    );
  } else {
    db.prepare('UPDATE tickets SET updated_at = ? WHERE id = ?').run(nowIso, ticketId);
  }

  // Send notification to counterpart
  if (!internalFlag) {
    if (req.user!.role !== 'requester') {
      db.prepare(
        `INSERT INTO notifications (user_id, ticket_id, title, message, type)
         VALUES (?, ?, ?, ?, 'reply')`
      ).run(
        ticket.requester_id,
        ticketId,
        `New Reply on ${ticket.ticket_key}`,
        `${req.user!.name} commented on "${ticket.title}".`
      );
    } else if (ticket.assigned_to) {
      db.prepare(
        `INSERT INTO notifications (user_id, ticket_id, title, message, type)
         VALUES (?, ?, ?, ?, 'reply')`
      ).run(
        ticket.assigned_to,
        ticketId,
        `Requester Replied on ${ticket.ticket_key}`,
        `${req.user!.name} replied on "${ticket.title}".`
      );
    }
  }

  const created = db
    .prepare(
      `SELECT c.*, u.name AS author_name, u.role AS author_role, u.specialization AS author_specialization
       FROM ticket_comments c
       JOIN users u ON u.id = c.author_id
       WHERE c.id = ?`
    )
    .get(Number(result.lastInsertRowid));

  res.status(201).json({ comment: created });
});

router.post('/:id/csat', authenticate, (req: AuthRequest, res) => {
  const db = getDb();
  const ticketId = Number(req.params.id);
  const ticket = db.prepare(`${TICKET_SELECT} WHERE t.id = ?`).get(ticketId) as
    | TicketRow
    | undefined;

  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found' });
    return;
  }

  if (ticket.requester_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Only the ticket requester can submit CSAT feedback' });
    return;
  }

  if (ticket.status !== 'Resolved' && ticket.status !== 'Closed') {
    res.status(400).json({ error: 'CSAT feedback can only be submitted for Resolved or Closed tickets' });
    return;
  }

  const rating = Number(req.body?.rating);
  const comment = req.body?.comment ? String(req.body.comment).trim() : null;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ error: 'Rating must be an integer between 1 and 5' });
    return;
  }

  const nowIso = new Date().toISOString();
  db.prepare(
    `UPDATE tickets SET csat_rating = ?, csat_comment = ?, updated_at = ? WHERE id = ?`
  ).run(rating, comment, nowIso, ticketId);

  db.prepare(
    `INSERT INTO ticket_history (ticket_id, actor_id, action, field_name, old_value, new_value, created_at)
     VALUES (?, ?, 'CSAT Submitted', 'csat_rating', NULL, ?, ?)`
  ).run(ticketId, req.user!.id, `${rating} / 5`, nowIso);

  const updated = db.prepare(`${TICKET_SELECT} WHERE t.id = ?`).get(ticketId) as unknown as TicketRow;
  res.json({ ticket: enrichTicket(updated) });
});

router.post('/:id/confirm', authenticate, (req: AuthRequest, res) => {
  const db = getDb();
  const ticketId = Number(req.params.id);
  const ticket = db.prepare(`${TICKET_SELECT} WHERE t.id = ?`).get(ticketId) as
    | TicketRow
    | undefined;

  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found' });
    return;
  }

  if (ticket.requester_id !== req.user!.id && req.user!.role === 'requester') {
    res.status(403).json({ error: 'Only the ticket requester can confirm resolution' });
    return;
  }

  if (ticket.status !== 'Resolved') {
    res.status(400).json({ error: 'Only Resolved tickets can be confirmed and closed' });
    return;
  }

  const nowIso = new Date().toISOString();
  db.prepare(`UPDATE tickets SET status = 'Closed', closed_at = ?, updated_at = ? WHERE id = ?`).run(
    nowIso,
    nowIso,
    ticketId
  );

  db.prepare(
    `INSERT INTO ticket_history (ticket_id, actor_id, action, field_name, old_value, new_value, created_at)
     VALUES (?, ?, 'Resolution Confirmed', 'status', 'Resolved', 'Closed', ?)`
  ).run(ticketId, req.user!.id, nowIso);

  if (ticket.assigned_to && ticket.assigned_to !== req.user!.id) {
    db.prepare(
      `INSERT INTO notifications (user_id, ticket_id, title, message, type)
       VALUES (?, ?, ?, ?, 'status')`
    ).run(
      ticket.assigned_to,
      ticketId,
      `${ticket.ticket_key} Confirmed & Closed`,
      `${req.user!.name} confirmed the resolution on "${ticket.title}".`
    );
  }

  const updated = db.prepare(`${TICKET_SELECT} WHERE t.id = ?`).get(ticketId) as unknown as TicketRow;
  res.json({ ticket: enrichTicket(updated) });
});

router.post('/:id/reopen', authenticate, (req: AuthRequest, res) => {
  const db = getDb();
  const ticketId = Number(req.params.id);
  const ticket = db.prepare(`${TICKET_SELECT} WHERE t.id = ?`).get(ticketId) as
    | TicketRow
    | undefined;

  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found' });
    return;
  }

  if (req.user!.role === 'requester' && ticket.requester_id !== req.user!.id) {
    res.status(403).json({ error: 'Only the ticket requester or IT staff can reopen this ticket' });
    return;
  }

  if (ticket.status !== 'Resolved' && ticket.status !== 'Closed') {
    res.status(400).json({ error: 'Only Resolved or Closed tickets can be reopened' });
    return;
  }

  const reason = req.body?.reason ? String(req.body.reason).trim() : '';
  const nowIso = new Date().toISOString();

  db.prepare(
    `UPDATE tickets
     SET status = 'Open', resolved_at = NULL, closed_at = NULL, updated_at = ?
     WHERE id = ?`
  ).run(nowIso, ticketId);

  db.prepare(
    `INSERT INTO ticket_history (ticket_id, actor_id, action, field_name, old_value, new_value, created_at)
     VALUES (?, ?, 'Ticket Reopened', 'status', ?, 'Open', ?)`
  ).run(ticketId, req.user!.id, ticket.status, nowIso);

  if (reason) {
    db.prepare(
      `INSERT INTO ticket_comments (ticket_id, author_id, body, is_internal, created_at)
       VALUES (?, ?, ?, 0, ?)`
    ).run(ticketId, req.user!.id, `Reopened ticket: ${reason}`, nowIso);
  }

  if (ticket.assigned_to && ticket.assigned_to !== req.user!.id) {
    db.prepare(
      `INSERT INTO notifications (user_id, ticket_id, title, message, type)
       VALUES (?, ?, ?, ?, 'alert')`
    ).run(
      ticket.assigned_to,
      ticketId,
      `${ticket.ticket_key} Reopened`,
      `${req.user!.name} reopened "${ticket.title}".`
    );
  }

  const updated = db.prepare(`${TICKET_SELECT} WHERE t.id = ?`).get(ticketId) as unknown as TicketRow;
  res.json({ ticket: enrichTicket(updated) });
});

export default router;

