import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, BadgeCheck, Building2, CheckCircle2, Clock, FileText, MapPin, MessagesSquare,
  Send, Sparkles, Users, Wallet, XCircle, BriefcaseBusiness,
} from 'lucide-react';
import { api, patch, post } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Application, Job, Match } from '../lib/types';
import { formatSalary, jobStatusMeta, statusMeta, timeAgo } from '../lib/format';
import { Avatar, Modal, PageLoader, ScoreRing, Spinner, useToast } from '../components/ui';
import { CoverLetterPanel, InterviewPanel, MatchPanel } from '../components/ai';

interface JobResponse {
  job: Job;
  myApplication: Pick<Application, 'id' | 'status' | 'match_score' | 'created_at'> | null;
  match: Match | null;
  isOwner: boolean;
}

export function JobDetail() {
  const { id } = useParams();
  const { user, profile } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState<JobResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [applyOpen, setApplyOpen] = useState(false);
  const [interviewOpen, setInterviewOpen] = useState(false);
  const [letter, setLetter] = useState('');
  const [applying, setApplying] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);

  const load = async () => {
    try {
      setData(await api<JobResponse>(`/api/jobs/${id}`));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) return <PageLoader label="Loading role" />;
  if (error || !data) {
    return (
      <div className="container-page py-16 text-center">
        <p className="text-lg font-semibold">Role not available</p>
        <p className="mt-1 text-sm text-muted">{error}</p>
        <Link to="/jobs" className="btn btn-ghost mt-5">Back to roles</Link>
      </div>
    );
  }

  const { job, myApplication, match, isOwner } = data;
  const canApply = user?.role === 'student' && job.status === 'approved';

  const apply = async () => {
    setApplying(true);
    try {
      await post(`/api/jobs/${job.id}/apply`, { coverLetter: letter });
      push('success', 'Application sent. Track it from your dashboard.');
      setApplyOpen(false);
      setLetter('');
      await load();
    } catch (e: any) {
      push('error', e.message);
    } finally {
      setApplying(false);
    }
  };

  const setJobStatus = async (status: string, admin = false) => {
    setStatusBusy(true);
    try {
      if (admin) await patch(`/api/admin/jobs/${job.id}`, { status });
      else await patch(`/api/jobs/${job.id}`, { status });
      push('success', `Posting marked ${status}.`);
      await load();
    } catch (e: any) {
      push('error', e.message);
    } finally {
      setStatusBusy(false);
    }
  };

  return (
    <div className="container-page py-8">
      <button onClick={() => navigate(-1)} className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-ink">
        <ArrowLeft size={15} /> Back
      </button>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* main */}
        <div className="min-w-0">
          <div className="card overflow-hidden">
            <div className="border-b border-line bg-gradient-to-br from-white to-paper/60 p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`badge ${job.type === 'internship' ? 'bg-accent-soft text-[#3f4a13]' : 'bg-brand-soft text-brand'}`}>
                  {job.type === 'internship' ? 'Internship' : 'Full-time'}
                </span>
                {job.work_mode !== 'onsite' && <span className="badge bg-sky-50 text-sky-700">{job.work_mode}</span>}
                {job.status !== 'approved' && (
                  <span className={`badge ${jobStatusMeta[job.status].className}`}>{jobStatusMeta[job.status].label}</span>
                )}
                <span className="text-xs text-muted">Posted {timeAgo(job.created_at)}</span>
              </div>

              <h1 className="mt-3 text-2xl font-bold leading-tight tracking-tight sm:text-[2rem]">{job.title}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted">
                <span className="inline-flex items-center gap-1.5 font-medium text-ink-soft"><Building2 size={15} /> {job.company}</span>
                <span className="inline-flex items-center gap-1.5"><MapPin size={15} /> {job.location || 'Location flexible'}</span>
                <span className="inline-flex items-center gap-1.5"><Wallet size={15} /> {formatSalary(job)}</span>
                {job.application_count != null && job.application_count > 0 && (
                  <span className="inline-flex items-center gap-1.5"><Users size={15} /> {job.application_count} applied</span>
                )}
              </div>

              {job.skills?.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {job.skills.map((s) => (
                    <span key={s} className="chip bg-white">{s}</span>
                  ))}
                </div>
              )}
            </div>

            <div className="p-6 sm:p-8">
              <Description text={job.description} />
            </div>
          </div>

          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-line bg-white/60 p-4 text-xs leading-relaxed text-muted">
            <BadgeCheck size={16} className="mt-0.5 shrink-0 text-emerald-600" />
            <p>
              This posting was reviewed by the placement cell before going live. Never pay a fee for a job offer — report anything suspicious.
            </p>
          </div>
        </div>

        {/* sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          {match && <MatchPanel match={match} />}

          {canApply && (
            <div className="card p-5">
              {myApplication ? (
                <div className="text-center">
                  <span className={`badge ${statusMeta[myApplication.status].className}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${statusMeta[myApplication.status].dot}`} />
                    {statusMeta[myApplication.status].label}
                  </span>
                  <p className="mt-3 text-sm font-semibold">Application submitted</p>
                  <p className="mt-1 text-xs text-muted">
                    Sent {timeAgo(myApplication.created_at)}. Update your profile anytime — recruiters see the latest version.
                  </p>
                  <Link to="/dashboard" className="btn btn-ghost btn-sm mt-4 w-full">Track application</Link>
                </div>
              ) : (
                <>
                  <h3 className="text-base font-semibold tracking-tight">Ready to apply?</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Your profile is attached automatically. A tailored note raises your odds — draft one with AI if you're stuck.
                  </p>
                  <button onClick={() => setApplyOpen(true)} className="btn btn-primary mt-4 w-full">
                    <Send size={15} /> Apply now
                  </button>
                  <button onClick={() => setInterviewOpen(true)} className="btn btn-ghost mt-2 w-full">
                    <MessagesSquare size={15} /> Prep for interview
                  </button>
                </>
              )}
            </div>
          )}

          {user?.role === 'student' && !myApplication && job.status === 'approved' && (
            <div className="rounded-2xl border border-dashed border-line bg-white/50 p-4 text-center text-[11px] leading-relaxed text-muted">
              <Sparkles size={14} className="mx-auto mb-1.5 text-brand" />
              Match is computed from your skills, projects and resume text — not from keyword stuffing.
            </div>
          )}

          {!user && (
            <div className="card p-5 text-center">
              <h3 className="text-base font-semibold">See your fit for this role</h3>
              <p className="mt-1 text-xs text-muted">Sign in to get a match score and apply in one click.</p>
              <Link to="/login" className="btn btn-primary mt-4 w-full">Sign in to apply</Link>
              <Link to="/register" className="btn btn-ghost mt-2 w-full">Create account</Link>
            </div>
          )}

          {isOwner && (
            <div className="card p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">Recruiter controls</p>
              <div className="mt-3 space-y-2">
                <Link to={`/recruiter?tab=applicants&job=${job.id}`} className="btn btn-primary btn-sm w-full">
                  <Users size={14} /> View {job.application_count || 0} applicant{(job.application_count || 0) === 1 ? '' : 's'}
                </Link>
                {user?.role === 'admin' && job.status === 'pending' && (
                  <>
                    <button disabled={statusBusy} onClick={() => setJobStatus('approved', true)} className="btn btn-accent btn-sm w-full">
                      <CheckCircle2 size={14} /> Approve posting
                    </button>
                    <button disabled={statusBusy} onClick={() => setJobStatus('rejected', true)} className="btn btn-ghost btn-sm w-full">
                      <XCircle size={14} /> Reject
                    </button>
                  </>
                )}
                {job.status === 'approved' && (
                  <button disabled={statusBusy} onClick={() => setJobStatus('closed')} className="btn btn-ghost btn-sm w-full">
                    <XCircle size={14} /> Close applications
                  </button>
                )}
                {job.status === 'closed' && (
                  <button disabled={statusBusy} onClick={() => setJobStatus('pending')} className="btn btn-ghost btn-sm w-full">
                    Reopen for review
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="card p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-muted">About the company</p>
            <div className="mt-3 flex items-center gap-3">
              <Avatar name={job.company} size={40} />
              <div>
                <p className="text-sm font-semibold">{job.company}</p>
                <p className="text-xs text-muted">{job.location || 'India'}</p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              {job.company} is hiring through HireLens. Listings are reviewed by the placement cell for legitimacy.
            </p>
          </div>
        </aside>
      </div>

      {/* apply modal */}
      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title={`Apply to ${job.title}`}
        subtitle={`${job.company} · ${job.location}`}
        wide
        footer={
          <div className="flex items-center justify-between gap-3">
            <p className="hidden text-[11px] text-muted sm:block">
              {profile?.headline ? `Applying as ${profile.headline}` : 'Your profile will be attached'}
            </p>
            <div className="flex w-full gap-2 sm:w-auto">
              <button onClick={() => setApplyOpen(false)} className="btn btn-ghost flex-1 sm:flex-none">Cancel</button>
              <button onClick={apply} disabled={applying} className="btn btn-primary flex-1 sm:flex-none">
                {applying ? <Spinner className="h-4 w-4" /> : <Send size={15} />} Send application
              </button>
            </div>
          </div>
        }
      >
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-paper p-3.5 text-xs leading-relaxed text-muted">
          <FileText size={15} className="mt-0.5 shrink-0" />
          <p>Recruiters see your headline, skills, education, experience and resume text. Make sure your profile is current before sending.</p>
        </div>
        <CoverLetterPanel jobId={job.id} value={letter} onChange={setLetter} />
      </Modal>

      {/* interview modal */}
      <Modal open={interviewOpen} onClose={() => setInterviewOpen(false)} title="Interview prep" subtitle={`Questions tailored to ${job.title}`} wide>
        <InterviewPanel jobId={job.id} />
      </Modal>
    </div>
  );
}

function Description({ text }: { text: string }) {
  const blocks: React.ReactNode[] = [];
  const lines = text.split('\n');
  let list: string[] = [];

  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul key={`ul-${blocks.length}`} className="my-2 space-y-1.5">
          {list.map((item, i) => (
            <li key={i} className="flex gap-2 text-[0.92rem] leading-relaxed text-ink-soft">
              <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand/60" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      );
      list = [];
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (/^[-•*]\s+/.test(line)) {
      list.push(line.replace(/^[-•*]\s+/, ''));
      continue;
    }
    flush();
    if (line.length < 60 && /[:\w]$/.test(line) && !/[.!?]$/.test(line)) {
      blocks.push(<h3 key={`h-${blocks.length}`} className="mt-5 text-[0.95rem] font-bold tracking-tight text-ink">{line}</h3>);
    } else {
      blocks.push(<p key={`p-${blocks.length}`} className="mt-2 text-[0.92rem] leading-relaxed text-ink-soft">{line}</p>);
    }
  }
  flush();
  return <div>{blocks}</div>;
}
