# Arredi del Rift al neon: colonnato, bracieri, vasche, panchine, ringhiere, insegne, casse, pannello dell'andamento, ponti di luce, isole sospese.
# Marmo e bronzo da agorà, ossidiana lucida e fili di luce: l'antico e il cyberpunk stanno sempre insieme.
from forme import *
import cyber as Y, piante as Pi
from cyber import LUCI, VETRO, OLO, slot, filo, cerchio, base_olo, _o
VIOLA, CIANO, AMBRA, ROSA = '#a862ff', '#5fdcff', '#ffab4a', '#ff6fd0'
MARMO, MARMO1 = '#7f76ac', '#d9d2f2'; OSS, OSS1 = '#181128', '#35284f'; ORO, ORO1 = '#8f6833', '#f4d48e'
def oss(m, g=.62, y=None): return (m.col(OSS, OSS1, y) if y else m.col(OSS, OSS1)).mat(PIENO).lucido(g)
def marmo(m, y=None, k=1.4, g=.25): return (m.col(MARMO, MARMO1, y) if y else m.col(MARMO, MARMO1)).mat(INTONACO, k).lucido(g)
def oro(m): return m.col(ORO, ORO1).mat(METALLO).lucido(.62)
def led(P, c=VIOLA, r=.016, chiuso=False, seg=4): return tubo(P, r, seg, not chiuso, chiuso).col(c).luce(1.).mat(PIENO)
def giro(r, y=0., n=24, a0=0, a1=360): a = np.radians(np.linspace(a0, a1, n + 1)); a = a[:-1] if abs(a1 - a0) >= 359.9 else a; return np.c_[r * np.sin(a), 0 * a + y, r * np.cos(a)]
def verso(m): v = m.p[m.t]; b = np.sum(np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]) * m.n[m.t[:, 0]], 1) < 0; m.t[b] = m.t[b][:, ::-1]; return m
def spazza(prof, a0, a1, n, tappi=True):
    """profilo chiuso (r, y) che gira ad arco da a0 ad a1 (gradi: 0 = +z, 90 = +x)"""
    pr = np.asarray(prof, 'f8'); ar = .5 * np.sum(pr[:, 0] * np.roll(pr[:, 1], -1) - np.roll(pr[:, 0], -1) * pr[:, 1]); pr = pr if ar > 0 else pr[::-1]; a = np.radians(np.linspace(a0, a1, n + 1)); S, C = np.sin(a), np.cos(a); V = []; T = []; N = []; k = 0; b = np.arange(n)
    for i in range(len(pr)):
        p, q = pr[i], pr[(i + 1) % len(pr)]; d = q - p; nn = np.array([d[1], -d[0]]) / (np.linalg.norm(d) + 1e-12)
        for e in (p, q): V.append(np.c_[e[0] * S, np.full(n + 1, e[1]), e[0] * C]); N.append(np.c_[nn[0] * S, np.full(n + 1, nn[1]), nn[0] * C])
        T += [np.c_[k + b, k + b + 1, k + n + 2 + b], np.c_[k + b, k + n + 2 + b, k + n + 1 + b]]; k += 2 * (n + 1)
    if tappi:
        W, t = triangola([pr])
        for g, s in ((a[0], -1), (a[-1], 1)): V.append(np.c_[W[:, 0] * math.sin(g), W[:, 1], W[:, 0] * math.cos(g)]); N.append(np.tile([s * math.cos(g), 0, -s * math.sin(g)], (len(W), 1))); T.append(t + k); k += len(W)
    return verso(M(np.concatenate(V), np.concatenate(T), np.concatenate(N)))
def piatto(poly, z=0.):
    """figura piana rivolta a +z"""
    q = np.asarray(poly, 'f8'); q = q if Y._ar(q) > 0 else q[::-1]; V, t = triangola([q]); return verso(M(np.c_[V, np.full(len(V), z)], t, np.tile([0, 0, 1.], (len(V), 1))))
def toppa(k=1.): return np.r_[arco(.30 * k, -62, 242, 14, (0, .20 * k)), [(-.24 * k, -.52 * k), (.24 * k, -.52 * k)]]
def emblema(R=.2):
    """serratura fra due rami d'alloro, in foglia d'oro; piatto, guarda +z"""
    P = [piatto(toppa(R * .92))]
    for s in (-1, 1):
        for i in range(7):
            a = math.radians(-78 + i * 21); c = np.array([math.cos(a), math.sin(a)]) * R * 1.12; t = np.array([-math.sin(a), math.cos(a)]); n = np.array([math.cos(a), math.sin(a)]); l = R * .46
            for v, o in ((.62, .42), (-.62, .30)): d = t * math.cos(v) + n * math.sin(v); e = np.array([-d[1], d[0]]); q = np.array([c, c + d * l * .5 + e * l * .20, c + d * l, c + d * l * .5 - e * l * .20]) * [s, 1]; P.append(piatto(q))
    return unisci(P).col('#ffe3a0').mat(PIENO).lucido(.3).luce(.42)
def drappo(w=.95, h=2.2, n=9, punta=.26, c0='#4a22a0', c1='#8a50f0'):
    """stendardo di seta viola con orlo e stemma d'oro; origine in alto al centro, si legge da tutti e due i lati"""
    X = np.array([-.5, -.44, 0, .44, .5]) * w; Yv = np.linspace(0, 1, n); f = lambda y: .055 * np.sin(y * 7.5 + .8) * y; P = np.array([(x, -h * y + (punta * (abs(x) / (w / 2) - 1) * 0 + punta * abs(x) / (w / 2) if j == n - 1 else 0), f(y)) for j, y in enumerate(Yv) for x in X]); k = np.arange(n * 5).reshape(n, 5); a, b, c, d = k[:-1, :-1].ravel(), k[1:, :-1].ravel(), k[1:, 1:].ravel(), k[:-1, 1:].ravel(); g = np.gradient(np.array([f(y) for y in Yv]), -h * Yv); N = np.repeat(norm(np.c_[0 * g, -g, np.ones(n)]), 5, 0); m = verso(M(P, np.r_[np.c_[a, b, c], np.c_[a, c, d]], N, P[:, :2])); m.col(lambda p, q: misto(c1, c0, ss(0, -h, p[:, 1])) * (.86 + .14 * np.cos(p[:, 0] / w * 9))[:, None]); m.doppia().mat(STOFFA); m.luce(.10); L = [m]
    for s in (1, -1):
        for x in (-1, 1): o = np.array([(x * w * .5, -h * y + (punta if j == n - 1 else 0), f(y) + s * .006) for j, y in enumerate(Yv)]); o2 = o + [-x * .035, 0, 0]; V = np.r_[o, o2]; b = np.arange(n - 1); t = np.r_[np.c_[b, b + 1, b + n], np.c_[b + 1, b + n + 1, b + n]]; L.append(verso(M(V, t, np.tile([0, 0, float(s)], (len(V), 1)))).col('#e9bf6a').mat(METALLO).lucido(.5).luce(.25))
        e = emblema(w * .27); e.rot('y', 0 if s > 0 else 180).tr(0, -h * .44, f(.44) + s * .014); L.append(e)
    return unisci(L).vento(lambda p: .20 * np.clip(-p[:, 1] / h, 0, 1) ** 1.3)
def fiamma(r=.24, h=.62, seme=1):
    """tre lingue di fuoco una dentro l'altra, mosse dal vento"""
    P = [tornio([(r * .55, 0), (r * 1., h * .16), (r * .86, h * .38), (r * .46, h * .70), (.0, h)], 9, 60).col('#ff7a1e', '#ff9a34'), tornio([(r * .4, .02), (r * .74, h * .14), (r * .60, h * .34), (r * .26, h * .58), (0, h * .78)], 8, 60).tr(r * .10, .0, r * .12).col('#ffb347', '#ffc964'), tornio([(r * .25, .03), (r * .46, h * .12), (r * .34, h * .28), (0, h * .50)], 7, 60).tr(-r * .05, .0, r * .34).col('#fff0c0')]
    for i, (x, z, k) in enumerate(((.55, -.2, .46), (-.52, .22, .55), (.05, -.60, .40))): P.append(tornio([(r * .16, 0), (r * .40, h * .14), (r * .22, h * .36), (0, h * .62)], 6, 60).sc(k * 1.7).tr(x * r, .02, z * r).col('#ff8a24', '#ffb448'))
    m = unisci(P); m.p[:, 0] += .10 * r * np.sin(m.p[:, 1] / h * 5 + seme); return m.luce(1.).mat(PIENO).vento(lambda p: .85 * np.clip(p[:, 1] / h, 0, 1) ** 1.2)
