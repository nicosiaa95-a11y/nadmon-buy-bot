// I nomi di tutto ciò che si può scegliere per il proprio personaggio, nell'ordine dei modelli. Il primo numero di ogni voce è lo stesso dell'aspetto (vedi aspetto.js):
// le voci si aggiungono solo in fondo. p = prezzo in cristalli dei pochi pezzi da collezione: tutto il resto è libero.
const L = s => s.split('|').map(x => { const [n, p] = x.trim().split('@'); return p ? { n, p: +p } : { n }; });
export const CAPI = {
  hat: { n: 'Copricapo', ic: 'cappello', v: L('Niente|Cappellino|Berretto col pompon|Cuffie|Basco|Cappello di stelle|Corona@240|Cerchietto luna|Ghirlanda di cristalli|Antenne|Bandana|Elmetto da fondale|Casco esploratore|Fiocco grande|Cilindro a ingranaggi|Berretto da investigatore') },
  eye: { n: 'Occhiali', ic: 'occhiali', v: L('Niente|Tondi|Visore neon|Da sole|Monocolo|Benda|Mascherina|A pixel') },
  nec: { n: 'Collo', ic: 'fiocco', v: L('Niente|Sciarpa|Papillon|Catena con moneta|Medaglia|Foulard|Collana di cristalli|Chiave|Cravatta') },
  top: { n: 'Sopra', ic: 'shirt', v: L('Maglietta|Felpa col cappuccio|Tuta sportiva|Maglione|Giubbotto pilota|Camicia e gilet|Cappotto da investigatore|Completo elegante|Kimono|Poncho|Armatura di cristallo@320|Canotta|Vestito|Salopette|Impermeabile|Tunica stellata|Giacca college') },
  glo: { n: 'Mani e polsi', ic: 'hand', v: L('Niente|Guanti|Mezzi guanti|Orologio|Bracciali') },
  leg: { n: 'Sotto', ic: 'gruccia', v: L('Cargo|Jeans dritti|Pantaloncini|Gonna a pieghe|Tecnici|Larghi|Eleganti|Tuta con banda') },
  fee: { n: 'Scarpe', ic: 'stivale', v: L('Sneakers basse|Sneakers alte|Stivali|Sandali|Eleganti|Antigravità|Pelosi|A piedi nudi') },
  bac: { n: 'Schiena', ic: 'zaino', v: L('Niente|Zaino|Mantello|Jetpack|Ali di cristallo@360|Lanterna|Chitarra|Mantello d’aurora@280') },
};
export const SPAZI = Object.keys(CAPI);
export const CAPELLI = {
  caF: { n: 'Davanti', v: L('Senza|A cascata|Vortice|Riga di lato|Frangia pari|Tendina|Tirati indietro|Ciuffo alto|Ricci|Corta|Lunga su un occhio') },
  caD: { n: 'Dietro e lati', v: L('Rasati ai lati|Punte corte|Ordinati|Caschetto|Lunghi lisci|Lunghi mossi|Ricci|Medi sfilati|Spettinati|Cortissimi|Testa rasata') },
  caX: { n: 'Dettaglio', v: L('Nessuno|Anello|Antenna|Codini|Coda alta|Chignon|Trecce|Codino basso|Due chignon|Cresta') },
};
export const BARBE = L('Nessuna|Rasata|Pizzetto|Baffi|Barba piena|Barba lunga'), ORECCHIE = L('Tonde|Da elfo'), ORECCHINI = L('Nessuno|Cerchi|Punti luce|Stelle pendenti|Monete|Anelli in alto');
export const FANTASIE = L('Tinta unita|Righe|Gessato|Quadretti|Pois|Stelle|Candele|Blocchi|Circuito|Mimetica|Rombi|Onde|Pixel|Sfumatura|Fiamme|Galassia'), FINITURE_T = L('Opaco|Lucido|Lucidissimo|Metallo|Neon|Olografico|Brillantini|Velluto');
/** nomi delle parti colorate di un capo: servono a chi sceglie e a chi legge lo schermo a voce */
export const PARTI = { hat: ['Colore', 'Bordo', 'Dettaglio'], eye: ['Montatura', 'Lenti', 'Dettaglio'], nec: ['Colore', 'Secondo', 'Dettaglio'], top: ['Tessuto', 'Secondo', 'Dettagli'], glo: ['Colore', 'Bordo', 'Dettaglio'], leg: ['Tessuto', 'Secondo', 'Dettagli'], fee: ['Tomaia', 'Suola', 'Lacci'], bac: ['Colore', 'Secondo', 'Dettaglio'] };
