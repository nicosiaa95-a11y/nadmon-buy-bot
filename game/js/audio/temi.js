// Le musiche del Rift, scritte per questo gioco. Melodie in notazione ABC (un'unità = una croma), accordi per battuta.
// Ogni tema: tono, bpm, swing, crome per battuta, sezioni A/B (accordi, canto), finale di A, chiusura, chi suona che cosa.
// voci = strumento del canto e ottave di spostamento, a rotazione · acc = [strumento, disegno] · contro = tappeto · luci = note alte quando il Rift è pieno
export const TEMI = {
  nebula: { n: 'Nebula', tono: 'F', bpm: 84, swing: .10, B8: 8, voci: [['fisarmonica', 0], ['vibrafono', 0], ['flauto', 1]], acc: ['chitarra', 'pizzico'], bas: 'calmo', rit: 'spazzole', contro: 'archi', luci: 'carillon',
    A: ['Fmaj9 | Dm9 | Bbmaj9 | C9sus | Am7 | Dm9 | Gm9 | C13', 'C D F2 A4 | G2 F D4 z | C D F2 G4 | A3 G C4 | C D E2 A2 c2 | A3 F D4 | D F G2 F2 D F | G6 z2'],
    A2: ['Gm9 C13 | F69', 'D F G2 A2 G F | F6 z2'],
    B: ['Bbmaj9 | C6 | Am7 | Dm9 | Gm9 | C9sus | Fmaj9 | Gm9 C13', 'd4 c2 B2 | c3 G A4 | E G c4 A2 | F6 z2 | D F B2 A4 | G2 A B c4 | A6 z2 | z4 A2 G2'],
    F: ['Gm9 C13 | F69', 'D F G2 A2 c2 | f8'] },
  mattina: { n: 'Zampe nell’erba', tono: 'G', bpm: 98, swing: .14, B8: 8, voci: [['marimba', 1], ['flauto', 0], ['kalimba', 0]], acc: ['chitarra', 'pizzico'], bas: 'calmo', rit: 'mani', contro: 'archi', luci: 'kalimba',
    A: ['G69 | Em9 | Cmaj9 | D9sus | G69 | Bm7 | Cmaj9 D13 | G69', 'D2 G A B2 z B | A G E4 z2 | E G A B G4 | A4 z2 D E | G2 B d2 z B d | d B A F4 z | E G c B A2 F A | G6 z2'],
    A2: ['Cmaj9 D13 | G69', 'E G c B A2 F A | G4 z2 D E'],
    B: ['Cmaj7 | Bm7 | Am9 | G69 | Cmaj7 | Bm7 | Am9 | D13', 'e4 d2 B2 | d3 B F4 | c2 B A E4 | D2 G2 B4 | e2 f g2 e d2 | d2 B2 F2 B2 | c B A c e4 | d4 z2 D E'],
    F: ['Cmaj9 D13 | G69', 'E G c B A2 d2 | g8'] },
  pomeriggio: { n: 'Approdo', tono: 'C', bpm: 118, swing: 0, B8: 8, voci: [['flauto', 1], ['vibrafono', 0], ['fisarmonica', 0]], acc: ['chitarra', 'bossa'], bas: 'bossa', rit: 'bossa', contro: 'archi', luci: 'vibrafono',
    A: ['Cmaj9 | C69 | Dm9 | G13 | Em7 | A7b9 | Dm9 | G13', 'z E G B2 A G2 | E6 z2 | z F A c2 B A2 | E5 D E F | G3 E B,4 | ^C3 E G4 | F2 A2 c2 e2 | d6 z2'],
    A2: ['Dm9 G13 | C69', 'F A c2 B2 A2 | G6 z2'],
    B: ['Fmaj9 | Fm6 | Em7 | Am9 | Dm9 | G13 | Cmaj9 | G9sus', 'A3 G A4 | _A3 G F4 | G3 F E4 | C2 E2 A4 | A3 G F4 | B,2 D2 F4 | E6 z2 | z4 F2 E2'],
    F: ['Dm9 G13 | C69', 'F A c2 B2 d2 | e8'] },
  sera: { n: 'Lampade basse', tono: 'Ab', bpm: 74, swing: .26, B8: 8, voci: [['vibrafono', 0], ['chitarra', 0], ['flauto', 0]], acc: ['piano', 'tappeto'], bas: 'calmo', rit: 'sera', contro: 'archi', luci: 'carillon',
    A: ['Dbmaj9 | Cm7 | Bbm9 | Abmaj9 | Dbmaj9 | Cm7 | Bbm9 | Eb9sus', 'F2 A c2 B A2 | G5 z E G | F2 A c2 B A2 | E6 z2 | A2 c e2 d c2 | B5 z G B | A2 F2 D2 F2 | B,2 D2 F4'],
    A2: ['Bbm9 Eb13 | Ab69', 'A2 F2 G2 F2 | E6 z2'],
    B: ['Fm9 | Bb13 | Ebmaj9 | Cm7 | Fm9 | Dbm6 | Abmaj9 | Eb9sus', 'c4 B2 A2 | G4 F2 =D2 | F2 G2 B4 | G6 z2 | A2 c2 e2 c2 | B4 A2 _F2 | E6 z2 | z4 D2 C2'],
    F: ['Bbm9 Eb13 | Ab69', 'A2 F2 G2 B2 | c8'] },
  notte: { n: 'Pianeta vicino', tono: 'E', bpm: 58, swing: 0, B8: 8, voci: [['carillon', 1], ['piano', 0], ['vibrafono', 0]], acc: ['piano', 'gocce'], bas: 'lungo', rit: '', contro: 'archi', luci: 'carillon',
    A: ['Emaj9 | Emaj9 | C#m9 | C#m9 | Amaj9 | Amaj9 | B9sus | B9sus', 'B,2 C2 E4 | G6 z2 | F3 E C4 | z8 | B,2 C2 E4 | F6 z2 | E3 C F4 | z8'],
    A2: ['B9sus | Emaj9', 'E3 C F4 | G6 z2'],
    B: ['F#m9 | F#m9 | G#m7 | G#m7 | Amaj9 | Amaj9 | B9sus | B9sus', 'A4 G4 | E6 z2 | B4 F4 | D6 z2 | C4 E4 | G4 F4 | E4 C4 | B,6 z2'],
    F: ['Amaj9 | Emaj9', 'B,2 C2 E4 | B8'] },
  alba: { n: 'Valzer della marea', tono: 'D', bpm: 88, swing: 0, B8: 6, voci: [['flauto', 0], ['kalimba', 1], ['fisarmonica', 0]], acc: ['chitarra', 'valzer'], bas: 'valzer', rit: 'valzer', contro: 'archi', luci: 'carillon',
    A: ['Dmaj9 | Dmaj9 | Gmaj9 | Gmaj9 | Bm9 | Bm9 | A9sus | A9sus | F#m7 | F#m7 | Gmaj9 | Gmaj9 | Em9 | A13 | D69 | D69', 'F4 E2 | A,4 z2 | D4 E2 | B,4 z2 | D2 F2 A2 | c4 B2 | A4 G2 | E4 z2 | C2 E2 A2 | E4 F2 | D2 G2 B2 | A4 G2 | F2 G2 B2 | F4 E2 | D6 | z6'],
    A2: ['Em9 | A13 | D69 | D69', 'F2 G2 B2 | A4 c2 | d6 | z6'],
    B: ['Bm9 | A69 | Gmaj9 | Dmaj9/F# | Em9 | F#m7 | Gmaj9 | A9sus', 'd4 c2 | A6 | B4 A2 | F6 | G4 F2 | E6 | D2 E2 G2 | A6'],
    F: ['Em9 | A13 | D69 | D69', 'F2 G2 B2 | A4 c2 | d6 | f6'] },
  casa: { n: 'Pane e crocchette', tono: 'Bb', bpm: 80, swing: .12, B8: 8, voci: [['kalimba', 0], ['chitarra', 0], ['vibrafono', 0]], acc: ['piano', 'culla'], bas: 'lungo', rit: 'casa', contro: 'archi', luci: 'kalimba',
    A: ['Bbmaj9 | Gm9 | Ebmaj9 | F9sus | Bbmaj9 | Gm9 | Cm9 | F13', 'd2 c B F4 | A2 B A D4 | G2 B d F4 | G2 F2 C4 | d2 c B f4 | d2 B A B4 | G2 B2 d2 c2 | c2 A2 F4'],
    A2: ['Cm9 F13 | Bb69', 'G2 B2 A2 c2 | B6 z2'],
    B: ['Ebmaj9 | Dm7 | Cm9 | Bbmaj9 | Ebmaj9 | Dm7 | Cm9 | F9sus', 'G3 F D4 | F3 D A,4 | E3 D B,4 | D6 z2 | G2 B2 d4 | c3 A F4 | E2 G2 B2 d2 | c6 z2'],
    F: ['Cm9 F13 | Bb69', 'G2 B2 A2 c2 | d8'] },
  eco: { n: 'Finestre accese', tono: 'C', bpm: 72, swing: 0, B8: 8, voci: [['chitarra', 0]], acc: ['chitarra', 'pizzico'], bas: '', rit: '', contro: 'archi', luci: 'carillon', solo: 1,
    A: ['Am9 | Fmaj7 | C6/E | G6 | Am9 | Fmaj7 | Dm9 | E7sus E7', 'e4 c2 B2 | A6 z2 | G2 c2 e2 d2 | B6 z2 | c2 d2 e2 g2 | f3 e c4 | d2 c A F4 | A4 ^G4'],
    A2: ['Dm9 E7 | Am9', 'd2 c A ^G4 | A6 z2'],
    B: ['Fmaj9 | G6 | Em7 | Am9 | Fmaj9 | G6 | C6 | E7sus E7', 'c4 A2 G2 | B3 A G4 | G3 A B4 | c6 z2 | A2 c2 e2 g2 | d3 e d4 | e4 c4 | A4 ^G4'],
    F: ['Dm9 E7 | Am9', 'd2 c A ^G4 | e8'] },
  corsa: { n: 'Staccata', tono: 'D', bpm: 152, swing: 0, B8: 8, voci: [['marimba', 0], ['flauto', 0]], acc: ['marimba', 'corsa'], bas: 'corsa', rit: 'corsa', contro: 'archi', luci: 'carillon', forma: 'AABA',
    A: ['D69 | C69 | G69 | D69 | D69 | Em9 | G69 A13 | D69', 'd2 A d e2 f d | e2 =c e g2 e =c | d2 B d g2 d B | A6 z2 | d2 A d e2 f a | g2 e g b2 g e | b2 g b a2 f e | d6 z2'],
    B: ['Bm9 | G69 | D69 | A13 | Bm9 | G69 | A9sus | A13', 'f3 e d4 | d3 B d4 | a3 f d4 | e6 z2 | f3 g a4 | b3 a g4 | a2 g2 e2 d2 | c2 e2 a4'] },
};
/** i dischi del jukebox di casa */
export const DISCHI = ['nebula', 'eco', 'alba', 'pomeriggio', 'sera', 'mattina', 'notte'];
/** la colonna sonora secondo l'ora del Rift */
export const temaDellOra = h => h < 5 ? 'notte' : h < 8 ? 'alba' : h < 12 ? 'mattina' : h < 17 ? 'pomeriggio' : h < 20 ? 'nebula' : 'sera';
// Suonerie brevi, in Do: [strumento, ottave, canto, forza]; vengono portate nella tonalità della musica del momento. passo = secondi per croma
export const SIGLE = {
  scoperta: { passo: .105, L: [['marimba', 1, 'G, A, C E2 D C3', .9], ['carillon', 1, 'z4 G2 z e4', .5], ['chitarra', 0, '[C,G,E]4 z4', .7]] },
  dono: { passo: .095, L: [['kalimba', 1, 'C E G c z e2 z g4', .8], ['carillon', 1, 'z4 c e g2 z3', .45]] },
  amico: { passo: .12, L: [['marimba', 1, 'E G z A G2 c4', .85], ['kalimba', 0, 'C2 E2 F2 [EG]4', .55]] },
  incarico: { passo: .11, L: [['marimba', 1, 'G, C E3', .7], ['kalimba', 0, 'z2 [CG]3', .4]] },
  fatto: { passo: .11, L: [['marimba', 1, 'G, G, C E G2 E G c4', .95], ['chitarra', 0, '[C,G,E]4 [F,A,C]2 [C,GE]4', .7], ['carillon', 1, 'z8 c e g2', .5]] },
  vinta: { passo: .105, L: [['marimba', 1, 'G, C E G z E G2 A z B z c6', 1], ['fisarmonica', 0, '[EG]4 [EG]2 [FA]2 [GB]2 [Gc]6', .55], ['chitarra', 0, '[C,G,E]4 [F,A,C]4 [G,DB,]2 [C,GE]6', .7], ['carillon', 1, 'z12 c e g c3', .5]] },
  persa: { passo: .15, L: [['marimba', 1, 'G2 E2 D2 C3', .8], ['kalimba', 0, '[CE]2 [B,D]2 [A,C]2 [G,E]3', .5]] },
  giorno: { passo: .14, L: [['kalimba', 1, 'G, C E G2 E c3', .8], ['chitarra', 0, '[C,G,E]4 [F,CA]2 [C,GE]3', .6], ['carillon', 1, 'z5 e2 g3', .4]] },
  nanna: { passo: .26, L: [['carillon', 1, 'G, A, C E3 D C A,4', .7], ['kalimba', 0, '[C,G,]4 [A,E]4 [F,C]4', .45]] },
  sveglia: { passo: .13, L: [['kalimba', 1, 'C D E G2 c3', .75], ['carillon', 1, 'z3 e2 g3', .4]] },
  desiderio: { passo: .062, L: [['carillon', 1, 'C D E G A c d e g a c\'6', .45], ['kalimba', 0, 'z2 [CG]8', .4]] },
  marea_su: { passo: .085, L: [['kalimba', 0, 'C E G B c e g4', .5], ['carillon', 1, 'z4 G B e4', .28]] },
  marea_giu: { passo: .10, L: [['kalimba', 0, 'g e c B G E C4', .45]] },
  ricordo: { passo: .12, L: [['carillon', 1, 'E G B2 d4', .5], ['kalimba', 0, '[CGB]8', .45]] },
  casa: { passo: .11, L: [['marimba', 1, 'C E G c2 G c e4', .85], ['chitarra', 0, '[C,G,E]4 [G,DB,]2 [C,GE]5', .7]] },
};

