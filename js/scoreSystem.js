(function () {
  "use strict";

  window.MC = window.MC || {};

  class ScoreSystem {
    constructor() {
      this.reset(30);
    }

    reset(parTime = 30) {
      this.parTime = parTime;
      this.elapsedTime = 0;
      this.score = 0;
      this.targetsReached = 0;
      this.activations = 0;
      this.deathsInRun = 0;
      this.bonusBreakdown = 0;
    }

    updateTimer(dt) {
      this.elapsedTime += dt;
    }

    recordActivation() {
      this.activations += 1;
    }

    recordDeath() {
      this.deathsInRun += 1;
    }

    awardTargetReached(points = 250) {
      this.targetsReached += 1;
      this.score += points;
    }

    finalizeLevel(levelId, totalMagnets) {
      const completionBase = levelId === 2 ? 1500 : 1000;
      this.score += completionBase;

      const timeBonus = Math.max(0, Math.round((this.parTime * 2.2 - this.elapsedTime) * 25));
      const efficiencyBonus = this.activations <= totalMagnets + 3 ? 350 : 150;
      const deathlessBonus = this.deathsInRun === 0 ? 400 : 0;
      this.bonusBreakdown = timeBonus + efficiencyBonus + deathlessBonus;
      const finalScore = this.score + this.bonusBreakdown;

      let stars = 1;
      if (this.deathsInRun === 0 && this.elapsedTime <= this.parTime * 1.15) {
        stars = 3;
      } else if (this.deathsInRun <= 2 && this.elapsedTime <= this.parTime * 1.75) {
        stars = 2;
      }

      return {
        baseScore: this.score,
        bonusScore: this.bonusBreakdown,
        finalScore,
        elapsedTime: this.elapsedTime,
        deathsInRun: this.deathsInRun,
        stars
      };
    }

    static formatStars(stars) {
      const count = Math.max(0, Math.min(3, Number(stars) || 0));
      return "★".repeat(count) + "☆".repeat(3 - count);
    }

    static formatTime(seconds) {
      if (seconds === null || seconds === undefined || Number.isNaN(seconds)) {
        return "--:--.-";
      }
      const clamped = Math.max(0, seconds);
      const mins = Math.floor(clamped / 60);
      const secs = Math.floor(clamped % 60);
      const tenths = Math.floor((clamped * 10) % 10);
      return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
    }
  }

  window.MC.ScoreSystem = ScoreSystem;
})();
