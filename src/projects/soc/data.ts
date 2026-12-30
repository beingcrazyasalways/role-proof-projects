/** SOC Triage Console demo data.
 * Synthetic sample logs only, documentation IP ranges, no live SIEM,
 * no server and no real company data. Rules are visible on the page. */

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low';
export type IncidentStatus = 'Open' | 'Investigating' | 'Closed';
export type QueueSort = 'severity' | 'newest' | 'oldest' | 'status';

export interface Rule {
  id: string; title: string; severity: Severity; pattern: RegExp;
  tactic: string; technique: string; why: string; playbook: string[];
}
export interface HistoryEvent { ts: number; label: string }
export interface Incident {
  id: string; ts: number; raw: string;
  ip: string | null; host: string | null; user: string | null;
  ruleId: string; title: string; severity: Severity;
  tactic: string; technique: string;
  status: IncidentStatus; assignee: string;
  checks: boolean[]; notes: string; history: HistoryEvent[];
}
export interface SocSettings {
  assignee: string; showClosed: boolean; compact: boolean; persist: boolean;
}
export interface SocState {
  incidents: Incident[]; selectedId: string | null;
  settings: SocSettings; seq: number;
}

export const STORE_KEY = 'soc-triage-console-v3-react';
export const ANALYSTS = ['Unassigned', 'Suryansh (L1)', 'Analyst A (demo)', 'Analyst B (demo)'];
export const SEVERITIES: Severity[] = ['Critical', 'High', 'Medium', 'Low'];
export const SEV_RANK: Record<Severity, number> = { Critical: 4, High: 3, Medium: 2, Low: 1 };
export const SEV_COLOR: Record<Severity, string> = {
  Critical: '#ff4d4d', High: '#ff8a3d', Medium: '#ffc53d', Low: '#3ddc97',
};
export const DEFAULT_SETTINGS: SocSettings = {
  assignee: 'Unassigned', showClosed: true, compact: false, persist: true,
};

