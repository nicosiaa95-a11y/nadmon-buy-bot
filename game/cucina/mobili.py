"""Arredi della casa: forme tonde e morbide come giocattoli, con le orecchie, le zampe, le lune e le stelle del Rift.
Ogni pezzo sta in piedi su y=0 (quelli da parete hanno il muro in z=0 e il centro nell'origine) e guarda +z.
Slot 1 = tinta scelta da chi gioca; legni, ottone e crema restano fissi, così ogni tinta sta bene."""
from case import *
from cose import stella_gonfia
W0, W1 = '#a9785b', '#dfb48e'; S0, S1 = '#74534a', '#9a7562'; CR0, CR1 = '#e9dac8', '#fff8ec'; ROSA = '#ffd3e2'
def t1(m, v=.5, dv=.03, k=1): y = m.p[:, 1]; m.c = np.repeat((v - dv + 2 * dv * ss(y.min(), y.max() + 1e-6, y))[:, None], 3, 1); return m.tinta(k)
def legno(m, giro=0, sc=.55, a=W0, b=W1): return m.col(a, b).mat(LEGNO, sc, giro)
def ottone(m, l=.7): return m.col('#d99f4e', '#f6d08c').mat(METALLO, .6).lucido(l)
def stoffa(m, v=.5, sc=.42): return t1(m, v).mat(STOFFA, sc)
_OR = []
def orecchia(w, h, sp, v=.5, dentro=ROSA, strato=STOFFA, fuori=None):
    """orecchio di gatto in scala; v = tono della tinta, oppure fuori = colore fisso"""
    if not _OR: _OR.append(orecchio(1., 1.05, .42))
    o = _OR[0].copia().sc(w, h / 1.05, sp / .42); d = (o.s == 4)[:, None]; o.s[:] = np.where(d[:, 0] | (fuori is not None), 0, 1); o.c = np.where(d, hx(dentro), v if fuori is None else hx(fuori)); return o.mat({LEGNO: INTONACO, METALLO: PIENO}.get(strato, strato), .42)
def morbido(w, h, d, r, b=.04, mx=.13):
    """blocco imbottito: spigoli tondi, sopra e davanti un po' gonfi"""
    def f(p): q = p.copy(); kx = np.clip(1 - (2 * p[:, 0] / w) ** 2, 0, 1); kz = np.clip(1 - (2 * p[:, 2] / d) ** 2, 0, 1); ky = np.clip(1 - (2 * p[:, 1] / h - 1) ** 2, 0, 1); q[:, 1] += b * kx ** .7 * kz ** .7 * ss(h * .4, h, p[:, 1]); q[:, 2] += b * .7 * kx ** .7 * ky ** .7 * np.sign(p[:, 2]) * ss(d * .25, d * .5, np.abs(p[:, 2])); return q
    return scatola(w, h, d, r, 3).suddividi(mx).deforma(f)
def cuscino(w, h, d, n=9):
    """guanciale con gli angoli a punta; il centro è nell'origine, sdraiato"""
    def g(s):
        def f(u, v): x, z = (2 * v - 1, 2 * u - 1) if s > 0 else (2 * u - 1, 2 * v - 1); k = (np.maximum(1 - x ** 4, 0) * np.maximum(1 - z ** 4, 0)) ** .5; return np.c_[w / 2 * x * (1 - .07 * (1 - z * z)), s * h / 2 * k, d / 2 * z * (1 - .07 * (1 - x * x))]
        return griglia(f, n, n).orienta()
    return unisci([g(1), g(-1)])
def testa_gatto(R, larg=1.10, alt=.90, punta=1.52, n=10):
    """profilo di muso con le orecchie, centro nell'origine"""
    e = lambda a: (larg * math.cos(math.radians(a)), alt * math.sin(math.radians(a))); dx = [e(a) for a in np.linspace(-90, 26, n + 3)] + [(punta * math.cos(math.radians(50)) * .98, punta * math.sin(math.radians(50)) * .93)] + [e(66), e(80)]; sx = [(-x, y) for x, y in dx[::-1]]; P = dx + sx[:-1] + [dx[0]]; r = [0] * len(P); r[n + 3] = r[n + 8] = .17; r[n + 4] = r[n + 7] = .11; r[n + 2] = r[n + 9] = .10; return raccorda(P, r, 5)[:-1] * R
def zampa(R, h, bev=.004):
    """impronta in rilievo sdraiata nel piano xy, guarda +z"""
    P = [lastra(np.c_[.56 * R * np.cos(t) * (1 + .10 * np.cos(3 * t + math.pi / 2)), -.22 * R + .46 * R * np.sin(t) * (1 + .08 * np.cos(3 * t + math.pi / 2))], h, bev, retro=False) for t in [np.linspace(0, 2 * math.pi, 23)[:-1]]]
    for x, y, r, g in ((-.66, .28, .23, 24), (-.25, .66, .25, 8), (.25, .66, .25, -8), (.66, .28, .23, -24)): q = arco(1, 0, 360, 14)[:-1] * [r * .80 * R, r * 1.12 * R]; a = math.radians(g); q = q @ np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]]); P.append(lastra(q + [x * R, y * R], h, bev, retro=False))
    return unisci(P)
def luna(R, h, bev=.004, k=.42): a = arco(R, 52, 308, 26); b = arco(R * .80, 300, 60, 20, (R * k, 0)); return lastra(raccorda(np.r_[a, b, a[:1]], .0, 1)[:-1], h, bev, retro=False)
def stella5(R, r=None, tondo=.18): q = stella(R, R * .50 if r is None else r, 5); q = np.r_[q, q[:1]]; q = (q + np.roll(q, 1, 0)) / 2 if False else q; m = (q[0] + q[1]) / 2; q = np.r_[[m], q[1:-1], q[:1], [m]]; return raccorda(q, R * tondo, 3)[:-1]
def rilievo_stella(R, h=.006, n=5, r=None): return lastra(stella5(R, r) if n == 5 else stella(R, r or R * .4, n), h, min(h * .4, .003), retro=False)
def sdraia(m): return m.rot('x', -90)
def gamba(x, z, h, r0=.045, r1=.028, fuori=.05, col=(S0, S1)): return tubo([(x, h, z), (x + math.copysign(fuori, x), 0.012, z + math.copysign(fuori * .6, z))], [r0, r1], 10).col(*col).mat(LEGNO, .5, 1)
def piedino(x, z, h=.10, r=.036): return tornio([(0, 0), (r * .68, 0), (r, h)], 10, 40).col(S0, S1).mat(LEGNO, .4).tr(x, 0, z)
MURO = (np.array([[-9, -9, 0], [9, -9, 0], [9, 9, 0], [-9, 9, 0.]]), np.array([[0, 1, 2], [0, 2, 3]]))
def fine(m, d=.9, muro=False, mx=None):
    if mx: m.suddividi(mx)
    return ao(m, d, 48, suolo=not muro, passo=.0012, mxs=4, su=.004, extra=MURO if muro else None)
# ---- riposo -----------------------------------------------------------------------------------------------------------
def cuccia():
    """cuscinone da terra: trapuntato a spicchi, un bottone al centro, un guanciale appoggiato dietro"""
    m = tornio(raccorda([(0, 0), (.37, 0), (.455, .07), (.445, .20), (.30, .285), (0, .30)], [0, .05, .06, .09, .10, 0], 4), 64, 50); x, y, z = m.p.T; r = np.hypot(x, z); a = np.arctan2(x, z); so = ss(.10, .22, y)
    m.p[:, 1] -= so * (.030 * np.exp(-(np.abs(np.sin(a * 4)) / .13) ** 2) * ss(.02, .20, r) * ss(.47, .36, r) + .060 * np.exp(-(r / .075) ** 2)); P = [t1(m.liscia(), .5, .05).mat(STOFFA, .42)]
    for h, k in ((.052, .455), (.205, .440)): P.append(t1(anello(k, .0135, 48, 7).rot('x', 90).tr(0, h, 0), .80, 0).mat(LANA, .3))
    P.append(ottone(sfera(.034, 14, .016).tr(0, .247, 0))); P.append(cuscino(.36, .15, .30).col('#ffe9f2', '#ffffff').mat(STOFFA, .4).rot('x', -62).rot('y', 180).tr(.02, .40, -.30)); return fine(unisci(P))
def letto(w=1.5, d=2.):
    P = [legno(scatola(w, .24, d - .10, .10, 3).tr(0, .07, .03), 0, .7), scatola(w - .16, .06, d - .30, .02).tr(0, .015, .03).col('#ffd9a0').luce(.75)]
    te = lastra(testa_gatto(.60, 1.20, .78, 1.42), .16, .055, seg=3); te.tr(0, .56, -d / 2); P.append(stoffa(te, .48, .5)); P.append(t1(lastra(testa_gatto(.49, 1.22, .72, 1.40), .035, .025, retro=False, seg=2).tr(0, .56, -d / 2 + .155), .60).mat(STOFFA, .5))
    P.append(scatola(w - .10, .20, d - .22, .085, 3).tr(0, .27, .04).col(CR0, CR1).mat(STOFFA, .5))
    for s in (-1, 1): P.append(cuscino(.60, .20, .40).col('#f1e8ff', '#ffffff').mat(STOFFA, .4).rot('x', 20).rot('y', -s * 5).tr(s * .33, .53, -d / 2 + .39))
    P.append(t1(morbido(w - .03, .27, 1.24, .10, .035, .16), .5, .03).tr(0, .245, .325).mat(STOFFA, .5)); P.append(t1(scatola(w - .015, .065, .26, .03, 3), .74, .02).tr(0, .475, -.24).mat(STOFFA, .5))
    rng = np.random.default_rng(4)
    for x, z, r in ((-.45, .05, .055), (.10, .22, .075), (.48, .02, .05), (-.22, .50, .07), (.36, .56, .06), (-.52, .74, .05), (.06, .82, .055)): k = np.clip(1 - (2 * x / w) ** 2, 0, 1) ** .7 * np.clip(1 - (2 * (z - .325) / 1.24) ** 2, 0, 1) ** .7; P.append(sdraia(lastra(stella5(r), .008, .003, retro=False)).rot('y', rng.uniform(-30, 30)).tr(x, .512 + .035 * k, z).col('#fff1c9'))
    P.append(legno(lastra(np.r_[[(-w / 2, 0), (w / 2, 0)], raccorda([(w / 2, .28), (w / 2, .40), (0, .47), (-w / 2, .40), (-w / 2, .28)], .09, 4)], .09, .035, seg=2).tr(0, .07, d / 2 - .10), 0, .7)); 
    for x in (-w / 2 + .14, w / 2 - .14): P += [piedino(x, d / 2 - .16, .09, .05), piedino(x, -d / 2 + .16, .09, .05)]
    return fine(unisci(P), 1.2)
