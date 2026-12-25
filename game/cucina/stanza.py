"""La stanza al neon della quarta foto: scocche bianche tonde, fili di luce, stoffe viola, tanto verde.
Ogni pezzo sta in piedi su y=0 e guarda +z; quelli da parete hanno il muro in z=0 e il centro nell'origine.
Slot 1 = tinta scelta da chi gioca (stoffe e luci), slot 2 = scocca della stanza (segue le pareti). Foglie, legno, nero e oro restano fissi."""
from mobili0 import *
from cyber import slot, foglie, edera, fiorellini, monstera, vaso, pianticella
from arredi import toppa, piatto, giro
from ville import masso
from shapely.geometry import Polygon, LineString, Point
from shapely.geometry.polygon import orient
from shapely.ops import substring, unary_union
import piante as Pi
import cyber as Y, arredi as A
NERO, NERO1 = '#14111f', '#2a2540'; AMBRA = '#ffb45e'
# ---- basamento verde: zolle da un metro e dieci, ripetute lungo i lati. y=0 = piano della pietra, z=0 = il suo filo esterno --------------
_LASTRA = scatola(20, .4, 1., .0001).tr(0, .315, -.455); _PIETRA = scatola(20, .6, 1., .0001).tr(0, -.602, -.503); _FONDO = scatola(20, .5, .1, .0001).tr(0, 0, -.275)
_SOTTO = unisci([_LASTRA, _PIETRA, _FONDO])
def muschio(x0, x1, seme, h=.06, z0=-.23, z1=.012):
    """cuscino di muschio: gonfio in mezzo, frastagliato verso il bordo"""
    r = np.random.default_rng(seme); f = r.uniform(0, 6, 6); w = x1 - x0
    def g(u, v): u, v = np.clip(u, 0, 1), np.clip(v, 0, 1); x = x0 + u * w; o = (.5 + .5 * np.sin(x * 9 + f[0])) * .5 + (.5 + .5 * np.sin(x * 21 + f[1])) * .3; b = np.sin(math.pi * u) ** .45; z = z0 + (z1 - .07 * (1 - o) - z0) * v * (.35 + .65 * b); y = h * b * np.sin(math.pi * np.clip(v * .96 + .03, 0, 1)) ** .5 * (.55 + .45 * np.sin(x * 17 + z * 30 + f[2]) * np.sin(z * 41 + f[3])) - .012; return np.c_[x, y, z]
    m = griglia(g, 10, 4); m.n[m.n[:, 1] < 0] *= -1; m.c = misto('#3d6b36', '#9ccb62', np.clip(m.p[:, 1] / h * .8 + .25 * np.sin(m.p[:, 0] * 31 + f[4]), 0, 1)); return A.verso(m).mat(ERBA, .5)
def sasso(r, seme, x, z, y=0., giro=0): return masso(r, seme, ('#7f6ba4', '#dccff2')).rot('y', giro).tr(x, r * .30 + y, z)
def ciuffo(x, z, seme, n=8, L=.15, y=.02, c0='#2f6f3c', c1='#a6dc78'): return foglie(n, L, L * .42, (18, 74), seme, c0, c1, .012, .85).tr(x, y, z)
def pende(x, z, seme, giu=.34, n=15, L=.072): r = np.random.default_rng(seme); a = r.uniform(-.05, .05); return edera([(x, .05, z - .10), (x + a * .3, .075, z - .02), (x + a * .6, .02, z + .035), (x + a, -giu * .55, z + .042), (x + a * 1.6, -giu, z + .035)], n, L, seme)
def spia(x, z, c=AMBRA): return unisci([scatola(.085, .05, .06, .014).tr(x, .0, z).col('#fff0dc').mat(PIENO), scatola(.062, .030, .012, .004).tr(x, .010, z + .030).col(c).luce(.95).mat(PIENO)])
def zolla(P, lumi=()):
    m = unisci(P); ao(m, .42, 40, suolo=False, passo=.0035, mxs=2, extra=(_SOTTO.p, _SOTTO.t), forza=.92)
    for x, y, z, r in lumi: k = np.exp(-((m.p - [x, y, z]) ** 2).sum(1) / (r * r)); k = k * (m.e[:, 2] < .5); m.c = np.clip(m.c * (1 + k[:, None] * [.9, .45, .05]) + k[:, None] * [.20, .10, .02], 0, 1); m.e[:, 2] = np.maximum(m.e[:, 2], k * .42); m.a = np.maximum(m.a, k * .9)
    return m
def zolla1(): return zolla([muschio(-.56, .20, 1), muschio(.12, .56, 2, .05), sasso(.085, 3, .27, -.075, giro=20), sasso(.055, 5, .39, -.045), sasso(.040, 8, -.02, -.030), pende(-.36, -.02, 4), pende(-.27, -.03, 9, .20, 9), ciuffo(-.42, -.10, 6, 9, .17), ciuffo(-.16, -.12, 7, 8, .14), fiorellini(3, ('#e9e2ff', '#8f7bff'), 4, .13, .07).tr(.08, .02, -.10), spia(.50, -.10)], [(.50, .02, -.05, .20)])
def zolla2(): return zolla([muschio(-.50, .10, 4, .05), muschio(.18, .56, 5, .06), sasso(.070, 13, -.44, -.060, giro=50), sasso(.098, 14, .14, -.085, giro=10), sasso(.045, 15, .24, -.030), fiorellini(6, ('#8f7bff', '#f2ecff'), 6, .15, .10).tr(-.22, .02, -.09), ciuffo(-.05, -.11, 16, 8, .13), ciuffo(.42, -.09, 17, 10, .18, c1='#c2ea8c'), pende(.40, -.02, 18, .26, 12), spia(-.33, -.09)], [(-.33, .02, -.04, .20)])
def zolla3(): return zolla([muschio(-.56, .56, 7, .065), sasso(.060, 23, -.10, -.055), sasso(.050, 24, -.20, -.035, giro=33), pende(-.46, -.02, 25, .40, 18, .080), pende(.12, -.02, 26, .22, 10), pende(.20, -.03, 27, .32, 14), ciuffo(-.36, -.10, 28, 9, .17), ciuffo(.02, -.12, 29, 7, .13), fiorellini(9, ('#ffd9f2', '#b49bff'), 4, .13, .07).tr(.38, .02, -.08)])
def zollaC():
    """angolo tondo: z verso la diagonale"""
    return zolla([muschio(-.24, .24, 11, .07, -.24, .0), sasso(.085, 33, .10, -.075), sasso(.050, 34, .19, -.040), ciuffo(-.06, -.09, 35, 10, .19), fiorellini(12, ('#8f7bff', '#f2ecff'), 4, .15, .07).tr(-.17, .02, -.08), pende(-.10, -.01, 36, .36, 16, .078), pende(.02, -.01, 37, .24, 10)])
def zerbino():
    """tappeto scuro davanti alla porta: filo di luce e la toppa della chiave"""
    P = [sdraia(lastra(rett(1.0, .56, .12, 5), .020, .007, retro=False)).col(NERO1, '#3a3358').mat(LANA, .35), sdraia(tubo(np.c_[rett(.88, .44, .08, 5), np.full(24, .020)], .007, 4, False, True)).tinta(1), sdraia(lastra(toppa(.17), .006, .002, retro=False)).tr(0, .019, .008)]
    P[1] = slot(P[1], 1, .56).luce(.95).mat(PIENO); P[2] = slot(P[2], 1, .60).luce(.60).mat(PIENO)
    for s in (-1, 1): P.append(slot(sdraia(lastra(raccorda([(-.05, .05), (0, -.01), (.05, .05), (.05, .02), (0, -.045), (-.05, .02), (-.05, .05)], .004, 1)[:-1], .005, .001, retro=False)).tr(s * .26, .019, .0), 1, .56).luce(.75).mat(PIENO))
    return fine(unisci(P), .3)
# ---- attrezzi ----------------------------------------------------------------------------------------------------------------------
CIA, VIOLA_, CALDA, BIANCO = '#66e6ff', '#a45cff', '#ffd2b2', '#f6f1fb'
def gu(m, v=.5, g=.30, l=0.): return slot(m, 2, .30 + .27 * v).mat(PIENO).lucido(g).luce(l)      # scocca: il colore delle pareti della stanza
def ac(m, v=.5, g=.14, l=0.): return slot(m, 1, v).mat(PIENO).lucido(g).luce(l)      # tinta scelta, liscia
def sf(m, v=.5, sc=.5): return slot(m, 1, v).mat(STOFFA, sc)                          # tinta scelta, tessuto
def ne(m, g=.32, a=NERO, b=NERO1): return m.col(a, b).mat(PIENO).lucido(g)
def fi(m, a, b=None, g=.22, l=0.): return (m.col(a, b) if b else m.col(a)).mat(PIENO).lucido(g).luce(l)
def lume(P, r=.012, k=1, chiuso=False, seg=4, c=None, v=.56):
    """filo di luce: k = 1 tinta scelta, 3 secondo colore della casa; oppure un colore fisso"""
    m = tubo(P, r, seg, not chiuso, chiuso); return (slot(m, k, v) if c is None else m.col(c)).luce(1.).lucido(0).mat(PIENO)
