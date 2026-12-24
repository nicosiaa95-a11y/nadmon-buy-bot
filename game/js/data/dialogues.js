// Dialoghi come grafo di dati. Un nodo: t battute · u umore · e gesto · c scelte {t, to, if, do, ic} · do effetti · to nodo dopo ('' = fine).
// Una battuta che comincia con @ pesca da un elenco: @saluto (secondo l'ora) o @chiacchiera (frasi sparse, senza ripetersi).
// Condizioni: termini uniti da " & ", per esempio "q.vega=corso & !pronto". Variabili: fase, fascia, aurora, luna, arc, nome, noti, mancano, semi, gemme, dest, consegna, pacchi, pronto, giu, record,
//   a.<abitante> amicizia 0–5 · n.<oggetto> raccolti · q.<richiesta> corso|ok · f.<fatto>. I costi stanno sulle scelte, mai su nodi che si possono rivedere.
const PARLA = { t: 'Parliamo un po’.', to: 'chiacchiera', ic: 'chat' }, CIAO = { t: 'A dopo.', to: '' }, chiacchiera = { t: '@chiacchiera' };
export const D = {
  orione: {
    start: [['!a.orione', 'primo'], ['q.orione=corso & pronto', 'fatto'], ['', 'hub']],
    nodes: {
      primo: { t: ['Eccoti. La tua capsula ha fatto un rumore notevole: ci siamo affacciati tutti.', 'Sono Orione, tengo d’occhio la colonia. Tu sei {nome}, giusto? E lei ha la coda accesa.'], e: 'saluta', c: [{ t: 'Si chiama Nebula.', to: 'nome1' }, { t: 'Mi sa che è lei che ha scelto me.', to: 'nome2' }] },
      nome1: { t: 'Nebula. Le sta bene: sembra venuta giù da una nuvola.', u: 'felice', to: 'invito' },
      nome2: { t: 'Con i gatti va sempre così. Allora la chiamerò Nebula, come la nuvola che si è accesa quando siete scesi.', u: 'felice', to: 'invito' },
      invito: { t: ['Al Rift siamo in nove, più gli esploratori di passaggio. Qui ci si conosce tutti per nome.', 'Fai un giro e saluta ognuno. Quando hai finito torna da me: ho una cosa che ti terrà al caldo.'], do: ['q orione corso', 'gemme 10'], c: [{ t: 'Da chi comincio?', to: 'comincio' }, { t: 'Ci vediamo dopo.', to: '' }] },
      comincio: { t: 'Vega è qui a due passi, alla sartoria con il tendone a righe. Poi Bullone, all’emporio. Gli altri hanno le loro abitudini: il diario ti dice dove sono, e Nebula ti ci porta.' },
      fatto: { t: ['Nove su nove. Adesso il Rift ti conosce, e non è poco.', 'Questo era il mio giubbotto, quando pilotavo. Nelle tasche c’è ancora la sabbia: tienila, è di qui.', 'E questa è per Nebula: una cuccia vera, per casa tua. Smetterà di dormirti sui piedi. Forse.'], e: 'mostra', u: 'felice', do: ['dai top 3', 'mobile cuccia', 'gemme 40', 'q orione ok'] },
      hub: { t: '@saluto', c: [PARLA, { t: 'Chi mi manca?', to: 'manca', if: 'q.orione=corso' }, { t: 'Come funziona il Rift?', to: 'rift', ic: 'wave' }, { t: 'Chi sono gli esploratori?', to: 'chi', ic: 'users' }, CIAO] },
      manca: { t: 'Ne hai salutati {noti} su nove. Mancano: {mancano}.' },
      rift: { t: ['Vedi il tabellone qui in piazza? Il lago è la liquidità: quando ne entra, l’acqua sale. Le aurore sono gli scambi.', 'Il pianeta si avvicina quando i primi dieci pesano di più. E gli esploratori sono chi tiene NCAT.', 'Il Rift fa un respiro ogni otto minuti. Dopo un po’ lo senti anche a occhi chiusi.'], e: 'mostra' },
      chi: { t: 'Gente di passaggio. Più persone tengono NCAT, più ne sbarcano; quando il numero cala, qualcuno riparte. Chi ha la stella d’oro è appena arrivato: salutalo, che fa piacere.' },
      chiacchiera,
    },
  },
  vega: {
    start: [['!a.vega', 'primo'], ['q.vega=corso & pronto', 'pronti'], ['', 'hub']],
    nodes: {
      primo: { t: ['Alt! Non ti muovere.', 'Quella tuta ti tira sulle spalle. Io sono Vega, e le spalle storte mi tolgono il sonno.', 'Ecco: un maglione a righe, come il pelo di Nebula. Così si vede subito che siete una squadra.'], e: 'mostra', u: 'sorpreso', do: ['dai top 2'], c: [{ t: 'Lo provo subito!', to: '', do: ['apri vestiario'], ic: 'shirt' }, { t: 'Grazie, Vega.', to: 'grazie1' }] },
      grazie1: { t: 'Quando vuoi cambiarti, apri il vestiario. E se cerchi qualcosa di nuovo, io sono sempre qui davanti.', u: 'felice' },
      hub: { t: '@saluto', c: [PARLA, { t: 'Fammi vedere i vestiti.', to: '', do: ['apri vestiario'], ic: 'shirt' }, { t: 'A che cosa stai lavorando?', to: 'fili', if: '!q.vega', ic: 'star' }, { t: 'Quanti semi mancano?', to: 'quanti', if: 'q.vega=corso' }, CIAO] },
      fili: { t: 'A un mantello di fili d’aurora. Mi servono otto semi d’oro: cadono dal cielo quando si accendono le luci. Me li porti?', c: [{ t: 'Ci penso io.', to: 'grazie', do: ['q vega corso'] }, { t: 'Magari più tardi.', to: '' }] },
      grazie: { t: 'Quando il cielo si colora, guarda in alto e corri. Restano accesi poco.', u: 'felice' },
      quanti: { t: 'Ne hai {semi} su otto. Appena si accende l’aurora, è il momento.' },
      pronti: { t: 'Otto semi d’oro! Li sento frusciare da qui.', u: 'sorpreso', c: [{ t: 'Tieni: otto semi per il mantello.', to: 'fatto', do: ['semi -8'] }, { t: 'Li tengo ancora un po’.', to: '' }] },
      fatto: { t: ['Dammi un attimo… filo… ago… luce…', 'Fatto. Mantello d’aurora. L’ho provato sul manichino e il manichino si è emozionato.'], e: 'gioia', u: 'felice', do: ['dai back 8', 'gemme 30', 'q vega ok'] },
      chiacchiera,
    },
  },
  bullone: {
    start: [['!a.bullone', 'primo'], ['f.pacco & !q.bullone', 'fatto'], ['', 'hub']],
    nodes: {
      primo: { t: ['Bullone, Emporio. Se è rotto lo aggiusto, se è intero lo vendo.', 'Ho sempre un pacco da consegnare e mai le zampe libere. Se ti avanza tempo, chiedi.'], to: 'hub2' },
      hub2: { t: 'Allora?', c: [{ t: 'Che pacco è?', to: 'pacco', if: 'pacchi & !dest', ic: 'gift' }, { t: 'Magari dopo.', to: '' }] },
      hub: { t: '@saluto', c: [PARLA, { t: 'Hai un pacco da consegnare?', to: 'pacco', if: 'pacchi & !dest', ic: 'gift' }, { t: 'Altri pacchi?', to: 'finiti', if: '!pacchi & !dest' }, { t: 'A chi era il pacco?', to: 'achi', if: 'dest' }, CIAO] },
      pacco: { t: 'Questo è per {oggi}. Fragile, credo: non l’ho fatto cadere abbastanza forte per esserne sicuro.', e: 'mostra', c: [{ t: 'Lo porto io.', to: 'vai', do: ['pacco'] }, { t: 'Adesso no.', to: '' }] },
      vai: { t: 'Tienilo dritto. E niente tuffi: la carta costa.' },
      achi: { t: 'A {dest}. C’è scritto sopra. In piccolo. Sotto il nastro.' },
      finiti: { t: 'Per oggi ho finito. Domani ne arrivano altri: lo sento dalla schiena.' },
      fatto: { t: ['È arrivato intero? Tutto intero?', 'Allora questa è tua. Dodici tasche: ne uso tre, le altre fanno compagnia.'], u: 'sorpreso', e: 'mostra', do: ['dai top 7', 'gemme 10', 'q bullone ok'] },
      chiacchiera,
    },
  },
  marea: {
    start: [['!a.marea', 'primo'], ['q.marea=corso & pronto', 'pronti'], ['', 'hub']],
    nodes: {
      primo: { t: ['Un momento. Prima di guardare me, guarda l’acqua.', 'Sale quando entra liquidità, scende quando esce. Nessuno la comanda: si impara a leggerla.', 'Io sono Marea. Tengo il molo, e tengo il conto.'], u: 'felice' },
      hub: { t: '@saluto', c: [PARLA, { t: 'Ti serve una mano?', to: 'conchiglie', if: '!q.marea', ic: 'star' }, { t: 'Quante conchiglie mancano?', to: 'quante', if: 'q.marea=corso' }, { t: 'Vuoi altre cinque conchiglie?', to: 'ancora', if: 'q.marea=ok & n.conchiglia>=5', do: ['prendi conchiglia 5', 'gemme 12'], ic: 'gem' }, { t: 'Quando si scende sul fondale?', to: 'secca', ic: 'wave' }, { t: 'Che cosa vuol dire “liquidità”?', to: 'liq' }, CIAO] },
      conchiglie: { t: 'Il lago restituisce conchiglie a chi cammina piano. Portamene cinque: le metto in fila sul molo, per ricordarmi dove arriva l’acqua.', c: [{ t: 'Va bene.', to: 'grazie', do: ['q marea corso'] }, { t: 'Magari dopo.', to: '' }] },
      grazie: { t: 'Cerca lungo la riva. E quando il lago si ritira, sul fondo ce ne sono altre.' },
      quante: { t: 'Ne hai {n.conchiglia} su cinque. Le più belle aspettano la secca.' },
      pronti: { t: 'Cinque. E questa ha ancora il suono dentro.', u: 'sorpreso', c: [{ t: 'Sono tue.', to: 'fatto', do: ['prendi conchiglia 5'] }, { t: 'Le tengo ancora un po’.', to: '' }] },
      fatto: { t: 'Tieni questo berretto. Lo faccio a maglia quando l’acqua è ferma, cioè quasi mai. Quindi è raro.', u: 'felice', e: 'mostra', do: ['dai hat 2', 'gemme 15', 'q marea ok'] },
      ancora: { t: 'Il molo diventa sempre più bello. Questi sono per te.', u: 'felice' },
      secca: { t: 'Quando la linea del lago, sul tabellone, tocca il fondo. Si scende dalla spiaggia e si cammina fin sotto le guglie. Quando senti l’acqua che torna, torna anche tu.' },
      liq: { t: 'Quello che sta nella vasca e permette agli altri di comprare e vendere senza agitare tutto. Tanta acqua, poche onde. Poca acqua, basta un sasso.' },
      chiacchiera,
    },
  },
  parallasse: {
    start: [['!a.parallasse', 'primo'], ['', 'hub']],
    nodes: {
      primo: { t: ['Shh. Il pianeta sta respirando.', 'Professor Parallasse. Quattro strumenti: lago, aurore, esploratori, pianeta. Quattro numeri: liquidità, scambi, chi tiene NCAT, quanto pesano i primi dieci.', 'Se li impari, ti interrogo. Se non li impari, ti interrogo lo stesso.'], e: 'pensa' },
      hub: { t: '@saluto', c: [PARLA, { t: 'Interrogami sul Rift.', to: 'quiz', if: 'q.parallasse!=ok', ic: 'star' }, { t: 'I numeri sono veri?', to: 'veri' }, { t: 'Mostrami l’ultima lettura vera.', to: 'arcon', if: '!arc', do: ['arc on'], ic: 'scope' }, { t: 'Torna alla simulazione.', to: 'arcoff', if: 'arc', do: ['arc off'], ic: 'scope' }, { t: 'Perché oggi peso meno?', to: 'leggero', if: 'luna' }, CIAO] },
      quiz: { t: ['Tre domande. Chi sbaglia non viene espulso, viene solo guardato male.', 'Il lago sale. Che cosa sta entrando?'], c: [{ t: 'Pioggia', to: 'no' }, { t: 'Liquidità', to: 'quiz2' }, { t: 'Zuppa di Nonna Cometa', to: 'no' }] },
      quiz2: { t: 'Giusto! Il cielo si accende di aurore. Perché?', u: 'felice', c: [{ t: 'Gli scambi corrono', to: 'quiz3' }, { t: 'È il compleanno di Eco', to: 'no' }, { t: 'Il pianeta arrossisce', to: 'no' }] },
      quiz3: { t: 'Giusto di nuovo! Il pianeta è vicinissimo e salti più in alto. Chi pesa di più?', u: 'sorpreso', c: [{ t: 'Bullone', to: 'no' }, { t: 'Nebula, dopo cena', to: 'no' }, { t: 'I primi dieci', to: 'bravo' }] },
      no: { t: 'Affascinante. Sbagliato, ma affascinante. Dai un’occhiata al tabellone in piazza e riprova quando vuoi.', u: 'dubbio', e: 'pensa' },
      bravo: { t: ['Tre su tre! Il Rift ha un nuovo strumento di misura: tu.', 'Prendi questo cappello. Contiene stelle vere. No, è stoffa, ma non dirlo a nessuno.'], u: 'felice', e: 'applaude', do: ['dai hat 5', 'gemme 30', 'q parallasse ok'] },
      veri: { t: ['Domanda eccellente. Quello che vedi è una simulazione: usa le stesse regole del sito, ma fa correre il tempo. Un ciclo intero dura otto minuti.', 'E nessuno di questi numeri ti dice che cosa fare. Dicono solo che tempo fa.'], e: 'mostra' },
      arcon: { t: 'Giro la manopola… ecco. Questo è il Rift com’era il 16 dicembre 2026, l’ultima lettura che ho nel registro. Quando ne hai abbastanza, torna da me.' },
      arcoff: { t: 'Manopola a posto. Il Rift riprende a respirare.' },
      leggero: { t: 'Perché il pianeta è vicino e tira dalla sua parte. I primi dieci pesano di più, tu pesi di meno. È il momento buono per saltare.' },
      chiacchiera,
    },
  },
  cometa: {
    start: [['!a.cometa', 'primo'], ['q.cometa=corso & pronto', 'pronti'], ['', 'hub']],
    nodes: {
      primo: { t: ['Oh, facce nuove! E questa meraviglia con la coda accesa? Vieni qui, fatti grattare il mento.', 'Due grattini, non di più, poi si offende. Io sono Cometa. Nonna, per tutti.', 'Siamo vicini di casa, sai? Se senti profumo di zuppa, è un invito.'], u: 'felice' },
      hub: { t: '@saluto', c: [PARLA, { t: 'Che cosa bolle in pentola?', to: 'zuppa', if: '!q.cometa', ic: 'star' }, { t: 'Dove trovo le bacche?', to: 'dove', if: 'q.cometa=corso' }, { t: 'Come sei arrivata al Rift?', to: 'storia' }, { t: 'A dopo, nonna.', to: '' }] },
      zuppa: { t: 'Niente, ed è questo il guaio: mi mancano le bacche di luna. Cinque bastano. Crescono sulle Terrazze, basse, e brillano di rosa.', u: 'triste', c: [{ t: 'Le cerco io.', to: 'grazie', do: ['q cometa corso'] }, { t: 'Buona fortuna, nonna.', to: '' }] },
      grazie: { t: 'Cinque, eh. E non mangiarle tutte per strada.', u: 'felice' },
      dove: { t: 'Sulle Terrazze, attorno alle case e su fino alla Soglia. Ne hai {n.bacca} su cinque.' },
      pronti: { t: 'Che profumo! Fammi vedere che cos’hai lì.', u: 'sorpreso', c: [{ t: 'Ecco le tue bacche.', to: 'fatto', do: ['prendi bacca 5'] }, { t: 'Ancora un momento.', to: '' }] },
      fatto: { t: ['Cinque, belle sode. La zuppa adesso si fa da sola: basta guardarla.', 'Questa ghirlanda me l’hanno regalata il primo inverno. A me scende sugli occhi. A te no.', 'E portati a casa una pentola: quando torni c’è sempre qualcosa di caldo.'], u: 'felice', e: 'mostra', do: ['dai hat 9', 'mobile zuppa', 'gemme 25', 'q cometa ok'] },
      storia: { t: 'Dormendo poco. Quando sono scesa io c’era una sola finestra accesa in tutta la colonia, ed era la mia. Adesso guarda: ogni luce è qualcuno che è rimasto.' },
      chiacchiera,
    },
  },
  pixel: {
    start: [['!a.pixel', 'primo'], ['f.battuta & q.pixel!=ok', 'persa'], ['', 'hub']],
    nodes: {
      primo: { t: ['Ehi! Aspetta… no, non ti aspetto. Sono Pixel!', 'Faccio il giro della spiaggia tutto il giorno. Il record è mio, la fatica pure.'], e: 'gioia', u: 'felice', to: 'hub2' },
      hub2: { t: 'Si corre?', c: [{ t: 'Facciamo una gara!', to: 'gara', ic: 'flag' }, { t: 'Magari dopo.', to: '' }] },
      hub: { t: '@saluto', c: [PARLA, { t: 'Facciamo una gara!', to: 'gara', ic: 'flag' }, { t: 'Un consiglio per correre?', to: 'consiglio' }, CIAO] },
      gara: { t: 'Dieci anelli lungo la spiaggia, andata e ritorno. Il mio tempo è {record}. Ci stai?', c: [{ t: 'Via!', to: '', do: ['gara'], ic: 'flag' }, { t: 'Prima mi allaccio le scarpe.', to: '' }] },
      consiglio: { t: 'Tieni premuto Corri, taglia le curve e non fermarti a guardare il panorama. Io mi fermo sempre.' },
      persa: { t: ['Mi hai battuta. Ti ho lasciato un vantaggio. No. Non è vero. Uffa.', 'Tieni, le mie sneakers. Con quelle corri uguale, ma si vede di più.', 'E la coppa. L’avevo fatta per me. Ogni tanto guardala anche da parte mia.'], u: 'triste', e: 'mostra', do: ['dai feet 2', 'dai neck 4', 'mobile coppa', 'gemme 40', 'q pixel ok'] },
      chiacchiera,
    },
  },
  eco: {
    start: [['!a.eco', 'primo'], ['', 'hub']],
    nodes: {
      primo: { t: ['Shh. Senti?', '…Ecco. Il Rift suona da solo. Io gli vado dietro.', 'Eco. Come quella che senti dopo.'], e: 'pensa' },
      hub: { t: '@saluto', c: [PARLA, { t: 'Posso suonare con te?', to: 'insieme', if: 'q.eco!=ok & suona', ic: 'star' }, { t: 'Posso suonare con te?', to: 'dopo', if: '!q.eco & !suona', do: ['q eco corso'], ic: 'star' }, { t: 'Quando suoni?', to: 'quando', ic: 'music' }, { t: 'Da dove prendi le melodie?', to: 'come' }, CIAO] },
      dopo: { t: 'Adesso il palco dorme. Torna quando suono, dalle cinque di sera: ti lascio il posto a sinistra.', u: 'felice' },
      insieme: { t: ['Prendi questa. No, non così. …Ecco, così.', 'Tre accordi, e il quarto lo mette il lago. Senti?', 'Non male. Le zampe sanno più cose di te. Tienila: una chitarra ferma mi mette tristezza.'], u: 'felice', e: 'gioia', do: ['mobile chitarra', 'gemme 15', 'q eco ok'] },
      quando: { t: 'Dalle cinque di sera, sul palco. Più tardi vengono anche gli altri. Vieni: si balla anche senza saper ballare.', u: 'felice' },
      come: { t: 'Quando gli scambi aumentano sento gli arpeggi. Quando il lago cala restano i bassi. Non invento niente: ascolto forte.' },
      chiacchiera,
    },
  },
  ruggine: {
    start: [['!a.ruggine & giu', 'primo2'], ['!a.ruggine', 'primo'], ['q.ruggine=corso & pronto', 'pronti'], ['', 'hub']],
    nodes: {
      primo: { t: ['Non sono casse, è un archivio. Ruggine, piacere.', 'Quando il lago si ritira scendo a cercare rottami. Quando torna, risalgo. Di solito in quest’ordine.'] },
      primo2: { t: ['Oh, piedi nuovi sul fondale! Muoviti, che qui tra poco si nuota.', 'Ruggine. Cerco pezzi. Il lago si porta via le cose e poi le restituisce, un po’ peggio.'], u: 'sorpreso' },
      hub: { t: '@saluto', c: [PARLA, { t: 'Ti aiuto a cercare.', to: 'vai', if: '!q.ruggine', do: ['q ruggine corso'], ic: 'star' }, { t: 'Quanti ne mancano?', to: 'quanti', if: 'q.ruggine=corso' }, CIAO] },
      vai: { t: 'Quattro rottami, sparsi sul fondale: fanno scintille arancioni. Se torna l’acqua pazienza, ti aspettano alla prossima secca.', u: 'felice' },
      quanti: { t: 'Ne hai {n.rottame} su quattro. Scintille arancioni, sul fondo del lago: non puoi sbagliare.' },
      pronti: { t: 'Quattro! E uno è quasi dritto!', u: 'sorpreso', c: [{ t: 'Tutti tuoi.', to: 'fatto', do: ['prendi rottame 4'] }, { t: 'Me li guardo ancora un po’.', to: '' }] },
      fatto: { t: ['Prenditi l’elmetto di riserva. Ha visto più fondali lui di me.', 'E questa è la teca del primo che ho trovato. In casa mia non ci sta più niente: tienila tu.'], e: 'mostra', u: 'felice', do: ['dai hat 7', 'mobile casco', 'gemme 40', 'q ruggine ok'] },
      chiacchiera,
    },
  },
};
/** saluti secondo l'ora; "amico" si aggiunge quando ci si conosce bene (amicizia da 3 in su) */
export const SALUTI = {
  orione: { mattina: ['Buongiorno, {nome}. Colonia in ordine, per ora.', 'Già in giro? Mi piace.'], giorno: ['{nome}. Tutto bene?', 'Dimmi pure.'], sera: ['Bella serata, eh?', 'Le finestre sono quasi tutte accese.'], amico: ['Ah, {nome}. Speravo che passassi.'] },
  vega: { mattina: ['Buongiorno! Girati un attimo. Ecco, perfetto.', 'Eccoti! Ho appena stirato il mattino.'], giorno: ['Che cosa cuciamo oggi?', 'Entra, entra. Cioè, resta fuori: dentro è un disastro.'], sera: ['Stasera si balla. Hai qualcosa da mettere?'], amico: ['{nome}! Il mio appendiabiti preferito.'] },
  bullone: { mattina: ['Aperto. Più o meno.', 'Buongiorno. Occhio al gradino, l’ho aggiustato io.'], giorno: ['Guarda pure, non mordo. Di solito.', 'Cerchi qualcosa o ti sei perso anche tu un cacciavite?'], sera: ['Stasera niente martello. L’ha detto Eco.'], amico: ['Oh, {nome}. Per te lo sconto c’è. Su che cosa, non lo so.'] },
  marea: { mattina: ['L’acqua stamattina ha buone maniere.'], giorno: ['Il lago ha tempo. Tu?', '{nome}. Vieni a vedere.'], sera: ['Siediti, se vuoi. Di sera il lago parla più piano.'], amico: ['Ti ho sentito arrivare: conosco i tuoi passi sulle assi.'] },
  parallasse: { mattina: ['Che ora è? No, non dirmelo.'], giorno: ['Sì? Ah, sei tu.', 'Non toccare niente. Ciao!'], sera: ['Buon… giorno? Sera? Per me comincia adesso.', '{nome}! Guarda su. No, più su.'], amico: ['La mia assistente preferita! E tu, {nome}. Parlavo con Nebula.'] },
  cometa: { mattina: ['Buongiorno, tesoro. Hai dormito?', 'Vieni, siediti un momento.'], giorno: ['Dimmi, tesoro.', 'Oh, {nome}. Fatti guardare.'], sera: ['Copriti, che l’aria viene dal pianeta.'], amico: ['Ecco la mia compagnia preferita. E Nebula, naturalmente.'] },
  pixel: { mattina: ['Riscaldamento? Mai fatto.'], giorno: ['Ehi, {nome}! Ti muovi?', 'Dieci secondi. Poi riparto.'], sera: ['Le gambe dicono basta. La musica dice ancora.'], amico: ['{nome}! Finalmente una sfida seria.'] },
  eco: { mattina: ['Mm. Presto.'], giorno: ['Ciao. Parla piano, sto accordando.', '{nome}. Hai un bel ritmo, quando cammini.'], sera: ['Questa era per te.', 'Pausa. Due minuti.'], amico: ['{nome}. Mancava la tua nota.'] },
  ruggine: { mattina: ['Occhio a dove metti i piedi: lì c’è un ingranaggio. Credo.'], giorno: ['Svelto, che l’acqua ha orecchie.', 'Oh, {nome}. Hai trovato qualcosa?'], sera: ['Al buio si cerca con le zampe.'], amico: ['Ti ho tenuto da parte una molla. È la più bella che ho.'] },
};
/** chiacchiere: [condizione, frase] */
export const CHIACCHIERE = {
  orione: [['', 'Prima di stare a terra pilotavo. Atterravo benissimo. Era il decollo che mi dava pensieri.'], ['', 'Ogni sera conto le finestre accese. Quando ci sono tutte, vado a dormire anch’io.'], ['', 'La fontana l’abbiamo montata al contrario tre volte. La quarta ha funzionato, e nessuno l’ha più toccata.'], ['', 'Dicono che comando io. In realtà faccio il caffè e guardo il cielo.'], ['fase=secca', 'Quando il lago è basso mi viene voglia di mettere in ordine. Poi passa.'], ['fase=risalita', 'L’acqua che sale fa un rumore preciso. Sembra qualcuno che versa il tè.'], ['fase=piena', 'Con il lago pieno si sta tutti più tranquilli. Anche la fontana, credo.'], ['fase=riflusso', 'Il riflusso non è una brutta notizia. È solo il lago che riprende fiato.'], ['aurora', 'Quando c’è l’aurora nessuno guarda dove mette i piedi. L’altra sera Bullone è finito nella fontana.'], ['a.orione>=3', 'A te lo posso dire: il mantello serve più che altro a nascondere una toppa.'], ['a.orione>=4', 'Da quando ci sei il giro dei saluti dura il doppio. È un complimento.']],
  vega: [['', 'Dicono che l’abito non fa il gatto. Chi lo dice non ha mai provato un buon cappotto.'], ['', 'Taglio tutto a occhio. Il metro lo uso per i clienti che si muovono troppo.'], ['', 'Orione porta lo stesso giubbotto da quando lo conosco. Gliel’ho rifatto identico quattro volte: non se n’è mai accorto.'], ['', 'Il viola sta bene a chiunque. Non è un’opinione, è geologia: guarda le rocce.'], ['fase=piena', 'Con l’acqua alta mi chiedono solo cose con il cappuccio. Chissà perché.'], ['fase=secca', 'Quando il lago si ritira la gente torna con le scarpe piene di sabbia. Io le scuoto e ci faccio i bottoni.'], ['aurora', 'Guarda che cielo. E poi mi chiedono da dove prendo i colori.'], ['a.vega>=3', 'Vuoi un segreto? Il primo vestito che ho fatto aveva tre maniche. Lo tengo ancora.'], ['a.vega>=4', 'Quando esci con una cosa mia faccio finta di niente. Poi ti guardo dalla finestra.']],
  bullone: [['', 'Ogni cosa ha la sua vite. Il difficile è accorgersi che ne manca una.'], ['', 'Ho contato le assi del molo: novantadue. Io ne avevo messe novantuno.'], ['', 'Una volta ho aggiustato l’aurora. No, non è vero. Però ci sono andato vicino.'], ['', 'La campanella della porta è mezzo tono sotto. Eco dice che è perfetta così.'], ['fase=secca', 'Lago basso, affari calmi. Ne approfitto per contare le viti. Sono a tremila e qualcosa.'], ['fase=piena', 'Quando il lago è pieno entra gente che non deve comprare niente. La mia preferita.'], ['aurora', 'Bella, l’aurora. Però se cade qualcosa, chi raccoglie? Io.'], ['a.bullone>=3', 'Con te parlo volentieri: non tocchi tutto quello che c’è sullo scaffale.'], ['a.bullone>=4', 'Ti ho fatto una copia della chiave del magazzino. Non apre niente, ma è il pensiero.']],
  marea: [['', 'Il molo scricchiola in quattro punti. Li salto tutti, anche di notte.'], ['', 'Nebula cammina sull’acqua come se fosse una cosa normale. Per lei lo è.'], ['', 'Ho provato a insegnare a Bullone a nuotare. Galleggia. È già qualcosa.'], ['fase=secca', 'Ecco il fondo. Strano, vero? Sembra un posto dove eravamo già stati.'], ['fase=risalita', 'Ogni palmo d’acqua è qualcuno che ha messo la sua parte.'], ['fase=piena', 'Pieno. Se ti tuffi adesso, prima guarda il pianeta riflesso: dura un attimo.'], ['fase=riflusso', 'Scende. C’è chi si spaventa. Io raccolgo conchiglie.'], ['aurora', 'Quando c’è l’aurora il lago ne ha due: una sopra e una sotto.'], ['a.marea>=3', 'Da quando passi, mi sono accorta che guardavo solo l’acqua. Adesso guardo anche il sentiero.']],
  parallasse: [['', 'Dormo di giorno. Il sole è una stella troppo invadente.'], ['', 'Ho scoperto una cometa. Era Nonna Cometa che scendeva le scale con una torcia.'], ['', 'L’errore di misura è un amico: ti dice quanto sei lontano da casa.'], ['', 'Se guardi il pianeta con un occhio solo, si offende. L’ho verificato tre volte.'], ['aurora', 'Guarda! Ogni piega di luce è una fila di scambi. Bellissima. E rumorosissima, se avessi le orecchie giuste.'], ['luna', 'Oggi siamo tutti un po’ più leggeri. Bullone dice di no, ma la bilancia parla chiaro.'], ['fase=secca', 'Con il lago basso il riflesso è corto. Le stelle ci stanno strette.'], ['fascia=notte', 'Le tre di notte sono l’ora migliore. Non c’è nessuno che chiede che ore sono.'], ['a.parallasse>=3', 'Ti ho dedicato un sasso. Orbitava qui vicino, era libero.']],
  cometa: [['', 'Hai mangiato? Non rispondere subito, pensaci.'], ['', 'Alla mia età si cammina piano e si arriva sempre in tempo.'], ['', 'Ho insegnato a Eco a contare fino a quattro. Il resto l’ha fatto da solo.'], ['', 'Queste scale le hanno fatte per farmi un dispetto. Le gambe però ringraziano.'], ['fase=piena', 'Il lago pieno è come una pentola piena: mette allegria a tutti.'], ['fase=riflusso', 'L’acqua che scende porta via i pensieri. Tieni pronti quelli che non ti servono.'], ['fascia=sera', 'Questa è la mia ora preferita: quella in cui si accendono le finestre.'], ['aurora', 'Ai miei tempi l’aurora si guardava in silenzio. Adesso anche, ma con la zuppa.'], ['a.cometa>=3', 'Ti ho messo da parte un posto a tavola. È quello che non dondola.'], ['a.cometa>=4', 'Sai che cosa mi piace di te? Che torni.']],
  pixel: [['', 'Ho contato i miei passi. Poi ho perso il conto. Poi ho perso anche le scarpe.'], ['', 'Nebula corre forte, eh? Ma si ferma per i fiori. Errore da principianti.'], ['', 'Il segreto è non pensarci. Il problema è che adesso ci stai pensando.'], ['fase=secca', 'Con il lago basso la spiaggia è il doppio! Più pista per tutti!'], ['fase=piena', 'Il lago mi ha mangiato la corsia interna. Gliela lascio, per oggi.'], ['luna', 'Senti come si salta? Il pianeta tifa per noi!'], ['aurora', 'Corro meglio quando il cielo fa il tifo.'], ['a.pixel>=3', 'Se devo perdere, preferisco perdere con te. Ma non succede. Quasi.']],
  eco: [['', 'Il silenzio è una nota lunga.'], ['', 'Le corde nuove fanno le smorfiose. Dopo tre sere diventano amiche.'], ['', 'Bullone tiene il tempo con il martello. Non glielo dire, che poi smette.'], ['', 'Ho scritto una canzone per la fontana. Dice sempre la stessa cosa, ma la dice bene.'], ['fase=secca', 'Acqua bassa, voce bassa.'], ['fase=piena', 'Con il lago pieno il suono arriva fino alla Soglia. E torna indietro.'], ['aurora', 'Stasera il cielo è in la maggiore.'], ['a.eco>=3', 'C’è una strofa in cui passi tu. Non ti dico quale.']],
  ruggine: [['', 'Una vite arrugginita è una vite con esperienza.'], ['', 'Ho trovato tre stivali sinistri. Qualcuno, da qualche parte, gira in tondo.'], ['', 'Bullone dice che riempio il retro di ferraglia. Io dico che arredo.'], ['fase=secca', 'Parlo veloce perché l’acqua torna. Anzi: smetto di parlare.'], ['fase=piena', 'Là sotto, adesso, si sta spostando tutto. È come mescolare un cassetto.'], ['fase=riflusso', 'Ancora un pochino e si scende. Hai gli stivali?'], ['aurora', 'Con l’aurora il metallo canta. Piano, ma canta.'], ['a.ruggine>=3', 'Se trovi qualcosa di bello e non sai che cos’è, portamelo. Non lo so neanch’io, ma siamo in due.']],
};
/** quando si consegna un pacco di Bullone */
export const PACCHI = {
  orione: 'Un pacco? Ah, le lampadine di ricambio. Una finestra spenta mi toglie il sonno. Grazie.', vega: 'I bottoni! Finalmente. Stavo per usare dei biscotti.', marea: 'La corda nuova. Quella vecchia l’ha presa il lago, ma con garbo.', parallasse: 'Per me? La lente! Che strano, la vedo benissimo anche senza… ah no, ce l’ho in mano.', cometa: 'Oh, le spezie! Vieni qui che ti do… no, la zuppa non è pronta. Tieni questi.', pixel: 'Lacci nuovi! I miei li ho finiti ieri. Sì, si finiscono.', eco: 'Corde. Le mie hanno deciso di riposare. Grazie.', ruggine: 'Un magnete! Oh, che bel magnete. Occhio alla cerniera.',
};
