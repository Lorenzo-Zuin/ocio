// Pianta reale di Venezia: distanza dall'acqua, rete dei canali, approdi e ponti (dati OpenStreetMap).
import { clamp, lerp } from './util.js';
import { WX, WZ, CAP } from './data.js';

const LUT = Float32Array.from({ length: 256 }, (_, v) => v <= 200 ? -3 + v * .05 : Math.min(CAP, 7 + (v - 200) * .6));
export function createMap(sdf, net) {
  const nodes = net.nodes.map(([x, z], id) => ({ id, x, z, adj: [] }));
  const edges = net.edges.map(([a, b, n, w, f], id) => { const e = { id, a, b, name: net.names[n], w: w / 10, grand: f === 1, open: f === 2, len: Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z) }; nodes[a].adj.push(e); nodes[b].adj.push(e); return e; });
  const C = 64, GX = Math.ceil(WX / C), grid = new Map(), cell = (x, z) => Math.floor((x + WX / 2) / C) + GX * Math.floor((z + WZ / 2) / C);
  for (const e of edges) { const a = nodes[e.a], b = nodes[e.b], s = new Set(); for (let i = 0; i <= 4; i++) s.add(cell(lerp(a.x, b.x, i / 4), lerp(a.z, b.z, i / 4))); for (const k of s) { if (!grid.has(k)) grid.set(k, []); grid.get(k).push(e); } }
  const map = { nodes, edges, sdf, half: [WX / 2, WZ / 2] };
  map.edgesNear = (x, z, r) => { const s = new Set(); for (let j = -Math.ceil(r / C); j <= Math.ceil(r / C); j++) for (let i = -Math.ceil(r / C); i <= Math.ceil(r / C); i++) { const l = grid.get(cell(x + i * C, z + j * C)); if (l) for (const e of l) s.add(e); } return [...s]; };
  map.sample = (px, pz) => {
    const u = px + WX / 2 - .5, v = pz + WZ / 2 - .5; if (!(u >= 0 && v >= 0 && u < WX - 1 && v < WZ - 1)) return CAP;
    const i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * WX + i;
    return lerp(lerp(LUT[sdf[k]], LUT[sdf[k + 1]], fx), lerp(LUT[sdf[k + WX]], LUT[sdf[k + WX + 1]], fx), fz);
  };
  map.grad = (px, pz) => { const e = .8, gx = map.sample(px + e, pz) - map.sample(px - e, pz), gz = map.sample(px, pz + e) - map.sample(px, pz - e), l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; };
  map.nearestEdge = (px, pz, filter) => {
    let best = null, bd = 1e9, bt = 0;
    const scan = list => { for (const e of list) { if (filter && !filter(e)) continue; const a = nodes[e.a], b = nodes[e.b], ex = b.x - a.x, ez = b.z - a.z, t = clamp(((px - a.x) * ex + (pz - a.z) * ez) / (ex * ex + ez * ez || 1)), d = Math.hypot(px - a.x - ex * t, pz - a.z - ez * t); if (d < bd) { bd = d; best = e; bt = t; } } };
    scan(map.edgesNear(px, pz, 64)); if (!best || bd > 60) scan(edges); return { e: best, t: bt, d: bd };
  };
  // nome del posto: in acqua aperta conta la posizione, nei canali la linea di navigazione più vicina
  const largo = (x, z) => { const g = 1000 + (x + 1856) * .19; if (x < 150 && x > -1950 && z > 560) return z < g ? 'Canale della Giudecca' : 'Laguna'; if (z > 420 && x >= 150 && x < 1050) return z < 850 ? 'Bacino San Marco' : x < 620 ? 'Canale della Grazia' : 'Laguna'; if (z > 420 && x >= 1050 && x < 2150) return 'Canale San Marco'; if (z < 60 && x > 60 && x < 1250 && z > -780 + (x - 60) * .62 - 130) return 'Canale delle Fondamenta Nuove'; return 'Laguna'; };
  map.nameAt = (x, z) => { const n = map.nearestEdge(x, z), e = n.e, open = map.sample(x, z) > 13 || n.d > e.w * .5 + 6; if (e.grand && x < 60 && n.d < 60) return 'Canal Grande'; return open || e.name === 'Canale della Giudecca' || (e.grand && x >= 60 && z > 420) ? largo(x, z) : e.name; };
  // percorso più breve sull'acqua: i canali stretti contano di più
  const cost = e => e.len * (e.w < 4.7 ? 3 : e.w < 5.5 ? 1.7 : e.w < 7 ? 1.25 : 1), dist = new Float64Array(nodes.length), prev = new Int32Array(nodes.length);
  map.route = (px, pz, stop) => {
    const s = map.nearestEdge(px, pz), ge = stop.edge, at = (e, t) => ({ x: lerp(nodes[e.a].x, nodes[e.b].x, t), z: lerp(nodes[e.a].z, nodes[e.b].z, t) }), from = at(s.e, s.t), to = at(ge, stop.t), end = { x: stop.x, z: stop.z };
    if (s.e === ge) return { pts: [{ x: px, z: pz }, end], len: Math.hypot(px - stop.x, pz - stop.z) };
    dist.fill(1e9); prev.fill(-1); const heap = [], up = i => { while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, down = () => { let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break;[heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } };
    const push = (n, d, p) => { if (d < dist[n]) { dist[n] = d; prev[n] = p; heap.push([d, n]); up(heap.length - 1); } }, k0 = cost(s.e), k1 = cost(ge); push(s.e.a, k0 * s.t, -1); push(s.e.b, k0 * (1 - s.t), -1); let best = 1e9, bn = -1;
    while (heap.length) { const [d, n] = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; down(); } if (d > dist[n]) continue; if (d > best) break; if (n === ge.a && d + k1 * stop.t < best) { best = d + k1 * stop.t; bn = n; } if (n === ge.b && d + k1 * (1 - stop.t) < best) { best = d + k1 * (1 - stop.t); bn = n; } for (const e of nodes[n].adj) push(e.a === n ? e.b : e.a, d + cost(e), n); }
    if (bn < 0) return { pts: [{ x: px, z: pz }, end], len: Math.hypot(px - stop.x, pz - stop.z) };
    const mid = []; for (let n = bn; n >= 0; n = prev[n]) mid.unshift({ x: nodes[n].x, z: nodes[n].z }); const pts = [from, ...mid, to, end]; let len = s.d; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); return { pts, len };
  };
  map.stops = net.stops.map(([x, z, qx, qz, nx, nz, e, t, n]) => ({ x, z, qx, qz, nx: nx / 100, nz: nz / 100, edge: edges[e], t: t / 1000, name: net.names[n] }));
  map.bridges = net.bridges.map(([x, z, nx, nz, span, width, n]) => ({ x, z, nx, nz, span, width, a: span / 2 + .15, clear: clamp(2.25 + span * .10, 2.65, 4.3), hw: width / 2 + .3, name: n < 0 ? '' : net.names[n] }));
  map.liberta = net.liberta;
  map.pontili = net.pontili.map(([x, z, d, len, wid, n]) => ({ x, z, a: d * Math.PI / 180, len, wid, name: net.names[n] }));
  return map;
}
