# Il guardaroba dei gatti: cappelli, occhiali, sciarpe, maglie, mantelli e scarpe. Ogni capo è una funzione del dettaglio k (0 vicino, 2 lontano).
# Tinte: 1 primo colore, 2 secondo colore, 3 luce, 0 colore fisso. Note per il gioco (extra): gambe=1 sotto si vede il corpo, braccia=1 si vedono
# le braccia, orecchie=0 il capo le copre, ciuffo=1 il ciuffo resta, zampe=1 si vedono le zampe.
from gatti import *
from gatti import _piedi
import gatti
def pz(nome, f, **extra): gatti.pz(nome, f, **extra); gatti.ABITI.add(nome)
UB = norm(B1 - B0); ORO = '#efc76a'; SCURO = '#2a2140'
def Z(k, *a): return a[min(k, len(a) - 1)]
def st(m, t=1, s=STOFFA, c='#808080'): return m.col(c).tinta(t).mat(s)
def oro(m, l=.6): return m.col(ORO).tinta(0).mat(METALLO).lucido(l)
def lume(m, l=.75, t=3): return m.col('#808080').tinta(t).mat(PIENO).luce(l)
def scuro(q): q.lum(.30); q.lucido(0)
def su_f(f, c, D, R=.7):
    """punti della superficie f=0 visti da c lungo le direzioni D"""
    c = np.asarray(c, 'f8'); D = norm(np.atleast_2d(np.asarray(D, 'f8'))); lo = np.zeros(len(D)); hi = np.full(len(D), R)
    for _ in range(26): mi = (lo + hi) / 2; g = f(c + D * mi[:, None]) < 0; lo = np.where(g, mi, lo); hi = np.where(g, hi, mi)
    return c + D * lo[:, None]
def giri(n, a0=0, a1=360, chiuso=True): return np.radians(np.linspace(a0, a1, n, endpoint=not chiuso))
def giro(y0, inc=0., fuori=.0, n=24, f=d_testa, kx=0., z0=-.01):
    """anello attorno alla testa su un piano inclinato (inc: davanti più alto, kx: destra più alta)"""
    a = giri(n); D = np.c_[np.sin(a), inc * np.cos(a) + kx * np.sin(a), np.cos(a)]; P = su_f(f, (0, y0, z0), D); return P + norm(D * [1, 0, 1]) * fuori
def arcata(z, fuori, a0, a1, n, y0=.93, inc=0.):
    """archetto da un orecchio all'altro, sopra la testa"""
    a = giri(n, a0, a1, False); D = np.c_[np.sin(a), np.cos(a), np.full(n, inc)]; return su_f(lambda p: d_testa(p) - fuori, (0, y0, z), D)
def posa(m, c, n, su=(0, 1., 0)):
    """mette un oggetto modellato nell'origine (z in fuori) nel punto c, rivolto verso n"""
    n = norm(np.asarray(n, 'f8')); r = norm(np.cross(su, n)); u = np.cross(n, r); B = np.stack([r, u, n], 1); m.p = m.p @ B.T + np.asarray(c, 'f8'); m.n = m.n @ B.T; return m
def sulla_testa(m, x, y, giu=.004, f=d_testa, g=0):
    z = davanti(x, y, f, .6, 0); c = np.array([x, y, z]); n = gradn(f, c[None], .004)[0]; m.rot('z', g); return posa(m, c - n * giu, n)
def bordi(m):
    """anelli di bordo aperto"""
    q = np.round(m.p * 20000).astype('i8'); _, f, w = np.unique(q, axis=0, return_index=True, return_inverse=True); T = w.reshape(-1)[m.t]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 2] != T[:, 0])]; K = set(map(tuple, np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]).tolist())); S = {a: b for a, b in K if (b, a) not in K}; L = []
    while S:
        a, b = S.popitem(); c = [a]
        while b != a and b in S: c.append(b); b = S.pop(b)
        if b == a and len(c) > 3: L.append(m.p[f[np.array(c)]])
    return L
def orlo(m, r, passo=.03, seg=6, sch=1., quale=None):
    """cordoncino lungo i bordi aperti"""
    O = []
    for P in bordi(m):
        if quale and not quale(P): continue
        Q = np.r_[P, P[:1]]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; n = max(8, int(round(L[-1] / passo))); t = np.linspace(0, L[-1], n, endpoint=False); C = np.stack([np.interp(t, L, Q[:, i]) for i in range(3)], 1)
        for _ in range(2): C = (np.roll(C, 1, 0) + 2 * C + np.roll(C, -1, 0)) / 4
        O.append(tubo(C, r, seg, False, True, schiaccia=sch))
    return unisci(O) if O else M(np.zeros((0, 3)), np.zeros((0, 3), 'i8'), np.zeros((0, 3)))
def fasce(m, coord, bande, fai, dove=None):
    """strisce nette anche più sottili dei triangoli: prima si taglia lungo ogni bordo, poi si colora ciò che sta dentro"""
    for v in sorted({x for b in bande for x in b}): m = taglia(m, lambda p: coord(p) - v)[0]
    if dove: m = taglia(m, dove)[0]
    c = m.p[m.t].mean(1); u = coord(c); q = np.any([(u > a) & (u < b) for a, b in bande], 0)
    if dove: q &= dove(c) < 0
    if not q.any(): return m
    a = pezzo(m, q); fai(a); return a if q.all() else unisci([pezzo(m, ~q), a])
def fronte(XY, f, z0=.6, z1=.0):
    """punti (x,y) appoggiati sul davanti di f"""
    XY = np.atleast_2d(np.asarray(XY, 'f8')); a = np.full(len(XY), z0); b = np.full(len(XY), z1)
    for _ in range(30): c = (a + b) / 2; g = f(np.c_[XY, c]) < 0; b = np.where(g, c, b); a = np.where(g, a, c)
    return np.c_[XY, (a + b) / 2]
def toppa(C, f, anelli=3, proj=None, c=None):
    """pezza che aderisce alla forma f, con il contorno C (lenti, bende, mascherine)"""
    C = np.asarray(C, 'f8'); n = len(C); c = C.mean(0) if c is None else np.asarray(c, 'f8'); Q = np.concatenate([[c]] + [c + (C - c) * q for q in np.linspace(0, 1, anelli + 1)[1:]]); P = proj(Q) if proj else fronte(Q, f); i = np.arange(n); j = (i + 1) % n; T_ = [np.c_[0 * i, 1 + i, 1 + j]]
    for k in range(anelli - 1): a, b = 1 + k * n, 1 + (k + 1) * n; T_ += [np.c_[a + i, b + i, b + j], np.c_[a + i, b + j, a + j]]
    return M(P, np.concatenate(T_), gradn(f, P, .003)).orienta()
def ovale(rx, ry, c=(0, 0), e=2., n=22): t = giri(n); q = 2 / e; return np.c_[c[0] + rx * np.sign(np.cos(t)) * np.abs(np.cos(t)) ** q, c[1] + ry * np.sign(np.sin(t)) * np.abs(np.sin(t)) ** q]
def adagia(Q, g, giri_=8, k=.8):
    for _ in range(giri_): Q = Q - gradn(g, Q, .003) * g(Q)[:, None] * k
    return Q
def nastro(Q, f, w, h, seg=8, chiuso=False, e=3.):
    """striscia larga 2w e spessa 2h che segue i punti Q restando piatta sulla forma f"""
    Q = np.asarray(Q, 'f8'); n = len(Q); Q2 = np.r_[Q[-1:], Q, Q[:1]] if chiuso else Q; T_ = norm(np.gradient(Q2, axis=0)); T_ = T_[1:-1] if chiuso else T_; N = gradn(f, Q, .003); W_ = norm(np.cross(N, T_)); N = norm(np.cross(T_, W_)); w = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, np.size(w)), np.atleast_1d(w)); a = np.linspace(0, 2 * math.pi, seg + 1); q = 2 / e; ca, sa = np.cos(a), np.sin(a); X = np.sign(ca) * np.abs(ca) ** q; Y = np.sign(sa) * np.abs(sa) ** q; R_ = []; K = []
    def anello(i, k, dt, nt): c = Q[i] + T_[i] * dt; R_.append(c + np.outer(X * w[i] * k, W_[i]) + np.outer(Y * h * k, N[i])); m = norm(np.outer(ca * h, W_[i]) + np.outer(sa * w[i], N[i])); K.append(norm(m * (1 - abs(nt)) + T_[i] * nt))
    if not chiuso: anello(0, .02, -h * .8, -1.); anello(0, .80, -h * .6, -.7)
    for i in range(n): anello(i, 1., 0., 0.)
    if chiuso: R_.append(R_[0]); K.append(K[0])
    else: anello(n - 1, .80, h * .6, .7); anello(n - 1, .02, h * .8, 1.)
    P = np.concatenate(R_); r_ = len(R_); g = np.arange(r_ * (seg + 1)).reshape(r_, seg + 1); a_, b_, c_, d_ = g[:-1, :-1].ravel(), g[1:, :-1].ravel(), g[1:, 1:].ravel(), g[:-1, 1:].ravel(); return M(P, np.r_[np.c_[a_, b_, c_], np.c_[a_, c_, d_]], np.concatenate(K)).orienta()
def sul_capo(L, dist=.25, forza=.8): m = unisci(L) if isinstance(L, list) else L; m.u[:] = 0; ombre(m, 'testa', dist, forza); return rigido(m, 'testa')
def stella(r, h=.010, n=5, k=.46): a = np.radians(90 + np.arange(2 * n) * 180 / n); q = np.where(np.arange(2 * n) % 2 == 0, r, r * k); return lastra(np.c_[np.cos(a) * q, np.sin(a) * q], h, h * .35, retro=False)
def cristallo(h, r, lati=6, base=.0):
    m = tornio([(r * .72, -base), (r, h * .30), (r * .82, h * .66), (.0004, h)], lati, 5); return m
def palla(c, r, seg, an=None): return sfera(r, seg, an=an).tr(*c)
def bozzoli(c, r, n, amp=.007, fr=95): c = np.asarray(c, 'f8'); return rid(scol(lambda p: np.linalg.norm(p - c, axis=1) - r + amp * np.sin((p[:, 0] - c[0]) * fr) * np.sin((p[:, 1] - c[1]) * fr + 1) * np.sin((p[:, 2] - c[2]) * fr + 2), c - r - .02, c + r + .02, r / 6.5), n)
def fiocco_f(k, w=.075, h=.055, s=.024):
    """nodo e due ali gonfie, larghezza ±(w+...)"""
    def f(p): q = ax(p); y = q[:, 1] / (.34 + .66 * ss(.0, w * .9, q[:, 0])); e = np.c_[q[:, 0], y, q[:, 2]]; d = dell(e, (w * .78, 0, 0), (w * .62, h, s)); d = smax(d, -dell(e, (w * .98, .0, s * 1.2), (w * .30, h * .55, s * .9)), .012); return smin(d, dell(p, (0, 0, s * .25), (w * .24, h * .42, s * 1.0)), .006)
    e = (w * 1.6, h * 1.3, s * 1.8); m = rid(scol(f, (-e[0], -e[1], -e[2]), e, w / 13), Z(k, 260, 120, 50)); return m