def tubo_neon(P, r=.014, k=1, chiuso=False, c=None):
    """insegna al neon che si legge anche su una parete chiara: vetro del colore pieno, davanti il cuore quasi bianco"""
    P = np.asarray(P, 'f8'); return unisci([lume(P, r, k, chiuso, 6, c, .47), lume(P + [0, 0, r * .80], r * .52, k, chiuso, 5, None if c is None else misto(c, '#ffffff', .72), .90)])
def zz(L, z=0.): L = np.asarray(L, 'f8'); return np.c_[L, np.full(len(L), z)]
def toppa_l(k, r=.007, z=0., s=3, c=None): return lume(zz(toppa(k), z), r, s, True, c=c)        # serratura accesa, solo contorno
def toppa_n(k, r=.009, z=0., s=1): return tubo_neon(zz(toppa(k), z), r, s, True)       # serratura al neon
def tondo(w, h, d, r, x=0, y=0, z=0, seg=2): return scatola(w, h, d, r, seg).tr(x, y, z)
def lati(poly, h): m = lastra(poly, h, 0, retro=False); return pezzo(m, np.abs(m.n[m.t[:, 0], 2]) < .5)     # solo il fianco di una sagoma
def dadi(L):
    """tante scatoline a cinque facce [(x, y, z, w, h, d, colore)] in una mesh sola (y = base)"""
    P = []; N = []; T_ = []; C = []
    for x, y, z, w, h, d, c in L:
        w, d = w / 2, d / 2; F = [([(-w, h, d), (w, h, d), (w, h, -d), (-w, h, -d)], (0, 1, 0)), ([(-w, 0, d), (w, 0, d), (w, h, d), (-w, h, d)], (0, 0, 1)), ([(w, 0, -d), (-w, 0, -d), (-w, h, -d), (w, h, -d)], (0, 0, -1)), ([(w, 0, d), (w, 0, -d), (w, h, -d), (w, h, d)], (1, 0, 0)), ([(-w, 0, -d), (-w, 0, d), (-w, h, d), (-w, h, -d)], (-1, 0, 0))]
        for q, n in F: k = len(P); P += [(x + a, y + b, z + e) for a, b, e in q]; N += [n] * 4; C += [hx(c)] * 4; T_ += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    m = M(np.array(P, 'f8'), np.array(T_), np.array(N, 'f8')); m.c = np.array(C, 'f8'); return m.mat(PIENO)
def libri_(x0, x1, y, z, seme, h=.24, prof=.17, pal=('#a88ad8', '#efe6f7', '#6f7fc4', '#c9b3ea', '#4b4468', '#f0d9e6')):
    r = np.random.default_rng(seme); P = []; x = x0
    while x < x1 - .025:
        w = r.uniform(.026, .046); q = h * r.uniform(.72, 1.)
        if x + w > x1: break
        P.append(scatola(w - .003, q, prof * r.uniform(.86, 1.), .004).tr(x + w / 2, y, z).col(pal[r.integers(len(pal))]).mat(PIENO).lucido(.15)); x += w
    return P
def pila_(x, y, z, seme=1, n=3, w=.24, d=.17, pal=('#2b2740', '#efe6f7', '#8a6bc8')):
    r = np.random.default_rng(seme); return [scatola(w * r.uniform(.88, 1.), .030, d * r.uniform(.9, 1.), .005).rot('y', r.uniform(-9, 9)).tr(x, y + .030 * i, z).col(pal[(i + seme) % len(pal)]).mat(PIENO).lucido(.15) for i in range(n)]
def coccio(r=.09, h=.14, v=.56): return gu(tornio(raccorda([(0, 0), (r * .80, 0), (r, h * .25), (r, h * .92), (r * .95, h), (r * .86, h), (r * .84, h * .84), (0, h * .84)], [0, r * .22, r * .1, .008, .004, 0, 0, 0], 2), 16, 40), v, .34)
def verdino(h=.22, r=.075, seme=1, n=11, c0='#2f7440', c1='#a2dc78'): return unisci([coccio(r, r * 1.35), foglie(n, h, h * .34, (22, 80), seme, c0, c1).tr(0, r * 1.12, 0)])
def controller(k=1., c=NERO):
    """gamepad visto da davanti, sdraiato"""
    a = np.linspace(0, 2 * math.pi, 33)[:-1]; R = .060 + .030 * np.cos(2 * a) - .012 * np.sin(a) + .010 * np.cos(4 * a); q = np.c_[R * np.cos(a) * 1.12, R * np.sin(a) * 1.05 - .010 * np.abs(np.cos(a))]; P = [fi(lastra(q, .034, .014, seg=2), c, '#4a4462', .35)]
    P += [ne(sfera(.013, 8).tr(x, -.012, .036), .4, '#0c0a16', '#2a2540') for x in (-.026, .026)] + [fi(sfera(.0055, 6).tr(.055 + x, .016 + y, .034), co, l=.8) for x, y, co in ((-.011, 0, '#66e6ff'), (.011, 0, '#ff7ad0'), (0, .011, '#b58cff'), (0, -.011, '#7dffb2'))]; return unisci(P).sc(k)
def robot_(c='#f0ecf8', c2='#b79be8', cl=CIA, k=1., capo=0):
    """pupazzetto robot: testona col visore scuro, occhi accesi, luce sul petto"""
    P = [fi(tondo(.15, .13, .12, .045, 0, .075), c), fi(tondo(.20, .165, .17, .070, 0, .200), c), ne(lastra(rett(.150, .095, .040, 3, (0, .283)), .012, .005, retro=False).tr(0, 0, .078), .55), fi(sfera(.014, 8).tr(0, .150, .060), cl, l=1., g=0)]
    P += [fi(sfera(.013, 7, .018).tr(x, .285, .089), cl, l=1., g=0) for x in (-.034, .034)] + [fi(tubo([(s * .080, .175, 0), (s * .115, .135, .015), (s * .112, .095, .035)], [.022, .026], 7), c2) for s in (-1, 1)] + [fi(tondo(.058, .085, .075, .022, s * .040, 0, .008), c2) for s in (-1, 1)]
    if capo == 0: P += [fi(tubo([(0, .36, 0), (0, .405, 0)], .006, 4, False), c2), fi(sfera(.017, 7).tr(0, .415, 0), cl, l=1., g=0)]
    elif capo == 1: P += [fi(tornio([(.030, 0), (.036, .012), (.030, .026), (0, .030)], 12).rot('z', -s * 90).tr(s * .094, .282, 0), c2) for s in (-1, 1)]
    elif capo == 2: P += [fi(tornio(raccorda([(.092, 0), (.092, .02), (.060, .052), (0, .060)], .02, 2), 16).tr(0, .335, -.005), c2), fi(tondo(.12, .012, .07, .005, 0, .335, .100, 0), c2)]
    elif capo == 3: P += [fi(M([(-.03, 0, 0), (.03, 0, 0), (0, .065, 0), (0, 0, .03), (0, 0, -.03)], [[0, 3, 2], [3, 1, 2], [1, 4, 2], [4, 0, 2]]).rot('z', -s * 18).tr(s * .060, .350, 0), c2) for s in (-1, 1)]
    else: P += [fi(tubo(np.c_[.105 * np.cos(np.radians(np.linspace(8, 172, 9))), .285 + .105 * np.sin(np.radians(np.linspace(8, 172, 9))), np.zeros(9)], .010, 5, False), c2), *[ne(tornio([(.034, 0), (.034, .024), (0, .026)], 10).rot('z', -s * 90).tr(s * .096, .283, 0)) for s in (-1, 1)]]
    return unisci(P).sc(k)
def cuore_px(u=.032):
    """cuore a pixel, solo il contorno"""
    R = ['.##...##.', '#..#.#..#', '#...#...#', '#.......#', '.#.....#.', '..#...#..', '...#.#...', '....#....']; return [((c - 4) * u, (3.5 - r) * u) for r, l in enumerate(R) for c, x in enumerate(l) if x == '#']
def px(L, u, c, z=0., h=.012): m = dadi([(x, y - u * .46, 0, u * .92, u * .92, h * 2, c) for x, y in L]); return m.tr(0, 0, z).luce(1.).lucido(0)
def lucchetto(k=1.):
    """contorni del lucchetto: corpo, archetto, serratura (k = altezza circa)"""
    b = rett(.62 * k, .52 * k, .13 * k, 4, (0, -.20 * k)); arc = np.r_[[(-.20 * k, .06 * k), (-.20 * k, .22 * k)], arco(.20 * k, 180, 0, 10, (0, .24 * k)), [(.20 * k, .22 * k), (.20 * k, .06 * k)]]; return b, arc, toppa(.30 * k) + [0, -.20 * k]
