(function () {
  "use strict";

  window.MC = window.MC || {};

  const Collision = {
    rectsOverlap(a, b) {
      return (
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y
      );
    },

    circleRectOverlap(cx, cy, r, rect) {
      const nearestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
      const nearestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
      const dx = cx - nearestX;
      const dy = cy - nearestY;
      return dx * dx + dy * dy <= r * r;
    },

    distance(x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      return Math.hypot(dx, dy);
    },

    overlapsAny(rect, solids) {
      for (let i = 0; i < solids.length; i++) {
        if (Collision.rectsOverlap(rect, solids[i])) return true;
      }
      return false;
    },

    resolveHorizontal(entity, solids) {
      for (let i = 0; i < solids.length; i++) {
        const s = solids[i];
        if (!Collision.rectsOverlap(entity, s)) continue;

        // Ledge corner step-up forgiveness (<= 7px) so jumping/attracting barely short doesn't snag
        const footOverlap = (entity.y + entity.h) - s.y;
        if (entity.vy >= -80 && footOverlap > 0 && footOverlap <= 7) {
          const testRect = { x: entity.x, y: s.y - entity.h, w: entity.w, h: entity.h };
          if (!Collision.overlapsAny(testRect, solids)) {
            entity.y = testRect.y;
            entity.vy = Math.min(entity.vy, 0);
            entity.onGround = true;
            entity.standingPlatform = s;
            continue;
          }
        }

        if (entity.vx > 0) {
          entity.x = s.x - entity.w;
          entity.vx = 0;
          entity.hitWallRight = true;
        } else if (entity.vx < 0) {
          entity.x = s.x + s.w;
          entity.vx = 0;
          entity.hitWallLeft = true;
        } else {
          // Depenetrate along nearest edge if already overlapping
          const pushLeft = (entity.x + entity.w) - s.x;
          const pushRight = (s.x + s.w) - entity.x;
          if (pushLeft < pushRight) {
            entity.x = s.x - entity.w;
            entity.hitWallRight = true;
          } else {
            entity.x = s.x + s.w;
            entity.hitWallLeft = true;
          }
        }
      }
    },

    resolveVertical(entity, solids) {
      let landed = false;
      for (let i = 0; i < solids.length; i++) {
        const s = solids[i];
        if (!Collision.rectsOverlap(entity, s)) continue;
        if (entity.vy > 0) {
          entity.y = s.y - entity.h;
          entity.lastImpactVy = entity.vy;
          entity.vy = 0;
          entity.onGround = true;
          entity.standingPlatform = s;
          landed = true;
        } else if (entity.vy < 0) {
          // Ceiling corner correction (<= 7px) for smooth jumps and magnetic pulls
          const leftClip = (entity.x + entity.w) - s.x;
          const rightClip = (s.x + s.w) - entity.x;
          if (leftClip > 0 && leftClip <= 7) {
            const testRect = { x: s.x - entity.w, y: entity.y, w: entity.w, h: entity.h };
            if (!Collision.overlapsAny(testRect, solids)) {
              entity.x = testRect.x;
              continue;
            }
          } else if (rightClip > 0 && rightClip <= 7) {
            const testRect = { x: s.x + s.w, y: entity.y, w: entity.w, h: entity.h };
            if (!Collision.overlapsAny(testRect, solids)) {
              entity.x = testRect.x;
              continue;
            }
          }
          entity.y = s.y + s.h;
          entity.vy = 0;
          entity.hitCeiling = true;
        } else {
          const pushUp = (entity.y + entity.h) - s.y;
          const pushDown = (s.y + s.h) - entity.y;
          if (pushUp <= pushDown) {
            entity.y = s.y - entity.h;
            entity.onGround = true;
            entity.standingPlatform = s;
            landed = true;
          } else {
            entity.y = s.y + s.h;
            entity.hitCeiling = true;
          }
        }
      }
      return landed;
    }
  };

  window.MC.Collision = Collision;
})();
