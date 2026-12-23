"""Oggetti piccoli che si raccolgono, si portano o si attraversano: cristallo, conchiglia, seme d'oro, bacche di luna, rottame, pacco, anello della gara."""
from case import *
def gemma(h=.30, r=.135, lati=8, c0='#2b6be8', c1='#7df3ff', c2='#ffffff'):
    """taglio a brillante, come l'icona dei cristalli"""
    m = tornio([(0, 0), (r, h * .60), (r * .97, h * .67), (r * .60, h), (0, h * 1.005)], lati, 1); m.liscia(12); y = m.p[:, 1] / h; f = .5 + .5 * np.sin(np.arctan2(m.n[:, 0], m.n[:, 2]) * 3 + 1.3); m.c = misto(c0, c1, np.clip(y * .62 + .42 * f, 0, 1)); q = np.clip((y - .86) * 7, 0, 1) * .55; m.c = m.c * (1 - q[:, None]) + hx(c2) * q[:, None]
    return m.mat(PIENO).luce(lambda p: .34 + .22 * p[:, 1] / h).lucido(.9)
def conchiglia(R=.17):
    A = math.radians(74); rib = lambda t: np.abs(np.cos(t * 6.4))
    def f(u, v): t = (u * 2 - 1) * A; r = R * (v * .97 + .03) * (1 + .055 * rib(t) * v ** 3); z = R * (.40 * np.sin(np.pi * np.clip(v * .86 + .10, 0, 1)) * np.cos(t * .95) + .075 * rib(t) * v); return np.c_[np.sin(t) * r, np.cos(t) * r * .98, z]
    m = griglia(f, 26, 5); t = np.arctan2(m.p[:, 0], m.p[:, 1]); v = np.linalg.norm(m.p[:, :2], axis=1) / R; m.c = misto('#ff8fb6', '#fff3e6', np.clip(.25 + .62 * rib(t) + .25 * np.sin(v * 13), 0, 1)); d = m.copia(); d.t = d.t[:, ::-1]; d.n = -d.n; d.c = misto('#ffd9e4', '#fff8f2', np.clip(v, 0, 1)); P = [m, d, sfera(R * .16, 10, R * .10, R * .15).col('#ff9dbf').tr(0, .004, R * .10)]
    for s in (-1, 1): P.append(lastra(np.array([(0, 0), (s * R * .42, -.004), (s * R * .30, R * .22), (0, R * .22)])[::s], .016, .005).tr(0, -.004, R * .02).col('#ffb7cf'))
    m = unisci(P).mat(PIENO).lucido(.55); m.rot('x', -58).rot('y', 14); m.tr(0, -m.p[:, 1].min() - .012, 0); return ao(m, .3, 32, passo=.002, mxs=2, su=.004)
def stella_gonfia(R=.20, h=.070, n=60, dentro=.47):
    """stella a cinque punte morbide, gonfia come un cuscino"""
    al = math.pi / 5; th = np.arange(n) / n * 2 * math.pi; f5 = np.abs(((th + al) % (2 * al)) - al); r = dentro * math.sin(al) / (dentro * np.sin(al - f5) + np.sin(f5)); k = np.array([.07, .20, .46, .20, .07]); r = sum(w * np.roll(r, i - 2) for i, w in enumerate(k)); r /= r.max(); r = np.r_[r, r[:1]]
    def f(s):
        def g(u, v): t = v * 2 * math.pi; q = np.interp(t, np.r_[th, 2 * math.pi], r); return np.c_[np.sin(t) * R * q * u, np.cos(t) * R * q * u, s * h * np.maximum(1 - np.maximum(u, 1e-4) ** 2.6, 0) ** .60 * (.62 + .38 * q)]
        return g
    a = griglia(f(1), 5, n); b = griglia(f(-1), 5, n); a.t = a.t[:, ::-1]; m = unisci([a, b]); q = m.p[m.t]; m.t = m.t[np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) > 1e-10]; m.liscia(80); d = np.linalg.norm(m.p[:, :2], axis=1) / R; m.c = misto('#fff6c4', '#ffab24', np.clip(d * 1.15 - .05, 0, 1)); m.tr(0, R * .84, 0); return m.mat(PIENO).luce(.46).lucido(.85)
