# G0048: Magnetic Climber

**Magnetic Climber** is a challenging 2D sci-fi precision platformer built with HTML5 Canvas, CSS3, and Vanilla JavaScript. Master electromagnetic attraction to swing across plasma trenches, steer around industrial barriers, thread rotating hazards, and escape both facility sectors.

## Features

- **Core Magnetic Attraction System**: Controlled electromagnetic pull force with smooth acceleration, directional air steering, range detection, inward flux waves, target-lock indicators, dual-target arbitration (`A`/`D` bias + `Q` cycling), latch slingshot impulses, and magnetic release jumps.
- **2 Handcrafted Playable Levels**:
  - **Level 1 — Magnetic Introduction**: Two-step progression teaching magnetic surface identification, attraction control, static barriers, and a mid-level checkpoint.
  - **Level 2 — Magnetic Precision**: Unlocks after clearing Level 1; features dual simultaneous magnetic targets, two mid-level checkpoints, moving obstacles, rotating plasma blades, timed laser barriers with pre-descent warnings, and electrified moving platforms.
- **Scoring, Checkpoints & Progression**: Mid-level checkpoint respawn on Retry (or full restart with `R`), 1–3 Star mastery ratings, zero-death bonuses, HUD sector progress bar & anchor counter, and `localStorage` persistence.
- **Complete UI/UX & Accessibility**: Main Menu, Level Selection, How to Play, Settings (volume, mute, hold/toggle magnet mode, Screen Shake toggle, fullscreen), Credits, keyboard focus management, and `ESC` menu navigation.
- **Procedural Graphics & Web Audio**: HiDPI-aware canvas rendering, articulated animated climber character, multi-layer parallax sci-fi facility backdrop with reactor conduits, pooled particles, and Web Audio API SFX + adaptive music.

## Controls

- `A` / `Left Arrow`: Move left & steer left during attraction
- `D` / `Right Arrow`: Move right & steer right during attraction
- `Space`: Jump / Magnetic release jump
- `E`: Activate magnetic attraction (Hold by default; configurable to Toggle in Settings)
- `Q`: Cycle between overlapping magnetic targets in range
- `R`: Full restart of the current level
- `ESC`: Pause / Resume (or navigate back in menus)

## Running Locally

### Option 1: Direct Browser Launch
Open `index.html` directly in any modern desktop browser (Chrome, Edge, Firefox).

### Option 2: Local HTTP Server (Recommended)
Using Node.js from the project directory:

```bash
npx --yes serve .
```

Or run a quick built-in Node static server and visit `http://localhost:8080`.

## Automated Tests

Run the zero-dependency Node regression suite covering asset/DOM integrity, collision corner correction, dual-target cycling, storage sanitization, checkpoints, UI state transitions, and full playthrough bots for both levels:

```bash
npm test
```

Or directly:

```bash
node tests/run-tests.js
```

## Project Structure

```
Magnetic-Climber/
├── index.html
├── style.css
├── package.json
├── README.md
├── assets/
│   ├── manifest.json
│   └── sprites/emblem.svg
├── tests/
│   └── run-tests.js
└── js/
    ├── storage.js
    ├── audioManager.js
    ├── inputManager.js
    ├── collision.js
    ├── particles.js
    ├── hazards.js
    ├── magneticSystem.js
    ├── physics.js
    ├── player.js
    ├── levels.js
    ├── scoreSystem.js
    ├── ui.js
    ├── game.js
    └── main.js
```
