import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BriefcaseBusiness, Filter, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Job } from '../lib/types';
import { JobCard } from '../components/JobCard';
import { EmptyState, Spinner } from '../components/ui';

const SKILL_FILTERS = ['react', 'python', 'sql', 'node.js', 'figma', 'machine learning', 'java', 'digital marketing'];

export function Jobs() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [q, setQ] = useState(params.get('q') || '');
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isMine = params.get('mine') === '1';
  const type = params.get('type') || '';
  const mode = params.get('mode') || '';
  const sort = params.get('sort') || '';
  const location = params.get('location') || '';
  const skill = params.get('skill') || '';

  const queryString = useMemo(() => {
    const p = new URLSearchParams();
    for (const key of ['q', 'type', 'mode', 'location', 'skill', 'sort', 'mine']) {
      const v = params.get(key);
      if (v) p.set(key, v);
    }
    return p.toString();
  }, [params]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    api<{ jobs: Job[]; total: number }>(`/api/jobs?${queryString}&limit=24`)
      .then((r) => {
        if (cancelled) return;
        setJobs(r.jobs);
        setTotal(r.total);
      })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [queryString]);

  const update = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(params);
      if (value) next.set(key, value);
      else next.delete(key);
      setParams(next, { replace: true });
    },
    [params, setParams]
  );

  const onSearchChange = (value: string) => {
    setQ(value);
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => update('q', value.trim()), 420);
  };

  const loadMore = async () => {
    setMore(true);
    try {
      const r = await api<{ jobs: Job[] }>(`/api/jobs?${queryString}&limit=24&offset=${jobs.length}`);
      setJobs((prev) => [...prev, ...r.jobs]);
    } finally {
      setMore(false);
    }
  };

  const activeFilters = [type, mode, location, skill].filter(Boolean).length + (q ? 1 : 0);

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
            {isMine ? 'Your postings' : user?.role === 'student' ? 'Matched to you' : 'Opportunities'}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            {isMine ? 'Manage roles' : type === 'internship' ? 'Internships' : type === 'job' ? 'Full-time roles' : 'Find your next move'}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {loading ? 'Searching…' : `${total} role${total === 1 ? '' : 's'}${q ? ` for “${q}”` : ''}`}
          </p>
        </div>
        {user?.role === 'student' && !isMine && (
          <label className="flex items-center gap-2 rounded-full border border-line bg-white px-3 py-2 text-xs font-medium">
            <Sparkles size={13} className="text-brand" />
            <span>Sort by match</span>
            <input
              type="checkbox"
              checked={sort === 'match'}
              onChange={(e) => update('sort', e.target.checked ? 'match' : '')}
              className="h-4 w-4 cursor-pointer accent-[#4b3bff]"
            />
          </label>
        )}
      </div>

      <div className="mt-6 flex flex-col gap-6 lg:flex-row">
        {/* filters */}
        <aside className={`lg:w-60 lg:shrink-0 ${filtersOpen ? 'block' : 'hidden lg:block'}`}>
          <div className="card sticky top-20 p-4">
            <div className="flex items-center justify-between">
              <p className="inline-flex items-center gap-1.5 text-sm font-semibold"><SlidersHorizontal size={15} /> Filters</p>
              {activeFilters > 0 && (
                <button
                  onClick={() => {
                    setQ('');
                    setParams(new URLSearchParams(), { replace: true });
                  }}
                  className="text-[11px] font-medium text-brand hover:underline"
                >
                  Clear all
                </button>
              )}
            </div>

            <div className="mt-4">
              <p className="label">Type</p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  ['', 'All'],
                  ['job', 'Full-time'],
                  ['internship', 'Internship'],
                ].map(([v, l]) => (
                  <button
                    key={v}
                    onClick={() => update('type', v)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      type === v ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-[#cfcabb]'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <p className="label">Work mode</p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  ['', 'Any'],
                  ['remote', 'Remote'],
                  ['hybrid', 'Hybrid'],
                  ['onsite', 'On-site'],
                ].map(([v, l]) => (
                  <button
                    key={v}
                    onClick={() => update('mode', v)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      mode === v ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-[#cfcabb]'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <label className="label" htmlFor="loc">Location</label>
              <input
                id="loc"
                className="input py-2 text-[13px]"
                placeholder="e.g. Bengaluru, remote"
                defaultValue={location}
                onBlur={(e) => update('location', e.target.value.trim())}
                onKeyDown={(e) => e.key === 'Enter' && update('location', (e.target as HTMLInputElement).value.trim())}
              />
            </div>

            <div className="mt-4">
              <p className="label">Skills</p>
              <div className="flex flex-wrap gap-1.5">
                {SKILL_FILTERS.map((s) => (
                  <button
                    key={s}
                    onClick={() => update('skill', skill === s ? '' : s)}
                    className={`chip transition ${skill === s ? 'border-brand bg-brand-soft text-brand' : 'hover:border-[#cfcabb]'}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* results */}
        <div className="min-w-0 flex-1">
          <div className="mb-4 flex gap-2">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={q}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search title, company or skill…"
                className="input py-2.5 pl-10"
              />
              {q && (
                <button onClick={() => { setQ(''); update('q', ''); }} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink">
                  <X size={14} />
                </button>
              )}
            </div>
            <button onClick={() => setFiltersOpen((v) => !v)} className="btn btn-ghost lg:hidden">
              <Filter size={15} /> {activeFilters || ''}
            </button>
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="card p-5">
                  <div className="skeleton h-5 w-24" />
                  <div className="skeleton mt-3 h-4 w-2/3" />
                  <div className="skeleton mt-2 h-3 w-1/2" />
                  <div className="skeleton mt-5 h-6 w-full" />
                </div>
              ))}
            </div>
          ) : error ? (
            <EmptyState title="Could not load roles" body={error} action={<button onClick={() => setParams(new URLSearchParams(params))} className="btn btn-ghost btn-sm">Retry</button>} />
          ) : jobs.length === 0 ? (
            <EmptyState
              icon={<BriefcaseBusiness size={20} />}
              title="No roles match those filters"
              body="Try clearing one filter, widening the location, or searching a broader skill."
              action={
                <button
                  onClick={() => { setQ(''); setParams(new URLSearchParams(), { replace: true }); }}
                  className="btn btn-primary btn-sm"
                >
                  Clear filters
                </button>
              }
            />
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                {jobs.map((job) => (
                  <JobCard key={job.id} job={job} showStatus={isMine} />
                ))}
              </div>
              {jobs.length < total && (
                <div className="mt-6 flex justify-center">
                  <button onClick={loadMore} disabled={more} className="btn btn-ghost">
                    {more ? <Spinner className="h-4 w-4" /> : null} Load more roles
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