def braciere(h=.92):
    """coppa di bronzo su una colonnina scura, con il fuoco"""
    P = [marmo(scatola(.50, .10, .50, .02, 1)), oss(tornio(raccorda([(.20, .10), (.20, .16), (.11, .24), (.085, h * .55), (.10, h * .84), (.17, h * .90)], .02, 2), 12, 40)), oro(tornio([(.112, h * .50), (.135, h * .53), (.112, h * .56)], 12, 40)), led(giro(.205, .135, 14), AMBRA, .012, True)]; P.append(oro(tornio(raccorda([(.0, h * .86), (.14, h * .88), (.33, h * 1.06), (.375, h * 1.17), (.345, h * 1.17), (.29, h * 1.07), (0, h * 1.02)], [0, .02, .04, 0, 0, .03, 0], 2), 16, 40)))
    P.append(tornio([(.31, h * 1.10), (0, h * 1.12)], 12).col('#ff8c2c').luce(1.).mat(PIENO)); P.append(fiamma(.25, .66).tr(0, h * 1.08, 0)); LUCI['braciere'] = [(0, h + .45, 0, 5.4, (1, .56, .20), 1.15)]; return ao(unisci(P), .9, 32, passo=.01, mxs=2)
def colonna(h=4.1, r=.25, fuoco=1.):
    """colonna scanalata di marmo, accesa dal basso"""
    nu = 24; t = np.array([0, .035, .30, .64, .965, 1.]); y0, y1 = .28, h - .30; a = np.arange(nu + 1) / nu * 2 * math.pi; R = r * (1 - .17 * t ** 1.5); G = np.where(np.arange(nu + 1) % 2, .875, 1.)[None] ** np.array([.15, 1, 1, 1, 1, .15])[:, None]; q = R[:, None] * G; V = np.stack([q * np.sin(a), np.repeat((y0 + (y1 - y0) * t)[:, None], nu + 1, 1), q * np.cos(a)], -1).reshape(-1, 3); k = np.arange(6 * (nu + 1)).reshape(6, -1); A, B, C, D = k[:-1, :-1].ravel(), k[1:, :-1].ravel(), k[1:, 1:].ravel(), k[:-1, 1:].ravel(); m = verso(M(V, np.r_[np.c_[A, D, C], np.c_[A, C, B]], norm(V * [1, 0, 1]), np.c_[np.tile(a / 6.28 * 2, 6), V[:, 1]])); m.liscia(75)
    def tinge(p, n): y = p[:, 1]; gola = np.clip((np.hypot(p[:, 0], p[:, 2]) / (r * (1 - .17 * np.clip((y - y0) / (y1 - y0), 0, 1) ** 1.5)) - .875) / .125, 0, 1); b = misto(MARMO, MARMO1, .25 + .6 * ss(0, h, y)) * (.62 + .38 * gola)[:, None]; w = (fuoco * .72 * np.exp(-np.clip(y - .2, 0, 9) / .95))[:, None]; return b * (1 - w) + hx('#ffb765') * (.60 + .40 * gola)[:, None] * w
    m.col(tinge).mat(PIENO); m.luce(lambda p: fuoco * .62 * np.exp(-np.clip(p[:, 1] - .2, 0, 9) / .85)); P = [m, marmo(scatola(r * 3.0, .13, r * 3.0, .018)), marmo(tornio(raccorda([(r * 1.36, .13), (r * 1.42, .18), (r * 1.36, .23), (r * 1.10, .28)], .02, 2), 18, 60)), led(giro(r * 1.30, .245, 18), AMBRA, .013, True)]
    c = h - .30; P += [oro(tornio([(r * .85, c - .05), (r * .97, c - .025), (r * .85, c)], 18, 60)), marmo(tornio(raccorda([(r * .84, c), (r * .96, c + .06), (r * 1.34, c + .16), (r * 1.40, c + .20)], .03, 2), 18, 60)), marmo(scatola(r * 3.05, .10, r * 3.05, .014).tr(0, h - .10, 0))]; return unisci(P)
def frange(P, seme=1, n=16, l=(.35, 1.05)):
    """grappoli di glicine che pendono da una linea"""
    g = np.random.default_rng(seme); c = curva(P, 4); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; L = []
    for i in range(n):
        q = np.array([np.interp(s[-1] * (i + g.random()) / n, s, c[:, k]) for k in range(3)]) + g.normal(0, .05, 3) * [1, .2, 1]; ln = g.uniform(*l) * (.6 + .4 * math.sin(i * 1.7) ** 2); t = np.array([0, .22, .62, 1.]); w = g.uniform(.05, .085); ra = w * np.array([.5, 1.1, .8, .05]); a = np.arange(4) / 3 * 2 * math.pi + g.random() * 6; V = np.stack([q[0] + ra[:, None] * np.cos(a), np.repeat((q[1] - ln * t)[:, None], 4, 1), q[2] + ra[:, None] * np.sin(a)], -1); k = np.arange(16).reshape(4, 4); A, B, C, D = k[:-1, :-1].ravel(), k[1:, :-1].ravel(), k[1:, 1:].ravel(), k[:-1, 1:].ravel(); m = verso(M(V.reshape(-1, 3), np.r_[np.c_[A, B, C], np.c_[A, C, D]], np.tile(np.c_[np.cos(a), .15 + 0 * a, np.sin(a)], (4, 1)), np.stack([np.repeat((a / 6.28 * .3)[None], 4, 0), np.repeat((t * ln)[:, None], 4, 1)], -1).reshape(-1, 2))); T = np.repeat(t, 4); m.c = misto('#5a2fb0', '#d99aff', np.clip(.15 + .85 * T, 0, 1)); m.mat(FRONDA).luce(.12 + .45 * T ** 2); L.append(m)
    return unisci(L).vento(lambda p: .5 * np.clip((c[:, 1].max() - p[:, 1]) / l[1], 0, 1))
RP = 7.9 # raggio del colonnato attorno alla fontana
AMP = 24. # mezza apertura di ogni ala, in gradi
def portico(nc=4, h=4.1):
    """un'ala di colonne ad arco: architrave d'ossidiana, stendardi, glicine e serrature d'oro. Origine a metà dell'arco, +z verso fuori"""
    P = []; lu = []; A0, A1 = -AMP, AMP; a_ = lambda r, y, a: np.array([r * math.sin(math.radians(a)), y, r * math.cos(math.radians(a)) - RP]); G = np.linspace(A0, A1, nc); m0, m1 = A0 - 3.2, A1 + 3.2; S = lambda *k: spazza(*k).tr(0, 0, -RP); g_ = lambda *k: giro(*k) - [0, 0, RP]
    P.append(marmo(S([(RP - .62, -.02), (RP + .62, -.02), (RP + .62, .035), (RP - .62, .035)], A0 - 5, A1 + 5, 14), (-.4, .12))); P.append(led(g_(RP - .56, .045, 16, A0 - 4.6, A1 + 4.6), VIOLA, .015)); P.append(led(g_(RP + .56, .045, 16, A0 - 4.6, A1 + 4.6), CIANO, .015))
    P.append(oss(S([(RP - .25, h), (RP + .25, h), (RP + .25, h + .34), (RP - .25, h + .34)], m0, m1, 14), .7, (h - .1, h + .5))); P.append(marmo(S([(RP - .30, h + .34), (RP + .30, h + .34), (RP + .44, h + .47), (RP + .44, h + .55), (RP - .44, h + .55), (RP - .44, h + .47)], m0 - .7, m1 + .7, 14), (h, h + .6))); P.append(oro(S([(RP - .31, h + .27), (RP - .25, h + .27), (RP - .25, h + .33), (RP - .31, h + .33)], m0, m1, 14, False)))
    for s, c in ((-1, VIOLA), (1, CIANO)): P.append(led(g_(RP + s * .275, h + .055, 18, m0 + .3, m1 - .3), c, .020))
    for g in G: P.append(colonna(h).rot('y', g).tr(*a_(RP, 0, g)))
    for i in range(nc - 1):
        g = (G[i] + G[i + 1]) / 2; P.append(drappo().tr(0, h - .10, 0).rot('y', g + 180).tr(*a_(RP, 0, g))); P.append(oro(tubo([a_(RP, h - .08, g - 4.2), a_(RP, h - .08, g + 4.2)], .026, 6))); lu.append((*[round(float(v), 3) for v in a_(RP - .6, 1.0, g)], 4.6, (1, .60, .28), .55))
        for s in (-1, 1): e = piatto(toppa(.20)); P.append(e.col('#ffd98c').luce(.55).lucido(.3).mat(PIENO).rot('y', 0 if s > 0 else 180).tr(0, h + .17, s * .256).rot('y', g).tr(*a_(RP, 0, g)))
    for k, g in enumerate((A0, A1)): P.append(frange([a_(RP - .34, h + .34, g - 2), a_(RP - .40, h + .30, g + (9 if k == 0 else -9))], k + 1, 13)); P.append(frange([a_(RP + .34, h + .34, g - 2), a_(RP + .40, h + .30, g + (9 if k == 0 else -9))], k + 7, 9))
    LUCI['portico'] = lu; return ao(unisci(P), 2.2, 40, passo=.03, mxs=2, forza=.85)
