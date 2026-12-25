# Il terreno del Rift: terrazze di pietra scura con il bordo luminoso, mura a lesene, giardini, spiaggia, letto del fiume, scale.
from forme import *
import pianta as W, shapely, sys, time
from shapely.geometry import Polygon, Point, box
from shapely.geometry.polygon import orient
import bpy
from mathutils.geometry import delaunay_2d_cdt
PRATO = {1: '#2f7f86', 2: '#2f7788', 3: '#33708c', 4: '#386990', 5: '#352c5e'}; H = W.H
# striscia luminosa di ogni terrazza: (colore, colore che si alterna lungo il bordo)
LED = {1: ('#2fd0ff', '#7a5cff'), 2: ('#8a4dff', '#35d6ff'), 3: ('#ff4fd0', '#8a4dff'), 4: ('#ffb04a', '#ff4fd0'), 5: ('#8a4dff', '#ff4fd0')}
PIETRA = ('#b9aedd', '#d9d0f0'); MURO = ('#2b2350', '#40356e'); LESENA = ('#8e83bd', '#c9c0ea')
L, SC, CAN, LAGO = W.livelli(); QUADRO = box(-W.E, -W.E, W.E, W.E); VUOTO = LAGO.union(CAN).difference(L[1]); _L1 = L[1]; _P = {k: shapely.prepare(v) or v for k, v in L.items()}
RIVA = shapely.union_all([g for g in getattr(L[1], 'geoms', [L[1]])]).boundary; shapely.prepare(RIVA); shapely.prepare(CAN); shapely.prepare(LAGO)
FOCE = np.array([-8.6, -3.4])
def onde(x, z): return np.sin(x * .31 + 1.3 * np.sin(z * .17)) * np.sin(z * .27 + 1.1 * np.sin(x * .21 + 2))
def letto(x, z):
    """quota di spiaggia, fondo del lago e letto del fiume"""
    p = shapely.points(x, z); d = shapely.distance(RIVA, p); t = np.clip(d / 15., 0, 1); h = 1.72 - 3.35 * (1 - (1 - t) ** 1.55) + .10 * onde(x, z) * ss(1, 5, d)
    # lingua di sabbia fra riva e isolotto: affiora quando il lago è in secca
    a = np.array([-13., 8.]); b = np.array([4., 7.]); q = np.stack([x, z], -1); s = np.clip((q - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1); r = np.linalg.norm(q - a - s[..., None] * (b - a), axis=-1); h = np.maximum(h, -.42 - .16 * r + .05 * onde(x * 2, z * 2))
    # conca della Porta sommersa
    r = np.hypot(x - 25, z - 9); h = np.where(r < 9, h + (np.maximum(h, -1.15) - h) * ss(9, 3, r), h)
    f = 1.30 - .62 * np.clip(d, 0, 1.3); k = np.linalg.norm(q - FOCE, axis=-1); ic = shapely.contains_xy(CAN, x, z); m = np.where(ic, ss(1.0, 5.5, k), 0); m = np.where(ic & (z < -9), 1, m); return h * (1 - m) + f * m
def livello(x, z):
    k = np.zeros(np.shape(x), int)
    for i in (1, 2, 3, 4, 5): k[shapely.contains_xy(L[i], x, z)] = i
    return k
def quota(x, z): k = livello(x, z); h = np.asarray(H, 'f8')[k]; m = k == 0; h[m] = letto(x[m], z[m]); return h
def radi(R, tol, salto):
    """quali punti di un anello bastano: dove è dritto se ne tiene uno ogni «salto»"""
    n = len(R); k = [0]; i = 0
    while i < n:
        j = i + 1
        while j < n and j - i < salto:
            A, B = R[i], R[(j + 1) % n]; d = B - A; q = R[i + 1:j + 1] - A; e = np.abs(q[:, 0] * d[1] - q[:, 1] * d[0]) / (np.hypot(*d) + 1e-9)
            if e.max() > tol: break
            j += 1
        i = j
        if i < n: k.append(i)
    return np.array(k)
LIEVE = False # versione per i quadri lontani e per il riflesso: stesse linee, meno righe e niente minuzie
def giro(c, passo, tol=0.):
    """ricampiona un anello a passo costante, tenendo le curve; con tol i tratti dritti hanno meno punti"""
    c = np.asarray(c)[:, :2]; c = c[:-1] if np.allclose(c[0], c[-1]) else c; q = np.r_[c, c[:1]]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; n = max(8, int(round(l[-1] / passo))); s = np.arange(n) / n * l[-1]; R = np.c_[np.interp(s, l, q[:, 0]), np.interp(s, l, q[:, 1])]
    if tol: k = radi(R, tol, max(1, int(2.4 / passo))); R, s = R[k], s[k]
    return R, s, l[-1]
def normali2(P): t = norm(np.roll(P, -1, 0) - np.roll(P, 1, 0)); return np.c_[t[:, 1], -t[:, 0]]
def fascia(righe, chiuso=True, taglia=None):
    """superficie fra righe di punti (tutte lunghe uguale)"""
    n = len(righe[0]); k = len(righe); P = np.concatenate(righe); T = []; q = np.arange(n if chiuso else n - 1); r = (q + 1) % n
    if taglia is not None: q = q[taglia[q]]; r = (q + 1) % n
    for i in range(k - 1): a, b = i * n, (i + 1) * n; T += [np.c_[a + q, b + q, b + r], np.c_[a + q, b + r, a + r]]
    return P, np.concatenate(T)
rng = np.random.default_rng(11)
UVV = .012 # segna le superfici che usano le proprie coordinate di texture invece di quelle del terreno
def neon(m, c, f=1.): m.mat(PIENO); m.luce(f); m.lucido(0); m.vento(0); return m.col(c) if c is not None else m
def tinte(a, b, X): t = .5 + .5 * np.sin(X[:, 0] * .115 + 1.7 * np.sin(X[:, 1] * .06)) * np.cos(X[:, 1] * .093 + .8); return misto(a, b, ss(.25, .75, t))
def orlo(R, N, s, h, k, ok, corto=False):
    """bordo della terrazza: una fascia di pietra chiara dal dorso tondo, con la striscia luminosa incassata nel fianco"""
    n = len(R); g = lambda o, y: np.c_[R[:, 0] + N[:, 0] * o, np.full(n, h + y), R[:, 1] + N[:, 1] * o]; f = .72 if corto else 1.
    prof = ([(-.50, .0), (.06, .042), (.165, -.055), (.165, -.135 * f)], [(.165, -.225 * f), (.115, -.415 * f), (-.12, -.43 * f)]) if LIEVE else ([(-.50, .0), (-.465, .042), (.05, .042), (.125, .015), (.165, -.055), (.165, -.135 * f)], [(.165, -.225 * f), (.155, -.39 * f), (-.12, -.43 * f)]); L = []; AO = ([.85, 1, .95, .85], [.8, .6, .4]) if LIEVE else ([.80, .95, 1, 1, .95, .85], [.8, .7, .4])
    for i, p in enumerate(prof):
        P, T = fascia([g(o, y) for o, y in p], True, ok); d = np.gradient(np.array(p), axis=0); nr = norm(np.c_[-d[:, 1], d[:, 0]]); nn = np.concatenate([norm(np.c_[N[:, 0] * a, np.full(n, b), N[:, 1] * a]) for a, b in nr]); v = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.array(p), axis=0), axis=1))]
        m = M(P, T, nn, np.c_[np.tile(s, len(p)), np.repeat(v, n)]); m.orienta(); m.col(PIETRA[1] if i == 0 else PIETRA[0]); m.mat(INTONACO).vento(UVV).lucido(.30); m.a = np.repeat(AO[i], n); L.append(m)
    q = [(.163, -.135 * f), (.163, -.225 * f)]; P, T = fascia([g(o, y) for o, y in q], True, ok); m = M(P, T, np.tile(np.c_[N[:, 0], np.zeros(n), N[:, 1]], (2, 1)), np.zeros((2 * n, 2))); m.orienta(); m.c = np.tile(tinte(*LED[k], R), (2, 1)); L.append(neon(m, None)); return L
