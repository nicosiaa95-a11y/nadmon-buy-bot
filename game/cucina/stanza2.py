"""Secondo giro di mobili al neon: quelli che nella foto non ci sono, ma devono sembrare suoi fratelli.
Stesse regole di stanza.py: in piedi su y=0 e rivolti a +z; quelli da parete hanno il muro in z=0 e il centro nell'origine.
Slot 1 = tinta scelta, 2 = scocca della stanza, 3 e 4 = i due colori del filo di luce della casa."""
from stanza import *
from arredi import SEGNI
import piante as Pi
ORO, ORO1 = '#d79a3c', '#ffe09a'
def oro_(m, l=.0): return m.col(ORO, ORO1).mat(PIENO).lucido(.80).luce(l)
def anello_l(r, x=0, y=0, z=0, k=1, sp=.010, n=32, c=None, v=.56): return lume(np.c_[giro(r, 0, n)[:, 0] + x, giro(r, 0, n)[:, 2] + y, np.full(n, z)], sp, k, True, 5, c, v)   # cerchio acceso che guarda +z
def piede(w, d, y=.0): return ne(tondo(w, .07, d, .02, 0, y, 0, 0))
def bordo(w, d, r, y, sp=.0085, k=1, n=6): q = rett(w, d, r, n); return lume(np.c_[q[:, 0], np.full(len(q), y), q[:, 1]], sp, k, True)     # filo acceso lungo un piano
def maniglia(x, y, z, w=.15): return fi(tondo(w, .012, .012, .005, x, y, z, 0), '#8f86a4', g=.4)
def anta(w, h, x, y, z, r=.055): return gu(lastra(rett(w, h, r, 4, (x, y)), .032, .013, seg=2, retro=False).tr(0, 0, z), .55)
# ---- riposo ------------------------------------------------------------------------------------------------------------------------
def amaca():
    """amaca tesa fra due archi bianchi, col filo di luce che li segue"""
    q = curva([(-.99, 1.16, 0), (-.95, .72, 0), (-.66, .22, 0), (0, .085, 0), (.66, .22, 0), (.95, .72, 0), (.99, 1.16, 0)], 6); P = [gu(tubo(q, .050, 12), .54, .4), lume(q[2:-2] + [0, .012, .046], .0085)]
    for s in (-1, 1):
        P += [gu(tubo(curva([(s * .50, .15, 0), (s * .54, .09, e * .24), (s * .56, .038, e * .46)], 4), [.044, .038], 9), .5, .35) for e in (-1, 1)] + [ne(sfera(.045, 10, .036).tr(s * .56, .036, e * .46), .3) for e in (-1, 1)] + [gu(sfera(.062, 14).tr(s * .99, 1.17, 0), .56, .4), gu(tubo([(s * .80, .955, -.31), (s * .80, .955, .31)], .022, 8), .5, .35)]
        P += [fi(tubo(curva([(s * .985, 1.12, 0), (s * .90, 1.03, (k - 2) * .06), (s * .80, .965, (k - 2) * .125)], 3), .0075, 4, False), '#d9cfee') for k in range(5)]
    y = lambda x: .50 + .46 * (np.abs(x) / .80) ** 2.1
    def f(u, v): x = (u * 2 - 1) * .80; z = v * 2 - 1; l = .38 - .10 * (np.abs(x) / .8) ** 3; return np.c_[x, y(x) + .16 * z ** 2 * (1 - .5 * (np.abs(x) / .8) ** 2), z * l]
    t = griglia(f, 34, 10); t.n = np.where(t.n[:, 1:2] < 0, -t.n, t.n); t = A.verso(t); t = dipingi(ac(t, .50, .05), lambda p: np.abs(((p[:, 0] / .80 * 2.5 + 10.25) % 1) - .5) - .16, lambda m: ac(m, .74, .05)); P.append(t.doppia())
    P += [fi(cuscino(.34, .13, .46).rot('z', 38).tr(-.56, .82, 0), '#efe7f8', '#ffffff', .05), ac(cuscino(.24, .10, .30).rot('z', 30).rot('y', 20).tr(-.42, .74, .10), .40, .05)]; return fine(unisci(P), 1.2)
def divano():
    """divano a guscio: scocca bianca che gira intorno, cuscini colorati, luce radente sotto"""
    P = [piede(1.74, .70), gu(tondo(1.94, .24, .90, .10, 0, .06, 0, 3), .50, .34), gu(tondo(1.94, .60, .25, .115, 0, .22, -.325, 3), .54, .32)] + [gu(tondo(.25, .42, .88, .110, s * .845, .20, .01, 3), .55, .32) for s in (-1, 1)]
    P.append(bordo(1.80, .755, .10, .064, .0105))
    for s in (-1, 1): P += [ac(morbido(.70, .20, .66, .065, .035, .12).tr(s * .360, .29, .115), .50, .07), ac(morbido(.66, .36, .19, .075, .030, .12).rot('x', -9).tr(s * .355, .485, -.165), .62, .07), toppa_l(.12, .0060, .4545).tr(s * .845, .42, 0)]
    c = unisci([ne(cuscino(.34, .13, .34), .06, '#15121f', '#2e2942'), fi(sdraia(lastra(toppa(.17), .004, .0015, retro=False)).tr(0, .0635, 0), '#f3eefc', g=.05, l=.12)]); P += [c.rot('x', 64).rot('y', 14).tr(-.50, .66, .02), fi(cuscino(.32, .13, .32).rot('x', 62).rot('y', -16).tr(.54, .645, .02), '#efe7f8', '#ffffff', .05)]; return fine(unisci(P), .9)
def poltrona():
    """poltrona a uovo: guscio bianco, orlo acceso, dentro tutta cuscino"""
    H = lambda t: .40 + .19 * ss(.20, .42, t) + .33 * ss(.46, .85, t)
    def f(p): r = np.hypot(p[:, 0], p[:, 2] * 1.02); t = np.abs(np.arctan2(p[:, 0], p[:, 2])) / math.pi; k = .395 - .10 * ss(.42, .16, p[:, 1]) - .035 * ss(.60, .95, p[:, 1]); g = smax(np.abs(r - k) - .052, p[:, 1] - H(t), .055); g = smax(g, .15 - p[:, 1], .05); s = smax(smax(r - k, p[:, 1] - .33, .06), .15 - p[:, 1], .06); return smin(g, s, .03)
    m = scolpisci(f, (-.52, .08, -.52), (.52, 1.0, .52), .019).semplifica(.30, .010, .4); P = [gu(m, .54, .34), ne(tornio(raccorda([(0, 0), (.27, 0), (.28, .022), (.08, .055), (.055, .10), (.055, .17), (0, .17)], [0, .008, .012, .03, .02, 0, 0], 3), 32, 50), .4), lume(giro(.272, .026, 36), .008, chiuso=True)]
    a = np.linspace(0, 2 * math.pi, 73)[:-1]; t = np.abs(np.where(a > math.pi, a - 2 * math.pi, a)) / math.pi; h = H(t); k = .395 - .035 * ss(.60, .95, h); P.append(lume(np.c_[k * np.sin(a), h + .004, k * np.cos(a) / 1.02], .0095, chiuso=True))
    P += [ac(tornio(raccorda([(0, .30), (.315, .30), (.335, .39), (.27, .470), (0, .495)], [0, .04, .06, .16, 0], 4), 34, 60), .50, .07)]
    def s(u, v): a = (u - .5) * 3.7; y = .44 + v * .47 * (1 - .42 * np.abs(u * 2 - 1) ** 2.4); r = .338 - .045 * np.sin(math.pi * np.clip(v, 0, 1)) - .03 * ss(.65, .98, y); return np.c_[-r * np.sin(a), y, -r * np.cos(a)]
    b = griglia(s, 26, 8); b.n = np.where((b.n * np.c_[b.p[:, 0], 0 * b.p[:, 0], b.p[:, 2]]).sum(1)[:, None] > 0, -b.n, b.n); P.append(ac(A.verso(b), .58, .06)); P.append(fi(cuscino(.34, .13, .32).rot('x', 66).tr(0, .635, -.165), '#efe7f8', '#ffffff', .05)); return fine(unisci(P), .8)
