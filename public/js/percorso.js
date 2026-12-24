// Percorso di gara: dallo stesso seme tutti i giocatori ricavano la stessa partenza, le stesse tappe, gli stessi carichi e lo stesso traffico.
// Le scelte usano solo somme, prodotti e radici quadrate, che danno lo stesso risultato in tutti i browser.
import { clamp, hyp, lerp, rng } from './util.js';

export const JOBS = [
  { name: 'Fritto misto', note: 'Va servito caldo.', frag: .6, time: .88, pay: 1.3 }, { name: 'Vetro di Murano', note: 'Teme gli urti.', frag: 2.2, time: 1.12, pay: 1.6 },
  { name: 'Spritz per dodici', note: 'Il ghiaccio si scioglie.', frag: 1.4, time: .95, pay: 1.35 }, { name: 'Maschere di cartapesta', note: 'Il ballo comincia fra poco.', frag: .9, time: 1, pay: 1.1 },
  { name: 'Merletti di Burano', note: 'Pacco leggero, cliente esigente.', frag: .4, time: 1, pay: 1 }, { name: 'Spartiti della Fenice', note: 'L’orchestra è già in buca.', frag: .5, time: .9, pay: 1.25 },
  { name: 'Baicoli e zabaione', note: 'Biscotti sottili, si rompono.', frag: 1.7, time: 1.05, pay: 1.3 }, { name: 'Lampadario a dodici bracci', note: 'Teme gli urti, molto.', frag: 2.8, time: 1.2, pay: 1.9 },
];
// metri in linea d'aria fino al carico e fino al recapito
export const CARICO = [60, 190], RECAPITO = [190, 460];
export const SPEC = { gondola: { v: 1.7, len: 10, beam: 1.4, depth: .10, mass: .7 }, taxi: { v: 6.6, len: 8.6, beam: 2.3, depth: .36, mass: 1.6 }, topo: { v: 4.2, len: 9.4, beam: 2.7, depth: .32, mass: 3 }, vaporetto: { v: 6.4, len: 21, beam: 4.2, depth: .62, mass: 12 } };
// larghezza minima del canale per ogni barca
export const passa = (kind, e) => kind === 'vaporetto' ? (e.grand || e.open) && e.w > 26 : e.w >= (kind === 'gondola' ? 6.6 : kind === 'taxi' ? 9 : 10);

// punto a `m` metri dall'inizio di una linea, e direzioni con cui si parte e si arriva
const lungo = (p, m) => { for (let i = 1; i < p.length; i++) { const l = hyp(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); if (l >= m) { const t = m / (l || 1); return { x: lerp(p[i - 1].x, p[i].x, t), z: lerp(p[i - 1].z, p[i].z, t) }; } m -= l; } return p[p.length - 1]; };
const verso = (a, b) => { const l = hyp(b.x - a.x, b.z - a.z) || 1; return [(b.x - a.x) / l, (b.z - a.z) / l]; };
export const partenza = r => verso(r.pts[0], lungo(r.pts, 16)), arrivo = r => { const p = r.pts.length > 2 ? r.pts.slice(0, -1).reverse() : r.pts.slice().reverse(); return verso(lungo(p, 14), p[0]); };

// approdi visti da chi si trova in `from` con la prua verso `dir`. `av` dice se si parte in avanti (1) o all'indietro (-1), `aperto` se oltre l'approdo si può proseguire
const vista = (map, from, dir, no, R) => {
  const strada = map.strade(from.x, from.z, dir), stops = map.stops.filter(s => s.edge.w >= 5 && !no.includes(s)), tutti = (R ? R.shuffle(stops) : stops).map(s => ({ s, d: hyp(s.x - from.x, s.z - from.z) })), avanti = v => v[0] * dir[0] + v[1] * dir[1];
  // da una riva lontana dalla linea di navigazione si riparte in diagonale: il punto guardato è tanto più avanti quanto più si è lontani
  const esamina = o => { if (o.r) return; const r = o.r = strada(o.s), p = r.pts[0]; o.l = r.len; o.av = dir ? Math.min(avanti(partenza(r)), avanti(verso(from, lungo(r.pts, 16 + 2.5 * hyp(p.x - from.x, p.z - from.z))))) : 1; o.aperto = !map.chiuso(o.s.edge, r.oltre); };
  return { tutti, cerca: (a, b, k, quanti, va) => { const l = []; for (const o of tutti) { if (o.d <= a / k || o.d >= b * k) continue; esamina(o); if (o.l < b * k * 1.55 && o.l < o.d * 2.6 + 60 && va(o) && l.push(o) === quanti) break; } return l; } };
};
// un approdo fra a e b metri da `from`, raggiungibile senza giri troppo lunghi. Se si conosce la direzione `dir` di chi parte, si cerca un approdo che sta davanti,
// che non è in fondo a un canale chiuso e da cui si trova ancora davanti la tappa dopo, a distanza `poi`. Se non c'è si rinuncia a una condizione alla volta
export const scegli = (map, R, from, a, b, no = [], dir = null, poi = null) => {
  let prove = 14; const { tutti, cerca } = vista(map, from, dir, no, R), buono = o => o.av > .1 && o.aperto, prosegue = o => o.segue ??= !poi || (prove-- > 0 && vista(map, o.s, arrivo(o.r), [...no, o.s]).cerca(poi[0], poi[1], 1, 1, buono).length > 0);
  for (const [K, va] of [[3, o => buono(o) && prosegue(o)], [3, buono], [3, o => o.av > .1], [9, () => true]]) for (let k = 1; k < K; k *= 1.7) {
    const l = cerca(a, b, k, 7, va); if (l.length) return l.sort((p, q) => K > 3 && dir ? q.av - p.av : p.l / p.d - q.l / q.d)[K > 3 && dir ? 0 : Math.min(l.length - 1, R() * 3 | 0)].s;
  } return tutti.sort((p, q) => p.d - q.d)[1].s;
};