def vasca(r=.95, h=.44):
    """vasca tonda per un albero: marmo, filo di luce sotto il labbro, terra e fiorellini"""
    P = [marmo(tornio(raccorda([(r * .86, 0), (r * .90, .05), (r * .93, h * .55), (r, h * .62), (r, h), (r * .84, h), (r * .82, h - .09)], [0, .02, .02, .03, .03, .02, 0], 2), 30, 40), (-.1, h + .1)), led(giro(r * .955, h * .53, 26), VIOLA, .018, True), tornio([(r * .83, h - .08), (r * .5, h - .03), (0, h - .02)], 18, 60).col('#1c1a3c', '#2a2f5c').mat(ERBA)]
    g = np.random.default_rng(3)
    for i in range(9): a = i * 2.39996; q = r * .82 * math.sqrt((i + 3.5) / 12.5); f = Pi.corolla(5, .062, .050, 16, .12, n=2).tinta(0).col(['#ff8fe0', '#8fe9ff', '#ffe9a8'][i % 3]).luce(.55).mat(PELO); P.append(f.rot('x', 14).rot('y', g.uniform(0, 360)).tr(q * math.cos(a), h + g.uniform(.04, .11), q * math.sin(a)))
    P.append(Pi.ciuffo(3, 9, .30, .30).tr(r * .45, h - .06, r * .30)); P.append(Pi.ciuffo(5, 9, .26, .30).tr(-r * .42, h - .06, -r * .32)); LUCI['vasca'] = [(0, .5, 0, 3.0, (.62, .34, 1), .55)]; return ao(unisci(P), .8, 32, passo=.01, mxs=2)
def fioriera(l=2.3, w=.72, h=.46):
    """fioriera lunga con lavanda e siepe bassa"""
    R = lambda a, b, r: rett(a, b, r, 4); P = [lastra(R(l * .94, w * .84, .16), h * .62, .015).rot('x', -90).tr(0, 0, 0)]; oss(P[0]); q = R(l, w, .22); m = lastra(q, h * .40, .03, [R(l - .22, w - .22, .13)[::-1]], seg=1).rot('x', -90).tr(0, h * .60, 0); P.append(marmo(m, (0, h))); e = np.c_[R(l * .975, w * .93, .19), np.zeros(len(q))][:, [0, 2, 1]]; P.append(led(e * [1, 0, -1] + [0, h * .56, 0], CIANO, .015, True)); P.append(lastra(R(l - .2, w - .2, .13), .02, 0).rot('x', -90).tr(0, h - .10, 0).col('#1c1a3c').mat(ERBA))
    for i in range(5): P.append(Y.lavanda(5, .42, .16, i + 1, '#7a4be0', '#d5b0ff').tr(-l * .38 + l * .19 * i, h - .10, .02 * (-1) ** i))
    for m in P[-5:]: m.e[:, 2] = np.where(m.e[:, 0] == PELO, .35, m.e[:, 2])
    LUCI['fioriera'] = [(0, .5, 0, 2.6, (.35, .78, 1), .45)]; return ao(unisci(P), .7, 32, passo=.01, mxs=2)
def panchina():
    """lastra d'ossidiana su due zoccoli di marmo, schienale sottile con il bordo acceso (seduta a .475)"""
    P = [oss(lastra(rett(1.72, .50, .10, 4), .085, .02, seg=1).rot('x', -90).tr(0, .39, 0), .75), led([(-.78, .378, .20), (.78, .378, .20)], VIOLA, .014), led([(-.78, .378, -.20), (.78, .378, -.20)], VIOLA, .014)]
    for x in (-.56, .56): P.append(marmo(lastra(np.array([(-.20, 0), (.20, 0), (.15, .39), (-.15, .39)]), .16, .015).rot('y', 90).tr(x - .08, 0, 0), (-.1, .5)))
    b = lastra(rett(1.56, .30, .09, 4), .045, .012).rot('x', -13).tr(0, .73, -.285); P.append(oss(b, .75)); q = np.c_[rett(1.57, .31, .095, 4), np.zeros(20)]; q = (q @ rotm('x', -13).T) + [0, .73, -.262]; P.append(led(q, CIANO, .010, True))
    for x in (-.52, .52): P.append(oro(tubo([(x, .44, -.17), (x, .60, -.262)], .020, 5)))
    return ao(unisci(P), .9, 40, passo=.01, mxs=2)
def staccionata(l=2.0):
    """ringhiera di luce: due pilastrini e tre raggi"""
    P = [oss(scatola(l, .07, .10, .015).tr(0, 0, 0))]
    for x in (-l / 2 + .05, l / 2 - .05): P += [oss(tornio(raccorda([(.075, 0), (.075, .05), (.048, .09), (.044, .64)], .015, 2), 8, 40).tr(x, 0, 0)), oro(tornio([(.046, .60), (.062, .63), (.046, .66)], 8, 60).tr(x, 0, 0)), sfera(.050, 8, .05).tr(x, .70, 0).col('#e8d4ff').luce(1.).mat(PIENO)]
    for y, c in ((.22, VIOLA), (.38, '#7f8cff'), (.54, CIANO)): P.append(led([(-l / 2 + .07, y, 0), (l / 2 - .07, y, 0)], c, .013))
    return unisci(P)
def cassa(s=.6):
    """cassa merci: spigoli scuri, lati incassati, giunture accese"""
    P = [oss(scatola(s, s, s, .035, 1), .5)]
    for a in (0, 90, 180, 270): e = lastra(rett(s * .74, s * .74, .06, 2), .014, 0).tr(0, s / 2, s / 2 - .004).rot('y', a).col('#4a3c78', '#6a58a4').mat(METALLO).lucido(.4); P.append(e); q = np.c_[rett(s * .76, s * .76, .065, 2), np.zeros(12)] + [0, s / 2, s / 2 + .004]; P.append(led(q, VIOLA if a % 180 else CIANO, .009, True).rot('y', a)); P.append(piatto(toppa(.17)).col('#ffd98c').luce(.6).mat(PIENO).tr(0, s * .53, s / 2 + .014).rot('y', a))
    P.append(led(np.c_[rett(s * .60, s * .60, .05, 2), np.zeros(12)][:, [0, 2, 1]] + [0, s + .002, 0], CIANO, .009, True)); return ao(unisci(P), .6, 32)