def _telaio(P, n): t = np.array([n[1], 0, -n[0]]); return np.array([P[0], 0, P[1]]), t, np.array([n[0], 0, n[1]])
def pannello(P, n, w, y0, y1, off, sag=0, seg=1, arco_=False):
    """lastrina verticale sul muro, larga w fra y0 e y1 (con la cima ad arco), staccata di off"""
    o, t, d = _telaio(P, n); q = [(-w / 2, y0), (w / 2, y0), (w / 2, y1), (-w / 2, y1)] if not arco_ else [(-w / 2, y0), (w / 2, y0)] + [(w / 2 * math.cos(a), y1 - w / 2 + w / 2 * math.sin(a)) for a in np.linspace(0, math.pi, 7)]; V = np.array([o + t * x + np.array([0, y, 0]) + d * off for x, y in q]); T = [[0, i, i + 1] for i in range(1, len(q) - 1)]; m = M(V, T, np.tile(d, (len(q), 1)), np.array(q)); return m.orienta()
def cornicetta(P, n, w, y0, y1, off, sp=.05, pr=.05):
    """cornice ad arco attorno a una nicchia"""
    o, t, d = _telaio(P, n); q = [(-w / 2, y0)] + [(-w / 2 * math.cos(a), y1 - w / 2 + w / 2 * math.sin(a)) for a in np.linspace(0, math.pi, 7)] + [(w / 2, y0)]; return tubo(np.array([o + t * x + np.array([0, y, 0]) + d * (off + pr * .4) for x, y in q]), sp, 5, tappi=False)
