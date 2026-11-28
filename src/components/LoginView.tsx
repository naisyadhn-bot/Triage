import { useState } from 'react';
import {
  Headphones,
  ArrowRight,
  CheckCircle2,
  Search,
} from 'lucide-react';
import { apiFetch, setStoredToken } from '../lib/api';
import type { User } from '../types';

interface Props {
  onSuccess: (user: User) => void;
  onOpenPublicView: (view: 'track') => void;
}

export function LoginView({ onSuccess, onOpenPublicView }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState('Information Systems');
  const [campusId, setCampusId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { email, password }
          : { name, email, password, department, campus_id: campusId };
      const res = await apiFetch<{ token: string; user: User }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setStoredToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Brand / Value Panel */}
      <div className="lg:w-1/2 bg-gradient-to-br from-[#0B192C] via-[#132743] to-[#0B192C] text-white p-8 lg:p-14 flex flex-col justify-center">
        <div>
          <div className="flex items-center gap-3 mb-10">
            <div className="w-11 h-11 rounded-xl bg-[#D4AF37] flex items-center justify-center shadow-lg shadow-[#D4AF37]/25">
              <Headphones className="w-6 h-6 text-[#0B192C]" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">TRIAGE</h1>
              <p className="text-xs text-[#D4AF37]">Campus IT Helpdesk CRM &amp; Ticketing</p>
            </div>
          </div>

          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#F3D97E] text-xs font-medium mb-5">
            President University • IT Helpdesk &amp; Support Portal
          </span>

          <h2 className="text-3xl lg:text-4xl font-bold leading-tight mb-4">
            Zero lost support requests. Full visibility from intake to resolution.
          </h2>
          <p className="text-slate-300 text-sm lg:text-base max-w-xl leading-relaxed mb-8">
            Replacing scattered emails and chat threads with structured IT ticket tracking,
            real-time SLA monitoring, staff workload balancing, requester CRM profiles, and
            live campus service health status.
          </p>

          <div className="grid sm:grid-cols-2 gap-4 max-w-xl">
            {[
              'Real-time Ticket Status & Audit Trail',
              'Automated SLA Deadlines & Alerts',
              'IT Staff Workload & Kanban Board',
              'Live Campus Service Health & Status',
              'Requester CRM Contact History',
              'Post-Resolution CSAT Survey',
            ].map((item) => (
              <div key={item} className="flex items-center gap-2.5 text-sm text-slate-200">
                <CheckCircle2 className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="lg:w-1/2 bg-[#F8FAFC] flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8">
            <div className="flex rounded-lg bg-slate-100 p-1 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 py-2 text-sm font-semibold rounded-md transition cursor-pointer ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`flex-1 py-2 text-sm font-semibold rounded-md transition cursor-pointer ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Andi Pratama"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Department / Program
                      </label>
                      <input
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Student / Staff ID
                      </label>
                      <input
                        type="text"
                        value={campusId}
                        onChange={(e) => setCampusId(e.target.value)}
                        placeholder="e.g. 012202500099"
                        className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Campus Email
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

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#B08420] disabled:opacity-60 text-[#0B192C] text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer shadow-sm"
              >
                {loading ? 'Signing in...' : mode === 'login' ? 'Sign In to TRIAGE' : 'Register & Continue'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="relative my-5 flex items-center justify-center">
              <div className="border-t border-slate-200 w-full" />
              <span className="bg-white px-3 text-xs font-medium text-slate-400 whitespace-nowrap">
                — or —
              </span>
              <div className="border-t border-slate-200 w-full" />
            </div>

            <button
              type="button"
              onClick={() => onOpenPublicView('track')}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-[#C6972C]/50 text-[#0B192C] text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Search className="w-4 h-4 text-[#C6972C]" />
              Track an Existing Ticket by ID
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