def barile(r=.30, h=.80):
    """cella d'energia: nucleo che brilla fra due testate"""
    P = [oss(tornio(raccorda([(r * .9, 0), (r, .04), (r, .15), (r * .84, .19)], .02, 2), 16, 40)), oss(tornio(raccorda([(r * .84, h - .19), (r, h - .15), (r, h - .04), (r * .86, h), (r * .5, h), (0, h)], .02, 2), 16, 40)), tornio([(r * .76, .17), (r * .76, h - .17)], 14).col('#46d8ff', '#b48aff').luce(.92).mat(PIENO), oro(tornio([(r * 1.0, .085), (r * 1.035, .095), (r * 1.0, .105)], 16, 40)), oro(tornio([(r * 1.0, h - .105), (r * 1.035, h - .095), (r * 1.0, h - .085)], 16, 40))]
    P += [oss(scatola(.045, h - .30, .05, .01).tr(0, .15, r * .84).rot('y', a)) for a in range(0, 360, 60)]; LUCI['barile'] = [(0, .5, 0, 2.2, (.35, .75, 1), .5)]; return ao(unisci(P), .5, 32)
def cassetta_posta():
    """guscio lucido su uno stelo con l'anello acceso; lo sportello prende il colore del tetto"""
    P = [oss(tornio(raccorda([(.15, 0), (.15, .04), (.05, .08), (.034, .80)], .02, 2), 10, 40)), led(giro(.152, .055, 14), CIANO, .010, True), marmo(lastra(Y_portale(.38, .40), .46, .04, seg=2, liscio=50).tr(0, .80, -.23), (.6, 1.3)), slot(lastra(Y_portale(.30, .31), .02, .005).tr(0, .835, .232), 4, .5).mat(PIENO).lucido(.55)]; P.append(led([(-.085, 1.035, .262), (.085, 1.035, .262)], AMBRA, .009)); P.append(piatto(toppa(.095)).col('#fff0cf').luce(.7).mat(PIENO).tr(0, .935, .256)); P.append(led([(.205, .98, .05), (.205, 1.27, .05)], ROSA, .013)); return ao(unisci(P), .6, 32, passo=.004, mxs=2)
def Y_portale(w, h, n=8): r = w / 2; return np.r_[[(-r, 0), (r, 0)], arco(r, 0, 180, n, (0, h - r))]
def cartello(n=2):
    """segnavia: stelo d'ossidiana e frecce di vetro scuro col contorno al neon"""
    P = [oss(tornio(raccorda([(.13, 0), (.13, .04), (.05, .10), (.038, 1.72), (.0, 1.76)], .02, 2), 10, 40)), led(giro(.134, .055, 14), VIOLA, .010, True), oro(tornio([(.040, 1.60), (.058, 1.63), (.040, 1.66)], 10, 40)), sfera(.055, 8).tr(0, 1.80, 0).col('#e8d4ff').luce(1.).mat(PIENO)]
    for i in range(n):
        s = -1 if i % 2 else 1; q = np.array([(-.10, -.13), (.54, -.13), (.72, 0), (.54, .13), (-.10, .13)]) * [s, 1]; M0 = lambda m: m.rot('y', -18 * s + 10 * i).tr(0, 1.36 - .34 * i, .03); P.append(M0(oss(lastra(q, .05, .01), .8))); e = raccorda(np.c_[q * [.985, .96], np.full(5, .055)], .02, 2) if False else np.c_[q * .97, np.full(5, .056)]; P.append(M0(led(e, (CIANO, ROSA)[i % 2], .011, True))); c = np.array([(.10, .05), (.20, 0), (.10, -.05)]) * [s, 1]
        for k in range(3): P.append(M0(led(np.c_[c + [s * (.06 + .13 * k), 0], np.full(3, .058)], ('#e9fbff', '#ffe4f6')[i % 2], .010)))
    LUCI['cartello'] = [(0, 1.3, .4, 2.6, (.6, .55, 1), .5)]; return ao(unisci(P), .8, 32, passo=.01, mxs=2)
def stendardo_palo():
    P = [marmo(tornio(raccorda([(.24, 0), (.24, .10), (.15, .15), (.14, .26), (.05, .34)], .02, 2), 12, 40)), led(giro(.245, .075, 16), VIOLA, .012, True), oro(tubo([(0, .30, 0), (0, 3.62, 0)], [.045, .032], 8)), oro(tubo([(-.60, 3.40, 0), (.60, 3.40, 0)], .026, 6)), oro(unisci([sfera(.055, 8).tr(s * .62, 3.40, 0) for s in (-1, 1)])), drappo(1.0, 2.25).tr(0, 3.36, .06), sfera(.085, 10).tr(0, 3.70, 0).col('#ffe0a0').luce(1.).mat(PIENO)]; LUCI['stendardo'] = [(0, 2.4, .5, 3.4, (.62, .34, 1), .5)]; return ao(unisci(P), 1.2, 32, passo=.01, mxs=2)
# ---- lettere al neon: tratti in una casella alta 1 -----------------------------------------------------------------------------
_c = [(.62, .80), (.50, .95), (.31, 1), (.12, .92), (.02, .72), (0, .5), (.02, .28), (.12, .08), (.31, 0), (.50, .05), (.62, .20)]; _u = [(.31, 1), (.50, .95), (.60, .78), (.62, .5), (.60, .22), (.50, .05), (.31, 0), (.12, .05), (.02, .22), (0, .5), (.02, .78), (.12, .95), (.31, 1)]
SEGNI = dict(Γ=(.52, [(0, 0), (0, 1), (.52, 1)]), P=(.58, [(0, 0), (0, 1), (.36, 1), (.53, .92), (.58, .75), (.53, .58), (.36, .49), (0, .49)]), N=(.62, [(0, 0), (0, 1), (.62, 0), (.62, 1)]), C=(.62, _c), A=(.66, [(0, 0), (.33, 1), (.66, 0)], [(.13, .36), (.53, .36)]), T=(.62, [(0, 1), (.62, 1)], [(.31, 1), (.31, 0)]), G=(.62, _c + [(.62, .46), (.36, .46)]), M=(.78, [(0, 0), (0, 1), (.39, .36), (.78, 1), (.78, 0)]), H=(.60, [(0, 0), (0, 1)], [(.6, 0), (.6, 1)], [(0, .5), (.6, .5)]), O=(.62, _u), D=(.62, [(0, 0), (0, 1), (.28, 1), (.50, .92), (.61, .72), (.62, .5), (.61, .28), (.50, .08), (.28, 0), (0, 0)]), L=(.54, [(0, 1), (0, 0), (.54, 0)]), I=(.0, [(0, 0), (0, 1)]), E=(.55, [(.55, 1), (0, 1), (0, 0), (.55, 0)], [(0, .52), (.46, .52)]), R=(.60, [(0, 0), (0, 1), (.36, 1), (.55, .92), (.60, .76), (.55, .60), (.36, .50), (0, .50)], [(.30, .50), (.60, 0)]), F=(.54, [(0, 0), (0, 1), (.54, 1)], [(0, .52), (.44, .52)]), B=(.60, [(0, .52), (.34, .52), (.52, .62), (.56, .77), (.50, .93), (.34, 1), (0, 1), (0, 0), (.36, 0), (.54, .08), (.60, .26), (.52, .44), (.34, .52)]), U=(.60, [(0, 1), (0, .28), (.08, .08), (.30, 0), (.52, .08), (.60, .28), (.60, 1)]), S=(.58, [(.56, .82), (.44, .97), (.26, 1), (.08, .93), (.01, .76), (.08, .60), (.29, .51), (.50, .42), (.58, .25), (.50, .07), (.30, 0), (.12, .03), (0, .18)]),
             Λ=(.66, [(0, 0), (.33, 1), (.66, 0)]), Σ=(.60, [(.60, 1), (0, 1), (.36, .52), (0, 0), (.60, 0)]), Ω=(.70, [(0, 0), (.22, 0), (.06, .28), (.0, .58), (.10, .88), (.35, 1), (.60, .88), (.70, .58), (.64, .28), (.48, 0), (.70, 0)]), Δ=(.72, [(0, 0), (.36, 1), (.72, 0), (0, 0)]), Ψ=(.66, [(0, 1), (0, .62), (.10, .44), (.33, .36), (.56, .44), (.66, .62), (.66, 1)], [(.33, 1), (.33, 0)]), Φ=(.70, [(.35, .82), (.58, .74), (.70, .5), (.58, .26), (.35, .18), (.12, .26), (0, .5), (.12, .74), (.35, .82)], [(.35, 1), (.35, 0)]), Ξ=(.58, [(0, 1), (.58, 1)], [(.08, .5), (.50, .5)], [(0, 0), (.58, 0)]))
