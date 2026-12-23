// Modelli delle barche, fisica del giocatore e traffico.
import * as THREE from './three.js';
import { Geo, hull, hullShape, person } from './geo.js';
import { litMaterial, U } from './shaders.js';
import { clamp, damp, lerp, smooth, wrapAngle } from './util.js';
import { WX, WZ, tryModel } from './data.js';
import { SPEC, passa, posa } from './percorso.js';
import { FLOTTA } from './barche.js';

// Modelli fatti in Blender; dove un file manca resta il modello generato dal codice.
export async function loadBoats() { const n = ['barchino', 'fuoribordo', 'barchino_led', 'pilota', 'carico', 'gondola', 'gondoliere', 'taxi', 'topo', 'vaporetto', 'pompiera', 'moto'], m = await Promise.all(n.map(tryModel)); return Object.fromEntries(n.map((k, i) => [k, m[i]])); }

const LACQ = -1.1, SATIN = -.45, GLASS = -2.2;

function barchino() {
  const G = new Geo(), h = hullShape({ L: 5.6, B: 2.05, H: .62, draft: .3, sheer: .26, rake: .75, full: .46, stern: .9 });
  hull(G, h, { col: '#f3f2ec', bottom: '#20262b', rim: '#24292d', inner: '#5b6266', deck: '#8a5a34', cockpit: [.13, .60], floorY: .16, stripe: '#ff4f7d', stripeE: 0, stripeY: .30, n: 34 });
  const s0 = G.e.length; for (let i = 0; i < s0; i++) if (G.c[i * 3] > .7 && G.c[i * 3 + 1] > .7) G.e[i] = LACQ;
  // doghe del ponte e bottazzo
  for (let k = -3; k <= 3; k++) G.box(.012, .012, 1.25, k * .16, .725, 1.35, '#3a2413', 0, -.045);
  for (const s of [-1, 1]) { const rows = [[], [], [], []]; for (let i = 0; i <= 30; i++) { const t = i / 30, b = h.half(t), g = h.top(t), z = h.zz(t, g); rows[0].push([s * b, g - .07, z]); rows[1].push([s * (b + .05), g - .045, z]); rows[2].push([s * (b + .05), g + .005, z]); rows[3].push([s * b, g + .035, z]); } G.grid(rows, '#15181a', SATIN, s < 0); }
  // plancia, parabrezza, volante
  G.rbox(.86, .66, .46, .07, .28, .50, .28, '#e9e8e2', LACQ).rbox(.92, .07, .52, .03, .28, .83, .27, '#1a1d20', SATIN, .22).box(.34, .012, .16, .20, .872, .20, '#58ffe2', 1.6, .22).box(.09, .012, .09, .48, .872, .20, '#ff6a4a', 1.5, .22);
  G.box(.94, .40, .025, .28, 1.06, .46, '#0c1a20', GLASS, -.45).box(.98, .03, .04, .28, 1.24, .37, '#b9bec2', -1.6, -.45); for (const x of [-.2, .76]) G.box(.03, .42, .04, x, 1.05, .46, '#b9bec2', -1.6, -.45);
  G.add(new THREE.TorusGeometry(.17, .022, 8, 22), '#15181a', SATIN, G.at(.28, .98, .04, -.5)); G.cyl(.02, .02, .2, .28, .94, .1, '#888e92', -1.4, 8, 1.1);
  // sedile, casse audio con anelli luminosi
  G.rbox(.95, .34, .42, .05, .28, .33, -.62, '#d9d4c6', SATIN).rbox(.97, .15, .50, .07, .28, .55, -.62, '#a63c2b', SATIN).rbox(.97, .46, .15, .07, .28, .78, -.87, '#a63c2b', SATIN, -.18);
  for (const x of [-.56]) { G.rbox(.44, .52, .46, .05, x, .42, -.58, '#15181a', SATIN); G.add(new THREE.TorusGeometry(.15, .018, 8, 24), '#7dfff0', 2.6, G.at(x, .44, -.335)); G.cyl(.12, .06, .04, x, .44, -.345, '#2c3237', -.6, 18, Math.PI / 2); }
  // fuoribordo
  const z = -3.02; G.box(.5, .16, .18, 0, .52, -2.86, '#2a2e31'); G.rbox(.46, .50, .74, .15, 0, 1.03, z - .06, '#17191c', LACQ, .08, 0, 0, 7).rbox(.40, .16, .60, .05, 0, .74, z - .04, '#2c3135', SATIN).box(.472, .035, .42, 0, 1.0, z - .06, '#ff4f7d', 0, .08).box(.472, .018, .42, 0, .95, z - .06, '#e8e6df', 0, .08).cyl(.09, .07, .95, 0, .32, z, '#1f2326', SATIN, 12).box(.05, .30, .30, 0, -.32, z - .04, '#1f2326').cyl(.07, .05, .44, 0, -.18, z - .04, '#1f2326', 0, 10, Math.PI / 2);
  // corrimano, bitta, fanali, parabordi
  G.cyl(.05, .07, .1, 0, .80, 2.25, '#c3c7ca', -1.6, 10); for (const s of [-1, 1]) { G.cap(.018, 1.0, s * .60, .90, 1.3, '#c3c7ca', -1.6, Math.PI / 2 - .05); for (const q of [.8, 1.8]) G.cyl(.013, .013, .16, s * .60, .82, q, '#c3c7ca', -1.6, 6); G.sph(.09, s * 1.06, .42, -1.2, '#e8e4d8', SATIN, 1, 1.7, 1); G.sph(.09, s * 1.02, .42, .6, '#e8e4d8', SATIN, 1, 1.7, 1); }
  G.sph(.045, -.35, .82, 1.95, '#ff2a2a', 4).sph(.045, .35, .82, 1.95, '#2aff6a', 4).cyl(.015, .015, .9, .86, 1.1, -2.3, '#c3c7ca', -1.4, 6).sph(.05, .86, 1.58, -2.3, '#ffffff', 4); G.box(.24, .07, .10, 0, .80, 2.05, '#fff2d0', 5);
  person(G, .28, .10, -.50, { jacket: '#c8402f', pants: '#22303f', hat: 'beretto', sit: true });
  return G.build();
}
function ledStrip() { const G = new Geo(), h = hullShape({ L: 5.6, B: 2.05, H: .62, draft: .3, sheer: .26, rake: .75, full: .46, stern: .9 }); for (const s of [-1, 1]) { const r = [[], []]; for (let i = 0; i <= 30; i++) { const t = i / 30, b = h.half(t) * .95 + .022, y = .20 + .1 * t * t * t; r[0].push([s * b, y, h.zz(t, y)]); r[1].push([s * (b + .01), y + .035, h.zz(t, y)]); } G.grid(r, '#ffffff', 1, s > 0); } return G.build(); }
function cargo() { const G = new Geo(); const crate = (x, y, z, w, hh, d, c, ry = 0) => { G.box(w, hh, d, x, y + hh / 2, z, c, 0, 0, ry); for (const k of [.25, .75]) G.box(w + .02, .03, d + .02, x, y + hh * k, z, '#3a2413', 0, 0, ry); }; crate(-.36, .16, -1.45, .62, .42, .52, '#b98a52', .06); crate(.38, .16, -1.5, .60, .36, .56, '#a87a45', -.08); crate(-.02, .58, -1.46, .54, .34, .46, '#c79a60', .2); return G.build(); }

