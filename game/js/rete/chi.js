// Chi sta guardando la pagina. Chi la possiede è l'admin del Rift: comincia con il suo personaggio e porta la targa d'oro.
// Lo dice chi ospita la pagina (claude.ai o il server proprio), mai il gioco: gli altri giocatori lo controllano con lo stesso dato, quindi non si può fingere.
import { G, save } from '../state.js';
import { ui } from '../ui/ui.js';
import { emit } from '../core/util.js';
import { CAPO, codice } from '../data/aspetto.js';

/** chiede a chi ospita la pagina; la risposta può tardare, e fuori da claude.ai non c'è */
export async function chi() {
  let u = null; try { u = await window.claude?.use?.('user'); } catch { } if (!u) return;
  const chiedi = f => { try { return Promise.resolve(u[f]?.()).catch(() => null); } catch { return Promise.resolve(null); } }, [suo, id] = await Promise.all([chiedi('isOwner'), chiedi('id')]); G.io = typeof id === 'string' ? id : null; if (suo === true) admin(); emit('chi');
}
const metti = (s, c) => { s.guardaroba = [c, ...s.guardaroba.filter(x => x !== c)].slice(0, 24); }, indossa = s => { s.look = { ...CAPO }; G.vill?.pl?.g?.vesti({ ...CAPO }); };
/** da adesso chi gioca è l'admin */
export function admin() {
  if (G.admin) return; G.admin = true; emit('admin'); const s = G.s; if (s.nome) return investi(); if (G.scena === 'titolo') indossa(s); else metti(s, codice(CAPO)); // sta già creando il personaggio: il suo aspetto lo aspetta fra i look salvati
}
/** la prima volta l'admin indossa il suo personaggio: quello di prima finisce fra i look salvati */
export function investi() {
  const s = G.s; if (!G.admin || s.capo || !s.nome) return; s.capo = 1; const c = codice(s.look); if (c !== codice(CAPO)) { metti(s, c); indossa(s); }
  const t = setInterval(() => { if (G.scena !== 'mondo' || ui.stack.length || ui.cine || ui.dlg) return; clearInterval(t); save(true); ui.toast({ t: 'Sei l’admin del Rift', s: 'Hai il tuo personaggio e la targa d’oro. L’aspetto di prima è fra i look salvati.', ic: 'star', ms: 7000 }); }, 700);
}
