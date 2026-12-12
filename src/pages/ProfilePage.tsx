import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FileUp, Plus, Save, Sparkles, Upload, UserRound, X } from 'lucide-react';
import { put } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Profile } from '../lib/types';
import { ProgressBar, ScoreRing, Spinner, useToast } from '../components/ui';
import { ResumeReviewPanel } from '../components/ai';

const empty: Profile = {
  user_id: 0, headline: '', bio: '', skills: [], education: '', experience: '', resume_text: '', location: '', phone: '', links: '',
};

export function ProfilePage() {
  const { user, profile, completeness, refresh } = useAuth();
  const { push } = useToast();
  const [params] = useSearchParams();
  const [form, setForm] = useState<Profile>(profile || empty);
  const [name, setName] = useState(user?.name || '');
  const [company, setCompany] = useState(user?.company || '');
  const [skillInput, setSkillInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (profile) setForm(profile);
    if (user) {
      setName(user.name);
      setCompany(user.company || '');
    }
  }, [profile, user]);

  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setDirty(true);
  };

  const addSkill = (raw: string) => {
    const parts = raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (!parts.length) return;
    set('skills', [...new Set([...form.skills, ...parts])].slice(0, 60));
    setSkillInput('');
  };

  const onFile = async (file: File) => {
    if (file.size > 400_000) {
      push('error', 'Please keep the file under 400 KB.');
      return;
    }
    const text = await file.text();
    set('resume_text', text);
    push('success', `Loaded ${file.name}. Review the text, then save.`);
  };

  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    try {
      await put('/api/profile', { ...form, name, company });
      await refresh();
      setDirty(false);
      push('success', 'Profile saved.');
    } catch (err: any) {
      push('error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const completenessLive = Math.min(
    100,
    (form.headline ? 15 : 0) +
      (form.bio.length > 40 ? 15 : 0) +
      (form.skills.length >= 3 ? 20 : 0) +
      (form.education ? 15 : 0) +
      (form.experience ? 15 : 0) +
      (form.resume_text.length > 150 ? 20 : 0)
  );

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand">Profile</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{params.get('welcome') ? 'One last step' : 'Make your profile count'}</h1>
          <p className="mt-1 max-w-xl text-sm text-muted">
            Everything here feeds your match scores and what recruiters see when you apply. Keep it honest and specific.
          </p>
        </div>
        <button onClick={save} disabled={saving || !dirty} className="btn btn-primary">
          {saving ? <Spinner className="h-4 w-4" /> : <Save size={15} />} {dirty ? 'Save changes' : 'Saved'}
        </button>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_330px]">
        <form onSubmit={save} className="space-y-4">
          <section className="card p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <UserRound size={16} className="text-brand" />
              <h2 className="text-base font-semibold tracking-tight">Basics</h2>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Full name</label>
                <input className="input" value={name} onChange={(e) => { setName(e.target.value); setDirty(true); }} required />
              </div>
              <div>
                <label className="label">Location</label>
                <input className="input" placeholder="City, State" value={form.location} onChange={(e) => set('location', e.target.value)} />
              </div>
              {user?.role === 'recruiter' ? (
                <div className="sm:col-span-2">
                  <label className="label">Company</label>
                  <input className="input" value={company} onChange={(e) => { setCompany(e.target.value); setDirty(true); }} />
                </div>
              ) : (
                <>
                  <div className="sm:col-span-2">
                    <label className="label">Headline</label>
                    <input
                      className="input"
                      placeholder="e.g. Frontend Developer · React & TypeScript"
                      maxLength={160}
                      value={form.headline}
                      onChange={(e) => set('headline', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label">Phone</label>
                    <input className="input" placeholder="+91 …" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
                  </div>
                  <div>
                    <label className="label">Links</label>
                    <input className="input" placeholder="github.com/you · linkedin.com/in/you" value={form.links} onChange={(e) => set('links', e.target.value)} />
                  </div>
                </>
              )}
            </div>
            <div className="mt-4">
              <label className="label">Short bio</label>
              <textarea
                className="input min-h-[90px]"
                placeholder="What are you studying, what do you build, what are you looking for?"
                maxLength={2000}
                value={form.bio}
                onChange={(e) => set('bio', e.target.value)}
              />
            </div>
          </section>

          {user?.role !== 'recruiter' && (
            <>
              <section className="card p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold tracking-tight">Skills</h2>
                  <span className="text-[11px] text-muted">{form.skills.length}/60</span>
                </div>
                <p className="mt-1 text-xs text-muted">Add skills you could defend in an interview. These drive your match score.</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {form.skills.map((s) => (
                    <span key={s} className="chip border-brand/20 bg-brand-soft text-brand">
                      {s}
                      <button type="button" onClick={() => set('skills', form.skills.filter((x) => x !== s))} className="ml-0.5 text-brand/60 hover:text-brand" aria-label={`Remove ${s}`}>
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                  {form.skills.length === 0 && <p className="text-xs text-muted">No skills yet — start with three.</p>}
                </div>
                <div className="mt-3 flex gap-2">
                  <input
                    className="input"
                    placeholder="Add a skill and press Enter"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        addSkill(skillInput);
                      }
                    }}
                  />
                  <button type="button" onClick={() => addSkill(skillInput)} className="btn btn-ghost shrink-0"><Plus size={15} /> Add</button>
                </div>
              </section>

              <section className="card p-5 sm:p-6">
                <h2 className="text-base font-semibold tracking-tight">Education & experience</h2>
                <div className="mt-4 space-y-4">
                  <div>
                    <label className="label">Education</label>
                    <textarea
                      className="input min-h-[80px]"
                      placeholder="B.Tech Computer Science, VIT Vellore (2022–2026) · CGPA 8.9/10"
                      value={form.education}
                      onChange={(e) => set('education', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label">Experience & projects</label>
                    <textarea
                      className="input min-h-[140px]"
                      placeholder={'Internship at … — built … which improved … by 30%\nProject — …'}
                      value={form.experience}
                      onChange={(e) => set('experience', e.target.value)}
                    />
                    <p className="mt-1.5 text-[11px] text-muted">Include outcomes and numbers. “Cut load time 38%” beats “worked on performance”.</p>
                  </div>
                </div>
              </section>

              <section className="card p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold tracking-tight">Resume text</h2>
                    <p className="mt-0.5 text-xs text-muted">Paste it or upload a .txt/.md file. This powers AI review and matching.</p>
                  </div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".txt,.md,text/plain,text/markdown"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
                  />
                  <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-ghost btn-sm">
                    <Upload size={14} /> Upload file
                  </button>
                </div>
                <textarea
                  className="input prose-resume mt-3 min-h-[240px]"
                  placeholder="Paste your resume as plain text…"
                  value={form.resume_text}
                  onChange={(e) => set('resume_text', e.target.value)}
                />
                <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                  <span>{form.resume_text.trim().split(/\s+/).filter(Boolean).length} words</span>
                  <span className="inline-flex items-center gap-1"><FileUp size={12} /> Plain text only — PDF parsing not included</span>
                </div>
              </section>
            </>
          )}

          <div className="flex justify-end gap-2 pb-4">
            <button type="submit" disabled={saving} className="btn btn-primary">
              {saving ? <Spinner className="h-4 w-4" /> : <Save size={15} />} Save profile
            </button>
          </div>
        </form>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="card p-5">
            <div className="flex items-center gap-3">
              <ScoreRing score={completenessLive} size={64} stroke={5} />
              <div>
                <p className="text-sm font-semibold">Profile strength</p>
                <p className="text-xs text-muted">{completenessLive >= 80 ? 'Looks recruiter-ready.' : 'A few fields left.'}</p>
              </div>
            </div>
            <div className="mt-4 space-y-2.5 text-xs">
              {[
                ['Headline', !!form.headline],
                ['Bio (40+ chars)', form.bio.length > 40],
                ['3+ skills', form.skills.length >= 3],
                ['Education', !!form.education],
                ['Experience/projects', !!form.experience],
                ['Resume text', form.resume_text.length > 150],
              ].map(([label, ok]) => (
                <div key={label as string} className="flex items-center justify-between">
                  <span className="text-muted">{label}</span>
                  <span className={ok ? 'font-semibold text-emerald-600' : 'text-amber-600'}>{ok ? 'Done' : 'Missing'}</span>
                </div>
              ))}
            </div>
            <ProgressBar value={completenessLive} tone={completenessLive >= 80 ? 'emerald' : 'brand'} />
            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              Your saved profile strength is {completeness}%. Unsaved edits are shown above.
            </p>
          </div>

          {user?.role !== 'recruiter' && (
            <>
              <ResumeReviewPanel />
              <div className="rounded-3xl border border-line bg-ink p-5 text-white">
                <Sparkles size={18} className="text-accent" />
                <p className="mt-2 text-sm font-semibold">Write like a builder</p>
                <p className="mt-1 text-xs leading-relaxed text-white/60">
                  Lead every bullet with what you did and end with the measurable result. Recruiters spend ~7 seconds per resume.
                </p>
                <Link to="/jobs?sort=match" className="btn btn-accent btn-sm mt-4 w-full">See my matches</Link>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
