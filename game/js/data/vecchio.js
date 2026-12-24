// Dai salvataggi della prima versione (con i gatti) all'aspetto di oggi: i vestiti e i colori scelti restano, il pelo diventa il colore dei capelli.
import { TINTE, PELO, OCCHI, decode, clean } from './wardrobe.js';
import { BASE, codice } from './aspetto.js';
const D = { hat: [0, 12, 2, 3, 13, 5, 4, 11, 7, 8, 9, 10, 6, 0], eye: [0, 1, 2, 3, 4, 5, 6], nec: [0, 1, 2, 3, 4, 5, 6], top: [2, 1, 3, 4, 15, 10, 9, 13, 8, 0, 14, 7], bac: [0, 1, 2, 2, 3, 4, 5, 6, 7], fee: [2, 7, 1, 6, 3, 5] };
const t = i => parseInt(TINTE[i] || TINTE[0], 16);
/** o = aspetto di prima (oggetto) → aspetto di oggi */
export function daVecchio(v) {
  const q = clean(v && typeof v === 'object' ? v : {}), n = { ...BASE }; n.hat = D.hat[q.hat] ?? 0; n.hatA = t(q.hatC); n.eye = D.eye[q.face] ?? 0; n.eyeA = t(q.faceC); n.nec = D.nec[q.neck] ?? 0; n.necA = t(q.neckC); n.top = D.top[q.top] ?? n.top; n.topA = t(q.topC); n.topB = t(q.topD); n.bac = D.bac[q.back] ?? 0; n.bacA = t(q.backC); n.fee = D.fee[q.feet] ?? n.fee; n.feeA = t(q.feetC); n.luc = t(q.luce);
  n.caA = parseInt(PELO[q.fur][1], 16); n.caP = parseInt(PELO[q.mark][1], 16); n.iSB = n.iDB = parseInt(OCCHI[q.eyeC][1], 16); return n;
}
/** completi salvati: stringhe di prima → stringhe di oggi */
export const codiceDaVecchio = c => codice(daVecchio(decode(c)));
