/**
 * Canvas engine for Neon Runner: game loop, spawning, rendering and
 * WebAudio sound. React owns the HUD, overlay and leaderboard; the engine
 * reports back through callbacks. Nothing moves and no audio context is
 * created until start() is called from a user press.
 */
import {
  COIN_POINTS,
  DIFFICULTIES,
  HIT_INVINCIBLE_FRAMES,
  MAGNET_FRAMES,
  PLAYER,
  SHIELD_INVINCIBLE_FRAMES,
  SLOW_FRAMES,
  WORLD,
  coinCollected,
  collides,
  fastFall,
  freshPlayer,
  jumpVelocity,
  levelBanner,
  levelForScore,
  magnetStep,
  obstacleGapFrames,
  obstaclePattern,
  powerupCollected,
  scorePerFrame,
  secondsLeft,
  speedForLevel,
  stepPlayer,
  worldSpeedFor,
  type Difficulty,
  type PlayerBody,
  type PowerupKind,
  type Rect,
} from './logic';

export interface HudState {
  score: number;
  coins: number;
  lives: number;
  level: number;
  shield: boolean;
  magnetSeconds: number;
  slowSeconds: number;
}

export interface RunResult {
  score: number;
  coins: number;
  level: number;
}

export interface EngineCallbacks {
  onHud: (hud: HudState) => void;
  onBanner: (main: string, sub: string) => void;
  onGameOver: (result: RunResult) => void;
}

interface Obstacle extends Rect {
  kind: 'block' | 'spike' | 'drone';
  bob: number;
}

interface Coin {
  x: number;
  y: number;
  r: number;
  taken: boolean;
  spin: number;
}

interface Powerup {
  kind: PowerupKind;
  x: number;
  y: number;
  r: number;
  bob: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

const POWERUP_COLORS: Record<PowerupKind, string> = {
  shield: '#37e0c8',
  magnet: '#ffc94d',
  slow: '#9b8cff',
};
const POWERUP_LETTERS: Record<PowerupKind, string> = {
  shield: 'S',
  magnet: 'M',
  slow: '◐',
};

/** WebAudio beeps generated in code. Created only from a button press. */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private timers: number[] = [];

  constructor(private enabled: boolean) {}

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  /** Must only be called from a user gesture handler. Never autoplays. */
  ensure() {
    if (!this.enabled || typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private beep(freqA: number, freqB: number, dur: number, type: OscillatorType, vol: number) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqB), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  jump() { this.beep(320, 640, 0.16, 'square', 0.05); }
  coin() { this.beep(990, 1320, 0.12, 'sine', 0.07); }
  power() { this.beep(520, 1040, 0.22, 'triangle', 0.08); }
  hit() { this.beep(220, 70, 0.3, 'sawtooth', 0.09); }
  shield() { this.beep(700, 350, 0.2, 'triangle', 0.08); }
  over() { this.beep(440, 110, 0.6, 'sawtooth', 0.08); }

  level() {
    this.beep(523, 523, 0.12, 'square', 0.06);
    this.timers.push(window.setTimeout(() => this.beep(784, 784, 0.12, 'square', 0.06), 110));
    this.timers.push(window.setTimeout(() => this.beep(1046, 1046, 0.2, 'square', 0.06), 220));
  }

  dispose() {
    this.timers.forEach((timer) => window.clearTimeout(timer));
    this.timers = [];
    if (this.ctx) void this.ctx.close().catch(() => undefined);
    this.ctx = null;
  }
}

export class NeonRunnerEngine {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly sound: SoundEngine;
  private rafId: number | null = null;
  private destroyed = false;

  private player: PlayerBody = freshPlayer();
  private obstacles: Obstacle[] = [];
  private coins: Coin[] = [];
  private powerups: Powerup[] = [];
  private particles: Particle[] = [];

  private score = 0;
  private coinCount = 0;
  private lives = 3;
  private level = 1;
  private speed: number;
  private frame = 0;
  private spawnIn = 70;
  private coinIn = 130;
  private powerIn = 420;

  private running = false;
  private paused = false;
  private over = false;
  private ducking = false;
  private shield = false;
  private magnetUntil = 0;
  private slowUntil = 0;
  private invincibleUntil = 0;