# ---- capi del busto: solidi chiusi, così gli orli non lasciano vedere dentro ----------------------------------------------------
def chiuso(f, y0, collo=.692, polso=-.012, corta=None, r=.012):
    Y = y0 if callable(y0) else (lambda p: y0)
    def g(p):
        q = ax(p); x = q[:, 0]; y = p[:, 1]; b = np.where(((x > .17) & (y > .43)) | (x > .235), (q - B0) @ UB - corta, -1.) if corta else np.where(x > .22, (q - B2) @ AB - polso, -1.); return smax(smax(smax(f(p), Y(p) - y, r), y - collo, .01), b, r)
    return g
def f_maglia(o=.014, man=.0, busta=0.): return lambda p: smin(d_busto(p) - o - busta * ss(.52, .34, p[:, 1]), d_braccia(p, o * .72 + man), .035)
def f_sotto(p, o): return d_gambe(p, o)
def capo(f, n, y0=.30, s=STOFFA, vx=.0105, lo=(-.40, .06, -.27), hi=(.40, .74, .27), corta=None, polso=-.012, collo=.692, gonna=False, gambe=False, orlo_scuro=True):
    y = y0 if not callable(y0) else .12; g = chiuso(f, y0, collo, polso, corta); m = st(rid(scol(g, (lo[0], y - .03, lo[2]), hi, vx), n), 1, s); m.c = m.c * 1.
    if orlo_scuro:
        Y = y0 if callable(y0) else (lambda p: y0)
        if not gambe: m = dipingi(m, lambda p: p[:, 1] - Y(p) - .0035, scuro)
        if not corta: m = dipingi(m, lambda p: np.where(np.abs(p[:, 0]) > .22, polso - .0035 - (ax(p) - B2) @ AB, 1.), scuro)
    return m
def pesi_gonna(m):
    """tuniche: sotto la vita seguono il bacino e un po' le cosce"""
    pesi(m, 'bm'); y = m.p[:, 1]; g = ss(.34, .20, y) * .62 * ss(.30, .20, np.abs(m.p[:, 0])); sx = ss(-.05, .05, m.p[:, 0]); W = np.zeros((len(m.p), len(NOMI)))
    for i in range(4): np.add.at(W, (np.arange(len(m.p)), m.j[:, i]), m.w[:, i])
    W *= (1 - g)[:, None]; W[:, IX['gaS']] += g * sx; W[:, IX['gaD']] += g * (1 - sx); return lega(m, {i: W[:, i] for i in range(len(NOMI))})
def finisci(L, tipo='bm', extra='tutto'): m = unisci(L); ombre(m, extra); return pesi_gonna(m) if tipo == 'gonna' else pesi(m, tipo)
def polsini(k, r=.055, h=.018, t=2, s=STOFFA, pos=-.020): return [st(anello_asse((B2 + AB * pos) * [q, 1, 1], AB * [q, 1, 1], r, h, Z(k, 12, 9, 6), Z(k, 6, 5, 4)), t, s) for q in (1, -1)]
def bracciali(k, L, r=.076, h=.012, t=2, s=STOFFA): return [st(anello_asse((B0 + UB * L) * [q, 1, 1], UB * [q, 1, 1], r, h, Z(k, 12, 9, 6), Z(k, 6, 5, 4)), t, s) for q in (1, -1)]
def colletto(k, r=.030, fuori=.030, y=.686, t=2, s=STOFFA, alto=.85): return st(anello_su(lambda p: d_busto(p) - fuori, y, r, Z(k, 20, 14, 9), Z(k, 7, 6, 4), alto), t, s)
def fascia(k, f, y, r, t=2, s=STOFFA, alto=1.3, fuori=0): return st(anello_su(f, y, r, Z(k, 20, 14, 9), Z(k, 6, 5, 4), alto, fuori), t, s)
def bottoni(f, ys, r=.0105, x=0, c=None, t=2, k=0):
    O = []
    for y in ys: b = tornio([(r, 0), (r, .004), (r * .72, .0075), (.0004, .0082)], Z(k, 9, 6), 50).rot('x', 90); O.append(appoggia(oro(b) if c is None else b.col(c).tinta(t).mat(PIENO).lucido(.4), f, x, y, .001))
    return O
def davantino(f, pts, r, seg=5, sch=.5, fuori=.004):
    """cordone steso sul davanti: punti (x,y)"""
    P = np.array([[x, y, davanti(x, y, f, .4, -.05) + fuori] for x, y in pts]); return tubo(curva(P, 3), r, seg, True, schiaccia=sch)
def cappuccio_giu(k, t=1, s=STOFFA, c2=2):
    """il cappuccio abbassato dietro il collo"""
    def f(p):
        a = np.arctan2(p[:, 0], -p[:, 2] - .02); R_ = np.hypot(p[:, 0], p[:, 2] + .01); g = ss(2.7, .3, np.abs(a)); r0 = .125 + .050 * g; h = .030 + .034 * g; return np.hypot(R_ - r0, (p[:, 1] - .690 + .022 * g) * .92) - h
    m = st(rid(scol(f, (-.27, .56, -.30), (.27, .80, .22), .0105), Z(k, 300, 140, 64)), t, s); return dipingi(m, lambda p: np.hypot(p[:, 0], p[:, 2] + .01) - .128 - .046 * ss(2.7, .3, np.abs(np.arctan2(p[:, 0], -p[:, 2] - .02))), lambda q: q.tinta(c2).lum(.82)) if k < 2 else m
def collo_rigido(m): return rigido(m, 'petto')
def felpa(k):
    f = f_maglia(.021, .004, .010); y0 = .305; m = capo(f, Z(k, 760, 340, 150), y0); L = [m, fascia(k, f, y0 + .012, .017), *polsini(k)]
    if k < 2:
        L.append(appoggia(lastra(raccorda([(-.072, -.040), (.072, -.040), (.086, -.008), (.052, .042), (-.052, .042), (-.086, -.008), (-.072, -.040)], .010, 2)[:-1], .010, .004).suddividi(.05), f, 0, .395, .004).col('#767676').tinta(1).mat(STOFFA))
        for s in (1, -1): L.append(davantino(f, [(s * .030, .640), (s * .034, .590), (s * .030, .545)], .0055, 4, 1.).col('#f7f2ff').mat(PIENO))
    a = finisci(L); c = collo_rigido(ombre(cappuccio_giu(k), 'busto', .3)); return unisci([a, c])
def maglione(k):
    f = f_maglia(.023, .006, .010); y0 = .305; m = capo(f, Z(k, 720, 330, 150), y0, LANA); due = lambda q: q.tinta(2)
    if k < 2:
        cuc = lambda p: d_braccia(p) - d_busto(p) + .004; m = fasce(m, lambda p: p[:, 1], [(a, a + .040) for a in (.372, .456, .540, .624)], due, lambda p: -cuc(p)); m = fasce(m, lambda p: (ax(p) - B0) @ UB, [(a, a + .036) for a in (.035, .112, .189)], due, cuc)
    return finisci([m, fascia(k, f, y0 + .014, .020, 2, LANA), *polsini(k, .056, .020, 2, LANA), colletto(k, .036, .030, .690, 2, LANA, 1.0)])
def pilota(k):
    f = f_maglia(.026, .008, .014); y0 = .312; m = capo(f, Z(k, 760, 340, 150), y0); m.lucido(.35); v = lambda p: np.where(p[:, 2] > .03, np.abs(p[:, 0]) - .016 - .070 * ss(.52, .70, p[:, 1]), 1.)
    if k < 2: m = dipingi(m, v, lambda q: q.tinta(0).col('#f6f1ff').mat(STOFFA).lucido(0))
    L = [m, st(fascia(k, f, y0 + .012, .020), 1).lum(.72), *[st(q, 1).lum(.72) for q in polsini(k, .058, .020)], st(colletto(k, .042, .034, .688), 2, LANA)]
    if k < 2:
        for s in (1, -1): L.append(davantino(f, [(s * .020, .325), (s * .018, .50), (s * .046, .60)], .0062, 5, .8).col(ORO).mat(METALLO).lucido(.6)); L.append(appoggia(lastra(rett(.052, .040, .008, 2), .007, .003), f, s * .098, .395, .003).col('#6c6c6c').tinta(1).mat(STOFFA).lucido(.3))
        L.append(appoggia(lume(stemma(.050, .008, k), .6), f, -.092, .560, .003))
        for s in (1, -1): L.append(st(anello_asse((B0 + UB * .11) * [s, 1, 1], UB * [s, 1, 1], .0865, .0115, 14, 5, 1.5), 2))
    return finisci(L)
def f_tunica(o=.016, y1=.16, lar=.085, man=.012, larga=.030, solo=False):
    def f(p):
        q = ax(p); t = np.clip((.50 - p[:, 1]) / (.50 - y1), 0, 1); d = d_busto(p) - o; r = np.hypot(p[:, 0] / 1.06, (p[:, 2] + .004) / .96) - (.146 + lar * t ** 1.25); g = np.where(p[:, 1] < .50, r * .93, 1.); d = smin(d, smax(g, p[:, 1] - .47, .05), .06)
        if solo: return d
        b = np.minimum(dcap(q, B0, B1, .064 + man, .064 + man + larga * .4), dcap(q, B1, B2 + AB * .02, .064 + man + larga * .4, .064 + man + larga)); return smin(d, b, .035)
    return f
def tunica(k):
    f = f_tunica(.016, .165, .100, .008, .030); f1 = f_tunica(.016, .165, .100, solo=True); y0 = .165; m = capo(f, Z(k, 860, 380, 170), y0, polso=-.018)
    if k < 2:
        m = dipingi(m, lambda p: np.where(p[:, 1] < .30, p[:, 1] - .205, 1.), lambda q: q.tinta(2)); m = dipingi(m, lambda p: np.where(np.abs(p[:, 0]) > .24, -.052 - (ax(p) - B2) @ AB, 1.), lambda q: q.tinta(2))
    L = [m, colletto(k, .026, .028, .688), fascia(k, f1, .420, .013, 2, STOFFA, 1.)]
    if k < 2:
        for x, y, r in ((.075, .555, .026), (-.055, .500, .018), (.010, .330, .024), (-.105, .285, .028), (.120, .300, .018), (-.02, .245, .017)): L.append(appoggia(lume(stella(r, .006), .85), f, x, y, .001, .45))
        g = lambda p: f(p * [1, 1, -1])
        for x, y, r in ((.05, .54, .022), (-.07, .46, .026), (.09, .30, .026), (-.06, .27, .020)): q = appoggia(lume(stella(r, .006), .85), g, x, y, .001, .45); q.p[:, 2] *= -1; q.n[:, 2] *= -1; q.t = q.t[:, ::-1]; L.append(q)
        for s in (1, -1): L.append(davantino(f, [(s * .012, .418), (s * .030, .372), (s * .026, .330)], .0085, 5, .8).col('#808080').tinta(2).mat(STOFFA))
    return finisci(L, 'gonna')
