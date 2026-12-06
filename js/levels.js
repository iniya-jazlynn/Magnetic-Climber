(function () {
  "use strict";

  window.MC = window.MC || {};

  const LEVELS = {
    1: {
      id: 1,
      code: "LVL 1",
      name: "Magnetic Introduction",
      shortName: "MAGNETIC INTRO",
      objective: "Use [E] magnetic attraction to cross static barriers",
      musicTrack: "level1",
      parTime: 28,
      worldWidth: 2520,
      worldHeight: 740,
      spawn: { x: 110, y: 490 },
      checkpoints: [
        { id: "L1_CP1", x: 1175, y: 422, w: 32, h: 48, spawnX: 1178, spawnY: 424 }
      ],
      exit: { x: 2300, y: 346, w: 54, h: 84 },
      signs: [
        { x: 160, y: 470, title: "MOVEMENT", text: "[A]/[D] Move · [SPACE] Jump" },
        { x: 525, y: 430, title: "MAGNETIC PULL", text: "Jump & Hold [E] in Cyan Ring" },
        { x: 1275, y: 400, title: "AIR STEERING", text: "Hold [D] + [E] to Vault Wall" },
        { x: 1715, y: 350, title: "FINAL PULL", text: "Thread the Gate to Exit" }
      ],
      platforms: [
        // World boundary walls & ceiling
        { x: 0, y: 0, w: 36, h: 740 },
        { x: 2484, y: 0, w: 36, h: 740 },
        { x: 0, y: 0, w: 2520, h: 32 },

        // Step 1: Intro & Static Barrier Vault
        { x: 36, y: 540, w: 284, h: 200 },
        { x: 420, y: 500, w: 210, h: 240 },
        // Static dividing barrier inside plasma abyss
        { x: 865, y: 390, w: 46, h: 260 },
        // Step 1 Landing Deck
        { x: 1085, y: 470, w: 315, h: 270 },

        // Step 2: Vertical Magnetic Climb & Gate Thread
        { x: 1472, y: 270, w: 50, h: 380 },
        // Narrow mid perch
        { x: 1650, y: 420, w: 135, h: 32 },
        // Static ceiling baffle & lower static barrier forming precision gate
        { x: 1885, y: 32, w: 48, h: 268 },
        { x: 1885, y: 475, w: 48, h: 175 },
        // Exit Platform
        { x: 2090, y: 430, w: 394, h: 310 }
      ],
      movingPlatforms: [],
      magnets: [
        {
          id: "L1_M1",
          label: "ALPHA",
          x: 856,
          y: 200,
          w: 68,
          h: 28,
          range: 350,
          strength: 1850,
          maxSpeed: 500,
          orientation: "ceiling"
        },
        {
          id: "L1_M2",
          label: "BETA",
          x: 1396,
          y: 150,
          w: 68,
          h: 28,
          range: 345,
          strength: 1900,
          maxSpeed: 510,
          orientation: "ceiling"
        },
        {
          id: "L1_M3",
          label: "GAMMA",
          x: 1995,
          y: 345,
          w: 68,
          h: 28,
          range: 350,
          strength: 1900,
          maxSpeed: 505,
          orientation: "ceiling"
        }
      ],
      hazards: [
        { type: "plasma_floor", x: 320, y: 620, w: 100, h: 28, label: "Plasma Trench" },
        { type: "plasma_floor", x: 630, y: 630, w: 235, h: 28, label: "Plasma Abyss" },
        { type: "plasma_floor", x: 911, y: 630, w: 174, h: 28, label: "Plasma Abyss" },
        { type: "plasma_floor", x: 1400, y: 630, w: 72, h: 28, label: "Plasma Pit" },
        { type: "plasma_floor", x: 1522, y: 630, w: 363, h: 28, label: "Reactor Floor" },
        { type: "plasma_floor", x: 1933, y: 630, w: 157, h: 28, label: "Reactor Floor" }
      ]
    },

    2: {
      id: 2,
      code: "LVL 2",
      name: "Magnetic Precision",
      shortName: "MAGNETIC PRECISION",
      objective: "Select dual targets & dodge dynamic hazards",
      musicTrack: "level2",
      parTime: 44,
      worldWidth: 2960,
      worldHeight: 760,
      spawn: { x: 96, y: 500 },
      checkpoints: [
        { id: "L2_CP1", x: 1055, y: 422, w: 32, h: 48, spawnX: 1058, spawnY: 424 },
        { id: "L2_CP2", x: 1715, y: 412, w: 32, h: 48, spawnX: 1718, spawnY: 414 }
      ],
      exit: { x: 2800, y: 276, w: 54, h: 84 },
      signs: [
        { x: 150, y: 480, title: "DUAL TARGETS", text: "Hold [A/D] + [E] to Pick Anchor" },
        { x: 430, y: 445, title: "SWITCH MID-AIR", text: "Pull N-HIGH, Release, Catch E-MID" },
        { x: 1100, y: 405, title: "HAZARD DECK", text: "Stay on Top · Time the Gate" },
        { x: 1735, y: 395, title: "FINAL GAUNTLET", text: "Thread Drones & Dual Apex" }
      ],
      platforms: [
        // Boundaries
        { x: 0, y: 0, w: 36, h: 760 },
        { x: 2924, y: 0, w: 36, h: 760 },
        { x: 0, y: 0, w: 2960, h: 32 },

        // Section 1: Dual Simultaneous Targets
        { x: 36, y: 550, w: 224, h: 210 },
        { x: 350, y: 510, w: 160, h: 250 },
        // Central static divider pillar beneath rotating hazard
        { x: 722, y: 470, w: 46, h: 195 },
        // Narrow landing pad
        { x: 1015, y: 470, w: 145, h: 290 },

        // Section 2: Narrow Perch after Moving Platform & Timed Gate
        { x: 1680, y: 460, w: 112, h: 300 },

        // Section 3: High Narrow Perch after Dual Apex
        { x: 2330, y: 390, w: 108, h: 32 },
        // Exit Platform
        { x: 2660, y: 360, w: 264, h: 400 }
      ],
      movingPlatforms: [
        {
          startX: 1215,
          startY: 475,
          endX: 1470,
          endY: 435,
          w: 112,
          h: 24,
          speed: 1.35,
          phase: 0,
          dangerousEdges: true
        },
        {
          startX: 2045,
          startY: 485,
          endX: 2225,
          endY: 485,
          w: 106,
          h: 24,
          speed: 1.55,
          phase: 1.4,
          dangerousEdges: true
        }
      ],
      magnets: [
        // Dual Simultaneous Pair 1
        {
          id: "L2_M1",
          label: "N-HIGH",
          x: 640,
          y: 175,
          w: 64,
          h: 28,
          range: 365,
          strength: 1950,
          maxSpeed: 525,
          orientation: "ceiling"
        },
        {
          id: "L2_M2",
          label: "E-MID",
          x: 885,
          y: 325,
          w: 64,
          h: 28,
          range: 395,
          strength: 1950,
          maxSpeed: 520,
          orientation: "node"
        },
        // Dual Simultaneous Pair 2
        {
          id: "L2_M3",
          label: "APEX-1",
          x: 1860,
          y: 175,
          w: 64,
          h: 28,
          range: 355,
          strength: 1950,
          maxSpeed: 525,
          orientation: "ceiling"
        },
        {
          id: "L2_M4",
          label: "APEX-2",
          x: 2150,
          y: 205,
          w: 64,
          h: 28,
          range: 360,
          strength: 1950,
          maxSpeed: 525,
          orientation: "ceiling"
        },
        // Final Extraction Magnet
        {
          id: "L2_M5",
          label: "EXTRACT",
          x: 2515,
          y: 145,
          w: 68,
          h: 28,
          range: 355,
          strength: 2000,
          maxSpeed: 530,
          orientation: "ceiling"
        }
      ],
      hazards: [
        // Floor plasma
        { type: "plasma_floor", x: 260, y: 650, w: 90, h: 28, label: "Plasma Trench" },
        { type: "plasma_floor", x: 510, y: 650, w: 212, h: 28, label: "Plasma Abyss" },
        { type: "plasma_floor", x: 768, y: 650, w: 247, h: 28, label: "Plasma Abyss" },
        { type: "plasma_floor", x: 1160, y: 650, w: 520, h: 28, label: "Reactor Trench" },
        { type: "plasma_floor", x: 1792, y: 650, w: 868, h: 28, label: "Core Abyss" },

        // Rotating Hazard 1 (between N-HIGH and E-MID)
        {
          type: "rotating_hazard",
          cx: 745,
          cy: 398,
          radius: 56,
          orbRadius: 10,
          arms: 2,
          omega: 2.0,
          label: "Rotating Plasma Blade"
        },

        // Timed Moving Barrier before Perch
        {
          type: "timed_barrier",
          startX: 1622,
          startY: 165,
          endX: 1622,
          endY: 375,
          w: 26,
          h: 108,
          speed: 1.85,
          phase: 0,
          label: "Timed Laser Gate"
        },

        // Moving Obstacle 1 (Patrol Drone)
        {
          type: "moving_obstacle",
          startX: 1945,
          startY: 265,
          endX: 1945,
          endY: 465,
          w: 32,
          h: 52,
          speed: 2.05,
          phase: 0,
          label: "Patrol Drone"
        },

        // Rotating Hazard 2 (between APEX-1 and APEX-2)
        {
          type: "rotating_hazard",
          cx: 2045,
          cy: 358,
          radius: 54,
          orbRadius: 10,
          arms: 3,
          omega: -1.9,
          label: "Tri-Blade Rotor"
        },

        // Moving Obstacle 2 (Final Vault Drone)
        {
          type: "moving_obstacle",
          startX: 2525,
          startY: 235,
          endX: 2525,
          endY: 415,
          w: 32,
          h: 50,
          speed: 2.2,
          phase: 1.1,
          label: "Extraction Drone"
        }
      ]
    }
  };

  window.MC.LEVELS = LEVELS;
})();