function gondola() {
  const G = new Geo(), h = hullShape({ L: 10.6, B: 1.42, H: .46, draft: .2, sheer: .85, rake: .5, full: .5, stern: .5, tail: .45 });
  hull(G, h, { col: '#101214', bottom: '#0a0b0c', rim: '#1b1e21', inner: '#1a1416', deck: '#15181a', cockpit: [.30, .66], floorY: .14, n: 40 });
  for (let i = 0; i < G.e.length; i++) G.e[i] = LACQ;
  const zp = h.zz(1, h.top(1)), y = h.top(1); for (let k = 0; k < 6; k++) G.box(.035, .055, .26, 0, y - .1 - k * .12, zp + .12 - k * .05, '#d8dde0', -2.2); G.box(.03, .95, .10, 0, y - .28, zp - .0, '#d8dde0', -2.2, .28).box(.035, .16, .34, 0, y + .20, zp + .1, '#d8dde0', -2.2, -.3);
  G.rbox(.88, .24, .50, .09, 0, .42, -.5, '#8e1f2c').rbox(.92, .64, .16, .07, 0, .72, -.80, '#8e1f2c', 0, -.2).box(1.0, .10, .12, 0, 1.05, -.86, '#c9a24a', -1.4).box(.84, .06, 1.3, 0, .18, .3, '#7a1c28').box(.3, .3, .3, -.42, .4, .65, '#1a1416');
  G.sph(.07, 0, .98, 2.0, '#ffc98a', 4.5).cyl(.012, .012, .35, 0, .78, 2.0, '#c9a24a', -1.4, 6);
  person(G, .16, .62, -3.1, { jacket: '#eeeae0', pants: '#15181c', hat: 'paglia', stripes: true }); person(G, -.22, .20, -.48, { jacket: '#3e5a50', sit: true }); person(G, .22, .20, -.48, { jacket: '#c7a27a', sit: true, hair: '#6a4326' });
  G.cyl(.022, .028, 4.4, .92, 1.0, -2.1, '#8a6a44', SATIN, 8, .95, .10).box(.03, .16, .9, 1.02, -.18, -.52, '#8a6a44', 0, -.60).cap(.05, .4, .62, .82, -2.5, '#4a2f1c', SATIN);
  return G.build();
}
function taxi() {
  const G = new Geo(), h = hullShape({ L: 8.8, B: 2.3, H: .80, draft: .35, sheer: .22, rake: .8, full: .5, stern: .88 });
  hull(G, h, { col: '#8a4a20', bottom: '#e8e4da', rim: '#d9b98a', inner: '#e6dcc8', deck: '#a0602e', cockpit: [.05, .66], floorY: .2, n: 30, stripe: '#f0e6d0', stripeY: .55 });
  for (let i = 0; i < G.e.length; i++) G.e[i] = LACQ;
  G.rbox(1.80, .16, 3.8, .075, 0, 1.92, -1.1, '#f1ede2', LACQ).box(1.62, .5, 3.45, 0, 1.0, -1.1, '#8a4a20', LACQ); for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) G.box(.03, .52, .70, s * .80, 1.56, -2.35 + k * .84, '#ffcf92', .95); for (let k = 0; k < 5; k++) G.box(.06, .62, .10, s * .80, 1.56, -2.77 + k * .84, '#7a3f1a', LACQ); }
  G.box(1.55, .55, .05, 0, 1.55, .66, '#101a20', GLASS, -.25).rbox(1.45, .5, .4, .08, 0, .95, 1.15, '#a0602e', LACQ).box(1.45, .42, .03, 0, 1.38, 1.42, '#101a20', GLASS, -.5).box(.4, .12, .16, 0, 2.04, .5, '#ffd84a', 2.4);
  person(G, .36, .28, .85, { jacket: '#eeeae0', pants: '#1a2230' }); G.sph(.05, -.4, 1.12, 3.3, '#ff2a2a', 4).sph(.05, .4, 1.12, 3.3, '#2aff6a', 4).sph(.05, 0, 2.2, -2.8, '#ffffff', 4); return G.build();
}
function topo() {
  const G = new Geo(), h = hullShape({ L: 9.6, B: 2.7, H: .78, draft: .35, sheer: .5, rake: .5, full: .62, stern: .8 });
  hull(G, h, { col: '#2c5a63', bottom: '#7a2a20', rim: '#c9c2ae', inner: '#6b5740', deck: '#6b5740', cockpit: [.14, .82], floorY: .22, n: 28, stripe: '#e8e0c8', stripeY: .8 });
  const c = ['#b98a52', '#8a6a44', '#c9b48a', '#5f7f63', '#a24a35', '#d8d2c0']; let k = 0; for (let z = -.6; z < 3; z += .85) for (const x of [-.72, 0, .72]) { const H = .4 + ((k * 7) % 5) * .13; G.box(.66, H, .78, x, .22 + H / 2, z, c[(k * 5 + 2) % 6], 0, 0, ((k * 3) % 5 - 2) * .02); if (k % 3 === 0) G.box(.58, .34, .66, x, .22 + H + .17, z, c[(k + 1) % 6]); k++; }
  G.box(1.3, 1.3, 1.1, 0, 1.1, -2.7, '#e6e0d0').box(1.5, .08, 1.35, 0, 1.80, -2.7, '#2c5a63').box(1.1, .5, .03, 0, 1.38, -2.13, '#ffcf92', .7).cyl(.03, .03, .9, .5, 2.2, -2.7, '#888', 0, 6).sph(.06, .5, 2.68, -2.7, '#ffffff', 5); person(G, .1, .25, -1.75, { jacket: '#d98a2b', pants: '#2a3038' }); return G.build();
}
function vaporetto() {
  const G = new Geo(), h = hullShape({ L: 22, B: 4.3, H: 1.0, draft: .5, sheer: .35, rake: .8, full: .72, stern: .72 });
  hull(G, h, { col: '#efece2', bottom: '#1f2a30', rim: '#e8b93a', inner: '#5a6468', deck: '#6a7276', cockpit: [.12, .84], floorY: .55, n: 36, stripe: '#15181a', stripeY: .62 });
  G.rbox(3.8, .24, 16.6, .11, 0, 3.27, -.6, '#f2efe6', SATIN).box(3.5, .10, 15.8, 0, 3.10, -.6, '#ffe2b0', .55); for (const s of [-1, 1]) { G.box(.08, .85, 15.6, s * 1.72, 1.42, -.6, '#efece2', SATIN).box(.03, .16, 15.6, s * 1.77, 1.70, -.6, '#e8b93a'); G.box(.02, .8, 15.4, s * 1.66, 1.42, -.6, '#a9884f', .34);
    for (let k = 0; k <= 9; k++) G.box(.09, 1.35, .13, s * 1.72, 2.45, -8.4 + k * 1.735, '#efece2', SATIN); G.box(.05, .05, 15.6, s * 1.72, 2.72, -.6, '#c9ccc8', -1);
    for (let k = 0; k < 8; k++) { const z = -7.6 + k * 1.8; if (k === 4) continue; G.box(.95, .10, .45, s * 1.05, 1.02, z, '#2f5f8a', .42).box(.95, .62, .08, s * 1.05, 1.36, z - .24, '#2f5f8a', .42); if ((k * 7 + (s > 0 ? 3 : 0)) % 5 < 3) person(G, s * (.85 + (k % 2) * .4), .56, z - .05, { jacket: ['#7a3a3a', '#3a5a4a', '#8a7a4a', '#4a4a6a', '#b0a898'][(k + (s > 0 ? 2 : 0)) % 5], sit: true, glow: .36 }); } }
  G.box(3.3, .02, 15.4, 0, .57, -.6, '#6a7276', .30).box(3.4, 1.9, .06, 0, 2.0, -8.35, '#efece2', SATIN).box(3.4, .8, .06, 0, 1.4, 7.15, '#efece2', SATIN); for (const x of [-1.05, 0, 1.05]) G.box(.10, .03, 14.6, x, 3.03, -.6, '#fff0d4', 2.4); person(G, 0, .56, .5, { jacket: '#5a4a6a', glow: .36, ry: 1.2 }); person(G, .3, .56, -2.6, { jacket: '#a85a3a', glow: .36, ry: 2.4 });
  G.rbox(2.2, 1.5, 1.7, .12, 0, 3.0, 6.2, '#efece2', SATIN).box(2.0, .75, .05, 0, 3.3, 7.06, '#101a20', GLASS, -.1).box(2.5, .1, 2.0, 0, 3.80, 6.2, '#e8b93a'); G.box(1.3, .34, .08, 0, 4.06, 6.9, '#15181a').box(1.15, .22, .02, 0, 4.06, 6.95, '#ffc04a', 2.2);
  for (const [x, z, c] of [[-1, -7, '#5a3a4a'], [.8, -6, '#3a4a5a'], [.2, -8.3, '#8a5a3a'], [-.7, 8, '#4a5a3a']]) person(G, x, .56, z, { jacket: c }); G.sph(.08, -1.2, 1.7, 8.8, '#ff2a2a', 5).sph(.08, 1.2, 1.7, 8.8, '#2aff6a', 5).sph(.08, 0, 4.5, 5.4, '#ffffff', 5).box(.3, .14, .1, 0, 1.55, 10.4, '#fff2d0', 5); return G.build();
}
export function mooredGeo() {
  const mk = (tarp, col, L, B) => { const G = new Geo(), h = hullShape({ L, B, H: .5, draft: .25, sheer: .3, rake: .4, full: .5, stern: .82 }); hull(G, h, { col, bottom: '#1a1f22', rim: '#c9b48a', inner: '#4a3a2a', deck: '#7a5a3a', cockpit: [.06, .7], n: 16 }); if (tarp) { const r = []; for (let i = 0; i <= 12; i++) { const t = .03 + i / 12 * .78, b = h.half(t), z = h.zz(t, h.top(t)), y = h.top(t), k = .30 * Math.sin(i / 12 * Math.PI) + .03 + .03 * ((i * 5) % 3); r.push([[-b - .03, y - .08, z], [-b * .6, y + k * .7, z], [0, y + k, z], [b * .6, y + k * .7, z], [b + .03, y - .08, z]]); } G.grid(r, tarp); } else { G.box(B * .8, .06, .3, 0, .42, -.6, '#8a6a44').box(B * .8, .06, .3, 0, .42, .6, '#8a6a44').sph(.12, B * .5, .3, -.4, '#e8e4d8', 0, 1, 1.6, 1); } G.box(.3, .5, .34, 0, .62, -L / 2 - .15, '#1d2124', SATIN); return G.build(); };
  return [mk('#2456a0', '#e4e0d4', 5.2, 1.7), mk(null, '#3d6b5a', 5, 1.6), mk('#5a6a52', '#a8512f', 5.6, 1.8)];
}

