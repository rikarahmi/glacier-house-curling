// All sound is synthesised with WebAudio — no audio files. A filtered noise
// loop is the stone rumbling over pebbled ice, its loudness following the
// stone's speed; sweeping adds a brighter brush noise; stone collisions are
// short granite clacks; a soft two-note pad sits underneath as music.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicOn = true;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);

    this.noiseBuffer = this.makeNoiseBuffer();
    const noiseBuffer = this.noiseBuffer;
    this.iceSource = this.loopNoise(noiseBuffer, 420, 'lowpass');
    this.iceGain = this.iceSource.gain;
    this.brushSource = this.loopNoise(noiseBuffer, 2600, 'bandpass');
    this.brushGain = this.brushSource.gain;
    // The rink itself: a very quiet hall tone under everything, so the
    // sheet never sounds like a vacuum between deliveries.
    this.hallSource = this.loopNoise(noiseBuffer, 180, 'lowpass');
    this.hallGain = this.hallSource.gain;
    this.hallGain.gain.value = 0.018;
    this.startAmbientPad();
    this.tension = 0;
  }

  makeNoiseBuffer() {
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28; // soften toward a rumble
      data[i] = last * 2.4;
    }
    return buffer;
  }

  loopNoise(buffer, frequency, type) {
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    return { source, gain, filter };
  }

  startAmbientPad() {
    this.padGain = this.ctx.createGain();
    this.padGain.gain.value = this.musicOn ? 0.035 : 0;
    this.padGain.connect(this.master);
    // A slow, cold open fifth: A2 + E3 + B3, gently breathing.
    for (const freq of [110, 164.8, 246.9]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.value = 0.33;
      osc.connect(g).connect(this.padGain);
      osc.start();
    }
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.012;
    lfo.connect(lfoGain).connect(this.padGain.gain);
    lfo.start();
  }

  setIceLevel(speed, sweeping) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const ice = Math.min(0.5, speed / 620);
    this.iceGain.gain.setTargetAtTime(ice, t, 0.08);
    this.iceSource.filter.frequency.setTargetAtTime(300 + speed * 1.6, t, 0.1);
    this.brushGain.gain.setTargetAtTime(sweeping && speed > 12 ? 0.16 : 0, t, 0.05);
  }

  // Granite on granite. Strength drives volume and pitch, and a small
  // random detune keeps repeated hits from sounding identical.
  clack(strength) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const volume = Math.min(0.8, strength / 260);
    const basePitch = 900 + Math.min(700, strength * 2.2);
    const detune = 0.92 + Math.random() * 0.16;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(basePitch * detune, t);
    osc.frequency.exponentialRampToValueAtTime(380 * detune, t + 0.07);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.12);
    // A hard take-out also kicks a short spray of ice chips.
    if (strength > 150) {
      const chip = this.ctx.createBufferSource();
      chip.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 3200;
      const chipGain = this.ctx.createGain();
      chipGain.gain.setValueAtTime(Math.min(0.22, strength / 1600), t);
      chipGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      chip.connect(filter).connect(chipGain).connect(this.master);
      chip.start(t);
      chip.stop(t + 0.18);
    }
  }

  // 0 = early ends, 1 = deciding stone. The pad warms and the hall hushes
  // slightly as the match tightens; transitions are fades, never cuts.
  setTension(level) {
    if (!this.ctx || Math.abs(level - this.tension) < 0.05) return;
    this.tension = level;
    const t = this.ctx.currentTime;
    if (this.padGain && this.musicOn) {
      this.padGain.gain.setTargetAtTime(0.035 + level * 0.03, t, 0.8);
    }
    if (this.hallGain) {
      this.hallGain.gain.setTargetAtTime(0.018 - level * 0.007, t, 0.8);
    }
  }

  releaseWhoosh() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.brushGain.gain.cancelScheduledValues(t);
    this.brushGain.gain.setValueAtTime(0.12, t);
    this.brushGain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  }

  scoreChime(teamId) {
    if (!this.ctx) return;
    const notes = teamId === 'red' ? [523.25, 659.25, 783.99] : [392, 329.63, 261.63];
    notes.forEach((freq, i) => {
      const t = this.ctx.currentTime + i * 0.13;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.connect(gain).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
    return this.muted;
  }
}
