// Le missioni stanno fuori dal Rift: una cosa al giorno per far conoscere $NCAT, sulla propria pagina X e con parole proprie. Qui le regole; la schermata è in ui/missioni.js.
// Il gioco non legge X e non pubblica nulla: apre la finestra di scrittura di X con un testo modificabile, e del link incollato controlla solo la forma. I premi sono cristalli, che valgono solo nel gioco.
import { G, save, earn } from '../state.js';
import { emit } from '../core/util.js';
export const CONTO = 'NebulaCatArc', SITO = 'https://ncatworld.com', X = 'https://x.com/';
/** ogni = quanti giorni prima di poterla rifare (0 = una volta sola) · prova: link di un post, oppure la parola di chi gioca */
export const MISSIONI = {
  post: { t: 'Il post del giorno', d: 'Un post su $NCAT sulla tua pagina X, scritto con parole tue.', ic: 'penna', ogni: 1, gemme: 30, prova: 'link', bacheca: 1 },
  risposta: { t: 'Una risposta', d: 'Rispondi o cita un post di @' + CONTO + ' con un pensiero tuo.', ic: 'chat', ogni: 1, gemme: 15, prova: 'link', apri: X + CONTO, vai: 'Apri @' + CONTO },
  foto: { t: 'Una foto dal Rift', d: 'Mettiti in posa, scatta una cartolina e mostrala in un post.', ic: 'cam', ogni: 7, gemme: 25, prova: 'link', posa: 1, bacheca: 1 },
  segui: { t: 'Segui Nebula Cat', d: 'Segui @' + CONTO + ' su X, così le novità ti arrivano da sole.', ic: 'users', ogni: 0, gemme: 20, prova: 'parola', apri: X + CONTO, vai: 'Apri @' + CONTO },
  invita: { t: 'Porta qualcuno', d: 'Manda il link del gioco a una persona a cui piacerebbe davvero.', ic: 'gift', ogni: 7, gemme: 20, prova: 'parola' },
};
/** spunti per il post: uno al giorno, tre modi di cominciare. Nessuno parla di prezzo o di guadagni. */
export const SPUNTI = [
  ['Che cosa ti piace', ['La cosa che mi piace di più di $NCAT è ', 'Sto girando per il mondo di Nebula Cat e adesso sono davanti a ', 'Tre parole per il Rift di Nebula Cat: ']],
  ['Il tuo personaggio', ['Il mio personaggio nel Rift di Nebula Cat ha ', 'Ho passato un quarto d’ora a scegliere i colori del mio personaggio: alla fine ho messo ', 'Se ci incontriamo nel Rift di $NCAT mi riconosci da ']],
  ['Spiegalo semplice', ['Come spiegherei $NCAT a chi non ne ha mai sentito parlare: ', 'Nebula Cat in una frase: ', 'Un amico mi ha chiesto che cos’è $NCAT. Gli ho risposto: ']],
  ['Una domanda', ['Domanda per chi segue @' + CONTO + ': ', 'Secondo voi che cosa manca ancora al Rift di Nebula Cat? Io direi ', 'Se poteste aggiungere un posto al mondo di $NCAT, quale sarebbe? Per me ']],
  ['Il posto preferito', ['Il mio posto preferito nel Rift è ', 'Stasera nel Rift di Nebula Cat c’era un cielo ', 'Dal molo del Rift si vede ']],
  ['Che cosa hai imparato', ['Oggi ho imparato una cosa su $NCAT: ', 'Non sapevo che ', 'Giocando nel Rift ho capito che cos’è la liquidità: ']],
  ['Un disegno, un meme', ['Ho fatto questo per Nebula Cat: ', 'Nebula Cat, ma ', 'Meme del giorno per @' + CONTO + ': ']],
  ['La tua casa nel Rift', ['Ho arredato la mia casa nel Rift di Nebula Cat con ', 'In casa mia, nel Rift, non può mancare ', 'Chi viene a trovarmi nel Rift di $NCAT trova ']],
  ['Chi hai incontrato', ['Nel Rift ho conosciuto ', 'Ringrazio chi oggi mi ha salutato nel mondo di Nebula Cat: ', 'La community di $NCAT per me è ']],
];
/** giorno del calendario di chi gioca, come numero */
export const oggi = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
export const fatta = (id, s = G.s) => { const q = s.miss.fatte[id], m = MISSIONI[id]; return q !== undefined && (!m.ogni || oggi() - q < m.ogni); };
export const fra = (id, s = G.s) => { const m = MISSIONI[id]; return m.ogni ? Math.max(1, m.ogni - (oggi() - (s.miss.fatte[id] ?? 0))) : 0; };
/** giorni di fila con il post fatto; si spezza se ne salta uno */
export const serie = (s = G.s) => oggi() - s.miss.ultimo <= 1 ? s.miss.serie : 0;
/** premio della serie: due cristalli in più al giorno, fino a venti */
export const extra = n => Math.min(20, Math.max(0, n - 1) * 2);
const LINK = /^(?:https?:\/\/)?(?:www\.|mobile\.|m\.)?(?:x|twitter)\.com\/(?:i\/web|([A-Za-z0-9_]{1,15}))\/status\/(\d{8,20})(?:[/?#].*)?$/i;
/** quando è nato un post: X scrive l'ora nel numero stesso, quindi si sa senza chiedere niente a nessuno */
export const nato = id => Number((BigInt(id) >> 22n) + 1288834974657n);
const DATA = d => new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', ...(new Date(d).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
/** link incollato → {chi, id} oppure {err}. Il post dev'essere nuovo e di questi giorni */
export function leggiLink(t, giorni = 2, s = G.s) {
  const m = String(t || '').trim().match(LINK); if (!m) return { err: 'Non sembra il link di un post. Dev’essere come x.com/nome/status/123…' }; if (s.miss.link.includes(m[2])) return { err: 'Questo post l’hai già usato. Ne serve uno nuovo.' }; const d = nato(m[2]), ora = Date.now(); if (d > ora + 864e5) return { err: 'Il numero in fondo al link non è quello di un post: prova a copiarlo di nuovo.' }; if (ora - d > giorni * 864e5) return { err: 'Questo post è del ' + DATA(d) + ': ne serve uno di questi giorni.' }; return { chi: m[1] && m[1] !== 'i' ? m[1] : '', id: m[2] };
}
/** segna la missione; link = {chi, id} per quelle con un post. Torna i cristalli guadagnati, 0 se era già fatta */
export function compi(id, link = null) {
  const s = G.s, m = MISSIONI[id], q = s.miss, g = oggi(); if (!m || fatta(id)) return 0; let n = m.gemme; if (id === 'post') { q.bozza = null; q.post = link?.id || ''; q.serie = g - q.ultimo === 1 ? q.serie + 1 : 1; q.ultimo = g; n += extra(q.serie); } q.fatte[id] = g; q.tot++; if (link) { q.link.push(link.id); if (q.link.length > 120) q.link.shift(); if (link.chi) q.conto = link.chi; if (m.bacheca) q.miei = [link.id, ...q.miei].slice(0, 7); }
  earn(n, 'missione'); emit('missione', { id, n, link }); save(true); return n;
}
/** l'indirizzo di un post già timbrato */
export const versoPost = (id, chi) => X + (chi || 'i/web') + '/status/' + id;
/** il tema di oggi: quello scelto da chi amministra il mondo, altrimenti gli spunti a rotazione */
export const tema = (g = oggi()) => G.temi?.[g] || SPUNTI[g % SPUNTI.length];
/** quante lettere ha messo di suo chi scrive: l'inizio pronto, i conti citati e gli indirizzi non contano */
export const sue = t => { const a = [...tema()[1], ...SPUNTI.flatMap(q => q[1])].filter(q => t.startsWith(q)).sort((p, q) => q.length - p.length)[0] || ''; return (t.slice(a.length).replace(/https?:\/\/\S+|[@#$]\w+/g, '').match(/[\p{L}\p{N}]/gu) || []).length; };
export const MINIMO = 10;
/** la bozza del post: resta nel salvataggio finché non si timbra. Se cambia il tema, ciò che si era scritto rimane; un inizio senza seguito invece segue il tema nuovo */
export function bozza(s = G.s) { const g = oggi(), b = s.miss.bozza; if (b && (sue(b.t) >= MINIMO || b.g === g && (sue(b.t) || tema()[1].some(q => b.t.startsWith(q))))) { b.g = g; return b; } return s.miss.bozza = { g, i: 0, t: tema()[1][0], fine: 1, via: 0 }; }
/** ciò che si può aggiungere in fondo: il conto distingue questa moneta da quelle con la stessa sigla */
export const FINE = [['@' + CONTO, 'Il conto di Nebula Cat'], [SITO, 'Il sito']];
export const intero = b => { const t = b.t.trim(), c = FINE.filter((q, i) => b.fine >> i & 1 && !t.toLowerCase().includes(q[0].toLowerCase())).map(q => q[0]); return c.length ? t + '\n\n' + c.join(' ') : t; };
/** apre la finestra di scrittura di X: il testo lo pubblica chi gioca, se vuole */
export const scrivi = testo => 'https://x.com/intent/post?text=' + encodeURIComponent(testo);
/** 280 battute come le conta X: i link ne valgono 23, gli emoji e gli ideogrammi due */
export const conta = t => { let n = 0; const s = String(t).replace(/https?:\/\/\S+/g, () => { n += 23; return ''; }); for (const c of s) { const p = c.codePointAt(0); n += p <= 0x10ff || p >= 0x2000 && p <= 0x200d || p >= 0x2010 && p <= 0x201f || p >= 0x2032 && p <= 0x2037 ? 1 : 2; } return n; };
