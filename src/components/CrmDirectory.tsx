import { useEffect, useState } from 'react';
import {
  Search,
  Users,
  Star,
  Mail,
  Phone,
  Building2,
  X,
  Plus,
  Wrench,
  Save,
  KeyRound,
  Shield,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { CrmRequester, StaffMember, Ticket, User, UserRole } from '../types';
import { PriorityBadge, StatusBadge, formatRelativeTime } from './Badges';

interface Props {
  currentUser: User;
  onSelectTicket: (id: number) => void;
  onViewAgentQueue?: (agentId: number) => void;
  onNotify?: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function CrmDirectory({
  currentUser,
  onSelectTicket,
  onViewAgentQueue,
  onNotify,
}: Props) {
  const isAdmin = currentUser.role === 'admin';
  const [crmTab, setCrmTab] = useState<'requesters' | 'staff'>('requesters');
  const [requesters, setRequesters] = useState<CrmRequester[]>([]);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  const [selectedDetail, setSelectedDetail] = useState<{
    requester: CrmRequester;
    tickets: Ticket[];
  } | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [phoneDraft, setPhoneDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  // Admin account controls
  const [roleDraft, setRoleDraft] = useState<UserRole>('requester');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [resetTargetId, setResetTargetId] = useState<number | null>(null);
  const [staffResetPassword, setStaffResetPassword] = useState('');
  const [updatingAdminControl, setUpdatingAdminControl] = useState(false);

  // Add contact modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDept, setNewDept] = useState('Information Systems (IS 2026)');
  const [newCampusId, setNewCampusId] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [creating, setCreating] = useState(false);

  function loadRequesters() {
    setLoading(true);
    const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    apiFetch<{ requesters: CrmRequester[] }>(`/api/crm/requesters${qs}`)
      .then((d) => setRequesters(d.requesters))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timer = setTimeout(loadRequesters, 150);
    return () => clearTimeout(timer);
  }, [search]);

  function loadStaff() {
    apiFetch<{ staff: StaffMember[] }>('/api/crm/staff')
      .then((d) => setStaffList(d.staff))
      .catch(() => {});
  }

  useEffect(() => {
    loadStaff();
  }, []);

  async function openProfile(id: number) {
    const res = await apiFetch<{ requester: CrmRequester; tickets: Ticket[] }>(
      `/api/crm/requesters/${id}`
    );
    setSelectedDetail(res);
    setNotesDraft(res.requester.notes || '');
    setPhoneDraft(res.requester.phone || '');
    setRoleDraft('requester');
    setNewUserPassword('');
  }

  async function handleRoleChange(userId: number, nextRole: UserRole) {
    setUpdatingAdminControl(true);
    try {
      await apiFetch(`/api/crm/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      onNotify?.('success', `User role updated to ${nextRole}.`);
      setSelectedDetail(null);
      loadRequesters();
      loadStaff();
    } catch (err) {
      onNotify?.('error', err instanceof Error ? err.message : 'Failed to update role');
    } finally {
      setUpdatingAdminControl(false);
    }
  }

  async function handleResetUserPassword(userId: number, passwordToSet: string) {
    if (passwordToSet.trim().length < 6) {
      onNotify?.('error', 'Password must be at least 6 characters.');
      return;
    }
    setUpdatingAdminControl(true);
    try {
      await apiFetch(`/api/crm/users/${userId}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ password: passwordToSet.trim() }),
      });
      onNotify?.('success', 'Password has been reset.');
      setNewUserPassword('');
      setStaffResetPassword('');
      setResetTargetId(null);
    } catch (err) {
      onNotify?.('error', err instanceof Error ? err.message : 'Failed to reset password');
    } finally {
      setUpdatingAdminControl(false);
    }
  }

  async function handleSaveCrmProfile() {
    if (!selectedDetail) return;
    setSavingNotes(true);
    try {
      const res = await apiFetch<{ requester: CrmRequester }>(
        `/api/crm/requesters/${selectedDetail.requester.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ notes: notesDraft, phone: phoneDraft }),
        }
      );
      setSelectedDetail({ ...selectedDetail, requester: res.requester });
      loadRequesters();
      onNotify?.('success', 'CRM contact notes updated.');
    } catch (err) {
      onNotify?.('error', err instanceof Error ? err.message : 'Failed to update contact');
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleAddContact(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await apiFetch('/api/crm/requesters', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          email: newEmail,
          department: newDept,
          campus_id: newCampusId || null,
          phone: newPhone || null,
          notes: newNotes || null,
        }),
      });
      setShowAddModal(false);
      setNewName('');
      setNewEmail('');
      setNewCampusId('');
      setNewPhone('');
      setNewNotes('');
      loadRequesters();
      onNotify?.('success', `Added ${newName} to CRM directory.`);
    } catch (err) {
      onNotify?.('error', err instanceof Error ? err.message : 'Failed to create contact');
    } finally {
      setCreating(false);
    }
  }

  const departments = Array.from(new Set(requesters.map((r) => r.department))).sort();
  const filteredRequesters =
    deptFilter === 'All'
      ? requesters
      : requesters.filter((r) => r.department === deptFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-[#0B192C] tracking-tight">
          Campus Directory &amp; Staff Capacity
        </h1>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => setCrmTab('requesters')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                crmTab === 'requesters' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Requesters ({requesters.length})
            </button>
            <button
              type="button"
              onClick={() => setCrmTab('staff')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                crmTab === 'staff' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              IT Support Staff ({staffList.length})
            </button>
          </div>

          {crmTab === 'requesters' && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              Add Contact
            </button>
          )}
        </div>
      </div>

      {crmTab === 'requesters' ? (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3 shadow-2xs">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, email, campus ID, or department..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
            >
              <option value="All">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              Loading CRM contacts...
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredRequesters.map((r) => (
                <div
                  key={r.id}
                  onClick={() => openProfile(r.id)}
                  className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-indigo-300 transition cursor-pointer shadow-2xs space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-sm shrink-0">
                        {r.name
                          .split(' ')
                          .map((w) => w[0])
                          .slice(0, 2)
                          .join('')}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900 text-sm">{r.name}</div>
                        <div className="text-xs text-slate-500">
                          {r.campus_id || 'Campus Member'}
                        </div>
                      </div>
                    </div>
                    {r.avg_csat && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                        {r.avg_csat}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      <span>{r.department}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      <span className="truncate">{r.email}</span>
                    </div>
                    {r.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>{r.phone}</span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-center">
                    <div>
                      <div className="text-sm font-bold text-slate-900">{r.total_tickets}</div>
                      <div className="text-[10px] text-slate-500">Total Tickets</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-amber-600">{r.open_tickets}</div>
                      <div className="text-[10px] text-slate-500">Open</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-emerald-600">{r.resolved_tickets}</div>
                      <div className="text-[10px] text-slate-500">Resolved</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        /* IT Staff & Capacity Directory */
        <div className="grid md:grid-cols-2 gap-4">
          {staffList.map((st) => (
            <div
              key={st.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-slate-900 text-indigo-300 font-bold flex items-center justify-center text-sm shrink-0">
                    {st.name
                      .split(' ')
                      .map((w) => w[0])
                      .slice(0, 2)
                      .join('')}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">{st.name}</span>
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                        {st.role}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">{st.specialization || st.department}</div>
                    <div className="text-[11px] text-slate-400">{st.email}</div>
                  </div>
                </div>
                {st.avg_csat && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                    {st.avg_csat}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2 pt-3 border-t border-slate-100 text-center">
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-base font-bold text-indigo-700">{st.active_workload}</div>
                  <div className="text-[10px] text-slate-500">Active</div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-base font-bold text-rose-600">{st.urgent_count}</div>
                  <div className="text-[10px] text-slate-500">Urgent</div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-base font-bold text-amber-600">{st.in_progress_count}</div>
                  <div className="text-[10px] text-slate-500">In Progress</div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-base font-bold text-emerald-600">{st.resolved_count}</div>
                  <div className="text-[10px] text-slate-500">Resolved</div>
                </div>
              </div>

              {onViewAgentQueue && (
                <button
                  type="button"
                  onClick={() => onViewAgentQueue(st.id)}
                  className="w-full py-2 rounded-xl border border-slate-200 hover:border-[#C6972C] hover:bg-slate-50 text-xs font-semibold text-[#0B192C] transition cursor-pointer"
                >
                  View Assigned Queue →
                </button>
              )}

              {isAdmin && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                      <Shield className="w-3 h-3 text-[#C6972C]" />
                      Role
                    </label>
                    <select
                      value={st.role}
                      disabled={updatingAdminControl || st.id === currentUser.id}
                      onChange={(e) => handleRoleChange(st.id, e.target.value as UserRole)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold bg-white text-[#0B192C] disabled:opacity-60"
                    >
                      <option value="requester">Requester</option>
                      <option value="staff">IT Staff</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>

                  {resetTargetId === st.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        value={staffResetPassword}
                        onChange={(e) => setStaffResetPassword(e.target.value)}
                        placeholder="New password (min 6)"
                        className="flex-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs"
                      />
                      <button
                        type="button"
                        disabled={updatingAdminControl}
                        onClick={() => handleResetUserPassword(st.id, staffResetPassword)}
                        className="px-2.5 py-1 rounded-lg bg-[#0B192C] text-white text-xs font-semibold cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResetTargetId(null);
                          setStaffResetPassword('');
                        }}
                        className="px-2 py-1 text-xs text-slate-500 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setResetTargetId(st.id)}
                      className="w-full py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-[11px] font-semibold text-slate-700 inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <KeyRound className="w-3 h-3 text-slate-500" />
                      Reset Password
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Requester Detail Modal */}
      {selectedDetail && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Users className="w-5 h-5 text-[#0B192C]" />
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {selectedDetail.requester.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {selectedDetail.requester.department} • {selectedDetail.requester.email}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDetail(null)}
                  className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {isAdmin && (
                <div className="rounded-xl bg-amber-50/50 border border-amber-200/80 p-4 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#0B192C] flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-[#C6972C]" />
                    Admin Account Controls
                  </h4>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Account Role
                      </label>
                      <div className="flex gap-2">
                        <select
                          value={roleDraft}
                          onChange={(e) => setRoleDraft(e.target.value as UserRole)}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium"
                        >
                          <option value="requester">Requester</option>
                          <option value="staff">IT Staff</option>
                          <option value="admin">Admin</option>
                        </select>
                        <button
                          type="button"
                          disabled={updatingAdminControl || roleDraft === 'requester'}
                          onClick={() => handleRoleChange(selectedDetail.requester.id, roleDraft)}
                          className="px-3 py-1.5 rounded-lg bg-[#0B192C] hover:bg-[#132743] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                        >
                          Update Role
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Reset Password
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="password"
                          value={newUserPassword}
                          onChange={(e) => setNewUserPassword(e.target.value)}
                          placeholder="New password (min 6 chars)"
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                        <button
                          type="button"
                          disabled={updatingAdminControl || newUserPassword.trim().length < 6}
                          onClick={() =>
                            handleResetUserPassword(selectedDetail.requester.id, newUserPassword)
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#B08420] disabled:opacity-50 text-[#0B192C] text-xs font-bold cursor-pointer"
                        >
                          Reset
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Editable CRM Context */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  CRM Contact Notes &amp; Phone
                </h4>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Phone / WhatsApp
                    </label>
                    <input
                      type="text"
                      value={phoneDraft}
                      onChange={(e) => setPhoneDraft(e.target.value)}
                      placeholder="+62 812-..."
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      CRM Context / VIP Notes
                    </label>
                    <input
                      type="text"
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      placeholder="e.g. Lab Coordinator for Building C"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingNotes}
                    onClick={handleSaveCrmProfile}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {savingNotes ? 'Saving...' : 'Save CRM Notes'}
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Support Ticket History ({selectedDetail.tickets.length})
                </h4>
                {selectedDetail.tickets.length === 0 ? (
                  <p className="text-sm text-slate-500">No tickets submitted yet.</p>
                ) : (
                  selectedDetail.tickets.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => {
                        setSelectedDetail(null);
                        onSelectTicket(t.id);
                      }}
                      className="p-3.5 rounded-xl border border-slate-200 hover:border-indigo-300 cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-mono text-[11px] font-bold text-indigo-600">
                            {t.ticket_key}
                          </span>
                          <StatusBadge status={t.status} />
                          <PriorityBadge priority={t.priority} />
                        </div>
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {t.title}
                        </div>
                      </div>
                      <span className="text-xs text-slate-400 shrink-0">
                        {formatRelativeTime(t.created_at)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Contact Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Add Campus Contact to CRM</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddContact} className="p-6 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Nadia Kusuma"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Campus Email *
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="nadia.kusuma@student.president.ac.id"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={newDept}
                    onChange={(e) => setNewDept(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Student / Staff ID
                  </label>
                  <input
                    type="text"
                    value={newCampusId}
                    onChange={(e) => setNewCampusId(e.target.value)}
                    placeholder="2026010555"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone / WhatsApp
                </label>
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="+62 812-..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  CRM Notes
                </label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Optional role or context notes..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                >
                  {creating ? 'Adding...' : 'Add Contact'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
