(function () {
  "use strict";

  window.MC = window.MC || {};

  class UIManager {
    constructor(storage, audio) {
      this.storage = storage;
      this.audio = audio;
      this.settingsReturnScreen = "MAIN_MENU";

      this.screens = {
        MAIN_MENU: document.getElementById("screen-menu"),
        LEVEL_SELECT: document.getElementById("screen-levels"),
        INSTRUCTIONS: document.getElementById("screen-instructions"),
        SETTINGS: document.getElementById("screen-settings"),
        CREDITS: document.getElementById("screen-credits"),
        PAUSED: document.getElementById("screen-pause"),
        PLAYER_DEAD: document.getElementById("screen-gameover"),
        LEVEL_COMPLETED: document.getElementById("screen-levelcomplete"),
        GAME_COMPLETED: document.getElementById("screen-victory")
      };

      this.hud = document.getElementById("hud");
      this.hudLevel = document.getElementById("hud-level");
      this.hudObjective = document.getElementById("hud-objective");
      this.hudTimer = document.getElementById("hud-timer");
      this.hudScore = document.getElementById("hud-score");
      this.hudAnchors = document.getElementById("hud-anchors");
      this.hudProgressFill = document.getElementById("hud-progress-fill");
      this.hudMagCard = document.getElementById("hud-mag-card");
      this.hudMagStatus = document.getElementById("hud-mag-status");
      this.hudMagTarget = document.getElementById("hud-mag-target");

      this._lastHud = {};
      this.handlers = {};
    }

    bind(handlers) {
      this.handlers = handlers;

      const click = (id, fn) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener("click", () => {
          this.audio.unlock();
          this.audio.playClick();
          fn();
        });
      };

      // Main Menu
      click("btn-play", () => handlers.onPlay());
      click("btn-level-select", () => handlers.onOpenScreen("LEVEL_SELECT"));
      click("btn-how-to-play", () => handlers.onOpenScreen("INSTRUCTIONS"));
      click("btn-settings", () => {
        this.settingsReturnScreen = "MAIN_MENU";
        handlers.onOpenScreen("SETTINGS");
      });
      click("btn-credits", () => handlers.onOpenScreen("CREDITS"));

      // Level Selection
      click("btn-start-l1", () => handlers.onStartLevel(1));
      click("btn-start-l2", () => handlers.onStartLevel(2));
      click("btn-levels-back", () => handlers.onOpenScreen("MAIN_MENU"));

      // Instructions & Credits
      click("btn-instructions-back", () => handlers.onOpenScreen("MAIN_MENU"));
      click("btn-credits-back", () => handlers.onOpenScreen("MAIN_MENU"));

      // Settings controls
      const musicSlider = document.getElementById("setting-music-vol");
      const sfxSlider = document.getElementById("setting-sfx-vol");
      const muteToggle = document.getElementById("setting-mute");
      const shakeToggle = document.getElementById("setting-screen-shake");
      const magModeSelect = document.getElementById("setting-mag-mode");

      musicSlider.addEventListener("input", () => {
        const val = Number(musicSlider.value) / 100;
        document.getElementById("setting-music-val").textContent = `${musicSlider.value}%`;
        this.storage.updateSettings({ musicVolume: val });
        this.audio.applyVolumes();
      });

      sfxSlider.addEventListener("input", () => {
        const val = Number(sfxSlider.value) / 100;
        document.getElementById("setting-sfx-val").textContent = `${sfxSlider.value}%`;
        this.storage.updateSettings({ sfxVolume: val });
        this.audio.applyVolumes();
      });

      muteToggle.addEventListener("change", () => {
        this.storage.updateSettings({ muted: muteToggle.checked });
        this.audio.applyVolumes();
      });

      shakeToggle.addEventListener("change", () => {
        this.storage.updateSettings({ screenShake: shakeToggle.checked });
      });

      magModeSelect.addEventListener("change", () => {
        this.storage.updateSettings({ magneticMode: magModeSelect.value });
      });

      click("btn-fullscreen", () => handlers.onToggleFullscreen());
      click("btn-reset-progress", () => {
        this.storage.resetProgress();
        this.refreshMeta();
      });
      click("btn-settings-back", () => handlers.onOpenScreen(this.settingsReturnScreen));

      // HUD Pause
      click("btn-hud-pause", () => handlers.onPause());

      // Pause Menu
      click("btn-resume", () => handlers.onResume());
      click("btn-pause-restart", () => handlers.onRestart());
      click("btn-pause-settings", () => {
        this.settingsReturnScreen = "PAUSED";
        handlers.onOpenScreen("SETTINGS");
      });
      click("btn-pause-menu", () => handlers.onReturnToMenu());

      // Game Over
      click("btn-retry", () => (handlers.onRetry ? handlers.onRetry() : handlers.onRestart()));
      click("btn-go-restart", () => handlers.onRestart());
      click("btn-go-menu", () => handlers.onReturnToMenu());

      // Level Complete
      click("btn-next-level", () => handlers.onNextLevel());
      click("btn-lc-replay", () => handlers.onRestart());
      click("btn-lc-menu", () => handlers.onReturnToMenu());

      // Final Victory
      click("btn-vic-replay", () => handlers.onStartLevel(1));
      click("btn-vic-levels", () => handlers.onOpenScreen("LEVEL_SELECT"));
      click("btn-vic-menu", () => handlers.onReturnToMenu());

      this.syncSettingsUI();
      this.refreshMeta();
    }

    syncSettingsUI() {
      const s = this.storage.getSettings();
      const mPct = Math.round((s.musicVolume ?? 0.6) * 100);
      const sPct = Math.round((s.sfxVolume ?? 0.75) * 100);
      document.getElementById("setting-music-vol").value = mPct;
      document.getElementById("setting-music-val").textContent = `${mPct}%`;
      document.getElementById("setting-sfx-vol").value = sPct;
      document.getElementById("setting-sfx-val").textContent = `${sPct}%`;
      document.getElementById("setting-mute").checked = Boolean(s.muted);
      document.getElementById("setting-screen-shake").checked = s.screenShake !== false;
      document.getElementById("setting-mag-mode").value = s.magneticMode || "hold";
    }

    refreshMeta() {
      const formatTime = window.MC.ScoreSystem.formatTime;
      const formatStars = window.MC.ScoreSystem.formatStars;
      const prog = this.storage.getProgress();
      const l1 = prog.levels[1];
      const l2 = prog.levels[2];
      const l2Unlocked = this.storage.isLevelUnlocked(2);

      // Menu quick stats
      document.getElementById("menu-l1-best").textContent = l1.bestScore > 0 ? `${l1.bestScore} pts` : "—";
      document.getElementById("menu-l2-status").textContent = l2.completed
        ? "CLEARED"
        : l2Unlocked
          ? "UNLOCKED"
          : "LOCKED";

      // Level 1 card
      const l1Badge = document.getElementById("l1-badge");
      l1Badge.textContent = l1.completed ? "COMPLETED" : "AVAILABLE";
      l1Badge.className = `status-pill ${l1.completed ? "completed" : "available"}`;
      document.getElementById("l1-best-score").textContent = l1.bestScore;
      document.getElementById("l1-best-time").textContent = formatTime(l1.bestTime);
      document.getElementById("l1-best-stars").textContent = formatStars(l1.bestStars);

      // Level 2 card
      const l2Card = document.getElementById("card-level-2");
      const l2Badge = document.getElementById("l2-badge");
      const l2Btn = document.getElementById("btn-start-l2");
      if (l2Unlocked) {
        l2Card.classList.remove("locked");
        l2Badge.textContent = l2.completed ? "COMPLETED" : "UNLOCKED";
        l2Badge.className = `status-pill ${l2.completed ? "completed" : "available"}`;
        l2Btn.disabled = false;
        l2Btn.textContent = "LAUNCH LEVEL 2";
      } else {
        l2Card.classList.add("locked");
        l2Badge.textContent = "LOCKED";
        l2Badge.className = "status-pill locked";
        l2Btn.disabled = true;
        l2Btn.textContent = "LOCKED (CLEAR L1)";
      }
      document.getElementById("l2-best-score").textContent = l2.bestScore;
      document.getElementById("l2-best-time").textContent = formatTime(l2.bestTime);
      document.getElementById("l2-best-stars").textContent = formatStars(l2.bestStars);
    }

    showState(state) {
      Object.values(this.screens).forEach((el) => {
        if (!el) return;
        el.classList.remove("active");
        el.setAttribute("aria-hidden", "true");
      });

      const showHud = state === "PLAYING" || state === "PAUSED";
      this.hud.classList.toggle("hidden", !showHud);
      this.hud.setAttribute("aria-hidden", showHud ? "false" : "true");

      const activeScreen = this.screens[state];
      if (activeScreen) {
        activeScreen.classList.add("active");
        activeScreen.setAttribute("aria-hidden", "false");
        if (typeof activeScreen.querySelector === "function") {
          const primaryBtn = activeScreen.querySelector("button.btn-primary:not(:disabled), button:not(:disabled)");
          if (primaryBtn && typeof primaryBtn.focus === "function") {
            primaryBtn.focus();
          }
        }
      }

      if (state === "MAIN_MENU" || state === "LEVEL_SELECT" || state === "LEVEL_COMPLETED" || state === "GAME_COMPLETED") {
        this.refreshMeta();
      }
    }

    setLevelInfo(level) {
      this.hudLevel.textContent = `${level.code} · ${level.shortName}`;
      this.hudObjective.textContent = level.objective;
    }

    updateHUD(timeSec, score, magStatus, progressInfo) {
      const timeStr = window.MC.ScoreSystem.formatTime(timeSec);
      if (this._lastHud.time !== timeStr) {
        this.hudTimer.textContent = timeStr;
        this._lastHud.time = timeStr;
      }

      const scoreStr = String(score);
      if (this._lastHud.score !== scoreStr) {
        this.hudScore.textContent = scoreStr;
        this._lastHud.score = scoreStr;
      }

      if (progressInfo) {
        const anchorStr = `${progressInfo.synced}/${progressInfo.total}`;
        if (this._lastHud.anchors !== anchorStr && this.hudAnchors) {
          this.hudAnchors.textContent = anchorStr;
          this._lastHud.anchors = anchorStr;
        }
        const pct = Math.max(0, Math.min(100, Math.round(progressInfo.progressPct)));
        if (this._lastHud.pct !== pct && this.hudProgressFill) {
          this.hudProgressFill.style.width = `${pct}%`;
          this._lastHud.pct = pct;
        }
      }

      if (this._lastHud.magState !== magStatus.state) {
        this.hudMagStatus.textContent = magStatus.state;
        this.hudMagCard.classList.toggle("in-range", magStatus.inRange);
        this.hudMagCard.classList.toggle("active", magStatus.active);
        this._lastHud.magState = magStatus.state;
      }

      if (this._lastHud.magTarget !== magStatus.targetLabel) {
        this.hudMagTarget.textContent = magStatus.targetLabel;
        this._lastHud.magTarget = magStatus.targetLabel;
      }
    }

    showGameOver(reason, score, timeSec, hasCheckpoint = false) {
      document.getElementById("gameover-reason").textContent = reason
        ? `Destroyed by ${reason}. Realign your magnetic trajectory and retry.`
        : "Your magnetic suit suffered critical structural failure.";
      document.getElementById("go-score").textContent = score;
      document.getElementById("go-time").textContent = window.MC.ScoreSystem.formatTime(timeSec);

      const retryBtn = document.getElementById("btn-retry");
      const fullRestartBtn = document.getElementById("btn-go-restart");
      retryBtn.textContent = hasCheckpoint ? "RETRY CHECKPOINT" : "RETRY LEVEL (R)";
      if (fullRestartBtn) {
        fullRestartBtn.classList.toggle("hidden", !hasCheckpoint);
      }

      this.showState("PLAYER_DEAD");
    }

    showLevelComplete(levelId, summary) {
      document.getElementById("lc-level-tag").textContent = `LEVEL 0${levelId}`;
      document.getElementById("lc-message").textContent =
        levelId === 1
          ? "Magnetic introduction complete. Sector 02 (Magnetic Precision) is now unlocked!"
          : "Sector 02 cleared!";
      document.getElementById("lc-stars").textContent = window.MC.ScoreSystem.formatStars(summary.stars);
      document.getElementById("lc-time").textContent = window.MC.ScoreSystem.formatTime(summary.elapsedTime);
      document.getElementById("lc-base-score").textContent = summary.baseScore;
      document.getElementById("lc-bonus-score").textContent = `+${summary.bonusScore}`;
      document.getElementById("lc-final-score").textContent = summary.finalScore;

      const nextBtn = document.getElementById("btn-next-level");
      nextBtn.classList.toggle("hidden", levelId >= 2);
      this.showState("LEVEL_COMPLETED");
    }

    showFinalVictory(summary, totalCareerScore) {
      document.getElementById("vic-stars").textContent = window.MC.ScoreSystem.formatStars(summary.stars);
      document.getElementById("vic-time").textContent = window.MC.ScoreSystem.formatTime(summary.elapsedTime);
      document.getElementById("vic-score").textContent = summary.finalScore;
      document.getElementById("vic-total-score").textContent = totalCareerScore;
      this.showState("GAME_COMPLETED");
    }
  }

  window.MC.UIManager = UIManager;
})();