const Q4 = [0, 0, 0, 0], SHAPES = { gondola: [[4.3, .35], [2.6, .6], [.6, .75], [-1.6, .72], [-3.8, .5]], taxi: [[3.4, .7], [1.6, 1.1], [-.6, 1.2], [-2.8, 1.15]], topo: [[3.7, .8], [1.8, 1.3], [-.4, 1.4], [-3, 1.3]], vaporetto: [[9, 1.2], [6, 2], [3, 2.2], [0, 2.2], [-3, 2.2], [-6, 2.2], [-9, 1.7]] };

function floatPose(o, waves, len, beam, dt, k = 5) {
  const s = Math.sin(o.a), c = Math.cos(o.a), l = len * .36, b = beam * .5, F = waves.height(o.x + s * l, o.z + c * l), B = waves.height(o.x - s * l, o.z - c * l), Lh = waves.height(o.x + c * b, o.z - s * b), Rh = waves.height(o.x - c * b, o.z + s * b);
  o.y = damp(o.y, (F + B + Lh + Rh) / 4, k, dt); o.pitch = damp(o.pitch, -Math.atan2(F - B, l * 2), k, dt); o.roll = damp(o.roll, clamp(Math.atan2(Lh - Rh, b * 2), -.4, .4) * .9, k, dt);
}

