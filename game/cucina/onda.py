# Gli edifici col tetto a onda: la casa della Chiave (casa1). Stesse regole di cyber.py: il pieno si restituisce, VETRO, OLO e LUCI a parte.
from cyber import *
import cyber as Y
import shapely, shapely.affinity as Af
from shapely.geometry import Polygon, Point, LineString, box
from shapely.ops import unary_union
LILLA, LILLA1, LILLA2 = '#a893d6', '#c9bbe6', '#e6def2'; BIANCO = '#ece7ee'
MUSCHIO, MUSCHIO1 = '#4f8f46', '#9ed46c'
# ---- sagome piane (shapely) ------------------------------------------------------------------------------------------------
def anelli(g, tol=.004):
    """contorno esterno e buchi di un poligono, pronti per lastra()"""
    g = g.simplify(tol); return np.array(g.exterior.coords)[:-1], [np.array(i.coords)[:-1] for i in g.interiors]
def pezzi(g): return [q for q in getattr(g, 'geoms', [g]) if q.area > 1e-5]
def lastre(g, h, bev=.01, tol=.004, **k): return unisci([lastra(e, h, bev, b, **k) for e, b in (anelli(q, tol) for q in pezzi(g))])
def morbida(g, r): return g.buffer(r).buffer(-2 * r).buffer(r)
def piana(g, y=0., h=.05, bev=.015, tol=.012, **k): return lastre(Af.scale(g, 1, -1, origin=(0, 0)), h, bev, tol, **k).rot('x', -90).tr(0, y, 0)   # sagoma in (x, z), posata a terra
def s_toppa(k=1., d=0.): return unary_union([Point(0, .115 * k).buffer(.150 * k + d, 10), Polygon([(-.066 * k - d, .05 * k), (.066 * k + d, .05 * k), (.125 * k + d, -.29 * k - d), (-.125 * k - d, -.29 * k - d)])])
def s_chiave(g=-35):
    c = [(.082 * math.cos(a), .082 * math.sin(a)) for a in np.radians((90, 210, 330))]; k = unary_union([Point(p).buffer(.108, 8) for p in c] + [Point(0, 0).buffer(.12, 8), box(-.036, -.54, .036, -.05), box(0, -.54, .135, -.475), box(0, -.435, .105, -.375)]).buffer(.016, 3).buffer(-.016, 3).difference(Point(0, .045).buffer(.052, 6)); return Af.rotate(Af.translate(k, 0, .19), g, origin=(0, 0))
def s_arco(r, y0, molla, z=0.): return unary_union([Point(0, molla).buffer(r, 14), box(-r, y0, r, molla)]).intersection(box(-9, y0, 9, 99))
# ---- tetto a onda ------------------------------------------------------------------------------------------------------------
def rete(R, chiusa=True, ang=44):
    """superficie da righe di punti (dal bordo alla cima), ognuna di N punti lungo il giro"""
    V = np.stack(R, 1); n, k = V.shape[:2]; g = np.arange(n * k).reshape(n, k); g = np.r_[g, g[:1]] if chiusa else g; a, b, c, d = (q.ravel() for q in (g[:-1, :-1], g[1:, :-1], g[1:, 1:], g[:-1, 1:])); return M(V.reshape(-1, 3), np.r_[np.c_[a, c, b], np.c_[a, d, c]]).liscia(ang)