  private scrollFar = 0;
  private scrollMid = 0;
  private scrollGround = 0;
  private lastHudKey = '';

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private difficulty: Difficulty,
    soundOn: boolean,
    private readonly callbacks: EngineCallbacks,
  ) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context is not available');
    this.ctx = context;
    this.sound = new SoundEngine(soundOn);
    this.speed = DIFFICULTIES[difficulty].base;
    this.resize();
    this.reset();
  }

  /* ---------------- sizing: container width plus devicePixelRatio -------- */

  /**
   * Fit the backing store to the displayed size. The canvas CSS width is
   * 100% of its container with a fixed aspect ratio, so the logical
   * 920 by 420 field always stays fully visible, sharp on retina screens.
   */
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const cssWidth = rect.width > 0 ? rect.width : WORLD.width;
    const scale = cssWidth / WORLD.width;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(WORLD.width * scale * dpr);
    this.canvas.height = Math.round(WORLD.height * scale * dpr);
    this.ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    this.draw();
  }

  /* ---------------- lifecycle ---------------- */

  /** Static ready state. Draws one frame, starts no loop, makes no sound. */
  reset(difficulty: Difficulty = this.difficulty) {
    this.difficulty = difficulty;
    this.stopLoop();
    this.player = freshPlayer();
    this.obstacles = [];
    this.coins = [];
    this.powerups = [];
    this.particles = [];
    this.score = 0;
    this.coinCount = 0;
    this.lives = 3;
    this.level = 1;
    this.speed = DIFFICULTIES[difficulty].base;
    this.frame = 0;
    this.spawnIn = 70;
    this.coinIn = 130;
    this.powerIn = 420;
    this.running = false;
    this.paused = false;
    this.over = false;
    this.ducking = false;
    this.shield = false;
    this.magnetUntil = 0;
    this.slowUntil = 0;
    this.invincibleUntil = 0;
    this.scrollFar = 0;
    this.scrollMid = 0;
    this.scrollGround = 0;
    this.emitHud(true);
    this.draw();
  }

  /** Begin a run. Call from a button press so audio may start. */
  start(difficulty: Difficulty = this.difficulty) {
    if (this.destroyed) return;
    this.sound.ensure();
    this.reset(difficulty);
    this.running = true;
    const banner = levelBanner(1);
    this.callbacks.onBanner(banner.main, banner.sub);
    this.startLoop();
  }

  get isRunning() { return this.running; }
  get isPaused() { return this.paused; }
  get isOver() { return this.over; }

  pause() {
    if (!this.running || this.paused || this.over) return;
    this.paused = true;
    this.stopLoop();
    this.draw();
  }

  resume() {
    if (!this.running || !this.paused || this.over || this.destroyed) return;
    this.sound.ensure();
    this.paused = false;
    this.startLoop();
  }

  /** Returns the new paused state, or null when pausing is not possible. */
  togglePause(): boolean | null {
    if (!this.running || this.over) return null;
    if (this.paused) this.resume();
    else this.pause();
    return this.paused;
  }

  destroy() {
    this.destroyed = true;
    this.stopLoop();
    this.sound.dispose();
  }

  /* ---------------- settings and controls ---------------- */

  setDifficulty(difficulty: Difficulty) {
    this.difficulty = difficulty;
    if (!this.running) this.reset(difficulty);
  }

  /** Turning sound on from its button may create the audio context. */
  setSound(on: boolean, fromButton: boolean) {
    this.sound.setEnabled(on);
    if (on && fromButton) this.sound.ensure();
  }

  jump() {
    if (!this.running || this.paused || this.over) return;
    this.sound.ensure();
    const velocity = jumpVelocity(this.player);
    if (velocity === null) return;
    this.player = { ...this.player, vy: velocity, grounded: false };
    this.ducking = false;
    this.sound.jump();
    this.burst(PLAYER.x + 20, WORLD.ground, '#37e0c8', 8, 2.2);
  }

  setDuck(on: boolean) {
    this.ducking = on;
    if (on && !this.player.grounded) {
      this.player = { ...this.player, vy: fastFall(this.player.vy) };
    }
  }

  /* ---------------- loop ---------------- */

  private startLoop() {
    this.stopLoop();
    const tick = () => {
      if (this.destroyed || !this.running || this.paused) return;
      this.step();
      if (this.running && !this.paused && !this.destroyed) {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  private emitHud(force = false) {
    const hud: HudState = {
      score: Math.floor(this.score),
      coins: this.coinCount,
      lives: this.lives,
      level: this.level,
      shield: this.shield,
      magnetSeconds: secondsLeft(this.magnetUntil, this.frame),
      slowSeconds: secondsLeft(this.slowUntil, this.frame),
    };
    const key = [hud.score, hud.coins, hud.lives, hud.level, hud.shield, hud.magnetSeconds, hud.slowSeconds].join('|');
    if (force || key !== this.lastHudKey) {
      this.lastHudKey = key;
      this.callbacks.onHud(hud);
    }
  }

  private step() {
    this.frame += 1;
    const worldSpeed = worldSpeedFor(this.speed, this.frame < this.slowUntil);

    const newLevel = levelForScore(this.score);
    if (newLevel > this.level) {
      this.level = newLevel;
      this.speed = speedForLevel(this.difficulty, this.level);
      const banner = levelBanner(this.level);
      this.callbacks.onBanner(banner.main, banner.sub);
      this.sound.level();
      this.burst(PLAYER.x + 20, this.player.y, '#7b5cff', 30, 4);
    }
    this.score += scorePerFrame(worldSpeed);

    const stepped = stepPlayer(this.player, this.ducking);
    this.player = stepped.body;
    if (stepped.landedHard) this.burst(PLAYER.x + 20, WORLD.ground, '#8f96d8', 6, 1.8);

    this.scrollFar = (this.scrollFar + worldSpeed * 0.18) % WORLD.width;
    this.scrollMid = (this.scrollMid + worldSpeed * 0.45) % WORLD.width;
    this.scrollGround = (this.scrollGround + worldSpeed) % 64;

    this.spawnIn -= 1;
    if (this.spawnIn <= 0) this.spawnObstacle();
    this.coinIn -= 1;
    if (this.coinIn <= 0) this.spawnCoins();
    this.powerIn -= 1;
    if (this.powerIn <= 0) this.spawnPowerup();

    for (const obstacle of this.obstacles) {
      obstacle.x -= worldSpeed;
      if (obstacle.kind === 'drone') obstacle.bob += 0.09;
    }
    this.obstacles = this.obstacles.filter((o) => o.x > -90);

    for (const coin of this.coins) {
      coin.x -= worldSpeed;
      coin.spin += 0.12;
      if (this.frame < this.magnetUntil && !coin.taken) {
        const pull = magnetStep(coin.x, coin.y, this.player);
        coin.x += pull.dx;
        coin.y += pull.dy;
      }
    }
    this.coins = this.coins.filter((c) => c.x > -40 && !c.taken);

    for (const powerup of this.powerups) {
      powerup.x -= worldSpeed;
      powerup.bob += 0.07;
    }
    this.powerups = this.powerups.filter((p) => p.x > -50);

    for (const particle of this.particles) {
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.vy += 0.14;
      particle.life -= 1;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const obstacle of this.obstacles) {
      const rect: Rect =
        obstacle.kind === 'drone'
          ? { ...obstacle, y: obstacle.y + Math.sin(obstacle.bob) * 5 }
          : obstacle;
      if (collides(this.player, rect)) {
        this.hitObstacle(obstacle);
        break;
      }
    }
    if (this.over) return;

    for (const coin of this.coins) {
      if (!coin.taken && coinCollected(coin.x, coin.y, this.player)) {
        coin.taken = true;
        this.coinCount += 1;
        this.score += COIN_POINTS;
        this.burst(coin.x, coin.y, '#ffc94d', 10, 2.6);
        this.sound.coin();
      }
    }

    this.powerups = this.powerups.filter((powerup) => {
      const y = powerup.y + Math.sin(powerup.bob) * 6;
      if (!powerupCollected(powerup.x, y, this.player)) return true;
      if (powerup.kind === 'shield') {
        this.shield = true;
        this.callbacks.onBanner('Shield on', 'Powerup');
      } else if (powerup.kind === 'magnet') {
        this.magnetUntil = this.frame + MAGNET_FRAMES;
        this.callbacks.onBanner('Magnet on', 'Powerup, 8 seconds');
      } else {
        this.slowUntil = this.frame + SLOW_FRAMES;
        this.callbacks.onBanner('Slow-mo', 'Powerup, 5 seconds');
      }
      this.burst(powerup.x, y, '#37e0c8', 24, 3.6);
      this.sound.power();
      return false;
    });

    this.emitHud();
    this.draw();
  }

  private hitObstacle(obstacle: Obstacle) {
    if (this.frame < this.invincibleUntil) return;
    this.obstacles = this.obstacles.filter((o) => o !== obstacle);
    if (this.shield) {
      this.shield = false;
      this.invincibleUntil = this.frame + SHIELD_INVINCIBLE_FRAMES;
      this.burst(PLAYER.x + 20, this.player.y + 26, '#37e0c8', 26, 4);
      this.sound.shield();
      this.callbacks.onBanner('Shield saved you', 'Powerup used');
      this.emitHud();
      return;
    }
    this.lives -= 1;
    this.invincibleUntil = this.frame + HIT_INVINCIBLE_FRAMES;
    this.burst(PLAYER.x + 20, this.player.y + 26, '#ff4d6d', 30, 4.4);
    this.sound.hit();
    this.emitHud(true);
    if (this.lives <= 0) this.gameOver();
    else this.callbacks.onBanner(`${this.lives} ${this.lives === 1 ? 'life' : 'lives'} left`, 'Ouch');
  }

  private gameOver() {
    this.over = true;
    this.running = false;
    this.stopLoop();
    this.sound.over();
    this.burst(PLAYER.x + 20, this.player.y + 26, '#ffc94d', 42, 5);
    this.emitHud(true);
    this.draw();
    this.callbacks.onGameOver({
      score: Math.floor(this.score),
      coins: this.coinCount,
      level: this.level,
    });
  }

  /* ---------------- spawning ---------------- */

  private spawnObstacle() {
    const pattern = obstaclePattern(this.level, Math.random());
    const startX = WORLD.width + 40;
    if (pattern === 'drone') {
      this.obstacles.push({
        kind: 'drone',
        x: startX,
        y: WORLD.ground - 96 - Math.random() * 26,
        width: 52,
        height: 30,
        bob: Math.random() * 6,
      });
    } else if (pattern === 'double-block') {
      const first = 40 + Math.random() * 26;
      this.obstacles.push({ kind: 'block', x: startX, y: WORLD.ground - first, width: 30, height: first, bob: 0 });
      const second = 40 + Math.random() * 26;
      this.obstacles.push({ kind: 'block', x: startX + 58, y: WORLD.ground - second, width: 30, height: second, bob: 0 });
    } else if (pattern === 'spike') {
      const height = 34 + Math.random() * 18;
      this.obstacles.push({ kind: 'spike', x: startX, y: WORLD.ground - height, width: 44, height, bob: 0 });
    } else {
      const height = 44 + Math.random() * 44;
      this.obstacles.push({
        kind: 'block',
        x: startX,
        y: WORLD.ground - height,
        width: 28 + Math.random() * 22,
        height,
        bob: 0,
      });
    }
    this.spawnIn = obstacleGapFrames(this.level, this.difficulty, Math.random());
  }

  private spawnCoins() {
    const arc = Math.random() < 0.55;
    const count = 5;
    const startX = WORLD.width + 40;
    for (let i = 0; i < count; i += 1) {
      const y = arc
        ? WORLD.ground - 70 - Math.sin((i / (count - 1)) * Math.PI) * 95
        : WORLD.ground - 56;
      this.coins.push({ x: startX + i * 42, y, r: 11, taken: false, spin: Math.random() * 6 });
    }
    this.coinIn = 240 + Math.random() * 260;
  }

  private spawnPowerup() {
    const kinds: PowerupKind[] = ['shield', 'magnet', 'slow'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    this.powerups.push({
      kind,
      x: WORLD.width + 40,
      y: WORLD.ground - 120 - Math.random() * 70,
      r: 16,
      bob: Math.random() * 6,
    });
    this.powerIn = 620 + Math.random() * 420;
  }

  private burst(x: number, y: number, color: string, count: number, power: number) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = (0.6 + Math.random()) * power;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - 1.4,
        life: 26 + Math.random() * 22,
        max: 48,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  /* ---------------- drawing ---------------- */

  private drawSkyline(offset: number, baseY: number, maxH: number, color: string, seedStep: number) {
    const { ctx } = this;
    ctx.fillStyle = color;
    for (let x = -offset; x < WORLD.width; x += seedStep) {
      const idx = Math.round((x + offset) / seedStep);
      const h = 40 + ((idx * 73) % maxH);
      const w = seedStep - 14;
      ctx.fillRect(x, baseY - h, w, h);
      ctx.fillStyle = 'rgba(255,201,77,.55)';
      for (let wy = baseY - h + 12; wy < baseY - 12; wy += 20) {
        if ((idx * 31 + wy) % 3 === 0) ctx.fillRect(x + 8, wy, 5, 7);
        if ((idx * 17 + wy) % 4 === 0) ctx.fillRect(x + w - 14, wy, 5, 7);
      }
      ctx.fillStyle = color;
    }
  }

  private draw() {
    const { ctx } = this;
    const { width: W, height: H, ground: GROUND } = WORLD;
    ctx.clearRect(0, 0, W, H);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0a0d26');
    sky.addColorStop(0.65, '#1b1250');
    sky.addColorStop(1, '#241040');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    /* stars, far parallax layer */
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    for (let i = 0; i < 70; i += 1) {
      const sx = (((i * 137 - this.scrollFar * 2) % W) + W) % W;
      const sy = ((i * 53) % 200) + 8;
      ctx.globalAlpha = 0.35 + (i % 5) / 8;
      const size = i % 7 === 0 ? 3 : 2;
      ctx.fillRect(sx, sy, size, size);
    }
    ctx.globalAlpha = 1;

    /* moon */
    ctx.save();
    ctx.shadowBlur = 34;
    ctx.shadowColor = '#cfd6ff';
    ctx.fillStyle = '#e8ebff';
    ctx.beginPath();
    ctx.arc(W - 130 - this.scrollFar * 0.15, 74, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#c9cff2';
    ctx.beginPath();
    ctx.arc(W - 142 - this.scrollFar * 0.15, 64, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(W - 118 - this.scrollFar * 0.15, 84, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    /* two parallax skylines with lit windows */
    this.drawSkyline(this.scrollFar, GROUND, 150, '#171238', 92);
    this.drawSkyline(this.scrollMid, GROUND, 105, '#221758', 74);

    /* ground plus scrolling neon grid */
    ctx.fillStyle = '#0d0f2c';
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.strokeStyle = '#37e0c8';
    ctx.lineWidth = 2;
    ctx.shadowBlur = 12;
    ctx.shadowColor = '#37e0c8';
    ctx.beginPath();
    ctx.moveTo(0, GROUND);
    ctx.lineTo(W, GROUND);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(123,92,255,.5)';
    ctx.lineWidth = 1;
    for (let gx = -this.scrollGround; gx < W; gx += 64) {
      ctx.beginPath();
      ctx.moveTo(gx, GROUND + 4);
      ctx.lineTo(gx - 18, H);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, GROUND + 24);
    ctx.lineTo(W, GROUND + 24);
    ctx.stroke();

    /* coins */
    for (const coin of this.coins) {
      const squash = Math.abs(Math.cos(coin.spin)) * 0.7 + 0.3;
      ctx.save();
      ctx.shadowBlur = 14;
      ctx.shadowColor = '#ffc94d';
      ctx.fillStyle = '#ffc94d';
      ctx.beginPath();
      ctx.ellipse(coin.x, coin.y, coin.r * squash, coin.r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a8740a';
      ctx.font = 'bold 12px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('c', coin.x, coin.y + 1);
      ctx.restore();
    }

    /* powerups */
    for (const powerup of this.powerups) {
      const y = powerup.y + Math.sin(powerup.bob) * 6;
      ctx.save();
      ctx.shadowBlur = 20;
      ctx.shadowColor = POWERUP_COLORS[powerup.kind];
      ctx.strokeStyle = POWERUP_COLORS[powerup.kind];
      ctx.lineWidth = 3;
      ctx.fillStyle = 'rgba(10,13,38,.9)';
      ctx.beginPath();
      ctx.arc(powerup.x, y, powerup.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POWERUP_COLORS[powerup.kind];
      ctx.font = 'bold 16px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(POWERUP_LETTERS[powerup.kind], powerup.x, y + 1);
      ctx.restore();
    }

    /* obstacles and drones */
    for (const obstacle of this.obstacles) {
      ctx.save();
      if (obstacle.kind === 'drone') {
        const y = obstacle.y + Math.sin(obstacle.bob) * 5;
        ctx.shadowBlur = 16;
        ctx.shadowColor = '#ff4d6d';
        ctx.fillStyle = '#3a1030';
        ctx.strokeStyle = '#ff4d6d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(obstacle.x, y, obstacle.width, obstacle.height, 12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ff4d6d';
        ctx.beginPath();
        ctx.arc(obstacle.x + 14, y + 15, 5, 0, Math.PI * 2);
        ctx.fill();
        const rotor = Math.sin(this.frame * 0.9) * 12;
        ctx.strokeStyle = 'rgba(255,255,255,.75)';
        ctx.beginPath();
        ctx.moveTo(obstacle.x + 10 - rotor * 0.3, y - 5);
        ctx.lineTo(obstacle.x + 42 + rotor * 0.3, y - 5);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(obstacle.x + 26, y - 5);
        ctx.lineTo(obstacle.x + 26, y);
        ctx.stroke();
      } else if (obstacle.kind === 'spike') {
        ctx.shadowBlur = 14;
        ctx.shadowColor = '#ff4d6d';
        ctx.fillStyle = '#ff4d6d';
        const spikes = 3;
        const sw = obstacle.width / spikes;
        for (let s = 0; s < spikes; s += 1) {
          ctx.beginPath();
          ctx.moveTo(obstacle.x + s * sw, GROUND);
          ctx.lineTo(obstacle.x + s * sw + sw / 2, GROUND - obstacle.height);
          ctx.lineTo(obstacle.x + (s + 1) * sw, GROUND);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        ctx.shadowBlur = 16;
        ctx.shadowColor = '#ff4d6d';
        ctx.fillStyle = '#2a0f2e';
        ctx.strokeStyle = '#ff4d6d';
        ctx.lineWidth = 2;
        ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
        ctx.strokeRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
        ctx.strokeStyle = 'rgba(255,77,109,.45)';
        ctx.beginPath();
        ctx.moveTo(obstacle.x, obstacle.y);
        ctx.lineTo(obstacle.x + obstacle.width, GROUND);
        ctx.moveTo(obstacle.x + obstacle.width, obstacle.y);
        ctx.lineTo(obstacle.x, GROUND);
        ctx.stroke();
      }
      ctx.restore();
    }

    /* player, with invincibility blink */
    const blink = this.frame < this.invincibleUntil && Math.floor(this.frame / 5) % 2 === 0;
    ctx.save();
    if (blink) ctx.globalAlpha = 0.35;
    const legSwing = this.player.grounded && this.running && !this.paused
      ? Math.sin(this.frame * 0.45) * 9
      : 0;
    const feetY = this.player.y + this.player.height - 2;
    ctx.shadowBlur = 20;
    ctx.shadowColor = '#37e0c8';
    ctx.fillStyle = '#37e0c8';
    ctx.beginPath();
    ctx.roundRect(PLAYER.x, this.player.y, PLAYER.width, this.player.height - 12, 12);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0b0e24';
    ctx.fillRect(PLAYER.x + 22, this.player.y + 12, 13, 8);
    ctx.fillStyle = '#fff';
    ctx.fillRect(PLAYER.x + 29, this.player.y + 14, 4, 4);
    /* scarf trail */
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.moveTo(PLAYER.x + 2, this.player.y + 16);
    ctx.lineTo(PLAYER.x - 20 - (this.running ? Math.sin(this.frame * 0.3) * 4 : 0), this.player.y + 24);
    ctx.lineTo(PLAYER.x + 2, this.player.y + 30);
    ctx.closePath();
    ctx.fill();
    /* legs */
    ctx.strokeStyle = '#37e0c8';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(PLAYER.x + 13, this.player.y + this.player.height - 12);
    ctx.lineTo(PLAYER.x + 13 + legSwing, feetY);
    ctx.moveTo(PLAYER.x + 27, this.player.y + this.player.height - 12);
    ctx.lineTo(PLAYER.x + 27 - legSwing, feetY);
    ctx.stroke();
    ctx.restore();

    if (this.shield) {
      ctx.save();
      ctx.strokeStyle = 'rgba(55,224,200,.9)';
      ctx.lineWidth = 3;
      ctx.shadowBlur = 18;
      ctx.shadowColor = '#37e0c8';
      ctx.beginPath();
      ctx.arc(
        PLAYER.x + 20,
        this.player.y + this.player.height / 2,
        42 + Math.sin(this.frame * 0.12) * 3,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();
    }
    if (this.frame < this.slowUntil) {
      ctx.fillStyle = 'rgba(123,92,255,.10)';
      ctx.fillRect(0, 0, W, H);
    }

    /* particles */
    for (const particle of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, particle.life / particle.max);
      ctx.fillStyle = particle.color;
      ctx.shadowBlur = 8;
      ctx.shadowColor = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (this.paused && this.running) {
      ctx.fillStyle = 'rgba(5,6,20,.55)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#eef0ff';
      ctx.font = 'bold 42px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('Paused', W / 2, H / 2);
      ctx.font = '16px system-ui';
      ctx.fillStyle = '#a9aede';
      ctx.fillText('Press P or Resume to keep running', W / 2, H / 2 + 34);
    }
  }
}