def foglia_larga(l=.26, w=.12, su=.16, giu=.05):
    def f(u, v): s = (v * 2 - 1); k = np.sin(np.pi * np.clip(u, 0, 1) ** .72) ** .8 * (1 - .15 * u); return np.c_[s * w / 2 * k, su * np.sin(u * 1.9) - giu * u * u - .030 * (1 - s * s) * k * -1 - .02 * k, l * u]
    m = griglia(f, 6, 2); y = m.p[:, 2] / l; m.c = misto('#2f8f6b', '#86e0a4', np.clip(y * .7 + .25, 0, 1)); m = m.mat(FOGLIA, .5); d = m.copia(); d.t = d.t[:, ::-1]; d.n = -d.n; return unisci([m, d])
STELI = [(.16, .30, 10), (.15, .36, 128), (.13, .27, 236), (.06, .42, 300)]
def _stelo(r, h, a): g = math.radians(a); c, s = math.cos(g), math.sin(g); return curva([(0, 0, 0), (c * r * .25, h * .62, s * r * .25), (c * r * .72, h * 1.02, s * r * .72), (c * r * 1.05, h * .90, s * r * 1.05)], 3)
def cespo():
    P = [foglia_larga(.27 + .03 * (k % 2), .13, .17 - .03 * (k % 2)).rot('y', k * 60 + 12) for k in range(6)]; P += [tubo(_stelo(*q), [.013, .008], 4, tappi=False).col('#4a9c6e', '#8fe0a0').mat(PIENO) for q in STELI]; m = unisci(P); return ao(m, .4, 40, passo=.002, mxs=2, su=.004).vento(lambda p: .35 * np.clip(p[:, 1] / .4, 0, 1.2) ** 1.4)
def bacca():
    P = []
    for r, h, a in STELI: q = _stelo(r, h, a)[-1]; P += [sfera(.052, 10, .055).col('#ff5fae', '#ffc2e4', (q[1] - .1, q[1])).tr(q[0], q[1] - .050, q[2]).luce(.62).lucido(.85), lastra(stella(.034, .013, 5), .006, .001).rot('x', -90).tr(q[0], q[1] - .001, q[2]).col('#6fc98a')]
    return unisci(P).vento(lambda p: .35 * np.clip(p[:, 1] / .4, 0, 1.2) ** 1.4)
def ruota(R, r, denti, h, foro):
    a = np.arange(denti * 4) / (denti * 4) * 2 * math.pi; q = np.where((np.arange(denti * 4) % 4) < 2, R, r); return lastra(np.c_[np.cos(a) * q, np.sin(a) * q], h, .007, buchi=[arco(foro, 0, 330, 11)[::-1]], liscio=30)
def rottame():
    a = ruota(.18, .142, 9, .05, .055).col('#c9692f', '#f0a05c').rot('x', -28).rot('y', 24).tr(0, .10, 0); b = ruota(.105, .080, 7, .04, .03).col('#8d8fb4', '#d3d6ee').rot('x', -80).rot('y', -30).tr(.17, .045, .07); c = tubo(curva([(-.22, -.03, .10), (-.17, .12, .05), (-.08, .16, .10), (-.02, .06, .19)], 5), .026, 8).col('#7d7aa8', '#b9b9dd'); d = tornio([(.036, 0), (.040, .025), (.030, .035)], 8, 30).col('#5d5a86').rot('x', -28).rot('y', 24).tr(.024, .118, .055)
    l = sfera(.026, 10).col('#ffb46a').luce(.95).tr(.046, .150, .072); m = unisci([a.mat(METALLO, .5), b.mat(METALLO, .5), c.mat(METALLO, .5), d.mat(METALLO), l]); m.e[:, 3] = np.where(m.e[:, 0] == METALLO, .55, m.e[:, 3]); return ao(m, .4, 40, passo=.002, mxs=2, su=.004)
