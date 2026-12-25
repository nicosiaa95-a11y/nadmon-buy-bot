# Gli edifici di tutti: la Colonia (tempio rotondo con la sala di comando), l'Osservatorio (un occhio meccanico), il Palco, la Soglia, la capsula degli arrivi.
# Tinte: 1 marmo chiaro, 2 viola, 3 ossidiana, 4 luce. Oro, ambra e ciano restano fissi.
from ville import *
import cyber as Y, onda as W, arredi as A
from arredi import VIOLA, CIANO, AMBRA, ROSA, giro, colonna, drappo, frange, scritta, GATTO, toppa, piatto, spazza, oro, fiamma
from arredi import emblema as stemma, led as filo_luce
oss_ = lambda m, v=.5, g=.62: sl(m, 3, v, g)
chiaro = lambda m, v=.55, g=.32: sl(m, 1, v, g)
def stella(r=.2, k=.42, n=5): a = np.radians(90 + 180 / n * np.arange(2 * n)); q = np.where(np.arange(2 * n) % 2, r * k, r); return np.c_[q * np.cos(a), q * np.sin(a)]
def gradoni(L, n=56):
    """scalinata tonda: L = [(raggio, da, a, colore del filo)]; l'ultimo gradino è il pavimento"""
    P = []
    for i, (r, y0, y1, c) in enumerate(L): P.append(chiaro(tornio(raccorda([(r, y0), (r, y1), (r - .46 if i < len(L) - 1 else 0, y1)], [0, .035, 0], 2), n, 30), .52 + .03 * i)); P.append(filo_luce(giro(r + .004, y1 - .075, n), c, .016, True))
    return P
def arcata(w, h, y=0, n=9): return Polygon(A.Y_portale(w, h, n)) if not y else Af.translate(Polygon(A.Y_portale(w, h, n)), 0, y)
def portone(w, h, z, sp=.34, emblema_=None):
    """porta ad arco a due ante con la cornice accesa; soglia a y=0, facciata a z"""
    O_, I_ = arcata(w + .44, h + .24), arcata(w, h); giu = box(-9, -.05, 9, .02); P = [oss_(lastre(O_.difference(I_.union(box(-w / 2, -.2, w / 2, .3))), sp, .05, seg=2).tr(0, 0, z), .55), oss_(lastre(I_, .05, 0).tr(0, 0, z - .10), .36)]; e = np.array(arcata(w + .22, h + .12).exterior.coords)[:-1]; k = np.argsort([math.atan2(x, -(y - .4)) % (2 * math.pi) for x, y in e]); P.append(neon(su_z(e[k], z + sp + .008), .020))
    for s in (-1, 1): a = I_.buffer(-.04).intersection(box(min(s * .012, s), .02, max(s * .012, s), 9)); P.append(sl(lastre(a, .05, .018).tr(0, 0, z - .05), 2, .46, .5)); P.append(sl(lastre(a.buffer(-.09), .02, .008).tr(0, 0, z), 2, .56, .5)); P.append(oro(tubo([(s * .09, h * .34, z + .045), (s * .09, h * .52, z + .045)], .018, 6)))
    P.append((emblema_ or stemma(.20)).tr(0, h * .70, z + .034)); return unisci(P)
def scrivania(w=1.1, y=.62): return unisci([col_(scatola(w, .05, .42, .02).tr(0, y, .30), '#efe9ff', .30), *[col_(scatola(.05, y, .36, .01).tr(s * (w / 2 - .06), 0, .30), '#4a4470', .2) for s in (-1, 1)]])
def olo_gatto(c='#b06bff', c2='#f6ecff', c3='#6fe6ff'):
    """il muso di Nebula, segno del marchio, sospeso sopra la Colonia: dondola, non gira, così si legge sempre"""
    g = Polygon(GATTO * 1.9); f = lambda q, z=0.: np.c_[q, np.full(len(q), z)]; L = [filo(f(GATTO * 1.9), c2, .026, 1., True, .28, 0, 5), filo(f(GATTO * 1.72 + [0, -.01]), c, .012, .8, True, .28, 0, 4), W._v(g, c, .34, .28)]
    for s in (-1, 1): L += [filo(f(np.array([(s * .60, .16), (s * .42, -.10), (s * .20, .10)])), c2, .024, 1., False, .28, 0, 5), filo(f(np.array([(s * .30, -.30), (s * 1.02, -.20)])), c3, .008, .8, False, .28, 0, 3), filo(f(np.array([(s * .30, -.38), (s * 1.0, -.42)])), c3, .008, .8, False, .28, 0, 3)]
    L += [filo(f(np.array([(-.09, -.24), (0, -.33), (.09, -.24), (-.09, -.24)])), c2, .014, 1., False, .28, 0, 4), filo(cerchio(1.62, .0, 64, (11, -7)), c3, .012, .9, True, .56, 0, 4), filo(cerchio(1.46, .0, 60, (-10, 9)), c, .009, .8, True, .60, 0, 3)]; return unisci(L + base_olo(.80, -1.60, c, .9))