class Onda:
    """guscio su pianta a superellisse il cui orlo sale e scende: e(x, z) = quota dell'orlo. Angoli in gradi: 0 = destra, 90 = davanti, 180 = sinistra"""
    def __init__(s, A, B, c, apice, e, n=2.7, m=2.35, r=.12, N=88): s.A, s.B, s.c, s.ap, s.e, s.n, s.m, s.r = A, B, c, apice, e, n, m, r; s.th = np.linspace(0, 360, N + 1)[:-1]; s._g = None
    def orlo(s, g, k=1.): a = np.radians(g); c, q = np.cos(a), np.sin(a); f = (np.abs(c) ** s.n + np.abs(q) ** s.n) ** (-1 / s.n) * k; x = s.c[0] + s.A * f * c; z = s.c[1] + s.B * f * q; return np.stack([x, s.e(x, z), z], -1)
    def fuori(s, g): d = s.orlo(g + .1) - s.orlo(g - .1); return norm(np.stack([d[..., 2], 0 * d[..., 0], -d[..., 0]], -1))
    def _p(s, g, t): E = s.orlo(g); f = np.clip(t, 0, 1) * math.pi / 2; q = np.cos(f) ** (2 / s.m); h = np.sin(f) ** (2 / s.m); return np.stack([s.ap[0] + (E[..., 0] - s.ap[0]) * q, E[..., 1] + (s.ap[1] - E[..., 1]) * h, s.ap[2] + (E[..., 2] - s.ap[2]) * q], -1)
    def nor(s, g, t): t = np.clip(t, .004, .97); return norm(np.cross(s._p(g, t + .003) - s._p(g, t - .003), s._p(g + .3, t) - s._p(g - .3, t)))
    def p(s, g, t, su=0.): g, t = np.broadcast_arrays(np.asarray(g, 'f8'), np.asarray(t, 'f8')); P = s._p(g, t); return P if np.ndim(su) == 0 and su == 0 else P + s.nor(g, t) * np.asarray(su)[..., None]
    def sotto(s, a, d=0., sal=.25): a = math.radians(a); o = s.fuori(s.th); P = s.orlo(s.th) + o * (s.r * (math.cos(a) - 1) - d); P[:, 1] += s.r * math.sin(a) + d * sal; return P
    def fascia(s, righe, **k): return rete([r if isinstance(r, np.ndarray) else s.p(s.th, *r) for r in righe], **k)
    def lungo(s, t, a0, a1, su=0., n=40): g = np.linspace(a0, a1, n); return s.p(g, t(g) if callable(t) else t, su)
    def sopra(s, x, z):
        """punto e normale del tetto sopra (x, z)"""
        if s._g is None: g, t = np.meshgrid(np.linspace(0, 359, 360), np.linspace(.01, .985, 130)); s._g = (g.ravel(), t.ravel(), s.p(g.ravel(), t.ravel()))
        g, t, P = s._g; i = int(np.argmin((P[:, 0] - x) ** 2 + (P[:, 2] - z) ** 2)); return P[i], s.nor(np.array([g[i]]), np.array([t[i]]))[0]
def pianta(A, B, c, n=2.7, N=64): a = np.linspace(0, 2 * math.pi, N + 1)[:-1]; q, k = np.cos(a), np.sin(a); f = (np.abs(q) ** n + np.abs(k) ** n) ** (-1 / n); return Polygon(np.c_[c[0] + A * f * q, c[1] + B * f * k])
def prisma(p, P0, n, a, b, r, h0, h1):
    """volume a bordi tondi (a, b semilati) lungo la normale orizzontale n, per scavare finestre"""
    n = norm(np.asarray(n, 'f8')); t = np.array([n[2], 0, -n[0]]); q = p - P0; w = q @ n; return np.maximum(rr2(q @ t, q[:, 1], a, b, r), np.abs(w - (h0 + h1) / 2) - (h1 - h0) / 2)
# ---- piccole cose ------------------------------------------------------------------------------------------------------------
def muschio(x, z, rx, rz, seme=1, h=.09):
    """montagnola di muschio con qualche ciuffo"""
    rng = np.random.default_rng(seme); m = sfera(1, 18, meta=.05, an=6); m.sc(rx, h, rz); m.p[:, :] += (m.n * [1, .4, 1]) * (.045 * np.sin(m.p[:, 0] * 17 + seme) * np.cos(m.p[:, 2] * 15))[:, None]; m.col(MUSCHIO, MUSCHIO1).mat(ERBA, 1.2); o = [m]
    for i in range(3): a = rng.uniform(0, 6.28); q = .62 * rng.uniform(.4, 1); o.append(foglie(9, .20 * rng.uniform(.8, 1.2), .026, (12, 48), seme + i, '#3f8a3c', '#b4e070', .02, 1.).vento(lambda p: .5 * np.clip(p[:, 1] / .2, 0, 1)).tr(q * rx * math.cos(a), h * .55, q * rz * math.sin(a)))
    return unisci(o).tr(x, -.015, z)
def ciottoli(g, n=60, seme=1, r=(.028, .062), c=('#cfc6dc', '#a99cc2', '#ece6f2'), y=.09):
    """sassolini sparsi dentro la sagoma g"""
    rng = np.random.default_rng(seme); x0, z0, x1, z1 = g.bounds; o = []; k = 0
    while len(o) < n and k < n * 14:
        k += 1; x, z = rng.uniform(x0, x1), rng.uniform(z0, z1)
        if g.contains(Point(x, z)): q = rng.uniform(*r); o.append(sfera(q, 6, q * .62, q * rng.uniform(.75, 1.1), 4).rot('y', rng.uniform(0, 180)).tr(x, y, z).col(misto(c[0], c[1 + int(rng.random() < .4)], rng.random())))
    return unisci(o).mat(PIENO).lucido(.25)
