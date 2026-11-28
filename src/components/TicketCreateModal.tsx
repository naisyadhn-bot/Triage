import { useEffect, useState } from 'react';
import { X, BookOpen, Clock, AlertCircle, Sparkles, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { CampusService, CrmRequester, KbArticle, Ticket, TicketPriority, User } from '../types';

interface Props {
  currentUser?: User;
  preselectedRequesterId?: number | null;
  onClose: () => void;
  onCreated: (ticket: Ticket) => void;
  onDeflected?: () => void;
}

const CATEGORIES = [
  'Network & Wi-Fi',
  'LMS & Portal',
  'Hardware & Lab',
  'Account & SSO',
  'Software & Email',
];

const SLA_PREVIEW: Record<TicketPriority, { response: string; resolution: string }> = {
  Critical: { response: '1 hour', resolution: '4 hours' },
  High: { response: '2 hours', resolution: '12 hours' },
  Medium: { response: '4 hours', resolution: '24 hours' },
  Low: { response: '8 hours', resolution: '48 hours' },
};

const QUICK_TEMPLATES: {
  label: string;
  title: string;
  category: string;
  priority: TicketPriority;
  description: string;
}[] = [
  {
    label: 'PresUniv Wi-Fi Issue',
    title: 'Cannot connect to PresUniv Student Wi-Fi after password update',
    category: 'Network & Wi-Fi',
    priority: 'High',
    description: 'Laptop/phone fails authentication on PresUniv Student / PresUniv Class SSID.',
  },
  {
    label: 'Classroom Projector',
    title: 'Classroom projector HDMI signal not detected',
    category: 'Hardware & Lab',
    priority: 'Critical',
    description: 'Class is starting and projector displays No Signal when connected via HDMI.',
  },
  {
    label: 'PUIS / eCampus Password Reset',
    title: 'Unable to log in to PUIS / eCampus account (Password Reset)',
    category: 'Account & SSO',
    priority: 'High',
    description: 'Forgot password or locked out of PUIS and eCampus portal; need credential reset before class.',
  },
  {
    label: 'eCampus Upload Error',
    title: 'eCampus assignment upload timing out or stuck on spinner',
    category: 'LMS & Portal',
    priority: 'Medium',
    description: 'Unable to submit assignment PDF on eCampus (LMS) portal before deadline.',
  },
];

export function TicketCreateModal({
  currentUser,
  preselectedRequesterId,
  onClose,
  onCreated,
  onDeflected,
}: Props) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [priority, setPriority] = useState<TicketPriority>('Medium');
  const [location, setLocation] = useState('');
  const [channel, setChannel] = useState('Web Portal');
  const [serviceId, setServiceId] = useState<string>('');
  const [requesterId, setRequesterId] = useState<string>(
    preselectedRequesterId ? String(preselectedRequesterId) : ''
  );
  const [description, setDescription] = useState('');
  const [services, setServices] = useState<CampusService[]>([]);
  const [requesters, setRequesters] = useState<CrmRequester[]>([]);
  const [kbSuggestions, setKbSuggestions] = useState<KbArticle[]>([]);
  const [expandedKbId, setExpandedKbId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isStaffOrAdmin = currentUser?.role === 'staff' || currentUser?.role === 'admin';

  useEffect(() => {
    apiFetch<{ services: CampusService[] }>('/api/services')
      .then((d) => setServices(d.services))
      .catch(() => {});

    if (isStaffOrAdmin) {
      apiFetch<{ requesters: CrmRequester[] }>('/api/crm/requesters')
        .then((d) => setRequesters(d.requesters))
        .catch(() => {});
    }
  }, [isStaffOrAdmin]);

  useEffect(() => {
    const q = title.trim();
    if (q.length < 3) {
      setKbSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      apiFetch<{ articles: KbArticle[] }>(`/api/kb?search=${encodeURIComponent(q)}`)
        .then((d) => setKbSuggestions(d.articles.slice(0, 2)))
        .catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [title]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ ticket: Ticket }>('/api/tickets', {
        method: 'POST',
        body: JSON.stringify({
          title,
          category,
          priority,
          location: location || null,
          channel,
          service_id: serviceId ? Number(serviceId) : null,
          requester_id: requesterId ? Number(requesterId) : undefined,
          description,
        }),
      });
      onCreated(res.ticket);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create ticket');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Submit New Support Ticket</h2>
            <p className="text-xs text-slate-500">
              All requests receive a tracking ID and automated SLA target.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Quick Templates */}
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              Quick Issue Templates
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => {
                    setTitle(tpl.title);
                    setCategory(tpl.category);
                    setPriority(tpl.priority);
                    setDescription(tpl.description);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-xs font-medium text-slate-700 transition cursor-pointer"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          {isStaffOrAdmin && requesters.length > 0 && (
            <div className="grid sm:grid-cols-2 gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Log on Behalf of Requester (CRM)
                </label>
                <select
                  value={requesterId}
                  onChange={(e) => setRequesterId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                >
                  <option value="">Myself ({currentUser?.name})</option>
                  {requesters.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} — {r.department}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Intake Channel
                </label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                >
                  <option value="Web Portal">Web Portal</option>
                  <option value="Walk-In Desk">Walk-In Counter</option>
                  <option value="Phone">Phone / Hotline</option>
                  <option value="Email Migration">Migrated from Email</option>
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Issue Summary / Subject *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Cannot connect to PresUniv Student Wi-Fi in B.308 Classroom"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Interactive KB Deflection */}
          {kbSuggestions.length > 0 && (
            <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-800">
                <BookOpen className="w-3.5 h-3.5" />
                Suggested Self-Service Guides (click to expand before submitting)
              </div>
              {kbSuggestions.map((kb) => {
                const isExpanded = expandedKbId === kb.id;
                return (
                  <div key={kb.id} className="bg-white rounded-lg p-3 border border-indigo-100 text-xs">
                    <button
                      type="button"
                      onClick={() => setExpandedKbId(isExpanded ? null : kb.id)}
                      className="w-full flex items-center justify-between text-left gap-2 cursor-pointer"
                    >
                      <div>
                        <div className="font-semibold text-slate-800">{kb.title}</div>
                        <div className="text-slate-600 mt-0.5">{kb.summary}</div>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </button>
                    {isExpanded && (
                      <div className="mt-2.5 pt-2.5 border-t border-slate-100 space-y-2">
                        <div className="whitespace-pre-line text-slate-700 bg-slate-50 p-2.5 rounded-lg">
                          {kb.content}
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/kb/${kb.id}/helpful`, { method: 'POST' }).catch(
                              () => {}
                            );
                            onDeflected?.();
                            onClose();
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          This solved my issue — No ticket needed
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Priority / Urgency *
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="Critical">Critical (Class / Exam Blocked)</option>
                <option value="High">High (Urgent Work Impact)</option>
                <option value="Medium">Medium (Standard Issue)</option>
                <option value="Low">Low (General Request)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
            <Clock className="w-4 h-4 text-indigo-500 shrink-0" />
            <span>
              <strong>SLA Target ({priority}):</strong> First response within{' '}
              <strong>{SLA_PREVIEW[priority].response}</strong>, resolution within{' '}
              <strong>{SLA_PREVIEW[priority].resolution}</strong>.
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Affected Campus Service
              </label>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#C6972C]"
              >
                <option value="">— Other —</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Building / Room
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. B.308 Classroom / Theatre 1"
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#C6972C]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Detailed Description *
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened, error messages seen, and steps already tried..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#B08420] disabled:opacity-60 text-[#0B192C] text-sm font-bold cursor-pointer shadow-xs transition"
            >
              {submitting ? 'Submitting...' : 'Submit Ticket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
