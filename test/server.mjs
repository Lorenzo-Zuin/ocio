// Prova del server delle gare: node test/server.mjs [indirizzo], con `npm run serve` acceso.
import { volgare } from '../server/nomi.mjs';
const B = process.argv[2] || 'http://localhost:8788', O = new URL(B).origin, LOCALE = new URL(B).hostname === 'localhost', w = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, no = 0, rifiuti = 0;
const vero = (c, t) => { c ? ok++ : no++; if (!c) console.log('NO  ' + t); };
const stanza = async (altri = {}) => (await (await fetch(B + '/api/stanza', { method: 'POST', headers: { origin: O, ...altri } })).json()).codice;
class G {
  constructor(cod, nome, chi = crypto.randomUUID()) { Object.assign(this, { cod, nome, chi, s: null, ev: [], p: [], lanci: [], err: null, chiuso: null }); }
  apri(origin = O) { return new Promise((r, x) => { const k = this.ws = new WebSocket(B.replace('http', 'ws') + '/ws/' + this.cod, { headers: { origin } }); this.chiuso = null; k.onopen = () => { this.di({ t: 'entra', nome: this.nome, chi: this.chi }); }; k.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'stato') { this.s = m.stanza; this.tu = m.tu; this.ev.push(...m.ev); r(this); } if (m.t === 'p') this.p.push(m); if (m.t === 'congegno') this.lanci.push(m); if (m.t === 'errore') { this.err = m.motivo; r(this); } if (m.t === 'pong') this.pong = m; }; k.onclose = e => { this.chiuso = e.code; r(this); }; k.onerror = () => { this.chiuso ??= -1; if (origin === O) rifiuti++; r(this); }; }); }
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
  async congegni() {
    const c = await stanza(), [a, b, d] = [new G(c, 'a'), new G(c, 'b'), new G(c, 'd')]; for (const p of [a, b, d]) await p.apri(); a.di({ t: 'barca', b: 'topo' }); b.di({ t: 'barca', b: 'portaerei' }); d.di({ t: 'barca', b: 'moto' }); a.di({ t: 'opzioni', vince: 'punti', consegne: 1, congegni: true }); await w(100);
    vero(b.s.giocatori.map(p => p.barca).join() === 'topo,barchino,moto', 'scelta della barca ' + b.s.giocatori.map(p => p.barca)); a.di({ t: 'via' }); await fino(() => a.s.fase === 'griglia'); a.di({ t: 'barca', b: 'taxi' }); for (const p of [a, b, d]) p.di({ t: 'pronto', h: 'x' }); await fino(() => a.s.fase === 'gara'); vero(a.io.barca === 'topo', 'niente cambi di barca a gara avviata');
    a.di({ t: 'ping', c: 1 }); await fino(() => a.pong); const scarto = a.pong.ora - Date.now(), alla = t => w(a.s.partenza + t - Date.now() - scarto), L = (p, n, x = {}) => p.di({ t: 'congegno', n, d: [1, 2, 3, 4], b: '', ...x });
    await alla(5000); L(a, 50); await w(80); vero(!b.lanci.length, 'nessun congegno nei primi secondi'); await alla(8100); L(a, 81, { d: [1, 2, null, 4] }); L(a, 82); L(a, 83); L(d, 82, { b: b.tu }); L(b, 82, { b: b.tu }); await w(120);
    vero(b.lanci.length === 2 && b.lanci.find(m => m.id === a.tu)?.k === 'rete' && b.lanci.find(m => m.id === a.tu).n === 82, 'un lancio per ricarica, con il congegno della propria barca ' + JSON.stringify(b.lanci)); vero(b.lanci.find(m => m.k === 'siluro')?.b === b.tu && a.lanci.find(m => m.k === 'onda')?.b === '', 'bersaglio del siluro'); vero(!a.lanci.some(m => m.id === a.tu), 'il lancio non torna a chi lo ha fatto');
    b.di({ t: 'colpito', da: a.tu, n: 82 }); b.di({ t: 'colpito', da: a.tu, n: 82 }); b.di({ t: 'colpito', da: a.tu, n: 99 }); a.di({ t: 'colpito', da: a.tu, n: 82 }); d.di({ t: 'colpito', da: a.tu, n: 82 }); await w(120); vero(a.io.punti === 100, 'un colpo vale 50 punti, una volta per avversario: 100, avuti ' + a.io.punti); vero(d.ev.filter(e => e.e === 'colpito').length === 2, 'colpi annunciati a tutti');
    await alla(20900); L(a, 209); await w(80); vero(b.lanci.length === 3, 'nuovo lancio dopo la ricarica: 3, avuti ' + b.lanci.length); for (const p of [d, b, a]) p.di({ t: 'esci' });
  },
  async nomi() { for (const n of ['Cazzo', 'c4zz0', 'm.e.r.d.a', 'Porco Dio', 'FUCK', 'StronzoBepi']) vero(volgare(n), 'nome volgare: ' + n); for (const n of ['Bepi', 'Barcazza', 'Nane 2', 'Rialto', 'Barcaiolo', 'Moby Dick']) vero(!volgare(n), 'nome pulito: ' + n); },
  async senza() { const [a, b] = await gara(2, { vince: 'arrivo', congegni: false }); vero(a.s.opz.congegni === false, 'opzione congegni'); a.di({ t: 'ping', c: 1 }); await fino(() => a.pong); await w(a.s.partenza - a.pong.ora + 8200); a.di({ t: 'congegno', n: 82, d: [1, 2, 3, 4], b: '' }); await w(100); vero(!b.lanci.length, 'gara senza congegni'); for (const p of [a, b]) p.di({ t: 'esci' }); },
  async impronta() { const c = await stanza(), a = await new G(c, 'C4zzo').apri(), b = await new G(c, 'b').apri(); await w(50); vero(a.io.nome === 'Barcaiolo' && b.io.nome === 'b', 'nome volgare sostituito: ' + a.io.nome); a.di({ t: 'via' }); await fino(() => a.s.fase === 'griglia'); a.di({ t: 'pronto', h: '1' }); b.di({ t: 'pronto', h: '2' }); await fino(() => a.s.avviso); vero(a.s.fase === 'attesa' && a.s.avviso === 'percorso', 'percorsi diversi: non si parte'); },
};
// apre dieci connessioni, troppe da sommare alle altre prove: in locale dichiara un altro indirizzo e ha un contatore suo, sul sito vero aspetta il minuto dopo
async function anonime() {
  if (!LOCALE) await w(61_000); const altri = LOCALE ? { 'cf-connecting-ip': '192.0.2.1' } : {}, c = await stanza(altri), ws = [], aperte = () => ws.map(k => +(k.readyState === 1)).join('');
  const collega = () => new Promise(r => { const k = new WebSocket(B.replace('http', 'ws') + '/ws/' + c, { headers: { origin: O, ...altri } }); ws.push(k); k.onopen = k.onerror = () => r(k); }), entra = (k, nome) => k.send(JSON.stringify({ t: 'entra', nome, chi: crypto.randomUUID() }));
  const a = await collega(); let s = null; a.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'stato') s = m.stanza; }; entra(a, 'Bepi'); await fino(() => s);
  for (let i = 0; i < 9; i++) { await collega(); await w(5); } await fino(() => aperte() !== '1111111111'); await w(150); vero(aperte() === '1011111111', 'mai entrate in stanza: si chiude la più vecchia e ne restano otto, aperte ' + aperte());
  entra(ws[9], 'Nane'); await fino(() => s.giocatori.length === 2); vero(s?.giocatori.map(p => p.nome).join() === 'Bepi,Nane' && !s.giocatori.some(p => p.assente), 'chi è entrato resta e gli altri possono ancora entrare'); for (const k of ws) k.close();
}
const esegui = async ([n, f]) => { try { await f(); } catch (e) { no++; console.log('NO  ' + n + ': ' + e.stack); } };
await Promise.all(Object.entries(prove).map(esegui)); await esegui(['anonime', anonime]); console.log(`${ok} riuscite, ${no} fallite${rifiuti ? `; ${rifiuti} connessioni rifiutate: il limite è 30 al minuto, riprovare fra un minuto` : ''}`); process.exit(no ? 1 : 0);
