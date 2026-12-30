# SOC Triage Console, SOC Demo

A junior SOC analyst workflow in one static page: ingest, classify, queue, investigate, playbook, report. Built by Suryansh Thakur as a portfolio demo for SOC roles.

Open `index.html` in any modern browser. No build step, no dependencies, works on a phone.

## What works

- Paste any log lines (one per incident) or load the seeded synthetic sample set of 28 incidents, identical on every load
- Timestamp, source IP, host and user extraction from each line
- 14 visible classification rules, first match wins: ransomware, exfiltration, malware C2, privilege escalation, SQL injection, phishing, DNS tunnelling, impossible travel, brute force, XSS, port scan, failed login, removable media, informational
- Rule-based severity: Critical, High, Medium, Low, with a plain-words reason for each decision
- MITRE ATT&CK tactic and technique mapping per rule, shown in the detail panel
- Incident queue with search, severity filter, status filter, and sort by severity, newest, oldest or status
- Detail panel: raw log line, source IP, host, user, rule matched, severity reason
- Timeline view: the event, related incidents sharing IP, host or user, and the full status and assignment history
- Per-rule playbook checklist with check-off steps and live progress percentage
- Assign to analyst, mark investigating, close and reopen, analyst notes
- Live counts: total, critical still open, open, closed, average playbook progress
- Severity donut chart and hourly incident bars for the last 12 hours, drawn without a chart library
- Report export: copy or download a per-incident text report, plus whole-queue CSV export
- Settings: default assignee, show or hide closed, compact density, save or do not save in this browser
- Queue and settings persist in localStorage, so a refresh loses nothing; reset restores the synthetic sample
- Empty states for no incidents, no filter matches and no selection
- Keyboard shortcuts: `/` search, `n` paste box, `j`/`k` move, `i` investigating, `c` close, `r` reopen, `a` cycle assignee, `?` help, `Esc` close

## Honesty note

This is a static browser demo. There is no live SIEM, no server and no real company data. Sample logs are synthetic, use documentation IP ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24) plus private addresses, and are labelled as synthetic on screen and in every export. Classification is transparent rule-based JavaScript shown on the page itself, so every severity decision can be explained in an interview. A production version would ingest from a real SIEM or log pipeline, authenticate analysts, and store incidents in a database.
