// Avvio del gioco.
import { Villaggio } from './gioco/scena.js';
import { Ritmo } from './gioco/ritmo.js';
import { I, initInput, pollInput, takeLook } from './core/input.js';
import { DEFAULT } from './data/wardrobe.js';
const P = new URLSearchParams(location.search), $ = q => document.querySelector(q), test = P.get('test') === '1';
const ui = { key() { }, nav() { }, confirm() { }, back() { }, tab() { } };
async function via() {
  const V = new Villaggio($('#c'), P.get('q') || 'media'); window.V = V; window.I = I; await V.carica(x => { $('#load i').style.width = x * 100 + '%'; }); V.gioca({ ...DEFAULT }); if (P.get('ora')) V.ora = +P.get('ora'); if (P.get('lago')) V.lago(+P.get('lago')); const ri = new Ritmo(V.R, { auto: !test }); window.ri = ri; initInput($('#c'), $('#stick'), ui); document.body.classList.remove('titolo'); $('#title').remove(); $('#fade').classList.remove('on');
  const passo = dt => { pollInput(dt, ui); V.passo(dt, I, takeLook()); }; window.__passo = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) passo(dt); }; window.__disegna = () => { V.disegna(); return { ...V.R.st }; }; window.__pronto = 1; if (test) return;
  let u = 0; const tic = t => { requestAnimationFrame(tic); const ms = t - u; if (ri.hz > 75 && ms < 1000 / 66) return; u = t; ri.passo(ms); const a = performance.now(); passo(Math.min(.05, ms / 1000)); V.disegna(Math.min(.05, ms / 1000)); ri.lavoro(performance.now() - a); }; requestAnimationFrame(tic);
}
via().catch(e => { window.__err = e.stack || String(e); console.error(e); });