def scritta(testo, h=.4, c=VIOLA, r=.014, passo=.26, giu=False):
    """parola in tubi al neon nel piano z=0, centrata; giu = lettere una sotto l'altra"""
    P = []; x = 0.; L = [SEGNI[k] for k in testo]; tot = sum(l[0] for l in L) + passo * (len(L) - 1)
    for i, l in enumerate(L):
        for t in l[1:]: q = np.asarray(t, 'f8') * h; ox, oy = (-l[0] * h / 2, ((len(L) - 1) / 2 - i) * h * 1.32 - h / 2) if giu else (x * h - tot * h / 2, -h / 2); P.append(led(np.c_[q[:, 0] + ox, q[:, 1] + oy, 0 * q[:, 0]], c if isinstance(c, str) else c[i % len(c)], r, False, 5))
        x += l[0] + passo
    return unisci(P)
GATTO = np.array([(-.50, .02), (-.52, .58), (-.24, .34), (0, .37), (.24, .34), (.52, .58), (.50, .02), (.42, -.24), (.22, -.40), (0, -.44), (-.22, -.40), (-.42, -.24)]) # muso di Nebula, segno del marchio
def gatto(h=.4, c=ROSA, r=.014): k = h; P = [led(np.c_[GATTO * k, np.zeros(12)], c, r, True, 5)]; P += [led(np.c_[np.array([(s * .30, .06), (s * .20, -.06), (s * .10, .06)]) * k, np.zeros(3)], '#ffffff', r * .9) for s in (-1, 1)]; return unisci(P)
def totem(testo='NCAT', col=(VIOLA, CIANO, ROSA, AMBRA), h=3.2, nome='totem'):
    """insegna verticale a due facce: lastra d'ossidiana, contorno acceso, parola al neon"""
    w = .74; s = np.r_[rett(w, .1, .0, 1)[:0], [(-w / 2, 0), (w / 2, 0)], arco(w / 2, 0, 180, 12, (0, h - w / 2))]; P = [marmo(lastra(rett(1.0, .52, .10, 3), .14, .03).rot('x', -90)), led(np.c_[rett(1.02, .54, .11, 3), np.zeros(16)][:, [0, 2, 1]] + [0, .075, 0], VIOLA, .012, True), oss(lastra(s, .16, .025, seg=1, liscio=40).tr(0, .12, -.08), .8)]; e = np.r_[[(-w / 2 + .05, .06), (w / 2 - .05, .06)], arco(w / 2 - .05, 0, 180, 12, (0, h - w / 2))]
    for d in (0, 180): P.append(led(np.c_[e, np.full(len(e), .086)] + [0, .12, 0], VIOLA, .013, True).rot('y', d)); P.append(scritta(testo, .40, col, .017, giu=True).tr(0, h * .46, .10).rot('y', d)); P.append(gatto(.36, ROSA, .014).tr(0, h - .34, .10).rot('y', d))
    LUCI[nome] = [(0, 1.6, s_, 4.2, (.66, .38, 1), .75) for s_ in (.8, -.8)]; return ao(unisci(P), .9, 32, passo=.01, mxs=2)
def candele(n=11, w=2.0, h=.80, seme=4):
    """grafico a candele (solo un disegno): sale, inciampa, riparte"""
    g = np.random.default_rng(seme); L = []; y = .10; X = np.linspace(-w / 2, w / 2, n); pun = []
    for i, x in enumerate(X):
        d = g.uniform(.05, .17) * (1 if i not in (3, 4, 7) else -.75); a, b = y, y + d; y = b; c = '#58f0c8' if d > 0 else '#ff6fb0'; lo, hi = min(a, b), max(a, b); e = w / n * .30; q = cubo(e * 2, hi - lo, e * 1.2).tr(x, lo, 0); L.append(_o(q, 1, c, .85, .30)); L.append(_o(q.copia(), 3, c, .30, .30)); L.append(filo(np.array([(x, lo - .05, 0), (x, hi + .06, 0)]), c, .006, .95, giro=.30, seg=3)); pun.append((x, hi + .11, 0))
    L.append(filo(curva(pun, 3), '#ffe39a', .008, .95, giro=.30)); k = pun[-1]; L.append(filo(np.array([(k[0] - .10, k[1] + .02, 0), (k[0] + .02, k[1] + .06, 0), (k[0] + .0, k[1] - .07, 0)]), '#ffe39a', .008, .95, giro=.30)); m = unisci(L); return m
def olo_candele(): return candele()
def olo_fascio():
    """dal cuore della fontana un fascio sale fino alla sfera degli occhi"""
    L = [_o(griglia(lambda u, v: np.stack([(.10 + .50 * np.abs(v) ** 1.4) * np.cos(u * 2 * math.pi), .95 * v, (.10 + .50 * np.abs(v) ** 1.4) * np.sin(u * 2 * math.pi)], 1), 28, 3), 2, '#b88cff', .60, .5, 1)]
    for y, r in ((.10, .17), (.30, .27), (.56, .42)): L.append(filo(cerchio(r, y, 28), ('#8fe9ff', '#c9a2ff', '#ffcf8a')[int(y * 4)], .006, .75, True, .62, 0, 3))
    return unisci(L)
def olo_anelli(): # tre anelli che girano, per il pannello e per le insegne
    return unisci([filo(cerchio(q, 0, 40, I), c, .008, .95, True, .58, 0, 3) for q, I, c in ((.40, (24, 0), Y.CIANO), (.50, (-18, 22), '#c58bff'), (.60, (8, -26), '#ffcf7a'))])
Y.OLOGRAMMI.update(candele=olo_candele, anelli=olo_anelli, fascio=olo_fascio)
def bacheca():
    """pannello dell'andamento: lo schermo (1.9 x 1.2 m, centro a 1.62) lo disegna il gioco; sopra, le candele in ologramma"""
    P = [marmo(lastra(rett(2.9, .95, .16, 4), .16, .035, seg=1).rot('x', -90), (-.1, .3)), led(np.c_[rett(2.92, .97, .17, 4), np.zeros(20)][:, [0, 2, 1]] + [0, .085, 0], VIOLA, .014, True)]
    q = rett(2.34, 1.62, .16, 5); P.append(oss(lastra(q, .15, .03, seg=1, liscio=40).tr(0, 1.64, -.07), .8)); P.append(lastra(rett(2.10, 1.36, .08, 3), .012, 0).tr(0, 1.64, .078).col('#120d2c').luce(.2)); e = np.c_[rett(2.22, 1.50, .13, 5), np.full(24, .088)] + [0, 1.64, 0]; P.append(led(e, CIANO, .012, True)); P.append(led(e * [1, 1, 0] + [0, 0, -.078], VIOLA, .012, True))
    for s in (-1, 1): P.append(oro(tubo([(s * .82, .14, -.02), (s * .92, .90, -.02)], [.055, .045], 8))); P.append(marmo(lastra(np.array([(0, 0), (.20, .10), (.20, 1.75), (.06, 2.02), (0, 2.02)]) * [s, 1], .20, .02).tr(s * 1.19, .62, -.10), (.6, 2.8))); P.append(led([(s * 1.30, .82, .104), (s * 1.30, 2.36, .104)], AMBRA, .013))
    P.append(oro(tornio(raccorda([(.0, 0), (.18, 0), (.20, .05), (.13, .09), (0, .09)], .02, 2), 14, 40).tr(0, 2.44, 0))); P.append(piatto(toppa(.16)).col('#ffd98c').luce(.6).mat(PIENO).tr(0, .60, .10) if False else piatto(toppa(.15)).tr(0, 2.33, .092).col('#ffd98c').luce(.7).mat(PIENO))
    OLO['bacheca'] = [('candele', 0, 2.72, 0, 1., 0)]; LUCI['bacheca'] = [(0, 1.3, .9, 4.2, (.55, .60, 1), .95), (0, 1.3, -.8, 3., (.66, .38, 1), .5)]; return ao(unisci(P), 1.4, 40, passo=.02, mxs=2)
