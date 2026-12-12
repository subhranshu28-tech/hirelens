import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, FileText, MessagesSquare, Search, Sparkles, Target, TrendingUp, Zap } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Job, PublicStats } from '../lib/types';
import { JobCard } from '../components/JobCard';
import { ScoreRing } from '../components/ui';

const fallbackStats: PublicStats = { jobs: 13, internships: 4, students: 6, companies: 6, hires: 1 };

export function Landing() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<PublicStats>(fallbackStats);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');

  useEffect(() => {
    api<PublicStats>('/api/stats').then(setStats).catch(() => {});
    const sort = user?.role === 'student' ? '&sort=match' : '';
    api<{ jobs: Job[] }>(`/api/jobs?limit=4${sort}`).then((r) => setJobs(r.jobs)).catch(() => {});
  }, [user?.role]);

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (location.trim()) params.set('location', location.trim());
    navigate(`/jobs?${params.toString()}`);
  };

  return (
    <div>
      {/* ---------------- hero ---------------- */}
      <section className="container-page pt-5">
        <div className="relative overflow-hidden rounded-[2rem] bg-ink text-white">
          <div className="hero-grid absolute inset-0 opacity-70" />
          <div className="absolute -right-24 -top-28 h-80 w-80 rounded-full bg-brand/40 blur-[90px]" />
          <div className="absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-accent/10 blur-[80px]" />

          <div className="relative grid gap-10 px-6 py-12 sm:px-10 sm:py-16 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:px-14">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-accent">
                <Sparkles size={12} /> AI matching, not keyword soup
              </span>
              <h1 className="mt-5 text-[2.45rem] font-bold leading-[1.03] tracking-[-0.045em] sm:text-[3rem] lg:text-[3.3rem]">
                Find work that fits
                <br />
                what you can
                <br />
                <span className="relative inline-block">
                  <span className="relative z-10 font-display italic text-accent">actually</span>
                  <svg className="absolute -bottom-1 left-0 w-full" height="10" viewBox="0 0 200 10" preserveAspectRatio="none">
                    <path d="M2 7 Q 60 1 100 5 T 198 4" stroke="#d3f36a" strokeWidth="2.5" fill="none" opacity="0.55" />
                  </svg>
                </span>{' '}
                do.
              </h1>
              <p className="mt-5 max-w-lg text-[0.98rem] leading-relaxed text-white/65">
                HireLens reads your real skills and the role's real requirements, then shows you where you stand — and exactly what to fix before you apply.
              </p>

              <form onSubmit={search} className="mt-7 rounded-2xl bg-white p-2 shadow-lift sm:flex sm:items-center sm:gap-1">
                <div className="flex flex-1 items-center gap-2 px-3">
                  <Search size={17} className="text-muted" />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Role, skill or company"
                    className="w-full bg-transparent py-2.5 text-sm text-ink outline-none placeholder:text-[#9b9ea6]"
                  />
                </div>
                <div className="hidden h-6 w-px bg-line sm:block" />
                <div className="hidden flex-1 items-center gap-2 px-3 sm:flex">
                  <Target size={16} className="text-muted" />
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="City or remote"
                    className="w-full bg-transparent py-2.5 text-sm text-ink outline-none placeholder:text-[#9b9ea6]"
                  />
                </div>
                <button type="submit" className="btn btn-primary mt-2 w-full sm:mt-0 sm:w-auto">
                  Search <ArrowRight size={15} />
                </button>
              </form>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-white/55">
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 size={13} className="text-accent" /> Free for students</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 size={13} className="text-accent" /> Verified postings</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 size={13} className="text-accent" /> No resume black holes</span>
              </div>
            </div>

            {/* match preview card */}
            <div className="relative mx-auto w-full max-w-sm lg:mx-0 lg:justify-self-end">
              <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-sm">
                <div className="rounded-2xl bg-white p-4 text-ink shadow-lift">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="badge bg-accent-soft text-[#3f4a13]">Internship</span>
                      <span className="text-[11px] text-muted">DataSpring</span>
                    </div>
                    <ScoreRing score={92} size={54} stroke={4.5} />
                  </div>
                  <p className="mt-3 text-[15px] font-semibold tracking-tight">Data Analyst Intern</p>
                  <p className="text-xs text-muted">Remote · ₹25,000/mo</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {['SQL', 'Python', 'pandas', 'statistics'].map((s) => (
                      <span key={s} className="chip border-emerald-200 bg-emerald-50 text-emerald-800">{s}</span>
                    ))}
                    <span className="chip border-amber-200 bg-amber-50 text-amber-800">Power BI</span>
                  </div>
                  <div className="mt-3 border-t border-line pt-3">
                    <p className="text-[11px] leading-relaxed text-muted">
                      <span className="font-semibold text-emerald-700">Strong fit.</span> 4 of 5 required skills found in your profile. Add a dashboard project to close the gap.
                    </p>
                  </div>
                </div>
                <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-[11px] text-white/60">
                  <Zap size={12} className="text-accent" /> Scored against {stats.jobs} live roles in under 40ms
                </div>
              </div>
              <div className="absolute -right-2 -top-3 hidden rotate-3 rounded-xl bg-accent px-3 py-1.5 text-[11px] font-bold text-ink shadow-lift sm:block">
                Explains the why
              </div>
            </div>
          </div>

          {/* stats strip */}
          <div className="relative grid grid-cols-2 gap-px border-t border-white/10 bg-white/10 sm:grid-cols-4">
            {[
              { label: 'Live roles', value: stats.jobs, icon: TrendingUp },
              { label: 'Internships', value: stats.internships, icon: Sparkles },
              { label: 'Students', value: stats.students, icon: Target },
              { label: 'Companies', value: stats.companies, icon: CheckCircle2 },
            ].map((s) => (
              <div key={s.label} className="bg-ink px-6 py-5">
                <p className="text-2xl font-bold tracking-tight">{s.value}</p>
                <p className="mt-0.5 text-[11px] uppercase tracking-wider text-white/45">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- featured jobs ---------------- */}
      <section className="container-page mt-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
              {user?.role === 'student' ? 'Picked for you' : 'Fresh openings'}
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-[1.7rem]">
              {user?.role === 'student' ? 'Roles ranked against your profile' : 'Roles worth a look this week'}
            </h2>
          </div>
          <Link to="/jobs" className="inline-flex items-center gap-1 text-sm font-semibold text-ink hover:text-brand">
            View all roles <ArrowRight size={14} />
          </Link>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {jobs.map((job) => (
            <JobCard key={job.id} job={job} />
          ))}
        </div>
      </section>

      {/* ---------------- AI tools ---------------- */}
      <section id="ai" className="container-page mt-20 scroll-mt-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand">Built-in AI</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-[1.9rem]">A coach in the loop, not a slot machine</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Every suggestion is grounded in your profile and the job description. Nothing is invented, and you can see the evidence.
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <Feature
            icon={<Target size={18} />}
            title="Match with a reason"
            body="Skill coverage, description similarity and profile strength — broken down, so you know whether to apply or upskill first."
            tag="Scores 0–100"
          />
          <Feature
            icon={<FileText size={18} />}
            title="Cover letters in your voice"
            body="Drafts grounded in your real projects and the role's language. Edit it, make it yours, then send."
            tag="Drafts in seconds"
          />
          <Feature
            icon={<MessagesSquare size={18} />}
            title="Interview prep that stings"
            body="Role-specific behavioural and technical questions, with a note on what a good answer actually sounds like."
            tag="6 questions per role"
          />
        </div>

        <div className="mt-4 grid gap-4 rounded-3xl border border-line bg-white p-5 sm:grid-cols-[1.2fr_1fr] sm:p-7">
          <div>
            <span className="badge bg-brand-soft text-brand">Resume review</span>
            <h3 className="mt-3 text-xl font-bold tracking-tight">Find out why you're not getting callbacks.</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              HireLens checks structure, quantified impact, action verbs and keyword coverage against a target role — then gives you the shortest path to a better resume.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/register" className="btn btn-primary btn-sm">Try it free</Link>
              <Link to="/login" className="btn btn-ghost btn-sm">Use a demo account</Link>
            </div>
          </div>
          <div className="space-y-2 rounded-2xl bg-paper p-4">
            {[
              ['Quantified impact', true],
              ['Action verbs', true],
              ['Role keyword match', false],
              ['Core sections', true],
            ].map(([label, pass]) => (
              <div key={label as string} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-xs">
                <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${pass ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-600'}`}>
                  {pass ? '✓' : '!'}
                </span>
                <span className="font-medium">{label}</span>
                <span className="ml-auto text-muted">{pass ? 'Pass' : 'Fix'}</span>
              </div>
            ))}
            <p className="pt-1 text-[11px] leading-relaxed text-muted">
              <span className="font-semibold text-ink">Next fix:</span> add “Power BI” and one measurable result to your data project.
            </p>
          </div>
        </div>
      </section>

      {/* ---------------- how it works ---------------- */}
      <section className="container-page mt-20">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand">How it works</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-[1.9rem]">Less scrolling. Better decisions.</h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
              Students get direction, recruiters get signal, placement cells get a live view of the season.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link to="/register" className="btn btn-accent">Create a student profile</Link>
              <Link to="/register?role=recruiter" className="btn btn-ghost">I'm hiring</Link>
            </div>
          </div>
          <ol className="space-y-3">
            {[
              { n: '01', t: 'Build a profile that says something', d: 'Skills, projects, resume text. Takes about four minutes.' },
              { n: '02', t: 'See your real fit', d: 'Every role gets a score with matched and missing skills — no black box.' },
              { n: '03', t: 'Apply with better material', d: 'Generate a cover letter, rehearse the interview, track every stage.' },
            ].map((s) => (
              <li key={s.n} className="flex gap-4 rounded-2xl border border-line bg-white p-4">
                <span className="font-display text-xl italic text-brand">{s.n}</span>
                <div>
                  <p className="font-semibold tracking-tight">{s.t}</p>
                  <p className="mt-0.5 text-sm text-muted">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------- CTA ---------------- */}
      <section className="container-page mt-20">
        <div className="relative overflow-hidden rounded-[2rem] bg-ink px-6 py-12 text-white sm:px-12">
          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-brand/40 blur-[80px]" />
          <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div>
              <h2 className="max-w-xl text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
                Your next role is probably already here. Let's check the fit.
              </h2>
              <p className="mt-2 max-w-lg text-sm text-white/60">
                Join as a student, a recruiter, or run your placement cell from one dashboard.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/register" className="btn btn-accent btn-lg">Get started free</Link>
              <Link to="/jobs" className="btn btn-lg border-white/20 bg-white/5 text-white hover:bg-white/10">Browse roles</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function Feature({ icon, title, body, tag }: { icon: React.ReactNode; title: string; body: string; tag: string }) {
  return (
    <div className="group rounded-3xl border border-line bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-lift">
      <div className="flex items-center justify-between">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-soft text-brand">{icon}</span>
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted">{tag}</span>
      </div>
      <h3 className="mt-4 font-semibold tracking-tight">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">{body}</p>
    </div>
  );
}
