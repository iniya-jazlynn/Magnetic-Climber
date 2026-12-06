(function () {
  "use strict";

  window.MC = window.MC || {};

  class InputManager {
    constructor() {
      this.keysDown = new Set();
      this.justPressed = new Set();
      this.justReleased = new Set();
      this.bound = false;

      this._onKeyDown = this._onKeyDown.bind(this);
      this._onKeyUp = this._onKeyUp.bind(this);
      this._onBlur = this._onBlur.bind(this);
    }

    attach() {
      if (this.bound) return;
      window.addEventListener("keydown", this._onKeyDown, { passive: false });
      window.addEventListener("keyup", this._onKeyUp);
      window.addEventListener("blur", this._onBlur);
      this.bound = true;
    }

    detach() {
      if (!this.bound) return;
      window.removeEventListener("keydown", this._onKeyDown);
      window.removeEventListener("keyup", this._onKeyUp);
      window.removeEventListener("blur", this._onBlur);
      this.bound = false;
    }

    _normalizeCode(e) {
      return e.code || e.key;
    }

    _onKeyDown(e) {
      const code = this._normalizeCode(e);
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)) {
        e.preventDefault();
      }
      if (!this.keysDown.has(code)) {
        this.justPressed.add(code);
      }
      this.keysDown.add(code);
    }

    _onKeyUp(e) {
      const code = this._normalizeCode(e);
      this.keysDown.delete(code);
      this.justReleased.add(code);
    }

    _onBlur() {
      this.keysDown.clear();
      this.justPressed.clear();
      this.justReleased.clear();
    }

    clearTransient() {
      this.justPressed.clear();
      this.justReleased.clear();
    }

    clearAll() {
      this._onBlur();
    }

    isLeft() {
      return this.keysDown.has("KeyA") || this.keysDown.has("ArrowLeft");
    }

    isRight() {
      return this.keysDown.has("KeyD") || this.keysDown.has("ArrowRight");
    }

    isJumpHeld() {
      return this.keysDown.has("Space");
    }

    wasJumpPressed() {
      return this.justPressed.has("Space");
    }

    isMagnetHeld() {
      return this.keysDown.has("KeyE");
    }

    wasMagnetPressed() {
      return this.justPressed.has("KeyE");
    }

    wasPausePressed() {
      return this.justPressed.has("Escape");
    }

    wasRestartPressed() {
      return this.justPressed.has("KeyR");
    }

    wasCycleTargetPressed() {
      return this.justPressed.has("KeyQ");
    }
  }

  window.MC.InputManager = InputManager;
})();
