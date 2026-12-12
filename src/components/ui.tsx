import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { X, CheckCircle2, AlertTriangle, Info, Loader2 } from 'lucide-react';
import { scoreTone } from '../lib/format';

/* ------------------------------- Logo ------------------------------- */

export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width="30" height="30" viewBox="0 0 100 100" aria-hidden className="shrink-0">
        <rect width="100" height="100" rx="26" fill={light ? '#ffffff' : '#0d1017'} />
        <circle cx="47" cy="45" r="18" fill="none" stroke={light ? '#0d1017' : '#d3f36a'} strokeWidth="8" />
        <path d="M61 59 L78 76" stroke={light ? '#0d1017' : '#d3f36a'} strokeWidth="9.5" strokeLinecap="round" />
      </svg>
      {!compact && (
        <span className={`text-[1.15rem] font-bold tracking-[-0.03em] ${light ? 'text-white' : 'text-ink'}`}>
          Hire<span className={light ? 'text-accent' : 'text-brand'}>Lens</span>
        </span>
      )}
    </span>
  );
}

/* ------------------------------ Spinner ------------------------------ */

export function Spinner({ className = '' }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} />;
}

export function PageLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex min-h-[45vh] flex-col items-center justify-center gap-3 text-muted">
      <Spinner className="h-6 w-6" />
      <p className="text-sm">{label}…</p>
    </div>
  );
}

/* -------------------------------- Modal ------------------------------ */

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  wide = false,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  wide?: boolean;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-ink/45 backdrop-blur-[2px] animate-fade" onClick={onClose} />
      <div
        className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl border border-line bg-white shadow-lift animate-rise sm:rounded-3xl ${
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded-full p-1.5 text-muted transition hover:bg-paper hover:text-ink" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && <div className="border-t border-line bg-paper/60 px-5 py-3.5 sm:px-6">{footer}</div>}
      </div>
    </div>
  );
}

/* -------------------------------- Toast ------------------------------ */

type Toast = { id: number; type: 'success' | 'error' | 'info'; message: string };
const ToastCtx = createContext<{ push: (type: Toast['type'], message: string) => void } | null>(null);
let toastId = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);

  const push = useCallback((type: Toast['type'], message: string) => {
    const id = ++toastId;
    setItems((prev) => [...prev, { id, type, message }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 4200);
  }, []);

  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 left-1/2 z-[70] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 flex-col gap-2">
        {items.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-2.5 rounded-2xl border border-line bg-white px-4 py-3 text-sm shadow-lift animate-rise"
          >
            {t.type === 'success' && <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-600" />}
            {t.type === 'error' && <AlertTriangle size={17} className="mt-0.5 shrink-0 text-rose-600" />}
            {t.type === 'info' && <Info size={17} className="mt-0.5 shrink-0 text-brand" />}
            <span className="leading-snug">{t.message}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

/* ------------------------------ Score ring --------------------------- */

export function ScoreRing({ score, size = 56, stroke = 5, showLabel = true }: { score: number; size?: number; stroke?: number; showLabel?: boolean }) {
  const tone = scoreTone(score);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, score)) / 100) * c;
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#ecebe4" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={tone.ring}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset .7s cubic-bezier(.22,1,.36,1)' }}
        />
      </svg>
      {showLabel && (
        <span className="absolute inset-0 flex flex-col items-center justify-center leading-none">
          <span className="font-bold tracking-tight" style={{ fontSize: size * 0.3 }}>
            {score}
          </span>
          {size >= 64 && <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-muted">match</span>}
        </span>
      )}
    </div>
  );
}

/* ------------------------------- Badges ------------------------------ */

export function TypeBadge({ type }: { type: 'job' | 'internship' }) {
  return type === 'internship' ? (
    <span className="badge bg-accent-soft text-[#3f4a13]">Internship</span>
  ) : (
    <span className="badge bg-brand-soft text-brand">Full-time</span>
  );
}

export function Avatar({ name, size = 40, className = '' }: { name: string; size?: number; className?: string }) {
  const letters = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join('');
  const hues = [205, 250, 160, 20, 300, 340];
  const hue = hues[(name.charCodeAt(0) + (name.charCodeAt(1) || 0)) % hues.length];
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-xl font-semibold ${className}`}
      style={{ width: size, height: size, background: `hsl(${hue} 55% 92%)`, color: `hsl(${hue} 55% 30%)`, fontSize: size * 0.34 }}
    >
      {letters}
    </span>
  );
}

/* ------------------------------ Empty state --------------------------- */

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-line bg-white/60 px-6 py-14 text-center">
      {icon && <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-paper-deep text-muted">{icon}</div>}
      <h3 className="text-base font-semibold">{title}</h3>
      {body && <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* -------------------------------- Tabs ------------------------------- */

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-full border border-line bg-white p-1">
      {tabs.map((t) => (
        <button
          key={t.value}
          onClick={() => onChange(t.value)}
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
            value === t.value ? 'bg-ink text-white' : 'text-muted hover:text-ink'
          }`}
        >
          {t.label}
          {t.count != null && (
            <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${value === t.value ? 'bg-white/20' : 'bg-paper-deep'}`}>
              {t.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------ Progress ----------------------------- */

export function ProgressBar({ value, tone = 'brand' }: { value: number; tone?: 'brand' | 'emerald' | 'amber' | 'rose' }) {
  const colors = { brand: 'bg-brand', emerald: 'bg-emerald-500', amber: 'bg-amber-500', rose: 'bg-rose-500' };
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-deep">
      <div className={`h-full rounded-full ${colors[tone]} transition-all duration-700`} style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
    </div>
  );
}
