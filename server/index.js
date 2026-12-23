// Ingresso del sito: i file statici passano così come sono, le gare vanno alla stanza indicata dal codice.
import { Stanza } from './stanza.js';
export { Stanza };

const PAROLE = ['BACARO', 'BAICOLI', 'BISATO', 'BRICOLA', 'BUCINTORO', 'CALLE', 'CAMPIELLO', 'CICHETO', 'FELZE', 'FONDAMENTA', 'FORCOLA', 'LAGUNA', 'MOLECA', 'PUPARIN', 'REDENTORE', 'RIALTO', 'SANDOLO', 'SQUERO', 'TRAGHETTO', 'VOGA'];
const CODICE = /^[A-Z]{3,10}-\d{3}$/;
const json = (dati, status = 200) => Response.json(dati, { status, headers: { 'cache-control': 'no-store' } });
const caso = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;

export default {
  async fetch(req, env) {
    const url = new URL(req.url), via = url.pathname;
    if (url.protocol === 'http:' && url.hostname !== 'localhost') { url.protocol = 'https:'; return Response.redirect(url.href, 301); }
    const crea = via === '/api/stanza' && req.method === 'POST', entra = via.startsWith('/ws/');
    if (!crea && !entra) return via.startsWith('/api/') ? json({ errore: 'non trovato' }, 404) : env.ASSETS.fetch(req);

    const origine = req.headers.get('origin'); if (origine !== url.origin) return json({ errore: 'origine' }, 403);
    // l'indirizzo serve solo al contatore delle richieste: non viene salvato
    const { success } = await env.LIMITE.limit({ key: req.headers.get('cf-connecting-ip') ?? 'locale' }); if (!success) return json({ errore: 'troppe richieste' }, 429);
    if (crea) {
      for (let i = 0; i < 8; i++) { const codice = `${PAROLE[caso(PAROLE.length)]}-${100 + caso(900)}`; if (await env.STANZE.getByName(codice).crea(codice)) return json({ codice }); }
      return json({ errore: 'nessun codice libero' }, 503);
    }
    const codice = via.slice(4).toUpperCase(); if (!CODICE.test(codice)) return json({ errore: 'codice' }, 400);
    if (req.headers.get('upgrade')?.toLowerCase() !== 'websocket') return json({ errore: 'websocket' }, 426);
    return env.STANZE.getByName(codice).fetch(req);
  },
};
