/* ==========================================================================
   audio.js - every sound is generated with the WebAudio API.
   No audio files are shipped. Audio only starts after the first user gesture.
   ========================================================================== */

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.soundOn = true;
    this.musicOn = true;
    this.musicTimer = null;
    this.musicStep = 0;
    this.nextNoteTime = 0;
    this.started = false;
    this.noiseBuffer = null;
  }

  init() {
    if (this.ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;

      // Six swallows can land in the same frame (a lightning strike eats up to 24
      // objects), and the layers stack past full scale, which the browser clamps
      // into a crackle. A limiter on the master keeps the peaks inside the rails.
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -10;
      this.limiter.knee.value = 4;
      this.limiter.ratio.value = 16;
      this.limiter.attack.value = 0.002;
      this.limiter.release.value = 0.2;
      this.master.connect(this.limiter);
      this.limiter.connect(this.ctx.destination);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.85;
      this.sfxBus.connect(this.master);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.0;
      this.musicBus.connect(this.master);

      const len = Math.floor(this.ctx.sampleRate * 1.2);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (err) {
      console.warn('[audio] WebAudio unavailable', err);
    }
  }

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    if (!this.started) {
      this.started = true;
      if (this.musicOn) this.startMusic();
    }
  }

  setSound(on) {
    this.soundOn = on;
  }

  setMusic(on) {
    this.musicOn = on;
    if (!this.ctx) return;
    if (on && this.started) this.startMusic();
    else this.stopMusic();
  }

  get t() { return this.ctx ? this.ctx.currentTime : 0; }

  tone({ freq = 440, to = null, dur = 0.2, type = 'sine', gain = 0.2, delay = 0, attack = 0.008, bus = null }) {
    if (!this.ctx || !this.soundOn) return;
    const t0 = this.t + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(bus || this.sfxBus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise({ dur = 0.3, gain = 0.2, freq = 900, q = 0.8, type = 'lowpass', delay = 0, to = null, bus = null }) {
    if (!this.ctx || !this.soundOn || !this.noiseBuffer) return;
    const t0 = this.t + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    if (to) filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(bus || this.sfxBus);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  // One-shot hazard cues routed through the same SFX bus and master limiter.
  streetHazard(id) {
    if (id === 'gate') {
      this.tone({ freq: 168, to: 55, dur: .18, type: 'triangle', gain: .23 });
      this.noise({ dur: .14, freq: 1600, to: 360, gain: .14 });
      this.tone({ freq: 470, to: 115, dur: .09, type: 'square', gain: .042, delay: .104 });
    } else if (id === 'sweeper') {
      this.noise({ dur: .30, freq: 2600, to: 520, gain: .17, type: 'bandpass', q: 1.4 });
      this.tone({ freq: 235, to: 610, dur: .13, type: 'sawtooth', gain: .076 });
      this.tone({ freq: 430, to: 205, dur: .15, type: 'sawtooth', gain: .068, delay: .105 });
    } else if (id === 'skimmer') {
      this.tone({ freq: 1480, dur: .115, type: 'sine', gain: .23 });
      this.tone({ freq: 988, dur: .13, type: 'triangle', gain: .15, delay: .09 });
      this.tone({ freq: 494, to: 325, dur: .20, type: 'sine', gain: .16, delay: .18 });
    } else if (id === 'clock') {
      for (let i=0;i<5;i++) this.tone({freq:1060+i*95,to:700+i*90,dur:.055,type:'triangle',gain:.14,delay:[0,.12,.22,.30,.36][i]});
    } else if (id === 'splitter') {
      this.noise({dur:.105,freq:1800,to:400,gain:.18,type:'bandpass',q:1.15});
      [240,320,186].forEach((f,i)=>this.tone({freq:f,to:f*.62,dur:.16,delay:i*.073,type:'triangle',gain:.19-i*.026}));
    } else if (id === 'late') {
      this.tone({freq:335,to:570,dur:.30,type:'sine',gain:.22});
      this.tone({freq:680,to:310,dur:.26,type:'triangle',gain:.12,delay:.21});
      this.noise({dur:.32,freq:1450,to:380,type:'bandpass',gain:.16,delay:.13});
    } else if (id === 'press') {
      this.tone({freq:126,to:44,dur:.26,type:'sawtooth',gain:.22});
      this.noise({dur:.20,freq:760,to:180,type:'lowpass',gain:.19,delay:.02});
      this.tone({freq:58,to:38,dur:.16,type:'sine',gain:.19,delay:.19});
    } else if (id === 'slick') {
      this.noise({dur:.34,freq:900,to:220,type:'bandpass',q:.7,gain:.13});
      this.tone({freq:190,to:96,dur:.30,type:'sine',gain:.10,delay:.03});
    } else if (id === 'drag') {
      this.tone({freq:110,to:520,dur:.44,type:'sawtooth',gain:.13});
      this.tone({freq:230,to:1060,dur:.40,type:'sine',gain:.07,delay:.05});
      this.noise({dur:.15,freq:900,to:300,type:'lowpass',gain:.14,delay:.42});
    } else if (id === 'snatcher') {
      this.tone({freq:820,to:410,dur:.07,type:'square',gain:.09});
      this.noise({dur:.16,freq:1500,to:600,type:'bandpass',gain:.15,delay:.05});
      this.tone({freq:330,to:660,dur:.34,type:'triangle',gain:.11,delay:.12});
    }
  }

  // --- game sounds --------------------------------------------------------
  gulp(combo = 1) {
    const pitch = Math.min(2.2, 1 + (combo - 1) * 0.09);
    // A lightning strike can swallow two dozen objects in a second. Eight full
    // gulps at once add up to more than full scale, so voices that land on top of
    // each other are ducked instead of stacking into a crackle.
    const now = this.t;
    if (!this._gulps) this._gulps = [];
    this._gulps = this._gulps.filter((t) => now - t < 0.12);
    this._gulps.push(now);
    const duck = 1 / (1 + 0.55 * (this._gulps.length - 1));
    this.tone({ freq: 260 * pitch, to: 70, dur: 0.26, type: 'sine', gain: 0.32 * duck });
    if (duck > 0.45) this.tone({ freq: 520 * pitch, to: 160, dur: 0.14, type: 'triangle', gain: 0.09 * duck, delay: 0.01 });
    this.noise({ dur: 0.16, gain: 0.1 * duck, freq: 700, to: 220 });
  }

  /** The hole crossed into a bigger size class. Rising, and brighter each tier, so
      growing is a sound the player learns to want rather than just a number. */
  sizeUp(tierIdx = 1) {
    const base = 392 * Math.pow(1.12, Math.min(4, Math.max(0, tierIdx - 1)));
    [1, 1.25, 1.5, 2].forEach((m, i) =>
      this.tone({ freq: base * m, dur: 0.22, type: 'triangle', gain: 0.15, delay: i * 0.075 }));
    this.noise({ dur: 0.5, gain: 0.09, freq: 500, to: 2200, type: 'bandpass', q: 1.4, delay: 0.04 });
  }

  chime() {
    this.tone({ freq: 880, dur: 0.18, type: 'sine', gain: 0.12 });
    this.tone({ freq: 1320, dur: 0.22, type: 'sine', gain: 0.09, delay: 0.07 });
  }

  comboUp(level) {
    const base = 520 + Math.min(6, level) * 70;
    this.tone({ freq: base, to: base * 1.5, dur: 0.18, type: 'triangle', gain: 0.14 });
  }

  rumble() {
    this.noise({ dur: 1.5, gain: 0.34, freq: 260, to: 55, q: 1.2 });
    this.tone({ freq: 90, to: 34, dur: 1.2, type: 'sine', gain: 0.3 });
    this.noise({ dur: 0.5, gain: 0.16, freq: 1800, to: 400, delay: 0.1 });
  }

  zap() {
    this.tone({ freq: 1400, to: 240, dur: 0.22, type: 'sawtooth', gain: 0.1 });
    this.noise({ dur: 0.22, gain: 0.12, freq: 3000, to: 600, type: 'bandpass', q: 2 });
  }

  /** The landmark swallow. Not a louder rumble - a different animal: a sub thud
      with a long bell chord over it, so it is told apart from eating a big building
      by its shape in time, not by its volume. */
  landmark() {
    this.tone({ freq: 62, to: 30, dur: 1.1, type: 'sine', gain: 0.34 });
    this.noise({ dur: 0.35, gain: 0.2, freq: 900, to: 180, q: 1.0 });
    const chord = [523.25, 659.25, 783.99];
    chord.forEach((f, i) => this.tone({ freq: f, dur: 1.5, type: 'sine', gain: 0.13, delay: 0.08 + i * 0.02, attack: 0.02 }));
    this.tone({ freq: 1046.5, dur: 1.9, type: 'triangle', gain: 0.1, delay: 0.3 });
  }

  /** One tick per second in the last ten, pitched up as the clock runs out. */
  tick(secondsLeft) {
    const f = 660 + Math.max(0, 10 - secondsLeft) * 55;
    this.tone({ freq: f, dur: 0.07, type: 'square', gain: 0.06 });
    this.noise({ dur: 0.05, gain: 0.05, freq: 3200, type: 'bandpass', q: 3 });
  }

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.tone({ freq: f, dur: 0.34, type: 'triangle', gain: 0.2, delay: i * 0.11 }));
    this.tone({ freq: 1567.98, dur: 0.6, type: 'sine', gain: 0.1, delay: 0.45 });
  }

  lose() {
    const notes = [392, 329.63, 261.63];
    notes.forEach((f, i) => this.tone({ freq: f, dur: 0.3, type: 'sine', gain: 0.17, delay: i * 0.14 }));
  }

  click() {
    this.tone({ freq: 620, to: 760, dur: 0.07, type: 'square', gain: 0.05 });
  }

  coin() {
    this.tone({ freq: 1180, dur: 0.07, type: 'square', gain: 0.05 });
    this.tone({ freq: 1560, dur: 0.09, type: 'square', gain: 0.04, delay: 0.05 });
  }

  powerup() {
    this.tone({ freq: 300, to: 1200, dur: 0.3, type: 'triangle', gain: 0.14 });
    this.noise({ dur: 0.3, gain: 0.06, freq: 2400, to: 5000, type: 'bandpass', q: 3 });
  }

  // --- music --------------------------------------------------------------
  startMusic() {
    if (!this.ctx || !this.musicOn || this.musicTimer) return;
    this.musicBus.gain.setTargetAtTime(0.55, this.t, 0.6);
    this.nextNoteTime = this.t + 0.1;
    this.musicStep = 0;
    this.musicTimer = setInterval(() => this.scheduleMusic(), 220);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx && this.musicBus) this.musicBus.gain.setTargetAtTime(0.0, this.t, 0.2);
  }

  scheduleMusic() {
    if (!this.ctx || !this.musicOn) return;
    const scale = [0, 3, 5, 7, 10, 12, 15, 12, 10, 7, 5, 3];
    const root = 196; // G3
    const stepDur = 0.28;
    while (this.nextNoteTime < this.t + 0.6) {
      const i = this.musicStep % scale.length;
      const semi = scale[i];
      const freq = root * Math.pow(2, semi / 12);
      const t0 = this.nextNoteTime;
      // soft pluck
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.07, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
      osc.connect(g);
      g.connect(this.musicBus);
      osc.start(t0);
      osc.stop(t0 + 0.3);

      if (i % 4 === 0) {
        const bass = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        bass.type = 'sine';
        bass.frequency.setValueAtTime(root / 2, t0);
        bg.gain.setValueAtTime(0.0001, t0);
        bg.gain.exponentialRampToValueAtTime(0.08, t0 + 0.03);
        bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
        bass.connect(bg);
        bg.connect(this.musicBus);
        bass.start(t0);
        bass.stop(t0 + 0.55);
      }

      this.nextNoteTime += stepDur;
      this.musicStep++;
    }
  }
}

export function vibrate(ms, enabled) {
  if (!enabled) return;
  if (navigator.vibrate) {
    try { navigator.vibrate(ms); } catch (err) { /* ignore */ }
  }
}
