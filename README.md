# Laguna di notte

Gioco 3D nel browser: si guida un barchino a motore, di notte, nei canali veri di Venezia.

**Si gioca qui: [ocio.lorenzozuin.com](https://ocio.lorenzozuin.com/)**

![La barca davanti a San Marco](public/anteprima.jpg)

«Ocio!» in veneziano vuol dire «attento!»: è quello che gridano i gondolieri quando la barca passa troppo vicino.

## Come si gioca

- **Consegne a tempo**: si caricano i pacchi e si recapitano prima che scada il tempo.
- **Giro libero**: si esplora la città senza cronometro.

| Tasto | Azione |
|---|---|
| W S, frecce | gas, freno |
| A D, frecce | timone |
| Spazio | derapata |
| Maiusc | turbo |
| M | mappa e waypoint |
| + −, rotella | zoom della mappa |
| R | torna al centro del canale |
| H | tromba |
| N | musica |
| P, Esc | pausa |

Su telefono e tablet i comandi sono sullo schermo. È necessario un browser con WebGL 2.

## Comandi

Il sito è fatto di file statici, senza compilazione. Dopo `npm install`:

| Comando | Cosa fa |
|---|---|
| `npm run serve` | Avvia il sito in locale su http://localhost:8788 |
| `npm run deploy` | Rilascia il sito su Cloudflare |

## Contenuto

- `public/index.html`: pagina e interfaccia
- `public/js/`: gioco, acqua, città, barche, mappa e suoni
- `public/data/`: pianta della città, rete dei canali e modelli 3D
- `public/font/`: caratteri
- `wrangler.jsonc`: configurazione di Cloudflare Workers

Il sito non carica niente da server esterni.

La pianta è in scala 1:1. Monumenti, facciate e barche sono ricostruzioni, non rilievi.

## Crediti e licenze

- Pianta, canali, ponti e nomi: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). I dati derivati in `public/data/city.json`, `data/net.json`, `data/mappa.json`, `data/map.webp` e `data/sdf.webp` sono disponibili con licenza [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- [three.js](https://threejs.org/), licenza MIT: [testo](public/js/lib/three-0.180.0/LICENSE).
- Caratteri [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed) e [IM Fell Double Pica SC](https://fonts.google.com/specimen/IM+Fell+Double+Pica+SC), licenza SIL OFL: testi in `public/font/`.
