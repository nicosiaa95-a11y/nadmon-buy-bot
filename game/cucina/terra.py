# Il terreno del Rift: prati a terrazze con orlo d'erba, pareti a pilastri, spiaggia, letto del fiume, scale.
from forme import *
import pianta as W, shapely, sys, time
from shapely.geometry import Polygon, Point, box
from shapely.geometry.polygon import orient
import bpy
from mathutils.geometry import delaunay_2d_cdt
PRATO = {1: '#5ab982', 2: '#52b281', 3: '#4aa984', 4: '#459f8a', 5: '#5a93a4'}; H = W.H
ROC = ('#7362b8', '#9384d6', '#c6b8f4')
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
def giro(c, passo):
    """ricampiona un anello a passo costante, tenendo le curve"""
    c = np.asarray(c)[:, :2]; c = c[:-1] if np.allclose(c[0], c[-1]) else c; q = np.r_[c, c[:1]]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; n = max(8, int(round(l[-1] / passo))); s = np.arange(n) / n * l[-1]; return np.c_[np.interp(s, l, q[:, 0]), np.interp(s, l, q[:, 1])], s, l[-1]
def normali2(P): t = norm(np.roll(P, -1, 0) - np.roll(P, 1, 0)); return np.c_[t[:, 1], -t[:, 0]]
def fascia(righe, chiuso=True, taglia=None):
    """superficie fra righe di punti (tutte lunghe uguale)"""
    n = len(righe[0]); k = len(righe); P = np.concatenate(righe); T = []; q = np.arange(n if chiuso else n - 1); r = (q + 1) % n
    if taglia is not None: q = q[taglia[q]]; r = (q + 1) % n
    for i in range(k - 1): a, b = i * n, (i + 1) * n; T += [np.c_[a + q, b + q, b + r], np.c_[a + q, b + r, a + r]]
    return P, np.concatenate(T)
rng = np.random.default_rng(11)
def orlo(R, N, s, h, col, ok, corto=False):
    """bordo del prato che curva giù, con la frangia di fili"""
    n = len(R); g = lambda o, y: np.c_[R[:, 0] + N[:, 0] * o, np.full(n, h + y), R[:, 1] + N[:, 1] * o]; k = .55 if corto else 1.; w = .05 * np.sin(s * 2.1) + .04 * np.sin(s * 5.3 + 1); prof = [(-.50, 0, (0, 1)), (-.24, -.012, (.10, 1)), (-.03, -.07 * k, (.45, .9)), (.09, -.18 * k, (.85, .5)), (.10, -.30 * k, (1, .0)), (-.06, -.31 * k, (.2, -1))]; rows = [g(o + (w if i > 1 else 0), y) for i, (o, y, _) in enumerate(prof)]; P, T = fascia(rows, True, ok); nn = np.concatenate([norm(np.c_[N[:, 0] * a, np.full(n, b), N[:, 1] * a]) for _, _, (a, b) in prof]); v = np.concatenate([np.full(n, -o * 1. - y) for o, y, _ in prof]); m = M(P, T, nn, np.c_[np.tile(s, len(prof)) * .25, v * .25]); m.orienta(); m.mat(ERBA); m.vento(0); c = hx(col); m.c = np.concatenate([np.tile(np.clip(c * f, 0, 1), (n, 1)) for f in (1, 1, 1.05, .98, .74, .5)]); m.a = np.concatenate([np.full(n, a) for a in (1, 1, 1, .95, .8, .45)])
    # frangia: triangolini curvi appesi
    l = s[-1] + (s[1] - s[0]); k2 = int(l / (.20 if not corto else .24)); t = (np.arange(k2) + rng.random(k2) * .5) / k2 * l; i = np.floor(t / (s[1] - s[0])).astype(int) % n; f = t / (s[1] - s[0]) - np.floor(t / (s[1] - s[0])); j = (i + 1) % n; keep = ok[i]; i, j, f = i[keep], j[keep], f[keep][:, None]; b = R[i] * (1 - f) + R[j] * f; nb = norm(N[i] * (1 - f) + N[j] * f); tb = np.c_[-nb[:, 1], nb[:, 0]]; q = len(b); ln = (.17 + .24 * rng.random(q) ** 1.5) * (.6 if corto else 1); wd = .13 + .06 * rng.random(q); of = .115 + .03 * rng.random(q); inc = rng.normal(0, .05, q); y0 = h - .17 * k
    f3 = lambda xy, y: np.c_[xy[:, 0], y, xy[:, 1]]; p0 = f3(b + nb * of[:, None] - tb * wd[:, None], np.full(q, y0)); p1 = f3(b + nb * of[:, None] + tb * wd[:, None], np.full(q, y0)); p2 = f3(b + nb * (of + .035)[:, None] + tb * inc[:, None], y0 - ln); P = np.concatenate([p0, p1, p2]); a = np.arange(q); T = np.c_[a, a + q, a + 2 * q]; d = np.sum(np.cross(p1 - p0, p2 - p0) * f3(nb, np.zeros(q)), 1) < 0; T[d] = T[d][:, ::-1]; nn = norm(f3(nb, np.full(q, .55))); fr = M(P, T, np.tile(nn, (3, 1)), np.tile(np.c_[t[keep] * .25, np.zeros(q)], (3, 1))); fr.mat(ERBA); tone = 1 + rng.normal(0, .05, q)[:, None]; fr.c = np.clip(np.concatenate([np.tile(c, (q, 1)) * tone * .97, np.tile(c, (q, 1)) * tone * .97, np.clip(c * 1.16 + .03, 0, 1) * tone]), 0, 1); fr.u[:, 1] += np.r_[np.zeros(2 * q), ln] * .25
    return [m, fr]
