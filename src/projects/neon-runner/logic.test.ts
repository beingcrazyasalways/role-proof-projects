import { describe, expect, it } from 'vitest';
import {
  COIN_POINTS,
  DIFFICULTIES,
  MAGNET_FRAMES,
  PLAYER,
  SEEDED_BOARD,
  SLOW_FRAMES,
  WORLD,
  cleanName,
  coinCollected,
  collides,
  fastFall,
  freshPlayer,
  insertEntry,
  insetRect,
  jumpVelocity,
  levelBanner,
  levelForScore,
  livesLabel,
  magnetStep,
  obstacleGapFrames,
  obstaclePattern,
  overlapsAabb,
  powerupCollected,
  sanitizeBoard,
  scorePerFrame,
  secondsLeft,
  sortBoard,
  speedForLevel,
  stepPlayer,
  worldSpeedFor,
  type LeaderboardEntry,
  type PlayerBody,
} from './logic';

describe('levels, speed and score', () => {
  it('starts at level 1 and levels up every 450 points', () => {
    expect(levelForScore(0)).toBe(1);
    expect(levelForScore(449)).toBe(1);
    expect(levelForScore(450)).toBe(2);
    expect(levelForScore(900)).toBe(3);
    expect(levelForScore(-50)).toBe(1);
  });

  it('raises speed per level from the difficulty base', () => {
    expect(speedForLevel('normal', 1)).toBe(DIFFICULTIES.normal.base);
    expect(speedForLevel('normal', 3)).toBeCloseTo(5.8 + 2 * 0.75);
    expect(speedForLevel('chill', 1)).toBeLessThan(speedForLevel('turbo', 1));
    expect(speedForLevel('turbo', 5)).toBeGreaterThan(speedForLevel('turbo', 4));
  });

  it('scores by distance travelled and pays 25 per coin', () => {
    expect(scorePerFrame(10)).toBeCloseTo(1.4);
    expect(COIN_POINTS).toBe(25);
  });

  it('slow-mo slows the world, not the player', () => {
    expect(worldSpeedFor(10, false)).toBe(10);
    expect(worldSpeedFor(10, true)).toBeCloseTo(4.5);
  });

  it('banners name the unlock at levels 2 and 3', () => {
    expect(levelBanner(1)).toEqual({ main: 'Level 1', sub: 'Run' });
    expect(levelBanner(2).sub).toContain('Drones');
    expect(levelBanner(3).sub).toContain('Double blocks');
    expect(levelBanner(6).main).toBe('Level 6');
  });
});

describe('player physics', () => {
  it('starts standing on the ground', () => {
    const body = freshPlayer();
    expect(body.grounded).toBe(true);
    expect(body.y + body.height).toBe(WORLD.ground);
  });

  it('only jumps from the ground', () => {
    expect(jumpVelocity(freshPlayer())).toBe(PLAYER.jumpVelocity);
    expect(jumpVelocity({ ...freshPlayer(), grounded: false })).toBeNull();
  });

  it('gravity pulls a jump back down to the ground', () => {
    let body: PlayerBody = { ...freshPlayer(), vy: PLAYER.jumpVelocity, grounded: false };
    let peak = body.y;
    for (let i = 0; i < 90 && !body.grounded; i += 1) {
      body = stepPlayer(body, false).body;
      peak = Math.min(peak, body.y);
    }
    expect(peak).toBeLessThan(freshPlayer().y - 100);
    expect(body.grounded).toBe(true);
    expect(body.y + body.height).toBe(WORLD.ground);
  });

  it('ducking on the ground lowers the body under drone height', () => {
    const ducked = stepPlayer(freshPlayer(), true).body;
    expect(ducked.height).toBe(PLAYER.duckHeight);
    expect(ducked.y).toBe(WORLD.ground - PLAYER.duckHeight);
  });

  it('ducking in the air fast-falls and lands hard', () => {
    expect(fastFall(-5)).toBe(PLAYER.fastFallVelocity);
    expect(fastFall(20)).toBe(20);
    const falling = { y: WORLD.ground - 60, vy: 12, height: 56, grounded: false };
    const result = stepPlayer(falling, true);
    expect(result.body.grounded).toBe(true);
    expect(result.landedHard).toBe(true);
  });
});

