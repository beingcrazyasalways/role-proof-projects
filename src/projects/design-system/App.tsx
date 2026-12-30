'use client';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Modal, PageShell, ProjectHeader } from '@/components/shared/ui';
import { copyText, download, useLocalStorage } from '@/lib/hooks';
import {
  COMPONENT_FAMILIES,
  DEFAULT_PREFS,
  DEFAULT_TOKENS,
  DEMO_PROJECTS,
  PRESETS,
  SECTIONS,
  SURPRISE_ACCENTS,
  type Prefs,
  type SectionId,
  type Tokens,
} from './data';
import {
  auditChecks,
  bestOnColor,
  contrastRatio,
  effectivePalette,
  filterProjects,
  tokensToCss,
  tokensToJson,
  validateBusinessName,
  type TargetStats,
} from './logic';
import {
  ArrowTabs,
  AuditPanel,
  ColorTokenRow,
  DsToast,
  EmptyPattern,
  FamilyCard,
  SliderTokenRow,
  Swatch,
  SwitchToggle,
  TokenAlert,
  TokenBadge,
  TokenButton,
  TokenField,
  TokenModal,
  dsCard,
  dsHint,
  dsMuted,
  dsSmall,
  tokenInputCls,
} from './components';

export default function App() {
  const [tokens, setTokens] = useLocalStorage<Tokens>('dsl-tokens', DEFAULT_TOKENS);
  const [prefs, setPrefs] = useLocalStorage<Prefs>('dsl-prefs', DEFAULT_PREFS);
  const [section, setSection] = useState<SectionId>('overview');
  const [toast, setToast] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [demoTab, setDemoTab] = useState('t1');
  const [exportFormat, setExportFormat] = useState<'css' | 'json'>('css');
  const [tableQuery, setTableQuery] = useState('');
  const [formName, setFormName] = useState('');
  const [formType, setFormType] = useState('Cafe');
  const [formNote, setFormNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formOk, setFormOk] = useState(false);
  const [targets, setTargets] = useState<TargetStats | null>(null);

  const previewRef = useRef<HTMLDivElement>(null);
  const modalTriggerRef = useRef<HTMLButtonElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const palette = useMemo(() => effectivePalette(tokens, prefs), [tokens, prefs]);
  const checks = useMemo(() => auditChecks(tokens, prefs, targets), [tokens, prefs, targets]);
  const bodyContrast = contrastRatio(palette.ink, palette.bg);
  const exportText = exportFormat === 'css' ? tokensToCss(tokens) : tokensToJson(tokens);
  const tableRows = filterProjects(DEMO_PROJECTS, tableQuery);

  /* Live tokens: CSS variables on the preview container only. */
  const previewStyle = {
    '--ds-bg': palette.bg,
    '--ds-surface': palette.surface,
    '--ds-ink': palette.ink,
    '--ds-muted': palette.muted,
    '--ds-accent': palette.accent,
    '--ds-accent-ink': palette.accentInk,
    '--ds-success': palette.success,
    '--ds-warn': palette.warn,
    '--ds-line': palette.line,
    '--ds-radius': `${tokens.radius}px`,
    '--ds-space': `${tokens.space}px`,
    '--ds-font': `${tokens.font}px`,
    fontSize: `${tokens.font}px`,
  } as CSSProperties;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  /* Respect the operating system reduced-motion preference on first visit. */
  useEffect(() => {
    try {
      if (
        !window.localStorage.getItem('dsl-prefs') &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        setPrefs((prev) => ({ ...prev, reduceMotion: true }));
      }
    } catch {
      /* blocked storage: keep defaults */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Measure real touch targets inside the preview for the audit. */
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const root = previewRef.current;
      if (!root) return;
      const els = root.querySelectorAll<HTMLElement>(
        'button, select, textarea, input:not([type="checkbox"]), [data-touch-target]',
      );
      let total = 0;
      let small = 0;
      els.forEach((el) => {
        if (el.getClientRects().length === 0) return;
        total += 1;
        if (el.getBoundingClientRect().height < 43.5) small += 1;
      });
      setTargets((prev) =>
        prev && prev.total === total && prev.small === small ? prev : { total, small },
      );
    });
    return () => cancelAnimationFrame(raf);
  }, [section, tokens, prefs, modalOpen, tableQuery, demoTab, exportFormat, formError, formOk]);

  const showSection = (id: SectionId) => {
    setSection(id);
    previewRef.current?.scrollIntoView({
      behavior: prefs.reduceMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  /* Keyboard shortcuts: 1 to 5, D dark, R reduce motion, ? shortcut list.
     They pause while typing in a field. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey || modalOpen || shortcutsOpen) return;
      if (e.key >= '1' && e.key <= '5') {
        showSection(SECTIONS[Number(e.key) - 1].id);
      } else if (e.key.toLowerCase() === 'd') {
        setPrefs((prev) => ({ ...prev, dark: !prev.dark }));
        setToast(prefs.dark ? 'Dark mode off' : 'Dark mode on');
      } else if (e.key.toLowerCase() === 'r') {
        setPrefs((prev) => ({ ...prev, reduceMotion: !prev.reduceMotion }));
        setToast(prefs.reduceMotion ? 'Reduced motion off' : 'Reduced motion on');
      } else if (e.key === '?') {
        setShortcutsOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs, modalOpen, shortcutsOpen]);

  useEffect(() => {
    if (!shortcutsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShortcutsOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [shortcutsOpen]);

  const closeModal = () => {
    setModalOpen(false);
    modalTriggerRef.current?.focus();
  };

  const copyExport = async () => {
    const ok = await copyText(exportText);
    setToast(
      ok
        ? `Copied ${exportFormat === 'css' ? 'CSS' : 'JSON'} tokens`
        : 'Copy blocked by the browser. Select the text and copy manually.',
    );
  };

  const downloadExport = () => {
    const filename = exportFormat === 'css' ? 'tokens.css' : 'tokens.json';
    download(filename, exportText, 'text/plain');
    setToast(`Downloaded ${filename}`);
  };

  const submitForm = (e: FormEvent) => {
    e.preventDefault();
    const error = validateBusinessName(formName);
    setFormError(error);
    setFormOk(!error);
    if (error) {
      nameInputRef.current?.focus();
      setToast('One field needs attention');
    } else {
      setToast('Enquiry ready (demo, nothing sent)');
    }
  };

  const h2Cls = 'mt-3 font-serif text-[2em] font-medium leading-tight sm:text-[2.4em]';
  const ledeCls = `mt-2 max-w-[68ch] leading-relaxed ${dsMuted}`;

  return (
    <PageShell wide>
      <ProjectHeader
        kicker="UI / UX demo"
        title="Design System Lab"
        blurb="Live design tokens, nine component families, presets, and an accessibility audit with real WCAG contrast ratios that fail honestly when colours are too pale."
        badge="STATIC DEMO"
      />

      <a
        href="#ds-main"
        className="sr-only focus:not-sr-only focus:mb-3 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-xl focus:bg-zinc-100 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-zinc-950"
      >
        Skip to content
      </a>
      <div
        ref={previewRef}
        style={previewStyle}
        className={`grid scroll-mt-4 overflow-hidden rounded-3xl bg-[var(--ds-bg)] leading-[1.55] text-[var(--ds-ink)] ring-1 ring-zinc-700 transition-colors lg:grid-cols-[248px_1fr] [&_:focus-visible]:[outline:3px_solid_var(--ds-accent)] [&_:focus-visible]:[outline-offset:3px] ${
          prefs.reduceMotion ? '[&_*]:[animation:none_!important] [&_*]:[transition:none_!important]' : ''
        }`}
      >
        <aside className={`flex flex-col gap-4 p-5 text-[#f4f0e8] ${prefs.dark ? 'bg-[#0b0c10]' : 'bg-[#17181d]'}`}>
          <div>
            <p className="text-[0.7em] uppercase tracking-[0.16em] opacity-75">UI / UX demo</p>
            <p className="mt-1 font-serif text-[1.7em] leading-[1.1]">
              Design
              <br />
              System <span className="text-[#ff7a6b]">Lab</span>
            </p>
          </div>
          <nav aria-label="Sections" className="grid grid-cols-2 gap-1.5 sm:grid-cols-5 lg:grid-cols-1">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-current={section === s.id ? 'page' : undefined}
                onClick={() => showSection(s.id)}
                className={`flex min-h-11 items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left transition hover:bg-white/10 ${
                  section === s.id ? 'bg-[#f4f0e8] font-bold text-[#17181d]' : ''
                }`}
              >
                {s.label}
                <kbd aria-hidden="true" className="hidden rounded border border-current px-1.5 text-[0.7em] opacity-60 lg:inline">
                  {s.key}
                </kbd>
              </button>
            ))}
          </nav>
          <p className="mt-auto hidden text-[0.85em] leading-relaxed opacity-80 lg:block">
            One token set drives every screen. Change a token once and the whole product follows.
            <br />
            <br />
            Keys: <b>1 to 5</b> sections, <b>D</b> dark, <b>R</b> reduce motion, <b>?</b> shortcuts.
          </p>
        </aside>

        <main id="ds-main" tabIndex={-1} className="min-w-0 p-[clamp(16px,4vw,40px)] outline-none">
          <div className="flex flex-wrap gap-2" aria-label="Demo honesty labels">
            <span className="inline-flex items-center rounded-full border border-[var(--ds-accent)] bg-[var(--ds-surface)] px-3 py-1 text-[0.78em] font-bold uppercase tracking-wider text-[var(--ds-accent)]">
              Static demo
            </span>
            <span className="inline-flex items-center rounded-full border border-[var(--ds-line)] bg-[var(--ds-surface)] px-3 py-1 text-[0.78em]">
              Seeded sample data, labelled demo
            </span>
            <span className="inline-flex items-center rounded-full border border-[var(--ds-line)] bg-[var(--ds-surface)] px-3 py-1 text-[0.78em]">
              No backend, nothing leaves this page
            </span>
          </div>

          {section === 'overview' && (
            <section aria-label="Overview">
              <h1 className="mt-4 font-serif text-[2.6em] font-medium leading-[1.02] sm:text-[3.4em]">
                One system.
                <br />
                Every screen obeys.
              </h1>
              <p className={ledeCls}>
                A working miniature of a production design system. Tokens define colour, radius,
                spacing and type once. Components consume them. The accessibility audit reads the
                same values and reports computed results, not claims.
              </p>
              <div className="my-4 flex flex-wrap gap-2.5">
                <TokenButton variant="primary" onClick={() => showSection('tokens')}>
                  Tune the tokens
                </TokenButton>
                <TokenButton onClick={() => showSection('components')}>Browse components</TokenButton>
                <TokenButton variant="ghost" onClick={() => showSection('access')}>
                  Run the audit
                </TokenButton>
              </div>
              <div className="grid gap-3.5 sm:grid-cols-3">
                <div className={dsCard}>
                  <p className="font-serif text-[2.5em] leading-none">9</p>
                  <p className={`${dsSmall} mt-2`}>
                    Component families in the gallery: {COMPONENT_FAMILIES.join(', ').toLowerCase()}.
                  </p>
                </div>
                <div className={dsCard}>
                  <p className="font-serif text-[2.5em] leading-none">7</p>
                  <p className={`${dsSmall} mt-2`}>
                    Live tokens you can change. Every component on this page updates in the same
                    frame.
                  </p>
                </div>
                <div className={dsCard}>
                  <p className="font-serif text-[2.5em] leading-none">{bodyContrast.toFixed(1)} : 1</p>
                  <p className={`${dsSmall} mt-2`}>
                    Current body text contrast, computed live from the active colours. WCAG AA needs
                    4.5 to 1.
                  </p>
                </div>
              </div>
              <div className={`${dsCard} mt-3.5`}>
                <h3 className="mb-2 font-bold">Judge this demo in 30 seconds</h3>
                <p className={dsSmall}>
                  1. Open Tokens and drag the radius slider. Cards, buttons, inputs and the modal
                  reshape together.
                  <br />
                  2. Pick a pale accent colour, then open Accessibility. The audit fails that pair
                  honestly and shows the ratio.
                  <br />
                  3. Open Export and copy the CSS. That is the real file a developer pastes into a
                  product.
                </p>
              </div>
              <div className={`${dsCard} mt-3.5`}>
                <h3 className="mb-2 font-bold">Type scale</h3>
                <p className="font-serif text-[2.1em] leading-tight">Display heading</p>
                <p className="text-[1.3em] font-bold">Section heading</p>
                <p className={dsSmall}>
                  Body text explains one thing at a time. Small text supports, it never carries the
                  main action. Base size is a token, try the slider in Tokens.
                </p>
              </div>
            </section>
          )}

          {section === 'components' && (
            <section aria-label="Component gallery">
              <h2 className={h2Cls}>Component gallery</h2>
              <p className={ledeCls}>
                Every component is built only from the tokens. Sample content is seeded demo data.
              </p>
              <div className="mt-4 grid gap-3.5 lg:grid-cols-2">
                <FamilyCard title="Buttons" family="Family 1 of 9">
                  <div className="flex flex-wrap gap-2.5">
                    <TokenButton variant="primary" onClick={() => setToast('Primary action clicked (demo)')}>
                      Primary
                    </TokenButton>
                    <TokenButton onClick={() => setToast('Secondary action clicked (demo)')}>
                      Secondary
                    </TokenButton>
                    <TokenButton variant="soft" onClick={() => setToast('Soft action clicked (demo)')}>
                      Soft
                    </TokenButton>
                    <TokenButton variant="danger" onClick={() => setToast('Danger action clicked (demo)')}>
                      Delete
                    </TokenButton>
                    <TokenButton disabled>Disabled</TokenButton>
                  </div>
                  <p className={`${dsHint} mt-3`}>
                    All targets are at least 44px tall. Press Tab to see the focus ring.
                  </p>
                </FamilyCard>

                <FamilyCard title="Card with actions" family="Family 2 of 9">
                  <TokenBadge tone="ok">Demo project</TokenBadge>
                  <p className="mb-1 mt-2.5 font-bold">Cafe ordering page</p>
                  <p className={dsSmall}>
                    Menu, table QR ordering and WhatsApp checkout. Sample content only.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    <TokenButton variant="primary" onClick={() => setToast('Opened demo project')}>
                      Open
                    </TokenButton>
                    <TokenButton variant="ghost" onClick={() => showSection('tokens')}>
                      Restyle this card
                    </TokenButton>
                  </div>
                </FamilyCard>

                <FamilyCard title="Inputs" family="Family 3 of 9">
                  <TokenField label="Search (demo)" htmlFor="ds-input-search">
                    <input
                      id="ds-input-search"
                      type="search"
                      placeholder="Try typing here (demo)"
                      className={tokenInputCls}
                    />
                  </TokenField>
                  <TokenField label="Plan (demo)" htmlFor="ds-input-plan">
                    <select id="ds-input-plan" className={tokenInputCls} defaultValue="Complete package">
                      <option>Tech</option>
                      <option>Growth</option>
                      <option>Complete package</option>
                    </select>
                  </TokenField>
                  <SwitchToggle
                    label="High contrast text (demo)"
                    checked={prefs.highContrast}
                    onChange={(v) => setPrefs((prev) => ({ ...prev, highContrast: v }))}
                  />
                  <p className={`${dsHint} mt-3`}>
                    That switch is wired live to high contrast text, so flipping it changes this page.
                  </p>
                </FamilyCard>

                <FamilyCard title="Badges and status" family="Family 4 of 9">
                  <div className="flex flex-wrap gap-2">
                    <TokenBadge tone="ok">Live</TokenBadge>
                    <TokenBadge tone="warn">Needs review</TokenBadge>
                    <TokenBadge tone="hot">Urgent</TokenBadge>
                    <TokenBadge>Draft</TokenBadge>
                    <TokenBadge>Demo data</TokenBadge>
                  </div>
                  <p className={`${dsHint} mt-3`}>
                    Status is never colour alone. Each badge carries its meaning in words.
                  </p>
                </FamilyCard>

                <FamilyCard title="Alerts" family="Family 5 of 9">
                  <div className="grid gap-2.5">
                    <TokenAlert tone="ok" title="Saved.">
                      Changes stored on this device (demo).
                    </TokenAlert>
                    <TokenAlert tone="warn" title="Check this.">
                      Two fields look incomplete (demo).
                    </TokenAlert>
                    <TokenAlert tone="info" title="Heads up.">
                      A new token version is ready to export (demo).
                    </TokenAlert>
                  </div>
                </FamilyCard>

                <FamilyCard title="Modal" family="Family 6 of 9">
                  <p className={dsSmall}>
                    A real modal: focus lands inside, Esc closes it, the overlay click closes it,
                    and focus returns to the button that opened it. Its corners follow the radius
                    token.
                  </p>
                  <div className="mt-3">
                    <TokenButton
                      ref={modalTriggerRef}
                      variant="primary"
                      onClick={() => setModalOpen(true)}
                    >
                      Preview modal
                    </TokenButton>
                  </div>
                </FamilyCard>
              </div>

              <FamilyCard title="Tabs" family="Family 7 of 9" className="mt-3.5">
                <ArrowTabs
                  idPrefix="demo"
                  ariaLabel="Demo tabs"
                  active={demoTab}
                  onChange={setDemoTab}
                  tabs={[
                    { id: 't1', label: 'Overview' },
                    { id: 't2', label: 'Activity' },
                    { id: 't3', label: 'Settings' },
                  ]}
                />
                <div role="tabpanel" id="demo-panel-t1" aria-labelledby="demo-tab-t1" hidden={demoTab !== 't1'}>
                  <p className={dsSmall}>
                    Overview tab (demo). Arrow keys move between tabs, as a real tablist should.
                  </p>
                </div>
                <div role="tabpanel" id="demo-panel-t2" aria-labelledby="demo-tab-t2" hidden={demoTab !== 't2'}>
                  <p className={dsSmall}>Activity tab (demo). Sample events would list here.</p>
                </div>
                <div role="tabpanel" id="demo-panel-t3" aria-labelledby="demo-tab-t3" hidden={demoTab !== 't3'}>
                  <p className={dsSmall}>Settings tab (demo). Toggles live in Accessibility.</p>
                </div>
              </FamilyCard>

              <div className="mt-3.5 grid gap-3.5 lg:grid-cols-2">
                <FamilyCard title="Table (demo data)" family="Family 8 of 9">
                  <TokenField label="Filter rows" htmlFor="ds-table-search">
                    <input
                      id="ds-table-search"
                      type="search"
                      value={tableQuery}
                      onChange={(e) => setTableQuery(e.target.value)}
                      placeholder="Type to filter, try cafe"
                      className={tokenInputCls}
                    />
                  </TokenField>
                  {tableRows.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[420px] border-collapse text-[0.94em]">
                        <thead>
                          <tr>
                            {['Project', 'Type', 'Status'].map((h) => (
                              <th
                                key={h}
                                scope="col"
                                className={`border-b border-[var(--ds-line)] px-2.5 py-2.5 text-left text-[0.75em] uppercase tracking-wider ${dsMuted}`}
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {tableRows.map((row) => (
                            <tr key={row.name}>
                              <td className="border-b border-[var(--ds-line)] px-2.5 py-2.5 font-bold">
                                {row.name}
                              </td>
                              <td className="border-b border-[var(--ds-line)] px-2.5 py-2.5">{row.type}</td>
                              <td className="border-b border-[var(--ds-line)] px-2.5 py-2.5">
                                <TokenBadge tone={row.status === 'Live' ? 'ok' : row.status === 'Draft' ? 'plain' : 'warn'}>
                                  {row.status}
                                </TokenBadge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <EmptyPattern
                      title="Nothing matches"
                      action={<TokenButton onClick={() => setTableQuery('')}>Clear filter</TokenButton>}
                    >
                      Empty state (demo). Clear the filter to see all rows.
                    </EmptyPattern>
                  )}
                </FamilyCard>

                <FamilyCard title="Form with validation" family="Family 9 of 9">
                  <form onSubmit={submitForm} noValidate>
                    <TokenField
                      label="Business name"
                      htmlFor="ds-form-name"
                      hint="Required. Try submitting empty."
                      error={formError}
                    >
                      <input
                        id="ds-form-name"
                        ref={nameInputRef}
                        value={formName}
                        onChange={(e) => setFormName(e.target.value)}
                        aria-invalid={formError ? true : undefined}
                        autoComplete="organization"
                        placeholder="Example: Sunrise Cafe (demo)"
                        className={tokenInputCls}
                      />
                    </TokenField>
                    <TokenField label="Business type" htmlFor="ds-form-type">
                      <select
                        id="ds-form-type"
                        value={formType}
                        onChange={(e) => setFormType(e.target.value)}
                        className={tokenInputCls}
                      >
                        <option>Cafe</option>
                        <option>Clothing store</option>
                        <option>Clinic</option>
                        <option>Other</option>
                      </select>
                    </TokenField>
                    <TokenField label="What do you need?" htmlFor="ds-form-note">
                      <textarea
                        id="ds-form-note"
                        value={formNote}
                        onChange={(e) => setFormNote(e.target.value)}
                        placeholder="A website with online ordering (demo)"
                        className={`${tokenInputCls} min-h-[86px] resize-y`}
                      />
                    </TokenField>
                    <TokenButton variant="primary" type="submit">
                      Send enquiry (demo)
                    </TokenButton>
                    {formOk ? (
                      <p className={`${dsHint} mt-3`} role="status">
                        Thanks. In this static demo nothing was sent or stored on a server.
                      </p>
                    ) : null}
                  </form>
                </FamilyCard>
              </div>

              <div className="mt-3.5">
                <EmptyPattern
                  title="No notifications yet"
                  action={
                    <TokenButton variant="primary" onClick={() => setToast('Demo: first notification created')}>
                      Create a demo notification
                    </TokenButton>
                  }
                >
                  The empty state pattern: say what is missing, and offer the next step.
                </EmptyPattern>
              </div>
            </section>
          )}

          {section === 'tokens' && (
            <section aria-label="Design tokens">
              <h2 className={h2Cls}>Design tokens</h2>
              <p className={ledeCls}>
                Move any control and the entire lab, including this panel, updates instantly. One
                source of truth is the whole point.
              </p>
              <div className="mt-4 grid gap-3.5 lg:grid-cols-2">
                <div className={dsCard}>
                  <h3 className="mb-1 font-bold">Colour</h3>
                  <ColorTokenRow
                    label="Accent"
                    value={tokens.accent}
                    onChange={(v) => setTokens((t) => ({ ...t, accent: v }))}
                  />
                  <ColorTokenRow
                    label="Background"
                    value={tokens.bg}
                    onChange={(v) => setTokens((t) => ({ ...t, bg: v }))}
                  />
                  <ColorTokenRow
                    label="Surface"
                    value={tokens.surface}
                    onChange={(v) => setTokens((t) => ({ ...t, surface: v }))}
                  />
                  {prefs.dark ? (
                    <p className={`${dsHint} py-2`}>
                      Dark mode is on, so background, surface and ink below apply when you switch
                      back to light. Accent applies in both.
                    </p>
                  ) : null}
                  <ColorTokenRow
                    label="Text ink"
                    value={tokens.ink}
                    onChange={(v) => setTokens((t) => ({ ...t, ink: v }))}
                  />
                </div>
                <div className={dsCard}>
                  <h3 className="mb-1 font-bold">Shape, space and type</h3>
                  <SliderTokenRow
                    label="Corner radius"
                    value={tokens.radius}
                    display={`${tokens.radius}px`}
                    min={0}
                    max={32}
                    onChange={(v) => setTokens((t) => ({ ...t, radius: v }))}
                  />
                  <SliderTokenRow
                    label="Card spacing"
                    value={tokens.space}
                    display={`${tokens.space}px`}
                    min={8}
                    max={36}
                    onChange={(v) => setTokens((t) => ({ ...t, space: v }))}
                  />
                  <SliderTokenRow
                    label="Base text size"
                    value={tokens.font}
                    display={`${tokens.font}px`}
                    min={14}
                    max={20}
                    onChange={(v) => setTokens((t) => ({ ...t, font: v }))}
                  />
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    <TokenButton
                      onClick={() => {
                        setTokens(DEFAULT_TOKENS);
                        setToast('Tokens reset to defaults');
                      }}
                    >
                      Reset defaults
                    </TokenButton>
                    <TokenButton
                      variant="soft"
                      onClick={() => {
                        const accent =
                          SURPRISE_ACCENTS[Math.floor(Math.random() * SURPRISE_ACCENTS.length)];
                        setTokens((t) => ({ ...t, accent }));
                        setToast(`Accent set to ${accent.toUpperCase()}`);
                      }}
                    >
                      Surprise accent
                    </TokenButton>
                  </div>
                  <p className={`${dsHint} mt-3`}>
                    Your token choices are saved in this browser only, so a refresh keeps them.
                  </p>
                </div>
              </div>

              <div className={`${dsCard} mt-3.5`}>
                <h3 className="mb-3 font-bold">Live swatches</h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {(
                    [
                      ['Accent', tokens.accent],
                      ['Background', tokens.bg],
                      ['Surface', tokens.surface],
                      ['Ink', tokens.ink],
                    ] as [string, string][]
                  ).map(([name, color]) => (
                    <Swatch key={name} name={name} color={color} textColor={bestOnColor(color)} />
                  ))}
                </div>
                <p className={`${dsHint} mt-3`}>
                  Text colour on each swatch is chosen automatically for readability.
                </p>
              </div>

              <div className={`${dsCard} mt-3.5`}>
                <h3 className="mb-3 font-bold">Presets</h3>
                <div className="flex flex-wrap gap-2.5">
                  {PRESETS.map((preset) => (
                    <TokenButton
                      key={preset.name}
                      aria-pressed={JSON.stringify(tokens) === JSON.stringify(preset.tokens)}
                      onClick={() => {
                        setTokens(preset.tokens);
                        setToast(`Preset applied: ${preset.name}`);
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="inline-block h-3.5 w-3.5 rounded-full"
                        style={{ background: preset.tokens.accent }}
                      />
                      {preset.name}
                    </TokenButton>
                  ))}
                </div>
                <p className={`${dsHint} mt-3`}>
                  A preset is just a token set. A brand change becomes a preset swap, not a redesign
                  of every screen.
                </p>
              </div>
            </section>
          )}

          {section === 'access' && (
            <section aria-label="Accessibility audit">
              <h2 className={h2Cls}>Accessibility audit</h2>
              <p className={ledeCls}>
                Computed live from the current tokens and this page itself. Choose a pale colour in
                Tokens and watch a check fail honestly.
              </p>
              <div className="my-4 flex flex-wrap gap-2.5">
                <SwitchToggle
                  label="Dark mode"
                  checked={prefs.dark}
                  onChange={(v) => setPrefs((prev) => ({ ...prev, dark: v }))}
                />
                <SwitchToggle
                  label="High contrast text"
                  checked={prefs.highContrast}
                  onChange={(v) => setPrefs((prev) => ({ ...prev, highContrast: v }))}
                />
                <SwitchToggle
                  label="Reduce motion"
                  checked={prefs.reduceMotion}
                  onChange={(v) => setPrefs((prev) => ({ ...prev, reduceMotion: v }))}
                />
                <label
                  data-touch-target
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--ds-line)] bg-[var(--ds-surface)] px-4 py-2 font-medium"
                >
                  Text size
                  <input
                    type="range"
                    min={14}
                    max={20}
                    step={1}
                    value={tokens.font}
                    onChange={(e) => setTokens((t) => ({ ...t, font: Number(e.target.value) }))}
                    aria-label="Text size"
                    className="min-h-11 w-28 accent-[var(--ds-accent)]"
                  />
                  <span className="font-mono text-[0.85em]">{tokens.font}px</span>
                </label>
              </div>
              <AuditPanel checks={checks} />
            </section>
          )}

          {section === 'export' && (
            <section aria-label="Export tokens">
              <h2 className={h2Cls}>Export tokens</h2>
              <p className={ledeCls}>
                The real deliverable of a design system. Copy or download the current token set as
                CSS variables or JSON.
              </p>
              <div className="mt-4">
                <ArrowTabs
                  idPrefix="export"
                  ariaLabel="Export format"
                  active={exportFormat}
                  onChange={(id) => setExportFormat(id === 'json' ? 'json' : 'css')}
                  tabs={[
                    { id: 'css', label: 'CSS variables' },
                    { id: 'json', label: 'JSON' },
                  ]}
                />
                {(['css', 'json'] as const).map((format) => (
                  <div
                    key={format}
                    role="tabpanel"
                    id={`export-panel-${format}`}
                    aria-labelledby={`export-tab-${format}`}
                    hidden={exportFormat !== format}
                  >
                    <pre
                      tabIndex={0}
                      aria-label={`${format === 'css' ? 'CSS variables' : 'JSON'} token export`}
                      className="max-h-[360px] overflow-auto rounded-[var(--ds-radius)] bg-[#17181d] p-[var(--ds-space)] font-mono text-[13px] leading-relaxed text-[#f4f0e8]"
                    >
                      {format === 'css' ? tokensToCss(tokens) : tokensToJson(tokens)}
                    </pre>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <TokenButton variant="primary" onClick={copyExport}>
                  Copy
                </TokenButton>
                <TokenButton onClick={downloadExport}>Download file</TokenButton>
                <span className={dsSmall}>
                  Downloads as {exportFormat === 'css' ? 'tokens.css' : 'tokens.json'}
                </span>
              </div>
              <div className={`${dsCard} mt-4`}>
                <h3 className="mb-2 font-bold">Keyboard shortcuts</h3>
                <p className={dsSmall}>
                  <span className="font-mono">1 to 5</span> switch sections &nbsp;{' '}
                  <span className="font-mono">D</span> dark mode &nbsp;{' '}
                  <span className="font-mono">R</span> reduce motion &nbsp;{' '}
                  <span className="font-mono">?</span> this list &nbsp;{' '}
                  <span className="font-mono">Esc</span> close modal. Shortcuts pause while you type
                  in a field.
                </p>
              </div>
            </section>
          )}
        </main>

        {modalOpen && (
          <TokenModal titleId="ds-modal-title" onClose={closeModal}>
            <TokenBadge>Demo modal</TokenBadge>
            <h2 id="ds-modal-title" className="mt-2.5 font-serif text-[1.8em] font-medium leading-tight">
              Preview before you commit
            </h2>
            <p className={`${dsSmall} mt-2`}>
              Modals trap focus, close on Esc, and return focus to the button that opened them.
              This one is token styled, so its corners and colours follow your current tokens.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <TokenButton
                variant="primary"
                onClick={() => {
                  closeModal();
                  setToast('Modal confirmed (demo)');
                }}
              >
                Looks good
              </TokenButton>
              <TokenButton variant="ghost" onClick={closeModal}>
                Close
              </TokenButton>
            </div>
          </TokenModal>
        )}
      </div>

      {shortcutsOpen && (
        <Modal title="Keyboard shortcuts" onClose={() => setShortcutsOpen(false)}>
          <ul className="grid gap-2 text-sm leading-relaxed text-zinc-300">
            <li><b className="text-zinc-100">1 to 5</b> switch sections</li>
            <li><b className="text-zinc-100">D</b> dark mode</li>
            <li><b className="text-zinc-100">R</b> reduce motion</li>
            <li><b className="text-zinc-100">?</b> this shortcut list</li>
            <li><b className="text-zinc-100">Esc</b> close modal</li>
          </ul>
          <p className="mt-3 text-sm text-zinc-400">
            Shortcuts pause while you type in a field.
          </p>
        </Modal>
      )}

      <DsToast message={toast} />
    </PageShell>
  );
}