def pouf():
    """sgabello morbido: tamburo bianco, anello di luce, cuscino"""
    return fine(unisci([gu(tornio(raccorda([(0, .0), (.185, .0), (.225, .05), (.225, .19), (.20, .215), (0, .215)], [0, .03, .05, .02, .01, 0], 3), 32, 50), .53, .34), lume(giro(.212, .224, 34), .0105, chiuso=True), ac(tornio(raccorda([(0, .225), (.20, .225), (.238, .285), (.19, .362), (0, .376)], [0, .02, .05, .10, 0], 4), 32, 60), .50, .07), ac(tornio(raccorda([(.0, .377), (.030, .377), (.026, .386), (0, .387)], .003, 1), 12), .34, .2)]), .5)
# ---- tavoli ------------------------------------------------------------------------------------------------------------------------
def tavolo():
    """tavolo a ponte: piano bianco con lastra scura a circuiti, gambe ad anello, doppio filo di luce"""
    P = [gu(sdraia(lastra(rett(1.48, .96, .15, 7), .062, .022, seg=2)).tr(0, .678, 0), .56, .42), ne(sdraia(lastra(rett(1.40, .88, .12, 5), .04, 0)).tr(0, .640, 0)), bordo(1.488, .968, .15, .700, .0085, 3, 7), bordo(1.470, .950, .15, .668, .0080, 1, 7), ne(sdraia(lastra(rett(1.12, .54, .08, 4), .005, .002, retro=False)).tr(0, .7385, 0), .5, '#17142a', '#262140'), circuiti(1.0, .44, 6, 15).tr(0, .7440, 0)]
    for s in (-1, 1): P += [gu(lastra(rett(.78, .66, .12, 6, (0, .33)), .11, .028, buchi=[rett(.56, .45, .07, 5, (0, .335))], seg=3).tr(0, 0, -.055).rot('y', 90).tr(s * .54, 0, 0), .50, .32), lume(np.c_[np.full(24, s * .54 - s * .062), rett(.60, .49, .085, 5, (0, .335))[:, 1], rett(.60, .49, .085, 5, (0, .335))[:, 0]], .0065, 1, True)]
    return fine(unisci(P), .7)
def bancone():
    """cucina: piano di vetro scuro, piastra a induzione accesa, lavello tondo, ante bianche"""
    P = [piede(1.40, .40), gu(tondo(1.50, .84, .50, .065, 0, .05, 0, 3), .52, .34), ne(sdraia(lastra(rett(1.50, .50, .06, 4), .050, .016, seg=2)).tr(0, .900, 0), .6, '#17142a', '#2c2648'), bordo(1.508, .508, .06, .893, .0080, 1, 4)]
    for i, x in enumerate((-.49, 0, .49)): P += [anta(.455, .70, x, .47, .222), maniglia(x, .74, .258) if i else toppa_l(.16, .0070, .258).tr(x, .50, 0)]
    P += [lume(giro(r, .953, 26) + [x, 0, z], .0045, k, True) for x, z, r, k in ((-.52, .03, .125, 1), (-.52, .03, .075, 4), (-.22, .05, .085, 1), (-.22, .05, .045, 4))] + [lume([(-.62 + .05 * i, .952, .205), (-.60 + .05 * i, .952, .205)], .0045, 3) for i in range(4)]
    P += [fi(tornio(raccorda([(.165, .952), (.172, .957), (.150, .957), (.140, .952), (0, .9525)], .002, 1), 30), '#cfc6e2', '#f4effa', .6), ne(tornio([(.140, .9535), (0, .954)], 24).tr(0, .0005, 0), .7, '#2b2546', '#3e3760')]; [m.tr(.46, 0, .02) for m in P[-2:]]
    P += [gu(tubo(curva([(.46, .95, -.17), (.46, 1.16, -.17), (.46, 1.22, -.10), (.46, 1.18, -.02), (.46, 1.13, -.005)], 5), .015, 8), .57, .5), lume(giro(.012, 1.128, 10) + [.46, 0, -.005], .0045, 3, True), verdino(.13, .045, 14, 9).tr(.10, .95, -.14)]; return fine(unisci(P), .7)
def zuppa():
    """pentolone sulla piastra accesa: la zuppa di Cometa brilla"""
    P = [ne(tornio(raccorda([(0, 0), (.235, 0), (.240, .022), (0, .028)], .008, 2), 36, 50), .5), lume(giro(.215, .028, 32), .0065, chiuso=True), ac(tornio(raccorda([(0, .030), (.165, .030), (.195, .07), (.200, .225), (.208, .235), (.196, .245), (.186, .23), (.186, .20)], [0, .03, .06, .01, .008, .008, .005, 0], 3), 34, 40), .52, .5), fi(sdraia(lastra(arco(.187, 0, 360, 28)[:-1], .004, 0)).tr(0, .196, 0), '#ffa63e', '#ffd07a', .4, .55)]
    P += [fi(sfera(.024, 9, .016).tr(x, .202, z), c, g=.4, l=.3) for x, z, c in ((-.06, .05, '#ff7a4d'), (.07, .02, '#8fd873'), (.0, -.08, '#ffd36b'), (-.09, -.05, '#8fd873'), (.09, -.07, '#ff7a4d'), (.05, .10, '#ffe7b0'))] + [gu(tubo(curva([(s * .195, .175, -.05), (s * .245, .185, -.04), (s * .25, .185, .04), (s * .195, .175, .05)], 4), .015, 8), .54, .4) for s in (-1, 1)]
    P += [gu(tubo([(.05, .20, 0), (.15, .31, -.06), (.22, .41, -.10)], [.010, .014], 7), .56, .4), toppa_l(.10, .0050, .2035).tr(0, .13, 0)]; return fine(unisci(P), .5)
# ---- contenitori -------------------------------------------------------------------------------------------------------------------
def giacca_(k=None, c='#e9e2f6', luci=3):
    """giubbotto appeso: k = slot della tinta oppure colore fisso c; collo in y=0"""
    L = [(-.045, .0), (-.175, -.045), (-.232, -.33), (-.172, -.352), (-.140, -.17), (-.135, -.455), (.135, -.455), (.140, -.17), (.172, -.352), (.232, -.33), (.175, -.045), (.045, .0), (0, -.030)]; q = raccorda(np.array(L + L[:1], 'f8'), .020, 2)[:-1]; m = lastra(q, .105, .040, seg=3).tr(0, 0, -.052); m = ac(m, .5, .12) if k else fi(m, c, g=.12)
    return unisci([m, lume([(0, -.045, .055), (0, -.44, .055)], .0050, luci), *[lume([(s * .165, -.075, .046), (s * .205, -.30, .046)], .0050, luci) for s in (-1, 1)], gu(tubo([(0, -.005, 0), (0, .045, 0), (.018, .062, 0), (.030, .045, 0)], .0055, 5, False), .4)])