def amaca():
    P = []; q = curva([(-.99, 1.16, 0), (-.93, .72, 0), (-.62, .22, 0), (0, .085, 0), (.62, .22, 0), (.93, .72, 0), (.99, 1.16, 0)], 5); P.append(legno(tubo(q, .046, 10), 1, .5)); 
    for s in (-1, 1): P.append(legno(tubo(curva([(s * .50, .16, 0), (s * .53, .10, .26), (s * .55, .035, .46)], 4), [.042, .036], 8), 1, .5)); P.append(legno(tubo(curva([(s * .50, .16, 0), (s * .53, .10, -.26), (s * .55, .035, -.46)], 4), [.042, .036], 8), 1, .5)); P.append(ottone(sfera(.058, 12).tr(s * .99, 1.18, 0)))
    y = lambda x: .50 + .46 * (np.abs(x) / .80) ** 2.1
    def f(u, v): x = (u * 2 - 1) * .80; z = (v * 2 - 1); l = .38 - .10 * (np.abs(x) / .8) ** 3; return np.c_[x, y(x) + .16 * z ** 2 * (1 - .5 * (np.abs(x) / .8) ** 2), z * l]
    t = griglia(f, 30, 10); t.t = t.t[:, ::-1] if (np.cross(t.p[t.t[40, 1]] - t.p[t.t[40, 0]], t.p[t.t[40, 2]] - t.p[t.t[40, 0]])[1] < 0) else t.t; t.n = np.where(t.n[:, 1:2] < 0, -t.n, t.n); r = np.abs(((t.p[:, 0] / .80 * 4.5) % 1) - .5) ; t = dipingi(t1(t, .5, .0), lambda p: np.abs(((p[:, 0] / .80 * 3.5 + 10.25) % 1) - .5) - .13, lambda m: t1(m, .80, 0)); t.mat(STOFFA, .4); P.append(t.doppia())
    for s in (-1, 1):
        P.append(legno(tubo([(s * .80, .955, -.30), (s * .80, .955, .30)], .020, 7), 1, .4, S0, S1))
        for k in range(5): P.append(tubo(curva([(s * .985, 1.10, 0), (s * .90, 1.02, (k - 2) * .06), (s * .80, .965, (k - 2) * .125)], 3), .0085, 4, False).col('#f6e8d2'))
        for k in range(7): x = s * (.74 - .21 * k) if False else 0
    for k in range(17):
        x = -.72 + k * .09; l = .38 - .10 * (abs(x) / .8) ** 3
        for s in (-1, 1): yy = float(y(np.array(x))) + .16 * (1 - .5 * (abs(x) / .8) ** 2); P.append(tubo([(x, yy, s * l), (x, yy - .055, s * (l + .018)), (x + .004, yy - .11, s * (l + .014))], [.010, .016], 4).col(CR1))
    P.append(cuscino(.34, .13, .46).col('#fff0d8', '#fffaf0').mat(STOFFA, .4).rot('z', 38).tr(-.56, .82, 0)); return fine(unisci(P), 1.2)
def divano(w=1.96, d=.92, n=2):
    P = [stoffa(scatola(w - .08, .22, d - .06, .08, 3).tr(0, .085, 0), .42)]; sw = (w - .52) / n
    for i in range(n): x = -w / 2 + .26 + sw * (i + .5); P.append(stoffa(morbido(sw - .012, .21, .66, .08, .05), .57).tr(x, .265, .115)); P.append(stoffa(morbido(sw - .03, .42, .20, .085, .05), .54).rot('x', -13).tr(x, .43, -.215))
    P.append(stoffa(scatola(w - .02, .66, .27, .13, 4).tr(0, .20, -d / 2 + .14), .47))
    for s in (-1, 1): P.append(stoffa(morbido(.29, .47, d - .02, .14, .03), .5).tr(s * (w / 2 - .145), .12, 0)); P.append(orecchia(.33, .30, .15).rot('z', -s * 14).tr(s * (w / 2 - .30), .80, -d / 2 + .15)); P += [piedino(s * (w / 2 - .14), d / 2 - .14, .13, .042), piedino(s * (w / 2 - .14), -d / 2 + .14, .13, .042)]
    st = stella_gonfia(.20, .065, 50); st.luce(0).lucido(0).mat(STOFFA, .4); P.append(st.rot('x', -24).rot('y', 24).tr(-w / 2 + .46, .49, .03)); P.append(cuscino(.36, .13, .36).rot('x', 68).rot('y', -20).tr(w / 2 - .46, .66, .02)); t1(P[-1], .80, .03).mat(STOFFA, .4); return fine(unisci(P), 1.)
def poltrona():
    H = lambda t: .37 + .19 * ss(.20, .42, t) + .27 * ss(.48, .85, t)
    def f(p):
        r = np.hypot(p[:, 0], p[:, 2] * 1.02); t = np.abs(np.arctan2(p[:, 0], p[:, 2])) / math.pi; g = smax(np.abs(r - .395) - .075, p[:, 1] - H(t), .11); g = smax(g, .10 - p[:, 1], .05); s = smax(smax(r - .43, p[:, 1] - .355, .07), .10 - p[:, 1], .06); return smin(g, s, .03)
    m = scolpisci(f, (-.52, .05, -.52), (.52, .92, .52), .021).semplifica(.26, .012, .4); P = [stoffa(m, .48)]
    P.append(stoffa(tornio(raccorda([(0, .33), (.315, .33), (.335, .40), (.27, .475), (0, .50)], [0, .04, .06, .16, 0], 4), 30, 60), .60)); 
    for s in (-1, 1): P.append(orecchia(.30, .28, .13).rot('x', -6).rot('z', -s * 17).tr(s * .215, .775, -.335))
    for a in (45, 135, 225, 315): P.append(piedino(.30 * math.cos(math.radians(a)), .30 * math.sin(math.radians(a)), .13, .042))
    P.append(cuscino(.34, .12, .30).rot('x', 66).tr(0, .63, -.20)); t1(P[-1], .84, .03).mat(STOFFA, .4); return fine(unisci(P), .9)
def pouf():
    m = sfera(1, 64, an=17); a = np.arctan2(m.p[:, 0], m.p[:, 2]); r = np.hypot(m.p[:, 0], m.p[:, 2]); k = np.abs(np.cos(a * 4)); s = 1 - .075 * np.exp(-((1 - k) / .035)) * ss(.15, .6, r); m.p = m.p * np.c_[s, np.ones(len(s)), s] * [.262, .19, .262]; m.p[:, 1] = np.maximum(m.p[:, 1], -.165) + .165; m.liscia(75); y = m.p[:, 1]; P = [t1(m, .5, .05).mat(STOFFA, .4)]
    P[0].c *= 1 - .16 * np.exp(-((1 - np.abs(np.cos(np.arctan2(P[0].p[:, 0], P[0].p[:, 2]) * 4))) / .02))[:, None] * ss(.05, .14, np.hypot(P[0].p[:, 0], P[0].p[:, 2]))[:, None]
    for x, z, q in ((0, .035, .072), (-.082, -.030, .034), (-.030, -.078, .036), (.030, -.078, .036), (.082, -.030, .034)): P.append(t1(sfera(q, 12, .022).tr(x, .345 - 1.0 * (x * x + z * z), z), .80, .02).mat(STOFFA, .4))
    return fine(unisci(P), .6)
def tiragraffi():
    """appendiabiti a piantana: legno tornito, ganci d'ottone, un cappello, una sciarpa e una borsa"""
    P = [legno(tornio(raccorda([(0, 0), (.30, 0), (.30, .035), (.10, .075), (.034, .12)], [0, .012, .015, .05, 0], 3), 32, 50), 1), legno(tornio(raccorda([(.030, .10), (.030, .34), (.048, .38), (.026, .43), (.024, 1.02), (.044, 1.07), (.028, 1.13), (.028, 1.60), (.050, 1.64), (.030, 1.70), (0, 1.715)], [0, .02, .02, .02, .05, .02, .02, .02, .02, .02, 0], 3), 16, 50), 1)]
    for i in range(6): a = math.radians(30 + 60 * i); d = np.array([math.sin(a), 0, math.cos(a)]); y0 = 1.50 if i % 2 else 1.36; P.append(ottone(tubo(curva([d * .02 + [0, y0, 0], d * .12 + [0, y0 - .035, 0], d * .19 + [0, y0 + .02, 0], d * .185 + [0, y0 + .085, 0]], 5), .0125, 8))); P.append(ottone(sfera(.021, 10).tr(*(d * .185 + [0, y0 + .095, 0]))))
    d = np.array([math.sin(math.radians(30)), 0, math.cos(math.radians(30))]); c = tornio(raccorda([(0, .165), (.10, .165), (.112, .03), (.215, .012), (.215, -.004), (.10, .006), (0, .012)], [0, .035, .02, .006, .006, .01, 0], 3), 28, 50); P.append(stoffa(c, .44).rot('x', -14).rot('y', 30).tr(*(d * .17 + [0, 1.475, 0]))); P.append(t1(anello(.113, .012, 28, 6).rot('x', 90).tr(0, .045, 0), .82, 0).mat(STOFFA, .3).rot('x', -14).rot('y', 30).tr(*(d * .17 + [0, 1.475, 0])))
    e = np.array([math.sin(math.radians(270)), 0, 0.])  # sciarpa a righe sul gancio di sinistra
    for lato, L in ((-1, .74), (1, .60)):
        def f(u, v, lato=lato, L=L): y = 1.560 - v * L; w = .105 + .012 * v; fuori = .185 + .040 * lato * ss(0, .10, v) + .014 * np.sin(v * 7 + lato); return np.c_[-(fuori + .020 * np.sin(u * 2 * math.pi) * (.3 + .7 * v)), y + .020 * (1 - ss(0, .08, v)) - .02, (u - .5) * w]
        m = griglia(f, 10, 30).orienta(); v = (1.54 - m.p[:, 1]) / L; t1(m, .5, 0); m.c[:] = np.where(np.sin(v * 44) > .55, .86, .5)[:, None]; P.append(m.mat(LANA, .28).doppia())
    b = np.array([math.sin(math.radians(150)), 0, math.cos(math.radians(150))]); P.append(tubo(curva([b * .19 + [-.02, 1.52, -.01], b * .21 + [-.09, 1.24, -.02], b * .21 + [-.12, 1.00, -.02]], 5), .008, 6).col('#7a4a2c', '#a56a40').mat(STOFFA, .2)); P.append(tubo(curva([b * .19 + [.02, 1.52, .01], b * .21 + [.09, 1.24, .02], b * .21 + [.12, 1.00, .02]], 5), .008, 6).col('#7a4a2c', '#a56a40').mat(STOFFA, .2))
    P.append(scatola(.27, .22, .10, .04, 3).col('#8a5533', '#b87848').mat(STOFFA, .3).tr(*(b * .235 + [0, .80, 0]))); P.append(scatola(.275, .12, .108, .035, 3).col('#a56a40', '#cf8f5a').mat(STOFFA, .3).tr(*(b * .235 + [0, .905, 0]))); P.append(ottone(scatola(.05, .035, .012, .008, 2).tr(*(b * .235 + [0, .905, -.058])))); return fine(unisci(P), 1.)
def coperta():
    P = []
    for i, (w, d, g) in enumerate(((.46, .38, 0), (.455, .37, 2), (.45, .365, -2))): P.append(t1(scatola(w, .066, d, .031, 4), .5 + .05 * i, .06).rot('y', g).tr(0, .062 * i, 0).mat(STOFFA, .3))
    P.append(t1(scatola(.455, .13, .075, .036, 4), .52, .05).tr(0, .056, .155).mat(STOFFA, .3))
    for x, z, r in ((-.13, -.07, .034), (.03, .05, .045), (.14, -.09, .028), (-.05, -.14, .022), (.17, .06, .022), (-.17, .06, .024)): P.append(sdraia(lastra(stella(r, r * .38, 4), .006, .002, retro=False)).rot('y', x * 200).tr(x, .189, z).col('#fff3c4'))
    for k in range(15): P.append(tubo([(-.21 + k * .03, .012 + .062 * 2 * 0, .185), (-.212 + k * .03, .008, .225)], [.007, .010], 4).col(CR1))
    return fine(unisci(P), .4)
# ---- tavoli -----------------------------------------------------------------------------------------------------------
def tavolo():
    P = [legno(sdraia(lastra(rett(1.5, .98, .24, 6), .065, .024, seg=2)).tr(0, .67, 0), 0, .8), legno(sdraia(lastra(rett(1.24, .72, .16, 4), .07, .01)).tr(0, .605, 0), 0, .8, S0, S1)] + [gamba(x, z, .64, .055, .036, .055, (W0, W1)) for x in (-.54, .54) for z in (-.29, .29)]
    q = raccorda([(-.763, .50), (-.763, .742), (.763, .742), (.763, .50)], .028, 4); q = np.r_[[q[0]], q[1:-1], [q[-1]]]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; L /= L[-1]; uu = np.unique(np.r_[L, np.linspace(0, 1, 24)]); V = np.linspace(-.19, .19, 3); X = np.interp(uu, L, q[:, 0]); Y = np.interp(uu, L, q[:, 1]) + .0015; nu, nv = len(uu), len(V); p = np.stack([np.repeat(X, nv), np.repeat(Y, nv), np.tile(V, nu)], 1); g = np.arange(nu * nv).reshape(nu, nv); a, b, c, d = g[:-1, :-1].ravel(), g[1:, :-1].ravel(), g[1:, 1:].ravel(), g[:-1, 1:].ravel(); m = M(p, np.r_[np.c_[a, c, b], np.c_[a, d, c]]); m.liscia(50); P.append(t1(m, .5, 0).mat(STOFFA, .4).doppia())
    for s in (-1, 1): e = P[-1] if False else None; P.append(t1(scatola(1.522, .004, .022, .001).tr(0, .7425, s * .168), .82, 0).mat(STOFFA, .4)); P += [tubo([(s * .766, .505, -.18 + k * .03), (s * .770, .462, -.18 + k * .03)], [.006, .010], 4).col(CR1) for k in range(13)]
    for x, r in ((-.52, .045), (-.26, .06), (0, .075), (.26, .06), (.52, .045)): P.append(sdraia(lastra(stella5(r), .005, .002, retro=False)).tr(x, .744, 0).col('#fff3cf'))
    return fine(unisci(P), 1.)