# ---- riposo ------------------------------------------------------------------------------------------------------------------------
def letto():
    """capsula: guscio bombato, cornice calda accesa, dentro letto viola, cuscini, tenda e cuore al neon; sotto i cassetti"""
    W, D, H0, H = 2.96, 1.44, .36, 1.50; cy = H0 + H / 2; zf = D / 2 - .03; fuori = rett(W, H, .46, 9, (0, cy)); foro = rett(W - .50, H - .46, .30, 9, (0, cy)); P = [gu(lastra(fuori, .30, .115, buchi=[foro], seg=4, retro=False).tr(0, 0, zf - .30), .52, .34), gu(lati(fuori, D - .46).tr(0, 0, -D / 2 + .16), .50, .30), gu(lastra(fuori, .16, .10, seg=3, retro=False).rot('y', 180).tr(0, 0, -D / 2 + .16), .50, .32), toppa_n(.30, .0095, .0045, 3).rot('y', 180).tr(0, cy, -D / 2)]
    P.append(lume(zz(rett(W - .475, H - .435, .312, 9, (0, cy)), zf - .062), .023, c=CALDA, chiuso=True)); P.append(Y.nicchia(rett(W - .40, H - .36, .34, 9, (0, cy)), D - .34, '#f0c4d0', '#e6aecb', (.42, .36), '#d9c4dc').tr(0, 0, zf - .24)); y0 = cy - (H - .36) / 2; zi = zf - .24 - (D - .34) / 2; dp = D - .40
    P += [fi(tondo(W - .62, .15, dp, .05, 0, y0, zi), '#eee6f4', '#fbf7ff', .08), sf(morbido(1.62, .13, dp + .02, .055, .03, .2).tr(-.42, y0 + .075, zi), .64, .6), fi(morbido(.44, .145, dp + .03, .06, .03, .2).tr(.36, y0 + .075, zi), '#efe7f8', '#ffffff', .06), sf(morbido(.17, .150, dp + .035, .06, .02, .2).tr(.66, y0 + .072, zi), .80, .6)]
    P += [fi(cuscino(.50, .20, .42).rot('z', 58).rot('y', 10).tr(.90, y0 + .31, zi + .14), '#f0ddd6', '#fff6ee', .05), ac(cuscino(.52, .20, .44).rot('z', 66).rot('y', -8).tr(1.06, y0 + .33, zi - .22), .46, .05), fi(scatola(1.7, .30, .05, .02, 2).tr(-.15, y0 + .16, zf - .24 - (D - .34) + .03), '#e9cfd9', '#f7e6ea', .05)]
    P += [px(cuore_px(.038), .038, '#ff7ae0', .018).rot('y', -90).tr(W / 2 - .215, cy + .155, zi + .17), fi(lastra(rett(.40, .30, .04, 3), .014, .005, retro=False).tr(-.42, cy + .20, zf - .24 - (D - .34) + .004), '#c88ab4', '#e8b4d0', .1, .35), lume(zz(rett(.40, .30, .04, 3), 0) + [-.42, cy + .20, zf - .24 - (D - .34) + .018], .006, c='#ffb6ea', chiuso=True)]
    def tenda(u, v): u, v = np.clip(u, 0, 1), np.clip(v, 0, 1); a = u * 2 * math.pi * 5; return np.c_[-W / 2 + .235 + u * .40 * (1 - .10 * np.sin(v * math.pi)), cy + (H - .42) / 2 - .02 - v * (H - .46) * (1 - .10 * (1 - np.minimum(u * 5, 1)) ** 2), zf - .165 + .026 * np.sin(a) * (.55 + .45 * v)]
    t = griglia(tenda, 40, 3); t.n[t.n[:, 2] < 0] *= -1; t = A.verso(t); u = (t.p[:, 0] + W / 2 - .235) / .40; t.c = misto('#1b1d33', '#4a4e74', .5 + .5 * np.sin(u * 2 * math.pi * 5)); P.append(t.mat(PIENO).lucido(.05).doppia())
    P.append(gu(tondo(W - .16, H0 + .05, D - .16, .06, 0, 0, -.05), .40)); z = zf - .07
    for x, w, av, h in ((-.96, .96, .06, .30), (-.02, .84, .0, .28), (.92, .96, .02, .30)): P.append(gu(lastra(rett(w - .03, h, .07, 4, (x, .19)), .10, .030, seg=2, retro=False).tr(0, 0, z - .05 + av), .52, .3)); P.append(toppa_n(.15, .0080, z + .055 + av, 3).tr(x, .195, 0) if x < -.5 else fi(tondo(.20, .013, .012, .005, x, .245, z + .055 + av, 0), '#8f86a4', g=.4))
    P.append(Y.giunto(zz(rett(W + .004, H + .004, .46, 9, (0, cy)), zf - .34), .0055, 2, .34, chiuso=True)); return fine(unisci(P), .9)
def cuccia():
    """poltrona a sacco: due spicchi chiari, sotto viola, cuscino nero con la serratura"""
    m = sfera(1, 60, an=30); x, y, z = m.p.T; k = (y + 1) / 2; an_ = np.arctan2(x, z); R = .515 * (1 - .15 * ss(.35, 1., k) - .09 * ss(.22, 0, k)) * (1 + .020 * np.cos(2 * an_ + .6) + .014 * np.sin(5 * an_ + 1) * ss(.2, .5, k) + .016 * np.cos(17 * an_ + 3 * np.sin(2 * an_)) * ss(.55, .72, k) * ss(1., .86, k)); m.p[:, 0] = x * R; m.p[:, 2] = z * R * (1 - .06 * ss(.5, 1, k)); H = .57 - .20 * ss(-.35, .55, z) + .012 * np.sin(7 * x + 2) * np.cos(6 * z); Yy = np.clip((y + .74) / 1.74, 0, 1) * H; d2 = (m.p[:, 0] / .26) ** 2 + ((m.p[:, 2] - .07) / .25) ** 2; m.p[:, 1] = Yy - .085 * np.exp(-d2) * ss(.45, .8, k); a = np.arctan2(x, z); pi_ = np.exp(-(np.abs(((a / (math.pi / 3)) + .5) % 1 - .5) / .035) ** 2); m.p[:, [0, 2]] *= (1 - .030 * pi_ * ss(.03, .2, k) * ss(1., .8, k))[:, None]; m.liscia(75); q = m.p.copy(); th = np.arctan2(q[:, 0], q[:, 2]); taglio = lambda p: p[:, 1] - (.235 + .07 * np.sin(np.arctan2(p[:, 0], p[:, 2]) + 1.1))
    gu(m, .54, .08); m = dipingi(m, taglio, lambda o: ac(o, .70, .08)); b = np.arctan2(m.p[:, 0], m.p[:, 2]); pi_ = np.exp(-(np.abs(((b / (math.pi / 3)) + .5) % 1 - .5) / .03) ** 2); m.c *= (1 - .16 * pi_)[:, None]; P = [m]
    c = unisci([ne(cuscino(.38, .14, .38), .06, '#15121f', '#2e2942'), fi(sdraia(lastra(toppa(.19), .004, .0015, retro=False)).tr(0, .0685, .0), '#f3eefc', g=.05, l=.10)]); P.append(c.rot('x', 58).rot('y', 12).tr(.02, .545, -.20)); return fine(unisci(P), .7)