def edera(P, n, y, l, r):
    """un tralcio che scende dal bordo: foglioline a due falde"""
    o, t, d = _telaio(P, n); V = []; T = []; NN = []; C = []; k = int(l / .085); x = 0.; c0, c1 = hx('#2c7a6e'), hx('#7fe0b4')
    for i in range(k):
        x += r.normal(0, .022); yy = y - i * .085; a = r.uniform(-.9, .9); z = .075 + .045 * r.random() * (1 - .5 * i / k); q = o + t * (x + .05 * math.sin(i * 2.4)) + np.array([0, yy, 0]) + d * (.20 + .03 * r.random()); u = norm(t * math.cos(a) + np.array([0, math.sin(a) - .35, 0])); w = norm(np.cross(d, u)); b = len(V); V += [q, q + u * z + w * z * .55 + d * .02, q + u * z * 1.9 - d * .01, q + u * z - w * z * .55 + d * .02]; T += [[b, b + 1, b + 2], [b, b + 2, b + 3]]; nn = norm(d + np.array([0, .5, 0])); NN += [nn] * 4; f = r.random(); C += [c0 * (1 - f) + c1 * f * .8 + c0 * .2 * f] * 4
    if not V: return None
    m = M(np.array(V), T, np.array(NN), np.zeros((len(V), 2))); m.c = np.clip(np.array(C), 0, 1); m.mat(PIENO); return m.doppia()