def colonia():
    """cupola: tempio rotondo di dieci colonne attorno alla sala di comando, cupola d'ossidiana viola coi costoloni accesi"""
    P = []; G = []; n = 10; Rc = 3.85; ap = 2.92; Y0 = .42; H = 2.62; yA = Y0 + H; w = 2 * ap * math.tan(math.pi / n); lu = []
    P += gradoni(((4.86, -.25, .14, VIOLA), (4.56, .10, .28, CIANO), (4.26, .24, .42, VIOLA))); P.append(oss_(tornio([(4.12, .424), (2.7, .427)], 56, 10), .62, .8)); P.append(filo_luce(giro(4.02, .432, 48), '#ffcf86', .010, True, 3))
    for i in range(n): g = math.radians(18 + 36 * i); P.append(colonna(H, .185).tr(Rc * math.sin(g), Y0, Rc * math.cos(g)))
    f_ = box(-w / 2, 0, w / 2, H); fin = arcata(1.16, 1.70, .40, 10); viv = {1: [scrivania(1.05), monitor(.46, .29).rot('y', 8).tr(-.24, .92, .24), monitor(.42, .27).rot('y', -10).tr(.27, .90, .24), lampadina(.0, 1.66, .5, .07, .35), pouf('#7b55e8', .19, .30).tr(.1, .02, .72)], 9: [mensola(1.1, 1.02, .16, '#6a5a9a', .30), libri(-.44, 1.06, .16, 8, 4), robottino('#e9e2ff', '#7df0ff', .7).tr(.24, 1.06, .20), col_(scatola(.95, .20, .44, .07, 1).tr(0, .16, .40), '#7a5bd8', .26), col_(scatola(.95, .36, .16, .06, 1).tr(0, .26, .20), '#8a6be8', .26), lampadina(.36, 1.62, .5, .07, .4)],
        2: [monstera(6, .42, 5, .66).tr(-.18, .04, .55), pianticella(.40, .12, 6, '#5a4a9a').tr(.32, .04, .62), lampadina(.2, 1.62, .5, .07, .35)], 8: [*[monitor(.44, .27).tr(x, y, .10) for x, y in ((-.26, 1.42), (.26, 1.42), (-.26, 1.02), (.26, 1.02))], scrivania(1.0, .58), pouf('#ff8fd0', .18, .28).tr(-.1, .02, .74)], 3: [mensola(1.1, .62, .18, '#6a5a9a', .32), mensola(1.1, 1.14, .18, '#6a5a9a', .32), libri(-.44, .66, .18, 9, 8), libri(-.10, 1.18, .18, 8, 3), ampolla('#7df0ff', 1.1).tr(-.36, 1.18, .22), cristallo_v('#b48cff', .24).tr(.38, .66, .20)], 7: [mensola(1.1, .62, .18, '#6a5a9a', .32), scheda_video().tr(.2, .72, .22), pianticella(.32, .10, 4, '#5a4a9a').tr(-.30, .66, .22), robottino('#ffd27a', '#ff6fd0', .8).tr(.0, .02, .6), lampadina(-.1, 1.62, .5, .07, .35)]}
    for i in range(n):
        g = 36. * i; put = lambda m, su=0., g=g: m.tr(0, Y0, ap + su).rot('y', g)
        if i == 0: P.append(put(oss_(lastre(f_.difference(arcata(1.30, 2.0)), .06, 0), .5).tr(0, 0, -.06))); P.append(portone(1.22, 1.92, ap, .34).tr(0, Y0, 0)); continue
        if i in viv: p, v = vano(fin, .11, .95, viv[i], 1, 3, .12, '#ffdfae', '#b98a78', '#5a4a7a', (.60, .40)); P.append(put(p)); G.append(put(v)); P.append(put(oss_(lastre(f_.difference(fin.buffer(.03)), .06, 0), .50).tr(0, 0, -.06))); P.append(put(neon(su_z(bordi(fin.buffer(.17)), .012), .011, None, True, 4)))
        else: P.append(put(oss_(lastre(f_, .06, 0), .50).tr(0, 0, -.06))); P.append(put(sl(lastre(arcata(1.1, 1.8, .34, 10), .03, .01), 3, .60))); P += [put(filo_luce(su_z(np.array([(x, .62), (x, 1.40 + .16 * (1 - abs(x) / .4))]), .036), c, .014, False, 4)) for x, c in ((-.30, VIOLA), (-.10, CIANO), (.10, VIOLA), (.30, CIANO))]
    # architrave, cornice, serrature d'oro sopra le colonne, scritta
    P.append(oss_(tornio([(2.8, yA), (4.14, yA), (4.14, yA + .36), (4.02, yA + .36)], 60, 10), .52, .7)); P.append(chiaro(tornio([(4.10, yA + .34), (4.22, yA + .36), (4.44, yA + .50), (4.44, yA + .60), (3.80, yA + .64)], 60, 10), .58)); P.append(oro(tornio([(4.145, yA + .285), (4.185, yA + .30), (4.185, yA + .34), (4.145, yA + .35)], 60, 20))); P += [filo_luce(giro(4.152, yA + .05, 60), VIOLA, .020, True), filo_luce(giro(4.40, yA + .492, 60), CIANO, .013, True, 3)]
    P.append(scritta('NCAT', .205, (VIOLA, CIANO, ROSA, AMBRA), .015).tr(0, yA + .175, 4.185))
    for i in range(n):
        for d in (18, 0):
            if i or d: P.append(piatto(toppa(.17 if d else .11)).col('#ffd98c').luce(.55).lucido(.3).mat(PIENO).tr(0, yA + .165, 4.158).rot('y', 36 * i + d))
    # cupola coi costoloni
    prof = raccorda([(4.00, yA + .60), (3.92, yA + 1.02), (3.45, yA + 1.74), (2.45, yA + 2.34), (1.18, yA + 2.66)], [0, .25, .6, .7, 0], 5); P.append(sl(tornio(prof, 50, 60), 2, .40, .72)); y = P[-1].p[:, 1]; P[-1].c[:] = (.30 + .30 * ss(yA + .6, yA + 2.7, y))[:, None]; T = yA + 2.66; pr = np.asarray(prof); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))]; at = lambda t, su=.012: (lambda r, h: (r + su * .7, h + su * .7))(np.interp(t * L[-1], L, pr[:, 0]), np.interp(t * L[-1], L, pr[:, 1]))
    for i in range(n): q = np.array([(0, h, r) for r, h in (at(t, .016) for t in np.linspace(.04, 1, 12))]); P.append((filo_luce(q, VIOLA, .022, False, 4) if i % 2 else sl(tubo(q, .040, 6, False), 3, .52, .7)).rot('y', 36 * i + 18)); q = np.array([(0, h, r) for r, h in (at(t, .010) for t in np.linspace(.04, .82, 9))]); P.append(giunto(q, .010, 3, .3).rot('y', 36 * i))
    for t in (.34, .66): r, h = at(t, .008); P.append(giunto(giro(r, h, 50), .010, 3, .3, None, True))
    P += [oss_(tornio(raccorda([(1.20, T - .06), (1.26, T + .10), (1.16, T + .20), (.96, T + .20), (.94, T + .08), (0, T + .08)], [0, .03, .03, .02, 0, 0], 2), 36, 30), .56), filo_luce(giro(1.265, T + .07, 36), CIANO, .018, True), tornio([(.93, T + .09), (0, T + .10)], 28).col('#c89bff', '#ffffff').luce(1.).mat(PIENO)]
    # stendardi, glicini, vasi fra le colonne
    for g in (54, -54, 126, -126, 162, -162): P.append(drappo(.56, 1.62, 7).tr(0, yA + .02, 4.22).rot('y', g)); P.append(oro(tubo([(-.30, yA + .02, 4.21), (.30, yA + .02, 4.21)], .018, 5).rot('y', g)))
    for k, (a0, a1) in enumerate(((22, 50), (-86, -58), (92, 122), (-160, -128))): q = giro(4.44, yA + .54, 4, a0, a1); P.append(frange(q, 11 + k, 13, (.25, .75)))
    for g, m in ((34, agave(.25)), (-34, agave(.25, seme=5)), (70, unisci([vaso(.16, .26, '#5a4a9a'), cespo(.24, 3).tr(0, .22, 0)])), (-70, unisci([vaso(.16, .26, '#5a4a9a'), monstera(5, .34, 7, .42).tr(0, .22, 0)])), (106, pianticella(.42, .13, 5, '#5a4a9a')), (-106, unisci([vaso(.16, .26, '#5a4a9a'), cespo(.24, 9).tr(0, .22, 0)]))): P.append(m.tr(0, Y0, 3.36).rot('y', g + (7 if g > 0 else -7)))
    VETRO['cupola'] = unisci(G); OLO['cupola'] = [('gatto', 0, T + 1.80, 0, 1.)]; LUCI['cupola'] = [(math.sin(a) * 4.6, 1.2, math.cos(a) * 4.6, 4.0, (1, .66, .36), .55) for a in np.radians(18 + 36 * np.arange(n))] + [(0, 1.5, 5.0, 4.6, (.72, .48, 1.), .8), (0, T + 1.2, 0, 4.0, (.7, .42, 1.), .5)]; return bordo(unisci(P))
