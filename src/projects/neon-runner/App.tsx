'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button, Field, Modal, PageShell, ProjectHeader, inputCls } from '@/components/shared/ui';
import { uid, useLocalStorage } from '@/lib/hooks';
import { Controls, HowToPlay, Hud, LeaderboardCard, SettingsCard, type GamePhase } from './components';
import { NeonRunnerEngine, type HudState, type RunResult } from './engine';
import {
  SEEDED_BOARD,
  cleanName,
  insertEntry,
  sanitizeBoard,
  type Difficulty,
} from './logic';

const BOARD_KEY = 'neon-runner-board-v2';
const BEST_KEY = 'neon-runner-best-v2';
const NAME_KEY = 'neon-runner-name-v2';

const INITIAL_HUD: HudState = {
  score: 0,
  coins: 0,
  lives: 3,
  level: 1,
  shield: false,
  magnetSeconds: 0,
  slowSeconds: 0,
};

interface Banner {
  main: string;
  sub: string;
  key: number;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<NeonRunnerEngine | null>(null);
  const bannerTimer = useRef<number | null>(null);
  const phaseRef = useRef<GamePhase>('ready');
  const bestRef = useRef(0);

  const [phase, setPhase] = useState<GamePhase>('ready');
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [final, setFinal] = useState<RunResult | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [soundOn, setSoundOn] = useState(true);
  const [ducking, setDucking] = useState(false);
  const [saved, setSaved] = useState(false);
  const [lastSavedId, setLastSavedId] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  const [storedBoard, setStoredBoard] = useLocalStorage<unknown>(BOARD_KEY, SEEDED_BOARD);
  const [storedBest, setStoredBest] = useLocalStorage<unknown>(BEST_KEY, 0);
  const [playerName, setPlayerName] = useLocalStorage<string>(NAME_KEY, '');

