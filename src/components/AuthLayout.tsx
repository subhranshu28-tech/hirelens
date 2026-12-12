import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Sparkles } from 'lucide-react';
import { Logo } from './ui';

export function AuthLayout({ children, title, subtitle }: { children: React.ReactNode; title: string; subtitle: string }) {
  return (
    <div className="container-page py-6 sm:py-10">
      <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={15} /> Back to home
      </Link>
      <div className="grid overflow-hidden rounded-[2rem] border border-line bg-white shadow-soft lg:grid-cols-[1fr_1.05fr]">
        {/* left */}
        <div className="relative hidden overflow-hidden bg-ink p-10 text-white lg:flex lg:flex-col lg:justify-between">
          <div className="hero-grid absolute inset-0 opacity-60" />
          <div className="absolute -left-16 bottom-0 h-64 w-64 rounded-full bg-brand/40 blur-[80px]" />
          <div className="relative">
            <Logo light />
            <h2 className="mt-14 max-w-sm text-[2.1rem] font-bold leading-[1.08] tracking-[-0.03em]">
              Better signal.
              <br />
              Less <span className="font-display italic text-accent">guesswork.</span>
            </h2>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60">
              HireLens scores fit on evidence — skills, projects and real experience — so students and recruiters stop wasting each other's time.
            </p>
          </div>
          <div className="relative space-y-2.5">
            {[
              'Transparent match scores with reasons',
              'AI cover letters grounded in your profile',
              'Placement-cell verified postings',
            ].map((t) => (
              <p key={t} className="flex items-center gap-2 text-[13px] text-white/70">
                <CheckCircle2 size={15} className="shrink-0 text-accent" /> {t}
              </p>
            ))}
            <div className="mt-8 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-ink">
                <Sparkles size={14} />
              </div>
              <p className="text-[11px] leading-snug text-white/60">
                “The match breakdown told me exactly which skill to learn before applying. Got the interview two weeks later.”
                <span className="mt-0.5 block text-white/40">— Demo student, VIT Vellore</span>
              </p>
            </div>
          </div>
        </div>

        {/* right */}
        <div className="p-6 sm:p-10">
          <div className="mx-auto max-w-sm">
            <div className="lg:hidden">
              <Logo />
            </div>
            <h1 className="mt-6 text-2xl font-bold tracking-tight lg:mt-0">{title}</h1>
            <p className="mt-1 text-sm text-muted">{subtitle}</p>
            <div className="mt-7">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