def pacco(w=.32, h=.24, d=.27):
    P = [scatola(w, h, d, .014, 1).col('#cf9c69', '#e6bd8d').mat(CARTA, .6)]; n = .046; P += [scatola(w + .012, h + .012, n, .006).tr(0, -.006, 0), scatola(n, h + .012, d + .012, .006).tr(0, -.006, 0)]
    for s in (-1, 1): t = np.linspace(0, 2 * math.pi, 15)[:-1]; P.append(tubo(np.c_[s * (.055 + .052 * np.cos(t)), h + .040 + .034 * np.sin(t) + .012 * np.cos(t), .018 * np.sin(t * .5) * 0 + t * 0], .021, 6, chiuso=True, schiaccia=.36)); P.append(tubo(curva([(0, h + .012, 0), (s * .045, h + .018, .055), (s * .075, h + .008, .105)], 4), [.018, .014], 5, schiaccia=.4))
    P.append(sfera(.024, 10, .020).tr(0, h + .026, 0)); f = unisci(P[1:]).col('#7a4fe0', '#a98bff').mat(STOFFA, .4); e = lastra(rett(.10, .07, .012), .004, .001).tr(.088, .115, d / 2 + .008).col('#fff8ec'); g = lastra(np.array([(-.022, -.012), (.022, -.012), (.024, .020), (.012, .006), (-.012, .006), (-.024, .020)]), .003, .0005).tr(.088, .113, d / 2 + .013).col('#6a4fd0'); return ao(unisci([P[0], f, e.mat(CARTA), g.mat(PIENO)]), .4, 40, passo=.002, mxs=2, su=.004)
def cerchio(acceso, R=.92):
    a, b = ('#ffd25e', '#ff8ad0') if acceso else ('#b9a6f5', '#8f78e0'); m = anello(R, .058, 48, 10); t = np.arctan2(m.p[:, 1], m.p[:, 0]); k = ss(.42, .58, .5 + .5 * np.sin(t * 8)); m.c = misto(a, b, k); P = [m.luce(.60 if acceso else .10)]
    for s in (-1, 1): o = lastra(np.array([(-.15, -.05), (.15, -.05), (.10, .12), (.025, .245), (-.025, .245), (-.10, .12)]), .07, .018).tr(0, 0, -.035); o.col(a).luce(.45 if acceso else .08); i = lastra(np.array([(-.085, -.01), (.085, -.01), (.055, .10), (0, .175), (-.055, .10)]), .012, .004).tr(0, 0, .034).col('#ff9ed2' if acceso else '#d9ccff').luce(.45 if acceso else .08); P += [(o + i).tr(0, R + .03, 0).rot('z', s * 27)]
    return unisci(P).mat(PIENO).lucido(.6).tr(0, R + .30, 0)
def modelli(): return dict(cristallo=gemma, conchiglia=conchiglia, seme=stella_gonfia, cespo=cespo, bacca=bacca, rottame=rottame, pacco=pacco, cerchio=lambda: cerchio(0), cerchio_su=lambda: cerchio(1))
if __name__ == '__main__':
    import sys
    P = Pacco()
    for n, f in modelli().items():
        m = f(); L = [m]; 
        if len(m.t) > 260: L += [m.copia().semplifica(.34, .06, .2)]
        if len(m.t) > 600: L += [m.copia().semplifica(.12, .20, .06)]
        L += [m.copia().grezzo(60 if n not in ('cerchio', 'cerchio_su') else 160)]; P.mesh(n, *L, om=len(L) - 1); print(f'{n:12s}', [len(x.t) for x in L], np.round(m.p.min(0), 2), np.round(m.p.max(0), 2), flush=True)
    print(P.scrivi(sys.argv[1]))
