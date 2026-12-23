// Mappa di Venezia: pianta vettoriale con edifici e luoghi famosi, zoom, trascinamento e waypoint.
import { WX, WZ, getJSON } from './data.js';
import { clamp } from './util.js';

const C = { mare: '#0d3238', terra: '#d3cab7', case: '#a99a86', verde: '#8a9b74', ponte: '#f0e9d8', famoso: '#c27f60', bordo: '#8d8371', ink: '#12181a', carta: '#f7f4ea' };
export const ROSA = '#ff62c4', LIME = '#d3ff2e';
const FONT = '"IM Fell Double Pica SC","Palatino Linotype",Georgia,serif';
const GLIFI = {
  chiesa: 'M11 2h2v2h2v2h-2v2l6 5v8h-5v-5a2 2 0 0 0-4 0v5H5v-8l6-5V6H9V4h2z', palazzo: 'M12 3l9 5v2H3V8zM4 11h2.5v7H4zM9 11h2v7H9zM13 11h2v7h-2zM17.5 11H20v7h-2.5zM3 19h18v2H3z',
  museo: 'M3 5h18v14H3zM5 7v10h14V7zM7 15l3-4 2 2.5 2-3 3 4.5z', teatro: 'M4 4c5 2 11 2 16 0v8c0 5-4 9-8 9s-8-4-8-9zM7.5 9a1.5 1.5 0 0 0 3 0zM13.5 9a1.5 1.5 0 0 0 3 0zM8 14c1 3 7 3 8 0z',
  ponte: 'M2 17c0-12 20-12 20 0h-4c0-6-12-6-12 0z', torre: 'M9 22V9h6v13zM8 8l4-6 4 6z', mercato: 'M2 12c4-6 11-6 15-1l4-4v10l-4-4c-4 5-11 5-15-1zM6.5 10.5a1 1 0 1 0 2 0a1 1 0 1 0-2 0z',
  stazione: 'M6 3h12a2 2 0 0 1 2 2v10a3 3 0 0 1-3 3l2 3h-3l-1.5-3h-5L8 21H5l2-3a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2zM6.5 6v5h11V6zM7 13.5h2.5v2H7zM14.5 13.5H17v2h-2.5z',
  barca: 'M2 14h20l-3 5H5zM11 3v10H5zM13 5v8h5z', libro: 'M3 5c3-1 6-1 8 1v14c-2-2-5-2-8-1zM21 5c-3-1-6-1-8 1v14c2-2 5-2 8-1z',
};
// acque aperte: nome, posizione, direzione in gradi, larghezza utile in metri
const ACQUE = [['Bacino San Marco', 400, 620, 0, 600], ['Canale della Giudecca', -760, 1040, 17, 900], ['Canale di San Marco', 1430, 1130, 42, 900], ['Canale delle Fondamenta Nuove', 620, -560, 31, 800], ['Canale della Grazia', 440, 1330, 60, 420], ['Laguna', 1750, -900, 0, 700], ['Laguna', -2250, -1250, 0, 600]];

