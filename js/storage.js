(function () {
  "use strict";

  window.MC = window.MC || {};

  const STORAGE_KEY = "g0048_magnetic_climber_v1";

  function defaultData() {
    return {
      settings: {
        musicVolume: 0.6,
        sfxVolume: 0.75,
        muted: false,
        magneticMode: "hold",
        screenShake: true
      },
      progress: {
        unlockedLevel: 1,
        levels: {
          1: { completed: false, bestScore: 0, bestTime: null, bestStars: 0 },
          2: { completed: false, bestScore: 0, bestTime: null, bestStars: 0 }
        }
      }
    };
  }

  class StorageManager {
    constructor() {
      this.data = this.load();
    }

    _clampNum(val, min, max, fallback) {
      const n = Number(val);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
    }

    load() {
      const base = defaultData();
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return base;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.settings === "object" && parsed.settings) {
          const ps = parsed.settings;
          base.settings.musicVolume = this._clampNum(ps.musicVolume, 0, 1, base.settings.musicVolume);
          base.settings.sfxVolume = this._clampNum(ps.sfxVolume, 0, 1, base.settings.sfxVolume);
          base.settings.muted = Boolean(ps.muted);
          base.settings.magneticMode = ps.magneticMode === "toggle" ? "toggle" : "hold";
          base.settings.screenShake = ps.screenShake !== false;
        }
        if (parsed && typeof parsed.progress === "object" && parsed.progress) {
          base.progress.unlockedLevel = Math.round(this._clampNum(parsed.progress.unlockedLevel, 1, 2, 1));
          if (parsed.progress.levels && typeof parsed.progress.levels === "object") {
            for (const lvl of [1, 2]) {
              const src = parsed.progress.levels[lvl];
              if (src && typeof src === "object") {
                const dst = base.progress.levels[lvl];
                dst.completed = Boolean(src.completed);
                dst.bestScore = Math.max(0, Math.round(this._clampNum(src.bestScore, 0, 1e7, 0)));
                const bt = Number(src.bestTime);
                dst.bestTime = src.bestTime !== null && Number.isFinite(bt) && bt > 0 ? bt : null;
                dst.bestStars = Math.round(this._clampNum(src.bestStars, 0, 3, 0));
              }
            }
          }
        }
      } catch (err) {
        // Fallback silently to defaults if storage is corrupted or restricted
      }
      return base;
    }

    save() {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch (err) {
        // Ignore storage quota/security errors
      }
    }

    getSettings() {
      return this.data.settings;
    }

    updateSettings(partial) {
      Object.assign(this.data.settings, partial);
      this.save();
    }

    getProgress() {
      return this.data.progress;
    }

    isLevelUnlocked(levelId) {
      return levelId <= this.data.progress.unlockedLevel;
    }

    recordLevelCompletion(levelId, score, timeSec, stars = 1) {
      const lvl = this.data.progress.levels[levelId];
      if (!lvl) return;
      lvl.completed = true;
      if (score > lvl.bestScore) {
        lvl.bestScore = score;
      }
      if (lvl.bestTime === null || timeSec < lvl.bestTime) {
        lvl.bestTime = timeSec;
      }
      if ((stars || 1) > (lvl.bestStars || 0)) {
        lvl.bestStars = Math.max(1, Math.min(3, stars));
      }
      if (levelId === 1 && this.data.progress.unlockedLevel < 2) {
        this.data.progress.unlockedLevel = 2;
      }
      this.save();
    }

    resetProgress() {
      this.data.progress = defaultData().progress;
      this.save();
    }
  }

  window.MC.StorageManager = StorageManager;
})();
