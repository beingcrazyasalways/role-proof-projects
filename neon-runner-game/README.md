# Neon Runner - Canvas Game Demo

A complete endless runner in one static HTML file. No game engine, no image or audio assets,
no build step. Open `index.html` and press Start.

## What works

- Levels: score drives the level, each level up shows a banner, raises the speed and unlocks
  nastier patterns. Drones arrive at level 2, double blocks at level 3
- Enemies: ground blocks, ground spikes, and flying drones at head height that you duck under
  instead of jumping into
- Powerups: shield absorbs one hit, magnet pulls nearby coins in for 8 seconds, slow-mo slows
  the world for 5 seconds while your jump stays normal
- Coins in arcs and lines, worth points, with a coin counter in the HUD
- Three lives with a short invincibility blink after each hit, forgiving collision boxes
- Parallax background: star field, moon, two skyline layers with lit windows and a scrolling
  neon ground grid, all drawn in code
- Particles on jump, landing, coin pickup, powerup, shield save, hit and level up
- Sound: WebAudio beeps generated in code for jump, coin, powerup, hit, shield, level up and
  game over. Sound starts only from a button press, never autoplays, and can be muted
- Pause and restart buttons, auto-pause when the tab is hidden, game over screen with final
  score, coins and level
- Local leaderboard: name entry on game over, top 10 in localStorage, your latest entry
  highlighted. Three seeded sample rows are labelled DEMO so the board is not empty at first
- Controls: Space or Arrow Up to jump, Arrow Down to duck (fast-fall in the air), P pause,
  R restart, M mute. On phone, tap the game to jump and hold the Duck button under drones
- Settings: Chill, Normal and Turbo difficulty (starting speed, speed gain and obstacle gap),
  plus a sound on or off selector. Difficulty applies on the next start or restart
- HUD: score, coins, lives, level and best score, best persisted in localStorage
- Responsive canvas that scales to phone width while keeping the full play field visible

## Tech

requestAnimationFrame game loop, canvas 2D rendering, gravity and jump physics, AABB style
collision with forgiving insets, deterministic parallax layers, WebAudio oscillator sound
effects. Scores and the leaderboard live only in this browser. There is no server, no account
and no tracking, so the leaderboard is a this-device board, not a global one.
