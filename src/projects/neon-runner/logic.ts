/**
 * Pure game logic for Neon Runner. No DOM, no canvas, no timers, no random
 * calls of its own: every rule here can be unit tested in isolation.
 * Ported from plain-html-backup/neon-runner-game/index.html.
 */

/** Logical play field. The canvas scales this to the container width. */
export const WORLD = { width: 920, height: 420, ground: 368 } as const;

export type Difficulty = 'chill' | 'normal' | 'turbo';

export interface DifficultyConfig {
  label: string;
  /** Starting world speed, logical pixels per frame. */
  base: number;
  /** Extra speed added per level. */
  gain: number;
  /** Obstacle spacing multiplier. Above 1 means wider gaps. */
  gap: number;
}

export const DIFFICULTIES: Record<Difficulty, DifficultyConfig> = {
  chill: { label: 'Chill, slower start', base: 4.6, gain: 0.55, gap: 1.15 },
  normal: { label: 'Normal', base: 5.8, gain: 0.75, gap: 1.0 },
  turbo: { label: 'Turbo, fast from level 1', base: 7.4, gain: 0.95, gap: 0.88 },
};

export const isDifficulty = (value: unknown): value is Difficulty =>
  value === 'chill' || value === 'normal' || value === 'turbo';

/* ---------------- levels, speed, score ---------------- */

/** Score points needed to gain one level. */
export const POINTS_PER_LEVEL = 450;
/** Points for one coin. */
export const COIN_POINTS = 25;
/** Frames per second the tuning constants assume. */
export const FPS = 60;

export const levelForScore = (score: number): number =>
  1 + Math.floor(Math.max(0, score) / POINTS_PER_LEVEL);

export const speedForLevel = (difficulty: Difficulty, level: number): number => {
  const config = DIFFICULTIES[difficulty];
  return config.base + Math.max(0, level - 1) * config.gain;
};

/** Distance score earned in one frame at the given world speed. */
export const scorePerFrame = (worldSpeed: number): number => worldSpeed * 0.14;

/** Slow-mo world speed factor. The player jump is not slowed. */
export const SLOW_MO_FACTOR = 0.45;
export const worldSpeedFor = (speed: number, slowMoActive: boolean): number =>
  speed * (slowMoActive ? SLOW_MO_FACTOR : 1);

/* ---------------- powerups ---------------- */

export type PowerupKind = 'shield' | 'magnet' | 'slow';

/** Magnet duration: 8 seconds. Slow-mo duration: 5 seconds. */
export const MAGNET_FRAMES = 8 * FPS;
export const SLOW_FRAMES = 5 * FPS;
/** Invincibility window after a hit, and after a shield save. */
export const HIT_INVINCIBLE_FRAMES = 130;
export const SHIELD_INVINCIBLE_FRAMES = 110;

/** Whole seconds left on a frame-based timer, 0 when expired. */
export const secondsLeft = (untilFrame: number, frame: number): number =>
  frame < untilFrame ? Math.ceil((untilFrame - frame) / FPS) : 0;

/* ---------------- player physics ---------------- */

export const PLAYER = {
  x: 96,
  width: 40,
  standHeight: 56,
  duckHeight: 34,
  jumpVelocity: -15.2,
  gravity: 0.78,
  duckGravity: 1.5,
  fastFallVelocity: 13,
} as const;

export interface PlayerBody {
  y: number;
  vy: number;
  height: number;
  grounded: boolean;
}

export const freshPlayer = (): PlayerBody => ({
  y: WORLD.ground - PLAYER.standHeight,
  vy: 0,
  height: PLAYER.standHeight,
  grounded: true,
});

/** Start a jump. Returns null when the player is not on the ground. */
export const jumpVelocity = (body: PlayerBody): number | null =>
  body.grounded ? PLAYER.jumpVelocity : null;

/** Ducking in the air is a fast fall, never slower than the current fall. */
export const fastFall = (vy: number): number => Math.max(vy, PLAYER.fastFallVelocity);

/**
 * Advance the player one frame: gravity, integration, ground clamp.
 * `landedHard` is true on the frame a fast fall touches the ground,
 * which is when the landing particle burst fires.
 */
export function stepPlayer(
  body: PlayerBody,
  ducking: boolean,
): { body: PlayerBody; landedHard: boolean } {
  const height = ducking && body.grounded ? PLAYER.duckHeight : PLAYER.standHeight;
  const floorY = WORLD.ground - height;
  /* On the ground the body stays planted while ducking or standing up. */
  if (body.grounded) {
    return { body: { y: floorY, vy: 0, height, grounded: true }, landedHard: false };
  }
  const vy = body.vy + (ducking ? PLAYER.duckGravity : PLAYER.gravity);
  const y = body.y + vy;
  if (y >= floorY) {
    return {
      body: { y: floorY, vy: 0, height, grounded: true },
      landedHard: !body.grounded && vy > 6,
    };
  }
  return { body: { y, vy, height, grounded: false }, landedHard: false };
}

/* ---------------- collision ---------------- */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Shrink a rect by an inset on every side, for forgiving hit boxes. */
export const insetRect = (rect: Rect, inset: number): Rect => ({
  x: rect.x + inset,
  y: rect.y + inset,
  width: Math.max(0, rect.width - inset * 2),
  height: Math.max(0, rect.height - inset * 2),
});

/** Axis aligned bounding box overlap. Touching edges do not collide. */
export const overlapsAabb = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

/** Forgiving player hit box, as tuned in the original. */
export const playerHitBox = (body: PlayerBody): Rect => ({
  x: PLAYER.x + 7,
  y: body.y + 4,
  width: PLAYER.width - 14,
  height: body.height - 6,
});