def parete(R0, h, base, ok_f, seme, k=2):
    """muro di sostegno a campate: zoccolo, specchiature scure fra lesene chiare, architrave; il giro più alto è un muro di città con finestre"""
    r = np.random.default_rng(seme); q = np.r_[R0, R0[:1]]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; tot = l[-1]; nb = max(3, int(round(tot / 3.1))); La = tot / nb; e = np.arange(nb) * La; mm = max(2, int(math.ceil((La - .48) / .95))); S = []; Tp = []; Q = []; f1 = lambda s_: np.c_[np.interp(s_ % tot, l, q[:, 0]), np.interp(s_ % tot, l, q[:, 1])]
    for i in range(nb):
        z = f1(e[i] + np.linspace(.46, La, 9)); d = z[-1] - z[0]; fr = np.abs((z[:, 0] - z[0, 0]) * d[1] - (z[:, 1] - z[0, 1]) * d[0]).max() / (np.hypot(*d) + 1e-9); m_ = 1 if fr < .02 else min(2, mm) if fr < (.12 if LIEVE else .07) else mm
        S += [e[i], e[i] + .025, e[i] + .435, e[i] + .46] + [e[i] + .46 + (La - .46) * j / m_ for j in range(1, m_)]; Tp += [0, 1, 1, 0] + [0] * (m_ - 1); Q += [i] * (3 + m_)
    S = np.array(S); Tp = np.array(Tp, bool); Q = np.array(Q); N0 = normali2(R0); N0 = norm(N0 + .5 * (np.roll(N0, 1, 0) + np.roll(N0, -1, 0))); f2 = lambda s_, A: np.c_[np.interp(s_, l, np.r_[A[:, 0], A[:1, 0]]), np.interp(s_, l, np.r_[A[:, 1], A[:1, 1]])]; X = f2(S, R0); N = norm(f2(S, N0)); n = len(S)
    bh = base(X + N * .75); bh = np.minimum(bh, h - .3); bb = np.full(nb, 9e9); np.minimum.at(bb, Q, bh); bh = bb[Q]; top = h - .36; Ht = top - bh; a = np.minimum(.24, Ht * .28); b = np.minimum(.36, Ht * .28); tono = 1 + r.normal(0, .035, nb)[Q]
    righe = [(top + .02 + 0 * bh, -.07, .05, 1), (top - a, -.17, .025, 0)] if LIEVE else [(top + .02 + 0 * bh, -.07, .05, 1), (top - a + .04, -.07, .08, 1), (top - a, -.17, .025, 0)]
    alto = Ht.max() > 4
    if alto: y = bh + Ht * .50; righe += [(y + .15, -.17, .025, 0), (y, .06, .12, 1), (y - .15, -.17, .025, 0)] if LIEVE else [(y + .17, -.17, .025, 0), (y + .12, .02, .10, 1), (y - .12, .02, .10, 1), (y - .17, -.17, .025, 0)]
    righe += [(bh + b, -.17, .025, 0), (bh - .22, .04, .11, 1)] if LIEVE else [(bh + b, -.17, .025, 0), (bh + b - .05, .03, .10, 1), (bh - .22, .04, .11, 1)]
    rows = []; cc = []; un = []; ao_ = []
    for y, op, ol, fa in righe: o = np.where(Tp, ol, op); rows.append(np.c_[X[:, 0] + N[:, 0] * o, y, X[:, 1] + N[:, 1] * o]); t = ss(0, 1, (y - bh) / np.maximum(Ht, .3)); c = misto(MURO[0], MURO[1], t); cl = misto(LESENA[0], LESENA[1], t); c = np.where((Tp | (fa == 1))[:, None], cl * (.72 if fa and not alto else .80) if False else cl, c); c = np.where((~Tp & (fa == 1))[:, None], cl * .62, c); cc.append(np.clip(c * tono[:, None], 0, 1)); un.append(np.c_[S / 2.4, y / 2.4])
    ok = ok_f(X) if ok_f else np.ones(n, bool); P, T = fascia(rows, True, ok); m = M(P, T, np.tile(np.c_[N[:, 0], np.zeros(n), N[:, 1]], (len(righe), 1)), np.concatenate(un)); m.c = np.concatenate(cc); m.orienta(); m.liscia(30); m.mat(INTONACO).vento(UVV).lucido(.34); G = [m]
    # ornamenti di ogni campata
    sc = e + .46 + (La - .46) / 2; Xc = f2(sc, R0); Nc = norm(f2(sc, N0)); oc = ok_f(Xc) if ok_f else np.ones(nb, bool); col = LED[k]
    for i in range(nb):
        if not oc[i]: continue
        Hb = top - bb[i]; g = r.random(); P, nn = Xc[i], Nc[i]; y0, y1 = bb[i] + .52, top - .44
        if alto and Hb > 4: # finestre su due ordini, in parte accese
            for j, (ya, yb) in enumerate(((bb[i] + .75, bb[i] + Hb * .5 - .45), (bb[i] + Hb * .5 + .40, top - .5))):
                for x in (-.72, 0, .72):
                    if abs(x) > (La - .9) / 2: continue
                    t = np.array([nn[1], -nn[0]]); Pq = P + t * x; acc = r.random() < .46; w = pannello(Pq, nn, .44, ya, yb, -.135, arco_=j == 0)
                    if acc: w.col(['#ffbe6a', '#ffbe6a', '#9fc0ff', '#ff8fdc'][r.integers(4)]).mat(PIENO).luce(.98).lucido(.8)
                    else: w.col('#1a1438').mat(PIENO).lucido(.95)
                    G.append(w)
            continue
        if Hb < 1.2: continue
        if g < .22: # nicchia ad arco con la luce calda
            G.append(pannello(P, nn, .62, y0, min(y1, y0 + 1.15), -.155, arco_=True).col('#ffb255').mat(PIENO).luce(.98).lucido(.8)); None if LIEVE else G.append(cornicetta(P, nn, .66, y0 - .02, min(y1, y0 + 1.15) + .03, -.15).col(LESENA[1]).mat(INTONACO).vento(UVV).lucido(.3))
        elif g < .50: # tagli di luce verticali
            t = np.array([nn[1], -nn[0]]); 
            for x in ((0,) if g < .36 else (-.42, .42)): G.append(neon(pannello(P + t * x, nn, .055, y0 + .05, y1 - .02, -.150), col[int(x > 0)]))
        elif g < .72: # losanga di bronzo in rilievo
            yc = (y0 + y1) / 2; o, t, d = _telaio(P, nn); z = min(.42, (y1 - y0) * .42); None if LIEVE else G.append(tubo(np.array([o + t * x + np.array([0, yc + y, 0]) - d * .14 for x, y in ((0, z), (z * .8, 0), (0, -z), (-z * .8, 0))]), .028, 5, chiuso=True).col('#c99a5a').mat(METALLO).vento(UVV).lucido(.5)); G.append(neon(pannello(P, nn, .13, yc - .065, yc + .065, -.145), col[1]))
        if r.random() < .34:
            for _ in range(r.integers(2, 5)): x = r.uniform(-.44, .44) * (La - .3); t = np.array([nn[1], -nn[0]]); x = edera(P + t * x, nn, h - .30 + .25 * r.random(), min(Hb * .75, r.uniform(.45, 1.5)), r); G.append(None if LIEVE else x)
    return unisci([x for x in G if x is not None])
