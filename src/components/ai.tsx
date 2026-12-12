import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Copy, RefreshCw, Sparkles, TriangleAlert, X } from 'lucide-react';
import { post } from '../lib/api';
import type { Match } from '../lib/types';
import { ScoreRing, Spinner, ProgressBar } from './ui';
import { scoreTone } from '../lib/format';

export function AiTag({ provider }: { provider?: 'local' | 'llm' }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand">
      <Sparkles size={10} />
      {provider === 'llm' ? 'LLM' : 'On-device'}
    </span>
  );
}

export function MatchPanel({ match, compact = false }: { match: Match; compact?: boolean }) {
  const tone = scoreTone(match.score);
  return (
    <div className={`rounded-3xl border border-line bg-white ${compact ? 'p-4' : 'p-5'}`}>
      <div className="flex items-center justify-between">
        <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted">
          <Sparkles size={13} className="text-brand" /> AI match
        </p>
        <span className={`text-xs font-semibold ${tone.text}`}>{tone.label}</span>
      </div>

      <div className="mt-3 flex items-center gap-4">
        <ScoreRing score={match.score} size={78} stroke={7} />
        <div className="min-w-0">
          <p className="text-sm leading-snug text-ink-soft">{match.summary}</p>
        </div>
      </div>

      <div className="mt-4 space-y-2.5">
        <Metric label="Skill coverage" value={match.breakdown.skillCoverage} />
        <Metric label="Requirement overlap" value={match.breakdown.textSimilarity} />
        <Metric label="Profile completeness" value={match.breakdown.profileCompleteness} />
      </div>

      {match.matchedSkills.length > 0 && (
        <div className="mt-4">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">You already have</p>
          <div className="flex flex-wrap gap-1.5">
            {match.matchedSkills.map((s) => (
              <span key={s} className="chip border-emerald-200 bg-emerald-50 text-emerald-800">{s}</span>
            ))}
          </div>
        </div>
      )}

      {match.missingSkills.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Worth addressing</p>
          <div className="flex flex-wrap gap-1.5">
            {match.missingSkills.map((s) => (
              <span key={s} className="chip border-amber-200 bg-amber-50 text-amber-800">{s}</span>
            ))}
          </div>
        </div>
      )}

      {match.keywords.length > 0 && (
        <p className="mt-3 text-[11px] leading-relaxed text-muted">
          Keywords recruiters may scan for: {match.keywords.slice(0, 6).join(', ')}.
        </p>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11px]">
        <span className="text-muted">{label}</span>
        <span className="font-semibold tabular-nums">{value}%</span>
      </div>
      <ProgressBar value={value} tone={value >= 70 ? 'emerald' : value >= 45 ? 'amber' : 'rose'} />
    </div>
  );
}

/* --------------------------- cover letter --------------------------- */

export function CoverLetterPanel({ jobId, value, onChange }: { jobId: number; value: string; onChange: (text: string) => void }) {
  const [loading, setLoading] = useState(false);
  const [provider, setProvider] = useState<'local' | 'llm'>('local');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const generate = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await post<{ text: string; provider: 'local' | 'llm' }>('/api/ai/cover-letter', { jobId });
      onChange(res.text);
      setProvider(res.provider);
    } catch (e: any) {
      setError(e.message || 'Could not generate a letter.');
    } finally {
      setLoading(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setError('Clipboard is not available here — select the text instead.');
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <label className="label mb-0">Cover letter</label>
        <button type="button" onClick={generate} disabled={loading} className="btn btn-ghost btn-sm">
          {loading ? <Spinner className="h-3.5 w-3.5" /> : <Sparkles size={13} />}
          {value ? 'Regenerate' : 'Draft with AI'}
        </button>
      </div>
      <textarea
        className="input min-h-[170px] text-[13px]"
        placeholder="A short, specific note beats a long generic one. Or let the AI draft a starting point from your profile."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={6000}
      />
      <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <AiTag provider={provider} /> Generated from your profile & this job
        </span>
        {value && (
          <button type="button" onClick={copy} className="inline-flex items-center gap-1 font-medium hover:text-ink">
            {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? 'Copied' : 'Copy'}
          </button>
        )}
      </div>
      {error && <p className="mt-1.5 text-xs text-rose-600">{error}</p>}
    </div>
  );
}

/* ---------------------------- interview prep ------------------------- */

interface Question {
  category: string;
  question: string;
  hint: string;
}