def sedia():
    """sedia da gioco: guscio nero con le ali chiare, fili viola, cuscini, base a cinque razze"""
    P = [ne(tornio(raccorda([(.060, .075), (.060, .14), (.034, .16), (.034, .33), (.075, .37), (.075, .40), (0, .40)], .012, 2), 16, 40), .4)]
    for i in range(5): a = math.radians(36 + 72 * i); s, c = math.sin(a), math.cos(a); P += [gu(tubo([(s * .04, .115, c * .04), (s * .19, .100, c * .19), (s * .315, .078, c * .315)], [.034, .024], 7, schiaccia=.8), .54, .4), ne(sfera(.036, 9, .036, .036).tr(s * .325, .036, c * .325), .3)]
    P += [ne(tondo(.40, .035, .34, .015, 0, .385, 0, 0)), ne(morbido(.42, .12, .50, .05, .022, .16).tr(0, .405, .02), .16, '#191624', '#37314e')]
    for s in (-1, 1): P += [gu(scatola(.115, .15, .50, .052, 3).rot('z', s * 14).tr(s * .245, .405, .02), .55, .22), lume([(s * .196, .533, -.20), (s * .196, .538, .10), (s * .188, .520, .245)], .0055, v=.60)]
    H = [(0, 0), (.185, 0), (.225, .10), (.205, .22), (.262, .42), (.285, .53), (.250, .62), (.170, .665), (.152, .80), (.120, .855), (0, .865)]; L = np.array(H + [(-x, y) for x, y in H[::-1][1:-1]]); q = raccorda(np.r_[[L[1]], L[2:], L[:2]], .035, 3)[:-1]; I = Polygon(q).buffer(-.052); n = np.array(I.exterior.coords)[:-1]; fori = [rett(.052, .095, .022, 3, (s * .058, .715)) for s in (-1, 1)]
    piega = lambda p: np.c_[p[:, 0], p[:, 1], p[:, 2] + 1.05 * np.maximum(np.abs(p[:, 0]) - .085, 0) ** 1.35 * (p[:, 1] < .70)]; sch = [gu(lastra(q, .085, .032, buchi=fori, seg=3), .55, .22), ne(lastra(n, .040, .018, buchi=[f * 1. for f in fori], seg=2, retro=False).tr(0, 0, .068), .14, '#191624', '#37314e'), lume(zz(np.array(Polygon(q).buffer(-.044).exterior.coords)[:-1][::2], .094), .0052, chiuso=True, v=.60)]
    sch = unisci([m.deforma(piega) for m in sch]); sch = unisci([sch, fi(lastra(toppa(.105), .006, .002, retro=False).tr(0, .800, .106), '#f3eefc', g=.1, l=.25), ne(morbido(.235, .105, .085, .038, .012, .2).tr(0, .555, .128), .14, '#201c30', '#443d5e'), ac(morbido(.285, .175, .085, .04, .02, .2).tr(0, .105, .118), .58, .12), *[ac(tondo(.040, .075, .088, .016, s * .118, .57, .128, 1), .62) for s in (-1, 1)]]); P.append(sch.rot('x', -9).tr(0, .465, -.255))
    for s in (-1, 1): P += [gu(tubo([(s * .23, .40, -.03), (s * .318, .405, -.03), (s * .330, .47, -.03), (s * .330, .655, -.03)], .021, 7), .5, .35), ne(scatola(.075, .034, .27, .015, 2).tr(s * .330, .650, .03), .25)]
    return fine(unisci(P), .6)
# ---- tavoli ------------------------------------------------------------------------------------------------------------------------
def tavolino():
    """tavolino tondo su piede a clessidra, anello di luce sotto il piano"""
    return fine(unisci([gu(tornio(raccorda([(0, .455), (.30, .455), (.372, .468), (.372, .500), (0, .505)], [0, .02, .02, .016, 0], 3), 36, 50), .56, .42), gu(tornio(raccorda([(0, 0), (.225, 0), (.225, .022), (.085, .12), (.075, .24), (.105, .40), (.20, .457)], [0, .01, .012, .09, .09, .08, 0], 4), 28, 60), .52, .36), lume(giro(.312, .447, 32), .009, chiuso=True)]), .7)
def lanterna(): return fine(unisci(pila_(0, 0, 0, 1, 2, .25, .18) + [gu(tornio([(.050, .058), (.062, .066), (.050, .082), (0, .084)], 16), .56), slot(sfera(.108, 22).tr(0, .182, 0), 1, .80).mat(PIENO).luce(lambda p: .98 - .30 * ss(.26, .08, p[:, 1])).lucido(.10)]), .4)
def tazza():
    P = [gu(tornio(raccorda([(0, 0), (.050, 0), (.058, .02), (.060, .125), (.054, .125), (.052, .10), (0, .10)], [0, .01, .02, .003, .003, 0, 0], 2), 20, 40), .58, .45), fi(tornio([(.0525, .103), (0, .103)], 14), '#5a3524', g=.5), gu(tubo(curva([(.055, .100, 0), (.092, .096, 0), (.094, .045, 0), (.056, .030, 0)], 4), .0085, 6), .58, .4)]
    t = np.linspace(0, 2 * math.pi, 25)[:-1]; q = np.c_[.0165 * np.sin(t) ** 3, .0135 * np.cos(t) - .0050 * np.cos(2 * t) - .0021 * np.cos(3 * t) - .0010 * np.cos(4 * t)] * 1.45; h = piatto(q); h.p[:, 2] = np.sqrt(np.maximum(.0605 ** 2 - h.p[:, 0] ** 2, 0)); P.append(ac(h.tr(0, .068, .0012), .50, .1)); return fine(unisci(P).sc(1.12), .3)
def scrivania():
    """scrivania piccola: piano bianco col filo acceso, fianco di legno scuro, cassetti"""
    P = [gu(sdraia(lastra(rett(1.48, .50, .11, 6), .060, .020, seg=2)).tr(0, .700, 0), .56, .42), ne(sdraia(lastra(rett(1.42, .44, .09, 4), .04, 0)).tr(0, .662, 0)), lume(np.c_[rett(1.485, .505, .11, 6)[:, 0], np.full(28, .722), rett(1.485, .505, .11, 6)[:, 1]], .0075, chiuso=True), gu(tondo(.44, .64, .42, .05, -.48, .02, 0), .50), scatola(.10, .66, .42, .040, 3).tr(.655, 0, 0).col('#3b2c34', '#6a5257').mat(LEGNO, .7, 1), fi(scatola(.98, .30, .025, .008).tr(.16, .34, -.17), '#2a2540', g=.2)]
    for i in range(3): P += [gu(lastra(rett(.38, .175, .03, 3, (-.48, .145 + i * .195)), .028, .010, seg=2, retro=False).tr(0, 0, .200), .55), fi(tondo(.12, .010, .010, .004, -.48, .195 + i * .195, .230, 0), '#8f86a4', g=.4)]
    return fine(unisci(P), .7)
# ---- postazione --------------------------------------------------------------------------------------------------------------------
def cuffie():
    a = np.radians(np.linspace(4, 176, 17)); P = [gu(tornio(raccorda([(0, 0), (.075, 0), (.080, .012), (0, .018)], .006, 2), 20), .56), gu(tubo([(0, .01, 0), (0, .235, 0)], .010, 7), .5), gu(tubo(np.c_[.118 * np.cos(a), .150 + .122 * np.sin(a), 0 * a], .0155, 7, True), .56, .4), ne(tubo(np.c_[.102 * np.cos(a[2:-2]), .150 + .106 * np.sin(a[2:-2]), 0 * a[2:-2]], .012, 6), .1)]
    for s in (-1, 1): P += [ne(tornio(raccorda([(.0, 0), (.055, 0), (.060, .020), (.045, .040), (0, .040)], .010, 2), 18).rot('z', s * 90).tr(s * .118, .135, 0), .12), gu(tornio(raccorda([(.050, 0), (.050, .018), (.030, .026), (0, .026)], .008, 2), 18).rot('z', -s * 90).tr(s * .130, .135, 0), .56, .4), lume(np.c_[np.full(18, s * .152), .135 + giro(.036, 0, 18)[:, 0], giro(.036, 0, 18)[:, 2]], .004, chiuso=True), gu(lastra(raccorda([(-.036, 0), (0, .066), (.036, 0), (-.036, 0)], .012, 2)[:-1], .020, .007), .56).tr(0, 0, -.010).rot('z', -s * 24).tr(s * .064, .252, 0), ac(lastra(raccorda([(-.020, 0), (0, .038), (.020, 0), (-.020, 0)], .006, 2)[:-1], .006, .002, retro=False).tr(0, .010, .009).rot('z', -s * 24).tr(s * .064, .252, 0), .60)]
    return unisci(P)
def torre_pc():
    """computer in vetrina: ventole accese dietro il vetro"""
    P = [gu(lastra(rett(.56, .60, .06, 4, (0, .30)), .30, .022, buchi=[rett(.44, .47, .035, 3, (0, .315))], seg=2).tr(0, 0, -.15), .56, .32), Y.nicchia(rett(.46, .49, .035, 3, (0, .315)), .26, '#28406e', '#1b2350', (.42, .26)).tr(0, 0, .13), gu(tondo(.40, .055, .16, .02, .01, .245, .01, 1), .56), lume([(-.17, .272, .094), (.19, .272, .094)], .006, 3), fi(tondo(.06, .16, .02, .006, .13, .35, -.09, 0), '#5a4aa8', l=.5)]
    for x, y, r, k in ((-.115, .435, .078, 3), (.055, .435, .078, 1), (-.115, .160, .060, 1), (.02, .160, .060, 3), (.155, .160, .060, 1)): P += [lume(giro(r, 0, 20) @ np.array([[1, 0, 0], [0, 0, 1], [0, 1, 0]]) + [x, y, -.02], .0075, k, True), *[fi(M([(0, 0, 0), (r * .80 * math.cos(b), r * .80 * math.sin(b), 0), (r * .80 * math.cos(b + .55), r * .80 * math.sin(b + .55), 0)], [[0, 1, 2]], [(0, 0, 1.)] * 3).tr(x, y, -.035), '#8fd8f2', l=.55) for b in np.linspace(0, 2 * math.pi, 8)[:-1]]]
    P += [ne(tondo(.008, .32, .010, .003, .2805, .16, z, 0), .1, '#8f86a4', '#a89fbe') for z in np.linspace(-.10, .10, 7)]; return unisci(P)
