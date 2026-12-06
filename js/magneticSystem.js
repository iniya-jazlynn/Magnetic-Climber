(function () {
  "use strict";

  window.MC = window.MC || {};

  class MagneticSystem {
    constructor() {
      this.surfaces = [];
      this.inRangeTargets = [];
      this.candidateTarget = null;
      this.manualTarget = null;
      this.activeTarget = null;
      this.isAttracting = false;
      this.isLatched = false;
      this.toggleActive = false;
      this.attractTimer = 0;
      this.pulseClock = 0;
    }

    loadSurfaces(surfaceDefs) {
      this.surfaces = (surfaceDefs || []).map((s, idx) => ({
        id: s.id || `M${idx + 1}`,
        label: s.label || `MAG-${idx + 1}`,
        x: s.x,
        y: s.y,
        w: s.w || 64,
        h: s.h || 28,
        // Anchor point is center of the magnetic surface
        ax: s.ax !== undefined ? s.ax : s.x + (s.w || 64) / 2,
        ay: s.ay !== undefined ? s.ay : s.y + (s.h || 28) / 2,
        range: s.range || 330,
        strength: s.strength || 1850,
        maxSpeed: s.maxSpeed || 500,
        arrivalRadius: s.arrivalRadius || 44,
        orientation: s.orientation || "ceiling", // "ceiling" | "wall" | "node"
        scored: false,
        pulseOffset: idx * 1.1
      }));
      this.resetState();
    }

    resetActiveState() {
      this.inRangeTargets = [];
      this.candidateTarget = null;
      this.manualTarget = null;
      this.activeTarget = null;
      this.isAttracting = false;
      this.isLatched = false;
      this.toggleActive = false;
      this.attractTimer = 0;
    }

    resetState() {
      this.resetActiveState();
      for (const s of this.surfaces) {
        s.scored = false;
      }
    }

    update(dt, player, input, settings, callbacks) {
      this.pulseClock += dt;
      const px = player.x + player.w / 2;
      const py = player.y + player.h / 2;

      // 1. Detect all magnetic surfaces within attraction range
      this.inRangeTargets = [];
      for (let i = 0; i < this.surfaces.length; i++) {
        const s = this.surfaces[i];
        const dist = Math.hypot(s.ax - px, s.ay - py);
        const effectiveRange = this.activeTarget === s ? s.range * 1.12 : s.range;
        if (dist <= effectiveRange) {
          this.inRangeTargets.push({ surface: s, dist });
        }
      }

      // 2. Choose best candidate target (supports dual simultaneous magnetic targets & Q cycling)
      if (this.manualTarget && !this.inRangeTargets.some((t) => t.surface === this.manualTarget)) {
        this.manualTarget = null;
      }

      if (input.wasCycleTargetPressed && input.wasCycleTargetPressed() && this.inRangeTargets.length > 1) {
        const sorted = this.inRangeTargets.slice().sort((a, b) => a.surface.ax - b.surface.ax);
        const current = this.activeTarget || this.candidateTarget || sorted[0].surface;
        const idx = sorted.findIndex((t) => t.surface === current);
        const next = sorted[(idx + 1) % sorted.length].surface;
        this.manualTarget = next;
        if (this.isAttracting) {
          this.activeTarget = next;
          this.isLatched = false;
        }
        if (callbacks && callbacks.onTargetCycle) {
          callbacks.onTargetCycle(next);
        }
      }

      let dirIntent = 0;
      if (input.isLeft()) dirIntent -= 1;
      if (input.isRight()) dirIntent += 1;

      this.candidateTarget = this.manualTarget || null;
      if (!this.candidateTarget && this.inRangeTargets.length > 0) {
        let bestScore = Infinity;
        for (const item of this.inRangeTargets) {
          const s = item.surface;
          const dx = s.ax - px;
          let score = item.dist / s.range; // normalized 0..1

          // Directional preference when multiple targets overlap
          if (this.inRangeTargets.length > 1 && dirIntent !== 0) {
            const normDx = Math.max(-1, Math.min(1, (dx * dirIntent) / s.range));
            score -= normDx * 0.85;
          } else if (this.inRangeTargets.length > 1) {
            const facingAligned = dx * player.facing > 0;
            score += facingAligned ? -0.1 : 0.1;
          }

          if (score < bestScore) {
            bestScore = score;
            this.candidateTarget = s;
          }
        }
      }

      // 3. Determine activation intent (hold vs toggle mode)
      const mode = settings.magneticMode || "hold";
      let wantsAttract = false;
      if (mode === "toggle") {
        if (input.wasMagnetPressed()) {
          if (this.toggleActive) {
            this.toggleActive = false;
          } else if (this.candidateTarget) {
            this.toggleActive = true;
          }
        }
        if (!this.inRangeTargets.length) {
          this.toggleActive = false;
        }
        wantsAttract = this.toggleActive;
      } else {
        wantsAttract = input.isMagnetHeld();
      }

      // Cancel attraction cleanly if player performs a magnetic release jump
      if (player.justJumpedFromMagnet) {
        wantsAttract = false;
        this.toggleActive = false;
      }

      const wasAttracting = this.isAttracting;
      const wasLatched = this.isLatched;

      if (wantsAttract) {
        if (!this.activeTarget || !this.inRangeTargets.some((t) => t.surface === this.activeTarget)) {
          this.activeTarget = this.candidateTarget;
        }
        if (this.activeTarget) {
          this.isAttracting = true;
          this.attractTimer += dt;
          if (!wasAttracting && callbacks && callbacks.onActivate) {
            callbacks.onActivate(this.activeTarget, px, py);
          }
        } else {
          this.isAttracting = false;
          this.isLatched = false;
          this.attractTimer = 0;
        }
      } else {
        if (wasAttracting && wasLatched && dirIntent !== 0) {
          // Tangential slingshot release impulse when letting go from latch while steering
          player.vx = dirIntent * Math.max(Math.abs(player.vx), 295);
        }
        this.isAttracting = false;
        this.isLatched = false;
        this.activeTarget = null;
        this.attractTimer = 0;
      }

      // 4. Apply controlled magnetic attraction force
      if (this.isAttracting && this.activeTarget) {
        const target = this.activeTarget;
        const dx = target.ax - px;
        const dy = target.ay - py;
        const dist = Math.hypot(dx, dy) || 0.001;
        const ux = dx / dist;
        const uy = dy / dist;

        // Smooth acceleration ramp so attraction never snaps violently
        const ramp = Math.min(1, 0.35 + this.attractTimer / 0.14);

        // Check if player reached the target anchor dock
        const dockOffsetY = target.orientation === "ceiling" ? target.h / 2 + player.h / 2 + 2 : 0;
        const dockX = target.ax;
        const dockY = target.ay + dockOffsetY;
        const dockDist = Math.hypot(dockX - px, dockY - py);

        if (dockDist <= target.arrivalRadius) {
          this.isLatched = true;
          if (!target.scored) {
            target.scored = true;
            if (callbacks && callbacks.onTargetReached) {
              callbacks.onTargetReached(target, px, py);
            }
          }
          // Controlled magnetic hover-lock: pull gently to dock point while allowing lateral shimmy
          const springK = 11.5;
          const desiredVx = (dockX - px) * springK + dirIntent * 140;
          const desiredVy = (dockY - py) * springK;
          player.vx += (desiredVx - player.vx) * Math.min(1, dt * 14);
          player.vy += (desiredVy - player.vy) * Math.min(1, dt * 14);
        } else {
          this.isLatched = false;
          // Award target reached if player touches/brushes the magnetic surface closely
          if (dist <= target.arrivalRadius + 24 && !target.scored) {
            target.scored = true;
            if (callbacks && callbacks.onTargetReached) {
              callbacks.onTargetReached(target, px, py);
            }
          }

          // Desired pull velocity along vector toward anchor, smoothly capped
          const speedScale = Math.min(1, dist / 95);
          const pullSpeed = target.maxSpeed * (0.45 + 0.55 * speedScale) * ramp;

          // Maintain responsive lateral player steering during attraction
          const steerAccel = 980;
          const targetPullVx = ux * pullSpeed;
          const targetPullVy = uy * pullSpeed;

          const blend = Math.min(1, dt * (target.strength / 310) * ramp);
          player.vx += (targetPullVx - player.vx) * blend;
          player.vy += (targetPullVy - player.vy) * blend;

          if (dirIntent !== 0) {
            player.vx += dirIntent * steerAccel * dt;
          }

          // Prevent uncontrolled speed
          const maxTotalSpeed = target.maxSpeed * 1.18;
          const spd = Math.hypot(player.vx, player.vy);
          if (spd > maxTotalSpeed) {
            const s = maxTotalSpeed / spd;
            player.vx *= s;
            player.vy *= s;
          }
        }
      }
    }

    getStatusInfo() {
      if (this.isAttracting && this.activeTarget) {
        return {
          state: this.isLatched ? "LOCKED" : "ATTRACTING",
          inRange: true,
          active: true,
          targetLabel: this.activeTarget.label,
          multiCount: this.inRangeTargets.length
        };
      }
      if (this.candidateTarget) {
        return {
          state: "IN RANGE",
          inRange: true,
          active: false,
          targetLabel: this.inRangeTargets.length > 1
            ? `${this.candidateTarget.label} (+${this.inRangeTargets.length - 1})`
            : this.candidateTarget.label,
          multiCount: this.inRangeTargets.length
        };
      }
      return {
        state: "STANDBY",
        inRange: false,
        active: false,
        targetLabel: "NONE IN RANGE",
        multiCount: 0
      };
    }

    renderFields(ctx, player) {
      const px = player.x + player.w / 2;
      const py = player.y + player.h / 2;

      for (let i = 0; i < this.surfaces.length; i++) {
        const s = this.surfaces[i];
        const isInRange = this.inRangeTargets.some((t) => t.surface === s);
        const isCandidate = this.candidateTarget === s;
        const isActive = this.activeTarget === s && this.isAttracting;

        // Subtle electromagnetic range field
        ctx.save();
        const pulse = 0.5 + 0.5 * Math.sin(this.pulseClock * 3.2 + s.pulseOffset);

        const grad = ctx.createRadialGradient(s.ax, s.ay, 16, s.ax, s.ay, s.range);
        if (isActive) {
          grad.addColorStop(0, "rgba(0, 229, 255, 0.22)");
          grad.addColorStop(0.65, "rgba(0, 229, 255, 0.08)");
          grad.addColorStop(1, "rgba(0, 229, 255, 0)");
        } else if (isCandidate) {
          grad.addColorStop(0, "rgba(0, 229, 255, 0.14)");
          grad.addColorStop(1, "rgba(0, 229, 255, 0)");
        } else {
          grad.addColorStop(0, "rgba(41, 121, 255, 0.08)");
          grad.addColorStop(1, "rgba(41, 121, 255, 0)");
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.ax, s.ay, s.range, 0, Math.PI * 2);
        ctx.fill();

        // Outer range ring
        ctx.setLineDash(isActive ? [10, 6] : [6, 10]);
        ctx.lineDashOffset = -this.pulseClock * (isActive ? 46 : 16);
        ctx.lineWidth = isActive ? 2.2 : isCandidate ? 1.8 : 1.1;
        ctx.strokeStyle = isActive
          ? "rgba(125, 243, 255, 0.78)"
          : isCandidate
            ? `rgba(0, 229, 255, ${(0.38 + pulse * 0.2).toFixed(2)})`
            : isInRange
              ? "rgba(255, 184, 48, 0.4)"
              : "rgba(41, 121, 255, 0.24)";
        ctx.beginPath();
        ctx.arc(s.ax, s.ay, s.range, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Inward-pulling electromagnetic flux waves while actively attracting
        if (isActive) {
          for (let w = 0; w < 2; w++) {
            const waveProg = (this.pulseClock * 1.45 + w * 0.5) % 1;
            const waveR = Math.max(18, s.range * (1 - waveProg));
            ctx.strokeStyle = `rgba(125, 243, 255, ${(0.35 * waveProg).toFixed(3)})`;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(s.ax, s.ay, waveR, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        // Secondary preview tether if candidate is in range (not yet active)
        if (!this.isAttracting && isInRange) {
          ctx.strokeStyle = isCandidate ? "rgba(0, 229, 255, 0.42)" : "rgba(255, 184, 48, 0.26)";
          ctx.lineWidth = isCandidate ? 2 : 1.2;
          ctx.setLineDash([5, 6]);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(s.ax, s.ay);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      }

      // Active attraction beam + animated directional chevrons
      if (this.isAttracting && this.activeTarget && !player.dead) {
        const t = this.activeTarget;
        const dx = t.ax - px;
        const dy = t.ay - py;
        const dist = Math.hypot(dx, dy) || 1;
        const angle = Math.atan2(dy, dx);

        ctx.save();
        // Outer glow beam
        ctx.shadowColor = "#00e5ff";
        ctx.shadowBlur = 14;
        ctx.strokeStyle = "rgba(0, 229, 255, 0.65)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(t.ax, t.ay);
        ctx.stroke();

        // Inner energy core wave
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        const steps = Math.max(8, Math.floor(dist / 14));
        const nx = -dy / dist;
        const ny = dx / dist;
        for (let i = 0; i <= steps; i++) {
          const frac = i / steps;
          const wave = Math.sin(frac * 14 - this.pulseClock * 22) * (1 - Math.abs(frac - 0.5) * 2) * 7;
          const wx = px + dx * frac + nx * wave;
          const wy = py + dy * frac + ny * wave;
          if (i === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();

        // Directional chevrons moving from player toward magnetic surface
        const chevronCount = Math.max(2, Math.floor(dist / 58));
        for (let c = 0; c < chevronCount; c++) {
          const prog = ((c / chevronCount) + (this.pulseClock * 1.9)) % 1;
          const cx = px + dx * prog;
          const cy = py + dy * prog;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(angle);
          ctx.strokeStyle = "rgba(180, 250, 255, 0.9)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-6, -5);
          ctx.lineTo(4, 0);
          ctx.lineTo(-6, 5);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    renderSurfaces(ctx) {
      for (let i = 0; i < this.surfaces.length; i++) {
        const s = this.surfaces[i];
        const isCandidate = this.candidateTarget === s;
        const isActive = this.activeTarget === s && this.isAttracting;
        const isInRange = this.inRangeTargets.some((t) => t.surface === s);
        const pulse = 0.5 + 0.5 * Math.sin(this.pulseClock * 4.5 + s.pulseOffset);

        ctx.save();
        // Industrial housing block
        const glowColor = isActive ? "#7df3ff" : isCandidate ? "#00e5ff" : "#1d6eff";
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = isActive ? 22 : isCandidate ? 14 : 8;

        ctx.fillStyle = "#0e2244";
        ctx.strokeStyle = isActive ? "#ffffff" : isCandidate ? "#00e5ff" : "#388bff";
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.roundRect(s.x, s.y, s.w, s.h, 6);
        ctx.fill();
        ctx.stroke();

        // Glowing coil core bar
        ctx.fillStyle = isActive
          ? "#e0ffff"
          : isCandidate
            ? "#00e5ff"
            : `rgba(0, 210, 255, ${(0.55 + pulse * 0.35).toFixed(2)})`;
        ctx.fillRect(s.x + 8, s.y + s.h - 8, s.w - 16, 4);

        // Center magnet emblem / core node
        ctx.fillStyle = s.scored ? "#22e58b" : (isActive ? "#ffffff" : "#00e5ff");
        ctx.beginPath();
        ctx.arc(s.ax, s.ay, isActive ? 7 : 5.5, 0, Math.PI * 2);
        ctx.fill();

        if (s.scored) {
          ctx.strokeStyle = "rgba(34, 229, 139, 0.7)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(s.ax, s.ay, 11, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Target lock brackets when candidate or active
        if (isCandidate || isActive || isInRange) {
          const pad = isActive ? 10 : 7;
          const bColor = isActive ? "#ffffff" : isCandidate ? "#00e5ff" : "#ffb830";
          ctx.strokeStyle = bColor;
          ctx.lineWidth = isActive ? 2.4 : 1.6;
          const x1 = s.x - pad;
          const y1 = s.y - pad;
          const x2 = s.x + s.w + pad;
          const y2 = s.y + s.h + pad;
          const corner = 9;

          ctx.beginPath();
          // Top-left
          ctx.moveTo(x1, y1 + corner); ctx.lineTo(x1, y1); ctx.lineTo(x1 + corner, y1);
          // Top-right
          ctx.moveTo(x2 - corner, y1); ctx.lineTo(x2, y1); ctx.lineTo(x2, y1 + corner);
          // Bottom-left
          ctx.moveTo(x1, y2 - corner); ctx.lineTo(x1, y2); ctx.lineTo(x1 + corner, y2);
          // Bottom-right
          ctx.moveTo(x2 - corner, y2); ctx.lineTo(x2, y2); ctx.lineTo(x2, y2 - corner);
          ctx.stroke();
        }

        // Label tag above magnet
        ctx.shadowBlur = 0;
        ctx.font = "700 10px Cascadia Mono, Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = isActive ? "#ffffff" : isCandidate ? "#7df3ff" : "rgba(180, 220, 255, 0.75)";
        const tagText = !isActive && !isCandidate && isInRange && this.inRangeTargets.length > 1
          ? `${s.label} [Q]`
          : s.label;
        ctx.fillText(tagText, s.ax, s.y - 10);

        ctx.restore();
      }
    }
  }

  window.MC.MagneticSystem = MagneticSystem;
})();
