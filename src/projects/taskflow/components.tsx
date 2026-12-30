'use client';
import type { DragEvent } from 'react';
import { motion } from 'framer-motion';
import { Badge } from '@/components/shared/ui';
import { statusLabel, type Member, type Priority, type Project, type Task } from './data';
import { dueInfo, initials } from './logic';

export function PriorityBadge({ priority }: { priority: Priority }) {
  const tone = priority === 'High' ? 'red' : priority === 'Medium' ? 'amber' : 'blue';
  return <Badge tone={tone}>{priority}</Badge>;
}

export function Avatar({ member, size = 'h-8 w-8 text-xs' }: { member?: Member; size?: string }) {
  return (
    <span
      aria-hidden="true"
      title={member?.name ?? 'Unassigned'}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white ${size}`}
      style={{ background: member?.color ?? '#52525b' }}
    >
      {initials(member?.name ?? '?')}
    </span>
  );
}

export function ProgressBar({ pct, label }: { pct: number; label: string }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-800" role="progressbar"
      aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className="h-full rounded-full bg-emerald-400"
        initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.5 }} />
    </div>
  );
}

interface TaskCardProps {
  task: Task; project?: Project; member?: Member; today: string; compact: boolean;
  onOpen: (id: string) => void;
}

export function TaskCard({ task, project, member, today, compact, onOpen }: TaskCardProps) {
  const due = dueInfo(task.due, today);
  return (
    <motion.article
      layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      draggable
      onDragStartCapture={(e: DragEvent) => {
        e.dataTransfer.setData('text/plain', task.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      className={`cursor-grab rounded-xl bg-[#1a1a28] ring-1 ring-[#2c2c42] transition hover:ring-zinc-500 active:cursor-grabbing ${compact ? 'p-2.5' : 'p-3.5'}`}
    >
      <button type="button" onClick={() => onOpen(task.id)}
        className="block min-h-11 w-full text-left"
        aria-label={`Open task ${task.title}, ${statusLabel(task.status)}, ${task.priority} priority`}>
        <span className="flex items-start justify-between gap-2">
          <span className={`font-semibold leading-snug ${task.status === 'done' ? 'text-zinc-400 line-through' : ''}`}>
            {task.title}
          </span>
          <PriorityBadge priority={task.priority} />
        </span>
        {!compact && task.desc ? (
          <span className="mt-1 line-clamp-2 block text-sm text-zinc-400">{task.desc}</span>
        ) : null}
        <span className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: project?.color ?? '#71717a' }} />
            {project?.name ?? 'No project'}
          </span>
          <span className={due.tone === 'overdue' && task.status !== 'done' ? 'font-semibold text-red-300'
            : due.tone === 'today' ? 'font-semibold text-amber-300' : ''}>
            {due.label}
          </span>
          {task.comments.length ? <span>{task.comments.length} comment{task.comments.length === 1 ? '' : 's'}</span> : null}
        </span>
        <span className="mt-2 flex flex-wrap items-center gap-1.5">
          {task.tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}
          <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-zinc-400">
            <Avatar member={member} size="h-6 w-6 text-[10px]" />
            <span className="sr-only">Assigned to</span>{member?.name ?? 'Unassigned'}
          </span>
        </span>
      </button>
    </motion.article>
  );
}

export function Chip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`min-h-11 shrink-0 rounded-full px-4 py-2 text-sm font-medium ring-1 transition ${
        active ? 'bg-amber-400 text-zinc-950 ring-amber-300' : 'bg-zinc-900 text-zinc-300 ring-zinc-700 hover:bg-zinc-800'}`}>
      {label}
    </button>
  );
}
