(function () {
  "use strict";

  window.MC = window.MC || {};

  const PhysicsConfig = {
    GRAVITY: 1550,
    FALL_GRAVITY: 1780,
    MAX_FALL_SPEED: 880,
    RUN_SPEED: 315,
    GROUND_ACCEL: 2400,
    GROUND_DECEL: 2700,
    AIR_ACCEL: 1500,
    AIR_DECEL: 420,
    JUMP_VELOCITY: 615,
    COYOTE_TIME: 0.11,
    JUMP_BUFFER: 0.12
  };

  class PhysicsEngine {
    stepPlayer(dt, player, input, solids, magneticSystem, audio, particles) {
      const Collision = window.MC.Collision;
      player.justJumpedFromMagnet = false;

      // Reset frame contact flags
      const wasOnGround = player.onGround;
      const prevPlatform = player.standingPlatform;
      player.onGround = false;
      player.hitWallLeft = false;
      player.hitWallRight = false;
      player.hitCeiling = false;
      player.standingPlatform = null;
      player.lastImpactVy = 0;

      // Carry player smoothly with moving platform delta before collision resolution
      if (wasOnGround && prevPlatform) {
        if (prevPlatform.dx) player.x += prevPlatform.dx;
        if (prevPlatform.dy) player.y += prevPlatform.dy;
      }

      // Timers
      if (wasOnGround) {
        player.coyoteTimer = PhysicsConfig.COYOTE_TIME;
      } else {
        player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
      }

      if (input.wasJumpPressed()) {
        player.jumpBufferTimer = PhysicsConfig.JUMP_BUFFER;
      } else {
        player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
      }

      // Horizontal input
      let moveDir = 0;
      if (input.isLeft()) moveDir -= 1;
      if (input.isRight()) moveDir += 1;
      if (moveDir !== 0) {
        player.facing = moveDir;
      }

      // 1. Apply horizontal movement & gravity when NOT actively locked/attracted
      if (!magneticSystem.isAttracting) {
        const accel = wasOnGround ? PhysicsConfig.GROUND_ACCEL : PhysicsConfig.AIR_ACCEL;
        const decel = wasOnGround ? PhysicsConfig.GROUND_DECEL : PhysicsConfig.AIR_DECEL;

        if (moveDir !== 0) {
          const targetVx = moveDir * PhysicsConfig.RUN_SPEED;
          if (Math.abs(player.vx) <= PhysicsConfig.RUN_SPEED || Math.sign(player.vx) !== moveDir) {
            const delta = targetVx - player.vx;
            const maxStep = accel * dt;
            player.vx += Math.abs(delta) <= maxStep ? delta : Math.sign(delta) * maxStep;
          } else {
            // Preserve magnetic slingshot momentum smoothly in the air
            player.vx *= Math.max(0, 1 - dt * 1.4);
          }
        } else {
          const maxStep = decel * dt;
          if (Math.abs(player.vx) <= maxStep) {
            player.vx = 0;
          } else {
            player.vx -= Math.sign(player.vx) * maxStep;
          }
        }

        // Gravity
        const g = player.vy > 0 ? PhysicsConfig.FALL_GRAVITY : PhysicsConfig.GRAVITY;
        player.vy = Math.min(PhysicsConfig.MAX_FALL_SPEED, player.vy + g * dt);
      } else {
        // Subtle gravity bias during magnetic pull (except when latched) for natural arc
        if (!magneticSystem.isLatched) {
          player.vy = Math.min(PhysicsConfig.MAX_FALL_SPEED, player.vy + PhysicsConfig.GRAVITY * 0.14 * dt);
        }
      }

      // 2. Jump handling (normal coyote/buffer jump OR magnetic release jump)
      if (player.jumpBufferTimer > 0) {
        if (player.coyoteTimer > 0) {
          player.vy = -PhysicsConfig.JUMP_VELOCITY;
          player.onGround = false;
          player.coyoteTimer = 0;
          player.jumpBufferTimer = 0;
          player.triggerJumpSquash();
          if (audio) audio.playJump();
          if (particles) particles.emitJumpDust(player.x + player.w / 2, player.y + player.h);
        } else if (magneticSystem.isAttracting) {
          // Magnetic release jump with directional momentum boost!
          player.vy = -PhysicsConfig.JUMP_VELOCITY * 0.92;
          if (moveDir !== 0 && Math.abs(player.vx) < 285) {
            player.vx = moveDir * 295;
          }
          player.justJumpedFromMagnet = true;
          player.jumpBufferTimer = 0;
          player.triggerJumpSquash();
          if (audio) audio.playJump();
          if (particles) particles.emitJumpDust(player.x + player.w / 2, player.y + player.h / 2);
        }
      }

      // Variable jump height (short hop when releasing Space early while rising)
      if (!magneticSystem.isAttracting && !input.isJumpHeld() && player.vy < -220) {
        player.vy += PhysicsConfig.GRAVITY * 1.45 * dt;
      }

      // 3. Axis-separated movement & collision resolution
      player.x += player.vx * dt;
      Collision.resolveHorizontal(player, solids);

      player.y += player.vy * dt;
      const landed = Collision.resolveVertical(player, solids);

      if (landed && !wasOnGround && player.lastImpactVy > 110) {
        player.triggerLandSquash();
        if (audio) audio.playLand(player.lastImpactVy);
        if (particles) particles.emitLandDust(player.x + player.w / 2, player.y + player.h, player.lastImpactVy);
      }

      // Footsteps audio & stride dust while running on ground
      if (player.onGround && Math.abs(player.vx) > 90) {
        if (audio) audio.playStep(dt);
        if (particles) {
          player.strideDustTimer -= dt;
          if (player.strideDustTimer <= 0) {
            player.strideDustTimer = 0.22;
            particles.emitStepDust(player.x + player.w / 2, player.y + player.h, player.facing);
          }
        }
      } else {
        player.strideDustTimer = 0;
      }
    }
  }

  window.MC.PhysicsConfig = PhysicsConfig;
  window.MC.PhysicsEngine = PhysicsEngine;
})();
