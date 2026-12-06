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

    load() {
      const base = defaultData();
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return base;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.settings) {
          base.settings = Object.assign(base.settings, parsed.settings);
        }
        if (parsed && parsed.progress) {
          base.progress.unlockedLevel = Math.max(1, Math.min(2, Number(parsed.progress.unlockedLevel) || 1));
          if (parsed.progress.levels) {
            for (const lvl of [1, 2]) {
              if (parsed.progress.levels[lvl]) {
                base.progress.levels[lvl] = Object.assign(
                  base.progress.levels[lvl],
                  parsed.progress.levels[lvl]
                );
              }
            }
          }
        }
      } catch (err) {
        // Fallback silently to defaults if storage is restricted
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