def dentro_quadro(R): return (np.abs(R[:, 0]) < W.E - .05) & (np.abs(R[:, 1]) < W.E - .05)
def scale_libere(R, k, mar=.0):
    """niente frangia sotto le scale"""
    ok = np.ones(len(R), bool)
    for x, z, a, w, kk in SC:
        if kk == k: ok &= ~shapely.contains_xy(W.rettangolo((x, z), a, w + mar, .6, .6), R[:, 0], R[:, 1])
    return ok
def prato(P, k, sotto=None):
    """interno di un livello: triangoli regolari fra il bordo e i punti sparsi"""
    out = []
    for g in getattr(P, 'geoms', [P]):
        if g.area < 1: continue
        g = orient(g, 1); Rn = []; E = []; V = []; n0 = 0
        for c in [g.exterior] + list(g.interiors): R, s, l = giro(c.coords, .62, .014); N = normali2(R); q = R - N * .50; b = ~dentro_quadro(R); q[b] = R[b]; V.append(q); m = len(q); E += [(n0 + i, n0 + (i + 1) % m) for i in range(m)]; n0 += m
        V = np.concatenate(V); x0, z0, x1, z1 = g.bounds; st = 3.3; X, Z = np.meshgrid(np.arange(x0, x1, st), np.arange(z0, z1, st * .866)); X = X + (np.arange(len(Z)) % 2)[:, None] * st / 2 + rng.uniform(-.4, .4, X.shape); q = np.c_[X.ravel(), Z.ravel()]; gi = g.buffer(-1.7)
        if gi.is_empty: q = q[:0]
        else: q = q[shapely.contains_xy(gi, q[:, 0], q[:, 1])]
        if sotto is not None and len(q): q = q[~shapely.contains_xy(sotto.buffer(-4.5), q[:, 0], q[:, 1])]
        A = np.concatenate([V, q]); v, _, f, *_ = delaunay_2d_cdt([tuple(p) for p in A], E, [], 1, 1e-5); v = np.array([tuple(p) for p in v]); f = np.array([t for t in f if len(t) == 3], int)
        if sotto is not None: d = shapely.contains_xy(sotto.buffer(-1.0), v[:, 0], v[:, 1]); f = f[~d[f].all(1)]
        m = M(np.c_[v[:, 0], np.full(len(v), H[k]), v[:, 1]], f, np.tile([0, 1., 0], (len(v), 1))); q = m.p[m.t]; fl = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])[:, 1] < 0; m.t[fl] = m.t[fl][:, ::-1]; out.append(m.col(PRATO[k]).mat(ERBA))
    return unisci(out)
