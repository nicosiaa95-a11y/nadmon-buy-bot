# Nebula, la mascotte: versione 3D PROPOSTA a partire dalle illustrazioni ufficiali (in attesa di approvazione).
# Uso: python nebula.py ../data/nebula.bin
import numpy as np, math, sys
from forme import *
RET = ((0, .7, -.05), .85 / 32767)
_b = [('bacino', None, (0, .400, -.150)), ('busto', 'bacino', (0, .415, .000)), ('petto', 'busto', (0, .420, .130)), ('testa', 'petto', (0, .565, .235)), ('orS', 'testa', (.112, .812, .235)), ('orD', 'testa', (-.112, .812, .235)),
      ('brS', 'petto', (.078, .360, .150)), ('avS', 'brS', (.082, .215, .140)), ('maS', 'avS', (.084, .070, .148)), ('brD', 'petto', (-.078, .360, .150)), ('avD', 'brD', (-.082, .215, .140)), ('maD', 'avD', (-.084, .070, .148)),
      ('gaS', 'bacino', (.080, .345, -.140)), ('giS', 'gaS', (.094, .205, -.105)), ('piS', 'giS', (.094, .095, -.180)), ('gaD', 'bacino', (-.080, .345, -.140)), ('giD', 'gaD', (-.094, .205, -.105)), ('piD', 'giD', (-.094, .095, -.180)),
      ('co1', 'bacino', (0, .430, -.235)), ('co2', 'co1', (0, .440, -.335)), ('co3', 'co2', (0, .510, -.425)), ('co4', 'co3', (0, .625, -.460)), ('co5', 'co4', (0, .765, -.455)), ('sch', 'co5', (0, .930, -.455))]
NOMI = [b[0] for b in _b]; IX = {n: i for i, n in enumerate(NOMI)}; OSSA = np.array([b[2] for b in _b], 'f8'); PADRE = [IX[b[1]] if b[1] else -1 for b in _b]; J = lambda n: OSSA[IX[n]]
BIANCO, RIGA, NERO = '#e9e4fd', '#a3b3d6', '#0c0a16'
YN = .652 # quota del naso
def ax(p): q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return q
def spine(q, L, k=.03):
    d = None
    for a, b, r in L: e = dcap(q, a, b, r, .003); d = e if d is None else smin(d, e, k * .6)
    return d
GUANCE = [((.130, .728, .235), (.338, .790, .105), .080), ((.140, .655, .240), (.345, .648, .095), .084), ((.110, .598, .248), (.262, .535, .145), .062)]
CIUFFI = [((.012, .820, .285), (.060, 1.000, .190), .058), ((-.045, .815, .280), (-.085, .945, .175), .048), ((.066, .812, .250), (.140, .915, .145), .044)]
def d_cranio(p): d = smin(dell(p, (0, .705, .262), (.205, .158, .176)), dell(p, (0, .648, .285), (.205, .110, .166)), .10); return smin(d, dell(p, (0, .628, .418), (.062, .042, .048)), .07)
def d_testa(p): q = ax(p); d = smin(d_cranio(p), spine(q, GUANCE), .045); return smin(d, spine(p, CIUFFI), .030)
def d_collo(p): return dcap(p, (0, .445, .130), (0, .600, .230), .106, .092)
RUFF = []
for a, y, l in [(0, .505, 1.15), (0, .570, .8)] + [(s * g, y, l) for g, y, l in ((36, .525, 1.05), (72, .545, 1.), (108, .565, .95), (145, .585, .8), (18, .458, 1.05), (54, .470, .95), (18, .575, .75), (54, .590, .75)) for s in (1, -1)]:
    t = (y - .445) / .155; c = np.array([0, y, .130 + .100 * t]); g = math.radians(a); d = np.array([math.sin(g), 0, math.cos(g)]); r = .092; RUFF.append((c + d * r * .70 + [0, .020, 0], c + d * (r + .066 * l) + np.array([0, -.092 * l, 0]), .046 * l))
def d_corpo(p):
    q = ax(p); d = smin(dell(p, (0, .408, .120), (.114, .122, .132)), dell(p, (0, .412, -.010), (.100, .100, .160)), .08); d = smin(d, dell(p, (0, .408, -.150), (.114, .114, .124)), .08); d = smin(d, d_collo(p), .06); d = smin(d, spine(p, RUFF), .016)
    f = smin(dcap(q, J('brS'), J('avS'), .068, .053), dcap(q, J('avS'), J('maS'), .053, .050), .03); d = smin(d, f, .045)
    c = smin(dell(q, (.084, .328, -.128), (.062, .102, .098)), dcap(q, J('giS'), J('piS'), .058, .044), .05); c = smin(c, dcap(q, J('piS'), (.095, .045, -.165), .044, .046), .03); return smin(d, c, .04)