/** 14 classification rules, first match wins, top to bottom. */
export const RULES: Rule[] = [
  { id: 'ransomware', title: 'Ransomware encryption activity', severity: 'Critical',
    pattern: /ransom|encrypted files|\.locked\b|shadow copies deleted|vssadmin.*delete/i,
    tactic: 'Impact', technique: 'T1486 Data Encrypted for Impact',
    why: 'File encryption or shadow-copy deletion is treated as active impact, so it outranks every other signal.',
    playbook: ['Isolate the host from the network, do not power it off', 'Identify the first encrypted file and its timestamp', 'Check for ransom note and affected shares', 'Escalate to incident response lead immediately', 'Preserve memory and disk image before cleanup'] },
  { id: 'exfil', title: 'Possible data exfiltration', severity: 'Critical',
    pattern: /exfil|large upload|bytes_out=[5-9]\d{7,}|upload.*\b\d{3,}\s?mb/i,
    tactic: 'Exfiltration', technique: 'T1048 Exfiltration Over Alternative Protocol',
    why: 'A large outbound transfer to an external address can mean data is already leaving.',
    playbook: ['Identify destination IP, owner and reputation', 'Confirm what data the source host can access', 'Block the destination at the firewall', 'Check the same user and host for earlier transfers', 'Escalate with byte counts and time window'] },
  { id: 'c2', title: 'Malware command and control beacon', severity: 'Critical',
    pattern: /\bc2\b|beacon|malware|trojan|command.and.control/i,
    tactic: 'Command and Control', technique: 'T1071.001 Application Layer Protocol: Web Protocols',
    why: 'Regular beaconing to an external server is a classic sign of an infected host taking instructions.',
    playbook: ['Isolate the host and note beacon interval', 'Resolve and record the destination domain and IP', 'Search other hosts for the same destination', 'Collect the process name and parent process', 'Escalate to L2 with the beacon timeline'] },
  { id: 'privesc', title: 'Privilege escalation attempt', severity: 'High',
    pattern: /privilege escalation|sudo.*(failed|denied|not in sudoers)|added to (administrators|domain admins)|seimpersonate/i,
    tactic: 'Privilege Escalation', technique: 'T1548.003 Abuse Elevation Control Mechanism: Sudo and Sudo Caching',
    why: 'A standard user reaching for admin rights is either a mistake worth confirming or an attacker moving up.',
    playbook: ['Confirm with the user whether they ran this', 'Check what the account did in the 30 minutes before', 'Verify group membership changes in the directory', 'Force password reset if the user denies it', 'Document the decision and close or escalate'] },
  { id: 'sqli', title: 'SQL injection attempt', severity: 'High',
    pattern: /union\s+select|or\s+1=1|sql injection|'\s*or\s*'/i,
    tactic: 'Initial Access', technique: 'T1190 Exploit Public-Facing Application',
    why: 'Injection strings against a public app test whether the database can be reached through the page.',
    playbook: ['Check the response code and size for this request', 'Search the same IP for other payloads', 'Confirm the app uses parameterised queries', 'Block the IP if probing continues', 'Raise a hardening ticket for the endpoint'] },
  { id: 'phishing', title: 'Phishing message reported or delivered', severity: 'High',
    pattern: /phishing|spearphish|malicious attachment|credential harvest/i,
    tactic: 'Initial Access', technique: 'T1566.001 Phishing: Spearphishing Attachment',
    why: 'One clicked attachment can become the first foothold, so recipients matter more than the message.',
    playbook: ['List every recipient of the same message', 'Check who opened the attachment or link', 'Purge the message from all mailboxes', 'Reset passwords for anyone who entered credentials', 'Send a short staff warning with the subject line'] },
  { id: 'dns-tunnel', title: 'Possible DNS tunnelling', severity: 'High',
    pattern: /dns tunnel|long txt query|txt record.*\b\d{3,}\b|high entropy subdomain/i,
    tactic: 'Command and Control', technique: 'T1071.004 Application Layer Protocol: DNS',
    why: 'Long, high-entropy DNS queries can smuggle data out through a protocol most firewalls allow.',
    playbook: ['Capture sample query names and lengths', 'Identify the process making the queries', 'Check query volume per hour for the host', 'Block the parent domain at the resolver', 'Escalate with samples if volume is high'] },
  { id: 'impossible-travel', title: 'Impossible travel sign-in', severity: 'High',
    pattern: /impossible travel|sign-?in.*(two countries|new country)|login.*geo.*mismatch/i,
    tactic: 'Initial Access', technique: 'T1078 Valid Accounts',
    why: 'The same account in two distant places in a short window usually means stolen credentials or a shared account.',
    playbook: ['Compare both sign-in locations and devices', 'Ask the user to confirm the second sign-in', 'Revoke sessions and reset the password if denied', 'Check mailbox rules and recent file access', 'Enable or verify MFA on the account'] },
  { id: 'bruteforce', title: 'Brute force password attack', severity: 'High',
    pattern: /brute.?force|multiple failed|failed password.*\b([5-9]|\d{2,})\b|password spray/i,
    tactic: 'Credential Access', technique: 'T1110 Brute Force',
    why: 'Repeated failures against one account or many accounts is guessing at scale, not a forgotten password.',
    playbook: ['Count failures per account and per source IP', 'Check whether any attempt eventually succeeded', 'Apply rate limiting or temporary IP block', 'Force reset for targeted accounts', 'Watch the same IP for the next 24 hours'] },
  { id: 'xss', title: 'Cross-site scripting attempt', severity: 'Medium',
    pattern: /<script|onerror=|javascript:|xss/i,
    tactic: 'Execution', technique: 'T1059.007 Command and Scripting Interpreter: JavaScript',
    why: 'Script payloads in requests test whether other users browsers can be made to run attacker code.',
    playbook: ['Check whether the payload was reflected in a response', 'Search the same IP for other payload types', 'Confirm output encoding on the parameter', 'Block the IP if probing continues', 'Raise a hardening ticket with the payload'] },
  { id: 'portscan', title: 'Port scan or service discovery', severity: 'Medium',
    pattern: /port scan|nmap|syn scan|scanned \d+ ports/i,
    tactic: 'Discovery', technique: 'T1046 Network Service Discovery',
    why: 'Scanning maps what is reachable before an attack, so the source and its next step both matter.',
    playbook: ['Note which ports were probed and which answered', 'Check the source IP history and reputation', 'Confirm no internal host is scanning outward', 'Tighten firewall rules for exposed services', 'Watch for follow-up exploitation attempts'] },
  { id: 'failed-login', title: 'Failed login', severity: 'Medium',
    pattern: /failed (password|login|sign-?in)|authentication failure|invalid user/i,
    tactic: 'Credential Access', technique: 'T1110.001 Brute Force: Password Guessing',
    why: 'A single failure is often a typo. It stays Medium so a pattern across lines is easy to spot.',
    playbook: ['Check failures for this account in the last hour', 'Confirm the source IP is expected for this user', 'Look for a success right after the failures', 'Close as benign if the user confirms a typo', 'Escalate if failures keep rising'] },
  { id: 'usb', title: 'Removable media or policy event', severity: 'Medium',
    pattern: /usb (device|storage)|removable media|unauthori[sz]ed software|policy violation/i,
    tactic: 'Lateral Movement', technique: 'T1091 Replication Through Removable Media',
    why: 'Unknown USB media is a known malware path and a common data-loss route.',
    playbook: ['Identify the device and the user', 'Check files copied to or from the device', 'Run an endpoint scan on the host', 'Remind the user of the media policy', 'Close with the device serial recorded'] },
  { id: 'info', title: 'Informational log line', severity: 'Low',
    pattern: /.*/,
    tactic: 'None mapped', technique: 'No technique mapped for this line',
    why: 'No rule matched, so this is kept as Low instead of being silently dropped. A human can still review it.',
    playbook: ['Skim the raw line for anything unusual', 'Check the host and user are expected', 'Close as informational if nothing stands out'] },
];