def armatura(k):
    f = lambda p: smin(smin(d_busto(p) - .014, d_gambe(p, .018), .045), d_braccia(p, .014), .035); y0 = .165; m = capo(f, Z(k, 760, 340, 150), y0, gambe=True, polso=-.012); m.lum(.40).lucido(.3); L = [m, st(colletto(k, .026, .032, .690), 1, PIENO).lucido(.7), oro(fascia(k, lambda p: smin(d_busto(p) - .014, d_gambe(p, .018), .045), .412, .016))]; P = []
    c = lambda *a: st(cristallo(*a), 1, PIENO).lucido(.95).luce(.18)
    for s in (1, -1):
        for a, h, r, y in ((62, .150, .044, .0), (34, .115, .034, .018), (92, .110, .036, -.020)): P.append((c(h, r).rot('z', -s * a).rot('y', s * 6).tr(s * (.128 + .012 * (a == 92)), .618 + y, -.005), 'brS' if s > 0 else 'brD'))
        P.append((c(.090, .030).rot('x', 78).tr(s * .096, .235, .055), 'gaS' if s > 0 else 'gaD'))
    V = [(0, .575, .032, .105), (.050, .545, .026, .085), (-.050, .545, .026, .085), (0, .485, .030, .085), (.040, .465, .022, .065), (-.040, .465, .022, .065)][:Z(k, 6, 4, 1)]
    for x, y, r, h in V: q = lume(c(h, r), .30, 1) if x else lume(c(h, r), .85); q.lucido(.95); q.sc(1, 1, .55).rot('z', -x * 500).tr(0, -h * .5, 0); L.append(appoggia(q, f, x, y, -.002))
    a = finisci(L, 'bgm'); return unisci([a] + [rigido(ombre(q, None), o) for q, o in P[:Z(k, 8, 8, 2)]])
def poncho(k):
    def f(p): t = np.clip((.70 - p[:, 1]) / .36, 0, 1); a = np.arctan2(p[:, 0], p[:, 2]); r = np.hypot(p[:, 0] / 1.22, p[:, 2]); d = (r - (.105 + .215 * t ** .82 + .006 * np.sin(a * 9) * t)) * .80; return smax(d, p[:, 1] - .700, .02)
    y0 = lambda p: .372 - .055 * np.exp(-(np.abs(p[:, 2]) / .30) ** 2 * 0 - (p[:, 0] / .16) ** 2); m = capo(f, Z(k, 620, 280, 130), y0, LANA, lo=(-.46, .06, -.40), hi=(.46, .74, .40), corta=9.)
    if k < 2:
        z = lambda p: p[:, 1] - y0(p); m = fasce(m, z, [(.040, .072), (.118, .150)], lambda q: q.tinta(2)); m = fasce(m, z, [(.086, .100)], lambda q: q.tinta(0).col('#fbf4e6'))
    L = [m, colletto(k, .032, .030, .694, 2, LANA)]
    if k == 0:
        for a in giri(34): d = np.array([math.sin(a), 0, math.cos(a)]); p0 = np.array([[d[0] * .33, 0, d[2] * .31]]); y = y0(p0)[0]; q = su_f(f, (0, y + .012, 0), [d], .6)[0]; L.append(tubo([q - d * .010, q + [0, -.024, 0] - d * .008, q + [0, -.040, 0] - d * .009], [.011, .0125, .009], 5, False).col('#808080').tinta(1).mat(LANA).lum(.92))
    m = unisci(L); ombre(m); p = m.p; x = np.abs(p[:, 0]); br = ss(.15, .33, x) * ss(.70, .55, p[:, 1]) * .55; sx = p[:, 0] > 0; y = p[:, 1]; a = ss(.50, .36, y); return lega(m, {'petto': (1 - br) * (1 - a), 'busto': (1 - br) * a, 'brS': br * sx, 'brD': br * ~sx})
def salopette(k):
    f0 = f_maglia(.018, .006, .004); f = lambda p: smin(smin(f0(p), d_busto(p) - .018 - .008 * ss(.46, .40, p[:, 1]), .001), d_gambe(p, .022), .045); y0 = .150; m = capo(f, Z(k, 900, 400, 180), y0, corta=.088, gambe=True); m.tinta(2)
    bib = lambda p: np.maximum(p[:, 1] - .432, 0) * 0 + np.where(p[:, 2] > .02, smin(p[:, 1] - .432, np.maximum(np.abs(p[:, 0]) - .088, p[:, 1] - .592), .02), p[:, 1] - np.where(p[:, 2] < -.02, .455, .440)); m = dipingi(m, bib, lambda q: q.tinta(1)) if k < 2 else dipingi(m, lambda p: p[:, 1] - .45, lambda q: q.tinta(1)); L = [m, st(colletto(k, .022, .026, .690), 2), *bracciali(k, .086, .073, .010, 2)]
    for s in (1, -1):
        Q = adagia(curva([(s * .072, .580, .150), (s * .086, .670, .095), (s * .088, .712, .0), (s * .080, .660, -.110), (s * .055, .560, -.150), (s * .030, .455, -.160)], Z(k, 4, 2, 1)), lambda p: f(p) - .004); L.append(st(nastro(Q, f, .021, .0075, Z(k, 8, 6, 4)), 1)); L.append(st(anello_asse(np.array([s * .096, y0 + .010, -.002]), (0, 1, 0), .083, .014, Z(k, 12, 9, 6), Z(k, 5, 4)), 1).lum(1.12))
    if k < 2: L += bottoni(f, (.572,), .015, .070, k=k) + bottoni(f, (.572,), .015, -.070, k=k) + [appoggia(st(lastra(raccorda([(-.046, .034), (-.046, -.020), (0, -.040), (.046, -.020), (.046, .034), (-.046, .034)], .010, 2)[:-1], .008, .003), 1).lum(1.14), f, 0, .500, .003)]
    return finisci(L, 'bgm')
def kimono(k):
    f = f_tunica(.016, .150, .070, .010, .050); f1 = f_tunica(.016, .150, .070, solo=True); y0 = .155; m = capo(f, Z(k, 880, 390, 170), y0, polso=-.030)
    if k < 2: m = dipingi(m, lambda p: np.where(np.abs(p[:, 0]) > .22, -.058 - (ax(p) - B2) @ AB, 1.), lambda q: q.tinta(2)); m = dipingi(m, lambda p: np.where((p[:, 2] > 0) & (p[:, 1] < .42), np.abs(p[:, 0] + .055 - .10 * (.42 - p[:, 1])) - .010, 1.), lambda q: q.lum(.78))
    o = st(rid(scol(lambda p: smax(f1(p) - .014, np.abs(p[:, 1] - .430) - .052, .012), (-.25, .35, -.24), (.25, .51, .24), .0105), Z(k, 220, 110, 60)), 2); L = [m, o]; L.append(fascia(k, f1, .430, .0085, 1, STOFFA, 1., .016))
    for s, g in ((1, .0), (-1, .006)): # collo incrociato
        P = [(s * -.034, .482, .165 + g), (s * .022, .560, .160 + g), (s * .072, .640, .122 + g), (s * .088, .700, .040), (s * .060, .715, -.070), (0, .712, -.108)]; Q = adagia(curva(P, Z(k, 4, 2, 1)), lambda p: f(p) - .004 - g); L.append(st(nastro(Q, f, .026, .008, Z(k, 8, 6, 4)), 2 if s > 0 else 0, STOFFA, '#808080' if s > 0 else '#fbf6ff'))
    b = fiocco_f(k, .092, .062, .030).rot('y', 180).tr(0, .445, -.190); L.append(st(b, 2).lum(1.06))
    if k < 2:
        for x, y, r in ((.105, .270, .026), (-.110, .230, .022), (.045, .215, .018)): L.append(appoggia(st(fiore(r), 0, PIENO, '#fff3fb'), f, x, y, .001, .45))
    return finisci(L, 'gonna')
def fiore(r, n=5): a = np.linspace(0, 2 * math.pi, 40, endpoint=False); q = r * (.70 + .30 * np.abs(np.cos(a * n / 2)) ** .8); return lastra(np.c_[np.cos(a) * q, np.sin(a) * q], .004, .0015, retro=False)
def maglietta(k):
    f = f_maglia(.017, .010, .008); y0 = .300; m = capo(f, Z(k, 640, 290, 130), y0, corta=.092); L = [m, colletto(k, .020, .026, .690), *bracciali(k, .090, .078, .010, 2)]
    if k < 2: L.append(appoggia(lume(stemma(.105, .008, k), .55, 2), f, 0, .500, .002)); L += [appoggia(palla((0, 0, 0), .0085, 6).sc(1, 1.25, .5).col(SCURO).mat(PIENO), f, x, .492, -.007) for x in (.020, -.020)]
    return finisci(L)
def impermeabile(k):
    f = f_tunica(.024, .200, .078, .012, .012); y0 = .205; m = capo(f, Z(k, 780, 350, 160), y0, PIENO, polso=-.016); m.lucido(.55); L = [m]
    if k < 2:
        L.append(st(davantino(f, [(.0, .660), (.0, .54), (.0, .40), (.0, .30), (.0, .222)], .0175, 5, .35, .0), 1, PIENO).lum(1.12).lucido(.5)); L += [q for y in (.600, .500, .400, .300) for q in bottoni(f, (y,), .0135, .0, '#808080', 2, k)]
        for s in (1, -1): L.append(appoggia(st(lastra(raccorda([(-.034, .020), (-.034, -.024), (.034, -.024), (.034, .020), (-.034, .020)], .007, 2)[:-1], .010, .003), 1, PIENO).lucido(.5).lum(.86), f, s * .098, .345, .003, .45))
    for q in polsini(k, .069, .012, 1, PIENO, -.022): L.append(q.lum(.80).lucido(.5))
    a = finisci(L, 'gonna'); return unisci([a, collo_rigido(ombre(cappuccio_giu(k, 1, PIENO).lucido(.5), 'busto', .3))])
