// Dialoghi come grafo di dati. L'identificativo di una battuta è "personaggio.nodo".
// Condizioni ("if"): termini uniti da " & ", per esempio "passo>=3 & !f.vega & fase=secca". Costi ed effetti stanno sulla scelta ("do") o su nodi che si vedono una volta sola.
// Variabili: tappa, passo, fase, aurora, grotta, porta, luna, arc, gemme, semi, salutati, n.<contatore>, f.<fatto>, s.<stella>, q.<missione>, casa (arredi posati)
export const D = {
  orione: {
    start: [['tappa=colonia', 'ciao'], ['tappa=casa', 'vai'], ['tappa=cuccia', 'vai'], ['tappa=marea', 'molo'], ['passo>=6 & !s.folla & salutati>=5', 'stella'], ['f.finale', 'dopo'], ['', 'hub']],
    nodes: {
      ciao: { t: ['Luci accese in tutta la colonia, e arrivi tu con una gatta dalla coda di fiamma. Direi che ti aspettavamo.', 'Sono Orione. Qui siamo tutti esploratori: ognuno di noi è sceso un giorno con un modulo come il tuo.', 'E lei? Le hai già dato un nome?'], c: [{ t: 'Si chiama Nebula.', to: 'nome1' }, { t: 'Mi sa che è lei che ha scelto me.', to: 'nome2' }] },
      nome1: { t: 'Nebula. Le sta bene: sembra uscita da lassù.', to: 'casa' },
      nome2: { t: 'Con i gatti va sempre così. Allora la chiamerò Nebula, come la nuvola che si è accesa quando siete arrivati.', to: 'casa' },
      casa: { t: ['Vi serve un tetto. La prima capsula delle Terrazze è vuota: da oggi è vostra.', 'Questa cuccia è per lei. Mettila dove ti pare, tanto poi dormirà sul tuo letto.'], do: ['arredo cuccia 1', 'arredo pouf 1', 'gemme 20', 'tappa casa'] },
      vai: { t: 'Le Terrazze sono dietro l’Emporio, su per il sentiero. La vostra capsula è la prima. Se ti perdi, chiedi a Nebula di fare strada.' },
      molo: { t: 'Sistemata la casa? Allora scendi al molo. Marea vuole parlarti del lago, e di quello che c’è sotto il ponte.' },
      stella: { t: ['Lo sai che ormai ti salutano tutti per primi?', 'Tieni. L’ho trovata cucita dentro la mia tuta, il giorno in cui sono arrivato. Non ho mai capito a che cosa servisse. Tu sì.'], do: ['stella folla'] },
      dopo: { t: 'Una stanza calda, là sotto, per tutto questo tempo. E noi a guardare il lago dall’alto. Grazie di avercelo raccontato.', to: 'hub' },
      hub: { t: 'Dimmi pure.', c: [
        { t: 'Sai qualcosa di una stella?', to: 'indizio', if: 'passo>=6 & !s.folla' }, { t: 'Chi sono gli esploratori?', to: 'chi' }, { t: 'Che cos’è quel totem?', to: 'totem' }, { t: 'Perché certe tute sono d’oro?', to: 'oro' }, { t: 'A dopo.', to: '' }] },
      indizio: { t: ['Una ce l’ho io. Ma la do a chi conosce la colonia: saluta almeno cinque esploratori. Per ora sei a {salutati}.', 'Chi ha la tuta d’oro è appena sbarcato e non conosce nessuno: vale doppio.'], to: 'hub' },
      chi: { t: 'Uno per ogni persona che tiene NCAT. Quando il numero cresce ne sbarca uno nuovo; quando cala, qualcuno riparte. Per questo la piazza non è mai uguale.', to: 'hub' },
      totem: { t: 'Il Rift in miniatura. L’acqua è la liquidità, la corona di luce sono gli scambi, i puntini siamo noi e la sfera in cima sono i primi dieci. Se lo sai leggere, sai già dove andare.', to: 'hub' },
      oro: { t: 'Appena arrivati. La tuta resta dorata per un minuto o poco più, poi si abitua all’aria di qui.', to: 'hub' },
    },
  },
  marea: {
    start: [['tappa=marea', 'ciao'], ['passo<5', 'presto'], ['f.finale', 'dopo'], ['', 'hub']],
    nodes: {
      presto: { t: 'Il lago è bello, vero? Prima trova Orione, su in colonia. Poi torna: io non mi muovo.' },
      ciao: { t: ['Ferma lì. Prima di guardare me, guarda l’acqua.', 'Sale quando entra liquidità, scende quando esce. Nessuno la comanda. Si impara a leggerla.', 'Sotto il ponte c’è una porta. Quando il lago si ritira la vedi intera: tre stelle, un arco e una luna. Ma i pezzi non ci sono più.'], c: [{ t: 'E dove sono finiti?', to: 'dove' }, { t: 'Chi l’ha costruita?', to: 'chi' }] },
      chi: { t: 'Nessuno di noi. C’era già quando è sceso il primo modulo. Nebula la guarda come se la conoscesse.', to: 'dove' },
      dove: { t: ['Una stella è nella grotta dietro la cascata. Una sulla Soglia, dove finiscono le aurore. Una ce l’ha Orione. La luna sta in cima al Grande Arco.', 'Non si prendono tutte nello stesso momento: con il lago pieno nuoti fino alla grotta. Quando gli scambi corrono, l’aurora diventa un ponte. Quando il pianeta è vicino pesi meno, e salti più in alto.', 'Il quadrante in alto a sinistra ti dice che cosa è aperto adesso. Il resto è pazienza.'], do: ['tappa stelle', 'segna marea', 'gemme 15'] },
      dopo: { t: 'Adesso, quando guardo l’acqua, so che sotto c’è una finestra accesa. Cambia tutto.', to: 'hub' },
      hub: { t: 'Il lago ha tempo. Tu?', c: [
        { t: 'Quando si scende al fondale?', to: 'secca' }, { t: 'Come arrivo alla grotta?', to: 'grotta', if: '!s.acqua' }, { t: 'Che cosa vuol dire “liquidità”?', to: 'liq' }, { t: 'A dopo.', to: '' }] },
      secca: { t: 'Quando il livello va sotto i due metri. Guarda il galleggiante arancione accanto al molo, oppure apri l’Andamento: lì c’è anche quello che sta per succedere.', to: 'hub' },
      grotta: { t: 'A lago pieno, tuffati dal molo e nuota dritto verso la cascata. Passa sotto il getto: dietro c’è un pavimento asciutto. Nebula ti sale in testa, non preoccuparti.', to: 'hub' },
      liq: { t: 'Quello che sta nella vasca e permette agli altri di comprare e vendere senza agitare tutto. Tanta acqua, poche onde. Poca acqua, basta un sasso.', to: 'hub' },
    },
  },
  vega: {
    start: [['!f.vega', 'ciao'], ['q.fili=on & semi>=8', 'pronti'], ['', 'hub']],
    nodes: {
      ciao: { t: ['Fermo lì, non ti muovere. Quella tuta ti tira sulle spalle.', 'Ecco. Un maglione a righe, come la coda di Nebula: così si vede subito che siete una squadra.'], do: ['dai top 2', 'segna vega'], to: 'hub' },
      pronti: { t: 'Otto semi d’oro! Li sento frusciare da qui.', c: [{ t: 'Tieni: otto semi per il mantello.', to: 'fatto', do: ['semi -8'] }, { t: 'Aspetta, li tengo ancora un po’.', to: 'hub' }] },
      fatto: { t: ['Dammi un attimo… filo… ago… luce…', 'Fatto. Mantello d’aurora: cambia colore quando corri. L’ho provato sul manichino e il manichino si è emozionato.'], do: ['dai back 8', 'q fili ok', 'gemme 40'], to: 'hub' },
      hub: { t: 'Che cosa cuciamo oggi?', c: [
        { t: 'Fammi vedere i vestiti.', to: '', do: ['apri vestiario vega'], ic: 'shirt' }, { t: 'A che cosa stai lavorando?', to: 'fili', if: '!q.fili' }, { t: 'Quanti semi servono ancora?', to: 'quanti', if: 'q.fili=on' }, { t: 'A dopo.', to: '' }] },
      fili: { t: 'Un mantello di fili d’aurora. Mi servono otto semi d’oro: cadono dal cielo quando le luci si accendono. Me li porti?', c: [{ t: 'Ci penso io.', to: 'grazie', do: ['q fili on'] }, { t: 'Magari più tardi.', to: 'hub' }] },
      grazie: { t: 'Guarda in alto e corri. Restano accesi poco.' },
      quanti: { t: 'Ne hai {semi} su otto. Quando in alto a sinistra si illumina l’aurora, è il momento.', to: 'hub' },
    },
  },
  bullone: {
    start: [['!f.bullone', 'ciao'], ['', 'hub']],
    nodes: {
      ciao: { t: ['Bullone, Emporio. Se è rotto lo aggiusto, se è intero lo vendo.', 'Casa nuova? Allora questo tavolino te lo regalo. Ha tutte e quattro le gambe, le ho contate.'], do: ['arredo tavolino 1', 'segna bullone'], to: 'hub' },
      hub: { t: 'Guarda pure, non mordo. Di solito.', c: [
        { t: 'Che cosa vendi?', to: '', do: ['apri negozio'], ic: 'sofa' }, { t: 'Come si arreda la capsula?', to: 'come' }, { t: 'Si può ingrandire la casa?', to: 'grande' }, { t: 'A dopo.', to: '' }] },
      come: { t: 'Compri qui, entri in casa, premi “Arreda”. Trascini, giri, cambi colore. Se non ti piace lo rimetti via: non si perde niente, nemmeno le viti.', to: 'hub' },
      grande: { t: 'Sì: dentro casa, in “Arreda”, alla voce Struttura. Lì cambi anche muri, pavimento e l’aspetto della capsula da fuori.', to: 'hub' },
    },
  },
  parallasse: {
    start: [['!f.parallasse', 'ciao'], ['q.lettura=on & n.lettura>=3', 'letti'], ['', 'hub']],
    nodes: {
      ciao: { t: ['Shh. Il pianeta sta respirando.', 'Quattro strumenti: lago, aurore, esploratori, pianeta. Quattro numeri: liquidità, volume, chi tiene NCAT, quanto pesano i primi dieci.', 'La colonia ha tre tabelloni che li mostrano. Però nessuno li legge mai tutti e tre.'], do: ['segna parallasse'], to: 'hub' },
      letti: { t: ['Tutti e tre? E dicono la stessa cosa? Magnifico. È la definizione di uno strumento che funziona.', 'Ti spetta un telescopio. Puntalo dalla finestra e guarda dove vuoi: l’universo non si offende.'], do: ['arredo telescopio 1', 'q lettura ok', 'gemme 40'], to: 'hub' },
      hub: { t: 'Sì? Ah, sei tu.', c: [
        { t: 'Li leggo io, i tabelloni.', to: 'lettura', if: '!q.lettura' }, { t: 'Quali tabelloni mi mancano?', to: 'quali', if: 'q.lettura=on & n.lettura<3' }, { t: 'I numeri sono veri?', to: 'veri' }, { t: 'Sintonizza sull’ultima lettura vera.', to: 'arcon', if: '!arc', do: ['arc on'] }, { t: 'Torna alla simulazione.', to: 'arcoff', if: 'arc', do: ['arc off'] }, { t: 'Perché oggi mi sento più leggero?', to: 'leggero', if: 'luna' }, { t: 'A dopo.', to: '' }] },
      lettura: { t: 'Approdo, piazza, e quello qui dietro. Avvicinati e leggi con calma. Poi torna a riferire.', do: ['q lettura on'] },
      quali: { t: 'Ne hai letti {n.lettura} su tre. Sono grandi, luminosi, e stanno all’Approdo, in piazza e accanto all’osservatorio.', to: 'hub' },
      veri: { t: ['Domanda eccellente. Quello che vedi è una simulazione: usa le stesse regole del sito, ma fa correre il tempo. Un ciclo completo dura otto minuti.', 'Se vuoi, giro la manopola e il Rift mostra l’ultima lettura vera che ho nel registro, quella del 16 dicembre.'], to: 'hub' },
      arcon: { t: 'Ecco. Lago quasi asciutto, cielo buio, un pianeta enorme. È com’era il Rift il 16 dicembre 2026. Quando ne hai abbastanza, torna da me.' },
      arcoff: { t: 'Manopola a posto. Il Rift riprende a respirare.' },
      leggero: { t: 'Perché il pianeta è vicino e tira dalla sua parte. I primi dieci pesano di più, tu pesi di meno. È il momento buono per saltare sul Grande Arco.', to: 'hub' },
    },
  },
  cometa: {
    start: [['!f.cometa', 'ciao'], ['q.zuppa=on & n.bacche>=5', 'ecco'], ['', 'hub']],
    nodes: {
      ciao: { t: ['Oh, i vicini nuovi! E questa meraviglia con la coda accesa? Vieni qui, fatti grattare il mento. Due grattini, non di più, poi si offende.', 'Entrerei a salutarvi come si deve, ma ho la zuppa sul fuoco e mi mancano le bacche lunari.'], do: ['segna cometa'], to: 'hub' },
      ecco: { t: ['Cinque, belle sode. Hai le mani d’oro. O le zampe.', 'Il pentolone te lo lascio: tienilo caldo e avrai sempre qualcuno a cena.'], do: ['arredo zuppa 1', 'q zuppa ok', 'gemme 30'], to: 'hub' },
      hub: { t: 'Dimmi, tesoro.', c: [
        { t: 'Le cerco io, le bacche.', to: 'bacche', if: '!q.zuppa' }, { t: 'Dove trovo le bacche?', to: 'dove', if: 'q.zuppa=on & n.bacche<5' }, { t: 'Come hai conosciuto le stelle?', to: 'storia' }, { t: 'A dopo, nonna.', to: '' }] },
      bacche: { t: 'Cinque bastano. Crescono sulle Terrazze, basse, e brillano di rosa. Non mangiarle tutte per strada.', do: ['q zuppa on'] },
      dove: { t: 'Lungo le tre Terrazze, fino in cima. Ne hai {n.bacche} su cinque.', to: 'hub' },
      storia: { t: 'Dormendo poco. Quando sono arrivata io c’era una finestra accesa in tutta la colonia, ed era la mia. Adesso guarda: ogni luce è qualcuno che è rimasto.', to: 'hub' },
    },
  },
  pixel: {
    start: [['!f.pixel', 'ciao'], ['', 'hub']],
    nodes: {
      ciao: { t: ['Ehi! Dodici anelli, un giro del lago, un solo record: il mio.', 'Un minuto e trentacinque. L’ho fatto con una scarpa slacciata.'], do: ['segna pixel'], to: 'hub' },
      hub: { t: 'Si corre?', c: [{ t: 'Pronti, via!', to: '', do: ['gara'], ic: 'flag' }, { t: 'Che cosa si vince?', to: 'premi' }, { t: 'Un consiglio?', to: 'consiglio' }, { t: 'Dopo.', to: '' }] },
      premi: { t: 'Se arrivi in fondo, medaglia e coppa. Se mi batti ti do le mie sneakers. Tanto non succede.', to: 'hub' },
      consiglio: { t: 'Tieni premuto il salto per planare, taglia le curve e non fermarti a raccogliere cristalli. Io mi fermo sempre.', to: 'hub' },
    },
  },
  eco: {
    start: [['!f.eco', 'ciao'], ['', 'hub']],
    nodes: {
      ciao: { t: ['Il Rift suona da solo. Io gli vado dietro.', 'Quando gli scambi aumentano entrano gli arpeggi. Quando il lago cala restano i bassi. Ascolta.'], do: ['segna eco'], to: 'hub' },
      hub: { t: 'Hai orecchio?', c: [{ t: 'Fammi provare le piastre.', to: '', do: ['note'], ic: 'music', if: 'q.note!=ok' }, { t: 'Suoniamo ancora.', to: '', do: ['note'], ic: 'music', if: 'q.note=ok' }, { t: 'Come funziona?', to: 'come' }, { t: 'Cambia musica.', to: '', do: ['apri menu'] }, { t: 'A dopo.', to: '' }] },
      come: { t: 'Io accendo le piastre davanti al palco, tu ci sali sopra nello stesso ordine. Tre giri, sempre più lunghi. Se li fai tutti, una delle mie chitarre è tua.', to: 'hub' },
    },
  },
  ruggine: {
    start: [['!f.ruggine', 'ciao'], ['q.rottami=on & n.rottami>=4', 'ecco'], ['', 'hub']],
    nodes: {
      ciao: { t: ['Oh, piedi nuovi sul fondale! Muoviti, che qui tra poco si nuota.', 'Vado a pezzi. Cioè: cerco pezzi. Il lago si porta via le cose e poi le restituisce, un po’ peggio.'], do: ['segna ruggine'], to: 'hub' },
      ecco: { t: ['Quattro! E uno è quasi dritto!', 'Prenditi l’elmetto di riserva. Ha visto più fondali lui di me. Ce n’è uno anche per la mensola di casa.'], do: ['dai hat 7', 'arredo casco 1', 'q rottami ok', 'gemme 50'], to: 'hub' },
      hub: { t: 'Svelto, che l’acqua ha orecchie.', c: [{ t: 'Ti aiuto a cercare.', to: 'vai', if: '!q.rottami' }, { t: 'Quanti ne mancano?', to: 'quanti', if: 'q.rottami=on & n.rottami<4' }, { t: 'Che cosa c’è dietro la porta?', to: 'porta' }, { t: 'A dopo.', to: '' }] },
      vai: { t: 'Quattro rottami, sparsi qui attorno: fumano di scintille arancioni. Se torna l’acqua pazienza, ti aspettano alla prossima secca.', do: ['q rottami on'] },
      quanti: { t: 'Ne hai {n.rottami} su quattro. Scintille arancioni, non puoi sbagliare.', to: 'hub' },
      porta: { t: 'Mai aperta. Però d’inverno la pietra è tiepida. Io la mano ce l’appoggio sempre.', to: 'hub' },
    },
  },
};
// Ricordi: otto frammenti sparsi. Ognuno restituisce un'illustrazione ufficiale di Nebula Cat da appendere in casa.
export const RICORDI = [
  { id: 'soglia', nome: 'La Soglia', t: 'Una roccia, due lune, il lago in fondo. Nebula guarda lontano e non ha paura.' },
  { id: 'finestra', nome: 'Prima finestra', t: 'Una sola finestra accesa in tutta Orbit-07. Qualcuno, dentro, sta aspettando.' },
  { id: 'osservatorio', nome: 'Osservatorio', t: 'Le correnti del Rift disegnano strade di luce. Dall’alto si vedono tutte.' },
  { id: 'cristalli', nome: 'Corsa dei cristalli', t: 'Quattro zampe, zero freni.' },
  { id: 'acqua', nome: 'Acqua del Rift', t: 'Nebula beve un sorso. Il lago, per educazione, sta fermo.' },
  { id: 'ricompense', nome: 'Semi di luce', t: 'Ci ha provato per mezz’ora. Ne ha preso uno. È stata una bella mezz’ora.' },
  { id: 'ponte', nome: 'Sul ponte', t: 'Sotto il ponte, tre stelle e una luna. Lei le ha viste per prima.' },
  { id: 'galassia', nome: 'Galassia', t: 'Una visione. Una comunità. Infinite possibilità.' },
];