# ---- osservatorio ------------------------------------------------------------------------------------------------------------
def olo_galassia(c='#8f7bff', c2='#f2ecff', c3='#6fe6ff'):
    """una spirale di stelle"""
    r = np.random.default_rng(4); L = []
    for b in range(3):
        t = np.linspace(.12, 1., 20); a = b * 2.094 + t * 4.4; q = np.c_[t * np.cos(a), .05 * np.sin(a * 2), t * np.sin(a)]; L.append(filo(q, (c, c3, c)[b], .010, .85, False, .57, 0, 3))
        for i in range(16): k = r.uniform(.15, 1.05); a = b * 2.094 + k * 4.4 + r.normal(0, .16); L.append(Y._o(sfera(r.uniform(.012, .030), 5).tr(k * math.cos(a), r.normal(0, .05), k * math.sin(a)), 0, (c2, c3, '#ffd9a0')[i % 3], 1., .57))
    return unisci(L + [Y._o(sfera(.10, 12), 1, c2, 1., .57), Y._o(sfera(.20, 12, .10), 1, c, .7, .57), filo(cerchio(1.16, 0, 52, (4, 3)), c3, .007, .8, True, .54, 0, 3)])
def occhio_mec(R=1.95):
    """la sfera del telescopio, sguardo verso +z: guscio, palpebre, anello della lente, iride a raggi e pupilla a serratura"""
    al = lambda m: m.rot('x', 90); r0 = 1.14; h0 = math.sqrt(R * R - r0 * r0); a = np.linspace(-math.pi / 2, math.asin(h0 / R), 20); P = [chiaro(al(tornio([(max(R * math.cos(q), 0.), R * math.sin(q)) for q in a], 48, 60)), .56, .62)]; G = []
    P.append(oss_(al(tornio(raccorda([(r0 - .02, h0 - .05), (r0 + .13, h0 + .02), (r0 + .11, h0 + .22), (r0 - .05, h0 + .27), (r0 - .12, h0 + .14), (r0 - .20, h0 - .06)], [0, .05, .05, .03, 0, 0], 3), 48, 40)), .56, .8)); P.append(neon([tuple(p[[0, 2, 1]] * [1, 1, 1]) for p in giro(r0 + .128, h0 + .11, 48)], .018, None, True, 5))
    ir = al(tornio([(r0 - .19, h0 - .055), (.70, h0 - .10), (.40, h0 - .12), (0, h0 - .12)], 48, 20)); d = np.hypot(ir.p[:, 0], ir.p[:, 1]); ir.c = misto('#d7a6ff', '#4a1fd0', ss(.35, .92, d)); P.append(ir.luce(.80).mat(PIENO))
    for i in range(36): q = (.90, .84, .88)[i % 3]; m = piatto(np.array([(-.012, .46), (.012, .46), (.020, q), (-.020, q)])).tr(0, 0, h0 - .072); P.append(m.rot('z', 10 * i).col('#efdcff' if i % 3 else '#7df0ff').luce(1.).mat(PIENO))
    P += [oss_(al(tornio([(.45, h0 - .11), (.43, h0 - .06), (0, h0 - .05)], 32, 30)), .30, .9), piatto(toppa(.62)).tr(0, .02, h0 - .040).col('#f4fbff').luce(1.).mat(PIENO), filo_luce([tuple(p[[0, 2, 1]]) for p in giro(.445, h0 - .06, 32)], '#f0e0ff', .014, True, 4)]
    a = np.linspace(0, 1, 6); cap = [(0.98 * math.sin(q), h0 + .13 + .30 * math.cos(q) - .0) for q in (math.pi / 2 * (1 - a))]; cap = [(.98 * math.cos(q), h0 + .13 + .30 * math.sin(q)) for q in a * math.pi / 2]; G.append(vetro(al(tornio(cap, 36, 60)), '#dccbff', .10))
    # palpebre: due gusci più larghi, tagliati di sbieco
    for s, (t, k) in ((1, (30, .72)), (-1, (24, 1.02))):
        a = math.radians(t); nn = np.array([0, s * math.cos(a), -math.sin(a)]); m = tieni(sfera(R * 1.035, 44, R * 1.035, R * 1.035, 26), lambda p, nn=nn, k=k: k - p @ nn); P.append(sl(m, 2, .50, .6)); u = np.array([1., 0, 0]); v = np.cross(nn, u); rr = math.sqrt((R * 1.035) ** 2 - k * k); q = np.array([nn * k + u * rr * math.cos(b) + v * rr * math.sin(b) for b in np.linspace(0, 2 * math.pi, 49)[:-1]]); P.append(sl(tubo(q, .045, 6, False, True), 3, .55, .7)); P.append(neon(q * 1.018, .012, None, True, 4))
    for i in range(6): b = math.radians(60 * i); q = np.array([(R * 1.004 * math.cos(e) * math.cos(b), R * 1.004 * math.cos(e) * math.sin(b), R * 1.004 * math.sin(e)) for e in np.linspace(-1.35, .85, 12)]); P.append(giunto(q, .009, 3, .35))
    return unisci(P), unisci(G)
