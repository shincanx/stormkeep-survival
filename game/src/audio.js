// Synthesised sound: no audio files, everything is WebAudio oscillators and noise.
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rainGain = null;
    this.rainSource = null;
    this.humOsc = null;
    this.humGain = null;
    this.started = false;
  }

  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.startRain();
      this.startHum();
      this.started = true;
    } catch (e) {
      this.ctx = null;
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ctx) this.ctx.suspend();
    if (this.ctx && !muted) this.ctx.resume();
  }

  setStormIntensity(v) {
    if (this.rainGain) this.rainGain.gain.value = 0.02 + v * 0.05;
  }

  setLampHum(on) {
    if (this.humGain) this.humGain.gain.value = on ? 0.015 : 0.0;
  }

  startRain() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    this.rainSource = src;
    this.rainGain = gain;
  }

  startHum() {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 58;
    const gain = ctx.createGain();
    gain.gain.value = 0.012;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    this.humOsc = osc;
    this.humGain = gain;
  }

  blip(freq, dur, type, vol) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  pickup() { this.blip(660, 0.12, 'sine', 0.09); setTimeout(() => this.blip(880, 0.14, 'sine', 0.07), 70); }
  swing() { this.blip(220, 0.1, 'sawtooth', 0.04); }
  hit() { this.blip(140, 0.12, 'square', 0.08); }
  build() { this.blip(320, 0.1, 'triangle', 0.09); setTimeout(() => this.blip(420, 0.12, 'triangle', 0.08), 90); }
  eat() { this.blip(520, 0.1, 'sine', 0.08); }
  flare() { this.blip(980, 0.35, 'sine', 0.1); }
  hurt() { this.blip(90, 0.25, 'sawtooth', 0.12); }
  drownedDie() { this.blip(70, 0.4, 'sawtooth', 0.08); }

  thunder(delaySec) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + (delaySec || 0);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, t0);
    osc.frequency.exponentialRampToValueAtTime(38, t0 + 1.4);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.22, t0 + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 1.6);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 1.7);
  }
}
