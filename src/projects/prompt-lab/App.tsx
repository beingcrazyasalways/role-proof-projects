'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  Badge, Button, Card, DemoBadge, EmptyState, Field, Modal, PageShell, ProjectHeader, StatCard, inputCls,
} from '@/components/shared/ui';
import { copyText, download, uid, useLocalStorage } from '@/lib/hooks';
import { COMPARE_DEFAULTS, DEFAULT_PARTS, DEMO_VERSION_DRAFTS, EMPTY_PARTS, FORMAT_OPTIONS, TEMPLATE_CATEGORIES, TEMPLATES } from './data';
import {
  RULES, assemblePrompt, compareVerdict, diffSummary, filterTemplates, scoreFreeText, scoreParts, verdictFor, wordCount,
  type PromptParts, type PromptTemplate, type PromptVersion,
} from './logic';
import { CharCount, CompareCard, ScorePanel, TemplateCard, VersionCard } from './components';

type Section = 'builder' | 'templates' | 'versions' | 'compare' | 'settings';
const SECTIONS: { id: Section; label: string; key: string }[] = [
  { id: 'builder', label: 'Builder', key: '1' },
  { id: 'templates', label: 'Templates', key: '2' },
  { id: 'versions', label: 'Versions', key: '3' },
  { id: 'compare', label: 'A/B compare', key: '4' },
  { id: 'settings', label: 'Settings', key: '5' },
];

const LIGHT_CLS = 'rounded-3xl bg-[#faf6ef] p-3 text-zinc-900 sm:p-5 ' +
  '[&_section]:bg-white [&_section]:text-zinc-900 [&_section]:ring-[#ddd3c2] ' +
  '[&_input]:bg-white [&_input]:text-zinc-900 [&_textarea]:bg-white [&_textarea]:text-zinc-900 ' +
  '[&_select]:bg-white [&_select]:text-zinc-900 [&_pre]:bg-[#f3ede1] [&_pre]:text-zinc-900 ' +
  '[&_.text-zinc-400]:text-zinc-600 [&_.text-zinc-300]:text-zinc-700 [&_.text-zinc-500]:text-zinc-600';