// ---- traffico: ogni barca segue un binario, la sua posizione dipende solo dal tempo di gara ----
const LATO = 4.6;   // metri fra una barca e l'altra in partenza
const cammino = (map, R, kind, da, lato, L) => {
  const N = map.nodes, nodi = [da], lati = []; let n = da, e = lato, len = 0;
  while (len < L && nodi.length < 600) { const altri = N[n].adj.filter(q => q !== e && passa(kind, q)), oltre = altri.filter(q => { const m = q.a === n ? q.b : q.a; return N[m].adj.some(r => r !== q && passa(kind, r)); }), ok = oltre.length ? oltre : altri, grandi = kind === 'vaporetto' ? ok.filter(q => q.grand) : []; e = grandi.length && R.chance(.7) ? grandi[0] : ok.length ? R.pick(ok) : e; n = e.a === n ? e.b : e.a; nodi.push(n); lati.push(e); len += e.len; } return { nodi, lati };
};
const binario = (map, R, kind, e, t0, durata) => {
  const N = map.nodes, S = SPEC[kind], v = S.v * R.range(.85, 1.12), giro = R.chance(.5), a = giro ? e.b : e.a, b = giro ? e.a : e.b, dietro = cammino(map, R, kind, a, e, v * (t0 + 12) + 30), avanti = cammino(map, R, kind, b, e, v * Math.max(20, durata - t0) + 30);
  const nodi = [...dietro.nodi.slice().reverse(), ...avanti.nodi], lati = [...dietro.lati.slice().reverse(), e, ...avanti.lati], n = nodi.length, dir = []; for (let i = 0; i < n - 1; i++) { const p = N[nodi[i]], q = N[nodi[i + 1]], l = hyp(q.x - p.x, q.z - p.z) || 1; dir.push([(q.x - p.x) / l, (q.z - p.z) / l]); }
  // si tiene la destra: i punti sono spostati di lato rispetto alla linea di navigazione
  const x = new Float64Array(n), z = new Float64Array(n), s = new Float64Array(n); for (let i = 0; i < n; i++) { const d = dir[Math.max(0, i - 1)], f = dir[Math.min(n - 2, i)]; let ux = d[0] + f[0], uz = d[1] + f[1], l = hyp(ux, uz); if (l < .3) { ux = d[0]; uz = d[1]; l = 1; } const w = Math.min(Math.min(lati[Math.max(0, i - 1)].w, lati[Math.min(n - 2, i)].w) * .22, 5); x[i] = N[nodi[i]].x - uz / l * w; z[i] = N[nodi[i]].z + ux / l * w; if (i) s[i] = s[i - 1] + hyp(x[i] - x[i - 1], z[i] - z[i - 1]); }
  const k = dietro.nodi.length - 1; return { kind, v, x, z, s, s0: (s[k] + s[k + 1]) / 2, t0, nodi };
};
const punto = (b, s, o, k) => { let i = 0, j = b.s.length - 1; while (j - i > 1) { const m = i + j >> 1; if (b.s[m] <= s) i = m; else j = m; } const t = clamp((s - b.s[i]) / (b.s[j] - b.s[i] || 1)); o[k] = lerp(b.x[i], b.x[j], t); o[k + 1] = lerp(b.z[i], b.z[j], t); };
// prua e poppa stanno sul binario: ne risultano posizione e direzione. Restituisce false quando la barca non è in acqua
export const posa = (b, t, o) => { const h = SPEC[b.kind].len * .32, s = b.s0 + b.v * (t - b.t0); if (s < h || s > b.s[b.s.length - 1] - h) return false; punto(b, s + h, o, 0); punto(b, s - h, o, 2); return true; };

