// Piccole sorprese nascoste. Chi legge questo file si rovina il gusto di trovarle.
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { clamp, damp } from './util.js';

const LUOGHI = { sospiri: [379.7, 349, 17], libreria: [489, -99, 30], squero: [-793.9, 761.6, 34], campanile: [237.8, 351.6, 170] };
const SU = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'].join();

const delfino = () => {
  const G = new Geo(), rows = []; for (let i = 0; i <= 18; i++) { const t = i / 18, r = .34 * Math.pow(Math.sin(Math.PI * Math.min(1, .06 + t * .94)), .8) * (t < .5 ? 1 - .72 * Math.pow(1 - t * 2, 1.6) : 1), z = -1.25 + t * 2.4, y = .10 * Math.sin(t * 3); rows.push(Array.from({ length: 13 }, (_, k) => { const a = k / 12 * Math.PI * 2; return [Math.cos(a) * r * .86, y + Math.sin(a) * r, z]; })); }
  G.grid(rows, '#4d6068', -.9, true); G.sph(.24, 0, -.10, .25, '#a9b6b8', -.6, .9, .8, 2.6).cap(.075, .26, 0, .02, 1.22, '#4d6068', -.9, Math.PI / 2).sph(.026, .2, .1, .92, '#0c0f10', -1.5).sph(.026, -.2, .1, .92, '#0c0f10', -1.5);
  G.add(new THREE.ConeGeometry(.17, .42, 8), '#41525a', -.8, G.at(0, .48, -.12, -.6, 0, 0, .22, 1, 1.2)); for (const s of [-1, 1]) { G.add(new THREE.ConeGeometry(.12, .46, 8), '#41525a', -.8, G.at(s * .36, -.2, .42, 0, s * .6, -s * 2.1, .25, 1, 1)); G.add(new THREE.ConeGeometry(.17, .52, 8), '#41525a', -.8, G.at(s * .2, 0, -1.27, 0, s * .5, -s * 1.5, .2, 1, 1)); } return G.build();
};

