// La mappa del Rift: quote, sentieri e luoghi. Tutto il resto (terreno, collisioni, percorsi dei PNG, minimappa) nasce da qui.
// Assi: x verso est, z verso sud, y in alto. Metri.
export const GRID = { x0: -124, z0: -90, nx: 233, nz: 181 }; // passo 1 m
export const LAKE = { x: 18, z: -4, rx: 46, rz: 40 };
export const WATER_MIN = .6, WATER_MAX = 8.5;

// Pianori: disco {x,z,r} oppure rettangolo {x,z,hx,hz}; y = quota, s = larghezza del bordo
export const PLATEAUS = [
  { id: 'approdo', x: 5, z: 61, r: 11, y: 10, s: 7 },
  { id: 'colonia', x: -44, z: 10, r: 16, y: 15, s: 4 },
  { id: 'stazione', x: -64, z: 2, r: 13, y: 15.6, s: 4 },
  { id: 'terrazza1', x: -69, z: 47, hx: 6.4, hz: 20, y: 17.5, s: 1.7 },
  { id: 'terrazza2', x: -84, z: 47, hx: 6.4, hz: 20, y: 21.5, s: 1.7 },
  { id: 'terrazza3', x: -99, z: 47, hx: 6.4, hz: 20, y: 25.5, s: 1.7 },
  { id: 'molo', x: -14, z: 37, r: 7, y: 9.6, s: 5 },
  { id: 'osservatorio', x: -42, z: -48, r: 11, y: 27, s: 4 },
  { id: 'palco', x: 49, z: 50, r: 10, y: 10.5, s: 5 },
  { id: 'cristalli', x: 77, z: 14, r: 13, y: 11, s: 6 },
];
// Dopo i sentieri: incisi nella parete o rialzati dal fondale
export const CARVES = [
  { id: 'porta', x: -20, z: 7, hx: 6, hz: 6, y: 1.15, s: 1.3 },
  { id: 'grotta', x: 6, z: -51, hx: 5.2, hz: 5.2, y: 7.9, s: 1.2 },
  { id: 'fiume', x: 6, z: -68.5, hx: 2.4, hz: 11.6, y: 25.8, s: .9 },
  { id: 'isolotto', x: 7, z: -2, r: 5.6, y: 13, s: 2.6 },
];
// Sentieri: punti [x, z, quota] e mezza larghezza
export const PATHS = [
  { id: 'sud', w: 2.3, p: [[-14, 37, 9.6], [-6, 47, 9.8], [5, 57, 10], [19, 59, 10.1], [35, 55, 10.3], [49, 50, 10.5], [61, 40, 10.8], [70, 27, 11], [76, 14, 11]] },
  { id: 'salita', w: 2.3, p: [[-14, 37, 9.6], [-24, 34, 11], [-33, 27, 13.4], [-41, 18, 15]] },
  { id: 'terrazze', w: 2.1, p: [[-52, 20, 15], [-59, 27, 16.4], [-65, 33, 17.5], [-65, 48, 17.5], [-65, 62, 17.5], [-72, 66, 19.3], [-80, 63, 21.5], [-80, 47, 21.5], [-80, 32, 21.5], [-87, 28.5, 23.5], [-95, 32, 25.5], [-95, 47, 25.5], [-95, 62, 25.5]] },
  { id: 'scienza', w: 2.1, p: [[-45, 0, 15], [-48, -10, 16.4], [-57, -19, 19.6], [-60, -30, 22.8], [-54, -41, 26], [-44, -47, 27]] },
  { id: 'nord', w: 2.1, p: [[-40, -49, 27], [-28, -55, 27.2], [-14, -60, 27.2], [0, -62, 27], [16, -61, 27], [32, -58, 25.8], [48, -51, 23], [62, -39, 19], [72, -23, 15], [77, -6, 12], [77, 14, 11]] },
  { id: 'scalinata', w: 2.2, p: [[-17.4, 32.5, 9.45], [-17.6, 31, 9.35], [-20, 11.5, .95], [-20, 9, 1.1]] },
  { id: 'fondale', w: 1.9, p: [[-20, 9, 1.15], [-8, 12, 1], [10, 16, .95], [30, 12, 1], [47, 8, 1.6], [57, 9, 6.2], [67, 12, 10.9]] },
];
export const STAIRS = { x0: -17.6, z0: 31, y0: 9.6, x1: -20, z1: 11.5, y1: 1.2, w: 2 }; // scalinata sommersa
export const BRIDGE = { a: [-29, 15.05, 7], b: [2.2, 13.05, -.9], sag: 1.5, w: 1.25, n: 14 };
export const DOOR = { x: -26.1, z: 7, y: 4.7, r: 3.3 };
export const ARCH = [[19, 0, -26], [20.6, 8, -25.4], [24.4, 14.6, -23.8], [28.2, 18, -22.3], [32.2, 20.9, -20.7], [36.4, 22.6, -19], [41, 21.4, -17.2], [45.6, 16, -15.4], [48.4, 8, -14.2], [50, 0, -13.6]]; // asse della roccia: si cammina 1,3 m sopra
export const STONES = [[12.8, -9.6, 1.7, 13.3], [16.2, -14.4, 1.5, 14.1], [19.2, -19, 1.6, 15], [22.3, -22.9, 1.7, 15.9]]; // x,z,raggio,quota
export const SOGLIA = { x: 66, z: -42, y: 41, r: 8.5 };
export const AURORA_BRIDGE = { a: [37.6, 23.9, -20.6], b: [59.4, 41, -37], n: 16 };