def osservatorio():
    P = []; G = []; n = 12; ap = 2.55; Y0 = .34; H = 2.30; yD = Y0 + H + .24; R = 1.95; yC = yD + 2.18; w = 2 * ap * math.tan(math.pi / n); f_ = box(-w / 2, 0, w / 2, H); fin = arcata(.72, 1.42, .44, 8)
    P += gradoni(((3.75, -.25, .17, CIANO), (3.45, .12, .34, VIOLA)), 48); P.append(oss_(tornio([(3.32, .344), (2.4, .347)], 48, 10), .60, .8))
    viv = {1: [mensola(.7, .42, .16, '#6a5a9a', .28), libri(-.28, .46, .16, 7, 3), lampadina(.1, 1.2, .4, .06, .25)], 11: [monitor(.44, .28).tr(0, .74, .2), scrivania(.7, .46), lampadina(-.1, 1.25, .4, .06, .25)], 2: [pianticella(.42, .12, 4, '#5a4a9a').tr(0, .02, .4), lampadina(.1, 1.2, .3, .06, .25)], 10: [mensola(.7, .42, .16, '#6a5a9a', .28), cristallo_v('#7df0ff', .30).tr(-.1, .46, .2), ampolla('#ff8fd0', 1.).tr(.16, .46, .2)], 3: [libri(-.3, .06, .2, 7, 9), monstera(5, .30, 5, .5).tr(.1, .02, .4)], 9: [robottino('#e9e2ff', '#7df0ff', .9).tr(0, .02, .35), lampadina(.1, 1.25, .3, .06, .25)]}
    for i in range(n):
        g = 30. * i; put = lambda m, g=g: m.tr(0, Y0, ap).rot('y', g)
        if i == 0: P.append(put(chiaro(lastre(f_.difference(arcata(1.02, 1.82)), .06, 0), .54).tr(0, 0, -.06)))
        elif i in viv: p, v = vano(fin, .09, .60, viv[i], 3, 2, .10, '#ffdfae', '#b98a78', '#5a4a7a', (.60, .40)); P.append(put(p)); G.append(put(v)); P.append(put(chiaro(lastre(f_.difference(fin.buffer(.03)), .06, 0), .54).tr(0, 0, -.06)))
        else: P.append(put(chiaro(lastre(f_, .06, 0), .50).tr(0, 0, -.06))); P.append(put(oss_(lastre(arcata(.72, 1.5, .40, 8), .03, .01), .5))); P.append(put(piatto(toppa(.42)).tr(0, 1.14, .036).col('#a862ff').luce(1.).mat(PIENO)))
        r = ap / math.cos(math.pi / n); m = unisci([oss_(lastra(np.array([(0, 0), (.34, 0), (.20, H), (0, H)]), .13, .025, seg=1).tr(0, 0, -.065).rot('y', -90), .5), filo_luce([(0, .10, .352), (0, H - .1, .214)], VIOLA if i % 2 else CIANO, .013, False, 4)]); P.append(m.tr(0, Y0, r - .03).rot('y', g + 15))
    P.append(portone(.98, 1.76, ap, .30, piatto(stella(.17)).col('#ffe3a0').mat(PIENO).luce(.6)).tr(0, Y0, 0))
    # terrazza
    P.append(oss_(tornio(raccorda([(2.3, yD - .26), (3.06, yD - .24), (3.24, yD - .14), (3.18, yD), (0, yD)], [0, .05, .05, .03, 0], 3), 48, 30), .54, .7)); P += [filo_luce(giro(3.245, yD - .12, 48), VIOLA, .022, True), oro(tornio([(3.07, yD - .235), (3.11, yD - .215), (3.07, yD - .195)], 48, 30))]; q = giro(3.02, yD, 24); P.append(ringhiera(np.r_[q, q[:1]], .36, 3, 4, 2))
    P += [cespo(.36, 4).sc(1.2, .8, .9).tr(2.05, yD - .06, 1.75), cespo(.30, 6).sc(1.2, .8, .9).tr(-2.2, yD - .06, 1.55), agave(.24).tr(-1.35, yD, 2.35), lavanda(7, .36, .16, 5).tr(1.35, yD, 2.35), monstera(5, .36, 3, .48).tr(-2.45, yD, -.95)]
    for i, g in enumerate((38, 52, -44, -58, -100, 110)): a = math.radians(g); s, c = math.sin(a), math.cos(a); P.append(edera([(s * 3.12, yD + .02, c * 3.12), (s * 3.27, yD - .10, c * 3.27), (s * 3.27, yD - .7 - .25 * (i % 3), c * 3.27)], 13, .080, 90 + i, '#2f8a72', '#a8f0c8'))
    # forcella che regge l'occhio
    for s in (-1, 1):
        q = np.array([(-.62, 0), (.62, 0), (.34, 1.35), (.34, 2.18), (.0, 2.46), (-.34, 2.18), (-.34, 1.35)]); P.append(oss_(lastre(Polygon(q).buffer(-.08).buffer(.08, 3), .26, .05, seg=2).rot('y', 90).tr(2.02 if s > 0 else -2.28, yD, 0), .54, .7)); P.append(neon([(s * 2.29, yD + .12, -.44), (s * 2.29, yD + 1.36, -.24), (s * 2.29, yD + 2.10, -.24)], .013, seg=4)); P.append(neon([(s * 2.29, yD + .12, .44), (s * 2.29, yD + 1.36, .24), (s * 2.29, yD + 2.10, .24)], .013, seg=4)); m = tornio(raccorda([(.40, -.02), (.40, .10), (.30, .16), (0, .16)], [0, .03, .02, 0], 2), 24, 40); P.append(oro(m.rot('z', -90 * s).tr(s * 2.27, yC, 0))); P.append(slot(tornio([(.17, .17), (0, .175)], 18), 4, .6).luce(1.).mat(PIENO).rot('z', -90 * s).tr(s * 2.27, yC, 0))
    o, g = occhio_mec(R); P.append(o.rot('x', -30).tr(0, yC, 0)); G.append(g.rot('x', -30).tr(0, yC, 0))
    # anello con tre lune
    q = giro(2.86, 0, 64); inc = rotm('x', 28).T @ rotm('z', 12).T; P.append(oro(tubo(q @ inc + [0, yC, 0], .040, 7, False, True))); P.append(filo_luce(q * .985 @ inc + [0, yC, 0], CIANO, .012, True, 4))
    for a, r, c in ((.6, .13, '#ffd58a'), (2.9, .10, '#7df0ff'), (4.6, .15, '#ff9fe0')): P.append(sfera(r, 12).tr(*(np.array([2.86 * math.cos(a), 0, 2.86 * math.sin(a)]) @ inc + [0, yC, 0])).col(c).luce(1.).mat(PIENO))
    VETRO['osservatorio'] = unisci(G); OLO['osservatorio'] = [('galassia', 0, yC + R + 1.25, 0, 1.35)]; LUCI['osservatorio'] = [(0, 1.5, 3.4, 4.6, (.76, .54, 1.), .9)] + [(math.sin(a) * 3.3, 1.4, math.cos(a) * 3.3, 3.4, (1, .74, .46), .5) for a in (.6, 1.4, -.6, -1.4)] + [(0, yC, 2.6, 4.5, (.66, .40, 1.), .9)]; return bordo(unisci(P))
