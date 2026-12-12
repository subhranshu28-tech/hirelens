import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, GraduationCap, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { AuthLayout } from '../components/AuthLayout';
import { Spinner, useToast } from '../components/ui';

const demos = [
  { role: 'Student', email: 'aarav@student.dev', icon: GraduationCap, note: 'Frontend, applied to 4 roles' },
  { role: 'Recruiter', email: 'priya@nimbuslabs.dev', icon: UserRound, note: 'Nimbus Labs, 4 live postings' },
  { role: 'Placement cell', email: 'admin@hirelens.dev', icon: ShieldCheck, note: 'Approve postings, see analytics' },
];

export function Login() {
  const { login } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const dest = (role: string) => next || (role === 'recruiter' ? '/recruiter' : role === 'admin' ? '/admin' : '/dashboard');

  const submit = async (e: React.FormEvent, demo?: { email: string; password: string }) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const user = await login(demo?.email || email, demo?.password || password);
      push('success', `Welcome back, ${user.name.split(' ')[0]}.`);
      navigate(dest(user.role), { replace: true });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to see your matches, applications and pipeline.">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className="input"
            placeholder="you@college.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <div className="relative">
            <input
              id="password"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              className="input pr-10"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
              aria-label={show ? 'Hide password' : 'Show password'}
            >
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}

        <button type="submit" disabled={busy} className="btn btn-primary w-full">
          {busy ? <Spinner className="h-4 w-4" /> : null} Sign in <ArrowRight size={15} />
        </button>
      </form>

      <div className="my-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-line" />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">Or try a demo account</span>
        <div className="h-px flex-1 bg-line" />
      </div>

      <div className="space-y-2">
        {demos.map((d) => (
          <button
            key={d.email}
            onClick={(e) => submit(e, { email: d.email, password: 'Demo@1234' })}
            disabled={busy}
            className="flex w-full items-center gap-3 rounded-2xl border border-line bg-paper/40 px-3.5 py-2.5 text-left transition hover:border-[#d5d0c2] hover:bg-paper"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-brand shadow-soft">
              <d.icon size={16} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{d.role}</span>
              <span className="block truncate text-[11px] text-muted">{d.note}</span>
            </span>
            <ArrowRight size={14} className="shrink-0 text-muted" />
          </button>
        ))}
      </div>

      <p className="mt-6 text-center text-xs text-muted">
        New here?{' '}
        <Link to="/register" className="font-semibold text-ink hover:text-brand">Create an account</Link>
      </p>
    </AuthLayout>
  );
}
