// La cartolina dal Rift: carta, francobollo, timbro e targhetta attorno a una foto 3:2. Lo stesso disegno fa da mirino (finestra vuota sul mondo) e da immagine finita.
export const CW = 1600, CH = 1200, FOTO = [44, 44, 1512, 1008];
const TIT = '"Yeseva One", Georgia, serif', TXT = '"Alegreya Sans", sans-serif', INK = '#2b1e45', INK2 = '#5c4a7a', ORO = '#b98a43';
const base = 'assets/', pezzi = {};
const immagine = src => pezzi[src] ||= new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = base + src; });
let P = null;
/** carta, francobollo, timbro, logo e caratteri: si caricano una volta sola */
export const prepara = () => P ||= Promise.all([immagine('ui/pergamena.webp'), immagine('ui/francobollo.svg'), immagine('ui/annullo.svg'), immagine('art/logo.webp'), document.fonts?.load('70px "Yeseva One"'), document.fonts?.load('700 30px "Alegreya Sans"'), document.fonts?.load('800 30px "Alegreya Sans"')].map(p => Promise.resolve(p).catch(() => null))).then(([carta, bollo, annullo, logo]) => ({ carta, bollo, annullo, logo }));

function smusso(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.lineTo(x + w, y + r); g.lineTo(x + w, y + h - r); g.lineTo(x + w - r, y + h); g.lineTo(x + r, y + h); g.lineTo(x, y + h - r); g.lineTo(x, y + r); g.closePath(); }
/** targhetta incisa con il nome del luogo, a cavallo fra la foto e la carta */
function targhetta(g, t, cx, cy) {
  g.font = '400 44px ' + TIT; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const w = Math.max(230, g.measureText(t).width + 108), h = 84, x = cx - w / 2, y = cy - h / 2; g.save(); g.shadowColor = 'rgba(20,8,40,.5)'; g.shadowBlur = 18; g.shadowOffsetY = 7; const o = g.createLinearGradient(x, y, x + w, y + h); [[0, '#fff0c6'], [.28, '#d9b066'], [.52, '#8d6530'], [.74, '#e9c983'], [1, '#a77a3a']].forEach(([k, c]) => o.addColorStop(k, c)); smusso(g, x, y, w, h, 17); g.fillStyle = o; g.fill(); g.restore();
  const v = g.createLinearGradient(0, y, 0, y + h); v.addColorStop(0, '#4a3485'); v.addColorStop(1, '#2a1b52'); smusso(g, x + 5, y + 5, w - 10, h - 10, 14); g.fillStyle = v; g.fill(); smusso(g, x + 12, y + 12, w - 24, h - 24, 10); g.strokeStyle = 'rgba(224,186,112,.75)'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#f7e3ae'; g.fillText(t, cx, cy + 15);
}
/** d = {luogo, nome, quando}; foto = tela o immagine, null lascia la finestra trasparente */
export function disegna(g, m, d, foto) {
  const [fx, fy, fw, fh] = FOTO; g.save(); g.clearRect(0, 0, CW, CH); g.fillStyle = '#f8eed7'; g.fillRect(0, 0, CW, CH); if (m.carta) { g.globalAlpha = .55; for (let y = 0; y < CH; y += 800) for (let x = 0; x < CW; x += 800) g.drawImage(m.carta, x, y, 800, 800); g.globalAlpha = 1; }
  const l = g.createLinearGradient(0, 0, 0, CH); l.addColorStop(0, 'rgba(255,253,244,.75)'); l.addColorStop(1, 'rgba(255,250,235,.35)'); g.fillStyle = l; g.fillRect(0, 0, CW, CH); g.strokeStyle = ORO; g.lineWidth = 2.5; smusso(g, 20, 20, CW - 40, CH - 40, 14); g.stroke();
  if (foto) g.drawImage(foto, fx, fy, fw, fh); else g.clearRect(fx, fy, fw, fh);
  g.strokeStyle = '#3a2a5e'; g.lineWidth = 4; g.strokeRect(fx, fy, fw, fh); g.strokeStyle = 'rgba(247,227,174,.55)'; g.lineWidth = 2; g.strokeRect(fx + 11, fy + 11, fw - 22, fh - 22);
  if (m.logo) { const w = 440, h = w * m.logo.height / m.logo.width; g.save(); g.shadowColor = 'rgba(16,6,44,.75)'; g.shadowBlur = 22; g.shadowOffsetY = 4; g.drawImage(m.logo, fx + 34, fy + 34, w, h); g.restore(); }
  // il francobollo sta a cavallo dell'angolo, annullato dal timbro
  g.save(); g.translate(CW - 158, 160); g.rotate(.062); g.shadowColor = 'rgba(30,12,50,.45)'; g.shadowBlur = 14; g.shadowOffsetY = 6; if (m.bollo) g.drawImage(m.bollo, -95, -114, 190, 228); g.shadowColor = 'transparent'; g.font = '400 27px ' + TIT; g.textAlign = 'center'; g.fillStyle = INK; g.fillText('$NCAT', 0, 91); g.restore();
  if (m.annullo) { g.save(); g.translate(CW - 292, 196); g.rotate(-.10); g.globalAlpha = .92; g.shadowColor = 'rgba(255,250,235,.7)'; g.shadowBlur = 3; g.drawImage(m.annullo, -150, -75, 300, 150); g.restore(); }
  const by = fy + fh; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = INK; g.font = '400 66px ' + TIT; g.fillText('Saluti dal Rift', 62, by + 96); g.textAlign = 'right'; let s = 40; do g.font = '400 ' + s + 'px ' + TIT; while (g.measureText(d.nome).width > 430 && --s > 22); g.fillText(d.nome, CW - 62, by + 68); g.fillStyle = INK2; g.font = '700 28px ' + TXT; g.fillText(d.quando, CW - 62, by + 107); targhetta(g, d.luogo, CW / 2, by + 6); g.restore();
}
export const data = (d = new Date()) => d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
/** tela pronta con la foto dentro */
export async function stampa(foto, d) { const m = await prepara(), c = document.createElement('canvas'); c.width = CW; c.height = CH; disegna(c.getContext('2d'), m, d, foto); return c; }