def tavolino():
    P = [t1(sdraia(lastra(rett(1., .5, .245, 8), .045, .018, seg=2)).tr(0, .355, 0), .5, .0).mat(PIENO).lucido(.45), legno(sdraia(lastra(rett(.94, .44, .215, 6), .05, .008)).tr(0, .31, 0), 0, .6), t1(sdraia(zampa(.105, .006)).tr(.27, .399, .01), .80, 0).mat(PIENO).lucido(.3)] + [gamba(x, z, .33, .036, .024, .05, (W0, W1)) for x in (-.32, .32) for z in (-.12, .12)]
    P.append(legno(sdraia(lastra(rett(.72, .26, .12, 4), .022, .006)).tr(0, .125, 0), 0, .6)); return fine(unisci(P), .7)
def sedia():
    P = [legno(sdraia(lastra(rett(.46, .44, .13, 5), .045, .016)).tr(0, .395, .01), 0, .6), stoffa(morbido(.39, .07, .37, .03, .022, .11), .54).tr(0, .435, .015)] + [gamba(x, z, .40, .030, .022, .028, (W0, W1)) for x in (-.165, .165) for z in (-.15, .16)]
    for s in (-1, 1): P.append(legno(tubo([(s * .155, .40, -.18), (s * .150, .66, -.215), (s * .135, .74, -.225)], .021, 8), 1, .5))
    t = lastra(testa_gatto(.185, 1.12, .80, 1.45), .038, .013, buchi=[np.array(luna_poli(.062))[::-1]], seg=2); P.append(legno(t.rot('x', -8).tr(0, .735, -.250), 0, .5)); return fine(unisci(P), .7)
def luna_poli(R, k=.42): a = arco(R, 52, 308, 18); b = arco(R * .80, 300, 60, 14, (R * k, 0)); return np.r_[a, b]
def cassetti(w, h, z, n, y0, x=0, v=.5):
    P = []; k = h / n
    for i in range(n): P.append(t1(scatola(w, k - .018, .03, .012, 2).tr(x, y0 + i * k + .009, z), v, .02).mat(LEGNO, .5)); P.append(ottone(sfera(.019, 10).tr(x, y0 + (i + .5) * k, z + .035)))
    return P
def scrivania():
    P = [legno(sdraia(lastra(rett(1.5, .5, .09, 5), .05, .018, seg=2)).tr(0, .71, 0), 0, .8), legno(scatola(.44, .62, .42, .035, 2).tr(-.49, .09, -.01), 1, .6)] + cassetti(.37, .56, .205, 3, .125, -.49) + [gamba(.63, z, .72, .036, .026, .02, (W0, W1)) for z in (-.16, .16)] + [piedino(x, z, .10, .034) for x in (-.66, -.32) for z in (-.15, .15)]
    P.append(legno(scatola(.80, .12, .025, .01).tr(.16, .59, -.19), 0, .6)); P.append(t1(scatola(.60, .085, .03, .012, 2).tr(.16, .622, .205), .5, .01).mat(LEGNO, .5)); P.append(ottone(tubo([(.08, .665, .235), (.24, .665, .235)], .008, 6))); return fine(unisci(P), .8)
def bancone():
    P = [scatola(1.44, .09, .40, .01).tr(0, 0, -.02).col(S0, S1).mat(LEGNO, .5), scatola(1.49, .80, .46, .02).tr(0, .08, -.01).col(CR0, CR1).mat(LEGNO, .7)]
    for i in range(3): x = (i - 1) * .485; P.append(t1(scatola(.455, .52, .03, .014, 2).tr(x, .115, .222), .5, .02).mat(LEGNO, .5)); P.append(t1(scatola(.35, .41, .014, .007, 1).tr(x, .17, .243), .58, .02).mat(LEGNO, .5)); P.append(ottone(sfera(.018, 10).tr(x + (.18 if i < 1 else -.18), .56, .262))); P.append(t1(scatola(.455, .165, .03, .014, 2).tr(x, .655, .222), .5, .01).mat(LEGNO, .5)); P.append(ottone(tubo([(x - .06, .74, .255), (x + .06, .74, .255)], .009, 6)))
    b = arco(1, 0, 360, 26)[:-1] * [.215, .145] + [-.42, 0]; P.append(sdraia(lastra(rett(1.54, .52, .07, 5), .06, .018, buchi=[b[::-1]], seg=2)).tr(0, .885, .005).col('#d9cff0', '#efe9fb').mat(ROCCIA, 1.4).lucido(.35)); v = tornio([(.0, -.11), (.80, -.10), (1, -.02), (1.0, .062)], 26, 50); v.t = v.t[:, ::-1]; v.n = -v.n; P.append(v.sc(.216, 1, .146).tr(-.42, .885, .005).col('#a99bd6', '#d8cef2').mat(PIENO).lucido(.5))
    P.append(ottone(tubo(curva([(-.42, .94, -.19), (-.42, 1.10, -.19), (-.42, 1.17, -.13), (-.42, 1.14, -.055), (-.42, 1.10, -.045)], 4), .017, 8))); P.append(ottone(tornio([(.034, .943), (.03, .965), (.018, .975)], 12, 40).tr(-.42, 0, -.19)))
    P.append(scatola(1.5, .10, .025, .01).tr(0, .94, -.235).col('#d9cff0', '#efe9fb').mat(ROCCIA, 1.4)); return fine(unisci(P), .8)
def zuppa():
    P = [t1(tornio(raccorda([(0, .015), (.165, .015), (.195, .06), (.20, .215), (.208, .225), (.196, .235), (.186, .22), (.186, .19)], [0, .03, .06, .01, .008, .008, .005, 0], 3), 30, 40), .5, .05).mat(METALLO, .5).lucido(.55), sdraia(lastra(arco(.187, 0, 360, 28)[:-1], .004, 0)).tr(0, .185, 0).col('#ffb04f')]
    for x, z, c in ((-.06, .05, '#ff7a4d'), (.07, .02, '#8fd873'), (.0, -.08, '#ffd36b'), (-.09, -.05, '#8fd873'), (.09, -.07, '#ff7a4d'), (.05, .10, '#ffe7b0')): P.append(sfera(.024, 9, .016).tr(x, .190, z).col(c))
    for s in (-1, 1): P.append(t1(tubo(curva([(s * .195, .165, -.05), (s * .245, .175, -.04), (s * .25, .175, .04), (s * .195, .165, .05)], 4), .014, 7), .36, 0).mat(METALLO).lucido(.4))
    P.append(legno(tubo([(.05, .19, .0), (.15, .30, -.06), (.22, .40, -.10)], .013, 7), 1, .3)); P.append(sdraia(lastra(arco(.17, 0, 360, 20)[:-1], .018, .006)).tr(0, 0, 0).col(S0, S1).mat(LEGNO, .4)); return fine(unisci(P), .5)
# ---- contenitori ---------------------------------------------------------------------------------------------------------
LIB = ['#7d6be0', '#f2a65a', '#5fc7c9', '#e97fb0', '#f6d06f', '#8fb7f5', '#c98bf0', '#7fcf9a', '#fff1dc', '#5b5aa8']
def libri(x0, x1, y, z, seme, h=.27, prof=.20):
    rng = np.random.default_rng(seme); P = []; x = x0
    while x < x1 - .03:
        w = rng.uniform(.026, .052); hh = h * rng.uniform(.66, .98); 
        if x + w > x1: break
        b = scatola(w - .003, hh, prof * rng.uniform(.82, 1.), .006).col(LIB[rng.integers(len(LIB))]).mat(CARTA, .3); c = scatola(w * 1.02, hh * .07, prof * .5, .002).tr(0, hh * rng.uniform(.62, .80), prof * .22).col('#ffe7b8'); P.append((b + c).tr(x + w / 2, y, z)); x += w
    if P and rng.random() < .8: P[-1].rot('z', -13, (x - .02, y, 0)) if x < x1 - .09 else 0
    return P
def libreria():
    H = 1.88; P = [legno(scatola(.045, H - .03, .36, .015).tr(s * .475, .015, 0), 1, .7) for s in (-1, 1)] + [legno(sdraia(lastra(rett(1., .40, .06, 4), .045, .016)).tr(0, H - .03, 0), 0, .7), t1(scatola(.92, H - .12, .02, .004).tr(0, .08, -.165), .5, .03).mat(LEGNO, .7)]; Y = [.09, .46, .82, 1.16, 1.50]
    for y in Y: P.append(legno(scatola(.92, .032, .33, .008).tr(0, y - .032, 0), 0, .7))
    P.append(legno(scatola(.92, .06, .03, .008).tr(0, .0, .15), 0, .7)); P += libri(-.445, .02, Y[0], -.02, 1) + libri(.20, .445, Y[0], -.02, 2) + libri(-.445, -.12, Y[1], -.02, 3) + libri(.14, .445, Y[1], -.02, 4) + libri(-.20, .445, Y[2], -.02, 5) + libri(-.445, .06, Y[3], -.02, 6, .25)
    g = sfera(.085, 18).tr(0, .115, 0); g.c = misto('#6b8df0', '#9fe6f5', .5 + .5 * np.sin(g.p[:, 1] * 60 + np.sin(g.p[:, 0] * 30))); P += [(g + anello(.115, .008, 24, 5).rot('x', 72).tr(0, .115, 0).col('#ffd58a') + tornio([(.05, 0), (.045, .012), (.012, .03)], 12).col(S0)).tr(.02, Y[1], .02), Pi.cristallo(.17, .042, 6, 3, (0, 6)).tr(.10, Y[0], .02), Pi.cristallo(.11, .032, 6, 5, (0, -14)).tr(.155, Y[0], .04), vaso_piccolo().tr(-.33, Y[2], .0), stella_gonfia(.075, .03, 40).luce(.25).lucido(0).tr(.18, Y[3], .02), scatola(.20, .09, .15, .01).tr(.34, Y[3], 0).col('#c79c7e', '#e6c3a4').mat(CARTA, .3), tornio(raccorda([(.0, 0), (.05, 0), (.055, .09), (.035, .10), (.038, .12), (0, .12)], .01, 2), 14).tr(-.36, Y[4], .02).col('#bfeef5').lucido(.5), sfera(.034, 10).tr(-.36, Y[4] + .05, .02).col('#8df6ff').luce(.6)]
    P += libri(-.25, .10, Y[4], -.02, 8, .24) + [tornio(raccorda([(0, 0), (.055, 0), (.07, .05), (.03, .13), (.04, .16), (.03, .16)], .02, 3), 16).tr(.28, Y[4], .02).col('#f3a0c4', '#ffd7e6').mat(INTONACO, .3)]; return fine(unisci(P), .7)
def vaso_piccolo(c='#fff4e4'):
    P = [tornio(raccorda([(0, 0), (.045, 0), (.060, .075), (.050, .075), (.047, .062), (0, .062)], [0, .012, .006, .004, .004, 0], 2), 16).col(c).mat(INTONACO, .3)]
    for k in range(9): P.append(Pi.fogliolina(.10 - .004 * k, .045, 38 + 6 * k, k * 137.5, '#4aa882', '#a6efc0').doppia().tr(0, .062, 0))
    return unisci(P)
