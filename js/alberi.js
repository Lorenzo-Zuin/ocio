// Alberi: tronco e chioma fatta di ciuffi di foglie ritagliati.
import * as THREE from './three.js';
import { rng } from './util.js';

function ciuffo() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), R = rng(31);
  for (let i = 0; i < 230; i++) { const a = R() * 6.283, r = Math.pow(R(), .62) * 104, q = 60 + 195 * Math.min(1, i / 230 * .8 + R() * .3) | 0; g.save(); g.translate(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r); g.rotate(a + (R() - .5) * 2.4); g.fillStyle = `rgb(${q},${q},${q})`; g.beginPath(); g.moveTo(-13, 0); g.quadraticCurveTo(-2, -8.5, 13, 0); g.quadraticCurveTo(-2, 8.5, -13, 0); g.fill(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.premultiplyAlpha = true; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t;
}
let tex = null; export const foglie = () => tex ||= ciuffo();

export function albero(n, size, near) {
  const R = rng(n * 7 + 5), P = [], N = [], A = [], I = [], X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), D = new THREE.Vector3();
  const tubo = (ax, ay, az, bx, by, bz, r0, r1, k) => { const o = P.length / 3; Z.set(bx - ax, by - ay, bz - az).normalize(); X.set(Z.y, -Z.x, .01).normalize(); Y.crossVectors(Z, X); for (let i = 0; i <= k; i++) for (const [x, y, z, r] of [[ax, ay, az, r0], [bx, by, bz, r1]]) { const a = i / k * 6.283, c = Math.cos(a), s = Math.sin(a), u = X.x * c + Y.x * s, v = X.y * c + Y.y * s, w = X.z * c + Y.z * s; P.push(x + u * r, y + v * r, z + w * r); N.push(u, v, w); A.push(i / k, y, -1); } for (let i = 0; i < k; i++) { const q = o + i * 2; I.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } };
  tubo(0, -.1, 0, .06, 3.1, .04, .21, .13, near ? 8 : 4); if (near) for (let k = 0; k < 5; k++) { const a = k * 1.31 + .4, l = 1 + .5 * R(); tubo(.05, 2.5 + k * .14, .03, Math.cos(a) * l, 4.1 + .7 * R(), Math.sin(a) * l, .085, .03, 5); }
  // la chioma è l'unione di lobi; i ciuffi stanno vicino alla loro superficie
  const L = [[0, 4.9, 0, 1.55]]; for (let k = 0; k < 6; k++) { const a = k * 1.05 + R() * .5, r = 1 + .35 * R(); L.push([Math.cos(a) * r, 4 + (k % 3) * .75 + .3 * R(), Math.sin(a) * r, .95 + .35 * R()]); }
  for (let i = 0; i < n; i++) {
    const [lx, ly, lz, lr] = L[i % L.length], y = R() * 1.9 - .95, a = R() * 6.283, h = Math.sqrt(1 - y * y); D.set(Math.cos(a) * h, y, Math.sin(a) * h); const r = lr * (.62 + .38 * R()), cx = lx + D.x * r, cy = ly + D.y * r * .82, cz = lz + D.z * r, s = size * (.75 + .5 * R());
    Z.set(D.x + (R() - .5) * 1.5, D.y + (R() - .5) * 1.5, D.z + (R() - .5) * 1.5).normalize(); X.set(Z.z, 0, -Z.x).normalize(); if (X.lengthSq() < .5) X.set(1, 0, 0); Y.crossVectors(Z, X); const b = R() * 6.283, cb = Math.cos(b), sb = Math.sin(b), o = P.length / 3, nx = cx * .5, ny = (cy - 4.4) * .5 + .15, nz = cz * .5, nl = Math.hypot(nx, ny, nz) || 1, ao = .42 + .58 * Math.min(1, Math.hypot(cx, (cy - 4.5) * 1.1, cz) / 2.1) * (.72 + .28 * Math.min(1, Math.max(0, (cy - 3) / 2.4)));
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = (u * cb - v * sb) * s, q = (u * sb + v * cb) * s; P.push(cx + X.x * p + Y.x * q, cy + X.y * p + Y.y * q, cz + X.z * p + Y.z * q); N.push(nx / nl, ny / nl, nz / nl); A.push(u * .5 + .5, v * .5 + .5, ao * (.85 + .3 * R())); } I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I); return g;
}