def alberello(h=1.25, R=.60, seme=1, c0='#2f7d36', c1='#a6df62'):
    """alberello tondo dal tronco a forcella"""
    t = curva([(0, 0, 0), (.03, h * .45, .01), (-.02, h * .80, 0)], 5); P = [tubo(t, [.085, .055, .050], 8), tubo(curva([(.02, h * .55, 0), (.14, h * .82, .03), (.26, h * 1.05, .05)], 4), [.038, .022], 6), tubo(curva([(-.01, h * .60, 0), (-.13, h * .85, -.03), (-.24, h * 1.05, -.04)], 4), [.036, .022], 6)]; P = [unisci(P).col('#6b4634', '#a4745a').mat(CORTECCIA, .5)]; P.append(cespo(R, seme, c0, c1, 120, .27).tr(0, h * .92, 0)); return unisci(P)
def lanterna(h=.42, acc=None, luce='#ffd48a'):
    """lanternina a cupola: base, cilindro acceso, cappello bianco"""
    k = h / .42; return unisci([slot(tornio(raccorda([(.165, 0), (.165, .035), (.13, .06), (.125, .115), (.10, .13)], .02, 2), 18, 40), 2, .5).lucido(.4), tornio([(.108, .125), (.108, .235)], 16, 30).col('#ffb868', luce).luce(1.), tornio(raccorda([(.10, .228), (.150, .232), (.158, .275), (.125, .345), (.062, .388), (0, .398)], [0, .012, .03, .05, .04, 0], 3), 18, 60).col(BIANCO).mat(PIENO).lucido(.45)]).sc(k)
def fungolamp(h=.55):
    """lampada bianca ricurva col fianco acceso, come nella foto"""
    k = h / .55; c = curva([(0, .08, 0), (0, .30, -.01), (.01, .44, .03), (.02, .47, .11)], 5); P = [slot(tornio(raccorda([(.15, 0), (.15, .05), (.115, .10), (.10, .16), (0, .17)], .02, 2), 18, 40), 2, .5).lucido(.4), tubo(c, [.082, .088, .098, .088], 10).col(BIANCO).mat(PIENO).lucido(.45), sfera(.070, 10, .125, .052).tr(0, .30, .068).col('#ffcf85').luce(1.)]; return unisci(P).sc(k)
def chiavina(h=.32, c='#efdcb4'): r = h * .20; a = np.linspace(0, 2 * math.pi, 11)[:-1]; return unisci([tubo(np.c_[r * np.cos(a), h * .30 + r * np.sin(a), 0 * a], h * .055, 4, False, True), tubo([(0, h * .10, 0), (0, -h * .5, 0)], h * .055, 5), scatola(h * .20, h * .075, h * .07, .003).tr(h * .11, -h * .49, 0), scatola(h * .16, h * .075, h * .07, .003).tr(h * .09, -h * .30, 0)]).col(c).mat(PIENO).luce(.30).lucido(.4)
def finestra_c(w, h, r, prof=.5, croce=True, cose=(), sp=.105, col=1):
    """finestra stondata: cornice bianca, controcornice lilla, stanzina ambrata accesa; torna (pieno, vetro). Guarda +z, origine al centro sul muro"""
    P = [slot(lastra(rett(w + .26, h + .26, r + .12, 5), sp, .045, [rett(w + .03, h + .03, r + .015, 5)], seg=2), 1, .53).tr(0, 0, -.03).mat(PIENO).lucido(.45), slot(lastra(rett(w + .07, h + .07, r + .03, 5), .05, .012, [rett(w - .05, h - .05, r - .02, 5)]), 2, .56).tr(0, 0, -.03).mat(PIENO).lucido(.35), nicchia(rett(w, h, r, 5), prof, '#ffdba0', '#e8a05c', (.66, .46), '#a86a44').tr(0, 0, -.02)]
    if croce: P += [slot(scatola(.034, h, .030, .008), 1, .52).tr(0, -h / 2, .0), slot(scatola(w, .034, .030, .008), 1, .52).tr(0, -h * .06, 0)]
    P += [c.tr(0, 0, -prof - .02) for c in cose]; return unisci(P), vetro(lastra(rett(w, h, r, 4), .006, 0, retro=False).tr(0, 0, -.012), '#fff1dc', .06)
