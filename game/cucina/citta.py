# La città attorno al Rift: i grattacieli che spuntano oltre le mura. Qui i modelli e la pianta della corona; il gioco li riunisce a spicchi (js/motore/citta.js).
# uv = metri / 4 (giro della facciata, altezza). extra = (tipo, tono, luce, rosso che lampeggia): 0 finestre a griglia, 1 strisce verticali, 2 muro liscio, 3 insegna accesa, 4 piani accesi, 5 tubo acceso:
# un nastro largo zero che lo shader allarga verso chi guarda (normale = verso, tono = lato, a = mezzo spessore in metri).
# slot: 1 e 2 = i due colori dei tubi della torre, 3 = luce delle finestre. y = 0 è il suolo apparente, sotto si va a FONDO e ci pensa la foschia.
import sys
from forme import *
import arredi as A
from arredi import gatto, toppa, giro
FONDO = -46.
def tipo(m, t, tono=.12, luce=0., slot=0, lampo=0.): m.e[:] = (t, tono, luce, lampo); m.s[:] = slot; return m
def tubo_(P, k=1, r=.16, chiuso=False, seg=0, c='#ffffff', lampo=0.): m = nastro_olo(P, r, chiuso, 1., .5); m.a[:] = np.clip(m.u[:, 1], .004, 1); m.u[:] = 0; l = m.e[:, 2].copy(); tipo(m.col(c), 5, 0., 1., k, lampo); m.e[:, 1] = l; return m
def segno(m, k=0): return tipo(m, 3, 1., 1., k)
def fusto(S, P, t=0, tono=.12, tetto=True, slot=3, luce=0.):
    """una sezione chiusa S (x, z) che sale lungo P = [(quota, scala, giro)]"""
    S = np.asarray(S, 'f8'); ar = np.sum(S[:, 0] * np.roll(S[:, 1], -1) - np.roll(S[:, 0], -1) * S[:, 1]); S = S[::-1] if ar > 0 else S; n = len(S); C = np.r_[S, S[:1]]; per = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; V = []; U = []; T = []; b = np.arange(n)
    for k, (y, s, *g) in enumerate(P): a = math.radians(g[0]) if g else 0.; c, i = math.cos(a), math.sin(a); V.append(np.c_[(C[:, 0] * c - C[:, 1] * i) * s, np.full(n + 1, y), (C[:, 0] * i + C[:, 1] * c) * s]); U.append(np.c_[per / 4, np.full(n + 1, y / 4.)])
    for k in range(len(P) - 1): q = k * (n + 1) + b; w = q + n + 1; T += [np.c_[q, q + 1, w + 1], np.c_[q, w + 1, w]]
    m = tipo(M(np.concatenate(V), np.concatenate(T), None, np.concatenate(U)), t, tono, luce, slot).col('#ffffff'); L = [m]
    if tetto: q = V[-1][:-1]; k = len(q); L.append(tipo(M(np.r_[q, [q.mean(0)]], np.c_[np.arange(k), (np.arange(k) + 1) % k, np.full(k, k)]), 2, tono + .10))
    return unisci(L)
def gira(prof, seg=20, t=2, tono=.12, slot=0, luce=0., ang=40):
    """solido di rotazione con le stesse coordinate di facciata"""
    m = tornio(prof, seg, ang); r = max(p[0] for p in prof); m.u = np.c_[(np.arctan2(m.p[:, 0], m.p[:, 2]) / (2 * math.pi) + .5) * 2 * math.pi * r / 4, m.p[:, 1] / 4]; return tipo(m.col('#ffffff'), t, tono, luce, slot)
def cornicione(S, y, k=1, r=.16, s=1.02): S = np.asarray(S) * s; return tubo_(np.c_[S[:, 0], np.full(len(S), y), S[:, 1]], k, r, True)
def liscio(w, h, d, tono=.12): return tipo(cubo(w, h, d).col('#ffffff'), 2, tono)
def antenna(x, y, z, h, r=.30): t = y + h; return unisci([tipo(tubo([(x, y, z), (x, y + h * .6, z), (x, t, z)], [r, r * .5, .06], 3, False).col('#ffffff'), 2, .3), tubo_([(x, t - .42, z), (x, t - .20, z), (x, t + .20, z), (x, t + .42, z)], 0, [.12, .42, .42, .12], c='#ff5a6e', lampo=1.)])
def cespugli(L, seme=1):
    g = np.random.default_rng(seme); P = []
    for x, y, z, r in L: P.append(tipo(tornio([(0, -.72 * r), (.9 * r, -.36 * r), (.9 * r, .36 * r), (0, .72 * r)], 6, 100).tr(x, y + r * .3, z).col(('#8a4fe0', '#c764d8', '#3f9fb4', '#6a62e0')[g.integers(4)]), 2, .0, .55))
    return unisci(P)