export function createSegreti({ $, G, P, waves, scene, mat, snd, dice, schizzo, quieto }) {
  const g = { brillo: 0 }, visto = {}, fermo = {}; let mira = 0, tasti = [], lettere = '', bacino = 0, pausa = 0, salto = null, pesce = null, timer = 0;
  const cartello = t => { const c = $('segreto'); c.textContent = t; c.hidden = false; c.classList.remove('show'); void c.offsetWidth; c.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => { c.hidden = true; }, 4200); };
  const gondola = () => { P.vesti(!P.truccata); cartello(P.truccata || P.tipo === 'gondola' ? 'Gondola truccata: 40 cavalli e un remo' : `Si torna alla barca di prima: ${P.F.nome}`); snd.play('done'); };
  const PAROLE = {
    ACQUAALTA() { mira = 1.02; snd.play('sirena'); cartello('Acqua alta: stivali ai piedi'); }, MOSE() { cartello(mira ? 'MOSE alzato: l’acqua si ritira' : 'MOSE alzato: ma l’acqua era già bassa'); mira = 0; snd.play('horn'); },
    SPRITZ() { g.brillo = 25; snd.play('style', 1); cartello('Uno spritz di troppo'); }, GONDOLA: gondola,
  };
  g.parola = t => { const f = PAROLE[String(t).toUpperCase().replace(/[^A-Z]/g, '')]; if (f) { snd.start(); f(); } return !!f; };
  g.tasto = e => { if (e.repeat || e.ctrlKey || e.metaKey) return; tasti = [...tasti, e.code].slice(-10); if (tasti.join() === SU) { tasti = []; snd.start(); gondola(); } if (/^[a-z]$/i.test(e.key)) { lettere = (lettere + e.key.toUpperCase()).slice(-9); for (const p of ['ACQUAALTA', 'MOSE', 'SPRITZ']) if (lettere.endsWith(p)) { lettere = ''; g.parola(p); } } };
  g.gara = () => { mira = waves.marea = 0; g.brillo = 0; if (salto) { salto = null; pesce.visible = false; } };
  g.tromba = () => { const [x, z, r] = LUOGHI.campanile; if (Math.hypot(P.x - x, P.z - z) < r && !visto.campane) { visto.campane = 40; setTimeout(() => { snd.play('bell', 4); cartello('La Marangona risponde'); }, 900); } };
  // vero una volta sola, dopo essere rimasti quasi fermi vicino al luogo per il tempo indicato
  const sosta = (k, dt, s) => { const [x, z, r] = LUOGHI[k], d = Math.hypot(P.x - x, P.z - z); if (d > r * 3) visto[k] = 0; fermo[k] = d < r && P.speed < 3 ? (fermo[k] || 0) + dt : 0; if (fermo[k] < s || visto[k]) return false; visto[k] = 1e9; return true; };
  const cuori = () => { if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; for (let i = 0; i < 14; i++) { const c = document.createElement('i'); c.className = 'cuore'; c.style.left = 12 + Math.random() * 76 + '%'; c.style.animationDelay = Math.random() * 1.6 + 's'; c.style.scale = .7 + Math.random() * 1.1; document.body.append(c); setTimeout(() => c.remove(), 5200); } };
  g.tick = (dt, luogo) => {
    if (Math.abs(waves.marea - mira) > 1e-3) waves.marea = damp(waves.marea, mira, .5, dt); if (quieto()) return; if (visto.campane) visto.campane = Math.max(0, visto.campane - dt); g.brillo = Math.max(0, g.brillo - dt);
    if (sosta('sospiri', dt, 1.2)) { cuori(); snd.play('bell', 1); cartello('Un bacio qui sotto dura per sempre'); } if (sosta('libreria', dt, 1)) { dice(LUOGHI.libreria[0], LUOGHI.libreria[1], 'Miao!'); snd.play('miao'); } if (sosta('squero', dt, 1.5)) gondola();
    pausa -= dt; bacino = luogo === 'Bacino San Marco' && P.speed > 6 ? bacino + dt : 0; if (bacino > 5 && pausa <= 0 && !salto) { pausa = 75; if (!pesce) { pesce = new THREE.Mesh(delfino(), mat); pesce.rotation.order = 'YXZ'; scene.add(pesce); } salto = { n: 0, u: -.4, lato: 1 }; cartello('Un delfino in bacino!'); }
    if (salto) {
      if (salto.u < 0 && salto.u + dt >= 0) { const a = P.a, s = Math.sin(a), c = Math.cos(a), f = 9 + P.speed * .5; Object.assign(salto, { x: P.x + s * f - c * 5 * salto.lato, z: P.z + c * f + s * 5 * salto.lato, a, v: Math.max(7, P.speed) }); schizzo(salto.x, salto.z, .8); snd.play('delfino'); } salto.u += dt; const T = 1.25, u = salto.u / T;
      pesce.visible = salto.u >= 0 && u < 1; if (pesce.visible) { const d = salto.v * salto.u; pesce.position.set(salto.x + Math.sin(salto.a) * d, waves.marea - 1 + Math.sin(u * Math.PI) * 2.7, salto.z + Math.cos(salto.a) * d); pesce.rotation.set(-Math.cos(u * Math.PI) * .95, salto.a, 0); } else if (u >= 1) { schizzo(salto.x + Math.sin(salto.a) * salto.v * T, salto.z + Math.cos(salto.a) * salto.v * T, 1.2); salto = ++salto.n < 4 ? { ...salto, u: -.55, lato: -salto.lato } : null; }
    }
  };
  g.sbanda = t => clamp(g.brillo / 3) * Math.sin(t * 1.15); g.salto = () => salto; g.mira = () => mira; g.LUOGHI = LUOGHI; return g;
}
