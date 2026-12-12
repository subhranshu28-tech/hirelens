import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight, BadgeCheck, BriefcaseBusiness, Check, ChevronRight, GraduationCap, ShieldCheck,
  TrendingUp, Users, X,
} from 'lucide-react';
import { api, patch } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { AdminOverview, Job, JobStatus, User } from '../lib/types';
import { jobStatusMeta, statusMeta, timeAgo } from '../lib/format';
import { Avatar, EmptyState, PageLoader, ProgressBar, Spinner, Tabs, useToast } from '../components/ui';

type Tab = 'overview' | 'jobs' | 'users';

export function Admin() {
  const { push } = useToast();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'overview';
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOverview = async () => setOverview(await api<AdminOverview>('/api/admin/overview'));
  const loadJobs = async () => setJobs((await api<{ jobs: Job[] }>('/api/jobs?all=1&limit=60')).jobs);
  const loadUsers = async (role?: string) => setUsers((await api<{ users: User[] }>(`/api/admin/users${role ? `?role=${role}` : ''}`)).users);

  useEffect(() => {
    (async () => {
      try {
        await Promise.all([loadOverview(), loadJobs(), loadUsers()]);
      } catch (e: any) {
        push('error', e.message);
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <PageLoader label="Loading placement cell" />;
  if (!overview) return <div className="container-page py-16 text-center text-sm text-muted">Could not load the overview.</div>;

  const setTab = (t: string) => {
    const next = new URLSearchParams(params);
    next.set('tab', t);
    setParams(next, { replace: true });
  };

  const counts = overview.counts;

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand">Placement cell</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Campus hiring, at a glance</h1>
          <p className="mt-1 text-sm text-muted">Approve postings, watch the funnel, and spot where students need help.</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs text-muted">
          <ShieldCheck size={14} className="text-emerald-600" /> Admin access
        </span>
      </div>

      <div className="mt-6">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'overview', label: 'Overview' },
            { value: 'jobs', label: 'Postings', count: counts.pending },
            { value: 'users', label: 'People' },
          ]}
        />
      </div>

      {tab === 'overview' && (
        <Overview overview={overview} onRefresh={async () => { await Promise.all([loadOverview(), loadJobs()]); }} onTab={setTab} />
      )}
      {tab === 'jobs' && <JobsAdmin jobs={jobs} reload={async () => { await Promise.all([loadOverview(), loadJobs()]); }} />}
      {tab === 'users' && <UsersAdmin users={users} />}
    </div>
  );
}

/* ------------------------------ overview ------------------------------ */

function Overview({ overview, onRefresh, onTab }: { overview: AdminOverview; onRefresh: () => Promise<void>; onTab: (t: string) => void }) {
  const { push } = useToast();
  const [busy, setBusy] = useState<number | null>(null);
  const { counts } = overview;

  const decide = async (job: Job, status: JobStatus) => {
    setBusy(job.id);
    try {
      await patch(`/api/admin/jobs/${job.id}`, { status, reason: status === 'rejected' ? 'Does not meet listing guidelines.' : undefined });
      push('success', status === 'approved' ? 'Posting approved and live.' : 'Posting rejected.');
      await onRefresh();
    } catch (e: any) {
      push('error', e.message);
    } finally {
      setBusy(null);
    }
  };

  const maxFunnel = Math.max(1, ...overview.funnel.map((f) => f.n));
  const maxMonth = Math.max(1, ...overview.monthly.map((m) => m.n));

  return (
    <>
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {[
          { label: 'Students', value: counts.students, icon: GraduationCap },
          { label: 'Recruiters', value: counts.recruiters, icon: Users },
          { label: 'Postings', value: counts.jobs, icon: BriefcaseBusiness },
          { label: 'Pending', value: counts.pending, icon: BadgeCheck },
          { label: 'Applications', value: counts.applications, icon: TrendingUp },
          { label: 'Hired', value: counts.hired, icon: Check },
        ].map((s) => (
          <div key={s.label} className="card p-4">
            <div className="flex items-center justify-between">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-soft text-brand"><s.icon size={14} /></span>
              <span className="text-xl font-bold tabular-nums">{s.value}</span>
            </div>
            <p className="mt-2 text-[11px] font-medium text-muted">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        {/* pending */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">Needs your approval</h2>
            <span className="badge bg-amber-100 text-amber-800">{overview.pendingJobs.length} waiting</span>
          </div>
          {overview.pendingJobs.length === 0 ? (
            <EmptyState icon={<BadgeCheck size={18} />} title="Queue is clear" body="Every posting has been reviewed. New submissions will appear here." />
          ) : (
            <div className="space-y-2.5">
              {overview.pendingJobs.map((job) => (
                <div key={job.id} className="card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link to={`/jobs/${job.id}`} className="text-sm font-semibold hover:text-brand">{job.title}</Link>
                      <p className="mt-0.5 text-xs text-muted">{job.company} · {job.recruiter_name} · {timeAgo(job.created_at)}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {job.skills.slice(0, 4).map((s) => <span key={s} className="chip">{s}</span>)}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <button disabled={busy === job.id} onClick={() => decide(job, 'approved')} className="btn btn-accent btn-sm">
                        {busy === job.id ? <Spinner className="h-3.5 w-3.5" /> : <Check size={13} />} Approve
                      </button>
                      <button disabled={busy === job.id} onClick={() => decide(job, 'rejected')} className="btn btn-ghost btn-sm">
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold tracking-tight">Recent activity</h2>
            </div>
            <div className="card divide-y divide-line">
              {overview.recent.length === 0 && <p className="p-4 text-sm text-muted">No applications yet.</p>}
              {overview.recent.map((r, i) => (
                <div key={i} className="flex items-center gap-3 p-3.5">
                  <Avatar name={r.student_name} size={32} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px]"><span className="font-semibold">{r.student_name}</span> → {r.title}</p>
                    <p className="text-[11px] text-muted">{r.company} · {timeAgo(r.created_at)}</p>
                  </div>
                  <span className={`badge ${statusMeta[r.status].className}`}>{statusMeta[r.status].label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* charts */}
        <aside className="space-y-4">
          <div className="card p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Application funnel</h3>
              <span className="text-[11px] text-muted">{counts.applications} total</span>
            </div>
            <div className="mt-4 space-y-2.5">
              {overview.funnel.map((f) => (
                <div key={f.status}>
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="text-muted">{statusMeta[f.status]?.label || f.status}</span>
                    <span className="font-semibold tabular-nums">{f.n}</span>
                  </div>
                  <ProgressBar value={(f.n / maxFunnel) * 100} tone={f.status === 'hired' ? 'emerald' : f.status === 'rejected' ? 'rose' : 'brand'} />
                </div>
              ))}
            </div>
          </div>

          <div className="card p-5">
            <h3 className="text-sm font-semibold">Applications by month</h3>
            <div className="mt-4 flex h-32 items-end gap-2">
              {overview.monthly.length === 0 && <p className="text-xs text-muted">Not enough data yet.</p>}
              {overview.monthly.map((m) => (
                <div key={m.month} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="text-[10px] font-semibold tabular-nums text-muted">{m.n}</span>
                  <div className="w-full rounded-t-lg bg-brand/85 transition-all" style={{ height: `${Math.max(6, (m.n / maxMonth) * 90)}px` }} />
                  <span className="text-[10px] text-muted">{new Date(m.month + '-02').toLocaleDateString('en-IN', { month: 'short' })}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Most competitive roles</h3>
              <button onClick={() => onTab('jobs')} className="text-[11px] font-semibold text-brand hover:underline">All postings</button>
            </div>
            <div className="mt-3 space-y-2.5">
              {overview.topJobs.map((j) => (
                <div key={j.id} className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">{j.title}</p>
                    <p className="text-[10px] text-muted">{j.company}</p>
                  </div>
                  <span className="rounded-full bg-paper px-2 py-0.5 text-[10px] font-semibold">{j.applications}</span>
                  <span className={`badge ${jobStatusMeta[j.status].className}`}>{jobStatusMeta[j.status].label}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}

/* ------------------------------- jobs --------------------------------- */

function JobsAdmin({ jobs, reload }: { jobs: Job[]; reload: () => Promise<void> }) {
  const { push } = useToast();
  const [filter, setFilter] = useState<JobStatus | 'all'>('all');
  const [busy, setBusy] = useState<number | null>(null);
  const list = filter === 'all' ? jobs : jobs.filter((j) => j.status === filter);

  const update = async (job: Job, status: JobStatus) => {
    setBusy(job.id);
    try {
      await patch(`/api/admin/jobs/${job.id}`, { status, reason: status === 'rejected' ? 'Does not meet listing guidelines.' : undefined });
      push('success', `Posting ${status}.`);
      await reload();
    } catch (e: any) {
      push('error', e.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mt-5">
      <div className="flex flex-wrap gap-1.5">
        {(['all', 'pending', 'approved', 'rejected', 'closed', 'draft'] as const).map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`chip ${filter === s ? 'border-ink bg-ink text-white' : ''}`}>
            {s === 'all' ? 'All' : jobStatusMeta[s].label} {s === 'all' ? jobs.length : jobs.filter((j) => j.status === s).length}
          </button>
        ))}
      </div>

      <div className="mt-4 overflow-x-auto rounded-3xl border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-paper/60 text-[11px] uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="hidden px-4 py-3 font-semibold sm:table-cell">Recruiter</th>
              <th className="px-4 py-3 font-semibold">Applicants</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {list.map((job) => (
              <tr key={job.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3">
                  <Link to={`/jobs/${job.id}`} className="font-semibold hover:text-brand">{job.title}</Link>
                  <p className="text-[11px] text-muted">{job.company} · {job.type === 'internship' ? 'Internship' : 'Full-time'}</p>
                </td>
                <td className="hidden px-4 py-3 text-xs text-muted sm:table-cell">{job.recruiter_name}</td>
                <td className="px-4 py-3 text-xs tabular-nums">{job.application_count || 0}</td>
                <td className="px-4 py-3"><span className={`badge ${jobStatusMeta[job.status].className}`}>{jobStatusMeta[job.status].label}</span></td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    {job.status === 'pending' && (
                      <>
                        <button disabled={busy === job.id} onClick={() => update(job, 'approved')} className="btn btn-accent btn-sm"><Check size={13} /></button>
                        <button disabled={busy === job.id} onClick={() => update(job, 'rejected')} className="btn btn-ghost btn-sm"><X size={13} /></button>
                      </>
                    )}
                    {job.status === 'approved' && (
                      <button disabled={busy === job.id} onClick={() => update(job, 'closed')} className="btn btn-ghost btn-sm">Close</button>
                    )}
                    {(job.status === 'closed' || job.status === 'rejected') && (
                      <button disabled={busy === job.id} onClick={() => update(job, 'approved')} className="btn btn-ghost btn-sm">Restore</button>
                    )}
                    <Link to={`/jobs/${job.id}`} className="btn btn-ghost btn-sm"><ChevronRight size={13} /></Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && <p className="p-6 text-center text-sm text-muted">No postings in this state.</p>}
      </div>
    </div>
  );
}

/* ------------------------------- users -------------------------------- */

function UsersAdmin({ users }: { users: User[] }) {
  const { push } = useToast();
  const [role, setRole] = useState('');
  const [rows, setRows] = useState(users);
  const [loading, setLoading] = useState(false);

  const filter = async (r: string) => {
    setRole(r);
    setLoading(true);
    try {
      setRows((await api<{ users: User[] }>(`/api/admin/users${r ? `?role=${r}` : ''}`)).users);
    } catch (e: any) {
      push('error', e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-5">
      <div className="flex flex-wrap gap-1.5">
        {['', 'student', 'recruiter', 'admin'].map((r) => (
          <button key={r} onClick={() => filter(r)} className={`chip ${role === r ? 'border-ink bg-ink text-white' : ''}`}>
            {r === '' ? 'Everyone' : r[0].toUpperCase() + r.slice(1)}
          </button>
        ))}
      </div>

      <div className="mt-4 overflow-x-auto rounded-3xl border border-line bg-white">
        {loading ? (
          <div className="flex justify-center p-10"><Spinner className="h-5 w-5 text-muted" /></div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-paper/60 text-[11px] uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Person</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Role</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
                <th className="hidden px-4 py-3 font-semibold md:table-cell">Applications</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u: any) => (
                <tr key={u.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={u.name} size={32} />
                      <div className="min-w-0">
                        <p className="truncate font-medium">{u.name}</p>
                        <p className="truncate text-[11px] text-muted">{u.email}{u.company ? ` · ${u.company}` : ''}</p>
                      </div>
                    </div>
                  </td>
                  <td className="hidden px-4 py-3 sm:table-cell"><span className="badge bg-brand-soft text-brand">{u.role}</span></td>
                  <td className="px-4 py-3 text-xs text-muted">{timeAgo(u.created_at)}</td>
                  <td className="hidden px-4 py-3 text-xs tabular-nums text-muted md:table-cell">{u.applications ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!loading && rows.length === 0 && <p className="p-6 text-center text-sm text-muted">No people match that filter.</p>}
      </div>
    </div>
  );
}
