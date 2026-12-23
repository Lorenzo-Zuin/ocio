// Prova del server delle gare: node test/server.mjs [indirizzo], con `npm run serve` acceso.
const B = process.argv[2] || 'http://localhost:8788', O = new URL(B).origin, w = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, no = 0, rifiuti = 0;
const vero = (c, t) => { c ? ok++ : no++; if (!c) console.log('NO  ' + t); };
const stanza = async () => (await (await fetch(B + '/api/stanza', { method: 'POST', headers: { origin: O } })).json()).codice;
class G {
  constructor(cod, nome, chi = crypto.randomUUID()) { Object.assign(this, { cod, nome, chi, s: null, ev: [], p: [], err: null, chiuso: null }); }
  apri(origin = O) { return new Promise((r, x) => { const k = this.ws = new WebSocket(B.replace('http', 'ws') + '/ws/' + this.cod, { headers: { origin } }); this.chiuso = null; k.onopen = () => { this.di({ t: 'entra', nome: this.nome, chi: this.chi }); }; k.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'stato') { this.s = m.stanza; this.tu = m.tu; this.ev.push(...m.ev); r(this); } if (m.t === 'p') this.p.push(m); if (m.t === 'errore') { this.err = m.motivo; r(this); } if (m.t === 'pong') this.pong = m; }; k.onclose = e => { this.chiuso = e.code; r(this); }; k.onerror = () => { this.chiuso ??= -1; if (origin === O) rifiuti++; r(this); }; }); }
  di(m) { this.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); } get io() { return this.s.giocatori.find(p => p.id === this.tu); }
}
const fino = async (f, ms = 6000) => { for (let t = 0; t < ms; t += 30) { if (f()) return true; await w(30); } return false; };
const gara = async (n, opz) => { const c = await stanza(), g = []; for (let i = 0; i < n; i++) g.push(await new G(c, 'Bepi').apri()); g[0].di({ t: 'opzioni', ...opz }); await w(80); g[0].di({ t: 'via' }); await fino(() => g[0].s.fase === 'griglia'); g.forEach(p => p.di({ t: 'pronto', h: 'abc' })); await fino(() => g[0].s.fase === 'gara'); return g; };

