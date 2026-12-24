// Foto di gruppo: chi è nei paraggi viene a mettersi accanto a chi gioca e guarda l'obiettivo. Finita la foto, ognuno torna ai fatti suoi.
/** posti attorno a chi gioca, visti dall'obiettivo: [di lato, indietro] in metri */
const POSTI = [[-.86, .30], [.86, .30], [-1.66, .66], [1.66, .66], [-.48, 1.16], [.48, 1.16]];
/** le pose che si fanno tutti insieme; altrimenti ognuno ha la sua */
const INSIEME = new Set(['saluta', 'gioia', 'eroe', 'balla', 'applaude', 'pensa', 'spavento']), LORO = ['saluta', 'fianchi', 'gioia', 'mostra', 'eroe', 'fianchi'];
const R = Math.random;
export class Gruppo {
  /** g = da che parte sta l'obiettivo. Chi viene: i più vicini, svegli, all'aperto e non impegnati */
  constructor(V, g) {
    this.V = V; this.L = []; const { pl, F } = V, p = pl.p, s = Math.sin(g), c = Math.cos(g), posti = [];
    for (const [u, v] of POSTI) { const x = p.x + c * u - s * v, z = p.z - s * u - c * v, y = F.quota(x, z, pl.y + .75); if (Math.abs(y - pl.y) < .42 && y > V.lagoY - .05 && !F.spingi({ x, y, z }, .27, 1.2, .46, false)) posti.push([x, z]); }
    for (const a of V.gente.filter(a => !a.remoto && !a.dentro && !a.soglia && !a.occupato && !a.via_ && a.d < 16 && Math.abs(a.y - pl.y) < 2.2).sort((a, b) => a.d - b.d)) {
      if (!posti.length) break; let k = 0, q = 1e9; posti.forEach(([x, z], i) => { const d = Math.hypot(x - a.p.x, z - a.p.z) + i * .35; if (d < q) { q = d; k = i; } }); const [[x, z]] = posti.splice(k, 1), o = { a, suo: LORO[this.L.length % LORO.length], e: null, t: .1 + R() * .5 };
      a.occupato = true; a.fermo = 0; a.stato = ''; a.frase = null; a.volto = null; a.qui = null; a.g.emo = null; a.vai(x, z, { yaw: g, v: 2.9 }); this.L.push(o);
    }
  }
  passo(dt, q) {
    const C = this.V.R.cam.position; for (const o of this.L) {
      const { a } = o, g = a.g; g.guarda = { x: C.x, y: C.y, z: C.z }; g.umore = q.faccia; g.occhi.t = Math.max(g.occhi.t, .4); if (a.cammina || a.poi > 0) continue; a.gira = Math.atan2(C.x - a.p.x, C.z - a.p.z);
      const e = INSIEME.has(q.posa) ? q.posa : o.suo; if (e !== o.e && (o.t -= dt) < 0) { o.e = e; o.t = .1 + R() * .45; g.fai(e, 1e5); }
    }
  }
  /** grazie a tutti */
  sciogli() { for (const { a } of this.L) { a.occupato = false; a.g.emo = null; a.g.umore = 'calmo'; a.g.guarda = null; if (a.d0.giorno) a.att = null; else { a.qui = 'guarda'; a.t = 1 + R() * 5; } } this.L = []; }
}
