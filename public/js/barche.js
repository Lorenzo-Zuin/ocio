// Le barche fra cui scegliere: misure, comportamento in acqua e testi. Il congegno di ognuna è in regole.js.
// len, beam: scafo in metri; shape: cerchi [avanti, raggio] usati per gli urti, più corti dello scafo perché le barche lunghe possano girarsi nei rii; poppa: distanza dell'elica dal centro
// spinta e attrito danno accelerazione e velocità massima; presa e deriva la tenuta di lato, in curva e in derapata
// massa e inerzia contano negli urti e contro i congegni; stiva è quanto soffre il carico, 1 come sul barchino
import { BARCHE, CONGEGNI } from './regole.js';

const D = {
  barchino: { nome: 'Barchino', motto: 'Leggero e svelto, va bene dappertutto.', voti: [3, 4, 4, 3], len: 5.6, beam: 2, immersa: .34, pesca: 0, poppa: 3.1, shape: [[2.0, .55], [1.0, .85], [-.4, .98], [-1.8, .95]], spinta: 11, attrito: .029, turbo: 1.75, consumo: .30, presa: 2.9, deriva: .62, timone: 1.62, massa: 1, inerzia: 3.4, stiva: 1, plana: 1, faro: [0, .95, 2.3], vista: [7.4, 2.75], giro: 10.4, carico: [0, 0, 0, 1], interno: [2.5, .8, 0], tono: 1 },
  taxi: { nome: 'Taxi', motto: 'Mogano e cromature: il più veloce nei canali larghi, ma gira largo.', voti: [5, 2, 2, 4], len: 7.8, beam: 2, immersa: .34, pesca: 0, poppa: 4.1, scala: [.88, .88, .88], striscia: .13, shape: [[2.6, .42], [1.6, .8], [.1, .96], [-1.2, .96], [-2.1, .9]], spinta: 9.8, attrito: .0195, turbo: 1.75, consumo: .30, presa: 2.7, deriva: .7, timone: 1.38, massa: 1.7, inerzia: 4.6, stiva: .8, plana: .75, faro: [0, 1.15, 3.3], vista: [9.4, 3.9], giro: 12.6, carico: [0, .44, -1.62, .9], interno: [3.6, .86, 0], tono: .8 },
  topo: { nome: 'Topo', motto: 'Barca da lavoro: pesante e lenta, ma il carico arriva intero.', voti: [2, 3, 2, 5], len: 8, beam: 2.4, immersa: .32, pesca: 0, poppa: 4.2, scala: [.86, .86, .86], striscia: .16, shape: [[2.6, .6], [1.4, 1], [0, 1.12], [-1.2, 1.12], [-2, 1.05]], spinta: 11.6, attrito: .034, turbo: 1.75, consumo: .24, presa: 3.1, deriva: .8, timone: 1.52, massa: 2.8, inerzia: 5, stiva: .35, plana: .4, faro: [0, 1.4, 3.2], vista: [9.8, 4], giro: 12.8, carico: [0, .5, 1.3, 1], interno: [3.6, 1, 0], tono: .62 },
  gondola: { nome: 'Gondola truccata', motto: 'Lunga, stretta e con un motore che non dovrebbe avere: ama la derapata.', voti: [3, 3, 3, 2], len: 8.2, beam: 1.4, immersa: .22, pesca: 0, poppa: 4, scala: [1, 1, .78], striscia: .10, remo: .62, motore: [0, .5, -3.5], shape: [[2.7, .3], [1.7, .55], [.4, .7], [-1.1, .68], [-2.5, .5]], spinta: 11, attrito: .029, turbo: 1.75, consumo: .22, presa: 2.2, deriva: .45, timone: 1.55, massa: .9, inerzia: 4.4, stiva: 1.25, plana: .45, faro: [0, 1, 2.4], vista: [9, 3.3], giro: 12, carico: [0, .1, 1.35, .72], interno: [3.6, .56, 1], tono: 1.15 },
  pompiera: { nome: 'Pompiera', motto: 'Robusta e potente, con il cannone ad acqua a prua.', voti: [3, 3, 3, 4], len: 7.2, beam: 2.1, immersa: .34, pesca: 0, poppa: 3.8, scala: [.94, .94, .94], striscia: .13, shape: [[2.4, .5], [1.4, .88], [.1, 1.02], [-1.2, 1.02], [-2.1, .95]], spinta: 11.4, attrito: .031, turbo: 1.75, consumo: .28, presa: 3, deriva: .66, timone: 1.5, massa: 1.9, inerzia: 4.2, stiva: .7, plana: .8, faro: [0, 1.3, 3], vista: [9, 4.1], giro: 12, carico: [0, 0, -.35, .95], interno: [3.3, .92, 0], tono: .72, bocca: [1.62, 2.75] },
  moto: { nome: 'Moto d’acqua', motto: 'A Venezia è vietata. Scatta e gira come niente, ma il carico balla.', voti: [3, 5, 5, 1], len: 3.2, beam: 1.2, immersa: .26, pesca: -.02, poppa: 1.7, scala: [1, 1, 1], striscia: .08, shape: [[1.15, .36], [.4, .56], [-.9, .56]], spinta: 13.4, attrito: .040, turbo: 1.5, consumo: .36, presa: 2.7, deriva: .5, timone: 2.05, massa: .5, inerzia: 1.4, stiva: 1.9, plana: 1.2, faro: [0, .7, 1.6], vista: [6.2, 2.5], giro: 7.6, carico: [0, .38, -.62, .5], interno: [1.4, .4, 0], tono: 1.55 },
};
export const FLOTTA = Object.fromEntries(BARCHE.map(id => { const b = D[id]; return [id, { id, ...b, raggio: Math.max(...b.shape.map(c => c[1])), congegno: CONGEGNI[id][0], ricarica: CONGEGNI[id][1] }]; }));