# ---- palco -------------------------------------------------------------------------------------------------------------------
def olo_faro(c='#b06bff'):
    """fascio di un proiettore da palco: parte dall'origine e scende allargandosi"""
    f = griglia(lambda u, v: np.stack([(.06 + .52 * v) * np.cos(u * 2 * math.pi), -2.7 * v, (.06 + .52 * v) * np.sin(u * 2 * math.pi)], 1), 20, 2); return _o_fascio(f, c)
def _o_fascio(m, c): m = Y._o(m, 2, c, .42, .5, 1); m.u[:, 1] = 1 - m.u[:, 1]; return m
def cassa_audio(h=1.9):
    P = [oss_(scatola(.86, h, .74, .05, 1), .5)]
    for y, r in ((h * .24, .30), (h * .60, .30), (h * .87, .13)): P += [oss_(tornio([(r, 0), (r * .92, .03), (r * .80, .0), (r * .34, -.06), (r * .26, .02), (0, .04)], 24, 40).rot('x', 90).tr(0, y, .372), .72, .4), neon([tuple(p[[0, 2, 1]] + [0, y, .378]) for p in giro(r * 1.06, 0, 24)], .011, None, True, 4)]
    return unisci(P)
def palco():
    """pedana esagonale di luce, parete di schermi col grafico, due colonne e una traversa coi fari"""
    P = []; T = .60; pal = ('#5a2fd0', '#8a4dff', '#2f9ad8', '#d04fc0', '#3a2a80', '#3a2a80'); g = np.random.default_rng(8); P += [oss_(tornio(raccorda([(3.42, -.1), (3.42, .20), (3.32, .24), (3.32, T), (0, T)], [0, .03, .02, .04, 0], 2), 56, 30), .52, .7)]; P += [neon(giro(3.43, .16, 56), .018, None, True, 5), filo_luce(giro(3.326, T - .09, 56), CIANO, .016, True), filo_luce(giro(3.02, T + .006, 56), VIOLA, .014, True)]
    a = .335
    for i in range(-6, 7):
        for j in range(-6, 7):
            x = a * 1.5 * i; z = a * math.sqrt(3) * (j + i / 2)
            if math.hypot(x, z) > 2.72: continue
            l = g.random(); m = lastra(esa(a - .028, 0).exterior.coords[:-1], .016, .006).rot('x', -90).tr(x, T, z); c = pal[g.integers(6)]; P.append(m.col(c).mat(PIENO).lucido(.8).luce(.16 + .5 * (l > .70) + .1 * l))
    # schermi: sette lastre ad arco col grafico che le attraversa
    R = 3.12; y = .85; candele = []; X = np.linspace(-68, 68, 40)
    for i, t in enumerate(np.linspace(-60, 60, 7)): m = unisci([oss_(lastra(rett(1.04, 2.45, .06, 2), .09, .02), .46), col_(lastra(rett(.96, 2.37, .04, 2), .004, 0).tr(0, 0, .092), '#1d1550', .55, .9, '#3a2496', (-1.2, 1.2)), sl(tubo([(-.36, -1.2, -.06), (-.36, 1.15, -.06)], .025, 5), 3, .7), sl(tubo([(.36, -1.2, -.06), (.36, 1.15, -.06)], .025, 5), 3, .7)]); P.append(m.tr(0, T + 1.36, -R).rot('y', -t))
    for i, t in enumerate(X):
        d = g.uniform(.10, .34) * (1 if i % 7 not in (2, 5) else -.8); lo, hi = min(y, y + d), max(y, y + d)
        if hi > 2.75: y = 1.5; lo, hi = y - .3, y
        if abs((t + 60) % 20 - 10) > 8.2 and 0: continue
        c = '#58f0c8' if d > 0 else '#ff6fb0'; m = unisci([scatola(.10, hi - lo, .012, 0).tr(0, lo, 0), scatola(.016, hi - lo + .22, .010, 0).tr(0, lo - .11, 0)]).col(c).luce(1.).mat(PIENO); P.append(m.tr(0, 0, -R + .112).rot('y', -t)); y = y + d if hi <= 2.75 else y
    P.append(neon([tuple(p) for p in giro(R - .10, T + 2.66, 34, 180 - 70, 180 + 70)], .024)); P.append(scritta('NCAT', .52, (VIOLA, CIANO, ROSA, AMBRA), .030).tr(0, T + 3.12, -R + .02)); P.append(sl(tubo(giro(R + .02, T + 2.76, 30, 180 - 70, 180 + 70), .05, 6), 3, .6))
    for x in (-.86, .86): P.append(sl(tubo([(x, T + 2.76, -R + .06), (x, T + 3.42, -R + .04)], .028, 6), 3, .6))
    # colonne, traversa, fari
    for s in (-1, 1): P.append(colonna(3.55, .20).tr(s * 3.02, T - .02 if 0 else .20, .92)); P.append(chiaro(scatola(.78, .24, .78, .03, 1).tr(s * 3.02, -.02, .92))); P.append(cassa_audio().rot('y', -s * 14).tr(s * 4.02, -.05, .42)); P.append(drappo(.62, 1.5, 7).tr(s * 3.02, 3.42, 1.16))
    tr = np.array([(3.02 * math.cos(q), 3.80 + .85 * math.sin(q), .92) for q in np.linspace(math.pi, 0, 19)]); P += [sl(tubo(tr + [0, d, z], .034, 6), 3, .62, .7) for d, z in ((0, -.13), (0, .13), (.22, 0))]; P += [sl(tubo([tr[i] + [0, 0, -.13], tr[i + 1] + [0, .22, 0], tr[i + 1] + [0, 0, .13]], .014, 4, False), 3, .7) for i in range(18)]; P.append(neon(tr + [0, -.05, 0], .018)); fa = []
    for q, c in ((.80, 0), (.62, 1), (.38, 2), (.20, 3)):
        p = np.array([3.02 * math.cos(math.pi * q), 3.80 + .85 * math.sin(math.pi * q) - .12, .92]); P.append(oss_(tornio([(.0, .14), (.09, .13), (.11, .02), (.13, -.12), (.11, -.12), (0, -.05)][::-1], 14, 40).tr(*p), .6)); P.append(tornio([(0, 0), (.105, .001)], 14).tr(p[0], p[1] - .11, p[2]).col('#ffffff').luce(1.).mat(PIENO)); fa.append((('faro', 'faro2')[c % 2], p[0], p[1] - .1, p[2] - .0, 1.))
    # consolle e gradini
    P += [oss_(scatola(1.7, .78, .50, .06, 1).tr(0, T, -1.92), .5), oss_(scatola(1.8, .05, .58, .02).tr(0, T + .78, -1.92), .7, .8), neon([(-.84, T + .12, -1.665), (.84, T + .12, -1.665)], .012), neon([(-.84, T + .66, -1.665), (.84, T + .66, -1.665)], .012), piatto(toppa(.56)).tr(0, T + .40, -1.66).col('#a862ff').luce(1.).mat(PIENO)]
    for x in (-.48, .48): P += [oss_(tornio([(.20, 0), (.20, .02), (0, .022)], 24, 30).tr(x, T + .83, -1.92), .3, .9), filo_luce(giro(.15, .0, 20) + [x, T + .856, -1.92], CIANO, .008, True, 3)]
    P += [col_(scatola(.012, .02, .10, 0).tr(-.16 + .08 * i, T + .83, -1.90 + .03 * (i % 2)), ('#ff6fd0', '#7df0ff', '#ffd58a')[i % 3], 1.) for i in range(5)]
    for r, z, h, c in ((1.16, 3.22, .20, VIOLA), (.92, 3.14, .40, CIANO)): q = arco(r, 180, 360, 20); P.append(chiaro(lastra(q * [1, .62], h, .03).rot('x', -90).tr(0, 0, z), .56)); e = np.c_[q[:, 0], np.full(len(q), h - .06), z - q[:, 1] * .62 + .004]; P.append(filo_luce(e[2:-2], c, .013, False, 4))
    OLO['palco'] = fa; LUCI['palco'] = [(0, 1.8, 1.0, 5.6, (.78, .40, 1.), 1.1), (0, 2.0, -2.2, 4.4, (.40, .60, 1.), .7), (-3.4, 1.2, 1.4, 3.4, (1, .62, .34), .7), (3.4, 1.2, 1.4, 3.4, (1, .62, .34), .7)]; return bordo(unisci(P))