def mensola(w, y, z, c='#b5794c', d=.22): return scatola(w, .035, d, .008).tr(0, y, z).col(c).luce(.34).mat(LEGNO, .6)
def libri(x, y, z, n=5, seme=1, s=1.): rng = np.random.default_rng(seme); c = ('#8c62d8', '#f1d9b0', '#5f86c8', '#e07a9a', '#efe2f4', '#5cb8b0'); return unisci([scatola(.042 * s, (.13 + .06 * rng.random()) * s, .11 * s, .006).tr(x + .047 * s * i, y, z).col(c[(i + seme) % 6]).luce(.28).mat(CARTA) for i in range(n)])
def lampadina(x, y, z, r=.055, filo_=.2): return unisci([tubo([(x, y + filo_, z), (x, y + r, z)], .006, 4, False).col('#4a3a48'), sfera(r, 10).tr(x, y, z).col('#ffdc9a').luce(1.)])
# ---- casa della Chiave ---------------------------------------------------------------------------------------------------------
def olo_chiave(c='#5b7dff', c2='#a5b4ff', c3='#8a5bff'):
    k = s_chiave(); e, b = anelli(k, .003); f = lambda q: np.c_[q, 0 * q[:, 0]]; L = [filo(f(e), c2, .0105, 1., True, .30, 0, 4), filo(f(b[0]), c2, .0085, 1., True, .30, 0, 3), _v(k, c, .42, .30)]
    q = cerchio(.415, 0, 44) @ rotm('x', 90).T; L += [filo(q, c2, .0095, 1., True, .30, 0, 4), filo(q * 1.065, c, .0035, .7, True, .30, 0, 3), _v(Point(0, 0).buffer(.41, 9), c, .16, .30)]
    L += [filo(cerchio(.62, .02, 48, (9, -5)), c3, .0055, .9, True, .56, 0, 3), filo(cerchio(.56, .02, 48, (14, 6)), c, .0035, .6, True, .56, 0, 3)]
    rng = np.random.default_rng(4)
    for i in range(9): x, y = rng.uniform(-.50, .50), rng.uniform(-.44, .44); w = rng.uniform(.05, .16); L.append(filo([(x, y, -.03), (x + w, y, -.03)], c, .0035, .55, False, .30, 0, 3))
    return unisci(L + base_olo(.26, -.60, c3, .34))