def quadro(w, h, cosa, c='#241a5c'):
    """schermo con cornice accesa; cosa = pezzi nel piano z = .2"""
    return unisci([tipo(cubo(w + .8, h + .8, .5).tr(0, -h / 2 - .4, 0).col('#ffffff'), 2, .02), tipo(cubo(w, h, .1).tr(0, -h / 2, .28).col(c), 2, .0, .9), tubo_(np.c_[rett(w + .5, h + .5), np.full(4, .32)], 2, .13, True), *cosa])
def borsa(w, h, n=11, seme=3):
    """candele del grafico"""
    g = np.random.default_rng(seme); P = []; y = -.30; p = w * .88 / n
    for i in range(n): d = g.uniform(.10, .26) * (1 if g.random() > .30 else -1); d = d if -.40 < y + d < .40 else -d; lo, hi = min(y, y + d), max(y, y + d); x = (i - (n - 1) / 2) * p; c = '#5af0c8' if d > 0 else '#ff6fb0'; P += [tubo_([(x, a * h, .50), (x, b * h, .50)], 0, r, c=c) for a, b, r in ((lo, hi, p * .28), (lo - .06, hi + .06, p * .06))]; y += d
    return P
def parola(t, h, c='#ffffff', r=.17, giu=False, k=1):
    P = []; x = 0.; L = [A.SEGNI[q] for q in t]; tot = sum(l[0] for l in L) + .30 * (len(L) - 1)
    for i, l in enumerate(L):
        for s in l[1:]: q = np.asarray(s, 'f8') * h; ox, oy = (-l[0] * h / 2, ((len(L) - 1) / 2 - i) * h * 1.32 - h / 2) if giu else (x * h - tot * h / 2, -h / 2); P.append(tubo_(np.c_[q[:, 0] + ox, q[:, 1] + oy, 0 * q[:, 0]], k, r, False, 3, c))
        x += l[0] + .30
    return unisci(P)
# ---- le torri ----------------------------------------------------------------------------------------------------------------------
def guglia():
    S = rett(13, 13, 3.2, 2); P = [fusto(S, [(FONDO, 1.), (28, .98)]), fusto(S, [(28, .80), (47, .78)]), fusto(S, [(47, .58), (58, .54)], 1), gira([(4.2, 58), (3.6, 60), (1.7, 62.6), (.9, 67), (.35, 72), (0, 72)], 10, tono=.34), antenna(0, 71, 0, 11, .3)]; P += [cornicione(S, 28.1, 1, .2, .99), cornicione(S, 47.1, 2, .18, .80), cornicione(S, 58.1, 1, .16, .57)]; P += [tubo_([(x * 5.55, 28.4, z * 5.55), (x * 4.4, 46.6, z * 4.4)][::1], 1, .13) for x in (-.98, .98) for z in (-.98, .98)]; P.append(cespugli([(4.9, 28, 4.6, 1.6), (-5.0, 28, 4.8, 1.4), (4.8, 28, -4.8, 1.5)], 2)); P.append(parola('NCAT', 2.9, giu=True).tr(0, 16.5, 6.75)); return unisci(P)