# ---- soglia ------------------------------------------------------------------------------------------------------------------
def olo_varco(c='#a862ff', c2='#f0e6ff', c3='#5fdcff'):
    """l'interno del portale: spirali e veli che non girano su se stessi, più due anelli che orbitano"""
    f = lambda q, z=0.: np.c_[q, np.full(len(q), z)]; L = []
    for z in (.02, -.02): L.append(W._v(Point(0, 0).buffer(1.50, 32), c, .10, .5, 1).tr(0, 0, z * 4))
    for b in range(4): t = np.linspace(.42, 1.5, 22); a = b * 1.571 + t * 2.6; L += [filo(f(np.c_[t * np.cos(a), t * np.sin(a)], z), (c2, c3, c2, c)[b], .012, .9, False, .5, 1, 4) for z in (.09, -.09)]
    return unisci(L + [filo(cerchio(2.34, 0, 64, (72, 12)), c3, .010, .9, True, .55, 0, 3), filo(cerchio(2.48, 0, 64, (-66, 20)), c, .010, .8, True, .58, 0, 3)])
def greca(L, w=.20, c=VIOLA, r=.012):
    """fregio a meandro acceso lungo una circonferenza di raggio L, disteso a terra"""
    n = int(2 * math.pi * L / w); P = []; s = 2 * math.pi / n; mot = [(0, 0), (0, 1), (.75, 1), (.75, .35), (.40, .35), (.40, .65)]
    for i in range(n): P.append(filo_luce(np.array([((L + w * .75 * v) * math.sin((i + u) * s), 0, (L + w * .75 * v) * math.cos((i + u) * s)) for u, v in mot]), c, r, False, 3))
    return unisci(P)
