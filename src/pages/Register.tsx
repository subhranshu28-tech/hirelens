import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BriefcaseBusiness, GraduationCap } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { AuthLayout } from '../components/AuthLayout';
import { Spinner, useToast } from '../components/ui';
import type { Role } from '../lib/types';

export function Register() {
  const { register } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [role, setRole] = useState<Role>(params.get('role') === 'recruiter' ? 'recruiter' : 'student');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await register({ name, email, password, role, company: role === 'recruiter' ? company : undefined });
      push('success', 'Account created. Let’s set up your profile.');
      navigate(role === 'recruiter' ? '/recruiter' : '/profile?welcome=1', { replace: true });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle={role === 'student' ? 'Get matched to roles on evidence, not luck.' : 'Post roles and see ranked applicants, not resume piles.'}
    >
      <div className="mb-5 grid grid-cols-2 gap-2">
        {[
          { value: 'student' as Role, label: 'Student', icon: GraduationCap, note: 'Find jobs & internships' },
          { value: 'recruiter' as Role, label: 'Recruiter', icon: BriefcaseBusiness, note: 'Hire from campus' },
        ].map((r) => (
          <button
            key={r.value}
            type="button"
            onClick={() => setRole(r.value)}
            className={`rounded-2xl border p-3 text-left transition ${
              role === r.value ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-[#cfcabb]'
            }`}
          >
            <r.icon size={17} className={role === r.value ? 'text-accent' : 'text-brand'} />
            <span className="mt-2 block text-sm font-semibold">{r.label}</span>
            <span className={`mt-0.5 block text-[11px] ${role === r.value ? 'text-white/55' : 'text-muted'}`}>{r.note}</span>
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="name">Full name</label>
          <input id="name" className="input" placeholder="Aarav Sharma" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
        </div>
        {role === 'recruiter' && (
          <div>
            <label className="label" htmlFor="company">Company</label>
            <input id="company" className="input" placeholder="Nimbus Labs" value={company} onChange={(e) => setCompany(e.target.value)} required />
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">Work email</label>
          <input id="email" type="email" className="input" placeholder="you@college.edu" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            className="input"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
          />
          <p className="mt-1.5 text-[11px] text-muted">Use 8+ characters. Demo data only — don't reuse a real password.</p>
        </div>

        {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}

        <button type="submit" disabled={busy} className="btn btn-primary w-full">
          {busy ? <Spinner className="h-4 w-4" /> : null} Create account
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-ink hover:text-brand">Sign in</Link>
      </p>
      <p className="mt-3 text-center text-[10px] leading-relaxed text-muted">
        By creating an account you agree that this is a demo project and data may be reset.
      </p>
    </AuthLayout>
  );
}