def smoking(k):
    f0 = f_maglia(.018, .004, .006); f = lambda p: smin(smin(f0(p), d_busto(p) - .018, .001), d_gambe(p, .016), .045); y0 = .150; m = capo(f, Z(k, 900, 400, 180), y0, gambe=True); v = lambda p: np.where(p[:, 2] > .02, np.abs(p[:, 0]) - .078 * ss(.42, .66, p[:, 1]), 1.); m = dipingi(m, v, lambda q: q.tinta(0).col('#fbf8ff')); m = dipingi(m, lambda p: np.where(np.abs(p[:, 0]) < .21, np.abs(p[:, 1] - .345) - .030, 1.), lambda q: q.lum(.62)) if k < 2 else m; L = [m, st(colletto(k, .020, .026, .692), 0, STOFFA, '#fbf8ff')]
    if k < 2:
        for s in (1, -1): L.append(st(nastro(fronte(curva([(s * .008, .425), (s * .052, .510), (s * .088, .600), (s * .096, .672)], 3), f) + [0, 0, .004], f, [.007, .026, .030, .024], .0065, 6), 2).lucido(.4))
        L += bottoni(f, (.392,), .0125, 0, SCURO, 0, k) + bottoni(f, (.575, .515, .460), .0075, 0, SCURO, 0, k); L.append(appoggia(st(fiocco_f(k + 1, .040, .028, .014), 2), f, 0, .650, -.012)); L.append(appoggia(st(lastra([(-.018, -.006), (.018, -.006), (.012, .016), (0, .004), (-.012, .016)], .006, .002), 2), f, .088, .560, .001))
        for q in (1, -1): L.append(st(anello_asse((B2 - AB * .014) * [q, 1, 1], AB * [q, 1, 1], .049, .011, 12, 5), 0, STOFFA, '#fbf8ff'))
    c = rid(scol(lambda p: smax(smax(np.abs(np.hypot(p[:, 0], (p[:, 2] + .01) * 1.02) - .188 - .03 * (.40 - p[:, 1])) - .010, p[:, 2] + .045 + np.abs(p[:, 0]) * .1, .01), np.maximum(p[:, 1] - .405, .175 + .26 * ss(.05, .0, np.abs(p[:, 0])) * ss(.0, .3, 1.) - p[:, 1]), .01), (-.24, .14, -.24), (.24, .43, .0), .010), Z(k, 180, 90, 40)); L.append(st(c, 1))
    return finisci(L, 'bgm')
for i, (f, e) in enumerate([(felpa, dict(gambe=1)), (maglione, dict(gambe=1)), (pilota, dict(gambe=1)), (tunica, dict(gambe=1)), (armatura, dict(gambe=2)), (poncho, dict(gambe=1, braccia=1)), (salopette, dict(gambe=2, braccia=1)), (kimono, dict(gambe=1)), (maglietta, dict(gambe=1, braccia=1)), (impermeabile, dict(gambe=1)), (smoking, dict(gambe=2))]): pz(f'top{i + 1}', lambda f=f: [f(k) for k in range(3)], **e)
# ---- in testa -------------------------------------------------------------------------------------------------------------------
def calotta(f, y0, inc, n, s=STOFFA, vx=.0115, hi=1.60, lar=.42): m = rid(scol(f, (-lar, y0 - abs(inc) * .4 - .03, -lar), (lar, hi, lar), vx), n); return st(tieni(m, lambda p: y0 + inc * p[:, 2] - p[:, 1]), 1, s)
def orecchio_di_stoffa(q, o=.0, r=.092, h=1.375): e = q * [1, 1, 1.75]; return dcap(e, (.205, 1.165, -.026), (.262, h, -.050), r + o, .030 + o)
def casco(k):
    f = lambda p: smin(d_testa(p) - .046, orecchio_di_stoffa(ax(p), .012), .05); viso = lambda p: np.where(p[:, 2] > .0, dell(p * [1, 1, 0], (0, .905, 0), (.292, .215, 1.)), 1.); m = rid(scol(f, (-.47, .74, -.40), (.47, 1.46, .42), .0125), Z(k, 900, 380, 170)); m = tieni(m, lambda p: np.maximum(.800 + .05 * p[:, 2] - p[:, 1], -viso(p))); st(m, 1, PIENO).lucido(.55)
    if k < 2:
        m = dipingi(m, lambda p: np.where((p[:, 1] > 1.20) & (p[:, 2] > -.03), orecchio_di_stoffa(ax(p), -.050, .092, 1.345) * .8 - .0, 1.) + 0 * p[:, 0], lambda q: q.tinta(2).lum(.9)); m = dipingi(m, lambda p: np.where(p[:, 1] > 1.0, np.abs(p[:, 0]) - .042, 1.), lambda q: q.tinta(2))
    L = [m, st(orlo(m, .022, Z(k, .034, .055, .10), Z(k, 6, 5, 4)), 2, PIENO).lucido(.4)]
    g = lambda p: d_testa(p) - .058; C = ovale(.235, .042, (0, 0), 3.4, Z(k, 28, 18, 12)); C = np.c_[C[:, 0], 1.128 + C[:, 1] - 1.05 * C[:, 0] ** 2]; v = st(toppa(C, g, Z(k, 3, 2, 2), c=(0, 1.128)), 3, PIENO); L.append(v.lucido(.95).luce(.35)); L.append(st(tubo(fronte(C, g), .0105, Z(k, 5, 4, 4), False, True), 2, PIENO))
    if k < 2:
        for s in (1, -1): c = su_f(lambda p: d_testa(p) - .046, (0, .935, -.03), [(s, 0, 0)])[0]; L.append(st(tornio([(.0004, 0), (.058, 0), (.062, .014), (.046, .026), (.0004, .028)], Z(k, 14, 9), 35).rot('z', -s * 90).tr(*c), 2, PIENO).lucido(.4)); L.append(lume(tornio([(.0004, .0), (.027, 0), (.024, .008), (.0004, .010)], Z(k, 12, 8), 35).rot('z', -s * 90).tr(c[0] + s * .026, c[1], c[2])))
    return sul_capo(L)
def berretto(k):
    f = lambda p: smin(d_testa(p) - .030, dell(p, (0, 1.190, -.035), (.250, .172, .240)), .10); m = calotta(f, 1.100, .20, Z(k, 420, 190, 90), LANA); b = st(tubo(giro(1.112, .20, .018, Z(k, 28, 17, 11)), .036, Z(k, 8, 6, 4), False, True, schiaccia=1.3), 2, LANA); return sul_capo([m, b, st(bozzoli((0, 1.392, -.040), .070, Z(k, 200, 90, 36)), 2, LANA)])
def cuffie(k):
    P = arcata(-.105, .020, -99, 99, Z(k, 22, 13, 8), .945); L = [st(tubo(P, .0175, Z(k, 7, 5, 4), schiaccia=1.7), 1, PIENO).lucido(.35)]
    if k < 2: L.append(st(tubo(arcata(-.105, .012, -42, 42, Z(k, 12, 8), .945), .022, Z(k, 6, 5), schiaccia=1.5), 2, STOFFA))
    for s in (1, -1):
        c = su_f(d_testa, (0, .950, -.060), [(s, 0, 0)])[0]; L.append(st(tornio([(.050, -.012), (.088, -.012), (.096, .010), (.088, .030), (.055, .034)], Z(k, 18, 11, 7), 60).rot('z', -s * 90).tr(*c), 2, STOFFA)); L.append(st(tornio([(.078, .022), (.080, .046), (.068, .060), (.0004, .063)], Z(k, 18, 11, 7), 45).rot('z', -s * 90).tr(*c), 1, PIENO).lucido(.45))
        if k < 2: L.append(lume(torcia(np.c_[np.full(14, c[0] + s * .0615), c[1] + np.cos(giri(14)) * .050, c[2] + np.sin(giri(14)) * .050], .0075, 5), .9)); L.append(lume(stemma(.044, .008, k).rot('y', s * 90).tr(c[0] + s * .062, c[1], c[2]), .9))
    return sul_capo(L)
def fiocco(k): m = fiocco_f(k, .098, .074, .034); m = st(m, 1, STOFFA); m.rot('z', -20); c = su_f(d_testa, (0, .95, 0), [(.33, .60, .27)])[0]; n = gradn(d_testa, c[None], .004)[0]; posa(m, c + n * .034, norm(n * [.5, .35, 1.] + [0, 0, .5])); d = unisci([lastra(raccorda([(-.012, 0), (.014, 0), (.030, -.085), (.006, -.072), (-.020, -.088), (-.012, 0)], .003, 1)[:-1], .012, .004).rot('z', g).tr(x, -.005, -.012) for x, g in ((-.010, -22), (.012, 24))]) if k < 2 else None; d = d and posa(st(d, 1, STOFFA).lum(.86), c + n * .030, norm(n * [.5, .35, 1.] + [0, 0, .5])); return sul_capo([m] + ([d] if d else []))
def mago(k):
    n = Z(k, 22, 14, 9); m = tornio([(.150, -.004), (.285, -.022), (.300, -.012), (.290, .002), (.176, .018), (.160, .050), (.128, .150), (.086, .270), (.046, .385), (.018, .462), (.0004, .485)][::1], n, 55); m = m.suddividi(.12) if k == 0 else m
    def piega(p): t = np.clip((p[:, 1] - .12) / .37, 0, 1); q = p.copy(); q[:, 0] += .115 * t ** 2; q[:, 1] -= .070 * t ** 2.4; q[:, 2] -= .05 * t ** 2; r = np.hypot(p[:, 0], p[:, 2]); q[:, 1] += .020 * np.cos(np.arctan2(p[:, 0], p[:, 2]) * 2) * ss(.16, .30, r); return q
    m.deforma(piega); st(m, 1, STOFFA); f = lambda p: np.where(p[:, 1] < .14, np.hypot(p[:, 0], p[:, 2]) - .172 + p[:, 1] * .28, 1.); L = [m, st(tubo(np.c_[np.sin(giri(n)) * .166, np.full(n, .040), np.cos(giri(n)) * .166], .020, Z(k, 6, 5, 4), False, True, schiaccia=1.2), 2, STOFFA)]
    if k < 2:
        for a, y, r in ((12, .130, .036), (-38, .215, .026), (55, .230, .024), (140, .150, .034), (-120, .190, .028), (100, .30, .018)):
            w = math.radians(a); R_ = np.interp(y, [.05, .15, .27, .385], [.160, .128, .086, .046]); s = lume(stella(r, .008), .9); posa(s, (0, 0, 0), (math.sin(w), .32, math.cos(w))); s.tr(math.sin(w) * R_, y, math.cos(w) * R_); s.deforma(piega); L.append(s)
        q = lume(stella(.044, .016), 1.); q = unisci([q, q.copia().rot('y', 180)]); q.p += piega(np.array([[0, .500, 0.]]))[0]; L.append(q); L.append(oro(lastra(rett(.052, .046, .010, 2), .010, .003, [rett(.028, .022, .004, 1)] if k == 0 else ()).tr(0, .040, .180)))
    m = unisci(L).rot('x', -9).tr(0, 1.232, -.030); return sul_capo(m)
def basco(k):
    f = lambda p: smin(dell(p, (.030, .052, 0), (.272, .070, .255)), dell(p, (0, .012, 0), (.205, .040, .200)), .03); m = st(rid(scol(f, (-.30, -.06, -.30), (.34, .16, .30), .0125), Z(k, 340, 150, 70)), 1, LANA); L = [m, st(tubo(np.c_[np.sin(giri(20)) * .190, np.full(20, -.012), np.cos(giri(20)) * .186], .020, Z(k, 6, 5, 4), False, True), 2, STOFFA), st(tubo([(.035, .110, 0), (.040, .150, .004), (.055, .172, .010)], [.012, .010, .008], 5), 1, LANA)]; return sul_capo(unisci(L).rot('z', -13).rot('x', -8).tr(.0, 1.232, -.010))
