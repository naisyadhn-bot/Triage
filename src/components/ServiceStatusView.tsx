import { useEffect, useState } from 'react';
import {
  Activity,
  Server,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Plus,
  Database,
  Copy,
  ShieldAlert,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { CampusService, HealthStatus, Incident, User } from '../types';
import { ServiceStatusBadge, formatRelativeTime } from './Badges';

interface Props {
  currentUser: User | null;
  onStatusChanged?: () => void;
  onNotify?: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function ServiceStatusView({ currentUser, onStatusChanged, onNotify }: Props) {
  const [services, setServices] = useState<CampusService[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);

  // Incident simulation form (Staff/Admin)
  const [showSimulateForm, setShowSimulateForm] = useState(false);
  const [serviceId, setServiceId] = useState<string>('');
  const [incTitle, setIncTitle] = useState('');
  const [incSeverity, setIncSeverity] = useState<'Minor' | 'Major' | 'Critical'>('Major');
  const [incServiceStatus, setIncServiceStatus] = useState<'Degraded' | 'Outage'>('Outage');
  const [incDesc, setIncDesc] = useState('');

  // Resolve modal
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const [rcaSummary, setRcaSummary] = useState('');
  const [capaAction, setCapaAction] = useState('');
  const [stakeholderUpdate, setStakeholderUpdate] = useState('');

  const isStaffOrAdmin = currentUser?.role === 'staff' || currentUser?.role === 'admin';

  async function loadAll() {
    setLoading(true);
    try {
      const [svcRes, healthRes] = await Promise.all([
        apiFetch<{ services: CampusService[]; incidents: Incident[] }>('/api/services'),
        apiFetch<HealthStatus>('/api/health'),
      ]);
      setServices(svcRes.services);
      setIncidents(svcRes.incidents);
      setHealth(healthRes);
      if (svcRes.services.length > 0 && !serviceId) {
        setServiceId(String(svcRes.services[0].id));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleSimulateIncident(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch(`/api/services/${serviceId}/incidents`, {
      method: 'POST',
      body: JSON.stringify({
        title: incTitle,
        severity: incSeverity,
        service_status: incServiceStatus,
        description: incDesc,
      }),
    });
    setShowSimulateForm(false);
    setIncTitle('');
    setIncDesc('');
    await loadAll();
    onStatusChanged?.();
    onNotify?.('info', 'Simulated incident alert triggered.');
  }

  async function handleTransitionStatus(
    id: number,
    nextStatus: 'Investigating' | 'Identified' | 'Monitoring'
  ) {
    await apiFetch(`/api/services/incidents/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    await loadAll();
    onStatusChanged?.();
    onNotify?.('info', `Incident moved to ${nextStatus}.`);
  }

  async function handleResolveIncident(id: number) {
    await apiFetch(`/api/services/incidents/${id}/resolve`, {
      method: 'PATCH',
      body: JSON.stringify({
        rca_summary:
          rcaSummary.trim() ||
          'Root cause isolated and service restored. Health-check monitoring verified normal latency.',
        capa_action:
          capaAction.trim() ||
          'Implement automated threshold alert and pre-deployment failover verification.',
        stakeholder_update:
          stakeholderUpdate.trim() ||
          'Service has been fully restored and verified operational. Thank you for your patience.',
      }),
    });
    setResolvingId(null);
    setRcaSummary('');
    setCapaAction('');
    setStakeholderUpdate('');
    await loadAll();
    onStatusChanged?.();
    onNotify?.('success', 'Incident resolved with RCA & CAPA recorded.');
  }

  function copyStakeholderDraft(inc: Incident) {
    const draft = `[TRIAGE Service Notice — ${inc.status}]\nService: ${inc.service_name} (${inc.service_code})\nIncident: ${inc.title}\nSeverity: ${inc.severity}\nUpdate: ${inc.stakeholder_update || inc.description}\n${inc.rca_summary ? `Root Cause: ${inc.rca_summary}` : ''}`;
    navigator.clipboard?.writeText(draft);
    onNotify?.('info', 'Stakeholder incident update copied to clipboard.');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0B192C]">
            Campus Service Status &amp; Health Monitor
          </h1>
          <p className="text-sm text-slate-500">
            Live infrastructure uptime and campus service incident log.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0B192C] cursor-pointer shadow-xs transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Run Health Check
          </button>
          {isStaffOrAdmin && (
            <button
              type="button"
              onClick={() => setShowSimulateForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#B08420] text-[#0B192C] text-xs font-bold cursor-pointer shadow-xs transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Report Incident
            </button>
          )}
        </div>
      </div>

      {/* Live API / DB Health Card — Staff & Admin Only */}
      {isStaffOrAdmin && health && (
        <div className="bg-[#0B192C] text-white rounded-2xl p-5 border border-[#132743] shadow-sm">
          <div className="grid sm:grid-cols-4 gap-4 items-center">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  health.status === 'ok'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-amber-500/20 text-amber-400'
                }`}
              >
                <Server className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-slate-400">API Health (`/api/health`)</div>
                <div className="text-sm font-bold uppercase">
                  {health.status} • v{health.version}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Database className="w-5 h-5 text-[#D4AF37] shrink-0" />
              <div>
                <div className="text-xs text-slate-400">SQLite Database</div>
                <div className="text-sm font-semibold">
                  {health.database.connected ? 'Connected' : 'Down'} ({health.database.latencyMs} ms)
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-400">Records Monitored</div>
              <div className="text-sm font-semibold">
                {health.database.ticketCount} tickets • {health.database.incidentsCount ?? 0} incidents
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-400">Uptime / Memory</div>
              <div className="text-sm font-semibold">
                {health.uptimeSeconds}s • {health.memory.rssMb} MB RSS
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Incident Reporting Form */}
      {showSimulateForm && isStaffOrAdmin && (
        <form
          onSubmit={handleSimulateIncident}
          className="bg-rose-50/70 border border-rose-200 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-rose-900">
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            Report Service Incident
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <select
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-rose-200 bg-white text-sm"
            >
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={incSeverity}
              onChange={(e) => setIncSeverity(e.target.value as 'Minor' | 'Major' | 'Critical')}
              className="px-3 py-2 rounded-lg border border-rose-200 bg-white text-sm"
            >
              <option value="Minor">Severity: Minor</option>
              <option value="Major">Severity: Major</option>
              <option value="Critical">Severity: Critical</option>
            </select>
            <select
              value={incServiceStatus}
              onChange={(e) => setIncServiceStatus(e.target.value as 'Degraded' | 'Outage')}
              className="px-3 py-2 rounded-lg border border-rose-200 bg-white text-sm"
            >
              <option value="Degraded">Mark Service: Degraded</option>
              <option value="Outage">Mark Service: Outage</option>
            </select>
          </div>
          <input
            type="text"
            required
            value={incTitle}
            onChange={(e) => setIncTitle(e.target.value)}
            placeholder="Incident Title (e.g. PUIS Database Connection Pool Exhausted)"
            className="w-full px-3.5 py-2 rounded-lg border border-rose-200 bg-white text-sm"
          />
          <textarea
            required
            rows={2}
            value={incDesc}
            onChange={(e) => setIncDesc(e.target.value)}
            placeholder="Impact & symptoms observed..."
            className="w-full px-3.5 py-2 rounded-lg border border-rose-200 bg-white text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowSimulateForm(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
            >
              Trigger Incident Alert
            </button>
          </div>
        </form>
      )}

      {/* Services Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {services.map((svc) => (
          <div
            key={svc.id}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-mono font-bold text-slate-400">{svc.code}</span>
                <h3 className="text-sm font-bold text-slate-900">{svc.name}</h3>
              </div>
              <ServiceStatusBadge status={svc.status} />
            </div>
            <p className="text-xs text-slate-600">{svc.description}</p>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
              <span className="text-slate-500">30-Day Uptime</span>
              <span className="font-bold text-emerald-700">{svc.uptime_percent}%</span>
            </div>
          </div>
        ))}
      </div>

      {/* Incident History & Active RCA / CAPA */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Activity className="w-4 h-4 text-indigo-600" />
          {isStaffOrAdmin
            ? 'Incident Response, Root-Cause Analysis (RCA) & CAPA Log'
            : 'Service Incident & Maintenance Log'}
        </h2>

        <div className="space-y-3">
          {incidents.map((inc) => {
            const active = !inc.resolved_at;
            return (
              <div
                key={inc.id}
                className={`p-4 rounded-xl border ${
                  active ? 'border-amber-200 bg-amber-50/50' : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        active ? 'bg-amber-200 text-amber-900' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {inc.status}
                    </span>
                    <span className="text-xs font-semibold text-indigo-700">{inc.service_name}</span>
                    <span className="text-xs text-slate-500">({inc.severity})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {isStaffOrAdmin && (
                      <button
                        type="button"
                        onClick={() => copyStakeholderDraft(inc)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-600 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        Copy Update Draft
                      </button>
                    )}
                    <span className="text-xs text-slate-400">
                      Started {formatRelativeTime(inc.started_at)}
                    </span>
                  </div>
                </div>

                <div className="text-sm font-bold text-slate-900">{inc.title}</div>
                <p className="text-xs text-slate-600 mt-1">{inc.description}</p>

                {((isStaffOrAdmin && (inc.rca_summary || inc.capa_action)) || inc.stakeholder_update) && (
                  <div className="mt-3 grid sm:grid-cols-2 gap-2.5 text-xs">
                    {isStaffOrAdmin && inc.rca_summary && (
                      <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-slate-700">
                        <strong className="text-slate-900 block mb-0.5">Root Cause (RCA):</strong>
                        {inc.rca_summary}
                      </div>
                    )}
                    {isStaffOrAdmin && inc.capa_action && (
                      <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-slate-700">
                        <strong className="text-indigo-900 block mb-0.5">
                          Corrective &amp; Preventive Action (CAPA):
                        </strong>
                        {inc.capa_action}
                      </div>
                    )}
                    {inc.stakeholder_update && (
                      <div className="sm:col-span-2 p-2.5 rounded-lg bg-indigo-50/50 border border-indigo-100 text-slate-700">
                        <strong className="text-indigo-900">Stakeholder Notice:</strong>{' '}
                        {inc.stakeholder_update}
                      </div>
                    )}
                  </div>
                )}

                {active && isStaffOrAdmin && (
                  <div className="mt-3 pt-3 border-t border-amber-200/60 space-y-3">
                    {resolvingId === inc.id ? (
                      <div className="space-y-2.5 bg-white p-3.5 rounded-xl border border-slate-200">
                        <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                          <ShieldAlert className="w-4 h-4 text-emerald-600" />
                          Close Incident &amp; Document RCA / CAPA
                        </div>
                        <input
                          type="text"
                          value={rcaSummary}
                          onChange={(e) => setRcaSummary(e.target.value)}
                          placeholder="Root Cause Analysis (RCA): Why did the incident happen?"
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                        <input
                          type="text"
                          value={capaAction}
                          onChange={(e) => setCapaAction(e.target.value)}
                          placeholder="CAPA Plan: Preventive action to stop recurrence..."
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                        <input
                          type="text"
                          value={stakeholderUpdate}
                          onChange={(e) => setStakeholderUpdate(e.target.value)}
                          placeholder="Stakeholder Update Message (optional)..."
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setResolvingId(null)}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResolveIncident(inc.id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            Confirm Resolve &amp; Save RCA
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        {(['Investigating', 'Identified', 'Monitoring'] as const).map((step) => (
                          <button
                            key={step}
                            type="button"
                            disabled={inc.status === step}
                            onClick={() => handleTransitionStatus(inc.id, step)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                              inc.status === step
                                ? 'bg-amber-200 border-amber-300 text-amber-900'
                                : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            Mark {step}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setResolvingId(inc.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer ml-auto"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Resolve &amp; Record RCA / CAPA
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
