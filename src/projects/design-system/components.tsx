'use client';
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode, type Ref } from 'react';
import type { AuditCheck } from './logic';

/**
 * Token-styled primitives. Every colour, radius, spacing and text size here
 * reads a CSS variable (--ds-*) set inline on the preview container in
 * App.tsx, so one token change reshapes the whole lab in the same frame.
 */
export const dsCard =
  'rounded-[var(--ds-radius)] border border-[var(--ds-line)] bg-[var(--ds-surface)] p-[var(--ds-space)] transition-[border-radius,padding] duration-200';
export const dsMuted = 'text-[var(--ds-muted)]';
export const dsSmall = 'text-[0.9em] leading-relaxed text-[var(--ds-muted)]';
export const dsHint = 'text-[0.85em] leading-relaxed text-[var(--ds-muted)]';
export const tokenInputCls =
  'min-h-11 w-full rounded-[calc(var(--ds-radius)*0.7)] border border-[var(--ds-muted)] bg-[var(--ds-surface)] px-3 py-2 text-[var(--ds-ink)] placeholder:text-[var(--ds-muted)]';

type TokenButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'soft' | 'danger' | 'ghost';
  ref?: Ref<HTMLButtonElement>;
};

export function TokenButton({ variant = 'secondary', className = '', ref, ...rest }: TokenButtonProps) {
  const styles = {
    primary:
      'border-[var(--ds-accent)] bg-[var(--ds-accent)] text-[var(--ds-accent-ink)]',
    secondary: 'border-[var(--ds-ink)] bg-transparent text-[var(--ds-ink)]',
    soft: 'border-transparent bg-[color-mix(in_srgb,var(--ds-accent)_12%,var(--ds-surface))] text-[var(--ds-accent)]',
    danger: 'border-[var(--ds-accent)] bg-transparent text-[var(--ds-accent)]',
    ghost: 'border-[var(--ds-line)] bg-transparent text-[var(--ds-ink)]',
  }[variant];
  return (
    <button
      ref={ref}
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-[calc(var(--ds-radius)*0.75)] border px-[1.1em] py-2 font-semibold transition hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0 ${styles} ${className}`}
      {...rest}
    />
  );
}

export function TokenBadge({
  tone = 'plain',
  children,
}: {
  tone?: 'plain' | 'ok' | 'warn' | 'hot';
  children: ReactNode;
}) {
  const styles = {
    plain: 'border-[var(--ds-line)] text-[var(--ds-ink)]',
    ok: 'border-[var(--ds-success)] text-[var(--ds-success)]',
    warn: 'border-[var(--ds-warn)] text-[var(--ds-warn)]',
    hot: 'border-[var(--ds-accent)] text-[var(--ds-accent)]',
  }[tone];
  return (
    <span
      className={`inline-flex items-center rounded-full border bg-[var(--ds-surface)] px-2.5 py-1 text-[0.78em] font-bold ${styles}`}
    >
      {children}
    </span>
  );
}

export function TokenAlert({
  tone,
  title,
  children,
}: {
  tone: 'ok' | 'warn' | 'info';
  title: string;
  children: ReactNode;
}) {
  const border = {
    ok: 'border-[var(--ds-success)]',
    warn: 'border-[var(--ds-warn)]',
    info: 'border-[var(--ds-accent)]',
  }[tone];
  return (
    <div className={`flex items-start gap-2 rounded-[var(--ds-radius)] border bg-[var(--ds-surface)] px-4 py-3 ${border}`}>
      <b>{title}</b>
      <span className={dsSmall}>{children}</span>
    </div>
  );
}

export function TokenField({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="mb-3 grid gap-1.5">
      <label htmlFor={htmlFor} className="text-[0.92em] font-semibold">
        {label}
      </label>
      {children}
      {hint ? <span className={dsHint}>{hint}</span> : null}
      {error ? (
        <span role="alert" className="text-[0.85em] font-semibold text-[var(--ds-accent)]">
          {error}
        </span>
      ) : null}
    </div>
  );
}

/** Gallery card that names which of the nine component families it proves. */
export function FamilyCard({
  title,
  family,
  children,
  className = '',
}: {
  title: string;
  family: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`${dsCard} ${className}`} aria-label={`${title} component family`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[1.05em] font-bold">{title}</h3>
        <span className={`rounded-full border border-[var(--ds-line)] px-2.5 py-1 text-[0.72em] font-bold uppercase tracking-wider ${dsMuted}`}>
          {family}
        </span>
      </div>
      {children}
    </section>
  );
}

export interface TabDef {
  id: string;
  label: string;
}

/** Real tablist: arrow keys, Home and End move and select, roving tabindex. */
export function ArrowTabs({
  tabs,
  active,
  onChange,
  ariaLabel,
  idPrefix,
}: {
  tabs: TabDef[];
  active: string;
  onChange: (id: string) => void;
  ariaLabel: string;
  idPrefix: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (from: number, to: number) => {
    const next = (to + tabs.length) % tabs.length;
    onChange(tabs[next].id);
    refs.current[next]?.focus();
    void from;
  };
  return (
    <div role="tablist" aria-label={ariaLabel} className="mb-3 flex flex-wrap gap-1 border-b-2 border-[var(--ds-line)]">
      {tabs.map((tab, i) => (
        <button
          key={tab.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="tab"
          id={`${idPrefix}-tab-${tab.id}`}
          aria-selected={active === tab.id}
          aria-controls={`${idPrefix}-panel-${tab.id}`}
          tabIndex={active === tab.id ? 0 : -1}
          onClick={() => onChange(tab.id)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              move(i, i + 1);
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              move(i, i - 1);
            } else if (e.key === 'Home') {
              e.preventDefault();
              move(i, 0);
            } else if (e.key === 'End') {
              e.preventDefault();
              move(i, tabs.length - 1);
            }
          }}
          className={`min-h-11 border-b-[3px] px-4 py-2 font-semibold transition ${
            active === tab.id
              ? 'border-[var(--ds-accent)] text-[var(--ds-ink)]'
              : `border-transparent ${dsMuted}`
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function SwitchToggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label data-touch-target className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-[var(--ds-line)] bg-[var(--ds-surface)] px-4 py-2 font-medium">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-label={label}
        className="h-5 w-5 accent-[var(--ds-accent)]"
      />
      {label}
    </label>
  );
}

export function ColorTokenRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--ds-line)] py-3 last:border-b-0">
      <span>
        {label}
        <span className={`block font-mono text-[0.82em] uppercase ${dsMuted}`}>{value}</span>
      </span>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={`${label} colour`}
        className="h-11 w-14 flex-none cursor-pointer rounded-[10px] border border-[var(--ds-line)] bg-[var(--ds-surface)] p-1"
      />
    </div>
  );
}

