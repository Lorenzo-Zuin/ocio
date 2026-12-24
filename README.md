# Laguna di notte

Gioco 3D nel browser: si guida una barca a motore, di notte, nei canali veri di Venezia.

**Si gioca qui: [ocio.lorenzozuin.com](https://ocio.lorenzozuin.com/)**

![La barca davanti a San Marco](public/anteprima.jpg)

«Ocio!» in veneziano vuol dire «attento!»: è quello che gridano i gondolieri quando la barca passa troppo vicino.

## Come si gioca

- **Consegne a tempo**: si caricano i pacchi e si recapitano prima che scada il tempo.
- **Gara online**: da 2 a 4 giocatori sullo stesso percorso.
- **Giro libero**: si esplora la città senza cronometro. Qualche angolo nasconde una sorpresa.

| Tasto | Azione |
|---|---|
| W S, frecce | gas, freno |
| A D, frecce | timone |
| Spazio | derapata |
| Maiusc | turbo |
| M | mappa e waypoint |
| + −, rotella | zoom della mappa |
| R | torna al centro del canale, con la prua verso la meta |
| F | congegno della barca |
| H | tromba |
| N | musica |
| P, Esc | pausa |

### Barche e congegni

La barca si sceglie prima di ogni partita, con ← e →, oppure nella stanza della gara. Ognuna ha un congegno, che si usa con F e poi si ricarica.

| Barca | Caratteristiche | Congegno | Effetto |
|---|---|---|---|
| Barchino | equilibrato e agile | Onda d'urto | respinge chi sta intorno e distrugge i siluri |
| Taxi | il più veloce, ma gira largo | Cortina fumogena | chi segue non vede più niente |
| Topo | pesante, protegge il carico | Rete in acqua | blocca l'elica di chi ci passa |
| Gondola truccata | lunga e stretta, ama la derapata | Macchia d'olio | toglie la presa |
| Pompiera | robusta e potente | Getto d'acqua | spinge via e acceca chi sta davanti |
| Moto d'acqua | scatta e gira meglio, ma il carico balla | Siluro | segue l'avversario più vicino davanti alla prua |

Fuori dalle gare i congegni servono a liberare il canale dal traffico.

### Gara online

Un giocatore crea la stanza e manda il link agli altri. Chi l'ha creata sceglie:

- **Vince**: chi arriva primo, oppure chi fa più punti. A punti, ogni consegna vale fino a 1000 punti più un premio per chi arriva prima; la merce rovinata vale meno e ogni incidente toglie da 20 a 120 punti.
- **Consegne**: 1, 3 o 5.
- **Urti tra giocatori**: sì, le barche si scontrano; no, si attraversano.
- **Congegni**: sì o no. Il primo lancio è possibile 8 secondi dopo il via. A punti, ogni congegno a segno ne vale 50.

Partenza, tappe, carichi e traffico sono identici per tutti. Il server lo controlla prima del via, e rifiuta una tappa dichiarata prima del tempo minimo per raggiungerla. Dopo il primo arrivo, gli altri hanno 60 secondi per finire, 90 nelle gare a punti.

Una stanza vuota viene cancellata dopo tre minuti, insieme ai nomi dei giocatori.

Su telefono e tablet i comandi sono sullo schermo. È necessario un browser con WebGL 2.

## Comandi

La pagina è fatta di file statici, senza compilazione. Un Worker di Cloudflare gestisce le stanze delle gare. Dopo `npm install`:

| Comando | Cosa fa |
|---|---|
| `npm run serve` | Avvia il sito in locale su http://localhost:8788 |
| `npm test` | Prova il server delle gare; il sito in locale deve essere avviato |
| `npm run deploy` | Rilascia il sito su Cloudflare |

## Contenuto

- `public/index.html`: pagina e interfaccia
- `public/js/`: gioco, acqua, città, barche, mappa e suoni
- `public/js/barche.js`, `public/js/congegni.js`: barche fra cui scegliere e loro congegni
- `public/js/percorso.js`: scelta delle tappe, sempre davanti alla prua quando è possibile, e percorso di gara, calcolato da un numero comune a tutti
- `public/js/regole.js`: punti, malus, classifica e ricarica dei congegni, usati dal gioco e dal server
- `public/data/`: pianta della città, rete dei canali e modelli 3D
- `public/font/`: caratteri
- `server/`: stanze delle gare, una Durable Object per stanza
- `test/`: prova del server
- `wrangler.jsonc`: configurazione di Cloudflare Workers

Il sito non carica niente da server esterni.

La pianta è in scala 1:1. Monumenti, facciate e barche sono ricostruzioni, non rilievi.

## Crediti e licenze

- Pianta, canali, ponti e nomi: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). I dati derivati in `public/data/city.json`, `data/net.json`, `data/mappa.json`, `data/map.webp` e `data/sdf.webp` sono disponibili con licenza [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- [three.js](https://threejs.org/), licenza MIT: [testo](public/js/lib/three-0.180.0/LICENSE).
- Caratteri [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed) e [IM Fell Double Pica SC](https://fonts.google.com/specimen/IM+Fell+Double+Pica+SC), licenza SIL OFL: testi in `public/font/`.
