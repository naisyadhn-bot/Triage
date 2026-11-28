import { Router } from 'express';
import { getDb } from '../db/database.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/overview', authenticate, requireRole('staff', 'admin'), (_req, res) => {
  const db = getDb();

  const tickets = db
    .prepare(
      `SELECT id, status, priority, category, assigned_to, sla_resolution_due, resolved_at, created_at, first_response_at, csat_rating
       FROM tickets`
    )
    .all() as {
    id: number;
    status: string;
    priority: string;
    category: string;
    assigned_to: number | null;
    sla_resolution_due: string;
    resolved_at: string | null;
    created_at: string;
    first_response_at: string | null;
    csat_rating: number | null;
  }[];

  const totalTickets = tickets.length;
  const unresolvedTickets = tickets.filter(
    (t) => t.status !== 'Resolved' && t.status !== 'Closed'
  ).length;
  const unassignedTickets = tickets.filter(
    (t) => !t.assigned_to && t.status !== 'Resolved' && t.status !== 'Closed'
  ).length;
  const resolvedTickets = totalTickets - unresolvedTickets;

  const now = Date.now();
  let breachedCount = 0;
  let atRiskCount = 0;
  let metOrOnTrackCount = 0;

  let resolutionHoursSum = 0;
  let resolutionSamples = 0;
  let firstResponseHoursSum = 0;
  let firstResponseSamples = 0;

  for (const t of tickets) {
    const due = new Date(t.sla_resolution_due).getTime();
    const created = new Date(t.created_at).getTime();

    if (t.first_response_at) {
      const fr = new Date(t.first_response_at).getTime();
      if (fr >= created) {
        firstResponseHoursSum += (fr - created) / (3600 * 1000);
        firstResponseSamples++;
      }
    }

    if (t.status === 'Resolved' || t.status === 'Closed') {
      const resolved = t.resolved_at ? new Date(t.resolved_at).getTime() : due;
      if (resolved <= due) {
        metOrOnTrackCount++;
      } else {
        breachedCount++;
      }
      if (resolved >= created) {
        resolutionHoursSum += (resolved - created) / (3600 * 1000);
        resolutionSamples++;
      }
    } else {
      if (now > due) {
        breachedCount++;
      } else if (due - now <= 4 * 3600 * 1000) {
        atRiskCount++;
        metOrOnTrackCount++;
      } else {
        metOrOnTrackCount++;
      }
    }
  }

  const slaComplianceRate =
    totalTickets > 0 ? Math.round((metOrOnTrackCount / totalTickets) * 100) : 100;
  const avgResolutionHours =
    resolutionSamples > 0 ? Number((resolutionHoursSum / resolutionSamples).toFixed(1)) : 0;
  const firstResponseAvgHours =
    firstResponseSamples > 0
      ? Number((firstResponseHoursSum / firstResponseSamples).toFixed(1))
      : 0;

  const rated = tickets.filter((t) => t.csat_rating !== null);
  const avgCsat =
    rated.length > 0
      ? Number(
          (rated.reduce((sum, t) => sum + Number(t.csat_rating), 0) / rated.length).toFixed(2)
        )
      : null;

  const csatDistribution = [5, 4, 3, 2, 1].map((rating) => ({
    rating,
    count: rated.filter((t) => Number(t.csat_rating) === rating).length,
  }));

  const byStatus = db
    .prepare('SELECT status AS label, COUNT(*) AS count FROM tickets GROUP BY status')
    .all();

  const byPriority = db
    .prepare(
      `SELECT priority AS label, COUNT(*) AS count
       FROM tickets
       GROUP BY priority
       ORDER BY CASE priority WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 ELSE 4 END`
    )
    .all();

  const byCategory = db
    .prepare(
      'SELECT category AS label, COUNT(*) AS count FROM tickets GROUP BY category ORDER BY count DESC'
    )
    .all();

  const staffWorkload = db
    .prepare(
      `SELECT
         u.id, u.name, u.specialization,
         SUM(CASE WHEN t.status NOT IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS open_assigned,
         SUM(CASE WHEN t.status IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS resolved_assigned,
         COUNT(t.id) AS total_assigned
       FROM users u
       LEFT JOIN tickets t ON t.assigned_to = u.id
       WHERE u.role IN ('staff', 'admin') AND u.is_active = 1
       GROUP BY u.id
       ORDER BY open_assigned DESC, u.name ASC`
    )
    .all();

  const serviceStats = db
    .prepare(
      `SELECT
         COUNT(*) AS total_services,
         SUM(CASE WHEN status = 'Operational' THEN 1 ELSE 0 END) AS operational_count,
         SUM(CASE WHEN status != 'Operational' THEN 1 ELSE 0 END) AS impacted_count
       FROM campus_services`
    )
    .get();

  const slaPolicies = db
    .prepare(
      `SELECT priority, response_hours, resolution_hours
       FROM sla_policies
       ORDER BY CASE priority WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 ELSE 4 END`
    )
    .all();

  const recentActivity = db
    .prepare(
      `SELECT h.id, h.ticket_id, tk.ticket_key, tk.title AS ticket_title,
              h.action, h.old_value, h.new_value, h.created_at, u.name AS actor_name
       FROM ticket_history h
       JOIN tickets tk ON tk.id = h.ticket_id
       JOIN users u ON u.id = h.actor_id
       ORDER BY h.created_at DESC
       LIMIT 8`
    )
    .all();

  // Last 5 days intake vs resolved trend
  const dailyTrend: { day: string; created: number; resolved: number }[] = [];
  for (let offset = 4; offset >= 0; offset--) {
    const d = new Date(now - offset * 24 * 3600 * 1000);
    const dayKey = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const createdCount = tickets.filter((t) => t.created_at.slice(0, 10) === dayKey).length;
    const resolvedCount = tickets.filter(
      (t) => t.resolved_at && t.resolved_at.slice(0, 10) === dayKey
    ).length;
    dailyTrend.push({ day: label, created: createdCount, resolved: resolvedCount });
  }

  res.json({
    kpis: {
      totalTickets,
      unresolvedTickets,
      unassignedTickets,
      resolvedTickets,
      breachedCount,
      atRiskCount,
      slaComplianceRate,
      avgResolutionHours,
      firstResponseAvgHours,
      avgCsat,
      csatResponses: rated.length,
    },
    byStatus,
    byPriority,
    byCategory,
    staffWorkload,
    serviceStats,
    csatDistribution,
    slaPolicies,
    recentActivity,
    dailyTrend,
  });
});

export default router;