def sabbia():
    st = 1.35; a = np.arange(-W.E, W.E + st, st); X, Z = np.meshgrid(a, a, indexing='ij'); n = len(a); v = VUOTO.buffer(1.1); c = (X[:-1, :-1] + st / 2, Z[:-1, :-1] + st / 2); near = shapely.contains_xy(v.buffer(st * .7), *c); g = np.arange(n * n).reshape(n, n); A, B, C, D = g[:-1, :-1][near], g[1:, :-1][near], g[1:, 1:][near], g[:-1, 1:][near]; x, z = X.ravel(), Z.ravel(); h = letto(x, z); e = .3; nn = norm(np.c_[letto(x - e, z) - letto(x + e, z), np.full(len(x), 2 * e), letto(x, z - e) - letto(x, z + e)]); d = shapely.distance(RIVA, shapely.points(x, z)); den = shapely.contains_xy(L[1], x, z); h = np.where(den, np.minimum(1.62, h), h)
    m = M(np.c_[x, h, z], np.r_[np.c_[A, C, B], np.c_[A, D, C]], nn); m.c = misto('#8d7fc0', '#7466b4', ss(1.2, .2, h)); t = ss(.1, -1.5, h)[:, None]; m.c = m.c * (1 - t) + hx('#4d49a0') * t; m.mat(SABBIA); m.pulisci(); return m
def scala(w=3.2, dh=2.6, n=8, prof=5.0, k=2):
    """gradinata scura con il filo di luce sotto ogni pedata e due spallette chiare; bordo alto nell'origine, scende verso +z"""
    P = []; p = prof / n; a = dh / n; c0, c1 = LED[k]
    for i in range(n + 1):
        y = -a * i; f = p + (.55 if i == 0 else .16); s = cubo(w - .1, .62, f) if LIEVE else scatola(w - .1, .62, f, .035, 1); s.tr(0, y - .62 + (.022 if i == 0 else 0), i * p - p / 2 + (.10 if i else -.14)); s.col(misto('#3d3364', '#4d4178', .5 + .3 * math.sin(i * 2.1))); s.mat(INTONACO, 1.6).vento(UVV).lucido(.55); P.append(s)
        z1 = i * p - p / 2 + (.10 if i else -.14) + f / 2; b = cubo(w - .1, .05, .09).tr(0, y - .046 + (.022 if i == 0 else 0), z1 - .02); P.append(b.col(PIETRA[1]).mat(INTONACO).vento(UVV).lucido(.3)); P.append(neon(cubo(w - .34, .030, .02).tr(0, y - .088, z1 + .004), misto(c0, c1, i / n)))
    for sg in (-1, 1):
        pr = raccorda([(-.55, -.9), (-.55, .20), (.15, .24), (prof + .05, -dh + .30), (prof + .42, -dh + .24), (prof + .42, -dh - .4), (prof * .6, -dh - .4)], [0, .10, .25, .2, .12, 0, 0], 1 if LIEVE else 3); b = lastra(pr, .42, .07, liscio=50, seg=0 if LIEVE else 2); b.rot('y', -90); b.tr(sg * w / 2 + .21, 0, 0); b.col(PIETRA[0], PIETRA[1], (-dh, .2)); b.mat(INTONACO, 1.8).vento(UVV).lucido(.3); P.append(b)
        L = curva([(sg * (w / 2 - .012), .06, .05), (sg * (w / 2 - .012), .06, .20), (sg * (w / 2 - .012), -dh + .12, prof + .02), (sg * (w / 2 - .012), -dh + .10, prof + .34)], 5); t = tubo(L, .022, 3 if LIEVE else 4, not LIEVE); P.append(neon(t, None)); P[-1].c = misto(c0, c1, ss(0, prof, t.p[:, 2]))
    return unisci(P)
def tutto(lieve=False):
    global LIEVE, rng
    LIEVE = lieve; rng = np.random.default_rng(11); t0 = time.time(); P = []; segm = []
    # superfici sepolte dal livello sopra non servono
    for k in (1, 2, 3, 4, 5):
        LK = L[k].intersection(QUADRO); P.append(prato(LK, k, L[k + 1].intersection(QUADRO) if k < 5 else None)); GI = None
        for g in getattr(LK, 'geoms', [LK]):
            g = orient(g, 1)
            for c in [g.exterior] + list(g.interiors):
                R, s, l = giro(c.coords, .62, .014); N = normali2(R); dq = dentro_quadro(R); ok = dq & np.roll(dq, -1) & scale_libere(R, k, .5)
                corto = k == 1; P += orlo(R, N, s, H[k], k, ok, corto); base = lambda X: quota(X[:, 0], X[:, 1]); P.append(parete(R, H[k], base, dentro_quadro, k * 97 + len(P), k))
                R2, _, _ = giro(c.coords, .9, .035); N2 = normali2(R2); b = quota(*(R2 + N2 * .8).T); d2 = dentro_quadro(R2)
                for i in range(len(R2)):
                    j = (i + 1) % len(R2)
                    if d2[i] and d2[j]: segm.append((*R2[i], *R2[j], H[k], min(b[i], b[j])))
    P.append(sabbia())
    for x, z, a, w, k in SC: P.append(scala(w, k=k).rot('y', a).tr(x, H[k], z))
    m = unisci(P); print('terreno', len(m.t), 'triangoli', round(time.time() - t0, 1), 's'); return m, np.array(segm)
