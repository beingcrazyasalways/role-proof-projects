# Prompt Lab, AI Workflow Demo

A prompt builder and evaluator that shows AI workflow thinking without pretending a model is running. Single static HTML file, no build step, no backend. Open `index.html` in any browser.

Honesty note: no AI model runs in this page and nothing is sent to any server. Scoring is transparent rule-based JavaScript, and every rule and point value is shown in the page. Templates are seeded demo data and labelled as such. Versions and settings are saved only in the visitor browser (localStorage). In production the same structure feeds a real model API, with this score used as a pre-send quality gate.

## What works (feature list)

1. Prompt builder with six parts: role, task, context, output format, constraints, and an optional example. Character counts update as you type.
2. Live score out of 100 across six transparent rules (role 15, task 25, context 20, format 15, constraints 15, example 10), each shown as Pass or Miss with earned points and a concrete fix tip.
3. Target score setting (60, 75 or 90) with a verdict that says how many points you are from the target.
4. Assembled prompt preview with word and character counts, copy to clipboard, download as .txt, and export as .json including the rule breakdown.
5. Templates library: nine seeded demo templates across Support, Marketing, Sales, Engineering, Learning and Operations, with live search, category filter chips, per-template score badges, an empty state, and one-tap load into the builder.
6. Version history: save versions, restore any version into the builder, copy or delete versions, and a diff summary against the previous version (which fields changed and how the score moved). Includes a load demo versions button that shows a weak prompt improving across three saves.
7. A/B compare: two free-text drafts scored side by side with the same rules, a winner highlight and verdict, swap, copy either side, and load the winner into the builder.
8. Settings: light mode, reduced motion (also respects the operating system preference), target score, the full scoring rules in the open, export all versions as JSON, and erase saved data.
9. Keyboard shortcuts: 1 to 5 switch sections, S save version, C copy prompt. Shortcuts pause while typing.
10. Sidebar navigation that collapses on phones, toast feedback, skip link, visible focus rings, and 44px touch targets.

## Try this in 30 seconds

1. Builder: clear the context field and watch 20 points disappear with the exact fix tip.
2. Versions: load the demo versions and read the diff summaries as the score climbs.
3. A/B compare: the vague draft loses to the structured one, rule by rule, on screen.

## Why it matters

Most prompt demos hide the judgement inside a model. This one puts the judgement in the open: clear role, specific task, real context, chosen format, honest constraints. That checklist is the actual skill, and it transfers to any AI tool.
