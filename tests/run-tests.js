"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");

function createMockEnvironment() {
  const elements = new Map();
  function makeElement(id) {
    const listeners = {};
    const classSet = new Set();
    return {
      id,
      textContent: "",
      value: "",
      checked: false,
      disabled: false,
      style: {},
      attributes: {},
      classList: {
        add: (...cls) => cls.forEach((c) => classSet.add(c)),
        remove: (...cls) => cls.forEach((c) => classSet.delete(c)),
        toggle: (c, force) => {
          if (force === undefined) {
            if (classSet.has(c)) classSet.delete(c);
            else classSet.add(c);
          } else if (force) classSet.add(c);
          else classSet.delete(c);
        },
        contains: (c) => classSet.has(c)
      },
      setAttribute: (k, v) => { elAttr(k, v); },
      addEventListener: (ev, fn) => {
        listeners[ev] = listeners[ev] || [];
        listeners[ev].push(fn);
      },
      dispatchEvent: (ev, payload = {}) => {
        (listeners[ev] || []).forEach((fn) => fn(payload));
      },
      querySelector: () => null,
      getContext: () => new Proxy({}, {
        get: (_, prop) => {
          if (prop === "measureText") return () => ({ width: 100 });
          if (prop === "createLinearGradient" || prop === "createRadialGradient") {
            return () => ({ addColorStop: () => {} });
          }
          return () => {};
        }
      })
    };
    function elAttr(k, v) {
      // Stored on returned object if needed
    }
  }

  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  for (const m of html.matchAll(/id="([^"]+)"/g)) {
    elements.set(m[1], makeElement(m[1]));
  }

  const storeMap = new Map();
  global.window = {
    MC: {},
    devicePixelRatio: 1,
    localStorage: {
      getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
      setItem: (k, v) => storeMap.set(k, String(v))
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    requestAnimationFrame: () => 1,
    setInterval: () => 1,
    clearInterval: () => {}
  };
  global.document = {
    getElementById: (id) => elements.get(id) || makeElement(id),
    addEventListener: () => {},
    fullscreenElement: null,
    documentElement: {}
  };
  global.performance = { now: () => 0 };

  const loadOrder = [
    "js/storage.js",
    "js/audioManager.js",
    "js/inputManager.js",
    "js/collision.js",
    "js/particles.js",
    "js/hazards.js",
    "js/magneticSystem.js",
    "js/physics.js",
    "js/player.js",
    "js/levels.js",
    "js/scoreSystem.js",
    "js/ui.js",
    "js/game.js"
  ];
  for (const f of loadOrder) {
    eval(fs.readFileSync(path.join(root, f), "utf8"));
  }

  return { elements, storeMap, html };
}

function testAssetAndDomIntegrity(html) {
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  for (const r of refs) {
    assert(fs.existsSync(path.join(root, r)), `Missing referenced file: ${r}`);
  }
  const htmlIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  for (const f of fs.readdirSync(path.join(root, "js"))) {
    const code = fs.readFileSync(path.join(root, "js", f), "utf8");
    for (const m of code.matchAll(/getElementById\("([^"]+)"\)/g)) {
      assert(htmlIds.has(m[1]), `Missing DOM ID ${m[1]} referenced in ${f}`);
    }
  }
}

function testCollisionAndCornerCorrection() {
  const { Collision } = window.MC;
  const solids = [{ x: 100, y: 100, w: 80, h: 40 }];
  const entity = { x: 80, y: 63, w: 28, h: 42, vx: 200, vy: 0, onGround: false };
  Collision.resolveHorizontal(entity, solids);
  assert.strictEqual(entity.y, 100 - 42, "Should step up <=7px ledge corner cleanly");
  assert.strictEqual(entity.vx, 200, "Should preserve horizontal speed on corner step-up");
}

