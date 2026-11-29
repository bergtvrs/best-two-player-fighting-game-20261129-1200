// Ember & Tide — input: keyboard edges and mouse, for both players.
// One job: turn raw DOM events into per-frame "held" and "just pressed" answers.
import { CONTROLS } from './config.js';

// A virtual pad: the same shape for a keyboard player and for the CPU driver.
export function emptyPad() {
  return { left: false, right: false, jump: false, down: false, jab: false, kick: false, special: false, confirm: false };
}

export class Input {
  constructor() {
    this.held = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, down: false };
    this.anyKey = false;
    this._onKeyDown = (event) => {
      if (event.repeat) return;
      this.held.add(event.code);
      this.pressed.add(event.code);
      this.anyKey = true;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
    };
    this._onKeyUp = (event) => {
      this.held.delete(event.code);
    };
    this._onMouseMove = (event) => {
      const rect = event.target.getBoundingClientRect();
      this.mouse.x = event.clientX - rect.left;
      this.mouse.y = event.clientY - rect.top;
    };
    this._onMouseDown = (event) => {
      this.mouse.down = true;
      this.mouse.clicked = true;
      const rect = event.target.getBoundingClientRect();
      this.mouse.x = event.clientX - rect.left;
      this.mouse.y = event.clientY - rect.top;
    };
    this._onMouseUp = () => {
      this.mouse.down = false;
    };
  }

  attach(canvas) {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
  }

  // Call once per frame, after the game has read this frame's edges.
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
    this.anyKey = false;
  }

  isHeld(code) {
    return this.held.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  // Build one player's pad from the keyboard mapping.
  padFor(player) {
    const map = CONTROLS[player];
    const pad = emptyPad();
    pad.left = this.isHeld(map.left);
    pad.right = this.isHeld(map.right);
    pad.jump = this.wasPressed(map.jump);
    pad.down = this.isHeld(map.down);
    pad.jab = this.wasPressed(map.jab);
    pad.kick = this.wasPressed(map.kick);
    pad.special = this.wasPressed(map.special);
    pad.confirm = this.wasPressed('Enter') || this.wasPressed('Space') || this.mouse.clicked;
    return pad;
  }

  confirmPressed() {
    return this.wasPressed('Enter') || this.wasPressed('Space') || this.mouse.clicked;
  }
}

// The URL's query: ?shot=title&seed=1 renders one deterministic frame,
// ?selftest=1 runs a scripted fight and reports the result into the DOM.
export function readQuery() {
  const params = new URLSearchParams(window.location.search);
  return {
    shot: params.get('shot'),
    seed: Number(params.get('seed') || '1') || 1,
    selftest: params.get('selftest') === '1',
  };
}