def lago():
    """specchio del lago: maglia fitta vicino a riva, larga al largo (serve solo a seguire la curva del mondo)"""
    P = []; T = []; idx = {}; v = VUOTO.buffer(.8)
    def pt(x, z):
        k = (round(x * 8), round(z * 8))
        if k not in idx: idx[k] = len(P); P.append((x, 0, z))
        return idx[k]
    def cella(x, z, s): a, b, c, d = pt(x, z), pt(x + s, z), pt(x + s, z + s), pt(x, z + s); T.extend([[a, c, b], [a, d, c]])
    for x in np.arange(-72, 72, 3.):
        for z in np.arange(-24, 72, 3.):
            if v.intersects(box(x, z, x + 3, z + 3)): cella(x, z, 3.)
    for x in np.arange(-216, 216, 12.):
        for z in np.arange(-24, 192, 12.):
            if x >= -72 and x < 72 and z < 72: continue
            if z >= 48: cella(x, z, 12.)
    P = np.array(P); m = M(P, T, np.tile([0, 1., 0], (len(P), 1))); m.col('#ffffff'); return m
def fiume():
    """superficie del fiume: conca, corso, rapida verso il lago. uv = (di traverso, lungo la corrente); colore r = schiuma"""
    P = curva([(-14.2, -41.5), (-14.5, -36), (-12.6, -28), (-13.6, -19), (-12.2, -11), (-9.6, -5.6), (-7.6, -1.2), (-6.4, 1.6)], 9); t = norm(np.gradient(P, axis=0)); n = np.c_[t[:, 1], -t[:, 0]]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; g = ss(-7.5, 1.0, P[:, 1]); w = 2.0 + 2.2 * g; U = np.linspace(-1, 1, 7); X = P[:, None] + n[:, None] * (U[None, :, None] * w[:, None, None]); y = np.minimum(W.ACQUA_FIUME, np.maximum(letto(X[..., 0].ravel(), X[..., 1].ravel()).reshape(X.shape[:2]) + .10, -1.)); y = W.ACQUA_FIUME * (1 - g[:, None]) + y * g[:, None]; y = np.where(P[:, 1:] < -7, W.ACQUA_FIUME, y); V = np.stack([X[..., 0], y, X[..., 1]], -1).reshape(-1, 3); k = 7; q = np.arange(len(P) * k).reshape(len(P), k); a, b, c, d = q[:-1, :-1].ravel(), q[1:, :-1].ravel(), q[1:, 1:].ravel(), q[:-1, 1:].ravel(); m = M(V, np.r_[np.c_[a, b, c], np.c_[a, c, d]], np.tile([0, 1., 0], (len(V), 1)), np.stack([U[None] * w[:, None], np.repeat(l[:, None], k, 1)], -1).reshape(-1, 2)); m.c[:] = 0; m.c[:, 0] = np.repeat(ss(.02, .35, g) * .8, k); q = m.p[m.t]
    if np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])[:, 1].sum() < 0: m.t = m.t[:, ::-1]
    a = np.linspace(0, 2 * math.pi, 37)[:-1]; r = [0, 1.6, 3.2, 4.95]; V = [(-14, W.ACQUA_FIUME + .004, -44.5)]; T = []
    for i, q in enumerate(r[1:]): V += [(-14 + q * math.sin(x), W.ACQUA_FIUME + .004, -44.5 + q * math.cos(x)) for x in a]
    n = len(a); T += [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)]
    for j in range(2): 
        for i in range(n): p0, p1 = 1 + j * n + i, 1 + j * n + (i + 1) % n; T += [[p0, p0 + n, p1 + n], [p0, p1 + n, p1]]
    V = np.array(V); c = M(V, T, np.tile([0, 1., 0], (len(V), 1)), np.c_[V[:, 0], V[:, 2]]); c.c[:] = 0; c.c[:, 0] = ss(5.2, 1.2, np.hypot(V[:, 0] + 14, V[:, 2] + 48.0)); return unisci([m, c])
