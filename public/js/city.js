// Costruisce la città a riquadri di 128 m attorno alla barca, dalla pianta reale.
import * as THREE from './three.js';
import { lerp, clamp, rng } from './util.js';
import { cityMaterial, litMaterial, haloMaterial, leafMaterial, U } from './shaders.js';
import { Geo, person } from './geo.js';
import { albero, foglie } from './alberi.js';
import { liberta } from './liberta.js';
import { WX, WZ, bytes, tryModel } from './data.js';
import { mooredGeo } from './boats.js';

const col = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const muted = h => { const c = col(h), g = c[0] * .35 + c[1] * .5 + c[2] * .15; return c.map(v => (v * .74 + g * .26) * .92); };
const PLASTER = ['#a8543a', '#b8683f', '#c98a4e', '#d2a468', '#c4806c', '#d6b48e', '#9a3f30', '#b5735a', '#c79a7a', '#8f4a38', '#cfae7c', '#b0604a', '#a9785c', '#d9c3a0', '#b9a58a', '#a58a78', '#c2b29a', '#cdb7a2', '#b88a62'].map(muted);
const ROOF = ['#8a4630', '#7a3d2b', '#94523a', '#6f382a'].map(col), STONE = col('#cfc9bb'), PAVE = col('#6e6a66'), BRICK = col('#8c5f4c'), BRIDGE = col('#9c7a68'), GRASS = col('#2f3f22'), WOOD = col('#5a4632'), SPONDA = col('#8f8a80'), WHITE = col('#d6d0c2');
const PINK = [1, .66, .50], WARM = [1, .72, .43], S = 128, Q = 50;
const h1 = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

// Facciate, tetti, suolo: i dettagli li disegna lo shader.
class FB {
  constructor() { this.p = []; this.n = []; this.c = []; this.a = []; }
  tri(p0, p1, p2, n, c, a0, a1, a2, W, H, s, ty) {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    if ((uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0) { [p1, p2] = [p2, p1];[a1, a2] = [a2, a1]; }
    this.p.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]); this.a.push(a0[0], a0[1], W, H, a1[0], a1[1], W, H, a2[0], a2[1], W, H);
    const N = [n[0] * 127, n[1] * 127, n[2] * 127, ty], C = [Math.sqrt(c[0]) * 255, Math.sqrt(c[1]) * 255, Math.sqrt(c[2]) * 255, s * 255]; for (let i = 0; i < 3; i++) { this.n.push(...N); this.c.push(...C); }
  }
  quad(p0, p1, p2, p3, n, c, a0, a1, a2, a3, W, H, s, ty) { this.tri(p0, p1, p2, n, c, a0, a1, a2, W, H, s, ty); this.tri(p0, p2, p3, n, c, a0, a2, a3, W, H, s, ty); }
  wall(ax, az, bx, bz, y0, y1, c, s, ty, base = .9) { const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz); if (l < .05) return; const n = [dz / l, 0, -dx / l], w = l / 2; this.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], n, c, [-w, y0 - base], [w, y0 - base], [w, y1 - base], [-w, y1 - base], l, y1 - base, s, ty); }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('aN', new THREE.BufferAttribute(new Int8Array(this.n), 4)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.c.map(Math.round)), 4, true)); g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(this.a), 4)); g.computeBoundingSphere(); return g;
  }
}
// Oggetti piccoli con volume vero: balaustre, grondaie, pali.
class PB {
  constructor() { this.p = []; this.n = []; this.c = []; this.e = []; }
  box(w, h, d, x, y, z, c, e = 0, ry = 0) {
    const cs = Math.cos(ry), sn = Math.sin(ry), W = w / 2, H = h / 2, D = d / 2;
    for (const [nx, ny, nz, q] of FACES) { const N = [nx * cs + nz * sn, ny, -nx * sn + nz * cs]; for (const k of [0, 1, 2, 0, 2, 3]) { const v = q[k], X = v[0] * W, Z = v[2] * D; this.p.push(x + X * cs + Z * sn, y + v[1] * H, z - X * sn + Z * cs); this.n.push(...N); this.c.push(c[0], c[1], c[2]); this.e.push(e); } } return this;
  }
  build() { const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('aE', f(this.e, 1)); g.computeBoundingSphere(); return g; }
}
const FACES = [[1, 0, 0, [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]], [-1, 0, 0, [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]], [0, 1, 0, [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]], [0, -1, 0, [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]], [0, 0, 1, [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [0, 0, -1, [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]]];

// Oggetti ripetuti: ogni fotogramma arrivano alla scheda grafica solo quelli vicini e davanti alla telecamera.
class Crowd {
  constructor(group) { this.group = group; this.sets = []; }
  add(geo, mat, list, { min = 0, max = 170, cap = 1200, tint = false, r = 3, place }) {
    if (!geo || !list.length) return null; const m = new THREE.InstancedMesh(geo, mat, Math.min(cap, list.length)), o = new THREE.Object3D(), M = new Float32Array(list.length * 16), X = new Float32Array(list.length * 2), T = tint ? new Float32Array(list.length * 3) : null;
    list.forEach((v, i) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); place(o, v); o.updateMatrix(); M.set(o.matrix.elements, i * 16); X[i * 2] = o.position.x; X[i * 2 + 1] = o.position.z; if (tint) T.set(tint(v), i * 3); });
    if (tint) m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; const s = { m, M, X, T, n: list.length, min, max, r, act: [] }; this.sets.push(s); this.group.add(m); return s;
  }
  near(x, z) { for (const s of this.sets) { s.act.length = 0; const R = s.max + 16; for (let i = 0; i < s.n; i++) if (Math.abs(s.X[i * 2] - x) < R && Math.abs(s.X[i * 2 + 1] - z) < R) s.act.push(i); } }
  cull(cam, fx, fz, tan) {
    const cx = cam.position.x, cz = cam.position.z;
    for (const s of this.sets) {
      let n = 0; const { m, M, X, T, r } = s, A = m.instanceMatrix.array, K = m.instanceMatrix.count, a2 = s.min * s.min, b2 = s.max * s.max; for (const i of s.act) { const dx = X[i * 2] - cx, dz = X[i * 2 + 1] - cz, d = dx * dx + dz * dz; if (d < a2 || d >= b2) continue; const f = dx * fx + dz * fz; if (f < -r || Math.abs(dx * fz - dz * fx) > Math.max(f, 0) * tan + r * 1.6) continue; if (n >= K) break; for (let k = 0, o = i * 16, q = n * 16; k < 16; k++) A[q + k] = M[o + k]; if (T) for (let k = 0; k < 3; k++) m.instanceColor.array[n * 3 + k] = T[i * 3 + k]; n++; }
      m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; if (T) { m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, n * 3); m.instanceColor.needsUpdate = true; } }
    }
  }
}