describe('collision', () => {
  it('overlapsAabb detects overlap and ignores touching edges', () => {
    const a = { x: 0, y: 0, width: 10, height: 10 };
    expect(overlapsAabb(a, { x: 5, y: 5, width: 10, height: 10 })).toBe(true);
    expect(overlapsAabb(a, { x: 10, y: 0, width: 10, height: 10 })).toBe(false);
    expect(overlapsAabb(a, { x: 40, y: 40, width: 10, height: 10 })).toBe(false);
  });

  it('insetRect shrinks from every side', () => {
    expect(insetRect({ x: 10, y: 10, width: 20, height: 20 }, 4)).toEqual({
      x: 14,
      y: 14,
      width: 12,
      height: 12,
    });
  });

  it('a ground block at the player collides, a cleared block does not', () => {
    const body = freshPlayer();
    const block = { x: PLAYER.x + 10, y: WORLD.ground - 60, width: 34, height: 60 };
    expect(collides(body, block)).toBe(true);
    const jumped = { ...body, y: WORLD.ground - 220, grounded: false };
    expect(collides(jumped, block)).toBe(false);
    const far = { ...block, x: PLAYER.x + 400 };
    expect(collides(body, far)).toBe(false);
  });

  it('ducking avoids a head height drone that standing hits', () => {
    const drone = { x: PLAYER.x + 6, y: WORLD.ground - 96, width: 52, height: 30 };
    expect(collides(freshPlayer(), drone)).toBe(false);
    const tallDrone = { ...drone, y: WORLD.ground - 62 };
    expect(collides(freshPlayer(), tallDrone)).toBe(true);
    const ducked = stepPlayer(freshPlayer(), true).body;
    expect(collides(ducked, tallDrone)).toBe(false);
  });

  it('coin and powerup pickup radii wrap the player centre', () => {
    const body = freshPlayer();
    expect(coinCollected(PLAYER.x + 20, body.y + 26, body)).toBe(true);
    expect(coinCollected(PLAYER.x + 200, body.y + 26, body)).toBe(false);
    expect(powerupCollected(PLAYER.x + 55, body.y + 26, body)).toBe(true);
    expect(powerupCollected(PLAYER.x + 200, body.y + 26, body)).toBe(false);
  });

  it('magnet pulls nearby coins toward the player only', () => {
    const body = freshPlayer();
    const near = magnetStep(PLAYER.x + 120, body.y + 26, body);
    expect(near.dx).toBeLessThan(0);
    expect(Math.hypot(near.dx, near.dy)).toBeCloseTo(7);
    expect(magnetStep(PLAYER.x + 400, body.y + 26, body)).toEqual({ dx: 0, dy: 0 });
    expect(magnetStep(PLAYER.x + 20, body.y + 26, body)).toEqual({ dx: 0, dy: 0 });
  });
});

describe('spawning rules', () => {
  it('drones unlock at level 2 and double blocks at level 3', () => {
    expect(obstaclePattern(1, 0.1)).toBe('spike');
    expect(obstaclePattern(2, 0.1)).toBe('drone');
    expect(obstaclePattern(2, 0.4)).toBe('spike');
    expect(obstaclePattern(3, 0.4)).toBe('double-block');
    expect(obstaclePattern(3, 0.9)).toBe('block');
    expect(obstaclePattern(1, 0.9)).toBe('block');
  });

  it('gaps tighten with level and widen on chill', () => {
    expect(obstacleGapFrames(6, 'normal', 0.5)).toBeLessThan(obstacleGapFrames(1, 'normal', 0.5));
    expect(obstacleGapFrames(1, 'chill', 0.5)).toBeGreaterThan(obstacleGapFrames(1, 'turbo', 0.5));
  });
});

describe('powerup timers', () => {
  it('magnet runs 8 seconds and slow-mo 5 seconds', () => {
    expect(MAGNET_FRAMES).toBe(480);
    expect(SLOW_FRAMES).toBe(300);
    expect(secondsLeft(480, 0)).toBe(8);
    expect(secondsLeft(480, 479)).toBe(1);
    expect(secondsLeft(480, 480)).toBe(0);
    expect(secondsLeft(0, 100)).toBe(0);
  });
});

describe('leaderboard', () => {
  const entry = (name: string, score: number): LeaderboardEntry => ({
    id: name,
    name,
    score,
    coins: 0,
    level: 1,
    demo: false,
  });

  it('seeded rows are all labelled demo', () => {
    expect(SEEDED_BOARD).toHaveLength(3);
    expect(SEEDED_BOARD.every((row) => row.demo)).toBe(true);
  });

  it('sorts by score and caps at the top 10 without mutating input', () => {
    const rows = Array.from({ length: 14 }, (_, i) => entry(`r${i}`, i * 100));
    const sorted = sortBoard(rows);
    expect(sorted).toHaveLength(10);
    expect(sorted[0].score).toBe(1300);
    expect(rows[0].score).toBe(0);
  });

  it('inserting a score places it in rank order', () => {
    const board = insertEntry(SEEDED_BOARD, entry('Me', 1000));
    expect(board.map((row) => row.name)).toEqual(['Nova', 'Me', 'Pixel', 'Volt']);
  });

  it('sanitizeBoard falls back to seeded rows and cleans stored rows', () => {
    expect(sanitizeBoard(null)).toEqual(SEEDED_BOARD);
    expect(sanitizeBoard('junk')).toEqual(SEEDED_BOARD);
    const cleaned = sanitizeBoard([
      { id: 123, name: 'Old save', score: 700.9, coins: 9, level: 2 },
      { name: 'No score' },
      'junk',
    ]);
    expect(cleaned).toEqual([
      { id: '123', name: 'Old save', score: 700, coins: 9, level: 2, demo: false },
    ]);
  });

  it('names are trimmed, capped and never empty', () => {
    expect(cleanName('  Ada  ')).toBe('Ada');
    expect(cleanName('   ')).toBe('Runner');
    expect(cleanName('x'.repeat(40))).toHaveLength(18);
  });

  it('lives render as hearts', () => {
    expect(livesLabel(3)).toBe('♥♥♥');
    expect(livesLabel(1)).toBe('♥');
    expect(livesLabel(0)).toBe('-');
  });
});
