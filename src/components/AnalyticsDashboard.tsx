import { useEffect, useState } from 'react';
import {
  Ticket as TicketIcon,
  AlertTriangle,
  CheckCircle2,
  Star,
  Clock,
  Download,
  Users,
  Activity,
  Printer,
  ShieldCheck,
  TrendingUp,
  History,
} from 'lucide-react';
import { apiFetch, downloadTicketsCsv } from '../lib/api';
import type { AnalyticsOverview, Ticket, User } from '../types';
import { PriorityBadge, SlaBadge, StatusBadge, formatRelativeTime, formatSlaCountdown } from './Badges';

interface Props {
  currentUser: User;
  onNavigateTickets: (filter?: {
    status?: string;
    sla_status?: string;
    assigned_to?: string;
  }) => void;
  onNavigateStatus: () => void;
  onSelectTicket?: (id: number) => void;
}

const PRIORITY_RANK: Record<string, number> = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
};

export function AnalyticsDashboard({
  currentUser,
  onNavigateTickets,
  onNavigateStatus,
  onSelectTicket,
}: Props) {
  const isAdmin = currentUser.role === 'admin';
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [staffTickets, setStaffTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    if (isAdmin) {
      apiFetch<AnalyticsOverview>('/api/analytics/overview')
        .then(setData)
        .finally(() => setLoading(false));
    } else {
      apiFetch<{ tickets: Ticket[] }>(`/api/tickets?assigned_to=${currentUser.id}`)
        .then((res) => setStaffTickets(res.tickets))
        .finally(() => setLoading(false));
    }
  }, [isAdmin, currentUser.id]);

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        {isAdmin ? 'Loading operations dashboard...' : 'Loading support workspace...'}
      </div>
    );
  }

  if (!isAdmin) {
    const activeTickets = staffTickets.filter(
      (t) => t.status !== 'Resolved' && t.status !== 'Closed'
    );
    const dueSoonTickets = activeTickets.filter(
      (t) => t.sla_status === 'at_risk' || t.sla_status === 'breached'
    );
    const resolvedTickets = staffTickets.filter(
      (t) => t.status === 'Resolved' || t.status === 'Closed'
    );
    const ratedTickets = staffTickets.filter((t) => t.csat_rating !== null);
    const avgCsat =
      ratedTickets.length > 0
        ? (
            ratedTickets.reduce((sum, t) => sum + (t.csat_rating ?? 0), 0) / ratedTickets.length
          ).toFixed(2)
        : null;

    const prioritizedQueue = [...activeTickets].sort((a, b) => {
      const slaScore = (s: Ticket['sla_status']) =>
        s === 'breached' ? 0 : s === 'at_risk' ? 1 : 2;
      const slaDiff = slaScore(a.sla_status) - slaScore(b.sla_status);
      if (slaDiff !== 0) return slaDiff;
      return (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
    });

    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-[#0B192C] tracking-tight">My Support Workspace</h1>
          <button
            type="button"
            onClick={() => onNavigateTickets({ assigned_to: 'me' })}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200/80 hover:border-[#C6972C] text-xs font-semibold text-[#0B192C] cursor-pointer shadow-xs transition"
          >
            Open Full Queue →
          </button>
        </div>

        {/* Personal Staff KPIs */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onNavigateTickets({ assigned_to: 'me', status: 'Unresolved' })}
            className="text-left bg-white p-5 rounded-2xl border border-slate-200/80 hover:border-[#C6972C] transition cursor-pointer shadow-xs"
          >
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Assigned to Me</span>
              <span className="w-2 h-2 rounded-full bg-indigo-500" />
            </div>
            <div className="text-3xl font-bold text-[#0B192C]">{activeTickets.length}</div>
            <div className="text-xs text-slate-500 mt-1">Active tickets in your queue</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTickets({ assigned_to: 'me', sla_status: 'at_risk' })}
            className="text-left bg-white p-5 rounded-2xl border border-slate-200/80 hover:border-rose-300 transition cursor-pointer shadow-xs"
          >
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Due Soon</span>
              <span className="w-2 h-2 rounded-full bg-rose-500" />
            </div>
            <div className="text-3xl font-bold text-rose-600">{dueSoonTickets.length}</div>
            <div className="text-xs text-slate-500 mt-1">At-risk or SLA breached</div>
          </button>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Resolved by Me</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            </div>
            <div className="text-3xl font-bold text-emerald-600">{resolvedTickets.length}</div>
            <div className="text-xs text-slate-500 mt-1">Completed support requests</div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">My CSAT</span>
              <Star className="w-4 h-4 text-[#D4AF37] fill-[#D4AF37]" />
            </div>
            <div className="text-3xl font-bold text-[#0B192C]">
              {avgCsat ? `${avgCsat}/5` : '—'}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {ratedTickets.length > 0 ? `From ${ratedTickets.length} rating(s)` : 'No ratings yet'}
            </div>
          </div>
        </div>

        {/* Actionable Priority Ticket List */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0B192C]">Actionable Priority Queue</h2>
            <span className="text-xs text-slate-500">{prioritizedQueue.length} active</span>
          </div>

          {prioritizedQueue.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No active tickets currently assigned to you.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {prioritizedQueue.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTicket?.(t.id)}
                  className="w-full text-left px-6 py-4 hover:bg-slate-50/80 transition flex flex-wrap items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#0B192C]">
                        {t.ticket_key}
                      </span>
                      <PriorityBadge priority={t.priority} />
                      <StatusBadge status={t.status} />
                      <SlaBadge sla={t.sla_status} />
                    </div>
                    <div className="text-sm font-semibold text-slate-900 truncate">{t.title}</div>
                    <div className="text-xs text-slate-500">
                      {t.requester_name} • {t.location || t.category}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-semibold text-slate-700">
                      {formatSlaCountdown(t.sla_resolution_due, t.status, t.sla_status)}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Updated {formatRelativeTime(t.updated_at)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        Unable to load operations dashboard.
      </div>
    );
  }

  const {
    kpis,
    byStatus,
    byPriority,
    byCategory,
    staffWorkload,
    serviceStats,
    csatDistribution = [],
    slaPolicies = [],
    recentActivity = [],
    dailyTrend = [],
  } = data;

  const maxCategory = Math.max(...byCategory.map((c) => c.count), 1);
  const maxWorkload = Math.max(...staffWorkload.map((s) => s.open_assigned), 1);
  const maxTrend = Math.max(...dailyTrend.flatMap((d) => [d.created, d.resolved]), 1);
  const maxCsatCount = Math.max(...csatDistribution.map((c) => c.count), 1);

  const circumference = 2 * Math.PI * 38;
  const slaStrokeDash = (kpis.slaComplianceRate / 100) * circumference;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-[#0B192C] tracking-tight">IT Operations Dashboard</h1>
        <div className="flex items-center gap-2.5 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-sm font-semibold text-slate-700 cursor-pointer shadow-2xs"
          >
            <Printer className="w-4 h-4 text-slate-600" />
            Print Report
          </button>
          <button
            type="button"
            onClick={() => downloadTicketsCsv()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-sm font-semibold text-slate-700 cursor-pointer shadow-2xs"
          >
            <Download className="w-4 h-4 text-indigo-600" />
            Export Tickets CSV
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTickets({ status: 'Unresolved' })}
          className="text-left bg-white p-5 rounded-2xl border border-slate-200 hover:border-indigo-300 transition cursor-pointer shadow-2xs"
        >
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Unresolved</span>
            <TicketIcon className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-3xl font-bold text-slate-900">{kpis.unresolvedTickets}</div>
          <div className="text-xs text-slate-500 mt-1">
            {kpis.unassignedTickets} unassigned in queue
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTickets({ sla_status: 'breached' })}
          className="text-left bg-white p-5 rounded-2xl border border-slate-200 hover:border-rose-300 transition cursor-pointer shadow-2xs"
        >
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">SLA Alerts</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-3xl font-bold text-rose-600">{kpis.breachedCount}</div>
          <div className="text-xs text-slate-500 mt-1">
            +{kpis.atRiskCount} tickets at risk (&lt;4h)
          </div>
        </button>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">SLA Compliance</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-3xl font-bold text-emerald-600">{kpis.slaComplianceRate}%</div>
          <div className="text-xs text-slate-500 mt-1">
            {kpis.resolvedTickets} of {kpis.totalTickets} resolved
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Avg Speed</span>
            <Clock className="w-4 h-4 text-sky-500" />
          </div>
          <div className="text-3xl font-bold text-slate-900">{kpis.avgResolutionHours}h</div>
          <div className="text-xs text-slate-500 mt-1">
            1st response avg: {kpis.firstResponseAvgHours ?? 0}h
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Customer Satisfaction (CSAT)</span>
            <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
          </div>
          <div className="text-3xl font-bold text-slate-900">
            {kpis.avgCsat ? `${kpis.avgCsat}/5` : '—'}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            From {kpis.csatResponses} user ratings
          </div>
        </div>
      </div>

      {/* Visual Charts Row: SLA Ring + 5-Day Intake Trend + CSAT Breakdown */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* SLA Ring Gauge */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs flex items-center gap-5">
          <div className="relative w-24 h-24 shrink-0">
            <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90">
              <circle
                cx="48"
                cy="48"
                r="38"
                stroke="#f1f5f9"
                strokeWidth="10"
                fill="none"
              />
              <circle
                cx="48"
                cy="48"
                r="38"
                stroke={kpis.slaComplianceRate >= 85 ? '#10b981' : '#f59e0b'}
                strokeWidth="10"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`${slaStrokeDash} ${circumference}`}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-bold text-slate-900">{kpis.slaComplianceRate}%</span>
              <span className="text-[10px] text-slate-400 font-semibold">SLA</span>
            </div>
          </div>
          <div className="space-y-1.5 min-w-0">
            <h2 className="text-sm font-bold text-slate-900">SLA Governance Health</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Tracks tickets resolved or progressing within SLA deadlines across all priority tiers.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                {kpis.totalTickets - kpis.breachedCount} On Target
              </span>
              {kpis.breachedCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-semibold">
                  {kpis.breachedCount} Breached
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 5-Day Intake vs Resolved Chart */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-indigo-600" />
              5-Day Intake vs Resolved
            </h2>
            <div className="flex items-center gap-3 text-[10px] font-semibold">
              <span className="flex items-center gap-1 text-indigo-600">
                <span className="w-2 h-2 rounded-xs bg-indigo-500" /> Intake
              </span>
              <span className="flex items-center gap-1 text-emerald-600">
                <span className="w-2 h-2 rounded-xs bg-emerald-500" /> Resolved
              </span>
            </div>
          </div>
          <div className="grid grid-cols-5 gap-2 items-end h-24 pt-2">
            {dailyTrend.map((d) => (
              <div key={d.day} className="flex flex-col items-center gap-1 h-full justify-end">
                <div className="flex items-end gap-1 h-16 w-full justify-center">
                  <div
                    title={`Created: ${d.created}`}
                    className="w-3 bg-indigo-500 rounded-t transition-all"
                    style={{
                      height: `${Math.max(Math.round((d.created / maxTrend) * 100), d.created > 0 ? 18 : 6)}%`,
                    }}
                  />
                  <div
                    title={`Resolved: ${d.resolved}`}
                    className="w-3 bg-emerald-500 rounded-t transition-all"
                    style={{
                      height: `${Math.max(Math.round((d.resolved / maxTrend) * 100), d.resolved > 0 ? 18 : 6)}%`,
                    }}
                  />
                </div>
                <span className="text-[10px] text-slate-500 font-medium">{d.day}</span>
              </div>
            ))}
          </div>
        </div>

        {/* CSAT Distribution */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
              CSAT Distribution
            </h2>
            <span className="text-xs font-bold text-amber-700">
              {kpis.avgCsat ? `${kpis.avgCsat} avg` : 'No ratings'}
            </span>
          </div>
          <div className="space-y-1.5">
            {csatDistribution.map((row) => (
              <div key={row.rating} className="flex items-center gap-2 text-xs">
                <span className="w-8 font-semibold text-slate-600">{row.rating}★</span>
                <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 rounded-full"
                    style={{
                      width: `${row.count > 0 ? Math.round((row.count / maxCsatCount) * 100) : 0}%`,
                    }}
                  />
                </div>
                <span className="w-5 text-right font-bold text-slate-700">{row.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main Analytics Grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Staff Workload Distribution */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-600" />
                IT Staff Workload &amp; Capacity
              </h2>
              <p className="text-xs text-slate-500">
                Active open tickets assigned per IT helpdesk staff member (click to filter queue)
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {staffWorkload.map((member) => {
              const pct = Math.round((member.open_assigned / maxWorkload) * 100);
              const overloaded = member.open_assigned >= 4;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => onNavigateTickets({ assigned_to: String(member.id) })}
                  className="w-full text-left p-2 -mx-2 rounded-xl hover:bg-slate-50 transition cursor-pointer space-y-1.5"
                >
                  <div className="flex items-center justify-between text-sm">
                    <div>
                      <span className="font-semibold text-slate-800">{member.name}</span>
                      {member.specialization && (
                        <span className="text-xs text-slate-400 ml-2">
                          ({member.specialization})
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-medium text-slate-600">
                      <span
                        className={
                          overloaded ? 'text-rose-600 font-bold' : 'text-indigo-700 font-bold'
                        }
                      >
                        {member.open_assigned} active
                      </span>{' '}
                      • {member.resolved_assigned} resolved
                    </div>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        overloaded ? 'bg-rose-500' : 'bg-indigo-600'
                      }`}
                      style={{ width: `${Math.max(pct, member.open_assigned > 0 ? 12 : 3)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Service Health + SLA Policy Targets */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-600" />
                Campus Services
              </h2>
              <button
                type="button"
                onClick={onNavigateStatus}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                Manage →
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-2xl font-bold text-emerald-700">
                  {serviceStats.operational_count}
                </div>
                <div className="text-xs text-emerald-800">Operational</div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-2xl font-bold text-amber-700">
                  {serviceStats.impacted_count}
                </div>
                <div className="text-xs text-amber-800">Degraded / Outage</div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              Active SLA Targets
            </h2>
            <div className="space-y-2 text-xs">
              {slaPolicies.map((pol) => (
                <div
                  key={pol.priority}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-100"
                >
                  <span className="font-bold text-slate-800">{pol.priority}</span>
                  <span className="text-slate-600">
                    Resp <strong>{pol.response_hours}h</strong> • Res{' '}
                    <strong>{pol.resolution_hours}h</strong>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Category, Priority & Pipeline + Recent Audit Feed */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900 mb-4">Tickets by Category</h2>
          <div className="space-y-3">
            {byCategory.map((cat) => (
              <div key={cat.label} className="space-y-1">
                <div className="flex justify-between text-xs font-medium text-slate-700">
                  <span>{cat.label}</span>
                  <span className="font-bold">{cat.count}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-sky-500 rounded-full"
                    style={{ width: `${Math.round((cat.count / maxCategory) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              By Priority
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {byPriority.map((p) => {
                const badgeCls =
                  p.label === 'Critical'
                    ? 'bg-rose-500'
                    : p.label === 'High'
                      ? 'bg-orange-500'
                      : p.label === 'Medium'
                        ? 'bg-yellow-500'
                        : 'bg-slate-400';
                return (
                  <div
                    key={p.label}
                    className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-slate-50"
                  >
                    <span className="flex items-center gap-1.5 text-slate-700 font-medium">
                      <span className={`w-2 h-2 rounded-full ${badgeCls}`} />
                      {p.label}
                    </span>
                    <span className="font-bold text-slate-900">{p.count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900 mb-4">Pipeline Status Breakdown</h2>
          <div className="grid grid-cols-2 gap-3">
            {byStatus.map((st) => (
              <button
                key={st.label}
                type="button"
                onClick={() => onNavigateTickets({ status: st.label })}
                className="p-3 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200 text-left transition cursor-pointer"
              >
                <div className="text-xl font-bold text-slate-900">{st.count}</div>
                <div className="text-xs text-slate-600 mt-0.5">{st.label}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Live System Audit Feed */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-4">
            <History className="w-4 h-4 text-indigo-600" />
            Recent Audit Activity
          </h2>
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {recentActivity.map((act) => (
              <div
                key={act.id}
                onClick={() => onSelectTicket?.(act.ticket_id)}
                className={`p-2.5 rounded-xl border border-slate-100 bg-slate-50/70 text-xs ${
                  onSelectTicket ? 'hover:border-indigo-200 cursor-pointer' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-indigo-600">{act.ticket_key}</span>
                  <span className="text-[10px] text-slate-400">
                    {formatRelativeTime(act.created_at)}
                  </span>
                </div>
                <div className="text-slate-700 mt-0.5">
                  <strong>{act.actor_name}</strong> — {act.action}
                  {act.new_value ? ` (${act.new_value})` : ''}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