export function InterviewPanel({ jobId }: { jobId: number }) {
  const [data, setData] = useState<{ questions: Question[]; provider: 'local' | 'llm' } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setData(await post('/api/ai/interview', { jobId }));
    } catch (e: any) {
      setError(e.message || 'Could not generate questions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-12 text-sm text-muted">
        <Spinner className="h-5 w-5" />
        Preparing questions from the role and your profile…
      </div>
    );
  }
  if (error) return <p className="text-sm text-rose-600">{error}</p>;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <AiTag provider={data?.provider} />
        <button onClick={load} className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink">
          <RefreshCw size={12} /> New set
        </button>
      </div>
      <ol className="space-y-3">
        {data?.questions.map((q, i) => (
          <li key={i} className="rounded-2xl border border-line bg-paper/50 p-4">
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink text-[10px] font-bold text-white">{i + 1}</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-brand">{q.category}</span>
            </div>
            <p className="mt-2 text-sm font-medium leading-snug">{q.question}</p>
            {q.hint && (
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                <span className="font-semibold text-ink-soft">How to answer: </span>{q.hint}
              </p>
            )}
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[11px] leading-relaxed text-muted">
        Tip: answer out loud and record yourself once. Aim for 60–90 seconds per answer with one concrete example.
      </p>
    </div>
  );
}

/* ----------------------------- resume review ------------------------- */

export function ResumeReviewPanel({ jobId }: { jobId?: number }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const run = async () => {
    setLoading(true);
    setError('');
    try {
      setData(await post('/api/ai/resume-review', jobId ? { jobId } : {}));
    } catch (e: any) {
      setError(e.message || 'Could not review the resume.');
    } finally {
      setLoading(false);
    }
  };

  if (!data && !loading) {
    return (
      <div className="rounded-3xl border border-dashed border-line bg-white/60 p-6 text-center">
        <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-soft text-brand">
          <Sparkles size={18} />
        </div>
        <p className="text-sm font-semibold">Get an ATS-style review</p>
        <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-muted">
          Checks structure, measurable impact, action verbs and role keywords — with concrete fixes.
        </p>
        <button onClick={run} className="btn btn-primary btn-sm mt-4">Review my resume</button>
        {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-line bg-white p-10 text-sm text-muted">
        <Spinner className="h-5 w-5" /> Reading your resume…
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-line bg-white p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ScoreRing score={data.score} size={52} stroke={4.5} />
          <div>
            <p className="text-sm font-semibold">Resume score</p>
            <p className="text-xs text-muted">{data.checks?.filter((c: any) => c.pass).length}/{data.checks?.length} checks passed</p>
          </div>
        </div>
        <button onClick={run} className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink">
          <RefreshCw size={12} /> Re-run
        </button>
      </div>

      <ul className="mt-4 space-y-2">
        {data.checks?.map((c: any, i: number) => (
          <li key={i} className="flex items-start gap-2 text-xs">
            {c.pass ? (
              <Check size={14} className="mt-0.5 shrink-0 text-emerald-600" />
            ) : (
              <X size={14} className="mt-0.5 shrink-0 text-rose-500" />
            )}
            <span>
              <span className="font-semibold">{c.label}:</span> <span className="text-muted">{c.detail}</span>
            </span>
          </li>
        ))}
      </ul>

      {data.tips?.length > 0 && (
        <div className="mt-4 rounded-2xl bg-amber-50/70 p-3.5">
          <p className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-800">
            <TriangleAlert size={12} /> Fix these first
          </p>
          <ul className="space-y-1.5">
            {data.tips.map((t: string, i: number) => (
              <li key={i} className="flex gap-2 text-xs leading-relaxed text-amber-900">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-600" />
                {t}
              </li>
            ))}
          </ul>
        </div>
      )}

      {data.missingKeywords?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {data.missingKeywords.slice(0, 6).map((k: string) => (
            <span key={k} className="chip border-rose-200 bg-rose-50 text-rose-700">{k}</span>
          ))}
        </div>
      )}
    </div>
  );
}

/* --------------------------- job description parse -------------------- */

export function useJobParser() {
  const [parsing, setParsing] = useState(false);
  const parse = async (text: string) => {
    setParsing(true);
    try {
      return await post<any>('/api/ai/parse-job', { text });
    } finally {
      setParsing(false);
    }
  };
  return { parse, parsing };
}

export function QuickLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <a href={to} className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
      {children} <ArrowUpRight size={13} />
    </a>
  );
}