def cilindro():
    S = giro(7.2, 0, 18)[:, [0, 2]]; P = [fusto(S, [(FONDO, 1.), (34, 1.)], 4), gira([(7.8, 33.6), (7.9, 34.6), (7.2, 35.2), (6.6, 35.3)], 18, tono=.42), gira([(6.5, 35.2), (6.2, 37.6), (4.9, 40.2), (2.6, 41.9), (0, 42.5)], 14, 4, .30, 3), tubo_(giro(7.95, 34.4, 28), 1, .2, True), antenna(0, 42.4, 0, 7)]
    for r, i, a in ((11.2, 14, 1), (13.2, -10, 2)): P.append(tubo_(giro(r, 0, 40) @ rotm('x', i).T @ rotm('z', i * .7).T + [0, 38.2, 0], a, .15, True, 4))
    for k in range(3): P.append(tubo_([tuple(p) for p in np.c_[7.32 * np.sin(np.linspace(0, 2.2, 14) + k * 2.09), np.linspace(2, 33, 14), 7.32 * np.cos(np.linspace(0, 2.2, 14) + k * 2.09)]], 2, .12))
    return unisci(P)
def occhio():
    """la torre che guarda: in cima un occhio meccanico rivolto verso la piazza"""
    S = giro(5.6, 0, 8, 22.5, 382.5)[:, [0, 2]]; R = 6.3; y = 45.5; r0 = 3.5; h0 = math.sqrt(R * R - r0 * r0); P = [fusto(S, [(FONDO, 1.15), (0, 1.12), (36, .74)], 1), gira([(4.2, 35.8), (5.4, 37.4), (5.4, 38.2), (3.4, 39.2), (3.0, 40.6)], 16, tono=.36), tubo_(giro(5.5, 37.8, 22), 1, .18, True)]; a = np.linspace(-math.pi / 2, math.asin(h0 / R), 9); g = [tipo(tornio([(max(R * math.cos(q), 0), R * math.sin(q)) for q in a], 16, 50).rot('x', 90).col('#ffffff'), 2, .86), tipo(tornio([(r0 - .1, h0 - .1), (r0 + .7, h0), (r0 + .5, h0 + .9), (r0 - .5, h0 + .5), (r0 - .8, h0 - .4)], 16, 40).rot('x', 90).col('#ffffff'), 2, .02), tubo_(np.array([p[[0, 2, 1]] for p in giro(r0 + .74, h0 + .3, 26)]), 1, .13, True)]
    ir = tornio([(r0 - .7, h0 - .3), (1.9, h0 - .35), (0, h0 - .35)], 16, 30).rot('x', 90); ir.c = misto('#e2b4ff', '#6a2ce0', ss(.9, 2.7, np.hypot(ir.p[:, 0], ir.p[:, 1]))); g += [tipo(ir, 3, 1., .85), segno(A.piatto(toppa(2.6)).tr(0, 0, h0 + .02).col('#f6fbff'))]; P.append(unisci(g).rot('x', 24).tr(0, y, 0))
    for q, k in ((9.0, 2), (10.2, 1)): P.append(tubo_(giro(q, 0, 40) @ rotm('x', 20 if k == 1 else -16).T @ rotm('z', 12).T + [0, y, 0], k, .12, True))
    return unisci(P)
def tempio():
    """grattacielo classico: pilastri scanalati illuminati dal basso, frontone, stendardi"""
    P = [fusto(rett(17, 12), [(FONDO, 1.), (31, 1.)], 1, .05, False), liscio(19.6, 1.2, 14.4, .42).tr(0, 31, 0), liscio(18.6, 1.3, 13.4, .30).tr(0, 32.2, 0), liscio(19.8, .6, 14.6, .5).tr(0, 33.5, 0)]; col = lambda: (lambda m: tipo(m.col(lambda p, n: misto('#ffb45a', '#b58cff', ss(2, 26, p[:, 1]))), 2, .62, 0.).luce(lambda p: .62 * (1 - ss(4, 28, p[:, 1])) + .02))(tornio([(1.02, FONDO), (1.02, 1.6), (.84, 2.2), (.78, 28.8), (1.2, 31)], 6, 20))
    for z in (-6.6, 6.6): P += [col().tr(x, 0, z) for x in (-8.4, -5.0, -1.7, 1.7, 5.0, 8.4)]
    for x in (-9.2, 9.2): P += [col().tr(x, 0, z) for z in (-2.4, 2.4)]
    f = np.array([(-9.9, 0), (9.9, 0), (0, 5.0)]); P.append(tipo(lastra(f, 14.4, 0).tr(0, 34.1, -7.2).col('#ffffff'), 2, .34)); e = np.c_[f * [.93, .86] + [0, .35], np.full(3, 7.36)]; P += [tubo_(e + [0, 34.1, 0], 1, .16, True), tubo_(e * [1, 1, -1] + [0, 34.1, 0], 1, .16, True)]; P += [segno(A.piatto(toppa(2.6)).tr(0, 36.0, z)).col('#ffe0a0') for z in (7.35,)]; P.append(cornicione(rett(19.7, 14.5), 33.45, 2, .14))
    for x in (-3.35, 3.35): m = A.drappo(2.5, 11.5, 5, 1.4); P.append(tipo(m, 2, .0, .55).tr(x, 27.5, 7.1))
    P += [antenna(0, 38.8, 0, 6)]; return unisci(P)
