// Valori condivisi da tutti i materiali: ogni {value} è lo stesso oggetto in ogni programma, quindi basta scriverlo una volta.
import * as T from '../../vendor/three.js';
const u = v => ({ value: v }), V3 = (...a) => new T.Vector3(...a), V4 = (...a) => new T.Vector4(...a);
export const NP = 4; // luci mobili (fiamma di Nebula, lanterna in mano…)
export const U = {
  uT: u(0), uSole: u(V3(.5, .8, .3)), uSoleC: u(V3(1, 1, 1)), uCie: u(V3(.5, .6, .9)), uOri: u(V3(.5, .5, .7)), uTer: u(V3(.3, .4, .3)), uNebC: u(V3(.7, .8, 1)), uNeb: u(V4(18, 90, .9, 0)), uNotte: u(0),
  uCur: u(V4(0, 0, .004, 0)), uCurD: u(new T.Vector2(0, -1)), uSpec: u(new T.Vector2(0, 0)), uOmM: u(new T.Matrix4()), uOm: u(null), uOmP: u(V4(1 / 2048, .0008, 1, 30)), uMat: u(null), uSuolo: u(null), uLamp: u(null), uMappa: u(V4(-64, -64, 1 / 128, 1 / 128)),
  uVento: u(V4(.8, .3, .6, 0)), uPunti: u(Array.from({ length: NP }, () => V4(0, -99, 0, 0))), uPuntiC: u(Array.from({ length: NP }, () => V3())), uCam: u(V3()), uVelo: u(0), uPix: u(.001), /* quanto è largo un pixel a un metro di distanza */ uLago: u(V4(1, 0, 0, 0)), uCaus: u(null), uBuco: u(V4(0, 0, 0, 0)),
  uFin: u(Array.from({ length: 4 }, () => V4(0, 0, 0, 0))), uFinM: u(Array.from({ length: 4 }, () => V4(0, 0, 0, 0))), uFinS: u(V4(0, 1, 0, 0)), uFinC: u(V3(1, 1, 1)), // finestre della stanza: centro e verso (1 = parete lungo x, −1 = lungo z), mezze misure e raggio degli angoli, direzione e forza del sole che entra, colore
};