def armadio():
    """guardaroba a due corpi: anta bianca con la serratura, vetrina accesa coi giubbotti appesi"""
    C = [(.225, 1.085, .41, 1.30, 2, [fi(tubo([(-.200, 1.215, .06), (.200, 1.215, .06)], .010, 6), '#d9cfee', g=.5)])]; P = [piede(.90, .38), *[m.tr(0, .05, 0) for m in scaffale_(.99, 1.84, .46, C, [])]]; P += [giacca_(1).rot('y', 64).tr(.115, 1.625, .06), giacca_(None, '#efe9f8', 1).rot('y', 68).tr(.225, 1.625, .06), giacca_(None, '#2b2644', 4).rot('y', 64).tr(.335, 1.625, .06)]
    P += [anta(.445, 1.66, -.235, .97, .222), toppa_n(.24, .0095, .260, 1).tr(-.235, 1.18, 0), maniglia(-.235, .86, .258, .13), *[m.tr(.19, .50, .08) for m in pila_(0, 0, 0, 6, 3, .24, .20)], anta(.43, .22, .235, .245, .222), maniglia(.235, .30, .258), lume([(.012, .20, .232), (.012, 1.74, .232)], .0070, 1), fi(tondo(.11, .09, .16, .028, .36, .50, .08, 1), '#f3effa')]; return fine(unisci(P), .6)
def specchio():
    """specchio ovale col giro di luce, su piede bianco"""
    q = np.linspace(0, 2 * math.pi, 61)[:-1]; e = lambda a, b, z: np.c_[a * np.cos(q), .98 + b * np.sin(q), np.full(60, z)]; P = [gu(lastra(e(.245, .53, 0)[:, :2], .060, .026, seg=3).tr(0, 0, -.035), .55, .36), lume(e(.212, .496, .030), .0115, chiuso=True, seg=6)]
    v = lastra(e(.200, .484, 0)[:, :2], .008, .003, retro=False).tr(0, 0, .022).suddividi(.10); v.col(lambda p, n: misto('#7f86d8', '#f1ecff', .5 + .5 * np.sin(p[:, 0] * 8 + p[:, 1] * 5 - .6))); P.append(v.mat(PIENO).lucido(.80).luce(.34)); P += [gu(tubo([(0, .52, -.03), (0, .20, -.045), (0, .02, -.03)], [.030, .034], 10), .52, .36), gu(tornio(raccorda([(0, 0), (.215, 0), (.218, .022), (.09, .040), (0, .045)], [0, .008, .012, .02, 0], 3), 34, 50), .54, .4), lume(giro(.205, .028, 32), .0060, chiuso=True), ne(tondo(.10, .09, .05, .02, 0, .47, -.02, 1), .4)]; return fine(unisci(P), .6)
def tiragraffi():
    """appendiabiti: colonna bianca con la punta accesa, giubbotto, cuffie, berretto e borsa"""
    P = [gu(tornio(raccorda([(0, 0), (.30, 0), (.305, .030), (.08, .060), (.034, .11), (.030, 1.52), (.030, 1.60), (0, 1.60)], [0, .01, .015, .04, .04, 0, 0, 0], 3), 30, 45), .53, .36), lume(giro(.288, .036, 36), .0075, chiuso=True), slot(sfera(.055, 16).tr(0, 1.635, 0), 1, .74).mat(PIENO).luce(.98).lucido(0), lume([(0, .20, .033), (0, 1.38, .033)], .0060)]
    for g, y in ((0, 1.44), (90, 1.40), (180, 1.44), (270, 1.40)): P.append(gu(tubo(curva([(0, 0, .02), (0, .01, .14), (0, .05, .19), (0, .085, .19)], 4), [.015, .012], 7).rot('y', g).tr(0, y, 0), .55, .4))
    P += [giacca_(1).sc(1.42).rot('y', 0).tr(0, 1.44, .175), cuffie().sc(1.5).rot('y', 78).tr(.20, 1.10, 0)]; b = tornio(raccorda([(.115, 0), (.115, .02), (.080, .080), (0, .095)], [.004, .02, .04, 0], 3), 20); P += [ne(b.tr(-.185, 1.42, 0), .1), ac(lastra(np.c_[.105 * np.cos(np.linspace(0, math.pi, 14)), .13 * np.sin(np.linspace(0, math.pi, 14))], .010, .004).rot('x', 90).tr(-.185, 1.432, .085), .60)]
    P += [ne(tondo(.24, .22, .11, .035, 0, .78, -.19, 2), .15), lume(zz(toppa(.09)) @ np.diag([1, 1, -1]) + [0, .90, -.249], .0050, 1, True), ne(tubo(curva([(-.09, .99, -.19), (-.05, 1.25, -.19), (0, 1.47, -.19), (.05, 1.25, -.19), (.09, .99, -.19)], 4), .009, 5), .15)]; return fine(unisci(P), .7)
# ---- tappeti -----------------------------------------------------------------------------------------------------------------------
def lana_(m, k, v, l=0.): return slot(m, k, v).mat(LANA, .55).luce(l).lucido(0)
def _anelli(g, w): return g.buffer(w / 2).difference(g.buffer(-w / 2))
def tappetoL():
    """corsia: blocchi in catena, uno legato all'altro"""
    b = rett(1.96, .96, .20, 8); B = Polygon(b).buffer(-.02); P = [lana_(sdraia(lastra(b, .024, .012, seg=2, retro=False)), 1, .40)]; X = (-.70, -.35, 0, .35, .70); E = [Polygon([(x + .150 * math.cos(math.radians(a)), .06 * (-1) ** i + .150 * math.sin(math.radians(a))) for a in range(30, 390, 60)]).buffer(.012) for i, x in enumerate(X)]; U = unary_union(E)
    P += [lana_(pian(_anelli(Polygon(rett(1.80, .80, .15, 7)), .014), .0265), 4, .66, .30), lana_(pian(unary_union([LineString([(X[i], .06 * (-1) ** i), (X[i + 1], .06 * (-1) ** (i + 1))]).buffer(.012) for i in range(4)]).difference(U), .0265), 3, .66, .34), lana_(pian(unary_union([E[i] for i in (0, 2, 4)]), .0265), 1, .58), lana_(pian(unary_union([E[i] for i in (1, 3)]), .0265), 4, .34), lana_(pian(unary_union([_anelli(e, .022) for e in E]), .0290), 4, .84, .34)]
    P += [lana_(pian(unary_union([Polygon(toppa(.15) + [x, .06 * (-1) ** i]) for i, x in enumerate(X)]), .0290), 3, .80, .36)]; r = np.random.default_rng(3); T_ = [Point(x, y).buffer(.016, resolution=3) for x in np.linspace(-.80, .80, 13) for y in (-.31, .31) if r.random() < .6]; P.append(lana_(pian(unary_union(T_), .0265), 4, .74, .32)); m = unisci(P); m.a[:] = 1; return m
