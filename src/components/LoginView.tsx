import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Search,
  Layers,
  Activity,
  BookOpen,
  KeyRound,
  CheckCircle2,
} from 'lucide-react';
import { apiFetch, setStoredToken } from '../lib/api';
import type { User } from '../types';
import { BrandLogo, Button, inputClassName } from './ui';

interface Props {
  onSuccess: (user: User) => void;
  onOpenPublicView: (view: 'track') => void;
}

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

export function LoginView({ onSuccess, onOpenPublicView }: Props) {
  const [mode, setMode] = useState<AuthMode>(() => {
    const token = new URLSearchParams(window.location.search).get('resetToken');
    return token ? 'reset' : 'login';
  });
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState('Information Systems');
  const [campusId, setCampusId] = useState('');

  // Forgot & Reset Password states
  const [resetToken, setResetToken] = useState(() => {
    return new URLSearchParams(window.location.search).get('resetToken') || '';
  });
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetReady, setResetReady] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('resetToken');
    if (token) {
      setResetToken(token);
      setMode('reset');
    }
  }, []);

  function clearResetUrlParam() {
    const url = new URL(window.location.href);
    if (url.searchParams.has('resetToken')) {
      url.searchParams.delete('resetToken');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      if (mode === 'forgot') {
        const res = await apiFetch<{
          message: string;
          resetToken?: string;
        }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        if (res.resetToken) {
          setResetToken(res.resetToken);
          setResetReady(true);
        } else {
          setResetReady(false);
        }
        return;
      }

      if (mode === 'reset') {
        if (newPassword !== confirmPassword) {
          setError('New password and confirmation do not match');
          return;
        }
        const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({
            token: resetToken,
            newPassword,
            confirmPassword,
          }),
        });
        clearResetUrlParam();
        setNewPassword('');
        setConfirmPassword('');
        setResetToken('');
        setResetReady(false);
        setPassword('');
        setMode('login');
        setSuccessMsg(res.message);
        return;
      }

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
            {mode === 'login' || mode === 'register' ? (
              <div className="flex rounded-lg bg-[#F7F8FA] border border-[#E5E9EF] p-1 mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                    setSuccessMsg(null);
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
                    setSuccessMsg(null);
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
            ) : (
              <div className="mb-6 flex items-center justify-between border-b border-[#E5E9EF] pb-3">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#C6A45C]" />
                  <h3 className="text-sm font-semibold text-[#142B4F]">
                    {mode === 'forgot' ? 'Forgot Password' : 'Reset Your Password'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearResetUrlParam();
                    setMode('login');
                    setError(null);
                    setSuccessMsg(null);
                    setResetReady(false);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#244B78] hover:text-[#142B4F] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Sign In
                </button>
              </div>
            )}

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}

            {successMsg && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {mode === 'forgot' && resetReady && (
              <div className="mb-4 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
                <div className="font-semibold text-[#142B4F] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#C6A45C] shrink-0" />
                  Account Verified • Reset Session Ready (15-min expiry)
                </div>
                <Button
                  type="button"
                  variant="primary"
                  className="w-full py-2.5"
                  onClick={() => {
                    setMode('reset');
                    setError(null);
                    setSuccessMsg(null);
                    setResetReady(false);
                  }}
                >
                  Set New Password →
                </Button>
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

              {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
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
              )}

              {(mode === 'login' || mode === 'register') && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-medium text-[#1C293A]">Password</label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setError(null);
                          setSuccessMsg(null);
                          setResetReady(false);
                        }}
                        className="text-xs font-medium text-[#244B78] hover:text-[#142B4F] cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className={inputClassName}
                  />
                </div>
              )}

              {mode === 'reset' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[#1C293A] mb-1.5">
                      New Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className={inputClassName}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1C293A] mb-1.5">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your new password"
                      className={inputClassName}
                    />
                  </div>
                </>
              )}

              <Button
                type="submit"
                variant="accent"
                disabled={loading}
                className="w-full py-2.5 text-sm"
              >
                {loading
                  ? 'Processing...'
                  : mode === 'login'
                    ? 'Sign In to TRIAGE'
                    : mode === 'register'
                      ? 'Register & Continue'
                      : mode === 'forgot'
                        ? 'Verify Account'
                        : 'Reset Password'}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </form>

            {(mode === 'login' || mode === 'register') && (
              <>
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
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