// Striscia luminosa con il colore del giocatore: segue il contorno dello scafo alla quota y, letto dal modello
const STRISCE = new Map();
function nastro(tipo, g, y) {
  if (STRISCE.has(tipo)) return STRISCE.get(tipo); const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, N = 46, H = .05, lo = [], hi = []; let z0 = 1e9, z1 = -1e9;
  const taglia = q => { const o = []; for (let i = 0; i < n; i += 3) { const v = [0, 1, 2].map(k => ix ? ix.getX(i + k) : i + k), Y = v.map(k => p.getY(k)); if (Math.min(...Y) > q || Math.max(...Y) < q) continue; for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3], ya = Y[k], yb = Y[(k + 1) % 3]; if ((ya - q) * (yb - q) >= 0) continue; const t = (q - ya) / (yb - ya); o.push([lerp(p.getX(a), p.getX(b), t), lerp(p.getZ(a), p.getZ(b), t)]); } } return o; };
  const A = taglia(y), C = taglia(y + H); for (const [, z] of A) { z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const largo = (o, z, s) => { let m = -1; for (const [x, w] of o) if (Math.abs(w - z) < (z1 - z0) / N * .75) m = Math.max(m, x * s); return m; };
  const G = new Geo(); for (const s of [-1, 1]) { const r = [[], []]; for (let i = 0; i <= N; i++) { const z = lerp(z0 + .03, z1 - .03, i / N), a = largo(A, z, s), c = largo(C, z, s); if (a < 0) continue; const x = s * (Math.max(c, a) + .035); r[0].push([x, y, z]); r[1].push([x, y + H, z]); } G.grid(r, '#ffffff', 1, s > 0); } const q = G.build(); STRISCE.set(tipo, q); return q;
}

// Barca completa, comune al giocatore e agli avversari: `o` riceve i pezzi mobili e i dati della barca scelta
const LED = new THREE.Color(.16, 1, .86);
function monta(o, B, mat, tipo) {
  o.mesh = new THREE.Group(); o.mesh.rotation.order = 'YXZ'; const metti = (dove, g, x = 0, y = 0, z = 0, m = mat) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); dove.add(q); return q; };
  o.luce = new THREE.MeshBasicMaterial({ color: 0xffffff }); o.ledColor = LED.clone(); o.cargo = metti(o.mesh, B.carico || cargo()); o.cargo.visible = false; const abito = new THREE.Group(); abito.visible = false; o.mesh.add(abito);
  o.cambia = t => {
    const F = FLOTTA[t] || FLOTTA.barchino; if (o.F === F) return; o.F = F; o.tipo = F.id; o.len = F.len; o.beam = F.beam; o.shape = F.shape; o.base?.removeFromParent(); const b = o.base = new THREE.Group(); o.mesh.add(b); o.motor = o.pilot = null; const [cx, cy, cz, cs] = F.carico; o.cargo.position.set(cx, cy, cz); o.cargo.scale.setScalar(cs);
    if (F.id === 'barchino') { metti(b, B.barchino || barchino()); if (B.barchino) { if (B.fuoribordo) o.motor = metti(b, B.fuoribordo, 0, .62, -2.86); if (B.pilota) o.pilot = metti(b, B.pilota); } metti(b, B.barchino_led || ledStrip(), 0, 0, 0, o.luce); }
    else {
      const g = B[F.id] || { taxi, topo, gondola, pompiera: taxi, moto: barchino }[F.id](), m = metti(b, g), l = metti(b, nastro(F.id, g, F.striscia), 0, 0, 0, o.luce); m.scale.set(...F.scala); l.scale.set(...F.scala);
      if (F.id === 'gondola') { if (B.gondola && B.gondoliere) o.pilot = metti(b, B.gondoliere, 0, 0, F.remo); if (B.fuoribordo) o.motor = metti(b, B.fuoribordo, ...F.motore); }
    } o.motoreVero = o.motor; o.vesti(false);
  };
  // gondola truccata: stesso motore, altra carrozzeria
  o.vesti = on => { on = !!on && o.tipo !== 'gondola'; if (on && !abito.children.length) { const h = new THREE.Group(); h.add(new THREE.Mesh(B.gondola || gondola(), mat)); if (B.gondola && B.gondoliere) h.add(new THREE.Mesh(B.gondoliere, mat)); h.scale.set(.95, .85, .62); h.position.y = .06; abito.add(h); if (B.fuoribordo) o.motoreFinto = metti(abito, B.fuoribordo, 0, .34, -2.86); } abito.visible = on; o.base.visible = !on; o.motor = on ? o.motoreFinto : o.motoreVero; o.truccata = on; };
  o.cambia(tipo);
}

