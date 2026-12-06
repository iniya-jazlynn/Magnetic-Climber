(function () {
  "use strict";

  window.MC = window.MC || {};

  class HazardManager {
    constructor() {
      this.hazards = [];
      this.movingPlatforms = [];
      this.time = 0;
    }

    load(hazardDefs, movingPlatformDefs) {
      this.time = 0;
      this.hazards = (hazardDefs || []).map((h) => Object.assign({}, h));
      this.movingPlatforms = (movingPlatformDefs || []).map((p) => {
        const clone = Object.assign({}, p);
        clone.x = clone.startX;
        clone.y = clone.startY;
        clone.dx = 0;
        clone.dy = 0;
        return clone;
      });
    }

    update(dt) {
      this.time += dt;

      // Update moving platforms (both safe & dangerous-trimmed moving platforms)
      for (let i = 0; i < this.movingPlatforms.length; i++) {
        const p = this.movingPlatforms[i];
        const prevX = p.x;
        const prevY = p.y;
        const phase = (this.time * (p.speed || 1.2)) + (p.phase || 0);
        const t = 0.5 - 0.5 * Math.cos(phase);
        p.x = p.startX + (p.endX - p.startX) * t;
        p.y = p.startY + (p.endY - p.startY) * t;
        p.dx = p.x - prevX;
        p.dy = p.y - prevY;
      }

      // Update dynamic hazards
      for (let i = 0; i < this.hazards.length; i++) {
        const h = this.hazards[i];
        if (h.type === "moving_obstacle" || h.type === "timed_barrier") {
          const speed = h.speed || 1.6;
          const phase = this.time * speed + (h.phase || 0);
          let t;
          if (h.type === "timed_barrier") {
            // Hold open/closed cleanly with dwell time at endpoints
            const raw = Math.sin(phase);
            t = Math.max(0, Math.min(1, raw * 1.35 + 0.5));
            h.warningActive = t === 0 && Math.cos(phase) > 0.25;
            h.isOpen = t < 0.15;
          } else {
            t = 0.5 - 0.5 * Math.cos(phase);
          }
          h.x = h.startX + (h.endX - h.startX) * t;
          h.y = h.startY + (h.endY - h.startY) * t;
        } else if (h.type === "rotating_hazard") {
          h.angle = (h.initialAngle || 0) + this.time * (h.omega || 2.1);
        }
      }
    }

    checkPlayerCollision(player) {
      const Collision = window.MC.Collision;
      // Forgiving inner hurtbox for player
      const hurtbox = {
        x: player.x + 4,
        y: player.y + 4,
        w: player.w - 8,
        h: player.h - 6
      };

      // Check dangerous underside/sides of dangerous moving platforms
      for (let i = 0; i < this.movingPlatforms.length; i++) {
        const p = this.movingPlatforms[i];
        if (!p.dangerousEdges) continue;
        // Underside & side hazard trim (excludes safe top deck)
        const hazardUnder = {
          x: p.x + 3,
          y: p.y + 10,
          w: p.w - 6,
          h: p.h - 6
        };
        if (Collision.rectsOverlap(hurtbox, hazardUnder)) {
          return "Electrified Moving Platform";
        }
      }

      for (let i = 0; i < this.hazards.length; i++) {
        const h = this.hazards[i];

        if (h.type === "plasma_floor" || h.type === "spikes") {
          const rect = {
            x: h.x + 4,
            y: h.y + 4,
            w: Math.max(4, h.w - 8),
            h: Math.max(4, h.h - 4)
          };
          if (Collision.rectsOverlap(hurtbox, rect)) {
            return h.label || "Plasma Trench";
          }
        } else if (h.type === "moving_obstacle" || h.type === "timed_barrier") {
          const rect = {
            x: h.x + 3,
            y: h.y + 3,
            w: Math.max(4, h.w - 6),
            h: Math.max(4, h.h - 6)
          };
          if (Collision.rectsOverlap(hurtbox, rect)) {
            return h.label || (h.type === "timed_barrier" ? "Timed Barrier" : "Moving Laser Drone");
          }
        } else if (h.type === "rotating_hazard") {
          // Check central hub + orb tips + intermediate arm points along both ends of rotor
          const arms = h.arms || 2;
          const radius = h.radius || 58;
          const orbR = h.orbRadius || 10;
          if (Collision.circleRectOverlap(h.cx, h.cy, 12, hurtbox)) {
            return h.label || "Rotating Plasma Blade";
          }
          for (let a = 0; a < arms; a++) {
            const ang = (h.angle || 0) + (Math.PI * 2 * a) / arms;
            for (const frac of [0.45, 0.78, 1.0]) {
              const bx = h.cx + Math.cos(ang) * (radius * frac);
              const by = h.cy + Math.sin(ang) * (radius * frac);
              const r = frac === 1.0 ? orbR : orbR * 0.65;
              if (Collision.circleRectOverlap(bx, by, r, hurtbox)) {
                return h.label || "Rotating Plasma Blade";
              }
            }
          }
        }
      }

      return null;
    }

    renderMovingPlatforms(ctx) {
      for (let i = 0; i < this.movingPlatforms.length; i++) {
        const p = this.movingPlatforms[i];
        ctx.save();

        // Track rail behind moving platform
        ctx.strokeStyle = "rgba(100, 145, 210, 0.22)";
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(p.startX + p.w / 2, p.startY + p.h / 2);
        ctx.lineTo(p.endX + p.w / 2, p.endY + p.h / 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Platform body
        ctx.fillStyle = "#172b4f";
        ctx.strokeStyle = p.dangerousEdges ? "#ff547d" : "#4b9eff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 5);
        ctx.fill();
        ctx.stroke();

        // Safe top landing rail
        ctx.fillStyle = "#00e5ff";
        ctx.fillRect(p.x + 4, p.y, p.w - 8, 4);

        // Dangerous energized underside spikes if flagged
        if (p.dangerousEdges) {
          ctx.fillStyle = "#ff3d6e";
          const teeth = Math.max(3, Math.floor(p.w / 16));
          const step = p.w / teeth;
          for (let t = 0; t < teeth; t++) {
            const sx = p.x + t * step;
            ctx.beginPath();
            ctx.moveTo(sx + 2, p.y + p.h);
            ctx.lineTo(sx + step / 2, p.y + p.h + 8);
            ctx.lineTo(sx + step - 2, p.y + p.h);
            ctx.closePath();
            ctx.fill();
          }
        }

        ctx.restore();
      }
    }

    renderHazards(ctx) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 7);

      for (let i = 0; i < this.hazards.length; i++) {
        const h = this.hazards[i];
        ctx.save();

        if (h.type === "plasma_floor" || h.type === "spikes") {
          ctx.shadowColor = "#ff3d6e";
          ctx.shadowBlur = 12;

          // Base emitter strip
          ctx.fillStyle = "#3a0b1e";
          ctx.fillRect(h.x, h.y + h.h - 6, h.w, 6);

          // Glowing spikes / plasma teeth
          const toothW = 14;
          const count = Math.max(2, Math.floor(h.w / toothW));
          const actualW = h.w / count;
          ctx.fillStyle = pulse > 0.5 ? "#ff3d6e" : "#ff6188";
          for (let t = 0; t < count; t++) {
            const tx = h.x + t * actualW;
            ctx.beginPath();
            ctx.moveTo(tx + 1, h.y + h.h - 4);
            ctx.lineTo(tx + actualW / 2, h.y);
            ctx.lineTo(tx + actualW - 1, h.y + h.h - 4);
            ctx.closePath();
            ctx.fill();
          }
        } else if (h.type === "moving_obstacle" || h.type === "timed_barrier") {
          // Track guide line
          ctx.strokeStyle = "rgba(255, 61, 110, 0.25)";
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 6]);
          ctx.beginPath();
          ctx.moveTo(h.startX + h.w / 2, h.startY + h.h / 2);
          ctx.lineTo(h.endX + h.w / 2, h.endY + h.h / 2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.shadowColor = "#ff3d6e";
          ctx.shadowBlur = 14;
          ctx.fillStyle = h.type === "timed_barrier" ? "#471127" : "#3a0f24";
          ctx.strokeStyle = "#ff4f7a";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(h.x, h.y, h.w, h.h, 5);
          ctx.fill();
          ctx.stroke();

          // Inner pulsing core
          const warnColor = h.type === "timed_barrier" && h.warningActive && pulse > 0.45 ? "#ffb830" : null;
          ctx.fillStyle = warnColor || `rgba(255, 85, 130, ${(0.55 + pulse * 0.4).toFixed(2)})`;
          ctx.fillRect(h.x + 5, h.y + 5, Math.max(2, h.w - 10), Math.max(2, h.h - 10));

          if (h.type === "timed_barrier") {
            // Emitter housing & status beacon at top of gate track
            const ledColor = h.warningActive ? "#ffb830" : h.isOpen ? "#22e58b" : "#ff3d6e";
            ctx.shadowColor = ledColor;
            ctx.shadowBlur = 10;
            ctx.fillStyle = "#162642";
            ctx.fillRect(h.startX - 4, h.startY - 8, h.w + 8, 8);
            ctx.fillStyle = ledColor;
            ctx.beginPath();
            ctx.arc(h.startX + h.w / 2, h.startY - 4, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (h.type === "rotating_hazard") {
          const arms = h.arms || 2;
          const radius = h.radius || 58;
          const orbR = h.orbRadius || 10;

          // Subtle danger sweep circle
          ctx.strokeStyle = "rgba(255, 61, 110, 0.16)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(h.cx, h.cy, radius, 0, Math.PI * 2);
          ctx.stroke();

          ctx.shadowColor = "#ff3d6e";
          ctx.shadowBlur = 14;

          for (let a = 0; a < arms; a++) {
            const ang = (h.angle || 0) + (Math.PI * 2 * a) / arms;
            const ex = h.cx + Math.cos(ang) * radius;
            const ey = h.cy + Math.sin(ang) * radius;

            // Plasma beam arm
            ctx.strokeStyle = "#ff4f7a";
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(h.cx, h.cy);
            ctx.lineTo(ex, ey);
            ctx.stroke();

            ctx.strokeStyle = "#ffdbe5";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(h.cx, h.cy);
            ctx.lineTo(ex, ey);
            ctx.stroke();

            // Tip plasma orb
            ctx.fillStyle = "#ff3d6e";
            ctx.beginPath();
            ctx.arc(ex, ey, orbR, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(ex, ey, orbR * 0.42, 0, Math.PI * 2);
            ctx.fill();
          }

          // Center hub
          ctx.fillStyle = "#220a18";
          ctx.strokeStyle = "#ff6188";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(h.cx, h.cy, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        ctx.restore();
      }
    }
  }

  window.MC.HazardManager = HazardManager;
})();