def elmetto(k):
    f = lambda p: smax(dell(p, (0, .0, -.0), (.262, .205, .272)), -.012 - p[:, 1], .01); m = st(rid(scol(f, (-.30, -.03, -.30), (.30, .24, .30), .0125), Z(k, 260, 120, 60)), 1, PIENO).lucido(.55); n = Z(k, 24, 14, 9); t = tornio([(.240, .0), (.300, -.016), (.306, -.006), (.262, .024)], n, 60).sc(.98, 1, 1.05); L = [m, st(t, 1, PIENO).lucido(.55)]
    for x in Z(k, (-.075, 0, .075), (0,), ()): a = giri(12, -68, 68, False); L.append(st(tubo(np.c_[np.full(12, x), np.cos(a) * .206 * math.sqrt(1 - (x / .262) ** 2), np.sin(a) * .274 * math.sqrt(1 - (x / .262) ** 2)], .014, Z(k, 6, 4), True), 1, PIENO).lucido(.5).lum(.9))
    L.append(st(tornio([(.0004, 0), (.052, 0), (.060, .030), (.066, .058), (.058, .066)], Z(k, 16, 10, 7), 40).rot('x', 82).tr(0, .098, .222), 0, METALLO, '#8b86a8').lucido(.6)); L.append(lume(tornio([(.058, .0), (.046, .010), (.0004, .016)], Z(k, 14, 9, 6), 60).rot('x', 82).tr(0, .106, .286), 1., 0).col('#fff3c4')); return sul_capo(unisci(L).rot('x', -8).tr(0, 1.135, -.015))
def archetto(k, z=.060, r=.0135, a=78, t=1, s=STOFFA): return st(tubo(arcata(z, .008, -a, a, Z(k, 18, 11, 7), .95), r, Z(k, 6, 5, 4), schiaccia=1.6), t, s)
def luna(r, sp): a = np.radians(np.linspace(38, 322, 26)); b = np.radians(np.linspace(300, 60, 20)); return lastra(np.r_[np.c_[np.cos(a), np.sin(a)] * r, np.c_[.40 + np.cos(b) * .80, np.sin(b) * .80] * r], sp, sp * .35).tr(0, 0, -sp / 2)
def cerchietto(k):
    L = [archetto(k)]; y = davanti_su(0, .060); L.append(lume(luna(.092, .026).rot('z', -28).tr(0, y + .104, .060), .95)); L.append(oro(palla((0, y + .012, .060), .018, Z(k, 8, 6, 5))))
    if k < 2:
        for x, r in ((.104, .034), (-.104, .034), (.176, .024), (-.176, .024)): L.append(lume(stella(r, .014).tr(x, davanti_su(x, .060) + r + .012, .053), .9, 2))
    return sul_capo(L)
def ghirlanda(k):
    n = Z(k, 14, 9, 6); P = giro(1.128, .17, .012, n * 2); L = [st(tubo(P, .0135, Z(k, 5, 4, 4), False, True), 0, CORTECCIA, '#8a6fb8')]; R_ = np.random.default_rng(4)
    for i in range(n):
        p = P[i * 2]; o = norm(p * [1, 0, 1]); u = norm(o * .75 + [0, 1., 0]); h = (.105, .070, .085)[i % 3] * (1.15 if i in (0, 1, n - 1) else 1); q = cristallo(h, h * .24, 6 if k == 0 else 4); posa(q.rot('x', 90), p, u, (o[2], .2, -o[0])); L.append(lume(q, .62, 1 if i % 2 else 3).lucido(.9))
        if k == 0: p = P[i * 2 + 1]; o = norm(p * [1, 0, 1]); f = sfera(1, 7, an=5).sc(.017, .040, .008).tr(0, .034, 0).rot('z', 32 if i % 2 else -32); L.append(st(posa(f, p, norm(o + [0, .55, 0])), 0, FOGLIA, ['#5fc98f', '#7fdcb0', '#4bb88a'][i % 3]))
    return sul_capo(L)
def antenne(k):
    L = [archetto(k, .055)]
    for s in (1, -1):
        x = s * .088; y = davanti_su(x, .055); L.append(st(tubo(curva([(x, y, .055), (x + s * .012, y + .090, .060), (x + s * .055, y + .165, .078)], Z(k, 4, 3, 2)), [.0085, .0065, .0060], Z(k, 6, 5, 4)), 1, PIENO)); L.append(lume(palla((x + s * .058, y + .185, .080), .034, Z(k, 12, 8, 6)), .95))
        if k == 0: a = giri(28, 0, 1440, False); t = np.linspace(0, 1, 28); L.append(st(tubo(np.c_[x + s * .012 * t + np.cos(a) * .014, y + .012 + .070 * t, .056 + np.sin(a) * .014], .0038, 4, False), 2, PIENO))
    return sul_capo(L)
def bandana(k):
    f = lambda p: d_testa(p) - .017; m = calotta(f, 1.085, .20, Z(k, 420, 190, 90), STOFFA, hi=1.30, lar=.40); y = lambda p: p[:, 1] - 1.085 - .20 * p[:, 2]
    if k < 2:
        m = fasce(m, y, [(.018, .032)], lambda q: q.tinta(2))
    L = [m, *[posa(st(tornio([(.021, -.004), (.019, .0025), (.0004, .0035)], Z(k, 10, 7), 60).rot('x', 90), 2, STOFFA), c, gradn(f, c[None], .004)[0]) for c in (su_f(f, (0, .95, 0), [(x, .62, z) for x, z in ((0, .60), (.27, .46), (-.27, .46), (.14, .30), (-.14, .30), (0, .04), (.15, -.22), (-.15, -.22), (.05, -.46), (-.16, -.50), (.27, -.05), (-.27, -.05))]) if k < 2 else ())], st(orlo(m, .010, Z(k, .034, .055, .1), Z(k, 5, 4, 4)), 1, STOFFA).lum(.86)]; b = su_f(f, (0, 1.045, 0), [(0, 0, -1.)])[0]; L.append(st(palla(b + [0, 0, -.012], .032, Z(k, 9, 6, 5)), 1, STOFFA))
    for s in (1, -1): L.append(st(tubo(curva([b + [0, 0, -.012], b + [s * .055, -.010, -.045], b + [s * .105, -.075, -.055], b + [s * .120, -.135, -.045]], Z(k, 4, 2, 1)), [.012, .030, .036, .010], Z(k, 6, 5, 4), schiaccia=.32), 1, STOFFA).lum(.92))
    return sul_capo(L)
def corona(k):
    n = 6; a = np.linspace(0, 2 * math.pi, 48 if k == 0 else 24, endpoint=False); T_ = np.abs((a * n / (2 * math.pi)) % 1 - .5) * 2; r = .118; H = .050 + .078 * (1 - T_) ** 1.15; O = []; m_ = len(a)
    for R_, sg in ((r, 1), (r - .012, -1)): P = np.r_[np.c_[np.sin(a) * R_ * .96, np.zeros(m_), np.cos(a) * R_ * .96], np.c_[np.sin(a) * R_ * 1.10, H, np.cos(a) * R_ * 1.10]]; i = np.arange(m_); j = (i + 1) % m_; T = np.r_[np.c_[i, j, j + m_], np.c_[i, j + m_, i + m_]]; O.append(M(P, T if sg > 0 else T[:, ::-1], np.tile(np.c_[np.sin(a), np.zeros(m_), np.cos(a)] * sg, (2, 1))));
    P0, P1 = O[0].p[m_:], O[1].p[m_:]; i = np.arange(m_); j = (i + 1) % m_; q = M(np.r_[P0, P1], np.r_[np.c_[i, j, j + m_], np.c_[i, j + m_, i + m_]], np.tile([0, 1., 0], (2 * m_, 1))); L = [unisci(O + [q]).liscia(40), torcia(np.c_[np.sin(a[::2]) * .116, np.full(len(a[::2]), .010), np.cos(a[::2]) * .116], .013, Z(k, 6, 4, 4))]; L = [oro(x, .7) for x in L]
    for i in range(n):
        w = 2 * math.pi * (i + .5) / n; L.append(lume(palla((math.sin(w) * .131, .142, math.cos(w) * .131), .0165, Z(k, 8, 5, 4)), .7, 1).lucido(.8)); w -= math.pi / n
        if k < 2: L.append(lume(cristallo(.034, .013, 4).tr(0, -.017, 0).sc(1, 1, .6).rot('y', math.degrees(w)).tr(math.sin(w) * .124, .032, math.cos(w) * .124), .75).lucido(.9))
    return sul_capo(unisci(L).rot('z', -11).rot('x', -6).tr(.018, 1.232, .005))
def cappuccio(k):
    f = lambda p: smin(d_testa(p) - .040, orecchio_di_stoffa(ax(p), .018), .045); viso = lambda p: np.where(p[:, 2] > .0, dell(p * [1, 1, 0], (0, .915, 0), (.305, .222, 1.)), 1.); m = rid(scol(f, (-.47, .66, -.40), (.47, 1.46, .42), .0125), Z(k, 900, 380, 170)); m = tieni(m, lambda p: np.maximum(.725 - p[:, 1], -viso(p))); m.col('#e2ddfa').tinta(0).mat(PELO); S = lambda q: q.col('#93a3cd')
    if k < 2:
        X = lambda p: p[:, 0] / (.55 + .45 * ss(-.32, .02, p[:, 2])); m = fasce(m, X, [(-.019, .019)], S, lambda p: np.maximum(1.10 - p[:, 1], -.28 - p[:, 2])); m = fasce(m, X, [(-.098, -.066), (.066, .098)], S, lambda p: np.maximum(1.115 - p[:, 1], -.20 - p[:, 2])); m = fasce(m, X, [(-.160, -.136), (.136, .160)], S, lambda p: np.maximum(1.135 - p[:, 1], -.12 - p[:, 2]))
        m = fasce(m, lambda p: p[:, 1] + .10 * p[:, 2], [(.800, .832), (.880, .912), (.960, .990)], S, lambda p: np.maximum(p[:, 2] - .035, .225 - X(p) - .25 * ss(-.05, -.2, p[:, 2])))
        m = dipingi(m, lambda p: np.where((p[:, 1] > 1.19) & (p[:, 2] > -.03), orecchio_di_stoffa(ax(p), -.046, .092, 1.345) * .8, 1.), lambda q: q.col('#241d3d'))
    return sul_capo([m, st(orlo(m, .026, Z(k, .036, .055, .10), Z(k, 6, 5, 4)), 1, PELO)])
