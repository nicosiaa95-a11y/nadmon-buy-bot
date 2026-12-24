# Server del Rift

Serve a chi vuole il gioco su un sito aperto a tutti. La pagina su claude.ai non ne ha bisogno: usa la sua stanza comune, ma lì si incontrano solo le persone invitate.

```bash
cd game/server
npm ci
npm start            # http://localhost:8080
npm test             # prove del server
```

Impostazioni (variabili d'ambiente):

| Nome | A che cosa serve | Se manca |
|---|---|---|
| `PORTA` (o `PORT`) | porta su cui risponde | 8080 |
| `ORIGINI` | altri siti da cui ci si può collegare, separati da virgole | solo questo stesso indirizzo |
| `FIDATI=1` | dietro un proxy che scrive `x-forwarded-for` (quasi tutti gli hosting) | si usa l'indirizzo diretto |

Per l'uso in pubblico davanti ci vuole HTTPS (lo mette l'hosting o un proxy): il gioco passa da solo da `ws` a `wss`.

Che cosa fa:

- serve soltanto `index.html`, `css`, `js`, `data`, `assets`, `vendor`; tutto il resto della cartella non si vede;
- su `/rift` mette insieme fino a 60 persone per stanza, 20 stanze; quando una è piena ne apre un'altra;
- controlla ogni messaggio con le stesse regole del gioco (`js/rete/protocollo.js`), limita quanti se ne possono mandare, chiude chi esagera;
- non salva niente: nome del gatto, vestiti e posizione restano in memoria finché la persona è collegata;
- `/salute` risponde con il numero di stanze e di persone.

Non fa: accordi fra più macchine (un solo processo), case di chi non è collegato.
