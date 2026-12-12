import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BriefcaseBusiness, CalendarCheck, CircleCheck, FileText, Send, Sparkles, Trophy, UserRound } from 'lucide-react';
import { api, patch } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Application, Job } from '../lib/types';
import { relativeDate, statusMeta } from '../lib/format';
import { Avatar, EmptyState, PageLoader, ProgressBar, ScoreRing, useToast } from '../components/ui';
import { JobCard } from '../components/JobCard';
import { ResumeReviewPanel } from '../components/ai';

interface DashboardData {
  applications: Application[];
  recommended: Job[];
  byStatus: Record<string, number>;
  completeness: number;
  stats: { total: number; active: number; interviews: number; offers: number };
}

export function Dashboard() {
  const { user, profile: me } = useAuth();
  const { push } = useToast();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      setData(await api<DashboardData>('/api/dashboard'));
    } catch (e: any) {
      push('error', e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <PageLoader label="Loading your dashboard" />;
  if (!data) return <div className="container-page py-16 text-center text-sm text-muted">Could not load your dashboard.</div>;

  const withdraw = async (id: number) => {
    try {
      await patch(`/api/applications/${id}`, { status: 'withdrawn' });
      push('info', 'Application withdrawn.');
      load();
    } catch (e: any) {
      push('error', e.message);
    }
  };

  const statCards = [
    { label: 'Applications', value: data.stats.total, icon: Send, tone: 'bg-brand-soft text-brand' },
    { label: 'In progress', value: data.stats.active, icon: BriefcaseBusiness, tone: 'bg-amber-50 text-amber-700' },
    { label: 'Interviews', value: data.stats.interviews, icon: CalendarCheck, tone: 'bg-violet-50 text-violet-700' },
    { label: 'Offers', value: data.stats.offers, icon: Trophy, tone: 'bg-lime-50 text-lime-700' },
  ];

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand">Student dashboard</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Hi {user?.name.split(' ')[0]}, let's get you hired.</h1>
          <p className="mt-1 text-sm text-muted">{me?.headline || 'Add a headline so recruiters know what you do.'}</p>
        </div>
        <div className="flex gap-2">
          <Link to="/profile" className="btn btn-ghost"><UserRound size={15} /> Edit profile</Link>
          <Link to="/jobs" className="btn btn-primary">Find roles <ArrowRight size={15} /></Link>
        </div>
      </div>

      {/* stats */}
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((s) => (
          <div key={s.label} className="card p-4">
            <div className="flex items-center justify-between">
              <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${s.tone}`}><s.icon size={15} /></span>
              <span className="text-2xl font-bold tracking-tight tabular-nums">{s.value}</span>
            </div>
            <p className="mt-2 text-xs font-medium text-muted">{s.label}</p>
          </div>
        ))}
      </div>

      {data.completeness < 80 && (
        <div className="mt-4 flex flex-wrap items-center gap-4 rounded-3xl border border-brand/20 bg-brand-soft/50 p-4">
          <div className="flex items-center gap-3">
            <ScoreRing score={data.completeness} size={52} stroke={4.5} />
            <div>
              <p className="text-sm font-semibold">Profile strength: {data.completeness}%</p>
              <p className="text-xs text-muted">Recruiters rank complete profiles higher. Add your resume text and experience.</p>
            </div>
          </div>
          <Link to="/profile" className="btn btn-primary btn-sm ml-auto">Finish profile</Link>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        {/* applications */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">Your applications</h2>
            <span className="text-xs text-muted">{data.applications.length} total</span>
          </div>

          {data.applications.length === 0 ? (
            <EmptyState
              icon={<Send size={18} />}
              title="No applications yet"
              body="Find a role that matches your skills, check the fit, then apply with a tailored note."
              action={<Link to="/jobs" className="btn btn-primary btn-sm">Browse roles</Link>}
            />
          ) : (
            <div className="space-y-2.5">
              {data.applications.map((app) => {
                const meta = statusMeta[app.status];
                const closing = ['hired', 'rejected', 'withdrawn'].includes(app.status);
                return (
                  <div key={app.id} className="card flex items-center gap-3 p-3.5">
                    <Avatar name={app.company || 'Company'} size={40} />
                    <div className="min-w-0 flex-1">
                      <Link to={`/jobs/${app.job_id}`} className="block truncate text-sm font-semibold hover:text-brand">{app.title}</Link>
                      <p className="truncate text-xs text-muted">
                        {app.company} · {app.type === 'internship' ? 'Internship' : 'Full-time'} · applied {relativeDate(app.created_at)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {app.match_score != null && (
                        <span className="hidden text-[11px] font-semibold tabular-nums text-muted sm:block">{app.match_score}% fit</span>
                      )}
                      <span className={`badge ${meta.className}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} /> {meta.label}
                      </span>
                      {!closing && (
                        <button
                          onClick={() => withdraw(app.id)}
                          className="hidden text-[11px] text-muted underline-offset-2 hover:text-rose-600 hover:underline sm:block"
                        >
                          Withdraw
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* funnel */}
          {data.applications.length > 0 && (
            <div className="card mt-4 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">Pipeline</p>
              <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-paper-deep">
                {(['applied', 'reviewing', 'shortlisted', 'interview', 'offer', 'hired'] as const).map((s) => {
                  const n = data.byStatus[s] || 0;
                  if (!n) return null;
                  const total = data.applications.length;
                  return <div key={s} className={`${statusMeta[s].dot} h-full`} style={{ width: `${(n / total) * 100}%` }} title={`${statusMeta[s].label}: ${n}`} />;
                })}
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
                {(['applied', 'reviewing', 'shortlisted', 'interview', 'offer', 'hired', 'rejected'] as const).map((s) => (
                  <span key={s} className="inline-flex items-center gap-1.5 text-[11px] text-muted">
                    <span className={`h-1.5 w-1.5 rounded-full ${statusMeta[s].dot}`} /> {statusMeta[s].label} {data.byStatus[s] || 0}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6">
            <h2 className="mb-3 text-lg font-semibold tracking-tight">Resume check</h2>
            <ResumeReviewPanel />
          </div>
        </section>

        {/* recommended */}
        <aside className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">Best matches for you</h2>
            <Link to="/jobs?sort=match" className="text-xs font-semibold text-brand hover:underline">See all</Link>
          </div>
          {data.recommended.length === 0 ? (
            <EmptyState icon={<Sparkles size={18} />} title="You've applied to everything open" body="Check back soon — new roles land every week." />
          ) : (
            <div className="space-y-3">
              {data.recommended.slice(0, 4).map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          )}

          <div className="rounded-3xl border border-line bg-ink p-5 text-white">
            <Sparkles size={18} className="text-accent" />
            <p className="mt-2 text-sm font-semibold">One fix beats ten applications</p>
            <p className="mt-1 text-xs leading-relaxed text-white/60">
              Pick your top match, read the missing skills, and add one honest project that proves them. Match scores jump fast.
            </p>
            <Link to="/jobs?sort=match" className="btn btn-accent btn-sm mt-4 w-full">Open my top match</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
