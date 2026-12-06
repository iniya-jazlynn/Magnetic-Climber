(function () {
  "use strict";

  window.MC = window.MC || {};

  class ParticleSystem {
    constructor(maxParticles = 320) {
      this.maxParticles = maxParticles;
      this.particles = [];
      this.rings = [];
      this.trailPoints = [];
    }

    clear() {
      this.particles.length = 0;
      this.rings.length = 0;
      this.trailPoints.length = 0;
    }

    spawn(x, y, vx, vy, life, size, color, glow = false) {
      if (this.particles.length >= this.maxParticles) {
        this.particles.shift();
      }
      this.particles.push({
        x, y, vx, vy,
        life,
        maxLife: life,
        size,
        color,
        glow
      });
    }

    spawnRing(x, y, startR, endR, duration, color) {
      if (this.rings.length > 24) this.rings.shift();
      this.rings.push({
        x, y,
        startR,
        endR,
        life: duration,
        maxLife: duration,
        color
      });
    }

    addTrailPoint(x, y) {
      this.trailPoints.push({ x, y, life: 0.24, maxLife: 0.24 });
      if (this.trailPoints.length > 22) {
        this.trailPoints.shift();
      }
    }

    emitJumpDust(x, y) {
      for (let i = 0; i < 8; i++) {
        const vx = (Math.random() - 0.5) * 140;
        const vy = -Math.random() * 65 - 15;
        this.spawn(x + (Math.random() - 0.5) * 18, y, vx, vy, 0.28 + Math.random() * 0.14, 2.5 + Math.random() * 2, "#8ee8ff", false);
      }
    }

    emitLandDust(x, y, impactSpeed = 300) {
      const intensity = Math.max(0.4, Math.min(1.4, impactSpeed / 520));
      const count = Math.round(8 * intensity);
      for (let i = 0; i < count; i++) {
        const dir = i % 2 === 0 ? -1 : 1;
        const vx = dir * (40 + Math.random() * 115 * intensity);
        const vy = -Math.random() * (42 * intensity) - 10;
        this.spawn(x, y, vx, vy, 0.22 + Math.random() * 0.16, 2.0 + Math.random() * 2.2, "#9ec5e6", false);
      }
    }

    emitStepDust(x, y, facing) {
      for (let i = 0; i < 2; i++) {
        const vx = -facing * (25 + Math.random() * 45);
        const vy = -Math.random() * 24 - 6;
        this.spawn(x - facing * 4, y, vx, vy, 0.18 + Math.random() * 0.1, 1.8 + Math.random() * 1.4, "#85b6de", false);
      }
    }

    emitMagneticStream(px, py, tx, ty) {
      const dx = tx - px;
      const dy = ty - py;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist;
      const uy = dy / dist;
      const t = Math.random();
      const sx = px + dx * t + (Math.random() - 0.5) * 26;
      const sy = py + dy * t + (Math.random() - 0.5) * 26;
      const speed = 180 + Math.random() * 160;
      this.spawn(
        sx, sy,
        ux * speed,
        uy * speed,
        0.22 + Math.random() * 0.16,
        2.0 + Math.random() * 2.2,
        Math.random() > 0.35 ? "#00e5ff" : "#7df3ff",
        true
      );
    }

    emitDeathBurst(x, y) {
      this.spawnRing(x, y, 8, 72, 0.38, "#ff3d6e");
      for (let i = 0; i < 34; i++) {
        const ang = (Math.PI * 2 * i) / 34 + Math.random() * 0.2;
        const spd = 90 + Math.random() * 260;
        this.spawn(
          x, y,
          Math.cos(ang) * spd,
          Math.sin(ang) * spd,
          0.4 + Math.random() * 0.35,
          2.5 + Math.random() * 3.5,
          i % 3 === 0 ? "#ffffff" : (i % 2 === 0 ? "#ff3d6e" : "#ffb830"),
          true
        );
      }
    }

    update(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) {
          const last = this.particles.pop();
          if (i < this.particles.length) {
            this.particles[i] = last;
          }
        }
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) {
          const last = this.rings.pop();
          if (i < this.rings.length) {
            this.rings[i] = last;
          }
        }
      }

      for (let i = this.trailPoints.length - 1; i >= 0; i--) {
        const tp = this.trailPoints[i];
        tp.life -= dt;
        if (tp.life <= 0) {
          this.trailPoints.splice(i, 1);
        }
      }
    }

    render(ctx) {
      // Energy trail behind player during attraction
      if (this.trailPoints.length > 1) {
        ctx.save();
        ctx.lineCap = "round";
        for (let i = 1; i < this.trailPoints.length; i++) {
          const prev = this.trailPoints[i - 1];
          const curr = this.trailPoints[i];
          const alpha = Math.max(0, curr.life / curr.maxLife) * 0.55;
          ctx.strokeStyle = `rgba(0, 229, 255, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 4 + alpha * 8;
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Expanding rings (single save/restore)
      if (this.rings.length > 0) {
        ctx.save();
        for (let i = 0; i < this.rings.length; i++) {
          const r = this.rings[i];
          const t = 1 - r.life / r.maxLife;
          const radius = r.startR + (r.endR - r.startR) * t;
          ctx.globalAlpha = Math.max(0, 1 - t) * 0.75;
          ctx.strokeStyle = r.color;
          ctx.lineWidth = 2.5 * (1 - t * 0.5);
          ctx.beginPath();
          ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Particles (batched canvas state without per-particle save/restore)
      if (this.particles.length > 0) {
        ctx.save();
        let lastGlow = false;
        for (let i = 0; i < this.particles.length; i++) {
          const p = this.particles[i];
          const alpha = Math.max(0, p.life / p.maxLife);
          ctx.globalAlpha = alpha;
          if (p.glow) {
            ctx.shadowColor = p.color;
            if (!lastGlow) {
              ctx.shadowBlur = 8;
              lastGlow = true;
            }
          } else if (lastGlow) {
            ctx.shadowBlur = 0;
            lastGlow = false;
          }
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  window.MC.ParticleSystem = ParticleSystem;
})();
