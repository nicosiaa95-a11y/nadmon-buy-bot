// I nomi di tutto ciò che si può scegliere per il proprio personaggio, nell'ordine dei modelli. Il primo numero di ogni voce è lo stesso dell'aspetto (vedi aspetto.js):
// le voci si aggiungono solo in fondo. Tutto è libero: per vestirsi non serve nessun cristallo.
const L = s => s.split('|').map(n => ({ n: n.trim() }));
export const CAPI = {
  hat: { n: 'Copricapo', ic: 'cappello', v: L('Niente|Cappellino|Berretto col pompon|Cuffie|Basco|Cappello di stelle|Corona|Cerchietto luna|Ghirlanda di cristalli|Antenne|Bandana|Elmetto da fondale|Casco esploratore|Fiocco grande|Cilindro a ingranaggi|Berretto da investigatore|Corna|Aureola|Cuffie con le orecchie') },
  eye: { n: 'Occhiali', ic: 'occhiali', v: L('Niente|Tondi|Visore neon|Da sole|Monocolo|Benda|Mascherina|A pixel|Maschera da neve|Occhi laser|Bandana sul viso|Occhialini bassi') },
  nec: { n: 'Collo', ic: 'fiocco', v: L('Niente|Sciarpa|Papillon|Catena con moneta|Medaglia|Foulard|Collana di cristalli|Chiave|Cravatta|Catena grossa|Lucchetto') },
  top: { n: 'Sopra', ic: 'shirt', v: L('Maglietta|Felpa col cappuccio|Tuta sportiva|Maglione|Giubbotto pilota|Camicia e gilet|Cappotto da investigatore|Completo elegante|Kimono|Poncho|Armatura di cristallo|Canotta|Vestito|Salopette|Impermeabile|Tunica stellata|Giacca college|Piumino Bitcoin|Bomber Solana|Giacca Ethereum|Chiodo BNB|Cappotto Argus|Guscio Arc') },
  glo: { n: 'Mani e polsi', ic: 'hand', v: L('Niente|Guanti|Mezzi guanti|Orologio|Bracciali|Mani di diamante|Guanti al neon') },
  leg: { n: 'Sotto', ic: 'gruccia', v: L('Cargo|Jeans dritti|Pantaloncini|Gonna a pieghe|Tecnici|Larghi|Eleganti|Tuta con banda') },
  fee: { n: 'Scarpe', ic: 'stivale', v: L('Sneakers basse|Sneakers alte|Stivali|Sandali|Eleganti|Antigravità|Pelosi|A piedi nudi|Sneakers al neon') },
  bac: { n: 'Schiena', ic: 'zaino', v: L('Niente|Zaino|Mantello|Jetpack|Ali di cristallo|Lanterna|Chitarra|Mantello d’aurora|Zaino cubo') },
};
export const SPAZI = Object.keys(CAPI);
export const CAPELLI = {
  caF: { n: 'Davanti', v: L('Senza|A cascata|Vortice|Riga di lato|Frangia pari|Tendina|Tirati indietro|Ciuffo alto|Ricci|Corta|Lunga su un occhio') },
  caD: { n: 'Dietro e lati', v: L('Rasati ai lati|Punte corte|Ordinati|Caschetto|Lunghi lisci|Lunghi mossi|Ricci|Medi sfilati|Spettinati|Cortissimi|Testa rasata') },
  caX: { n: 'Dettaglio', v: L('Nessuno|Anello|Antenna|Codini|Coda alta|Chignon|Trecce|Codino basso|Due chignon|Cresta') },
};
export const BARBE = L('Nessuna|Rasata|Pizzetto|Baffi|Barba piena|Barba lunga'), ORECCHIE = L('Tonde|Da elfo'), ORECCHINI = L('Nessuno|Cerchi|Punti luce|Stelle pendenti|Monete|Anelli in alto');
export const FANTASIE = L('Tinta unita|Righe|Gessato|Quadretti|Pois|Stelle|Candele|Blocchi|Circuito|Mimetica|Rombi|Onde|Pixel|Sfumatura|Fiamme|Galassia|Trapunta a rombi|Cristallo|Fasce oblique|Cento occhi|Archi|Monete|Serrature|Esagoni al neon|Cubi|Catena|Codice'), FINITURE_T = L('Opaco|Lucido|Lucidissimo|Metallo|Neon|Olografico|Brillantini|Velluto');
/** stampe per petto e schiena, linee luminose, cappuccio (disegni nostri, a tema: nessun marchio copiato) */
export const EMBLEMI = L('Nessuna|Serratura|Gatto|Bitcoin|Solana|Ethereum|BNB|Occhio|Archi|Cubo|Candele|Diamante|Razzo|Luna|Fulmine|Cuore|Corona|Stella|Pianeta|Toro|NCAT|GM|HODL|WAGMI|MOON'), LINEE = ['Spente', 'Profili', 'Anelli', 'Circuito', 'Costole', 'Grafico', 'Scansione'], CAPPUCCI = ['Abbassato', 'Alzato', 'Volto in ombra', 'Con le orecchie'];
/** i due colori con cui ogni stampa si presenta la prima volta */
export const TINTE_E = { 1: [0xb37aff, 0x39dcff], 2: [0xffffff, 0xb37aff], 3: [0xffc46b, 0xf7931a], 4: [0x14f195, 0x9945ff], 5: [0xf2f5ff, 0x8fa2ff], 6: [0xffd75e, 0xf3ba2f], 7: [0xffffff, 0xb37aff], 8: [0x7fd4ff, 0x2f6bff], 9: [0xffffff, 0xd9c8ff], 10: [0x2bff88, 0xff5470], 11: [0xffffff, 0x7fe3ff], 12: [0xffffff, 0xff8a3c], 13: [0xfff3c4, 0xf5c542], 14: [0xffe45c, 0xff9d2e], 15: [0xff8ad8, 0xff3f8e], 16: [0xffe08a, 0xf5c542], 17: [0xffe08a, 0xf5c542], 18: [0xff9dee, 0x8a5cf0], 19: [0x2bff88, 0x16c784], 20: [0xffffff, 0xb37aff], 21: [0xffe08a, 0xff9d2e], 22: [0xffc46b, 0xf7931a], 23: [0x7fffc0, 0x14f195], 24: [0xfff3c4, 0xb9a5ff] };
/** i capi a tema arrivano già con i loro colori, la stampa e le luci; dopo si cambia tutto */
const T = (a, b, c, f, p, e, l, fe) => ({ topA: a, topB: b, topC: c, topF: f, topP: p, ...e, luc: l, fer: fe }), St = (F, D, L = 0, P = 0, G = 50, n = F || D) => ({ emF: F, emD: D, emP: P, emG: G, emL: L, emA: TINTE_E[n][0], emB: TINTE_E[n][1] });
export const stampa = St, CORREDO = { top: {
  17: T(0x1b1a20, 0xf7931a, 0x121116, 1, 0, St(3, 3, 35, 1), 0xffa63d, 0xe8b04a),
  18: T(0x9945ff, 0x14f195, 0x14121c, 1, 0, St(4, 4, 85, 1), 0x14f195, 0xc9cfe4),
  19: T(0x4a59b4, 0xcdd6ff, 0x1b1e3c, 1, 17, St(5, 5, 60, 1), 0x9fb4ff, 0xc9cfe4),
  20: T(0x1a191d, 0xf3ba2f, 0x26242a, 1, 16, St(0, 6, 30, 0), 0xf3ba2f, 0xf0c04a),
  21: T(0x100d18, 0x7a3cf0, 0x1a1526, 0, 19, St(0, 7, 80, 0), 0xa35cff, 0xe6b455),
  22: T(0xeef2fb, 0x2f6bff, 0x1a2340, 0, 0, St(0, 8, 60, 0), 0x39c6ff, 0xc9cfe4) } };