export function createCarta({ map, mapImg, P, G, $, onChange, onClose }) {
  let vec = null, mini = null, loading = null, foto = mapImg; createImageBitmap(mapImg).then(b => { foto = b; }, () => { });
  const near = (s, x0, z0, x1, z1) => s.b[0] < x1 && s.b[2] > x0 && s.b[1] < z1 && s.b[3] > z0;
  // anelli in decimetri, scritti come differenze: diventano tracciati in metri, a gruppi per zona
  const paths = (list, cell) => {
    const out = new Map(); list.forEach((sh, i) => {
      const k = cell ? Math.floor(sh[0][0] / 10 / cell) + ',' + Math.floor(sh[0][1] / 10 / cell) : i; let o = out.get(k); if (!o) out.set(k, o = { p: new Path2D(), b: [1e9, 1e9, -1e9, -1e9] });
      for (const r of sh) { let x = 0, z = 0; for (let j = 0; j < r.length; j += 2) { x += r[j] / 10; z += r[j + 1] / 10; j ? o.p.lineTo(x, z) : o.p.moveTo(x, z); const b = o.b; if (x < b[0]) b[0] = x; if (z < b[1]) b[1] = z; if (x > b[2]) b[2] = x; if (z > b[3]) b[3] = z; } o.p.closePath(); }
    }); return [...out.values()];
  };
  const load = () => loading ||= getJSON('data/mappa.json').then(d => {
    vec = { terra: paths(d.terra), verde: paths(d.verde), case: paths(d.case, 160), ponti: paths(d.ponti, 320), famosi: paths(d.famosi), canali: d.canali, campi: d.campi, zone: d.zone };
    vec.luoghi = d.luoghi.map(([k, name, tipo, imp, x, z, ax, az]) => ({ name, tipo, imp, x, z, ax: ax ?? x, az: az ?? z, s: d.mini[k] })).sort((a, b) => a.imp - b.imp || !b.s - !a.s);
    const im = new Image(); im.onload = () => { mini = im; dirty(); }; im.src = 'data/mini.webp'; dirty();
  }).catch(e => { loading = null; console.warn('mappa vettoriale non disponibile', e); });

  // pianta in metri; il contesto è già trasformato, `s` sono i pixel per metro
  const base = (g, x0, z0, x1, z1, s) => {
    if (!vec || s < .5) { const a = clamp(x0, -WX / 2, WX / 2), b = clamp(z0, -WZ / 2, WZ / 2), c = clamp(x1, -WX / 2, WX / 2), d = clamp(z1, -WZ / 2, WZ / 2); if (c > a && d > b) g.drawImage(foto, (a + WX / 2) / 2, (b + WZ / 2) / 2, (c - a) / 2, (d - b) / 2, a, b, c - a, d - b); }
    else {
      const fill = (l, c) => { g.fillStyle = c; for (const o of l) if (near(o, x0, z0, x1, z1)) g.fill(o.p, 'evenodd'); }, line = (l, c, w) => { g.strokeStyle = c; g.lineWidth = w; for (const o of l) if (near(o, x0, z0, x1, z1)) g.stroke(o.p); };
      fill(vec.terra, C.terra); line(vec.terra, C.bordo, 1.2 / s); fill(vec.verde, C.verde); fill(vec.case, C.case); if (s > 1.4) line(vec.case, '#7f725f', .8 / s); fill(vec.ponti, C.ponte); line(vec.ponti, '#5f5a50', .9 / s);
      g.lineCap = 'butt'; for (const k in map.liberta || {}) { const b = map.liberta[k]; g.strokeStyle = '#8f8a7e'; g.lineWidth = b.w; g.beginPath(); b.p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); }
    }
    if (vec) { g.fillStyle = C.famoso; for (const o of vec.famosi) if (near(o, x0, z0, x1, z1)) g.fill(o.p, 'evenodd'); }
  };
  const route = (g, s) => {
    const r = G.route; if (!r) return; g.lineJoin = g.lineCap = 'round'; const part = (a, b, c, w) => { if (b <= a) return; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = a; i <= b; i++) { const p = i ? r.pts[i] : P; i > a ? g.lineTo(p.x, p.z) : g.moveTo(p.x, p.z); } g.stroke(); }, n = r.pts.length - 1, cut = r.cut || 0;
    part(0, n, '#0b1a1cc0', Math.max(6.5 / s, 3)); part(cut, n, LIME, Math.max(3.8 / s, 1.8)); part(0, cut, ROSA, Math.max(3.8 / s, 1.8));
  };
  const barca = (g, x, y, a, k = 1) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.beginPath(); g.moveTo(0, -12); g.lineTo(8, 9); g.lineTo(0, 4); g.lineTo(-8, 9); g.closePath(); g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = C.ink; g.fillStyle = '#fff'; g.stroke(); g.fill(); g.restore(); };
  const punto = (g, x, y, r, col, t) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = r * .3; g.strokeStyle = C.ink; g.stroke(); if (t) { g.fillStyle = C.ink; g.font = `700 ${r * 1.45}px "Barlow Condensed",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + r * .08); } };
  const glifi = {}; for (const k in GLIFI) glifi[k] = new Path2D(GLIFI[k]);
  // miniatura del monumento, oppure un tondo con il simbolo del tipo di luogo; restituisce l'ingombro
  const icona = (g, l, x, y, h, draw) => {
    if (l.s && mini) { const [sx, sy, sw, sh] = l.s, k = h / Math.max(sh, sw * .72), w = sw * k, q = sh * k, r = [x - w / 2, y - q * .72, w, q]; if (draw) { g.save(); g.shadowColor = '#0008'; g.shadowBlur = h * .1; g.shadowOffsetY = h * .04; g.drawImage(mini, sx, sy, sw, sh, ...r); g.restore(); } return r; }
    const r = Math.max(9, h * .2); if (draw) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = C.carta; g.fill(); g.lineWidth = 1.6; g.strokeStyle = C.ink; g.stroke(); g.save(); g.translate(x - r * .72, y - r * .72); g.scale(r * .06, r * .06); g.fillStyle = '#8f3d26'; g.fill(glifi[l.tipo] || glifi.palazzo, 'evenodd'); g.restore(); } return [x - r, y - r, r * 2, r * 2];
  };

  // gli altri giocatori in gara, con il colore del loro barchino
  const altri = (g, f, k) => { for (const r of G.rivali || []) { const [x, y, a] = f(r); g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 8); g.lineTo(0, 4); g.lineTo(-8, 8); g.closePath(); g.lineWidth = 3; g.strokeStyle = C.ink; g.fillStyle = r.colore; g.stroke(); g.fill(); g.restore(); } };

  // ---- mappa piccola, orientata come la barca ----
  const piccola = (cv, g, larga, traffic) => {
    const S = cv.width, h = S / 2, s = S / larga, cy = h * 1.25, a = P.a + Math.PI, r = larga * .82; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = C.mare; g.fillRect(0, 0, S, S); g.translate(h, cy); g.scale(s, s); g.rotate(a); g.translate(-P.x, -P.z);
    base(g, P.x - r, P.z - r, P.x + r, P.z + r, s); route(g, s); g.fillStyle = '#ff7f66'; for (const o of traffic.list) if (!o.dead) { g.beginPath(); g.arc(o.x, o.z, (o.kind === 'vaporetto' ? 5.5 : 3.4) / s, 0, 7); g.fill(); }
    g.setTransform(1, 0, 0, 1, 0, 0); const ca = Math.cos(a), sa = Math.sin(a), to = (x, z) => { const dx = x - P.x, dz = z - P.z; return [h + (dx * ca - dz * sa) * s, cy + (dx * sa + dz * ca) * s]; }, orlo = (x, z) => { let [X, Y] = to(x, z); X -= h; Y -= h; const l = Math.hypot(X, Y), m = h - 15, k = l > m ? m / l : 1; return [h + X * k, h + Y * k]; };
    if (vec) { const put = []; for (const l of vec.luoghi) { if (l.imp > (larga > 700 ? 1 : larga > 380 ? 2 : 4)) break; const [x, y] = to(l.x, l.z); if (Math.hypot(x - h, y - h) > h + 10) continue; const q = icona(g, l, x, y, l.s ? 62 : 52, false); if (put.some(p => q[0] < p[0] + p[2] && q[0] + q[2] > p[0] && q[1] < p[1] + p[3] && q[1] + q[3] > p[1])) continue; put.push(q); icona(g, l, x, y, l.s ? 62 : 52, true); } }
    if (G.stop) punto(g, ...orlo(G.stop.x, G.stop.z), 9, LIME); G.wps.slice().reverse().forEach((w, i) => punto(g, ...orlo(w.x, w.z), 12, ROSA, G.wps.length - i)); altri(g, r => [...orlo(r.x, r.z), Math.PI - r.a + a], .95); barca(g, h, cy, 0, 1.05);
  };

  // ---- mappa grande, nord in alto ----
  const cv = $('cm'), g = cv.getContext('2d'), V = { x: 0, z: 0, s: .9, on: false, w: 1, h: 1, d: 1, mira: false, hover: null }; let raf = 0, hit = [];
  const dirty = () => { if (V.on && !raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
  const smin = () => Math.max(V.w / WX, V.h / WZ), limit = () => { V.s = clamp(V.s, smin(), 7); const mx = Math.max(0, WX / 2 - V.w / 2 / V.s), mz = Math.max(0, WZ / 2 - V.h / 2 / V.s); V.x = clamp(V.x, -mx, mx); V.z = clamp(V.z, -mz, mz); };
  const size = () => { V.w = innerWidth; V.h = innerHeight; V.d = Math.min(devicePixelRatio || 1, 2); cv.width = V.w * V.d; cv.height = V.h * V.d; limit(); dirty(); };
  const X = x => (x - V.x) * V.s + V.w / 2, Y = z => (z - V.z) * V.s + V.h / 2, back = (px, py) => [(px - V.w / 2) / V.s + V.x, (py - V.h / 2) / V.s + V.z];
  const zoom = (k, px = V.w / 2, py = V.h / 2) => { const [x, z] = back(px, py); V.s *= k; limit(); V.x = x - (px - V.w / 2) / V.s; V.z = z - (py - V.h / 2) / V.s; limit(); dirty(); };
  const draw = () => {
    const s = V.s, hw = V.w / 2 / s, hh = V.h / 2 / s, x0 = V.x - hw, z0 = V.z - hh, x1 = V.x + hw, z1 = V.z + hh; hit = []; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = C.mare; g.fillRect(0, 0, cv.width, cv.height); g.imageSmoothingEnabled = true;
    g.setTransform(V.d * s, 0, 0, V.d * s, V.d * (V.w / 2 - V.x * s), V.d * (V.h / 2 - V.z * s)); base(g, x0, z0, x1, z1, s); route(g, s); g.setTransform(V.d, 0, 0, V.d, 0, 0);
    const put = [], scritte = [], icone = [], over = (q, l = put) => l.some(p => q[0] < p[0] + p[2] && q[0] + q[2] > p[0] && q[1] < p[1] + p[3] && q[1] + q[3] > p[1]), out = (x, y, m = 40) => x < -m || y < -m || x > V.w + m || y > V.h + m;
    const text = (t, x, y, px, { col = C.ink, halo = C.carta, a = 0, sp = 0, must = false, forte = false, w: maxw = 1e9 } = {}) => { g.font = `${px}px ${FONT}`; if ('letterSpacing' in g) g.letterSpacing = sp + 'px'; const w = g.measureText(t).width; let ok = w <= maxw; if (ok) { const c = Math.abs(Math.cos(a)), n = Math.abs(Math.sin(a)), bw = w * c + px * n, bh = w * n + px * c, q = [x - bw / 2 - 2, y - bh / 2, bw + 4, bh]; ok = must || !over(q, forte ? scritte : put); if (ok) { put.push(q); scritte.push(q); g.save(); g.translate(x, y); g.rotate(a); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (halo) { g.strokeStyle = halo; g.lineWidth = 3.4; g.strokeText(t, 0, 0); } g.fillStyle = col; g.fillText(t, 0, 0); g.restore(); } } if ('letterSpacing' in g) g.letterSpacing = '0px'; return ok; };
    // prima ciò che conta di più: chi arriva dopo cede il posto
    const segni = [...G.wps.map((w, i) => [w, ROSA, i + 1, 13]), ...(G.stop ? [[G.stop, LIME, '', 10]] : [])]; for (const [w, , , r] of segni) put.push([X(w.x) - r, Y(w.z) - r, r * 2, r * 2]); put.push([X(P.x) - 11, Y(P.z) - 11, 22, 22]);
    const piccolo = V.w < 620, H = (piccolo ? 46 : 58) * clamp(Math.pow(s / .8, .3), .82, 1.5), lab = piccolo ? 14 : 16;
    const nomi = () => { for (const [w, , t, r] of segni) { const x = X(w.x), y = Y(w.z), o = { col: C.ink, halo: t ? '#ffd2ee' : '#efffb0' }; text(w.name, x, y - r - 11, 16, o) || text(w.name, x, y + r + 11, 16, { ...o, must: true }); } }; if (!vec) nomi();
    if (vec) {
      const lim = s < .2 ? 1 : s < .42 ? 2 : s < .85 ? 3 : 4, dopo = []; for (const l of vec.luoghi) { const x = X(l.x), y = Y(l.z); if (out(x, y, 80)) continue; const vivo = V.hover === l; const K = l.s ? l.imp === 1 ? 1.4 : 1.15 : 1, m = l.imp === 1 && l.s ? .28 : .12; let q = l.imp <= lim || vivo ? icona(g, l, x, y, H * K, false) : null; if (q && !vivo && over([q[0] + q[2] * m, q[1] + q[3] * m, q[2] * (1 - 2 * m), q[3] * (1 - 2 * m)], l.imp === 1 || G.wps.some(w => w.name === l.name) ? icone : put)) q = null; if (q) { const b = [q[0] + q[2] * m, q[1] + q[3] * m, q[2] * (1 - 2 * m), q[3] * (1 - 2 * m)]; put.push(b); icone.push(b); hit.push({ q, l }); dopo.push([l, x, y, q, H * K]); } else { g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fillStyle = C.famoso; g.fill(); g.lineWidth = 1.2; g.strokeStyle = C.carta; g.stroke(); hit.push({ q: [x - 8, y - 8, 16, 16], l, p: 1 }); } }
      dopo.sort((a, b) => a[2] - b[2]).forEach(([l, x, y, , k]) => icona(g, l, x, y, V.hover === l ? k * 1.1 : k, true)); nomi(); dopo.sort((a, b) => a[0].imp - b[0].imp).forEach(([l, , , q]) => text(l.name, q[0] + q[2] / 2, q[1] + q[3] + lab * .55, l.imp === 1 && l.s ? lab + 2 : lab, { must: V.hover === l, forte: l.imp === 1 }));
      if (V.hover && !dopo.some(d => d[0] === V.hover) && V.hover.name) text(V.hover.name, X(V.hover.x), Y(V.hover.z) - 14, lab, { must: true });
      const acqua = { col: '#b9dbd7', halo: null }, rad = Math.PI / 180; for (const [n, x, z, a, w] of ACQUE) if (!out(X(x), Y(z), 200)) text(n, X(x), Y(z), clamp(26 * Math.pow(s, .35), 14, 30), { ...acqua, a: a * rad, sp: 2, w: w * s });
      if (s < .75) for (const [n, x, z] of vec.zone) if (!out(X(x), Y(z), 120)) text(n, X(x), Y(z), clamp(34 * Math.pow(s, .4), 17, 30), { col: '#4c4336', halo: '#e9e2d2aa', sp: 3 });
      for (const [n, x, z, a, w, len] of vec.canali) { const px = clamp(w * s * .95, 0, 20); if (px < 11 || out(X(x), Y(z), 100)) continue; text(n, X(x), Y(z), px, { ...acqua, a: a * rad, sp: .4, w: len * s * 1.05 }); }
      if (s > .95) for (const [n, x, z, k] of vec.campi) { if (k * s < 34 || out(X(x), Y(z))) continue; text(n, X(x), Y(z), 13, { col: '#4c4336', halo: '#e4dccb', w: k * s * 2.2 }); }
      if (s > 1.1) for (const p of map.pontili) { const x = X(p.x), y = Y(p.z); if (out(x, y)) continue; g.fillStyle = '#f2c230'; g.strokeStyle = C.ink; g.lineWidth = 1.2; g.beginPath(); g.rect(x - 4, y - 4, 8, 8); g.fill(); g.stroke(); if (s > 1.7) text(p.name, x, y - 13, 13, { col: '#fff3c4', halo: '#0d3238' }); }
    }
    for (const [w, c, t, r] of segni.reverse()) { const x = X(w.x), y = Y(w.z); punto(g, x, y, r, c, t); if (t) hit.push({ q: [x - 16, y - 16, 32, 32], w }); }
    altri(g, r => [X(r.x), Y(r.z), Math.PI - r.a], 1.05); barca(g, X(P.x), Y(P.z), Math.PI - P.a, 1.15); if (V.mira) { const x = V.w / 2, y = V.h / 2; for (const [c, w] of [[C.ink, 5], ['#fff', 2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - 14, y); g.lineTo(x + 14, y); g.moveTo(x, y - 14); g.lineTo(x, y + 14); g.stroke(); } }
    const m = [50, 100, 200, 500, 1000].find(m => m * s > 60) || 1000; $('cScala').style.width = m * s + 'px'; $('cScala').textContent = m < 1000 ? m + ' m' : '1 km';
  };
  // il punto toccato: in acqua resta dov'è; sulla terra passa al punto d'acqua più vicino che si raggiunge dalla rete dei canali
  const libero = (x, z, min) => { if (map.sample(x, z) < min) return null; const n = map.nearestEdge(x, z), a = map.nodes[n.e.a], b = map.nodes[n.e.b], qx = a.x + (b.x - a.x) * n.t, qz = a.z + (b.z - a.z) * n.t; for (let i = 1; i < n.d; i++) if (map.sample(qx + (x - qx) * i / n.d, qz + (z - qz) * i / n.d) < 1.2) return null; return { x, z, edge: n.e, t: n.t }; };
  const approdo = (x, z) => { let p = libero(x, z, 1.7); for (let r = 4; !p && r < 400; r += 4) for (let k = 0; !p && k < 24; k++) p = libero(x + Math.cos(k * .2618) * r, z + Math.sin(k * .2618) * r, 2.4); if (p) return p; const n = map.nearestEdge(x, z), a = map.nodes[n.e.a], b = map.nodes[n.e.b]; return { x: a.x + (b.x - a.x) * n.t, z: a.z + (b.z - a.z) * n.t, edge: n.e, t: n.t }; };
  const aggiungi = (x, z, l) => { if (G.wps.length >= 9) { $('cHint').textContent = 'Al massimo 9 waypoint: toglierne uno per aggiungerne altri.'; return; } const p = approdo(x, z); G.wps.push({ ...p, name: l || map.nameAt(p.x, p.z) }); cambia(); }, togli = i => { G.wps.splice(i, 1); cambia(); };
  const km = m => m < 995 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';
  const cambia = () => {
    onChange(); const n = G.wps.length, L = $('cList'); L.replaceChildren(...G.wps.map((w, i) => { const li = document.createElement('li'), t = document.createElement('span'), b = document.createElement('button'); t.textContent = w.name; b.textContent = 'Togli'; b.setAttribute('aria-label', `Togli il waypoint ${i + 1}, ${w.name}`); b.onclick = () => { togli(i); ($('cList').children[Math.min(i, G.wps.length - 1)]?.lastChild || cv).focus(); }; li.append(t, b); return li; }));
    $('cClear').hidden = n < 2; $('cTot').textContent = G.route ? `Percorso: ${km(G.route.len)}` : ''; $('cHint').textContent = SUGG; dirty();
  };
  const SUGG = matchMedia('(pointer:coarse)').matches ? 'Un tocco mette un waypoint, un tocco sul waypoint lo toglie. Due dita per lo zoom.' : 'Un clic mette un waypoint, un clic sul waypoint lo toglie. Rotella per lo zoom.';
  const trova = (x, y) => hit.filter(h => x >= h.q[0] && x <= h.q[0] + h.q[2] && y >= h.q[1] && y <= h.q[1] + h.q[3]).sort((a, b) => !!b.w - !!a.w || (a.p || 0) - (b.p || 0)).at(0);
  const tocco = (x, y) => { if (raf) draw(); const h = trova(x, y); if (h?.w) return togli(G.wps.indexOf(h.w)); if (h?.l) { const i = G.wps.findIndex(w => w.name === h.l.name); return i >= 0 ? togli(i) : aggiungi(h.l.ax, h.l.az, h.l.name); } aggiungi(...back(x, y)); };

  // ---- mouse, dita, tastiera ----
  const pt = new Map(); let moved = 0, multi = false;
  cv.addEventListener('pointerdown', e => { if (e.button) return; cv.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY]); if (pt.size === 1) { moved = 0; multi = false; } else multi = true; V.mira = false; });
  cv.addEventListener('pointermove', e => {
    const o = pt.get(e.pointerId); if (!o) { const l = trova(e.clientX, e.clientY), n = l?.l || null; cv.style.cursor = l ? 'pointer' : 'crosshair'; if (n !== V.hover) { V.hover = n; dirty(); } return; }
    const n = [e.clientX, e.clientY], dx = n[0] - o[0], dy = n[1] - o[1]; if (pt.size === 1) { moved += Math.hypot(dx, dy); if (moved > 6) { V.x -= dx / V.s; V.z -= dy / V.s; limit(); cv.style.cursor = 'grabbing'; dirty(); } }
    else { const q = [...pt].find(([k]) => k !== e.pointerId)[1], a = Math.hypot(o[0] - q[0], o[1] - q[1]), b = Math.hypot(n[0] - q[0], n[1] - q[1]); V.x -= dx / 2 / V.s; V.z -= dy / 2 / V.s; if (a > 4) zoom(b / a, (n[0] + q[0]) / 2, (n[1] + q[1]) / 2); } pt.set(e.pointerId, n);
  });
  const su = e => { if (!pt.delete(e.pointerId)) return; cv.style.cursor = 'crosshair'; if (e.type === 'pointerup' && !pt.size && !multi && moved <= 6) tocco(e.clientX, e.clientY); }; cv.addEventListener('pointerup', su); cv.addEventListener('pointercancel', su); cv.addEventListener('pointerleave', () => { if (V.hover) { V.hover = null; dirty(); } });
  cv.addEventListener('focus', () => { if (tab) { V.mira = true; dirty(); } }); cv.addEventListener('blur', () => { V.mira = false; dirty(); });
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * .0022), e.clientX, e.clientY); }, { passive: false });
  let tab = false; const key = e => {
    tab = e.key === 'Tab';    const b = e.target.closest?.('button'), pan = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (e.key === 'Escape' || e.code === 'KeyM') { if (!e.repeat) close(); } else if (pan) { V.x += pan[0] * 70 / V.s; V.z += pan[1] * 70 / V.s; V.mira = true; limit(); dirty(); } else if (e.key === '+' || e.key === '=') zoom(1.35); else if (e.key === '-') zoom(1 / 1.35); else if (e.code === 'KeyC') centra(); else if (e.key === 'Enter' && !b) { if (V.mira) tocco(V.w / 2, V.h / 2); else { V.mira = true; dirty(); } } else if ((e.key === 'Delete' || e.key === 'Backspace') && G.wps.length) togli(G.wps.length - 1); else return; e.preventDefault();
  };
  const centra = () => { V.x = P.x; V.z = P.z; limit(); dirty(); };
  const open = () => { V.on = true; $('carta').hidden = false; V.hover = null; V.mira = false; pt.clear(); size(); centra(); cambia(); load(); cv.focus({ preventScroll: true }); }, close = () => { V.on = false; $('carta').hidden = true; onClose(); };
  $('cIn').onclick = () => zoom(1.5); $('cOut').onclick = () => zoom(1 / 1.5); $('cMe').onclick = centra; $('cClose').onclick = close; $('cClear').onclick = () => { G.wps.length = 0; cambia(); cv.focus(); }; addEventListener('resize', () => { if (V.on) size(); });
  return { load, open, close, key, piccola, V, zoom, aggiungi, tocco, dirty, draw: () => draw(), get vec() { return vec; }, X, Y };
}