def tappetoS():
    """stella morbida col doppio contorno acceso"""
    q = raccorda(np.r_[stella(.80, .46, 5), stella(.80, .46, 5)[:1]], .12, 5)[:-1]; S = Polygon(q); P = [lana_(sdraia(lastra(q, .024, .012, seg=2, retro=False)), 1, .46)]; P += [lana_(pian(S.buffer(-.13), .0265), 4, .30), lana_(pian(_anelli(S.buffer(-.070), .018), .0265), 3, .70, .34), lana_(pian(_anelli(S.buffer(-.13), .022), .0290), 4, .84, .34), lana_(pian(_anelli(S.buffer(-.21), .010), .0290), 4, .62, .28), lana_(pian(Polygon(toppa(.42) + [0, .0]), .0290), 1, .84, .30)]
    P.append(lana_(pian(unary_union([Point(.335 * math.cos(a), .335 * math.sin(a)).buffer(.016, resolution=3) for a in np.radians(np.arange(54, 414, 72))]), .0290), 3, .80, .36)); m = unisci(P); m.a[:] = 1; return m
# ---- luci --------------------------------------------------------------------------------------------------------------------------
def lampada():
    """lampada a terra: grande anello acceso su uno stelo curvo"""
    P = [gu(tornio(raccorda([(0, 0), (.185, 0), (.188, .024), (.05, .040), (0, .042)], [0, .008, .012, .012, 0], 3), 32, 50), .55, .4), gu(tubo(curva([(0, .03, 0), (0, .50, -.02), (0, .85, -.03), (0, 1.02, -.01)], 5), [.017, .014], 9), .55, .42), gu(tubo(np.c_[giro(.262, 0, 48)[:, 0], giro(.262, 0, 48)[:, 2] + 1.30, np.zeros(48)], .024, 8, chiuso=True), .56, .4), *[anello_l(.262, 0, 1.30, s * .0170, 1, .0200, 48, v=.50) for s in (-1, 1)], *[anello_l(.262, 0, 1.30, s * .0310, 1, .0085, 48, v=.86) for s in (-1, 1)]]
    P += [slot(sfera(.060, 16).tr(0, 1.30, 0), 1, .84).mat(PIENO).luce(.98).lucido(0), gu(tubo([(0, 1.04, 0), (0, 1.245, 0)], .0065, 5), .5), ne(tondo(.05, .05, .05, .015, 0, 1.015, 0, 1), .4)]; return fine(unisci(P), .5)
def neon():
    """insegna NCAT su lastra scura, con la serratura"""
    P = [ne(lastra(rett(1.50, .50, .11, 6), .032, .012, seg=2), .45, '#15122a', '#241f42'), lume(zz(rett(1.43, .43, .085, 6), .034), .0055, 4, True)]; h = .25; x = -.60
    for k in 'NCAT':
        l = SEGNI[k]; q0 = l[0] * h
        for t in l[1:]: q = np.asarray(t, 'f8') * h; q = raccorda(q, .030, 3) if len(q) > 2 else q; P.append(tubo_neon(np.c_[q[:, 0] + x, q[:, 1] - h / 2, np.full(len(q), .062)], .0155))
        x += q0 + .085
    P += [toppa_n(.23, .0120, .062, 3).tr(.545, 0, 0)]; return fine(unisci(P), .3, True)
def cristallo():
    """cristalli del Rift su una base accesa"""
    P = [gu(tornio(raccorda([(0, 0), (.205, 0), (.210, .030), (.17, .062), (0, .066)], [0, .010, .015, .012, 0], 3), 34, 50), .55, .4), lume(giro(.196, .046, 34), .0085, chiuso=True), ne(tornio([(.160, .068), (0, .071)], 26), .5)]
    for h, r, x, z, ix, iz in ((.50, .066, 0, 0, 0, 3), (.35, .052, -.085, .03, 6, 17), (.31, .048, .09, .02, 4, -19), (.24, .042, .02, .09, 22, -4), (.21, .038, -.03, -.09, -20, 6), (.16, .032, -.12, -.05, -10, 30)): c = Pi.cristallo(h, r, 6, int(h * 100), (ix, iz), '#4c4c4c', '#cfcfcf'); P.append(c.tinta(1).tr(x, .055, z))
    return fine(unisci(P), .5)
def lucine():
    """filo di lucine: globi e lucchetti accesi, a due colori"""
    P = []; N = [(-.98, .06), (-.33, .09), (.33, .09), (.98, .06)]; k = 0
    for i in range(3):
        (x0, y0), (x1, y1) = N[i], N[i + 1]; t = np.linspace(0, 1, 11); q = np.c_[x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - .61 * t * (1 - t), .025 + 0 * t]; P.append(fi(tubo(q, .0060, 5, False), '#6d6488'))
        for u in (.14, .38, .62, .86):
            a = np.array([np.interp(u, t, q[:, j]) for j in range(3)]); P.append(fi(tornio([(.012, 0), (.013, -.02), (.008, -.028)][::-1], 8).tr(*a), '#6d6488')); s = 1 if k % 2 == 0 else 4
            if k % 2: b, arc, _ = lucchetto(.115); P.append(unisci([slot(lastra(b, .022, .007, seg=1), s, .66).mat(PIENO).luce(1.).lucido(0), lume(zz(arc, .011), .0058, s, v=.66), ne(lastra(toppa(.036) + [0, -.023], .003, 0, retro=False).tr(0, 0, .022))]).tr(a[0], a[1] - .086, a[2] - .011))
            else: P.append(slot(sfera(.034, 13, .038).tr(a[0], a[1] - .060, a[2]), s, .74).mat(PIENO).luce(1.).lucido(0))
            k += 1
    P += [gu(sfera(.022, 10).tr(x, y + .005, .014), .55, .4) for x, y in N]; return fine(unisci(P), .3, True)
# ---- verde e speciali --------------------------------------------------------------------------------------------------------------
def telaio(w, h, d, r=.05, sp=.030):
    """spigoli tondi di una teca: due cornici e quattro traverse; base in y=0"""
    P = [gu(tubo(zz(rett(w - sp, h - sp, r, 4, (0, h / 2)), z), sp / 2, 7, chiuso=True), .56, .4) for z in (d / 2 - sp / 2, -d / 2 + sp / 2)]; return P + [gu(tubo([(x, y, -d / 2 + sp / 2), (x, y, d / 2 - sp / 2)], sp / 2, 7, False), .56, .4) for x in (-w / 2 + sp / 2, w / 2 - sp / 2) for y in (h - sp / 2 - r * .3, sp / 2 + r * .3)]
