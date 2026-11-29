// Ember & Tide — sound: every effect is synthesized with WebAudio, no files.
// One job: small procedural sounds. Silent until the first user gesture.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
  }

  // Call from a user gesture (click / keypress). Safe to call repeatedly.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || !this.enabled) return;
    try {
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Audio is decoration; never let it break the game.
    }
  }

  _noise(dur, vol, lowpass) {
    if (!this.ctx || !this.enabled) return;
    try {
      const t0 = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(t0);
    } catch {
      // Audio is decoration; never let it break the game.
    }
  }

  swing() { this._noise(0.08, 0.25, 2400); }
  hit() { this._noise(0.12, 0.6, 900); this._tone(160, 0.1, 'square', 0.3, 60); }
  block() { this._tone(320, 0.08, 'triangle', 0.35, 220); this._noise(0.06, 0.3, 3200); }
  jump() { this._tone(280, 0.12, 'sine', 0.25, 520); }
  special() { this._tone(180, 0.35, 'sawtooth', 0.3, 900); this._noise(0.3, 0.25, 1600); }
  ko() { this._tone(220, 0.7, 'sawtooth', 0.4, 40); this._noise(0.5, 0.5, 500); }
  round() { this._tone(440, 0.12, 'square', 0.3); setTimeout(() => this._tone(660, 0.18, 'square', 0.3), 130); }
  select() { this._tone(520, 0.07, 'square', 0.25, 780); }
  win() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this._tone(f, 0.22, 'triangle', 0.3), i * 120));
  }
}