function testMagneticDualTargetingAndCycling() {
  const { LEVELS, Player, MagneticSystem } = window.MC;
  const lvl2 = LEVELS[2];
  const p = new Player(545, 410);
  const mag = new MagneticSystem();
  mag.loadSurfaces(lvl2.magnets);

  const mkInput = (opts = {}) => ({
    isLeft: () => Boolean(opts.left),
    isRight: () => Boolean(opts.right),
    isJumpHeld: () => false,
    wasJumpPressed: () => false,
    isMagnetHeld: () => Boolean(opts.magnet),
    wasMagnetPressed: () => false,
    wasCycleTargetPressed: () => Boolean(opts.cycle)
  });

  mag.update(1 / 60, p, mkInput({ left: true }), { magneticMode: "hold" });
  assert.strictEqual(mag.inRangeTargets.length, 2, "Dual magnets must both be in range");
  assert.strictEqual(mag.candidateTarget.label, "N-HIGH", "Left bias picks N-HIGH");

  mag.update(1 / 60, p, mkInput({ right: true }), { magneticMode: "hold" });
  assert.strictEqual(mag.candidateTarget.label, "E-MID", "Right bias picks E-MID");

  mag.update(1 / 60, p, mkInput({ cycle: true }), { magneticMode: "hold" });
  assert.strictEqual(mag.candidateTarget.label, "N-HIGH", "Q cycle switches manual target");
}

function testStorageSanitizationAndScoring(storeMap) {
  const { StorageManager, ScoreSystem } = window.MC;
  storeMap.set(
    "g0048_magnetic_climber_v1",
    JSON.stringify({
      settings: { musicVolume: 99, sfxVolume: -5, magneticMode: "invalid", screenShake: false },
      progress: { unlockedLevel: 99, levels: { 1: { completed: true, bestScore: -10, bestTime: "bad", bestStars: 9 } } }
    })
  );
  const storage = new StorageManager();
  assert.strictEqual(storage.getSettings().musicVolume, 1, "Clamps musicVolume to 1");
  assert.strictEqual(storage.getSettings().sfxVolume, 0, "Clamps sfxVolume to 0");
  assert.strictEqual(storage.getSettings().magneticMode, "hold", "Falls back to hold mode");
  assert.strictEqual(storage.getSettings().screenShake, false, "Preserves false screenShake");
  assert.strictEqual(storage.getProgress().unlockedLevel, 2, "Clamps unlockedLevel to 2");
  assert.strictEqual(storage.getProgress().levels[1].bestTime, null, "Rejects NaN bestTime");
  assert.strictEqual(storage.getProgress().levels[1].bestStars, 3, "Clamps bestStars to 3");

  const sc = new ScoreSystem();
  sc.reset(30);
  sc.elapsedTime = 20;
  sc.awardTargetReached(250);
  const summary = sc.finalizeLevel(1, 3);
  assert.strictEqual(summary.stars, 3, "Clean fast run awards 3 stars");
  assert.strictEqual(ScoreSystem.formatStars(summary.stars), "★★★");
}

function runLevelBot(levelId, scriptFn) {
  const { LEVELS, Player, HazardManager, MagneticSystem, PhysicsEngine, Collision } = window.MC;
  const lvl = LEVELS[levelId];
  const p = new Player(lvl.spawn.x, lvl.spawn.y);
  const hz = new HazardManager();
  hz.load(lvl.hazards, lvl.movingPlatforms);
  const mag = new MagneticSystem();
  mag.loadSurfaces(lvl.magnets);
  const phys = new PhysicsEngine();
  const dt = 1 / 60;
  const reachedTargets = [];

  for (let frame = 0; frame < 60 * 35; frame++) {
    const t = frame * dt;
    const cmd = scriptFn(p, mag, hz, t, reachedTargets);
    const input = {
      isLeft: () => Boolean(cmd.left),
      isRight: () => Boolean(cmd.right),
      isJumpHeld: () => Boolean(cmd.jump),
      wasJumpPressed: () => Boolean(cmd.jumpPressed),
      isMagnetHeld: () => Boolean(cmd.magnet),
      wasMagnetPressed: () => Boolean(cmd.magnetPressed),
      wasCycleTargetPressed: () => false
    };

    hz.update(dt);
    const solids = lvl.platforms.concat(hz.movingPlatforms);
    mag.update(dt, p, input, { magneticMode: "hold" }, {
      onTargetReached: (target) => reachedTargets.push(target.label)
    });
    phys.stepPlayer(dt, p, input, solids, mag, null, null);

    const hit = hz.checkPlayerCollision(p);
    assert(!hit, `Level ${levelId} bot hit ${hit} at (${Math.round(p.x)}, ${Math.round(p.y)})`);
    assert(p.y <= lvl.worldHeight + 40, `Level ${levelId} bot fell into abyss`);
    if (Collision.rectsOverlap(p, lvl.exit)) {
      return { time: t, reachedTargets };
    }
  }
  assert.fail(`Level ${levelId} bot timed out`);
}

