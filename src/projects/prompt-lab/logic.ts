/**
 * Prompt Lab scoring engine: transparent rules, no model.
 * Pure functions only, so every point can be unit tested and read in the open.
 */

export interface PromptParts {
  role: string;
  task: string;
  context: string;
  format: string;
  constraints: string;
  example: string;
}

export type RuleId = keyof PromptParts;

export interface RuleDef {
  id: RuleId;
  label: string;
  pts: number;
  tip: string;
}

export interface RuleResult extends RuleDef {
  pass: boolean;
  earned: number;
}

export interface ScoreResult {
  rules: RuleResult[];
  total: number;
}

export interface PromptVersion {
  id: string;
  label: string;
  when: string;
  parts: PromptParts;
  text: string;
  score: number;
  diff: string;
}

export interface PromptTemplate {
  name: string;
  cat: string;
  desc: string;
  parts: PromptParts;
}

export const FIELDS: RuleId[] = ['role', 'task', 'context', 'format', 'constraints', 'example'];

export const RULES: RuleDef[] = [
  { id: 'role', label: 'Role is named', pts: 15, tip: 'Start with who the model should be, for example: You are a senior support engineer.' },
  { id: 'task', label: 'Task is specific', pts: 25, tip: 'Say exactly what to produce. Vague verbs like write something score low; name the deliverable.' },
  { id: 'context', label: 'Context is given', pts: 20, tip: 'Add who it is for, their situation, and anything the model must not break.' },
  { id: 'format', label: 'Output format is chosen', pts: 15, tip: 'Pick a shape: numbered steps, a table, bullets with headings, or JSON fields.' },
  { id: 'constraints', label: 'Constraints set limits', pts: 15, tip: 'Limit length, tone or scope, for example: under 120 words, simple English, no jargon.' },
  { id: 'example', label: 'Example or success test included', pts: 10, tip: 'Paste one short example of a good answer, or state how success will be judged.' },
];

function toResult(checks: Record<RuleId, boolean>): ScoreResult {
  const rules = RULES.map((r) => ({ ...r, pass: !!checks[r.id], earned: checks[r.id] ? r.pts : 0 }));
  return { rules, total: rules.reduce((a, r) => a + r.earned, 0) };
}

/** Score the structured builder fields. Thresholds are the whole system. */
export function scoreParts(p: PromptParts): ScoreResult {
  return toResult({
    role: p.role.trim().length >= 12,
    task: p.task.trim().length >= 40,
    context: p.context.trim().length >= 30,
    format: !!p.format.trim(),
    constraints: p.constraints.trim().length >= 15,
    example: (p.example || '').trim().length >= 20,
  });
}

/** Score a free-text draft by detecting the same six signals in the text. */
export function scoreFreeText(text: string): ScoreResult {
  const t = ' ' + text.toLowerCase() + ' ';
  const has = (...words: string[]) => words.some((w) => t.includes(w));
  return toResult({
    role: has('you are', 'act as', 'as a ', 'as an '),
    task: text.trim().length >= 60 && has('write', 'explain', 'create', 'list', 'summar', 'draft', 'generate', 'describe', 'plan', 'review', 'translate', 'fix'),
    context: text.trim().length >= 140 || has('for ', 'audience', 'customer', 'user', 'reader', 'neighbourhood', 'neighborhood', 'beginner'),
    format: has('format', 'steps', 'bullet', 'table', 'paragraph', 'list', 'json', 'headings', 'caption', 'hashtag'),
    constraints: has('under ', 'maximum', 'max ', 'no ', 'avoid', 'only', 'words', 'tone', 'simple'),
    example: has('example', 'for instance', 'like this', 'success'),
  });
}

export function assemblePrompt(p: PromptParts): string {
  const parts: string[] = [];
  if (p.role.trim()) parts.push(p.role.trim().replace(/\.?$/, '.'));
  if (p.task.trim()) parts.push('Task: ' + p.task.trim());
  if (p.context.trim()) parts.push('Context: ' + p.context.trim());
  if (p.format.trim()) parts.push('Format: ' + p.format.trim() + '.');
  if (p.constraints.trim()) parts.push('Constraints: ' + p.constraints.trim().replace(/\.?$/, '.'));
  if (p.example.trim()) parts.push('Example of a good answer:\n' + p.example.trim());
  return parts.join('\n\n') || 'Your assembled prompt will appear here. Fill at least the task to begin.';
}

export function verdictFor(result: ScoreResult, target: number): string {
  const missing = result.rules.filter((r) => !r.pass).length;
  if (result.total >= target) {
    return 'Target reached (' + target + '). ' + (missing ? missing + ' rule(s) still missing, listed below.' : 'Every rule passes. Copy it into any AI tool.');
  }
  return target - result.total + ' points below your target of ' + target + '. Fix the missed rules below, biggest points first.';
}

export function diffSummary(prev: PromptVersion | undefined, cur: Pick<PromptVersion, 'parts' | 'score'>): string {
  if (!prev) return 'First saved version. Score ' + cur.score + ' / 100.';
  const changed = FIELDS.filter((f) => (prev.parts[f] || '') !== (cur.parts[f] || ''));
  const delta = cur.score - prev.score;
  const scorePart = delta === 0
    ? 'score unchanged at ' + cur.score
    : 'score ' + (delta > 0 ? 'up ' + delta : 'down ' + Math.abs(delta)) + ' to ' + cur.score + ' / 100';
  return (changed.length ? 'Changed: ' + changed.join(', ') + '. ' : 'No field changes. ') + scorePart + '.';
}

export function compareVerdict(a: ScoreResult, b: ScoreResult): string {
  if (a.total === b.total) {
    return 'Tie at ' + a.total + ' / 100. Break it by adding context or an example to one draft.';
  }
  const winner = a.total > b.total ? 'A' : 'B';
  return 'Prompt ' + winner + ' wins by ' + Math.abs(a.total - b.total) + ' points (' +
    Math.max(a.total, b.total) + ' vs ' + Math.min(a.total, b.total) + '). The missed rules above show exactly why.';
}

export function filterTemplates(templates: PromptTemplate[], query: string, category: string): PromptTemplate[] {
  const q = query.trim().toLowerCase();
  return templates.filter((t) =>
    (category === 'All' || t.cat === category) &&
    (!q || (t.name + ' ' + t.cat + ' ' + t.desc).toLowerCase().includes(q)));
}

export function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}
