// Le forme del viso, in metri attorno al centro di ogni parte. Aggiungere solo in fondo: l'indice viaggia nei salvataggi.
// occhi: a = palpebra (quota, centro, curva verso il naso, curva verso fuori) · b = inclinazione, spessore delle ciglia, coda, ciuffetto · c = bianco (rx, ry, cy) e fine delle ciglia
//        e = fine verso il naso, piega, contorno · i = iride (dx, dy, rx, ry)
export const OCCHI_F = [
  { n: 'Sereni', a: [.0099, .013, 3.66, 3.6], b: [0, .0195, .0168, 1], c: [.060, .0575, -.017, .0811], e: [-.0676, 1, 1], i: [-.0091, -.0270, .0378, .0440] },
  { n: 'Sognanti', a: [0, 0, 4.4, .8], b: [0, .0165, .0136, 1], c: [.060, .059, -.018, .0800], e: [-.0655, .9, 1], i: [-.0108, -.0240, .0376, .0514] },
  { n: 'Tondi', a: [.0340, .002, 9, 9], b: [0, .0125, .0080, 0], c: [.0575, .064, -.022, .0690], e: [-.0610, .4, .6], i: [-.0080, -.0200, .0410, .0500] },
  { n: 'Affilati', a: [.0020, .004, 3.2, 2.2], b: [.16, .0175, .0140, 1], c: [.062, .047, -.018, .0870], e: [-.0700, 1, 1], i: [-.0100, -.0200, .0340, .0420] },
  { n: 'Gentili', a: [.0140, -.004, 5, 4.6], b: [-.13, .0160, .0040, 0], c: [.059, .058, -.018, .0780], e: [-.0640, .8, 1], i: [-.0100, -.0240, .0385, .0480] },
  { n: 'Assonnati', a: [-.0120, 0, 2.2, 1.2], b: [-.05, .0170, .0100, 0], c: [.060, .054, -.020, .0800], e: [-.0660, 1.2, 1], i: [-.0100, -.0300, .0380, .0480] },
  { n: 'Felini', a: [.0080, .018, 4.4, 3.4], b: [.20, .0185, .0240, 1], c: [.060, .050, -.017, .0920], e: [-.0720, 1, 1], i: [-.0100, -.0200, .0360, .0460] },
  { n: 'Decisi', a: [.0030, -.020, 1.4, .5], b: [.22, .0200, .0100, 0], c: [.060, .054, -.018, .0800], e: [-.0660, 1, 1], i: [-.0100, -.0240, .0360, .0470] },
  { n: 'Grandi', a: [.0260, .004, 6.4, 6], b: [0, .0180, .0160, 1], c: [.066, .068, -.024, .0840], e: [-.0680, .8, 1], i: [-.0080, -.0240, .0460, .0580] },
  { n: 'Puntini', a: [.0170, 0, 24, 24], b: [0, .0050, 0, 0], c: [.0230, .035, -.018, .0250], e: [-.0250, 0, 0], i: [0, -.0180, .0300, .0440] },
];
// sopracciglia: p = dentro x, fuori x, dentro y, fuori y · q = arco, spessore dentro, spessore fuori, taglio
export const SOPRA_F = [
  { n: 'Lisce', p: [-.058, .031, .046, .061], q: [.0040, .0072, .0004, 0] }, { n: 'Ad arco', p: [-.056, .066, .0509, .0561], q: [.0112, .0075, .0011, 0] }, { n: 'Sottili', p: [-.050, .055, .050, .058], q: [.0100, .0032, .0008, 0] },
  { n: 'Dritte', p: [-.056, .058, .054, .054], q: [.0010, .0078, .0050, 0] }, { n: 'Folte', p: [-.060, .062, .050, .054], q: [.0090, .0120, .0040, 0] }, { n: 'Decise', p: [-.060, .060, .036, .066], q: [.0050, .0095, .0018, 0] },
  { n: 'Pensose', p: [-.052, .056, .066, .044], q: [.0040, .0070, .0020, 0] }, { n: 'Con il taglio', p: [-.056, .064, .0500, .0580], q: [.0100, .0080, .0014, 1] }, { n: 'A puntino', p: [-.030, .012, .060, .060], q: [.0020, .0105, .0080, 0] }, { n: 'Nessuna', p: [-.05, .05, .05, .05], q: [0, 0, 0, 0] },
];
// bocca: w = mezza larghezza, y = quota
export const BOCCA_F = [{ n: 'Quieta', w: .0390, y: .8672 }, { n: 'Timida', w: .0394, y: .8684 }, { n: 'Sorriso', w: .0440, y: .8690 }, { n: 'Micio', w: .0340, y: .8660 }, { n: 'Zannina', w: .0420, y: .8690 }, { n: 'Dritta', w: .0260, y: .8670 }, { n: 'Furbetta', w: .0360, y: .8670 }, { n: 'Broncio', w: .0300, y: .8660 }];
export const NASO_F = ['Ombra', 'Punto luce', 'Linea', 'Narici', 'Bottone'], PUPILLE = ['Tonda', 'Serratura', 'Fessura', 'Stella', 'Cuore', 'Diamante', 'Anello', 'Croce', 'Candela', 'Luna', 'Pixel', 'Nessuna'], RIFLESSI = ['Due punti', 'Pillola', 'Stella', 'Cuore', 'Tondi', 'Diamanti', 'Nessuno'], IRIDI = ['Due colori', 'Luminosa', 'Stellata', 'Ad anello', 'Tinta unita'];
export const GUANCE = ['Nessuna', 'Sfumate', 'Con le righe', 'Tonde'], LENTIGGINI = ['Nessuna', 'Sulle guance', 'Anche sul naso'], SEGNI = ['Nessuno', 'Neo sotto l’occhio', 'Neo sul labbro', 'Cicatrice', 'Cerotto', 'Stella', 'Candele', 'Diamante', 'Fulmine', 'Lacrima', 'Strisce', 'Luna', 'Cuore', 'Moneta', 'Pixel', 'Fascia sul naso'], LATI = ['A sinistra', 'A destra', 'Tutti e due'];
export const PELLE_F = ['Naturale', 'Stellata', 'Luminosa'], CIGLIA = ['Nessuna', 'Corte', 'Lunghe'];
