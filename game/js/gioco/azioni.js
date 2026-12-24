// Cose da fare in giro: sedersi, salutare, leggere il tabellone… Ogni punto ha un'etichetta, un'icona e una funzione. Se ce n'è più d'una a portata, Tab passa alla successiva.
import { ui } from '../ui/ui.js';
import { wrap } from '../core/util.js';
export class Azioni {
  constructor(V) { this.V = V; this.punti = []; this.scelto = null; this.fermo = 0; this.vicini = []; this.fisso = null; }
  /** p: {id, x, y, z, r raggio, h altezza del fumetto, t testo, ic icona, fn(), se() quando è attivo} oppure {pos() → {x,y,z}}; fum = punto a cui appendere il fumetto */
  aggiungi(p) { this.punti.push(p); return p; }
  togli(id) { this.punti = this.punti.filter(p => p.id !== id); }
  passo(dt, I) {
    const V = this.V, pl = V.pl, q = pl.p; this.fermo = Math.max(0, this.fermo - dt); let b = null, bd = 1e9, f = null; const L = this.vicini; L.length = 0; if (!I.lock && !pl.aria && !pl.seduto && !this.fermo) for (const p of this.punti) { if (p.se && !p.se()) continue; const c = p.pos ? p.pos() : p, dx = c.x - q.x, dz = c.z - q.z, d = Math.hypot(dx, dz); if (d > (p.r || 1.6) || Math.abs((c.y ?? q.y) - pl.y) > 1.6) continue; const a = d > .35 ? Math.abs(wrap(Math.atan2(dx, dz) - pl.yaw)) : 0; if (a > 1.9 && d > .8) continue; const s = d + a * .5 + (p.peso || 0); L.push(p); if (p === this.fisso) f = c; if (s < bd) { bd = s; b = p; this.c = c; } }
    if (I.cambia && !I.lock && L.length > 1) { this.fisso = b = L[(L.indexOf(this.scelto) + 1) % L.length]; this.c = b.pos ? b.pos() : b; } else if (f) { b = this.fisso; this.c = f; } else this.fisso = null;
    this.scelto = b; if (b && I.act) { this.fermo = .35; b.fn(b); }
  }
  /** fumetto con l'azione, sopra l'oggetto */
  mostra() { const b = this.scelto; if (!b) return ui.prompt(null); const c = b.fum || this.c, s = this.V.schermo(c.x, (c.y ?? this.V.pl.y) + (b.h ?? 1.5), c.z); if (!s) return ui.prompt(null); ui.prompt(typeof b.t === 'function' ? b.t() : b.t, b.ic, s.x, s.y, this.vicini.length); }
}