  const board = sanitizeBoard(storedBoard);
  const best =
    typeof storedBest === 'number' && Number.isFinite(storedBest)
      ? Math.max(0, Math.floor(storedBest))
      : 0;

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    bestRef.current = best;
  }, [best]);

  const showBanner = useCallback((main: string, sub: string) => {
    if (bannerTimer.current !== null) window.clearTimeout(bannerTimer.current);
    setBanner({ main, sub, key: Date.now() + Math.random() });
    bannerTimer.current = window.setTimeout(() => setBanner(null), 1650);
  }, []);

  /* Create the engine once. It draws a static ready scene: no loop runs
     and no audio context exists until Start is pressed. */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new NeonRunnerEngine(canvas, 'normal', true, {
      onHud: setHud,
      onBanner: showBanner,
      onGameOver: (result) => {
        setFinal(result);
        setSaved(false);
        setDucking(false);
        setPhase('over');
        if (result.score > bestRef.current) setStoredBest(result.score);
      },
    });
    engineRef.current = engine;

    const observer = new ResizeObserver(() => engine.resize());
    observer.observe(canvas);

    return () => {
      observer.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
    // setStoredBest is stable in practice and showBanner is memoised.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showBanner]);

  useEffect(
    () => () => {
      if (bannerTimer.current !== null) window.clearTimeout(bannerTimer.current);
    },
    [],
  );

  /* Auto-pause when the tab is hidden, exactly like the original. */
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && phaseRef.current === 'playing') {
        engineRef.current?.pause();
        setPhase('paused');
        setDucking(false);
        engineRef.current?.setDuck(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const startRun = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setSound(soundOn, true);
    setFinal(null);
    setSaved(false);
    setDucking(false);
    setPhase('playing');
    engine.start(difficulty);
  }, [difficulty, soundOn]);

  const jumpOrStart = useCallback(() => {
    if (phase === 'ready' || phase === 'over') startRun();
    else engineRef.current?.jump();
  }, [phase, startRun]);

  const togglePause = useCallback(() => {
    const paused = engineRef.current?.togglePause();
    if (paused === null || paused === undefined) return;
    setPhase(paused ? 'paused' : 'playing');
    if (paused) {
      setDucking(false);
      engineRef.current?.setDuck(false);
    }
  }, []);

  const applySound = useCallback((on: boolean) => {
    setSoundOn(on);
    /* Both callers are a button or a select, so audio may start here. */
    engineRef.current?.setSound(on, true);
  }, []);

  const applyDifficulty = useCallback((next: Difficulty) => {
    setDifficulty(next);
    engineRef.current?.setDifficulty(next);
  }, []);

  const setDuck = useCallback((on: boolean) => {
    setDucking(on);
    engineRef.current?.setDuck(on);
  }, []);

  /* Keyboard controls. Space never scrolls the page while the game owns it. */
  const handlersRef = useRef({ jumpOrStart, togglePause, startRun, applySound, setDuck, soundOn });
  handlersRef.current = { jumpOrStart, togglePause, startRun, applySound, setDuck, soundOn };

  useEffect(() => {
    const isFormTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      return (
        target.tagName === 'INPUT' ||
        target.tagName === 'SELECT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable
      );
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (isFormTarget(event.target)) return;
      const handlers = handlersRef.current;
      if (event.code === 'Space' || event.code === 'ArrowUp') {
        /* A focused button already handles Space as a click. */
        if (event.code === 'Space' && event.target instanceof HTMLButtonElement) return;
        event.preventDefault();
        if (!event.repeat) handlers.jumpOrStart();
      } else if (event.code === 'ArrowDown') {
        event.preventDefault();
        handlers.setDuck(true);
      } else if (event.code === 'KeyP') {
        handlers.togglePause();
      } else if (event.code === 'KeyR') {
        handlers.startRun();
      } else if (event.code === 'KeyM') {
        handlers.applySound(!handlers.soundOn);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'ArrowDown') handlersRef.current.setDuck(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const onCanvasPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    /* The overlay Start button begins a run, so sound has a clear press. */
    if (phase === 'playing') engineRef.current?.jump();
  };

  const onDuckStart = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setDuck(true);
  };

  const saveScore = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!final || saved) return;
    const entry = {
      id: uid(),
      name: cleanName(playerName),
      score: final.score,
      coins: final.coins,
      level: final.level,
      demo: false,
    };
    setStoredBoard(insertEntry(board, entry));
    setLastSavedId(entry.id);
    setSaved(true);
  };

  const isBestRun = final !== null && final.score > 0 && final.score >= best;

  return (
    <PageShell>
      <ProjectHeader
        kicker="Canvas game demo, no engine, no image assets"
        title="Neon Runner"
        blurb="Jump the ground blocks, duck under the drones, grab coins and powerups. Every level runs faster with nastier patterns. Three lives, one shield can save you, and the leaderboard lives only on this device."
      />

      <Hud hud={hud} best={best} />

      <div className="relative overflow-hidden rounded-3xl bg-[#0a0d26] ring-1 ring-[#2c2a5e]">
        <canvas
          ref={canvasRef}
          width={920}
          height={420}
          tabIndex={0}
          role="img"
          aria-label="Neon Runner game canvas. Press Space or Arrow Up to jump, Arrow Down to duck, P to pause."
          className="block aspect-[920/420] h-auto w-full cursor-pointer touch-none select-none"
          onPointerDown={onCanvasPointerDown}
        />

        <AnimatePresence>
          {banner && phase !== 'over' ? (
            <motion.div
              key={banner.key}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: [0, 1, 1, 0], scale: [0.85, 1, 1, 1] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.6, times: [0, 0.18, 0.75, 1], ease: 'easeOut' }}
              className="pointer-events-none absolute inset-0 grid place-items-center"
              aria-live="polite"
            >
              <div className="text-center">
                <span className="block text-xs font-extrabold uppercase tracking-[0.2em] text-teal-300">
                  {banner.sub}
                </span>
                <span className="block text-4xl font-extrabold text-zinc-50 [text-shadow:0_0_24px_#37e0c8] sm:text-6xl">
                  {banner.main}
                </span>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {phase === 'ready' || phase === 'over' ? (
          <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-[#050614]/80 p-4 text-center backdrop-blur-[2px]">
            <div className="w-full max-w-md py-2">
              <h2 className="text-3xl font-extrabold text-zinc-50 [text-shadow:0_0_22px_#ff4d6d] sm:text-4xl">
                {phase === 'over' ? 'Game over' : 'Ready to run?'}
              </h2>
              {phase === 'over' && final ? (
                <>
                  <p className="mt-2 text-5xl font-extrabold text-amber-300">{final.score}</p>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                    Level {final.level} reached, {final.coins} coins collected.{' '}
                    {isBestRun ? 'That is your best on this device. ' : ''}
                    Save your name to the local leaderboard, or run again.
                  </p>
                  <form
                    onSubmit={saveScore}
                    className="mt-4 flex flex-wrap items-end justify-center gap-2 text-left"
                  >
                    <div className="w-full max-w-60">
                      <Field label="Your name for the board">
                        <input
                          className={`${inputCls} text-center`}
                          value={playerName}
                          maxLength={18}
                          autoComplete="off"
                          placeholder="Runner"
                          aria-label="Your name for the leaderboard"
                          onChange={(event) => setPlayerName(event.target.value)}
                        />
                      </Field>
                    </div>
                    <Button variant="plain" type="submit" disabled={saved} className="min-w-28">
                      {saved ? 'Saved' : 'Save score'}
                    </Button>
                  </form>
                </>
              ) : (
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                  Sound starts only when you press Start, never on its own. Pick a difficulty
                  below, then run.
                </p>
              )}
              <div className="mt-5">
                <Button
                  variant="primary"
                  onClick={startRun}
                  className="min-h-12 min-w-40 px-8 text-base font-bold"
                  aria-label={phase === 'over' ? 'Run again' : 'Start run'}
                >
                  {phase === 'over' ? 'Run again' : 'Start run'}
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <Controls
        phase={phase}
        soundOn={soundOn}
        ducking={ducking}
        onJump={() => {
          if (phase === 'ready') startRun();
          else engineRef.current?.jump();
        }}
        onDuckStart={onDuckStart}
        onDuckEnd={() => setDuck(false)}
        onTogglePause={togglePause}
        onRestart={startRun}
        onToggleSound={() => applySound(!soundOn)}
        onHowToPlay={() => setShowHelp(true)}
      />

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <SettingsCard
          difficulty={difficulty}
          soundOn={soundOn}
          onDifficulty={applyDifficulty}
          onSound={applySound}
        />
        <LeaderboardCard board={board} lastSavedId={lastSavedId} />
      </div>

      <AnimatePresence>
        {showHelp ? (
          <Modal title="How to play" onClose={() => setShowHelp(false)}>
            <HowToPlay />
          </Modal>
        ) : null}
      </AnimatePresence>
    </PageShell>
  );
}
