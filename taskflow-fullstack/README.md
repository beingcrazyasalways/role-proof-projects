# TaskFlow, Full Stack Demo

A flagship single file task manager that shows full stack thinking honestly.
Open `index.html` in any browser. No build step, no server, no account.

## Honesty note, first

There is **no deployed backend** behind this demo and it does not claim one.
All data is seeded demo data (sample projects, sample people, sample tasks,
each labelled demo on screen) and everything you change is stored only in
your browser under one `localStorage` key. Clearing site data resets it.
No invite is ever sent and no data leaves the device unless you export the
JSON yourself.

## What works (all in the browser)

1. Sidebar navigation with live counts: Board, List, Calendar, Projects,
   Team, Activity, Settings. On a phone it becomes a swipeable top bar.
2. Board view: four status columns (To do, In progress, In review, Done),
   drag and drop between columns with a mouse, tap a card to open it.
3. List view: scannable rows, tick to complete, open or delete inline.
4. Calendar view: month grid with tasks on their due dates, previous, next
   and today controls, project colour legend, overdue and today highlights.
5. Projects view: per project completion bar, open, overdue and next due
   counts computed live, add a project, delete a project, jump to its tasks.
6. Team view: demo members with workload bar, open, high priority, overdue
   and completed counts, add a member, jump to their tasks.
7. Task detail drawer: edit title, description, status, priority, project,
   assignee, due date and tags. Duplicate or delete from the same panel.
8. Comments on every task, with author and relative time.
9. Activity log: creates, moves, completions, comments, deletes, imports
   and project changes, newest first, capped at the latest 120 events.
10. Priorities (High, Medium, Low) with colour pills everywhere.
11. Search across title, description, tags, project and person, plus
    project, status, priority and assignee filters, four sort orders
    (due date, priority, newest, title) and quick chips (mine, overdue,
    due today, due this week, high priority).
12. Live stats: total, open, done, overdue, high priority open, due in
    7 days, plus an overall completion bar.
13. Persistence: full state in `localStorage`, restored on reload.
14. Draft autosave: the new task form saves as you type and restores the
    draft, with an on screen note, if you close it by accident.
15. Export the whole workspace as JSON, copy the JSON, copy a plain text
    summary, and import a previous export back in (Settings view).
16. Settings: compact density, show or hide completed tasks, default view,
    and reset to the original demo seed.
17. Empty states for filtered views, empty board columns and empty activity,
    each with a clear next action.
18. Keyboard shortcuts: `N` new task, `/` search, `B` board, `L` list,
    `C` calendar, `Esc` closes panels.
19. Phone responsive: board columns swipe sideways, stats reflow, drawer
    goes full width, tap targets stay at least 44px.
20. Interrupt safe by design: refresh, backgrounding or closing the tab
    loses nothing, because state and drafts are written on every change.

## Architecture

The UI renders from one state object: `{ projects, team, tasks, activity,
settings }`. Service functions are the only code that mutates state, and each
one maps to a REST endpoint, so a real backend can replace `localStorage`
without redesigning the interface:

| Demo function | Production endpoint | Purpose |
|---|---|---|
| (load) | `GET /projects`, `GET /team`, `GET /tasks` | Initial workspace |
| `createTask(data)` | `POST /tasks` | Create a task |
| `updateTask(id, patch)` | `PATCH /tasks/:id` | Edit fields, move status |
| `deleteTask(id)` | `DELETE /tasks/:id` | Delete a task |
| `duplicateTask(id)` | `POST /tasks` with copied fields | Duplicate |
| `addComment(taskId, text)` | `POST /tasks/:id/comments` | Add a comment |
| (activity writes) | `GET /activity` | Recent events feed |
| (project form) | `POST /projects` | Create a project |

### Data shapes

```json
{
  "task": {
    "id": "string", "title": "string", "desc": "string",
    "projectId": "string", "assignee": "string",
    "status": "todo | inprogress | review | done",
    "priority": "High | Medium | Low",
    "due": "YYYY-MM-DD", "tags": ["string"],
    "comments": [{ "id": "string", "author": "string", "text": "string", "ts": 0 }],
    "created": 0
  },
  "project": { "id": "string", "name": "string", "desc": "string", "color": "#hex" },
  "member":  { "id": "string", "name": "string", "role": "string", "color": "#hex" }
}
```

### What a production version would add

Authentication and per user workspaces, a database behind the endpoints
above, server side validation, real invites, file attachments, and
notifications. None of that exists in this demo, and the page says so.

## Files

- `index.html` - the whole app: markup, styles and script in one file.
- `README.md` - this file.
