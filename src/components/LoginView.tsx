import { useState } from 'react';
import {
  ArrowRight,
  Search,
  Layers,
  Activity,
  BookOpen,
} from 'lucide-react';
import { apiFetch, setStoredToken } from '../lib/api';
import type { User } from '../types';
import { BrandLogo, Button, inputClassName } from './ui';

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
    <div className="min-h-screen bg-[#F7F8FA] flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="lg:w-1/2 bg-[#142B4F] text-white p-8 sm:p-12 lg:p-14 flex flex-col justify-center border-b lg:border-b-0 lg:border-r border-[#244B78]/40">
        <div className="max-w-lg mx-auto lg:mx-0 w-full">
          <div className="flex items-center gap-3 mb-8">
            <BrandLogo />
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white leading-tight">
                TRIAGE
              </h1>
              <p className="text-xs text-[#E4D4AE]">President University IT Support</p>
            </div>
          </div>

          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#244B78]/60 border border-[#C6A45C]/40 text-[#E4D4AE] text-xs font-medium mb-5">
            President University • IT Helpdesk &amp; Support Portal
          </span>

          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-snug mb-3 text-white">
            Campus IT Support, Streamlined.
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-8">
            Submit support requests, monitor campus service health, and track IT resolution progress from a single unified portal.
          </p>

          <div className="space-y-3">
            {[
              {
                title: 'Structured Ticket Routing',
                desc: 'Automated SLA targets and direct assignment to IT specialists.',
                icon: Layers,
              },
              {
                title: 'Live Campus Service Status',
                desc: 'Real-time uptime visibility for Wi-Fi, PUIS, and eCampus.',
                icon: Activity,
              },
              {
                title: 'Self-Service Knowledge Base',
                desc: 'Instant troubleshooting guides for common campus IT issues.',
                icon: BookOpen,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-center gap-3.5 rounded-xl bg-[#244B78]/35 border border-[#244B78] px-4 py-3"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#C6A45C]/15 border border-[#C6A45C]/35 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-[#C6A45C]" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-white leading-tight">{item.title}</div>
                    <p className="text-xs text-slate-300 mt-0.5">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="lg:w-1/2 bg-[#F7F8FA] flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-xl shadow-[0_1px_3px_rgba(20,43,79,0.06)] border border-[#E5E9EF] p-6 sm:p-8">
            <div className="flex rounded-lg bg-[#F7F8FA] border border-[#E5E9EF] p-1 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-[#142B4F] shadow-2xs border border-[#E5E9EF]'
                    : 'text-[#718096] hover:text-[#1C293A]'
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
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-[#142B4F] shadow-2xs border border-[#E5E9EF]'
                    : 'text-[#718096] hover:text-[#1C293A]'
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[#1C293A] mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Andi Pratama"
                      className={inputClassName}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#1C293A] mb-1.5">
                        Department / Program
                      </label>
                      <input
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className={inputClassName}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1C293A] mb-1.5">
                        Student / Staff ID
                      </label>
                      <input
                        type="text"
                        value={campusId}
                        onChange={(e) => setCampusId(e.target.value)}
                        placeholder="e.g. 012202500099"
                        className={inputClassName}
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-[#1C293A] mb-1.5">
                  Campus Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@student.president.ac.id"
                  className={inputClassName}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1C293A] mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={inputClassName}
                />
              </div>

              <Button
                type="submit"
                variant="accent"
                disabled={loading}
                className="w-full py-2.5 text-sm"
              >
                {loading
                  ? 'Signing in...'
                  : mode === 'login'
                    ? 'Sign In to TRIAGE'
                    : 'Register & Continue'}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </form>

            <div className="relative my-5 flex items-center justify-center">
              <div className="border-t border-[#E5E9EF] w-full" />
              <span className="bg-white px-3 text-xs font-medium text-[#718096] whitespace-nowrap">
                or
              </span>
              <div className="border-t border-[#E5E9EF] w-full" />
            </div>

            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenPublicView('track')}
              className="w-full py-2.5 text-xs font-semibold"
            >
              <Search className="w-4 h-4 text-[#142B4F]" />
              Track an Existing Ticket by ID
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
