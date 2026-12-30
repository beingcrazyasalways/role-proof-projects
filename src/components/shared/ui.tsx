'use client';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';

/** Shared Tailwind UI primitives for all seven role projects. */

export function Badge({ children, tone = 'zinc' }: { children: ReactNode; tone?: string }) {
  const tones: Record<string, string> = {
    zinc: 'bg-zinc-800 text-zinc-200 ring-zinc-700',
    red: 'bg-red-950 text-red-300 ring-red-800',
    amber: 'bg-amber-950 text-amber-300 ring-amber-800',
    green: 'bg-emerald-950 text-emerald-300 ring-emerald-800',
    blue: 'bg-sky-950 text-sky-300 ring-sky-800',
    violet: 'bg-violet-950 text-violet-300 ring-violet-800',
    demo: 'bg-amber-400 text-zinc-950 ring-amber-300 font-bold',
  };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs ring-1 ${tones[tone] ?? tones.zinc}`}>{children}</span>;
}

export const DemoBadge = ({ label = 'DEMO DATA' }: { label?: string }) => <Badge tone="demo">{label}</Badge>;

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' | 'plain' };
export function Button({ variant = 'plain', className = '', ...rest }: BtnProps) {
  const styles = {
    primary: 'bg-red-600 text-white hover:bg-red-500',
    ghost: 'bg-transparent text-zinc-200 ring-1 ring-zinc-700 hover:bg-zinc-800',
    danger: 'bg-red-950 text-red-300 ring-1 ring-red-800 hover:bg-red-900',
    plain: 'bg-zinc-800 text-zinc-100 hover:bg-zinc-700',
  }[variant];
  return <button type="button" className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition disabled:opacity-50 ${styles} ${className}`} {...rest} />;
}

export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <section className={`rounded-2xl bg-[#12121c] p-5 ring-1 ring-[#26263a] ${className}`}>{children}</section>
);

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium text-zinc-300">{label}</span>
      {children}
    </label>
  );
}

export const inputCls = 'min-h-11 w-full rounded-xl bg-zinc-900 px-3 py-2 text-sm text-zinc-100 ring-1 ring-zinc-700 placeholder:text-zinc-500 focus:ring-amber-400';

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-zinc-700 px-6 py-10 text-center">
      <p className="font-semibold">{title}</p>
      {hint ? <p className="text-sm text-zinc-400">{hint}</p> : null}
      {action}
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center" role="presentation" onClick={onClose}>
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-[#151522] p-5 ring-1 ring-zinc-700"
        role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <Button variant="ghost" onClick={onClose} aria-label="Close dialog">Close</Button>
        </div>
        {children}
      </motion.div>
    </div>
  );
}

export function StatCard({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div className="rounded-2xl bg-[#12121c] p-4 ring-1 ring-[#26263a]">
      <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">{label}</p>
      <p className="mt-1 text-2xl font-extrabold">{value}</p>
      {sub ? <p className="mt-0.5 text-xs text-zinc-400">{sub}</p> : null}
    </div>
  );
}

export function ProjectHeader({ kicker, title, blurb, badge }: { kicker: string; title: string; blurb: string; badge?: string }) {
  return (
    <motion.header initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-400">{kicker}</p>
        <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">{blurb}</p>
      </div>
      <div className="flex items-center gap-3">
        {badge ? <DemoBadge label={badge} /> : null}
        <Link href="/" className="inline-flex min-h-11 items-center rounded-xl px-4 py-2 text-sm ring-1 ring-zinc-700 hover:bg-zinc-800">All seven projects</Link>
      </div>
    </motion.header>
  );
}

export const PageShell = ({ children, wide = false }: { children: ReactNode; wide?: boolean }) => (
  <main className={`mx-auto w-full px-4 py-6 sm:px-6 ${wide ? 'max-w-[1400px]' : 'max-w-6xl'}`}>{children}</main>
);