export class Player {
  constructor(map, waves, B = {}, tipo = 'barchino') {
    this.map = map; this.waves = waves; this.mat = litMaterial({ gloss: .3 }); this.eff = { elica: 0, olio: 0, stordito: 0, spinto: 0 }; monta(this, B, this.mat, tipo); this.reset(0, 0, 0);
  }
  reset(x, z, a) { Object.assign(this, { x, z, a, vx: 0, vz: 0, r: 0, y: 0, vy: 0, pitch: 0, roll: 0, steer: 0, tank: .5, turbo: false, drifting: false, air: 0, speed: 0, side: 0, hit: 0, landed: 0, rpm: 0, plane: 0, real: 9, px: x, pz: z }); for (const k in this.eff) this.eff[k] = 0; }
  update(dt, inp) {
    const { map, waves, F: B, eff: E } = this, fx = Math.sin(this.a), fz = Math.cos(this.a), rx = -fz, rz = fx; let vf = this.vx * fx + this.vz * fz, vl = this.vx * rx + this.vz * rz; this.hit = 0; this.landed = 0; for (const k in E) E[k] = Math.max(0, E[k] - dt);   // effetti dei congegni altrui, in secondi
    this.real = damp(this.real, Math.hypot(this.x - this.px, this.z - this.pz) / dt, 3, dt); this.px = this.x; this.pz = this.z;
    const air = this.air > .08; const elica = E.elica > 0; this.turbo = !!inp.turbo && inp.gas > 0 && this.tank > .01 && !elica && !E.stordito; if (this.turbo) this.tank = Math.max(0, this.tank - dt * B.consumo);
    let A = inp.gas > 0 ? elica ? 0 : B.spinta * inp.gas * (this.turbo ? B.turbo : 1) : inp.brake > 0 ? (vf > .6 ? -15 : -4.2) * inp.brake : 0; if (air) A *= .15;
    vf += (A - (elica ? 1.1 : .16) * vf - B.attrito * vf * Math.abs(vf)) * dt; this.drifting = !!inp.drift && Math.abs(vf) > 4;
    const loss = vl * (1 - Math.exp(-(air ? .1 : E.olio ? .16 : this.drifting ? B.deriva : B.presa) * dt)); vl -= loss; vf += Math.abs(loss) * .38 * Math.sign(vf);
    this.steer = damp(this.steer, inp.steer * (E.stordito ? .35 : 1), E.olio ? 1.8 : inp.steer ? 7 : 10, dt); const av = Math.abs(vf), k = Math.max(smooth(0, 5, av), inp.gas * .5) * (1 - .30 * smooth(9, 22, av)) * (vf < -.3 ? -1 : 1);
    this.r = damp(this.r, -this.steer * B.timone * k * (this.drifting ? 1.55 : 1) * (E.olio ? 1.3 : 1), air ? .6 : this.drifting ? 3.4 : 5.5, dt); this.a = wrapAngle(this.a + this.r * dt);
    this.vx = fx * vf + rx * vl; this.vz = fz * vf + rz * vl;
    // pendenza dell'onda
    const e = 1.2, hx = waves.height(this.x + e, this.z) - waves.height(this.x - e, this.z), hz = waves.height(this.x, this.z + e) - waves.height(this.x, this.z - e); if (!air) { this.vx -= hx / (2 * e) * 7 * dt; this.vz -= hz / (2 * e) * 7 * dt; }
    this.x += this.vx * dt; this.z += this.vz * dt;
    const bx = Math.abs(this.x) - (WX / 2 - 140), bz = Math.abs(this.z) - (WZ / 2 - 140); if (bx > 0) this.vx -= Math.sign(this.x) * bx * 3.5 * dt; if (bz > 0) this.vz -= Math.sign(this.z) * bz * 3.5 * dt;
    this.walls(); this.speed = Math.hypot(this.vx, this.vz); this.side = vl; this.vf = vf;
    // galleggiamento: la spinta agisce solo verso l'alto, quindi sulle onde la barca può staccarsi
    const s = Math.sin(this.a), c = Math.cos(this.a), H = (l, b) => waves.ambient(this.x + s * l + c * b, this.z + c * l - s * b) + waves.sim(this.x + s * l + c * b, this.z + c * l - s * b) * .75, l0 = this.len * .39, b0 = this.beam * .5, F = H(l0, 0), D = H(-l0 * .91, 0), Lh = H(0, b0), Rh = H(0, -b0), w = (F * 1.2 + D + Lh + Rh) / 4.2; this.plane = damp(this.plane, smooth(5, 15, this.speed), 2.5, dt); const ty = w + this.plane * .19 * B.plana - .10 * B.plana - B.pesca;
    if (this.y < ty) { const v0 = this.vy; this.vy += (ty - this.y) * 75 * dt; this.vy *= Math.exp(-7.5 * dt); if (this.air > .25) { this.landed = this.air; waves.splash(this.x, this.z, 2.6, -.10 * Math.min(3, -v0)); } this.air = 0; } else { this.vy -= 11 * dt; if (this.y > ty + .16) this.air += dt; else this.air = Math.max(0, this.air - dt * 2); }
    this.y += this.vy * dt; if (this.y < w - .5) { this.y = w - .5; this.vy = Math.max(0, this.vy); }
    const bow = B.plana * .115 * this.plane * (1 - .45 * smooth(13, 21, this.speed)) + clamp(A, -15, 19) * .0052 * B.plana; this.pitch = damp(this.pitch, air ? .04 : -Math.atan2(F - D, l0 * 1.91) * .85 - bow, air ? 1.2 : 6, dt); this.roll = damp(this.roll, clamp(Math.atan2(Lh - Rh, b0 * 2), -.45, .45) * .8 - this.r * smooth(2, 12, this.speed) * .20 - clamp(vl, -6, 6) * .018, 5.5, dt);
    // scafo e schiuma nella simulazione
    this.rpm = damp(this.rpm, clamp(Math.abs(A) / 19 * .55 + this.speed / 22 * .5), 5, dt);
    if (!air) { waves.stamp(this.x, this.z, this.a, this.len, this.beam, B.immersa + .10 * smooth(2, 9, this.speed) - .06 * this.plane); if (inp.gas > 0 || this.speed > 3) waves.foam(this.x - s * B.poppa, this.z - c * B.poppa, this.beam * .57, dt * (5 * Math.max(inp.gas, 0) + this.speed * .55)); if (this.speed > 7) for (const q of [-1, 1]) waves.foam(this.x + s * .7 + c * q * b0 * 1.05, this.z + c * .7 - s * q * b0 * 1.05, .75, dt * this.speed * .28); }
  }
  push(px, pz, nx, nz, depth, rest = .3, ovx = 0, ovz = 0, share = 1) {
    this.x += nx * depth * share; this.z += nz * depth * share; const ax = px - this.x, az = pz - this.z, vx = this.vx + this.r * az - ovx, vz = this.vz - this.r * ax - ovz, vn = vx * nx + vz * nz, I = this.F.inerzia; if (vn >= 0) return 0;
    const cr = az * nx - ax * nz, j = -(1 + rest) * vn / (1 + cr * cr / I) * share; this.vx += nx * j; this.vz += nz * j; this.r = clamp(this.r + cr * j / I * .55, -2.6, 2.6); const tx = -nz, tz = nx, vt = this.vx * tx + this.vz * tz; this.vx -= tx * vt * .035; this.vz -= tz * vt * .035; return -vn;
  }
  walls() { const s = Math.sin(this.a), c = Math.cos(this.a); for (const [o, r] of this.shape) { const px = this.x + s * o, pz = this.z + c * o, d = this.map.sample(px, pz) - r; if (d < 0) { const [nx, nz] = this.map.grad(px, pz), q = this.push(px - nx * r, pz - nz * r, nx, nz, -d); if (q > this.hit) { this.hit = q; this.hx = px - nx * r; this.hz = pz - nz * r; } } } }
  place(t) {
    const m = this.mesh; if (this.motor) this.motor.rotation.y = this.steer * .42; if (this.pilot) { this.pilot.rotation.z = clamp(this.r * .05, -.09, .09); this.pilot.position.x = clamp(this.r * .02, -.04, .04); } m.position.set(this.x, this.y, this.z); m.rotation.set(this.pitch, this.a, this.roll); m.updateMatrixWorld(true); const s = Math.sin(this.a), c = Math.cos(this.a);
    U.uBoat.value.set(this.x, this.y, this.z, this.a); U.uHeadP.value.set(...this.F.faro).applyMatrix4(m.matrixWorld); U.uHeadD.value.set(0, -.07, 1).transformDirection(m.matrixWorld); const k = this.turbo ? 1.7 + .3 * Math.sin(t * 40) : 1 + .08 * Math.sin(t * 2.4);
    U.uLed.value.copy(this.ledColor).multiplyScalar(.42 * k); this.luce.color.copy(this.ledColor).multiplyScalar(2.6 * k); return [s, c];
  }
}

