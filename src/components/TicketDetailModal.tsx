import { useEffect, useState } from 'react';
import {
  X,
  Send,
  Lock,
  Clock,
  MapPin,
  User as UserIcon,
  Star,
  History,
  MessageSquare,
  Sparkles,
  CheckCircle2,
  RotateCcw,
  Copy,
  AlertCircle,
  Tag,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type {
  CannedResponse,
  RequesterStats,
  StaffMember,
  Ticket,
  TicketComment,
  TicketHistoryItem,
  TicketPriority,
  TicketStatus,
  User,
} from '../types';
import {
  PriorityBadge,
  SlaBadge,
  StatusBadge,
  formatRelativeTime,
  formatSlaCountdown,
} from './Badges';

interface Props {
  ticketId: number;
  currentUser: User;
  onClose: () => void;
  onUpdated: () => void;
  onNotify?: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const STATUS_FLOW: TicketStatus[] = [
  'Open',
  'Triaged',
  'In Progress',
  'Waiting on User',
  'Resolved',
  'Closed',
];

export function TicketDetailModal({
  ticketId,
  currentUser,
  onClose,
  onUpdated,
  onNotify,
}: Props) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [comments, setComments] = useState<TicketComment[]>([]);
  const [history, setHistory] = useState<TicketHistoryItem[]>([]);
  const [requesterStats, setRequesterStats] = useState<RequesterStats | null>(null);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [cannedResponses, setCannedResponses] = useState<CannedResponse[]>([]);

  const [replyBody, setReplyBody] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [activeTab, setActiveTab] = useState<'conversation' | 'history'>('conversation');
  const [csatRating, setCsatRating] = useState<number>(5);
  const [csatComment, setCsatComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isStaffOrAdmin = currentUser.role === 'staff' || currentUser.role === 'admin';

  async function loadDetail() {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{
        ticket: Ticket;
        comments: TicketComment[];
        history: TicketHistoryItem[];
        requesterStats: RequesterStats;
      }>(`/api/tickets/${ticketId}`);
      setTicket(data.ticket);
      setComments(data.comments);
      setHistory(data.history);
      setRequesterStats(data.requesterStats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load ticket');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDetail();
    if (isStaffOrAdmin) {
      apiFetch<{ staff: StaffMember[] }>('/api/crm/staff')
        .then((d) => setStaffList(d.staff))
        .catch(() => {});
      apiFetch<{ cannedResponses: CannedResponse[] }>('/api/kb/canned-responses')
        .then((d) => setCannedResponses(d.cannedResponses))
        .catch(() => {});
    }
  }, [ticketId]);

  async function handleFieldUpdate(patch: {
    status?: TicketStatus;
    priority?: TicketPriority;
    assigned_to?: number | null;
  }) {
    setSaving(true);
    setError(null);
    try {
      const res = await apiFetch<{ ticket: Ticket }>(`/api/tickets/${ticketId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setTicket(res.ticket);
      await loadDetail();
      onUpdated();
      onNotify?.('success', `${res.ticket.ticket_key} updated.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Update failed';
      setError(msg);
      onNotify?.('error', msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!replyBody.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await apiFetch(`/api/tickets/${ticketId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body: replyBody, is_internal: isInternal }),
      });
      setReplyBody('');
      setIsInternal(false);
      await loadDetail();
      onUpdated();
      onNotify?.('success', isInternal ? 'Internal note saved.' : 'Reply sent.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to send comment';
      setError(msg);
      onNotify?.('error', msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitCsat(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await apiFetch<{ ticket: Ticket }>(`/api/tickets/${ticketId}/csat`, {
        method: 'POST',
        body: JSON.stringify({ rating: csatRating, comment: csatComment }),
      });
      setTicket(res.ticket);
      await loadDetail();
      onUpdated();
      onNotify?.('success', `CSAT ${csatRating}/5 feedback submitted!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to submit CSAT';
      setError(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmClose() {
    setSaving(true);
    setError(null);
    try {
      const res = await apiFetch<{ ticket: Ticket }>(`/api/tickets/${ticketId}/confirm`, {
        method: 'POST',
      });
      setTicket(res.ticket);
      await loadDetail();
      onUpdated();
      onNotify?.('success', `${res.ticket.ticket_key} confirmed & closed.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to confirm closure');
    } finally {
      setSaving(false);
    }
  }

  async function handleReopenTicket() {
    setSaving(true);
    setError(null);
    try {
      const res = await apiFetch<{ ticket: Ticket }>(`/api/tickets/${ticketId}/reopen`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Issue still requires attention.' }),
      });
      setTicket(res.ticket);
      await loadDetail();
      onUpdated();
      onNotify?.('info', `${res.ticket.ticket_key} reopened.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reopen ticket');
    } finally {
      setSaving(false);
    }
  }

  function copyTicketKey() {
    if (!ticket) return;
    navigator.clipboard?.writeText(ticket.ticket_key);
    onNotify?.('info', `Copied ${ticket.ticket_key} to clipboard.`);
  }

  const currentStepIdx = ticket ? STATUS_FLOW.indexOf(ticket.status) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-fade-in">
      <div className="bg-white rounded-xl shadow-2xl border border-[#E5E9EF] w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E5E9EF] flex items-start justify-between gap-4 bg-white">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <button
                type="button"
                onClick={copyTicketKey}
                title="Copy Ticket ID"
                className="inline-flex items-center gap-1 font-mono text-xs font-semibold px-2 py-0.5 rounded bg-[#F7F8FA] border border-[#E5E9EF] hover:border-[#244B78]/40 text-[#142B4F] cursor-pointer transition"
              >
                {ticket?.ticket_key || `#${ticketId}`}
                <Copy className="w-3 h-3 opacity-60" />
              </button>
              {ticket && <StatusBadge status={ticket.status} />}
              {ticket && <PriorityBadge priority={ticket.priority} />}
              {ticket && <SlaBadge sla={ticket.sla_status} />}
            </div>
            <h2 className="text-base font-semibold text-[#1C293A] truncate">
              {loading ? 'Loading ticket...' : ticket?.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#718096] hover:text-[#1C293A] hover:bg-[#F7F8FA] cursor-pointer shrink-0 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {loading || !ticket ? (
          <div className="p-12 text-center text-[#718096] text-sm">Loading ticket details...</div>
        ) : (
          <div className="flex-1 overflow-y-auto grid lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E9EF]">
            {/* Main Left Column */}
            <div className="lg:col-span-2 p-6 space-y-6">
              {/* Visual Status Progress Stepper */}
              <div className="bg-[#F7F8FA] rounded-xl p-4 border border-[#E5E9EF]">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718096] mb-3">
                  Ticket Resolution Progress
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {STATUS_FLOW.map((step, idx) => {
                    const reached = idx <= currentStepIdx;
                    const active = idx === currentStepIdx;
                    return (
                      <div key={step} className="flex flex-col items-center text-center">
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold mb-1 ${
                            active
                              ? 'bg-[#142B4F] text-white ring-4 ring-[#E4D4AE]'
                              : reached
                                ? 'bg-emerald-500 text-white'
                                : 'bg-[#E5E9EF] text-[#718096]'
                          }`}
                        >
                          {reached && !active ? <CheckCircle2 className="w-3.5 h-3.5" /> : idx + 1}
                        </div>
                        <span
                          className={`text-[11px] leading-tight ${
                            active
                              ? 'font-semibold text-[#142B4F]'
                              : reached
                                ? 'font-medium text-[#1C293A]'
                                : 'text-[#718096]'
                          }`}
                        >
                          {step}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Description Card */}
              <div className="rounded-xl border border-slate-200 p-4 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 mb-2">
                  <span>
                    Submitted by <strong className="text-slate-800">{ticket.requester_name}</strong>{' '}
                    ({formatRelativeTime(ticket.created_at)}) • via{' '}
                    <span className="font-medium text-slate-700">{ticket.channel || 'Web Portal'}</span>
                  </span>
                  <div className="flex items-center gap-3">
                    {ticket.asset_tag && (
                      <span className="inline-flex items-center gap-1 text-slate-600 font-mono text-[11px]">
                        <Tag className="w-3 h-3 text-slate-400" />
                        {ticket.asset_tag}
                      </span>
                    )}
                    {ticket.location && (
                      <span className="inline-flex items-center gap-1 text-slate-600">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        {ticket.location}
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                  {ticket.description}
                </p>
              </div>

              {/* CSAT Rating Widget */}
              {(ticket.status === 'Resolved' || ticket.status === 'Closed') && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-amber-900 mb-1">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                    Customer Satisfaction (CSAT) Survey
                  </div>
                  {ticket.csat_rating ? (
                    <div className="text-sm text-slate-800 mt-1">
                      <div className="flex items-center gap-1 mb-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`w-4 h-4 ${
                              n <= ticket.csat_rating!
                                ? 'fill-amber-400 text-amber-500'
                                : 'text-slate-300'
                            }`}
                          />
                        ))}
                        <span className="ml-2 font-semibold">{ticket.csat_rating} / 5</span>
                      </div>
                      {ticket.csat_comment && (
                        <p className="text-xs text-slate-600 italic">"{ticket.csat_comment}"</p>
                      )}
                    </div>
                  ) : currentUser.role === 'requester' && currentUser.id === ticket.requester_id ? (
                    <form onSubmit={handleSubmitCsat} className="mt-2 space-y-3">
                      <p className="text-xs text-amber-800">
                        How satisfied were you with the IT Helpdesk resolution?
                      </p>
                      <div className="flex items-center gap-2">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setCsatRating(n)}
                            className="p-1 cursor-pointer transition hover:scale-110"
                          >
                            <Star
                              className={`w-6 h-6 ${
                                n <= csatRating
                                  ? 'fill-amber-400 text-amber-500'
                                  : 'text-slate-300'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={csatComment}
                          onChange={(e) => setCsatComment(e.target.value)}
                          placeholder="Optional feedback about the service..."
                          className="flex-1 px-3 py-2 rounded-lg border border-amber-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                        <button
                          type="submit"
                          disabled={saving}
                          className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          Submit Rating
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p className="text-xs text-amber-800">Awaiting requester feedback.</p>
                  )}
                </div>
              )}

              {/* Tabs: Conversation vs Audit History */}
              <div>
                <div className="flex items-center gap-4 border-b border-[#E5E9EF] mb-4">
                  <button
                    type="button"
                    onClick={() => setActiveTab('conversation')}
                    className={`pb-2.5 text-sm font-semibold border-b-2 flex items-center gap-1.5 cursor-pointer transition ${
                      activeTab === 'conversation'
                        ? 'border-[#C6A45C] text-[#142B4F]'
                        : 'border-transparent text-[#718096] hover:text-[#1C293A]'
                    }`}
                  >
                    <MessageSquare className="w-4 h-4" />
                    Conversation ({comments.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('history')}
                    className={`pb-2.5 text-sm font-semibold border-b-2 flex items-center gap-1.5 cursor-pointer transition ${
                      activeTab === 'history'
                        ? 'border-[#C6A45C] text-[#142B4F]'
                        : 'border-transparent text-[#718096] hover:text-[#1C293A]'
                    }`}
                  >
                    <History className="w-4 h-4" />
                    Audit Timeline ({history.length})
                  </button>
                </div>

                {activeTab === 'conversation' ? (
                  <div className="space-y-4">
                    {comments.length === 0 ? (
                      <p className="text-sm text-[#718096] py-4 text-center">
                        No replies yet. Start the conversation below.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {comments.map((c) => {
                          const internal = Boolean(c.is_internal);
                          return (
                            <div
                              key={c.id}
                              className={`p-4 rounded-xl border ${
                                internal
                                  ? 'bg-[#E4D4AE]/25 border-[#C6A45C]/50'
                                  : c.author_role === 'requester'
                                    ? 'bg-white border-[#E5E9EF]'
                                    : 'bg-[#F7F8FA] border-[#244B78]/20'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 mb-1.5">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-semibold text-[#1C293A]">
                                    {c.author_name}
                                  </span>
                                  <span className="text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded bg-[#F7F8FA] border border-[#E5E9EF] text-[#718096]">
                                    {c.author_role}
                                  </span>
                                  {internal && (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-[#E4D4AE] text-[#142B4F]">
                                      <Lock className="w-3 h-3" />
                                      Internal Staff Note
                                    </span>
                                  )}
                                </div>
                                <span className="text-[11px] text-[#718096]">
                                  {formatRelativeTime(c.created_at)}
                                </span>
                              </div>
                              <p className="text-sm text-[#1C293A] whitespace-pre-line">{c.body}</p>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Reply Box */}
                    <form
                      onSubmit={handleAddComment}
                      className="rounded-xl border border-[#E5E9EF] p-4 bg-[#F7F8FA] space-y-3"
                    >
                      {isStaffOrAdmin && (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setIsInternal(false)}
                              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition ${
                                !isInternal
                                  ? 'bg-[#142B4F] text-white'
                                  : 'bg-white text-[#718096] border border-[#E5E9EF]'
                              }`}
                            >
                              Public Reply
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsInternal(true)}
                              className={`px-3 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition ${
                                isInternal
                                  ? 'bg-[#C6A45C] text-[#142B4F] font-semibold'
                                  : 'bg-white text-[#718096] border border-[#E5E9EF]'
                              }`}
                            >
                              <Lock className="w-3 h-3" />
                              Internal Note
                            </button>
                          </div>

                          {cannedResponses.length > 0 && (
                            <select
                              value=""
                              onChange={(e) => {
                                const found = cannedResponses.find(
                                  (r) => String(r.id) === e.target.value
                                );
                                if (found) setReplyBody(found.body);
                              }}
                              className="text-xs px-2.5 py-1.5 rounded-lg border border-[#E5E9EF] bg-white text-[#1C293A]"
                            >
                              <option value="">Insert Canned Response...</option>
                              {cannedResponses.map((r) => (
                                <option key={r.id} value={r.id}>
                                  [{r.category}] {r.title}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      )}

                      <textarea
                        rows={3}
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        onKeyDown={(e) => {
                          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && replyBody.trim()) {
                            e.preventDefault();
                            handleAddComment(e);
                          }
                        }}
                        placeholder={
                          isInternal
                            ? 'Write an internal troubleshooting note (hidden from requester)...'
                            : 'Write a reply (Ctrl+Enter to send)...'
                        }
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E9EF] bg-white text-sm text-[#1C293A] focus:outline-none focus:ring-2 focus:ring-[#244B78]/25 focus:border-[#244B78]"
                      />

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={saving || !replyBody.trim()}
                          className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition ${
                            isInternal
                              ? 'bg-[#C6A45C] hover:bg-[#B59249] text-[#142B4F]'
                              : 'bg-[#142B4F] hover:bg-[#244B78] text-white'
                          }`}
                        >
                          <Send className="w-3.5 h-3.5" />
                          {isInternal ? 'Save Internal Note' : 'Send Reply'}
                        </button>
                      </div>
                    </form>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {history.map((h) => (
                      <div
                        key={h.id}
                        className="flex items-start justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-slate-800">{h.actor_name}</span>{' '}
                          <span className="text-slate-600">{h.action}</span>
                          {h.old_value || h.new_value ? (
                            <span className="text-slate-500">
                              {' '}
                              ({h.old_value || 'None'} → <strong>{h.new_value}</strong>)
                            </span>
                          ) : null}
                        </div>
                        <span className="text-slate-400 shrink-0">
                          {formatRelativeTime(h.created_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Sidebar: Controls & CRM Context */}
            <div className="p-6 space-y-6 bg-slate-50/50">
              {/* Ticket Properties / Staff Controls */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Ticket Controls &amp; SLA
                </h3>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Status</label>
                  {isStaffOrAdmin ? (
                    <select
                      disabled={saving}
                      value={ticket.status}
                      onChange={(e) =>
                        handleFieldUpdate({ status: e.target.value as TicketStatus })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      {STATUS_FLOW.filter(
                        (s) => currentUser.role !== 'staff' || s !== 'Closed'
                      ).map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <StatusBadge status={ticket.status} />
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Priority
                  </label>
                  {isStaffOrAdmin ? (
                    <select
                      disabled={saving}
                      value={ticket.priority}
                      onChange={(e) =>
                        handleFieldUpdate({ priority: e.target.value as TicketPriority })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      {(['Critical', 'High', 'Medium', 'Low'] as TicketPriority[]).map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <PriorityBadge priority={ticket.priority} />
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Assigned IT Agent
                  </label>
                  {isStaffOrAdmin ? (
                    <select
                      disabled={saving}
                      value={ticket.assigned_to ?? ''}
                      onChange={(e) =>
                        handleFieldUpdate({
                          assigned_to: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      <option value="">Unassigned</option>
                      {staffList.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name} ({st.active_workload} open)
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="text-sm font-medium text-slate-800">
                      {ticket.assignee_name || 'Awaiting Agent Assignment'}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Category</span>
                    <span className="font-medium text-slate-800">{ticket.category}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Service</span>
                    <span className="font-medium text-slate-800">
                      {ticket.service_name || 'Other'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> SLA Target
                    </span>
                    <span className="font-semibold text-slate-800">
                      {formatSlaCountdown(
                        ticket.sla_resolution_due,
                        ticket.status,
                        ticket.sla_status
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* CRM Requester Profile Card */}
              {requesterStats && (
                <div className="bg-white rounded-xl border border-[#E5E9EF] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#718096]">
                    <UserIcon className="w-3.5 h-3.5 text-[#244B78]" />
                    Requester Profile
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#1C293A]">{requesterStats.name}</div>
                    <div className="text-xs text-[#718096]">{requesterStats.email}</div>
                    <div className="text-xs text-[#244B78] font-medium mt-1">
                      {requesterStats.department}
                    </div>
                    {requesterStats.campus_id && (
                      <div className="text-[11px] text-[#718096] mt-0.5">
                        ID: {requesterStats.campus_id}
                      </div>
                    )}
                    {requesterStats.notes && (
                      <div className="mt-2 p-2 rounded-lg bg-[#E4D4AE]/30 border border-[#C6A45C]/40 text-[11px] text-[#142B4F]">
                        {requesterStats.notes}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E5E9EF] text-center">
                    <div className="bg-[#F7F8FA] rounded-lg p-2">
                      <div className="text-sm font-semibold text-[#142B4F]">
                        {requesterStats.total_tickets}
                      </div>
                      <div className="text-[10px] text-[#718096]">Total</div>
                    </div>
                    <div className="bg-[#F7F8FA] rounded-lg p-2">
                      <div className="text-sm font-semibold text-amber-700">
                        {requesterStats.open_tickets}
                      </div>
                      <div className="text-[10px] text-[#718096]">Open</div>
                    </div>
                    <div className="bg-[#F7F8FA] rounded-lg p-2">
                      <div className="text-sm font-semibold text-emerald-700">
                        {requesterStats.avg_csat ?? '—'}
                      </div>
                      <div className="text-[10px] text-[#718096]">Avg CSAT</div>
                    </div>
                  </div>
                </div>
              )}

              {isStaffOrAdmin && ticket.status !== 'Resolved' && ticket.status !== 'Closed' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleFieldUpdate({ status: 'Resolved' })}
                  className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition"
                >
                  <Sparkles className="w-4 h-4" />
                  Quick Mark as Resolved
                </button>
              )}

              {(ticket.status === 'Resolved' || ticket.status === 'Closed') &&
                (currentUser.id === ticket.requester_id || isStaffOrAdmin) && (
                  <div className="space-y-2">
                    {ticket.status === 'Resolved' &&
                      (currentUser.role === 'admin' ||
                        (currentUser.role === 'requester' &&
                          currentUser.id === ticket.requester_id)) && (
                        <button
                        type="button"
                        disabled={saving}
                        onClick={handleConfirmClose}
                        className="w-full py-2.5 px-4 rounded-lg bg-[#142B4F] hover:bg-[#244B78] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Confirm Resolution &amp; Close
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleReopenTicket}
                      className="w-full py-2 px-4 rounded-lg bg-white border border-[#E5E9EF] hover:bg-[#F7F8FA] text-[#1C293A] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reopen Ticket
                    </button>
                  </div>
                )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
