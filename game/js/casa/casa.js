// Le case: la porta, la tendina a cerchio, la stanza al posto del villaggio, la veduta viva dalle finestre, che cosa si fa con i mobili. La propria si arreda, quelle degli altri si visitano.
import * as T from '../../vendor/three.js';
import { U } from '../motore/base.js';
import { Rend } from '../motore/rend.js';
import { mettiOra } from '../motore/ora.js';
import { apri, immagine } from '../motore/pacco.js';
import { Ombrine } from '../motore/figura.js';
import { Ologramma } from './ologramma.js';
import { T_ } from '../motore/effetti.js';
import { Officina } from './officina.js';
import { Miniature } from './miniature.js';
import { TINTE } from '../data/wardrobe.js';
import { Stanza, CX, CZ, OTT, veduta } from './stanza.js';
import { Azioni } from '../gioco/azioni.js';
import { porta } from '../gioco/passante.js';
import { MOBILI, MISURE } from '../data/furniture.js';
import { MODELLI, tinteDi } from '../data/modelli.js';
import { trend, PHASE } from '../world/trend.js';
import { G, save, fatto, segna } from '../state.js';
import { I } from '../core/input.js';
import { ui, fascia } from '../ui/ui.js';
import { emit, clamp, fmtTime } from '../core/util.js';
import { Ospite } from './ospite.js';
import { scosta } from '../gioco/abitanti.js';
const RAD = Math.PI / 180, C = new T.Vector3(), FERMO = { yaw: Math.PI, vel: 0, aria: false, seduto: false }, NULLA = [0, 0, 0];
/** il Rift visto dalle finestre: pianeta a sinistra, isola col tempietto sul lago, torre dell'occhio, ciliegi in basso a destra */
export const VISTA = { p: [3, 9, 43], v: [19.5, 10.4, 10], fov: 45, asp: 2 };
export const DIST = [12.2, 13.8, 15.6];
let pacco = null; const arte = new Map();
/** i modelli dei mobili: una volta sola, mentre si è sul titolo o alla prima porta */
export const carica = base => pacco ??= apri(base + 'mobili.txt').catch(e => { pacco = null; throw e; });
/** immagini dei quadri, rimpicciolite: appese alla parete bastano 512 punti */
async function quadro(n) { const i = await immagine('assets/art/' + n + '.webp'), k = Math.min(1, 512 / i.width), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); i.close?.(); const t = new T.CanvasTexture(c); t.flipY = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4; arte.set(n, t); }
export const quadri = L => Promise.all([...new Set(L.map(m => MOBILI[m[0]]?.art).filter(n => n && !arte.has(n)))].map(n => quadro(n).catch(() => { })));
export const immagineDi = n => arte.get(n);
/** punto del mondo a (u, v) metri da un mobile, nel suo verso (v = davanti) */
export const locale = (m, u, v) => { const a = m[3] * OTT, s = Math.sin(a), c = Math.cos(a); return [CX + m[1] + u * c + v * s, CZ + m[2] + v * c - u * s]; };
/** posti a sedere: [di lato, in avanti, quota del cuscino] */
const SEDILI = { cuccia: [[0, .08, .43]], divano: [[-.36, .27, .515], [.36, .27, .515]], poltrona: [[0, .15, .505]], sedia: [[0, .03, .54]], pouf: [[0, 0, .37]] };
/** letti: in avanti e quota del bacino di chi dorme */
const LETTI = { letto: { u: -.10, v: -.10, y: .555, lato: -1 }, amaca: { v: 0, y: .42, lato: 1, tipo: 4 } };

