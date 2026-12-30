export interface ProjectMeta {
  slug: string; category: string; title: string; blurb: string;
  features: string[]; tech: string[]; accent: string; featured?: boolean;
}

export const PROJECTS: ProjectMeta[] = [
  { slug: 'soc-triage-console', category: 'SOC', title: 'SOC Triage Console', featured: true, accent: 'text-red-400 ring-red-900',
    blurb: 'Paste logs or load 28 synthetic incidents. 14 visible detection rules with MITRE ATT&CK mapping, severity reasons in plain words, playbook checklists, timeline and report export.',
    features: ['14 detection rules', 'MITRE mapping', 'Playbooks', 'Report export'], tech: ['React', 'TypeScript', 'Tailwind', 'Recharts'] },
  { slug: 'taskflow-fullstack', category: 'Full Stack', title: 'TaskFlow', accent: 'text-sky-400 ring-sky-900',
    blurb: 'Board, list and calendar views with drag and drop, projects, team workload, comments, activity log, draft autosave and JSON import/export. REST contract documented, demo data stays in your browser.',
    features: ['Drag and drop board', 'Calendar view', 'Activity log', 'Import/export'], tech: ['React', 'TypeScript', 'Tailwind', 'Framer Motion'] },
  { slug: 'insight-dashboard-frontend', category: 'Frontend', title: 'Insight Dashboard', accent: 'text-emerald-400 ring-emerald-900',
    blurb: 'Four charts, KPI deltas against the previous period, drilldown into a sortable paginated table and CSV export. One filtered dataset drives everything on screen.',
    features: ['4 chart types', 'Period compare', 'Drilldown', 'CSV export'], tech: ['React', 'TypeScript', 'Recharts', 'Tailwind'] },
  { slug: 'design-system-uiux', category: 'UI/UX', title: 'Design System Lab', accent: 'text-violet-400 ring-violet-900',
    blurb: 'Live design tokens, nine component families, presets, and an accessibility audit with real WCAG contrast ratios that fail honestly when colours are too pale.',
    features: ['Live tokens', 'WCAG audit', 'Token export', 'Presets'], tech: ['React', 'TypeScript', 'Tailwind', 'CSS variables'] },
  { slug: 'prompt-lab-ai', category: 'AI', title: 'Prompt Lab', accent: 'text-amber-400 ring-amber-900',
    blurb: 'Structured prompt builder with transparent rule-based scoring out of 100, a templates library, version history with restore, and A/B compare. No AI model runs in this demo, and it says so.',
    features: ['Scoring /100', 'Templates', 'Version history', 'A/B compare'], tech: ['React', 'TypeScript', 'Tailwind', 'Framer Motion'] },
  { slug: 'habit-app-pwa', category: 'App', title: 'Streak Garden Habit App', accent: 'text-lime-400 ring-lime-900',
    blurb: 'Five-screen phone-first app with real streak logic, calendar heatmap, goals with progress, reminders UI and on-device persistence. Installable PWA shell included.',
    features: ['Real streaks', 'Heatmap', 'Goals', 'PWA'], tech: ['React', 'TypeScript', 'Tailwind', 'PWA'] },
  { slug: 'neon-runner-game', category: 'Game', title: 'Neon Runner', accent: 'text-fuchsia-400 ring-fuchsia-900',
    blurb: 'Canvas runner with levels, drones, powerups, parallax skylines, particles, button-only sound and a local top-10 leaderboard. Nothing moves or sounds until you press Start.',
    features: ['Levels', 'Powerups', 'Parallax', 'Leaderboard'], tech: ['React', 'TypeScript', 'Canvas', 'WebAudio'] },
];
