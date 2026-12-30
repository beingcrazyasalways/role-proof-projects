# Role Projects by Suryansh Thakur

Seven flagship working demos, one for each target role family: Full Stack, Frontend, UI/UX, AI, App, Game and SOC. Built December 2026 as interview-ready portfolio proof.

Live hub: https://beingcrazyasalways.github.io/role-proof-projects/

## Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 16 (App Router, static export) | File routing per project, metadata, production build, deploys to GitHub Pages with no server |
| UI | React 19, TypeScript strict | Component architecture per category, typed data and logic |
| Styling | Tailwind CSS 4 | Utility styling with theme tokens in `app/globals.css` |
| Animation | Framer Motion | Page and card motion, respects reduced-motion |
| Charts | Recharts | Dashboard, SOC and habit charts from real filtered data |
| State | React state plus localStorage hooks | Persistence, draft autosave, settings, no fake backend |
| PWA | Manifest plus service worker in `public/` | Installable shell, offline cache for the static export |
| Tests | Vitest, Testing Library, jsdom | Pure logic tests per project plus shared component tests |

Why Next.js and not plain HTML: the first version was seven single HTML files. It worked, but it proved less. This rebuild proves component architecture, typed state, routing, animation, charting, accessibility discipline and tests, which is what the target roles actually hire for. The plain version is preserved untouched in `plain-html-backup/`.

Honest limits of the stack choice: GitHub Pages is static hosting, so Next.js runs here as a static export (`output: 'export'`). There is no server rendering at request time, no API routes and no database in the deployed demo. Where a project shows an API contract (TaskFlow) or a model workflow (Prompt Lab), the README and the page say plainly that the demo runs in the browser. The component structure is written so a real backend can be attached without rewriting the UI.

## The seven projects

| Category | Project | Route | Source | What it proves |
|---|---|---|---|---|
| SOC | SOC Triage Console | `/soc-triage-console/` | `src/projects/soc/` | Log ingest, 14 detection rules, MITRE ATT&CK mapping, playbooks, timeline, report export |
| Full Stack | TaskFlow | `/taskflow-fullstack/` | `src/projects/taskflow/` | Board/list/calendar, drag and drop, comments, activity, draft autosave, import/export |
| Frontend | Insight Dashboard | `/insight-dashboard-frontend/` | `src/projects/insight/` | Recharts visualisations, period compare, drilldown, CSV export |
| UI/UX | Design System Lab | `/design-system-uiux/` | `src/projects/design-system/` | Live tokens, component gallery, real WCAG contrast audit |
| AI | Prompt Lab | `/prompt-lab-ai/` | `src/projects/prompt-lab/` | Prompt builder, transparent scoring /100, templates, versions, A/B compare |
| App | Streak Garden Habit App | `/habit-app-pwa/` | `src/projects/habit/` | Five-screen app, real streak logic, heatmap, goals, PWA |
| Game | Neon Runner | `/neon-runner-game/` | `src/projects/neon-runner/` | Canvas engine, physics, levels, powerups, leaderboard |

Each project folder at the repo root keeps its own README with features and honesty notes. Shared UI lives in `src/components/shared/`, shared hooks in `src/lib/`.

## Commands

```bash
npm install
npm run dev          # local development
npm run typecheck    # TypeScript strict check
npm test             # Vitest logic and component tests
npm run build        # static export into out/
```

For the GitHub Pages project URL, build with the base path set:

```bash
NEXT_PUBLIC_BASE_PATH=/role-proof-projects npm run build
```

Then publish the contents of `out/` to GitHub Pages. Routes use trailing slashes, so every project keeps the same URL it had in the plain HTML version.

## Accessibility

Semantic landmarks, labelled controls, visible focus rings, 44px minimum touch targets, aria-live result counts, keyboard shortcuts with help where a project has them, and reduced-motion support in both CSS and Framer Motion.

## Honesty note

These are portfolio demos. Sample and synthetic data is labelled as demo data on screen where it appears, including in exports. There are no invented users, revenue figures, production claims, deployed backends, live SIEM feeds or running AI models. What is real is the logic: parsers, rules, charts, streaks, physics, scoring and persistence all run in the browser, now as typed React components with tests.
