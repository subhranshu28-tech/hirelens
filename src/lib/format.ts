import type { AppStatus, Job, JobStatus } from './types';

export function lpa(value: number | null) {
  if (value == null) return '';
  const l = value / 100000;
  return `₹${l % 1 === 0 ? l.toFixed(0) : l.toFixed(1)}L`;
}

export function formatSalary(job: Pick<Job, 'type' | 'salary_min' | 'salary_max' | 'stipend'>) {
  if (job.type === 'internship') {
    if (job.stipend) return `₹${job.stipend.toLocaleString('en-IN')}/mo`;
    return 'Stipend not listed';
  }
  if (job.salary_min && job.salary_max) {
    return job.salary_min === job.salary_max ? `${lpa(job.salary_min)} / yr` : `${lpa(job.salary_min)} – ${lpa(job.salary_max)} / yr`;
  }
  if (job.salary_min) return `${lpa(job.salary_min)}+ / yr`;
  return 'Not disclosed';
}

export function timeAgo(dateStr: string) {
  if (!dateStr) return '';
  const then = new Date(dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T') + 'Z').getTime();
  const diff = Date.now() - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return new Date(then).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}

export function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join('');
}

export const statusMeta: Record<AppStatus, { label: string; className: string; dot: string }> = {
  applied: { label: 'Applied', className: 'bg-slate-100 text-slate-700', dot: 'bg-slate-400' },
  reviewing: { label: 'Reviewing', className: 'bg-amber-100 text-amber-800', dot: 'bg-amber-500' },
  shortlisted: { label: 'Shortlisted', className: 'bg-sky-100 text-sky-800', dot: 'bg-sky-500' },
  interview: { label: 'Interview', className: 'bg-violet-100 text-violet-800', dot: 'bg-violet-500' },
  offer: { label: 'Offer', className: 'bg-lime-100 text-lime-900', dot: 'bg-lime-500' },
  hired: { label: 'Hired', className: 'bg-emerald-100 text-emerald-800', dot: 'bg-emerald-500' },
  rejected: { label: 'Rejected', className: 'bg-rose-100 text-rose-700', dot: 'bg-rose-500' },
  withdrawn: { label: 'Withdrawn', className: 'bg-stone-100 text-stone-500', dot: 'bg-stone-400' },
};

export const jobStatusMeta: Record<JobStatus, { label: string; className: string }> = {
  draft: { label: 'Draft', className: 'bg-stone-100 text-stone-600' },
  pending: { label: 'Pending review', className: 'bg-amber-100 text-amber-800' },
  approved: { label: 'Live', className: 'bg-emerald-100 text-emerald-800' },
  rejected: { label: 'Rejected', className: 'bg-rose-100 text-rose-700' },
  closed: { label: 'Closed', className: 'bg-slate-200 text-slate-600' },
};

export function scoreTone(score: number) {
  if (score >= 75) return { text: 'text-emerald-700', bg: 'bg-emerald-500', ring: '#059669', label: 'Strong fit' };
  if (score >= 55) return { text: 'text-amber-700', bg: 'bg-amber-500', ring: '#d97706', label: 'Possible fit' };
  return { text: 'text-rose-600', bg: 'bg-rose-500', ring: '#e11d48', label: 'Stretch' };
}

export function relativeDate(dateStr: string) {
  const d = new Date(dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T') + 'Z');
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
