// Costruttore di modelli: unisce primitive in una sola geometria con colore ed emissione per vertice.
import * as THREE from './three.js';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();

export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.e = []; }
  add(g, color, e = 0, m = null) {
    if (g.index) g = g.toNonIndexed();
    if (m) g.applyMatrix4(m);
    const p = g.attributes.position.array, n = g.attributes.normal.array; C.set(color);
    for (let i = 0; i < p.length; i++) { this.p.push(p[i]); this.n.push(n[i]); }
    for (let i = 0; i < p.length / 3; i++) { this.c.push(C.r, C.g, C.b); this.e.push(e); }
    return this;
  }
  at(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) { return new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)); }
  box(w, h, d, x, y, z, col, e = 0, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d), col, e, this.at(x, y, z, rx, ry, rz)); }
  // scatola con spigoli arrotondati
  rbox(w, h, d, r, x, y, z, col, e = 0, rx = 0, ry = 0, rz = 0, seg = 5) {
    const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg), p = g.attributes.position, n = g.attributes.normal, H = [w / 2 - r, h / 2 - r, d / 2 - r], v = new THREE.Vector3(), c = new THREE.Vector3();
    const edge = (q, half, k) => { const t = Math.abs(q) / half; return Math.sign(q) * (t > .99 ? half : t > (seg - 2.1) / seg ? H[k] + (half - H[k]) * .35 : Math.min(Math.abs(q), H[k])); };
    for (let i = 0; i < p.count; i++) { v.set(edge(p.getX(i), w / 2, 0), edge(p.getY(i), h / 2, 1), edge(p.getZ(i), d / 2, 2)); c.set(Math.max(-H[0], Math.min(H[0], v.x)), Math.max(-H[1], Math.min(H[1], v.y)), Math.max(-H[2], Math.min(H[2], v.z))); v.sub(c); if (v.lengthSq() < 1e-9) v.set(n.getX(i), n.getY(i), n.getZ(i)); v.normalize(); n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); }
    return this.add(g, col, e, this.at(x, y, z, rx, ry, rz));
  }
  cyl(rt, rb, h, x, y, z, col, e = 0, seg = 8, rx = 0, rz = 0) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), col, e, this.at(x, y, z, rx, 0, rz)); }
  sph(r, x, y, z, col, e = 0, sx = 1, sy = 1, sz = 1, seg = 12) { return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * .7)), col, e, this.at(x, y, z, 0, 0, 0, sx, sy, sz)); }
  cap(r, l, x, y, z, col, e = 0, rx = 0, rz = 0) { return this.add(new THREE.CapsuleGeometry(r, l, 4, 10), col, e, this.at(x, y, z, rx, 0, rz)); }
  lathe(pts, x, y, z, col, e = 0, seg = 24) { return this.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), col, e, this.at(x, y, z)); }
  // superficie da una griglia di punti rows[i][j] = [x, y, z]; se flip, inverte la faccia
  grid(rows, col, e = 0, flip = false) {
    const a = rows.length, b = rows[0].length, pos = [], idx = [];
    for (const r of rows) for (const q of r) pos.push(...q);
    for (let i = 0; i < a - 1; i++) for (let j = 0; j < b - 1; j++) { const k = i * b + j; flip ? idx.push(k, k + 1, k + b, k + 1, k + b + 1, k + b) : idx.push(k, k + b, k + 1, k + 1, k + b, k + b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return this.add(g, col, e);
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.Float32BufferAttribute(a, k);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('aE', f(this.e, 1));
    g.computeBoundingSphere(); return g;
  }
}

// Scafo: t va da 0 (poppa) a 1 (prua). Asse della barca lungo +z.
export function hullShape({ L, B, H, draft = .3, sheer = .35, stern = .84, full = .55, rake = .5, tail = 0 }) {
  const half = t => { const s = tail && t < tail ? Math.pow(Math.sin(t / tail * Math.PI / 2), .75) : t < .45 ? stern + (1 - stern) * Math.sin(t / .45 * Math.PI / 2) : 1; return B / 2 * s * (t < full ? 1 : Math.pow(Math.max(0, Math.cos((t - full) / (1 - full) * Math.PI / 2)), .72)); };
  const top = t => H + sheer * Math.pow(t, 3) + (tail ? sheer * .7 * Math.pow(Math.max(0, 1 - t / tail), 2.2) : 0);
  const keel = t => -draft + (draft + H * .45) * Math.pow(t, 7) + (tail ? (draft + H * .5) * Math.pow(Math.max(0, 1 - t / tail), 5) : 0);
  const zz = (t, y) => L * (t - .5) + rake * Math.pow(t, 5) * Math.max(0, y) / H - (tail ? rake * .7 * Math.pow(1 - t, 6) * Math.max(0, y) / H : 0);
  return { half, top, keel, zz, L, B, H };
}
export function hull(G, h, { col, bottom, rim, inner, floorY = .12, cockpit = [.04, .58], deck, n = 22, stripe, stripeE = 0, stripeY = .72 }) {
  const { half, top, keel, zz } = h, T = i => i / n;
  for (const s of [-1, 1]) {
    const under = [], sideR = [], str = [];
    for (let i = 0; i <= n; i++) {
      const t = T(i), b = half(t), g = top(t), k = keel(t), y1 = k + (.06 - k) * .55, y2 = Math.max(.1, k + .02);
      under.push([[0, k, zz(t, k)], [s * b * .62, y1 - .06, zz(t, y1)], [s * b * .88, y2, zz(t, y2)]]);
      sideR.push([[s * b * .88, y2, zz(t, y2)], [s * b * .96, y2 + (g - y2) * .5, zz(t, y2 + (g - y2) * .5)], [s * b, g, zz(t, g)]]);
      const a = y2 + (g - y2) * stripeY, c = a + .055, bo = .9 + .1 * stripeY; str.push([[s * (b * bo + .025), a, zz(t, a) + .01], [s * (b * bo + .03), c, zz(t, c) + .01]]);
    }
    G.grid(under, bottom, 0, s > 0); G.grid(sideR, col, 0, s > 0);
    if (stripe) G.grid(str, stripe, stripeE, s > 0);
  }
  // specchio di poppa
  const b0 = half(0), g0 = top(0), k0 = keel(0); if (b0 > .1) G.grid([[[-b0 * .88, .1, zz(0, 0)], [b0 * .88, .1, zz(0, 0)]], [[-b0, g0, zz(0, g0)], [b0, g0, zz(0, g0)]]], col, 0, false).grid([[[-b0 * .6, k0, zz(0, 0)], [b0 * .6, k0, zz(0, 0)]], [[-b0 * .88, .1, zz(0, 0)], [b0 * .88, .1, zz(0, 0)]]], bottom, 0, false);
  const [c0, c1] = cockpit, w = .86, rimR = [[], []], wall = [[], []], floor = [], fore = [], aft = [];
  for (let i = 0; i <= n; i++) {
    const t = T(i), b = half(t), g = top(t), z = zz(t, g);
    rimR[0].push([[-b, g + .03, z], [-b * w, g + .03, z]]); rimR[1].push([[b * w, g + .03, z], [b, g + .03, z]]);
    if (t >= c1 - 1e-6) fore.push([[-b * w, g + .02, z], [0, g + .05, z], [b * w, g + .02, z]]);
    if (t <= c0 + 1e-6) aft.push([[-b * w, g + .02, z], [0, g + .03, z], [b * w, g + .02, z]]);
  }
  const m = 14; for (let i = 0; i <= m; i++) { const t = c0 + (c1 - c0) * i / m, b = half(t) * w, g = top(t) + .02, z = zz(t, g); wall[0].push([[-b, floorY, z], [-b, g, z]]); wall[1].push([[b, floorY, z], [b, g, z]]); floor.push([[-b, floorY, z], [b, floorY, z]]); }
  G.grid(rimR[0], rim).grid(rimR[1], rim).grid(floor, inner).grid(wall[0], inner, 0, true).grid(wall[1], inner, 0, false);
  if (fore.length > 1) G.grid(fore, deck); if (aft.length > 1) G.grid(aft, deck);
  const e = t => { const b = half(t) * w, g = top(t) + .02, z = zz(t, g); return [[[-b, floorY, z], [b, floorY, z]], [[-b, g, z], [b, g, z]]]; };
  G.grid(e(c1), inner, 0, false); G.grid(e(c0), inner, 0, true);
  return G;
}

export function person(G, x, y, z, { jacket = '#2b3a55', pants = '#1c1f26', skin = '#c99474', hat = null, hair = '#2a1c14', sit = false, stripes = false, wave = false, ry = 0, glow = 0 } = {}) {
  const P = new Geo(), hip = sit ? .5 : .86;
  if (sit) { P.cap(.09, .34, -.1, hip, .22, pants, 0, Math.PI / 2).cap(.09, .34, .1, hip, .22, pants, 0, Math.PI / 2).cap(.075, .3, -.1, .26, .44, pants).cap(.075, .3, .1, .26, .44, pants); }
  else { P.cap(.095, .62, -.11, .42, 0, pants).cap(.095, .62, .11, .42, 0, pants); }
  P.cap(.2, .34, 0, hip + .32, 0, jacket);
  if (stripes) for (let i = 0; i < 4; i++) P.cyl(.208, .208, .045, 0, hip + .14 + i * .11, 0, '#20242c', 0, 12);
  P.cap(.06, .34, -.27, hip + .3, .12, jacket, 0, -.6, .15);
  if (wave) P.cap(.06, .4, .32, hip + .8, 0, jacket, 0, 0, -.35).sph(.07, .42, hip + 1.08, 0, skin); else P.cap(.06, .34, .27, hip + .3, .12, jacket, 0, -.6, -.15);
  P.cyl(.06, .07, .12, 0, hip + .7, 0, skin).sph(.135, 0, hip + .86, .01, skin, 0, 1, 1.12, 1);
  P.sph(.142, 0, hip + .91, -.025, hair, 0, 1, .95, .95);
  if (hat === 'paglia') P.cyl(.13, .14, .1, 0, hip + 1.01, 0, '#d9c38a', 0, 14).cyl(.25, .25, .02, 0, hip + .97, 0, '#d9c38a', 0, 16).cyl(.142, .145, .04, 0, hip + .99, 0, '#a3202a', 0, 14);
  if (hat === 'beretto') P.sph(.15, 0, hip + .95, 0, '#e6ff4f', 0, 1, .6, 1).box(.2, .02, .14, 0, hip + .95, .17, '#e6ff4f');
  const g = P.build(); const m = this_m(x, y, z, ry); g.applyMatrix4(m);
  const o = G.p.length; for (const k of ['position', 'normal', 'color']) { const a = g.attributes[k].array, d = k[0] === 'p' ? G.p : k[0] === 'n' ? G.n : G.c; for (let i = 0; i < a.length; i++) d.push(a[i]); }
  for (const v of g.attributes.aE.array) G.e.push(v || glow); return G;
}
const this_m = (x, y, z, ry) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