export class Casa {
  constructor(V, pa) {
    this.V = V; this.pa = pa; this.az = new Azioni(V); this.st = null; this.occupato = false; this.suona = 0; this.v = null; this.osp = null; this.sedili = []; const o = V.W.posti.casa1; this.mia = { q: porta(o), y: o.p[1] }; this._uscio(this.mia); G.puoCasa = true;
    this.modello();
    V.dettagli?.then(() => carica(V.base)).catch(() => { });
  }
  /** il modello scelto all'inizio: forma, porta, contorni, luci e colori di partenza */
  modello() {
    const { V, pa } = this, o = V.W.posti.casa1, M = MODELLI[G.s.casa.mod] || MODELLI[0]; this.orig = M.c; if (o.m === M.m) return this.dipingi(); o.fm ??= o.m; V.W.cambia('casa1', M.m, this.tinte()); V.F.cambia(o);
    this.mia.q = porta(o); if (!this.v) this._uscio(this.mia); const a = pa.az.punti.find(p => p.id === 'casa'); if (a) { a.x = this.mia.q.fuori.x; a.z = this.mia.q.fuori.z; }
  }
  /** da quale porta si entra e si esce: la propria, quella di chi si visita, o il punto in cui si era */
  _uscio({ q, y }) { this.q = q; this.uscio = { x: q.fuori.x, y, z: q.fuori.z, yaw: q.yaw }; }
  get dati() { return this.v ? this.v.casa : G.s.casa; }
  /** tendina a cerchio attorno a chi gioca; con i movimenti ridotti una dissolvenza */
  _iride(apre) {
    const { V } = this, { pl, R } = V; emit('iride', apre); if (!G.s.opz.moto) return ui.fade(!apre, 240); const s = V.schermo(pl.p.x, pl.y + .7, pl.p.z); return R.iride(apre, apre ? 640 : 480, s ? clamp(s.x / R.L, .08, .92) : .5, s ? clamp(s.y / R.A, .12, .88) : .55);
  }
  /** tasto H, menu, pulsante: dentro si arreda, fuori si torna a casa da dovunque */
  async tasto(sicuro) {
    const { V, pa } = this, p = V.pl.p; if (this.occupato || G.scena !== 'mondo') return; if (this.st) { if (!this.v) return ui.open('arreda'); if (pa.dialogo.a || !await ui.ask('Torni a casa tua?', 'Saluti e segui la scia fino a casa.', 'A casa', 'Resto qui')) return; return this.esci(() => this.entra()); } if (pa.gara.viva) return ui.toast({ t: 'Prima finisci la corsa', s: 'Pixel ti aspetta alla prossima bandierina.', ic: 'flag' });
    if (!sicuro && Math.hypot(p.x - this.uscio.x, p.z - this.uscio.z) > 9 && !await ui.ask('Torni a casa?', 'La scia conosce una scorciatoia. Uscendo ti ritrovi davanti alla porta.', 'A casa', 'Resto qui')) return; this.entra();
  }
  /** v = visita {t, s, casa, nome, o: edificio, ospite, in, via, dove, porta}; senza v si entra in casa propria */
  async entra(v = null) {
    const { V, pa } = this, { pl } = V; if (this.occupato || V.dentro || G.scena !== 'mondo' || pa.gara.viva) return false; this.occupato = true; this.v = v; if (v) this._uscio(v.o ? { q: porta(v.o), y: v.o.p[1] } : { q: { fuori: { x: pl.p.x, z: pl.p.z }, dentro: { x: pl.p.x, z: pl.p.z }, yaw: pl.yaw }, y: pl.y }); const q = this.q, casa = this.dati; ui.cine = {}; ui.sync(); pl.blocco = true; pa.az.fermo = 1.5; pa.meta = null; V.scia.guida(null); if (pl.seduto) pl.alzati();
    if (Math.hypot(pl.p.x - q.fuori.x, pl.p.z - q.fuori.z) < 2.2) pl.verso = { x: q.dentro.x, z: q.dentro.z, max: 1.2 }; emit('porta', null); if (!v) this._primo(); const pronto = Promise.all([carica(V.base), quadri(casa.mobili)]); pronto.catch(() => { });
    await this._iride(false); const t = setTimeout(() => ui.fade(true, 200, 'Cerco le chiavi…'), 600); let ok = true;
    try { const [pk] = await pronto; this._monta(pk); V.disegna(.016); } catch (e) { console.error('Casa', e); ok = false; pa.az.fermo = .4; if (this.st || this.fuori) this._smonta(); else this._mia(); ui.toast({ t: 'La porta è bloccata', s: 'I mobili non sono arrivati. Controlla la connessione e riprova.', ic: 'home' }); }
    clearTimeout(t); ui.fade(false, 200); pl.verso = null; pl.blocco = false; await this._iride(true); ui.cine = null; ui.sync(); this.occupato = false; if (!ok) return false; pa.salva(true); emit('casa-dentro', v ? v.id : true); this.pronta = 1; if (v) this._visita(); else this._saluto(); return true;
  }
  _mia() { if (this.v) { this.v = null; this._uscio(this.mia); } }
  /** in visita: di chi è la casa, e dove sta chi ci abita se non c'è */
  _visita() { const v = this.v; ui.banner(v.t, v.s); if (!v.ospite && v.via) setTimeout(() => { if (this.v === v && !ui.stack.length) ui.sub('', v.nome + ' è in giro. ' + v.via, 6000); }, 2600); }
  /** la prima volta ci sono già due o tre cose, regalo della colonia */
  _primo() { const s = G.s; if (fatto('casa')) return; segna('casa'); if (s.casa.mobili.length) return; for (const m of (MODELLI[s.casa.mod] || MODELLI[0]).mobili) { s.casa.mobili.push([...m]); const n = s.casa.mobili.filter(x => x[0] === m[0]).length; s.inv[m[0]] = Math.max(s.inv[m[0]] || 0, n); } this.nuova = 1; }
  _saluto() { if (!this.nuova) return; this.nuova = 0; ui.banner('Casa tua', 'La colonia ti ha lasciato l’essenziale'); setTimeout(() => { if (this.st && !ui.stack.length) ui.sub('', I.device === 'touch' ? 'Tocca il divano in alto per spostare e aggiungere mobili.' : 'Premi H per spostare e aggiungere mobili.', 6000); }, 3400); }
  _monta(pk) {
    const { V, v } = this, { R, pl, occ, fx } = V, casa = this.dati, B = R.ql === 'bassa'; this.era = { alto: occ.alto, dist: occ.dist, tieni: pl.tieni, t: performance.now() }; pl.tieni = null; V.fu = { suolo: U.uSuolo.value, lamp: U.uLamp.value, mappa: U.uMappa.value.clone(), F: V.F };
    this.rV = R._rt(B ? 768 : 1536, B ? 384 : 768); this._veduta(); veduta(this.rV.texture); fx.vuota(); this.pa.altri.svuota(); this.roba = [pl.g.mesh, Ombrine.unica.mesh, fx.mesh, ...(v?.ospite ? [v.ospite.g.mesh] : [])]; this.fuori = R.insieme(Rend.scene(), this.roba); R.chiudi({ raggio: 7.6, lontano: 16, om: 640 });
    const st = this.st = new Stanza(V, pk, casa, { art: immagineDi, porta: v ? v.porta ?? 0x6a4fd0 : this.tinte()[2], cerca: !!v, schermo: (q, s) => this._schermo(q, s) }); V.usaFisica(st.F); V.dentro = this; this._ripara(st); this.t = 0; this.tM = 0; this._schermi(); pl.metti(CX, CZ + st.d / 2 - 1.05, 0, Math.PI);
    occ.gira(null); occ.k = 0; occ.scarto = [0, 0]; occ.auto = 0; occ.fov = 36; occ.giro = 45 * RAD; occ.alto = 33 * RAD; occ.dist = DIST[casa.misura]; occ.sed = 0; occ.scossa = 0; occ.subito(this._centro()); occ.passo(.001, this._centro(), FERMO, NULLA, st.F); st.subito(R.cam); this._usi(); this.pronta = 0; if (v?.ospite) { this.osp = new Ospite(this, v.ospite, v.in); this._usi(); } ui.casa(!v);
  }
  /** i mobili possono avere cambiato misura da quando la casa è stata salvata: chi non ci sta più si sposta di poco, o torna nel magazzino */
  _ripara(st) {
    const o = Object.assign(Object.create(Officina.prototype), { st, V: this.V, casa: st.casa }), area = q => q.d.w * (q.d.t === 'w' ? q.d.h : q.d.d), L = st.pezzi.filter(q => !o.valido(q)).sort((a, b) => area(a) - area(b)); let sp = 0, via = 0;
    for (const q of L) { if (o.valido(q)) continue; if (q.d.t === 'w' ? o._accanto(q, 3) : (o._dentro(q), o.valido(q) || o._vicino(q, 4))) { sp++; continue; } const i = st.casa.mobili.indexOf(q.m); if (i >= 0) st.casa.mobili.splice(i, 1); st.togli(q); via++; }
    if (!(sp + via)) return; st._finestre(); st.aggiorna(); if (this.v) return; save(); setTimeout(() => ui.toast({ t: 'I mobili hanno un aspetto nuovo', s: via ? (via > 1 ? via + ' non ci stavano più e sono' : 'Uno non ci stava più ed è') + ' nel magazzino.' : 'Qualcuno si è spostato di poco per starci bene.', ic: 'sofa' }), 1600);
  }
  _smonta() {
    const { V, pa, st, era, q } = this, { R, pl, occ, fx } = V, fu = V.fu; this.suona = 0; this.occhiale = null; this.osp?.via(); this.osp = null; pa.altri.svuota(); if (pl.seduto) pl.seduto = null; pa.seduta = 0; pl.g.emo = null; V.scia.guida(null); fx.vuota(); if (st) st.via(); this.st = null; V.dentro = null; if (this.fuori) { R.insieme(this.fuori, this.roba); R.altra = null; this.fuori = null; }
    R.chiudi(null); if (fu) { U.uSuolo.value = fu.suolo; U.uLamp.value = fu.lamp; U.uMappa.value.copy(fu.mappa); V.usaFisica(fu.F); } V.fu = null; veduta(null); this.rV?.dispose(); this.rV = null; R.uF.t.value.w = 1; this.az.punti = []; this.az.scelto = null; ui.prompt(null); ui.casa(false);
    const y = this.uscio.y, s = Math.sin(q.yaw), c = Math.cos(q.yaw); pl.tieni = G.s.oggi.dest ? era.tieni : null; pl.metti(q.fuori.x + s * .35, q.fuori.z + c * .35, y, q.yaw); occ.gira(null); occ.k = 0; occ.scarto = [0, 0]; occ.auto = G.s.opz.segue; occ.fov = 45; occ.alto = era.alto; occ.dist = era.dist; occ.giro = q.yaw; occ.subito({ x: pl.p.x, y: pl.y, z: pl.p.z }); occ.passo(.001, { x: pl.p.x, y: pl.y, z: pl.p.z }, FERMO, NULLA, V.F); this._mia();
  }
  /** fuori dalla porta; poi = che cosa fare appena usciti */
  async esci(poi) {
    if (this.occupato || !this.st) return; const { V, pa } = this, { pl } = V; this.occupato = true; ui.closeAll(); ui.cine = {}; ui.sync(); pl.blocco = true; if (pl.seduto) pl.alzati(); if (Math.abs(pl.p.x - CX) < 1.4 && pl.p.z > CZ + this.st.d / 2 - 1.8) pl.verso = { x: CX, z: CZ + this.st.d / 2 + .4, max: .9 }; emit('porta', null);
    await this._iride(false); pl.verso = null; this._smonta(); V.disegna(.016); pl.blocco = false; await this._iride(true); ui.cine = null; ui.sync(); this.occupato = false; pa.az.fermo = .8; pa.salva(true); emit('casa-dentro', false); poi?.();
  }
  // ---- arredare -----------------------------------------------------------------------------------------
  /** i quattro colori di fuori: muri, tetto, porta e finestre, tende */
  tinte() { return tinteDi(G.s.casa, TINTE); }
  dipingi() { this.V.W.ricolora('casa1', this.tinte()); }
  /** apre il cantiere: tutti da parte, stanza vista dall'alto; dopo = aggiorna il pannello */
  cantiere(dopo) { const { V } = this, { pl, occ } = V; if (pl.seduto) pl.alzati(); pl.g.emo = null; this.suoni = this.st.pezzi; this.via = true; this.eraO = [occ.alto, occ.dist]; ui.prompt(null); G.miniature ||= new Miniature(V.R, this.st.pk); this.quale = null; return this.off = new Officina(this, dopo); }
  /** chiude il cantiere; torna quanti pezzi erano solo in prova */
  finito() {
    const { V, off, st } = this, { pl, occ } = V, n = off.fine(); this.off = null; this.esterno = null; this.via = false; occ.gira(null); occ.scarto = [0, 0]; occ.giro = off.g * RAD; occ.g = occ.giro; [occ.alto, occ.dist] = this.eraO; occ.dist = Math.min(occ.dist, DIST[st.casa.misura]); if (st.colPorta !== this.tinte()[2]) { st.colPorta = this.tinte()[2]; st.rifai(); }
    const p = { x: pl.p.x, y: 0, z: pl.p.z }; for (let i = 0; i < 4; i++) st.F.spingi(p, .30, 1.2, .13, true); const x = p.x, z = p.z; st.F.spingi(p, .30, 1.2, .13, true); if (st.F.terreno(x, z) > 90 || Math.hypot(p.x - x, p.z - z) > .02 || Math.hypot(x - pl.p.x, z - pl.p.z) > 1.6) pl.metti(CX, CZ + st.d / 2 - 1.05, 0, Math.PI); else pl.metti(x, z, 0, pl.yaw); this._usi(); save(true); return n;
  }
  /** più spazio: tendina, stanza nuova, tendina */
  async allarga(i) { const { V } = this, { R } = V, m = G.s.opz.moto; if (this.occupato) return; this.occupato = true; if (m) await R.iride(false, 420, .5, .5); else await ui.fade(true, 240); this.off.allarga(i); V.occ.dist = DIST[i]; this.eraO[1] = DIST[i]; V.disegna(.016); emit('casa-grande', i); if (m) await R.iride(true, 620, .5, .5); else await ui.fade(false, 240); this.occupato = false; ui.banner(MISURE[i].n, MISURE[i].w + ' × ' + MISURE[i].d + ' metri tutti tuoi'); save(true); }
  /** la casa vista da fuori mentre se ne scelgono i colori: gira un poco trascinando */
  _daFuori() {
    const { V } = this, { R } = V, b = document.querySelector('.scr.lato .sheet')?.getBoundingClientRect(), W = innerWidth, H = innerHeight, basso = b && b.width > W * .9, fx = b && !basso ? b.left / W : 1, fy = basso ? b.top / H : 1, asp = R.L / R.A, fov = asp < .8 ? 54 : 40, t = Math.tan(fov * RAD / 2), alto = V.W.posti.casa1.g.alto, M = [-42.4, 4.6 + Math.max(1.9, alto * .43), -6.6], D = Math.max(9.4 / (2 * t * asp * fx), Math.max(7.6, alto + 2.2) / (2 * t * fy)), g = .94 + this.esterno.g, a = .22, u = [Math.sin(g) * Math.cos(a), Math.sin(a), Math.cos(g) * Math.cos(a)], dx = t * asp * D * (1 - fx), dy = t * D * (1 - fy);
    V.foto({ p: M.map((v, i) => v + u[i] * D), v: [M[0] + Math.cos(g) * dx, M[1] - dy, M[2] - Math.sin(g) * dx], fov, asp, curva: .002, fuoco: D * .8 });
  }
  // ---- finestre e schermi ------------------------------------------------------------------------------
  _veduta() { const { V } = this; V.foto(VISTA, this.rV); this.oV = V.sole; this.tV = V.R.ql === 'bassa' ? 45 : 20; }
  /** il monitor mostra l'andamento vero, come il tabellone in piazza */
  _schermo(q, st) {
    if (q.id === 'postazione') { if (!q.sch) { q.sch = new Ologramma(this.V.R); q.Ms = new T.Matrix4().makeTranslation(.12, 1.76, -.44); st.schermi.push(q.sch); q.schermo = () => this._spegni(q, st); } else this.V.R.acque.add(q.sch.mesh); return; }
    if (q.id !== 'monitor') return; if (!q.sch) { q.sch = new Ologramma(this.V.R, 1.36, .78, 0, 734); st.schermi.push(q.sch); q.schermo = () => this._spegni(q, st); } else this.V.R.acque.add(q.sch.mesh);
    const a = { o: q.sch.mesh, u: q.u, y: q.y, z: .086, Q: new T.Matrix4(), p: q.p }; st.pareti[q.p].app.push(a); q.altri.push(a); st.vecchi[q.p] = 9; this.tM = 0;
  }
  _spegni(q, st) { const i = st.schermi.indexOf(q.sch); if (i >= 0) st.schermi.splice(i, 1); q.sch?.via(); q.sch = null; }
  _schermi() { for (const s of this.st.schermi) s.disegna(); }
  // ---- ogni fotogramma ---------------------------------------------------------------------------------
  /** il centro dell'inquadratura segue solo in parte: la stanza resta tutta in vista */
  _centro() { const { V, st } = this, p = V.pl.p, m = DIST[st.casa.misura], v = V.R.L < V.R.A, z = clamp((m - V.occ.dist) / (m - 6.5)) * .8, k = (a) => a + (1 - a) * z; return C.set(CX + (p.x - CX) * k(v ? .86 : .45), V.pl.y * .5 - .15, CZ + (p.z - CZ) * k(v ? .6 : .42)); }
  passo(dt, I_, look) {
    const { V, st } = this, { pl, occ, fx, R } = V; if (!st) return; this.t += dt; if ((this.tV -= dt) < 0 || Math.abs(V.sole - this.oV) > .5) this._veduta(); if (this.occhiale) { this._guarda(dt, look); look = NULLA; }
    if (this.off) { this.off.passo(dt); if (this.esterno) this.esterno.g = clamp(this.esterno.g - look[0], -.34, .42); else this.off.regia(dt, look); look = NULLA; }
    pl.passo(dt, I_, occ.g); if (this.osp) { this.osp.passo(dt); this.pa.dialogo.passo(dt); scosta(V); } st.aria(dt, fx); this._note(dt); fx.passo(dt); occ.alto = clamp(occ.alto, 15 * RAD, 62 * RAD); occ.dist = clamp(occ.dist, 6.5, DIST[st.casa.misura] + 1.5); occ.passo(dt, this._centro(), FERMO, look, V.F); st.passo(dt, V.sole, R.cam); if ((this.tM -= dt) < 0) { this.tM = 2; this._schermi(); }
    if (!this.occupato && !pl.seduto && !this.pa.dialogo.a && pl.p.z > CZ + st.d / 2 + .10) this.esci();
  }
  disegna() {
    const { V, st } = this, { R, pl } = V; if (this.off) G.miniature.passo(); if (this.esterno) return this._daFuori(); if (this.occhiale) return V.foto(this.occhiale.r, null, [.5, .5, R.L < R.A ? .24 : .46, 1]); R.taglia(); U.uT.value = V.t; mettiOra(V.sole); st.luce(V.sole); R.fuoco.set(CX, 1, CZ); R.uF.g.value.y = 1.05; R.uF.t.value.w = .5; U.uBuco.value.set(0, 0, 0, 0); R.specchio = st.pavi[0] > 0 ? 0 : null;
    let n = R.q.vicini + 1; for (const k of [pl.g, ...(this.osp ? [this.osp.a.g] : []), ...this.pa.altri.figure()]) { k.cela = !!this.via; const m = k.mesh; m.layers.mask = this.via ? 0 : 1; m.userData.noOm = m.userData.noRif = !!this.via; k.lod(n-- > 0 ? 0 : 1); } R.disegna();
  }
  mostra() { if (this.off || this.occhiale) return; this.az.mostra(); if (this.osp && !this.pa.dialogo.a) this.osp.mostra(this.az.scelto?.id); this.pa.altri.mostra(this.az.scelto?.id); }
  /** l'obiettivo in alto a sinistra: solo finché non si è provato ad arredare */
  traguardo() { return this.v ? { t: this.v.t, d: null, a: null, nota: this.v.nota ? this.v.nota() : this.v.ospite ? 'In visita da ' + this.v.nome : this.v.nome + ' è fuori' } : fatto('arreda') ? null : { t: 'Arreda la tua casa', d: null, a: null, nota: I.device === 'touch' ? 'Tocca il divano in alto' : 'Premi H' }; }
  // ---- che cosa si fa con i mobili ---------------------------------------------------------------------
  /** un punto libero dove rialzarsi, il più vicino possibile al davanti */
  _sbocco(m, u, d) { const F = this.st.F; for (const [a, b] of [[u, d], [u - .5, d], [u + .5, d], [u, d + .4], [-d - .5, 0], [d + .5, 0], [u, -d - .4]]) { const [x, z] = locale(m, a, b); if (F.terreno(x, z) > 90) continue; const o = { x, y: 0, z }; F.spingi(o, .30, 1.2, .13, true); if (Math.hypot(o.x - x, o.z - z) < .06) return [x, z]; } return [CX, CZ + this.st.d / 2 - .6]; }
  /** quanto un pezzo appeso sta davanti alla parete, e il punto a terra da cui lo si usa */
  _muro(q, k = .55) { const w = this.st.pareti[q.p]; return { x: CX + w.c[0] + Math.cos(w.a) * q.u + w.nz[0] * k, z: CZ + w.c[1] - Math.sin(w.a) * q.u + w.nz[1] * k }; }
  _usi() {
    const { V, pa, st } = this, { pl } = V, A = this.az, v = this.v; this.sedili = []; A.punti = []; A.scelto = null; const agg = o => A.aggiungi(o); agg({ id: 'esci', x: CX, y: 0, z: CZ + st.d / 2 - .22, r: .62, h: 1.75, peso: .25, t: 'Esci', ic: 'door', fn: () => this.esci() });
    if (this.osp) { const a = this.osp.a; agg({ id: 'ospite', pos: () => ({ x: a.p.x, y: a.sede ? 0 : a.y, z: a.p.z }), r: 1.8, h: 1.75, peso: -.35, t: 'Parla con ' + a.d0.nome, ic: 'chat', se: () => !pa.gente.parlante && !a.salto, fn: () => pa.dialogo.parla(a) }); }
    pa.altri.usi(A);
    st.pezzi.forEach((q, i) => {
      const { d, m, id } = q, u = d.uso, [x, z] = d.t === 'w' ? [0, 0] : [CX + m[1], CZ + m[2]], fronte = (k = 0) => locale(m, 0, d.d / 2 + k);
      if (u === 'siedi') (SEDILI[id] || [[0, 0, .5]]).forEach((s, j) => { const [sx, sz] = locale(m, s[0], s[1]), yaw = m[3] * OTT, S = { x: sx, y: q.y + s[2] - .2225, z: sz, yaw, tipo: 1, ay: 0, chi: null }; [S.ux, S.uz] = this._sbocco(m, s[0], d.d / 2 + .34); this.sedili.push(S); agg({ id: 'q' + i + '_' + j, x: sx, y: q.y, z: sz, r: 1.15, h: 1.25, t: 'Siediti', ic: 'sofa', se: () => !S.chi, fn: () => { const [ux, uz] = this._sbocco(m, s[0], d.d / 2 + .34); pl.siediti({ x: sx, y: q.y + s[2] - .222, z: sz, yaw, ux, uz, tipo: 1 }); } }); });
      else if (u === 'dormi') { if (!v) agg({ id: 'q' + i, x, y: 0, z, r: 1.55, h: 1.35, t: 'Riposa', ic: 'bed', fn: () => this.dormi(q) }); }
      else if (u === 'vesti') { const [a, b] = fronte(.1); if (!v || id === 'specchio') agg({ id: 'q' + i, x: a, y: 0, z: b, r: 1.0, h: 1.9, fum: { x, y: 0, z }, t: id === 'specchio' ? 'Specchiati' : id === 'armadio' ? 'Apri l’armadio' : 'Cambiati', ic: 'shirt', fn: () => ui.open('vestiario') }); }
      else if (u === 'trend' || u === 'marea') { const w = d.t === 'w', [a, b] = fronte(.3), [e, o] = fronte(-.1), p = w ? this._muro(q) : { x: a, z: b }, f = w ? this._muro(q, .1) : { x: e, z: o }; agg({ id: 'q' + i, ...p, y: 0, r: w ? 1.1 : 1.0, h: w ? q.y + d.h / 2 + .1 : 1.5, fum: { ...f, y: 0 }, t: u === 'trend' ? 'Leggi l’andamento' : 'Guarda la marea', ic: u === 'trend' ? 'chart' : 'clock', fn: () => u === 'trend' ? ui.open('andamento') : this.marea() }); }
      else if (u === 'guarda') agg({ id: 'q' + i, x, y: 0, z, r: 1.15, h: 1.6, t: 'Guarda fuori', ic: 'scope', fn: () => ui.open('telescopio') });
      else if (u === 'musica') { const [a, b] = fronte(.1); agg({ id: 'q' + i, x: a, y: 0, z: b, r: 1.0, h: 1.75, fum: { x, y: 0, z }, t: () => this.suona ? 'Ferma la musica' : 'Metti un disco', ic: 'music', fn: () => { this.suona = this.suona ? 0 : 1; this.jb = q; emit('jukebox', this.suona); if (this.suona) { pl.g.fai('balla', 5); } } }); }
      else if (u === 'suona') agg({ id: 'q' + i, x, y: 0, z, r: 1.0, h: 1.35, t: 'Suona', ic: 'music', fn: () => { pl.g.fai('balla', 6); this.arp = 6; emit('chitarra'); } });
      else if (d.luce && !d.fissa) { const w = d.t === 'w', p = w ? this._muro(q) : { x, z }, alta = Math.min(1.9, w ? q.y + .3 : q.y + d.h + .2); agg({ id: 'q' + i, ...p, y: 0, r: w ? .9 : .95, h: alta, fum: w ? { ...this._muro(q, .1), y: 0 } : null, peso: .45, t: () => q.m[5] ? 'Accendi' : 'Spegni', ic: 'lamp', fn: () => this.luce(q) }); }
    });
  }
  luce(q) { const st = this.st; if (q.m[5]) q.m.length = 5; else q.m[5] = 1; st._vesti(q); st.posa(q); st._lampade(); emit('interruttore', !q.m[5]); this.V.pl.g.fai('prende', .5); save(); }
  marea() { const p = trend.phase; ui.sub('', p.left == null ? 'Le lancette sono ferme all’ultima lettura vera del Rift.' : PHASE[p.id].nome + '. ' + PHASE[p.next].nome + ' fra ' + fmtTime(p.left) + '. ' + PHASE[p.id].dove, 5200); }
  async dormi(q) {
    const { V, pa } = this, { pl } = V, L = LETTI[q.id] || LETTI.letto, m = q.m, yaw = m[3] * OTT + (L.lato || 0) * Math.PI / 2, [x, z] = locale(m, L.u || 0, L.v), [ux, uz] = this._sbocco(m, 0, q.d.d / 2 + .34); if (this.occupato) return; this.occupato = true; pl.siediti({ x, y: q.y + L.y, z, yaw, tipo: L.tipo || 3, ux, uz });
    if (pa.altri.lista().length) { const n = await ui.say({ chi: null, testo: 'Nel Rift non sei solo: il tempo corre uguale per tutti, quindi qui si riposa e basta. Un pisolino?', scelte: [{ t: 'Un pisolino' }, { t: 'Resto solo sdraiato' }] }); ui.sayEnd(); if (n === 0) { pl.g.fai('dorme', 9); emit('dorme'); pa.tU = 20; pl.g.umore = 'felice'; } this.occupato = false; pa.riposo = 1; return; }
    const S = [['Fino all’alba', 6.6, 'info'], ['Fino a mezzogiorno', 12, 'info'], ['Fino al tramonto', 18.4, 'info'], ['Fino a notte', 22, 'moon']].map(s => ({ ...s, d: (s[1] - V.ora + 24) % 24 })).filter(s => s.d > .7), n = await ui.say({ chi: null, testo: V.ora > 20 || V.ora < 5 ? 'Il letto è caldo e fuori ci sono le stelle. Fino a quando dormi?' : 'Un pisolino non ha mai fatto male a nessuno. Fino a quando dormi?', scelte: [...S.map(s => ({ t: s[0] })), { t: 'Resto solo sdraiato' }] }); ui.sayEnd(); const s = S[n]; if (!s) { this.occupato = false; pa.riposo = 1; return; }
    pl.g.fai('dorme', 99); emit('dorme'); await new Promise(k => setTimeout(k, 900)); await ui.fade(true, 800, 'Zzz…'); G.s.sfas += s.d; await new Promise(k => setTimeout(k, 700)); pa.giornata(); this.tV = 0; await ui.fade(false, 900); pl.g.emo = null; pl.g.umore = 'felice'; pa.tU = 10; pl.alzati(); this.occupato = false; ui.banner('Giorno ' + G.giorno() + ', ' + fascia(V.ora), 'Ben svegliato'); pa.salva(true); emit('sveglia');
  }
  /** note che escono dal jukebox e dalla chitarra */
  _note(dt) { const { V } = this, { pl, fx } = V, C_ = [0xff8fd0, 0x7de9f5, 0xffd76a, 0xb99bff]; if (this.arp > 0) this.arp -= dt; if (!this.suona && !(this.arp > 0)) return; if (this.suona && !this.st.pezzi.includes(this.jb)) { this.suona = 0; emit('jukebox', 0); return; } if ((this.tN = (this.tN || 0) - dt) > 0) return; this.tN = .5; const c = C_[Math.random() * 4 | 0]; if (this.suona) fx.simbolo(T_.NOTA, CX + this.jb.m[1], 1.65, CZ + this.jb.m[2], c, .28); if (this.arp > 0) fx.simbolo(T_.NOTA, pl.p.x, pl.y + 1.4, pl.p.z, c, .28); }
  // ---- telescopio ----------------------------------------------------------------------------------------
  punta(si) { const V = this.V; this.occhiale = si ? { g: .93, a: .065, r: { p: [-39, 9.3, -6.6], v: [0, 0, 0], fov: 15, curva: .0012, fuoco: 40, neb: [55, 230, .42, 0] } } : null; if (si) this._guarda(0, NULLA); else V.R.uF.sip.value.w = 0; }
  _guarda(dt, look) { const o = this.occhiale, f = o.r.fov = clamp(o.r.fov + look[2] * 2.2, 5, 26), k = f / 34; o.g = clamp(o.g + look[0] * k, -.1, 3.24); o.a = clamp(o.a - look[1] * k, -.22, .62); const c = Math.cos(o.a), p = o.r.p; o.r.v = [p[0] + Math.sin(o.g) * c * 40, p[1] + Math.sin(o.a) * 40, p[2] - Math.cos(o.g) * c * 40]; }
}
