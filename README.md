# Role Projects by Suryansh Thakur

Seven working browser demos, one for each target role family: Full Stack, Frontend, UI/UX, AI, App, Game and SOC. Built December 2026 as interview-ready portfolio proof.

Open `index.html` for the flagship hub, with search and category filtering across all seven projects, or open any project folder directly. Every project is a single `index.html` with no build step and no external dependencies, and every project works on a phone.

## The seven projects

| # | Category | Project | Link | What it proves |
|---|----------|---------|------|----------------|
| 1 | SOC | SOC Triage Console | [soc-triage-console/](soc-triage-console/) | Log ingest, 14 visible detection rules, MITRE ATT&CK mapping, incident queue, playbooks, timeline, report export |
| 2 | Full Stack | TaskFlow | [taskflow-fullstack/](taskflow-fullstack/) | Full CRUD, search and filters, live stats, API-ready service layer, persistence with draft autosave |
| 3 | Frontend | Insight Dashboard | [insight-dashboard-frontend/](insight-dashboard-frontend/) | Hand-drawn canvas charts, category and range filters, KPIs and table from one dataset |
| 4 | UI/UX | Design System Lab | [design-system-uiux/](design-system-uiux/) | Design tokens as CSS variables, dark mode and accessibility controls wired live |
| 5 | AI | Prompt Lab | [prompt-lab-ai/](prompt-lab-ai/) | Structured prompt builder, transparent rule-based scoring out of 100, one-tap copy |
| 6 | App | Habit App | [habit-app-pwa/](habit-app-pwa/) | Phone-first habit tracking, real streak logic, progress ring, on-device persistence |
| 7 | Game | Neon Runner | [neon-runner-game/](neon-runner-game/) | Canvas game loop, jump physics, collision detection, keyboard and touch controls, saved best score |

## How to run

Nothing to install. Open the root `index.html` in any modern browser, or serve this folder with any static host. Each project also opens standalone from its own folder.

## Honesty note

These are static portfolio demos. Sample and synthetic data is labelled as demo data on screen where it appears, including in exports. There are no invented users, revenue figures, production claims, deployed backends, live SIEM feeds or running AI models. Where a production version would add a server, a PWA manifest and service worker, or a model API, that project's README says so plainly. What is real is the logic: parsers, rules, charts, streaks, physics and persistence all run in the browser, in one readable file per project.