const prove = {
  async posti() {
    const c = await stanza(); vero(/^[A-Z]+-\d{3}$/.test(c), 'codice'); const g = []; for (const n of ['Bepi', 'Bepi', '<b>Nane</b>', '']) g.push(await new G(c, n).apri()); await w(60);
    vero(g[0].s.giocatori.map(p => p.nome).join() === 'Bepi,Bepi 2,bNaneb,Barcaiolo', 'nomi ' + g[0].s.giocatori.map(p => p.nome)); vero(new Set(g[0].s.giocatori.map(p => p.colore)).size === 4, 'colori'); vero(!JSON.stringify(g[0].s).includes(g[1].chi), 'identificativo segreto');
    const q = await new G(c, 'Quinto').apri(); vero(q.err === 'piena', 'quinto giocatore rifiutato'); g[1].di({ t: 'opzioni', consegne: 5 }); g[0].di({ t: 'opzioni', vince: 'punti', consegne: 99, urti: false }); await fino(() => g[2].s.opz.vince === 'punti', 1500); vero(g[2].s.opz.vince === 'punti' && g[2].s.opz.consegne === 3 && g[2].s.opz.urti === false, 'opzioni solo dal capo ' + JSON.stringify(g[2].s.opz));
    g[1].di({ t: 'via' }); await w(60); vero(g[0].s.fase === 'attesa', 'solo il capo fa partire'); g[0].di({ t: 'esci' }); await fino(() => g[1].s.giocatori.length === 3); vero(g[1].s.capo === g[1].tu, 'il capo passa'); g[1].di({ t: 'p', d: [1] }); g[1].di('{'); await fino(() => g[1].chiuso); vero(g[1].chiuso === 1007, 'messaggio rotto');
    vero((await new G('NESSUNA-123', 'x').apri()).err === 'assente', 'stanza assente'); vero((await new G(c, 'x').apri('https://altro.example')).chiuso !== null, 'altra origine'); vero((await fetch(B + '/api/stanza', { method: 'POST' })).status === 403, 'senza origine');
  },
  async arrivo() {
    const g = await gara(4, { vince: 'arrivo', consegne: 1 }), [a, b, c, d] = g; vero(a.s.fase === 'gara' && new Set(a.s.giocatori.map(p => p.corsia)).size === 4, 'corsie diverse'); vero(g.every(p => p.s.seme === a.s.seme && p.s.partenza === a.s.partenza), 'stesso seme e stessa partenza');
    a.di({ t: 'tappa', n: 1, i: 1 }); await w(60); vero(a.io.passo === 0, 'niente tappe prima del via'); a.di({ t: 'ping', c: 5 }); await fino(() => a.pong); await w(a.s.partenza - a.pong.ora + 60);
    b.di({ t: 'p', d: [1, 2, 3, 0, 0, 0, 0, 0, 0, 50] }); a.di({ t: 'p', d: ['x', 2, 3, 0, 0, 0, 0, 0, 0, 50] }); await w(80); vero(a.p.length === 1 && a.p[0].id === b.tu && !b.p.length, 'posizioni inoltrate agli altri');
    b.di({ t: 'tappa', n: 2, i: 1 }); await w(60); vero(b.io.passo === 0, 'le tappe non si saltano'); for (const p of [b, a]) p.di({ t: 'tappa', n: 1, i: 1 }); await w(60); b.di({ t: 'tappa', n: 2, i: 1 }); await w(60); vero(b.io.fine > 0 && a.s.scade - b.s.partenza < 70000, 'primo al traguardo, 60 s per gli altri');
    c.ws.close(); await w(100); vero(a.s.fase === 'gara' && a.s.giocatori.find(p => p.id === c.tu).assente, 'caduta: la gara continua'); await c.apri(); vero(c.io.passo === 0 && !c.io.assente, 'rientro con lo stesso posto'); c.di({ t: 'esci' }); d.di({ t: 'p', d: [1, 2, 3, 0, 0, 0, 0, 0, 0, 20] }); await w(60); d.di({ t: 'esci' }); a.di({ t: 'tappa', n: 2, i: 1 }); await fino(() => a.s.fase === 'fine');
    vero(a.s.giocatori.map(p => p.id).join() === [b, a, d, c].map(p => p.tu).join(), 'classifica'); vero(a.s.giocatori[0].vinte === 1, 'vittoria'); a.di({ t: 'ancora' }); await fino(() => a.s.fase === 'attesa'); vero(a.s.giocatori.length === 2, 'altra gara con i presenti');
  },
  async punti() {
    const [a, b] = await gara(2, { vince: 'punti', consegne: 1 }); a.di({ t: 'ping', c: 5 }); await fino(() => a.pong); await w(a.s.partenza - a.pong.ora + 60); for (const p of [a, b]) p.di({ t: 'tappa', n: 1, i: 1 }); await w(60); a.di({ t: 'tappa', n: 2, i: .5 }); await w(60); vero(a.io.punti === 700, 'merce a metà: 700, avuti ' + a.io.punti);
    b.di({ t: 'urto', q: 5 }); await w(60); vero(b.io.punti === -45 && b.io.urti === 1, 'un incidente prima della prima consegna pesa: -45, avuti ' + b.io.punti); a.di({ t: 'urto', q: 5 }); await w(60); vero(a.io.punti === 700, 'niente malus dopo il traguardo'); b.di({ t: 'tappa', n: 2, i: 7 }); await fino(() => b.s.fase === 'fine'); vero(b.io.punti === 1205, 'secondo con merce integra e un incidente: 1205, avuti ' + b.io.punti); vero(b.s.giocatori[0].id === b.tu, 'vince chi ha più punti, non chi arriva prima');
  },
  async malus() {
    const [a, b] = await gara(2, { vince: 'punti', consegne: 3 }); a.di({ t: 'ping', c: 5 }); await fino(() => a.pong); await w(a.s.partenza - a.pong.ora + 60); a.di({ t: 'tappa', n: 1, i: 1 }); a.di({ t: 'tappa', n: 2, i: 1 }); await w(80); a.di({ t: 'urto', q: 6 }); a.di({ t: 'urto', q: 6 }); await w(80); vero(a.io.punti === 1400 - 54, 'un malus ogni mezzo secondo'); b.di({ t: 'esci' }); a.di({ t: 'esci' });
  },
  async impronta() { const c = await stanza(), a = await new G(c, 'a').apri(), b = await new G(c, 'b').apri(); await w(50); a.di({ t: 'via' }); await fino(() => a.s.fase === 'griglia'); a.di({ t: 'pronto', h: '1' }); b.di({ t: 'pronto', h: '2' }); await fino(() => a.s.avviso); vero(a.s.fase === 'attesa' && a.s.avviso === 'percorso', 'percorsi diversi: non si parte'); },
};
await Promise.all(Object.entries(prove).map(async ([n, f]) => { try { await f(); } catch (e) { no++; console.log('NO  ' + n + ': ' + e.stack); } })); console.log(`${ok} riuscite, ${no} fallite${rifiuti ? `; ${rifiuti} connessioni rifiutate: il limite è 30 al minuto, riprovare fra un minuto` : ''}`); process.exit(no ? 1 : 0);
