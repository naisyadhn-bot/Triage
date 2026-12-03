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
import {
  Button,
  Card,
  EmptyState,
  LoadingState,
  PageHeader,
  inputClassName,
  selectClassName,
} from './ui';

interface Props {
  currentUser: User;
  initialFilter?: { status?: string; sla_status?: string; assigned_to?: string };
  refreshKey: number;
  onSelectTicket: (id: number) => void;
  onOpenCreate: (category?: string) => void;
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
      <PageHeader
        title={isStaffOrAdmin ? 'Support Ticket Queue & Kanban' : 'My Support Requests'}
        actions={
          <div className="flex items-center gap-2.5">
            {isStaffOrAdmin && (
              <div className="inline-flex rounded-lg bg-[#F7F8FA] border border-[#E5E9EF] p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition ${
                    viewMode === 'list'
                      ? 'bg-white text-[#142B4F] shadow-2xs border border-[#E5E9EF]'
                      : 'text-[#718096] hover:text-[#1C293A]'
                  }`}
                >
                  <LayoutList className="w-3.5 h-3.5" />
                  List
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('kanban')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition ${
                    viewMode === 'kanban'
                      ? 'bg-white text-[#142B4F] shadow-2xs border border-[#E5E9EF]'
                      : 'text-[#718096] hover:text-[#1C293A]'
                  }`}
                >
                  <Columns3 className="w-3.5 h-3.5" />
                  Kanban
                </button>
              </div>
            )}

            {currentUser.role === 'requester' && (
              <Button type="button" variant="accent" onClick={() => onOpenCreate()}>
                <Plus className="w-4 h-4" />
                Submit Ticket
              </Button>
            )}
          </div>
        }
      />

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
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                  pill.active
                    ? 'bg-[#142B4F] text-[#E4D4AE] border border-[#142B4F] shadow-2xs'
                    : 'bg-white border border-[#E5E9EF] text-[#718096] hover:border-[#244B78]/40 hover:text-[#1C293A]'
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
      <Card className="p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#718096] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ticket key, title, or requester..."
            className={`${inputClassName} pl-9`}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={selectClassName}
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
          className={selectClassName}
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
          className={selectClassName}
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
              className={selectClassName}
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
              className={selectClassName}
            >
              <option value="All">All SLA States</option>
              <option value="breached">Breached</option>
              <option value="at_risk">At Risk</option>
              <option value="on_track">On Track</option>
              <option value="met">SLA Met</option>
            </select>
          </>
        )}

        {!isStaffOrAdmin && (
          <div className="flex flex-wrap items-center gap-1.5 ml-auto">
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'Unresolved' ? 'All' : 'Unresolved')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                statusFilter === 'Unresolved'
                  ? 'bg-[#142B4F] text-[#E4D4AE] border-[#142B4F]'
                  : 'bg-[#F7F8FA] text-[#1C293A] border-[#E5E9EF] hover:border-[#244B78]/40'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#244B78]" />
              Active: {tickets.filter((t) => t.status !== 'Resolved' && t.status !== 'Closed').length}
            </button>
            <button
              type="button"
              onClick={() =>
                setStatusFilter(statusFilter === 'Waiting on User' ? 'All' : 'Waiting on User')
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                statusFilter === 'Waiting on User'
                  ? 'bg-[#C6A45C] text-[#142B4F] border-[#C6A45C]'
                  : 'bg-[#F7F8FA] text-[#1C293A] border-[#E5E9EF] hover:border-[#C6A45C]'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#C6A45C]" />
              Awaiting Reply: {tickets.filter((t) => t.status === 'Waiting on User').length}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'Resolved' ? 'All' : 'Resolved')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                statusFilter === 'Resolved'
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-[#F7F8FA] text-[#1C293A] border-[#E5E9EF] hover:border-emerald-400'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Resolved:{' '}
              {tickets.filter((t) => t.status === 'Resolved' && t.csat_rating === null).length}
            </button>
          </div>
        )}

        {hasActiveFilter && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium text-[#718096] hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition"
          >
            <X className="w-3.5 h-3.5" />
            Clear
          </button>
        )}
      </Card>

      {/* Bulk Triage Toolbar */}
      {isStaffOrAdmin && viewMode === 'list' && selectedIds.size > 0 && (
        <div className="bg-[#142B4F] text-white rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm border border-[#244B78]">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <CheckSquare className="w-4 h-4 text-[#C6A45C]" />
            {selectedIds.size} ticket(s) selected
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-[#244B78] border border-[#244B78] text-xs text-white"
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
              className="px-2.5 py-1.5 rounded-lg bg-[#244B78] border border-[#244B78] text-xs text-white"
            >
              <option value="">Assign Agent...</option>
              <option value="unassign">Unassigned</option>
              {staffList.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.name}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="accent"
              disabled={bulkApplying || (!bulkStatus && !bulkAssignee)}
              onClick={handleBulkApply}
            >
              {bulkApplying ? 'Applying...' : 'Apply Bulk Update'}
            </Button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="px-2.5 py-1.5 rounded-lg bg-[#244B78]/60 hover:bg-[#244B78] text-xs cursor-pointer transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <LoadingState message="Loading tickets..." />
      ) : tickets.length === 0 ? (
        <EmptyState
          icon={<AlertCircle className="w-8 h-8" />}
          title={
            hasActiveFilter
              ? 'No tickets match your current filters'
              : 'No support tickets found'
          }
          description={
            hasActiveFilter
              ? 'Try clearing your search or status filters.'
              : 'Submit a new support ticket to get started.'
          }
        />
      ) : viewMode === 'list' ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F8FA] border-b border-[#E5E9EF] text-[11px] font-semibold uppercase tracking-wider text-[#718096]">
                  {isStaffOrAdmin && (
                    <th className="py-3 pl-4 pr-2 w-8">
                      <input
                        type="checkbox"
                        checked={tickets.length > 0 && selectedIds.size === tickets.length}
                        onChange={toggleSelectAll}
                        className="rounded border-[#E5E9EF] text-[#142B4F] cursor-pointer"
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
              <tbody className="divide-y divide-[#E5E9EF] text-sm">
                {tickets.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => onSelectTicket(t.id)}
                    className={`hover:bg-[#F7F8FA] transition cursor-pointer ${
                      selectedIds.has(t.id) ? 'bg-[#E4D4AE]/20' : ''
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
                          className="rounded border-[#E5E9EF] text-[#142B4F] cursor-pointer"
                          aria-label={`Select ${t.ticket_key}`}
                        />
                      </td>
                    )}
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-mono text-[11px] font-semibold text-[#142B4F]">
                        {t.ticket_key}
                      </div>
                      <div className="font-medium text-[#1C293A] truncate">{t.title}</div>
                      {t.location && (
                        <div className="text-[11px] text-[#718096] truncate">{t.location}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#718096] whitespace-nowrap">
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
                      <div className="text-[10px] text-[#718096] mt-1">
                        {formatSlaCountdown(t.sla_resolution_due, t.status, t.sla_status)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="text-xs font-medium text-[#1C293A]">{t.requester_name}</div>
                      <div className="text-[11px] text-[#718096]">{t.requester_department}</div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                      {t.assignee_name ? (
                        <span className="inline-flex items-center gap-1.5 text-[#1C293A] font-medium">
                          <UserIcon className="w-3.5 h-3.5 text-[#718096]" />
                          {t.assignee_name}
                        </span>
                      ) : isStaffOrAdmin ? (
                        <button
                          type="button"
                          onClick={(e) => handleAssignToMe(e, t.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E4D4AE]/40 hover:bg-[#C6A45C]/30 text-[#142B4F] font-medium text-[11px] border border-[#C6A45C]/50 transition cursor-pointer"
                        >
                          <UserPlus className="w-3 h-3" />
                          Assign to Me
                        </button>
                      ) : (
                        <span className="text-[#718096]">Pending Triage</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs text-[#718096]">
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
        </Card>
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
                className={`rounded-xl border p-3 flex flex-col min-h-[420px] transition ${
                  isDropTarget
                    ? 'bg-[#E4D4AE]/25 border-[#C6A45C] ring-2 ring-[#C6A45C]/30'
                    : 'bg-[#F7F8FA] border-[#E5E9EF]'
                }`}
              >
                <div className="flex items-center justify-between px-1 mb-3">
                  <span className="text-xs font-semibold text-[#1C293A] uppercase tracking-wider">
                    {col}
                  </span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-white border border-[#E5E9EF] text-[#718096]">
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
                      className={`bg-white rounded-xl border border-[#E5E9EF] p-3 shadow-[0_1px_2px_rgba(20,43,79,0.04)] hover:border-[#244B78]/40 transition cursor-pointer space-y-2 ${
                        draggedTicketId === t.id ? 'opacity-50 scale-[0.98]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[10px] font-semibold text-[#142B4F]">
                          {t.ticket_key}
                        </span>
                        <PriorityBadge priority={t.priority} />
                      </div>
                      <div className="text-xs font-medium text-[#1C293A] line-clamp-2">
                        {t.title}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#718096]">
                        <span className="truncate">{t.assignee_name || 'Unassigned'}</span>
                        <SlaBadge sla={t.sla_status} />
                      </div>
                      <div className="text-[10px] text-[#718096]">
                        SLA: {formatSlaCountdown(t.sla_resolution_due, t.status, t.sla_status)}
                      </div>
                      <div
                        className="pt-2 border-t border-[#E5E9EF]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          value={t.status}
                          onChange={(e) =>
                            handleQuickMoveStatus(t.id, e.target.value as TicketStatus)
                          }
                          className="w-full text-[11px] px-2 py-1 rounded border border-[#E5E9EF] bg-[#F7F8FA] text-[#1C293A]"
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