# ---- ponti ------------------------------------------------------------------------------------------------------------------
def ponte_luce(L=15.0, larg=1.7, calo=.55):
    """passerella sospesa: lastre scure col bordo acceso, parapetto di raggi, piloni con la lanterna; la fisica usa la stessa curva"""
    y = lambda z: -calo * 4 * (z / L) * (1 - z / L); P = []; n = 20
    for i in range(n): z = (i + .5) * L / n; inc = math.degrees(math.atan(-calo * 4 / L * (1 - 2 * z / L))); m = lastra(np.array([(-larg / 2, -.0), (-larg / 2 + .09, -.29), (larg / 2 - .09, -.29), (larg / 2, 0), (larg / 2 - .09, .29), (-larg / 2 + .09, .29)]) * [1, L / n / .62], .08, .015).rot('x', -90).tr(0, -.08, 0).rot('x', -inc).tr(0, y(z), z); P.append(oss(m, .8) if i % 4 else m.col('#3b2a6a', '#5a45a0').mat(PIENO).lucido(.8))
    Z = np.linspace(0, L, 21); yz = np.array([y(z) for z in Z])
    for s in (-1, 1):
        x = s * (larg / 2 + .03); c = CIANO if s > 0 else VIOLA; P.append(led(np.c_[np.full(21, x), yz - .045, Z], c, .024)); P.append(oss(tubo(np.c_[np.full(21, x), yz - .10, Z], .045, 5)))
        for k, q in ((.42, .010), (.80, .017)): P.append(led(np.c_[np.full(21, x), yz * (1 - .18 * k) + k, Z], c, q))
        for i in range(1, 10): z = L / 10 * i; P.append(oss(tubo([(x, y(z) - .08, z), (x, y(z) * .85 + .83, z)], .020, 5)))
        for z in (0, L): P.append(marmo(tornio(raccorda([(.20, -.5), (.20, .10), (.13, .18), (.12, 1.16), (.17, 1.22), (.17, 1.30), (0, 1.34)], .02, 2), 12, 30).tr(x, 0, z), (-.3, 1.5))); P.append(led(giro(.205, .06, 14) + [x, 0, z], AMBRA, .013, True)); P.append(sfera(.13, 10, .15).tr(x, 1.47, z).col('#ffd08a').luce(1.).mat(PIENO))
    LUCI['ponte'] = [(s * 1.05, 1.1, z, 4.2, (1, .66, .32), .85) for s in (-1, 1) for z in (0, L)] + [(0, .4, z, 3.4, (.48, .60, 1), .65) for z in (L * .2, L * .4, L * .6, L * .8)]; return ao(unisci(P), 1.2, 32, False, passo=.02, mxs=2)
def ponte_arco(L=6.2, larg=2.7, alza=.75):
    """ponte ad arco di marmo sul fiume, piano lucido e bordi di luce"""
    n = 16; Z = np.linspace(-L / 2, L / 2, n + 1); y = lambda z: alza * np.cos(z / L * math.pi); est = np.c_[Z, y(Z)]; r = L / 2 - .95; int_ = [(r * math.cos(a), -.95 + 1.22 * math.sin(a)) for a in np.linspace(0, math.pi, 14)]; P = [marmo(lastra(np.r_[est, [(L / 2, -.95)], int_, [(-L / 2, -.95)]], larg, .04, liscio=40).tr(0, 0, -larg / 2).rot('y', -90), (-1., .9))]; g = griglia(lambda u, v: np.stack([(u - .5) * (larg - .3), y((v - .5) * L) + .02, (v - .5) * L], 1), 1, n, uv=(larg / 1.8, L / 1.8)); g.n = np.abs(g.n); P.append(oss(verso(g), .85))
    for s in (-1, 1):
        x = s * (larg / 2 - .06); mu = np.r_[est + [0, .46], (est + [0, -.05])[::-1]]; P.append(marmo(lastra(mu, .22, .04, liscio=40, seg=1).tr(0, 0, -.11).rot('y', -90).tr(x, 0, 0), (-.2, 1.4))); 
        for f, c in ((-.125, CIANO), (.125, VIOLA)): P.append(led(np.c_[np.full(n + 1, x + f * s * -1), est[:, 1] + .30, Z], c, .014))
        for i in range(1, 6): z = -L / 2 + L / 6 * i; P.append(piatto(toppa(.26)).col('#ffc777').luce(.85).mat(PIENO).rot('y', 90 * s).tr(x + s * .118, float(y(z)) + .16, z))
        for z in (-L / 2, L / 2): P.append(marmo(scatola(.46, .98, .46, .05, 1).tr(x, -.22, z), (-.3, 1.))); P.append(oro(scatola(.38, .05, .38, .01).tr(x, .76, z))); P.append(sfera(.15, 10, .17).tr(x, .96, z).col('#ffd08a').luce(1.).mat(PIENO)); P.append(led(np.c_[rett(.47, .47, .05, 2), np.zeros(12)][:, [0, 2, 1]] + [x, .30, z], AMBRA, .011, True))
    LUCI['ponte_pietra'] = [(s * larg / 2, 1.1, z, 4.0, (1, .66, .32), .85) for s in (-1, 1) for z in (-L / 2, L / 2)]; return ao(unisci(P), 1.6, 40, False, passo=.04, mxs=2)
def molo(L=11., larg=2.3):
    P = []; n = 9
    for i in range(n): P.append((lambda m: oss(m, .8) if i % 3 else m.col('#3b2a6a', '#5a45a0').mat(PIENO).lucido(.8))(lastra(rett(larg, L / n - .05, .06, 2), .10, .015).rot('x', -90).tr(0, -.10, (i + .5) * L / n)))
    for s in (-1, 1):
        x = s * (larg / 2 + .02); P.append(led([(x, -.05, .02), (x, -.05, L)], CIANO if s > 0 else VIOLA, .024)); P.append(oss(scatola(.12, .14, L, .02).tr(s * (larg / 2 - .16), -.25, L / 2)))
        for z in np.arange(.4, L + .1, 2.55): P.append(marmo(tornio(raccorda([(.15, -3.4), (.15, .26), (.11, .34), (0, .36)], .03, 2), 10, 30).tr(x, 0, z), (-1.4, .5))); P.append(led(giro(.156, .16, 12) + [x, 0, z], AMBRA, .013, True))
        P.append(oss(tubo([(x, .30, L - .5), (x, .92, L - .5)], .028, 6))); P.append(sfera(.12, 10, .14).tr(x, 1.03, L - .5).col('#ffd08a').luce(1.).mat(PIENO))
    P.append(led([(-larg / 2, -.05, L + .01), (larg / 2, -.05, L + .01)], ROSA, .022)); LUCI['molo'] = [(s * 1.1, 1.0, L - .4, 4.4, (1, .66, .32), 1.) for s in (-1, 1)] + [(0, .3, L * .4, 3.2, (.5, .6, 1), .5)]; return ao(unisci(P), 1.2, 32, False, passo=.03, mxs=2)