def parete(R0, h, base, ok_f, seme):
    """massi affiancati a facce larghe: alcuni hanno un gradone più basso che sporge, gli spigoli sono tondi"""
    r = np.random.default_rng(seme); n0 = len(R0); q = np.r_[R0, R0[:1]]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; tot = l[-1]; w = []
    while sum(w) < tot: w.append(r.uniform(1.0, 2.7))
    w = np.array(w) * tot / sum(w); e = np.r_[0, np.cumsum(w)]; k = len(w); S = []; O = []; Q = []; off = r.uniform(-.10, .26, k); inc = r.normal(0, .09, k); tone = r.normal(0, 1, k); K5 = (-.07, .55, 1., 1., .55)
    for i in range(k):
        b = min(.34, w[i] * .24); S += [e[i], e[i] + b * .32, e[i] + b, e[i + 1] - b, e[i + 1] - b * .32]; O += [-.10, off[i] * .55 - .04, off[i] - inc[i] * .5, off[i] + inc[i] * .5, off[i] * .55 - .04]; Q += [i] * 5
    S = np.array(S); O = np.array(O); Q = np.array(Q); X = np.c_[np.interp(S, l, q[:, 0]), np.interp(S, l, q[:, 1])]; N = normali2(X); N = norm(N + .6 * (np.roll(N, 2, 0) + np.roll(N, -2, 0)) + .4 * (np.roll(N, 4, 0) + np.roll(N, -4, 0))); bh = base(X + N * .75); bh = np.minimum(bh, h - .3); n = len(X); alt = h - .22 - bh; A = alt.max(); fas = int(np.clip(round(A / 2.6), 1, 5)); rows = []; cc = []; un = []; V = [np.zeros(k)]; D = [np.zeros(k)]; acc = np.zeros(k)
    for f in range(fas): # in ogni fascia un eventuale gradone
        g = r.random(k) < .62; v = (f + r.uniform(.25, .78, k)) / fas; e2 = np.where(g, r.uniform(.10, .30, k), .02); V += [v - .035 / fas, v + .035 / fas]; D += [acc + .0, acc + e2]; acc = acc + e2 * .8
        if f < fas - 1: V.append(np.full(k, (f + 1) / fas) + r.uniform(-.06, .06, k) / fas); D.append(acc.copy())
    V.append(np.ones(k)); D.append(acc + .06); tz = np.where(np.arange(n) % 5 == 0, .35, 1.)
    for j, (v, d) in enumerate(zip(V, D)):
        vv = v[Q]; y = h - .22 - alt * vv - (.14 if j == len(V) - 1 else 0); o = O * (.45 if j == 0 else 1) + d[Q] * tz * np.minimum(alt / 2.2, 1) - (.05 if j == 0 else 0); rows.append(np.c_[X[:, 0] + N[:, 0] * o, y, X[:, 1] + N[:, 1] * o]); t = 1 - vv; c = misto(ROC[0], ROC[1], ss(0, .5, t)); c = c * (1 - ss(.45, 1., t))[:, None] + hx(ROC[2]) * ss(.45, 1., t)[:, None]; c = c * (1 + .040 * tone[Q] + r.normal(0, .018, k)[Q])[:, None] * np.where(np.arange(n) % 5 == 0, .90, 1.)[:, None]; cc.append(c); un.append(np.c_[S / 2.8, y / 2.8])
    ok = ok_f(X) if ok_f else np.ones(n, bool); P, T = fascia(rows, True, ok); m = M(P, T, np.tile(np.c_[N[:, 0], np.zeros(n), N[:, 1]], (len(V), 1)), np.concatenate(un)); m.c = np.clip(np.concatenate(cc), 0, 1); m.orienta(); m.liscia(46); up = np.clip(m.n[:, 1], 0, 1)[:, None]; m.c = np.clip(m.c * (1 + .16 * up) + .03 * up, 0, 1); m.mat(ROCCIA); m.lucido(.08); return m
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
        for c in [g.exterior] + list(g.interiors): R, s, l = giro(c.coords, .62); N = normali2(R); q = R - N * .50; b = ~dentro_quadro(R); q[b] = R[b]; V.append(q); m = len(q); E += [(n0 + i, n0 + (i + 1) % m) for i in range(m)]; n0 += m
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
    m = M(np.c_[x, h, z], np.r_[np.c_[A, C, B], np.c_[A, D, C]], nn); m.c = misto('#efdcd0', '#d9c3d6', ss(1.2, .2, h)); t = ss(.1, -1.5, h)[:, None]; m.c = m.c * (1 - t) + hx('#8f8fc4') * t; m.mat(SABBIA); m.pulisci(); return m
