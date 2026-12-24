// I ricordi di viaggio: un quadro per casa per ogni cosa importante vista o fatta nel Rift. Le immagini sono le illustrazioni ufficiali di Nebula Cat.
import { G, giveItem, save } from '../state.js';
import { MOBILI } from '../data/furniture.js';
import { LUOGHI } from '../ui/mappa.js';
import { ui } from '../ui/ui.js';
import { emit, on } from '../core/util.js';
const visto = id => s => s.visti.includes(id);
export const RICORDI = { q_soglia: visto('soglia'), q_finestra: visto('terrazze'), q_osservatorio: visto('osservatorio'), q_acqua: visto('cascata'), q_ponte: visto('isolotto'), q_cristalli: s => s.gara > 0, q_ricompense: s => s.semi > 0 || s.side.vega === 'ok', q_galassia: s => LUOGHI.every(l => s.visti.includes(l.id)) };
/** consegna i quadri guadagnati; zitto = senza avvisi, per chi aveva già giocato prima che ci fossero */
export function ricordi(zitto) { const s = G.s; let n = 0; for (const id in RICORDI) if (!s.ricordi.includes(id) && RICORDI[id](s)) { s.ricordi.push(id); if (!s.inv[id]) giveItem(id, 1, true); n++; if (!zitto) { emit('ricordo', id); setTimeout(() => ui.toast({ t: MOBILI[id].n, s: 'Un ricordo per le pareti di casa', ic: 'frame' }), 1700); } } if (n) save(true); return n; }
export const ascolta = () => [on('scoperta', () => ricordi()), on('raccolto', k => { if (k === 'seme') ricordi(); }), on('vinta', () => ricordi()), on('persa', () => ricordi())];
