import { Link } from 'react-router-dom';
import { ArrowUpRight, MapPin, Clock, BriefcaseBusiness } from 'lucide-react';
import type { Job } from '../lib/types';
import { formatSalary, jobStatusMeta, timeAgo } from '../lib/format';
import { ScoreRing } from './ui';

export function JobCard({ job, showStatus = false, actions }: { job: Job; showStatus?: boolean; actions?: React.ReactNode }) {
  const status = jobStatusMeta[job.status];
  return (
    <article className="group relative flex flex-col rounded-3xl border border-line bg-white p-5 shadow-soft transition duration-200 hover:-translate-y-0.5 hover:border-[#d5d0c2] hover:shadow-lift">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-paper-deep text-sm font-bold text-ink-soft">
            {job.company.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`badge ${job.type === 'internship' ? 'bg-accent-soft text-[#3f4a13]' : 'bg-brand-soft text-brand'}`}>
                {job.type === 'internship' ? 'Internship' : 'Full-time'}
              </span>
              {job.work_mode !== 'onsite' && (
                <span className="badge bg-sky-50 text-sky-700">{job.work_mode}</span>
              )}
              {showStatus && <span className={`badge ${status.className}`}>{status.label}</span>}
            </div>
            <h3 className="mt-2 text-[1.02rem] font-semibold leading-snug tracking-tight">
              <Link to={`/jobs/${job.id}`} className="after:absolute after:inset-0 after:content-['']">
                {job.title}
              </Link>
            </h3>
            <p className="mt-0.5 text-sm text-muted">
              {job.company} <span className="mx-1 text-line">·</span> {job.location || 'Location flexible'}
            </p>
          </div>
        </div>
        {job.match && <ScoreRing score={job.match.score} size={52} stroke={4.5} />}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <BriefcaseBusiness size={13} /> {formatSalary(job)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin size={13} /> {job.work_mode === 'remote' ? 'Remote' : job.work_mode === 'hybrid' ? 'Hybrid' : 'On-site'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock size={13} /> {timeAgo(job.created_at)}
        </span>
      </div>

      {job.skills?.length > 0 && (
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {job.skills.slice(0, 4).map((s) => (
            <span key={s} className="chip">{s}</span>
          ))}
          {job.skills.length > 4 && <span className="chip bg-transparent">+{job.skills.length - 4}</span>}
        </div>
      )}

      <div className="mt-auto flex items-center justify-between pt-4">
        {job.match ? (
          <span className="text-xs font-medium text-muted">
            {job.match.matchedSkills.length} skill{job.match.matchedSkills.length === 1 ? '' : 's'} matched
          </span>
        ) : (
          <span className="text-xs text-muted">
            {job.application_count != null ? `${job.application_count} applicant${job.application_count === 1 ? '' : 's'}` : 'Open now'}
          </span>
        )}
        <div className="relative z-10 flex items-center gap-2">
          {actions}
          <Link
            to={`/jobs/${job.id}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-paper text-ink transition group-hover:bg-ink group-hover:text-white"
            aria-label={`Open ${job.title}`}
          >
            <ArrowUpRight size={15} />
          </Link>
        </div>
      </div>
    </article>
  );
}
