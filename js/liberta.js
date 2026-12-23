// Ponte della Libertà: arcate della strada e della ferrovia, lampioni e un treno che va e viene.
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { smooth, lerp } from './util.js';

const TOP = 5, MATTONE = '#8d5f4c', PIETRA = '#bdb6a6', ASFALTO = '#3a3c3f', PIETRISCO = '#4a4641';

function ponte(b, ramp, G, col) {
  const C = new THREE.Color(), P = b.p, h = b.w / 2, q = (p, k, y) => [p[0] + p[2] * h * k, y, p[1] + p[3] * h * k];
  const quad = (a, b2, c, d, n, hex) => { C.set(hex); const u = [b2[0] - a[0], b2[1] - a[1], b2[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], w = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2], T = w > 0 ? [a, b2, c, a, c, d] : [a, c, b2, a, d, c]; for (const t of T) { G.p.push(...t); G.n.push(...n); G.c.push(C.r, C.g, C.b); G.e.push(0); } };
  const mix = (a, c, t) => [lerp(a[0], c[0], t), lerp(a[1], c[1], t), lerp(a[2], c[2], t), lerp(a[3], c[3], t)], alt = i => ramp ? lerp(1.3, TOP, smooth(0, 125, i * 12.6)) : TOP;
  for (let i = 0; i < P.length - 1; i++) {
    const A = P[i], B = P[i + 1], y0 = alt(i), y1 = alt(i + 1), arco = A[4] && B[4], pieno = Math.min(y0, y1) < 4.4, N = arco && !pieno ? 10 : 1;
    for (let k = 0; k < N; k++) {
      const u0 = k / N, u1 = (k + 1) / N, p = mix(A, B, u0), r = mix(A, B, u1), t0 = lerp(y0, y1, u0), t1 = lerp(y0, y1, u1), f = u => pieno ? -2.4 : arco ? 1.1 + 2.75 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(u * 2 - 1) / .87), 2))) : TOP - .95, s0 = f(u0), s1 = f(u1);
      for (const s of [1, -1]) { const n = [A[2] * s, 0, A[3] * s]; quad(q(p, s, s0), q(r, s, s1), q(r, s, t1 - .25), q(p, s, t0 - .25), n, arco ? MATTONE : '#6d7072'); }
      if (!pieno) quad(q(p, 1, s0), q(r, 1, s1), q(r, -1, s1), q(p, -1, s0), [0, -1, 0], arco ? '#6d4a3c' : '#54585a');
    }
    quad(q(A, 1, y0), q(B, 1, y1), q(B, -1, y1), q(A, -1, y0), [0, 1, 0], col);
    for (const s of [1, -1]) { const g = (k, d) => (p, y) => { const o = q(p, k, y); return [o[0] + p[2] * d, y, o[2] + p[3] * d]; }, o = g(s, .22 * s), m = g(s, -.18 * s), n = [A[2] * s, 0, A[3] * s]; quad(o(A, y0 - .3), o(B, y1 - .3), o(B, y1 + .85), o(A, y0 + .85), n, PIETRA); quad(m(A, y0), m(B, y1), m(B, y1 + .85), m(A, y0 + .85), n.map(v => -v), PIETRA); quad(o(A, y0 + .85), o(B, y1 + .85), m(B, y1 + .85), m(A, y0 + .85), [0, 1, 0], PIETRA); quad(o(A, y0 - .3), o(B, y1 - .3), m(B, y1 - .3), m(A, y0 - .3), [0, -1, 0], PIETRA); }
    if (A[4] && !pieno) { const a = Math.atan2(A[2], A[3]); G.box(1.7, 4.2, b.w + .3, A[0], -.6, A[1], '#7a5a4c', 0, 0, a).box(2.1, .3, b.w + .9, A[0], 1.35, A[1], PIETRA, 0, 0, a); }
  }
}

export function liberta(d, mat, halo) {
  const group = new THREE.Group(), add = G => { const m = new THREE.Mesh(G.build(), mat); m.renderOrder = 1.8; m.matrixAutoUpdate = false; group.add(m); };
  for (const [k, col] of [['strada', ASFALTO], ['ferrovia', PIETRISCO]]) { const b = d[k]; for (let i = 0; i < b.p.length - 1; i += 40) { const G = new Geo(); if (k === 'ferrovia' && !i) ponte({ ...b, p: b.p.slice(0, 41) }, true, G, col); else ponte({ ...b, p: b.p.slice(i, i + 41) }, false, G, col); add(G); } }
  const G = new Geo(), R = d.strada; R.p.forEach((p, i) => { if (i % 3 !== 1) return; for (const s of [1, -1]) { const h = R.w / 2 - .5, x = p[0] + p[2] * h * s, z = p[1] + p[3] * h * s, X = x - p[2] * 1.5 * s, Z = z - p[3] * 1.5 * s, a = Math.atan2(p[2], p[3]); G.cyl(.07, .11, 6, x, TOP + 3, z, '#2a2f32', 0, 6).box(.07, .07, 1.6, (x + X) / 2, TOP + 6, (z + Z) / 2, '#2a2f32', 0, 0, a).box(.3, .1, .6, X, TOP + 5.95, Z, '#ffdfb0', 3.4, 0, a); halo(X, Z, [X, TOP + 5.8, Z, .85, .62, .36, 4.6]); } }); add(G);
  // treno di sei vagoni con i finestrini accesi
  const F = d.ferrovia.p, V = new Geo().box(2.9, 2.9, 24.4, 0, 2.15, 0, '#b9bec2', -.5).box(2.94, .5, 24.42, 0, 1.0, 0, '#1f6a4a', -.5).box(2.6, .4, 23.6, 0, 3.7, 0, '#6a7074', -.3).box(2.4, .8, 20, 0, .35, 0, '#1a1c1e', 0); for (let k = 0; k < 10; k++) V.box(2.96, .85, 1.5, 0, 2.4, -10.1 + k * 2.25, '#ffe9c0', 2.1);
  const g = V.build(), car = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(g, mat); m.renderOrder = 1.7; group.add(m); return m; }), L = (F.length - 2) * 12.6;
  const treno = t => { if (!group.visible) return; const T = 150, k = Math.floor(t / T), f = (t % T) * 22 - 30, back = k & 1; car.forEach((m, i) => { let s = f - i * 25; if (back) s = L - s; m.visible = s > 4 && s < L; if (!m.visible) return; const j = Math.floor(s / 12.6), u = s / 12.6 - j, A = F[j], B = F[j + 1]; m.position.set(lerp(A[0], B[0], u), lerp(1.3, TOP, smooth(0, 125, s)), lerp(A[1], B[1], u)); m.rotation.y = Math.atan2(B[0] - A[0], B[1] - A[1]); }); };
  return { group, treno };
}
