// Suoni sintetizzati: motore, acqua, urti, campane e musica.
import { clamp } from './util.js';
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
export class Sound {
  constructor() { this.on = false; this.music = true; }
  start() {
    if (this.on) { this.cx.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.cx = new C(); this.on = true;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; this.master = c.createGain(); this.master.gain.value = .8; this.master.connect(comp).connect(c.destination);
    const len = c.sampleRate * 2.4, ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .5; this.rev.connect(rg).connect(this.master);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // motore
    this.eg = c.createGain(); this.eg.gain.value = 0; this.ef = c.createBiquadFilter(); this.ef.type = 'lowpass'; this.ef.Q.value = 2.5; const sh = c.createWaveShaper(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) cv[i] = Math.tanh((i / 128 - 1) * 2.4); sh.curve = cv; this.osc = [['sawtooth', 1], ['square', .5], ['sawtooth', 1.008]].map(([t, m]) => { const o = c.createOscillator(), g = c.createGain(); o.type = t; g.gain.value = .3; o.connect(g).connect(sh); o.start(); return [o, m]; }); sh.connect(this.ef).connect(this.eg); this.eg.connect(this.master); this.es = c.createGain(); this.es.gain.value = .12; this.eg.connect(this.es).connect(this.rev);
    const trem = c.createOscillator(), tg = c.createGain(); trem.frequency.value = 19; tg.gain.value = .02; trem.connect(tg).connect(this.eg.gain); trem.start(); this.trem = trem;
    const loop = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.master); s.start(); return { b, g }; };
    this.wash = loop('bandpass', 900, .5); this.lap = loop('lowpass', 320, .6); this.hiss = loop('highpass', 2600, .4); this.lap.g.gain.value = .05;
    // musica
    this.mg = c.createGain(); this.mg.gain.value = .0; this.mf = c.createBiquadFilter(); this.mf.type = 'lowpass'; this.mf.frequency.value = 600; this.mf.Q.value = .8; this.mf.connect(this.mg).connect(this.master); this.dl = c.createDelay(1); this.dl.delayTime.value = 60 / 118 * .75; const fb = c.createGain(); fb.gain.value = .42; this.dl.connect(fb).connect(this.dl); this.dl.connect(this.mf); this.step = 0; this.next = c.currentTime + .1; this.timer = setInterval(() => this.sched(), 40);
  }
  env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  tone(type, f, t, a, p, d, out, det = 0) { const c = this.cx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; this.env(g, t, a, p, d); o.connect(g).connect(out); o.start(t); o.stop(t + a + d + .05); return o; }
  burst(type, f, t, p, d, out, q = 1) { const c = this.cx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(f, t); b.Q.value = q; this.env(g, t, .003, p, d); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + d + .1); return b; }
  sched() {
    const c = this.cx; if (c.state !== 'running') return; if (this.next < c.currentTime) this.next = c.currentTime + .05; const S = 60 / 118 / 4;
    while (this.next < c.currentTime + .16) {
      const i = this.step++, t = this.next + (i & 1 ? S * .08 : 0), bar = i >> 4, k = i & 15; this.next += S; if (!this.music) continue;
      const ch = [[45, 57, 60, 64, 67], [41, 57, 60, 65, 69], [38, 57, 62, 65, 69], [40, 56, 59, 64, 68]][(bar >> 1) & 3], hot = this.heat || 0;
      if (k % 4 === 0) { const o = this.tone('sine', 128, t, .002, .85, .24, this.mg); o.frequency.exponentialRampToValueAtTime(44, t + .09); }
      if (k === 4 || k === 12) { this.burst('bandpass', 1700, t, .28, .13, this.mg, .8); this.burst('highpass', 5200, t, .10, .10, this.mg); }
      if (k % 4 === 2) this.burst('highpass', 8200, t, .13, .06, this.mg); else if (hot > .35) this.burst('highpass', 9500, t, .05, .025, this.mg);
      if ([0, 3, 6, 8, 11, 14].includes(k)) { const n = ch[0] - (k === 11 ? 0 : 12) + (k === 14 ? 12 : 0); this.tone('sawtooth', mtof(n), t, .005, .30, .17, this.mf); this.tone('square', mtof(n), t, .005, .14, .15, this.mf, 6); }
      if (k === 0 && !(bar & 1)) for (const n of ch.slice(1)) for (const d of [-9, 8]) this.tone('sawtooth', mtof(n), t, .5, .030, S * 30, this.mf, d);
      const m = [0, 2, 3, 1, 4, 2, 3, 0][(k >> 1) % 8]; if (!(k & 1) || hot > .55) if ((bar >> 2) & 1 || hot > .25) { const n = ch[1 + (m & 3)] + 12 + (k % 7 === 6 ? 12 : 0); this.tone('triangle', mtof(n), t, .004, .13, .20, this.mf); this.tone('square', mtof(n), t, .004, .035, .16, this.dl); }
    }
  }
  update(p, width, playing) {
    if (!this.on) return; const t = this.cx.currentTime, r = p.rpm, f = (34 + r * 92 + (p.turbo ? 18 : 0) + (p.air > .1 ? 24 : 0)) * (this.tono = p.F?.tono ?? this.tono ?? 1); for (const [o, m] of this.osc) o.frequency.setTargetAtTime(f * m, t, .05); this.ef.frequency.setTargetAtTime(170 + r * 1500 + (p.turbo ? 700 : 0), t, .06); this.eg.gain.setTargetAtTime(playing ? .035 + r * .085 : .012, t, .08); this.trem.frequency.setTargetAtTime(9 + r * 26, t, .1); this.es.gain.setTargetAtTime(clamp(.42 - width * .02, .05, .42), t, .3);
    const s = clamp(p.speed / 22); this.wash.g.gain.setTargetAtTime(p.air > .1 ? .01 : s * s * .22, t, .08); this.wash.b.frequency.setTargetAtTime(500 + s * 1300, t, .1); this.hiss.g.gain.setTargetAtTime(p.drifting && p.air < .1 ? clamp(Math.abs(p.side) / 8) * .12 : 0, t, .06);
    this.heat = p.heat || 0; this.mf.frequency.setTargetAtTime(playing ? 420 + s * 2600 + this.heat * 3800 : 480, t, .5); this.mg.gain.setTargetAtTime(this.music ? (playing ? .34 : .22) : 0, t, .3);
  }
  play(k, v = 1) {
    if (!this.on) return; const t = this.cx.currentTime + .005, M = this.master, R = this.rev;
    if (k === 'hit') { const o = this.tone('triangle', 130, t, .002, .5 * v, .22, M); o.frequency.exponentialRampToValueAtTime(48, t + .16); this.burst('lowpass', 900, t, .5 * v, .16, M); this.burst('bandpass', 2400, t, .16 * v, .1, R); }
    if (k === 'splash') { this.burst('lowpass', 1500, t, .5 * v, .5, M).frequency.exponentialRampToValueAtTime(260, t + .5); this.burst('highpass', 3000, t + .03, .14 * v, .5, R); }
    if (k === 'pick') [69, 76, 81].forEach((n, i) => { this.tone('triangle', mtof(n), t + i * .07, .004, .28, .32, M); this.tone('sine', mtof(n + 12), t + i * .07, .004, .10, .5, R); });
    if (k === 'done') [69, 73, 76, 81, 88].forEach((n, i) => { this.tone('triangle', mtof(n), t + i * .075, .004, .30, .5, M); this.tone('sine', mtof(n + 12), t + i * .075, .004, .14, .9, R); });
    if (k === 'style') { this.tone('sine', mtof(81 + v * 2), t, .003, .16, .16, M); this.tone('sine', mtof(88 + v * 2), t + .05, .003, .12, .2, R); }
    if (k === 'tick') this.tone('square', 990, t, .002, .07, .05, M);
    if (k === 'horn') for (const n of [57, 61, 64]) { this.tone('sawtooth', mtof(n), t, .02, .13, .55, this.ef2 || (this.ef2 = (() => { const b = this.cx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 1500; b.connect(M); b.connect(R); return b; })())); }
    if (k === 'sirena') for (const [i, n] of [62, 66, 69, 74].entries()) { this.tone('sawtooth', mtof(n - 12), t + i * 1.25, .12, .10, 1.3, R); this.tone('triangle', mtof(n), t + i * 1.25, .12, .16, 1.2, M); }
    if (k === 'miao') { const o = this.tone('sawtooth', 520, t, .05, .16, .55, this.mf), q = this.tone('triangle', 520, t, .05, .22, .55, M); for (const x of [o, q]) { x.frequency.linearRampToValueAtTime(860, t + .16); x.frequency.linearRampToValueAtTime(430, t + .55); } }
    if (k === 'delfino') for (let i = 0; i < 4; i++) { const o = this.tone('sine', 2300, t + i * .11, .005, .07, .09, R); o.frequency.linearRampToValueAtTime(4600 + i * 300, t + i * .11 + .08); }
    if (k === 'onda') { for (const [f, d] of [[62, .9], [46, 1.2]]) { const o = this.tone('sine', f * 2.2, t, .004, .8 * v, d, M); o.frequency.exponentialRampToValueAtTime(f * .6, t + d * .7); } this.burst('lowpass', 700, t, .5 * v, .6, M); this.burst('bandpass', 1400, t, .18 * v, .5, R); }
    if (k === 'fumo') this.burst('highpass', 1800, t, .28 * v, 2.2, M, .5);
    if (k === 'getto') { this.burst('bandpass', 1300, t, .5 * v, 2.7, M, .4); this.burst('highpass', 3600, t, .16 * v, 2.6, R, .4); }
    if (k === 'lancio') { this.burst('lowpass', 1100, t, .45 * v, .35, M).frequency.exponentialRampToValueAtTime(220, t + .35); }
    if (k === 'siluro') { const o = this.tone('sawtooth', 190, t, .01, .20 * v, .8, this.mf); o.frequency.exponentialRampToValueAtTime(620, t + .7); this.burst('bandpass', 1900, t, .35 * v, .7, M, .6); }
    if (k === 'scoppio') { const o = this.tone('sine', 120, t, .002, .9 * v, .8, M); o.frequency.exponentialRampToValueAtTime(30, t + .6); this.burst('lowpass', 1600, t, .9 * v, .9, M).frequency.exponentialRampToValueAtTime(180, t + .9); this.burst('highpass', 2600, t + .1, .2 * v, 1.2, R); }
    if (k === 'rete') for (let i = 0; i < 5; i++) this.tone('square', 95 - i * 13, t + i * .07, .003, .14, .07, M);
    if (k === 'bip') this.tone('square', 1480, t, .002, .06, .05, M);
    if (k === 'pronto') { this.tone('triangle', mtof(76), t, .004, .13, .12, M); this.tone('triangle', mtof(83), t + .08, .004, .13, .22, M); }
    if (k === 'vuoto') this.tone('square', 130, t, .002, .05, .07, M);
    if (k === 'bell') for (let i = 0; i < (v | 0 || 1); i++) for (const [m, a, d] of [[.5, .30, 3.6], [1, .34, 3], [1.19, .2, 2.4], [1.5, .15, 1.9], [2, .2, 1.6], [2.74, .1, 1], [3.76, .05, .7]]) { this.tone('sine', 220 * m, t + i * 1.5, .004, a * .32, d, M); this.tone('sine', 220 * m, t + i * 1.5, .004, a * .32, d, R); }
  }
}