/** i colori con cui ogni accessorio a tema si presenta la prima volta (gli altri usano quelli del loro posto) */
export const TINTE_A = {
  hat: { 16: [0xd42a4a, 0xffb0a0, 0x141018], 17: [0xffd45e, 0xfff2c0, 0xffffff], 18: [0xece6fb, 0x2a2440, 0xb37aff] }, eye: { 8: [0x39dcff, 0xa35cff, 0x17141f], 9: [0xff3048, 0xfff0f0, 0xffffff], 10: [0xc2182f, 0xfff0e8, 0xffffff], 11: [0xf4c352, 0x0e0b14, 0xffffff] },
  nec: { 9: [0xf4c352, 0x17141f, 0xffffff], 10: [0xf4c352, 0xb37aff, 0xffffff] }, glo: { 5: [0xa8ecff, 0x5a32b4, 0xffffff], 6: [0x17141f, 0x2a2440, 0xffffff] }, bac: { 8: [0x2a1f4a, 0x5a32b4, 0xffffff] } };
/** nomi delle parti colorate di un capo: servono a chi sceglie e a chi legge lo schermo a voce */
export const PARTI = { hat: ['Colore', 'Bordo', 'Dettaglio'], eye: ['Montatura', 'Lenti', 'Dettaglio'], nec: ['Colore', 'Secondo', 'Dettaglio'], top: ['Tessuto', 'Secondo', 'Dettagli'], glo: ['Colore', 'Bordo', 'Dettaglio'], leg: ['Tessuto', 'Secondo', 'Dettagli'], fee: ['Tomaia', 'Suola', 'Lacci'], bac: ['Colore', 'Secondo', 'Dettaglio'] };
