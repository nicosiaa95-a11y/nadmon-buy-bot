// Le richieste degli abitanti, come dati: che cosa chiedono, a che punto si è, che cosa danno in cambio. I dialoghi le accendono e le chiudono.
import { G } from '../state.js';
import { IDP } from '../data/people.js';
export const noti = s => IDP.filter(k => s.amici[k] > 0).length;
/** n quanti ne servono · ha(s) quanti se ne hanno · cosa: tipo di oggetto da cercare · premio [parte, numero] · dove = dove cercare */
export const RICHIESTE = {
  orione: { t: 'Un saluto a tutti', d: 'Conosci i nove abitanti del Rift.', ic: 'hand', n: 9, ha: noti, premio: [['top', 3]], gemme: 40, voce: 'In piazza c’è Orione. Comincia da lì.', un: 'abitanti', mobile: 'cuccia' },
  vega: { t: 'Fili d’aurora', d: 'Raccogli otto semi d’oro: cadono dal cielo quando si accende l’aurora.', ic: 'star', n: 8, ha: s => s.semi, cosa: 'seme', premio: [['back', 8]], gemme: 30, voce: 'Vega guarda spesso in su, quando il cielo si accende.', un: 'semi d’oro', attesa: 'Aspetta che il cielo si accenda' },
  bullone: { t: 'Pacco in arrivo', d: 'Consegna un pacco di Bullone.', ic: 'gift', n: 1, ha: s => s.fatti.pacco ? 1 : 0, premio: [['top', 7]], gemme: 10, voce: 'All’emporio ci sono pacchi che aspettano un paio di zampe.', un: 'pacchi' },
  marea: { t: 'Cinque conchiglie', d: 'Cercale lungo la riva. A lago basso ce ne sono altre sul fondo.', ic: 'shell', n: 5, ha: s => s.conta.conchiglia || 0, cosa: 'conchiglia', premio: [['hat', 2]], gemme: 15, voce: 'Al molo qualcuno conta le conchiglie. Gliene mancano.', un: 'conchiglie' },
  parallasse: { t: 'Tre domande', d: 'Rispondi al Professore: il tabellone in piazza ti dà una mano.', ic: 'scope', n: 1, ha: () => 0, premio: [['hat', 5]], gemme: 30, voce: 'Il Professore cerca qualcuno da interrogare. Meglio di sera.', un: 'esami' },
  cometa: { t: 'La zuppa di luna', d: 'Cinque bacche di luna: crescono sulle Terrazze e brillano di rosa.', ic: 'berry', n: 5, ha: s => s.conta.bacca || 0, cosa: 'bacca', premio: [['hat', 9]], gemme: 25, voce: 'Dalle Terrazze arriva profumo di zuppa. Manca un ingrediente.', un: 'bacche', mobile: 'zuppa' },
  pixel: { t: 'Giro della spiaggia', d: 'Batti Pixel nella corsa dei dieci anelli.', ic: 'flag', n: 1, ha: s => s.fatti.battuta ? 1 : 0, premio: [['feet', 2], ['neck', 4]], gemme: 40, voce: 'Sulla spiaggia a est c’è chi corre da sola e si annoia.', un: 'gare', mobile: 'coppa' },
  ruggine: { t: 'Tesori del fondale', d: 'Quattro rottami sul fondo del lago: si scende quando l’acqua si ritira.', ic: 'cog', n: 4, ha: s => s.conta.rottame || 0, cosa: 'rottame', premio: [['hat', 7]], gemme: 40, voce: 'Dietro l’emporio qualcuno aspetta che il lago scenda.', un: 'rottami', attesa: 'Aspetta che il lago si ritiri', mobile: 'casco' },
  eco: { t: 'Due chitarre', d: 'Suona con Eco sul palco. Comincia alle cinque di sera.', ic: 'music', n: 1, ha: () => 0, premio: [], gemme: 15, voce: 'Di sera, dal palco, arriva una musica a cui manca qualcuno.', un: 'duetti', attesa: 'Dalle cinque di sera al palco', mobile: 'chitarra' },
};
export const pronta = id => { const r = RICHIESTE[id]; return !!r && r.ha(G.s) >= r.n; };
/** le richieste accese, prima quella che si sta seguendo */
export const aperte = () => Object.keys(RICHIESTE).filter(k => G.s.side[k] === 'corso').sort((a, b) => (b === G.s.segui) - (a === G.s.segui));