def d_zampe(p):
    q = ax(p); d = None
    for x, z, k in ((.085, .172, 1.), (.095, -.148, .95)):
        e = smin(dell(q, (x, .044, z), (.066 * k, .045, .080 * k)), dcap(q, (x, .10, z - .024), (x, .04, z - .016), .050 * k), .03)
        for dx in (-.037, 0, .037): e = smin(e, dell(q, (x + dx * k, .034, z + (.064 - abs(dx) * .35) * k), (.026, .031, .030)), .011)
        d = e if d is None else np.minimum(d, e)
    return smax(d, .003 - p[:, 1], .015)
CODA = curva([J('co1') + [0, 0, .03], J('co1'), J('co2'), J('co3'), J('co4'), (0, .700, -.462)], 6)
def d_coda(p):
    d = None; n = len(CODA)
    for i in range(0, n - 1, 2): j = min(i + 2, n - 1); r = lambda k: .040 + .026 * math.sin(min(k / n * 1.15, 1) * math.pi * .62); e = dcap(p, CODA[i], CODA[j], r(i), r(j)); d = e if d is None else smin(d, e, .02)
    return d
# fiamma: volume a S con lingue che si arricciano
FUOCO = curva([(0, .640, -.462), (0, .735, -.520), (0, .850, -.545), (0, .960, -.490), (0, 1.050, -.420), (0, 1.145, -.420), (0, 1.215, -.490), (0, 1.225, -.575), (0, 1.180, -.610)], 5)
LINGUE = [[(0, .690, -.490), (0, .745, -.590), (0, .840, -.640), (0, .930, -.620)], [(0, .690, -.440), (0, .770, -.400), (0, .860, -.400), (0, .945, -.440)], [(.030, .690, -.475), (.090, .770, -.490), (.105, .860, -.480), (.080, .940, -.470)], [(-.030, .690, -.475), (-.090, .765, -.500), (-.108, .850, -.520), (-.085, .930, -.540)],
          [(0, .880, -.550), (0, .960, -.600), (0, 1.050, -.600), (0, 1.120, -.560)], [(0, .950, -.480), (0, 1.010, -.370), (0, 1.100, -.330), (0, 1.190, -.350)], [(.02, .930, -.500), (.074, 1.010, -.480), (.080, 1.095, -.470), (.050, 1.170, -.480)], [(-.02, .950, -.490), (-.070, 1.035, -.460), (-.075, 1.120, -.440), (-.045, 1.195, -.460)], [(0, 1.110, -.420), (0, 1.190, -.390), (0, 1.270, -.410), (0, 1.320, -.470)]]
LR = [.044, .042, .040, .040, .040, .042, .036, .034, .036]; LINGUE = [curva(q, 4) for q in LINGUE]
def d_fuoco(p):
    d = None; n = len(FUOCO); R = np.interp(np.linspace(0, 1, n), [0, .12, .35, .65, .88, 1], [.050, .070, .066, .050, .024, .002]); S = np.array([1.2, 1, 1])
    for i in range(n - 1): e = dcap(p * S, FUOCO[i] * S, FUOCO[i + 1] * S, R[i], R[i + 1]); d = e if d is None else smin(d, e, .012)
    for C, r in zip(LINGUE, LR):
        m = len(C); r_ = r * np.interp(np.linspace(0, 1, m), [0, .3, 1], [1., .92, .03]); e = None
        for i in range(m - 1): g = dcap(p, C[i], C[i + 1], r_[i], r_[i + 1]); e = g if e is None else smin(e, g, .008)
        d = smin(d, e, .020)
    return d
def lega(m, W):
    A = np.zeros((len(m.p), len(NOMI)))
    for k, v in W.items(): A[:, IX[k]] += v
    o = np.argsort(-A, 1)[:, :4]; w = np.take_along_axis(A, o, 1); w = np.where(w < .02, 0, w); m.j = o.astype('u1'); m.w = w / np.maximum(w.sum(1, keepdims=True), 1e-9); return m