export default function PromptLabApp() {
  const [section, setSection] = useState<Section>('builder');
  const [parts, setParts] = useState<PromptParts>(DEFAULT_PARTS);
  const [versions, setVersions] = useLocalStorage<PromptVersion[]>('pl-versions', []);
  const [target, setTarget] = useLocalStorage<number>('pl-target', 75);
  const [appearance, setAppearance] = useLocalStorage('pl-appearance', { light: false, reduce: false });
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [draftA, setDraftA] = useState(COMPARE_DEFAULTS.a);
  const [draftB, setDraftB] = useState(COMPARE_DEFAULTS.b);
  const [toast, setToast] = useState('');
  const [confirm, setConfirm] = useState<'wipe' | 'clearVersions' | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2600);
  }, []);

  useEffect(() => {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setAppearance((prev) => ({ ...prev, reduce: true }));
    }
    // Runs once on mount, like the original page. setAppearance is stable in practice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const result = useMemo(() => scoreParts(parts), [parts]);
  const assembled = useMemo(() => assemblePrompt(parts), [parts]);
  const shownTemplates = useMemo(() => filterTemplates(TEMPLATES, query, category), [query, category]);
  const scoreA = useMemo(() => scoreFreeText(draftA), [draftA]);
  const scoreB = useMemo(() => scoreFreeText(draftB), [draftB]);

  const setPart = (field: keyof PromptParts, value: string) => setParts((p) => ({ ...p, [field]: value }));

  const doCopy = useCallback(async (text: string, label: string) => {
    const ok = await copyText(text);
    showToast(ok ? label + ' copied' : 'Copy blocked by the browser. Select the text and copy manually.');
  }, [showToast]);

  const saveVersion = useCallback(() => {
    setVersions((prev) => {
      const v: PromptVersion = {
        id: uid(),
        label: 'Version ' + (prev.length + 1),
        when: new Date().toLocaleString(),
        parts,
        text: assembled,
        score: result.total,
        diff: '',
      };
      v.diff = diffSummary(prev[prev.length - 1], v);
      showToast(v.label + ' saved, score ' + v.score + ' / 100');
      return [...prev, v];
    });
  }, [parts, assembled, result.total, setVersions, showToast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const tag = (el?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || el?.isContentEditable || e.metaKey || e.ctrlKey) return;
      if (e.key >= '1' && e.key <= '5') setSection(SECTIONS[Number(e.key) - 1].id);
      else if (e.key.toLowerCase() === 's') saveVersion();
      else if (e.key.toLowerCase() === 'c') void doCopy(assembled, 'Prompt');
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [saveVersion, doCopy, assembled]);

  const loadTemplate = (t: PromptTemplate) => {
    setParts({ ...t.parts });
    setSection('builder');
    showToast('Template loaded: ' + t.name);
  };

  const seedDemoVersions = () => {
    setVersions((prev) => {
      const next = [...prev];
      for (const draft of DEMO_VERSION_DRAFTS) {
        const v: PromptVersion = {
          id: uid(),
          label: 'Version ' + (next.length + 1) + ' (demo)',
          when: new Date().toLocaleString(),
          parts: draft,
          text: assemblePrompt(draft),
          score: scoreParts(draft).total,
          diff: '',
        };
        v.diff = diffSummary(next[next.length - 1], v);
        next.push(v);
      }
      return next;
    });
    showToast('Three demo versions loaded. Watch the score climb.');
  };

  const loadWinner = () => {
    const winner = scoreA.total >= scoreB.total ? draftA : draftB;
    setParts((p) => ({ ...p, task: winner }));
    setSection('builder');
    showToast('Winner placed in the Task field. Split it into role, context and constraints to score higher.');
  };

  const bestVersionScore = versions.reduce((m, v) => Math.max(m, v.score), 0);

  return (
    <MotionConfig reducedMotion={appearance.reduce ? 'always' : 'user'}>
      <PageShell wide>
        <div className={appearance.light ? LIGHT_CLS : ''}>
          <ProjectHeader
            kicker="AI workflow demo"
            title="Prompt Lab"
            blurb="Build a prompt that earns its answer. Fill the parts, watch the live score out of 100, rule by rule, with a fix tip for everything missing."
            badge="STATIC DEMO"
          />
          <div className="mb-4 flex flex-wrap gap-2">
            <DemoBadge label="STATIC DEMO" />
            <Badge>Seeded sample templates, labelled demo</Badge>
            <Badge>Works offline in this page</Badge>
          </div>
          <div className="mb-6 rounded-2xl bg-amber-950/60 p-4 ring-1 ring-amber-700" role="note" aria-label="Honest note">
            <p className="text-sm leading-relaxed text-amber-100">
              <strong>Honest note:</strong> No AI model runs in this page and nothing is sent to any server.
              The score is rule-based JavaScript checking clarity, context, format and constraints.
              In production the same structure feeds a real model API, with this score as a pre-send quality gate.
              The copy button is how you take a finished prompt into any AI tool.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
            <aside className="lg:sticky lg:top-6 lg:self-start">
              <nav aria-label="Sections" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
                {SECTIONS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSection(s.id)}
                    aria-current={section === s.id ? 'page' : undefined}
                    className={`flex min-h-11 shrink-0 items-center justify-between gap-3 rounded-xl px-4 py-2 text-left text-sm transition ${section === s.id ? 'bg-amber-400 font-bold text-zinc-950' : 'text-zinc-200 ring-1 ring-zinc-700 hover:bg-zinc-800'}`}
                  >
                    {s.label}
                    <kbd className="hidden rounded border border-current px-1.5 text-[11px] opacity-70 lg:inline">{s.key}</kbd>
                  </button>
                ))}
              </nav>
              <p className="mt-4 hidden text-sm leading-relaxed text-zinc-400 lg:block">
                Scoring is transparent rules in plain JavaScript. You can read every rule and exactly why points were given or withheld.
              </p>
            </aside>

            <AnimatePresence mode="wait">
              <motion.div
                key={section}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
              >
                {section === 'builder' && (
                  <div>
                    <div className="grid gap-4 xl:grid-cols-2">
                      <Card>
                        <h2 className="mb-4 text-lg font-bold">Prompt builder</h2>
                        <div className="grid gap-4">
                          <Field label="Role, who should the model be?">
                            <input className={inputCls} value={parts.role} onChange={(e) => setPart('role', e.target.value)} aria-label="Role" />
                            <CharCount value={parts.role} />
                          </Field>
                          <Field label="Task, what exactly should it do?">
                            <textarea className={`${inputCls} min-h-24`} value={parts.task} onChange={(e) => setPart('task', e.target.value)} aria-label="Task" />
                            <CharCount value={parts.task} />
                          </Field>
                          <Field label="Context, who is it for and what is the situation?">
                            <textarea className={`${inputCls} min-h-24`} value={parts.context} onChange={(e) => setPart('context', e.target.value)} aria-label="Context" />
                            <CharCount value={parts.context} />
                          </Field>
                          <Field label="Output format">
                            <select className={inputCls} value={parts.format} onChange={(e) => setPart('format', e.target.value)} aria-label="Output format">
                              {FORMAT_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
                              <option value="">No format chosen</option>
                            </select>
                          </Field>
                          <Field label="Constraints, limits on length, tone or scope">
                            <input className={inputCls} value={parts.constraints} onChange={(e) => setPart('constraints', e.target.value)} aria-label="Constraints" />
                            <CharCount value={parts.constraints} />
                          </Field>
                          <Field label="Example of a good answer (optional, earns points)">
                            <textarea className={`${inputCls} min-h-20`} value={parts.example} placeholder="Paste a short example of the style you want" onChange={(e) => setPart('example', e.target.value)} aria-label="Example of a good answer" />
                            <CharCount value={parts.example} />
                          </Field>
                        </div>
                        <div className="mt-5 flex flex-wrap gap-2">
                          <Button variant="primary" onClick={saveVersion}>Save as version</Button>
                          <Button variant="ghost" onClick={() => { setParts(EMPTY_PARTS); showToast('Builder cleared. A blank prompt scores honestly low.'); }}>Clear all</Button>
                          <Button onClick={() => setSection('templates')}>Load a template</Button>
                        </div>
                      </Card>

                      <Card>
                        <h2 className="mb-2 text-lg font-bold">Live score</h2>
                        <ScorePanel result={result} verdict={verdictFor(result, target)} />
                        <div className="mt-4 grid grid-cols-3 gap-3">
                          <StatCard label="Score" value={result.total + ' / 100'} />
                          <StatCard label="Target" value={target} sub="Set in Settings" />
                          <StatCard label="Rules passing" value={result.rules.filter((r) => r.pass).length + ' / 6'} />
                        </div>
                      </Card>
                    </div>

                    <Card className="mt-4">
                      <h2 className="mb-3 text-lg font-bold">Assembled prompt</h2>
                      <pre tabIndex={0} aria-label="Assembled prompt preview" className="whitespace-pre-wrap rounded-xl bg-zinc-950 p-4 text-sm leading-relaxed text-zinc-100 ring-1 ring-zinc-800">{assembled}</pre>
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <Button variant="primary" onClick={() => void doCopy(assembled, 'Prompt')}>Copy prompt</Button>
                        <Button variant="ghost" onClick={() => { download('prompt.txt', assembled); showToast('Downloaded prompt.txt'); }}>Download .txt</Button>
                        <Button variant="ghost" onClick={() => {
                          download('prompt.json', JSON.stringify({
                            parts, prompt: assembled, score: result.total,
                            rules: result.rules.map((r) => ({ rule: r.label, pass: r.pass, points: r.earned + ' / ' + r.pts })),
                          }, null, 2), 'application/json');
                          showToast('Downloaded prompt.json');
                        }}>Export .json</Button>
                        <span className="text-sm text-zinc-400">{wordCount(assembled)} words, {assembled.length} characters, score {result.total} / 100</span>
                      </div>
                    </Card>
                  </div>
                )}

                {section === 'templates' && (
                  <div>
                    <h2 className="text-2xl font-extrabold">Templates library</h2>
                    <p className="mt-1 max-w-2xl text-sm leading-relaxed text-zinc-400">
                      Seeded demo templates. Search, filter by category, then load one into the builder and make it yours.
                    </p>
                    <div className="mt-4 max-w-md">
                      <Field label="Search templates">
                        <input type="search" className={inputCls} placeholder="Try support, sales, code" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search templates" />
                      </Field>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
                      {TEMPLATE_CATEGORIES.map((c) => (
                        <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)}
                          className={`min-h-11 rounded-full px-4 py-2 text-sm ring-1 transition ${category === c ? 'bg-amber-400 font-bold text-zinc-950 ring-amber-300' : 'text-zinc-200 ring-zinc-700 hover:bg-zinc-800'}`}>
                          {c}
                        </button>
                      ))}
                    </div>
                    <p className="mt-3 text-sm text-zinc-500" aria-live="polite">{shownTemplates.length} of {TEMPLATES.length} demo templates shown</p>
                    {shownTemplates.length === 0 ? (
                      <div className="mt-4">
                        <EmptyState
                          title="No templates match"
                          hint="Empty state (demo). Try a shorter search or pick All categories."
                          action={<Button onClick={() => { setQuery(''); setCategory('All'); }}>Reset filters</Button>}
                        />
                      </div>
                    ) : (
                      <motion.div layout className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        <AnimatePresence>
                          {shownTemplates.map((t) => <TemplateCard key={t.name} template={t} onLoad={loadTemplate} />)}
                        </AnimatePresence>
                      </motion.div>
                    )}
                  </div>
                )}

                {section === 'versions' && (
                  <div>
                    <h2 className="text-2xl font-extrabold">Version history</h2>
                    <p className="mt-1 max-w-2xl text-sm leading-relaxed text-zinc-400">
                      Save versions as you improve a prompt. Restore any version into the builder, and see a diff summary against the previous one. Versions live in this browser only.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button variant="primary" onClick={saveVersion}>Save current as version</Button>
                      <Button onClick={seedDemoVersions}>Load demo versions</Button>
                      <Button variant="danger" onClick={() => setConfirm('clearVersions')} disabled={versions.length === 0}>Delete all</Button>
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-3">
                      <StatCard label="Versions saved" value={versions.length} />
                      <StatCard label="Best score" value={versions.length ? bestVersionScore + ' / 100' : 'None yet'} />
                      <StatCard label="Latest score" value={versions.length ? versions[versions.length - 1].score + ' / 100' : 'None yet'} />
                    </div>
                    <Card className="mt-4">
                      {versions.length === 0 ? (
                        <EmptyState title="No versions saved yet" hint="Build a prompt, save it, improve it, save again. The diff summary shows what changed and how the score moved." />
                      ) : (
                        <ul className="grid gap-3" aria-label="Saved versions">
                          <AnimatePresence>
                            {versions.map((v) => (
                              <VersionCard
                                key={v.id}
                                version={v}
                                onRestore={(ver) => { setParts({ ...ver.parts }); setSection('builder'); showToast(ver.label + ' restored into the builder'); }}
                                onCopy={(ver) => void doCopy(ver.text, 'Version prompt')}
                                onDelete={(ver) => { setVersions((prev) => prev.filter((x) => x.id !== ver.id)); showToast('Version deleted'); }}
                              />
                            ))}
                          </AnimatePresence>
                        </ul>
                      )}
                    </Card>
                  </div>
                )}

                {section === 'compare' && (
                  <div>
                    <h2 className="text-2xl font-extrabold">A/B compare</h2>
                    <p className="mt-1 max-w-2xl text-sm leading-relaxed text-zinc-400">
                      Paste two prompt drafts. Both are scored with the same transparent rules, side by side, so the better draft wins on evidence, not vibes.
                    </p>
                    <div className="mt-4 grid gap-4 xl:grid-cols-2">
                      <CompareCard title="Prompt A" label="Draft A" value={draftA} onChange={setDraftA} result={scoreA} winner={scoreA.total > scoreB.total} onCopy={() => void doCopy(draftA, 'Prompt A')} />
                      <CompareCard title="Prompt B" label="Draft B" value={draftB} onChange={setDraftB} result={scoreB} winner={scoreB.total > scoreA.total} onCopy={() => void doCopy(draftB, 'Prompt B')} />
                    </div>
                    <div className="mt-4 rounded-2xl bg-amber-950/60 p-4 ring-1 ring-amber-700" aria-live="polite">
                      <p className="text-sm text-amber-100"><strong>Verdict:</strong> {compareVerdict(scoreA, scoreB)}</p>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button variant="ghost" onClick={() => { setDraftA(draftB); setDraftB(draftA); showToast('A and B swapped'); }}>Swap A and B</Button>
                      <Button onClick={loadWinner}>Load winner into builder fields</Button>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-zinc-500">
                      Free-text drafts are scored by detecting role, task, context, format, constraint and example signals in the text. The builder scores its structured fields with the same rule weights.
                    </p>
                  </div>
                )}

                {section === 'settings' && (
                  <div>
                    <h2 className="text-2xl font-extrabold">Settings</h2>
                    <p className="mt-1 text-sm text-zinc-400">Preferences for this demo, saved in this browser only.</p>
                    <div className="mt-4 grid gap-4 xl:grid-cols-2">
                      <Card>
                        <h3 className="mb-4 font-bold">Appearance</h3>
                        <div className="flex flex-wrap gap-5">
                          <label className="flex min-h-11 items-center gap-2 text-sm">
                            <input type="checkbox" className="h-5 w-5 accent-amber-400" checked={appearance.light}
                              onChange={(e) => setAppearance((p) => ({ ...p, light: e.target.checked }))} aria-label="Light mode" />
                            Light mode
                          </label>
                          <label className="flex min-h-11 items-center gap-2 text-sm">
                            <input type="checkbox" className="h-5 w-5 accent-amber-400" checked={appearance.reduce}
                              onChange={(e) => setAppearance((p) => ({ ...p, reduce: e.target.checked }))} aria-label="Reduce motion" />
                            Reduce motion
                          </label>
                        </div>
                        <div className="mt-4">
                          <Field label="Target score to aim for">
                            <select className={inputCls} value={target} aria-label="Target score to aim for"
                              onChange={(e) => { setTarget(Number(e.target.value)); showToast('Target score set to ' + e.target.value); }}>
                              <option value={60}>60, good enough draft</option>
                              <option value={75}>75, solid prompt</option>
                              <option value={90}>90, excellent prompt</option>
                            </select>
                            <span className="text-xs text-zinc-500">The builder verdict measures your score against this target.</span>
                          </Field>
                        </div>
                      </Card>

                      <Card>
                        <h3 className="mb-2 font-bold">Scoring rules, in the open</h3>
                        <ul className="divide-y divide-zinc-800" aria-label="Scoring rule weights">
                          {RULES.map((r) => (
                            <li key={r.id} className="flex items-start gap-3 py-2.5">
                              <Badge tone="green">{r.pts} pts</Badge>
                              <span className="text-sm">{r.label}<span className="mt-0.5 block text-xs leading-relaxed text-zinc-400">{r.tip}</span></span>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-2 text-xs text-zinc-500">These weights are the whole scoring system. There is no hidden model judging you.</p>
                      </Card>

                      <Card>
                        <h3 className="mb-2 font-bold">Your data</h3>
                        <p className="text-sm leading-relaxed text-zinc-400">Versions and settings are stored in localStorage on this device. Nothing is uploaded.</p>
                        <div className="mt-4 flex flex-wrap gap-2">
                          <Button variant="ghost" onClick={() => { download('prompt-versions.json', JSON.stringify(versions, null, 2), 'application/json'); showToast('Downloaded prompt-versions.json'); }}>Export versions JSON</Button>
                          <Button variant="danger" onClick={() => setConfirm('wipe')}>Erase saved data</Button>
                        </div>
                      </Card>

                      <Card>
                        <h3 className="mb-2 font-bold">Keyboard shortcuts</h3>
                        <p className="text-sm leading-relaxed text-zinc-400">
                          <span className="font-mono text-zinc-200">1 to 5</span> switch sections,{' '}
                          <span className="font-mono text-zinc-200">S</span> save version,{' '}
                          <span className="font-mono text-zinc-200">C</span> copy prompt.
                          Shortcuts pause while you type in a field.
                        </p>
                      </Card>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <AnimatePresence>
          {toast && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              role="status" aria-live="polite"
              className="fixed bottom-5 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-xl bg-amber-400 px-4 py-3 text-center text-sm font-semibold text-zinc-950 shadow-xl">
              {toast}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {confirm && (
            <Modal title={confirm === 'wipe' ? 'Erase saved data?' : 'Delete all versions?'} onClose={() => setConfirm(null)}>
              <p className="text-sm leading-relaxed text-zinc-300">
                {confirm === 'wipe'
                  ? 'This erases saved versions and settings from this browser. The builder text on screen stays.'
                  : 'This deletes every saved version in this browser. This cannot be undone.'}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button variant="danger" onClick={() => {
                  setVersions([]);
                  if (confirm === 'wipe') { setTarget(75); setAppearance({ light: false, reduce: false }); }
                  setConfirm(null);
                  showToast(confirm === 'wipe' ? 'Saved versions and settings erased from this browser' : 'All versions deleted');
                }}>
                  {confirm === 'wipe' ? 'Erase saved data' : 'Delete all versions'}
                </Button>
                <Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
              </div>
            </Modal>
          )}
        </AnimatePresence>
      </PageShell>
    </MotionConfig>
  );
}
