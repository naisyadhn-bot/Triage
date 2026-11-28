import { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  LayoutList,
  Columns3,
  Clock,
  User as UserIcon,
  AlertCircle,
  UserPlus,
  X,
  CheckSquare,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { StaffMember, Ticket, TicketStatus, User } from '../types';
import {
  PriorityBadge,
  SlaBadge,
  StatusBadge,
  formatRelativeTime,
  formatSlaCountdown,
} from './Badges';

interface Props {
  currentUser: User;
  initialFilter?: { status?: string; sla_status?: string; assigned_to?: string };
  refreshKey: number;
  onSelectTicket: (id: number) => void;
  onOpenCreate: () => void;
  onTicketMutated: () => void;
  onNotify?: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const BASE_KANBAN_COLUMNS: TicketStatus[] = [
  'Open',
  'Triaged',
  'In Progress',
  'Waiting on User',
  'Resolved',
];

export function TicketsWorkspace({
  currentUser,
  initialFilter,
  refreshKey,
  onSelectTicket,
  onOpenCreate,
  onTicketMutated,
  onNotify,
}: Props) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [showClosedKanban, setShowClosedKanban] = useState(false);
  const [draggedTicketId, setDraggedTicketId] = useState<number | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TicketStatus | null>(null);

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<string>('');
  const [bulkAssignee, setBulkAssignee] = useState<string>('');
  const [bulkApplying, setBulkApplying] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialFilter?.status || 'All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [slaFilter, setSlaFilter] = useState(initialFilter?.sla_status || 'All');
  const [assignedFilter, setAssignedFilter] = useState(initialFilter?.assigned_to || 'All');

  const isStaffOrAdmin = currentUser.role === 'staff' || currentUser.role === 'admin';
  const kanbanColumns: TicketStatus[] = showClosedKanban
    ? [...BASE_KANBAN_COLUMNS, 'Closed']
    : BASE_KANBAN_COLUMNS;

  useEffect(() => {
    setStatusFilter(initialFilter?.status || 'All');
    setSlaFilter(initialFilter?.sla_status || 'All');
    setAssignedFilter(initialFilter?.assigned_to || 'All');
  }, [initialFilter]);

  useEffect(() => {
    if (isStaffOrAdmin) {
      apiFetch<{ staff: StaffMember[] }>('/api/crm/staff')
        .then((d) => setStaffList(d.staff))
        .catch(() => {});
    }
  }, [isStaffOrAdmin]);

  async function fetchTickets() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (priorityFilter !== 'All') params.set('priority', priorityFilter);
      if (categoryFilter !== 'All') params.set('category', categoryFilter);
      if (slaFilter !== 'All') params.set('sla_status', slaFilter);
      if (assignedFilter !== 'All') params.set('assigned_to', assignedFilter);
      if (search.trim()) params.set('search', search.trim());

      const res = await apiFetch<{ tickets: Ticket[] }>(`/api/tickets?${params.toString()}`);
      setTickets(res.tickets);
      setSelectedIds(new Set());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(fetchTickets, 150);
    return () => clearTimeout(timer);
  }, [statusFilter, priorityFilter, categoryFilter, slaFilter, assignedFilter, search, refreshKey]);

  async function handleQuickMoveStatus(ticketId: number, nextStatus: TicketStatus) {
    try {
      await apiFetch(`/api/tickets/${ticketId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      onNotify?.('success', `Ticket moved to ${nextStatus}.`);
      onTicketMutated();
      fetchTickets();
    } catch (err) {
      onNotify?.('error', err instanceof Error ? err.message : 'Status update failed');
    }
  }

  async function handleAssignToMe(e: React.MouseEvent, ticketId: number) {
    e.stopPropagation();
    try {
      await apiFetch(`/api/tickets/${ticketId}`, {
        method: 'PATCH',
        body: JSON.stringify({ assigned_to: currentUser.id, status: 'Triaged' }),
      });
      onNotify?.('success', `Ticket assigned to ${currentUser.name}.`);
      onTicketMutated();
      fetchTickets();
    } catch (err) {
      onNotify?.('error', err instanceof Error ? err.message : 'Assignment failed');
    }
  }

  async function handleBulkApply() {
    if (selectedIds.size === 0 || (!bulkStatus && !bulkAssignee)) return;
    setBulkApplying(true);
    try {
      const payload: {
        ticketIds: number[];
        status?: string;
        assigned_to?: number | null;
      } = {
        ticketIds: Array.from(selectedIds),
      };
      if (bulkStatus) payload.status = bulkStatus;
      if (bulkAssignee === 'unassign') payload.assigned_to = null;
      else if (bulkAssignee) payload.assigned_to = Number(bulkAssignee);

      const res = await apiFetch<{ updatedCount: number }>('/api/tickets/bulk', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onNotify?.('success', `Updated ${res.updatedCount} ticket(s) in bulk.`);
      setBulkStatus('');
      setBulkAssignee('');
      setSelectedIds(new Set());
      onTicketMutated();
      fetchTickets();
    } catch (err) {
      onNotify?.('error', err instanceof Error ? err.message : 'Bulk update failed');
    } finally {
      setBulkApplying(false);
    }
  }

  function clearFilters() {
    setSearch('');
    setStatusFilter('All');
    setPriorityFilter('All');
    setCategoryFilter('All');
    setSlaFilter('All');
    setAssignedFilter('All');
  }

  const hasActiveFilter =
    search.trim() !== '' ||
    statusFilter !== 'All' ||
    priorityFilter !== 'All' ||
    categoryFilter !== 'All' ||
    slaFilter !== 'All' ||
    assignedFilter !== 'All';

  function toggleSelectAll() {
    if (selectedIds.size === tickets.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(tickets.map((t) => t.id)));
    }
  }

  function toggleSelectOne(id: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0B192C]">
            {isStaffOrAdmin ? 'Support Ticket Queue & Kanban' : 'My Support Requests'}
          </h1>
          <p className="text-sm text-slate-500">
            {isStaffOrAdmin
              ? 'Prioritize, assign, and track campus IT tickets with live SLA monitoring.'
              : 'Track real-time resolution status and communicate with Campus IT Helpdesk.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {isStaffOrAdmin && (
            <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'list' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'kanban' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                Kanban
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#B08420] text-[#0B192C] text-sm font-bold cursor-pointer shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            New Ticket
          </button>
        </div>
      </div>

      {/* Staff Quick Queue Views */}
      {isStaffOrAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { label: 'All Tickets', action: clearFilters, active: !hasActiveFilter },
              {
                label: 'Unresolved Queue',
                action: () => {
                  clearFilters();
                  setStatusFilter('Unresolved');
                },
                active: statusFilter === 'Unresolved' && assignedFilter === 'All',
              },
              {
                label: 'Unassigned',
                action: () => {
                  clearFilters();
                  setStatusFilter('Unresolved');
                  setAssignedFilter('unassigned');
                },
                active: assignedFilter === 'unassigned',
              },
              {
                label: 'Assigned to Me',
                action: () => {
                  clearFilters();
                  setAssignedFilter('me');
                },
                active: assignedFilter === 'me',
              },
              {
                label: 'SLA Breached',
                action: () => {
                  clearFilters();
                  setSlaFilter('breached');
                },
                active: slaFilter === 'breached',
              },
            ].map((pill) => (
              <button
                key={pill.label}
                type="button"
                onClick={pill.action}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  pill.active
                    ? 'bg-[#0B192C] text-[#D4AF37] shadow-2xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:border-[#C6972C]'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {viewMode === 'kanban' && (
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={showClosedKanban}
                onChange={(e) => setShowClosedKanban(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              Show Closed column
            </label>
          )}
        </div>
      )}

      {/* Filters Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3 shadow-2xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ticket key, title, or requester..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
        >
          <option value="All">All Statuses</option>
          <option value="Unresolved">Unresolved Only</option>
          <option value="Open">Open</option>
          <option value="Triaged">Triaged</option>
          <option value="In Progress">In Progress</option>
          <option value="Waiting on User">Waiting on User</option>
          <option value="Resolved">Resolved</option>
          <option value="Closed">Closed</option>
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
        >
          <option value="All">All Priorities</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
        >
          <option value="All">All Categories</option>
          <option value="Network & Wi-Fi">Network &amp; Wi-Fi</option>
          <option value="LMS & Portal">LMS &amp; Portal</option>
          <option value="Hardware & Lab">Hardware &amp; Lab</option>
          <option value="Account & SSO">Account &amp; SSO</option>
          <option value="Software & Email">Software &amp; Email</option>
        </select>

        {isStaffOrAdmin && (
          <>
            <select
              value={assignedFilter}
              onChange={(e) => setAssignedFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
            >
              <option value="All">All Assignees</option>
              <option value="me">Assigned to Me</option>
              <option value="unassigned">Unassigned Only</option>
              {staffList.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={slaFilter}
              onChange={(e) => setSlaFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
            >
              <option value="All">All SLA States</option>
              <option value="breached">Breached</option>
              <option value="at_risk">At Risk</option>
              <option value="on_track">On Track</option>
              <option value="met">SLA Met</option>
            </select>
          </>
        )}

        {hasActiveFilter && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Clear
          </button>
        )}
      </div>

      {/* Bulk Triage Toolbar */}
      {isStaffOrAdmin && viewMode === 'list' && selectedIds.size > 0 && (
        <div className="bg-[#0B192C] text-white rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-md border border-[#132743]">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <CheckSquare className="w-4 h-4 text-[#D4AF37]" />
            {selectedIds.size} ticket(s) selected
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
            >
              <option value="">Set Status...</option>
              <option value="Triaged">Triaged</option>
              <option value="In Progress">In Progress</option>
              <option value="Waiting on User">Waiting on User</option>
              <option value="Resolved">Resolved</option>
              <option value="Closed">Closed</option>
            </select>
            <select
              value={bulkAssignee}
              onChange={(e) => setBulkAssignee(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
            >
              <option value="">Assign Agent...</option>
              <option value="unassign">Unassigned</option>
              {staffList.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={bulkApplying || (!bulkStatus && !bulkAssignee)}
              onClick={handleBulkApply}
              className="px-3.5 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 text-xs font-semibold cursor-pointer"
            >
              {bulkApplying ? 'Applying...' : 'Apply Bulk Update'}
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Requester Quick Summary Strip */}
      {!isStaffOrAdmin && !loading && (
        <div className="grid sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setStatusFilter('Unresolved')}
            className="text-left bg-white rounded-2xl border border-slate-200 hover:border-indigo-300 p-4 shadow-2xs transition cursor-pointer"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Active Requests
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {tickets.filter((t) => t.status !== 'Resolved' && t.status !== 'Closed').length}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Currently being handled by IT</div>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('Waiting on User')}
            className="text-left bg-white rounded-2xl border border-slate-200 hover:border-purple-300 p-4 shadow-2xs transition cursor-pointer"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-purple-600">
              Needs Your Reply
            </div>
            <div className="text-2xl font-bold text-purple-700 mt-1">
              {tickets.filter((t) => t.status === 'Waiting on User').length}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Awaiting requester confirmation</div>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('Resolved')}
            className="text-left bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 p-4 shadow-2xs transition cursor-pointer"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
              Resolved &amp; Rate CSAT
            </div>
            <div className="text-2xl font-bold text-emerald-700 mt-1">
              {tickets.filter((t) => t.status === 'Resolved' && t.csat_rating === null).length}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Ready for confirmation or rating</div>
          </button>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
          Loading tickets...
        </div>
      ) : tickets.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <AlertCircle className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">
            {hasActiveFilter
              ? 'No tickets match your current filters'
              : 'No support tickets found'}
          </p>
          <p className="text-xs text-slate-500">
            {hasActiveFilter
              ? 'Try clearing your search or status filters.'
              : 'Submit a new support ticket to get started.'}
          </p>
        </div>
      ) : viewMode === 'list' ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {isStaffOrAdmin && (
                    <th className="py-3 pl-4 pr-2 w-8">
                      <input
                        type="checkbox"
                        checked={tickets.length > 0 && selectedIds.size === tickets.length}
                        onChange={toggleSelectAll}
                        className="rounded border-slate-300 text-indigo-600 cursor-pointer"
                        aria-label="Select all tickets"
                      />
                    </th>
                  )}
                  <th className="py-3 px-4">Ticket</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">SLA</th>
                  <th className="py-3 px-4">Requester</th>
                  <th className="py-3 px-4">Assigned To</th>
                  <th className="py-3 px-4">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {tickets.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => onSelectTicket(t.id)}
                    className={`hover:bg-indigo-50/40 transition cursor-pointer ${
                      selectedIds.has(t.id) ? 'bg-indigo-50/50' : ''
                    }`}
                  >
                    {isStaffOrAdmin && (
                      <td
                        className="py-3.5 pl-4 pr-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={selectedIds.has(t.id)}
                          onChange={() => toggleSelectOne(t.id)}
                          className="rounded border-slate-300 text-indigo-600 cursor-pointer"
                          aria-label={`Select ${t.ticket_key}`}
                        />
                      </td>
                    )}
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-mono text-[11px] font-bold text-indigo-600">
                        {t.ticket_key}
                      </div>
                      <div className="font-semibold text-slate-900 truncate">{t.title}</div>
                      {t.location && (
                        <div className="text-[11px] text-slate-400 truncate">{t.location}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {t.category}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <PriorityBadge priority={t.priority} />
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <SlaBadge sla={t.sla_status} />
                      <div className="text-[10px] text-slate-500 mt-1">
                        {formatSlaCountdown(t.sla_resolution_due, t.status, t.sla_status)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="text-xs font-medium text-slate-800">{t.requester_name}</div>
                      <div className="text-[11px] text-slate-400">{t.requester_department}</div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                      {t.assignee_name ? (
                        <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                          <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                          {t.assignee_name}
                        </span>
                      ) : isStaffOrAdmin ? (
                        <button
                          type="button"
                          onClick={(e) => handleAssignToMe(e, t.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-indigo-50 text-rose-700 hover:text-indigo-700 font-semibold text-[11px] border border-rose-200 hover:border-indigo-200 transition cursor-pointer"
                        >
                          <UserPlus className="w-3 h-3" />
                          Assign to Me
                        </button>
                      ) : (
                        <span className="text-slate-400">Pending Triage</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatRelativeTime(t.updated_at)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Kanban Board View with Drag-and-Drop */
        <div
          className={`grid grid-cols-1 md:grid-cols-3 ${
            showClosedKanban ? 'xl:grid-cols-6' : 'xl:grid-cols-5'
          } gap-4 overflow-x-auto pb-2`}
        >
          {kanbanColumns.map((col) => {
            const colTickets = tickets.filter((t) => t.status === col);
            const isDropTarget = dragOverCol === col;
            return (
              <div
                key={col}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol(col);
                }}
                onDragLeave={() => setDragOverCol((prev) => (prev === col ? null : prev))}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverCol(null);
                  if (draggedTicketId !== null) {
                    const ticket = tickets.find((tk) => tk.id === draggedTicketId);
                    if (ticket && ticket.status !== col) {
                      handleQuickMoveStatus(draggedTicketId, col);
                    }
                    setDraggedTicketId(null);
                  }
                }}
                className={`rounded-2xl border p-3 flex flex-col min-h-[420px] transition ${
                  isDropTarget
                    ? 'bg-indigo-50/80 border-indigo-400 ring-2 ring-indigo-200'
                    : 'bg-slate-100/80 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between px-1 mb-3">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    {col}
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                    {colTickets.length}
                  </span>
                </div>

                <div className="space-y-2.5 flex-1">
                  {colTickets.map((t) => (
                    <div
                      key={t.id}
                      draggable
                      onDragStart={() => setDraggedTicketId(t.id)}
                      onDragEnd={() => {
                        setDraggedTicketId(null);
                        setDragOverCol(null);
                      }}
                      onClick={() => onSelectTicket(t.id)}
                      className={`bg-white rounded-xl border border-slate-200 p-3 shadow-2xs hover:border-indigo-300 transition cursor-pointer space-y-2 ${
                        draggedTicketId === t.id ? 'opacity-50 scale-[0.98]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[10px] font-bold text-indigo-600">
                          {t.ticket_key}
                        </span>
                        <PriorityBadge priority={t.priority} />
                      </div>
                      <div className="text-xs font-semibold text-slate-900 line-clamp-2">
                        {t.title}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="truncate">{t.assignee_name || 'Unassigned'}</span>
                        <SlaBadge sla={t.sla_status} />
                      </div>
                      <div className="text-[10px] text-slate-400">
                        SLA: {formatSlaCountdown(t.sla_resolution_due, t.status, t.sla_status)}
                      </div>
                      <div
                        className="pt-2 border-t border-slate-100"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          value={t.status}
                          onChange={(e) =>
                            handleQuickMoveStatus(t.id, e.target.value as TicketStatus)
                          }
                          className="w-full text-[11px] px-2 py-1 rounded border border-slate-200 bg-slate-50 text-slate-700"
                        >
                          {BASE_KANBAN_COLUMNS.map((s) => (
                            <option key={s} value={s}>
                              Move → {s}
                            </option>
                          ))}
                          <option value="Closed">Move → Closed</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
