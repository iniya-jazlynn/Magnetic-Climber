(function () {
  "use strict";

  window.MC = window.MC || {};

  class Player {
    constructor(x = 100, y = 400) {
      this.w = 28;
      this.h = 42;
      this.reset(x, y);
    }

    reset(x, y) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1;
      this.onGround = false;
      this.hitWallLeft = false;
      this.hitWallRight = false;
      this.hitCeiling = false;
      this.standingPlatform = null;
      this.lastImpactVy = 0;

      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.justJumpedFromMagnet = false;

      this.dead = false;
      this.victory = false;
      this.deathTimer = 0;
      this.victoryTimer = 0;

      this.animState = "idle";
      this.animTime = 0;
      this.landAnimTimer = 0;
      this.strideDustTimer = 0;
      this.scaleX = 1;
      this.scaleY = 1;
      this.bodyTilt = 0;
    }

    triggerJumpSquash() {
      this.scaleX = 0.82;
      this.scaleY = 1.22;
    }

    triggerLandSquash() {
      this.scaleX = 1.24;
      this.scaleY = 0.78;
      this.landAnimTimer = 0.14;
    }

    die() {
      if (this.dead) return;
      this.dead = true;
      this.deathTimer = 0.55;
      this.animState = "dead";
    }

    win() {
      if (this.victory) return;
      this.victory = true;
      this.victoryTimer = 0.8;
      this.animState = "victory";
    }

    updateAnimation(dt, magneticSystem) {
      this.animTime += dt;
      if (this.landAnimTimer > 0) {
        this.landAnimTimer = Math.max(0, this.landAnimTimer - dt);
      }

      // Smoothly recover squash & stretch
      const recoverRate = Math.min(1, dt * 13);
      this.scaleX += (1 - this.scaleX) * recoverRate;
      this.scaleY += (1 - this.scaleY) * recoverRate;

      if (this.dead) {
        this.animState = "dead";
        this.deathTimer = Math.max(0, this.deathTimer - dt);
        return;
      }

      if (this.victory) {
        this.animState = "victory";
        this.victoryTimer = Math.max(0, this.victoryTimer - dt);
        this.bodyTilt += (0 - this.bodyTilt) * recoverRate;
        return;
      }

      let targetTilt = 0;
      if (magneticSystem.isAttracting && magneticSystem.activeTarget) {
        this.animState = "attract";
        const px = this.x + this.w / 2;
        const py = this.y + this.h / 2;
        const dx = magneticSystem.activeTarget.ax - px;
        targetTilt = Math.max(-0.35, Math.min(0.35, dx / 260));
      } else if (!this.onGround) {
        this.animState = this.vy < 0 ? "jump" : "fall";
        targetTilt = Math.max(-0.14, Math.min(0.14, this.vx / 1400));
      } else if (this.landAnimTimer > 0 && Math.abs(this.vx) < 40) {
        this.animState = "land";
      } else if (Math.abs(this.vx) > 25) {
        this.animState = "run";
        targetTilt = (this.vx / 315) * 0.1;
      } else {
        this.animState = "idle";
      }

      this.bodyTilt += (targetTilt - this.bodyTilt) * Math.min(1, dt * 12);
    }

    render(ctx, magneticSystem) {
      if (this.dead && this.deathTimer <= 0.1) return;

      const cx = this.x + this.w / 2;
      const bottomY = this.y + this.h;
      const isAttract = this.animState === "attract";

      ctx.save();
      if (this.dead) {
        ctx.globalAlpha = Math.max(0, this.deathTimer / 0.55);
      } else if (this.victory) {
        ctx.globalAlpha = Math.max(0.25, 0.35 + (this.victoryTimer / 0.8) * 0.65);
      }

      // Pivot at feet center for crisp squash & stretch
      ctx.translate(cx, bottomY);
      ctx.rotate(this.bodyTilt);
      ctx.scale(this.scaleX * this.facing, this.scaleY);

      // Subtle idle bob or victory hover
      let bobY = 0;
      if (this.animState === "idle") {
        bobY = Math.sin(this.animTime * 4) * 1.4;
      } else if (this.animState === "victory") {
        bobY = -8 + Math.sin(this.animTime * 8) * 3;
      }
      ctx.translate(0, bobY);

      // Active magnetic suit aura
      if (isAttract || this.animState === "victory") {
        ctx.save();
        ctx.shadowColor = this.animState === "victory" ? "#22e58b" : "#00e5ff";
        ctx.shadowBlur = 18;
        ctx.strokeStyle = this.animState === "victory" ? "rgba(34, 229, 139, 0.7)" : "rgba(0, 229, 255, 0.75)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, -21, 17, 24, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Animation joint angles
      let legSwing = 0;
      let armSwing = 0;
      if (this.animState === "run") {
        const cycle = this.animTime * 15;
        legSwing = Math.sin(cycle) * 0.55;
        armSwing = -Math.sin(cycle) * 0.5;
      } else if (this.animState === "jump") {
        legSwing = 0.32;
        armSwing = -0.65;
      } else if (this.animState === "fall") {
        legSwing = -0.22;
        armSwing = -0.85;
      } else if (isAttract) {
        legSwing = Math.sin(this.animTime * 12) * 0.14;
        armSwing = -1.25;
      } else if (this.animState === "victory") {
        armSwing = -2.2;
      }

      // Flowing energy scarf / cape
      ctx.save();
      ctx.fillStyle = isAttract ? "#00e5ff" : "#1d6eff";
      const scarfWave = Math.sin(this.animTime * 11) * (this.animState === "run" || isAttract ? 4 : 1.5);
      ctx.beginPath();
      ctx.moveTo(-4, -27);
      ctx.quadraticCurveTo(-14, -24 + scarfWave, -18, -14 + scarfWave);
      ctx.lineTo(-9, -18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const bootCharge = isAttract || (!this.onGround && this.coyoteTimer > 0);

      // Back Arm
      this._drawLimb(ctx, -2, -26, 11, armSwing * 0.8 + 0.15, "#334d77", "#00e5ff");

      // Back Leg & Magnetic Boot
      this._drawLeg(ctx, -3, -14, -legSwing, "#24395c", bootCharge);

      // Torso (Exo-suit)
      ctx.fillStyle = "#1b2e52";
      ctx.strokeStyle = "#6aa8ff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-8, -30, 16, 18, 4);
      ctx.fill();
      ctx.stroke();

      // Magnetic Chest Core
      ctx.save();
      ctx.shadowColor = isAttract ? "#ffffff" : "#00e5ff";
      ctx.shadowBlur = isAttract ? 14 : 8;
      ctx.fillStyle = isAttract ? "#ffffff" : "#00e5ff";
      ctx.beginPath();
      ctx.arc(2, -21, isAttract ? 4.2 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Front Leg & Magnetic Boot
      this._drawLeg(ctx, 3, -14, legSwing, "#3b598a", bootCharge);

      // Helmet & Glowing Visor
      ctx.fillStyle = "#d9ebff";
      ctx.strokeStyle = "#4f8eff";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-7, -42, 15, 13, 5);
      ctx.fill();
      ctx.stroke();

      // Visor
      ctx.save();
      ctx.shadowColor = isAttract ? "#7df3ff" : "#00e5ff";
      ctx.shadowBlur = 8;
      ctx.fillStyle = isAttract ? "#ffffff" : "#00e5ff";
      ctx.beginPath();
      ctx.roundRect(0, -39, 8, 5.5, 2);
      ctx.fill();
      ctx.restore();

      // Front Arm
      this._drawLimb(ctx, 3, -26, 11, -armSwing, "#4b6ea8", isAttract ? "#ffffff" : "#00e5ff");

      ctx.restore();
    }

    _drawLimb(ctx, x, y, len, angle, color, cuffColor) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, len);
      ctx.stroke();

      ctx.fillStyle = cuffColor;
      ctx.beginPath();
      ctx.arc(0, len, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawLeg(ctx, x, y, angle, color, isAttract) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.strokeStyle = color;
      ctx.lineWidth = 4.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 11);
      ctx.stroke();

      // Magnetic boot sole
      ctx.fillStyle = isAttract ? "#7df3ff" : "#00b4d8";
      ctx.fillRect(-3, 10, 7.5, 4);
      ctx.restore();
    }
  }

  window.MC.Player = Player;
})();