def gemelli():
    P = []
    for s, H in ((-1, 52), (1, 43)): S = rett(7.6, 9.6, 2.4, 2); P += [fusto(S, [(FONDO, 1.), (H, .94)]).tr(s * 6.8, 0, 0), cornicione(S, H + .1, 1 if s < 0 else 2, .2, .95).tr(s * 6.8, 0, 0), cornicione(S, H - 6, 2, .13, .97).tr(s * 6.8, 0, 0), liscio(3.6, 2.4, 4.2, .3).tr(s * 6.8, H, 0), antenna(s * 6.8, H + 2, 0, 9 if s < 0 else 5)]
    for y in (22, 34): P += [liscio(7.4, 2.6, 4.2, .26).tr(0, y, 0), *[tubo_([(-3.4, y + b, z), (3.4, y + b, z)], 1, .13) for b in (.1, 2.5) for z in (-2.2, 2.2)]]
    P.append(cespugli([(-1.8, 24.6, .8, 1.1), (1.6, 24.6, -.6, 1.3), (0, 36.6, .4, 1.2)], 5)); P.append(parola('ARC', 3.4).rot('y', 0).tr(-6.8, 38, 4.95)); return unisci(P)
def vela():
    H = 58.; n = 9; Z = np.linspace(-1, 1, n + 1)
    def lato(s): return lambda u, v: (lambda y, k: np.stack([(u * 2 - 1) * 9.4 * k, y, s * 4.4 * (1 - (u * 2 - 1) ** 2) * k + 0 * u], 1))(FONDO + v * (H - FONDO) * (1 - .0 * u), 1 - .55 * np.clip((v * (H - FONDO) + FONDO) / H, 0, 1) ** 2.2)
    P = []
    for s in (-1, 1): m = griglia(lato(s), n, 8); m.u = np.c_[m.p[:, 0] / 4 * 1.05, m.p[:, 1] / 4]; m.t = m.t if s > 0 else m.t; q = m.p[m.t]; k = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]).sum(0)[2] * s; m.t = m.t[:, ::-1] if k < 0 else m.t; P.append(tipo(m.liscia(50).col('#ffffff'), 4, .10, 0., 3))
    y = np.linspace(0, H, 12); k = 1 - .55 * (y / H) ** 2.2; P += [tubo_(np.c_[s * 9.45 * k, y, 0 * y], 1 if s < 0 else 2, .22) for s in (-1, 1)]; t = np.linspace(-1, 1, 11); w = .45; e = np.r_[np.c_[t * 9.4 * w, np.full(11, H), 4.4 * (1 - t ** 2) * w], np.c_[t[::-1] * 9.4 * w, np.full(11, H), -4.4 * (1 - t ** 2) * w][1:-1]]; P.append(tubo_(e, 1, .16, True)); P.append(tipo(M(np.r_[e, [e.mean(0)]], np.c_[np.arange(20), (np.arange(20) + 1) % 20, np.full(20, 20)]), 2, .3)); P[-1].orienta() if hasattr(P[-1], 'orienta') else 0; P.append(antenna(0, H, 0, 8)); P.append(segno(gatto(5.4, '#ffffff', .15), 2).tr(0, 40.5, 4.2)); return unisci(P)
