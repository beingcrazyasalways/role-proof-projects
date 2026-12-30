'use client';

import type { PointerEventHandler, ReactNode } from 'react';
import {
  Badge,
  Button,
  Card,
  DemoBadge,
  EmptyState,
  Field,
  StatCard,
  inputCls,
} from '@/components/shared/ui';
import type { HudState } from './engine';
import {
  DIFFICULTIES,
  isDifficulty,
  livesLabel,
  type Difficulty,
  type LeaderboardEntry,
} from './logic';

/** Score, coins, lives, level and best, plus live powerup timers. */
export function Hud({ hud, best }: { hud: HudState; best: number }) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5" aria-label="Game status">
        <StatCard label="Score" value={hud.score} />
        <StatCard label="Coins" value={<span className="text-amber-300">{hud.coins}</span>} />
        <StatCard
          label="Lives"
          value={<span className="tracking-[0.2em] text-rose-400">{livesLabel(hud.lives)}</span>}
          sub={`${Math.max(0, hud.lives)} of 3 left`}
        />
        <StatCard label="Level" value={hud.level} />
        <StatCard label="Best" value={best} sub="On this device" />
      </div>
      <div
        className="flex min-h-11 flex-wrap items-center justify-center gap-2 py-2"
        aria-live="polite"
        aria-label="Active powerups"
      >
        {hud.shield ? <Badge tone="green">Shield ready</Badge> : null}
        {hud.magnetSeconds > 0 ? <Badge tone="amber">Magnet {hud.magnetSeconds}s</Badge> : null}
        {hud.slowSeconds > 0 ? <Badge tone="violet">Slow-mo {hud.slowSeconds}s</Badge> : null}
        {!hud.shield && hud.magnetSeconds === 0 && hud.slowSeconds === 0 ? (
          <span className="text-xs text-zinc-500">No powerup active</span>
        ) : null}
      </div>
    </div>
  );
}

export type GamePhase = 'ready' | 'playing' | 'paused' | 'over';

interface ControlsProps {
  phase: GamePhase;
  soundOn: boolean;
  ducking: boolean;
  onJump: () => void;
  onDuckStart: PointerEventHandler<HTMLButtonElement>;
  onDuckEnd: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onToggleSound: () => void;
  onHowToPlay: () => void;
}

/** Touch friendly controls. Every button is at least 44px tall. */
export function Controls({
  phase,
  soundOn,
  ducking,
  onJump,
  onDuckStart,
  onDuckEnd,
  onTogglePause,
  onRestart,
  onToggleSound,
  onHowToPlay,
}: ControlsProps) {
  return (
    <div className="mt-2">
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="primary" className="min-w-28" onClick={onJump} aria-label="Jump">
          Jump
        </Button>
        <Button
          variant="ghost"
          className="min-w-28 touch-none select-none"
          aria-label="Duck, hold to stay down under drones"
          aria-pressed={ducking}
          onPointerDown={onDuckStart}
          onPointerUp={onDuckEnd}
          onPointerLeave={onDuckEnd}
          onPointerCancel={onDuckEnd}
          onContextMenu={(event) => event.preventDefault()}
        >
          Duck
        </Button>
        <Button
          variant="ghost"
          className="min-w-28"
          onClick={onTogglePause}
          disabled={phase !== 'playing' && phase !== 'paused'}
          aria-label={phase === 'paused' ? 'Resume game' : 'Pause game'}
          aria-pressed={phase === 'paused'}
        >
          {phase === 'paused' ? 'Resume' : 'Pause'}
        </Button>
        <Button variant="ghost" className="min-w-28" onClick={onRestart} aria-label="Restart run">
          Restart
        </Button>
        <Button
          variant="ghost"
          className="min-w-28"
          onClick={onToggleSound}
          aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}
          aria-pressed={soundOn}
        >
          Sound: {soundOn ? 'on' : 'off'}
        </Button>
        <Button variant="ghost" className="min-w-28" onClick={onHowToPlay} aria-label="How to play">
          How to play
        </Button>
      </div>
      <p className="mt-3 text-center text-sm leading-relaxed text-zinc-400">
        <Kbd>Space</Kbd> or <Kbd>↑</Kbd> jump · <Kbd>↓</Kbd> duck · <Kbd>P</Kbd> pause ·{' '}
        <Kbd>R</Kbd> restart · <Kbd>M</Kbd> mute
        <br />
        On phone: tap the game to jump, hold Duck under drones.
      </p>
    </div>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded-md border border-zinc-700 border-b-4 bg-zinc-800 px-1.5 py-0.5 font-sans text-xs text-zinc-200">
      {children}
    </kbd>
  );
}

interface SettingsProps {
  difficulty: Difficulty;
  soundOn: boolean;
  onDifficulty: (difficulty: Difficulty) => void;
  onSound: (on: boolean) => void;
}