def serra():
    """orto sotto teca: vasca bianca, luce viola che fa crescere, foglie e fiori"""
    P = [piede(.90, .40), gu(tondo(1., .36, .48, .06, 0, .04, 0, 3), .53, .34), anta(.90, .22, 0, .21, .212), toppa_l(.12, .0060, .247).tr(0, .21, 0), lume([(-.44, .372, .236), (.44, .372, .236)], .0080), fi(tondo(.90, .03, .38, .01, 0, .375, 0, 0), '#3d3040', '#57455a', 0).mat(TERRA, .4)]
    P += [m.tr(0, .39, 0) for m in telaio(.98, .78, .46)] + [gu(tondo(.94, .055, .30, .024, 0, 1.115, 0, 2), .56, .4), lume([(-.40, 1.112, .06), (.40, 1.112, .06)], .0110, 4), lume([(-.40, 1.112, -.06), (.40, 1.112, -.06)], .0110, 4)]
    P += [foglie(15, .30, .11, (30, 86), 41, '#2f7a40', '#a6e07a').tr(-.31, .40, .02), foglie(13, .22, .085, (18, 80), 42, '#2a6f58', '#8fe0b8').tr(.31, .40, .05), fiorellini(5, ('#e9e2ff', '#a48bff'), 9, .28, .15).tr(.02, .40, .02), foglie(10, .42, .070, (60, 88), 43, '#3c8a3c', '#c2ec8a').tr(.08, .40, -.10), foglie(8, .16, .075, (10, 60), 44, '#7a3fb0', '#e2a8ff').tr(-.12, .40, .11), fiorellini(8, ('#ffd9f2', '#ff9fd8'), 5, .18, .10).tr(.40, .40, -.06)]; return fine(unisci(P), .6)
def pesce_(L=.13, c='#66e6ff', c1='#f3fbff'):
    """pesciolino di luce"""
    a = np.linspace(0, 2 * math.pi, 23)[:-1]; b = np.c_[L * .50 * np.cos(a), L * .27 * np.sin(a) * (1 - .25 * np.cos(a))]; P = [fi(lastra(b, L * .16, L * .06, seg=2).tr(0, 0, -L * .08), c1, g=0, l=.55), fi(lastra(raccorda([(-L * .42, 0), (-L * .82, L * .26), (-L * .70, 0), (-L * .82, -L * .26), (-L * .42, 0)], L * .04, 2)[:-1], L * .05, .002).tr(0, 0, -L * .025), c, g=0, l=.95), fi(lastra(raccorda([(-L * .10, L * .22), (-L * .20, L * .42), (L * .16, L * .24), (-L * .10, L * .22)], L * .04, 2)[:-1], L * .04, .001).tr(0, 0, -L * .02), c, g=0, l=.95)]
    for s in (-1, 1): P.append(ne(sfera(L * .045, 7).tr(L * .30, L * .05, s * L * .075), .5))
    return unisci(P)
def acquario():
    """acquario del lago: base bianca, acqua accesa, coralli e pesci di luce"""
    P = [piede(.90, .40), gu(tondo(1., .48, .48, .06, 0, .04, 0, 3), .53, .34)]
    for x, s in ((-.235, 1), (.235, 0)): P += [anta(.44, .34, x, .28, .212), toppa_l(.14, .0065, .247).tr(x, .28, 0) if s else maniglia(x, .38, .246)]
    y0 = .53; bk = griglia(lambda u, v: np.c_[(u - .5) * .94, y0 + v * .52, np.full(len(u), -.205)], 10, 7); bk.n[:] = [0, 0, 1.]; bk = A.verso(bk); bk.c = misto('#2a3fb8', '#66e0f4', ss(y0, y0 + .52, bk.p[:, 1]) * .8 + .2 * np.sin(bk.p[:, 0] * 9 + bk.p[:, 1] * 7) ** 2); P.append(bk.mat(PIENO).luce(.40).lucido(0))
    sa = scatola(.94, .07, .42, .02, 2).suddividi(.10); sa.p[:, 1] += .022 * np.sin(sa.p[:, 0] * 13) * ss(.04, .07, sa.p[:, 1]); P.append(fi(sa.tr(0, y0 - .02, 0), '#8f86d8', '#e6dcff', 0, .22)); P += [m.tr(0, y0 - .03, 0) for m in telaio(1., .60, .47)] + [gu(tondo(.96, .050, .30, .022, 0, y0 + .535, 0, 2), .56, .4), lume([(-.42, y0 + .532, .10), (.42, y0 + .532, .10)], .0100)]
    P += [Pi.cristallo(.26, .05, 6, 4, (0, 8), '#5a35e0', '#7df3ff').tr(-.32, y0 + .04, -.08), Pi.cristallo(.17, .04, 6, 6, (0, -16), '#8a2be8', '#ff9af0').tr(-.23, y0 + .04, -.04)]
    for x, z, h, c in ((.10, -.10, .34, 0), (.16, -.12, .26, 1), (.36, -.10, .38, 0), (-.42, .02, .22, 1), (.02, .02, .16, 0), (.42, .04, .20, 1)): P.append(tubo(curva([(x, y0 + .03, z), (x + .025, y0 + .03 + h * .35, z), (x - .02, y0 + .03 + h * .7, z), (x + .015, y0 + .03 + h, z)], 4), [.016, .004], 6, schiaccia=.45, punta=True).col(*(('#2f9a8a', '#9ff5c8') if c == 0 else ('#b04ad8', '#ffb0ec'))).luce(.42))
    P += [pesce_(.17).rot('y', 18).tr(-.06, .84, .05), pesce_(.13, '#ff7ae0', '#fff0fb').rot('y', 196).tr(.24, .72, .10), pesce_(.10, '#ffc35e', '#fff8e6').rot('y', -12).tr(-.28, .93, .10), pesce_(.09, '#b58cff', '#f6f0ff').rot('y', 170).tr(.10, .97, .04)] + [fi(sfera(.010, 8).tr(x, y, .12), '#e9fdff', g=0, l=.9) for x, y in ((-.02, .98), (-.01, 1.01), (.30, .84), (-.22, 1.02))]; return fine(unisci(P), .6)
def monitor():
    """schermo a parete: cornice bianca, luce che lava il muro; l'immagine la mette il gioco"""
    P = [gu(lastra(rett(1.50, .94, .105, 6), .066, .026, seg=3), .56, .36), ne(lastra(rett(1.39, .83, .055, 4), .013, .004, retro=False).tr(0, 0, .064), .5, '#120f24', '#1c1836'), lume(zz(rett(1.505, .945, .105, 6), .012), .0110, 1, True), lume(zz(rett(1.415, .855, .065, 5), .0665), .0060, 4, True)]
    P += [ne(tondo(.10, .035, .05, .012, 0, .455, .035, 1), .5), fi(sfera(.010, 8).tr(0, .474, .062), CIA, g=0, l=1.)] + [ne(tondo(.012, .16, .012, .004, s * .735, -.08, .058, 0), .2) for s in (-1, 1)]; return fine(unisci(P), .3, True)
