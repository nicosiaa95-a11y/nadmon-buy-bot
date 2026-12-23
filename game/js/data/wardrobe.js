// Vestiario: tutto ciò che si può indossare. L'indice nella lista è ciò che viaggia in rete e nei salvataggi: aggiungere solo in fondo.
// p = prezzo in cristalli (0 = da subito), q = si ottiene giocando (testo per il giocatore)
export const TINTE = ['e6e2f8', '8d90b0', '3d3b5e', '1d1a2e', '7a3cff', 'b99bff', 'e04bff', 'ff8fc8', 'ff5470', 'ff9a3c', 'ffc857', '3fd08f', '2a8f96', '39dcff', '3f6bff', '26307a'];
export const TINTE_NOMI = ['bianco', 'grigio', 'grafite', 'nero', 'viola', 'lilla', 'magenta', 'rosa', 'rosso', 'arancio', 'ambra', 'verde', 'petrolio', 'ciano', 'blu', 'navy'];
export const PELO = [['Bianco Nebula', 'e2ddfa'], ['Fumo', '8b8fa6'], ['Notte', '2f2c40'], ['Arancio', 'dc8c4a'], ['Crema', 'ecd3aa'], ['Cacao', '71503f'], ['Blu Rift', '6480d6'], ['Lilla', 'b59ae6'], ['Rosa', 'e6a8cc'], ['Menta', '92d9c9'], ['Oro', 'e2b75a'], ['Cosmo', '43338c']];
export const OCCHI = [['Ghiaccio', '9ec7ff'], ['Grigio Nebula', '9ea5b7'], ['Ciano', '25e0f5'], ['Verde', '49dc8c'], ['Ambra', 'ffc04a'], ['Rosa', 'ff7cc4'], ['Viola', 'a86bff'], ['Rosso', 'ff5b6e'], ['Blu', '3d74ff'], ['Oro', 'ffe28a']];
const I = (n, p = 0, q) => ({ n, p, q });
export const SLOTS = {
  fur: { nome: 'Pelo', gruppo: 'corpo', tipo: 'pelo', items: PELO.map(x => I(x[0])) },
  pat: { nome: 'Mantello', gruppo: 'corpo', items: [I('Tinta unita'), I('Tigrato'), I('Calzini'), I('Siamese'), I('Pezzato'), I('Mascherina'), I('Stellato', 60)] },
  mark: { nome: 'Colore macchie', gruppo: 'corpo', tipo: 'pelo', items: PELO.map(x => I(x[0])) },
  eyeC: { nome: 'Occhi', gruppo: 'corpo', tipo: 'occhi', items: OCCHI.map(x => I(x[0])) },
  eyeS: { nome: 'Sguardo', gruppo: 'corpo', items: [I('Tondo'), I('A mandorla'), I('Assonnato'), I('Furbo')] },
  ears: { nome: 'Orecchie', gruppo: 'corpo', items: [I('Dritte'), I('Tonde'), I('Da lince'), I('Una piegata')] },
  tail: { nome: 'Coda', gruppo: 'corpo', items: [I('Liscia'), I('Folta'), I('Corta'), I('Riccia'), I('Di fiamma', 0, 'Apri la porta sotto il ponte')] },
  hat: { nome: 'Testa', gruppo: 'testa', items: [I('Niente'), I('Casco esploratore'), I('Berretto pon-pon', 20), I('Cuffie', 35), I('Fiocco', 15), I('Cappello di stelle', 60), I('Basco', 25), I('Elmetto da fondale', 0, 'Aiuta Ruggine sul fondale'), I('Cerchietto luna', 45), I('Ghirlanda di cristalli', 55), I('Antenne', 30), I('Bandana', 20), I('Corona', 180), I('Cappuccio Nebula', 90)] },
  hatC: { nome: 'Colore', di: 'hat', tipo: 'tinta' },
  face: { nome: 'Viso', gruppo: 'testa', items: [I('Niente'), I('Occhiali tondi', 25), I('Visore neon', 70), I('Occhiali da sole', 40), I('Monocolo', 35), I('Benda', 20), I('Mascherina', 15)] },
  faceC: { nome: 'Colore', di: 'face', tipo: 'tinta' },
  neck: { nome: 'Collo', gruppo: 'corpo2', items: [I('Niente'), I('Sciarpa', 20), I('Papillon', 20), I('Campanella', 15), I('Medaglia', 0, 'Vinci la corsa sulla spiaggia'), I('Foulard', 25), I('Collana di cristalli', 50)] },
  neckC: { nome: 'Colore', di: 'neck', tipo: 'tinta' },
  top: { nome: 'Corpo', gruppo: 'corpo2', items: [I('Tuta esploratore'), I('Felpa', 25), I('Maglione a righe', 0, 'Regalo di Vega'), I('Giubbotto da pilota', 60), I('Tunica stellata', 75), I('Armatura di cristallo', 160), I('Poncho', 40), I('Salopette', 35), I('Kimono', 80), I('Maglia NCAT', 30), I('Impermeabile', 45), I('Smoking', 95)] },
  topC: { nome: 'Colore', di: 'top', tipo: 'tinta' },
  topD: { nome: 'Secondo colore', di: 'top', tipo: 'tinta' },
  back: { nome: 'Schiena', gruppo: 'schiena', items: [I('Niente'), I('Zaino'), I('Mantello', 45), I('Coperta nera', 0, 'Riscalda Nebula'), I('Jetpack', 140), I('Ali di cristallo', 200), I('Lanterna', 40), I('Chitarra', 0, 'Suona con Eco'), I('Mantello d’aurora', 0, 'Porta i fili a Vega')] },
  backC: { nome: 'Colore', di: 'back', tipo: 'tinta' },
  feet: { nome: 'Piedi', gruppo: 'piedi', items: [I('Stivali'), I('Zampe nude'), I('Sneakers neon', 0, 'Batti Pixel sulla spiaggia'), I('Stivali di pelo', 35), I('Sandali', 15), I('Stivali antigravità', 110)] },
  feetC: { nome: 'Colore', di: 'feet', tipo: 'tinta' },
  luce: { nome: 'Luce della tuta', gruppo: 'piedi', tipo: 'tinta', items: TINTE.map((_, i) => I(TINTE_NOMI[i])) },
};
// Completi già pensati: si provano con un tocco dalla scheda Completi
export const IDEE = [
  ['In officina', { hat: 11, hatC: 8, top: 7, topC: 14, topD: 10, feet: 0, feetC: 2, luce: 10 }], ['Pioggia sul lago', { top: 10, topC: 10, topD: 2, back: 6, backC: 10, feet: 0, feetC: 10, luce: 10 }], ['Primo freddo', { hat: 2, hatC: 8, neck: 1, neckC: 8, top: 1, topC: 2, topD: 8, back: 1, backC: 8, feet: 3, feetC: 0 }],
  ['Tè dalla Nonna', { hat: 4, hatC: 8, face: 1, faceC: 10, top: 8, topC: 7, topD: 8, feet: 4, feetC: 8 }], ['Sotto il palco', { hat: 3, hatC: 6, face: 3, faceC: 3, top: 3, topC: 3, topD: 6, feet: 0, feetC: 6, luce: 6 }], ['Gran serata', { face: 4, faceC: 10, neck: 2, neckC: 8, top: 11, topC: 3, topD: 8, feet: 0, feetC: 3, luce: 8 }],
  ['Aspirante Nebula', { hat: 13, hatC: 0, top: 6, topC: 5, topD: 4, feet: 3, feetC: 0, luce: 6 }], ['Notte di stelle', { hat: 5, hatC: 15, top: 4, topC: 15, topD: 10, back: 2, backC: 15, feet: 0, feetC: 10, luce: 10 }], ['Chi comanda', { hat: 12, hatC: 10, top: 5, topC: 13, topD: 4, back: 5, backC: 5, feet: 5, feetC: 13, luce: 13 }],
];
export const ORDER = Object.keys(SLOTS);
const len = k => SLOTS[k].items?.length ?? TINTE.length;
export const DEFAULT = { fur: 3, pat: 1, mark: 5, eyeC: 0, eyeS: 0, ears: 0, tail: 0, hat: 0, hatC: 0, face: 0, faceC: 13, neck: 0, neckC: 8, top: 0, topC: 0, topD: 4, back: 1, backC: 4, feet: 0, feetC: 4, luce: 13 };
// Codice compatto: due cifre in base 36 per campo. In lettura ogni valore viene rimesso nei limiti (i dati arrivano da altri).
export const encode = o => ORDER.map(k => (o[k] | 0).toString(36).padStart(2, '0')).join('');
export function decode(s) { const o = { ...DEFAULT }; if (typeof s !== 'string' || s.length > ORDER.length * 2) return o; ORDER.forEach((k, i) => { const v = parseInt(s.slice(i * 2, i * 2 + 2), 36); if (Number.isInteger(v) && v >= 0 && v < len(k)) o[k] = v; }); return o; }
export const clean = o => decode(encode({ ...DEFAULT, ...o }));
export function randomOutfit(R = Math.random, owned = null) { const o = { ...DEFAULT }; for (const k of ORDER) { const n = len(k), ok = i => !SLOTS[k].items || (owned ? owned(k, i) : !SLOTS[k].items[i].q); let i = 0, t = 0; do i = Math.floor(R() * n); while (!ok(i) && t++ < 30); o[k] = ok(i) ? i : 0; } if (R() < .5) o.face = 0; if (R() < .45) o.hat = 0; if (R() < .4) o.neck = 0; if (o.mark === o.fur) o.mark = (o.fur + 5) % PELO.length; return o; }