def lampada_t(): return unisci([gu(tornio(raccorda([(0, 0), (.070, 0), (.072, .012), (0, .020)], .006, 2), 20), .56, .4), gu(tubo([(0, .01, 0), (.012, .22, 0), (.055, .315, 0)], .0085, 6), .54, .4), gu(tornio(raccorda([(.085, 0), (.060, .055), (.024, .085), (0, .088)], [0, .02, .02, 0], 2), 22).rot('z', -16).tr(.075, .270, 0), .57, .4), fi(tornio([(.074, 0), (0, .006)], 18), CALDA, g=0, l=1.).rot('z', -16).tr(.0755, .272, 0)])
def tastiera(w=.62, d=.205, nx=15, nz=5):
    K = []; c = [misto('#8fe8ff', '#c79bff', .5 + .5 * math.sin(i * .5)) if i % 5 else misto('#ff9fe0', '#c79bff', .3) for i in range(nx + nz)]; u = (w - .02) / nx; e = (d - .02) / nz
    for j in range(nz):
        i = 0
        while i < nx: l = 5 if j == nz - 1 and i == 4 else 2 if (j in (1, 2, 3) and i == nx - 2) else 1; K.append((-w / 2 + .01 + u * (i + l / 2), .020, -d / 2 + .01 + e * (j + .5), u * l * .84, .014, e * .82, c[(i + j) % len(c)])); i += l
    return unisci([gu(tondo(w, .024, d, .010, 0, 0, 0, 1), .56, .3), dadi(K).luce(.52).lucido(.05)])
def circuiti(w, d, seme=2, n=13, k=1):
    """piste di circuito piatte, un poco accese"""
    r = np.random.default_rng(seme); P = []
    for i in range(n):
        x, z = r.uniform(-w / 2, w / 2), r.uniform(-d / 2, d / 2); q = [(x, z)]; g = r.integers(8)
        for _ in range(4): l = r.uniform(.05, .16); g = (g + r.choice([-1, 0, 1])) % 8; x = np.clip(x + l * math.cos(g * math.pi / 4), -w / 2, w / 2); z = np.clip(z + l * math.sin(g * math.pi / 4), -d / 2, d / 2); q.append((x, z))
        q = np.array(q); q = q[np.r_[True, np.linalg.norm(np.diff(q, axis=0), axis=1) > .012]]
        if len(q) > 1: P.append(tubo(np.c_[q[:, 0], np.zeros(len(q)), q[:, 1]], .0032, 3, False)); P.append(tornio([(.009, 0), (.009, .003), (0, .004)], 8).tr(q[-1, 0], 0, q[-1, 1]))
    return slot(unisci(P), k, .60).luce(.62).mat(PIENO)
def postazione():
    """la scrivania lunga della foto: computer in vetrina, cuffie, lampada, tastiera accesa, tappetino a circuiti; sopra, lo schermo olografico lo mette il gioco"""
    T1 = .790; c = rett(2.985, .985, .17, 7); P = [gu(sdraia(lastra(rett(2.96, .96, .16, 7), .070, .024, seg=2)).tr(0, T1 - .070, 0), .56, .42), ne(sdraia(lastra(rett(2.90, .90, .14, 5), .065, 0)).tr(0, .655, 0), .4), lume(np.c_[c[:, 0], np.full(len(c), T1 - .052), c[:, 1]], .0095, 3, True), lume(np.c_[c[:, 0] * .993, np.full(len(c), T1 - .096), c[:, 1] * .985], .0095, 1, True)]
    P += [gu(tondo(.56, .64, .82, .07, -1.13, .02, 0, 3), .50), scatola(.34, .66, .84, .12, 4).tr(1.24, 0, 0).col('#33262e', '#6b5358').mat(LEGNO, .8, 1), fi(scatola(2.0, .40, .03, .01).tr(.02, .26, -.30), '#2c3f63', '#3a2f66', .2, .10), lume([(-.80, .640, -.27), (1.02, .640, -.27)], .010, 3)]
    for i in range(3): P += [gu(lastra(rett(.48, .175, .04, 3, (-1.13, .150 + i * .195)), .030, .011, seg=2, retro=False).tr(0, 0, .392), .55), (toppa_l(.10, .0055, .426).tr(-1.13, .545, 0) if i == 2 else fi(tondo(.15, .011, .010, .004, -1.13, .200 + i * .195, .424, 0), '#8f86a4', g=.4))]
    P += [torre_pc().rot('y', 8).tr(-1.10, T1, -.13), cuffie().sc(1.22).rot('y', 16).tr(-.58, T1, -.17), lampada_t().sc(1.15).tr(-.24, T1, -.24), verdino(.16, .055, 3).tr(.06, T1, -.27)] + [m.tr(.32, T1, -.24) for m in pila_(0, 0, 0, 4, 3, .27, .19)] + libri_(.70, 1.02, T1, -.27, 6, .24, .17)
    P += [ne(tornio(raccorda([(0, 0), (.042, 0), (.046, .105), (.040, .105), (.040, .08), (0, .08)], .006, 2), 16).tr(.60, T1, -.05), .35), ne(tubo(curva([(.044, .085, 0), (.075, .080, 0), (.072, .035, 0), (.044, .028, 0)], 3), .007, 5).rot('y', -40).tr(.60, T1, -.05), .35), verdino(.24, .078, 5, 12).tr(1.24, T1, .02), verdino(.13, .046, 8, 9).tr(1.09, T1, -.27)]
    P += [fi(tornio([(.038, 0), (.040, .10), (.034, .10), (.034, .02)], 14).tr(1.02, T1, .20), '#cfc4e4', g=.5)] + [fi(tubo([(1.02 + .010 * i, T1 + .015, .20), (1.02 + .030 * i, T1 + .165 + .012 * (i % 2), .20 + .02 * (i % 3 - 1))], .0055, 4), q, g=.2) for i, q in zip((-1, 0, 1, .5), ('#8a5cff', '#2a2540', '#ff8fc8', '#66c8e8'))]
    P += [ne(sdraia(lastra(rett(1.50, .52, .05, 3), .008, .003, retro=False)).tr(.14, T1, .165), .08, '#1a1730', '#262140'), circuiti(1.36, .40).tr(.14, T1 + .009, .165), tastiera().rot('y', 3).tr(.02, T1 + .008, .150), gu(sfera(.036, 14, .020, .056).tr(.50, T1 + .018, .180), .57, .4), lume([(.50, T1 + .0385, .145), (.50, T1 + .038, .165)], .003, 3), gu(tondo(2.10, .028, .055, .010, .14, T1, -.415, 1), .52), lume([(-.86, T1 + .030, -.415), (1.14, T1 + .030, -.415)], .007, 3)]; return fine(unisci(P), .7)
# ---- contenitori -------------------------------------------------------------------------------------------------------------------
def schiena(w, h, d, r=.10):
    """pannello dietro ai mobili a giorno: si vedono anche da dietro quando si gira la stanza"""
    return gu(lastra(rett(w - .07, h - .07, r, 5, (0, h / 2)), .010, .004, retro=False).rot('y', 180).tr(0, 0, -d / 2 + .006), .46, .30)
def scaffale_(w, h, d, celle, cassetti, seme=1):
    """mobile a giorno: celle = [(x, y, w, h, luce, [cose])], cassetti = [(x, y, w, h, serratura)]"""
    F = [rett(a, b, .055, 4, (x, y)) for x, y, a, b, *_ in celle]; P = [gu(lastra(rett(w, h, .11, 5, (0, h / 2)), d, .030, buchi=F, seg=3).tr(0, 0, -d / 2), .53, .30), schiena(w, h, d)]; T_ = {0: ('#cdbfda', '#b7a7cc', (.16, .12)), 1: ('#efc3a6', '#d9a890', (.34, .26)), 2: ('#c04be8', '#8a3fd8', (.80, .62))}
    for (x, y, a, b, lu, cose), f in zip(celle, F): q, l, e = T_[lu]; P.append(Y.nicchia(rett(a + .014, b + .014, .055, 4, (x, y)), d - .05, q, l, e, None if lu == 2 else '#d8cbe2').tr(0, 0, d / 2 - .014)); P += [m.tr(x, y - b / 2, 0) for m in cose]
    for x, y, a, b, s in cassetti: P += [gu(lastra(rett(a, b, .05, 4, (x, y)), .030, .012, seg=2, retro=False).tr(0, 0, d / 2 - .010), .55), toppa_l(.12, .0060, d / 2 + .024).tr(x, y, 0) if s else fi(tondo(.16, .011, .011, .004, x, y + b * .22, d / 2 + .022, 0), '#8f86a4', g=.4)]
    return P