// Barca di un altro giocatore: arrivano posizione e velocità, fra un messaggio e l'altro si prosegue in avanti e l'errore si riassorbe piano
export class Rivale {
  constructor(id, nome, colore, scene, B, mat, tipo) { Object.assign(this, { id, nome, colore, x: 0, z: 0, y: 0, a: 0, vx: 0, vz: 0, r: 0, steer: 0, pitch: 0, roll: 0, plane: 0, speed: 0, ex: 0, ez: 0, ea: 0, d: null, urto: 0, salto: 0 }); monta(this, B, mat, tipo); this.ledColor.set(colore); this.luce.color.copy(this.ledColor).multiplyScalar(2.6); this.mesh.visible = false; scene.add(this.mesh); }
  posto(x, z, a) { Object.assign(this, { x, z, a, ex: 0, ez: 0, ea: 0, y: 0, d: [-1e6, x, z, a, 0, 0, 0, 0, 0, 0] }); }
  ricevi(d, t) { if (this.d && d[0] < this.d[0]) return; const { x, z, a } = this; this.d = d; this.avanti(t); const k = Math.hypot(x - this.x, z - this.z); if (k < 14) { this.ex = x - this.x; this.ez = z - this.z; this.ea = wrapAngle(a - this.a); } else this.ex = this.ez = this.ea = 0; }
  avanti(t) { const [t0, x, z, a, vx, vz, r] = this.d, q = clamp(t - t0, 0, .5), b = r * q * .5, c = Math.cos(b), s = Math.sin(b), f = q > .49 && t - t0 > 1.2 ? 0 : 1; this.vx = (vx * c + vz * s) * f; this.vz = (vz * c - vx * s) * f; this.x = x + (vx * c + vz * s) * q; this.z = z + (vz * c - vx * s) * q; this.a = wrapAngle(a + r * q); this.r = r; }
  update(dt, t, map, waves, vicino) {
    if (!this.d) return; this.avanti(t); const k = Math.exp(-7 * dt); this.ex *= k; this.ez *= k; this.ea *= k; this.x += this.ex; this.z += this.ez; this.a = wrapAngle(this.a + this.ea); const { F } = this, d = map.sample(this.x, this.z) - (F.raggio - .2); if (d < 0) { const g = map.grad(this.x, this.z); this.x -= g[0] * d; this.z -= g[1] * d; }
    const b = this.d[8], v = this.speed = Math.hypot(this.vx, this.vz); this.turbo = !!(b & 1); this.cargo.visible = !!(b & 2); if (!!(b & 4) !== !!this.truccata) this.vesti(b & 4); this.steer = damp(this.steer, this.d[7], 7, dt); this.plane = damp(this.plane, smooth(5, 15, v), 2.5, dt); this.urto = Math.max(0, this.urto - dt);
    waves.stamp(this.x, this.z, this.a, F.len, F.beam, F.immersa); const s = Math.sin(this.a), c = Math.cos(this.a); if (v > 3) waves.foam(this.x - s * F.poppa, this.z - c * F.poppa, F.beam * .57, dt * v * .8); this.salto = Math.max(0, this.salto - dt); this.mesh.visible = vicino; if (!vicino) return;
    floatPose(this, waves, F.len, F.beam, dt, 6); if (this.motor) this.motor.rotation.y = this.steer * .42; this.luce.color.copy(this.ledColor).multiplyScalar(this.turbo ? 4.4 : 2.6); this.mesh.position.set(this.x, this.y + (this.plane * .16 - .06) * F.plana - F.pesca + Math.sin(this.salto / .9 * Math.PI) * 1.1, this.z); this.mesh.rotation.set(this.pitch - .10 * this.plane * F.plana, this.a, this.roll - this.r * smooth(2, 12, v) * .2); this.mesh.updateMatrixWorld(true);
  }
  togli() { this.mesh.removeFromParent(); this.luce.dispose(); }
}

