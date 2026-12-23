// Pianta reale di Venezia: distanza dall'acqua, rete dei canali, approdi e ponti (dati OpenStreetMap).
import { clamp, hyp, lerp } from './util.js';
import { WX, WZ, CAP } from './data.js';

const LUT = Float32Array.from({ length: 256 }, (_, v) => v <= 200 ? -3 + v * .05 : Math.min(CAP, 7 + (v - 200) * .6));
export function createMap(sdf, net) {
  const nodes = net.nodes.map(([x, z], id) => ({ id, x, z, adj: [] }));
  const edges = net.edges.map(([a, b, n, w, f], id) => { const e = { id, a, b, name: net.names[n], w: w / 10, grand: f === 1, open: f === 2, len: hyp(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z) }; nodes[a].adj.push(e); nodes[b].adj.push(e); return e; });
  const C = 64, GX = Math.ceil(WX / C), grid = new Map(), cell = (x, z) => Math.floor((x + WX / 2) / C) + GX * Math.floor((z + WZ / 2) / C);
  for (const e of edges) { const a = nodes[e.a], b = nodes[e.b], s = new Set(); for (let i = 0; i <= 4; i++) s.add(cell(lerp(a.x, b.x, i / 4), lerp(a.z, b.z, i / 4))); for (const k of s) { if (!grid.has(k)) grid.set(k, []); grid.get(k).push(e); } }
  const map = { nodes, edges, sdf, half: [WX / 2, WZ / 2] };
  map.edgesNear = (x, z, r) => { const s = new Set(); for (let j = -Math.ceil(r / C); j <= Math.ceil(r / C); j++) for (let i = -Math.ceil(r / C); i <= Math.ceil(r / C); i++) { const l = grid.get(cell(x + i * C, z + j * C)); if (l) for (const e of l) s.add(e); } return [...s]; };
  map.sample = (px, pz) => {
    const u = px + WX / 2 - .5, v = pz + WZ / 2 - .5; if (!(u >= 0 && v >= 0 && u < WX - 1 && v < WZ - 1)) return CAP;
    const i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * WX + i;
    return lerp(lerp(LUT[sdf[k]], LUT[sdf[k + 1]], fx), lerp(LUT[sdf[k + WX]], LUT[sdf[k + WX + 1]], fx), fz);
  };
  map.grad = (px, pz) => { const e = .8, gx = map.sample(px + e, pz) - map.sample(px - e, pz), gz = map.sample(px, pz + e) - map.sample(px, pz - e), l = hyp(gx, gz) || 1; return [gx / l, gz / l]; };
  map.nearestEdge = (px, pz, filter) => {
    let best = null, bd = 1e9, bt = 0;
    const scan = list => { for (const e of list) { if (filter && !filter(e)) continue; const a = nodes[e.a], b = nodes[e.b], ex = b.x - a.x, ez = b.z - a.z, t = clamp(((px - a.x) * ex + (pz - a.z) * ez) / (ex * ex + ez * ez || 1)), d = hyp(px - a.x - ex * t, pz - a.z - ez * t); if (d < bd) { bd = d; best = e; bt = t; } } };
    scan(map.edgesNear(px, pz, 64)); if (!best || bd > 60) scan(edges); return { e: best, t: bt, d: bd };
  };
  // linea di navigazione più vicina che si raggiunge restando in acqua, senza attraversare la terra
  const inAcqua = (ax, az, bx, bz) => { const l = hyp(bx - ax, bz - az); for (let q = 2; q < l; q += 1.5) if (map.sample(lerp(ax, bx, q / l), lerp(az, bz, q / l)) < .6) return false; return true; };
  map.aggancio = (px, pz) => {
    const n = map.nearestEdge(px, pz), punto = (e, t) => [lerp(nodes[e.a].x, nodes[e.b].x, t), lerp(nodes[e.a].z, nodes[e.b].z, t)]; if (n.d < 3 || inAcqua(px, pz, ...punto(n.e, n.t))) return n;
    const l = map.edgesNear(px, pz, 128).map(e => { const a = nodes[e.a], b = nodes[e.b], ex = b.x - a.x, ez = b.z - a.z, t = clamp(((px - a.x) * ex + (pz - a.z) * ez) / (ex * ex + ez * ez || 1)); return { e, t, d: hyp(px - a.x - ex * t, pz - a.z - ez * t) }; }).sort((a, b) => a.d - b.d || a.e.id - b.e.id);
    return l.find(o => inAcqua(px, pz, ...punto(o.e, o.t))) || n;
  };
  // nome del posto: in acqua aperta conta la posizione, nei canali la linea di navigazione più vicina
  const largo = (x, z) => { const g = 1000 + (x + 1856) * .19; if (x < 150 && x > -1950 && z > 560) return z < g ? 'Canale della Giudecca' : 'Laguna'; if (z > 420 && x >= 150 && x < 1050) return z < 850 ? 'Bacino San Marco' : x < 620 ? 'Canale della Grazia' : 'Laguna'; if (z > 420 && x >= 1050 && x < 2150) return 'Canale San Marco'; if (z < 60 && x > 60 && x < 1250 && z > -780 + (x - 60) * .62 - 130) return 'Canale delle Fondamenta Nuove'; return 'Laguna'; };
  map.nameAt = (x, z) => { const n = map.nearestEdge(x, z), e = n.e, open = map.sample(x, z) > 13 || n.d > e.w * .5 + 6; if (e.grand && x < 60 && n.d < 60) return 'Canal Grande'; return open || e.name === 'Canale della Giudecca' || (e.grand && x >= 60 && z > 420) ? largo(x, z) : e.name; };
  // versi senza uscita: chi percorre il canale `e` verso il nodo `n` può solo tornare indietro
  const chiusi = new Set(), chiave = (e, n) => e.id * 2 + (e.b === n ? 1 : 0), larghi = nodes.map(n => n.adj.filter(e => e.w >= 5));
  { const coda = []; const prova = (e, n) => { const k = chiave(e, n); if (!chiusi.has(k) && larghi[n].every(q => q === e || chiusi.has(chiave(q, q.a === n ? q.b : q.a)))) { chiusi.add(k); coda.push([e, n]); } }; for (const e of edges) { prova(e, e.a); prova(e, e.b); } while (coda.length) { const [e, n] = coda.pop(), m = e.a === n ? e.b : e.a; for (const q of larghi[m]) if (q !== e) prova(q, m); } }
  map.chiuso = (e, n) => chiusi.has(chiave(e, n));
  // percorso più breve sull'acqua: i canali stretti contano di più. Con la direzione della prua `dir`, partire all'indietro costa come INVERSIONE metri in più.
  // `strade` prepara la ricerca da un punto e restituisce la funzione che dà il percorso per una tappa: chi confronta molte tappe non ricomincia ogni volta.
  // `oltre` è il nodo che si trova davanti chi arriva alla tappa
  const INVERSIONE = 70, cost = e => e.len * (e.w < 4.7 ? 3 : e.w < 5.5 ? 1.7 : e.w < 7 ? 1.25 : 1), at = (e, t) => ({ x: lerp(nodes[e.a].x, nodes[e.b].x, t), z: lerp(nodes[e.a].z, nodes[e.b].z, t) });
  map.strade = (px, pz, dir) => {
    const s = map.aggancio(px, pz), A = nodes[s.e.a], B = nodes[s.e.b], cos = dir ? ((B.x - A.x) * dir[0] + (B.z - A.z) * dir[1]) / (s.e.len || 1) : 0, from = at(s.e, s.t), k0 = cost(s.e);
    const dist = new Float64Array(nodes.length).fill(1e9), prev = new Int32Array(nodes.length).fill(-1), heap = [], up = i => { while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, down = () => { let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break;[heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } };
    const push = (n, d, p) => { if (d < dist[n]) { dist[n] = d; prev[n] = p; heap.push([d, n]); up(heap.length - 1); } }; push(s.e.a, k0 * s.t + INVERSIONE * Math.max(0, cos), -1); push(s.e.b, k0 * (1 - s.t) + INVERSIONE * Math.max(0, -cos), -1);
    return stop => {
      const ge = stop.edge, k1 = cost(ge), end = { x: stop.x, z: stop.z }, diretto = hyp(px - stop.x, pz - stop.z); if (s.e === ge) return { pts: [{ x: px, z: pz }, end], len: diretto, oltre: stop.t > s.t ? ge.b : ge.a };
      const daA = () => dist[ge.a] + k1 * stop.t, daB = () => dist[ge.b] + k1 * (1 - stop.t);
      while (heap.length && heap[0][0] < Math.min(daA(), daB())) { const [d, n] = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; down(); } if (d > dist[n]) continue; for (const e of nodes[n].adj) if (!dir || e !== s.e) push(e.a === n ? e.b : e.a, d + cost(e), n); }
      if (Math.min(daA(), daB()) >= 1e9) return { pts: [{ x: px, z: pz }, end], len: diretto, oltre: ge.a };
      const bn = daA() <= daB() ? ge.a : ge.b, mid = []; for (let n = bn; n >= 0; n = prev[n]) mid.push({ x: nodes[n].x, z: nodes[n].z }); const pts = [from, ...mid.reverse(), at(ge, stop.t), end]; let len = s.d; for (let i = 1; i < pts.length; i++) len += hyp(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); return { pts, len, oltre: bn === ge.a ? ge.b : ge.a };
    };
  };
  map.route = (px, pz, stop, dir) => map.strade(px, pz, dir)(stop);
  map.stops = net.stops.map(([x, z, qx, qz, nx, nz, e, t, n]) => ({ x, z, qx, qz, nx: nx / 100, nz: nz / 100, edge: edges[e], t: t / 1000, name: net.names[n] }));
  map.bridges = net.bridges.map(([x, z, nx, nz, span, width, n]) => ({ x, z, nx, nz, span, width, a: span / 2 + .15, clear: clamp(2.25 + span * .10, 2.65, 4.3), hw: width / 2 + .3, name: n < 0 ? '' : net.names[n] }));
  map.liberta = net.liberta;
  map.pontili = net.pontili.map(([x, z, d, len, wid, n]) => ({ x, z, a: d * Math.PI / 180, len, wid, name: net.names[n] }));
  return map;
}