def cuore_neon(k=.36, c='#ffd2ff', r=.020): return lume(np.r_[arco(.27 * k, 200, 20, 9, (-.24 * k, .20 * k)), arco(.27 * k, 160, -20, 9, (.24 * k, .20 * k)), [(.40 * k, -.10 * k), (.10 * k, -.42 * k), (0, -.48 * k), (-.10 * k, -.42 * k), (-.40 * k, -.10 * k)]] @ np.array([[1, 0, 0], [0, 1, 0]]), r, c=c, chiuso=True, seg=6)
def torre():
    """scaffale alto della foto, fino sotto il bordo della parete"""
    p = lambda m, x, z=0: m.tr(x, 0, z); C = [(-.30, 2.33, .47, .52, 2, [cuore_neon(.40).tr(0, .27, .02)]), (-.30, 1.80, .47, .36, 1, [controller(1.45).rot('x', -28).rot('y', 14).tr(0, .085, .03)]), (-.30, 1.36, .47, .36, 1, [*[p(m, -.07) for m in pila_(0, 0, 0, 2, 2, .26, .19)], controller(1.15, '#3a3458').rot('x', -58).tr(-.07, .085, .02), p(verdino(.16, .050, 4), .16, .03)]), (-.30, .92, .47, .36, 0, [ac(tondo(.27, .24, .26, .03, -.08, 0, 0, 2), .72, .2), toppa_l(.11, .0055, .134).tr(-.08, .125, 0), *libri_(.08, .22, 0, 0, 3, .27, .2)]),
      (.30, 2.33, .47, .52, 0, [p(robot_('#f3effa', '#8f7fc4', k=1.02), -.09, .02), *libri_(.05, .22, 0, 0, 5, .33, .2)]), (.30, 1.80, .47, .36, 0, [*libri_(-.21, .02, 0, 0, 7, .25, .2), p(verdino(.19, .058, 6), .12, .03)]), (.30, 1.36, .47, .36, 1, [*libri_(-.21, -.02, 0, 0, 9, .26, .2), *[p(m, .11) for m in pila_(0, 0, 0, 3, 3, .20, .19)], fi(sfera(.040, 10).tr(.11, .130, 0), '#ffe6b0', l=.9)]), (.30, .92, .47, .36, 0, [fi(sfera(.105, 20).tr(-.06, .125, .02), '#c9f3ff', l=.92, g=.1), gu(tornio([(.045, 0), (.055, .010), (.045, .028), (0, .03)], 14).tr(-.06, 0, .02), .56), *libri_(.08, .22, 0, 0, 11, .24, .2)])]
    return fine(unisci(scaffale_(1.22, 2.76, .42, C, [(-.30, .54, .49, .28, 0), (.30, .54, .49, .28, 1), (-.30, .22, .49, .28, 0), (.30, .22, .49, .28, 0)])), .55)
def libreria():
    p = lambda m, x, z=0: m.tr(x, 0, z); C = [(-.235, 1.55, .40, .40, 2, [cuore_neon(.32).tr(0, .21, .02)]), (-.235, 1.09, .40, .36, 0, [*libri_(-.18, .05, 0, 0, 13, .27, .2), p(verdino(.15, .048, 9), .12, .03)]), (.235, 1.55, .40, .40, 0, [*libri_(-.18, .02, 0, 0, 15, .28, .2), p(robot_('#e9e2fb', '#a48be0', '#ff8fd8', .78, 3), .11, .02)]), (.235, 1.09, .40, .36, 1, [controller(1.25).rot('x', -28).rot('y', -12).tr(0, .078, .03)]), (-.235, .64, .40, .36, 1, [*[p(m, -.05) for m in pila_(0, 0, 0, 5, 4, .24, .19)], p(verdino(.13, .044, 11), .13, .04)]), (.235, .64, .40, .36, 0, libri_(-.18, .18, 0, 0, 17, .28, .2))]
    return fine(unisci(scaffale_(.98, 1.88, .42, C, [(-.235, .245, .42, .30, 1), (.235, .245, .42, .30, 0)])), .55)
def baule():
    """cassettone basso con la serratura accesa"""
    P = [gu(tondo(.98, .50, .47, .075, 0, .04, 0, 3), .52, .34), ne(tondo(.88, .06, .38, .02, 0, 0, 0, 0)), lume([(-.42, .034, .200), (.42, .034, .200)], .008)]
    for x, w, s in ((-.245, .45, 1), (.245, .45, 0)): P += [gu(lastra(rett(w, .37, .055, 4, (x, .29)), .032, .013, seg=2, retro=False).tr(0, 0, .218), .55), toppa_l(.15, .0070, .254).tr(x, .29, 0) if s else fi(tondo(.17, .012, .012, .005, x, .395, .252, 0), '#8f86a4', g=.4)]
    return fine(unisci(P), .6)
def cassaforte():
    P = [gu(tondo(.72, .76, .56, .085, 0, .03, 0, 3), .53, .36), ne(tondo(.60, .05, .46, .02, 0, 0, 0, 0)), gu(lastra(rett(.60, .62, .075, 5, (0, .41)), .034, .014, seg=2, retro=False).tr(0, 0, .262), .56, .36), Y.giunto(zz(rett(.625, .645, .085, 5, (0, .41)), .280), .0055, 2, .30, chiuso=True), toppa_n(.27, .0125, .306).tr(0, .415, 0)] + [gu(tondo(.028, .13, .05, .010, -.340, y, .275, 0), .44) for y in (.22, .52)]; return fine(unisci(P), .6)
# ---- pareti ------------------------------------------------------------------------------------------------------------------------
def asse(w, d=.27, y=0., led=True): P = [gu(sdraia(lastra(np.r_[[(-w / 2, -d), (-w / 2, 0)][1:], rett(w, d, .085, 4, (0, -d / 2))[0:0]] if 0 else rett(w, d, .080, 4, (0, -d / 2)), .055, .018, seg=2)).tr(0, y - .055, 0), .55, .36)]; return P + ([lume([(-w / 2 + .10, y - .060, .10), (w / 2 - .10, y - .060, .10)], .0085, c=CALDA)] if led else [])
def mensola_robot():
    """cinque robot da collezione su una mensola con la luce sotto"""
    R = [robot_('#f3effa', '#c3b2e6', k=.98, capo=0), robot_('#c9b6f0', '#8f7fc4', k=.92, capo=2), robot_('#e6ddf8', '#a48be0', '#7dd8ff', .98, 3), robot_('#efe6f0', '#b06fd8', '#66f0ff', .94, 1), robot_('#f6f2fb', '#7d74a8', '#8fe0ff', .98, 4)]
    P = asse(1.90, .28, -.20) + [r.rot('y', g).tr(-.66 + .33 * i, -.20, .145) for i, (r, g) in enumerate(zip(R, (14, 8, 0, -6, -10)))] + [ac(tondo(.20, .055, .15, .012, .66, -.20, .14, 0), .66)]; P[-2].tr(0, .055, 0); P.append(verdino(.15, .058, 21, 10).tr(-.875, -.20, .13)); return fine(unisci(P), .5, True)
def mensolina():
    """mensolina ad altezza di mano con una pianta nel vaso colorato"""
    return fine(unisci(asse(.52, .28, -.12, False) + [ac(tornio(raccorda([(0, 0), (.066, 0), (.082, .03), (.082, .115), (.076, .125), (.066, .125), (.064, .10), (0, .10)], [0, .02, .02, .008, .004, .004, 0, 0], 2), 18, 40), .50, .3).tr(0, -.12, .14), foglie(17, .21, .080, (18, 84), 31).tr(0, -.01, .14)]), .5, True)
def tralci(x, z, y, seme, giu, n=5, larg=.26):
    r = np.random.default_rng(seme); P = []
    for i in range(n): a = x + larg * (i / max(n - 1, 1) - .5) + r.uniform(-.02, .02); l = giu * r.uniform(.45, 1.) if i % 2 else giu * r.uniform(.75, 1.); P.append(edera([(x + (a - x) * .3, y, z), (a, y + .055, z + .05), (a + .01, y - .04, z + .115), (a + r.uniform(-.03, .03), y - l * .55, z + .120), (a + r.uniform(-.04, .04), y - l, z + .105)], int(10 + l * 24), .072, seme * 7 + i))
    return P
