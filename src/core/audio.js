export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.ambBus = null;
    this.sfxBus = null;
    this.radioBus = null;
    this.whiteBuf = null;
    this.brownBuf = null;
    this.radioOn = false;
    this.radioPos = { x: 0, y: 0, z: 0 };
    this.radioGain = null;
    this._masterVol = 0.85;
    this._paused = false;
    this._ambActive = false;
    this._ambNodes = [];
    this._ambFades = [];
    this._eventTimer = null;
    this._stepAlt = 0;
    this._radioNodes = [];
    this._radioTimers = [];
    this._chordIdx = 0;
    this._updAcc = 1;
  }

  init() {
    if (this.ctx) return;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this._paused ? 0.15 : this._masterVol;
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -18;
    this.compressor.ratio.value = 4;
    this.master.connect(this.compressor);
    this.compressor.connect(ctx.destination);
    this.ambBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.radioBus = ctx.createGain();
    this.ambBus.connect(this.master);
    this.sfxBus.connect(this.master);
    this.radioBus.connect(this.master);
    const sr = ctx.sampleRate;
    this.whiteBuf = ctx.createBuffer(1, Math.floor(sr * 2), sr);
    const wd = this.whiteBuf.getChannelData(0);
    for (let i = 0; i < wd.length; i++) wd[i] = Math.random() * 2 - 1;
    this.brownBuf = ctx.createBuffer(1, Math.floor(sr * 4), sr);
    const bd = this.brownBuf.getChannelData(0);
    let last = 0;
    let peak = 0;
    for (let i = 0; i < bd.length; i++) {
      last = last * 0.997 + (Math.random() * 2 - 1) * 0.02;
      bd[i] = last;
      const a = Math.abs(last);
      if (a > peak) peak = a;
    }
    const norm = peak > 1e-6 ? 0.75 / peak : 1;
    for (let i = 0; i < bd.length; i++) bd[i] *= norm;
  }

  resume() {
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  startAmbient() {
    if (!this.ctx || this._ambActive) return;
    this._ambActive = true;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    const rs = ctx.createBufferSource();
    rs.buffer = this.brownBuf;
    rs.loop = true;
    const rf = ctx.createBiquadFilter();
    rf.type = 'lowpass';
    rf.frequency.value = 160;
    const rg = ctx.createGain();
    rg.gain.value = 0.1;
    const rlfo = ctx.createOscillator();
    rlfo.frequency.value = 0.07;
    const rlg = ctx.createGain();
    rlg.gain.value = 0.025;
    rlfo.connect(rlg);
    rlg.connect(rg.gain);
    rs.connect(rf);
    rf.connect(rg);
    rg.connect(this.ambBus);
    rs.start(t);
    rlfo.start(t);

    const humG = ctx.createGain();
    humG.gain.value = 0.022;
    const hlp = ctx.createBiquadFilter();
    hlp.type = 'lowpass';
    hlp.frequency.value = 400;
    hlp.connect(humG);
    humG.connect(this.ambBus);
    const dlfo = ctx.createOscillator();
    dlfo.frequency.value = 0.13;
    const dlg = ctx.createGain();
    dlg.gain.value = 2.5;
    dlfo.connect(dlg);
    const hums = [];
    [['sawtooth', 50], ['sine', 100.3], ['sine', 149.7]].forEach((pair) => {
      const o = ctx.createOscillator();
      o.type = pair[0];
      o.frequency.value = pair[1];
      o.detune.value = Math.random() * 4 - 2;
      dlg.connect(o.detune);
      o.connect(hlp);
      o.start(t);
      hums.push(o);
    });
    dlfo.start(t);

    const hs = ctx.createBufferSource();
    hs.buffer = this.whiteBuf;
    hs.loop = true;
    const hf = ctx.createBiquadFilter();
    hf.type = 'bandpass';
    hf.frequency.value = 2400;
    hf.Q.value = 0.7;
    const hg = ctx.createGain();
    hg.gain.value = 0.012;
    hs.connect(hf);
    hf.connect(hg);
    hg.connect(this.ambBus);
    hs.start(t);

    this._ambNodes = [rs, rf, rlfo, rlg, hlp, hs, hf, dlfo, dlg].concat(hums);
    this._ambFades = [rg, humG, hg];
    this._scheduleEvent();
  }

  stopAmbient() {
    this._ambActive = false;
    if (this._eventTimer !== null) {
      clearTimeout(this._eventTimer);
      this._eventTimer = null;
    }
    if (!this.ctx) {
      this._ambNodes = [];
      this._ambFades = [];
      return;
    }
    const t = this.ctx.currentTime;
    this._ambNodes.forEach((n) => {
      try {
        if (typeof n.stop === 'function') n.stop(t + 0.3);
      } catch (e) {}
    });
    this._ambFades.forEach((g) => {
      try {
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(g.gain.value, t);
        g.gain.linearRampToValueAtTime(0.0001, t + 0.28);
      } catch (e) {}
    });
    const nodes = this._ambNodes.slice();
    const fades = this._ambFades.slice();
    this._ambNodes = [];
    this._ambFades = [];
    setTimeout(() => {
      nodes.forEach((n) => {
        try { n.disconnect(); } catch (e) {}
      });
      fades.forEach((n) => {
        try { n.disconnect(); } catch (e) {}
      });
    }, 420);
  }

  footstep(kind, running = false) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.001;
    this._stepAlt = (this._stepAlt + 1) % 2;
    const det = this._stepAlt === 0 ? 1.12 : 0.88;
    const mul = running ? 1.5 : 1;
    const dur = 0.055 + Math.random() * 0.025;
    const f = (380 + Math.random() * 220) * det * (running ? 0.93 : 1);
    const m = this._noiseBurst('bandpass', f, 3.5, dur, 0, 0, running ? 0.93 : 1);
    this._env(m.g, t, 0.002, dur, 0.12 * mul);
    if (kind === 'grate') {
      const c = this._noiseBurst('highpass', 1500, 0.8, 0.03, 0, 0, 1, null, t + 0.028);
      this._env(c.g, t + 0.028, 0.001, 0.03, 0.07 * mul);
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = 205 * det;
      const g = ctx.createGain();
      g.gain.value = 0;
      o.connect(g);
      g.connect(this.sfxBus);
      o.start(t);
      o.stop(t + 0.17);
      this._env(g, t, 0.004, 0.13, 0.045 * mul);
      o.onended = () => {
        try { o.disconnect(); g.disconnect(); } catch (e) {}
      };
    }
  }

  land(hard = false) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.001;
    const mul = hard ? 1.35 : 1;
    const n = this._noiseBurst('lowpass', hard ? 95 : 110, 0.9, 0.12, 0);
    this._env(n.g, t, 0.003, 0.12, 0.18 * mul);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(hard ? 190 : 170, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.09);
    const g = ctx.createGain();
    g.gain.value = 0;
    o.connect(g);
    g.connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.16);
    this._env(g, t, 0.004, 0.11, 0.14 * mul);
    o.onended = () => {
      try { o.disconnect(); g.disconnect(); } catch (e) {}
    };
  }

  jump() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.001;
    const w = this._noiseBurst('bandpass', 600, 2.2, 0.2, 0);
    w.flt.frequency.setValueAtTime(600, t);
    w.flt.frequency.exponentialRampToValueAtTime(1400, t + 0.18);
    this._env(w.g, t, 0.03, 0.18, 0.05);
  }

  doorStart(open = true) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.001;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(open ? 140 : 330, t);
    o.frequency.exponentialRampToValueAtTime(open ? 330 : 140, t + 0.45);
    const vib = ctx.createOscillator();
    vib.frequency.value = 6;
    const vg = ctx.createGain();
    vg.gain.value = 9;
    vib.connect(vg);
    vg.connect(o.frequency);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 750;
    const g = ctx.createGain();
    g.gain.value = 0;
    o.connect(lp);
    lp.connect(g);
    g.connect(this.sfxBus);
    o.start(t);
    vib.start(t);
    o.stop(t + 0.52);
    vib.stop(t + 0.52);
    this._env(g, t, 0.05, 0.45, 0.06);
    const cleanup = () => {
      try { o.disconnect(); vib.disconnect(); vg.disconnect(); lp.disconnect(); g.disconnect(); } catch (e) {}
    };
    o.onended = cleanup;
    if (open) this._pneumatic(t);
  }

  doorEnd(close = true) {
    if (!this.ctx || !close) return;
    this._pneumatic(this.ctx.currentTime + 0.001);
  }

  beep(ok = true) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.001;
    if (ok) {
      this._tone('sine', 880, t, 0.08, 0.07);
    } else {
      this._tone('square', 210, t, 0.17, 0.06);
      this._tone('square', 180, t + 0.19, 0.14, 0.05);
    }
  }

  pickup() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.001;
    [523.25, 659.25, 783.99].forEach((f, i) => this._tone('sine', f, t + i * 0.07, 0.26, 0.08));
    const sh = this._noiseBurst('highpass', 5200, 0.7, 0.42, 0, 0, 1, null, t);
    const p = sh.g.gain;
    p.setValueAtTime(0.0001, t);
    p.linearRampToValueAtTime(0.02, t + 0.12);
    p.exponentialRampToValueAtTime(0.0001, t + 0.42);
  }

  success() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.001;
    [392, 523.25, 659.25, 783.99].forEach((f, i) => this._tone('triangle', f, t + i * 0.13, 0.35, 0.09));
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(300, t);
    lp.frequency.exponentialRampToValueAtTime(1200, t + 1.6);
    const g = ctx.createGain();
    g.gain.value = 0;
    lp.connect(g);
    g.connect(this.sfxBus);
    const o1 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.value = 392;
    const o2 = ctx.createOscillator();
    o2.type = 'sawtooth';
    o2.frequency.value = 392;
    o2.detune.value = 9;
    o1.connect(lp);
    o2.connect(lp);
    o1.start(t);
    o2.start(t);
    o1.stop(t + 1.95);
    o2.stop(t + 1.95);
    this._env(g, t, 0.5, 1.35, 0.04);
    o1.onended = () => {
      try { o1.disconnect(); o2.disconnect(); lp.disconnect(); g.disconnect(); } catch (e) {}
    };
  }

  power() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.001;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(50, t);
    o.frequency.exponentialRampToValueAtTime(60, t + 2);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    const g = ctx.createGain();
    g.gain.value = 0;
    o.connect(lp);
    lp.connect(g);
    g.connect(this.sfxBus);
    o.start(t);
    o.stop(t + 2.25);
    this._env(g, t, 0.7, 1.45, 0.05);
    o.onended = () => {
      try { o.disconnect(); lp.disconnect(); g.disconnect(); } catch (e) {}
    };
    [0.12, 0.48, 0.92].forEach((dt) => {
      const c = this._noiseBurst('highpass', 2600, 1, 0.03, 0, Math.random() * 1.2 - 0.6, 1, null, t + dt);
      this._env(c.g, t + dt, 0.001, 0.028, 0.07);
    });
    const sw = this._noiseBurst('lowpass', 120, 0.8, 2, 0, 0, 1, null, t + 0.25);
    sw.flt.frequency.setValueAtTime(120, t + 0.25);
    sw.flt.frequency.exponentialRampToValueAtTime(2400, t + 2.15);
    const sp = sw.g.gain;
    sp.setValueAtTime(0.0001, t + 0.25);
    sp.linearRampToValueAtTime(0.06, t + 1.15);
    sp.linearRampToValueAtTime(0.0001, t + 2.25);
  }

  setRadio(on) {
    this.radioOn = !!on;
    if (!this.ctx) return;
    if (on && !this.radioGain) {
      const ctx = this.ctx;
      const rg = ctx.createGain();
      rg.gain.value = 0;
      rg.connect(this.radioBus);
      this.radioGain = rg;
      const cs = ctx.createBufferSource();
      cs.buffer = this.whiteBuf;
      cs.loop = true;
      const cf = ctx.createBiquadFilter();
      cf.type = 'highpass';
      cf.frequency.value = 2800;
      const cg = ctx.createGain();
      cg.gain.value = 0.008;
      cs.connect(cf);
      cf.connect(cg);
      cg.connect(rg);
      cs.start(ctx.currentTime);
      this._radioNodes = [cs, cf, cg];
      this._chordIdx = 0;
      this._playChord();
    } else if (!on && this.radioGain) {
      this._radioTimers.forEach((id) => clearTimeout(id));
      this._radioTimers = [];
      const t = this.ctx.currentTime;
      this._radioNodes.forEach((n) => {
        try {
          if (typeof n.stop === 'function') n.stop(t);
        } catch (e) {}
        try { n.disconnect(); } catch (e) {}
      });
      this._radioNodes = [];
      const rg = this.radioGain;
      this.radioGain = null;
      rg.gain.setTargetAtTime(0.0001, t, 0.09);
      setTimeout(() => {
        try { rg.disconnect(); } catch (e) {}
      }, 450);
    }
  }

  setRadioPosition(v3) {
    this.radioPos = { x: v3.x, y: v3.y, z: v3.z };
  }

  update(dt, listenerPos) {
    if (!this.ctx || !listenerPos) return;
    const d = typeof dt === 'number' ? dt : 0.016;
    this._updAcc += d;
    if (this._updAcc < 0.1) return;
    this._updAcc = 0;
    const t = this.ctx.currentTime;
    const dx = listenerPos.x - this.radioPos.x;
    const dy = listenerPos.y - this.radioPos.y;
    const dz = listenerPos.z - this.radioPos.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const u = 1 - dist / 17;
    const target = this.radioOn ? 0.5 * Math.pow(Math.max(0, u), 1.4) : 0;
    if (this.radioGain) this.radioGain.gain.setTargetAtTime(target, t, 0.12);
    const ambTarget = 1 - (this.radioOn ? 0.06 * Math.max(0, 1 - u) : 0);
    if (this.ambBus) this.ambBus.gain.setTargetAtTime(ambTarget, t, 0.5);
  }

  duckForPause(paused) {
    this._paused = !!paused;
    this._applyMaster(0.3);
  }

  setMasterVolume(v01) {
    this._masterVol = Math.min(1, Math.max(0, v01));
    if (!this._paused) this._applyMaster(0.05);
  }

  _applyMaster(ramp) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const gp = this.master.gain;
    gp.cancelScheduledValues(t);
    gp.setValueAtTime(gp.value, t);
    gp.linearRampToValueAtTime(this._paused ? 0.15 : this._masterVol, t + ramp);
  }

  _scheduleEvent() {
    if (!this._ambActive || !this.ctx) return;
    this._eventTimer = setTimeout(() => {
      if (!this._ambActive || !this.ctx) return;
      this._clank();
      if (Math.random() < 0.3) this._pingTelemetry();
      this._scheduleEvent();
    }, 8000 + Math.random() * 14000);
  }

  _clank() {
    const t = this.ctx.currentTime + 0.01;
    const f = 700 + Math.random() * 1200;
    const dur = 0.45 + Math.random() * 0.35;
    const b = this._noiseBurst('bandpass', f, 9, dur, 0, Math.random() * 1.6 - 0.8, 1, this.ambBus, t);
    b.flt.frequency.setValueAtTime(f, t);
    b.flt.frequency.exponentialRampToValueAtTime(Math.max(140, f * 0.35), t + dur * 0.8);
    this._env(b.g, t, 0.005, dur, 0.04 + Math.random() * 0.05);
  }

  _pingTelemetry() {
    const t = this.ctx.currentTime + 0.01;
    for (let i = 0; i < 2; i++) {
      const tt = t + i * 0.16;
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = 1240;
      const g = this.ctx.createGain();
      g.gain.value = 0;
      o.connect(g);
      g.connect(this.ambBus);
      o.start(tt);
      o.stop(tt + 0.14);
      this._env(g, tt, 0.004, 0.1, 0.03);
      o.onended = () => {
        try { o.disconnect(); g.disconnect(); } catch (e) {}
      };
    }
  }

  _pneumatic(t) {
    const b = this._noiseBurst('highpass', 1100, 0.7, 0.2, 0, 0, 1, null, t);
    this._env(b.g, t, 0.012, 0.19, 0.045);
  }

  _playChord() {
    if (!this.radioOn || !this.radioGain || !this.ctx) return;
    const ctx = this.ctx;
    const chords = [[220, 261.63, 329.63], [174.61, 220, 261.63], [261.63, 329.63, 392], [196, 246.94, 293.66]];
    const roots = [220, 174.61, 261.63, 196];
    const i = this._chordIdx % chords.length;
    this._chordIdx++;
    const t = ctx.currentTime + 0.02;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    lp.Q.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.15;
    const lg = ctx.createGain();
    lg.gain.value = 350;
    lfo.connect(lg);
    lg.connect(lp.frequency);
    const cg = ctx.createGain();
    cg.gain.value = 0.0001;
    lp.connect(cg);
    cg.connect(this.radioGain);
    const oscs = chords[i].map((f) => {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      o.detune.value = Math.random() * 8 - 4;
      o.connect(lp);
      o.start(t);
      o.stop(t + 4.35);
      return o;
    });
    lfo.start(t);
    lfo.stop(t + 4.35);
    cg.gain.setValueAtTime(0.0001, t);
    cg.gain.linearRampToValueAtTime(0.055, t + 0.9);
    cg.gain.setValueAtTime(0.055, t + 3.1);
    cg.gain.linearRampToValueAtTime(0.0001, t + 4.15);
    const bassRoot = roots[i] / 2;
    const timers = [];
    for (let k = 0; k < 4; k++) {
      timers.push(setTimeout(() => {
        if (this.radioOn && this.radioGain && this.ctx) this._tone('sine', bassRoot, this.ctx.currentTime + 0.02, 0.85, 0.05, this.radioGain);
      }, k * 1050));
    }
    oscs[0].onended = () => {
      try { oscs.forEach((o) => o.disconnect()); lfo.disconnect(); lg.disconnect(); lp.disconnect(); cg.disconnect(); } catch (e) {}
    };
    timers.push(setTimeout(() => this._playChord(), 4200));
    this._radioTimers = timers;
  }

  _tone(type, freq, t0, dur, vol, dest = null) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = 0;
    o.connect(g);
    g.connect(dest || this.sfxBus);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
    this._env(g, t0, Math.min(0.012, dur * 0.25), dur, vol);
    o.onended = () => {
      try { o.disconnect(); g.disconnect(); } catch (e) {}
    };
    return { o, g };
  }

  _noiseBurst(filterType, freq, Q, dur, gain, pan = 0, rate = 1, bus = null, t0 = null) {
    const ctx = this.ctx;
    const dest = bus || this.sfxBus;
    const ts = t0 === null ? ctx.currentTime + 0.001 : t0;
    const src = ctx.createBufferSource();
    src.buffer = this.whiteBuf;
    src.loop = true;
    src.playbackRate.value = rate;
    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.value = freq;
    flt.Q.value = Q;
    const g = ctx.createGain();
    g.gain.value = 0;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    src.connect(flt);
    flt.connect(g);
    g.connect(p);
    p.connect(dest);
    src.start(ts);
    src.stop(ts + dur + 0.06);
    if (gain > 0) this._env(g, ts, Math.min(0.008, dur * 0.2), dur, gain);
    src.onended = () => {
      try { src.disconnect(); flt.disconnect(); g.disconnect(); p.disconnect(); } catch (e) {}
    };
    return { src, flt, g, pan };
  }

  _env(g, t0, a, d, peak) {
    const p = g.gain;
    p.cancelScheduledValues(t0);
    p.setValueAtTime(0.0001, t0);
    p.linearRampToValueAtTime(Math.max(0.0002, peak), t0 + a);
    p.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  }
}