def scala(w=3.2, dh=2.6, n=8, prof=5.0):
    """gradinata: bordo alto nell'origine, scende verso +z"""
    P = []; p = prof / n; a = dh / n
    for i in range(n + 1): y = -a * i; s = scatola(w - .1, .62, p + (.55 if i == 0 else .16), .07, 2); s.tr(0, y - .62 + (.022 if i == 0 else 0), i * p - p / 2 + (.10 if i else -.14)); s.col(misto('#cdbfea', '#e9e0f8', .5 + .3 * math.sin(i * 2.1))); s.mat(INTONACO, 1.6); P.append(s)
    for sg in (-1, 1):
        pr = raccorda([(-.55, -.9), (-.55, .20), (.15, .24), (prof + .05, -dh + .30), (prof + .42, -dh + .24), (prof + .42, -dh - .4), (prof * .6, -dh - .4)], [0, .10, .25, .2, .12, 0, 0], 3); b = lastra(pr, .42, .07, liscio=50, seg=2); b.rot('y', -90); b.tr(sg * w / 2 + .21, 0, 0); b.col('#8f7fd0', '#b9a9ea', (-dh, .2)); b.mat(INTONACO, 1.8); P.append(b)
    return unisci(P)
def tutto():
    t0 = time.time(); P = []; segm = []
    # superfici sepolte dal livello sopra non servono
    for k in (1, 2, 3, 4, 5):
        LK = L[k].intersection(QUADRO); P.append(prato(LK, k, L[k + 1].intersection(QUADRO) if k < 5 else None)); GI = None
        for g in getattr(LK, 'geoms', [LK]):
            g = orient(g, 1)
            for c in [g.exterior] + list(g.interiors):
                R, s, l = giro(c.coords, .62); N = normali2(R); dq = dentro_quadro(R); ok = dq & np.roll(dq, -1) & scale_libere(R, k, .5)
                corto = k == 1; P += orlo(R, N, s, H[k], PRATO[k], ok, corto); base = lambda X: quota(X[:, 0], X[:, 1]); P.append(parete(R, H[k], base, dentro_quadro, k * 97 + len(P)))
                R2, _, _ = giro(c.coords, .9); N2 = normali2(R2); b = quota(*(R2 + N2 * .8).T); d2 = dentro_quadro(R2)
                for i in range(len(R2)):
                    j = (i + 1) % len(R2)
                    if d2[i] and d2[j]: segm.append((*R2[i], *R2[j], H[k], min(b[i], b[j])))
    P.append(sabbia())
    for x, z, a, w, k in SC: P.append(scala(w).rot('y', a).tr(x, H[k], z))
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
def a_pezzi(P, m, nome='t', lato=36., n=4):
    """divide per quadri; tutti i quadri usano lo stesso reticolo, così i bordi combaciano esatti"""
    c = m.p[m.t].mean(1); i = np.clip(np.floor((c[:, 0] + lato * n / 2) / lato), 0, n - 1).astype(int); j = np.clip(np.floor((c[:, 2] + lato * n / 2) / lato), 0, n - 1).astype(int); q = 1 / 1024.
    for a in range(n):
        for b in range(n):
            s = (i == a) & (j == b)
            if s.sum() < 4: continue
            o = m.copia(); o.t = m.t[s]; o.pulisci(); P.mesh(f'{nome}{a}{b}', o, reticolo=((-lato * n / 2 + lato * (a + .5), 7., -lato * n / 2 + lato * (b + .5)), q))
    return P
if __name__ == '__main__':
    m, S = tutto(); t = time.time(); ao(m, 5., 40, False, passo=.25, mxs=4, su=.03); er = m.e[:, 0] == ERBA; pia = er & (m.n[:, 1] > .98); m.a[pia] = 1.; print('occlusione', round(time.time() - t, 1), 's'); P = Pacco(); a_pezzi(P, m)
    P.mesh('lago', lago()); P.mesh('fiume', fiume()); P.mesh('cascata1', cascata(-55.7, H[5], H[3] + .1, 1.9, 2.3)); P.mesh('cascata2', cascata(-52.6, H[3], W.ACQUA_FIUME, 2.5, 3.0))
    x = np.arange(560) * .25 - 70 + .125; X, Z = np.meshgrid(x, x); lv = livello(X, Z); hh = np.where(lv == 0, 0, 0.); v = lv == 0; hh[v] = letto(X[v], Z[v]); P.dati('livelli', lv.astype('u1')); P.dati('letto', np.round(hh * 1000).astype('i2')); P.dati('muri', S.astype('f4')); P.dati('scale', np.array(SC, 'f4')); print(P.scrivi(sys.argv[1]), round(time.time() - t, 1))
