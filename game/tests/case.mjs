// Ogni casa dei PNG rispetta le stesse regole di posizionamento della casa del giocatore
import { HOMES } from '../js/data/homes.js'; import { cleanHome } from '../js/state.js';
globalThis.document ??= { createElement: () => ({ getContext: () => null }) };
const { Interior } = await import('../js/home/interior.js'); const I = Object.create(Interior.prototype); let bad = 0;
for (const k in HOMES) { const h = cleanHome(HOMES[k]); I.h = h; I.win = k === 'stanza' ? 2 : 2.52; if (h.mobili.length !== HOMES[k].mobili.length) { console.log(k, 'arredi sconosciuti'); bad++; } for (const m of h.mobili) if (!I.fits(m)) { console.log(k + ':', m.join(' ')); bad++; } }
console.log(bad ? bad + ' arredi fuori posto' : 'case ok'); process.exit(bad ? 1 : 0);