export function SliderTokenRow({
  label,
  value,
  display,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="border-b border-[var(--ds-line)] py-3 last:border-b-0">
      <div className="flex items-center justify-between gap-3">
        <span>{label}</span>
        <span className={`font-mono text-[0.85em] ${dsMuted}`}>{display}</span>
      </div>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={1}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
        className="min-h-11 w-full accent-[var(--ds-accent)]"
      />
    </div>
  );
}

export function Swatch({ name, color, textColor }: { name: string; color: string; textColor: string }) {
  return (
    <div
      className="flex min-h-[104px] flex-col justify-end rounded-[var(--ds-radius)] border border-[var(--ds-line)] p-4 font-bold"
      style={{ background: color, color: textColor }}
    >
      {name}
      <span className="font-mono text-[0.8em] font-normal uppercase">{color}</span>
    </div>
  );
}

export function EmptyPattern({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={`rounded-[var(--ds-radius)] border-2 border-dashed border-[var(--ds-line)] px-5 py-8 text-center ${dsMuted}`}>
      <p className="font-serif text-[1.5em] text-[var(--ds-ink)]">{title}</p>
      <p className={`${dsSmall} mx-auto mt-1 max-w-md`}>{children}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/** Token-styled modal: Esc closes, focus lands inside, overlay click closes. */
export function TokenModal({
  titleId,
  onClose,
  children,
}: {
  titleId: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    boxRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && boxRef.current) {
        const focusable = boxRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 sm:items-center"
    >
      <div
        ref={boxRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-[480px] overflow-y-auto border border-[var(--ds-line)] bg-[var(--ds-surface)] p-[calc(var(--ds-space)*1.4)] text-[var(--ds-ink)] shadow-2xl outline-none"
        style={{ borderRadius: 'calc(var(--ds-radius) * 1.2)' }}
      >
        {children}
      </div>
    </div>
  );
}

export function AuditPanel({ checks }: { checks: AuditCheck[] }) {
  const passed = checks.filter((c) => c.pass).length;
  return (
    <section className={dsCard} aria-label="Accessibility audit results">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[1.05em] font-bold">Audit score</h3>
        <TokenBadge tone={passed === checks.length ? 'ok' : 'warn'}>
          {passed} / {checks.length} checks pass
        </TokenBadge>
      </div>
      <div
        role="progressbar"
        aria-label="Audit checks passing"
        aria-valuemin={0}
        aria-valuemax={checks.length}
        aria-valuenow={passed}
        className="my-3 h-2.5 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--ds-ink)_12%,transparent)]"
      >
        <div
          className="h-full rounded-full bg-[var(--ds-success)] transition-[width] duration-300"
          style={{ width: `${(passed / checks.length) * 100}%` }}
        />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-[0.94em]">
          <thead>
            <tr>
              {['Check', 'Result', 'Detail'].map((h) => (
                <th
                  key={h}
                  scope="col"
                  className={`border-b border-[var(--ds-line)] px-2.5 py-2.5 text-left text-[0.75em] uppercase tracking-wider ${dsMuted}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {checks.map((check) => (
              <tr key={check.name}>
                <td className="border-b border-[var(--ds-line)] px-2.5 py-2.5 font-medium">{check.name}</td>
                <td className="border-b border-[var(--ds-line)] px-2.5 py-2.5">
                  <TokenBadge tone={check.pass ? 'ok' : 'hot'}>{check.pass ? 'Pass' : 'Fail'}</TokenBadge>
                </td>
                <td className={`border-b border-[var(--ds-line)] px-2.5 py-2.5 ${dsSmall}`}>{check.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={`${dsHint} mt-3`}>
        Contrast uses the WCAG relative luminance formula. Touch targets are measured from real
        elements on this page. A full audit also needs screen reader testing with real users,
        which a static page cannot claim.
      </p>
    </section>
  );
}

export function DsToast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 left-1/2 z-[60] max-w-[92vw] -translate-x-1/2 rounded-full bg-zinc-100 px-5 py-3 text-center text-sm font-semibold text-zinc-950 shadow-xl"
    >
      {message}
    </div>
  );
}
