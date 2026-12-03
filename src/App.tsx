import { useEffect, useRef, useState } from 'react';
import {
  Headphones,
  LayoutDashboard,
  Ticket as TicketIcon,
  Users,
  Activity,
  BookOpen,
  Bell,
  LogOut,
  Plus,
  AlertTriangle,
  ArrowLeft,
  Menu,
  X,
} from 'lucide-react';
import { apiFetch, getStoredToken, setStoredToken } from './lib/api';
import type { CampusService, NotificationItem, User } from './types';
import { LoginView } from './components/LoginView';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { TicketsWorkspace } from './components/TicketsWorkspace';
import { CrmDirectory } from './components/CrmDirectory';
import { ServiceStatusView } from './components/ServiceStatusView';
import { KnowledgeBaseView } from './components/KnowledgeBaseView';
import { TicketCreateModal } from './components/TicketCreateModal';
import { TicketDetailModal } from './components/TicketDetailModal';
import { PublicTrackView } from './components/PublicTrackView';
import { ToastContainer, type ToastMessage } from './components/Toast';
import { formatRelativeTime } from './components/Badges';

type NavTab = 'dashboard' | 'tickets' | 'crm' | 'status' | 'kb';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [publicView, setPublicView] = useState<'track' | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('track') ? 'track' : null;
  });

  const [activeTab, setActiveTab] = useState<NavTab>('tickets');
  const [ticketFilter, setTicketFilter] = useState<{
    status?: string;
    sla_status?: string;
    assigned_to?: string;
  }>();
  const [refreshKey, setRefreshKey] = useState(0);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [preselectedRequesterId, setPreselectedRequesterId] = useState<number | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [impactedServices, setImpactedServices] = useState<CampusService[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notifRef = useRef<HTMLDivElement | null>(null);

  function notify(type: 'success' | 'error' | 'info', message: string) {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }

  async function loadNotifications() {
    try {
      const res = await apiFetch<{ notifications: NotificationItem[]; unreadCount: number }>(
        '/api/notifications'
      );
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch {
      // ignore
    }
  }

  async function loadServiceBanner() {
    try {
      const res = await apiFetch<{ services: CampusService[] }>('/api/services');
      setImpactedServices(res.services.filter((s) => s.status !== 'Operational'));
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthChecked(true);
      return;
    }
    apiFetch<{ user: User }>('/api/auth/me')
      .then((res) => {
        setUser(res.user);
        setActiveTab(res.user.role === 'requester' ? 'tickets' : 'dashboard');
      })
      .catch(() => {
        setStoredToken(null);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    loadServiceBanner();
    if (user) {
      loadNotifications();
    }
  }, [user, refreshKey]);

  function handleLoginSuccess(loggedInUser: User) {
    setUser(loggedInUser);
    setPublicView(null);
    setActiveTab(loggedInUser.role === 'requester' ? 'tickets' : 'dashboard');
    setRefreshKey((k) => k + 1);
    notify('success', `Welcome back, ${loggedInUser.name}!`);
  }

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
    setNotifOpen(false);
  }

  async function handleMarkAllRead() {
    await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
    loadNotifications();
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
        Initializing TRIAGE...
      </div>
    );
  }

  if (!user && publicView) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0B192C] flex items-center justify-center text-[#D4AF37]">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-[#0B192C] text-sm">TRIAGE Public Portal</div>
              <div className="text-xs text-slate-500">President University IT Helpdesk</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPublicView(null)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#B08420] text-[#0B192C] text-xs font-bold cursor-pointer transition shadow-sm"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Sign In
          </button>
        </header>
        <main className="max-w-6xl mx-auto p-6">
          <PublicTrackView />
        </main>
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
        />
      </div>
    );
  }

  if (!user) {
    return <LoginView onSuccess={handleLoginSuccess} onOpenPublicView={setPublicView} />;
  }

  const isStaffOrAdmin = user.role === 'staff' || user.role === 'admin';

  const navItems: { id: NavTab; label: string; icon: typeof TicketIcon; show: boolean }[] = [
    {
      id: 'dashboard',
      label: user.role === 'admin' ? 'Operations Dashboard' : 'My Support Workspace',
      icon: LayoutDashboard,
      show: isStaffOrAdmin,
    },
    {
      id: 'tickets',
      label: isStaffOrAdmin ? 'Ticket Queue' : 'My Tickets',
      icon: TicketIcon,
      show: true,
    },
    { id: 'crm', label: 'Campus Directory', icon: Users, show: isStaffOrAdmin },
    { id: 'status', label: 'Service Status', icon: Activity, show: true },
    { id: 'kb', label: 'Knowledge Base', icon: BookOpen, show: true },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0B192C] text-slate-200 flex flex-col justify-between transition-transform lg:static lg:translate-x-0 print:hidden ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="p-5 flex items-center justify-between border-b border-[#132743]">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#D4AF37] flex items-center justify-center text-[#0B192C] shadow-md shadow-[#D4AF37]/25">
                <Headphones className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-white text-base tracking-tight leading-tight">TRIAGE</div>
                <div className="text-[11px] text-[#D4AF37]">PresUniv IT Helpdesk</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {user.role === 'requester' && (
            <div className="p-4 pb-2">
              <button
                type="button"
                onClick={() => {
                  setPreselectedRequesterId(null);
                  setShowCreateModal(true);
                  setMobileMenuOpen(false);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#B08420] text-[#0B192C] text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Submit Ticket
              </button>
            </div>
          )}

          <nav className={`px-3 space-y-1 ${user.role !== 'requester' ? 'pt-4' : ''}`}>
            {navItems
              .filter((i) => i.show)
              .map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'tickets') setTicketFilter(undefined);
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                      active
                        ? 'bg-[#D4AF37]/15 text-[#F3D97E] border border-[#D4AF37]/30'
                        : 'text-slate-300 hover:text-white hover:bg-[#132743]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-[#D4AF37]' : ''}`} />
                    {item.label}
                  </button>
                );
              })}
          </nav>
        </div>

        {/* User Footer */}
        <div className="p-4 border-t border-[#132743] space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#F3D97E] font-bold flex items-center justify-center text-xs shrink-0">
              {user.name
                .split(' ')
                .map((w) => w[0])
                .slice(0, 2)
                .join('')}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">{user.name}</div>
              <div className="text-[11px] text-slate-400 capitalize truncate">
                {user.role} • {user.department}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2 px-3 rounded-lg bg-[#132743] hover:bg-[#1B355B] text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out / Switch Role
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30 print:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('status')}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                impactedServices.length > 0
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  impactedServices.length > 0 ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
                }`}
              />
              {impactedServices.length > 0
                ? `${impactedServices.length} Service Impacted`
                : 'All Campus Systems Operational'}
            </button>
          </div>

          {/* Notification Bell */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-slate-200 z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Notifications ({unreadCount} unread)
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      No notifications yet.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={async () => {
                          if (!n.is_read) {
                            await apiFetch(`/api/notifications/${n.id}/read`, { method: 'PATCH' });
                            loadNotifications();
                          }
                          setNotifOpen(false);
                          if (n.ticket_id) setSelectedTicketId(n.ticket_id);
                        }}
                        className={`p-3.5 cursor-pointer hover:bg-slate-50 ${
                          !n.is_read ? 'bg-indigo-50/40' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900">{n.title}</span>
                          <span className="text-[10px] text-slate-400">
                            {formatRelativeTime(n.created_at)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Active Incident Banner */}
        {impactedServices.length > 0 && activeTab !== 'status' && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 print:hidden">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                <strong>Service Notice:</strong>{' '}
                {impactedServices
                  .map((s) => `${s.code === 'SVC-ECAMPUS' ? 'eCampus (LMS)' : s.name} (${s.status})`)
                  .join(', ')}
                . Please check Status before opening duplicate tickets.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('status')}
              className="font-bold underline cursor-pointer"
            >
              View Status →
            </button>
          </div>
        )}

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-fade-in">
          {activeTab === 'dashboard' && isStaffOrAdmin && (
            <AnalyticsDashboard
              currentUser={user}
              onNavigateTickets={(filter) => {
                setTicketFilter(filter);
                setActiveTab('tickets');
              }}
              onNavigateStatus={() => setActiveTab('status')}
              onSelectTicket={(id) => setSelectedTicketId(id)}
            />
          )}
          {activeTab === 'tickets' && (
            <TicketsWorkspace
              currentUser={user}
              initialFilter={ticketFilter}
              refreshKey={refreshKey}
              onSelectTicket={(id) => setSelectedTicketId(id)}
              onOpenCreate={() => {
                setPreselectedRequesterId(null);
                setShowCreateModal(true);
              }}
              onTicketMutated={() => setRefreshKey((k) => k + 1)}
              onNotify={notify}
            />
          )}
          {activeTab === 'crm' && isStaffOrAdmin && (
            <CrmDirectory
              currentUser={user}
              onSelectTicket={(id) => setSelectedTicketId(id)}
              onViewAgentQueue={(agentId) => {
                setTicketFilter({ assigned_to: String(agentId) });
                setActiveTab('tickets');
              }}
              onNotify={notify}
            />
          )}
          {activeTab === 'status' && (
            <ServiceStatusView
              currentUser={user}
              onStatusChanged={() => setRefreshKey((k) => k + 1)}
              onNotify={notify}
            />
          )}
          {activeTab === 'kb' && (
            <KnowledgeBaseView currentUser={user} onNotify={notify} />
          )}
        </main>
      </div>

      {/* Modals */}
      {showCreateModal && (
        <TicketCreateModal
          currentUser={user}
          preselectedRequesterId={preselectedRequesterId}
          onClose={() => {
            setShowCreateModal(false);
            setPreselectedRequesterId(null);
          }}
          onCreated={(ticket) => {
            setShowCreateModal(false);
            setPreselectedRequesterId(null);
            setRefreshKey((k) => k + 1);
            setActiveTab('tickets');
            setSelectedTicketId(ticket.id);
            notify('success', `Ticket ${ticket.ticket_key} created!`);
          }}
          onDeflected={() => {
            notify('success', 'Awesome! Ticket deflected via Knowledge Base self-service.');
          }}
        />
      )}

      {selectedTicketId !== null && (
        <TicketDetailModal
          ticketId={selectedTicketId}
          currentUser={user}
          onClose={() => setSelectedTicketId(null)}
          onUpdated={() => setRefreshKey((k) => k + 1)}
          onNotify={notify}
        />
      )}

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default App;