def baule():
    a = np.r_[[(-.23, .28)], [(-.23, .30)], np.c_[-.23 * np.cos(np.linspace(0, math.pi, 13)), .33 + .20 * np.sin(np.linspace(0, math.pi, 13))], [(.23, .30)], [(.23, .28)]]; c = lastra(a[::-1], .90, .02, seg=2).rot('y', 90).tr(-.45, 0, 0); P = [t1(scatola(.90, .285, .455, .02, 1), .47, .04).mat(LEGNO, .5), t1(c, .53, .03).mat(LEGNO, .5)]
    for x in (-.42, 0, .42): q = np.c_[-.243 * np.cos(np.linspace(0, math.pi, 15)), .33 + .213 * np.sin(np.linspace(0, math.pi, 15))]; q = np.r_[[(-.243, .0)], q, [(.243, .0)]]; b = lastra(np.r_[q, (q * [.93, .97] - [0, .008])[::-1]][::-1], .075, .010).rot('y', 90).tr(x - .0375, 0, 0); P.append(legno(b, 0, .5, S0, S1))
    P.append(legno(scatola(.93, .035, .475, .010).tr(0, .268, 0), 0, .5, S0, S1)); P.append(ottone(lastra(testa_gatto(.062), .02, .006)).tr(0, .275, .238)); P.append(lastra(arco(.013, 0, 360, 10)[:-1], .004, 0).tr(0, .275, .2585).col('#5b3a2c'))
    for s in (-1, 1): P.append(ottone(tubo(curva([(s * .455, .20, -.07), (s * .485, .155, -.04), (s * .485, .155, .04), (s * .455, .20, .07)], 4), .010, 6)))
    return fine(unisci(P), .6)
def armadio():
    P = [legno(scatola(1., .10, .46, .03, 1), 0, .6, S0, S1), legno(scatola(.98, 1.52, .44, .05, 2).tr(0, .09, 0), 1, .8), legno(sdraia(lastra(rett(1.04, .50, .09, 5), .06, .022, seg=2)).tr(0, 1.59, 0), 0, .7)]
    for s in (-1, 1):
        d = lastra(rett(.445, 1.40, .07, 4, (0, .70)), .04, .014, seg=2).tr(s * .232, .15, .205); P.append(t1(d, .5, .03).mat(LEGNO, .7, 1)); P.append(t1(lastra(rett(.33, .62, .07, 4, (0, .48)), .014, .008, retro=False).tr(s * .232, .13, .243), .58, .02).mat(LEGNO, .7, 1)); P.append(t1(lastra(arco(.125, 0, 360, 24)[:-1], .014, .006, retro=False).tr(s * .232, 1.22, .243), .58, 0).mat(LEGNO, .7)); 
        P.append(ottone(sfera(.026, 12).tr(s * .045, .85, .272))); P.append((luna(.075, .010) if s < 0 else lastra(stella5(.080), .010, .003, retro=False)).tr(s * .232 + (.012 if s < 0 else 0), 1.22, .255).col('#ffe7a8')); P.append(orecchia(.40, .34, .20, .5, strato=LEGNO).rot('z', -s * 12).tr(s * .285, 1.635, .02)); P += [piedino(s * .42, z, .05, .04) for z in (-.16, .16)]
    return fine(unisci(P), .8)
def specchio():
    q = np.linspace(0, 2 * math.pi, 49)[:-1]; el = lambda a, b: np.c_[a * np.cos(q), b * np.sin(q)]; P = [t1(lastra(el(.250, .52), .055, .024, seg=3).tr(0, .97, -.035), .5, .04).mat(PIENO).lucido(.35)]
    v = lastra(el(.188, .455), .008, .004, retro=False).tr(0, .97, .018).suddividi(.10); v.col(lambda p, n: misto('#8fb9ea', '#f2fbff', .5 + .5 * np.sin(p[:, 0] * 8 + p[:, 1] * 5 - .6))); P += [v.mat(PIENO).lucido(.75).luce(.30), ottone(tubo(np.c_[el(.194, .461) + [0, .97], 0 * q + .024], .014, 7, chiuso=True)), ottone(lastra(stella5(.045), .016, .005, retro=False).tr(0, 1.452, .018))]
    for s in (-1, 1): P.append(orecchia(.24, .22, .10, .5, strato=LEGNO).rot('z', -s * 24).tr(s * .150, 1.375, -.008)); P.append(legno(tubo(curva([(s * .14, .62, -.02), (s * .17, .24, .03), (s * .21, .02, .19)], 4), [.027, .021], 8), 1, .4)); P.append(legno(tubo(curva([(s * .11, .66, -.03), (s * .14, .28, -.12), (s * .17, .02, -.21)], 4), [.024, .02], 8), 1, .4))
    P.append(legno(tubo([(-.17, .20, .035), (.17, .20, .035)], .016, 7), 1, .4)); return fine(unisci(P), .7)
def mensola():
    P = [legno(scatola(1., .04, .26, .014, 2).tr(0, -.06, .13), 0, .6)]
    for s in (-1, 1): b = lastra(raccorda([(0, 0), (.20, 0), (.17, -.05), (.05, -.16), (0, -.19), (0, 0)], [0, .02, .03, .04, .01, 0], 3)[:-1], .03, .008).rot('y', -90).tr(s * .34 + .015, -.06, 0); P.append(legno(b, 0, .4, S0, S1))
    P += [m.tr(0, 0, .12) for m in libri(-.45, -.18, -.02, 0, 11, .21, .16)]; P.append(vaso_piccolo().tr(.02, -.02, .13)); t1(P[-1], .62, .06) if False else None; P.append(t1(tornio(raccorda([(0, 0), (.055, 0), (.065, .09), (.05, .10), (.05, .12), (0, .12)], .012, 2), 16), .5, .03).tr(.20, -.02, .13).mat(INTONACO, .3).lucido(.4)); P.append(stella_gonfia(.075, .03, 40).luce(.3).lucido(0).tr(.37, -.03, .13)); return fine(unisci(P), .5, True)
# ---- tappeti -------------------------------------------------------------------------------------------------------------
def tappeto():
    P = []; R = [(.99, .5), (.86, .84), (.80, .5), (.52, .84), (.48, .58)]
    for i, (r, v) in enumerate(R): h = .016 + .0016 * i; P.append(t1(tornio(raccorda([(r, .0), (r, h * .7), (r - .015, h), (0 if i == len(R) - 1 else R[i + 1][0] - .03, h)], [0, .006, .006, 0], 2), 60, 40), v, 0).mat(LANA, .5))
    P.append(t1(sdraia(lastra(testa_gatto(.27), .006, .002, retro=False)).tr(0, .021, .03), .88, 0).mat(LANA, .5)); 
    for s in (-1, 1): P.append(t1(sdraia(lastra(np.c_[.030 * np.cos(np.linspace(0, 2 * math.pi, 15)[:-1]), .046 * np.sin(np.linspace(0, 2 * math.pi, 15)[:-1])], .003, .001, retro=False)).tr(s * .105, .0268, .0), .24, 0))
    P.append(sdraia(lastra(np.array([(-.026, .014), (0, -.018), (.026, .014)])[::1], .003, .001, retro=False)).tr(0, .0268, .075).col('#ff8fb0'))
    for k in range(10): a = 2 * math.pi * k / 10; P.append(t1(sdraia(rilievo_stella(.075, .005) if k % 2 else zampa(.070, .005, .002)).rot('y', math.degrees(a)).tr(.665 * math.sin(a), .0205, .665 * math.cos(a)), .88, 0).mat(LANA, .4)); P[-1].rot('y', 0)
    m = unisci(P); m.a[:] = 1; return m
def tappetoL():
    P = [t1(sdraia(lastra(rett(1.86, 1., .06, 3), .017, .006)), .5, 0).mat(LANA, .5), t1(sdraia(lastra(rett(1.70, .86, .04, 3), .0185, .004)), .84, 0).mat(LANA, .5), t1(sdraia(lastra(rett(1.62, .78, .03, 3), .020, .004)), .5, 0).mat(LANA, .5)]
    for s in (-1, 1):
        P.append(t1(scatola(.05, .0215, .76, .002).tr(s * .56, 0, 0), .84, 0).mat(LANA, .5)); P.append(t1(scatola(.025, .0215, .76, .002).tr(s * .64, 0, 0), .84, 0).mat(LANA, .5))
        for k in range(24): z = -.46 + k * .04; P.append(tubo([(s * .925, .010, z), (s * .965, .010, z + .004), (s * .995, .006, z - .003)], [.008, .013], 4).col(CR1))
    for x, r in ((-.36, .10), (0, .17), (.36, .10)): P.append(t1(sdraia(lastra(stella5(r), .0065, .002, retro=False)).tr(x, .019, 0), .88, 0).mat(LANA, .4))
    P.append(t1(sdraia(luna(.085, .003, .001)).tr(.01, .0255, 0), .5, 0).mat(LANA, .4)); m = unisci(P); m.a[:] = 1; return m
def tappetoS():
    P = []
    for i, (R, v) in enumerate(((.80, .5), (.70, .86), (.64, .5), (.40, .86), (.34, .62))): P.append(t1(sdraia(lastra(stella5(R, R * .56, .20), .016 + .0016 * i, .005, seg=2)), v, 0).mat(LANA, .5))
    P.append(t1(sdraia(zampa(.13, .004, .002)).tr(0, .0225, .01), .90, 0).mat(LANA, .4)); m = unisci(P).tr(0, 0, .04); m.a[:] = 1; return m
def zerbino():
    P = [sdraia(lastra(rett(1.05, .58, .10, 4), .022, .008)).col('#8a6652', '#b58a6e').mat(LANA, .4), sdraia(lastra(rett(.93, .46, .07, 4), .024, .004)).col('#d9b48e', '#e9c9a4').mat(LANA, .4)]
    for x in (-.22, 0, .22): P.append(sdraia(zampa(.085, .005, .002)).rot('y', x * 60).tr(x, .023, .0).col('#7a55d8').mat(LANA, .4))
    m = unisci(P); m.a[:] = 1; return m
# ---- luci ----------------------------------------------------------------------------------------------------------------
def lampada():
    P = [legno(tornio(raccorda([(0, 0), (.17, 0), (.18, .025), (.05, .055), (.022, .09)], [0, .01, .015, .03, 0], 3), 24, 40), 0, .4, S0, S1), legno(tubo([(0, .07, 0), (0, 1.30, 0)], [.020, .016], 10), 1, .5), ottone(tornio([(.018, .60), (.028, .62), (.028, .64), (.018, .66)], 12, 30))]
    sh = tornio([(.235, 1.18), (.150, 1.50), (.140, 1.505)], 30, 40); t1(sh, .66, .06).luce(lambda p: .74 - .22 * ss(1.18, 1.5, p[:, 1])).mat(STOFFA, .4); q = sh.copia(); q.t = q.t[:, ::-1]; q.n = -q.n; q.col('#ffe9b8').tinta(0).luce(1.); P += [sh, q, ottone(anello(.236, .009, 30, 6).rot('x', 90).tr(0, 1.182, 0)), ottone(anello(.146, .008, 24, 6).rot('x', 90).tr(0, 1.503, 0)), sfera(.052, 12).tr(0, 1.29, 0).col('#fff3cf').luce(1.)]
    for s in (-1, 1): o = orecchia(.145, .15, .07, .64, '#fff0d8').rot('z', -s * 16).tr(s * .095, 1.475, 0); P.append(o.luce(.45))
    P += [tubo([(.13, 1.20, .10), (.13, 1.04, .10)], .004, 4).col('#ffe3a6'), ottone(lastra(stella5(.030), .010, .003).tr(.13, 1.02, .095))]; return fine(unisci(P), .7)
def lanterna_t():
    P = [ottone(tornio(raccorda([(0, 0), (.105, 0), (.115, .02), (.10, .045), (.085, .05)], [0, .008, .012, .01, 0], 2), 20, 30)), tornio(raccorda([(.078, .05), (.098, .08), (.098, .17), (.078, .20)], .03, 3), 20, 60).col('#ffcf7d', '#fff0c2').luce(.95), t1(tornio(raccorda([(.112, .195), (.115, .21), (.06, .26), (.03, .275), (0, .28)], [0, .01, .02, .01, 0], 2), 20, 40), .5, .04).mat(METALLO, .4).lucido(.5)]
    for k in range(4): a = k * math.pi / 2 + .785; P.append(ottone(tubo([(.103 * math.cos(a), .04, .103 * math.sin(a)), (.103 * math.cos(a), .205, .103 * math.sin(a))], .0065, 5, False)))
    P.append(ottone(tubo(np.c_[arco(.075, 0, 180, 12, (0, .262)), np.zeros(13)], .007, 6))); 
    for s in (-1, 1): P.append(t1(lastra(np.array([(-.03, 0), (.03, 0), (.0, .055)]), .022, .006).rot('z', -s * 18).tr(s * .055, .235, -.011), .5, 0).mat(METALLO).lucido(.4))
    return fine(unisci(P), .4)