/** Forgiving obstacle hit box, as tuned in the original. */
export const obstacleHitBox = (rect: Rect): Rect => ({
  x: rect.x + 4,
  y: rect.y + 4,
  width: Math.max(0, rect.width - 8),
  height: Math.max(0, rect.height - 6),
});

/** True when the player box touches the obstacle box. */
export const collides = (body: PlayerBody, obstacle: Rect): boolean =>
  overlapsAabb(playerHitBox(body), obstacleHitBox(obstacle));

/** Coin pickup test: generous radius around the player centre. */
export const coinCollected = (coinX: number, coinY: number, body: PlayerBody): boolean =>
  Math.abs(coinX - (PLAYER.x + 20)) < 34 && Math.abs(coinY - (body.y + 26)) < 42;

/** Powerup pickup test: slightly larger radius than coins. */
export const powerupCollected = (x: number, y: number, body: PlayerBody): boolean =>
  Math.abs(x - (PLAYER.x + 20)) < 42 && Math.abs(y - (body.y + 26)) < 50;

/**
 * Magnet pull for one coin: a step toward the player centre when the coin
 * is inside the magnet radius, otherwise no movement.
 */
export function magnetStep(
  coinX: number,
  coinY: number,
  body: PlayerBody,
): { dx: number; dy: number } {
  const dx = PLAYER.x + 20 - coinX;
  const dy = body.y + 26 - coinY;
  const distance = Math.hypot(dx, dy);
  if (distance >= 190 || distance <= 4) return { dx: 0, dy: 0 };
  return { dx: (dx / distance) * 7, dy: (dy / distance) * 7 };
}

/* ---------------- spawning rules ---------------- */

export type ObstaclePattern = 'drone' | 'double-block' | 'spike' | 'block';

/**
 * Pick the next obstacle pattern from a random roll in [0, 1).
 * Drones unlock at level 2, double blocks at level 3.
 */
export function obstaclePattern(level: number, roll: number): ObstaclePattern {
  if (level >= 2 && roll < 0.28) return 'drone';
  if (level >= 3 && roll < 0.5) return 'double-block';
  if (roll < 0.72) return 'spike';
  return 'block';
}

/** Frames until the next obstacle, tighter at higher levels. */
export function obstacleGapFrames(
  level: number,
  difficulty: Difficulty,
  roll: number,
): number {
  const base = 88 - Math.min(34, level * 4);
  return Math.round((base + roll * 46) * DIFFICULTIES[difficulty].gap);
}

/** Banner text shown when a level starts. */
export function levelBanner(level: number): { main: string; sub: string } {
  if (level <= 1) return { main: 'Level 1', sub: 'Run' };
  if (level === 2) return { main: 'Level 2', sub: 'Drones incoming, duck' };
  if (level === 3) return { main: 'Level 3', sub: 'Double blocks incoming' };
  return { main: `Level ${level}`, sub: 'Faster now' };
}

/* ---------------- leaderboard ---------------- */

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  coins: number;
  level: number;
  /** True only for the seeded sample rows. Always labelled DEMO in the UI. */
  demo: boolean;
}

export const BOARD_LIMIT = 10;

/** Seeded sample rows so the board is not empty on first visit. */
export const SEEDED_BOARD: LeaderboardEntry[] = [
  { id: 'demo-nova', name: 'Nova', score: 1450, coins: 38, level: 4, demo: true },
  { id: 'demo-pixel', name: 'Pixel', score: 920, coins: 24, level: 3, demo: true },
  { id: 'demo-volt', name: 'Volt', score: 540, coins: 15, level: 2, demo: true },
];

/** Highest score first, capped at the top 10. Does not mutate the input. */
export const sortBoard = (entries: LeaderboardEntry[]): LeaderboardEntry[] =>
  [...entries].sort((a, b) => b.score - a.score).slice(0, BOARD_LIMIT);

/** Add one entry and return the new top 10. */
export const insertEntry = (
  entries: LeaderboardEntry[],
  entry: LeaderboardEntry,
): LeaderboardEntry[] => sortBoard([...entries, entry]);

/**
 * Coerce whatever was in localStorage into a clean board. Anything unusable
 * falls back to the seeded DEMO rows, matching the original first visit.
 */
export function sanitizeBoard(value: unknown): LeaderboardEntry[] {
  if (!Array.isArray(value)) return SEEDED_BOARD;
  const clean: LeaderboardEntry[] = [];
  for (const row of value) {
    if (typeof row !== 'object' || row === null) continue;
    const r = row as Record<string, unknown>;
    if (typeof r.name !== 'string' || typeof r.score !== 'number') continue;
    clean.push({
      id: typeof r.id === 'string' || typeof r.id === 'number' ? String(r.id) : `row-${clean.length}`,
      name: r.name.slice(0, 18) || 'Runner',
      score: Math.max(0, Math.floor(r.score)),
      coins: typeof r.coins === 'number' ? Math.max(0, Math.floor(r.coins)) : 0,
      level: typeof r.level === 'number' ? Math.max(1, Math.floor(r.level)) : 1,
      demo: r.demo === true,
    });
  }
  return sortBoard(clean);
}

/** Clean a typed leaderboard name, with the original fallback. */
export const cleanName = (raw: string): string => raw.trim().slice(0, 18) || 'Runner';

/** Hearts for the lives HUD, a dash when no lives remain. */
export const livesLabel = (lives: number): string =>
  lives > 0 ? '♥'.repeat(lives) : '-';