def torsione():
    S = rett(11.4, 11.4, 2.0, 2); L = [(FONDO, 1., 0), *[(y, 1 - .30 * y / 54, 105 * y / 54) for y in np.linspace(0, 54, 11)]]; P = [fusto(S, L, 4, .14)]
    for i in range(4):
        q = []
        for y, s, g in L[1:]: a = math.radians(g + 45 + 90 * i); q.append((5.05 * math.sqrt(2) * s * math.cos(a), y, 5.05 * math.sqrt(2) * s * math.sin(a)))
        P.append(tubo_(q, 1 + i % 2, .19))
    P += [cornicione(S @ np.array([[math.cos(math.radians(105)), math.sin(math.radians(105))], [-math.sin(math.radians(105)), math.cos(math.radians(105))]]), 54.1, 1, .16, .71), antenna(0, 54, 0, 12, .34)]; return unisci(P)
def blocco(k):
    S = rett(23, 13, 2.2, 2); P = [fusto(S, [(FONDO, 1.), (20, 1.)]), fusto(rett(15, 9, 1.6, 2), [(20, 1.), (27, 1.)], 4).tr(-3, 0, 0), cornicione(S, 20.1, 1, .19, 1.0), cornicione(rett(15, 9, 1.6, 2), 27.1, 2, .15, 1.01).tr(-3, 0, 0), cespugli([(7.6, 20, 3.0, 1.7), (9.2, 20, .4, 1.4), (7.9, 20, -3.2, 1.6), (-3, 27, 2.0, 1.2), (.6, 27, -1.6, 1.4)], 3 + k), antenna(-7.6, 27, 0, 6), antenna(-6.0, 27, 1.0, 3.6, .2)]
    q = [lambda: quadro(13, 8.4, borsa(13, 8.4)), lambda: quadro(13, 7.2, [parola('HODL', 4.0, '#ffc24a', .22, k=0).tr(0, 0, .5)], '#2a1440'), lambda: quadro(11, 8.6, [segno(gatto(5.4, '#ff8fe0', .2), 0).tr(0, .4, .5)], '#1a1450')][k](); P.append(q.tr(-2.2, 11.6, 6.75)); return unisci(P)
def obelisco():
    S = rett(8.4, 8.4); P = [fusto(S, [(FONDO, 1.1), (0, 1.05), (43, .62)], 2, .03), fusto(S, [(43, .62), (50, .0)], 2, .30, False)]; k = lambda y: 4.2 * (1.05 - .43 * y / 43) + .10
    for i in range(4): P.append(unisci([tubo_([(k(1), 1, k(1)), (k(43), 43, k(43)), (.05, 50, .05)], 1, .17), segno(A.piatto(toppa(5.4)).col('#ffffff'), 2).rot('x', -2.4).tr(0, 33.6, k(33.6) + .08), parola('ΑΓΟΡΑ'.replace('Α', 'A').replace('Ο', 'O').replace('Ρ', 'P'), 2.5, '#ffd08a', .15, True, 0).rot('x', -2.4).tr(0, 17.5, k(17.5) + .16), *[tubo_([(-k(y) * .8, y, k(y) + .02), (k(y) * .8, y, k(y) + .02)], 2, .10) for y in (4, 27.6, 39.6)]]).rot('y', 90 * i))
    return unisci(P)
def grande_arco():
    P = [*[fusto(rett(7.4, 11, 1.4, 1), [(FONDO, 1.), (36, 1.)], 0, .10, False).tr(s * 9.3, 0, 0) for s in (-1, 1)], fusto(rett(26, 11, 1.4, 1), [(36, 1.), (45, 1.)], 4, .12), cornicione(rett(26, 11, 1.4, 1), 45.1, 1, .2, 1.0)]; e = np.array([(-5.5, 0), (-5.5, 32), (-1.8, 35.7), (1.8, 35.7), (5.5, 32), (5.5, 0)]); P += [tubo_(np.c_[e, np.full(6, z)], 2, .22) for z in (-5.6, 5.6)]; P.append(tipo(lastra(np.array([(-5.6, 31), (-5.6, 36.2), (5.6, 36.2), (5.6, 31), (5.4, 32), (1.8, 35.6), (-1.8, 35.6), (-5.4, 32)]), 10.6, 0).tr(0, 0, -5.3).col('#ffffff'), 2, .16)) if 0 else 0
    P = [p for p in P if not isinstance(p, int)]; P += [segno(unisci([A.piatto(toppa(8.2)).tr(0, 24, .0), A.piatto(toppa(8.2)).rot('y', 180).tr(0, 24, .0)]).col('#ffffff'), 1), tubo_(np.array([p[[0, 2, 1]] for p in giro(4.7, 0, 30)]) + [0, 24, 0], 2, .13, True), cespugli([(-8, 45, 1.5, 1.6), (-4.5, 45, -2, 1.3), (3.5, 45, 1.4, 1.5), (8.4, 45, -1, 1.7)], 7), antenna(10.6, 45, -3, 8)]; return unisci(P)
