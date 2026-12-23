// Funzioni di base condivise.
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
// a differenza di Math.hypot dà lo stesso risultato in tutti i browser: serve al percorso comune delle gare
export const hyp = (x, z) => Math.sqrt(x * x + z * z);
export const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));

export function rng(seed) {
  let s = seed >>> 0;
  const f = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.pick = a => a[Math.floor(f() * a.length)];
  f.chance = p => f() < p;
  f.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return f;
}

// Poligoni convessi: [{x, z, tag}], dove tag descrive il lato che parte dal vertice.
// Tiene la parte con nx*x + nz*z <= d; il lato nuovo riceve newTag.
export function clipPoly(P, nx, nz, d, newTag) {
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    const da = nx * a.x + nz * a.z - d, db = nx * b.x + nz * b.z - d;
    if (da <= 0) out.push(a);
    if ((da <= 0) !== (db <= 0)) {
      const t = da / (da - db);
      out.push({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), tag: da <= 0 ? newTag : a.tag });
    }
  }
  // elimina i vertici doppi
  return out.filter((p, i) => { const q = out[(i + 1) % out.length]; return Math.hypot(p.x - q.x, p.z - q.z) > 0.02; });
}
export function polyArea(P) { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a.x * b.z - b.x * a.z; } return Math.abs(s) / 2; }
export function centroid(P) { let x = 0, z = 0; for (const p of P) { x += p.x; z += p.z; } return { x: x / P.length, z: z / P.length }; }
// Sposta ogni lato verso l'esterno di d.
export function expandPoly(P, d) {
  const n = P.length, L = P.map((a, i) => { const b = P[(i + 1) % n], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l; return { nx, nz, c: nx * a.x + nz * a.z + d }; });
  return P.map((p, i) => {
    const a = L[(i + n - 1) % n], b = L[i], det = a.nx * b.nz - b.nx * a.nz;
    if (Math.abs(det) < .15) return { x: p.x + b.nx * d, z: p.z + b.nz * d, tag: p.tag };
    return { x: (a.c * b.nz - b.c * a.nz) / det, z: (a.nx * b.c - b.nx * a.c) / det, tag: p.tag };
  });
}