def mensola():
    """due libri, una piantina e l'edera che scende"""
    return fine(unisci(asse(.88, .27, -.02) + [coccio(.080, .12).tr(-.26, -.02, .13), foglie(16, .17, .075, (15, 85), 5).tr(-.26, .10, .13), *tralci(-.26, .13, .09, 3, .62), *libri_(.02, .22, -.02, .12, 22, .22, .16), verdino(.13, .052, 24, 10).tr(.35, -.02, .13)]), .5, True)
def edera_():
    """vaso appeso con una cascata d'edera"""
    return fine(unisci(asse(.44, .27, .42, False) + [coccio(.105, .15).tr(0, .42, .135), foglie(22, .20, .085, (10, 85), 8).tr(0, .56, .135), *tralci(0, .13, .54, 6, 1.02, 8, .36)]), .5, True)
def dischi():
    """due vinili neri con l'etichetta rosa"""
    P = []
    for x, y, r in ((-.11, .25, .215), (.10, -.22, .235)):
        d = tornio([(r, 0), (r, .010), (r * .97, .013), (r * .80, .0125), (r * .78, .0145), (r * .60, .0125), (r * .58, .0145), (r * .42, .0125), (r * .36, .0135), (0, .0135)], 40).col('#15121c'); q = np.hypot(d.p[:, 0], d.p[:, 2]); an = np.arctan2(d.p[:, 0], d.p[:, 2]); d.c = misto('#120f1a', '#4a4560', np.clip(np.cos(an * 2 - .9), 0, 1) ** 6 * (q > r * .36)); P += [d.mat(PIENO).lucido(.55).rot('x', 90).tr(x, y, .012), ac(tornio([(r * .34, 0), (0, .003)], 24), .62, .2).rot('x', 90).tr(x, y, .0255), fi(tornio([(.010, 0), (0, .002)], 8), '#15121c').rot('x', 90).tr(x, y, .029), lume(giro(r * .23, 0, 20) @ np.array([[1, 0, 0], [0, 0, 1], [0, 1, 0]]) + [x, y, .029], .0022, v=.86, chiuso=True)]
    return fine(unisci(P), .3, True)
def neon_lucchetto():
    b, a, t = lucchetto(.62); P = [tubo_neon(zz(b, .035), .0150, chiuso=True), tubo_neon(zz(a, .035), .0150), tubo_neon(zz(t, .035), .0105, chiuso=True), lume(zz(np.array(Polygon(b).buffer(-.044).exterior.coords)[:-1][::2], .030), .0060, chiuso=True, v=.52)] + [gu(tubo([(x, y, 0), (x, y, .035)], .006, 4), .4) for x, y in ((-.15, .02), (.15, .02), (-.12, -.27), (.12, -.27))]; return fine(unisci(P), .2, True)
def neon_cuore(): return fine(unisci([px(cuore_px(.070), .070, '#ff7ae0', .030, .014), *[gu(tubo([(x, y, 0), (x, y, .03)], .006, 4), .4) for x, y in ((-.21, .1), (.21, .1), (0, -.2))]]), .2, True)
# ---- verde e pupazzi ---------------------------------------------------------------------------------------------------------------
def pianta():
    """monstera nel vaso di marmo chiaro"""
    v = gu(tornio(raccorda([(0, 0), (.150, 0), (.175, .10), (.190, .40), (.178, .42), (.160, .42), (.155, .36), (0, .36)], [0, .04, .06, .014, .006, .01, 0, 0], 3), 26, 45), .56, .36); w = v.p; v.c *= (1 - .16 * np.exp(-(np.abs(np.sin(w[:, 0] * 14 + w[:, 1] * 9 + 2.2 * np.sin(w[:, 2] * 11 + w[:, 1] * 6))) / .16) ** 2))[:, None]
    return fine(unisci([v, fi(tornio([(.158, .37), (0, .375)], 18), '#4a3830', g=0), monstera(9, .50, 3, .86).tr(0, .36, 0)]), .7)
def piantina(): return fine(verdino(.24, .088, 2, 13), .4)
def bonsai():
    """bonsai viola: tronco contorto e nuvole di fiori"""
    r = np.random.default_rng(4); P = [gu(tornio(raccorda([(0, 0), (.105, 0), (.130, .03), (.130, .115), (.118, .125), (.105, .125), (.100, .10), (0, .10)], [0, .02, .03, .01, .004, .006, 0, 0], 3), 24, 45), .57, .4), fi(tornio([(.102, .105), (0, .118)], 16), '#5d8a4a', g=0).mat(ERBA, .4)]; c = curva([(0, .10, 0), (.050, .19, .01), (-.030, .28, .0), (.030, .37, .01), (.0, .45, 0)], 5); P.append(tubo(c, [.027, .013], 7).col('#4a3440', '#7a5a62').mat(CORTECCIA, .5))
    for i, (x, y, z, q) in enumerate(((0, .49, 0, .125), (.125, .43, .02, .100), (-.125, .39, .02, .105), (.04, .40, .11, .090), (-.03, .44, -.10, .095), (.06, .55, .0, .080), (-.07, .53, .04, .080))): 
        P.append(tubo([c[int(len(c) * .55)], (x * .6, y - .08, z * .6), (x, y - .02, z)], [.010, .006], 4).col('#5a424c').mat(CORTECCIA, .5)); n = 30; f = fib(n); 
        for j in range(n): m = Pi.petalo(.052, .040, .9, 2, .4); m.col(misto('#7d3fd0', '#e6b6ff', np.clip(.35 + .5 * f[j, 1] + r.uniform(-.2, .2), 0, 1))); m.rot('x', r.uniform(-70, 20)).rot('y', r.uniform(0, 360)); e = f[j]; m.n = norm(m.n * .25 + e); P.append(m.tr(x + e[0] * q, y + e[2] * q * .62, z + e[1] * q).doppia().mat(FOGLIA))
    return fine(unisci(P).vento(lambda p: .12 * ss(.25, .6, p[:, 1])), .4)
def peluche():
    """gatto di pezza bianco e viola, come il cuscino della foto"""
    m = sfera(1, 44, an=24); x, y, z = m.p.T; k = (y + 1) / 2; s = 1 + .10 * ss(.55, .1, k) - .06 * ss(.6, 1., k); m.p = np.c_[x * .31 * s, np.clip((y + .86) / 1.86, 0, 1) * .46, z * .215 * s]; m.liscia(75); fi(m, '#efe8f6', '#fffaff', .06); m = dipingi(m, lambda p: (.300 - .05 * np.cos(np.abs(p[:, 0]) * 9) + .16 * np.exp(-(p[:, 0] / .055) ** 2) + .25 * ss(-.02, -.18, p[:, 2]) * -.6) - p[:, 1], lambda o: ac(o, .66, .06)); P = [m]
    for q in (-1, 1): e = lastra(raccorda([(-.085, 0), (.004 * q, .150), (.085, 0), (-.085, 0)], .030, 4)[:-1], .075, .034, seg=3); P += [ac(e.tr(0, 0, -.037).rot('z', -q * 17).tr(q * .185, .385, -.01), .66, .06), fi(lastra(raccorda([(-.048, 0), (.002 * q, .088), (.048, 0), (-.048, 0)], .016, 3)[:-1], .010, .004, retro=False).tr(0, .022, .034).rot('z', -q * 17).tr(q * .185, .385, -.01), '#ffd3e6', g=.05), ne(sfera(.018, 10, .022, .010).tr(q * .100, .235, .196), .6), fi(sfera(.030, 9, .014, .006).tr(q * .150, .190, .182), '#ffc2dc', g=0), fi(sfera(.052, 12, .032, .060).tr(q * .150, .030, .185), '#fffaff', g=.05)]
    for q in (-1, 1): P += [fi(tubo(curva([(0, .196, .2155), (q * .014, .183, .2150), (q * .030, .192, .2130)], 3), .0038, 4), '#5a4a6a')] + [fi(tubo([(q * .195, .205 - .022 * i, .168), (q * .285, .215 - .034 * i, .100)], .0030, 3), '#b8a8cc') for i in range(2)]
    P.append(fi(sfera(.012, 8, .009, .008).tr(0, .205, .214), '#ff9fc4', g=.2)); P.append(ac(tubo(curva([(.22, .05, -.10), (.36, .06, -.12), (.38, .16, -.10), (.33, .22, -.08)], 4), [.045, .036], 9), .66, .06)); return fine(unisci(P), .5)
