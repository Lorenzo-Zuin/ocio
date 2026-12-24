// Gare online: stanza, partenza comune, barche degli altri giocatori, punti e classifica.
import { clamp } from './util.js';
import { percorso, griglia } from './percorso.js';
import { Rivale } from './boats.js';
import { MAX, COLPO, PRIMO, ordina } from './regole.js';
import { FLOTTA } from './barche.js';

export const COLORI = ['#2affd8', '#ff8a2a', '#a77bff', '#ffffff'];
const ERRORI = { assente: 'Questa stanza non esiste più. Controllare il codice o crearne una nuova.', piena: `La stanza è piena: si gioca al massimo in ${MAX}.`, 'in gara': 'La gara è già partita. Si potrà entrare quando sarà finita.', doppia: 'La stanza è stata aperta in un’altra scheda.', percorso: 'I percorsi calcolati non coincidono. Tutti devono ricaricare la pagina e rientrare.', tempo: 'Nessuno era pronto in tempo. Riprovare.', limite: 'Troppe richieste. Riprovare fra un minuto.', esaurite: 'Le gare online non sono disponibili: può essere finita la quota di oggi. Riprovare domani. Le altre modalità funzionano.', rete: 'Connessione non riuscita. Controllare la rete e riprovare.' };
const num = n => String(n).replace('-', '−'), ORDINALI = ['1º', '2º', '3º', '4º'], ora = s => { const d = Math.round(s * 10), m = Math.floor(d / 600), r = (d - m * 600) / 10; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1).replace('.', ','); }, el = (t, k, x) => { const e = document.createElement(t); if (k) e.className = k; if (x !== undefined) e.textContent = x; return e; };
const sessione = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { } }, via: k => { try { sessionStorage.removeItem(k); } catch { } } };
const nuovoChi = () => { const b = crypto.getRandomValues(new Uint8Array(16)), h = [...b].map(v => v.toString(16).padStart(2, '0')).join(''); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-'); };

export function createGara({ $, G, P, B, scelta, congegni, map, waves, scene, cam, traffic, snd, store, toast, bumpEl, setStop, inizia, titolo, danno, spruzza, segreto }) {
  let ws = null, codice = '', chi = '', S = null, io = null, voluto = true, tentativi = 0, scarto = null, rtt = 1e9, pingT = 0, C = null, nGara = 0, passo = 0, coda = [], codaT = 0, invioT = 0, urtoT = 0, contoV = null, listaT = 0, prepara = 0, muta = false, perdita = () => { }; const rivali = [], resta = new Map(), nomi = $('nomi');
  const g = { on: false, bloccata: false }; G.rivali = rivali;
  const di = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); }, oraServer = () => performance.now() + (scarto ?? 0);
  // secondi dal via, negativi durante il conto alla rovescia
  const tempo = () => S?.partenza ? (oraServer() - S.partenza) / 1000 : -4; g.tempo = tempo;
  const msg = (t = '', male = false) => { $('sMsg').textContent = t; $('sMsg').classList.toggle('male', male); };

  // ---- connessione ----
  const connetti = () => {
    const w = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${codice}`); let errore = ''; pingT = performance.now(); muta = true;
    w.onopen = () => { rtt = 1e9; for (let i = 0; i < 4; i++) setTimeout(ping, i * 250); di({ t: 'entra', nome: $('sNome').value, chi, barca: scelta.id }); };
    w.onmessage = e => { if (w !== ws) return; muta = false; const m = JSON.parse(e.data); if (m.t === 'p') { resta.set(m.id, m.d[9]); rivali.find(r => r.id === m.id)?.ricevi(m.d, tempo()); } else if (m.t === 'congegno') { if (g.on && m.id !== io?.id) congegni.lancio(m); } else if (m.t === 'pong') { const r = performance.now() - m.c; if (r < rtt * 1.15 + 2) { rtt = Math.min(rtt, r); scarto = m.ora + r / 2 - performance.now(); } } else if (m.t === 'stato') { tentativi = 0; if (scarto === null) scarto = m.ora - performance.now(); stato(m); } else if (m.t === 'errore') errore = m.motivo; };
    w.onclose = perdita = () => {
      if (w !== ws || voluto) return; ws = null; w.close(); if (errore) return fuori(ERRORI[errore] || ERRORI.rete);
      if (!S || tentativi >= 6) return fuori(ERRORI.rete); tentativi++; if (g.on) toast('Connessione persa: nuovo tentativo…', 'bad'); else msg('Connessione persa: nuovo tentativo…', true); setTimeout(() => { if (!voluto && !ws) connetti(); }, 500 * tentativi);
    };
  };
  const ping = () => { pingT = performance.now(); muta = true; di({ t: 'ping', c: pingT }); };
  // se nessuno risponde entro 7 secondi la connessione è persa, anche quando il browser non se n'è accorto
  setInterval(() => { if (!ws || voluto) return; const t = performance.now() - pingT; if (muta && t > 7000) perdita(); else if (ws.readyState === 1 && t > (g.on ? 5000 : 15000)) { rtt *= 1.3; ping(); } }, 1000);
  const entra = c => { codice = c.toUpperCase(); chi = sessione.get('laguna.chi.' + codice) || nuovoChi(); sessione.set('laguna.chi.' + codice, chi); store.set('laguna.nome', $('sNome').value.trim()); voluto = false; tentativi = 0; S = null; scarto = null; msg('Collegamento…'); snd.start(); connetti(); };
  const stacca = () => { voluto = true; di({ t: 'esci' }); const w = ws; ws = null; if (w) setTimeout(() => w.close(), 200); if (codice) sessione.via('laguna.chi.' + codice); codice = ''; S = io = null; if (location.hash) history.replaceState(null, '', location.pathname); };
  // si torna alla schermata d'ingresso con la spiegazione di che cosa è successo
  const fuori = t => { voluto = true; ws = null; S = io = null; chiudi(); titolo(); apri(); msg(t, true); };

  // ---- stanza ----
  const vista = lobby => { scelta.accanto(lobby); $('title').hidden = true; $('sIn').hidden = lobby; $('sLobby').hidden = !lobby; $('sHead').textContent = lobby ? 'Stanza ' + codice : 'Gara online'; $('sEsci').textContent = lobby ? 'Esci dalla stanza' : 'Menu'; };
  const apri = () => { $('stanza').hidden = false; $('sNome').value ||= store.get('laguna.nome') || ''; vista(false); msg(); const c = decodeURIComponent(location.hash.slice(1)).toUpperCase(); if (/^[A-Z]{3,10}-\d{3}$/.test(c)) $('sCod').value = c; ($('sNome').value ? $('sCod').value ? $('sEntra') : $('sCrea') : $('sNome')).focus({ preventScroll: true }); };
  g.apri = apri; g.aperta = () => !$('stanza').hidden || !$('classifica').hidden;
  // se la scheda non sta accanto alla stanza, la barca si sceglie a tutto schermo e poi si torna
  $('sCambia').onclick = () => { const via = () => { scelta.chiudi(); if (S?.fase === 'attesa') { lobby(); $('sCambia').focus({ preventScroll: true }); } }; scelta.apri({ testo: 'Torna alla stanza', via }); };
  const bollo = p => { const b = el('i', 'bollo'); b.style.background = COLORI[p.colore]; return b; };
  const lobby = () => {
    vista(true); $('stanza').hidden = scelta.aperta; $('classifica').hidden = true; if (location.hash !== '#' + codice) history.replaceState(null, '', '#' + codice); const capo = S.capo === io.id;
    $('sLista').replaceChildren(...S.giocatori.map(p => { const li = el('li', p.assente ? 'assente' : ''); li.append(bollo(p), el('span', '', p.nome + (p.id === io.id ? ' (tu)' : '')), el('small', '', p.assente ? 'assente' : (p.vinte ? `${p.vinte} ${p.vinte === 1 ? 'vittoria' : 'vittorie'}, ` : '') + (FLOTTA[p.barca]?.nome ?? ''))); return li; }), ...Array.from({ length: MAX - S.giocatori.length }, () => { const li = el('li', 'libero'); li.append(el('i', 'bollo'), el('span', '', 'Posto libero')); return li; }));
    for (const r of $('sOpz').querySelectorAll('input')) { r.checked = String(S.opz[r.name]) === r.value; r.disabled = !capo; } $('sSpiega').textContent = S.opz.vince === 'punti' ? 'Fino a 1000 punti a consegna, più un premio a chi arriva prima. Merce rovinata e incidenti tolgono punti.' + (S.opz.congegni ? ` Un congegno a segno ne dà ${COLPO}.` : '') : 'Vince chi finisce per primo tutte le consegne.' + (S.opz.congegni ? ` I congegni sono pronti ${PRIMO} secondi dopo il via.` : '');
    const qui = S.giocatori.filter(p => !p.assente).length, nome = S.giocatori.find(p => p.id === S.capo)?.nome; $('sVia').hidden = !capo; $('sVia').disabled = qui < 2; msg(S.avviso ? ERRORI[S.avviso] : capo ? qui < 2 ? 'Servono almeno due giocatori: mandare il link agli altri.' : '' : `Si parte quando ${nome} dà il via.`, !!S.avviso);
  };

  // ---- gara ----
  const stato = m => {
    const prima = S?.fase; S = m.stanza; io = S.giocatori.find(p => p.id === m.tu); if (!io) return; codaVerifica();
    if (S.fase === 'attesa') { if (g.on || prima !== 'attesa') { chiudi(); if (prima) titolo(); } return lobby(); }
    if ((S.fase === 'griglia' || S.fase === 'gara') && nGara !== S.gara) { nGara = S.gara; $('stanza').hidden = $('classifica').hidden = true; msg(); $('conto').textContent = 'Preparo il percorso'; $('conto').className = 'testo'; contoV = null; clearTimeout(prepara); prepara = setTimeout(allinea, 40); }
    for (const r of rivali) r.arrivato = S.giocatori.find(p => p.id === r.id)?.fine != null;   // chi ha finito non ostacola chi arriva
    for (const e of m.ev) evento(e); if (S.fase === 'fine' || (g.on && io.fine !== null)) classifica(); else if (g.on) elenco();
  };
  const allinea = () => {
    if (!S || (S.fase !== 'griglia' && S.fase !== 'gara')) return; C = percorso(map, S.seme, S.opz.consegne); passo = io.passo; coda = []; resta.clear(); for (const r of rivali) r.togli(); rivali.length = 0; nomi.replaceChildren();
    const n = S.giocatori.length, posto = p => griglia(C.via, p.corsia, n), q = passo ? null : posto(io); P.cambia(io.barca); inizia(q || C.tappe[passo - 1], q ? null : C.tappe[passo]); g.on = true; g.bloccata = true; P.ledColor.set(COLORI[io.colore]); document.body.classList.toggle('apunti', S.opz.vince === 'punti'); traffic.gara(C.barche);
    for (const p of S.giocatori) if (p.id !== io.id) { const r = new Rivale(p.id, p.nome, COLORI[p.colore], scene, B, traffic.mat, p.barca), k = posto(p); r.posto(k.x, k.z, k.a); r.tag = el('div', 'nome', p.nome); r.tag.style.borderColor = COLORI[p.colore]; nomi.append(r.tag); rivali.push(r); }
    G.integ = 1; if (io.fine !== null) { G.stop = null; classifica(); } else tappa(); elenco(); contoV = undefined; $('conto').textContent = S.fase === 'griglia' ? 'In attesa degli altri' : ''; $('conto').className = 'testo'; di({ t: 'pronto', h: C.impronta, d: C.tratti });
  };
  const tappa = () => { const n = S.opz.consegne, k = (passo >> 1) + 1, carico = !(passo & 1), s = C.tappe[passo], quale = n > 1 ? ` ${k} di ${n}` : ''; G.job = C.lavori[passo >> 1]; G.phase = carico ? 'carico' : 'recapito'; P.cargo.visible = !carico; setStop(s); $('jt').textContent = (carico ? 'Carico' : 'Consegna') + quale; $('jn').textContent = G.job.name; $('jp').textContent = s.name; $('jx').textContent = G.job.note; bumpEl($('job')); };
  g.arrivo = () => {
    passo++; const i = +G.integ.toFixed(3); coda.push({ t: 'tappa', n: passo, i }); di(coda.at(-1)); codaT = performance.now(); if (passo & 1) { G.integ = 1; toast(`A bordo: ${G.job.name}`, 'big'); snd.play('pick'); } else { snd.play('done'); if (S.opz.vince !== 'punti') toast(passo === C.tappe.length ? 'Traguardo!' : `Consegna ${passo >> 1} fatta`, 'big'); }
    if (passo === C.tappe.length) { G.stop = null; G.wps.length = 0; P.cargo.visible = false; setStop(null); } else tappa();
  };
  // le tappe non ancora confermate si rimandano, per esempio dopo una caduta della connessione
  const codaVerifica = () => { if (!coda.length) return; coda = coda.filter(c => c.n > io.passo); if (coda.length && performance.now() - codaT > 1200) { codaT = performance.now(); coda.forEach(di); } };
  g.urto = q => { if (!g.on || S.opz.vince !== 'punti' || io.fine !== null || performance.now() - urtoT < 600) return; urtoT = performance.now(); di({ t: 'urto', q: +q.toFixed(2) }); };
  g.lancia = m => di({ t: 'congegno', ...m }); g.colpito = (da, n) => { if (g.on) di({ t: 'colpito', da, n }); }; g.barca = b => { if (S?.fase === 'attesa') di({ t: 'barca', b }); };
  const evento = e => {
    const p = S.giocatori.find(q => q.id === e.id); if (!p || !g.on) return; if (e.e === 'colpito') return congegni.colpito(e); const mio = p.id === io.id, fatte = e.n >> 1;
    if (e.e === 'urto' && mio && e.punti) toast(`Incidente: ${num(e.punti)} punti`, 'bad'); if (e.e !== 'tappa' || e.n & 1) return;
    if (mio) { if (S.opz.vince === 'punti') toast(`Consegna ${fatte}: +${e.punti} punti`, 'big'); } else { toast(p.fine !== null ? `${p.nome} ha finito` : `${p.nome}: consegna ${fatte}`, 'rosa'); if (p.fine !== null && !e.posto && io.fine === null) snd.play('bell', 2); }
  };
  const vince = () => S.giocatori[0], ordine = () => S.fase === 'fine' ? S.giocatori : ordina(S.giocatori, S.opz.vince, resta);
  const elenco = () => {
    if (!S || !g.on) return; resta.set(io.id, G.route?.len ?? 0); $('griglia').replaceChildren(...ordine().map((p, i) => { const li = el('li', (p.id === io.id ? 'io' : '') + (p.assente ? ' assente' : '')); li.append(el('b', '', ORDINALI[i]), bollo(p), el('span', '', p.nome), el('em', '', S.opz.vince === 'punti' ? num(p.punti) : p.fine !== null ? 'arrivo' : `${p.passo >> 1}/${S.opz.consegne}`)); return li; }));
  };
  const classifica = () => {
    if (G.mode !== 'over') { G.mode = 'over'; $('hud').hidden = $('pause').hidden = true; if (!$('carta').hidden) $('cClose').click(); G.mode = 'over'; snd.play('bell', 3); } $('conto').textContent = ''; const fine = S.fase === 'fine', capo = S.capo === io.id, l = ordine(), primo = l[0].id === io.id;
    $('rHead').textContent = !fine ? 'Al traguardo' : primo ? 'Hai vinto!' : `Vince ${vince().nome}`; $('rLista').replaceChildren(...l.map((p, i) => { const li = el('li', p.id === io.id ? 'io' : ''), t = p.fine !== null ? ora(p.fine / 1000) : fine ? `${p.passo >> 1} di ${S.opz.consegne}` : 'in gara'; li.append(el('b', '', ORDINALI[i]), bollo(p), el('span', '', p.nome)); if (S.opz.vince === 'punti') li.append(el('em', '', num(p.punti) + ' punti')); li.append(el('small', '', p.uscito ? 'fuori' : t)); return li; }));
    $('rAncora').hidden = !fine || !capo; const altri = S.giocatori.some(p => p.id !== io.id && !p.assente); attesa(); if (fine) $('rMsg').textContent = !capo ? `${S.giocatori.find(p => p.id === S.capo)?.nome} può aprire un’altra gara.` : altri ? '' : 'Gli altri sono usciti.'; if ($('classifica').hidden) { $('classifica').hidden = false; (fine && capo ? $('rAncora') : $('rEsci')).focus({ preventScroll: true }); }
  };
  const attesa = () => { if (S?.fase === 'gara' && S.scade) $('rMsg').textContent = `Gli altri sono ancora in acqua: al massimo ${Math.max(0, Math.ceil((S.scade - oraServer()) / 1000))} s.`; };
  const chiudi = () => { clearTimeout(prepara); $('conto').textContent = ''; $('classifica').hidden = true; if (!g.on) { nGara = 0; return; } g.on = g.bloccata = false; nGara = 0; for (const r of rivali) r.togli(); rivali.length = 0; nomi.replaceChildren(); traffic.gara(null); congegni.azzera(); document.body.classList.remove('apunti'); P.ledColor.setRGB(.16, 1, .86); };
  g.esci = () => { stacca(); chiudi(); $('stanza').hidden = true; titolo(); };

  // ---- a ogni passo ----
  g.tick = dt => {
    if (!g.on) return; const t = tempo(), viva = G.mode !== 'over'; g.bloccata = !(S?.partenza && t >= 0);
    if (S?.partenza && viva) { const v = t < -3 ? '' : t < 0 ? String(Math.ceil(-t)) : t < 1 ? 'Via!' : null; if (v !== contoV) { contoV = v; $('conto').textContent = v ?? ''; $('conto').className = t >= 0 ? 'via' : ''; if (v) { bumpEl($('conto')); snd.play(t < 0 ? 'tick' : 'horn'); } } }
    for (const r of rivali) { const d = Math.hypot(r.x - P.x, r.z - P.z), urti = S?.opz.urti && !r.arrivato; r.update(dt, t, map, waves, d < 420 && (urti || d > 3)); if (r.mesh.visible && d < 70 && r.speed > 5) spruzza(r); if (urti && d < 7 && t > 0 && viva) scontro(r); }
    if (S?.fase === 'gara' && ws?.readyState === 1 && (invioT -= dt) <= 0) { invioT = .1; const q = v => Math.round(v * 100) / 100, k = v => Math.round(v * 1000) / 1000; di({ t: 'p', d: [k(t), q(P.x), q(P.z), k(P.a), q(P.vx), q(P.vz), k(P.r), q(P.steer), (P.turbo ? 1 : 0) | (P.cargo.visible ? 2 : 0) | (P.truccata ? 4 : 0), Math.round(G.route?.len ?? 0)] }); }
    codaVerifica(); if ((listaT -= dt) <= 0) { listaT = .25; if (viva) elenco(); else attesa(); }
  };
  // ognuno risolve sulla propria barca la sua parte dell'urto, che dipende dal peso; il danno è di chi andava addosso all'altro
  const scontro = r => {
    const s = Math.sin(P.a), c = Math.cos(P.a), mia = r.F.massa / (P.F.massa + r.F.massa), rs = Math.sin(r.a), rc = Math.cos(r.a); let forte = 0, colpa = false;
    for (const [q, a] of r.shape) for (const [p, b] of P.shape) { const ax = r.x + rs * q, az = r.z + rc * q, bx = P.x + s * p, bz = P.z + c * p, dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || .01, f = l - a - b; if (f >= 0) continue; const nx = dx / l, nz = dz / l, mio = -(P.vx * nx + P.vz * nz), suo = r.vx * nx + r.vz * nz, j = P.push(bx - nx * b, bz - nz * b, nx, nz, -f, .35, r.vx, r.vz, mia); if (j > forte) { forte = j; colpa = mio >= suo; P.hx = bx - nx * b; P.hz = bz - nz * b; } }
    if (forte > .8 && !r.urto) { r.urto = .5; danno(forte, colpa && !P.eff.spinto); }
  };
  g.hud = () => { const t = tempo(), ultimi = S?.scade && S.giocatori.some(p => p.fine !== null), m = ultimi ? (S.scade - oraServer()) / 1000 : 0; $('time').textContent = ultimi ? Math.max(0, Math.ceil(m)) : t < 0 ? '0:00' : ora(Math.floor(t)).replace(/,.$/, ''); $('time').classList.toggle('low', !!ultimi); };
  g.marks = v3 => { for (const r of rivali) { v3.set(r.x, r.y + 2.5, r.z).project(cam); const ok = r.mesh.visible && v3.z < 1 && Math.abs(v3.x) < 1.05 && Math.abs(v3.y) < 1.1 && $('stanza').hidden; r.tag.hidden = !ok; if (ok) r.tag.style.transform = `translate(${(v3.x * .5 + .5) * innerWidth}px,${(-v3.y * .5 + .5) * innerHeight}px) translate(-50%,-100%)`; } };

  // ---- pannelli ----
  $('sForm').onsubmit = e => { e.preventDefault(); const c = $('sCod').value.trim().replace(/^.*#/, '').toUpperCase().replace(/[\s_]+/g, '-').replace(/^([A-Z]+)(\d{3})$/, '$1-$2'); if (segreto($('sCod').value)) { $('sCod').value = ''; return msg(); } if (!/^[A-Z]{3,10}-\d{3}$/.test(c)) return msg('Il codice è una parola con tre cifre, per esempio RIALTO-123.', true); entra(c); };
  $('sCrea').onclick = async () => { msg('Apro la stanza…'); snd.start(); $('sCrea').disabled = true; try { const r = await fetch('/api/stanza', { method: 'POST' }); if (!r.ok) throw (await r.json().catch(() => 0))?.errore === 'troppe richieste' ? 'limite' : 'esaurite'; entra((await r.json()).codice); } catch (e) { msg(ERRORI[e] || ERRORI.rete, true); } $('sCrea').disabled = false; };
  $('sLink').onclick = async () => { const u = location.origin + location.pathname + '#' + codice; try { if (matchMedia('(pointer:coarse)').matches && navigator.share) await navigator.share({ title: 'Laguna di notte', text: 'Gara di consegne nei canali di Venezia', url: u }); else { await navigator.clipboard.writeText(u); $('sLink').textContent = 'Link copiato'; setTimeout(() => { $('sLink').textContent = 'Copia il link'; }, 1800); } } catch (e) { if (e?.name !== 'AbortError') msg('Link della stanza: ' + u); } };
  $('sOpz').onchange = e => { const { name, value } = e.target; di({ t: 'opzioni', [name]: name === 'consegne' ? +value : name === 'urti' || name === 'congegni' ? value === 'true' : value }); };
  $('sVia').onclick = () => { snd.start(); di({ t: 'via' }); }; $('rAncora').onclick = () => di({ t: 'ancora' }); $('rEsci').onclick = $('sEsci').onclick = g.esci; $('stanza').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') g.esci(); });
  // chi apre il link di una stanza trova il codice già scritto; chi ricarica la pagina durante la gara rientra al proprio posto
  g.avvio = () => { const c = location.hash.slice(1).toUpperCase(); if (!/^[A-Z]{3,10}-\d{3}$/.test(c)) return; apri(); if (sessione.get('laguna.chi.' + c)) entra(c); };
  Object.defineProperties(g, { S: { get: () => S }, io: { get: () => io }, C: { get: () => C }, rivali: { value: rivali }, passo: { get: () => passo }, scarto: { get: () => [scarto, rtt] }, ws: { get: () => ws } }); return g;
}
