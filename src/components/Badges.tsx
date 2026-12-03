import type { SlaState, TicketPriority, TicketStatus } from '../types';

export function StatusBadge({ status }: { status: TicketStatus | string }) {
  const styles: Record<string, string> = {
    Open: 'bg-[#244B78]/10 text-[#142B4F] border-[#244B78]/25',
    Triaged: 'bg-slate-100 text-[#1C293A] border-[#E5E9EF]',
    'In Progress': 'bg-amber-50 text-amber-800 border-amber-200',
    'Waiting on User': 'bg-[#E4D4AE]/45 text-[#142B4F] border-[#C6A45C]/50',
    Resolved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Closed: 'bg-slate-100 text-[#718096] border-[#E5E9EF]',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
        styles[status] || 'bg-slate-100 text-[#1C293A] border-[#E5E9EF]'
      }`}
    >
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: TicketPriority | string }) {
  const styles: Record<string, string> = {
    Critical: 'bg-rose-50 text-rose-700 border-rose-200',
    High: 'bg-orange-50 text-orange-700 border-orange-200',
    Medium: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    Low: 'bg-slate-100 text-slate-600 border-slate-200',
  };

  const dotColors: Record<string, string> = {
    Critical: 'bg-rose-500',
    High: 'bg-orange-500',
    Medium: 'bg-yellow-500',
    Low: 'bg-slate-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
        styles[priority] || styles.Medium
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotColors[priority] || 'bg-slate-400'}`} />
      {priority}
    </span>
  );
}

export function SlaBadge({ sla }: { sla: SlaState }) {
  const config: Record<SlaState, { label: string; cls: string }> = {
    met: { label: 'SLA Met', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    on_track: { label: 'On Track', cls: 'bg-teal-50 text-teal-700 border-teal-200' },
    at_risk: { label: 'SLA At Risk', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
    breached: { label: 'SLA Breached', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  };
  const item = config[sla] || config.on_track;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${item.cls}`}>
      {item.label}
    </span>
  );
}

export function ServiceStatusBadge({ status }: { status: 'Operational' | 'Degraded' | 'Outage' }) {
  const styles = {
    Operational: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Degraded: 'bg-amber-50 text-amber-700 border-amber-200',
    Outage: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  const dots = {
    Operational: 'bg-emerald-500',
    Degraded: 'bg-amber-500',
    Outage: 'bg-rose-500',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[status]}`}
    >
      <span className={`w-2 h-2 rounded-full ${dots[status]}`} />
      {status}
    </span>
  );
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const absMins = Math.round(Math.abs(diffMs) / 60000);
  if (absMins < 1) return 'just now';
  if (absMins < 60) return diffMs >= 0 ? `${absMins}m ago` : `in ${absMins}m`;
  const absHours = Math.round(absMins / 60);
  if (absHours < 24) return diffMs >= 0 ? `${absHours}h ago` : `in ${absHours}h`;
  const absDays = Math.round(absHours / 24);
  return diffMs >= 0 ? `${absDays}d ago` : `in ${absDays}d`;
}

export function formatSlaCountdown(
  slaDueIso: string,
  status: TicketStatus | string,
  slaStatus: SlaState
): string {
  if (status === 'Resolved' || status === 'Closed') {
    return slaStatus === 'met' ? 'Target Met' : 'Resolved Late';
  }
  const diffMs = new Date(slaDueIso).getTime() - Date.now();
  const absMins = Math.round(Math.abs(diffMs) / 60000);
  const hours = Math.floor(absMins / 60);
  const mins = absMins % 60;
  const formatted = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  return diffMs < 0 ? `Overdue ${formatted}` : `${formatted} left`;
}