function testBothLevelsCompletable() {
  const l1 = runLevelBot(1, (p, mag, hz, t, reached) => {
    const cx = p.x + p.w / 2;
    const cmd = { right: true, jump: true };
    if (p.onGround && cx > 285 && cx < 330) cmd.jumpPressed = true;
    if (p.onGround && cx > 590 && cx < 635) cmd.jumpPressed = true;
    if (cx > 635 && cx < 960 && !reached.includes("ALPHA") && mag.inRangeTargets.some((x) => x.surface.label === "ALPHA")) {
      cmd.magnet = true;
    }
    if (mag.isLatched && mag.activeTarget && mag.activeTarget.label === "ALPHA") {
      cmd.magnet = false;
      cmd.jumpPressed = true;
    }
    if (p.onGround && cx > 1345 && cx < 1405) cmd.jumpPressed = true;
    if (cx > 1340 && cx < 1560 && !reached.includes("BETA") && mag.inRangeTargets.some((x) => x.surface.label === "BETA")) {
      cmd.magnet = true;
    }
    if (mag.isLatched && mag.activeTarget && mag.activeTarget.label === "BETA") {
      cmd.magnet = false;
      cmd.jumpPressed = true;
    }
    if (p.onGround && cx > 1740 && cx < 1790) cmd.jumpPressed = true;
    if (cx > 1790 && cx < 2035 && mag.inRangeTargets.some((x) => x.surface.label === "GAMMA")) {
      cmd.magnet = true;
    }
    if (mag.isLatched && mag.activeTarget && mag.activeTarget.label === "GAMMA") {
      cmd.magnet = false;
      cmd.jumpPressed = true;
    }
    return cmd;
  });
  assert.deepStrictEqual(l1.reachedTargets, ["ALPHA", "BETA", "GAMMA"]);

  const l2 = runLevelBot(2, (p, mag, hz, t, reached) => {
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const cmd = { right: false, left: false, jump: true };

    if (cx < 500) {
      cmd.right = true;
      if (p.onGround && cx > 225 && cx < 265) cmd.jumpPressed = true;
      if (p.onGround && cx > 475 && cx < 515) cmd.jumpPressed = true;
    } else if (cx >= 500 && cx < 1060) {
      if (!reached.includes("N-HIGH")) {
        cmd.left = cx < 650;
        cmd.right = cx >= 650;
        cmd.magnet = true;
      } else if (cx < 885) {
        cmd.right = true;
        if (cx > 750 || cy > 250) cmd.magnet = true;
      } else {
        cmd.right = true;
      }
    } else if (cx >= 1060 && cx < 1690) {
      const mp = hz.movingPlatforms[0];
      const gate = hz.hazards.find((h) => h.type === "timed_barrier");
      if (cx < 1155) {
        if (mp.x < 1265 && mp.dx >= 0) {
          cmd.right = true;
          if (p.onGround && cx > 1125) cmd.jumpPressed = true;
        }
      } else if (cx < 1595) {
        const mpCenter = mp.x + mp.w / 2;
        if (p.onGround) {
          if (cx < mpCenter - 12) cmd.right = true;
          else if (cx > mpCenter + 12) cmd.left = true;
          if (mp.x > 1425 && gate.y < 185 && Math.cos(t * gate.speed + (gate.phase || 0)) < 0) {
            cmd.right = true;
            cmd.jumpPressed = true;
          }
        } else {
          cmd.right = true;
        }
      } else {
        cmd.right = true;
      }
    } else if (cx >= 1690 && cx < 2360) {
      const drone = hz.hazards.find((h) => h.label === "Patrol Drone");
      if (p.onGround && cx < 1795) {
        if (cx < 1755) cmd.right = true;
        if (cx >= 1750 && drone.y > 395) {
          cmd.right = true;
          cmd.jumpPressed = true;
        }
      } else if (!reached.includes("APEX-1")) {
        cmd.right = cx > 1860;
        cmd.magnet = true;
      } else if (!reached.includes("APEX-2")) {
        cmd.right = true;
        if (cx > 2010 || cy > 240) cmd.magnet = true;
      } else {
        cmd.right = true;
      }
    } else {
      const vDrone = hz.hazards.find((h) => h.label === "Extraction Drone");
      if (p.onGround && cx < 2440) {
        if (cx < 2410) cmd.right = true;
        if (cx >= 2405 && vDrone.y > 345) {
          cmd.right = true;
          cmd.jumpPressed = true;
        }
      } else if (!reached.includes("EXTRACT")) {
        cmd.right = true;
        cmd.magnet = true;
      } else {
        cmd.right = true;
      }
    }
    return cmd;
  });
  assert.deepStrictEqual(l2.reachedTargets, ["N-HIGH", "E-MID", "APEX-1", "APEX-2", "EXTRACT"]);
  return { l1Time: l1.time, l2Time: l2.time };
}