# ---- fontana e sfera dei cento occhi -------------------------------------------------------------------------------------------
def fontana():
    """vasca d'agorà in marmo e ossidiana con i fili di luce; sopra ci galleggia la sfera dei cento occhi (js/motore/occhi.js) e l'acqua si muove (js/motore/acqua.js)"""
    P = [marmo(tornio(raccorda([(2.24, -.02), (2.24, .045), (2.04, .055), (2.0, .30), (1.96, .46), (1.70, .46), (1.62, .40), (1.60, .16), (0, .14)], [0, .015, .02, .05, .04, .04, .04, .03, 0], 2), 48, 30), (-.2, .5)), led(giro(2.10, .062, 44), VIOLA, .020, True), oss(tornio([(2.022, .13), (2.05, .15), (2.045, .25), (2.012, .27)], 48, 40), .7), oro(tornio([(2.0, .355), (2.022, .37), (1.995, .385)], 48, 40)), led(giro(1.655, .425, 40), CIANO, .016, True), tornio([(1.62, .34), (0, .34)], 40).col('#5a5cf0').luce(.26).lucido(1.)]
    for a in range(0, 360, 30): P.append(piatto(toppa(.115)).col('#ffd98c').luce(.62).lucido(.3).mat(PIENO).tr(0, .20, 2.052).rot('y', a + 15))
    P.append(oss(tornio(raccorda([(.42, .14), (.42, .42), (.24, .62), (.20, 1.0), (.34, 1.14), (.70, 1.27)], .05, 2), 28, 30), .7)); P.append(marmo(tornio(raccorda([(.70, 1.265), (.80, 1.31), (.82, 1.40), (.74, 1.42), (.3, 1.32), (0, 1.32)], .02, 2), 32, 40), (1.0, 1.45))); P.append(oro(tornio([(.215, .78), (.245, .81), (.215, .84)], 20, 40))); P.append(oro(tornio([(.425, .40), (.45, .425), (.42, .45)], 24, 40))); P.append(led(giro(.775, 1.285, 28), VIOLA, .014, True)); P.append(tornio([(.74, 1.385), (0, 1.385)], 28).col('#6f6cff').luce(.34).lucido(1.))
    P.append(oro(tornio(raccorda([(.17, 1.32), (.15, 1.42), (.10, 1.47), (.12, 1.56), (.085, 1.58), (.07, 1.53), (0, 1.52)], .015, 2), 16, 40))); P.append(tornio([(.078, 1.555), (0, 1.565)], 12).col('#f2dcff').luce(1.).mat(PIENO))
    for a in (0, 120, 240): P.append(oro(tubo(curva([(.13, 1.50, 0), (.27, 1.60, 0), (.30, 1.78, 0), (.24, 1.92, 0)], 5), [.030, .026, .018, .006], 6).rot('y', a)))
    OLO['fontana'] = [('fascio', 0, 1.56, 0, 1., 0)]; LUCI['fontana'] = [(0, 1.0, 0, 5.0, (.52, .50, 1), .85)]; return ao(unisci(P), 1.8, 40, passo=.02, mxs=2)