def neon():
    P = [lastra(rett(1.50, .50, .13, 6), .030, .012, seg=2).col('#2a2150', '#3a2f6b').mat(PIENO).lucido(.35)]; r = .0165; z = .060; S = []
    N = [(-.60, -.13), (-.60, .13), (-.44, -.13), (-.44, .13)]; C = np.c_[arco(.13, 48, 312, 18, (-.20, 0))]; A = [(.06, -.13), (.165, .15), (.27, -.13)]; Tt = [[(.37, .13), (.61, .13)], [(.49, .13), (.49, -.13)]]
    for q in (raccorda(N, .02, 2), C, raccorda(A, .02, 2), np.array([(.10, -.045), (.23, -.045)]), np.array(Tt[0]), np.array(Tt[1])): S.append(tubo(np.c_[q, np.full(len(q), z)], r, 8))
    for q in ([(-.36, .165), (-.315, .215), (-.265, .175)], [(-.135, .175), (-.085, .215), (-.04, .165)]): S.append(tubo(np.c_[raccorda(q, .012, 2), np.full(len(raccorda(q, .012, 2)), z)], r * .75, 6))
    m = unisci(S); t1(m, .72, 0).luce(1.).mat(PIENO); P.append(m)
    for x, y in ((-.60, 0), (-.44, 0), (-.33, 0), (.11, 0), (.22, 0), (.49, .02)): P.append(tubo([(x, y, .02), (x, y, z)], .008, 5).col('#8f83c9'))
    P.append(tubo(curva([(.70, -.10, .02), (.72, -.24, .03), (.71, -.40, .012)], 4), .007, 5).col('#2a2150')); return fine(unisci(P), .3, True)
def cristallo_t():
    P = [Pi.sasso(4, .20, .42, 1, '#6f64a8', '#b9add8')[0]]; rng = np.random.default_rng(3)
    for h, r, x, z, ix, iz in ((.52, .068, 0, 0, 0, 3), (.36, .052, -.095, .03, 6, 17), (.32, .048, .10, .02, 4, -19), (.25, .042, .02, .11, 22, -4), (.22, .038, -.03, -.10, -20, 6), (.17, .032, -.14, -.06, -10, 30)): c = Pi.cristallo(h, r, 6, int(h * 100), (ix, iz), '#4c4c4c', '#cfcfcf'); P.append(c.tinta(1).tr(x, .045, z))
    return fine(unisci(P), .5)
def lucine():
    P = []; N = [(-.98, .06), (-.33, .09), (.33, .09), (.98, .06)]; k = 0
    for i in range(3):
        (x0, y0), (x1, y1) = N[i], N[i + 1]; t = np.linspace(0, 1, 11); q = np.c_[x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - .17 * 4 * t * (1 - t) * .9, .025 + 0 * t]; P.append(tubo(q, .0065, 5, False).col('#5b4a86'))
        for u in (.14, .38, .62, .86): a = np.array([np.interp(u, t, q[:, j]) for j in range(3)]); P.append(tornio([(.012, 0), (.013, -.02), (.008, -.028)][::-1], 8).tr(a[0], a[1], a[2]).col('#5b4a86')); s = (lastra(stella5(.052), .026, .010, seg=2).tr(0, -.070, -.013) if k % 2 == 0 else sfera(.033, 12, .038).tr(0, -.058, 0)); t1(s, .72, 0).luce(1.).mat(PIENO); P.append(s.tr(a[0], a[1], a[2])); k += 1
    for x, y in N: P.append(ottone(sfera(.022, 10).tr(x, y + .005, .014)))
    return fine(unisci(P), .3, True)
# ---- verde ---------------------------------------------------------------------------------------------------------------
def vaso_muso(R, h, v=.5):
    """vaso con il musetto di gatto davanti"""
    P = [t1(tornio(raccorda([(0, 0), (R * .74, 0), (R * .98, h * .52), (R * .96, h * .94), (R, h), (R * .88, h), (R * .86, h * .88), (0, h * .88)], [0, R * .12, R * .3, R * .05, R * .04, R * .03, R * .02, 0], 4), 30, 50), v, .04).mat(INTONACO, .5).lucido(.22), sfera(R * .87, 20, .012).tr(0, h * .88, 0).col('#5a4038', '#7a584a').mat(TERRA, .4)]; z = lambda x, y: math.sqrt(max((R * .955) ** 2 - x * x, 0))
    for s in (-1, 1): x = s * R * .36; P.append(sfera(R * .075, 10, R * .105, R * .04).tr(x, h * .58, z(x, 0) - .001).col('#33285a')); P.append(t1(lastra(np.array([(-R * .24, 0), (R * .24, 0), (R * .05, R * .40), (-R * .05, R * .40)]), R * .15, R * .04).rot('z', -s * 14).tr(s * R * .52, h * .97, R * .50), v, .0).mat(INTONACO, .4).lucido(.22)); x = s * R * .56; P.append(sfera(R * .10, 10, R * .06, R * .03).tr(x, h * .44, z(x, 0) - .002).col('#ff9fbe'))
    P.append(sfera(R * .055, 8, R * .038, R * .035).tr(0, h * .47, z(0, 0) + .001).col('#ff7fa6')); return P
def fogliona(L, W, su, giro, c0='#1f7f73', c1='#8be8b4', n=7):
    """foglia larga con nervatura, che sale e ricade"""
    def f(u, v): s = 2 * v - 1; k = np.sin(np.pi * np.clip(u, 0, 1) ** .80) ** .75; x = s * W / 2 * k; r = L * (np.sin(u * 1.25) / math.sin(1.25)); y = su * np.sin(u * 2.15) - .30 * L * u ** 3; return np.c_[x, y + .14 * W * np.abs(s) ** 1.3 * k, r]
    m = griglia(f, n, 4).orienta(); u = np.clip(m.p[:, 2] / L, 0, 1); s = np.abs(m.p[:, 0]) / (W / 2 + 1e-6); m.c = misto(c0, c1, np.clip(.20 + .55 * u + .30 * np.exp(-s * 9) + .12 * s, 0, 1)); m.mat(FOGLIA, .4); m.n = np.where(m.n[:, 1:2] < 0, -m.n, m.n); q = m.copia(); q.t = q.t[:, ::-1]; q.n = -q.n; q.c *= .82; v = m.p[m.t[8]]; 
    if np.cross(v[1] - v[0], v[2] - v[0])[1] < 0: m.t = m.t[:, ::-1]; q.t = q.t[:, ::-1]
    return unisci([m, q]).rot('y', giro)
def pianta():
    P = vaso_muso(.215, .34); G = [(12, .66, .30, .34, .42), (84, .60, .34, .32, .38), (150, .70, .28, .34, .44), (215, .58, .32, .34, .40), (290, .66, .30, .32, .42), (48, .92, .20, .28, .36), (185, .95, .18, .27, .36), (325, .88, .20, .28, .34), (110, 1.04, .10, .24, .30)]
    for i, (a, y, r, W, L) in enumerate(G): g = math.radians(a); q = curva([(0, .28, 0), (math.sin(g) * r * .30, y * .62, math.cos(g) * r * .30), (math.sin(g) * r * .55, y, math.cos(g) * r * .55)], 5); P.append(tubo(q, [.013, .009], 6, False).col('#2f8a68', '#7fd49a')); P.append(fogliona(L * .92, W * .80, .13, a, *(('#1f7f73', '#8be8b4') if i % 3 else ('#5a4bb0', '#b9a2ff'))).tr(*q[-1]))
    for a, h in ((30, .60), (200, .55), (260, .72)): g = math.radians(a); q = curva([(0, .28, 0), (math.sin(g) * .10, h * .8, math.cos(g) * .10), (math.sin(g) * .20, h, math.cos(g) * .20)], 4); P.append(tubo(q, [.009, .006], 5, False).col('#7fd49a')); P.append(sfera(.040, 12, .046).tr(*(q[-1] + [0, .02, 0])).col('#ff8fd0', '#ffe0f2').luce(.7))
    return fine(unisci(P), .7).vento(lambda p: .10 * ss(.35, 1.2, p[:, 1]))
def piantina():
    P = vaso_muso(.115, .15); c = sfera(1, 40, an=12); a = np.arctan2(c.p[:, 0], c.p[:, 2]); k = 1 - .085 * np.abs(np.cos(a * 5)) ** 5; c.p = c.p * np.c_[k, np.ones(len(k)), k] * [.088, .085, .088] + [0, .195, 0]; c.liscia(70); a = np.arctan2(c.p[:, 0], c.p[:, 2]); P.append(c.col(lambda p, n: misto('#3f9f78', '#a9f0b8', np.clip((p[:, 1] - .12) / .16, 0, 1) * (1 - .35 * np.abs(np.cos(np.arctan2(p[:, 0], p[:, 2]) * 5)) ** 5))).mat(FOGLIA, .3))
    for s in (-1, 1): P.append(orecchia(.055, .062, .030, dentro='#ffc4dc', strato=FOGLIA, fuori='#8fe0a0').rot('z', -s * 20).tr(s * .045, .262, 0))
    f = Pi.corolla(6, .036, .024, 30, .5, '#ffffff', '#ffffff', 1, 0, 2); f.s[:] = 0; P.append(f.doppia().col('#ff8fc4', '#ffd0e6').tr(.0, .285, .012)); P.append(sfera(.010, 8).tr(0, .292, .012).col('#ffd25e')); return fine(unisci(P), .3)
def serra():
    P = [t1(scatola(1., .34, .48, .04, 2), .5, .04).mat(LEGNO, .6), t1(scatola(.86, .20, .02, .008).tr(0, .07, .238), .60, .0).mat(LEGNO, .5), scatola(.92, .02, .40, .004).tr(0, .335, 0).col('#5a4038', '#7a584a').mat(TERRA, .4)]; C = ('#fff4e2', '#fffaf0'); b = lambda p, q, r=.013: P.append(tubo([p, q], r, 6).col(*C).lucido(.2)); y0, y1, yc = .34, .86, 1.16; X, Z = .47, .215
    P.append(ottone(luna(.055, .010).tr(.0, .17, .246)))
    for sx in (-1, 1):
        for sz in (-1, 1): b((sx * X, y0, sz * Z), (sx * X, y1, sz * Z), .017); b((sx * X, y1, sz * Z), (sx * X, yc, 0), .015)
        b((sx * X, y0 + .01, -Z), (sx * X, y0 + .01, Z)); b((sx * X, y1, -Z), (sx * X, y1, Z)); P.append(ottone(sfera(.026, 10).tr(sx * X, yc + .02, 0)))
    for sz in (-1, 1):
        b((-X, y1, sz * Z), (X, y1, sz * Z), .015); b((-X, y0 + .01, sz * Z), (X, y0 + .01, sz * Z)); b((-X, .60, sz * Z), (X, .60, sz * Z), .009)
        for x in (-.157, .157): b((x, y0, sz * Z), (x, y1, sz * Z), .009); b((x, y1, sz * Z), (x, yc, 0), .009)
    b((-X, yc, 0), (X, yc, 0), .017); rng = np.random.default_rng(8)
    for i, (x, z, k) in enumerate(((-.34, -.05, 0), (-.18, .07, 1), (.0, -.06, 2), (.16, .06, 0), (.33, -.03, 1))):
        if k == 0: P += [fogliona(.20, .11, .10, a, *(('#2f9a7a', '#a6f0b4'))).tr(x, .36 + .10 * j, z) for j, a in enumerate((20, 150, 270, 80, 210))]; P.append(tubo([(x, .33, z), (x, .80, z)], [.010, .006], 5).col('#4aa882'))
        elif k == 1: P.append(tubo([(x, .33, z), (x + .01, .52, z)], .008, 5).col('#4aa882')); P.append(sfera(.052, 12, .058).tr(x + .01, .56, z).col('#ffb347', '#ffe9a6').luce(.65)); P += [Pi.fogliolina(.13, .06, 30, a).doppia().tr(x, .36, z) for a in (0, 90, 180, 270)]
        else: P.append(Pi.fungo(2, .22, .12, '#7a5cff', '#d8c6ff').tr(x, .34, z)); P.append(Pi.fungo(1, .13, .08).tr(x + .09, .34, z + .10))
    return fine(unisci(P), .6)