def uovo():
    r = lambda y: 7.6 * math.sin(math.pi * (.30 + .70 * min(max(y, 0) / 46, 1))) ** .75 if y < 46 else 0.; Y = np.r_[FONDO, np.linspace(0, 46, 11)]; P = [gira([(max(r(y), .02), y) for y in Y], 16, 4, .16, 3, 0., 60)]
    for k in range(6): s = 1 if k % 2 else -1; y = np.linspace(1, 44, 18); a = s * y * .062 + k * 1.047; q = np.array([r(v) + .06 for v in y]); P.append(tubo_(np.c_[q * np.sin(a), y, q * np.cos(a)], 1 + k % 2, .13))
    P += [antenna(0, 45.6, 0, 7), tubo_(giro(r(38) + .4, 38, 24), 2, .16, True)]; return unisci(P)
def lama():
    """torre stretta a gradoni con una pinna di luce e la scritta"""
    S = rett(8.4, 14, 1.2, 1); P = [fusto(S, [(FONDO, 1.), (40, 1.)]), fusto(rett(6.0, 10.4, 1., 1), [(40, 1.), (50, .96)], 1), liscio(.9, 44, 3.4, .5).tr(4.6, 9, 5.2), tubo_([(5.1, 9, 7.0), (5.1, 53.2, 7.0), (5.1, 53.2, 3.4), (5.1, 9, 3.4)], 1, .17, True), cornicione(S, 40.1, 2, .17, 1.0), cornicione(rett(6.0, 10.4, 1., 1), 50.1, 1, .15, .97), antenna(-1, 50, -2, 9), cespugli([(-2.6, 40, 5.6, 1.1), (2.4, 40, -5.8, 1.2)], 9), parola('GM', 3.0, '#ffe08a', .2, True, 0).tr(-1.2, 32, 7.2)]; return unisci(P)
def vettura():
    """una macchina volante vista da cento metri: scocca, tetto di vetro, fari bianchi davanti (+z), coda, scia e sottoscocca accesi"""
    q = np.array([(-.68, .10), (.68, .10), (.56, .50), (-.56, .50)]); Z = ((-1.5, .74, .85), (-.6, 1, 1), (.75, 1, 1), (1.5, .66, .62)); V = np.concatenate([np.c_[q[:, 0] * a, q[:, 1] * b, np.full(4, z)] for z, a, b in Z]); i = np.arange(4); j = (i + 1) % 4; T = [np.r_[np.c_[k * 4 + i, k * 4 + j, k * 4 + 4 + j], np.c_[k * 4 + i, k * 4 + 4 + j, k * 4 + 4 + i]] for k in range(3)]; m = M(V, np.r_[np.concatenate(T), [[0, 2, 1], [0, 3, 2], [12, 13, 14], [12, 14, 15]]])
    t = cubo(.98, .34, 1.6).tr(0, .48, -.1); a = t.p[:, 1] > .7; t.p[a] *= [.66, 1, .60]; t.liscia(30); return unisci([tipo(m.col('#ffffff'), 2, .16), tipo(t.col('#9fd8ff'), 2, .2, .35), *[tubo_([(x - .16, .29, 1.52), (x + .16, .29, 1.52)], 0, .075, c='#f4faff') for x in (-.30, .30)], tubo_([(-.46, .30, -1.52), (.46, .30, -1.52)], 0, .055, c='#ff4a6a'), tubo_([(0, .26, -1.6), (0, .26, -5.5)], 0, [.10, .01], c='#ff3a70'), tubo_([(-.5, .0, 1.0), (-.5, .0, -1.1), (.5, .0, -1.1), (.5, .0, 1.0)], 0, .05, True, c='#8fe6ff')])