// nome e spiegazione dei congegni
export const NOMI = {
  onda: ['Onda d’urto', 'La cassa al massimo: respinge chi sta intorno.', 'Cassa'], fumo: ['Cortina fumogena', 'Una scia di fumo: chi segue non vede più niente.', 'Fumo'], rete: ['Rete in acqua', 'Resta a galla dietro la barca e blocca l’elica di chi ci passa.', 'Rete'],
  olio: ['Macchia d’olio', 'Chi ci passa sopra perde la presa e sbanda.', 'Olio'], getto: ['Getto d’acqua', 'Spinge via e acceca chi sta davanti alla prua.', 'Getto'], siluro: ['Siluro', 'Segue l’avversario più vicino davanti alla prua.', 'Siluro'],
};
const VOTI = ['Velocità', 'Scatto', 'Manovra', 'Stiva'];

// Scelta della barca: la stessa nella schermata iniziale e nella stanza della gara
export function createScelta({ $, store, cambia }) {
  let id = BARCHE.includes(store.get('laguna.barca')) ? store.get('laguna.barca') : 'barchino'; const el = (t, x) => { const e = document.createElement(t); if (x !== undefined) e.textContent = x; return e; };
  const righe = VOTI.map(v => { const r = el('div'), d = el('dd'), i = el('i'); d.append(i); r.append(el('dt', v), d); $('fVoti').append(r); return [r, i, v]; });
  const mostra = () => { const b = FLOTTA[id], [nome, testo] = NOMI[b.congegno]; $('fNome').textContent = $('sBarca').textContent = b.nome; $('fMotto').textContent = b.motto; righe.forEach(([r, i, v], k) => { i.style.width = b.voti[k] * 20 + '%'; r.setAttribute('aria-label', `${v}: ${b.voti[k]} su 5`); }); $('fCong').textContent = $('sCong').textContent = nome; $('fTesto').textContent = testo; $('fConta').textContent = `${BARCHE.indexOf(id) + 1} di ${BARCHE.length}`; };
  const g = { get id() { return id; }, scegli(t) { if (!BARCHE.includes(t)) return; id = t; store.set('laguna.barca', t); mostra(); cambia(t); }, passo(n) { g.scegli(BARCHE[(BARCHE.indexOf(id) + n + BARCHE.length) % BARCHE.length]); } };
  for (const [b, n] of [['fPrec', -1], ['fSucc', 1], ['sPrec', -1], ['sSucc', 1]]) $(b).onclick = () => g.passo(n); mostra(); return g;
}