def robottino_(): return fine(robot_('#f3effa', '#a48be0', k=.86, capo=0), .4)
# ---- tappeto e altro verde ---------------------------------------------------------------------------------------------------------
def pian(g, y=0.):
    """figure piane (shapely, anche coi buchi) distese a terra; la x resta, la y della figura va verso il fondo della stanza"""
    P = []
    for q in (g.geoms if hasattr(g, 'geoms') else [g]):
        if q.is_empty or q.geom_type != 'Polygon' or q.area < 1e-5: continue
        q = orient(q, 1.); V, t = triangola([np.array(r.coords)[:-1] for r in (q.exterior, *q.interiors)]); P.append(M(np.c_[V, np.zeros(len(V))], t, np.tile([0, 0, 1.], (len(V), 1))))
    return sdraia(unisci(P)).tr(0, y, 0)
def tappeto():
    """tappeto tondo della foto: lucchetto, piste di circuito a giri, crocette e puntini. Tinta scelta = il fondo; i disegni prendono i colori del filo di luce della casa"""
    r = np.random.default_rng(7); a = np.linspace(0, 2 * math.pi, 73)[:-1]; R = 1.70 * (1 + .018 * np.cos(4 * a) + .012 * np.cos(3 * a + 1)); bordo = np.c_[R * np.cos(a), R * np.sin(a)]; B = Polygon(bordo).buffer(-.022); lana = lambda m, k, v, l=0.: slot(m, k, v).mat(LANA, .55).luce(l).lucido(0); P = [lana(sdraia(lastra(bordo, .026, .014, seg=2, retro=False)), 1, .40)]
    y = np.linspace(-2, 2, 25); onda = lambda x0, k, f: Polygon(np.r_[np.c_[x0 + k * np.sin(y * f + x0 * 3), y], [(3, 2), (3, -2)]]); P += [lana(pian(B.intersection(onda(.62, .15, 2.3)), .0285), 4, .19), lana(pian(B.intersection(onda(1.10, .20, 1.7)), .0310), 4, .30)]
    k = 1.62; b, arc, t = lucchetto(k); up = np.array([0, .04]); body = Polygon(b + up); sh = LineString(arc + up).buffer(.112, cap_style=2, resolution=6); key = Polygon(t + up); tutto = body.buffer(.03).union(sh)
    P += [lana(pian(body, .0340), 1, .60), lana(pian(sh.difference(body), .0340), 4, .42), lana(pian(sh.buffer(.026).difference(sh.buffer(-.026)).difference(body.buffer(-.02)), .0365), 4, .82, .32), lana(pian(body.buffer(.036).difference(body.buffer(-.036)), .0385), 4, .84, .34), lana(pian(key, .0365), 1, .30), lana(pian(key.buffer(.024).difference(key.buffer(-.020)), .0385), 4, .86, .36)]
    def tratti(d, w, l0, l1, vuoto, k_, v, l, da=0., a_=1., salta=.0):
        g = tutto.buffer(d, resolution=6).simplify(.006).exterior; L = g.length; s = da * L; o = []
        while s < a_ * L:
            e = min(s + r.uniform(l0, l1), a_ * L)
            if r.random() >= salta: o.append(substring(g, s, e).buffer(w / 2, cap_style=2, join_style=2))
            s = e + vuoto
        return lana(pian(unary_union(o).intersection(B.buffer(-.02)), .0340), k_, v, l)
    P += [tratti(.135, .020, .05, .11, .030, 3, .66, .34, salta=.14), tratti(.195, .018, .5, 1.3, .16, 4, .62, .30, salta=.1), tratti(.245, .022, .04, .10, .034, 3, .72, .34, salta=.34), tratti(.300, .016, .4, .9, .30, 4, .66, .30, salta=.22), tratti(.355, .018, .03, .08, .045, 4, .72, .30, salta=.62)]
    seg = [((-.52, -.28), (-.36, -.50), (-.20, -.50)), ((.20, -.52), (.34, -.52), (.42, -.40)), ((.10, -.44), (.18, -.36), (.18, -.30)), ((-.40, .10), (-.40, .0), (-.32, -.06)), ((.42, .10), (.42, -.04)), ((-1.32, .62), (-.98, .62), (-.86, .50)), ((-1.38, .52), (-1.02, .52)), ((.62, .98), (.86, .74), (1.12, .74)), ((-.98, -.98), (-.70, -.98), (-.60, -.88)), ((.72, -1.02), (.92, -.82))]
    P.append(lana(pian(unary_union([LineString(q).buffer(.009, cap_style=2) for q in seg]).intersection(B), .0365), 3, .62, .32)); pt = []
    for i in range(400):
        c = r.uniform(-1.6, 1.6, 2)
        if len(pt) < 34 and np.hypot(*c) < 1.52 and tutto.distance(Point(c)) > .43 and all(np.hypot(*(c - q)) > .23 for q in pt): pt.append(c)
    G = {0: [], 1: [], 2: []}
    for i, (x, z) in enumerate(pt):
        f = i % 6; q = Point(x, z)
        if f in (0, 3): u = .052 if f else .070; G[i % 3 if i % 3 != 2 else 0].append(LineString([(x - u, z), (x + u, z)]).buffer(.010, cap_style=2).union(LineString([(x, z - u), (x, z + u)]).buffer(.010, cap_style=2)))
        elif f in (1, 4): G[1].append(q.buffer(.040, resolution=4).difference(q.buffer(.021, resolution=3)))
        else: G[2].append(q.buffer(.021 + .010 * (i % 2), resolution=3))
    P += [lana(pian(unary_union(G[j]), .0365), k_, v, .32) for j, k_, v in ((0, 4, .74), (1, 4, .66), (2, 3, .78)) if G[j]]; m = unisci(P); m.a[:] = 1; return m
def germoglio():
    """un germoglio con poche foglie larghe"""
    return fine(unisci([coccio(.105, .15), fi(tornio([(.090, .125), (0, .135)], 14), '#4a3830', g=0), foglie(5, .27, .105, (52, 84), 12, '#3c8a3c', '#b4e67e').tr(0, .13, 0), foglie(4, .17, .080, (22, 50), 13, '#3c8a3c', '#a6dc74').tr(0, .16, 0)]), .4)
def zamia():
    """pianta alta a foglie a coppie"""
    r = np.random.default_rng(9); P = [gu(tornio(raccorda([(0, 0), (.125, 0), (.165, .06), (.165, .22), (.150, .27), (.136, .27), (.130, .22), (0, .22)], [0, .03, .05, .03, .006, .006, 0, 0], 3), 26, 45), .57, .4), fi(tornio([(.134, .235), (0, .245)], 16), '#4a3830', g=0)]
    for i in range(9):
        g = i * 2.4 + r.uniform(-.2, .2); inc = .10 + .30 * (i / 8); h = r.uniform(.52, .74) * (1 - .25 * inc); d = np.array([math.sin(g), 0, math.cos(g)]); q = curva([(d * .035 + [0, .22, 0]), (d * (.05 + .35 * inc) * .5 + [0, .22 + h * .5, 0]), (d * (.05 + 1.0 * inc) * .62 + [0, .22 + h, 0])], 5); P.append(tubo(q, [.012, .005], 5).col('#3f7a3a', '#77b85a')); lato = np.array([d[2], 0, -d[0]])
        for j in range(2, len(q)):
            tt = norm(q[j] - q[j - 1])
            for s in (-1, 1): 
                l = .155 * (1 - .30 * j / len(q)) * r.uniform(.9, 1.1); m = Pi.petalo(l, l * .50, .5, 2, .35); f = norm(lato * s * .80 + tt * .62 + np.array([0, .12, 0])); n = norm(np.cross(f, np.cross(np.array([0, 1., 0]) + d * .4, f))); b_ = np.cross(f, n); M3 = np.stack([b_, n, f], 1); m.p = m.p @ M3.T + q[j]; m.n = m.n @ M3.T; m.col(misto('#2f7a40', '#8fd86c', r.uniform(.15, .95))); P.append(m.mat(FOGLIA).doppia())
    return fine(unisci(P).vento(lambda p: .16 * ss(.3, .9, p[:, 1])), .5)
CYBER = dict(zolla1=zolla1, zolla2=zolla2, zolla3=zolla3, zollaC=zollaC, zerbino=zerbino, letto=letto, cuccia=cuccia, sedia=sedia, tavolino=tavolino, lanterna=lanterna, tazza=tazza, scrivania=scrivania, postazione=postazione, torre=torre, libreria=libreria, baule=baule, cassaforte=cassaforte, mensola_robot=mensola_robot, mensola=mensola, edera=edera_, dischi=dischi, neon_lucchetto=neon_lucchetto, neon_cuore=neon_cuore, pianta=pianta, piantina=piantina, bonsai=bonsai, peluche=peluche, robottino=robottino_, tappeto=tappeto, germoglio=germoglio, zamia=zamia, mensolina=mensolina)
TANTI = dict(letto=8000, postazione=13000, torre=9000, sedia=6500, libreria=7000, mensola_robot=6500, bonsai=6000, cuccia=5600) # pezzi che possono avere più triangoli