export async function buildCity(map, data, monuments, say) {
  const group = new THREE.Group(), mat = cityMaterial(), lit = litMaterial(), dull = litMaterial({ gloss: .1 }), I = new Int16Array(bytes(data.d).buffer), NX = data.nx, NT = data.off.length;
  const org = t => [(t % NX) * S - WX / 2, Math.floor(t / NX) * S - WZ / 2], ob = {}; for (let k = 1; k <= 11; k++) ob[k] = []; const shops = [], tiles = [];
  // indice dei dati: dove comincia ogni parte di ogni riquadro
  for (let t = 0; t < NT; t++) {
    let i = data.off[t]; const [ox, oz] = org(t), T = { t, ox, oz, b: [], mesh: null, on: false, x: ox + S / 2, z: oz + S / 2 }; let nb = I[i++]; const full0 = nb;
    while (nb--) { T.b.push(i); const n = I[i + 4]; for (let k = 0; k < n; k++) { const q = i + 5 + k * 5, f = I[q + 4]; if ((f & 15) === 4) shops.push(ox + (I[q] + I[q + 2]) / 2 / Q, oz + (I[q + 1] + I[q + 3]) / 2 / Q, I[q + 3] - I[q + 1], I[q] - I[q + 2]); } i += 5 + n * 5; const nv = I[i], nt = I[i + 1]; i += 2 + nv * 3 + nt * 3; }
    T.g = i; i += 2 + I[i] * 2 + I[i + 1] * 3; T.gr = i; i += 2 + I[i] * 2 + I[i + 1] * 3; T.q = i; i += 1 + I[i] * 4; T.p = i; let np = I[i++]; while (np--) i += 3 + I[i] * 2 + I[i + 1] * 3 + I[i + 2] * 2;
    let no = I[i++]; T.halo = []; while (no--) { const n = I[i++], k = I[i], x = ox + I[i + 1] / Q, z = oz + I[i + 2] / Q; ob[k].push([x, z, I[i + 3], I[i + 4], I[i + 5]]); if (k === 1) { const sm = x > 130 && x < 460 && z > 268 && z < 472; T.halo.push(x, sm ? 5.05 : 4.35, z, ...PINK.map(v => v * .75), sm ? 5 : 3.6); } else if (k === 2) T.halo.push(x, .8 + I[i + 3] / Q, z, ...WARM.map(v => v * .7), 2.8); else if (k === 5) T.halo.push(x, 3.2, z, ...(I[i + 4] ? [.8, .2, .16] : [.32, .8, .48]), 2.4); i += n; }
    T.empty = !full0 && !I[T.g + 1] && !T.halo.length && !I[T.p]; tiles.push(T);
  }
  const br = tiles.map(() => []); for (const b of map.bridges) br[clamp(Math.floor((b.x + WX / 2) / S), 0, NX - 1) + NX * clamp(Math.floor((b.z + WZ / 2) / S), 0, data.nz - 1)].push(b);
  const pn = tiles.map(() => []); for (const b of map.pontili) pn[clamp(Math.floor((b.x + WX / 2) / S), 0, NX - 1) + NX * clamp(Math.floor((b.z + WZ / 2) / S), 0, data.nz - 1)].push(b);

  // cartelli degli approdi con i nomi veri
  const nm = [...new Set(map.pontili.map(p => p.name))], sc = document.createElement('canvas'); sc.width = 1024; sc.height = 2048; { const g = sc.getContext('2d'); g.fillStyle = '#f0c020'; g.fillRect(0, 0, 1024, 2048); g.fillStyle = '#15181a'; g.textAlign = 'center'; g.textBaseline = 'middle'; nm.forEach((s, i) => { const y = (i >> 1) * 48; if (y > 2000) return; let f = 34; do { g.font = `600 ${f}px "Barlow Condensed", Arial Narrow, sans-serif`; f -= 2; } while (g.measureText(s).width > 480 && f > 12); g.fillText(s, (i & 1) * 512 + 256, y + 25); }); }
  const stx = new THREE.CanvasTexture(sc); stx.colorSpace = THREE.NoColorSpace; stx.anisotropy = 4; const signMat = new THREE.ShaderMaterial({ uniforms: { ...U, m: { value: stx } }, vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u=uv; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'precision highp float; uniform sampler2D m; uniform vec3 uFog; varying vec2 u; varying vec3 w; void main(){ vec3 c=texture2D(m,u).rgb; c*=c*.95; float d=distance(w,cameraPosition); gl_FragColor=vec4(mix(uFog,c,exp(-d*.003)),1.); }' });

  // ---- ponte ad arco ----
  const bridge = (F, b) => {
    const { x: mx, z: mz, nx, nz, span, width, clear } = b, land = 1.9 + clear * .55, L = span / 2 + land, top = clear + .5, N = 16, tx = -nz, tz = nx, P = (s, y, w) => [mx + nx * s + tx * w, y, mz + nz * s + tz * w], deck = s => .92 + (top - .92) * Math.pow(Math.cos(clamp(Math.abs(s) / L) * Math.PI / 2), 1.25), a = b.a, under = s => Math.abs(s) >= a ? -.6 : clear * Math.sqrt(1 - (s / a) ** 2), iron = h1(mx + mz) > .62, c = BRIDGE;
    const Sx = []; for (let i = 0; i <= N; i++) Sx.push(-L + 2 * L * i / N); Sx.push(-a, a); Sx.sort((p, q) => p - q);
    for (const w of [-1, 1]) for (let i = 0; i < Sx.length - 1; i++) {
      const s0 = Sx[i], s1 = Sx[i + 1], W = w * width / 2, n = [tx * w, 0, tz * w], m = n.map(v => -v), u0 = under(s0 + 1e-4), u1 = under(s1 - 1e-4), f = (s, y) => [s, y], r0 = deck(s0), r1 = deck(s1), W2 = W + w * .12, W3 = W - w * .16, ph = .9; if (s1 - s0 < 1e-3) continue;
      F.quad(P(s0, u0, W), P(s1, u1, W), P(s1, r1, W), P(s0, r0, W), n, c, f(s0, u0), f(s1, u1), f(s1, r1), f(s0, r0), 1, 1, .4, 10);
      if (Math.abs(s0) < a - .2 && Math.abs(s1) < a - .2) { const o = w * .05; F.quad(P(s0, u0 - .02, W + o), P(s1, u1 - .02, W + o), P(s1, u1 + .34, W + o), P(s0, u0 + .34, W + o), n, STONE, f(s0 * 2, 0), f(s1 * 2, 0), f(s1 * 2, .3), f(s0 * 2, .3), 1, 1, .4, 7); }
      F.quad(P(s0, r0 - .18, W2), P(s1, r1 - .18, W2), P(s1, r1 + (iron ? .06 : ph), W2), P(s0, r0 + (iron ? .06 : ph), W2), n, STONE, f(s0, r0), f(s1, r1), f(s1, r1 + 1), f(s0, r0 + 1), 1, 1, 0, 7);
      if (iron) { for (const q of [n, m]) F.quad(P(s0, r0, W), P(s1, r1, W), P(s1, r1 + 1, W), P(s0, r0 + 1, W), q, [.02, .025, .025], f(s0, 0), f(s1, 0), f(s1, 1), f(s0, 1), 1, 1, 0, 15); }
      else { F.quad(P(s0, r0, W3), P(s1, r1, W3), P(s1, r1 + ph, W3), P(s0, r0 + ph, W3), m, STONE, f(s0, r0), f(s1, r1), f(s1, r1 + 1), f(s0, r0 + 1), 1, 1, 0, 7); F.quad(P(s0, r0 + ph, W2), P(s1, r1 + ph, W2), P(s1, r1 + ph, W3), P(s0, r0 + ph, W3), [0, 1, 0], STONE, f(s0, 0), f(s1, 0), f(s1, .3), f(s0, .3), 1, 1, 0, 7); }
      if (w > 0) { const q = width / 2; F.quad(P(s0, r0 + (iron ? .06 : 0), -q), P(s1, r1 + (iron ? .06 : 0), -q), P(s1, r1 + (iron ? .06 : 0), q), P(s0, r0 + (iron ? .06 : 0), q), [0, 1, 0], PAVE, f(s0, 0), f(s1, 0), f(s1, width), f(s0, width), 1, 1, 0, 6); if (s0 >= -a - .01 && s1 <= a + .01) { const am = (s0 + s1) / 2, k = am / a, nl = Math.hypot(k / a * clear, Math.sqrt(1 - k * k)) || 1, nn = [-nx * k / a * clear / nl, -Math.sqrt(1 - k * k) / nl, -nz * k / a * clear / nl]; F.quad(P(s0, u0, -q), P(s1, u1, -q), P(s1, u1, q), P(s0, u0, q), nn, c, f(0, s0), f(0, s1), f(width, s1), f(width, s0), 1, 1, .2, 10); } }
    }
  };
  // ---- pontile del vaporetto ----
  const pontile = (B, V, b) => {
    const ry = -b.a + Math.PI / 2, L = b.len, W = b.wid, ux = Math.sin(b.a), uz = Math.cos(b.a), vx = uz, vz = -ux, at = (s, w) => [b.x + ux * s + vx * w, b.z + uz * s + vz * w], bx = (s, w, y, l, h, d, c, e = 0) => { const [x, z] = at(s, w); B.box(l, h, d, x, y, z, c, e, ry); }, cw = col('#e6e3da'), cy = col('#e8b820'), ck = col('#2a2f32');
    bx(0, 0, .15, L, .9, W, ck); bx(0, 0, .63, L - .1, .06, W - .1, col('#6d7274')); bx(0, 0, 3.35, L * .92, .16, W * .94, cw); bx(0, 0, 3.24, L * .8, .05, W * .6, col('#fff0d4'), .9); for (const w of [-1, 1]) { bx(0, w * W * .47, 3.05, L * .92, .42, .06, cy, .16); const n = Math.max(2, Math.round(L / 2.4)); for (let k = 0; k <= n; k++) bx((k / n - .5) * L * .9, w * W * .44, 1.9, .08, 2.5, .08, cw); bx(0, w * W * .44, 1.0, L * .9, .06, .05, cw); if (w > 0) bx(0, w * W * .44, 1.95, L * .55, 1.7, .03, col('#18242a'), -2.2); bx(0, w * W * .2, 1.05, L * .5, .06, .4, col('#7a5a3c')); }
    for (const s of [-1, 1]) for (const w of [-1, 1]) bx(s * (L / 2 + .25), w * W * .4, 1, .28, 5, .28, col('#4a3a2c'));
    const i = nm.indexOf(b.name), u0 = (i & 1) * .5, v1 = 1 - (i >> 1) * 48 / 2048, v0 = v1 - 48 / 2048, h = .2, hl = Math.min(2.4, L * .3); if ((i >> 1) * 48 <= 2000) for (const w of [-1, 1]) for (const c of L > 14 ? [-L * .25, L * .25] : [0]) { const q = (s, y) => { const [x, z] = at(c + s * w * hl, w * (W * .47 + .045)); return [x, 3.05 + y, z]; }, uv = [[u0, v0], [u0 + .5, v0], [u0 + .5, v1], [u0, v1]], p = [q(1, -h), q(-1, -h), q(-1, h), q(1, h)]; for (const k of [0, 1, 2, 0, 2, 3]) { V.p.push(...p[k]); V.u.push(...uv[k]); } }
  };

  // ---- costruzione di un riquadro ----
  const build = T => {
    const F = new FB(), B = new PB(), V = { p: [], u: [] }, { ox, oz } = T, X = v => ox + v / Q, Z = v => oz + v / Q;
    for (const i0 of T.b) {
      let i = i0; const kind = I[i], h = I[i + 1] / 10, cs = I[i + 2], sd = I[i + 3] / 255, n = I[i + 4]; i += 5; const y1 = .9 + h, rc = ROOF[cs & 3]; let seg = 0, pd = null;
      const base = kind === 1 ? STONE : kind === 2 ? BRICK : kind === 3 ? BRICK : PLASTER[cs % PLASTER.length];
      for (let k = 0; k < n; k++, i += 5) {
        const ax = X(I[i]), az = Z(I[i + 1]), bx = X(I[i + 2]), bz = Z(I[i + 3]), f = I[i + 4], ty = (f & 15) - 1, onw = f & 16, seen = f & 32, l = Math.hypot(bx - ax, bz - az); if (l < .05) continue; const ex = (bx - ax) / l, ez = (bz - az) / l, nx = ez, nz = -ex, s = (sd + k * .137) % 1;
        if (pd && Math.abs(pd[0] - ex) < .01 && Math.abs(pd[1] - ez) < .01 && Math.hypot(pd[2] - ax, pd[3] - az) < .1) seg++; pd = [ex, ez, bx, bz];
        if (ty >= 0) {
          const st = ty === 2 && h1(s * 91.7) > .55, c = kind === 0 ? st ? WHITE : seg ? PLASTER[(cs + seg * 7) % PLASTER.length] : base : base, dh = seg ? (h1(s * 31) - .5) * .5 : 0;
          F.wall(ax, az, bx, bz, onw ? -1.4 : .85, y1 + (seg ? 0 : dh), c, Math.min(.999, st ? .5 + s * .5 : ty === 2 ? s * .5 : s), [0, 1, 2, 3, 4, 8, 11, 12][ty]);
          if (seen && kind !== 4) { // gronda
            const o = kind === 1 ? .5 : .36, A = [ax, y1 + .03, az], Bq = [bx, y1 + .03, bz], C = [bx + nx * o, y1 - .10, bz + nz * o], D = [ax + nx * o, y1 - .10, az + nz * o], a = (u, v) => [u, v], dk = rc.map(v => v * .35), cc = kind === 1 ? STONE : dk;
            F.quad(A, Bq, C, D, [nx * .3, .95, nz * .3], rc, a(0, .4), a(l, .4), a(l, 0), a(0, 0), 1, 1, 0, 5); F.quad([ax, y1 - .2, az], [bx, y1 - .2, bz], [bx + nx * o, y1 - .2, bz + nz * o], [ax + nx * o, y1 - .2, az + nz * o], [0, -1, 0], cc, a(0, 0), a(l, 0), a(l, o), a(0, o), 1, 1, 0, 0); F.quad([ax + nx * o, y1 - .2, az + nz * o], [bx + nx * o, y1 - .2, bz + nz * o], C, D, [nx, 0, nz], cc, a(0, 0), a(l, 0), a(l, .1), a(0, .1), 1, 1, 0, 0);
          }
          const mx = (ax + bx) / 2, mz = (az + bz) / 2, ry = Math.atan2(nx, nz), sc = [.42, .40, .35];
          if (seen && ty === 1 && l > 5) { if (h1(s * 7) < .6) B.box(.09, h - .3, .09, ax + ex * .25 + nx * .06, 1 + h / 2, az + ez * .25 + nz * .06, [.09, .06, .04], -.4, ry); if (h1(s * 13) < .22 && h > 7) { B.box(1.5, .05, .38, mx + nx * .22, 5.1, mz + nz * .22, [.06, .04, .03], 0, ry); B.box(1.4, .24, .3, mx + nx * .22, 5.26, mz + nz * .22, h1(s * 3) > .5 ? [.05, .12, .04] : [.2, .05, .06], 0, ry); } }
          if (ty === 2 && l > 8) {
            const bw = l * .5, y = 4.2; for (const yy of h > 13.5 ? [y, y + 3.3] : [y]) { B.box(bw, .16, .85, mx + nx * .42, yy, mz + nz * .42, sc, 0, ry); B.box(bw, .1, .14, mx + nx * .8, yy + .83, mz + nz * .8, sc, 0, ry); for (let q = 0; q <= bw / .36; q++) { const t = -bw / 2 + q * .36; if (Math.abs(t) < bw / 2) B.box(.11, .75, .11, mx + nx * .8 + ex * t, yy + .43, mz + nz * .8 + ez * t, sc, 0, ry); } for (const e of [-1, 1]) B.box(.14, .83, .8, mx + nx * .42 + ex * e * bw * .5, yy + .45, mz + nz * .42 + ez * e * bw * .5, sc, 0, ry); }
            B.box(l * .32, .2, 1.3, mx + nx * .6, .42, mz + nz * .6, sc, 0, ry); B.box(l * .36, .2, 1.8, mx + nx * .8, .2, mz + nz * .8, sc, 0, ry); for (const e of [-1, 1]) B.box(.24, h - .4, .10, mx + ex * e * (l / 2 - .16) + nx * .04, 1 + h / 2, mz + ez * e * (l / 2 - .16) + nz * .04, sc, 0, ry);
          }
        }
      }
      const nv = I[i], nt = I[i + 1], v0 = i + 2, t0 = v0 + nv * 3, q = k => [X(I[v0 + k * 3]), y1 + I[v0 + k * 3 + 2] / 100, Z(I[v0 + k * 3 + 1])], rcol = kind === 3 ? rc.map(v => v * .8) : rc;
      for (let k = 0; k < nt; k++) { const A = q(I[t0 + k * 3]), Bv = q(I[t0 + k * 3 + 1]), C = q(I[t0 + k * 3 + 2]), ux = Bv[0] - A[0], uy = Bv[1] - A[1], uz = Bv[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1, sg = ny < 0 ? -1 / l : 1 / l; nx *= sg; ny *= sg; nz *= sg; const g = Math.hypot(nx, nz), dx = g > .02 ? nx / g : 1, dz = g > .02 ? nz / g : 0, uv = p => [p[0] * -dz + p[2] * dx, -(p[0] * dx + p[2] * dz) / Math.max(ny, .3)]; F.tri(A, Bv, C, [nx, ny, nz], rcol, uv(A), uv(Bv), uv(C), 1, 1, 0, 5); }
    }
    const flat = (i, y, c, ty) => { const nv = I[i], nt = I[i + 1], v0 = i + 2, t0 = v0 + nv * 2, q = k => [X(I[v0 + k * 2]), y, Z(I[v0 + k * 2 + 1])]; for (let k = 0; k < nt; k++) { const a = q(I[t0 + k * 3]), b = q(I[t0 + k * 3 + 1]), d = q(I[t0 + k * 3 + 2]); F.tri(a, b, d, [0, 1, 0], c, [a[0], a[2]], [b[0], b[2]], [d[0], d[2]], 1, 1, 0, ty); } return t0 + nt * 3; };
    flat(T.g, .9, PAVE, 6); flat(T.gr, .95, GRASS, 13);
    { let i = T.q, n = I[i++]; for (; n--; i += 4) { const ax = X(I[i]), az = Z(I[i + 1]), bx = X(I[i + 2]), bz = Z(I[i + 3]), l = Math.hypot(bx - ax, bz - az); if (l < .05) continue; const nx = (bz - az) / l * .07, nz = -(bx - ax) / l * .07; F.wall(ax, az, bx, bz, -1.6, .74, SPONDA, .3, 7, 0); F.wall(ax + nx, az + nz, bx + nx, bz + nz, .70, .93, STONE, 0, 7, 0); const w = -5; F.quad([ax + nx, .93, az + nz], [bx + nx, .93, bz + nz], [bx + nx * w, .93, bz + nz * w], [ax + nx * w, .93, az + nz * w], [0, 1, 0], STONE, [0, 0], [l, 0], [l, .3], [0, .3], 1, 1, 0, 7); } }
    { let i = T.p, n = I[i++]; while (n--) { const nv = I[i], nt = I[i + 1], nr = I[i + 2]; const h2 = I[i]; I; const save = i + 1; { const v0 = i + 3, t0 = v0 + nv * 2, q = k => [X(I[v0 + k * 2]), .78, Z(I[v0 + k * 2 + 1])]; for (let k = 0; k < nt; k++) { const a = q(I[t0 + k * 3]), b = q(I[t0 + k * 3 + 1]), d = q(I[t0 + k * 3 + 2]); F.tri(a, b, d, [0, 1, 0], WOOD, [a[0], a[2]], [b[0], b[2]], [d[0], d[2]], 1, 1, 0, 14); } const r0 = t0 + nt * 3; for (let k = 0; k < nr; k++) { const j = (k + 1) % nr, ax = X(I[r0 + k * 2]), az = Z(I[r0 + k * 2 + 1]), bx = X(I[r0 + j * 2]), bz = Z(I[r0 + j * 2 + 1]), l = Math.hypot(bx - ax, bz - az); F.wall(ax, az, bx, bz, .5, .78, WOOD, 0, 14, 0); for (let d = .2; d < l; d += 3.2) B.box(.2, 2.6, .2, ax + (bx - ax) * d / l, -.3, az + (bz - az) * d / l, [.07, .05, .035], 0, Math.atan2(bx - ax, bz - az)); } i = r0 + nr * 2; } } }
    for (const b of br[T.t]) bridge(F, b); for (const b of pn[T.t]) pontile(B, V, b);
    const g = new THREE.Group(); g.matrixAutoUpdate = false; T.tris = 0; const put = (geo, m) => { const o = new THREE.Mesh(geo, m); o.matrixAutoUpdate = false; g.add(o); T.tris += geo.attributes.position.count / 3; };
    if (F.p.length) put(F.build(), mat); if (B.p.length) put(B.build(), dull); if (V.p.length) { const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(V.p, 3)); s.setAttribute('uv', new THREE.Float32BufferAttribute(V.u, 2)); put(s, signMat); }
    if (T.halo.length) { const n = T.halo.length / 7, p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n); for (let k = 0; k < n; k++) { p.set(T.halo.slice(k * 7, k * 7 + 3), k * 3); c.set(T.halo.slice(k * 7 + 3, k * 7 + 6), k * 3); s[k] = T.halo[k * 7 + 6]; } const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(p, 3)); hg.setAttribute('color', new THREE.BufferAttribute(c, 3)); hg.setAttribute('size', new THREE.BufferAttribute(s, 1)); hg.computeBoundingSphere(); const o = new THREE.Points(hg, halos); o.renderOrder = 5; o.matrixAutoUpdate = false; g.add(o); T.pts = o; }
    T.mesh = g; group.add(g); order(T);
  };
  const halos = haloMaterial();
  // ordine di disegno: prima ciò che è vicino, così copre il resto; poi l'acqua e per ultimo il cielo
  function order(T) { for (const o of T.mesh.children) o.renderOrder = 1 + (T.d || 0) / 1000; }

  // ---- oggetti ripetuti ----
  await say('Accendo i lampioni…');
  const crowd = new Crowd(group), D2R = Math.PI / 180, fl = litMaterial({ floats: true, gloss: .4 });
  const lantern = (G, y) => G.cyl(.24, .15, .46, 0, y, 0, '#ffb8a4', 3.2, 6).cyl(.02, .3, .18, 0, y + .32, 0, '#1b1f22', 0, 6).cyl(.16, .1, .06, 0, y - .25, 0, '#1b1f22', 0, 6).sph(.05, 0, y + .45, 0, '#1b1f22', 0, 1, 1, 1, 6);
  // in Piazza San Marco, in Piazzetta e sul Molo i lampioni a tre bracci
  const smg = await tryModel('lampione_sm'), inSM = v => smg && v[0] > 130 && v[0] < 460 && v[1] > 268 && v[1] < 472; if (smg) crowd.add(smg, lit, ob[1].filter(inSM), { max: 300, cap: 80, place: (o, v) => { o.position.set(v[0], .9, v[1]); o.rotation.y = v[2] * D2R; } });
  crowd.add(lantern(new Geo(), 3.45).cyl(.05, .07, 3.1, 0, 1.6, 0, '#1b1f22', 0, 8).cyl(.13, .18, .5, 0, .25, 0, '#1b1f22', 0, 8).cyl(.1, .06, .12, 0, 3.12, 0, '#1b1f22', 0, 8).build(), lit, ob[1].filter(v => !inSM(v)), { max: 260, cap: 700, place: (o, v) => { o.position.set(v[0], .9, v[1]); o.rotation.y = v[2] * D2R; } });
  crowd.add(lantern(new Geo(), 0).box(.05, .05, .6, 0, .5, -.28, '#1b1f22').build(), lit, ob[2], { max: 170, cap: 900, place: (o, v) => { o.position.set(v[0], .9 + v[2] / Q, v[1]); o.rotation.y = v[3] * D2R; } });
  crowd.add(new Geo().cyl(.28, .32, 1.6, 0, .4, 0, '#ffffff', 0, 8).cyl(.75, .3, .85, 0, 1.6, 0, '#ffffff', 0, 8).cyl(.6, .75, .15, 0, 2.1, 0, '#3a2c26', 0, 8).build(), lit, ob[10], { max: 190, cap: 700, tint: v => PLASTER[v[4] % PLASTER.length], place: (o, v) => { o.position.set(v[0], v[2] / 20, v[1]); o.scale.setScalar(v[3] / 100); } });
  const treeAt = (o, v) => { o.position.set(v[0], .9, v[1]); o.rotation.y = v[3]; o.scale.setScalar(v[2] / 100); }; const leaf = leafMaterial(foglie()); crowd.add(albero(150, .62, true), leaf, ob[6], { max: 48, cap: 160, r: 5, place: treeAt }); crowd.add(albero(48, 1.0, false), leaf, ob[6], { min: 48, max: 130, cap: 700, r: 6, place: treeAt }); crowd.add(albero(18, 1.5, false), leaf, ob[6], { min: 130, max: 460, cap: 1500, r: 6, place: treeAt });
  const PC = [['#b32430', '#e9e4d6'], ['#1d3f7a', '#e9e4d6'], ['#1c1c1c', '#d8b34a'], ['#1e5a46', '#e9e4d6']]; PC.forEach((c, j) => { const G = new Geo(); for (let k = 0; k < 9; k++) G.cyl(.1, .1, 3 / 9 + .02, 0, -.4 + (k + .5) * 3 / 9, 0, c[k & 1], 0, 8); G.sph(.15, 0, 2.72, 0, '#d8b34a', -1.6); crowd.add(G.build(), lit, ob[4].filter(v => v[3] === j), { max: 260, cap: 200, place: (o, v) => { o.position.set(v[0], 0, v[1]); o.scale.y = v[2] / 150; } }); });
  { const G = new Geo(); for (let k = 0; k < 3; k++) { const a = k * 2.09; G.cyl(.17, .2, 4.4, Math.cos(a) * .42, .7, Math.sin(a) * .42, '#4a3a2c', 0, 8, Math.sin(a) * -.12, Math.cos(a) * .12); } G.cyl(.34, .34, .12, 0, 2.3, 0, '#2a2f32', 0, 10).sph(.12, 0, 3.1, 0, '#ffe0b0', 3); crowd.add(G.build(), lit, ob[5], { max: 520, cap: 260, place: (o, v) => { o.position.set(v[0], 0, v[1]); o.rotation.y = v[2] * D2R; } }); }
  const lo = mooredGeo(), hi = await Promise.all([1, 2, 3].map(k => tryModel('ormeggiata_' + k))), boatAt = (o, v) => { o.position.set(v[0], 0, v[1]); o.rotation.y = v[2] * D2R; }; for (let k = 0; k < 3; k++) { const l = ob[3].filter(v => v[3] % 3 === k), H = hi[k]; if (H) crowd.add(H, fl, l, { max: 62, cap: 90, r: 4, place: boatAt }); crowd.add(lo[k], fl, l, { min: H ? 62 : 0, max: 210, cap: 420, r: 4, place: boatAt }); }
  const ph = await Promise.all([1, 2, 3, 4, 5, 6, 7, 8].map(k => tryModel('passante_' + k))), JK = ['#5a4a3a', '#2c3a4a', '#6a2a2a', '#4a5a4a', '#8a7a5a', '#3a3a44', '#7a5a4a', '#2a4a44'], manAt = (o, v) => { o.position.set(v[0], .9, v[1]); o.rotation.y = v[2] * D2R; o.scale.setScalar(.95 + (v[0] * 7 % 1 + 1) % 1 * .1); };
  for (let k = 0; k < 8; k++) { const l = ob[9].filter(v => v[3] === k), G = new Geo(); person(G, 0, 0, 0, { jacket: JK[k], pants: '#23272c' }); if (ph[k]) crowd.add(ph[k], dull, l, { max: 45, cap: 30, r: 2, place: manAt }); crowd.add(G.build(), dull, l, { min: ph[k] ? 45 : 0, max: 150, cap: 60, r: 2, place: manAt }); }

  // ---- monumenti in Blender e campanili ----
  const stone = litMaterial({ gloss: .18, up: .62, upH: 17 }), mon = monuments.map(m => ({ ...m, mesh: null, wait: false })), camp = await tryModel('campanile_tipo');
  if (camp) { camp.computeBoundingBox(); const bb = camp.boundingBox, w0 = bb.max.x - bb.min.x, hh = bb.max.y; for (const v of ob[11]) { const m = new THREE.Mesh(camp, stone); m.position.set(v[0], .9, v[1]); m.rotation.y = v[2] * D2R; const s = clamp(v[3] / 100, 3.6, 9) / Math.min(w0, 6.6); m.scale.set(s, v[4] / 10 / hh, s); m.updateMatrix(); m.matrixAutoUpdate = false; m.userData.far = 1500; group.add(m); mon.push({ x: v[0], z: v[1], mesh: m, far: 1500 }); } }
  const loadMon = m => { m.wait = true; tryModel(m.name).then(g => { if (!g) return; m.mesh = new THREE.Mesh(g, m.water ? lit : stone); m.mesh.position.set(m.x, m.y ?? .9, m.z); m.mesh.updateMatrix(); m.mesh.matrixAutoUpdate = false; group.add(m.mesh); }); };

  const lib = map.liberta ? liberta(map.liberta, lit, (x, z, h) => { const t = tiles[Math.floor((z + WZ / 2) / S) * NX + Math.floor((x + WX / 2) / S)]; if (t && Math.abs(x) < WX / 2 && Math.abs(z) < WZ / 2) { t.halo.push(...h); t.empty = false; } }) : null; if (lib) group.add(lib.group);

  // ---- mappa delle luci e campo di distanza per gli shader ----
  const K = .5, cv = document.createElement('canvas'); cv.width = WX * K; cv.height = WZ * K; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'lighter';
  const glow = c => { const s = document.createElement('canvas'); s.width = s.height = 64; const q = s.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32), f = a => `rgba(${c.map(v => Math.round(v * 255)).join()},${a})`; gr.addColorStop(0, f(.9)); gr.addColorStop(.25, f(.52)); gr.addColorStop(.55, f(.2)); gr.addColorStop(1, f(0)); q.fillStyle = gr; q.fillRect(0, 0, 64, 64); return s; }, SP = glow(PINK), SW = glow(WARM), SR = glow([1, .3, .25]), SG = glow([.4, 1, .6]);
  const pool = (s, x, z, r, k) => { g.globalAlpha = k; g.drawImage(s, (x + WX / 2 - r) * K, (z + WZ / 2 - r) * K, r * 2 * K, r * 2 * K); };
  for (const v of ob[1]) pool(SP, v[0], v[1], 15, .60); for (const v of ob[2]) pool(SW, v[0], v[1], 11, .5); for (const v of ob[5]) pool(v[3] ? SR : SG, v[0], v[1], 9, .28); for (const p of map.pontili) pool(SW, p.x, p.z, 13, .6); for (let i = 0; i < shops.length; i += 4) if (h1(shops[i]) < .4) { const l = Math.hypot(shops[i + 2], shops[i + 3]) || 1; pool(SW, shops[i] + shops[i + 2] / l * 1.6, shops[i + 1] + shops[i + 3] / l * 1.6, 9, .5); } for (const m of monuments) if (m.r) pool(SW, m.x, m.z, m.r, .55);
  const lt = new THREE.CanvasTexture(cv); lt.flipY = false; lt.colorSpace = THREE.NoColorSpace; lt.generateMipmaps = false; lt.minFilter = THREE.LinearFilter; U.tLight.value = lt;
  const sw = WX / 2, sh = WZ / 2, sd = new Uint8Array(sw * sh), f = map.sdf, D = Uint8Array.from({ length: 256 }, (_, v) => clamp((v <= 200 ? -3 + v * .05 : 7 + (v - 200) * .6) / 40) * 255); for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) { const k = (j * 2) * WX + i * 2; sd[j * sw + i] = (D[f[k]] + D[f[k + 1]] + D[f[k + WX]] + D[f[k + WX + 1]] + 2) >> 2; }
  const st = new THREE.DataTexture(sd, sw, sh, THREE.RedFormat); st.minFilter = st.magFilter = THREE.LinearFilter; st.unpackAlignment = 1; st.needsUpdate = true; U.tSdf.value = st;

  // ---- presenza dei riquadri: prima i più vicini, pochi per fotogramma ----
  const NEAR = 760, FREE = 1150, queue = []; const near = (x, z) => {
    crowd.near(x, z); queue.length = 0; if (lib) lib.group.visible = x < -500 && z < 900; for (const T of tiles) { if (T.empty) continue; const d = Math.max(Math.abs(T.x - x), Math.abs(T.z - z)); T.d = d; if (d < NEAR) { if (!T.mesh) queue.push(T); else { T.mesh.visible = true; order(T); } } else if (T.mesh) { if (d > FREE) { group.remove(T.mesh); T.mesh.traverse(o => o.geometry && o.geometry.dispose()); T.mesh = T.pts = null; } else T.mesh.visible = false; } } queue.sort((a, b) => b.d - a.d);
    for (const m of mon) { const d = Math.hypot(m.x - x, m.z - z); m.d = d; if (!m.mesh && !m.wait && d < (m.far || 900) + 250) loadMon(m); if (m.mesh) { m.mesh.visible = d < (m.far || 900); m.mesh.renderOrder = 1 + Math.max(0, d - 40) / 1000; } }
  };
  const stream = (n = 1) => { while (n-- && queue.length) build(queue.pop()); return queue.length; };
  // nel riflesso bastano i riquadri vicini
  const mirror = on => { for (const T of tiles) if (T.mesh && T.d < NEAR) T.mesh.visible = !on || T.d < 330; };
  return { group, halos, near, stream, mirror, crowd, tiles, mon, objects: ob, treno: lib ? lib.treno : () => {} };
}
