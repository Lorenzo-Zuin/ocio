// Stanza di gara: posti, opzioni, partenza comune, tappe e punteggi. Le posizioni delle barche passano senza essere salvate.
import { DurableObject } from 'cloudflare:workers';
import { MAX, OPZIONI, BARCHE, CONGEGNI, PRIMO, COLPO, ordina, premio, malus, minimo, pulisci } from '../public/js/regole.js';
import { volgare } from './nomi.mjs';

const ASSENZA = 25_000, VUOTA = 3 * 60_000, MAI_USATA = 10 * 60_000, GRIGLIA = 20_000, CONTO = 4_000, ULTIMI = { arrivo: 60_000, punti: 90_000 }, DURATA = 15 * 60_000, SCRITTA = 2048, CONTROLLO = 6 * 3_600_000, ANONIME = 8;
const TOKEN = /^[0-9a-f-]{36}$/;

export class Stanza extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.s = null; this.resta = new Map(); this.ritmo = new Map(); this.lanci = new Map(); this.traffico = new WeakMap();
    ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get('stanza')) ?? null; await this.appello(); });
  }

  async crea(codice) {
    if (this.s) return false;
    this.s = { codice, fase: 'attesa', capo: '', seq: 0, gara: 0, opz: { vince: 'arrivo', consegne: 3, urti: true, congegni: true }, giocatori: [], seme: 0, griglia: null, partenza: null, scade: null, vuota: Date.now() + MAI_USATA - VUOTA, avviso: '' };
    await this.salva(); return true;
  }

  async fetch() {
    const { 0: client, 1: server } = new WebSocketPair(); this.ctx.acceptWebSocket(server); if (!this.s) this.rifiuta(server, 'assente', 4404); else this.sfoltisci(server);
    return new Response(null, { status: 101, webSocket: client });
  }
  // chi si collega senza entrare in stanza non può accumulare connessioni: restano solo le ultime arrivate
  sfoltisci(ultima) {
    ultima.serializeAttachment({ da: Date.now() }); const da = w => w.deserializeAttachment()?.da ?? 0, anonime = this.ctx.getWebSockets().filter(w => !this.id(w)).sort((a, b) => da(a) - da(b));
    for (const w of anonime.slice(0, -ANONIME)) try { w.close(1013, 'mai entrata'); } catch { /* già in chiusura */ }
  }

  async webSocketMessage(ws, testo) {
    const s = this.s; if (!s) return this.rifiuta(ws, 'assente', 4404);
    if (typeof testo !== 'string' || testo.length > SCRITTA) return ws.close(1009, 'troppo lungo'); if (this.raffica(ws)) return ws.close(1008, 'troppi messaggi');
    let m; try { m = JSON.parse(testo); } catch { return ws.close(1007, 'non leggibile'); } if (!m || typeof m !== 'object') return ws.close(1007, 'non leggibile');
    if (m.t === 'ping') return this.manda(ws, { t: 'pong', c: +m.c || 0, ora: Date.now() });
    if (m.t === 'entra') return this.entra(ws, m);
    const io = s.giocatori.find(p => p.id === this.id(ws)); if (!io) return;
    switch (m.t) {
      case 'p': return this.posizione(ws, io, m.d);
      case 'opzioni': { if (s.fase !== 'attesa' || io.id !== s.capo) return; for (const k in OPZIONI) if (OPZIONI[k].includes(m[k])) s.opz[k] = m[k]; s.avviso = ''; return this.avvisa(); }
      case 'barca': if (s.fase !== 'attesa' || !BARCHE.includes(m.b) || io.barca === m.b) return; io.barca = m.b; return this.avvisa([], Date.now() - this.salvata > 5000);
      case 'via': return this.via(io);
      case 'pronto': { if (s.fase !== 'griglia' && s.fase !== 'gara') return; io.pronto = true; io.impronta = String(m.h).slice(0, 16); io.tratti = this.tratti(m.d); if (s.fase === 'griglia') this.forseParte(); return this.avvisa(); }
      case 'tappa': return this.tappa(io, m);
      case 'urto': return this.urto(io, m);
      case 'congegno': return this.congegno(ws, io, m);
      case 'colpito': return this.colpito(io, m);
      case 'ancora': if (s.fase === 'fine' && io.id === s.capo) { this.inAttesa(); return this.avvisa(); } return;
      case 'esci': ws.serializeAttachment(null); ws.close(1000, 'ciao'); return this.lascia(io, true);
    }
  }
  async webSocketClose(ws) { await this.caduta(ws); try { ws.close(1000, 'chiusa'); } catch { /* già chiusa */ } }
  async webSocketError(ws) { await this.caduta(ws); }

  // ---- posti ----
  async entra(ws, m) {
    const s = this.s; if (!TOKEN.test(String(m.chi))) return ws.close(1008, 'identificativo');
    let io = s.giocatori.find(p => p.chi === m.chi);
    if (io) { for (const w of this.ctx.getWebSockets()) if (w !== ws && this.id(w) === io.id) { w.serializeAttachment(null); this.rifiuta(w, 'doppia', 4001); } io.assente = null; io.uscito = false; }
    else {
      if (s.fase !== 'attesa') return this.rifiuta(ws, 'in gara', 4409); if (s.giocatori.length >= MAX) return this.rifiuta(ws, 'piena', 4403);
      const pulito = pulisci(m.nome), base = volgare(pulito) ? 'Barcaiolo' : pulito; let nome = base; for (let n = 2; s.giocatori.some(p => p.nome === nome); n++) nome = `${base} ${n}`;
      io = { id: `g${++s.seq}`, chi: m.chi, nome, colore: [0, 1, 2, 3].find(c => s.giocatori.every(p => p.colore !== c)), barca: BARCHE.includes(m.barca) ? m.barca : BARCHE[0], assente: null, uscito: false, pronto: false, impronta: '', corsia: 0, passo: 0, punti: 0, fine: null, vinte: 0, urti: 0 }; s.giocatori.push(io);
    }
    ws.serializeAttachment({ id: io.id }); s.vuota = null; if (!s.giocatori.some(p => p.id === s.capo && p.assente === null)) s.capo = io.id; return this.avvisa();
  }
  async caduta(ws) { const s = this.s, id = this.id(ws), io = s?.giocatori.find(p => p.id === id); ws.serializeAttachment(null); if (io && !this.ctx.getWebSockets().some(w => w !== ws && this.id(w) === id)) await this.lascia(io, false); }
  async lascia(io, uscito) {
    const s = this.s; io.assente = Date.now(); io.uscito = uscito; if (uscito && s.fase === 'attesa') s.giocatori = s.giocatori.filter(p => p !== io);
    if (s.capo === io.id) s.capo = this.presenti()[0]?.id ?? s.capo; if (!this.presenti().length) s.vuota = Date.now();
    if (s.fase === 'griglia') this.forseParte(); else if (s.fase === 'gara') this.forseFinisce(); return this.avvisa();
  }
  presenti() { return this.s.giocatori.filter(p => p.assente === null); }
  // una connessione può cadere senza avviso, per esempio dopo un riavvio: chi non ne ha più una risulta assente, così la stanza vuota si cancella
  async appello() { const s = this.s; if (!s) return; const qui = new Set(this.ctx.getWebSockets().map(w => this.id(w))); for (const p of s.giocatori) if (p.assente === null && !qui.has(p.id)) await this.lascia(p, false); }

  // ---- gara ----
  via(io) {
    const s = this.s; if (s.fase !== 'attesa' || io.id !== s.capo || this.presenti().length < 2) return; s.giocatori = this.presenti(); s.gara++; s.avviso = '';
    s.giocatori.forEach((p, i, l) => Object.assign(p, { pronto: false, impronta: '', tratti: null, corsia: (i + s.gara) % l.length, passo: 0, punti: 0, fine: null, urti: 0 }));
    Object.assign(s, { fase: 'griglia', seme: crypto.getRandomValues(new Uint32Array(1))[0], griglia: Date.now() + GRIGLIA, partenza: null, scade: null, tratti: null }); this.resta.clear(); this.lanci.clear(); return this.avvisa();
  }
  // metri in linea d'aria di ogni tratto, uno per tappa; null se mancano o non sono validi
  tratti(d) { return Array.isArray(d) && d.length === this.s.opz.consegne * 2 && d.every(v => Number.isInteger(v) && v >= 0 && v < 1e5) ? d : null; }
  // si parte quando tutti hanno calcolato lo stesso percorso; l'impronta o i tratti diversi indicano una pagina non aggiornata
  forseParte(subito = false) {
    const s = this.s, qui = this.presenti(), pronti = qui.filter(p => p.pronto); if (!pronti.length || (pronti.length < qui.length && !subito)) return;
    const { impronta, tratti } = pronti[0]; if (!tratti || pronti.some(p => p.impronta !== impronta || String(p.tratti) !== String(tratti))) { this.inAttesa(); s.avviso = 'percorso'; return; }
    Object.assign(s, { fase: 'gara', tratti, griglia: null, partenza: Date.now() + CONTO, scade: Date.now() + CONTO + DURATA });
  }
  // il server non conosce il percorso, ma rifiuta una tappa dichiarata prima del tempo minimo. Si conta dal via: chi rimanda più tappe insieme dopo una caduta non è penalizzato
  tappa(io, m) {
    const s = this.s, n = m.n, ora = Date.now(); if (s.fase !== 'gara' || ora < s.partenza || io.fine !== null || n !== io.passo + 1 || n > s.opz.consegne * 2 || ora < s.partenza + minimo(s.tratti ?? [], n)) return;
    const integro = Math.min(1, Math.max(0, Number(m.i) || 0)), posto = s.giocatori.filter(p => p !== io && p.passo >= n).length, ev = { e: 'tappa', id: io.id, n, posto, punti: 0 }; io.passo = n;
    if (n % 2 === 0) { ev.punti = premio(integro, posto); io.punti += ev.punti; }
    if (n === s.opz.consegne * 2) { io.fine = ora - s.partenza; if (!posto) s.scade = Math.min(s.scade, ora + ULTIMI[s.opz.vince]); this.forseFinisce(); }
    return this.avvisa([ev]);
  }
  urto(io, m) {
    const s = this.s, ora = Date.now(); if (s.fase !== 'gara' || s.opz.vince !== 'punti' || io.fine !== null || ora < s.partenza || ora - (this.ritmo.get(io.id) ?? 0) < 500) return; this.ritmo.set(io.id, ora);
    const v = malus(m.q); io.punti -= v; io.urti++; return this.avvisa([{ e: 'urto', id: io.id, punti: -v }], ora - this.salvata > 5000);
  }
  // il lancio di un congegno passa agli altri senza essere salvato; la ricarica si controlla qui, con mezzo secondo di tolleranza
  congegno(ws, io, m) {
    const s = this.s, ora = Date.now(), [k, ricarica] = CONGEGNI[io.barca] ?? CONGEGNI[BARCHE[0]], l = this.lanci.get(io.id) ?? [], prima = l[l.length - 1];
    if (s.fase !== 'gara' || !s.opz.congegni || io.fine !== null || ora < s.partenza + PRIMO * 1000 - 500 || !Number.isInteger(m.n) || !Array.isArray(m.d) || m.d.length !== 4 || !m.d.every(v => typeof v === 'number' && Math.abs(v) < 1e5)) return;
    if (prima && (m.n <= prima.n || ora - prima.ora < ricarica * 1000 - 500)) return; l.push({ n: m.n, ora, presi: [] }); if (l.length > 3) l.shift(); this.lanci.set(io.id, l);
    const b = s.giocatori.some(p => p.id === m.b && p !== io) ? m.b : ''; this.inoltra(ws, { t: 'congegno', id: io.id, k, n: m.n, d: m.d, b });
  }
  // è chi viene colpito a dirlo: una volta per lancio, e a punti il colpo vale per chi lo ha lanciato
  colpito(io, m) {
    const s = this.s, ora = Date.now(), da = s.giocatori.find(p => p.id === m.da && p !== io), o = da && this.lanci.get(da.id)?.find(q => q.n === m.n); if (s.fase !== 'gara' || io.fine !== null || !o || o.presi.includes(io.id) || ora - o.ora > 25_000) return; o.presi.push(io.id);
    const punti = s.opz.vince === 'punti' && da.fine === null ? COLPO : 0; da.punti += punti; return this.avvisa([{ e: 'colpito', id: io.id, da: da.id, n: m.n, punti }], ora - this.salvata > 5000);
  }
  // chi perde la connessione ha qualche secondo per rientrare prima di essere considerato fuori
  forseFinisce() { const ora = Date.now(); if (!this.s.giocatori.some(p => p.fine === null && !p.uscito && (p.assente === null || ora < p.assente + ASSENZA))) this.fine(); }
  fine() { const s = this.s; if (s.fase !== 'gara') return; Object.assign(s, { fase: 'fine', scade: null }); s.giocatori = ordina(s.giocatori, s.opz.vince, this.resta); s.giocatori[0].vinte++; }
  inAttesa() { const s = this.s; s.giocatori = this.presenti(); Object.assign(s, { fase: 'attesa', griglia: null, partenza: null, scade: null, avviso: '' }); }
  posizione(ws, io, d) {
    if (this.s.fase !== 'gara' || !Array.isArray(d) || d.length !== 10 || !d.every(v => typeof v === 'number' && Math.abs(v) < 1e7)) return; this.resta.set(io.id, d[9]);
    this.inoltra(ws, { t: 'p', id: io.id, d });
  }
  inoltra(ws, m) { const t = JSON.stringify(m); for (const w of this.ctx.getWebSockets()) if (w !== ws && this.id(w)) try { w.send(t); } catch { } }

  // ---- tempo ----
  async alarm() {
    this.sveglia = undefined;
    const s = this.s, ora = Date.now(); if (!s) return; await this.appello();
    if (s.vuota !== null && ora >= s.vuota + VUOTA) { for (const w of this.ctx.getWebSockets()) w.close(1001, 'chiusa'); this.s = null; return this.ctx.storage.deleteAll(); }
    if (s.fase === 'attesa' || s.fase === 'fine') s.giocatori = s.giocatori.filter(p => s.fase === 'fine' || p.assente === null || ora < p.assente + ASSENZA);
    if (s.fase === 'griglia' && ora >= s.griglia) { this.forseParte(true); if (s.fase === 'griglia') { this.inAttesa(); s.avviso = 'tempo'; } } if (s.fase === 'gara') { if (ora >= s.scade) this.fine(); else this.forseFinisce(); }
    return this.avvisa();
  }
  async salva() {
    const s = this.s, t = []; this.salvata = Date.now(); await this.ctx.storage.put('stanza', s); if (s.vuota !== null) t.push(s.vuota + VUOTA); if (s.griglia !== null) t.push(s.griglia); if (s.scade !== null) t.push(s.scade);
    const ora = Date.now(); if (s.fase === 'attesa' || s.fase === 'gara') for (const p of s.giocatori) if (p.assente !== null && (s.fase === 'attesa' || p.assente + ASSENZA > ora)) t.push(p.assente + ASSENZA); 
    // senza altre scadenze resta un controllo ogni sei ore, che non si sposta a ogni salvataggio: una stanza che nessuno sveglia più non resta salvata per sempre
    const q = t.length ? Math.max(Math.min(...t), ora + 20) : this.guardia && this.sveglia > ora ? this.sveglia : ora + CONTROLLO; this.guardia = !t.length; if (q === this.sveglia) return; this.sveglia = q; await this.ctx.storage.setAlarm(q);
  }

  // ---- messaggi ----
  // gli incidenti sono tanti: si salvano al massimo ogni 5 secondi, oppure con la tappa successiva
  async avvisa(ev = [], salva = true) {
    if (salva) await this.salva(); const { giocatori, vuota, seq, tratti: _, ...s } = this.s, stanza = { ...s, giocatori: giocatori.map(({ chi, impronta, tratti, assente, ...p }) => ({ ...p, assente: assente !== null })) };
    for (const w of this.ctx.getWebSockets()) { const tu = this.id(w); if (tu) this.manda(w, { t: 'stato', ora: Date.now(), tu, stanza, ev }); }
  }
  id(ws) { return ws.deserializeAttachment()?.id ?? null; }
  manda(ws, m) { try { ws.send(JSON.stringify(m)); } catch { } }
  rifiuta(ws, motivo, codice) { this.manda(ws, { t: 'errore', motivo }); ws.close(codice, motivo); }
  raffica(ws) { const ora = Date.now(), v = this.traffico.get(ws); if (!v || ora - v.da > 10_000) { this.traffico.set(ws, { da: ora, n: 1 }); return false; } return ++v.n > 300; }
}