def cascata(z0, y0, y1, w0, w1, n=22):
    """velo d'acqua che scavalca il bordo e cade; uv = (di traverso, lungo la caduta)"""
    h = y0 - y1; pr = [(-1.6, .05), (-.8, .05), (-.2, .02), (.25, -.10), (.52, -.40), (.66, -.90)] + [(.66 + .30 * ((i + 1) / 7), -.90 - (h - .90) * (i + 1) / 7) for i in range(7)]; pr = np.array(pr); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))]; U = np.linspace(-1, 1, n + 1); V = []; uv = []; c = []
    for (o, y), s in zip(pr, l): t = np.clip(-y / h, 0, 1); w = w0 + (w1 - w0) * t; b = .16 * np.sin(U * 5 + 1) * t + .08 * np.sin(U * 13) * t - .35 * U ** 2 * t; V.append(np.c_[-14 + U * w, np.full(n + 1, y0 + y), z0 + o + b]); uv.append(np.c_[U * w, np.full(n + 1, s)]); c.append(np.c_[np.full(n + 1, t), 1 - np.abs(U), np.full(n + 1, s / l[-1])])
    q = np.arange(len(pr) * (n + 1)).reshape(len(pr), n + 1); a, b_, c_, d = q[:-1, :-1].ravel(), q[1:, :-1].ravel(), q[1:, 1:].ravel(), q[:-1, 1:].ravel(); V = np.concatenate(V); m = M(V, np.r_[np.c_[a, b_, c_], np.c_[a, c_, d]], np.tile(norm(np.array([0, .35, 1.])), (len(V), 1)), np.concatenate(uv)); m.c = np.concatenate(c); return m
def affetta(m, lato=36., n=4):
    """taglia lungo le righe dei quadri: così la versione ricca di un quadro e quella leggera del vicino finiscono sulla stessa linea"""
    for ax in (0, 2):
        for i in range(1, n): m, _ = taglia(m, lambda p: p[:, ax] - (i - n / 2) * lato, 1)
    return m
def a_pezzi(P, livelli, nome='t', lato=36., n=4):
    """divide per quadri; tutti i quadri usano lo stesso reticolo, così i bordi combaciano esatti"""
    q = 1 / 1024.; D = []
    for m in livelli: c = m.p[m.t].mean(1); D.append([np.clip(np.floor((c[:, k] + lato * n / 2) / lato), 0, n - 1).astype(int) for k in (0, 2)])
    for a in range(n):
        for b in range(n):
            L = []
            for m, (i, j) in zip(livelli, D):
                s = (i == a) & (j == b)
                if s.sum() < 4: continue
                o = m.copia(); o.t = m.t[s]; L.append(o.pulisci())
            if len(L) == len(livelli): P.mesh(f'{nome}{a}{b}', *L, reticolo=((-lato * n / 2 + lato * (a + .5), 7., -lato * n / 2 + lato * (b + .5)), q)); print(f'{nome}{a}{b}', [len(o.t) for o in L])
    return P
def ombreggia(m): ao(m, 5., 40, False, passo=.25, mxs=4, su=.03); er = m.e[:, 0] == ERBA; pia = er & (m.n[:, 1] > .98); m.a[pia] = 1.; m.a[m.e[:, 2] > .9] = 1.; return m
if __name__ == '__main__':
    m, S = tutto(); m2, _ = tutto(True); t = time.time(); m, m2 = (ombreggia(affetta(x)) for x in (m, m2)); print('occlusione', round(time.time() - t, 1), 's'); P = Pacco(); a_pezzi(P, (m, m2))
    P.mesh('lago', lago()); P.mesh('fiume', fiume()); P.mesh('cascata1', cascata(-55.7, H[5], H[3] + .1, 1.9, 2.3)); P.mesh('cascata2', cascata(-52.6, H[3], W.ACQUA_FIUME, 2.5, 3.0))
    x = np.arange(560) * .25 - 70 + .125; X, Z = np.meshgrid(x, x); lv = livello(X, Z); hh = np.where(lv == 0, 0, 0.); v = lv == 0; hh[v] = letto(X[v], Z[v]); P.dati('livelli', lv.astype('u1')); P.dati('letto', np.round(hh * 1000).astype('i2')); P.dati('muri', S.astype('f4')); P.dati('scale', np.array(SC, 'f4')); print(P.scrivi(sys.argv[1]), round(time.time() - t, 1))