export const SPOTS = {
  arrivo: { x: 9, z: 66, y: 10, yaw: Math.PI, nome: 'Approdo' },
  approdo: { x: 5, z: 58, nome: 'Approdo', icona: 'pod' },
  molo: { x: -14, z: 35, nome: 'Molo', icona: 'anchor' },
  colonia: { x: -44, z: 14, nome: 'Colonia', icona: 'dome' },
  sartoria: { x: -37.5, z: 1.5, nome: 'Sartoria di Vega', icona: 'shirt' },
  emporio: { x: -44, z: 22.5, nome: 'Emporio di Bullone', icona: 'sofa' },
  terrazze: { x: -65, z: 42, nome: 'Terrazze', icona: 'home' },
  osservatorio: { x: -42, z: -42, nome: 'Osservatorio', icona: 'scope' },
  cascata: { x: 6, z: -60, nome: 'Cascata', icona: 'fall' },
  grotta: { x: 6, z: -51, y: 7.9, nome: 'Grotta della cascata', icona: 'star' },
  palco: { x: 49, z: 47, nome: 'Palco dell’Eco', icona: 'music' },
  cristalli: { x: 77, z: 14, nome: 'Campo dei cristalli', icona: 'gem' },
  arco: { x: 36.4, z: -19, y: 23.9, nome: 'Grande Arco', icona: 'arch' },
  soglia: { x: 66, z: -42, y: 41, nome: 'La Soglia', icona: 'island' },
  porta: { x: -21.5, z: 7, y: 1.15, nome: 'Porta sommersa', icona: 'door' },
};
// Capsule abitative: fila, z. La prima è sempre la tua; le altre sono dei PNG o dei giocatori collegati.
export const PLOTS = [
  { x: -71.4, z: 41, y: 17.5 }, { x: -71.4, z: 32, y: 17.5 }, { x: -71.4, z: 50, y: 17.5 }, { x: -71.4, z: 59, y: 17.5 },
  { x: -86.4, z: 41, y: 21.5 }, { x: -86.4, z: 50, y: 21.5 }, { x: -86.4, z: 59, y: 21.5 }, { x: -86.4, z: 33, y: 21.5 },
  { x: -101.4, z: 41, y: 25.5 }, { x: -101.4, z: 50, y: 25.5 }, { x: -101.4, z: 59, y: 25.5 }, { x: -101.4, z: 33, y: 25.5 },
];