# ---- speciali -------------------------------------------------------------------------------------------------------------
def pesce(L=.13, c0='#ff9a4d', c1='#ffe0a0'):
    b = sfera(L * .5, 12, L * .30, L * .20); b.col(lambda p, n: misto(c0, c1, np.clip(.5 - p[:, 1] / L * 2.2, 0, 1))); k = lastra(raccorda([(-L * .42, 0), (-L * .80, L * .28), (-L * .66, 0), (-L * .80, -L * .28), (-L * .42, 0)], L * .05, 2)[:-1], L * .06, L * .02).tr(0, 0, -L * .03).col(c0); d = lastra(np.array([(-L * .16, L * .20), (L * .18, L * .22), (-L * .10, L * .42)]), L * .05, L * .015).tr(0, 0, -L * .025).col(c0); P = [b, k, d]
    for s in (-1, 1): P.append(sfera(L * .055, 8).tr(L * .30, L * .06, s * L * .145).col('#2c2350'))
    return unisci(P)
def acquario():
    P = [legno(scatola(1., .50, .48, .035, 2), 0, .7), legno(sdraia(lastra(rett(1.02, .50, .05, 3), .04, .014)).tr(0, .49, 0), 0, .7)]
    for s in (-1, 1): P.append(t1(scatola(.44, .37, .03, .014, 2).tr(s * .233, .065, .236), .5, .02).mat(LEGNO, .5)); P.append(ottone(sfera(.018, 10).tr(s * .05, .27, .266)))
    y0, y1 = .53, 1.08; X, Z = .475, .215; bk = scatola(2 * X, y1 - y0, .02, .003).tr(0, y0, -Z); bk.suddividi(.12); bk.col(lambda p, n: misto('#1f63c9', '#8df0fb', ss(y0, y1, p[:, 1]))).luce(.55); P.append(bk); sa = scatola(2 * X, .07, 2 * Z, .02, 2).suddividi(.10); sa.p[:, 1] += .018 * np.sin(sa.p[:, 0] * 13) * ss(.04, .07, sa.p[:, 1]); P.append(sa.tr(0, y0, 0).col('#e9c99a', '#fff0cd').mat(SABBIA, .4).luce(.18))
    for sx in (-1, 1): 
        for sz in (-1, 1): P.append(tubo([(sx * X, y0, sz * Z), (sx * X, y1, sz * Z)], .011, 6).col('#e6fbff').lucido(.6))
    P.append(ottone(tubo(np.c_[rett(2 * X, 2 * Z, .03, 3)[:, 0], np.full(16, y1), rett(2 * X, 2 * Z, .03, 3)[:, 1]], .016, 7, chiuso=True))); P += [Pi.cristallo(.26, .05, 6, 4, (0, 8), '#5a35e0', '#7df3ff').tr(-.30, y0 + .06, -.08), Pi.cristallo(.17, .04, 6, 6, (0, -16), '#8a2be8', '#ff9af0').tr(-.21, y0 + .06, -.04), Pi.sasso(7, .09, .7, 1)[0].tr(.30, y0 + .06, .06), Pi.sasso(8, .06, .7, 1)[0].tr(.18, y0 + .06, .10)]
    for x, z, h, c in ((.10, -.10, .34, 0), (.16, -.12, .26, 1), (.36, -.10, .38, 0), (-.40, .02, .22, 1), (.02, .02, .16, 0)): P.append(tubo(curva([(x, y0 + .05, z), (x + .025, y0 + .05 + h * .35, z), (x - .02, y0 + .05 + h * .7, z), (x + .015, y0 + .05 + h, z)], 4), [.016, .004], 6, schiaccia=.45, punta=True).col(*(('#2f9a6a', '#a8f5a0') if c == 0 else ('#c0509a', '#ffb0dc'))).luce(.2))
    P += [pesce(.15).rot('y', 18).tr(-.06, .86, .05), pesce(.11, '#e05fa0', '#ffd0e8').rot('y', 196).tr(.24, .74, .09), pesce(.09, '#f4c93f', '#fff3b8').rot('y', -12).tr(-.30, .95, .08)]
    for x, y in ((-.02, .98), (-.01, 1.01), (.30, .84), (-.22, 1.03)): P.append(sfera(.010, 8).tr(x, y, .10).col('#e9fdff').luce(.4))
    return fine(unisci(P), .7)
def monitor():
    P = [t1(lastra(rett(1.50, .92, .11, 6), .075, .028, seg=2), .5, .03).mat(PIENO).lucido(.4), lastra(rett(1.36, .78, .05, 4), .012, .004, retro=False).tr(0, 0, .070).col('#17103a')]
    for s in (-1, 1): P.append(orecchia(.26, .22, .08, .5, strato=PIENO).rot('z', -s * 16).tr(s * .50, .435, .035))
    for i, c in enumerate(('#7df3ff', '#ffd58a', '#ff9ad0')): P.append(sfera(.011, 8).tr(.56 + .04 * i, -.425, .078).col(c).luce(.9))
    return fine(unisci(P), .4, True)
def telescopio():
    P = []; 
    for a in (90, 210, 330): g = math.radians(a); P.append(legno(tubo([(.05 * math.cos(g), .86, .05 * math.sin(g)), (.40 * math.cos(g), .02, .40 * math.sin(g))], [.028, .022], 8), 1, .5)); P.append(ottone(sfera(.028, 10, .022).tr(.40 * math.cos(g), .022, .40 * math.sin(g))))
    P.append(ottone(tornio(raccorda([(0, .82), (.075, .83), (.08, .88), (.045, .92), (.04, .99), (0, 1.0)], .015, 2), 18, 40))); r = tornio([(.0, -.46), (.040, -.46), (.040, -.36), (.052, -.355), (.052, -.30), (.066, -.29), (.066, .10), (.078, .11), (.078, .50), (.092, .505), (.092, .56), (.078, .562)], 22, 30); y = r.p[:, 1].copy(); ot = ((y < -.285) | (y > .497) | ((y > .09) & (y < .13)))[:, None]; t1(r, .5, 0); r.c = np.where(ot, hx('#e9b866'), r.c); r.s[:] = np.where(ot[:, 0], 0, 1); r.mat(METALLO, .5).lucido(.55); v = lastra(arco(.077, 0, 360, 22)[:-1], .004, 0, retro=False).rot('x', -90).tr(0, .555, 0).col('#9fe3ff').luce(.25).lucido(.6); T = unisci([r, v, ottone(tornio([(.012, 0), (.012, .20), (.020, .205), (.020, .24), (.0, .24)], 10, 30)).tr(.085, -.30, 0)]); T.rot('x', 55); T.tr(0, 1.07, 0); P.append(T); P.append(ottone(tubo([(-.075, 1.06, 0), (.075, 1.06, 0)], .026, 10))); return fine(unisci(P), .7)
def jukebox():
    b = lastra(portale(.92, 1.46, 16), .42, .05, seg=3).tr(0, .02, -.22); P = [t1(b, .5, .05).mat(PIENO).lucido(.55), legno(scatola(1., .13, .48, .04, 2), 0, .5, S0, S1)]
    for w, c, k in ((.80, '#ffb347', .95), (.68, '#ff7ad0', .95)): q = portale(w, 1.40 - (.80 - w) * .55, 16); q = np.r_[q[1:], [q[0]]]; q[:, 1] = np.maximum(q[:, 1], .16); P.append(tubo(np.c_[q, np.full(len(q), .205)], .030 if w > .7 else .022, 8).col(c).luce(k))
    P.append(lastra(portale(.52, .56, 12), .03, .008, retro=False).tr(0, .70, .19).col('#2a1f52')); d = lastra(arco(.185, 0, 360, 30)[:-1], .012, .003).tr(0, .93, .222).col('#241a46'); P.append(d.lucido(.6)); P += [anello(r, .0028, 28, 4, (0, .93, .236)).col('#5b4a96') for r in (.09, .115, .14, .165)]; P.append(t1(lastra(arco(.062, 0, 360, 20)[:-1], .010, .003).tr(0, .93, .232), .72, 0)); P.append(sfera(.012, 8).tr(0, .93, .244).col('#ffffff')); P.append(ottone(tubo(curva([(.20, 1.12, .24), (.19, 1.02, .25), (.13, .94, .25)], 4), .009, 6)))
    P.append(lastra(rett(.56, .36, .08, 4), .02, .008, retro=False).tr(0, .40, .195).col('#fff0d8').mat(STOFFA, .25)); P.append(t1(zampa(.125, .014).tr(0, .395, .212), .5, 0).mat(PIENO).lucido(.4)); 
    for i in range(6): P.append(scatola(.055, .032, .022, .008).tr(-.20 + .08 * i, .632, .205).col(['#ff7ad0', '#ffd25e', '#7df3ff', '#c9a2ff', '#8fe0a0', '#ff9a5a'][i]).luce(.55))
    for s in (-1, 1): P.append(orecchia(.28, .26, .13, .5, strato=PIENO).lucido(.0).rot('z', -s * 26).tr(s * .27, 1.35, -.02))
    return fine(unisci(P), .8)
def chitarra():
    P = []; q = curva([(0, -.24), (.13, -.225), (.185, -.12), (.150, -.02), (.115, .05), (.150, .14), (.165, .235), (.135, .20), (.075, .185), (0, .175), (-.075, .185), (-.135, .20), (-.165, .235), (-.150, .14), (-.115, .05), (-.150, -.02), (-.185, -.12), (-.13, -.225)], 4, True); b = lastra(q, .075, .022, seg=2); g = [t1(b, .5, .06).mat(LEGNO, .6).lucido(.5), t1(lastra(rientra(q, .022), .006, .002, retro=False).tr(0, 0, .073), .72, .04).mat(LEGNO, .6).lucido(.5), lastra(arco(.045, 0, 360, 20)[:-1], .003, 0, retro=False).tr(0, .035, .079).col('#2f2147'), ottone(anello(.047, .004, 22, 5, (0, .035, .081))), scatola(.10, .018, .014, .004).tr(0, -.12, .078).col(S0, S1), legno(scatola(.040, .46, .026, .006).tr(0, .13, .070), 1, .4, S0, S1), legno(lastra(raccorda([(-.024, 0), (.024, 0), (.040, .10), (.0, .125), (-.040, .10), (-.024, 0)], .012, 2)[:-1], .022, .006).tr(0, .585, .066), 1, .4)]
    for i in range(6): x = -.0125 + i * .005; g.append(tubo([(x, -.112, .090), (x, .60, .099)], .0011, 3, False).col('#fff4d8'))
    for i in range(7): g.append(ottone(scatola(.038, .003, .003, .001).tr(0, .20 + .052 * i, .0965)))
    for s in (-1, 1): g += [sfera(.0095, 6).tr(s * .045, .625 + .032 * i, .076).col('#fff4e2') for i in range(3)]
    G = unisci(g).rot('x', -15).tr(0, .385, .02); P.append(G)
    for s in (-1, 1): P.append(tubo(curva([(s * .02, .58, -.10), (s * .09, .30, -.02), (s * .15, .02, .13)], 4), .011, 6).col('#4b3f78')); P.append(tubo(curva([(s * .112, .17, .055), (s * .118, .145, .12), (s * .118, .175, .15)], 3), .011, 6).col('#4b3f78'))
    P.append(tubo([(0, .58, -.10), (0, .30, -.13), (0, .02, -.19)], .011, 6).col('#4b3f78')); P.append(tubo([(-.105, .22, .02), (.105, .22, .02)], .009, 6).col('#4b3f78')); return fine(unisci(P), .5)