def telescopio():
    """telescopio bianco: anelli viola, lente accesa, treppiede nero"""
    P = []
    for a in (90, 210, 330): g = math.radians(a); P += [ne(tubo([(.05 * math.cos(g), .86, .05 * math.sin(g)), (.40 * math.cos(g), .03, .40 * math.sin(g))], [.026, .020], 8), .4), gu(sfera(.034, 12, .026).tr(.40 * math.cos(g), .026, .40 * math.sin(g)), .55, .4)]
    P.append(gu(tornio(raccorda([(0, .80), (.080, .81), (.085, .88), (.045, .92), (.04, .99), (0, 1.0)], .015, 2), 20, 40), .54, .4)); r = gu(tornio(raccorda([(0, -.46), (.042, -.46), (.042, -.34), (.066, -.31), (.066, .10), (.082, .13), (.082, .46), (.098, .48), (.098, .565), (.084, .565), (.084, .54)], [0, .008, .02, .02, .02, .02, .012, .012, .006, .004, 0], 2), 26, 40), .56, .45); T = [r, fi(tornio([(.084, .545), (0, .560)], 24), '#6a8cff', '#d6f6ff', .7, .55), lume(giro(.092, .566, 28), .0075, 1, True), ac(tornio([(.0685, -.20), (.0705, -.195), (.0705, -.13), (.0685, -.125)], 24), .5, .4), ac(tornio([(.0845, .20), (.0865, .205), (.0865, .29), (.0845, .295)], 26), .5, .4), lume(giro(.0835, .155, 26), .0050, 3, True), ne(tornio(raccorda([(0, -.50), (.030, -.50), (.034, -.455), (0, -.45)], .006, 2), 16), .3), gu(tornio(raccorda([(0, 0), (.015, 0), (.015, .22), (.022, .23), (.022, .27), (0, .27)], .004, 1), 12).tr(.100, -.30, 0), .54, .4)]
    T = unisci(T).rot('x', 55).tr(0, 1.07, 0); P += [T, ne(tubo([(-.095, 1.06, 0), (.095, 1.06, 0)], .030, 12), .4), *[lume(np.c_[np.full(16, s * .097), 1.06 + giro(.020, 0, 16)[:, 0], giro(.020, 0, 16)[:, 2]], .0045, 1, True) for s in (-1, 1)]]; return fine(unisci(P), .6)
def portale_(w, h, n=16): return np.r_[[(w / 2, 0)], arco(w / 2, 0, 180, n, (0, h - w / 2)), [(-w / 2, 0)]]     # arco a tutto sesto, dalla base destra alla sinistra
def jukebox():
    """juke box: tre archi al neon, il disco che si vede, l'equalizzatore acceso"""
    F = portale_(.96, 1.48, 20); P = [gu(lastra(F, .40, .055, seg=3).tr(0, .02, -.21), .54, .34), piede(.86, .36)]
    for w, h, k, sp in ((.86, 1.41, 4, .0190), (.77, 1.355, 3, .0135), (.69, 1.31, 1, .0110)): q = portale_(w, h, 20); q[[0, -1], 1] = .62; P.append(tubo_neon(zz(q, .196), sp, k))
    b = portale_(.60, .56, 18); P += [ne(lastra(b, .020, .008, retro=False).tr(0, .68, .186), .55, '#15122a', '#2a2448')]; d = tornio([(.185, 0), (.185, .008), (.178, .011), (.148, .0105), (.144, .0125), (.110, .0105), (.106, .0125), (.070, .0110), (0, .0115)], 36).col('#120f1a', '#3a3450').mat(PIENO).lucido(.6); P += [d.rot('x', 90).tr(0, .955, .206), ac(tornio([(.064, 0), (0, .003)], 22), .62, .2).rot('x', 90).tr(0, .955, .2175), fi(tornio([(.010, 0), (0, .003)], 8), '#f3eefc').rot('x', 90).tr(0, .955, .2205), gu(tubo(curva([(.215, 1.12, .218), (.205, 1.03, .226), (.125, .955, .226)], 4), .0085, 6), .56, .5)]
    P += [ne(lastra(rett(.80, .115, .035, 3, (0, .625)), .020, .007, retro=False).tr(0, 0, .186), .4), dadi([(-.33 + .055 * i, .580, .214, .038, .020 + .062 * abs(math.sin(i * 1.7 + .6)), .010, misto('#ff7ae0', '#66e6ff', i / 12)) for i in range(13)]).luce(1.).lucido(0)]
    P += [ne(lastra(rett(.80, .42, .07, 4, (0, .315)), .020, .008, retro=False).tr(0, 0, .186), .2, '#17142a', '#262140')] + [m for s in (-1, 1) for m in (gu(tornio(raccorda([(.155, 0), (.165, .012), (.145, .020), (.135, .008)], .004, 1), 30).rot('x', 90).tr(s * .195, .315, .204), .5, .4), ne(tornio([(.137, .002), (.05, -.010), (.045, .012), (0, .020)], 26).rot('x', 90).tr(s * .195, .315, .208), .3), anello_l(.142, s * .195, .315, .220, 1, .0060, 30))]
    P += [toppa_n(.16, .0080, .0, 3).tr(0, 1.415, .210)]; return fine(unisci(P), .7)
def chitarra():
    """chitarra elettrica a saetta, orlo acceso, sul suo cavalletto"""
    L = [(-.03, -.25), (.10, -.27), (.205, -.21), (.150, -.05), (.115, .02), (.175, .165), (.215, .265), (.110, .215), (.045, .175), (-.045, .175), (-.125, .250), (-.205, .235), (-.140, .09), (-.105, .02), (-.150, -.09), (-.190, -.20)]; q = raccorda(np.array(L + L[:1], 'f8'), .035, 4)[:-1]; I = np.array(Polygon(q).buffer(-.030).exterior.coords)[:-1]
    g = [ac(lastra(q, .070, .024, seg=3), .50, .5), gu(lastra(I[::2], .006, .002, retro=False).tr(0, 0, .068), .56, .4), lume(zz(np.array(Polygon(q).buffer(-.012).exterior.coords)[:-1][::2], .0685), .0055, 1, True, v=.80), ne(scatola(.044, .52, .028, .007).tr(0, .12, .064), .4), ne(lastra(raccorda([(-.026, 0), (.026, 0), (.062, .13), (.012, .105), (-.040, .15), (-.026, 0)], .010, 2)[:-1], .022, .006).tr(0, .635, .066), .4), ne(tondo(.105, .030, .016, .006, 0, .055, .078, 0), .4), ne(tondo(.105, .030, .016, .006, 0, -.045, .078, 0), .4), gu(tondo(.12, .022, .018, .005, 0, -.150, .076, 0), .5, .5)]
    g += [lume([(-.0125 + i * .0083, -.140, .097), (-.0125 + i * .0083, .640, .097)], .0011, 3, False, 3, '#efe7ff') for i in range(4)] + [fi(scatola(.040, .003, .003, .001).tr(0, .17 + .055 * i, .0925), '#cfc6e2') for i in range(9)] + [lume([(-.004, .197 + .11 * i, .0935), (.004, .197 + .11 * i, .0935)], .0045, 3) for i in range(4)] + [fi(sfera(.013, 8, .013, .010).tr(.085 + .032 * i, -.150 + .045 * i, .078), CIA if i else '#ff7ae0', g=0, l=.95) for i in range(2)] + [gu(sfera(.0105, 7).tr(s * .058, .665 + .035 * i, .076), .56, .5) for s in (-1, 1) for i in range(2)]
    P = [unisci(g).rot('x', -15).tr(0, .385, .02)]
    for s in (-1, 1): P += [gu(tubo(curva([(s * .02, .58, -.10), (s * .09, .30, -.02), (s * .15, .02, .13)], 4), .012, 7), .5, .4), gu(tubo(curva([(s * .112, .17, .055), (s * .118, .145, .12), (s * .118, .175, .15)], 3), .012, 7), .5, .4)]
    return fine(unisci(P + [gu(tubo([(0, .58, -.10), (0, .30, -.13), (0, .02, -.19)], .012, 7), .5, .4), gu(tubo([(-.105, .22, .02), (.105, .22, .02)], .010, 6), .5, .4)]), .5)