export const ruleById = (id: string): Rule => RULES.find((r) => r.id === id) ?? RULES[RULES.length - 1]!;

/** Seeded synthetic sample: hours ago plus log line. Documentation IP ranges
 * only (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24) plus private hosts. */
export const SAMPLE_SCENARIOS: [number, string][] = [
  [0.2, 'edr alert host=WS-114 user=priya.sharma process=unknown.exe action=ransomware behaviour: shadow copies deleted, 412 encrypted files in Documents'],
  [0.6, 'proxy host=WS-087 user=rahul.verma large upload 640 MB to 198.51.100.23 bytes_out=671088640 category=unknown'],
  [1.1, 'ids alert host=WS-052 malware c2 beacon every 60s to 203.0.113.9 process=svchost-copy.exe'],
  [1.4, 'auth host=vpn-gw-01 user=admin brute force: 48 failed password attempts from 203.0.113.44'],
  [1.8, "web host=web-prod-02 sql injection attempt GET /search?q=' UNION SELECT password FROM users from 198.51.100.77"],
  [2.2, 'mail-gw phishing delivered subject=Invoice overdue attachment=invoice.docm recipients=14 host=mail-gw-01'],
  [2.5, 'auth user=priya.sharma impossible travel sign-in: Delhi then Frankfurt within 40 minutes from 192.0.2.140 host=idp-01'],
  [2.9, 'linux host=srv-app-03 user=deploy sudo denied: user not in sudoers, attempted privilege escalation'],
  [3.3, 'dns host=WS-061 long txt query length 212 high entropy subdomain to 198.51.100.53 possible dns tunnel'],
  [3.7, 'firewall port scan from 203.0.113.201 scanned 1024 ports on host=fw-edge-01'],
  [4.0, 'web host=web-prod-02 xss attempt GET /comment?text=<script>alert(1)</script> from 192.0.2.88'],
  [4.4, 'auth host=vpn-gw-01 user=rahul.verma failed password from 10.0.0.44'],
  [4.8, 'auth host=vpn-gw-01 user=rahul.verma failed password from 10.0.0.44'],
  [5.1, 'endpoint host=WS-114 user=priya.sharma usb storage device connected serial=USB-DEMO-2211 policy violation'],
  [5.5, 'ids alert host=WS-052 malware beacon to 203.0.113.9 interval 60s'],
  [5.9, 'auth host=idp-01 user=svc-backup multiple failed sign-in attempts count=17 from 198.51.100.12 password spray suspected'],
  [6.3, 'web host=web-prod-01 GET /pricing 200 from 192.0.2.15 user=guest'],
  [6.8, 'backup host=srv-backup-01 nightly job completed successfully files=18234'],
  [7.2, 'auth host=vpn-gw-01 user=priya.sharma failed login from 10.0.0.31'],
  [7.6, 'firewall port scan from 198.51.100.200 scanned 256 ports host=fw-edge-01'],
  [8.1, 'mail-gw phishing reported by user=rahul.verma subject=Verify your account credential harvest link host=mail-gw-01'],
  [8.6, 'proxy host=WS-087 user=rahul.verma upload 380 MB to 198.51.100.23 bytes_out=398458880'],
  [9.0, 'linux host=srv-app-03 user=deploy added to administrators group by unknown process'],
  [9.5, 'web host=web-prod-02 sql injection probe GET /item?id=1 OR 1=1 from 203.0.113.77'],
  [10.0, 'auth host=idp-01 user=admin failed password from 203.0.113.44'],
  [10.5, 'endpoint host=WS-033 user=guest unauthorised software installed: remote-access-tool.exe'],
  [11.0, 'dns host=WS-061 txt record query length 190 to 198.51.100.53'],
  [11.5, 'system host=srv-app-03 service restart completed, health check ok'],
];

function mulberry32(seed: number): () => number {
  let s = seed;
  return () => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The 28 seeded synthetic lines, identical on every load for a given hour. */
export function sampleLines(now: Date = new Date()): string[] {
  const rng = mulberry32(20261230);
  const base = new Date(now);
  base.setMinutes(0, 0, 0);
  return SAMPLE_SCENARIOS.map(([hoursAgo, line]) => {
    const t = new Date(base.getTime() - hoursAgo * 3600000 - Math.floor(rng() * 900) * 1000);
    return `${t.toISOString().replace(/\.\d+Z$/, 'Z')} ${line}`;
  });
}

export const SHORTCUTS: [string, string][] = [
  ['/', 'Focus queue search'],
  ['n', 'Focus the log paste box'],
  ['j / k', 'Next or previous incident in the visible queue'],
  ['i', 'Mark selected incident Investigating'],
  ['c', 'Close selected incident'],
  ['r', 'Reopen selected incident'],
  ['a', 'Cycle assignee on selected incident'],
  ['?', 'Open or close this help'],
  ['Esc', 'Close help or leave a field'],
];