/** Difficulty and sound settings, plus the powerup legend. */
export function SettingsCard({ difficulty, soundOn, onDifficulty, onSound }: SettingsProps) {
  return (
    <Card>
      <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-teal-300">Settings</h2>
      <div className="grid gap-4">
        <Field label="Difficulty">
          <select
            className={inputCls}
            value={difficulty}
            aria-label="Difficulty"
            onChange={(event) => {
              if (isDifficulty(event.target.value)) onDifficulty(event.target.value);
            }}
          >
            {(Object.keys(DIFFICULTIES) as Difficulty[]).map((key) => (
              <option key={key} value={key}>
                {DIFFICULTIES[key].label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Sound effects">
          <select
            className={inputCls}
            value={soundOn ? 'on' : 'off'}
            aria-label="Sound effects"
            onChange={(event) => onSound(event.target.value === 'on')}
          >
            <option value="on">On, after you press Start</option>
            <option value="off">Off</option>
          </select>
        </Field>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-zinc-400">
        Difficulty applies on the next start or restart. Sound is tiny WebAudio beeps made in
        code. No audio files, no autoplay.
      </p>
      <h3 className="mb-2 mt-6 text-sm font-bold uppercase tracking-wider text-teal-300">
        Powerups
      </h3>
      <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-zinc-400">
        <li>
          <strong className="text-teal-300">Shield</strong> absorbs one hit.
        </li>
        <li>
          <strong className="text-amber-300">Magnet</strong> pulls nearby coins to you for 8
          seconds.
        </li>
        <li>
          <strong className="text-violet-300">Slow-mo</strong> slows the world for 5 seconds,
          your jump stays normal.
        </li>
      </ul>
    </Card>
  );
}

interface LeaderboardProps {
  board: LeaderboardEntry[];
  lastSavedId: string | null;
}

/** Local top 10. Seeded rows are always labelled DEMO. */
export function LeaderboardCard({ board, lastSavedId }: LeaderboardProps) {
  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-teal-300">
          Local leaderboard
        </h2>
        <DemoBadge label="SEEDED ROWS: DEMO" />
      </div>
      {board.length === 0 ? (
        <EmptyState
          title="No scores yet"
          hint="Finish a run and save your name to start the board."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-80 border-collapse text-sm">
            <caption className="sr-only">
              Top 10 scores saved in this browser. Rows marked DEMO are seeded sample scores.
            </caption>
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-zinc-500">
                <th scope="col" className="border-b border-zinc-800 px-2 py-2">#</th>
                <th scope="col" className="border-b border-zinc-800 px-2 py-2">Runner</th>
                <th scope="col" className="border-b border-zinc-800 px-2 py-2">Score</th>
                <th scope="col" className="border-b border-zinc-800 px-2 py-2">Coins</th>
                <th scope="col" className="border-b border-zinc-800 px-2 py-2">Level</th>
              </tr>
            </thead>
            <tbody>
              {board.map((row, index) => {
                const isLatest = row.id === lastSavedId;
                return (
                  <tr
                    key={row.id}
                    aria-current={isLatest ? 'true' : undefined}
                    className={isLatest ? 'font-bold text-amber-300' : 'text-zinc-200'}
                  >
                    <td className="border-b border-zinc-800 px-2 py-2">{index + 1}</td>
                    <td className="border-b border-zinc-800 px-2 py-2">
                      <span className="mr-2">{row.name}</span>
                      {row.demo ? <DemoBadge label="DEMO" /> : null}
                      {isLatest ? <span className="sr-only">Your latest saved score</span> : null}
                    </td>
                    <td className="border-b border-zinc-800 px-2 py-2">{row.score}</td>
                    <td className="border-b border-zinc-800 px-2 py-2">{row.coins}</td>
                    <td className="border-b border-zinc-800 px-2 py-2">{row.level}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-sm leading-relaxed text-zinc-400">
        Top 10 scores from this browser only, saved in localStorage. Rows marked DEMO are seeded
        sample scores so the board is not empty on first visit. There is no server and no global
        board. Your saved scores replace the seeded rows as you play.
      </p>
    </Card>
  );
}

/** Rules shown in the How to play dialog. */
export function HowToPlay() {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-zinc-300">
      <p>
        Jump the ground blocks and spikes. Drones arrive at level 2 at head height, so duck
        under them instead of jumping into them. Double blocks arrive at level 3.
      </p>
      <p>
        Every level runs faster. Score drives the level, coins are worth 25 points each, and
        you have three lives with a short invincibility blink after each hit.
      </p>
      <p>
        Grab powerups on the way: shield absorbs one hit, magnet pulls nearby coins in for 8
        seconds, and slow-mo slows the world for 5 seconds while your jump stays normal.
      </p>
      <p>
        Nothing moves and no sound plays until you press Start. The game auto-pauses when the
        tab is hidden, and scores stay in this browser only.
      </p>
    </div>
  );
}