def soglia():
    """la Soglia: anello d'ossidiana a dodici conci con la serratura di luce al centro, fra due obelischi"""
    CY = 2.42; P = []; P += gradoni(((2.74, -.25, .22, CIANO), (2.10, .16, .34, VIOLA)), 44); P.append(oss_(tornio([(1.98, .344), (0, .348)], 44, 10), .6, .85)); P.append(greca(2.24, .30, '#c79bff', .011).tr(0, .228, 0))
    for i in range(12):
        a0, a1 = 30 * i + 2.2, 30 * i + 27.8; e = np.r_[arco(2.16, a0, a1, 6), arco(1.60, a1, a0, 6)]; P.append(oss_(lastra(e, .58, .055, seg=2).tr(0, CY, -.29), .54, .75)); b = math.radians(30 * i + 15); P.append((stemma(.10) if i % 3 == 0 else piatto(toppa(.24)).col('#ffd98c').luce(.6).mat(PIENO)).tr(0, 1.89, .296).rot('z', 30 * i + 15 - 90).tr(0, CY, 0)); m = piatto(toppa(.24)).col('#ffd98c').luce(.6).mat(PIENO).rot('y', 180).tr(0, 1.89, -.296).rot('z', 30 * i + 15 - 90).tr(0, CY, 0); P.append(m)
        for z in (-.27, .27): q = np.array([(1.56 * math.cos(math.radians(30 * i)), 1.56 * math.sin(math.radians(30 * i)) + CY, z), (2.19 * math.cos(math.radians(30 * i)), 2.19 * math.sin(math.radians(30 * i)) + CY, z)]); P.append(filo_luce(q, CIANO if i % 2 else VIOLA, .022, False, 4))
    cer = lambda r, z, n=48: np.c_[r * np.cos(np.linspace(0, 2 * math.pi, n + 1)[:-1]), r * np.sin(np.linspace(0, 2 * math.pi, n + 1)[:-1]) + CY, np.full(n, z)]
    P += [sl(tubo(cer(1.585, 0), .10, 8, False, True), 2, .5, .7), neon(cer(1.50, .10), .030, None, True, 6), neon(cer(1.50, -.10), .030, None, True, 6), oro(tubo(cer(2.20, 0), .045, 7, False, True))]
    for d in (0, 180): m = tornio([(1.52, 0), (1.1, .001), (.7, .002), (.35, .003), (0, .004)], 48, 5).rot('x', 90); q = np.hypot(m.p[:, 0], m.p[:, 1]); m.c = misto('#6a34e0', '#160c3a', ss(.45, 1.45, q)); P.append(m.luce(.62).mat(PIENO).tr(0, 0, .03).rot('y', d).tr(0, CY, 0)); P.append(piatto(toppa(1.45)).tr(0, 0, .055).rot('y', d).tr(0, CY + .05, 0).col('#f2f8ff').luce(1.).mat(PIENO)); P.append(filo_luce(su_z(toppa(1.75) + [0, .02], .06), '#d3b0ff', .016, True, 5).rot('y', d).tr(0, CY + .05, 0))
    for s in (-1, 1): # mensole che tengono l'anello, obelischi col fuoco
        P.append(oss_(lastra(np.array([(0, .34), (.95, .34), (.62, 1.05), (.34, 1.35)]) if s > 0 else np.array([(0, .34), (-.34, 1.35), (-.62, 1.05), (-.95, .34)]), .50, .05, seg=1).tr(s * 1.12, 0, -.25), .48, .7)); o = unisci([oss_(tornio([(.34, 0), (.30, .06), (.24, 1.9), (0, 2.18)], 4, 5).rot('y', 45), .52, .75), *[filo_luce([(0, .16, .222), (0, 1.80, .176)], (VIOLA, CIANO)[k % 2], .013, False, 4).rot('y', 90 * k) for k in range(4)], chiaro(scatola(.62, .12, .62, .02, 1).tr(0, -.06, 0)), fiamma(.13, .42).tr(0, 2.06, 0)]); P.append(o.tr(s * 2.98, 0, .30))
    OLO['soglia'] = [('varco', 0, CY, 0, 1.)]; LUCI['soglia'] = [(0, 1.8, 1.4, 5.2, (.62, .44, 1), 1.), (0, 1.8, -1.4, 5.2, (.62, .44, 1), 1.), (-2.98, 2.3, .3, 3.4, (1, .56, .24), .8), (2.98, 2.3, .3, 3.4, (1, .56, .24), .8)]; return bordo(unisci(P))
