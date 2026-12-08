import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-2xl border border-stone-200 bg-parchment p-5 shadow-sm shadow-stone-900/5 ${className}`}
    >
      {children}
    </section>
  );
}

export function Button({
  children,
  variant = 'primary',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'terra' | 'ghost' | 'danger';
}) {
  const styles =
    variant === 'primary'
      ? 'bg-sage-900 text-white hover:bg-sage-800 font-bold'
      : variant === 'terra'
        ? 'bg-terra-600 text-white hover:bg-terra-700 font-bold'
        : variant === 'danger'
          ? 'bg-transparent text-red-700 border border-red-300 hover:bg-red-50'
          : 'bg-transparent text-ink border border-stone-300 hover:bg-stone-100';
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-terra-600 disabled:opacity-50 ${styles}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-ink">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-ink-soft">{hint}</span>}
      {error && (
        <span role="alert" className="mt-1 block text-xs font-semibold text-red-700">
          {error}
        </span>
      )}
    </label>
  );
}

export const inputClassName =
  'w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-ink placeholder:text-stone-400 focus:border-sage-700 focus:outline-none focus:ring-2 focus:ring-sage-700/30';

export function Stat({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: 'sage' | 'terra' | 'red';
}) {
  const color =
    accent === 'sage'
      ? 'text-sage-800'
      : accent === 'terra'
        ? 'text-terra-700'
        : accent === 'red'
          ? 'text-red-700'
          : 'text-ink';
  return (
    <div className="rounded-2xl border border-stone-200 bg-parchment p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">{label}</p>
      <p className={`mt-1 font-display text-2xl font-bold ${color}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-soft">{sub}</p>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    aprovado: 'bg-sage-100 text-sage-800 border-sage-700/30',
    enviado: 'bg-terra-100 text-terra-700 border-terra-600/30',
    rascunho: 'bg-stone-100 text-stone-600 border-stone-300',
    recusado: 'bg-red-50 text-red-700 border-red-200',
  };
  const labels: Record<string, string> = {
    aprovado: 'Aprovado',
    enviado: 'Enviado',
    rascunho: 'Rascunho',
    recusado: 'Recusado',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status] ?? styles.rascunho}`}
    >
      {labels[status] ?? status}
    </span>
  );
}