for i, (f, e) in enumerate([(casco, dict(orecchie=0)), (berretto, {}), (cuffie, dict(ciuffo=1)), (fiocco, dict(ciuffo=1)), (mago, {}), (basco, {}), (elmetto, {}), (cerchietto, {}), (ghirlanda, dict(ciuffo=1)), (antenne, dict(ciuffo=1)), (bandana, {}), (corona, {}), (cappuccio, dict(orecchie=0))]): pz(f'hat{i + 1}', lambda f=f: [f(k) for k in range(3)], **e)
# ---- sul viso: tutto segue la curva del muso, davanti agli occhi (centri a x=±.150, y=.946) -----------------------------------------
OY = .946
def sul_muso(x, y, o): return np.array([[a, b, davanti(a, b, lambda p: d_testa(p) - o, .6, 0)] for a, b in zip(np.atleast_1d(x), np.atleast_1d(y))])
def stanghetta(s, k, o=.016, y=.955, r=.0075, a0=38, a1=100): a = giri(Z(k, 9, 6), a0, a1, False); D = np.c_[s * np.sin(a), np.full(len(a), .02), np.cos(a)]; return tubo(su_f(lambda p: d_testa(p) - o, (0, y - .01, -.02), D), r, Z(k, 5, 4), schiaccia=1.3)
def montatura(k, rx, ry, r, o=.020, quadra=2., n=26): t = giri(Z(k, n, 16, 10)); c, s = np.cos(t), np.sin(t); e = 2 / quadra; return [tubo(sul_muso(q * (.150 + rx * np.sign(c) * np.abs(c) ** e), OY + ry * np.sign(s) * np.abs(s) ** e, o), r, Z(k, 6, 5, 4), False, True) for q in (1, -1)]
def occhiali(k):
    L = [st(m, 1, METALLO).lucido(.55) for m in montatura(k, .076, .082, .0088)]; x = np.linspace(-.076, .076, 5); L.append(st(tubo(sul_muso(x, OY + .020 + .012 * np.cos(x * 20), .024), .0078, Z(k, 5, 4)), 1, METALLO).lucido(.55)); L += [st(stanghetta(s, k), 1, METALLO).lucido(.5) for s in (1, -1)] if k < 2 else []; return sul_capo(L)
def visore(k):
    g = lambda p: d_testa(p) - .036; pr = lambda Q: su_f(g, np.c_[0 * Q[:, 0], Q[:, 1], 0 * Q[:, 0] - .05], np.c_[np.sin(Q[:, 0]), 0 * Q[:, 0], np.cos(Q[:, 0])]); C = ovale(1.16, .068, (0, OY + .004), 5., Z(k, 34, 22, 14)); m = toppa(C, g, Z(k, 4, 3, 2), pr); t = np.clip((m.p[:, 1] - OY + .064) / .136, 0, 1); m.c = misto('#4a2fae', '#150f33', t); m.tinta(0).mat(PIENO).lucido(.95); L = [m, st(tubo(pr(C), .013, Z(k, 6, 5, 4), False, True), 1, PIENO).lucido(.5)]
    x = np.linspace(-1.02, 1.02, Z(k, 15, 9, 6)); L.append(lume(tubo(pr(np.c_[x, 0 * x + OY - .026]) , .0062, 4), 1.)); t = giri(Z(k, 12, 8, 6), 66, 294, False); L.append(st(tubo(su_f(lambda p: d_testa(p) - .010, (0, OY, -.02), np.c_[np.sin(t), np.zeros(len(t)), np.cos(t)]), .015, Z(k, 5, 4), False, schiaccia=1.7), 1, STOFFA).lum(.8)); return sul_capo(L)
def da_sole(k):
    g = lambda p: d_testa(p) - .024; L = []
    for s in (1, -1):
        C = ovale(.081, .062, (0, 0), 3.4, Z(k, 24, 16, 10)); C = np.c_[s * (.152 + C[:, 0]), OY - .002 + C[:, 1] * (1 + .10 * C[:, 0] / .08) + .10 * C[:, 0]]; m = toppa(C, g, Z(k, 3, 2, 2)); t = np.clip((m.p[:, 1] - OY + .062) / .124, 0, 1); m.c = misto('#7a4fe0', '#1a1238', t ** .8); m.tinta(0).mat(PIENO).lucido(.95); L += [m, st(tubo(fronte(C, g), .0115, Z(k, 6, 5, 4), False, True), 1, PIENO).lucido(.6)]
    x = np.linspace(-.070, .070, 5); L.append(st(tubo(sul_muso(x, np.full(5, OY + .024), .028), .0105, Z(k, 5, 4)), 1, PIENO).lucido(.6)); L += [st(stanghetta(s, k, .018, .966, .009, 40), 1, PIENO).lucido(.5) for s in (1, -1)] if k < 2 else []; return sul_capo(L)
def monocolo(k):
    L = [oro(montatura(k, .078, .084, .0105, .020)[1], .75)]; P = np.r_[sul_muso(-.226, OY - .020, .022), su_f(lambda p: d_testa(p) - .018, (0, .86, 0), [(-1, 0, .72)]), su_f(lambda p: d_testa(p) - .018, (0, .80, 0), [(-1, 0, .60)]), [(-.215, .705, .165)], [(-.13, .640, .165)]]; L.append(oro(tubo(curva(P, Z(k, 5, 3, 1)), .0042, Z(k, 4, 3, 3), False), .7))
    if k < 2: L.append(oro(palla(sul_muso(-.226, OY - .020, .026)[0], .0125, 7)))
    return sul_capo(L)
def benda(k):
    g = lambda p: d_testa(p) - .018; C = ovale(.080, .078, (0, 0), 2.4, Z(k, 24, 15, 10)); C = np.c_[.150 + C[:, 0] * (1 - .18 * np.clip(-C[:, 1] / .078, 0, 1)), OY - .004 + C[:, 1]]; L = [st(toppa(C, g, Z(k, 3, 2, 2)), 1, STOFFA), st(tubo(fronte(C, g), .0085, Z(k, 5, 4), False, True), 1, STOFFA).lum(.8), st(tubo(giro(.985, .10, .006, Z(k, 26, 16, 10), kx=-.24), .0095, Z(k, 5, 4), False, True, schiaccia=1.5), 1, STOFFA).lum(.85)]
    if k < 2: L.append(sulla_testa(lume(stemma(.060, .008, k), .6), .150, OY - .004, -.016))
    return sul_capo(L)
def mascherina(k):
    g = lambda p: d_testa(p) - .015 - .020 * np.exp(-(p[:, 0] / .05) ** 2 - ((p[:, 1] - .885) / .045) ** 2); C = ovale(.178, .064, (0, 0), 2.7, Z(k, 28, 18, 12)); C = np.c_[C[:, 0], .824 + C[:, 1] + (C[:, 1] > 0) * .026 * np.clip(1 - (C[:, 0] / .10) ** 2, -.35, 1)]; m = st(toppa(C, g, Z(k, 5, 3, 2), c=(0, .824)), 1, STOFFA)
    if k < 2: m = fasce(m, lambda p: p[:, 1], [(.796, .801), (.846, .851)], lambda q: q.lum(.82))
    L = [m, st(tubo(fronte(C, g), .0080, Z(k, 5, 4), False, True), 2, STOFFA)]
    if k < 2:
        for s in (1, -1): L += [st(tubo(su_f(lambda p: d_testa(p) - .007, (0, y0, -.02), np.c_[s * np.sin(giri(8, 34, 92, False)), np.linspace(0, y1, 8), np.cos(giri(8, 34, 92, False))]), .0070, 4, False), 2, STOFFA) for y0, y1 in ((.862, .34), (.790, .52))]
    return sul_capo(L)
for i, (f, n) in enumerate([(occhiali, 3), (visore, 3), (da_sole, 3), (monocolo, 3), (benda, 3), (mascherina, 3)]): pz(f'face{i + 1}', lambda f=f, n=n: [f(k) for k in range(n)])
# ---- al collo ------------------------------------------------------------------------------------------------------------------
FT = lambda p: f_tuta(p) - .012
def al_collo(L, dist=.25): m = unisci(L); ombre(m, 'tutto', dist, .8); y = m.p[:, 1]; a = ss(.60, .50, y); return lega(m, {'petto': 1 - a * .6, 'busto': a * .6})
def sciarpa(k):
    n = Z(k, 22, 14, 9); a = giri(n); P = anello_su(lambda p: d_busto(p) - .040, .672, .001, n, 4).p; f = lambda p: d_busto(p) - .042; C = su_f(f, (0, .672, 0), np.c_[np.sin(a), -.10 * np.cos(a), np.cos(a)], .5); L = [st(tubo(C, .040, Z(k, 8, 6, 4), False, True, schiaccia=1.12), 1, LANA)]
    Q = curva([(.060, .650, .175), (.082, .590, .185), (.092, .510, .180), (.096, .440, .178)], Z(k, 5, 3, 2)); g = lambda p: f_tuta(p) - .020; Q = adagia(Q, g, 6, .7); m = st(nastro(Q, g, [.026, .036, .040, .042], .015, Z(k, 10, 6, 4), e=2.6), 1, LANA); L.append(m); L.append(st(palla((.056, .652, .182), .042, Z(k, 10, 7, 5)).sc(1, 1, 1), 1, LANA).lum(.94))
    if k < 2: L[1] = fasce(m, lambda p: p[:, 1], [(.452, .474), (.490, .512)], lambda q: q.tinta(2)); e = Q[-1]; L += [st(tubo([e + [x, .004, .0], e + [x * 1.08, -.026, .003], e + [x * 1.12, -.044, .002]], [.0095, .0095, .006], 5, False), 1, LANA).lum(.93) for x in (-.032, -.016, 0, .016, .032)]
    if k == 0: L[0] = dipingi(L[0], lambda p: np.abs((np.arctan2(p[:, 0], p[:, 2]) + .35) % 1.05 - .52) - .16, lambda q: q.tinta(2))
    return al_collo(L)
def papillon(k): m = fiocco_f(k, .072, .050, .024); return al_collo([posa(st(m, 1, STOFFA), (0, .652, davanti(0, .652, FT, .4) + .012), (0, .10, 1.)), st(anello_su(lambda p: d_busto(p) - .030, .672, .0145, Z(k, 18, 12, 8), Z(k, 5, 4, 4), 1.2), 1, STOFFA).lum(.85)])
def campanella(k): z = davanti(0, .640, FT, .4) + .018; L = [st(anello_su(lambda p: d_busto(p) - .040, .672, .0175, Z(k, 20, 14, 9), Z(k, 6, 5, 4), 1.3), 1, STOFFA), oro(palla((0, .632, z), .038, Z(k, 14, 9, 6)), .8)]; L += [oro(torcia(np.c_[np.sin(giri(14)) * .0385, np.full(14, .630), z + np.cos(giri(14)) * .0385], .0050, 4), .8), scatola(.030, .0085, .012, .003).tr(0, .608, z + .028).col(SCURO).mat(PIENO), palla((0, .600, z + .026), .0085, 6).col(SCURO).mat(PIENO), oro(torcia(np.c_[np.cos(giri(8)) * .011, .675 + np.sin(giri(8)) * .011, np.full(8, z - .004)], .0045, 4))] if k < 2 else []; return al_collo(L)
def medaglia(k):
    L = []
    for s in (1, -1):
        Q = curva([(s * .098, .690, .020), (s * .080, .655, .110), (s * .042, .580, .165), (s * .006, .515, .172)], Z(k, 5, 3, 2)); g = lambda p: f_tuta(p) - .012; Q = adagia(Q, g, 6); L.append(st(nastro(Q, g, .0165, .0055, Z(k, 6, 4)), 1, STOFFA)); L.append(st(nastro(Q + gradn(g, Q, .003) * .003, g, .0060, .0050, 4), 0, STOFFA, '#fff6e6')) if k == 0 else None
    d = tornio([(.0004, 0), (.050, 0), (.054, .008), (.046, .015), (.043, .011), (.0004, .011)], Z(k, 20, 12, 8), 30).rot('x', 90); L.append(appoggia(oro(d, .85), FT, 0, .485, -.002)); L.append(appoggia(oro(stemma(.056, .009, k), .9).lum(1.12), FT, 0, .485, -.012)) if k < 2 else None; return al_collo([x for x in L if x is not None])