# ---- capsula degli arrivi ------------------------------------------------------------------------------------------------------
def capsula():
    """navicella-taxi: guscio bianco aperto davanti da una grande visiera, sedile e quadro acceso dentro, piazzola luminosa"""
    P = []; G = []; P.append(oss_(tornio(raccorda([(2.92, -.2), (2.92, .18), (2.80, .22), (0, .22)], [0, .03, .03, 0], 2), 48, 30), .56, .8)); P += [neon(giro(2.925, .11, 48), .018, None, True, 5), filo_luce(giro(2.55, .226, 48), CIANO, .013, True, 3)]
    for i in range(16): a = 22.5 * i; P.append(piatto(np.array([(-.10, 2.62), (.04, 2.62), (.14, 2.76), (0, 2.76)])).rot('x', -90).tr(0, .226, 0).rot('y', a).col('#ffc24a').luce(.7).mat(PIENO))
    p_ = np.array([(0, .72), (.80, .78), (1.32, 1.10), (1.60, 1.62), (1.62, 2.12), (1.42, 2.66), (.98, 3.12), (.45, 3.33), (0, 3.38)]); L = curva([(x, y, 0) for x, y in p_], 5)[:, :2]; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; s /= s[-1]; rr = lambda y: np.interp(y, L[:, 1], L[:, 0]); y0, y1, am = 1.36, 2.72, 1.02
    def guscio(a0, a1, ya, yb, nu, nv, d=0., inv=False):
        m = griglia(lambda u, v: (lambda a, y: np.stack([(rr(y) + d) * np.sin(a), y, (rr(y) + d) * np.cos(a)], 1))(a0 + u * (a1 - a0), ya + v * (yb - ya)), nu, nv); m.orienta(); q = m.p[m.t[0]]; k = np.cross(q[1] - q[0], q[2] - q[0]) @ (q.mean(0) * [1, 0, 1]); m.t = m.t[:, ::-1] if (k < 0) != inv else m.t; return m.liscia(80)
    sotto = [(x, y) for x, y in L if y < y0] + [(float(rr(y0)), y0)]; sopra = [(float(rr(y1)), y1)] + [(x, y) for x, y in L if y > y1]
    P.append(oss_(tornio(sotto, 40, 60), .55, .75)); P.append(chiaro(tornio(sopra, 40, 60), .60, .75)); P.append(chiaro(guscio(am, 2 * math.pi - am, y0, y1, 34, 6), .60, .75)); P.append(sl(guscio(am + .02, 2 * math.pi - am - .02, 1.80, 2.02, 40, 1, .012), 2, .5, .7)); G.append(vetro(guscio(-am, am, y0, y1, 14, 6, -.012), '#bfeaff', .13))
    P.append(guscio(am - .02, 2 * math.pi - am + .02, y0, y1, 28, 4, -.07, True).col('#3a2c78', '#6a52c8').luce(.30).mat(PIENO)); P.append(col_(tornio([(float(rr(y0)) - .05, y0 + .01), (0, y0 + .01)], 32), '#2c2458', .2, .6)); P.append(col_(tornio([(0, y1 - .02), (float(rr(y1)) - .05, y1 - .02)], 32), '#8f7be0', .55))
    bor = [np.array([((rr(y) + .012) * math.sin(k * am), y, (rr(y) + .012) * math.cos(k * am)) for y in np.linspace(y0, y1, 8)]) for k in (-1, 1)]; su = np.array([((rr(y1) + .012) * math.sin(a), y1, (rr(y1) + .012) * math.cos(a)) for a in np.linspace(-am, am, 14)]); giu = np.array([((rr(y0) + .012) * math.sin(a), y0, (rr(y0) + .012) * math.cos(a)) for a in np.linspace(am, -am, 14)]); an = np.r_[bor[0], su[1:-1], bor[1][::-1], giu[1:-1]]; P.append(oss_(tubo(an, .055, 7, False, True), .5, .7)); P.append(neon(an * [1.03, 1, 1.03], .016, None, True, 5))
    P += [neon(giro(float(rr(y0)) + .012, y0, 40, math.degrees(am) + 4, 356 - math.degrees(am)), .018, seg=5), col_(scatola(.80, .16, .62, .07, 1).tr(0, y0 + .12, -.25), '#7a5bd8', .30), col_(scatola(.80, .82, .18, .08, 1).rot('x', -10).tr(0, y0 + .18, -.55), '#8a6be8', .30), col_(scatola(.46, .22, .16, .07, 1).rot('x', -10).tr(0, y0 + 1.02, -.70), '#efe9ff', .30), monitor(.62, .34).rot('x', -24).tr(-.40, y0 + .55, .62).rot('y', 0), monitor(.44, .28).rot('x', -24).tr(.42, y0 + .50, .66)]
    for i in range(3): a = 2 * math.pi / 3 * i + math.pi; s_, c_ = math.sin(a), math.cos(a); P.append(sl(tubo(curva([(1.05 * s_, 1.02, 1.05 * c_), (1.78 * s_, .92, 1.78 * c_), (2.02 * s_, .30, 2.02 * c_)], 4), [.13, .08], 9), 2, .5, .6)); P.append(oss_(tornio([(.26, .22), (.26, .28), (.12, .36), (0, .37)], 16, 40).tr(2.02 * s_, 0, 2.02 * c_), .6)); P.append(filo_luce(giro(.265, .26, 14) + [2.02 * s_, 0, 2.02 * c_], AMBRA, .011, True, 4))
    P += [tornio([(0, .60), (.42, .62), (.52, .74)], 20, 40).col('#7df0ff').luce(1.).mat(PIENO), oss_(tornio([(.54, .60), (.62, .76), (.50, .80)], 20, 40), .5), chiaro(lastra(rett(1.05, 1.30, .06, 2), .06, .015).rot('x', -62).tr(0, .72, 1.98), .56), *[neon(np.array([(x, -.60, .065), (x, .60, .065)]) @ rotm('x', -62).T + [0, .72, 1.98], .012) for x in (-.46, .46)], sl(tubo([(.30, 3.28, -.30), (.30, 4.05, -.42)], .022, 5), 3, .6), sfera(.075, 10).tr(.30, 4.08, -.42).col('#ff6fd0').luce(1.).mat(PIENO), scritta('NCAT', .17, (VIOLA, CIANO, ROSA, AMBRA), .012).rot('x', -44).tr(0, 2.93, float(rr(2.93)) + .035)]
    # quattro lampade di pista e una vasca d'erbe
    for a in (45, 135, 225, 315): s_, c_ = math.sin(math.radians(a)), math.cos(math.radians(a)); P.append(oss_(tornio([(.10, .2), (.10, .44), (.07, .48), (0, .48)], 12, 40).tr(2.72 * s_, 0, 2.72 * c_), .5)); P.append(filo_luce(giro(.103, .40, 12) + [2.72 * s_, 0, 2.72 * c_], AMBRA, .016, True, 4))
    VETRO['capsula'] = unisci(G); OLO['capsula'] = [('pianeta', -2.0, 1.15, 1.75, 1.3)]; LUCI['capsula'] = [(0, 1.0, 2.2, 4.6, (.50, .70, 1.), .9), (0, .6, 0, 3.4, (.4, .8, 1.), .7)]; return bordo(unisci(P))
Y.OLOGRAMMI.update(gatto=olo_gatto, galassia=olo_galassia, faro=olo_faro, faro2=lambda: olo_faro('#5fdcff'), varco=olo_varco)
TINTE = dict(cupola=['cfc6ee', '5a3fd0', '221a3c', 'a862ff'], osservatorio=['dcd4f4', '6a4be0', '221a3c', 'a862ff'], palco=['cfc6ee', '6a4be0', '1c1732', 'a862ff'], soglia=['b9aee4', '6a4be0', '1c1732', '6fe6ff'], capsula=['ece6fb', '7d5fe0', '221a3c', '6fe6ff'])
