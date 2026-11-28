import { useEffect, useState } from 'react';
import {
  Search,
  CheckCircle2,
  Clock,
  MessageSquare,
  History,
  User as UserIcon,
  MapPin,
  AlertCircle,
  Copy,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { TicketStatus } from '../types';
import {
  PriorityBadge,
  SlaBadge,
  StatusBadge,
  formatRelativeTime,
  formatSlaCountdown,
} from './Badges';

interface TrackedTicket {
  id: number;
  ticket_key: string;
  title: string;
  description: string;
  category: string;
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  status: TicketStatus;
  location: string | null;
  channel?: string;
  asset_tag?: string | null;
  service_name: string | null;
  requester_name: string;
  requester_department: string;
  assignee_name: string | null;
  sla_response_due?: string;
  sla_resolution_due: string;
  resolved_at: string | null;
  closed_at: string | null;
  csat_rating: number | null;
  created_at: string;
  updated_at: string;
  sla_status: 'met' | 'on_track' | 'at_risk' | 'breached';
}

interface PublicComment {
  id: number;
  body: string;
  created_at: string;
  author_name: string;
  author_role: string;
}

interface PublicHistory {
  id: number;
  action: string;
  field_name: string | null;
  old_value: string | null;
  new_value: string | null;
  created_at: string;
  actor_name: string;
}

const STATUS_FLOW: TicketStatus[] = [
  'Open',
  'Triaged',
  'In Progress',
  'Waiting on User',
  'Resolved',
  'Closed',
];

export function PublicTrackView() {
  const [ticketKey, setTicketKey] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<{
    ticket: TrackedTicket;
    comments: PublicComment[];
    history: PublicHistory[];
  } | null>(null);

  async function lookupTicket(keyToFind: string, emailToFind: string) {
    setError(null);
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        key: keyToFind.trim(),
        email: emailToFind.trim(),
      });
      const data = await apiFetch<{
        ticket: TrackedTicket;
        comments: PublicComment[];
        history: PublicHistory[];
      }>(`/api/tickets/track?${qs.toString()}`);
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'Unable to find matching ticket');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const k = params.get('track');
    const em = params.get('email');
    if (k && em) {
      setTicketKey(k);
      setEmail(em);
      lookupTicket(k, em);
    }
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    lookupTicket(ticketKey, email);
  }

  const stepIndex = result ? STATUS_FLOW.indexOf(result.ticket.status) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Quick Ticket Status Tracker</h1>
        <p className="text-sm text-slate-500">
          Enter your Ticket ID and campus email to check live progress without digging through chats or emails.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
        <form onSubmit={handleSubmit} className="grid sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Ticket ID</label>
            <input
              type="text"
              required
              value={ticketKey}
              onChange={(e) => setTicketKey(e.target.value)}
              placeholder="e.g. TKT-2026-0001"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Requester Campus Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@student.president.ac.id"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="py-2.5 px-5 rounded-xl bg-[#D4AF37] hover:bg-[#B08420] disabled:opacity-60 text-[#0B192C] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm transition"
          >
            <Search className="w-4 h-4" />
            {loading ? 'Checking...' : 'Track Ticket'}
          </button>
        </form>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}
      </div>

      {result && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                  {result.ticket.ticket_key}
                </span>
                <StatusBadge status={result.ticket.status} />
                <PriorityBadge priority={result.ticket.priority} />
                <SlaBadge sla={result.ticket.sla_status} />
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/?track=${encodeURIComponent(result.ticket.ticket_key)}&email=${encodeURIComponent(email)}`;
                    navigator.clipboard?.writeText(url);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 text-[11px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  {copied ? 'Link Copied!' : 'Share Link'}
                </button>
              </div>
              <h2 className="text-lg font-bold text-slate-900">{result.ticket.title}</h2>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                <span>
                  Requester: <strong className="text-slate-700">{result.ticket.requester_name}</strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <UserIcon className="w-3.5 h-3.5" />
                  Assigned to:{' '}
                  <strong className="text-slate-700">
                    {result.ticket.assignee_name || 'Awaiting Assignment'}
                  </strong>
                </span>
                {result.ticket.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {result.ticket.location}
                  </span>
                )}
              </div>
            </div>

            <div className="text-right text-xs">
              <div className="text-slate-400">SLA Resolution Target</div>
              <div className="font-bold text-slate-800 inline-flex items-center gap-1 mt-0.5">
                <Clock className="w-3.5 h-3.5 text-indigo-500" />
                {formatSlaCountdown(
                  result.ticket.sla_resolution_due,
                  result.ticket.status,
                  result.ticket.sla_status
                )}
              </div>
            </div>
          </div>

          {/* 6-step Progress */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">
              Live Resolution Progress
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {STATUS_FLOW.map((step, idx) => {
                const reached = idx <= stepIndex;
                const active = idx === stepIndex;
                return (
                  <div key={step} className="flex flex-col items-center text-center">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold mb-1 ${
                        active
                          ? 'bg-indigo-600 text-white ring-4 ring-indigo-100'
                          : reached
                            ? 'bg-emerald-500 text-white'
                            : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {reached && !active ? <CheckCircle2 className="w-3.5 h-3.5" /> : idx + 1}
                    </div>
                    <span
                      className={`text-[11px] leading-tight ${
                        active
                          ? 'font-bold text-indigo-700'
                          : reached
                            ? 'font-medium text-slate-700'
                            : 'text-slate-400'
                      }`}
                    >
                      {step}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Public Conversation */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-indigo-500" />
                Public Updates ({result.comments.length})
              </h3>
              {result.comments.length === 0 ? (
                <div className="p-4 rounded-xl border border-slate-200 text-xs text-slate-400 text-center">
                  No public replies yet. Sign in to message IT Helpdesk staff directly.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {result.comments.map((c) => (
                    <div
                      key={c.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">
                          {c.author_name}{' '}
                          <span className="text-[10px] font-medium text-slate-500 uppercase">
                            ({c.author_role})
                          </span>
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {formatRelativeTime(c.created_at)}
                        </span>
                      </div>
                      <p className="text-slate-700 whitespace-pre-line">{c.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Activity Timeline */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-indigo-500" />
                Audit Timeline ({result.history.length})
              </h3>
              <div className="space-y-2">
                {result.history.map((h) => (
                  <div
                    key={h.id}
                    className="p-3 rounded-xl border border-slate-200 text-xs flex items-start justify-between gap-3"
                  >
                    <div>
                      <span className="font-semibold text-slate-800">{h.action}</span>
                      {h.new_value && (
                        <span className="text-slate-600">
                          {h.old_value ? ` (${h.old_value} → ${h.new_value})` : ` (${h.new_value})`}
                        </span>
                      )}
                      <div className="text-[11px] text-slate-400 mt-0.5">by {h.actor_name}</div>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {formatRelativeTime(h.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