def foulard(k):
    f = lambda p: d_busto(p) - .030; m = rid(scol(f, (-.24, .50, -.22), (.24, .72, .24), .0105), Z(k, 420, 190, 90)); m = st(tieni(m, lambda p: np.maximum(p[:, 1] - .694, .655 - .135 * ss(.19, .0, np.abs(p[:, 0])) * ss(-.03, .09, p[:, 2]) - p[:, 1])), 1, STOFFA); m = dipingi(m, lambda p: p[:, 1] - (.671 - .135 * ss(.19, .0, np.abs(p[:, 0])) * ss(-.03, .09, p[:, 2])), lambda q: q.tinta(2)) if k < 2 else m
    L = [m, st(orlo(m, .0085, Z(k, .034, .05, .09), Z(k, 5, 4, 4), quale=lambda P: P[:, 1].mean() < .685), 1, STOFFA).lum(.85), st(anello_su(f, .688, .020, Z(k, 20, 14, 9), Z(k, 6, 5, 4)), 1, STOFFA)]; z = -davanti(0, .67, lambda p: f(p * [1, 1, -1]), .4)
    L.append(st(palla((0, .672, z - .010), .024, Z(k, 8, 6, 5)), 1, STOFFA)); L += [st(tubo([(0, .672, z - .010), (s * .040, .650, z - .030), (s * .058, .600, z - .028)], [.010, .022, .006], Z(k, 5, 4), schiaccia=.35), 1, STOFFA) for s in (1, -1)]; return al_collo(L)
def collana(k):
    a = giri(Z(k, 22, 14, 9)); g = lambda p: d_busto(p) - .034; C = su_f(g, (0, .668, 0), np.c_[np.sin(a), -.42 * np.maximum(np.cos(a), 0) ** 1.5, np.cos(a)], .5); L = [oro(tubo(C, .0075, Z(k, 5, 4), False, True), .8)]
    for t, h in Z(k, ((0, .090), (.36, .066), (-.36, .066), (.72, .050), (-.72, .050)), ((0, .09), (.36, .066), (-.36, .066)), ((0, .09),)): p = su_f(g, (0, .668, 0), [(math.sin(t), -.42 * max(math.cos(t), 0) ** 1.5, math.cos(t))], .5)[0]; q = cristallo(h, h * .24, 6 if k == 0 else 4, .010).rot('z', 180 + t * 24).sc(1, 1, .8); q.p += p + [0, .004, .012]; L.append(lume(q, .8, 1 if t else 3).lucido(.95))
    return al_collo(L)
for i, f in enumerate([sciarpa, papillon, campanella, medaglia, foulard, collana]): pz(f'neck{i + 1}', lambda f=f: [f(k) for k in range(3)])
# ---- sulla schiena --------------------------------------------------------------------------------------------------------------
def schiena(L, dist=.3, extra='busto'): m = unisci(L); ombre(m, extra, dist); return lega(m, {'sch': np.ones(len(m.p))})
def tracolla(k, t=1, s=1, col=None): # cinghia di traverso sul petto
    P = [(s * .105, .690, -.060), (s * .098, .690, .060), (s * .030, .590, .160), (s * -.080, .480, .160), (s * -.165, .410, .060), (s * -.160, .400, -.060), (s * -.060, .460, -.150), (s * .060, .590, -.150)]; g = lambda p: d_busto(p) - .024; Q = adagia(curva(P, Z(k, 4, 2, 1), True), g); m = nastro(Q, g, .020, .0075, Z(k, 8, 6, 4), True); return pesi(ombre(st(m, t, STOFFA, col or '#808080'), None), 'b')
def telo(k, y1=.190, lx=.175, lz=.110, spacco=.20, onde=.012, dentro=2, s=STOFFA, A=1.33):
    """mantello: foglio curvo dal collo in giù, passa dietro le braccia; al centro uno spacco per la coda"""
    def f(u, v): w = np.asarray(u) * 2 - 1; h = y1 + spacco * np.exp(-(w / .13) ** 2); y = .692 + (h - .692) * v; t = np.maximum((.692 - y) / (.692 - y1), 0); a = w * A; X = .122 + lx * t ** .62; D = .092 + lz * t ** .85 + onde * np.cos(a * 6.) * t; return np.c_[np.sin(a) / math.sin(A) * X, y, -(.034 + .034 * np.minimum(t * 5, 1)) - np.cos(a) * D]
    m = griglia(f, Z(k, 28, 16, 10), Z(k, 9, 5, 3)).orienta(); m = m if np.sum(m.n * (m.p * [1, 0, 1] - [0, 0, .05]), 1).sum() > 0 else _gira(m); st(m, 1, s); d = m.copia(); d.p -= d.n * .009; d.n = -d.n; d.t = d.t[:, ::-1]; d.tinta(dentro).lum(.80); return m, d, f, A
def _gira(m): m.n = -m.n; m.t = m.t[:, ::-1]; return m
def pesi_telo(m): y = m.p[:, 1]; a = ss(.62, .40, y); b = ss(.42, .20, y); return lega(m, {'petto': 1 - a, 'busto': a * (1 - b), 'bacino': a * b})
def bordo_telo(f, k, r=.0105, t=1, s=STOFFA): n = Z(k, 40, 22, 12); u = np.r_[np.zeros(6), np.linspace(0, 1, n), np.ones(6)]; v = np.r_[np.linspace(0, 1, 6, endpoint=False), np.ones(n), np.linspace(1, 0, 7)[1:]]; return st(tubo(f(u, v), r, Z(k, 5, 4, 4), False), t, s)
def mantello(k):
    m, d, f, A = telo(k); L = [m, d, bordo_telo(f, k, .0105, 2), st(anello_su(lambda p: d_busto(p) - .034, .688, .030, Z(k, 20, 14, 9), Z(k, 6, 5, 4)), 1)]
    if k < 2: z = davanti(0, .650, FT, .4) + .010; L.append(oro(tornio([(.0004, 0), (.024, 0), (.026, .008), (.0004, .013)], 12, 40).rot('x', 90).tr(0, .660, z))); L.append(lume(stemma(.030, .008, k).tr(0, .660, z + .010), .8))
    return pesi_telo(ombre(unisci(L), 'tutto', .3))
def coperta(k):
    A = 2.62
    def f(u, v): a = (np.asarray(u) * 2 - 1) * A; h = .325 + .11 * np.exp(-(a / .20) ** 2); y = .694 + (h - .694) * v; t = np.maximum((.694 - y) / .369, 0); r = .128 + .200 * t ** .70 + .008 * np.sin(a * 8) * t; return np.c_[np.sin(a) * r * 1.24, y, .004 - np.cos(a) * r * 1.0]
    m = griglia(f, Z(k, 34, 20, 12), Z(k, 8, 5, 3)).orienta(); m = m if np.sum(m.n * (m.p * [1, 0, 1]), 1).sum() > 0 else _gira(m); st(m, 1, LANA); d = m.copia(); d.p -= d.n * .010; d.n = -d.n; d.t = d.t[:, ::-1]; d.lum(.75); L = [m, d]
    if k < 2: L[0] = fasce(m, lambda p: p[:, 1], [(.372, .396), (.410, .418)], lambda q: q.tinta(2))
    L.append(bordo_telo(f, k, .013, 1, LANA)); L.append(st(anello_su(lambda p: d_busto(p) - .044, .690, .038, Z(k, 20, 14, 9), Z(k, 7, 5, 4)), 1, LANA))
    if k == 0:
        for u in np.linspace(.03, .97, 25): p = f(np.array([u]), np.array([1.]))[0]; L.append(st(tubo([p, p + [0, -.024, 0], p + [0, -.040, 0]], [.008, .0085, .004], 4, False), 2, LANA))
    m = unisci(L); ombre(m, 'tutto', .3); p = m.p; br = ss(.16, .28, np.abs(p[:, 0])) * ss(.70, .58, p[:, 1]) * .5; sx = p[:, 0] > 0; a = ss(.60, .42, p[:, 1]); return lega(m, {'petto': (1 - br) * (1 - a), 'busto': (1 - br) * a, 'brS': br * sx, 'brD': br * ~sx})
def aurora(k):
    m, d, f, A = telo(k, .170, .195, .135, .21, .018, 0); L = [m, d]
    for q, l in ((m, 1.), (d, .75)): t = np.clip((.69 - q.p[:, 1]) / .5 + .10 * np.sin(np.arctan2(q.p[:, 0], -q.p[:, 2]) * 5), 0, 1); q.c = np.where((t < .45)[:, None], misto('#3a1f9a', '#7a3cff', t / .45), np.where((t < .75)[:, None], misto('#7a3cff', '#19d3f0', (t - .45) / .30), misto('#19d3f0', '#9affd6', (t - .75) / .25))) * l; q.tinta(0).mat(STOFFA).luce(.16 + .50 * ss(.35, 1., t))
    L.append(lume(bordo_telo(f, k, .011, 0), .9, 0).col('#aef7ff')); L.append(st(anello_su(lambda p: d_busto(p) - .034, .688, .030, Z(k, 20, 14, 9), Z(k, 6, 5, 4)), 0, STOFFA, '#3a1f9a'))
    if k < 2: L.append(lume(stella(.034, .012).tr(0, .660, davanti(0, .650, FT, .4) + .014), 1., 0).col('#fff2b8')); L += [lume(stella(r, .004), .95, 0).col('#e9fbff').tr(0, 0, 0) for r in ()]
    return pesi_telo(ombre(unisci(L), 'tutto', .3))
def razzo(k):
    L = [st(rid(scol(lambda p: dbox(p, (0, .505, -.190), (.070, .085, .035), .025), (-.10, .39, -.26), (.10, .62, -.13), .010), Z(k, 90, 50, 30)), 2, PIENO).lucido(.4)]
    for s in (1, -1):
        c = (s * .088, 0, -.245); n = Z(k, 16, 10, 7); L.append(st(tornio([(.050, .372), (.064, .392), (.068, .47), (.066, .555), (.052, .605), (.028, .640), (.0004, .655)], n, 40).tr(*c), 1, METALLO).lucido(.6)); L.append(st(tornio([(.034, .372), (.048, .340), (.056, .318), (.044, .322), (.030, .370)], n, 40).tr(*c), 0, METALLO, '#8b86a8').lucido(.6)); L.append(lume(tornio([(.0004, .238), (.016, .275), (.032, .305), (.040, .325), (.0004, .33)], n, 60).tr(*c), 1.));
        if k < 2: L.append(lume(torcia(np.c_[c[0] + np.cos(giri(n)) * .069, np.full(n, .470), c[2] + np.sin(giri(n)) * .069], .0070, 5), .9)); L.append(st(lastra([(0, 0), (.050, -.055), (.050, -.090), (0, -.060)], .012, .003).tr(0, 0, -.006).rot('y', 0 if s > 0 else 180).tr(c[0] + s * .058, .455, c[2]), 2, PIENO).lucido(.4))
    return unisci([schiena(L), *[pesi(ombre(q, None), 'b') for q in bretelle(k)]])
