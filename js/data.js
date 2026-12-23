// Lettura dei file di dati: pianta reale, rete dei canali, modelli fatti in Blender.
import * as THREE from './three.js';
export const WX = 5632, WZ = 3520, CAP = 40;

export async function getJSON(path, onBytes) {
  const r = await fetch(path); if (!r.ok) throw new Error(`file ${path} non trovato`); if (!onBytes || !r.body) return r.json();
  const rd = r.body.getReader(), parts = []; let n = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(n); }
  return JSON.parse(await new Blob(parts).text());
}
export const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a; };

// Campo di distanza: un valore per metro, letto a strisce per non tenere in memoria l'immagine intera.
export async function getSdf(path) {
  const r = await fetch(path); if (!r.ok) throw new Error(`file ${path} non trovato`); const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const out = new Uint8Array(WX * WZ), h = 220, cv = document.createElement('canvas'); cv.width = WX; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true });
  for (let y = 0; y < WZ; y += h) { g.drawImage(bmp, 0, -y); const d = g.getImageData(0, 0, WX, h).data; for (let i = 0, o = y * WX, n = Math.min(h, WZ - y) * WX; i < n; i++) out[o + i] = d[i * 4]; }
  bmp.close(); return out;
}

const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); });
export function decodeModel(m) {
  const pos = new Uint16Array(bytes(m.pos).buffer), nor = new Int8Array(bytes(m.nor).buffer), col = bytes(m.col), ib = bytes(m.idx).buffer, n = m.v, p = new Float32Array(n * 3), c = new Float32Array(n * 3), e = new Float32Array(n), s = m.hi.map((h, k) => (h - m.lo[k]) / 65535);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { p[i * 3 + k] = m.lo[k] + pos[i * 3 + k] * s[k]; c[i * 3 + k] = LIN[col[i * 4 + k]]; } const q = col[i * 4 + 3]; e[i] = q === 0 ? 0 : q <= 120 ? q / 24 : -(q - 120) / 50; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aE', new THREE.BufferAttribute(e, 1));
  g.setIndex(new THREE.BufferAttribute(m.wide ? new Uint32Array(ib) : new Uint16Array(ib), 1)); g.computeBoundingSphere(); return g;
}
const cache = new Map();
export const model = name => { if (!cache.has(name)) cache.set(name, getJSON(`data/m/${name}.json`).then(decodeModel)); return cache.get(name); };
export const tryModel = name => model(name).catch(() => null);