TORRI = dict(guglia=guglia, cilindro=cilindro, occhio=occhio, tempio=tempio, gemelli=gemelli, vela=vela, torsione=torsione, blocco1=lambda: blocco(0), blocco2=lambda: blocco(1), blocco3=lambda: blocco(2), obelisco=obelisco, arco=grande_arco, uovo=uovo, lama=lama)
def corona():
    """pianta della città: tre anelli attorno al Rift. Righe: tipo, x, z, giro, scala, altezza, tavolozza, seme"""
    g = np.random.default_rng(77); N = list(TORRI); R = []; posti = []; alto = {n: h for n, h in zip(N, (82, 49, 55, 45, 61, 66, 66, 33, 33, 33, 50, 53, 53, 59))}
    pesi = {0: dict(blocco1=2, blocco2=2, blocco3=2, tempio=3, obelisco=2, lama=2, gemelli=1, cilindro=2, uovo=1), 1: dict(guglia=3, torsione=3, vela=3, gemelli=2, uovo=3, lama=3, cilindro=2, tempio=2, arco=2), 2: dict(guglia=4, torsione=3, vela=3, gemelli=3, lama=3, uovo=2)}
    fissi = [('occhio', -128, 38, 1.15), ('arco', -30, 122, 1.0), ('tempio', -104, -36, 1.05), ('torsione', -112, 12, 1.1), ('guglia', -96, 82, 1.05), ('occhio', 124, -22, 1.05), ('vela', 104, 34, 1.0), ('obelisco', 101, -58, 1.0), ('arco', 88, 92, 1.05), ('guglia', -78, -98, 1.0), ('uovo', 40, 112, 1.0), ('gemelli', 8, 118, 1.0), ('torsione', 118, 66, 1.1), ('vela', -64, 108, 1.0), ('lama', -110, -66, 1.0), ('guglia', 112, 6, .95)]
    def libero(x, z, d): return all(math.hypot(x - a, z - b) > d + e for a, b, e in posti)
    def metti(n, x, z, k, h, anello): posti.append((x, z, 10.5 * k)); R.append((N.index(n), x, z, math.degrees(math.atan2(-x, -z)) + g.uniform(-9, 9), k, h, g.integers(6), g.random()))
    for n, x, z, k in fissi: metti(n, x, z, k, k * g.uniform(.95, 1.08), 0)
    for a, (r0, r1, q, k0, k1, h0, h1) in enumerate(((98, 112, 60, .8, 1.02, .72, 1.05), (122, 142, 60, 1.0, 1.25, .85, 1.30), (152, 182, 64, 1.15, 1.5, 1.1, 1.75))):
        P = pesi[a]; L = list(P); w = np.array([P[n] for n in L], 'f8'); w /= w.sum()
        for i in range(q * 3):
            if sum(1 for r in R if r0 - 2 <= math.hypot(r[1], r[2]) <= r1 + 2) >= q * .78: break
            t = (i * .6180339 % 1) * 2 * math.pi; r = g.uniform(r0, r1); x, z = r * math.sin(t), -r * math.cos(t); k = g.uniform(k0, k1); n = L[g.choice(len(L), p=w)]; az = (t + math.pi) % (2 * math.pi) - math.pi; h = g.uniform(h0, h1) * (.86 + .22 * math.sin(3 * az + .7)); d = abs(az - .34)
            if d < .62: h = min(h, (26 + 34 * (d / .62) ** 2 + 8 * a) / alto[n]) # davanti al pianeta le torri restano basse
            if h < .42 or not libero(x, z, 8.5 * k): continue
            metti(n, x, z, k, h, a)
    return np.array(R, 'f4')
if __name__ == '__main__':
    P = Pacco(); tot = 0
    for n, f in TORRI.items(): m = f(); m.a[m.e[:, 0] < 4.5] = 1; P.mesh(n, m); tot += len(m.t); print(f'{n:10s} {len(m.t):5d}  x {m.p[:, 0].min():.1f} {m.p[:, 0].max():.1f}  z {m.p[:, 2].min():.1f} {m.p[:, 2].max():.1f}  alto {m.p[:, 1].max():.1f}', flush=True)
    P.mesh('vettura', vettura()); C = corona(); P.dati('corona', C, torri=list(TORRI)); print('torri', len(C), 'triangoli', sum(P.j[list(TORRI)[int(r[0])]]['l'][0]['k'] // 3 for r in C)); print(P.scrivi(sys.argv[1]))