def coppa():
    P = [legno(tornio(raccorda([(0, 0), (.115, 0), (.115, .05), (.085, .07), (.085, .10), (0, .10)], [0, .008, .010, .008, .008, 0], 2), 20, 30), 0, .3, S0, S1), ottone(tornio(raccorda([(0, .10), (.060, .10), (.050, .125), (.018, .155), (.022, .20), (.085, .245), (.112, .34), (.118, .42), (.108, .42), (.098, .34), (.0, .28)], [0, .01, .015, .02, .02, .03, .04, .003, .003, .04, 0], 3), 24, 40), .85), scatola(.075, .030, .006, .002).tr(0, .010, .113).col('#fff0c4')]
    for s in (-1, 1): P.append(ottone(tubo(curva([(s * .102, .385, 0), (s * .165, .395, 0), (s * .170, .32, 0), (s * .115, .275, 0), (s * .088, .262, 0)], 4), .011, 7), .85))
    P.append(ottone(zampa(.052, .010).tr(0, .335, .105), .85).lum(1.1)); b = tubo(np.c_[.021 * np.cos(np.linspace(0, 2 * math.pi, 15)[:-1]), np.full(14, .165), .021 * np.sin(np.linspace(0, 2 * math.pi, 15)[:-1])], .010, 6, chiuso=True); P.append(t1(b, .5, 0).mat(STOFFA, .2)); 
    for s in (-1, 1): P.append(t1(tubo(curva([(0, .165, .028), (s * .035, .14, .045), (s * .05, .10, .055)], 3), [.012, .016], 5, schiaccia=.35), .5, 0).mat(STOFFA, .2))
    return fine(unisci(P), .4)
def casco():
    P = [legno(scatola(.48, .07, .48, .02, 2), 0, .4, S0, S1), t1(sdraia(lastra(rett(.38, .38, .06, 3), .012, .004)).tr(0, .068, 0), .5, 0).mat(STOFFA, .3), ottone(tornio(raccorda([(.10, .08), (.145, .09), (.15, .125), (.115, .14)], .012, 2), 24, 40)), ottone(sfera(.150, 26).tr(0, .265, 0), .75), ottone(anello(.082, .017, 24, 7, (0, .275, .135))), lastra(arco(.080, 0, 360, 22)[:-1], .012, .004, retro=False).tr(0, .275, .130).col('#7fd8f0', '#d8fbff').luce(.25).lucido(.6)]
    for s in (-1, 1): P.append(ottone(anello(.045, .012, 16, 6).rot('y', 90).tr(s * .138, .275, 0))); P.append(lastra(arco(.044, 0, 360, 16)[:-1], .008, 0).rot('y', s * 90).tr(s * .136, .275, 0).col('#7fd8f0').lucido(.5)); P.append(orecchia(.11, .11, .055, dentro='#ffd9e6', strato=METALLO, fuori='#e9b866').rot('z', -s * 22).tr(s * .085, .385, 0))
    for k in range(8): a = k * math.pi / 4; P.append(ottone(sfera(.009, 6).tr(.105 * math.cos(a), .275 + .105 * math.sin(a), .118)))
    for sx in (-1, 1):
        for sz in (-1, 1): P.append(ottone(tubo([(sx * .215, .06, sz * .215), (sx * .215, .47, sz * .215)], .008, 6)))
    P.append(ottone(tubo(np.c_[rett(.43, .43, .02, 2)[:, 0], np.full(12, .47), rett(.43, .43, .02, 2)[:, 1]], .010, 6, chiuso=True))); return fine(unisci(P), .4)
# ---- pareti --------------------------------------------------------------------------------------------------------------
def bandiera():
    def f(u, v): x = (u - .5) * .56; y = .50 - v * 1.02 - .10 * np.abs(2 * u - 1) ** 1. * ss(.75, 1, v) * -1; return np.c_[x, y - .0 * v, .030 + .014 * np.sin(u * 9 + v * 3) * v + .010 * v]
    m = griglia(f, 14, 12).orienta(); m.n = np.where(m.n[:, 2:3] < 0, -m.n, m.n); v = m.p[m.t[5]]; m.t = m.t[:, ::-1] if np.cross(v[1] - v[0], v[2] - v[0])[2] < 0 else m.t; m = dipingi(t1(m, .5, .04), lambda p: .045 - np.minimum(.28 - np.abs(p[:, 0]), .60) - .0 if False else np.abs(np.abs(p[:, 0]) - .235) - .010, lambda q: t1(q, .86, 0)); P = [m.mat(STOFFA, .3), ottone(tubo([(-.33, .515, .035), (.33, .515, .035)], .014, 8)), ottone(sfera(.026, 10).tr(-.34, .515, .035)), ottone(sfera(.026, 10).tr(.34, .515, .035)), tubo([(-.26, .515, .03), (0, .60, .012), (.26, .515, .03)], .006, 5).col('#ffe3a6'), ottone(sfera(.018, 8).tr(0, .605, .012))]
    e = lastra(testa_gatto(.150), .010, .003, retro=False).tr(0, .13, .046).col('#fff4d8').mat(STOFFA, .3); P.append(e); 
    for s in (-1, 1): P.append(lastra(np.c_[.017 * np.cos(np.linspace(0, 2 * math.pi, 13)[:-1]), .027 * np.sin(np.linspace(0, 2 * math.pi, 13)[:-1])], .004, .001, retro=False).tr(s * .058, .135, .055).col('#3a2f6b'))
    P.append(lastra(np.array([(-.015, .008), (0, -.010), (.015, .008)]), .004, .001, retro=False).tr(0, .098, .055).col('#ff8fb0')); P += [lastra(stella5(r), .008, .002, retro=False).tr(x, y, .050).col('#ffe7a8') for x, y, r in ((0, -.12, .050), (-.11, -.22, .030), (.11, -.22, .030))]
    P += [tubo([(-.27 + .54 * k / 12, -.515 + .10 * abs(2 * k / 12 - 1), .050), (-.27 + .54 * k / 12, -.565 + .10 * abs(2 * k / 12 - 1), .052)], [.006, .010], 4).col('#ffe3a6') for k in range(13)]; return fine(unisci(P), .3, True)
def orologio():
    P = [t1(lastra(arco(.27, 0, 360, 40)[:-1], .065, .024, seg=3), .5, .04).mat(LEGNO, .4).lucido(.3), lastra(arco(.222, 0, 360, 36)[:-1], .008, .003, retro=False).tr(0, 0, .063).col('#fffaf0').mat(CARTA, .4), ottone(anello(.226, .010, 40, 6, (0, 0, .068)))]
    for s in (-1, 1): P.append(orecchia(.20, .18, .075, .5, strato=LEGNO).rot('z', -s * 34).tr(s * .165, .185, .032))
    w = np.linspace(-1, 1, 25); q = np.r_[np.c_[w * .205, -.055 + .018 * np.sin(w * 11)], (arco(.212, 0, 360, 72)[37:71])[::-1] * 0 + np.c_[np.cos(np.radians(np.linspace(-12, -168, 34))), np.sin(np.radians(np.linspace(-12, -168, 34)))] * .210]; P.append(lastra(q[::-1], .003, 0, retro=False).tr(0, 0, .0705).col('#5bd0e8', '#a6f0fb'))
    for k in range(12): a = math.radians(30 * k); L = .030 if k % 3 == 0 else .016; P.append(scatola(.010 if k % 3 == 0 else .006, L, .003, .001).tr(0, .198 - L, .0735).rot('z', -30 * k).col('#5a479c'))
    P.append(lastra(stella5(.030), .003, .001, retro=False).tr(0, .105, .0715).col('#ffd25e')); return fine(unisci(P), .3, True)
def lancetta(L, w): m = lastra(raccorda([(-w, -.02), (w, -.02), (w * .8, L * .8), (0, L), (-w * .8, L * .8), (-w, -.02)], w * .5, 2)[:-1], .006, .002).col('#43356b'); return unisci([m, ottone(lastra(arco(.013, 0, 360, 12)[:-1], .009, .003))])
def oblo():
    """cornice tonda per la veduta sul Rift: il vetro lo mette il gioco"""
    P = [t1(tornio(raccorda([(.60, 0), (.735, 0), (.745, .045), (.70, .085), (.63, .080), (.60, .040), (.60, .0)], [0, .008, .03, .02, .02, .01, 0], 3), 56, 50).rot('x', 90), .5, .05).mat(METALLO, .6).lucido(.45)]
    for k in range(10): a = math.radians(36 * k + 18); P.append(ottone(sfera(.022, 10, .022, .014).tr(.672 * math.cos(a), .672 * math.sin(a), .084)))
    for s in (-1, 1): P.append(orecchia(.30, .26, .07, .5, strato=METALLO).rot('z', -s * 36).tr(s * .475, .545, .035))
    return fine(unisci(P), .4, True)
def quadro(w, h):
    s = .055; P = []; q = [(0, 0), (s, 0), (s, .030), (s * .72, .050), (s * .25, .044), (0, .018)]
    o = rett(w, h, .025, 2); n = len(o)
    for (r0, z0), (r1, z1) in zip([(0, 0), (.002, .030), (.016, .048), (.040, .050), (.052, .034)], [(.002, .030), (.016, .048), (.040, .050), (.052, .034), (.056, .014)]):
        A, B = rientra(o, r0), rientra(o, r1); i = np.arange(n); j = (i + 1) % n; P.append(M(np.concatenate([np.c_[A, np.full(n, z0)], np.c_[B, np.full(n, z1)]]), np.r_[np.c_[i, j, j + n], np.c_[i, j + n, i + n]]))
    f = unisci(P); f.liscia(38); t1(f, .5, .03).mat(LEGNO, .5).lucido(.3); b = lastra(rett(w - .09, h - .09, 0), .012, 0, retro=False).col('#fff4e2'); R = [f, b, ottone(tubo([(-w * .16, h / 2 - .01, .02), (0, h / 2 + .085, .008), (w * .16, h / 2 - .01, .02)], .004, 4), .4), ottone(sfera(.014, 8).tr(0, h / 2 + .088, .010))]
    for sx in (-1, 1): R.append(ottone(lastra(stella5(.030), .010, .003, retro=False).tr(sx * (w / 2 - .030), h / 2 - .030, .046)))
    return fine(unisci(R), .3, True)
# ---- pezzi della stanza ---------------------------------------------------------------------------------------------------
def porta_dentro():
    """porta di casa vista da dentro: guarda +z, origine a terra"""
    P = [t1(lastra(portale(1.02, 1.72, 14), .07, .022, seg=2).tr(0, 0, .0), .5, .04, 3).mat(LEGNO, .8, 1), legno(bordo_arco(1.14, 1.80, .070, 8, 14).tr(0, 0, .03), 1, .5)]
    for x in (-.26, 0, .26): P.append(t1(scatola(.016, 1.36 if x else 1.52, .012, .003).tr(x, .03, .068), .36, 0, 3))
    P += [lastra(arco(.155, 0, 360, 24)[:-1], .020, 0, retro=False).tr(0, 1.22, .058).col('#bfe6f7').luce(.8).lucido(.5), ottone(anello(.160, .026, 24, 7, (0, 1.22, .076))), ottone(scatola(.022, .30, .012, .005).tr(0, 1.07, .080)), ottone(scatola(.30, .022, .012, .005).tr(0, 1.21, .080)), ottone(sfera(.036, 12).tr(.37, .78, .115), .8), ottone(lastra(arco(.045, 0, 360, 16)[:-1], .012, .004).tr(.37, .78, .068))]
    for s in (-1, 1): P.append(legno(scatola(.17, .16, .13, .03, 2).tr(s * .57, 0, .05), 1, .4, S0, S1)); P.append(orecchia(.26, .24, .10, .5, strato=LEGNO).rot('z', -s * 30).tr(s * .30, 1.70, .02)); P[-1].s[:] = np.where(P[-1].s == 1, 3, 0)
    return fine(unisci(P), .5, True)