def sulla_coppa(m): m.p[:, 1] += .335; m.p[:, 2] = np.sqrt(np.maximum(np.interp(m.p[:, 1], [.240, .275, .305, .335, .375, .415], [.085, .0975, .1055, .112, .1160, .118]) ** 2 - m.p[:, 0] ** 2, 0)) + .0022; return m
def coppa():
    """coppa d'oro su base bianca accesa"""
    P = [gu(tornio(raccorda([(0, 0), (.120, 0), (.122, .050), (.085, .066), (.080, .095), (0, .095)], [0, .008, .014, .010, .008, 0], 2), 26, 40), .56, .4), lume(giro(.112, .058, 26), .0065, chiuso=True), oro_(tornio(raccorda([(0, .095), (.060, .095), (.050, .120), (.018, .150), (.022, .195), (.085, .240), (.112, .335), (.118, .415), (.108, .415), (.098, .335), (0, .275)], [0, .01, .015, .02, .02, .03, .04, .003, .003, .04, 0], 3), 28, 40), .10)]
    P += [oro_(tubo(curva([(s * .102, .380, 0), (s * .165, .390, 0), (s * .170, .315, 0), (s * .115, .270, 0), (s * .088, .258, 0)], 4), .0115, 8), .10) for s in (-1, 1)] + [sulla_coppa(fi(piatto(toppa(.115)), '#3a2a62', g=.3)), lume(giro(.1135, .414, 28), .0042, 1, True), fi(tondo(.075, .024, .006, .002, 0, .014, .121, 0), '#2a2540', g=.4)]; return fine(unisci(P), .4)
def casco():
    """elmetto da astronauta in teca: base accesa, visiera scura"""
    P = [gu(tondo(.49, .075, .49, .030, 0, 0, 0, 2), .55, .4), bordo(.475, .475, .06, .076, .0075, 1, 4), ne(sdraia(lastra(rett(.40, .40, .05, 3), .008, .003, retro=False)).tr(0, .074, 0), .3), gu(tornio(raccorda([(.10, .082), (.140, .086), (.150, .12), (.115, .14)], .012, 2), 26, 40), .52, .4), gu(sfera(.152, 30).tr(0, .265, 0), .57, .5)]
    v = sfera(.122, 34, .098, .082).tr(0, .275, .086); P += [ne(v, .85, '#1b1640', '#5a4ab8'), ac(tubo(np.c_[.126 * np.cos(np.linspace(0, 2 * math.pi, 49)[:-1]), .275 + .101 * np.sin(np.linspace(0, 2 * math.pi, 49)[:-1]), np.full(48, .086)], .0125, 7, chiuso=True), .52, .4), fi(lastra(raccorda([(-.070, .030), (-.030, .062), (-.012, .056), (-.055, .018), (-.070, .030)], .008, 2)[:-1], .002, 0, retro=False).tr(.012, .270, .1560), '#e9f6ff', g=0, l=.7)]
    P += [m for s in (-1, 1) for m in (gu(tornio(raccorda([(.052, 0), (.052, .020), (.036, .030), (0, .030)], .008, 2), 20).rot('z', -s * 90).tr(s * .140, .265, -.01), .5, .4), lume(np.c_[np.full(18, s * .171), .265 + giro(.036, 0, 18)[:, 0], giro(.036, 0, 18)[:, 2] - .01], .0042, 1, True))] + [fi(tubo([(-.09, .385, -.02), (-.09, .455, -.03)], .005, 5), '#cfc6e2'), fi(sfera(.012, 8).tr(-.09, .460, -.03), CIA, g=0, l=1.)]
    P += [fi(tubo([(x, .07, z), (x, .485, z)], .0065, 6), '#e4dcf4', g=.6) for x in (-.222, .222) for z in (-.222, .222)] + [fi(tubo(np.c_[rett(.444, .444, .02, 2)[:, 0], np.full(12, .485), rett(.444, .444, .02, 2)[:, 1]], .0075, 6, chiuso=True), '#e4dcf4', g=.6)]; return fine(unisci(P), .4)
def coperta():
    """coperta nera piegata, piena di stelle accese"""
    P = [ne(scatola(w, .066, d, .031, 4).rot('y', g).tr(0, .062 * i, 0), .06, '#151226', '#332c56') for i, (w, d, g) in enumerate(((.46, .38, 0), (.455, .37, 2), (.45, .365, -2)))] + [ac(scatola(.455, .13, .075, .036, 4).tr(0, .056, .155), .50, .06)]
    for x, z, r in ((-.13, -.07, .036), (.03, .03, .046), (.14, -.09, .030), (-.05, -.14, .022), (.17, .05, .022), (-.17, .05, .026)): P.append(fi(sdraia(lastra(stella(r, r * .36, 4), .006, .002, retro=False)).rot('y', x * 200).tr(x, .189, z), '#e9dcff', g=0, l=.85))
    P += [fi(tubo([(-.21 + k * .03, .012, .185), (-.212 + k * .03, .008, .225)], [.007, .010], 4), '#cbb6f2') for k in range(15)]; return fine(unisci(P), .4)
# ---- pareti ------------------------------------------------------------------------------------------------------------------------
def bandiera():
    """stendardo con la chiave: asta accesa, tessuto a onde, punte in fondo"""
    def f(u, v): u, v = np.clip(u, 0, 1), np.clip(v, 0, 1); x = (u - .5) * .56; y = .50 - v * (1.04 - .13 * np.abs(2 * u - 1)); return np.c_[x, y, .030 + .014 * np.sin(u * 9 + v * 3) * v + .010 * v]
    m = griglia(f, 16, 14); m.n = np.where(m.n[:, 2:3] < 0, -m.n, m.n); m = A.verso(m); m = dipingi(ac(m, .46, .06), lambda p: np.abs(np.abs(p[:, 0]) - .232) - .012, lambda q: slot(q, 4, .74).luce(.55).lucido(0)); P = [m, gu(tubo([(-.32, .515, .035), (.32, .515, .035)], .018, 9), .56, .4), lume([(-.27, .495, .056), (.27, .495, .056)], .0065, 1)] + [ne(sfera(.028, 12).tr(s * .33, .515, .035), .4) for s in (-1, 1)] + [fi(tubo([(-.26, .515, .03), (0, .60, .012), (.26, .515, .03)], .005, 5), '#cfc6e2'), ne(sfera(.018, 8).tr(0, .605, .012), .4)]
    z = .058; P += [tubo_neon(np.c_[giro(.085, 0, 26)[:, 0], giro(.085, 0, 26)[:, 2] + .20, np.full(26, z)], .0105, 4, True), toppa_l(.080, .0055, z).tr(0, .20, 0), tubo_neon(zz([(0, .105), (0, -.215)], z), .0105, 4), tubo_neon(zz([(0, -.205), (.070, -.205), (.070, -.150)], z), .0105, 4), tubo_neon(zz([(0, -.115), (.055, -.115)], z), .0105, 4)]
    P += [slot(sdraia(lastra(arco(r, 0, 360, 10)[:-1], .003, 0, retro=False)).rot('x', 90).tr(x, y, .052), 3, .72).mat(PIENO).luce(.8).lucido(0) for x, y, r in ((-.13, -.02, .012), (.14, .02, .010), (-.14, .33, .010), (.13, .36, .012), (-.12, -.28, .010))]; return fine(unisci(P), .3, True)
