import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, BriefcaseBusiness, CheckCircle2, ChevronRight, ClipboardList, Eye, MapPin,
  Plus, Send, Sparkles, Users, Wand2, X,
} from 'lucide-react';
import { api, patch, post } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Application, AppStatus, Job, RecruiterData } from '../lib/types';
import { formatSalary, jobStatusMeta, statusMeta, timeAgo } from '../lib/format';
import { Avatar, EmptyState, Modal, PageLoader, ScoreRing, Spinner, Tabs, useToast } from '../components/ui';
import { useJobParser } from '../components/ai';

type Tab = 'overview' | 'post' | 'applicants';

const APPLICANT_STAGES: AppStatus[] = ['applied', 'reviewing', 'shortlisted', 'interview', 'offer', 'hired', 'rejected'];

const blankJob = {
  title: '',
  company: '',
  type: 'job',
  work_mode: 'onsite',
  location: '',
  salary_min: '',
  salary_max: '',
  stipend: '',
  min_experience: '0',
  description: '',
  skills: [] as string[],
};

export function Recruiter() {
  const { user } = useAuth();
  const { push } = useToast();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'overview';
  const [data, setData] = useState<RecruiterData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Application | null>(null);

  const load = async () => {
    try {
      setData(await api<RecruiterData>('/api/recruiter/applications'));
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

  const setTab = (t: string) => {
    const next = new URLSearchParams(params);
    next.set('tab', t);
    setParams(next, { replace: true });
  };

  if (loading) return <PageLoader label="Loading recruiter workspace" />;
  if (!data) return <div className="container-page py-16 text-center text-sm text-muted">Could not load the workspace.</div>;

  const jobFilter = params.get('job');
  const filteredApps = jobFilter ? data.applications.filter((a) => String(a.job_id) === jobFilter) : data.applications;

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand">Recruiter workspace</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{user?.company || user?.name}</h1>
          <p className="mt-1 text-sm text-muted">Post roles, rank applicants by fit, and move candidates through the pipeline.</p>
        </div>
        <button onClick={() => setTab('post')} className="btn btn-primary"><Plus size={15} /> Post a role</button>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'overview', label: 'Overview' },
            { value: 'applicants', label: 'Applicants', count: data.applications.length },
            { value: 'post', label: 'Post a role' },
          ]}
        />
      </div>

      {tab === 'overview' && (
        <Overview data={data} onTab={setTab} onSelect={setSelected} reload={load} />
      )}
      {tab === 'post' && <PostJob onDone={() => { setTab('overview'); load(); }} />}
      {tab === 'applicants' && (
        <Applicants
          apps={filteredApps}
          jobs={data.jobs}
          jobFilter={jobFilter}
          onFilter={(id) => {
            const next = new URLSearchParams(params);
            if (id) next.set('job', id);
            else next.delete('job');
            setParams(next, { replace: true });
          }}
          onSelect={setSelected}
        />
      )}

      <ApplicantModal
        app={selected}
        onClose={() => setSelected(null)}
        onUpdated={() => { setSelected(null); load(); }}
      />
    </div>
  );
}

/* ------------------------------ overview ------------------------------ */

