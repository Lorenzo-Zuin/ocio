// Regole delle gare, usate sia dal gioco sia dal server.
export const MAX = 4, OPZIONI = { vince: ['arrivo', 'punti'], consegne: [1, 3, 5], urti: [true, false], congegni: [true, false] };
// congegno di ogni barca e secondi di ricarica; PRIMO sono i secondi dal via prima dei quali nessuno può usarlo
export const CONGEGNI = { barchino: ['onda', 15], taxi: ['fumo', 16], topo: ['rete', 13], gondola: ['olio', 13], pompiera: ['getto', 15], moto: ['siluro', 17] }, BARCHE = Object.keys(CONGEGNI), PRIMO = 8;
// punti a chi colpisce un avversario, nelle gare a punti
export const COLPO = 50;
// chi consegna prima prende un premio più alto; tutto si riduce con lo stato della merce
const PREMI = [400, 250, 100, 0], CONSEGNA = 1000;
export const premio = (integro, posto) => Math.round((CONSEGNA + (PREMI[posto] ?? 0)) * integro);
export const malus = q => Math.min(120, Math.max(20, Math.round((Number(q) || 0) * 9)));
// ordine di arrivo: chi ha finito per tempo, poi chi è più avanti; `resta` sono i metri alla prossima tappa
export const ordina = (giocatori, vince, resta) => { const m = p => resta.get(p.id) ?? 1e6, corsa = (a, b) => (a.fine ?? 1e12) - (b.fine ?? 1e12) || b.passo - a.passo || m(a) - m(b); return giocatori.slice().sort((a, b) => (vince === 'punti' ? b.punti - a.punti : 0) || corsa(a, b)); };
export const pulisci = n => String(n ?? '').normalize('NFC').replace(/[‘’`´]/g, "'").replace(/[^\p{L}\p{N} .'_-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim() || 'Barcaiolo';
