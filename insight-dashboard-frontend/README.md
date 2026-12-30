# Insight Dashboard, Frontend Demo

A flagship single file analytics dashboard in plain HTML, CSS and JavaScript.
Open `index.html` in any browser. No chart library, no build step, no server.

## Honesty note, first

Every number is **demo data**. The dataset is generated in the script from a
fixed formula (24 months, 4 categories: Web, AI, Support, Referral), so it
shows the same sample numbers on every visit. It is not a real business, not
live analytics and not connected to any account. The page labels the data as
demo on the banner, on every KPI card, in every chart title and in the CSV
export (a `Data_type` column set to `demo`). Nothing is uploaded anywhere.

## What works

1. Four hand drawn canvas charts, device pixel ratio scaled for sharpness:
   - Bar chart: current period solid, previous period faded behind it.
   - Line chart: current period solid, previous period dashed coral.
   - Donut chart: category share with centre total and a tappable share list.
   - Area chart: cumulative running total with the previous period overlaid.
2. KPI cards: enquiries, conversion rate, revenue (sample rupees), average
   first response, best month, each with satisfaction context where relevant.
3. Compare periods: current range versus the equal previous range, with
   delta badges on every KPI (up or down percent, green or coral, and
   response time correctly treats lower as better). One toggle hides the
   previous period everywhere at once.
4. Computed insights strip: period movement, top category, best and
   quietest month, conversion health, all derived live from the same filter.
5. Drilldown: tap a bar or a line point to filter the table to that month,
   tap a donut slice or share row to filter to that category. A drilldown
   chip shows the active slice and clears it in one tap. Tapping the same
   slice again also clears it.
6. Category filter (all, Web, AI, Support, Referral), range switch
   (3, 6 or 12 months) and metric switch (enquiries, conversions, revenue).
   Every KPI, chart, insight and table row updates from one filtered dataset.
7. Sortable, searchable table: tap any column heading to sort (month,
   category, enquiries, conversions, revenue, response hours, satisfaction),
   search by month or category, paginated at 12 rows (8 in compact mode).
8. Export CSV of exactly the filtered, drilled, searched rows, generated
   locally as a file download, plus a copy summary button for pasting the
   headline numbers into a message.
9. Settings with theme toggle: dark and light themes, show or hide the
   previous period, chart animation on or off, compact table. Preferences
   persist in `localStorage` and survive reloads.
10. Hover tooltips on bars, line points and donut slices with exact values
    and the previous period figure.
11. Empty state when a filter combination has no rows, with a one tap reset,
    instead of a blank table.
12. Phone responsive: charts stack, KPI cards reflow to two columns, the
    table scrolls sideways inside its card, tap targets stay at least 44px.
13. Reduced motion respected: chart animation is skipped when the operating
    system asks for it, even if the setting is on.

## Architecture

One function feeds everything: `periodRows(offset)` returns the current
period rows (offset 0) or the previous period rows (offset 1) for the chosen
category and range. KPI cards, insights, all four charts and the table are
pure renders of that slice, which is why the numbers always agree with each
other. Chart drawing is hand rolled canvas code (`drawBars`, `drawLine`,
`drawDonut`, `drawArea`) with shared grid, scaling and animation helpers, and
hit regions recorded during drawing so clicks and tooltips map back to data.

In production, `periodRows` is the one place that would change: it would call
an analytics API with the same filter shape (category, range, metric,
compare) and return rows in the same shape:

```json
{
  "month": "Jan", "monthFull": "Jan 2026", "cat": "Web",
  "enquiries": 0, "conversions": 0, "revenue": 0,
  "responseHrs": 0.0, "satisfaction": 0
}
```

No such API exists behind this demo, and the page does not claim one.

## Files

- `index.html` - the whole dashboard: markup, styles and script in one file.
- `README.md` - this file.