function Overview({ data, onTab, onSelect, reload }: { data: RecruiterData; onTab: (t: Tab) => void; onSelect: (a: Application) => void; reload: () => void }) {
  const { push } = useToast();
  const [busy, setBusy] = useState<number | null>(null);

  const close = async (job: Job) => {
    setBusy(job.id);
    try {
      await patch(`/api/jobs/${job.id}`, { status: job.status === 'closed' ? 'pending' : 'closed' });
      push('success', job.status === 'closed' ? 'Role reopened for review.' : 'Role closed to new applications.');
      reload();
    } catch (e: any) {
      push('error', e.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Live roles', value: data.stats.openJobs, icon: BriefcaseBusiness },
          { label: 'Awaiting approval', value: data.stats.pending, icon: ClipboardList },
          { label: 'Applicants', value: data.stats.applicants, icon: Users },
          { label: 'Shortlisted+', value: data.stats.shortlisted, icon: CheckCircle2 },
        ].map((s) => (
          <div key={s.label} className="card p-4">
            <div className="flex items-center justify-between">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-soft text-brand"><s.icon size={15} /></span>
              <span className="text-2xl font-bold tabular-nums tracking-tight">{s.value}</span>
            </div>
            <p className="mt-2 text-xs font-medium text-muted">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">Your postings</h2>
            <button onClick={() => onTab('post')} className="text-xs font-semibold text-brand hover:underline">+ New role</button>
          </div>
          {data.jobs.length === 0 ? (
            <EmptyState icon={<BriefcaseBusiness size={18} />} title="No postings yet" body="Post your first role — AI can auto-fill the details from a pasted description." action={<button onClick={() => onTab('post')} className="btn btn-primary btn-sm">Post a role</button>} />
          ) : (
            <div className="space-y-2.5">
              {data.jobs.map((job) => (
                <div key={job.id} className="card flex items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link to={`/jobs/${job.id}`} className="truncate text-sm font-semibold hover:text-brand">{job.title}</Link>
                      <span className={`badge ${jobStatusMeta[job.status].className}`}>{jobStatusMeta[job.status].label}</span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {job.type === 'internship' ? 'Internship' : 'Full-time'} · {job.location || 'Flexible'} · {formatSalary(job)} · {timeAgo(job.created_at)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="hidden rounded-full bg-paper px-2.5 py-1 text-[11px] font-semibold sm:block">{job.application_count || 0} applied</span>
                    <button
                      onClick={() => { onTab('applicants'); }}
                      className="btn btn-ghost btn-sm"
                    >
                      Applicants
                    </button>
                    {job.status === 'approved' && <button disabled={busy === job.id} onClick={() => close(job)} className="text-[11px] text-muted hover:text-rose-600">Close</button>}
                    {job.status === 'closed' && <button disabled={busy === job.id} onClick={() => close(job)} className="text-[11px] text-muted hover:text-ink">Reopen</button>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <aside>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">Latest applicants</h2>
            <button onClick={() => onTab('applicants')} className="inline-flex items-center gap-0.5 text-xs font-semibold text-brand hover:underline">
              All <ArrowRight size={12} />
            </button>
          </div>
          {data.applications.length === 0 ? (
            <EmptyState icon={<Users size={18} />} title="No applicants yet" body="Once candidates apply, they appear here ranked by match." />
          ) : (
            <div className="space-y-2">
              {data.applications.slice(0, 6).map((a) => (
                <button key={a.id} onClick={() => onSelect(a)} className="card flex w-full items-center gap-3 p-3 text-left transition hover:border-[#d5d0c2]">
                  <Avatar name={a.student_name || 'Candidate'} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{a.student_name}</p>
                    <p className="truncate text-[11px] text-muted">{a.title}</p>
                  </div>
                  <ScoreRing score={a.match_score || 0} size={38} stroke={3.5} />
                </button>
              ))}
            </div>
          )}
          <div className="mt-4 rounded-3xl border border-line bg-ink p-5 text-white">
            <Sparkles size={18} className="text-accent" />
            <p className="mt-2 text-sm font-semibold">Rank on evidence</p>
            <p className="mt-1 text-xs leading-relaxed text-white/60">
              Applicants are sorted by match score, not application time. Click a candidate to see their skills, resume and letter.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}

/* ------------------------------- post job ----------------------------- */

function PostJob({ onDone }: { onDone: () => void }) {
  const { user } = useAuth();
  const { push } = useToast();
  const { parse, parsing } = useJobParser();
  const [form, setForm] = useState({ ...blankJob, company: user?.company || '' });
  const [skillInput, setSkillInput] = useState('');
  const [jd, setJd] = useState('');
  const [saving, setSaving] = useState(false);
  const [parsed, setParsed] = useState(false);

  const set = (key: string, value: any) => setForm((f) => ({ ...f, [key]: value }));

  const addSkill = (raw: string) => {
    const parts = raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (!parts.length) return;
    set('skills', [...new Set([...form.skills, ...parts])].slice(0, 20));
    setSkillInput('');
  };

  const autoFill = async () => {
    if (jd.trim().length < 40) {
      push('error', 'Paste a longer description first.');
      return;
    }
    try {
      const r = await parse(jd);
      setForm((f) => ({
        ...f,
        title: r.title || f.title,
        company: r.company || f.company,
        type: r.type,
        work_mode: r.work_mode,
        location: r.location || f.location,
        skills: r.skills?.length ? r.skills : f.skills,
        salary_min: r.salary_min ? String(r.salary_min) : f.salary_min,
        salary_max: r.salary_max ? String(r.salary_max) : f.salary_max,
        stipend: r.stipend ? String(r.stipend) : f.stipend,
        min_experience: String(r.min_experience || 0),
        description: f.description || jd,
      }));
      setParsed(true);
      push('success', `Parsed ${r.skills?.length || 0} skills and the role details. Check them before posting.`);
    } catch (e: any) {
      push('error', e.message);
    }
  };

  const submit = async (publish = true) => {
    setSaving(true);
    try {
      await post('/api/jobs', {
        ...form,
        salary_min: form.salary_min ? Number(form.salary_min) : null,
        salary_max: form.salary_max ? Number(form.salary_max) : null,
        stipend: form.stipend ? Number(form.stipend) : null,
        min_experience: Number(form.min_experience || 0),
        publish,
      });
      push('success', publish ? 'Submitted for placement-cell review.' : 'Saved as a draft.');
      onDone();
    } catch (e: any) {
      push('error', e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <section className="card p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold tracking-tight">Paste a description, let AI fill the form</h2>
              <p className="mt-0.5 text-xs text-muted">We extract title, type, location, salary and skills — you stay in control.</p>
            </div>
            <Sparkles size={18} className="text-brand" />
          </div>
          <textarea
            className="input mt-3 min-h-[120px] text-[13px]"
            placeholder="Paste the job description here…"
            value={jd}
            onChange={(e) => setJd(e.target.value)}
          />
          <div className="mt-2 flex items-center justify-between">
            <button onClick={autoFill} disabled={parsing} className="btn btn-brand btn-sm">
              {parsing ? <Spinner className="h-3.5 w-3.5" /> : <Wand2 size={14} />} Auto-fill from description
            </button>
            {parsed && <span className="badge bg-emerald-100 text-emerald-800">Parsed</span>}
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-semibold tracking-tight">Role details</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label">Job title *</label>
              <input className="input" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Frontend Engineer (React)" />
            </div>
            <div>
              <label className="label">Company *</label>
              <input className="input" value={form.company} onChange={(e) => set('company', e.target.value)} />
            </div>
            <div>
              <label className="label">Location</label>
              <input className="input" value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Bengaluru, Karnataka" />
            </div>
            <div>
              <label className="label">Type</label>
              <select className="input" value={form.type} onChange={(e) => set('type', e.target.value)}>
                <option value="job">Full-time</option>
                <option value="internship">Internship</option>
              </select>
            </div>
            <div>
              <label className="label">Work mode</label>
              <select className="input" value={form.work_mode} onChange={(e) => set('work_mode', e.target.value)}>
                <option value="onsite">On-site</option>
                <option value="hybrid">Hybrid</option>
                <option value="remote">Remote</option>
              </select>
            </div>
            {form.type === 'internship' ? (
              <div>
                <label className="label">Monthly stipend (₹)</label>
                <input type="number" className="input" value={form.stipend} onChange={(e) => set('stipend', e.target.value)} placeholder="25000" />
              </div>
            ) : (
              <>
                <div>
                  <label className="label">Salary min (₹/yr)</label>
                  <input type="number" className="input" value={form.salary_min} onChange={(e) => set('salary_min', e.target.value)} placeholder="800000" />
                </div>
                <div>
                  <label className="label">Salary max (₹/yr)</label>
                  <input type="number" className="input" value={form.salary_max} onChange={(e) => set('salary_max', e.target.value)} placeholder="1400000" />
                </div>
              </>
            )}
            <div>
              <label className="label">Min. experience (years)</label>
              <input type="number" min={0} className="input" value={form.min_experience} onChange={(e) => set('min_experience', e.target.value)} />
            </div>
          </div>

          <div className="mt-4">
            <label className="label">Skills</label>
            <div className="flex flex-wrap gap-1.5">
              {form.skills.map((s) => (
                <span key={s} className="chip border-brand/20 bg-brand-soft text-brand">
                  {s}
                  <button type="button" onClick={() => set('skills', form.skills.filter((x) => x !== s))} className="text-brand/60 hover:text-brand" aria-label={`Remove ${s}`}><X size={11} /></button>
                </span>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                className="input"
                placeholder="Add a skill and press Enter"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addSkill(skillInput); }
                }}
              />
              <button type="button" onClick={() => addSkill(skillInput)} className="btn btn-ghost shrink-0"><Plus size={15} /></button>
            </div>
          </div>

          <div className="mt-4">
            <label className="label">Description *</label>
            <textarea className="input min-h-[200px]" value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="What the team does, what the person will own, and what you're looking for…" />
            <p className="mt-1.5 text-[11px] text-muted">{form.description.length} characters — at least 30 required.</p>
          </div>
        </section>
      </div>

      <aside className="space-y-3 lg:sticky lg:top-20 lg:self-start">
        <div className="card p-5">
          <p className="text-sm font-semibold">Before you post</p>
          <ul className="mt-3 space-y-2 text-xs text-muted">
            {[
              'List 4–8 skills that actually matter for the role.',
              'Include a salary or stipend range — postings with pay get 2× more applicants.',
              'Describe outcomes, not just responsibilities.',
              'Every posting is reviewed by the placement cell.',
            ].map((t) => (
              <li key={t} className="flex gap-2"><CheckCircle2 size={13} className="mt-0.5 shrink-0 text-emerald-600" /> {t}</li>
            ))}
          </ul>
        </div>
        <button onClick={() => submit(true)} disabled={saving} className="btn btn-primary w-full">
          {saving ? <Spinner className="h-4 w-4" /> : <Send size={15} />} Submit for review
        </button>
        <button onClick={() => submit(false)} disabled={saving} className="btn btn-ghost w-full">Save as draft</button>
        <p className="px-1 text-[11px] leading-relaxed text-muted">
          Posted roles go live after the placement cell approves them. You can close or reopen a role anytime.
        </p>
      </aside>
    </div>
  );
}

/* ------------------------------ applicants ---------------------------- */

function Applicants({
  apps, jobs, jobFilter, onFilter, onSelect,
}: {
  apps: Application[];
  jobs: Job[];
  jobFilter: string | null;
  onFilter: (id: string | null) => void;
  onSelect: (a: Application) => void;
}) {
  const [stage, setStage] = useState<AppStatus | ''>('');
  const filtered = stage ? apps.filter((a) => a.status === stage) : apps;
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const a of apps) c[a.status] = (c[a.status] || 0) + 1;
    return c;
  }, [apps]);

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-2">
        <select
          className="input w-auto min-w-[200px] py-2 text-[13px]"
          value={jobFilter || ''}
          onChange={(e) => onFilter(e.target.value || null)}
        >
          <option value="">All postings</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>{j.title} ({j.application_count || 0})</option>
          ))}
        </select>
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
          <button onClick={() => setStage('')} className={`chip shrink-0 ${stage === '' ? 'border-ink bg-ink text-white' : ''}`}>All {apps.length}</button>
          {APPLICANT_STAGES.map((s) => (
            <button key={s} onClick={() => setStage(stage === s ? '' : s)} className={`chip shrink-0 ${stage === s ? 'border-ink bg-ink text-white' : ''}`}>
              {statusMeta[s].label} {counts[s] || 0}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-5">
          <EmptyState icon={<Users size={18} />} title="No applicants in this view" body="Try another stage or posting. New applications appear ranked by match score." />
        </div>
      ) : (
        <>
          {/* desktop table */}
          <div className="mt-4 hidden overflow-hidden rounded-3xl border border-line bg-white md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-paper/60 text-[11px] uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Candidate</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Match</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Applied</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => (
                  <tr key={a.id} onClick={() => onSelect(a)} className="cursor-pointer border-b border-line last:border-0 hover:bg-paper/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={a.student_name || 'Candidate'} size={34} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{a.student_name}</p>
                          <p className="max-w-[220px] truncate text-[11px] text-muted">{a.headline || a.student_email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">{a.title}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <ScoreRing score={a.match_score || 0} size={34} stroke={3} />
                        <span className="text-[11px] text-muted">{a.match_score || 0}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`badge ${statusMeta[a.status].className}`}>{statusMeta[a.status].label}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">{timeAgo(a.created_at)}</td>
                    <td className="px-4 py-3 text-right"><ChevronRight size={15} className="inline text-muted" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* mobile cards */}
          <div className="mt-4 space-y-2.5 md:hidden">
            {filtered.map((a) => (
              <button key={a.id} onClick={() => onSelect(a)} className="card flex w-full items-center gap-3 p-3.5 text-left">
                <Avatar name={a.student_name || 'Candidate'} size={38} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{a.student_name}</p>
                  <p className="truncate text-[11px] text-muted">{a.title}</p>
                  <span className={`badge mt-1 ${statusMeta[a.status].className}`}>{statusMeta[a.status].label}</span>
                </div>
                <ScoreRing score={a.match_score || 0} size={44} stroke={3.5} />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* --------------------------- applicant modal -------------------------- */

function ApplicantModal({ app, onClose, onUpdated }: { app: Application | null; onClose: () => void; onUpdated: () => void }) {
  const { push } = useToast();
  const [busy, setBusy] = useState(false);

  const move = async (status: AppStatus) => {
    if (!app) return;
    setBusy(true);
    try {
      await patch(`/api/applications/${app.id}`, { status });
      push('success', `Moved to ${statusMeta[status].label.toLowerCase()}.`);
      onUpdated();
    } catch (e: any) {
      push('error', e.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { setBusy(false); }, [app]);

  return (
    <Modal open={!!app} onClose={onClose} title={app?.student_name || 'Applicant'} subtitle={app?.student_email} wide>
      {app && (
        <div className="grid gap-5 sm:grid-cols-[1fr_200px]">
          <div>
            <p className="text-sm text-muted">{app.headline}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(app.skills || []).map((s) => <span key={s} className="chip">{s}</span>)}
            </div>

            <div className="mt-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Applied to</p>
              <p className="mt-1 text-sm font-semibold">{app.title}</p>
              <p className="text-xs text-muted">{app.company} · {timeAgo(app.created_at)}</p>
            </div>

            {(app.education || app.experience) && (
              <div className="mt-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Background</p>
                {app.education && <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{app.education}</p>}
                {app.experience && <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-muted">{app.experience}</p>}
              </div>
            )}

            {app.resume_text && (
              <details className="mt-5 rounded-2xl border border-line bg-white">
                <summary className="cursor-pointer px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                  Resume text
                </summary>
                <pre className="prose-resume max-h-64 overflow-auto border-t border-line p-3.5 text-ink-soft">{app.resume_text}</pre>
              </details>
            )}

            <div className="mt-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Cover letter</p>
              <p className="mt-1.5 whitespace-pre-wrap rounded-2xl bg-paper p-3.5 text-[13px] leading-relaxed text-ink-soft">
                {app.cover_letter?.trim() || 'No cover letter attached.'}
              </p>
            </div>

            <div className="mt-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Match reason</p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">{app.match_reason || 'No match summary available.'}</p>
            </div>
          </div>

          <div>
            <div className="rounded-2xl bg-paper p-4 text-center">
              <ScoreRing score={app.match_score || 0} size={82} stroke={7} />
              <p className="mt-2 text-[11px] text-muted">AI match score</p>
            </div>
            <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-muted">Move to</p>
            <div className="mt-2 space-y-1.5">
              {(['reviewing', 'shortlisted', 'interview', 'offer', 'hired', 'rejected'] as AppStatus[]).map((s) => (
                <button
                  key={s}
                  disabled={busy || app.status === s}
                  onClick={() => move(s)}
                  className={`w-full rounded-xl border px-3 py-1.5 text-left text-xs font-medium transition ${
                    app.status === s ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-[#cfcabb]'
                  }`}
                >
                  {statusMeta[s].label}
                </button>
              ))}
            </div>
            <Link to={`/jobs/${app.job_id}`} className="btn btn-ghost btn-sm mt-3 w-full"><Eye size={13} /> View posting</Link>
          </div>
        </div>
      )}
    </Modal>
  );
}