def pesi(m):
    p = m.p; q = ax(p); y, z = p[:, 1], p[:, 2]; sx = ss(-.02, .02, p[:, 0]); W = {}
    collo = ss(.50, .60, y) * (z > .02); an = ss(.33, .25, y) * ss(.03, .08, z); po = ss(.36, .27, y) * ss(-.03, -.07, z); tr = (1 - collo) * (1 - an) * (1 - po); a = ss(-.03, -.12, z); c = ss(.02, .10, z)
    W['testa'] = collo; W['bacino'] = tr * a; W['petto'] = tr * c; W['busto'] = tr * (1 - a - c)
    for s, w in (('S', sx), ('D', 1 - sx)):
        g = ss(.245, .185, y); h = ss(.100, .055, y); W['br' + s] = (1 - collo) * an * w * (1 - g); W['av' + s] = (1 - collo) * an * w * g * (1 - h); W['ma' + s] = (1 - collo) * an * w * g * h
        g = ss(.235, .175, y); h = ss(.120, .080, y); W['ga' + s] = po * w * (1 - g); W['gi' + s] = po * w * g * (1 - h); W['pi' + s] = po * w * g * h
    return lega(m, W)
def pesi_coda(m):
    P = np.array([J('co1'), J('co2'), J('co3'), J('co4'), J('co5'), J('sch'), (0, 1.12, -.46)]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; best = np.full(len(m.p), 1e9); t = np.zeros(len(m.p))
    for i in range(len(P) - 1): d = P[i + 1] - P[i]; k = np.clip((m.p - P[i]) @ d / (d @ d), 0, 1); e = np.linalg.norm(m.p - P[i] - k[:, None] * d, axis=1); t = np.where(e < best, i + k, t); best = np.minimum(best, e)
    n = ['co1', 'co2', 'co3', 'co4', 'co5', 'sch']; x = t - .5; W = {b: np.clip(1 - np.abs(x - i), 0, 1) + (x < 0) * (i == 0) * np.clip(-x, 0, 1) + (x > 5) * (i == 5) * np.clip(x - 5, 0, 1) for i, b in enumerate(n)}; W['bacino'] = ss(-.20, -.255, m.p[:, 2]) * 0 + ss(-.245, -.19, m.p[:, 2]) * 1.2; return lega(m, W)
def rid(m, n): return m.semplifica(min(1., n / max(len(m.t), 1)), .05, .30)
def su(f, a, z=(0, 0, 0)): return a
def sulla(f, P, C):
    """porta i punti sulla superficie f lungo il raggio che parte dal punto C più vicino (asse interno)"""
    o = []
    for p in np.asarray(P, 'f8'):
        c = C(p); d = p - c; d = d / np.linalg.norm(d); a, b = 0., .6
        for _ in range(26):
            s = (a + b) / 2
            if f((c + d * s)[None])[0] < 0: a = s
            else: b = s
        o.append(c + d * a)
    return np.array(o)
CW, CH, SB, ST = 512, 256, 320., 400. # carta delle strisce: corpo visto di lato (z, y), testa vista di fronte (|x|, y)
def carta_corpo(p): return np.c_[2 + (p[:, 2] + .575) * SB, 1 + p[:, 1] * SB] / [CW, CH] * 16
def carta_testa(p): return np.c_[322 + np.abs(p[:, 0]) * ST, 1 + (p[:, 1] - .46) * ST] / [CW, CH] * 16
def lungo(q, pts, R, n=6):
    """distanza da un tratto affusolato nel piano"""
    C = curva(np.c_[np.asarray(pts, 'f8'), np.zeros(len(pts))], n); t = np.linspace(0, 1, len(C)); r = np.interp(t, np.linspace(0, 1, len(R)), R); d = np.full(len(q), 1e9); q = np.c_[q, np.zeros(len(q))]
    for i in range(len(C) - 1): d = np.minimum(d, dcap(q, C[i], C[i + 1], r[i], r[i + 1]))
    return d
def poligono(q, V):
    d = np.full(len(q), 1e9); ins = np.zeros(len(q), bool); x, y = q[:, 0], q[:, 1]
    for i in range(len(V)):
        a, b = V[i], V[(i + 1) % len(V)]; e = b - a; t = np.clip(((x - a[0]) * e[0] + (y - a[1]) * e[1]) / (e @ e + 1e-12), 0, 1); d = np.minimum(d, np.hypot(x - a[0] - t * e[0], y - a[1] - t * e[1])); ins ^= ((a[1] > y) != (b[1] > y)) & (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
    return np.where(ins, -d, d)
def strisce(sp=.02):
    j, i = np.meshgrid(np.arange(CH) + .5, np.arange(CW) + .5, indexing='ij'); Q = np.c_[((i - 2) / SB - .575).ravel(), ((j - 1) / SB).ravel()]; D = np.full(len(Q), 1e9); g = lambda *a: np.minimum(D, lungo(Q, *a)); u = np.array([1, 0.])
    for z in (.075, -.010, -.095, -.180): D = g([(z + .012, .60), (z, .520), (z - .030, .455), (z - .070, .405)], [.016, .016, .011, .001])
    for y in (.318, .252, .186): D = g([(.060, y + .004), (.120, y - .004), (.180, y + .006), (.232, y + .022)], [.013, .0135, .010, .001])
    for z, y in ((-.075, .395), (-.060, .325), (-.062, .255)): D = g([(z - .200, y - .055), (z - .120, y - .008), (z - .050, y + .004), (z + .010, y - .010)], [.015, .0145, .010, .001])
    D = g([(-.250, .150), (-.190, .160), (-.120, .180)], [.013, .012, .001])
    T = [J('co2'), J('co3'), J('co4'), np.array([0, .735, -.462])]
    for a, b, w in ((T[0], T[1], .017), (T[1], T[2], .017), (T[2], T[3], .014)):
        d = norm(b - a)[1:]; c = (a + (b - a) * .42)[1:]; n = np.array([-d[1], d[0]]); f = lambda s: (c + n * s)[::-1]; D = np.minimum(D, lungo(Q, [f(-.095), f(-.03), f(.03), f(.095)], [w * 1.1, w, w * .85, w * .35]))
    H = np.c_[((i - 322) / ST).ravel(), ((j - 1) / ST + .46 - YN).ravel()]; E = np.full(len(H), 1e9)
    V = np.array([(0, .054), (.037, .112), (.043, .086), (.078, .128), (.118, .176), (.060, .152), (0, .099)]); V = np.r_[V, V[1:-1][::-1] * [-1, 1]]; E = np.minimum(E, poligono(H, V))
    for W in ([(.088, -.030), (.150, -.012), (.262, .006), (.236, -.012), (.262, -.026), (.170, -.036)], [(.090, -.050), (.150, -.046), (.240, -.046), (.216, -.060), (.236, -.078), (.160, -.070)]): E = np.minimum(E, poligono(H, np.array(W)))
    A = np.where(i.ravel() < 312, D, E).reshape(CH, CW); return np.round(np.clip(.5 - A / (2 * sp), 0, 1) * 255).astype('u1')
def pelo(m): m.col(BIANCO).mat(PELO); return m
def riga(q): q.col(RIGA)
def testa(n, k): m = pelo(rid(scolpisci(d_testa, (-.40, .48, .03), (.40, 1.03, .49), .0085), n)); m.e[:, 1] = ss(.30, .36, m.p[:, 2]); m.u = carta_testa(m.p); return m
def davanti(x, y, f): a, b = .6, .2; return next(iter([_bis(x, y, f, a, b)]))
def _bis(x, y, f, a, b):
    for _ in range(40):
        c = (a + b) / 2
        if f(np.array([[x, y, c]]))[0] < 0: b = c
        else: a = c
    return (a + b) / 2
def orecchia(k):
    """orecchia a guscio: contorno arrotondato, dentro nera con un ciuffo bianco"""
    W, H = .120, .272; n = (17, 9, 5)[k]; C = raccorda([(-W * .94, -.060), (-W, .040), (-.016, H + .034), (W, .040), (W * .94, -.060)], [0, .06, .046, .06, 0], 24); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; t = np.linspace(-1, 1, n); t = .5 + .5 * np.sign(t) * np.abs(t) ** 1.5; P = np.stack([np.interp(t * L[-1], L, C[:, i]) for i in range(2)], 1); P[:, 0] += .010 * np.sin(t * 2 * math.pi) * 0; base = np.array([0, -.06])
    pr = [[(1.0, .0), (.95, .015), (.87, .019), (.79, .012), (.70, -.010), (.40, -.026), (.0, -.030)], [(1., 0), (.85, .013), (.76, .0), (.0, -.02)], [(1., 0), (.80, .010), (.0, -.015)]][k]; re = [[(1., 0), (.95, -.018), (.78, -.038), (.42, -.052), (.0, -.056)], [(1., 0), (.80, -.028), (.0, -.044)], [(1., 0), (.6, -.03), (.0, -.044)]][k]; O = []
    for prof, dav in ((pr, 1), (re, 0)):
        V = np.array([[*(base + (P[i] - base) * s), z] for s, z in prof for i in range(n)]); V[:, 2] -= .40 * V[:, 0] ** 2 / W; g = np.arange(len(prof) * n).reshape(len(prof), n); a, b, c, d = g[:-1, :-1].ravel(), g[:-1, 1:].ravel(), g[1:, 1:].ravel(), g[1:, :-1].ravel(); T = np.r_[np.c_[a, b, c], np.c_[a, c, d]]; T = T if dav else T[:, ::-1]; O.append(M(V, T))
    m = unisci(O); q = m.p[m.t]; f = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
    if (f[:len(O[0].t), 2].sum()) < 0: m.t = m.t[:, ::-1]
    m.liscia(75); pelo(m); s = np.linalg.norm(m.p[:, :2] - base, axis=1)
    if k < 2: # interno nero
        PI = base + (P - base) * .775
        def dentro(p):
            x, y = p[:, 0], p[:, 1]; d = np.full(len(p), 1e9); ins = np.zeros(len(p), bool); V = np.r_[PI, base[None]]
            for i in range(len(V)):
                a, b = V[i], V[(i + 1) % len(V)]; e = b - a; t_ = np.clip(((x - a[0]) * e[0] + (y - a[1]) * e[1]) / (e @ e), 0, 1); d = np.minimum(d, np.hypot(x - a[0] - t_ * e[0], y - a[1] - t_ * e[1])); ins ^= ((a[1] > y) != (b[1] > y)) & (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
            return np.maximum(np.where(ins, -d, d), -(p[:, 2] + .40 * p[:, 0] ** 2 / W + .023))
        m = dipingi(m, dentro, lambda q: q.col(NERO).mat(STOFFA))
        if k == 0: m = unisci([m] + [pelo(tubo(curva([(x0, -.02, .004), (x0 * .6 + .012, y1 * .55, .020), (x1, y1, .010)], 2), [.027, .021, .001], 6, False, punta=True)) for x0, x1, y1 in ((-.080, -.022, .100), (-.060, .014, .062), (-.086, -.054, .140), (-.030, .040, .030))])
    R = rotm('z', -25) @ rotm('y', 24) @ rotm('x', -10); m.p = m.p @ R.T + J('orS'); m.n = m.n @ R.T; w = ss(.790, .860, m.p[:, 1]); lega(m, {'orS': w, 'testa': 1 - w}); o = m.specchio(); lega(o, {'orD': w, 'testa': 1 - w}); return unisci([m, o])
def corpo(n, k): m = pelo(rid(scolpisci(lambda p: d_corpo(p), (-.21, .05, -.31), (.21, .67, .37), .0090), n)); m = tieni(m, lambda p: .056 - p[:, 1]); m.u = carta_corpo(m.p); return pesi(m)
def zampe(n): m = pelo(rid(scolpisci(d_zampe, (-.18, -.005, -.26), (.18, .12, .29), .0075), n)); m = tieni(m, lambda p: p[:, 1] - .084); return pesi(m)
def coda(n, k): m = pelo(rid(scolpisci(d_coda, (-.09, .33, -.55), (.09, .79, -.16), .009), n)); m.u = carta_corpo(m.p); return pesi_coda(m)
def fuoco(n): m = rid(scolpisci(d_fuoco, (-.16, .57, -.70), (.16, 1.36, -.29), .0085), n); m.liscia(180); m.col('#8d6bff').mat(PIENO).luce(1.).lucido(1.); m.e[:, 1] = np.clip((m.p[:, 1] - .62) / .66, 0, 1); return pesi_coda(m)
def naso(k): z = _bis(0, YN, d_testa, .6, .2); m = sfera(1, (10, 7, 6)[k], an=(6, 5, 4)[k]); m.p[:, 0] *= 1 + .55 * m.p[:, 1]; m.sc(.0200, .0125, .012).tr(0, YN, z + .002).col('#0b66ea').mat(PIENO).lucido(.6); return lega(m, {'testa': np.ones(len(m.p))})
def nebula(k):
    H = testa((1700, 600, 220)[k], k); lega(H, {'testa': np.ones(len(H.p))}); L = [H, orecchia(k), corpo((2300, 760, 260)[k], k), zampe((700, 260, 100)[k]), coda((300, 130, 50)[k], k)]; tutto = unisci(L); ao(tutto, .4, 64, suolo=False, passo=.0005, mxs=4, su=.005, forza=.85, liscio=2); tutto.c *= (1 - .05 * ss(.62, .30, tutto.p[:, 1]))[:, None]
    return unisci([tutto, naso(k), fuoco((1700, 560, 180)[k])])
if __name__ == '__main__':
    import time; t0 = time.time(); P = Pacco(); P.dati('ossa', OSSA.astype('f4'), padre=PADRE, nomi=NOMI); L = [nebula(k) for k in range(3)]; print([len(m.t) for m in L]); P.mesh('nebula', *L, reticolo=RET, yn=YN); P.dati('strisce', strisce(), w=CW, h=CH); print(P.scrivi(sys.argv[1]), round(time.time() - t0, 1), 's')