def _v(g, c, a, giro, fisso=0): return Y._o(unisci([M(np.c_[V, 0 * V[:, 0]], t, np.tile([0, 0, 1.], (len(V), 1))) for V, t in (triangola([x, *b]) for x, b in (anelli(q, .006) for q in pezzi(g)))]), 3, c, a, giro, fisso)
Y.OLOGRAMMI['chiave'] = olo_chiave
def chiave():
    """casa1: guscio bianco con la grande fascia viola a onda, arco e porta con la serratura accesa, ologramma della chiave, giardino di lavanda"""
    P = []; G = []; X0 = -.72; Y0 = .28; av = lambda x: 1.94 + 1.12 * ss(-2.55, -.30, x) - .60 * ss(.80, 2.05, x); die = lambda x: 2.02 + .42 * ss(-3., .6, x); e = lambda x, z: die(x) + (av(x) - die(x)) * ss(-1.2, .9, z); O = Onda(2.88, 2.20, (X0, 0.), (-.35, 4.12, -.32), e); th = O.th; E = O.orlo(th); dav = ss(-.6, 1.0, E[:, 2]); tb = .13 + dav * (.045 + .035 * ss(-1.6, .2, E[:, 0]) + .07 * ss(1.1, 2.1, E[:, 0])); TB = lambda g: np.interp(np.mod(g, 360), np.r_[th, 360], np.r_[tb, tb[:1]])
    # tetto: fascia viola che gira sotto l'orlo, guscio bianco con il labbro
    P.append(slot(O.fascia([O.sotto(-90, .74), O.sotto(-90, .28), O.sotto(-90), O.sotto(-62), O.sotto(-32), *[(tb * q, 0.) for q in (0, .10, .24, .42, .62, .82, 1.04)]]), 2, .5).mat(PIENO).lucido(.45)); f = lambda q: tb + (1 - tb) * q
    P.append(slot(O.fascia([(tb - .004, -.02), (tb - .010, .030), (tb - .002, .058), (f(.02), .066), *[(f(q), .066) for q in (.07, .14, .22, .31, .41, .52, .64, .77, .90, 1.)]]), 1, .5).mat(PIENO).lucido(.50))
    P.append(neon(O.lungo(lambda g: TB(g) * .36, 200, 101, .006, 46), .026)); P.append(neon(O.lungo(lambda g: TB(g) * .46, 95.5, 87, .010, 10), .030)); q = lambda g: np.interp(g, (30, 90, 150, 205), (.80, .60, .50, .52)); P.append(slot(tubo(O.lungo(q, 205, 36, .055, 40), [.055, .075, .07, .05, .015], 6, schiaccia=.5), 2, .5).mat(PIENO).lucido(.45))
    for g in (62, 118, 150, 185, 235, 300): P.append(giunto(O.p(np.full(14, g * 1.), np.linspace(TB(g) + .02, .93, 14), .066), .0085, 1, .34))
    # torretta tonda con la feritoia accesa
    p, n = O.sopra(-1.95, -.62); T = [slot(tornio(raccorda([(.74, -.20), (.72, .06), (.62, .13), (.54, .14)], .05, 3), 32, 50), 2, .5).lucido(.45), slot(tornio(raccorda([(.56, .10), (.55, .22), (.48, .27)], .03, 2), 32, 50), 1, .52).lucido(.45), slot(tornio([(.485, .22), (.475, .42)], 32, 50), 2, .46).lucido(.4), slot(tornio(raccorda([(.44, .36), (.56, .38), (.55, .50), (.38, .62), (.18, .665), (0, .67)], [0, .05, .10, .12, .1, 0], 4), 32, 60), 1, .52).lucido(.5), slot(tornio([(.30, .640), (.20, .672), (0, .684)], 24, 60), 2, .52).lucido(.45)]; a = np.radians(np.linspace(-32, 18, 9)); T.append(neon(np.c_[.485 * np.sin(a), 0 * a + .315, .485 * np.cos(a)], .034)); P.append(posa(unisci(T).rot('x', 90), p - n * .05, norm(n + np.array([-.10, 1.3, .10]))) if 0 else unisci(T).rot('z', 5).tr(*(p - [0, .10, 0])))
    # muri
    def grezzo(p): k = 1 + .05 * np.cos(np.clip((p[:, 1] - 1.2) / 1.6, -1, 1) * math.pi / 2); q = np.c_[(p[:, 0] - X0) / k, p[:, 1], p[:, 2] / k]; return smax(dbox(q, (0, .9, 0), (2.50, 2.9, 1.86), 1.12), p[:, 1] - (e(p[:, 0], p[:, 2]) + .12), .04)
    piatto = lambda q: (q[0], norm(q[1] * [1, 0, 1])); f1 = piatto(tocca(grezzo, (-1.56, 1.33, 0), (-.06, 0, 1))); f2 = piatto(tocca(grezzo, (X0 - .6, 1.33, .10), (-.92, 0, .42))); f3 = piatto(tocca(grezzo, (.66, 1.40, .72), (math.sin(math.radians(38)), 0, math.cos(math.radians(38))))); F = [(f1, .98, 1.00, .27), (f2, .80, 1.02, .25), (f3, .46, 1.04, .20)]
    def corpo(p):
        d = grezzo(p); a = np.hypot((p[:, 0] + 2.16) / .66, np.maximum(p[:, 1], 0) / .66); fin = np.maximum((a - 1) * .6, np.abs(p[:, 2] - 1.48) - .50); d = smin(d, fin, .12)
        for (c, n), w, h, r in F: d = smax(d, -prisma(p, c, n, w / 2 + .02, h / 2 + .02, r, -.62, .5), .03)
        return smax(d, -np.maximum(rr2(p[:, 0], p[:, 1] - Y0 - .82, .60, 1.02, .58), 1.60 - p[:, 2]), .03)
    m = scolpisci(corpo, (-3.75, -.12, -2.20), (2.05, 3.60, 2.35), .062); m.semplifica(.13, .007, .8); P.append(slot(m, 1, .5).mat(PIENO).lucido(.45))
    for (c, n), w, h, r, cose in ((*F[0], [mensola(1.0, -.28, .20, d=.34), pianticella(.24, .07, 4, '#8a6fc0').tr(-.30, -.245, .24), chiavina(.30).rot('z', 4).tr(.16, .16, .30), chiavina(.26).rot('z', -5).tr(.33, .18, .30), tubo([(-.5, .37, .30), (.5, .37, .30)], .010, 4).col('#8a5a3c').luce(.3), lampadina(-.18, .22, .22), libri(.10, -.245, .16, 5, 2), tornio([(0, -.5), (.24, -.5), (.26, -.40), (0, -.39)], 14).tr(.12, 0, .22).col('#c98a5a').luce(.3)]), (*F[1], [mensola(.8, -.18, .20), mensola(.8, .20, .14, d=.16), pianticella(.24, .07, 7, '#8a6fc0').tr(-.14, -.145, .22), libri(-.02, .235, .12, 5, 3, .8), pianticella(.16, .05, 9, '#efe2f4').tr(-.25, .235, .14), lampadina(.18, .26, .26), libri(.10, -.145, .16, 4, 1)]), (*F[2], [mensola(.5, -.40, .20, '#e6def2', .5), slot(lastra(rett(.36, .50, .09, 3), .05, .015, [rett(.27, .41, .06, 3)]), 1, .5).tr(0, .03, .02).luce(.25), chiavina(.30).tr(-.09, .02, .07), chiavina(.30).tr(0, .02, .07), chiavina(.30).tr(.09, .02, .07)])): a, v = finestra_c(w, h, r, .50, w > .6, cose); P.append(posa(a, c, n)); G.append(posa(v, c, n))
    c, n = f3; P.append(posa(unisci([slot(lastra(rett(.66, .10, .045, 3), .24, .03), 1, .5), slot(scatola(.30, .012, .10, .003).tr(0, .05, .10), 2, .5)]).rot('x', 0), c + [0, -.60, 0], n)); P.append(posa(neon([(-.22, -.062, .20), (.22, -.062, .20)], .010, seg=4), c + [0, -.60, 0], n))
    # linee viola incassate, giunti, applique e targhetta
    lin = lambda L, r=.030, k=2, v=.5: slot(tubo(curva(lungo(grezzo, [((x, y, 0), (0, 0, 1)) for x, y in L], .004), 3), r, 6, schiaccia=.55), k, v).mat(PIENO).lucido(.4); P.append(lin([(-2.06, 1.98), (-1.62, 2.06), (-1.24, 2.22), (-1.06, 2.36)])); P.append(lin([(-.98, 2.42), (-.86, 2.54), (-.74, 2.62)])); P.append(lin([(.96, 2.56), (1.14, 2.46), (1.30, 2.26), (1.48, 2.14)]))
    cer = lambda y, a0, a1, n: lungo(grezzo, [((X0, y, 0), (math.sin(math.radians(t)), 0, math.cos(math.radians(t)))) for t in np.linspace(a0, a1, n)], -.001); mer = lambda t, y0, y1, n=9: lungo(grezzo, [((X0, y, 0), (math.sin(math.radians(t)), 0, math.cos(math.radians(t)))) for y in np.linspace(y0, y1, n)], -.001); P += [giunto(cer(1.98, 62, 200, 24), .009, 1, .36), giunto(cer(.52, 58, 250, 30), .009, 1, .36), giunto(cer(1.98, -110, -48, 10), .009, 1, .36)] + [giunto(mer(t, .3, y), .009, 1, .36) for t, y in ((-44, 1.96), (54, 2.3), (90, 2.3), (135, 2.1), (180, 2.0), (225, 2.0))]
    P.append(slot(tubo(cer(.56, -112, -72, 10), .040, 6, schiaccia=.5), 2, .5).lucido(.4)); p, n = tocca(grezzo, (X0 - .6, 1.62, .4), (-.62, 0, .80)); P.append(posa(unisci([slot(lastra(rett(.15, .36, .07, 4), .05, .02), 1, .46), slot(sfera(.085, 12, .11, .09).tr(0, .10, .07), 1, .52).lucido(.5), sfera(.062, 12, .13, .06).tr(0, -.05, .085).col('#ffd89a').luce(1.)]), p, norm(n * [1, 0, 1])))
    p, n = tocca(grezzo, (X0 - .6, .98, .4), (-.62, 0, .80)); P.append(posa(unisci([slot(lastra(rett(.17, .28, .08, 4), .035, .014), 1, .47), lastre(s_toppa(.42), .012, 0).tr(0, 0, .036).col('#5a3a9a')]), p, norm(n * [1, 0, 1])))
    P.append(slot(tubo([(-2.16 + .69 * math.cos(a), .68 * math.sin(a), 1.93) for a in np.radians(np.linspace(6, 174, 20))], .048, 7, schiaccia=.8), 2, .5).lucido(.45)); P.append(neon([(-2.16 + .45 * math.cos(a), .45 * math.sin(a), 1.99) for a in np.radians(np.linspace(20, 66, 9))], .024)); P.append(giunto(np.array([(-2.16 + .45 * math.cos(a), .45 * math.sin(a), 1.978) for a in np.radians(np.linspace(72, 176, 14))]), .009, 1, .36))
    # basamento lilla, arco, porta
    pl = pianta(2.68, 2.04, (X0, 0)); P.append(slot(piana(pl, 0, Y0, .06, seg=2, retro=False), 2, .62).mat(PIENO).lucido(.35)); sp = Y0 + 1.20; A = s_arco(.90, 0, sp); P.append(slot(lastre(A.difference(s_arco(.665, -1, sp)), .62, .085, seg=3).tr(0, 0, 1.56), 2, .5).mat(PIENO).lucido(.45)); P.append(slot(lastre(s_arco(.68, 0, sp).difference(s_arco(.545, -1, sp)), .50, .05, seg=2).tr(0, 0, 1.58), 1, .53).mat(PIENO).lucido(.45)); q = np.r_[[(-.845, .36), (-.845, .8)], arco(.845, 180, 64, 22, (0, sp))]; P.append(neon(np.c_[q, 0 * q[:, 0] + 2.168], .026)); P.append(slot(lastre(s_arco(.56, 0, sp), .05, .01).tr(0, 0, 1.86), 3, .47).mat(PIENO).lucido(.35))
    yk = Y0 + .98; tp = Af.translate(s_toppa(1.34, .125), 0, yk); por = s_arco(.545, Y0 + .02, sp).buffer(-.055, 6).difference(tp.buffer(.055))
    for s in (-1, 1):
        for y0, y1 in ((Y0 + .08, Y0 + .90), (Y0 + .945, 3.)): g = por.intersection(box(min(s * .055, s * 2), y0, max(s * .055, s * 2), y1)); P.append(slot(lastre(morbida(g, .02), .04, .016), 3, .53).tr(0, 0, 1.905).mat(PIENO).lucido(.4))
        P.append(sfera(.034, 10, .034, .02).tr(s * .36, Y0 + .92, 1.955).col('#fff4ff').luce(1.)); P.append(slot(tubo(np.c_[arco(.052, 0, 360, 14)[:-1] + [s * .36, Y0 + .92], np.full(14, 1.948)], .010, 4, False, True), 3, .60))
    P += [slot(scatola(.050, h, .05, .012), 1, .53).tr(0, y, 1.925).lucido(.4) for y, h in ((Y0 + .02, .50), (yk + .40, sp + .54 - yk - .40))]; P.append(slot(lastre(s_toppa(1.34, .125).difference(s_toppa(1.34, .035)), .085, .034, seg=2).tr(0, yk, 1.915), 1, .54).mat(PIENO).lucido(.45)); P.append(lastre(s_toppa(1.34, .045), .012, 0).tr(0, yk, 1.925).col('#ffcf8e').luce(1.)); P.append(lastre(s_toppa(1.34, -.030), .012, 0).tr(0, yk - .004, 1.940).col(lambda p, n: misto('#7a4b5e', '#d79a78', ss(yk - .4, yk + .3, p[:, 1]))).luce(.50))
    # proiettore sull'arco
    d = unisci([slot(tornio(raccorda([(0, -.10), (.20, -.10), (.34, -.03), (.36, .03), (.27, .085), (.22, .09)], .03, 3), 28, 50), 2, .52).lucido(.45), slot(tornio([(.235, .082), (.225, .10), (.155, .10), (.15, .07)], 28, 40), 1, .52).lucido(.4), tornio([(.155, .085), (0, .088)], 24).col('#dccbff').luce(1.)]); d.sc(1.05, 1., .80); P.append(d.rot('x', 7).tr(0, 2.50, 2.06)); P.append(neon([(-.07, 2.375, 2.225), (.07, 2.375, 2.225)], .022))
    # gradini con la piastrella della serratura, sponde ricurve
    for w, z1, h in ((1.78, 3.08, .093), (1.74, 2.78, .187), (1.70, 2.48, .28)): P.append(piana(morbida(box(-w / 2, 1.5, w / 2, z1), .08), 0, h, .028, seg=2, retro=False).col(LILLA, LILLA1).mat(INTONACO, .9).lucido(.15))
    P.append(scatola(.42, .014, .52, .004).tr(0, Y0, 2.20).col('#9a83cf').lucido(.3)); P.append(lastre(s_toppa(.42), .006, 0).rot('x', -90).tr(0, Y0 + .016, 2.24).col('#e7d5ff').luce(1.)); P += [neon([(-.19, y, z), (.19, y, z)], .012, seg=4) for y, z in ((.235, 2.482), (.142, 2.782), (.05, 3.082))]
    f = raccorda([(1.70, 0), (1.70, .66), (2.06, .68), (2.46, .60), (2.86, .33), (3.20, .22), (3.30, .16), (3.30, 0)], [0, .06, .3, .3, .3, .2, .06, 0], 4); P += [slot(lastra(f, .19, .07, seg=3, liscio=50).rot('y', -90).tr(x, 0, 0), 1, .5).mat(PIENO).lucido(.4) for x in (-.87, 1.06)]
    # aiuola a sinistra: cordolo lilla, ghiaia, alberello, fiori, lampada
    gi = pianta(3.42, 3.06, (X0, .02)); sett = Polygon([(X0, 0), *[(X0 + 6 * math.cos(a), 6 * math.sin(a)) for a in np.radians(np.linspace(113, 208, 12))]]); g = morbida(gi.intersection(sett).difference(pl.buffer(-.04)), .10); P.append(slot(piana(g.difference(g.buffer(-.15)), 0, .17, .05, seg=2, retro=False), 2, .64).mat(PIENO).lucido(.35)); P.append(slot(piana(g.buffer(.035).difference(g.buffer(-.02)), 0, .085, .03, retro=False), 2, .5).lucido(.4)); P.append(piana(g.buffer(-.12), 0, .10, 0, retro=False).col('#7c8f5a').mat(ERBA, 1.2)); P.append(ciottoli(g.buffer(-.17).intersection(box(-3.0, 1.9, 1, 4)), 84, 3)); P.append(alberello(1.30, .58, 3).tr(-3.72, .06, .92)); P.append(cespo(.40, 5).tr(-3.78, .04, .15)); P.append(fungolamp(.62).rot('y', 18).tr(-2.36, .09, 2.46))
    for x, z, k in ((-3.30, 1.62, 1), (-3.52, 1.42, 2), (-3.02, 1.98, 3)): P.append(fiorellini(k, ('#ffffff', '#b48cf0', '#d9c2ff'), 8, .27, .20).tr(x, .08, z))
    P.append(lavanda(8, .46, .15, 4).tr(-1.78, .08, 2.52)); P.append(muschio(-1.42, 2.74, .46, .34, 2)); P.append(lavanda(11, .50, .17, 2).tr(-1.36, .05, 2.66)); P.append(fiorellini(6, ('#ffffff', '#cdaef8'), 7, .24, .20).tr(-1.62, .04, 2.86)); P.append(fiorellini(9, ('#ffffff', '#fff2fa'), 6, .22, .16).tr(-1.10, .04, 2.92))
    # vasca a destra e angolo con la lanterna
    v = Af.translate(Af.rotate(Polygon(rett(1.50, .86, .34, 6)), 36, origin=(0, 0)), 1.98, 1.78).difference(pl.buffer(-.10)); P.append(slot(piana(v, 0, .36, .05, seg=2, retro=False), 2, .5).lucido(.4)); P.append(slot(piana(v.buffer(.045).difference(v.buffer(-.10)), .30, .20, .06, seg=2), 1, .52).lucido(.45)); P.append(piana(v.buffer(-.08), .30, .12, 0, retro=False).col('#5d8a48').mat(ERBA, 1.2)); P.append(cespo(.40, 8).tr(1.68, .36, 2.00)); P.append(cespo(.36, 9).tr(2.18, .36, 1.74)); P.append(cespo(.30, 11).tr(2.42, .34, 1.36)); P.append(muschio(1.92, 2.72, .52, .34, 5)); P.append(lanterna(.46).tr(1.72, .02, 2.72)); P.append(lavanda(10, .48, .15, 7).tr(2.20, .04, 2.68)); P.append(fiorellini(4, ('#ffffff', '#b48cf0'), 6, .22, .17).tr(1.36, .02, 2.86))
    rng = np.random.default_rng(5)
    for i, (x, z, rx, rz) in enumerate(((-.92, 3.40, .30, .19), (-.30, 3.46, .32, .20), (.36, 3.45, .32, .20), (.98, 3.36, .29, .18), (-1.52, 3.24, .27, .17), (-2.06, 3.14, .22, .15))): P.append(piana(Af.rotate(Af.scale(Point(0, 0).buffer(1, 5), rx, rz), rng.uniform(-14, 14)), 0, .05, .02, seg=2, retro=False).tr(x, 0, z).col(LILLA if i % 2 else '#b9a9dc', LILLA1).mat(INTONACO, .8))
    VETRO['casa1'] = unisci(G); OLO['casa1'] = [('chiave', 0, 3.10, 2.42, 1.)]; LUCI['casa1'] = [(-.2, 1.5, 3.1, 4.4, (.66, .42, 1.), .85), (-1.7, 1.2, 2.7, 3.2, (1, .66, .34), .85), (-3.5, 1.2, .9, 3.0, (1, .66, .34), .7), (1.7, .5, 2.8, 2.6, (1, .70, .40), .6), (0, 3.0, 2.6, 3.0, (.36, .46, 1.), .4)]; return bordo(unisci(P))
