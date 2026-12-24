// Chiacchiere con gli abitanti: la vista si avvicina, i due si voltano l'uno verso l'altro, la bocca segue le parole, i comandi del dialogo cambiano la partita.
import { G, save, earn, giveItem } from '../state.js';
import { MOBILI } from '../data/furniture.js';
import { PEOPLE, IDP } from '../data/people.js';
import { GENTE } from '../data/gente.js';
import { ui, fascia } from '../ui/ui.js';
import { on, emit, wrap } from '../core/util.js';
import { trend } from '../world/trend.js';
import { talk } from './grafo.js';
import { noti, pronto } from './scambi.js';
import { fatta } from './missioni.js';
const RAD = Math.PI / 180, elenco = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' e ' + L.at(-1);
export const tempo = t => t < 60 ? t.toFixed(1).replace('.', ',') + ' secondi' : Math.floor(t / 60) + ' minuti e ' + Math.round(t % 60) + ' secondi';
export const RECORD = 13.4; // il tempo di Pixel, finché nessuno fa meglio
export class Dialogo {
  constructor(V, pa, ge) { this.V = V; this.pa = pa; this.ge = ge; this.a = null; ge.parla = a => this.parla(a); on('voce', () => { if (this.a) this.a.g.parla = .17; }); }
  /** le parole che i dialoghi possono leggere */
  vars(a, prima) {
    const s = G.s, V = this.V, F = { fase: () => trend.phase?.id || 'piena', fascia: () => fascia(V.ora), aurora: () => V.aurora > .54, luna: () => !!trend.open?.luna, arc: () => trend.source === 'arc', nome: () => s.nome, noti: () => noti(s), mancano: () => elenco(IDP.filter(k => !s.amici[k]).map(k => PEOPLE[k].nome)), semi: () => s.semi, gemme: () => s.gemme, dest: () => PEOPLE[s.oggi.dest]?.nome || '', oggi: () => PEOPLE[this.pa.destinatario()]?.nome || '', consegna: () => s.oggi.dest === a.id, pacchi: () => s.oggi.pacchi, pronto: () => pronto(a.id, s), missione: () => fatta('post'), giu: () => V.pl.y < .4 && !V.pl.nuota, suona: () => a.stato === 'suona', record: () => tempo(Math.min(s.gara || 999, RECORD)) };
    return k => { const [g, n] = k.split('.'); if (!n) return F[g]?.(); return g === 'a' ? (n === a.id ? prima : s.amici[n] || 0) : g === 'n' ? s.conta[n] || 0 : g === 'q' ? s.side[n] || '' : g === 'f' ? s.fatti[n] : undefined; };
  }
  /** i comandi dei dialoghi: una lista chiusa */
  fai(c) {
    const [k, x, y] = c.split(' '), s = G.s, V = this.V; switch (k) {
      case 'q': s.side[x] = 'ok'; s.amici[x] = Math.min(5, (s.amici[x] || 1) + 2); emit('richiesta', { id: x, stato: 'ok' }); break;
      case 'mobile': giveItem(x, 1, true); V.pl.g.fai('mostra', 2.2); V.fx.stelle(V.pl.p.x, V.pl.y + 1.3, V.pl.p.z, 14); emit('dono'); this.poi.push(() => ui.toast({ t: MOBILI[x].n, s: 'Ti aspetta nel ripostiglio di casa', ic: 'sofa' })); break;
      case 'gemme': earn(+x, 'dono'); break; case 'semi': s.semi = Math.max(0, s.semi + +x); break; case 'prendi': s.conta[x] = Math.max(0, (s.conta[x] || 0) - +y); break; case 'segna': s.fatti[x] = 1; break;
      case 'apri': this.poi.push(() => ui.open(x)); break; case 'pacco': this.pa.prendiPacco(); break; case 'consegna': this.pa.consegna(this.a); break; case 'gara': this.poi.push(() => V.dentro ? V.dentro.esci(() => emit('gara')) : emit('gara')); break; case 'arc': trend.source = x === 'on' ? 'arc' : 'sim'; break; default: console.warn('comando sconosciuto', c);
    }
  }
  async parla(a) {
    if (this.a || ui.dlg || ui.stack.length) return; const { V, ge, pa } = this, pl = V.pl, s = G.s, id = a.id, d = a.d0, prima = s.amici[id] || 0; this.a = ge.parlante = a; this.poi = []; this.t = 0; a.frase = null; a.fermo = 1e9; ui.prompt(null); ui.sub(); pl.vx = pl.vz = 0;
    // alla distanza giusta: né addosso né lontani
    const dx = pl.p.x - a.p.x, dz = pl.p.z - a.p.z, q = Math.hypot(dx, dz) || 1, m = a.sede ? 1.05 : 1.15; if (q < .85 || q > 1.5) pl.verso = { x: a.p.x + dx / q * m, z: a.p.z + dz / q * m, max: 1.1 }; this.d = Math.atan2(dx, dz); this.P = { x: a.p.x + dx / q * m, z: a.p.z + dz / q * m }; this._inquadra(); emit('parla', a);
    const di = (testo, scelte, n) => { if (this.a) { a.g.umore = n.u || 'calmo'; a.tU = 0; if (n.e) a.g.fai(n.e, n.e === 'mostra' || n.e === 'pensa' ? 2.6 : 1.8); } return ui.say({ chi: d.nome, ruolo: prima ? '' : d.ruolo, testo, tinta: d.tinta, look: GENTE[id], umore: n.u || 'calmo', scelte, voce: d.voce }); };
    try { await talk(id, this.vars(a, prima), di, c => this.fai(c)); } catch (e) { console.error(e); }
    // i saluti di fine: amicizia, prossima cosa da fare
    ui.sayEnd(); V.occ.gira(null); V.occ.scarto = [0, 0]; pl.g.guarda = null; a.fermo = .7; a.volto = null; if (!a.sede && !a.cammina && a.stato !== 'suona') a.gira = a.yaw; a.g.umore = 'calmo'; a.saluto = 60; ge.parlante = null; this.a = null; (V.dentro?.az || pa.az).fermo = .6; pa.giornata();
    if (!prima) { s.amici[id] = Math.max(1, s.amici[id] || 0); s.oggi.visti.push(id); const n = noti(s); ui.toast({ t: d.nome, s: n < IDP.length ? 'Nuova conoscenza: ' + n + ' su ' + IDP.length : 'Conosci tutto il Rift!', ic: 'heart' }); emit('conosciuto', a); } else if (!s.oggi.visti.includes(id)) { s.oggi.visti.push(id); s.amici[id] = Math.min(5, s.amici[id] + .5); }
    save(true); for (const f of this.poi) f();
  }
  /** nulla fra la telecamera e i due che parlano? */
  _libera(c, g, alto, dist) { const F = this.V.F, ca = Math.cos(alto), dx = Math.sin(g) * ca, dy = Math.sin(alto), dz = Math.cos(g) * ca; for (let t = .9; t < dist + .2; t += .3) { const x = c[0] + dx * t, y = c[1] + dy * t, z = c[2] + dz * t; if (F.coperto) { if (F.coperto(x, y, z)) return t; continue; } const h = F.terreno(x, z); if (h < 90 && y < h + .25) return t; if (F.spingi({ x, y: y - .15, z }, .22, .3, 0, false)) return t; } return dist + .2; }
  /** di tre quarti, dalla parte più libera e più vicina alla vista di adesso */
  _inquadra() {
    const { V, a, d, P } = this, occ = V.occ, v = V.R.L < V.R.A, y = (a.y + (a.sede ? -.1 : 0) + V.pl.y) / 2 + .80, c = [a.p.x * .52 + P.x * .48, y, a.p.z * .52 + P.z * .48], dist = v ? 6.3 : 4.7, alto = 9; let b = null, bc = 1e9; for (const s of [1, -1]) for (const [k, e] of [[50, 0], [62, .2], [36, .3], [78, .5], [100, 1.1]]) { const g = d + s * k * RAD, l = this._libera(c, g, alto * RAD, dist), q = (dist - Math.min(l, dist)) * 2.2 + e + Math.abs(wrap(g - occ.g)) * .3; if (q < bc) { bc = q; b = { g, l, s }; } }
    this.lato = b.s; occ.gira({ c, giro: b.g / RAD, alto, dist: Math.max(3.2, Math.min(dist, b.l - .3)), fov: 32, vede: 1, chi: a.g }); occ.scarto = v ? [0, .15] : [0, .11];
  }
  passo(dt) {
    const a = this.a; if (!a) return; const pl = this.V.pl; this.t += dt; const d = Math.atan2(pl.p.x - a.p.x, pl.p.z - a.p.z); if (!a.sede && a.stato !== 'suona') a.volto = d; if (!pl.verso && !pl.seduto) pl.yaw = wrap(pl.yaw + wrap(d + Math.PI - pl.yaw) * (1 - Math.exp(-9 * dt))); pl.g.guarda = { x: a.p.x, y: a.y + (a.sede ? .75 : .98) * a.g.scala, z: a.p.z };
  }
}
