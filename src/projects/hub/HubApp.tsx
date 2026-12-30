'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { PROJECTS } from '@/lib/projects';
import { Badge, DemoBadge, EmptyState, PageShell, inputCls } from '@/components/shared/ui';

const CATEGORIES = ['All', ...PROJECTS.map((p) => p.category)];

export default function HubApp() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const shown = useMemo(() => PROJECTS.filter((p) =>
    (category === 'All' || p.category === category) &&
    (p.title + p.category + p.blurb + p.features.join(' ')).toLowerCase().includes(query.toLowerCase())), [query, category]);

  return (
    <PageShell wide>
      <motion.header initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="py-8 text-center sm:py-12">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-red-400">Suryansh Thakur - Portfolio Proof</p>
        <h1 className="mx-auto mt-3 max-w-3xl text-4xl font-extrabold leading-tight sm:text-6xl">
          Seven projects. Seven roles. <span className="text-red-500">Zero invented claims.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
          One flagship build per role family, rebuilt in Next.js, React, TypeScript and Tailwind.
          Every demo is fully interactive, sample data is labelled on screen, and the logic is real.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2" aria-label="Verifiable facts">
          <Badge tone="blue">7 projects</Badge><Badge tone="violet">Next.js static export</Badge>
          <Badge tone="green">TypeScript strict</Badge><Badge tone="amber">Tests included</Badge><DemoBadge label="DEMO DATA LABELLED" />
        </div>
      </motion.header>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input aria-label="Search projects" placeholder="Search projects, features, roles" value={query}
          onChange={(e) => setQuery(e.target.value)} className={`${inputCls} sm:max-w-sm`} />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          {CATEGORIES.map((c) => (
            <button key={c} type="button" onClick={() => setCategory(c)} aria-pressed={category === c}
              className={`min-h-11 rounded-full px-4 py-2 text-sm ring-1 transition ${category === c ? 'bg-red-600 text-white ring-red-500' : 'text-zinc-300 ring-zinc-700 hover:bg-zinc-800'}`}>{c}</button>
          ))}
        </div>
        <p className="text-sm text-zinc-500" aria-live="polite">{shown.length} of 7 shown</p>
      </div>

      {shown.length === 0 ? (
        <EmptyState title="No project matches that search" hint="Try a role name like SOC, Game or Frontend." />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((p, i) => (
            <motion.article key={p.slug} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
              className={`flex flex-col rounded-3xl bg-[#12121c] p-6 ring-1 ring-[#26263a] ${p.featured ? 'md:col-span-2 xl:col-span-3' : ''}`}>
              <div className="flex items-center justify-between gap-3">
                <p className={`text-xs font-bold uppercase tracking-[0.2em] ${p.accent.split(' ')[0]}`}>{p.category}</p>
                <DemoBadge />
              </div>
              <h2 className="mt-2 text-2xl font-extrabold">{p.title}</h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-zinc-400">{p.blurb}</p>
              <ul className="mt-4 flex flex-wrap gap-2" aria-label="Feature highlights">
                {p.features.map((f) => <li key={f}><Badge>{f}</Badge></li>)}
              </ul>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-zinc-500">{p.tech.join(' - ')}</p>
                <Link href={`/${p.slug}/`} className="inline-flex min-h-11 items-center rounded-xl bg-red-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-red-500">
                  Open live demo
                </Link>
              </div>
            </motion.article>
          ))}
        </div>
      )}

      <section className="mt-10 grid gap-5 md:grid-cols-2">
        <div className="rounded-3xl bg-[#12121c] p-6 ring-1 ring-[#26263a]">
          <h2 className="text-lg font-bold">How to run</h2>
          <pre className="mt-3 overflow-x-auto rounded-xl bg-zinc-950 p-4 text-xs leading-relaxed text-zinc-300">{`npm install
npm run dev     # local development
npm test        # unit and component tests
npm run build   # static export into out/`}</pre>
        </div>
        <div className="rounded-3xl bg-[#12121c] p-6 ring-1 ring-[#26263a]">
          <h2 className="text-lg font-bold">Honesty note</h2>
          <p className="mt-3 text-sm leading-relaxed text-zinc-400">
            These are portfolio demos. Sample and synthetic data is labelled on screen and in exports.
            There are no invented users, revenue figures, deployed backends, live SIEM feeds or running AI models.
            What is real is the logic: parsers, rules, charts, streaks, physics, scoring and persistence all run in your browser.
          </p>
        </div>
      </section>
      <footer className="py-8 text-center text-xs text-zinc-500">Built by Suryansh Thakur, December 2026. Plain HTML originals kept in plain-html-backup.</footer>
    </PageShell>
  );
}
