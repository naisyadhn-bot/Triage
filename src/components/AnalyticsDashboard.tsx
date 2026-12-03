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
import { Button, Card, LoadingState, PageHeader, StatCard } from './ui';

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
      <LoadingState
        message={isAdmin ? 'Loading operations dashboard...' : 'Loading support workspace...'}
      />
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
        <PageHeader
          title="My Support Workspace"
          actions={
            <Button
              type="button"
              variant="secondary"
              onClick={() => onNavigateTickets({ assigned_to: 'me' })}
            >
              Open Full Queue →
            </Button>
          }
        />

        {/* Personal Staff KPIs */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Assigned to Me"
            value={activeTickets.length}
            subtext="Active tickets in your queue"
            icon={<TicketIcon className="w-4 h-4 text-[#244B78]" />}
            onClick={() => onNavigateTickets({ assigned_to: 'me', status: 'Unresolved' })}
          />
          <StatCard
            label="Due Soon"
            value={dueSoonTickets.length}
            subtext="At-risk or SLA breached"
            valueClassName="text-rose-700"
            icon={<AlertTriangle className="w-4 h-4 text-rose-600" />}
            onClick={() => onNavigateTickets({ assigned_to: 'me', sla_status: 'at_risk' })}
          />
          <StatCard
            label="Resolved by Me"
            value={resolvedTickets.length}
            subtext="Completed support requests"
            valueClassName="text-emerald-700"
            icon={<CheckCircle2 className="w-4 h-4 text-emerald-600" />}
          />
          <StatCard
            label="My CSAT"
            value={avgCsat ? `${avgCsat}/5` : '—'}
            subtext={
              ratedTickets.length > 0 ? `From ${ratedTickets.length} rating(s)` : 'No ratings yet'
            }
            icon={<Star className="w-4 h-4 text-[#C6A45C] fill-[#C6A45C]" />}
          />
        </div>

        {/* Actionable Priority Ticket List */}
        <Card className="overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5E9EF] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#1C293A]">Actionable Priority Queue</h2>
            <span className="text-xs font-medium text-[#718096]">
              {prioritizedQueue.length} active
            </span>
          </div>

          {prioritizedQueue.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#718096]">
              No active tickets currently assigned to you.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E9EF]">
              {prioritizedQueue.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTicket?.(t.id)}
                  className="w-full text-left px-6 py-4 hover:bg-[#F7F8FA] transition flex flex-wrap items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#142B4F]">
                        {t.ticket_key}
                      </span>
                      <PriorityBadge priority={t.priority} />
                      <StatusBadge status={t.status} />
                      <SlaBadge sla={t.sla_status} />
                    </div>
                    <div className="text-sm font-medium text-[#1C293A] truncate">{t.title}</div>
                    <div className="text-xs text-[#718096]">
                      {t.requester_name} • {t.location || t.category}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-medium text-[#1C293A]">
                      {formatSlaCountdown(t.sla_resolution_due, t.status, t.sla_status)}
                    </div>
                    <div className="text-[11px] text-[#718096]">
                      Updated {formatRelativeTime(t.updated_at)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>
    );
  }

  if (!data) {
    return <LoadingState message="Unable to load operations dashboard." />;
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
      <PageHeader
        title="IT Operations Dashboard"
        actions={
          <div className="flex items-center gap-2.5 print:hidden">
            <Button type="button" variant="secondary" onClick={() => window.print()}>
              <Printer className="w-4 h-4 text-[#718096]" />
              Print Report
            </Button>
            <Button type="button" variant="primary" onClick={() => downloadTicketsCsv()}>
              <Download className="w-4 h-4" />
              Export Tickets CSV
            </Button>
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          label="Unresolved"
          value={kpis.unresolvedTickets}
          subtext={`${kpis.unassignedTickets} unassigned in queue`}
          icon={<TicketIcon className="w-4 h-4 text-[#244B78]" />}
          onClick={() => onNavigateTickets({ status: 'Unresolved' })}
        />
        <StatCard
          label="SLA Alerts"
          value={kpis.breachedCount}
          subtext={`+${kpis.atRiskCount} tickets at risk (<4h)`}
          valueClassName="text-rose-700"
          icon={<AlertTriangle className="w-4 h-4 text-rose-600" />}
          onClick={() => onNavigateTickets({ sla_status: 'breached' })}
        />
        <StatCard
          label="SLA Compliance"
          value={`${kpis.slaComplianceRate}%`}
          subtext={`${kpis.resolvedTickets} of ${kpis.totalTickets} resolved`}
          valueClassName="text-emerald-700"
          icon={<CheckCircle2 className="w-4 h-4 text-emerald-600" />}
        />
        <StatCard
          label="Avg Speed"
          value={`${kpis.avgResolutionHours}h`}
          subtext={`1st response avg: ${kpis.firstResponseAvgHours ?? 0}h`}
          icon={<Clock className="w-4 h-4 text-[#244B78]" />}
        />
        <StatCard
          label="Customer Satisfaction (CSAT)"
          value={kpis.avgCsat ? `${kpis.avgCsat}/5` : '—'}
          subtext={`From ${kpis.csatResponses} user ratings`}
          icon={<Star className="w-4 h-4 text-[#C6A45C] fill-[#C6A45C]" />}
        />
      </div>

      {/* Visual Charts Row: SLA Ring + 5-Day Intake Trend + CSAT Breakdown */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* SLA Ring Gauge */}
        <Card className="p-6 flex items-center gap-5">
          <div className="relative w-24 h-24 shrink-0">
            <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90">
              <circle
                cx="48"
                cy="48"
                r="38"
                stroke="#E5E9EF"
                strokeWidth="10"
                fill="none"
              />
              <circle
                cx="48"
                cy="48"
                r="38"
                stroke={kpis.slaComplianceRate >= 85 ? '#10b981' : '#C6A45C'}
                strokeWidth="10"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`${slaStrokeDash} ${circumference}`}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-semibold text-[#142B4F]">{kpis.slaComplianceRate}%</span>
              <span className="text-[10px] text-[#718096] font-semibold">SLA</span>
            </div>
          </div>
          <div className="space-y-1.5 min-w-0">
            <h2 className="text-sm font-semibold text-[#1C293A]">SLA Governance Health</h2>
            <p className="text-xs text-[#718096] leading-relaxed">
              Tracks tickets resolved or progressing within SLA deadlines across all priority tiers.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                {kpis.totalTickets - kpis.breachedCount} On Target
              </span>
              {kpis.breachedCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 font-medium">
                  {kpis.breachedCount} Breached
                </span>
              )}
            </div>
          </div>
        </Card>

        {/* 5-Day Intake vs Resolved Chart */}
        <Card className="p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#1C293A] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#244B78]" />
              5-Day Intake vs Resolved
            </h2>
            <div className="flex items-center gap-3 text-[10px] font-semibold">
              <span className="flex items-center gap-1 text-[#142B4F]">
                <span className="w-2 h-2 rounded-xs bg-[#244B78]" /> Intake
              </span>
              <span className="flex items-center gap-1 text-emerald-700">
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
                    className="w-3 bg-[#244B78] rounded-t transition-all"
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
                <span className="text-[10px] text-[#718096] font-medium">{d.day}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* CSAT Distribution */}
        <Card className="p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#1C293A] flex items-center gap-2">
              <Star className="w-4 h-4 text-[#C6A45C] fill-[#C6A45C]" />
              CSAT Distribution
            </h2>
            <span className="text-xs font-semibold text-[#142B4F]">
              {kpis.avgCsat ? `${kpis.avgCsat} avg` : 'No ratings'}
            </span>
          </div>
          <div className="space-y-1.5">
            {csatDistribution.map((row) => (
              <div key={row.rating} className="flex items-center gap-2 text-xs">
                <span className="w-8 font-medium text-[#718096]">{row.rating}★</span>
                <div className="flex-1 h-2 rounded-full bg-[#F7F8FA] border border-[#E5E9EF] overflow-hidden">
                  <div
                    className="h-full bg-[#C6A45C] rounded-full"
                    style={{
                      width: `${row.count > 0 ? Math.round((row.count / maxCsatCount) * 100) : 0}%`,
                    }}
                  />
                </div>
                <span className="w-5 text-right font-semibold text-[#1C293A]">{row.count}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Main Analytics Grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Staff Workload Distribution */}
        <Card className="lg:col-span-2 p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-sm font-semibold text-[#1C293A] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#244B78]" />
                IT Staff Workload &amp; Capacity
              </h2>
              <p className="text-xs text-[#718096] mt-0.5">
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
                  className="w-full text-left p-2.5 -mx-2.5 rounded-lg hover:bg-[#F7F8FA] transition cursor-pointer space-y-1.5"
                >
                  <div className="flex items-center justify-between text-sm">
                    <div>
                      <span className="font-medium text-[#1C293A]">{member.name}</span>
                      {member.specialization && (
                        <span className="text-xs text-[#718096] ml-2">
                          ({member.specialization})
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-medium text-[#718096]">
                      <span
                        className={
                          overloaded ? 'text-rose-700 font-semibold' : 'text-[#142B4F] font-semibold'
                        }
                      >
                        {member.open_assigned} active
                      </span>{' '}
                      • {member.resolved_assigned} resolved
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#F7F8FA] border border-[#E5E9EF] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        overloaded ? 'bg-rose-500' : 'bg-[#244B78]'
                      }`}
                      style={{ width: `${Math.max(pct, member.open_assigned > 0 ? 12 : 3)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Service Health + SLA Policy Targets */}
        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#1C293A] flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-600" />
                Campus Services
              </h2>
              <button
                type="button"
                onClick={onNavigateStatus}
                className="text-xs font-medium text-[#244B78] hover:text-[#142B4F] cursor-pointer"
              >
                Manage →
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                <div className="text-xl font-semibold text-emerald-800">
                  {serviceStats.operational_count}
                </div>
                <div className="text-xs text-emerald-700">Operational</div>
              </div>
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                <div className="text-xl font-semibold text-amber-800">
                  {serviceStats.impacted_count}
                </div>
                <div className="text-xs text-amber-700">Degraded / Outage</div>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="text-sm font-semibold text-[#1C293A] flex items-center gap-2 mb-3">
              <ShieldCheck className="w-4 h-4 text-[#244B78]" />
              Active SLA Targets
            </h2>
            <div className="space-y-2 text-xs">
              {slaPolicies.map((pol) => (
                <div
                  key={pol.priority}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F7F8FA] border border-[#E5E9EF]"
                >
                  <span className="font-semibold text-[#1C293A]">{pol.priority}</span>
                  <span className="text-[#718096]">
                    Resp <strong className="text-[#1C293A]">{pol.response_hours}h</strong> • Res{' '}
                    <strong className="text-[#1C293A]">{pol.resolution_hours}h</strong>
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Category, Priority & Pipeline + Recent Audit Feed */}
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="p-6">
          <h2 className="text-sm font-semibold text-[#1C293A] mb-4">Tickets by Category</h2>
          <div className="space-y-3">
            {byCategory.map((cat) => (
              <div key={cat.label} className="space-y-1">
                <div className="flex justify-between text-xs font-medium text-[#1C293A]">
                  <span>{cat.label}</span>
                  <span className="font-semibold">{cat.count}</span>
                </div>
                <div className="h-2 rounded-full bg-[#F7F8FA] border border-[#E5E9EF] overflow-hidden">
                  <div
                    className="h-full bg-[#244B78] rounded-full"
                    style={{ width: `${Math.round((cat.count / maxCategory) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 pt-4 border-t border-[#E5E9EF]">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#718096] mb-3">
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
                        ? 'bg-[#C6A45C]'
                        : 'bg-slate-400';
                return (
                  <div
                    key={p.label}
                    className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-[#F7F8FA] border border-[#E5E9EF]"
                  >
                    <span className="flex items-center gap-1.5 text-[#1C293A] font-medium">
                      <span className={`w-2 h-2 rounded-full ${badgeCls}`} />
                      {p.label}
                    </span>
                    <span className="font-semibold text-[#1C293A]">{p.count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-sm font-semibold text-[#1C293A] mb-4">Pipeline Status Breakdown</h2>
          <div className="grid grid-cols-2 gap-3">
            {byStatus.map((st) => (
              <button
                key={st.label}
                type="button"
                onClick={() => onNavigateTickets({ status: st.label })}
                className="p-3 rounded-lg bg-[#F7F8FA] hover:border-[#244B78]/40 border border-[#E5E9EF] text-left transition cursor-pointer"
              >
                <div className="text-xl font-semibold text-[#142B4F]">{st.count}</div>
                <div className="text-xs text-[#718096] mt-0.5">{st.label}</div>
              </button>
            ))}
          </div>
        </Card>

        {/* Live System Audit Feed */}
        <Card className="p-6">
          <h2 className="text-sm font-semibold text-[#1C293A] flex items-center gap-2 mb-4">
            <History className="w-4 h-4 text-[#244B78]" />
            Recent Audit Activity
          </h2>
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {recentActivity.map((act) => (
              <div
                key={act.id}
                onClick={() => onSelectTicket?.(act.ticket_id)}
                className={`p-2.5 rounded-lg border border-[#E5E9EF] bg-[#F7F8FA] text-xs ${
                  onSelectTicket ? 'hover:border-[#244B78]/40 cursor-pointer transition' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[#142B4F]">{act.ticket_key}</span>
                  <span className="text-[10px] text-[#718096]">
                    {formatRelativeTime(act.created_at)}
                  </span>
                </div>
                <div className="text-[#1C293A] mt-0.5">
                  <strong>{act.actor_name}</strong> — {act.action}
                  {act.new_value ? ` (${act.new_value})` : ''}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