def bretelle(k, t=2):
    B = []
    for s in (1, -1):
        Q = curva([(s * .080, .650, -.150), (s * .092, .700, -.050), (s * .100, .690, .060), (s * .100, .600, .140), (s * .108, .500, .150), (s * .150, .425, .090), (s * .165, .405, .0), (s * .120, .420, -.135)], Z(k, 4, 2, 1)); g = lambda p: d_busto(p) - .020; B.append(st(nastro(adagia(Q, g), g, .021, .0085, Z(k, 8, 6, 4)), t, STOFFA))
    return B
def ali(k):
    L = [oro(palla((0, .560, -.160), .034, Z(k, 10, 7, 5)).sc(1, 1, 1))]
    for s in (1, -1):
        for i, (g, h, r) in enumerate(((22, .40, .044), (44, .44, .046), (66, .38, .042), (88, .29, .036), (110, .21, .030))[:Z(k, 5, 5, 3)]):
            q = cristallo(h, r, 6 if k == 0 else 4, .02).sc(1, 1, .42).rot('z', -s * g).rot('y', s * (26 + i * 2)).tr(s * .045, .555 - i * .012, -.175 - i * .006); t = np.clip(np.linalg.norm(q.p - [0, .55, -.17], axis=1) / .42, 0, 1); st(q, 1, PIENO); q.c = np.repeat((.40 + .32 * t)[:, None], 3, 1); q.lucido(.95).luce(.22 + .30 * t); L.append(q)
    return unisci([schiena(L, .2), *[pesi(ombre(q, None), 'b') for q in bretelle(k, 0)]]) if False else schiena(L, .2)
def lanterna(k):
    c = (0, 0, -.232); n = Z(k, 16, 10, 7); L = [lume(tornio([(.060, .418), (.074, .455), (.074, .535), (.060, .572)], n, 50).tr(*c), 1.), oro(tornio([(.0004, .360), (.070, .362), (.084, .378), (.084, .402), (.062, .420)], n, 35).tr(*c), .6), oro(tornio([(.062, .570), (.084, .586), (.078, .606), (.040, .640), (.020, .655), (.0004, .657)], n, 35).tr(*c), .6)]
    if k < 2: L += [oro(tubo([(math.sin(a) * .080, .400, c[2] + math.cos(a) * .080), (math.sin(a) * .086, .495, c[2] + math.cos(a) * .086), (math.sin(a) * .080, .590, c[2] + math.cos(a) * .080)], .0075, 5), .6) for a in giri(6)]; L.append(oro(tubo(curva([(-.050, .640, c[2]), (-.040, .690, c[2] - .01), (.040, .690, c[2] - .01), (.050, .640, c[2])], 4), .0070, 5), .6))
    for q in L[1:]: q.tinta(0)
    return unisci([schiena(L), *[pesi(ombre(q, None), 'b') for q in bretelle(k, 1)]])
def chitarra(k):
    t = giri(Z(k, 34, 22, 14)); r = .086 + .020 * np.cos(2 * t) - .020 * np.cos(t); P = np.c_[np.sin(t) * r * .98, -np.cos(t) * r * 1.42]; b = lastra(P, .058, .012, seg=Z(k, 2, 1, 1)); b = st(b, 1, LEGNO).lucido(.45); b = dipingi(b, lambda p: .053 - p[:, 2], lambda q: q.lum(1.22)) if k < 2 else b; L = [b, st(scatola(.030, .270, .020, .006).tr(0, .105, .056), 0, LEGNO, '#5b3a2c'), st(lastra(stemma(.090, .02, 1).p[:0, :2] if False else GATTINO * .105, .018, .005).tr(0, .405, .046), 2, PIENO).lucido(.4)]
    if k < 2: L.append(tornio([(.0004, 0), (.030, 0), (.034, .003)], 14, 60).rot('x', 90).tr(0, .010, .0585).col(SCURO).mat(PIENO)); L.append(st(scatola(.062, .012, .010, .003).tr(0, -.075, .060), 0, LEGNO, '#5b3a2c')); L += [tubo([(x, -.072, .070), (x * .8, .370, .078)], .0013, 3, False).col('#f6f1ff').mat(PIENO) for x in (-.009, -.003, .003, .009)] if k == 0 else []
    m = unisci(L).rot('y', 180).tr(0, -.02, -.030).rot('z', 50).tr(-.055, .475, -.172); m.rot('x', 7, (0, .5, -.2)); return unisci([schiena([m]), tracolla(k, 2)])
for i, f in enumerate([mantello, coperta, razzo, ali, lanterna, chitarra, aurora]): pz(f'back{i + 2}', lambda f=f: [f(k) for k in range(3)])
# ---- ai piedi --------------------------------------------------------------------------------------------------------------------
def ai_piedi(L, y0=.075, y1=.125): m = unisci(L); m = unisci([m, m.specchio()]); ombre(m, None, .2); return _piedi(m, y0, y1)
def f_scarpa(p, r=0): q = ax(p); d = smin(dell(q, (.104, .056, .040), (.084 + r, .062 + r, .130 + r)), dcap(q, (.100, .145, -.010), (.102, .070, -.012), .078 + r, .076 + r), .05); return smax(d, .003 - p[:, 1], .018)
def scarpa(f, n, y1, s=STOFFA, vx=.0088): m = rid(scol(lambda p: smax(f(p), p[:, 1] - y1, .010), (.0, -.01, -.14), (.22, y1 + .02, .20), vx), n); return st(m, 1, s)
def sneakers(k):
    m = scarpa(f_scarpa, Z(k, 260, 130, 70), .132); m = dipingi(m, lambda p: p[:, 1] - .033, lambda q: q.tinta(0).col('#fbf8ff').mat(PIENO)) if k < 2 else m; m = dipingi(m, lambda p: np.where(p[:, 2] > .02, .105 - p[:, 2] + (p[:, 1] - .03) * .4, 1.), lambda q: q.tinta(0).col('#fbf8ff').mat(PIENO)) if k == 0 else m; L = [m, st(anello_asse((.101, .134, -.012), (0, 1, 0), .072, .015, Z(k, 14, 9, 6), Z(k, 6, 5, 4)), 1, STOFFA).lum(.80)]
    if k < 2: g = lambda p: np.maximum(f_scarpa(p), .012 - p[:, 0]); L.append(lume(anello_su(g, .036, .0065, Z(k, 18, 12), 4, 1.3, .001, (.104, .036)), .95)); L += [st(tubo([(.104 - .030, y, davanti(.104 - .030, y, f_scarpa, .3, 0) + .002), (.104, y + .004, davanti(.104, y + .004, f_scarpa, .3, 0) + .004), (.104 + .030, y, davanti(.104 + .030, y, f_scarpa, .3, 0) + .002)], .0062, 4), 0, PIENO, '#fbf8ff') for y in (.098, .118)]
    return ai_piedi(L)
def pelosi(k): f = lambda p: smin(f_stivale(p, .0) - .006, 1e3, .01) if False else f_stivale(p) - .008; m = scarpa(f, Z(k, 280, 140, 70), .170, PELO); m = dipingi(m, lambda p: p[:, 1] - .026, lambda q: q.tinta(0).col('#6a4a3c').mat(PIENO)) if k < 2 else m; return ai_piedi([m, st(anello_asse((.099, .176, -.004), (0, 1, 0), .082, .038, Z(k, 16, 10, 7), Z(k, 7, 5, 4)), 2, LANA)] + ([st(bozzoli((.186, .150, .010), .026, 40, .003, 200), 2, LANA)] if k < 2 else []))
def sandali(k):
    P = np.array([(.104 + .080 * math.sin(a) * (1 + .10 * math.cos(a)), .036 + .132 * math.cos(a)) for a in giri(Z(k, 22, 14, 9))]); s = lastra(np.c_[P[:, 0], -P[:, 1]], .022, .006).rot('x', 90).tr(0, .024, 0); s = st(s.sc(1, 1, 1), 0, CORTECCIA, '#c99a63'); L = [s]; h = lambda p: d_piede(p, .010)
    g = lambda p: np.maximum(d_piede(p, .006), np.abs(p[:, 0] - .104) - .084); a = giri(Z(k, 13, 9, 6), -98, 98, False); Q = su_f(g, (.104, .030, .072), np.c_[np.sin(a), np.cos(a), 0 * a], .2); L.append(st(nastro(Q, g, .024, .0080, Z(k, 8, 6, 4)), 1, STOFFA)); L.append(st(anello_asse((.102, .100, -.008), (0, 1, 0), .077, .0125, Z(k, 14, 10, 6), Z(k, 6, 5, 4), 1.5), 1, STOFFA))
    if k < 2: L.append(oro(palla(su_f(g, (.104, .030, .072), [(0, 1, .25)], .2)[0] + [0, .008, 0], .015, 7))); L += [st(nastro(np.array([(.104 + x, .030, -.030), (.103 + x * .99, .065, -.022), (.102 + x * .97, .100, -.012)]), lambda p: np.hypot(p[:, 0] - .104, p[:, 2]) - .08, .014, .0070, 6), 1, STOFFA) for x in (.080, -.080)]
    return ai_piedi(L)
def antigravita(k):
    f = lambda p: f_stivale(p - [0, .016, 0], 0) - .006; m = scarpa(f, Z(k, 300, 150, 80), .205, PIENO).lucido(.5); m = fasce(m, lambda p: p[:, 1], [(.108, .142)], lambda q: q.tinta(2)) if k < 2 else m; L = [m, st(anello_asse((.099, .206, -.004), (0, 1, 0), .086, .022, Z(k, 14, 10, 7), Z(k, 6, 5, 4)), 2, STOFFA)]; t = giri(Z(k, 18, 12, 8)); L.append(lume(tubo(np.c_[.104 + np.sin(t) * .068, np.full(len(t), .016), .036 + np.cos(t) * .108], .014, Z(k, 6, 5, 4), False, True), 1.))
    if k < 2: L += [st(scatola(.030, .060, .046, .010).tr(.104 + s * .088, .060, -.030), 2, PIENO).lucido(.5) for s in (1,)]; L.append(lume(palla((.104, .118, davanti(.104, .118, f, .3, 0)), .016, 8), .95))
    return ai_piedi(L)
for i, (f, e) in enumerate([(sneakers, {}), (pelosi, dict(alti=1)), (sandali, dict(zampe=1)), (antigravita, dict(alti=1))]): pz(f'feet{i + 2}', lambda f=f: [f(k) for k in range(3)], **e)
