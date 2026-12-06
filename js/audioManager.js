(function () {
  "use strict";

  window.MC = window.MC || {};

  class AudioManager {
    constructor(settings) {
      this.settings = settings;
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.sfxGain = null;

      this.currentTrack = null; // "menu" | "level1" | "level2"
      this.musicTimer = null;
      this.stepIndex = 0;

      // Continuous magnetic attraction hum nodes
      this.magHumOsc = null;
      this.magHumSub = null;
      this.magHumGain = null;
      this.magHumActive = false;

      this.stepCooldown = 0;
    }

    ensureContext() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return true;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();

        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.applyVolumes();
        return true;
      } catch (err) {
        return false;
      }
    }

    unlock() {
      if (this.ensureContext() && this.currentTrack && !this.musicTimer) {
        this.startMusicLoop();
      }
    }

    applyVolumes() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const muted = Boolean(this.settings.muted);
      const mVol = muted ? 0 : Math.max(0, Math.min(1, this.settings.musicVolume)) * 0.35;
      const sVol = muted ? 0 : Math.max(0, Math.min(1, this.settings.sfxVolume)) * 0.65;
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, now, 0.02);
      this.musicGain.gain.setTargetAtTime(mVol, now, 0.03);
      this.sfxGain.gain.setTargetAtTime(sVol, now, 0.02);
    }

    playTone(freq, endFreq, duration, type, volume, targetGain, delay = 0) {
      if (!this.ensureContext() || this.settings.muted) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type || "sine";
      osc.frequency.setValueAtTime(Math.max(20, freq), now);
      if (endFreq && endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(targetGain || this.sfxGain);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    // ==================== SOUND EFFECTS ====================
    playClick() {
      this.playTone(620, 880, 0.06, "triangle", 0.16, this.sfxGain);
    }

    playStep(dt) {
      if (this.stepCooldown > 0) {
        this.stepCooldown -= dt;
        return;
      }
      this.stepCooldown = 0.24;
      this.playTone(135, 90, 0.045, "triangle", 0.09, this.sfxGain);
    }

    playJump() {
      this.playTone(210, 480, 0.14, "sine", 0.22, this.sfxGain);
      this.playTone(320, 640, 0.09, "triangle", 0.1, this.sfxGain, 0.02);
    }

    playLand(impactSpeed = 200) {
      const intensity = Math.min(1, Math.max(0.25, impactSpeed / 650));
      this.playTone(150, 58, 0.1, "triangle", 0.22 * intensity, this.sfxGain);
    }

    playMagActivate() {
      this.playTone(280, 740, 0.14, "sine", 0.22, this.sfxGain);
      this.playTone(420, 920, 0.12, "triangle", 0.12, this.sfxGain, 0.02);
    }

    playMagTargetReached() {
      this.playTone(523.25, 659.25, 0.1, "sine", 0.2, this.sfxGain);
      this.playTone(783.99, 1046.5, 0.16, "triangle", 0.18, this.sfxGain, 0.06);
    }

    playTargetCycle() {
      this.playTone(460, 690, 0.075, "sine", 0.15, this.sfxGain);
    }

    playCheckpoint() {
      this.playTone(392.0, 523.25, 0.11, "sine", 0.18, this.sfxGain);
      this.playTone(659.25, 880.0, 0.18, "triangle", 0.16, this.sfxGain, 0.07);
    }

    playHazardHit() {
      this.playTone(180, 55, 0.22, "sawtooth", 0.28, this.sfxGain);
      this.playTone(120, 42, 0.28, "square", 0.18, this.sfxGain, 0.03);
    }

    playDeath() {
      this.playHazardHit();
      this.playTone(320, 70, 0.38, "sawtooth", 0.22, this.sfxGain, 0.05);
    }

    playLevelComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this.playTone(n, n * 1.01, 0.22, "triangle", 0.22, this.sfxGain, i * 0.08);
      });
    }

    playVictory() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, i) => {
        this.playTone(n, n * 1.01, 0.3, "triangle", 0.24, this.sfxGain, i * 0.09);
      });
    }

    updateMagneticHum(isAttracting, strengthRatio = 0.5) {
      if (!this.ctx || this.settings.muted) {
        this.stopMagneticHum();
        return;
      }

      if (isAttracting && !this.magHumActive) {
        const now = this.ctx.currentTime;
        this.magHumGain = this.ctx.createGain();
        this.magHumOsc = this.ctx.createOscillator();
        this.magHumSub = this.ctx.createOscillator();

        this.magHumOsc.type = "sine";
        this.magHumSub.type = "triangle";
        this.magHumOsc.frequency.setValueAtTime(160, now);
        this.magHumSub.frequency.setValueAtTime(320, now);

        this.magHumGain.gain.setValueAtTime(0.0001, now);
        this.magHumGain.gain.linearRampToValueAtTime(0.11, now + 0.08);

        this.magHumOsc.connect(this.magHumGain);
        this.magHumSub.connect(this.magHumGain);
        this.magHumGain.connect(this.sfxGain);

        this.magHumOsc.start(now);
        this.magHumSub.start(now);
        this.magHumActive = true;
      } else if (isAttracting && this.magHumActive) {
        const now = this.ctx.currentTime;
        const baseFreq = 145 + strengthRatio * 140;
        this.magHumOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
        this.magHumSub.frequency.setTargetAtTime(baseFreq * 2.01, now, 0.05);
      } else if (!isAttracting && this.magHumActive) {
        this.stopMagneticHum();
      }
    }

    stopMagneticHum() {
      if (!this.magHumActive || !this.ctx) return;
      const now = this.ctx.currentTime;
      try {
        this.magHumGain.gain.setTargetAtTime(0.0001, now, 0.03);
        const osc1 = this.magHumOsc;
        const osc2 = this.magHumSub;
        osc1.stop(now + 0.08);
        osc2.stop(now + 0.08);
      } catch (err) {
        // Ignore already stopped oscillators
      }
      this.magHumOsc = null;
      this.magHumSub = null;
      this.magHumGain = null;
      this.magHumActive = false;
    }

    // ==================== BACKGROUND MUSIC ====================
    setMusicTrack(trackName) {
      if (this.currentTrack === trackName && this.musicTimer) return;
      this.currentTrack = trackName;
      this.stepIndex = 0;
      this.stopMusicLoop();
      if (trackName && this.ctx && this.ctx.state === "running") {
        this.startMusicLoop();
      }
    }

    startMusicLoop() {
      this.stopMusicLoop();
      if (!this.currentTrack || !this.ctx) return;

      const intervalMs = this.currentTrack === "level2" ? 175 : this.currentTrack === "level1" ? 230 : 340;
      this.musicTimer = window.setInterval(() => {
        if (!this.ctx || this.ctx.state !== "running" || this.settings.muted) return;
        this.tickMusicStep();
      }, intervalMs);
    }

    stopMusicLoop() {
      if (this.musicTimer) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }

    tickMusicStep() {
      const i = this.stepIndex++;
      if (this.currentTrack === "menu") {
        const arp = [220, 261.63, 329.63, 392.0, 329.63, 261.63, 246.94, 329.63];
        const note = arp[i % arp.length];
        this.playTone(note, note, 0.36, "sine", 0.12, this.musicGain);
        if (i % 4 === 0) {
          this.playTone(110, 108, 0.9, "triangle", 0.14, this.musicGain);
        }
      } else if (this.currentTrack === "level1") {
        const bass = [110, 110, 130.81, 146.83, 110, 110, 98.0, 123.47];
        const lead = [329.63, 0, 392.0, 440.0, 0, 392.0, 329.63, 293.66];
        const b = bass[Math.floor(i / 2) % bass.length];
        if (i % 2 === 0) {
          this.playTone(b, b * 0.99, 0.24, "triangle", 0.18, this.musicGain);
        }
        const l = lead[i % lead.length];
        if (l > 0) {
          this.playTone(l, l, 0.18, "sine", 0.1, this.musicGain);
        }
      } else if (this.currentTrack === "level2") {
        // Higher intensity synth arpeggio for Level 2
        const bass = [98.0, 98.0, 116.54, 130.81, 98.0, 146.83, 130.81, 116.54];
        const arp = [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 392.0, 587.33];
        const b = bass[Math.floor(i / 2) % bass.length];
        this.playTone(b, b, 0.15, "sawtooth", 0.08, this.musicGain);
        const a = arp[i % arp.length];
        this.playTone(a, a, 0.14, "triangle", 0.11, this.musicGain);
      }
    }
  }

  window.MC.AudioManager = AudioManager;
})();