SFERA_Y, SFERA_R = 3.42, .98 # centro (dal suolo della piazza) e raggio della sfera
def occhi(seme=5):
    """i posti dei cento occhi: [x, y, z, raggio angolare, giro]; il primo è quello grande e guarda avanti. Le palpebre sono ellissi larghe 1 e alte .72"""
    g = np.random.default_rng(seme); r = np.r_[.50, np.full(6, .275), np.full(15, .205), np.full(30, .152), np.full(48, .108)] * 1.03; n = len(r); i = np.arange(n) + .5; y = 1 - 2 * i / n; a = i * 2.39996; C = np.c_[np.sqrt(1 - y * y) * np.cos(a), y, np.sqrt(1 - y * y) * np.sin(a)][g.permutation(n)]; C[0] = (0, .02, 1.)
    for k in range(6): b = math.radians(60 * k + 30); C[1 + k] = norm(np.array([math.cos(b) * .85, math.sin(b) * .66, .62]))
    for it in range(1500):
        T = norm(np.cross([0, 1., 0], C + [1e-6, 0, 0])); B = np.cross(C, T); D = C[None] - C[:, None]; h = np.einsum('ijk,ik->ij', D, T); v = np.einsum('ijk,ik->ij', D, B) / .74; d = np.sqrt(h * h + v * v) + 1e-9; vis = (C @ C.T) > .1; m = r[:, None] + r[None] + .020; ov = np.where(vis, np.maximum(0, m - d), 0); np.fill_diagonal(ov, 0); w = r[None] ** 2 / (r[:, None] ** 2 + r[None] ** 2); F = -(((h / d) * ov * w)[..., None] * T[:, None] + ((v / d) * ov * w)[..., None] * B[:, None]).sum(1); C += F * .55; C[0] = (0, .02, 1.); C = norm(C)
    print('occhi', n, 'sovrapposti', int((ov > .03).sum() // 2), 'massimo', round(float(ov.max()), 3)); return np.c_[C, r, g.uniform(-.16, .16, n) * (np.arange(n) > 6)].astype('f4')
def armilla(R=1.38, w=.085, col=AMBRA, n=60, leggera=False):
    """anello di bronzo che gira attorno alla sfera: filo di luce dentro, borchie e una lucina che corre"""
    sez = np.array([(-.030, -w / 2), (.030, -w / 2), (.038, 0), (.030, w / 2), (-.030, w / 2), (-.022, 0)]); P = [oro(spazza(sez + [R, 0], 0, 360, n, False))]; P.append(led(giro(R + .040, 0, n), col, .011, True, 3)); P.append(led(giro(R - .026, 0, n), col, .009, True, 3))
    if leggera: return unisci(P)
    for i in range(12): a = 30 * i; P.append(oro(tornio([(0, -1), (.87, -.5), (.87, .5), (0, 1)], 8, 100).sc(.034 if i % 3 else .056)).tr(R + .02, 0, 0).rot('y', a))
    for i in range(4): P.append(sfera(.030, 6).tr(R + .075, 0, 0).rot('y', 90 * i).col('#fff2d8').luce(1.).mat(PIENO))
    return unisci(P)
# ---- isole sospese ----------------------------------------------------------------------------------------------------------------
def roccia(R=4., H=4.6, seme=1, seg=22):
    """zolla capovolta: bordo erboso, roccia d'indaco sfaccettata che scende a punta, crepe che brillano"""
    g = np.random.default_rng(seme); y = np.array([0, -.10, -.22, -.38, -.56, -.76, -1.]); q = np.array([1., 1.0, .90, .70, .47, .25, .02]); a = np.arange(seg) / seg * 2 * math.pi; f = 1 + .16 * np.sin(a * 2 + seme) + .10 * np.sin(a * 5 + seme * 2.3); V = []
    for j in range(7): rr = R * q[j] * f * (1 + (g.normal(0, .075, seg) if j else 0)); V.append(np.c_[rr * np.sin(a) + (.10 * R * j / 6) * math.sin(seme), np.full(seg, y[j] * H) + (g.normal(0, .05 * H, seg) if 0 < j < 6 else 0), rr * np.cos(a)])
    k = np.arange(7 * seg).reshape(7, seg); A, B, C, D = k[:-1].ravel(), k[1:].ravel(), np.roll(k[1:], -1, 1).ravel(), np.roll(k[:-1], -1, 1).ravel(); V = np.concatenate(V); m = verso(M(V, np.r_[np.c_[A, B, C], np.c_[A, C, D]], norm(V * [1, .3, 1] + [0, -.2, 0]))); m.liscia(24); m.col(lambda p, n: misto(misto('#1b1850', '#4d44a0', ss(-H, 0, p[:, 1])), '#7f76d6', np.clip(n[:, 1] * .8 + .15, 0, 1) * .6)).mat(ROCCIA, 1.6).lucido(.25); bo = V[:seg]; P = [m]
    pr = np.r_[bo * [1.0, 0, 1.0] + [0, .0, 0]]; t = np.array([(1.02, -.02), (1.03, .16), (.97, .26), (.55, .34), (0, .36)]); W = np.concatenate([np.c_[pr[:, 0] * c, np.full(seg, h), pr[:, 2] * c] for c, h in t]); k = np.arange(5 * seg).reshape(5, seg); A, B, C, D = k[:-1].ravel(), k[1:].ravel(), np.roll(k[1:], -1, 1).ravel(), np.roll(k[:-1], -1, 1).ravel(); e = verso(M(W, np.r_[np.c_[A, C, B], np.c_[A, D, C]], norm(W * [.4, 0, .4] + [0, 1.2, 0]))); e.liscia(50); e.col('#1d5a6c', '#3fb8a6', (0, .4)).mat(ERBA); P.append(e); P.append(led(np.c_[pr[:, 0] * 1.035, np.full(seg, .03), pr[:, 2] * 1.035], CIANO, .035, True))
    for i in range(5): # crepe
        j = int(g.integers(seg)); q_ = [V[(r_ * seg) + (j + int(g.integers(-1, 2))) % seg] * [1.012, 1, 1.012] for r_ in range(1, 6)]; P.append(led(np.array(q_), ('#6a4dff', '#39d6ff')[i % 2], .030))
    return P, bo
def tempietto(w=2.6, l=3.4, h=1.9):
    """tempio in miniatura: gradini, sei colonne per lato lungo, frontone con la serratura accesa"""
    P = [marmo(scatola(w + .7 - .24 * i, .11, l + .7 - .24 * i, .015).tr(0, .11 * i, 0), (-.2, .4)) for i in range(3)]; y0 = .33
    for x in (-1, 1):
        for i in range(5): z = -l / 2 + .16 + (l - .32) / 4 * i; P.append(tornio([(.15, y0), (.115, y0 + .06), (.095, y0 + h - .08), (.16, y0 + h)], 10, 50).tr(x * (w / 2 - .16), 0, z).col(lambda p, n: misto('#ffbd74', MARMO1, ss(y0 - .1, y0 + 1.1, p[:, 1]))).mat(PIENO)); P[-1].luce(lambda p: .55 * (1 - ss(y0, y0 + 1.1, p[:, 1])))
    for x in (-.33, .33):
        for z in (-1, 1): P.append(tornio([(.15, y0), (.115, y0 + .06), (.095, y0 + h - .08), (.16, y0 + h)], 10, 50).tr(x, 0, z * (l / 2 - .16)).col(lambda p, n: misto('#ffbd74', MARMO1, ss(y0 - .1, y0 + 1.1, p[:, 1]))).mat(PIENO)); P[-1].luce(lambda p: .55 * (1 - ss(y0, y0 + 1.1, p[:, 1])))
    P.append(scatola(w - .9, h - .1, l - 1., .02).tr(0, y0, 0).col('#ffb35e').luce(.95).mat(PIENO)); P.append(oss(scatola(w + .10, .24, l + .10, .02).tr(0, y0 + h, 0), .7)); q = np.array([[-w / 2 - .06, y0 + h + .06, l / 2 + .06], [w / 2 + .06, y0 + h + .06, l / 2 + .06], [w / 2 + .06, y0 + h + .06, -l / 2 - .06], [-w / 2 - .06, y0 + h + .06, -l / 2 - .06]]); P.append(led(q, VIOLA, .022, True)); T = np.array([(-w / 2 - .22, 0), (w / 2 + .22, 0), (0, .78)]); P.append(marmo(lastra(T, l + .34, .03).tr(0, y0 + h + .24, -l / 2 - .17), (2., 3.6)))
    for s in (0, 180): P.append(piatto(toppa(.34)).col('#ffe0a0').luce(.9).mat(PIENO).tr(0, y0 + h + .47, l / 2 + .20).rot('y', s)); P.append(led(np.c_[T * .90 + [0, .035], np.full(3, l / 2 + .185)] + [0, y0 + h + .24, 0], AMBRA, .016, True).rot('y', s))
    return unisci(P)
def torii(w=2.6, h=2.7):
    """portale a due pilastri, laccato viola, con il filo d'ambra sotto l'architrave"""
    P = []
    for s in (-1, 1): P.append(tornio([(.20, 0), (.20, .22), (.15, .26), (.125, h)], 14, 50).col('#5b2fb4', '#9d5cff').lucido(.5).rot('z', s * 3).tr(s * w / 2, 0, 0)); P.append(oro(tornio([(.205, .20), (.225, .23), (.17, .27)], 14, 40)).rot('z', s * 3).tr(s * w / 2, 0, 0))
    c = curva([(-w * .84, h + .30, 0), (-w * .4, h + .12, 0), (w * .4, h + .12, 0), (w * .84, h + .30, 0)], 5); P.append(oss(tubo(c, .15, 6, schiaccia=1.) if False else tubo(c, .15, 8), .7)); P.append(led(c + [0, -.17, .0], AMBRA, .022)); P.append(scatola(w * 1.18, .17, .16, .02).tr(0, h - .52, 0).col('#5b2fb4', '#9d5cff').lucido(.5)); P.append(oss(scatola(.42, .46, .10, .03).tr(0, h - .36, 0)))
    for s in (0, 180): P.append(piatto(toppa(.30)).col('#ffe0a0').luce(.95).mat(PIENO).tr(0, h - .13, .06).rot('y', s))
    return unisci(P)
def pianta_isola(P, seme=2, c0='#4a2fa0', c1='#c98cf6'):
    """chioma in fiore con i colori già scelti"""
    m = Pi.nuvole(P, seme, .17); m = m.semplifica(900 / max(len(m.t), 901), .2, .3); m.liscia(62); y0, y1 = m.p[:, 1].min(), m.p[:, 1].max(); t = np.clip(.12 + .45 * ss(y0, y1, m.p[:, 1]) + .40 * np.clip(m.n[:, 1], -.3, 1), 0, 1); m.c = misto(c0, c1, t); m.s[:] = 0; m.mat(FRONDA); m.e[:, 2] = .22 * t; Pi.uvfacce(m, .95); return m.vento(.25)
def isola(tipo=1):
    """isola sospesa: 1 tempietto, 2 portale, 3 solo alberi e lanterne"""
    g = np.random.default_rng(tipo * 7); R = (4.6, 3.7, 2.7)[tipo - 1]; P, bo = roccia(R, R * 1.12, tipo * 3 + 1); y = .34; lan = lambda x, z, h=.55: [oss(tornio([(.12, y - .1), (.12, y + .10), (.05, y + .14), (.04, y + h)], 8, 40).tr(x, 0, z)), sfera(.17, 10, .20).tr(x, y + h + .14, z).col('#ffc06a').luce(1.).mat(PIENO)]
    if tipo == 1: P.append(tempietto().rot('y', 0).tr(0, y - .05, -.4)); A = [(-2.9, 0, .9, 1.9), (2.9, 0, -1.4, 1.5)]; [P.extend(lan(x, z)) for x, z in ((-1.5, 2.6), (1.5, 2.6), (3.3, 1.2), (-2.8, -2.4))]; P.append(oss(lastra(rett(1.1, 2.4, .1, 2), .04, .01).rot('x', -90).tr(0, y - .02, 2.9), .8))
    elif tipo == 2: P.append(torii().tr(0, y - .05, .5)); A = [(-1.9, 0, -1.2, 1.7), (2.0, 0, -.7, 1.25)]; [P.extend(lan(x, z)) for x, z in ((-1.0, 2.2), (1.0, 2.2), (0, -2.2))]
    else: A = [(.2, 0, -.1, 1.75)]; [P.extend(lan(x, z, .4)) for x, z in ((1.3, 1.1), (-1.3, 1.0))]
    for i, (x, _, z, r) in enumerate(A): h = 1.35 + r * .5; P.append(tubo(curva([(x, y - .2, z), (x + .12, y + h * .5, z - .05), (x - .04, y + h, z)], 4), [r * .13, r * .09, r * .07], 7).col('#231b40', '#6d5a92').mat(CORTECCIA)); P.append(pianta_isola([(x, y + h + r * .25, z, r * .78), (x + r * .55, y + h + r * .02, z + r * .25, r * .55), (x - r * .55, y + h + .05, z - r * .2, r * .58), (x - r * .05, y + h, z + r * .58, r * .52)], tipo * 5 + i, *(('#5c2a9c', '#e08cf0') if i % 2 else ('#4a2fa0', '#c390ff'))))
    for i in range(5): j = int(g.integers(len(bo))); q = bo[j] * .96; l = g.uniform(.7, 1.7); P.append(tubo([(q[0], .02, q[2]), (q[0] * 1.03, -l * .5, q[2] * 1.03), (q[0] * 1.0, -l, q[2] * 1.0)], [.05, .035, .01], 4).col('#2a8f92', '#5fe0c8').mat(FOGLIA).vento(.3)); P.append(sfera(.09, 8).tr(q[0], -l - .06, q[2]).col('#ffc06a').luce(1.).mat(PIENO))
    LUCI[f'isola{tipo}'] = []; return ao(unisci(P), 1.6, 32, passo=.08, mxs=2, forza=.8)
