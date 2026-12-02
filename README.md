# G0048: Magnetic Climber

**Magnetic Climber** is a challenging 2D sci-fi precision platformer built with HTML5 Canvas, CSS3, and Vanilla JavaScript. Master electromagnetic attraction to swing across plasma trenches, steer around industrial barriers, thread rotating hazards, and escape both facility sectors.

## Features

- **Core Magnetic Attraction System**: Controlled electromagnetic pull force with smooth acceleration, directional air steering, range detection, target-lock indicators, dual-target arbitration, and magnetic release jumps.
- **2 Handcrafted Playable Levels**:
  - **Level 1 — Magnetic Introduction**: Two-step progression teaching magnetic surface identification, attraction control, and navigating static barriers.
  - **Level 2 — Magnetic Precision**: Unlocks after clearing Level 1; features dual simultaneous magnetic targets, moving obstacles, rotating plasma blades, timed laser barriers, and electrified moving platforms.
- **Complete UI/UX & Progression**: Main Menu, Level Selection, How to Play, Settings, Credits, HUD, Pause, Game Over, Level Completion, and Final Victory screens with `localStorage` persistence.
- **Procedural Graphics & Web Audio**: Articulated animated climber character, parallax sci-fi facility backdrop, energy tethers & particle effects, and Web Audio API sound effects + adaptive background music.

## Controls

- `A` / `Left Arrow`: Move left & steer left during attraction
- `D` / `Right Arrow`: Move right & steer right during attraction
- `Space`: Jump / Magnetic release jump
- `E`: Activate magnetic attraction (Hold by default; configurable to Toggle in Settings)
- `R`: Restart current level
- `ESC`: Pause / Resume

## Running Locally

### Option 1: Direct Browser Launch
Open `index.html` directly in any modern desktop browser (Chrome, Edge, Firefox).

### Option 2: Local HTTP Server (Recommended)
Using Node.js from the project directory:

```bash
npx --yes serve .
```

Or run a quick built-in Node static server and visit `http://localhost:8080`.

## Project Structure

```
Magnetic-Climber/
├── index.html
├── style.css
├── README.md
├── assets/
│   ├── manifest.json
│   └── sprites/emblem.svg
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