def finestra_stanza(r=.52):
    """finestra tonda con davanzale e tendine; il vetro (disco r) lo mette il gioco; origine al centro del vetro"""
    P = [legno(tornio(raccorda([(r, 0), (r + .115, 0), (r + .125, .045), (r + .085, .080), (r + .02, .075), (r, .040), (r, 0)], [0, .008, .025, .02, .02, .01, 0], 3), 48, 50).rot('x', 90), 0, .5)]
    P += [legno(scatola(.034, 2 * r, .034, .010).tr(0, -r, .035), 1, .4), legno(scatola(2 * r, .034, .034, .010).tr(0, -.017, .035), 0, .4), legno(scatola(1.36, .055, .24, .02, 2).tr(0, -r - .17, .11), 0, .5)]
    for s in (-1, 1): P.append(legno(scatola(.05, .13, .13, .015).tr(s * .48, -r - .29, .065), 1, .4, S0, S1))
    P.append(ottone(tubo([(-.86, r + .20, .10), (.86, r + .20, .10)], .016, 8))); P += [ottone(sfera(.034, 12).tr(s * .88, r + .20, .10)) for s in (-1, 1)]
    for s in (-1, 1):
        def f(u, v, s=s): x0 = .84 - .40 * u; k = 1 - .42 * np.exp(-((v - .62) / .16) ** 2); xx = .84 - (.84 - x0) * k; y = r + .185 - v * 1.42; z = .10 + .028 * np.sin(u * 2 * math.pi * 3.5) * (.5 + .5 * v) * k; return np.c_[s * xx, y, z]
        m = griglia(f, 28, 12).orienta(); m.n = np.where(m.n[:, 2:3] < 0, -m.n, m.n); v = m.p[m.t]; b = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0])[:, 2] < 0; m.t[b] = m.t[b][:, ::-1]; t1(m, .54, 0, 4).mat(STOFFA, .35); m.c *= (.90 + .14 * np.sin((np.abs(m.p[:, 0])) * 50))[:, None] ** .5; P.append(m); y = r + .185 - .62 * 1.42; P.append(ottone(tubo(np.c_[s * np.linspace(.84, .60, 7), y + .012 * np.sin(np.linspace(0, math.pi, 7)) * -1, .142 - .02 * np.cos(np.linspace(0, 2 * math.pi, 7))], .013, 6)))
    return fine(unisci(P), .5, True)
# finestre degli altri modelli di casa: stesso vetro tondo, cornice diversa. Slot 1 = colore della porta di casa
def finestra_scuri(r=.52):
    """chalet: cornice di legno, scuri a mezzaluna aperti contro il muro con una stella ritagliata, due vasetti sul davanzale"""
    P = [legno(tornio(raccorda([(r, 0), (r + .105, 0), (r + .115, .045), (r + .078, .080), (r + .02, .075), (r, .040), (r, 0)], [0, .008, .025, .02, .02, .01, 0], 3), 44, 50).rot('x', 90), 0, .5), legno(scatola(.034, 2 * r, .034, .010).tr(0, -r, .035), 1, .4), legno(scatola(2 * r, .034, .034, .010).tr(0, -.017, .035), 0, .4), legno(scatola(1.40, .055, .24, .02, 2).tr(0, -r - .17, .11), 0, .5)]
    for s in (-1, 1):
        a = np.radians(np.linspace(-90, 90, 19)); q = np.c_[s * (r + .125 + .37 * np.cos(a)), .60 * np.sin(a)]; st = stella5(.082) + [s * (r + .275), .16]; q = q if s > 0 else q[::-1]
        P.append(t1(lastra(q, .040, .010, buchi=[st]).tr(0, 0, .012), .5, .05).mat(LEGNO, .8, 1).lucido(.12)); P.append(legno(scatola(.030, .92, .022, .006).tr(s * (r + .150), -.46, .050), 1, .4, S0, S1)); P += [ottone(scatola(.10, .034, .012, .004).tr(s * (r + .125), y, .056)) for y in (-.33, .30)]
        P.append(legno(scatola(.05, .13, .13, .015).tr(s * .50, -r - .29, .065), 1, .4, S0, S1))
    for x, c, d, h in ((-.36, '#ff9fc4', '#e8795f', .17), (.38, '#ffd76a', '#8b7ad8', .15)):
        P.append(tornio([(0, 0), (.048, 0), (.066, h * .62), (.074, h * .62), (.074, h * .74), (.055, h * .74), (0, h * .66)], 12, 40).col(d).tr(x, -r - .115, .13)); P += [sfera(.050, 8, .044).tr(x + .055 * math.cos(k * 2.1), -r - .115 + h * .92 + .02 * (k % 2), .13 + .055 * math.sin(k * 2.1)).col('#4f9d72', '#8fd89a') for k in range(3)] + [sfera(.026, 6).tr(x + .06 * math.cos(k * 2.1 + 1), -r - .06 + h * .95, .15 + .05 * math.sin(k * 2.1 + 1)).col(c) for k in range(3)]
    return fine(unisci(P), .5, True)
def finestra_orecchie(r=.52):
    """cupola: anello bombato con le orecchie e un filo d'ottone, stelline appese sotto"""
    P = [t1(tornio(raccorda([(r, 0), (r + .165, 0), (r + .185, .055), (r + .115, .125), (r + .030, .110), (r, .050), (r, 0)], [0, .02, .05, .05, .03, .02, 0], 4), 48, 60).rot('x', 90), .5, .05).lucido(.40), ottone(anello(r + .012, .016, 44, 6, (0, 0, .062))), t1(scatola(.036, 2 * r, .034, .010).tr(0, -r, .035), .5, .03), t1(scatola(2 * r, .036, .034, .010).tr(0, -.018, .035), .5, 0)]
    for s in (-1, 1): P.append(orecchia(.34, .30, .11, .5, strato=METALLO).rot('z', -s * 34).tr(s * .40, .50, .030))
    y = lambda x: -r - .20 - .13 * (1 - (x / .62) ** 2); x = np.linspace(-.62, .62, 15); P.append(tubo(np.c_[x, y(x), np.full(15, .03)], .007, 5).col('#8d74c9')); P += [ottone(sfera(.022, 8).tr(q, y(q), .03)) for q in (-.62, .62)]
    P += [lastra(stella5(.062), .016, .005, retro=False).rot('z', g).tr(q, y(q) - .055, .024).col(c) for q, g, c in ((-.42, 8, '#ffd76a'), (-.14, -6, '#8fe6f2'), (.14, 9, '#ffb0d2'), (.42, -8, '#c7b2ff'))]; return fine(unisci(P), .5, True)
def finestra_orologio(r=.52):
    """torre: il quadrante visto da dentro. Tacche sull'anello d'ottone, lancette al posto della croce, due ingranaggi in un angolo"""
    P = [t1(tornio(raccorda([(r + .13, 0), (r + .205, 0), (r + .215, .050), (r + .17, .085), (r + .13, .070)], [0, .01, .03, .02, 0], 3), 48, 50).rot('x', 90), .5, .05).mat(LEGNO, .6), ottone(tornio(raccorda([(r + .135, .075), (r + .012, .075), (r, .055), (r, .0)], [0, .008, .008, 0], 2), 48, 40).rot('x', 90), .6), ottone(anello(r * .60, .009, 36, 5, (0, 0, .034)))]
    for k in range(12): a = math.radians(30 * k); g = k % 3 == 0; P.append(scatola(.030 if g else .016, .086 if g else .056, .010, 0).tr(0, r + (.026 if g else .040), .074).rot('z', -30 * k).col('#43356b'))
    for g, L, w in ((-52, .30, .030), (62, .46, .022)): P.append(lastra(raccorda([(-w * .5, -.06), (w * .5, -.06), (w, L * .62), (0, L), (-w, L * .62), (-w * .5, -.06)], w * .3, 2)[:-1], .016, .004).tr(0, 0, .034 if L < .4 else .050).rot('z', g).col('#43356b'))
    P.append(ottone(sfera(.040, 12, .030).tr(0, 0, .062)));
    for x, y, R, n, g in ((.62, -.58, .165, 10, 0), (.835, -.43, .105, 8, 14)): P.append(ingranaggio(R, n, .032).rot('z', g).tr(x, y, .006))
    return fine(unisci(P), .5, True)
def finestra_razzo(r=.52):
    """razzo: anello stagno con otto bulloni e la spia dell'ossigeno accesa"""
    P = [t1(tornio(raccorda([(r + .215, 0), (r + .200, .050), (r + .150, .105), (r + .050, .105), (r + .02, .070), (r + .02, .0)], [0, .03, .04, .03, .02, 0], 3), 48, 40).rot('x', 90), .5, .05).lucido(.46), tornio([(r + .020, .058), (r - .012, .028), (r + .024, .0)], 44, 30).rot('x', 90).col('#2c2446'), t1(scatola(.044, 2 * r, .036, .010).tr(0, -r, .030), .5, .03).lucido(.4), t1(scatola(2 * r, .044, .036, .010).tr(0, -.022, .030), .5, 0).lucido(.4)]
    for k in range(8): a = math.radians(45 * k + 22.5); P.append(ottone(tornio([(.030, 0), (.030, .012), (.018, .022), (0, .024)], 6, 20).rot('x', 90).tr((r + .10) * math.cos(a), (r + .10) * math.sin(a), .100)))
    P += [scatola(.44, .13, .06, .03, 2).tr(0, r + .215, .03).col('#d9d6ee', '#f4f2ff').lucido(.35), sfera(.030, 10).tr(-.12, r + .28, .060).col('#7df0c0').luce(.95), sfera(.022, 8).tr(-.02, r + .28, .060).col('#ffc56a').luce(.7)] + [scatola(.016, .050, .012, 0).tr(.07 + .036 * k, r + .255, .056).col('#6a5f97') for k in range(3)]
    for s in (-1, 1): P.append(tubo(curva([(s * (r + .20), -.10, .03), (s * (r + .33), -.20, .035), (s * (r + .33), -.62, .035), (s * (r + .20), -.74, .02)], 5), .024, 7).col('#a9a3cc', '#d6d2ee').lucido(.4))
    return fine(unisci(P), .5, True)
FOTO = dict(q_a=(1.5, .95), q_b=(2., .85), q_c=(1., 1.1))
def modelli():
    O = dict(cuccia=cuccia, letto=letto, amaca=amaca, divano=divano, poltrona=poltrona, pouf=pouf, tavolo=tavolo, tavolino=tavolino, sedia=sedia, scrivania=scrivania, bancone=bancone, libreria=libreria, baule=baule, armadio=armadio, mensola=mensola, tappeto=tappeto, tappetoL=tappetoL, tappetoS=tappetoS, lampada=lampada, lanterna=lanterna_t, neon=neon, cristallo=cristallo_t, lucine=lucine, pianta=pianta, piantina=piantina, serra=serra, acquario=acquario, monitor=monitor, telescopio=telescopio, jukebox=jukebox, specchio=specchio, tiragraffi=tiragraffi, chitarra=chitarra, coppa=coppa, casco=casco, zuppa=zuppa, coperta=coperta, bandiera=bandiera, orologio=orologio, ore=lambda: lancetta(.105, .011), minuti=lambda: lancetta(.165, .008), finestra=oblo, porta=porta_dentro, vetrata=finestra_stanza, vetrata1=finestra_scuri, vetrata2=finestra_orecchie, vetrata3=finestra_orologio, vetrata4=finestra_razzo, zerbino=zerbino)
    for n, (w, h) in FOTO.items(): O[n] = lambda w=w, h=h: quadro(w, h)
    return O
PIATTI = ('tappeto', 'tappetoL', 'tappetoS', 'zerbino', 'ore', 'minuti')
if __name__ == '__main__':
    import sys, time
    P = Pacco(); so = sys.argv[2:]; tot = 0
    for n, f in modelli().items():
        if so and n not in so: continue
        t = time.time(); m = f(); L = [m]
        if len(m.t) > 5200: L[0] = m = m.semplifica(5200 / len(m.t), .006, .5)
        if len(m.t) > 900: L.append(m.copia().semplifica(.38, .018, .35))
        if n not in PIATTI: L.append(dentro(m.copia().grezzo(420 if len(m.t) > 2500 else 200, .10)))
        P.mesh(n, *L, **({} if n in PIATTI else dict(om=len(L) - 1))); tot += len(m.t); print(f'{n:11s} {[len(x.t) for x in L]} {np.round(m.p.min(0), 2)} {np.round(m.p.max(0), 2)} {time.time() - t:.1f}s', flush=True)
    print(P.scrivi(sys.argv[1]), tot)
