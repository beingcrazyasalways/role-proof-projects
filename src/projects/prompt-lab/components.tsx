'use client';
import { motion } from 'framer-motion';
import { Badge, Button, Card, DemoBadge, Field, inputCls } from '@/components/shared/ui';
import { scoreParts, type PromptTemplate, type PromptVersion, type ScoreResult } from './logic';

/** Rule by rule breakdown: Pass or Miss, earned points, and a fix tip for every miss. */
export function RuleList({ result }: { result: ScoreResult }) {
  return (
    <ul className="mt-3 divide-y divide-zinc-800" aria-label="Scoring rules">
      {result.rules.map((r) => (
        <li key={r.id} className="flex items-start gap-3 py-2.5">
          <span className={`mt-0.5 inline-flex min-w-12 justify-center rounded-full px-2 py-0.5 text-xs font-bold ring-1 ${r.pass ? 'bg-emerald-950 text-emerald-300 ring-emerald-800' : 'bg-red-950 text-red-300 ring-red-800'}`}>
            {r.pass ? 'Pass' : 'Miss'}
          </span>
          <span className="flex-1 text-sm">
            {r.label}
            {!r.pass ? <span className="mt-0.5 block text-xs leading-relaxed text-amber-300">Fix: {r.tip}</span> : null}
          </span>
          <Badge tone={r.pass ? 'green' : 'red'}>{r.earned} / {r.pts}</Badge>
        </li>
      ))}
    </ul>
  );
}

export function ScorePanel({ result, verdict, compact = false }: { result: ScoreResult; verdict?: string; compact?: boolean }) {
  return (
    <div>
      <div className="flex items-baseline gap-2" aria-live="polite">
        <motion.span
          key={result.total}
          initial={{ scale: 1.18 }}
          animate={{ scale: 1 }}
          className={`${compact ? 'text-4xl' : 'text-6xl'} font-extrabold tabular-nums text-amber-400`}
        >
          {result.total}
        </motion.span>
        <span className="text-sm text-zinc-400">/ 100</span>
      </div>
      <div className="mt-2 h-3 overflow-hidden rounded-full bg-zinc-800" role="progressbar" aria-valuenow={result.total} aria-valuemin={0} aria-valuemax={100} aria-label="Prompt score">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-400"
          initial={false}
          animate={{ width: result.total + '%' }}
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
        />
      </div>
      {verdict ? <p className="mt-2 text-sm leading-relaxed text-zinc-300" aria-live="polite">{verdict}</p> : null}
      <RuleList result={result} />
    </div>
  );
}

export function TemplateCard({ template, onLoad }: { template: PromptTemplate; onLoad: (t: PromptTemplate) => void }) {
  const score = scoreParts(template.parts).total;
  return (
    <motion.div layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}>
      <Card className="flex h-full flex-col">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="amber">{template.cat}</Badge>
          <Badge tone={score >= 75 ? 'green' : 'zinc'}>Scores {score} / 100</Badge>
          <DemoBadge label="DEMO" />
        </div>
        <h3 className="mt-3 font-bold">{template.name}</h3>
        <p className="mt-1 flex-1 text-sm leading-relaxed text-zinc-400">{template.desc}</p>
        <Button variant="primary" className="mt-4 self-start" onClick={() => onLoad(template)} aria-label={'Load template ' + template.name + ' in builder'}>
          Load in builder
        </Button>
      </Card>
    </motion.div>
  );
}

export function VersionCard({ version, onRestore, onCopy, onDelete }: {
  version: PromptVersion;
  onRestore: (v: PromptVersion) => void;
  onCopy: (v: PromptVersion) => void;
  onDelete: (v: PromptVersion) => void;
}) {
  return (
    <motion.li layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
      className="flex flex-col gap-3 rounded-2xl bg-zinc-900/60 p-4 ring-1 ring-zinc-800 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 font-bold">
          {version.label}
          <Badge tone={version.score >= 75 ? 'green' : 'amber'}>{version.score} / 100</Badge>
        </p>
        <p className="mt-1 text-xs text-zinc-500">{version.when} (demo data, this browser only)</p>
        <p className="mt-1 text-sm text-zinc-300">Diff vs previous: {version.diff}</p>
        <p className="mt-1 truncate font-mono text-xs text-zinc-500">{version.text.slice(0, 110)}{version.text.length > 110 ? '...' : ''}</p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Button onClick={() => onRestore(version)} aria-label={'Restore ' + version.label}>Restore</Button>
        <Button variant="ghost" onClick={() => onCopy(version)} aria-label={'Copy ' + version.label}>Copy</Button>
        <Button variant="danger" onClick={() => onDelete(version)} aria-label={'Delete ' + version.label}>Delete</Button>
      </div>
    </motion.li>
  );
}

export function CompareCard({ title, label, value, onChange, result, winner, onCopy }: {
  title: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  result: ScoreResult;
  winner: boolean;
  onCopy: () => void;
}) {
  return (
    <Card className={winner ? 'ring-2 ring-emerald-400' : ''}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold">{title}</h3>
        {winner ? <Badge tone="green">Winner</Badge> : null}
      </div>
      <div className="mt-3">
        <Field label={label}>
          <textarea className={`${inputCls} min-h-44`} value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} />
        </Field>
      </div>
      <div className="mt-4">
        <ScorePanel result={result} compact />
      </div>
      <Button variant="ghost" className="mt-3" onClick={onCopy} aria-label={'Copy ' + title}>Copy {title.replace('Prompt ', '')}</Button>
    </Card>
  );
}

export function CharCount({ value }: { value: string }) {
  return <span className="text-xs text-zinc-500">{value.trim().length} characters</span>;
}