export class Traffic {
  constructor(map, waves, scene, R, M = {}) {
    this.map = map; this.waves = waves; this.R = R; this.scene = scene; const mat = this.mat = litMaterial({ gloss: .3 }), geo = { gondola: M.gondola || gondola(), taxi: M.taxi || taxi(), topo: M.topo || topo(), vaporetto: M.vaporetto || vaporetto() }; this.list = this.solite = [];
    this.nuova = (k, i) => { const m = new THREE.Mesh(geo[k], mat); m.rotation.order = 'YXZ'; m.visible = false; scene.add(m); let man = null; if (k === 'gondola' && M.gondola && M.gondoliere) { man = new THREE.Mesh(M.gondoliere, mat); m.add(man); } return { kind: k, mesh: m, man, ph: i * 1.7, ...SPEC[k], shape: SHAPES[k], vmax: SPEC[k].v, x: 0, z: 0, y: 0, a: 0, pitch: 0, roll: 0, sp: 0, kx: 0, kz: 0, dead: true, near: false, say: 0, rock: 0 }; };
    for (const [k, n] of [['gondola', 7], ['taxi', 7], ['topo', 4], ['vaporetto', 4]]) for (let i = 0; i < n; i++) { const o = this.nuova(k, i); o.vmax *= R.range(.85, 1.12); this.list.push(o); }
  }
  // in gara il traffico è quello del percorso comune, uguale per tutti; senza argomenti torna quello solito
  gara(barche) {
    if (this.list !== this.solite) for (const o of this.list) o.mesh.removeFromParent(); for (const o of this.solite) { o.mesh.visible = false; o.dead = true; o.first = false; }
    this.list = barche ? barche.map((bin, i) => Object.assign(this.nuova(bin.kind, i), { bin, sp: bin.v, dx: 0, dz: 0 })) : this.solite;
  }
  sulBinario(o, dt, t) {
    const q = Q4; if (!posa(o.bin, t, q)) { o.mesh.visible = false; o.dead = true; return false; } o.dead = false; const e = Math.exp(-1.6 * dt), r = Math.exp(-.8 * dt); o.kx *= e; o.kz *= e; o.dx = (o.dx + o.kx * dt) * r; o.dz = (o.dz + o.kz * dt) * r;
    o.x = (q[0] + q[2]) / 2 + o.dx; o.z = (q[1] + q[3]) / 2 + o.dz; o.a = Math.atan2(q[0] - q[2], q[1] - q[3]); const s = Math.sin(o.a), c = Math.cos(o.a); for (const [l, w] of o.shape) { const px = o.x + s * l, pz = o.z + c * l, d = this.map.sample(px, pz) - w; if (d < 0) { const g = this.map.grad(px, pz); o.x -= g[0] * d * .5; o.z -= g[1] * d * .5; } } return true;
  }
  spawn(o, px, pz, min, max) {
    const N = this.map.nodes, big = o.kind === 'vaporetto', pool = this.map.edgesNear(px, pz, max).filter(e => e.len > 5 && this.fits(o, e) && !(o.kind === 'gondola' && e.open) && N[e.a].adj.some(q => q !== e && this.fits(o, q)) && N[e.b].adj.some(q => q !== e && this.fits(o, q))); if (!pool.length) return false;
    for (let i = 0; i < 40; i++) { const e = this.R.pick(pool), t = this.R.range(.25, .75), A = N[e.a], B = N[e.b], x = lerp(A.x, B.x, t), z = lerp(A.z, B.z, t), d = Math.hypot(x - px, z - pz); if (d < min || d > max || this.list.some(q => q !== o && !q.dead && Math.hypot(q.x - x, q.z - z) < 18)) continue; const f = this.R.chance(.5); Object.assign(o, { from: f ? e.a : e.b, to: f ? e.b : e.a, edge: e, x, z, y: 0, sp: o.vmax, dead: false, near: false, kx: 0, kz: 0 }); o.a = Math.atan2(N[o.to].x - N[o.from].x, N[o.to].z - N[o.from].z); this.pick(o); return true; }
    return false;
  }
  // si evitano i vicoli ciechi
  fits(o, e) { return passa(o.kind, e); }
  pick(o) { const N = this.map.nodes, n = N[o.to], big = o.kind === 'vaporetto', all = n.adj.filter(e => e !== o.edge && this.fits(o, e)), thru = all.filter(e => N[e.a === o.to ? e.b : e.a].adj.some(q => q !== e && this.fits(o, q))), ok = thru.length ? thru : all; const e = big && ok.some(q => q.grand) && this.R.chance(.7) ? ok.find(q => q.grand) : ok.length ? this.R.pick(ok) : o.edge; o.next = e; o.after = e.a === o.to ? e.b : e.a; }
  // moto di una barca del traffico solito, attorno al giocatore; false se non c'è posto per farla comparire
  naviga(o, dt, P, pd) {
    const N = this.map.nodes, { map } = this;
      if (o.dead || pd > (o.kind === 'vaporetto' ? 330 : 190)) { if (!this.spawn(o, P.x, P.z, o.first ? 95 : 35, o.kind === 'vaporetto' ? 300 : 175)) { o.mesh.visible = false; o.dead = true; return false; } o.first = true; o.mesh.visible = true; }
      const A = N[o.from], B = N[o.to], l = o.edge.len || 1, ux = (B.x - A.x) / l, uz = (B.z - A.z) / l, s = (o.x - A.x) * ux + (o.z - A.z) * uz, look = 5 + o.len * .55 + o.sp * .5; let tx, tz; const off = w => Math.min(w * .22, 5);
      if (s + look < l) { const w = off(o.edge.w); tx = A.x + ux * (s + look) - uz * w; tz = A.z + uz * (s + look) + ux * w; } else { const C = N[o.after], m = o.next.len || 1, qx = (C.x - B.x) / m, qz = (C.z - B.z) / m, w = off(o.next.w), k = Math.min(s + look - l, m); tx = B.x + qx * k - qz * w; tz = B.z + qz * k + qx * w; }
      if (s > l - 2 - o.len * .15) { o.from = o.to; o.to = o.after; o.edge = o.next; this.pick(o); }
      const want = Math.atan2(tx - o.x, tz - o.z), da = wrapAngle(want - o.a), turn = o.kind === 'vaporetto' ? .42 : o.kind === 'gondola' ? .55 : .95; o.a = wrapAngle(o.a + clamp(da * 1.6, -turn, turn) * dt);
      const fx = Math.sin(o.a), fz = Math.cos(o.a); let v = o.vmax * (1 - .6 * smooth(.3, 1.3, Math.abs(da))); for (const q of [...this.list, P]) { if (q === o || q.dead) continue; const dx = q.x - o.x, dz = q.z - o.z, f = dx * fx + dz * fz, g = Math.abs(-dx * fz + dz * fx), r = o.len / 2 + (q.len || 5.6) / 2 + 3; if (f > 0 && f < r + 4 && g < (o.beam + (q.beam || 2)) / 2 + .5) { v = Math.min(v, Math.max(0, (f - r) * .8)); if (q === P && v < .3 && o.edge.w < 16) o.wait = (o.wait || 0) + dt; } } if (o.wait > 1.4) { o.back = 3.5; o.wait = 0; } if (o.back > 0) { o.back -= dt; v = -1.9; } if (o.fermo > 0) { o.fermo -= dt; v = 0; } o.sp = damp(o.sp, v, 1.2, dt);
      o.kx *= Math.exp(-1.6 * dt); o.kz *= Math.exp(-1.6 * dt); o.x += (fx * o.sp + o.kx) * dt; o.z += (fz * o.sp + o.kz) * dt;
      for (const [q, r] of o.shape) { const px = o.x + fx * q, pz = o.z + fz * q, d = map.sample(px, pz) - r; if (d < 0) { const [nx, nz] = map.grad(px, pz); o.x -= nx * d * .5; o.z -= nz * d * .5; const cr = (fz * q * nx - fx * q * nz); o.a += clamp(cr * -d * .02, -.02, .02); } }
      return true;
  }
  update(dt, P, ev, t = 0) {
    const { waves } = this;
    for (const o of this.list) {
      if (!(o.bin ? this.sulBinario(o, dt, t) : this.naviga(o, dt, P, Math.hypot(o.x - P.x, o.z - P.z)))) continue; const pd = Math.hypot(o.x - P.x, o.z - P.z), fx = Math.sin(o.a), fz = Math.cos(o.a); if (o.bin) o.mesh.visible = pd < 330;
      // urto con il giocatore
      // stallo contro il giocatore in un canale stretto: per qualche secondo l'altra barca non fa più ostacolo
      o.ghost = Math.max(0, (o.ghost || 0) - dt); if (o.hold > 1.8) { o.hold = 0; o.ghost = 5; }
      if (pd < o.len / 2 + 6 && !o.ghost) {
        const ps = Math.sin(P.a), pc = Math.cos(P.a); let gap = 1e9, hit = 0;
        for (const [q, r] of o.shape) for (const [p, r2] of P.shape) { const ax = o.x + fx * q, az = o.z + fz * q, bx = P.x + ps * p, bz = P.z + pc * p, dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz) || .01, g = d - r - r2; gap = Math.min(gap, g); if (g < 0) { const nx = dx / d, nz = dz / d, sh = o.mass / (P.F.massa + o.mass), j = P.push(bx - nx * r2, bz - nz * r2, nx, nz, -g, .35, fx * o.sp + o.kx, fz * o.sp + o.kz, .4 + .6 * sh); o.x += nx * g * (1 - sh); o.z += nz * g * (1 - sh); o.kx -= nx * j * .9 / o.mass; o.kz -= nz * j * .9 / o.mass; if (j > hit) { hit = j; P.hx = bx - nx * r2; P.hz = bz - nz * r2; } } }
        o.hold = gap < .2 && P.real < 1.6 ? (o.hold || 0) + dt : Math.max(0, (o.hold || 0) - dt * .3); if (hit > .8) { o.touched = 1.5; ev.bump(o, hit); } else if (gap < 1.5 && P.speed > 8.5 && !o.near) { o.near = true; o.pass = 0; } if (o.near && !o.done) { o.pass += dt; if (o.touched > 0) { o.near = false; } else if (gap > 2.2) { o.done = true; ev.graze(o); } }
      } else if (pd > 16) { o.near = false; o.done = false; }
      o.touched = Math.max(0, (o.touched || 0) - dt); o.say = Math.max(0, o.say - dt); if (o.kind === 'gondola' && pd < 16 && P.speed > 9 && !o.say) { o.say = 9; ev.shout(o); }
      waves.stamp(o.x, o.z, o.a, o.len, o.beam, o.depth); if (pd < 58 && o.sp > 3) waves.foam(o.x - fx * o.len * .52, o.z - fz * o.len * .52, o.beam * .5, dt * o.sp * .75);
      if (pd < 240) { floatPose(o, waves, o.len, o.beam, dt, o.kind === 'vaporetto' ? 2 : 4); o.mesh.position.set(o.x, o.y, o.z); o.mesh.rotation.set(o.pitch, o.a, o.roll); if (o.man) { const k = Math.sin(waves.time * 1.7 + o.ph); o.man.rotation.set(.035 * k, .05 * Math.cos(waves.time * 1.7 + o.ph), .02 * k); } o.mesh.updateMatrixWorld(true); }
    }
  }
}