def orologio():
    """orologio delle maree: quadrante notte, onda accesa, tacche di luce"""
    P = [gu(tornio(raccorda([(0, 0), (.285, 0), (.290, .040), (.262, .078), (.236, .078), (.228, .060), (0, .060)], [0, .01, .03, .016, .010, 0, 0], 3), 56, 50).rot('x', 90), .56, .38), ne(tornio([(.230, .0615), (0, .063)], 48).rot('x', 90), .4, '#141130', '#231d4a'), anello_l(.249, 0, 0, .0795, 1, .0065, 56)]; w = np.linspace(-1, 1, 25); o = lambda dy, r: np.r_[np.c_[w * r * .965, dy + .018 * np.sin(w * 11)], np.c_[np.cos(np.radians(np.linspace(-15, -165, 30))), np.sin(np.radians(np.linspace(-15, -165, 30)))] * r]
    P += [fi(lastra(o(-.055, .218)[::-1], .003, 0, retro=False).tr(0, 0, .0635), '#2f56d8', '#4fa8f0', .2, .45), lume(np.c_[w * .205, -.055 + .018 * np.sin(w * 11), np.full(25, .0690)], .0042, c=CIA)]
    for k in range(12): L = .032 if k % 3 == 0 else .017; q = scatola(.010 if k % 3 == 0 else .006, L, .003, .001).tr(0, .205 - L, .0675).rot('z', -30 * k); P.append(fi(q, '#ffffff' if k % 3 == 0 else '#cbb6ff', g=0, l=.95))
    P.append(fi(lastra(toppa(.060), .003, .001, retro=False).tr(0, .108, .0660), '#d9c6ff', g=0, l=.8)); return fine(unisci(P), .3, True)
def lancetta_(L, w): return unisci([fi(lastra(raccorda([(-w, -.02), (w, -.02), (w * .8, L * .8), (0, L), (-w * .8, L * .8), (-w, -.02)], w * .5, 2)[:-1], .006, .002), '#f6f1ff', g=0, l=.75), ne(lastra(arco(.014, 0, 360, 12)[:-1], .009, .003), .4)])
def finestra():
    """oblo': cornice bianca bombata, anello di luce; il vetro lo mette il gioco"""
    P = [gu(tornio(raccorda([(.598, 0), (.742, 0), (.748, .045), (.700, .092), (.632, .086), (.600, .045), (.598, .0)], [0, .010, .035, .030, .028, .012, 0], 4), 64, 50).rot('x', 90), .56, .36), anello_l(.612, 0, 0, .066, 1, .0100, 64)]
    P += [gu(tornio(raccorda([(0, 0), (.020, 0), (.022, .008), (0, .012)], .003, 1), 12).rot('x', 90).tr(.690 * math.cos(a), .690 * math.sin(a), .088), .40, .5) for a in np.radians(np.arange(22.5, 382.5, 45))]; return fine(unisci(P), .4, True)
def quadro_(w, h):
    """cornice sottile bianca con la luce che esce da dietro; la tela la mette il gioco"""
    P = [gu(lastra(rett(w, h, .050, 4), .046, .018, buchi=[rett(w - .094, h - .094, .022, 3)], seg=2), .56, .36), fi(lastra(rett(w - .06, h - .06, .02, 2), .010, 0, retro=False), '#1b1734', g=0), lume(zz(rett(w + .006, h + .006, .050, 4), .008), .0090, 1, True), lume(zz(rett(w - .100, h - .100, .020, 3), .030), .0042, 4, True)]; return fine(unisci(P), .3, True)
# ---- porta di casa vista da dentro ---------------------------------------------------------------------------------------------------
def porta():
    """portale tondo: slot 1 = filo di luce, 2 = scocca, 3 = tinta della porta, 4 = secondo colore del filo"""
    e = rett(1.36, 2.04, .34, 8, (0, 1.0)); i = rett(1.08, 1.78, .24, 7, (0, .93)); t = lambda q: np.maximum(q * [1, 1], [-9, .0]); P = [gu(lastra(e, .150, .046, buchi=[i], seg=3).tr(0, 0, -.03), .56, .36), lume(zz(rett(1.105, 1.805, .25, 7, (0, .93)), .108), .0130, 1, True), lume(zz(rett(1.345, 2.025, .33, 8, (0, 1.0)), .072), .0065, 4, True)]
    d = griglia(lambda u, v: np.c_[(u - .5) * 1.14, .02 + v * 1.84, np.full(len(u), .040)], 14, 22); d.n[:] = [0, 0, 1.]; P.append(slot(A.verso(d), 3, .46).mat(PIENO).lucido(.4)); 
    for s in (-1, 1): P.append(slot(lastra(rett(.42, 1.46, .10, 5, (s * .245, .93)), .022, .009, seg=2, retro=False).tr(0, 0, .038), 3, .54).mat(PIENO).lucido(.45))
    P += [ne(lastra(rett(.040, 1.74, .012, 2, (0, .93)), .012, .003, retro=False).tr(0, 0, .040), .3), ne(tornio(raccorda([(0, 0), (.185, 0), (.190, .020), (.160, .034), (0, .034)], [0, .006, .010, .008, 0], 2), 36).rot('x', 90).tr(0, 1.06, .044), .5, '#17142a', '#2c2648'), anello_l(.172, 0, 1.06, .080, 1, .0085, 40), toppa_n(.22, .0110, .086, 4).tr(0, 1.055, 0)] + [gu(tondo(.030, .30, .034, .012, s * .075, .50, .066, 1), .56, .5) for s in (-1, 1)]
    P.append(gu(tondo(1.30, .050, .17, .018, 0, 0, .06, 1), .50, .3)); m = unisci(P); m.p[:, 1] = np.maximum(m.p[:, 1], 0); return fine(m, .5, True)
CYBER2 = dict(amaca=amaca, divano=divano, poltrona=poltrona, pouf=pouf, tavolo=tavolo, bancone=bancone, zuppa=zuppa, armadio=armadio, specchio=specchio, tiragraffi=tiragraffi, tappetoL=tappetoL, tappetoS=tappetoS, lampada=lampada, neon=neon, cristallo=cristallo, lucine=lucine, serra=serra, acquario=acquario, monitor=monitor, telescopio=telescopio, jukebox=jukebox, chitarra=chitarra, coppa=coppa, casco=casco, coperta=coperta, bandiera=bandiera, orologio=orologio, ore=lambda: lancetta_(.105, .011), minuti=lambda: lancetta_(.165, .008), finestra=finestra, porta=porta)
for _n, (_w, _h) in FOTO.items(): CYBER2[_n] = lambda w=_w, h=_h: quadro_(w, h)
TANTI2 = dict(divano=5800, armadio=6500, tiragraffi=6500, jukebox=6500, acquario=6500, serra=6500)
