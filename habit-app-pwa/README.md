# Streak Garden - Habit App Demo

A phone-first, multi-screen habit tracker in one static HTML file. No build step, no server,
no account. Open `index.html` in any modern browser.

## What works

- Five screens with a bottom navigation bar: Today, Stats, Calendar, Goals, Settings
- Today: SVG progress ring, tap-to-complete habit circles, current and best streak per habit,
  add, edit and remove habits with icon and reminder time
- Real streak logic: a streak counts back from today, or from yesterday if today is not done
  yet, so an unfinished morning does not break it
- Stats: total check-ins, best streak ever, 30-day completion rate, last-7-days bar chart and
  per-habit consistency bars for the last 30 days
- Calendar: month view with previous and next navigation, a heatmap shaded by the share of
  habits completed each day, today outlined, tap any day for its detail
- Goals: targets linked to a habit count real check-ins automatically, manual goals move with
  plus and minus buttons, progress bars with percent and count remaining
- Reminders: per-habit time picker and on or off switch in Settings, with an honest note about
  notification limits (see below)
- Export: one tap downloads all data as a JSON backup file
- Empty states on every screen, restore-demo and delete-everything controls in Settings
- Everything persists in localStorage on the device, across refresh and return visits
- Touch targets of at least 44px, safe-area aware bottom nav, responsive down to small phones

## Demo data

First visit seeds four habits with 42 days of patterned history and three goals, clearly
labelled with a DEMO DATA badge, so the charts, heatmap and streaks have real data to draw.
Edit or delete anything. Settings can restore the demo data or wipe everything.

## Honest PWA limits

This is a PWA-style web app demo, not an installable PWA yet. A production release adds:

- A web app manifest (name, icons, theme colour, display mode) for home-screen install
- A service worker for offline caching and scheduled notifications
- A push or notification scheduling path, plus user permission, for reminders that actually
  buzz the phone. On iPhone, web notifications generally need the app added to the home
  screen first

Until then, reminder times are stored and shown, and the Settings screen can ask the browser
for notification permission, but nothing is scheduled or sent. Data stays in this browser in
localStorage. Clearing site data deletes it, which is why the JSON export exists.