export function percorso(map, seme, consegne) {
  const R = rng(seme), N = map.nodes, usati = [], tappe = [], lavori = R.shuffle(JOBS.map((_, i) => i)).slice(0, consegne);
  // partenza in un tratto largo del Canal Grande, con acqua libera per quattro barche affiancate
  let via = null; const grandi = map.edges.filter(e => e.grand && e.w > 28 && e.len > 6); for (let i = 0; i < 400 && !via; i++) {
    const e = R.pick(grandi), a = N[e.a], b = N[e.b], ux = (b.x - a.x) / e.len, uz = (b.z - a.z) / e.len, x = (a.x + b.x) / 2, z = (a.z + b.z) / 2; let libero = true;
    for (const f of [-22, -14, -7, 0, 7, 14, 22]) for (const l of [-9, -4.5, 0, 4.5, 9]) if (map.sample(x + ux * f - uz * l, z + uz * f + ux * l) < 2.4) libero = false; if (libero) via = { x, z, ux, uz };
  } if (!via) throw new Error('nessuna partenza libera');
  const linea = [{ x: via.x, z: via.z }]; let da = via, dir = null; for (let i = 0; i < consegne * 2; i++) { const s = scegli(map, R, da, ...(i & 1 ? RECAPITO : i ? CARICO : [110, 260]), usati, dir, i === consegne * 2 - 1 ? null : i & 1 ? CARICO : RECAPITO), r = map.route(da.x, da.z, s, dir || undefined); usati.push(s); tappe.push(s); linea.push(...r.pts.slice(1)); dir = arrivo(r); da = s; }
  const primo = linea.find(p => hyp(p.x - via.x, p.z - via.z) > 12) || tappe[0]; if ((primo.x - via.x) * via.ux + (primo.z - via.z) * via.uz < 0) { via.ux *= -1; via.uz *= -1; }
  const metri = [0]; for (let i = 1; i < linea.length; i++) metri.push(metri[i - 1] + hyp(linea[i].x - linea[i - 1].x, linea[i].z - linea[i - 1].z)); const L = metri[metri.length - 1], T = L / 9, durata = T * 2 + 60;
  // le barche si incontrano lungo il percorso più o meno quando ci passano i giocatori; si scartano quelle che si scontrerebbero fra loro
  const barche = [], K = clamp(Math.round(L / 42), 10, 44), PASSO = 1.5, M = Math.ceil((durata + 6) / PASSO), o = [0, 0, 0, 0], TIPI = ['gondola', 'taxi', 'gondola', 'topo', 'taxi', 'vaporetto', 'gondola', 'taxi'];
  for (let k = 0; k < K; k++) for (let giro = 0; giro < 14; giro++) {
    const f = (k + R()) / K * L; let i = 1; while (i < linea.length - 1 && metri[i] < f) i++; const p = linea[i], kind = TIPI[giro > 6 ? 2 * (R() * 3 | 0) : R() * 8 | 0], lati = map.edgesNear(p.x, p.z, 64).filter(e => e.len > 5 && passa(kind, e)).sort((a, b) => a.id - b.id); if (!lati.length) continue;
    const b = binario(map, R, kind, R.pick(lati), f / 9 + R.range(-6, 10), durata), S = SPEC[kind], tr = new Float32Array(M * 2).fill(1e6); let ok = true;
    for (let j = 0; j < M && ok; j++) { const t = j * PASSO - 6; if (!posa(b, t, o)) continue; const x = (o[0] + o[2]) / 2, z = (o[1] + o[3]) / 2; tr[j * 2] = x; tr[j * 2 + 1] = z; if (t < 10 && hyp(x - via.x, z - via.z) < 30 + S.len / 2) ok = false; for (const c of barche) { const dx = c.tr[j * 2] - x, dz = c.tr[j * 2 + 1] - z, r = (S.len + SPEC[c.kind].len) * .33 + 1; if (dx * dx + dz * dz < r * r) { ok = false; break; } } }
    if (ok) { b.tr = tr; barche.push(b); break; }
  }
  // impronta: se cambia anche una sola scelta, cambia anche il numero
  let h = 2166136261; const add = v => { h = Math.imul(h ^ (v & 255), 16777619); h = Math.imul(h ^ (v >> 8 & 255), 16777619); h = Math.imul(h ^ (v >> 16 & 255), 16777619); }; add(Math.round(via.x * 4)); add(Math.round(via.z * 4)); for (const s of tappe) add(map.stops.indexOf(s)); lavori.forEach(add); for (const b of barche) { add(b.kind.length); b.nodi.forEach(add); delete b.tr; }
  const tratti = tappe.map((s, i) => { const p = tappe[i - 1] ?? via; return Math.floor(hyp(s.x - p.x, s.z - p.z)); });   // in linea d'aria: il server ne ricava il tempo minimo di ogni tappa
  return { via, tappe, tratti, lavori: lavori.map(i => JOBS[i]), barche, metri: L, impronta: (h >>> 0).toString(16) };
}
// posto in griglia: barche affiancate, la prima corsia a sinistra
export const griglia = (via, corsia, n) => { const l = (corsia - (n - 1) / 2) * LATO; return { x: via.x - via.uz * l, z: via.z + via.ux * l, a: Math.atan2(via.ux, via.uz) }; };
