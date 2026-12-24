// Piccoli scambi con gli abitanti: chi raccoglie qualcosa trova sempre qualcuno a cui fa piacere. Non sono missioni: quelle stanno fuori dal Rift (missioni.js).
import { IDP } from '../data/people.js';
export const noti = s => IDP.filter(k => s.amici[k] > 0).length;
/** per ogni abitante: che cosa gli serve, quanti alla volta, quanti se ne hanno */
export const SCAMBI = {
  vega: { cosa: 'seme', n: 8, ic: 'star', ha: s => s.semi },
  marea: { cosa: 'conchiglia', n: 5, ic: 'shell', ha: s => s.conta.conchiglia || 0 },
  cometa: { cosa: 'bacca', n: 5, ic: 'berry', ha: s => s.conta.bacca || 0 },
  ruggine: { cosa: 'rottame', n: 4, ic: 'cog', ha: s => s.conta.rottame || 0 },
};
export const pronto = (id, s) => { const c = SCAMBI[id]; return !!c && c.ha(s) >= c.n; };