// ---- lettura -----------------------------------------------------------------------------------------------------
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, CHIAVE = { C: '', G: 'F', D: 'FC', A: 'FCG', E: 'FCGD', F: 'B', Bb: 'BE', Eb: 'BEA', Ab: 'BEAD', Db: 'BEADG' }, BEM = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db']);
/** testo ABC → battute di note {t, d, n:[midi…]} (tempi in crome) */
export function leggiCanto(s, tono = 'C') {
  const k = CHIAVE[tono], seg = BEM.has(tono) ? -1 : 1; return s.split('|').map(b => {
    const o = []; let t = 0; const re = /\[([^\]]+)\](\d*)|([_^=]?)([A-Ga-gz])([,']*)(\d*)/g, alt = (a, l, m) => { const L = l.toUpperCase(); return 60 + NOTE[L] + (l === L ? 0 : 12) + [...m].reduce((q, c) => q + (c === ',' ? -12 : 12), 0) + (a === '^' ? 1 : a === '_' ? -1 : a === '=' ? 0 : k.includes(L) ? seg : 0); };
    for (const m of b.matchAll(re)) { if (m[1]) { const d = +(m[2] || 1); o.push({ t, d, n: [...m[1].matchAll(/([_^=]?)([A-Ga-g])([,']*)/g)].map(q => alt(q[1], q[2], q[3])) }); t += d; } else { const d = +(m[6] || 1); if (m[4] !== 'z') o.push({ t, d, n: [alt(m[3], m[4], m[5])] }); t += d; } } o.dura = t; return o;
  });
}
const QUAL = { maj7: [0, 4, 7, 11], maj9: [0, 4, 7, 11, 14], 6: [0, 4, 7, 9], 69: [0, 4, 7, 9, 14], '': [0, 4, 7], m7: [0, 3, 7, 10], m9: [0, 3, 7, 10, 14], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], 9: [0, 4, 7, 10, 14], 13: [0, 4, 7, 10, 14, 21], '7sus': [0, 5, 7, 10], '9sus': [0, 5, 7, 10, 14], '7b9': [0, 4, 7, 10, 13] };
/** «Bbmaj9/D» → {r: radice, b: basso, q: gradi, s: nome} */
export function accordo(s) { const m = /^([A-G])([b#]?)([^/]*)(?:\/([A-G])([b#]?))?$/.exec(s), pc = (l, a) => (NOTE[l] + (a === 'b' ? 11 : a === '#' ? 1 : 0)) % 12; if (!m || !QUAL[m[3]]) throw Error('accordo? ' + s); const r = pc(m[1], m[2]); return { r, b: m[4] ? pc(m[4], m[5]) : r, q: QUAL[m[3]], s }; }
export const leggiAccordi = s => s.split('|').map(b => b.trim().split(/\s+/).map(accordo));
export const tonica = t => (NOTE[t[0]] + (t[1] === 'b' ? 11 : t[1] === '#' ? 1 : 0)) % 12;
export const scala = t => [0, 2, 4, 5, 7, 9, 11].map(x => (x + tonica(t)) % 12);
