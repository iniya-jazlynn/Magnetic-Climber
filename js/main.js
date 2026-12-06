(function () {
  "use strict";

  window.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("game-canvas");
    if (!canvas) return;

    const game = new window.MC.Game(canvas);
    game.init();

    window.addEventListener("resize", () => {
      game.resizeCanvas();
    });

    // Auto-pause if player switches browser tabs during active gameplay
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && game.state === "PLAYING") {
        game.pauseGame();
      }
    });

    // Expose safe debug/inspection handle
    window.__MC_GAME__ = game;
  });
})();
