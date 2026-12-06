(function () {
  "use strict";

  window.MC = window.MC || {};

  const VIEW_W = 1280;
  const VIEW_H = 720;

  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");

      this.storage = new window.MC.StorageManager();
      this.audio = new window.MC.AudioManager(this.storage.getSettings());
      this.input = new window.MC.InputManager();
      this.particles = new window.MC.ParticleSystem();
      this.hazards = new window.MC.HazardManager();
      this.magnetic = new window.MC.MagneticSystem();
      this.physics = new window.MC.PhysicsEngine();
      this.player = new window.MC.Player();
      this.score = new window.MC.ScoreSystem();
      this.ui = new window.MC.UIManager(this.storage, this.audio);

      this.state = "MAIN_MENU";
      this.currentLevelId = 1;
      this.levelData = null;

      this.camX = 0;
      this.camY = 0;
      this.camLookX = 0;
      this.shakeTimer = 0;
      this.shakeIntensity = 0;
      this.bgTime = 0;
      this.deathReason = "";
      this.activeCheckpoint = null;
      this.activatedCheckpoints = new Set();

      // Floating score popups in world space
      this.popups = [];

      // Ambient background motes
      this.ambientMotes = Array.from({ length: 42 }, () => ({
        x: Math.random() * VIEW_W,
        y: Math.random() * VIEW_H,
        r: 1 + Math.random() * 2,
        vy: -10 - Math.random() * 18,
        alpha: 0.15 + Math.random() * 0.35
      }));

      this._lastTimestamp = 0;
      this._rafId = null;
      this.dpr = 1;
      this._loop = this._loop.bind(this);
    }

    init() {
      this.input.attach();
      this.ui.bind({
        onPlay: () => {
          const targetLvl = this.storage.isLevelUnlocked(2) && this.storage.getProgress().levels[1].completed ? 2 : 1;
          this.startLevel(this.storage.getProgress().levels[2].completed ? 1 : targetLvl);
        },
        onStartLevel: (lvlId) => this.startLevel(lvlId),
        onOpenScreen: (screenState) => this.setState(screenState),
        onPause: () => this.pauseGame(),
        onResume: () => this.resumeGame(),
        onRetry: () => this.retryFromCheckpointOrRestart(),
        onRestart: () => this.startLevel(this.currentLevelId),
        onNextLevel: () => {
          if (this.currentLevelId === 1 && this.storage.isLevelUnlocked(2)) {
            this.startLevel(2);
          }
        },
        onReturnToMenu: () => this.returnToMenu(),
        onToggleFullscreen: () => this.toggleFullscreen()
      });

      // Unlock audio on first pointer or key interaction
      const unlockOnce = () => {
        this.audio.unlock();
        window.removeEventListener("pointerdown", unlockOnce);
        window.removeEventListener("keydown", unlockOnce);
      };
      window.addEventListener("pointerdown", unlockOnce);
      window.addEventListener("keydown", unlockOnce);

      this.resizeCanvas();
      this.setState("MAIN_MENU");
      this._lastTimestamp = performance.now();
      this._rafId = window.requestAnimationFrame(this._loop);
    }

    setState(newState) {
      this.state = newState;
      this.ui.showState(newState);

      if (newState !== "PLAYING") {
        this.audio.stopMagneticHum();
      }

      if (newState === "MAIN_MENU" || newState === "LEVEL_SELECT" || newState === "INSTRUCTIONS" || newState === "CREDITS") {
        this.audio.setMusicTrack("menu");
      }
    }

    startLevel(levelId) {
      if (!this.storage.isLevelUnlocked(levelId)) return;
      const lvl = window.MC.LEVELS && window.MC.LEVELS[levelId];
      if (!lvl || !lvl.spawn || !lvl.exit || !Array.isArray(lvl.platforms)) return;

      this.currentLevelId = levelId;
      this.levelData = lvl;
      this.deathReason = "";
      this.activeCheckpoint = null;
      this.activatedCheckpoints = new Set();
      this.popups = [];

      this.player.reset(lvl.spawn.x, lvl.spawn.y);
      this.magnetic.loadSurfaces(lvl.magnets);
      this.hazards.load(lvl.hazards, lvl.movingPlatforms);
      this.particles.clear();
      this.score.reset(lvl.parTime);

      this.camX = Math.max(0, Math.min(lvl.worldWidth - VIEW_W, this.player.x - VIEW_W * 0.35));
      this.camY = Math.max(0, Math.min(lvl.worldHeight - VIEW_H, this.player.y - VIEW_H * 0.5));
      this.camLookX = 0;
      this.shakeTimer = 0;

      this.ui.setLevelInfo(lvl);
      this.ui.updateHUD(0, 0, this.magnetic.getStatusInfo(), this._getProgressInfo());

      this.audio.setMusicTrack(lvl.musicTrack);
      this.input.clearAll();
      this.setState("PLAYING");
    }

    retryFromCheckpointOrRestart() {
      if (!this.levelData || !this.activeCheckpoint) {
        this.startLevel(this.currentLevelId);
        return;
      }
      const cp = this.activeCheckpoint;
      this.deathReason = "";
      this.player.reset(cp.spawnX, cp.spawnY);
      this.magnetic.resetActiveState();
      this.particles.clear();
      this.shakeTimer = 0;

      this.camX = Math.max(0, Math.min(this.levelData.worldWidth - VIEW_W, this.player.x - VIEW_W * 0.35));
      this.camY = Math.max(0, Math.min(this.levelData.worldHeight - VIEW_H, this.player.y - VIEW_H * 0.5));
      this.camLookX = 0;
      this.ui.updateHUD(this.score.elapsedTime, this.score.score, this.magnetic.getStatusInfo(), this._getProgressInfo());
      this.input.clearAll();
      this.setState("PLAYING");
      this.particles.spawnRing(cp.x + cp.w / 2, cp.y + cp.h / 2, 10, 64, 0.35, "#00e5ff");
    }

    pauseGame() {
      if (this.state !== "PLAYING") return;
      this.setState("PAUSED");
    }

    resumeGame() {
      if (this.state !== "PAUSED") return;
      this.input.clearAll();
      this.setState("PLAYING");
    }

    returnToMenu() {
      this.levelData = null;
      this.resizeCanvas();
      this.setState("MAIN_MENU");
    }

    toggleFullscreen() {
      const shell = document.getElementById("game-shell") || document.documentElement;
      if (!document.fullscreenElement) {
        if (shell.requestFullscreen) {
          shell.requestFullscreen().catch(() => {});
        }
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }

    _getProgressInfo() {
      if (!this.levelData) return { synced: 0, total: 0, progressPct: 0 };
      const total = this.magnetic.surfaces.length;
      let synced = 0;
      for (let i = 0; i < total; i++) {
        if (this.magnetic.surfaces[i].scored) synced++;
      }
      const startX = this.levelData.spawn.x;
      const endX = this.levelData.exit.x;
      const span = Math.max(1, endX - startX);
      const progressPct = ((this.player.x - startX) / span) * 100;
      return { synced, total, progressPct };
    }

    addPopup(x, y, text, color = "#7df3ff") {
      this.popups.push({ x, y, text, color, life: 1.0, maxLife: 1.0 });
    }

    _loop(timestamp) {
      const rawDt = (timestamp - this._lastTimestamp) / 1000;
      this._lastTimestamp = timestamp;
      const dt = Math.min(0.033, Math.max(0.001, rawDt));

      this.update(dt);
      this.render();

      this.input.clearTransient();
      this._rafId = window.requestAnimationFrame(this._loop);
    }

    update(dt) {
      this.bgTime += dt;

      // Ambient motes update regardless of menu/play
      for (let i = 0; i < this.ambientMotes.length; i++) {
        const m = this.ambientMotes[i];
        m.y += m.vy * dt;
        if (m.y < -10) {
          m.y = VIEW_H + 10;
          m.x = Math.random() * VIEW_W;
        }
      }

      // Global shortcut checks per state
      if (this.input.wasPausePressed()) {
        if (this.state === "PLAYING") {
          this.pauseGame();
          return;
        } else if (this.state === "PAUSED") {
          this.resumeGame();
          return;
        } else if (this.state === "SETTINGS") {
          this.setState(this.ui.settingsReturnScreen || "MAIN_MENU");
          return;
        } else if (this.state === "LEVEL_SELECT" || this.state === "INSTRUCTIONS" || this.state === "CREDITS") {
          this.resizeCanvas();
      this.setState("MAIN_MENU");
          return;
        }
      }

      if (this.input.wasRestartPressed()) {
        if (this.state === "PLAYING" || this.state === "PAUSED" || this.state === "PLAYER_DEAD") {
          this.startLevel(this.currentLevelId);
          return;
        }
      }

      if (this.state !== "PLAYING" || !this.levelData) {
        return;
      }

      // Shake decay
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      }

      // Floating popups
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const p = this.popups[i];
        p.y -= 32 * dt;
        p.life -= dt;
        if (p.life <= 0) this.popups.splice(i, 1);
      }

      // Handle terminal animation delays before showing Game Over / Level Complete modal
      if (this.player.dead) {
        this.particles.update(dt);
        this.player.updateAnimation(dt, this.magnetic);
        if (this.player.deathTimer <= 0) {
          this.ui.showGameOver(this.deathReason, this.score.score, this.score.elapsedTime, Boolean(this.activeCheckpoint));
          this.setState("PLAYER_DEAD");
        }
        return;
      }

      if (this.player.victory) {
        this.particles.update(dt);
        this.player.updateAnimation(dt, this.magnetic);
        if (this.player.victoryTimer <= 0) {
          this._finishLevelVictory();
        }
        return;
      }

      // Active gameplay update
      this.score.updateTimer(dt);
      this.hazards.update(dt);

      const solids = this.levelData.platforms.concat(this.hazards.movingPlatforms);
      const settings = this.storage.getSettings();

      this.magnetic.update(dt, this.player, this.input, settings, {
        onActivate: (target, px, py) => {
          this.score.recordActivation();
          this.audio.playMagActivate();
          this.particles.spawnRing(px, py, 8, 52, 0.28, "#00e5ff");
          this.particles.spawnRing(target.ax, target.ay, 12, 60, 0.3, "#7df3ff");
        },
        onTargetReached: (target) => {
          this.score.awardTargetReached(250);
          this.audio.playMagTargetReached();
          this.particles.spawnRing(target.ax, target.ay, 10, 74, 0.35, "#22e58b");
          this.addPopup(target.ax, target.y - 16, "+250 SYNC", "#22e58b");
        },
        onTargetCycle: (target) => {
          this.audio.playTargetCycle();
          this.particles.spawnRing(target.ax, target.ay, 8, 42, 0.24, "#00e5ff");
        }
      });

      this.physics.stepPlayer(
        dt,
        this.player,
        this.input,
        solids,
        this.magnetic,
        this.audio,
        this.particles
      );

      // Update magnetic audio hum & attraction particles
      if (this.magnetic.isAttracting && this.magnetic.activeTarget) {
        const px = this.player.x + this.player.w / 2;
        const py = this.player.y + this.player.h / 2;
        const t = this.magnetic.activeTarget;
        const dist = Math.hypot(t.ax - px, t.ay - py);
        const ratio = Math.max(0, Math.min(1, 1 - dist / t.range));
        this.audio.updateMagneticHum(true, ratio);
        this.particles.addTrailPoint(px, py);
        if (Math.random() < 0.75) {
          this.particles.emitMagneticStream(px, py, t.ax, t.ay);
        }
      } else {
        this.audio.updateMagneticHum(false);
      }

      this.particles.update(dt);
      this.player.updateAnimation(dt, this.magnetic);

      // Check hazard collision or out-of-bounds fall
      const hazardHit = this.hazards.checkPlayerCollision(this.player);
      if (hazardHit || this.player.y > this.levelData.worldHeight + 40) {
        this.deathReason = hazardHit || "Abyss Fall";
        this.score.recordDeath();
        this.player.die();
        this.audio.stopMagneticHum();
        this.audio.playDeath();
        this.particles.emitDeathBurst(this.player.x + this.player.w / 2, this.player.y + this.player.h / 2);
        this.shakeTimer = 0.28;
        this.shakeIntensity = 9;
        return;
      }

      // Check checkpoint activation
      const checkpoints = this.levelData.checkpoints || [];
      for (let i = 0; i < checkpoints.length; i++) {
        const cp = checkpoints[i];
        if (!this.activatedCheckpoints.has(cp.id) && window.MC.Collision.rectsOverlap(this.player, cp)) {
          this.activatedCheckpoints.add(cp.id);
          this.activeCheckpoint = cp;
          this.audio.playCheckpoint();
          this.particles.spawnRing(cp.x + cp.w / 2, cp.y + cp.h / 2, 8, 68, 0.4, "#22e58b");
          this.addPopup(cp.x + cp.w / 2, cp.y - 12, "CHECKPOINT", "#22e58b");
        }
      }

      // Check exit portal reached
      if (window.MC.Collision.rectsOverlap(this.player, this.levelData.exit)) {
        this.player.win();
        this.audio.stopMagneticHum();
        if (this.currentLevelId === 2) {
          this.audio.playVictory();
        } else {
          this.audio.playLevelComplete();
        }
        this.particles.spawnRing(
          this.levelData.exit.x + this.levelData.exit.w / 2,
          this.levelData.exit.y + this.levelData.exit.h / 2,
          12,
          96,
          0.55,
          "#22e58b"
        );
        return;
      }

      // Smooth camera tracking with damped velocity look-ahead & vertical deadzone
      const desiredLookX = Math.max(-115, Math.min(115, this.player.vx * 0.28 + this.player.facing * 26));
      this.camLookX += (desiredLookX - this.camLookX) * Math.min(1, dt * 4.5);

      const targetCamX = this.player.x + this.player.w / 2 + this.camLookX - VIEW_W * 0.44;
      const idealCamY = this.player.y + this.player.h / 2 - VIEW_H * 0.54;
      const deadzoneY = 42;
      let targetCamY = this.camY;
      if (idealCamY > this.camY + deadzoneY) {
        targetCamY = idealCamY - deadzoneY;
      } else if (idealCamY < this.camY - deadzoneY) {
        targetCamY = idealCamY + deadzoneY;
      }

      const maxCamX = Math.max(0, this.levelData.worldWidth - VIEW_W);
      const maxCamY = Math.max(0, this.levelData.worldHeight - VIEW_H);

      const clampedX = Math.max(0, Math.min(maxCamX, targetCamX));
      const clampedY = Math.max(0, Math.min(maxCamY, targetCamY));

      const camSmooth = Math.min(1, dt * 7.5);
      this.camX += (clampedX - this.camX) * camSmooth;
      this.camY += (clampedY - this.camY) * Math.min(1, dt * 5.8);

      // Sync HUD
      this.ui.updateHUD(this.score.elapsedTime, this.score.score, this.magnetic.getStatusInfo(), this._getProgressInfo());
    }

    _finishLevelVictory() {
      const summary = this.score.finalizeLevel(this.currentLevelId, this.levelData.magnets.length);
      this.storage.recordLevelCompletion(this.currentLevelId, summary.finalScore, summary.elapsedTime, summary.stars);

      if (this.currentLevelId === 2) {
        const prog = this.storage.getProgress();
        const totalCareer = prog.levels[1].bestScore + prog.levels[2].bestScore;
        this.ui.showFinalVictory(summary, totalCareer);
        this.setState("GAME_COMPLETED");
      } else {
        this.ui.showLevelComplete(this.currentLevelId, summary);
        this.setState("LEVEL_COMPLETED");
      }
    }

    resizeCanvas() {
      const dpr = Math.max(1, Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1));
      if (this.dpr !== dpr || this.canvas.width !== VIEW_W * dpr || this.canvas.height !== VIEW_H * dpr) {
        this.dpr = dpr;
        this.canvas.width = VIEW_W * dpr;
        this.canvas.height = VIEW_H * dpr;
      }
    }

    // ==================== RENDERING ====================
    render() {
      const ctx = this.ctx;
      if (typeof ctx.setTransform === "function") {
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      }
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);

      this._renderBackground(ctx);

      if (!this.levelData) {
        this._renderMenuBackdropEffects(ctx);
        return;
      }

      ctx.save();
      let shakeX = 0;
      let shakeY = 0;
      if (this.shakeTimer > 0 && this.storage.getSettings().screenShake !== false) {
        const mag = this.shakeIntensity * (this.shakeTimer / 0.28);
        shakeX = (Math.random() - 0.5) * mag * 2;
        shakeY = (Math.random() - 0.5) * mag * 2;
      }

      ctx.translate(-Math.round(this.camX) + shakeX, -Math.round(this.camY) + shakeY);

      this._renderSigns(ctx);
      this._renderCheckpoints(ctx);
      this.magnetic.renderFields(ctx, this.player);
      this._renderPlatforms(ctx);
      this.hazards.renderMovingPlatforms(ctx);
      this.hazards.renderHazards(ctx);
      this.magnetic.renderSurfaces(ctx);
      this._renderExitPortal(ctx);
      this.particles.render(ctx);
      this.player.render(ctx, this.magnetic);
      this._renderPopups(ctx);

      ctx.restore();
    }

    _renderBackground(ctx) {
      // Deep atmospheric sci-fi gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      if (this.currentLevelId === 2 && this.levelData) {
        bgGrad.addColorStop(0, "#080c1e");
        bgGrad.addColorStop(0.55, "#0d1633");
        bgGrad.addColorStop(1, "#070b18");
      } else {
        bgGrad.addColorStop(0, "#050a18");
        bgGrad.addColorStop(0.55, "#0a162f");
        bgGrad.addColorStop(1, "#050914");
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Parallax reactor grid
      const p1 = (this.camX * 0.15) % 80;
      const py1 = (this.camY * 0.15) % 80;
      ctx.strokeStyle = "rgba(0, 229, 255, 0.045)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = -p1; x < VIEW_W; x += 80) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, VIEW_H);
      }
      for (let y = -py1; y < VIEW_H; y += 80) {
        ctx.moveTo(0, y);
        ctx.lineTo(VIEW_W, y);
      }
      ctx.stroke();

      // Far parallax facility skyline silhouettes (parallax 0.12)
      const skyShift = (this.camX * 0.12) % 320;
      const towerHeights = [220, 310, 180, 270];
      for (let i = -1; i < 6; i++) {
        const bx = i * 320 - skyShift;
        const h = towerHeights[(i + 4) % towerHeights.length];
        const by = VIEW_H - h;
        ctx.fillStyle = "rgba(8, 16, 36, 0.72)";
        ctx.fillRect(bx + 24, by, 140, h);
        ctx.fillStyle = "rgba(0, 229, 255, 0.05)";
        ctx.fillRect(bx + 36, by + 18, 116, 3);
        ctx.fillRect(bx + 36, by + 44, 72, 2);
      }

      // Distant industrial pillars & animated energy conduits (parallax 0.25)
      const pillarShift = (this.camX * 0.25) % 260;
      const pulseAlpha = (0.06 + 0.05 * Math.sin(this.bgTime * 2.4)).toFixed(3);
      for (let x = -pillarShift - 260; x < VIEW_W + 260; x += 260) {
        ctx.fillStyle = "rgba(12, 24, 52, 0.55)";
        ctx.fillRect(x, 60, 48, VIEW_H - 60);
        ctx.fillStyle = `rgba(0, 229, 255, ${pulseAlpha})`;
        ctx.fillRect(x + 21, 90, 6, VIEW_H - 120);

        // Traveling pulse packet up the conduit
        const packetY = VIEW_H - ((this.bgTime * 90 + (x * 0.3)) % (VIEW_H - 100)) - 30;
        ctx.fillStyle = "rgba(125, 243, 255, 0.22)";
        ctx.fillRect(x + 20, packetY, 8, 16);
      }

      // Subtle drifting particles
      for (let i = 0; i < this.ambientMotes.length; i++) {
        const m = this.ambientMotes[i];
        ctx.fillStyle = `rgba(125, 243, 255, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _renderMenuBackdropEffects(ctx) {
      // Animated central magnetic ring visual behind menus
      const cx = VIEW_W * 0.5;
      const cy = VIEW_H * 0.5;
      ctx.save();
      for (let i = 1; i <= 3; i++) {
        const r = 120 + i * 75 + Math.sin(this.bgTime * 1.4 + i) * 10;
        ctx.strokeStyle = `rgba(0, 229, 255, ${(0.18 / i).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([16, 14]);
        ctx.lineDashOffset = this.bgTime * (i % 2 === 0 ? 35 : -25);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    _renderSigns(ctx) {
      const signs = this.levelData.signs || [];
      for (let i = 0; i < signs.length; i++) {
        const s = signs[i];
        ctx.save();
        ctx.font = "700 11px Cascadia Mono, Consolas, monospace";
        const textW = Math.max(150, ctx.measureText(s.text).width + 24);
        const bx = s.x - textW / 2;
        const by = s.y - 26;

        ctx.fillStyle = "rgba(8, 17, 36, 0.78)";
        ctx.strokeStyle = "rgba(0, 229, 255, 0.28)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(bx, by, textW, 42, 7);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.fillStyle = "#00e5ff";
        ctx.font = "800 10px Segoe UI, sans-serif";
        ctx.fillText(s.title, s.x, by + 15);

        ctx.fillStyle = "#dbeafe";
        ctx.font = "600 11px Cascadia Mono, Consolas, monospace";
        ctx.fillText(s.text, s.x, by + 32);
        ctx.restore();
      }
    }

    _renderPlatforms(ctx) {
      const plats = this.levelData.platforms;
      for (let i = 0; i < plats.length; i++) {
        const p = plats[i];
        ctx.save();
        // Metallic industrial slate fill
        const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
        grad.addColorStop(0, "#1d3158");
        grad.addColorStop(0.25, "#12213f");
        grad.addColorStop(1, "#0b1428");
        ctx.fillStyle = grad;
        ctx.fillRect(p.x, p.y, p.w, p.h);

        // Border
        ctx.strokeStyle = "#33588f";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);

        // Top deck accent stripe (for playable platforms, not top ceiling)
        if (p.y > 10 && p.w >= 40) {
          ctx.fillStyle = "#4fa3ff";
          ctx.fillRect(p.x + 2, p.y, p.w - 4, 3);
        }

        // Subtle panel seam lines on wide structures
        if (p.w >= 120) {
          ctx.strokeStyle = "rgba(96, 165, 250, 0.12)";
          ctx.lineWidth = 1;
          for (let sx = p.x + 64; sx < p.x + p.w - 16; sx += 64) {
            ctx.beginPath();
            ctx.moveTo(sx, p.y + 6);
            ctx.lineTo(sx, p.y + Math.min(p.h - 6, 44));
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    _renderCheckpoints(ctx) {
      const checkpoints = this.levelData.checkpoints || [];
      for (let i = 0; i < checkpoints.length; i++) {
        const cp = checkpoints[i];
        const active = this.activatedCheckpoints.has(cp.id);
        const cx = cp.x + cp.w / 2;
        const baseY = cp.y + cp.h;
        const bob = Math.sin(this.bgTime * 4 + i) * 3;

        ctx.save();
        // Base pad
        ctx.fillStyle = "#16294a";
        ctx.strokeStyle = active ? "#22e58b" : "#3b82f6";
        ctx.lineWidth = 1.8;
        ctx.fillRect(cp.x, baseY - 7, cp.w, 7);
        ctx.strokeRect(cp.x, baseY - 7, cp.w, 7);

        // Beacon pole
        ctx.strokeStyle = active ? "#22e58b" : "rgba(100, 160, 255, 0.45)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx, baseY - 7);
        ctx.lineTo(cx, cp.y + 14);
        ctx.stroke();

        // Holographic diamond
        ctx.shadowColor = active ? "#22e58b" : "#38bdf8";
        ctx.shadowBlur = active ? 16 : 6;
        ctx.fillStyle = active ? "#22e58b" : "rgba(56, 189, 248, 0.55)";
        ctx.beginPath();
        ctx.moveTo(cx, cp.y + bob);
        ctx.lineTo(cx + 8, cp.y + 9 + bob);
        ctx.lineTo(cx, cp.y + 18 + bob);
        ctx.lineTo(cx - 8, cp.y + 9 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    _renderExitPortal(ctx) {
      const e = this.levelData.exit;
      const cx = e.x + e.w / 2;
      const cy = e.y + e.h / 2;
      const pulse = 0.5 + 0.5 * Math.sin(this.bgTime * 4.5);

      ctx.save();
      // Portal frame
      ctx.shadowColor = "#22e58b";
      ctx.shadowBlur = 18 + pulse * 8;
      ctx.fillStyle = "rgba(34, 229, 139, 0.18)";
      ctx.strokeStyle = "#22e58b";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(e.x, e.y, e.w, e.h, 12);
      ctx.fill();
      ctx.stroke();

      // Inner swirling core
      const coreGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, e.w * 0.7);
      coreGrad.addColorStop(0, "#ffffff");
      coreGrad.addColorStop(0.35, "#22e58b");
      coreGrad.addColorStop(1, "rgba(34, 229, 139, 0)");
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, e.w * 0.34, e.h * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();

      // Label
      ctx.shadowBlur = 0;
      ctx.font = "800 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#8dffcb";
      ctx.fillText("EXIT PORTAL", cx, e.y - 10);
      ctx.restore();
    }

    _renderPopups(ctx) {
      for (let i = 0; i < this.popups.length; i++) {
        const p = this.popups[i];
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = "800 13px Cascadia Mono, Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }
    }
  }

  window.MC.Game = Game;
})();