function testGameStateAndCheckpoints(elements, storeMap) {
  storeMap.clear();
  const game = new window.MC.Game(elements.get("game-canvas"));
  game.init();

  assert.strictEqual(game.state, "MAIN_MENU");
  assert.strictEqual(elements.get("btn-start-l2").disabled, true);

  elements.get("btn-level-select").dispatchEvent("click");
  assert.strictEqual(game.state, "LEVEL_SELECT");
  elements.get("btn-start-l1").dispatchEvent("click");
  assert.strictEqual(game.state, "PLAYING");

  // Activate checkpoint L1_CP1 and verify respawn preserves checkpoint & synced targets
  const cp = game.levelData.checkpoints[0];
  game.player.x = cp.x + 2;
  game.player.y = cp.y + 2;
  game.magnetic.surfaces[0].scored = true;
  game.score.awardTargetReached(250);
  game.update(0.016);
  assert(game.activeCheckpoint && game.activeCheckpoint.id === cp.id, "Checkpoint activated");

  // Pause freezes timer
  const tBeforePause = game.score.elapsedTime;
  elements.get("btn-hud-pause").dispatchEvent("click");
  assert.strictEqual(game.state, "PAUSED");
  game.update(1.5);
  assert(Math.abs(game.score.elapsedTime - tBeforePause) < 1e-6, "Timer frozen while paused");
  elements.get("btn-resume").dispatchEvent("click");
  assert.strictEqual(game.state, "PLAYING");

  // Death -> Retry respawns at checkpoint
  game.player.x = 1410;
  game.player.y = 635;
  game.update(0.016);
  for (let i = 0; i < 40; i++) game.update(0.02);
  assert.strictEqual(game.state, "PLAYER_DEAD");
  assert.strictEqual(elements.get("btn-retry").textContent, "RETRY CHECKPOINT");
  elements.get("btn-retry").dispatchEvent("click");
  assert.strictEqual(game.state, "PLAYING");
  assert.strictEqual(game.player.x, cp.spawnX);
  assert.strictEqual(game.magnetic.surfaces[0].scored, true, "Synced anchor preserved on checkpoint retry");

  // Complete Level 1 -> Level 2 unlocks -> Complete Level 2 -> Final Victory
  game.player.x = game.levelData.exit.x + 4;
  game.player.y = game.levelData.exit.y + 4;
  game.update(0.016);
  for (let i = 0; i < 50; i++) game.update(0.02);
  assert.strictEqual(game.state, "LEVEL_COMPLETED");
  assert.strictEqual(game.storage.isLevelUnlocked(2), true);
  assert.strictEqual(elements.get("btn-start-l2").disabled, false);

  elements.get("btn-next-level").dispatchEvent("click");
  assert.strictEqual(game.state, "PLAYING");
  assert.strictEqual(game.currentLevelId, 2);

  game.player.x = game.levelData.exit.x + 4;
  game.player.y = game.levelData.exit.y + 4;
  game.update(0.016);
  for (let i = 0; i < 50; i++) game.update(0.02);
  assert.strictEqual(game.state, "GAME_COMPLETED");
  game.render();
}

function main() {
  const { elements, storeMap, html } = createMockEnvironment();
  testAssetAndDomIntegrity(html);
  testCollisionAndCornerCorrection();
  testMagneticDualTargetingAndCycling();
  testStorageSanitizationAndScoring(storeMap);
  const bots = testBothLevelsCompletable();
  testGameStateAndCheckpoints(elements, storeMap);
  console.log(
    `ALL REGRESSION TESTS PASSED (6 suites) · L1=${bots.l1Time.toFixed(2)}s · L2=${bots.l2Time.toFixed(2)}s`
  );
}

main();
