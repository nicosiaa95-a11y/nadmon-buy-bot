# I gatti del Rift: corpo, orecchie, code, mantelli e vestiti. Uso: python gatti.py ../data/gatti.txt [pezzi]
# Tutti i pezzi stanno sullo stesso reticolo, così il gioco li fonde in una sola mesh per personaggio.
# Tinte: 1 pelo oppure primo colore, 2 macchie oppure secondo colore, 3 luce, 4 interno orecchie e polpastrelli, 5 naso.
import numpy as np, math, sys
from forme import *
import forme as Fo
RET = ((0, .8, 0), 1.05 / 32767)
def spec(p): return (-p[0], p[1], p[2])
_b = [('bacino', None, (0, .350, 0)), ('busto', 'bacino', (0, .450, 0)), ('petto', 'busto', (0, .565, 0)), ('testa', 'petto', (0, .690, 0)), ('orS', 'testa', (.200, 1.165, -.015)), ('orD', 'testa', (-.200, 1.165, -.015)),
      ('brS', 'petto', (.130, .600, 0)), ('avS', 'brS', (.236, .482, .010)), ('maS', 'avS', (.322, .382, .018)), ('brD', 'petto', (-.130, .600, 0)), ('avD', 'brD', (-.236, .482, .010)), ('maD', 'avD', (-.322, .382, .018)),
      ('gaS', 'bacino', (.084, .330, 0)), ('giS', 'gaS', (.094, .205, .004)), ('piS', 'giS', (.102, .085, -.010)), ('gaD', 'bacino', (-.084, .330, 0)), ('giD', 'gaD', (-.094, .205, .004)), ('piD', 'giD', (-.102, .085, -.010))]
CODA = np.array([(0, .345, -.120), (0, .335, -.255), (0, .385, -.385), (0, .505, -.450), (0, .650, -.440), (0, .770, -.375)], 'f8')
_b += [(f'co{i + 1}', 'bacino' if i == 0 else f'co{i}', tuple(CODA[i])) for i in range(5)] + [('sch', 'petto', (0, .575, -.120))]
NOMI = [b[0] for b in _b]; IX = {n: i for i, n in enumerate(NOMI)}; OSSA = np.array([b[2] for b in _b], 'f8'); PADRE = [IX[b[1]] if b[1] else -1 for b in _b]
def ax(p): q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return q
# ---- forme del corpo (distanze) -------------------------------------------------------------------------------------------
def d_testa(p):
    q = ax(p); d = smin(dell(p, (0, .985, -.008), (.326, .268, .296)), dell(p, (0, .884, .010), (.350, .198, .292)), .16); d = smin(d, dell(p, (0, .846, .252), (.092, .054, .070)), .085)
    d = smin(d, dcap(q, (.275, .866, -.010), (.402, .836, -.045), .066, .010), .07); return smin(d, dcap(q, (.255, .800, -.005), (.352, .748, -.030), .056, .009), .055)
def d_busto(p): d = smin(dell(p, (0, .392, -.006), (.176, .140, .156)), dell(p, (0, .530, .000), (.150, .150, .128)), .11); return smin(d, dcap(p, (0, .60, 0), (0, .73, 0), .086), .06)
G0, G1, G2 = OSSA[IX['gaS']], OSSA[IX['giS']], OSSA[IX['piS']]; B0, B1, B2 = OSSA[IX['brS']], OSSA[IX['avS']], OSSA[IX['maS']]
def d_gambe(p, r=0): q = ax(p); return np.minimum(dcap(q, G0, G1, .082 + r, .069 + r), dcap(q, G1, G2 + [0, .0, 0], .069 + r, .062 + r))
def d_braccia(p, r=0): q = ax(p); return np.minimum(dcap(q, B0, B1, .062 + r, .056 + r), dcap(q, B1, B2, .056 + r, .050 + r))
AB = norm(B2 - B1); PALMO = norm(np.array([-.76, -.65, 0.])); PALMO = norm(PALMO - AB * (PALMO @ AB)); LARGO = np.cross(AB, PALMO); LARGO = LARGO * np.sign(LARGO[2])
def loc_mano(q): r = q - B2; return np.c_[r @ AB, r @ PALMO, r @ LARGO]
def d_mano(p, r=0):
    l = loc_mano(ax(p)); d = smin(dcap(l, (-.05, 0, 0), (.02, 0, 0), .047 + r, .050 + r), dell(l, (.052, 0, 0), (.064 + r, .050 + r, .060 + r)), .03)
    for b in (-.034, .0, .034): d = smin(d, dell(l, (.092 - abs(b) * .25, .004, b), (.034 + r, .033 + r, .025 + r)), .018)
    return smin(d, dell(l, (.040, .012, .056), (.034 + r, .027 + r, .026 + r)), .020)
def d_piede(p, r=0):
    q = ax(p); d = smin(dell(q, (.104, .052, .030), (.072 + r, .058 + r, .108 + r)), dcap(q, (.102, .12, -.008), (.102, .06, -.008), .070 + r), .05)
    for x in (-.036, 0, .036): d = smin(d, dell(q, (.104 + x, .036, .116 - abs(x) * .4), (.027 + r, .032 + r, .036 + r)), .018)
    return smax(d, .004 - p[:, 1], .02)
# ---- ossa: chi muove cosa -----------------------------------------------------------------------------------------------------
def lega(m, W):
    """W: {osso: peso}; tiene i quattro più forti"""
    A = np.zeros((len(m.p), len(NOMI)))
    for k, v in W.items(): A[:, IX[k] if isinstance(k, str) else k] += v
    o = np.argsort(-A, 1)[:, :4]; w = np.take_along_axis(A, o, 1); w = np.where(w < .02, 0, w); m.j = o.astype('u1'); m.w = w / np.maximum(w.sum(1, keepdims=True), 1e-9); return m
def rigido(m, osso): m.j = np.tile(np.array([[IX[osso], 0, 0, 0]], 'u1'), (len(m.p), 1)); m.w = np.tile([1., 0, 0, 0], (len(m.p), 1)); return m
def pesi(m, parti='bgm', morb=1.):
    """busto (b), gambe (g), braccia e mani (m) insieme, con passaggi morbidi alle giunture"""
    p = m.p; q = ax(p); y = p[:, 1]; W = {}; dt = d_busto(p); sx = ss(-.03, .03, p[:, 0]); br = ss(-.040 * morb, .030, dt - d_braccia(p)) * ss(-.10, .0, (q - B0) @ norm(B1 - B0)) if 'm' in parti else np.zeros(len(p)); ga = ss(.375, .275, y) if 'g' in parti else np.zeros(len(p)); ga = ga * (1 - br); tr = 1 - br - ga
    a = 1 - ss(.35, .47, y); c = ss(.47, .60, y); W['bacino'] = tr * a; W['petto'] = tr * c; W['busto'] = tr * (1 - a - c)
    s1 = ss(-.045, .045, (q - B1) @ norm(norm(B1 - B0) + AB)); s2 = ss(-.030, .025, (q - B2) @ AB); g1 = ss(.245, .165, y); g2 = ss(.115, .070, y)
    for L, w in (('S', sx), ('D', 1 - sx)): W['br' + L] = br * w * (1 - s1); W['av' + L] = br * w * s1 * (1 - s2); W['ma' + L] = br * w * s1 * s2; W['ga' + L] = ga * w * (1 - g1); W['gi' + L] = ga * w * g1 * (1 - g2); W['pi' + L] = ga * w * g1 * g2
    return lega(m, W)
def pesi_coda(m, t):
    x = np.clip(t, 0, 1) * 5 - .5; W = {}
    for i in range(5): W[f'co{i + 1}'] = np.clip(1 - np.abs(x - i), 0, 1) + (x < 0) * (i == 0) * np.clip(-x, 0, 1) + (x > 4) * (i == 4) * np.clip(x - 4, 0, 1)
    W['bacino'] = ss(.10, 0, t) * .8; return lega(m, W)
# ---- mantelli: carta delle macchie ------------------------------------------------------------------------------------------------
NM = 256; HC = np.array([0, .93, -.01]); AX = norm(np.array([0, .85, .527])); AY = np.cross(AX, [1., 0, 0]); RD = 100.; CD = 104.; COL = dict(brac=216, gamb=223, coda=230, orS=237, orD=244)
def carta_testa(p): d = norm(p - HC); th = np.arccos(np.clip(d @ AX, -1, 1)); X, Y = d[:, 0], d @ AY; r = np.hypot(X, Y) + 1e-9; return np.c_[CD + X / r * th / math.pi * RD, CD + Y / r * th / math.pi * RD] / NM
def carta_fascia(nome, t): return np.c_[np.full(len(t), COL[nome] + 3.), 4 + np.clip(t, 0, 1) * 200] / NM
def carta_busto(p): return np.c_[6 + np.abs(np.arctan2(p[:, 0], p[:, 2])) / math.pi * 120, 216 + np.clip((p[:, 1] - .22) / .5, 0, 1) * 34] / NM
def tratto(P, pts, r0, r1, n=5):
    """tratto affusolato steso sulla testa lungo i punti dati"""
    C = curva(np.asarray(pts, 'f8'), n); D = norm(C - HC); lo = np.zeros(len(D)); hi = np.full(len(D), .6)
    for _ in range(24): mi = (lo + hi) / 2; g = d_testa(HC + D * mi[:, None]) < 0; lo = np.where(g, mi, lo); hi = np.where(g, hi, mi)
    C = HC + D * lo[:, None]; t = np.linspace(0, 1, len(C)); R_ = r0 + (r1 - r0) * t; d = np.full(len(P), 1e9)
    for i in range(len(C) - 1): d = np.minimum(d, dcap(P, C[i], C[i + 1], R_[i], R_[i + 1]))
    return d
def mantelli():
    """per ogni disegno: distanza con segno (metri, >0 = macchia) sulla testa e lungo le fasce"""
    j, i = np.meshgrid(np.arange(NM), np.arange(NM), indexing='ij'); u = (i + .5 - CD) / RD; v = (j + .5 - CD) / RD; r = np.hypot(u, v); th = np.minimum(r, 1.) * math.pi; k = np.where(r > 1e-9, np.sin(th) / np.maximum(r, 1e-9), 0); D = (np.cos(th)[..., None] * AX + (k * u)[..., None] * np.array([1., 0, 0]) + (k * v)[..., None] * AY).reshape(-1, 3); D = norm(D); lo = np.zeros(len(D)); hi = np.full(len(D), .6)
    for _ in range(22): mi = (lo + hi) / 2; g = d_testa(HC + D * mi[:, None]) < 0; lo = np.where(g, mi, lo); hi = np.where(g, hi, mi)
    P = HC + D * lo[:, None]; Q = ax(P); R = []; dentro = (r.ravel() < 1.06)
    t = np.clip((np.arange(NM) + .5 - 4) / 200, 0, 1); an = np.clip((np.arange(NM) + .5 - 6) / 120, 0, 1) * math.pi; yb = .22 + np.clip((np.arange(NM) + .5 - 216) / 34, 0, 1) * .5
    def fai(testa, brac, gamb, coda, orS, orD, busto, sp=.03):
        A = np.zeros((NM, NM)) - 1; q = testa.reshape(NM, NM); A[:212, :212] = q[:212, :212]
        for n, f in (('brac', brac), ('gamb', gamb), ('coda', coda), ('orS', orS), ('orD', orD)): A[:212, COL[n]:COL[n] + 7] = np.broadcast_to(f, NM)[:212, None]
        B = busto(an[None, :], yb[:, None]) * np.ones((NM, NM)); A[212:, :140] = B[212:, :140]; return np.round(np.clip(.5 + A / (2 * sp), 0, 1) * 255).astype('u1')
    an_ = lambda c, w: w - np.abs(t - c); mx = lambda *a: np.maximum.reduce(a); K = lambda v: np.full(NM, v); sc = .55
    # 0 tigrato
    T = -tratto(P, [(0, 1.055, .32), (0, 1.17, .25), (0, 1.27, .06)], .006, .024)
    for x0, x1 in ((.070, .088), (.135, .172)): T = np.maximum(T, -tratto(Q, [(x0, 1.078 - x0 * .15, .30), (x0 * 1.10, 1.165 - x0 * .2, .22), (x1, 1.245 - x1 * .40, .05)], .004, .020))
    T = np.maximum(T, -tratto(Q, [(.250, .935, .22), (.320, .950, .10), (.36, .955, -.04)], .003, .020)); T = np.maximum(T, -tratto(Q, [(.232, .866, .24), (.310, .868, .12), (.36, .870, -.02)], .003, .018))
    for y0, w in ((1.16, .020), (1.05, .021), (.94, .020)): T = np.maximum(T, np.where(P[:, 2] < -.04, w * ss(-.04, -.16, P[:, 2]) - np.abs(P[:, 1] - y0 + .18 * Q[:, 0]) + .0, -1))
    R.append(fai(T, mx(an_(.30, .055), an_(.56, .055), an_(.80, .05)) * .3, mx(an_(.30, .07), an_(.62, .07)) * .3, mx(an_(.20, .05), an_(.40, .05), an_(.60, .05), t - .83) * sc, (t - .72) * .25, (t - .72) * .25, lambda a, y: np.where(a > 1.1, .018 - np.abs(((y - .27) % .105) - .052), -.1)))
    # 1 calzini: muso, petto, zampe e punta della coda
    C = -smin(dell(Q, (0, .835, .235), (.150, .098, .170)), dcap(P, (0, .87, .33), (0, 1.075, .285), .050, .012), .05); C = np.maximum(C, -dell(P, (0, .72, .16), (.25, .12, .2)))
    R.append(fai(C, (t - .66) * .3, (t - .50) * .25, (t - .80) * sc, K(-1), K(-1), lambda a, y: (.95 - a) * .13))
    # 2 siamese: sfumato
    S = .085 - dell(P, (0, .885, .30), (.165, .155, .20)) * .75; R.append(fai(S - .045, (t - .62) * .16, (t - .52) * .14, (t - .30) * .16, (t + .1) * .2, (t + .1) * .2, lambda a, y: np.full_like(a + y, -1.), sp=.06))
    # 3 pezzato
    Z = lambda c, r_, s=0: -dell(P + .010 * np.sin(P[:, [1, 2, 0]] * 41 + s), c, r_); O = np.maximum.reduce([Z((.185, 1.035, .20), (.155, .150, .22)), Z((-.17, 1.17, -.10), (.19, .15, .19), 2), Z((.10, .93, -.30), (.17, .13, .12), 4), Z((-.33, .84, .06), (.10, .09, .12), 1)])
    R.append(fai(O, mx(an_(.42, .16)) * .3, mx(an_(.35, .2)) * .3, mx(an_(.22, .12), an_(.72, .16)) * sc, K(1), K(-1), lambda a, y: .10 - np.hypot(a - 2.2, (y - .47) * 6) * .10))
    # 4 mascherina: cappuccio scuro, muso chiaro
    yb_ = .905 + .150 * np.exp(-(P[:, 0] / .040) ** 2) - .26 * ss(.17, .33, Q[:, 0]); H = np.where(P[:, 2] > -.02, P[:, 1] - yb_, np.maximum(P[:, 1] - yb_, (.02 - P[:, 2]) * .8 - .03)); R.append(fai(H * .8, (.62 - t) * .3, (.45 - t) * .3, (.80 - t) * sc, K(1), K(1), lambda a, y: (a - 1.0) * .13))
    return np.stack(R)
# ---- pezzi ---------------------------------------------------------------------------------------------------------------------
def pelo(m, y0=None, y1=None): m.col('#808080'); m.tinta(1); m.mat(PELO); return m
def rid(m, n): return m.semplifica(min(1., n / max(len(m.t), 1)), .05, .30)
def scol(f, lo, hi, vx): return scolpisci(f, lo, hi, vx)
_corpo = {}
def corpo():
    if not _corpo:
        L = [scol(lambda p: d_testa(p), (-.45, .58, -.38), (.45, 1.30, .38), .02), scol(lambda p: np.minimum(np.minimum(d_busto(p), d_gambe(p)), np.minimum(d_braccia(p), np.minimum(d_mano(p), d_piede(p)))), (-.50, 0, -.22), (.50, .78, .22), .02)]
        a = unisci([rid(m, 1500) for m in L]); b = rid(L[1], 1500); t = rid(L[0], 900); _corpo['tutto'] = (a.p, a.t); _corpo['busto'] = (b.p, b.t); _corpo['testa'] = (t.p, t.t)
    return _corpo
def ombre(m, extra='tutto', dist=.45, forza=.85, su=.006, liscio=1, n=64): return ao(m, dist, n, suolo=False, passo=.0006, mxs=4, su=su, extra=corpo()[extra] if extra else None, forza=forza, liscio=liscio)
def testa(n):
    m = rid(scol(d_testa, (-.45, .60, -.36), (.45, 1.29, .38), .0115), n); pelo(m); p = m.p; k = .50 + .035 * ss(.30, .08, np.linalg.norm(p - [0, .80, .30], axis=1)) - .035 * ss(1.05, 1.24, p[:, 1]); m.c = np.repeat(k[:, None], 3, 1); m.u = carta_testa(p) * 16; m.e[:, 1] = ss(-.02, .06, p[:, 2]); ombre(m, 'busto'); return rigido(m, 'testa')
def davanti(x, y, f=d_testa, z0=.6, z1=.0):
    a, b = z0, z1
    for _ in range(40):
        c = (a + b) / 2
        if f(np.array([[x, y, c]]))[0] < 0: b = c
        else: a = c
    return (a + b) / 2
def naso(k=0):
    y = .893; z = davanti(0, y); m = sfera(1, (12, 8, 6)[k], an=(7, 5, 4)[k]); m.p[:, 0] *= 1 + .38 * m.p[:, 1]; m.sc(.0255, .0175, .015).tr(0, y, z + .002).tinta(5).col('#808080').mat(PIENO).lucido(.55); return rigido(m, 'testa')
def baffi():
    P = []
    for s in (1, -1):
        for y, dy, l in ((.874, .020, .165), (.853, -.018, .150)):
            x = .150; z = davanti(x, y); P.append(tubo(curva([(s * x, y, z - .004), (s * (x + l * .5), y + dy * .7, z - .035), (s * (x + l), y + dy * .4, z - .105)], 3), [.0022, .0018, .0005], 3, False).col('#fbf8ff').mat(PIENO))
    return rigido(unisci(P).luce(.10), 'testa')
def orecchia(tipo=0, lato=1, k=0):
    """orecchia a guscio: contorno arrotondato, conca rosa davanti"""
    W, H, r = [(.126, .262, .070), (.128, .205, .200), (.118, .292, .052), (.126, .262, .070)][tipo]; E = OSSA[IX['orS']]; piega = tipo == 3 and lato < 0; n = (15, 9, 6)[k]; pun = H + [.045, .075, .040, .045][tipo]
    C = raccorda([(-W, -.060), (-W * 1.02, .035), (-.012, pun), (W, .035), (W * .96, -.060)], [0, .05, r, .05, 0], 20); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; t = np.linspace(-1, 1, n); t = .5 + .5 * np.sign(t) * np.abs(t) ** (1.45 if tipo != 1 else 1.1); P = np.stack([np.interp(t * L[-1], L, C[:, i]) for i in range(2)], 1); base = np.array([0, -.065])
    dav = [[(1., 0), (.95, .016), (.87, .019), (.79, .010), (.70, -.008), (.36, -.022), (0, -.026)], [(1., 0), (.88, .018), (.78, .006), (0, -.024)], [(1., 0), (.80, .012), (0, -.018)]][k]; die = [[(1., 0), (.95, -.018), (.78, -.036), (.42, -.050), (0, -.054)], [(1., 0), (.80, -.034), (0, -.052)], [(1., 0), (.70, -.034), (0, -.050)]][k]; O = []
    if piega and k == 0: dav = dav[:4] + [(.70, -.008), (.55, -.016), (.40, -.021), (.2, -.024), (0, -.026)]; die = [(1., 0), (.95, -.018), (.82, -.032), (.66, -.042), (.50, -.048), (.3, -.052), (0, -.054)]
    for prof, ver in ((dav, 1), (die, 0)):
        V = np.array([[*(base + (P[i] - base) * s), z] for s, z in prof for i in range(n)]); V[:, 2] -= .42 * V[:, 0] ** 2 / W; g = np.arange(len(prof) * n).reshape(len(prof), n); a, b, c, d = g[:-1, :-1].ravel(), g[:-1, 1:].ravel(), g[1:, 1:].ravel(), g[1:, :-1].ravel(); T = np.r_[np.c_[a, b, c], np.c_[a, c, d]]; m = M(V, T if ver else T[:, ::-1], np.tile([0, 0, 1.], (len(V), 1))); f = np.cross(V[m.t[:, 1]] - V[m.t[:, 0]], V[m.t[:, 2]] - V[m.t[:, 0]])[:, 2].sum(); m.t = m.t[:, ::-1] if (f < 0) == bool(ver) else m.t; O.append(m)
    m = unisci(O); m.liscia(80); pelo(m); m.u = carta_fascia('orS' if lato > 0 else 'orD', np.clip(m.p[:, 1] / H, 0, 1)) * 16
    def dentro(q): q.tinta(4); q.col('#808080'); q.mat(PELO); q.u[:] = 0; q.c = np.repeat((.45 + .10 * np.clip(q.p[:, 1] / H, 0, 1))[:, None], 3, 1)
    if k < 2:
        PI = base + (P - base) * .765; V = np.r_[PI, base[None]]
        def conca(p):
            x, y = p[:, 0], p[:, 1]; d = np.full(len(p), 1e9); ins = np.zeros(len(p), bool)
            for i in range(len(V)):
                a, b = V[i], V[(i + 1) % len(V)]; e = b - a; q = np.clip(((x - a[0]) * e[0] + (y - a[1]) * e[1]) / (e @ e + 1e-12), 0, 1); d = np.minimum(d, np.hypot(x - a[0] - q * e[0], y - a[1] - q * e[1])); ins ^= ((a[1] > y) != (b[1] > y)) & (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
            return np.maximum(np.where(ins, -d, d), -(p[:, 2] + .42 * p[:, 0] ** 2 / W + .030))
        m = dipingi(m, conca, dentro)
    if tipo == 2 and k < 2: # ciuffetti da lince
        P_ = [tubo(curva([(x - .008, H - .030, -.004), (x * 1.6 - .008, H + .030, -.010), (x * 2.8 - .008, H + .085 - abs(x) * 1.2, -.022)], 2), [.017, .012, .001], 5, False, punta=True).col('#808080').tinta(2).mat(PELO) for x in ((-.010, 0, .010) if k == 0 else (0,))]
        if k == 0:
            for x in (-.034, .0, .034): P_.append(tubo(curva([(x * 1.4, -.01, .004), (x * 1.1, .055, .026), (x * .6, .115 - abs(x), .020)], 2), [.017, .014, .001], 5, False, punta=True).col('#8c8c8c').tinta(1).mat(PELO))
        P_ = unisci(P_); P_.u[:] = 0; m = unisci([m, P_])
    if piega:
        y0, l0 = .115, .060; A = math.radians(132)
        def pg(p): a = np.clip((p[:, 1] - y0) / l0, 0, 1) * A; R_ = l0 / A; z = p[:, 2]; k_ = p[:, 1] > y0; ex = np.maximum(p[:, 1] - y0 - l0, 0); q = p.copy(); q[:, 1] = np.where(k_, y0 + (R_ - z) * np.sin(a) + ex * np.cos(a), p[:, 1]); q[:, 2] = np.where(k_, R_ - (R_ - z) * np.cos(a) + ex * np.sin(a), z); return q
        m.deforma(pg, 1e-4)
    B_ = rotm('z', -21) @ rotm('y', 20) @ rotm('x', -8); m.p = m.p @ B_.T + E; m.n = m.n @ B_.T
    if lato < 0: m.p[:, 0] *= -1; m.n[:, 0] *= -1; m.t = m.t[:, ::-1]
    ombre(m, 'testa', .25, .9, liscio=1); w = ss(1.15, 1.235, m.p[:, 1]); return lega(m, {'orS' if lato > 0 else 'orD': w, 'testa': 1 - w})
def orecchie(tipo, k): return unisci([orecchia(tipo, 1, k), orecchia(tipo, -1, k)])
def ciuffo(k=0):
    P = []
    for x, z, dx, dz, h, r in ((-.030, .030, .135, .060, .080, .036), (.012, .000, .150, -.010, .100, .040), (.050, -.020, .120, -.075, .060, .032)):
        y = davanti_su(x, z) - .012; P.append(tubo(curva([(x, y, z), (x + dx * .10, y + h * .62, z + dz * .3), (x + dx * .48, y + h, z + dz * .75), (x + dx, y + h * .78, z + dz)], (4, 3, 2)[k]), [r, r * .94, r * .62, .002], (7, 5, 4)[k], False, punta=True, schiaccia=.72))
    m = pelo(unisci(P)); m.u = carta_testa(m.p) * 16; ombre(m, 'testa', .2, .7, liscio=0); return rigido(m, 'testa')
def davanti_su(x, z):
    a, b = .9, 1.5
    for _ in range(40):
        c = (a + b) / 2
        if d_testa(np.array([[x, c, z]]))[0] < 0: a = c
        else: b = c
    return (a + b) / 2
def infittisci(P, n, e=1.0):
    """ricampiona una curva con anelli più fitti verso la punta"""
    P = np.asarray(P); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = 1 - (1 - np.linspace(0, 1, n)) ** e; return np.stack([np.interp(t * L[-1], L, P[:, i]) for i in range(3)], 1), t
def coda(tipo, k):
    seg = (9, 7, 5)[k]; n = [(20, 12, 7), (20, 12, 7), (9, 7, 5), (30, 18, 10), (13, 8, 5)][tipo][k]; C = curva(CODA, 24); S = [(0, .345, -.12), (0, .340, -.24), (0, .400, -.350), (0, .505, -.405)] + [(0, .655 + .108 * (1 - .50 * q) * math.sin(-1.45 + q * 5.9), -.425 + .02 + .108 * (1 - .50 * q) * math.cos(-1.45 + q * 5.9)) for q in np.linspace(.0, 1, 26)]
    if tipo == 2: C = curva([CODA[0], (0, .375, -.215), (0, .425, -.262), (0, .47, -.262)], 24)
    if tipo == 3: C = curva(S, 8)
    if tipo == 4: C = C[:int(len(C) * .62)]
    P, t = infittisci(C, n, 1.7 if tipo in (1, 2) else 1.35 if tipo != 4 else 1.); f = lambda w: np.sqrt(np.clip(1 - np.clip(1 - (1 - t) / w, 0, 1) ** 2, 0, 1)); R = [(.043 + .007 * t) * f(.075), (.040 + .066 * np.sin(np.clip(t * 1.02, 0, 1) ** 1.35 * math.pi) ** .8 + .010) * f(.16), (.050 + .016 * np.sin(t * math.pi)) * f(.34), (.043 - .010 * t) * f(.05), .044 * (1 + .15 * t)][tipo]
    m = tubo(P, np.maximum(R, .0015), seg, False, punta=True); tt = np.repeat(t, seg + 1); tt = tt * .62 if tipo == 4 else tt; pelo(m); m.u = carta_fascia('coda', tt) * 16; pesi_coda(m, tt * .45 if tipo == 2 else np.clip(tt * 1.3, 0, 1) if tipo == 3 else tt); ombre(m, 'busto', .3, .8, liscio=0); return unisci([m, fiamma(k)]) if tipo == 4 else m
def fiamma(k=0):
    """lingue di luce: ciano alla base, blu, viola e magenta in punta"""
    T = curva(CODA, 8); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(T, axis=0), axis=1))]; L /= L[-1]; at = lambda t: np.array([np.interp(t, L, T[:, i]) for i in range(3)]); P = []
    lingue = [(.50, (0, .20, .02), .058, 0), (.52, (.07, .15, -.05), .046, .1), (.52, (-.07, .13, -.06), .046, .1), (.60, (.05, .24, .06), .044, .3), (.62, (-.05, .27, -.03), .046, .35), (.70, (0, .36, .03), .050, .5)][:6 if k == 0 else 4 if k == 1 else 2]
    for t0, d, r, h in lingue:
        a = at(t0); d = np.array(d); b = a + d * .5 + [d[0] * .3, 0, -.045]; c = a + d + [d[0] * -.2, .02, .02]; e = c + [-d[0] * .5, .085, .05]; Q = curva([a, b, c, e], (5, 3, 2)[k]); m = tubo(Q, np.interp(np.linspace(0, 1, len(Q)), [0, .25, .6, 1], [r * .8, r, r * .62, .002]), (8, 5, 4)[k], False, punta=True); q = np.clip((m.p[:, 1] - .50) / .50, 0, 1); m.c = np.where((q < .30)[:, None], misto('#0adfff', '#0a7dff', q / .30), np.where((q < .62)[:, None], misto('#0a7dff', '#6a1cff', (q - .30) / .32), misto('#6a1cff', '#e04bff', (q - .62) / .38))); m.mat(PIENO).luce(.96).lucido(1.); m.s[:] = 0; m.e[:, 1] = np.clip((m.p[:, 1] - .50) / .52, 0, 1); P.append(m)
    m = unisci(P); return pesi_coda(m, np.clip(.45 + (m.p[:, 1] - .50) * 1.1, .4, 1))
def busto(n): # corpo senza vestiti: si vede sotto maglie e tuniche corte
    f = lambda p: smin(d_busto(p), d_gambe(p), .045); m = rid(scol(f, (-.22, .055, -.19), (.22, .74, .19), .011), n); m = tieni(m, lambda p: .066 - p[:, 1]); pelo(m); g = ss(.31, .25, m.p[:, 1]) > .5; t = np.clip((.33 - m.p[:, 1]) / .25, 0, 1); m.u = np.where(g[:, None], carta_fascia('gamb', t), carta_busto(m.p)) * 16; m.c *= 1 + .07 * ss(.1, -.0, np.abs(m.p[:, 0]))[:, None] * (m.p[:, 2] > 0)[:, None] * (m.p[:, 1] > .3)[:, None]; ombre(m); return pesi(m, 'bg')
def gambe(k): return tieni(busto((760, 320, 140)[k]), lambda p: np.maximum(p[:, 1] - .235, .100 - p[:, 1])) # solo le gambe, sotto i pantaloni corti
def braccia(n):
    m = rid(scol(lambda p: d_braccia(p), (.05, .30, -.09), (.40, .68, .10), .009), n); m = tieni(m, lambda p: (p - B2) @ AB - .004); pelo(m); L = np.linalg.norm(B2 - B0); m.u = carta_fascia('brac', np.clip((m.p - B0) @ norm(B2 - B0) / L * .72, 0, .72)) * 16; m = unisci([m, m.specchio()]); ombre(m); return pesi(m, 'bm')
def mani(n, k=0):
    m = rid(scol(lambda p: d_mano(p), (.24, .22, -.08), (.46, .46, .13), .0068), n); m = tieni(m, lambda p: -((p - B2) @ AB + .034)); pelo(m); m.u = carta_fascia('brac', .74 + .26 * np.clip(((m.p - B2) @ AB) / .10, 0, 1)) * 16; L = [m]
    if k < 2:
        for a, b, r in ((.040, .0, (.026, .009, .029)), (.090, -.034, (.013, .007, .011)), (.098, .0, (.013, .007, .011)), (.090, .034, (.013, .007, .011))):
            c = B2 + AB * a + LARGO * b; s0, s1 = 0., .12
            for _ in range(24): sm = (s0 + s1) / 2; s0, s1 = (sm, s1) if d_mano((c + PALMO * sm)[None])[0] < 0 else (s0, sm)
            o = sfera(1, (7, 5)[k], an=4).sc(r[0], r[1], r[2]); B = np.stack([AB, PALMO, LARGO], 1); o.p = o.p @ B.T + c + PALMO * (s0 - .002); o.n = o.n @ B.T; o.col('#808080').tinta(4).mat(PIENO); L.append(o)
    m = unisci(L); m = unisci([m, m.specchio()]); ombre(m); return pesi(m, 'bm') if False else _mani(m)
def _mani(m): x = m.p[:, 0] > 0; q = ax(m.p); s = ss(-.040, .012, (q - B2) @ AB); return lega(m, {'maS': s * x, 'avS': (1 - s) * x, 'maD': s * ~x, 'avD': (1 - s) * ~x})
def _piedi(m, y0=.075, y1=.125): x = m.p[:, 0] > 0; g = ss(y0, y1, m.p[:, 1]); return lega(m, {'piS': (1 - g) * x, 'giS': g * x, 'piD': (1 - g) * ~x, 'giD': g * ~x})
def zampe(n):
    m = rid(scol(lambda p: d_piede(p), (.01, -.005, -.12), (.20, .16, .18), .0075), n); m = tieni(m, lambda p: p[:, 1] - .125); pelo(m); m.u = carta_fascia('gamb', .80 + .2 * np.clip((.12 - m.p[:, 1]) / .10, 0, 1)) * 16; m = unisci([m, m.specchio()]); ombre(m); return _piedi(m)
def torcia(P, r, seg=10): return tubo(P, r, seg, False, True)
def anello_su(f, y, r, n=22, seg=7, alto=1., fuori=0, c=(0, 0)):
    """anello morbido che segue la forma f alla quota y (cinture, orli, colletti)"""
    A = np.linspace(0, 2 * math.pi, n, endpoint=False); Q = []
    for a in A:
        d = np.array([math.sin(a), 0, math.cos(a)]); s0, s1 = 0., .5
        for _ in range(26):
            sm = (s0 + s1) / 2; s0, s1 = (sm, s1) if f(np.array([[c[0] + d[0] * sm, y, c[1] + d[2] * sm]]))[0] < 0 else (s0, sm)
        Q.append([c[0] + d[0] * (s0 + fuori), y, c[1] + d[2] * (s0 + fuori)])
    return tubo(np.array(Q), r, seg, False, True, schiaccia=alto)
def anello_asse(c, d, r, h, n=14, seg=6, sch=1.):
    """anello attorno a un asse (polsini, risvolti)"""
    d = norm(np.asarray(d, 'f8')); u = norm(np.cross(d, [0, 0, 1.])); v = np.cross(d, u); a = np.linspace(0, 2 * math.pi, n, endpoint=False); return tubo(np.asarray(c) + np.outer(np.cos(a), u) * r + np.outer(np.sin(a), v) * r, h, seg, False, True, schiaccia=sch)
GATTINO = np.array([(-.5, -.12), (-.46, -.34), (-.28, -.50), (0, -.56), (.28, -.50), (.46, -.34), (.5, -.12), (.50, .18), (.44, .56), (.18, .30), (-.18, .30), (-.44, .56), (-.50, .18)])
def stemma(l, h=.006, k=0): return lastra(raccorda(np.r_[GATTINO, GATTINO[:1]] * l, .10 * l, 2 if k < 1 else 1)[:-1], h, h * .4)
def appoggia(m, f, x, y, giu=.001, z0=.4):
    """mette un distintivo sulla superficie f, orientato come la superficie"""
    z = davanti(x, y, f, z0, -.02); c = np.array([x, y, z]); n = gradn(f, c[None], .004)[0]; r = norm(np.cross([0, 1., 0], n)); u = np.cross(n, r); B = np.stack([r, u, n], 1); m.p = m.p @ B.T + c - n * giu; m.n = m.n @ B.T; return m
# ---- tuta da esploratore --------------------------------------------------------------------------------------------------------
def f_tuta(p, o=.012):
    q = ax(p); s = (q - B0) @ norm(B1 - B0); d = smin(d_busto(p) - o * .9, d_gambe(p, o + .004 - .011 * ss(.215, .190, p[:, 1])), .045); b = d_braccia(p, o + .003); return smin(d, b, .035)
def f_vita(p, o=.012): return smin(d_busto(p) - o * .9, d_gambe(p, o + .004), .045)
def abito(f, n, vx=.0105, y0=.10, polso=-.012, collo=.690, lo=(-.40, .06, -.21), hi=(.40, .74, .21)):
    m = rid(scol(f, lo, hi, vx), n); m = tieni(m, lambda p: np.maximum(np.maximum(y0 - p[:, 1], p[:, 1] - collo), np.where(np.abs(p[:, 0]) > .22, (ax(p) - B2) @ AB - polso, -1.))); m.col('#808080').tinta(1).mat(STOFFA); return m
def tuta(k):
    n = (1050, 480, 210)[k]; m = abito(f_tuta, n, y0=.165); due = lambda q: q.tinta(2)
    if k < 2: # sprone colorato sulle spalle, a V davanti
        m = dipingi(m, lambda p: smax(.612 - .060 * ss(.11, .0, np.abs(p[:, 0])) * ss(-.02, .04, p[:, 2]) - p[:, 1], np.abs(p[:, 0]) - .166 + .25 * (p[:, 1] - .62), .012), due)
    ombre(m); pesi(m, 'bgm'); L = [m]; f = lambda p: f_tuta(p); o = []
    c = anello_su(lambda p: d_busto(p) - .030, .686, .031, (20, 14, 9)[k], (7, 6, 4)[k], .85).col('#808080').tinta(2).mat(STOFFA); L.append(rigido(ombre(c, 'tutto', .3), 'petto'))
    b = anello_su(f_vita, .408, .018, (20, 14, 9)[k], (6, 5, 4)[k], 1.3).col('#808080').tinta(2).mat(STOFFA).lum(.84); o.append(b)
    if k < 2:
        z = davanti(0, .408, f); o.append(lastra(rett(.056, .044, .012, 2), .012, .004).tr(0, .408, z + .013).col('#efc76a').mat(METALLO).lucido(.6)); o.append(appoggia(stemma(.066, .010, k).col('#808080').tinta(3).mat(PIENO).luce(.80), f, .072, .530, .003))
        zz = np.linspace(.545, .435, (7, 4)[k]); o.append(tubo(np.array([[0, y, davanti(0, y, f) + .001] for y in zz]), .0062, 5, False).col('#808080').tinta(2).mat(PIENO).lum(.9))
    L.append(pesi(ombre(unisci(o), None), 'b'))
    for s in (1, -1):
        M_ = np.array([s, 1, 1]); dr = AB * M_; p0 = (B2 - AB * .020) * M_; L.append(rigido(anello_asse(p0, dr, .054, .019, (12, 9, 6)[k], (6, 5, 4)[k]).col('#808080').tinta(2).mat(STOFFA), 'avS' if s > 0 else 'avD'))
        if k < 2: c0 = (B0 + (B1 - B0) * .70) * M_; d0 = norm(B1 - B0) * M_; L.append(rigido(anello_asse(c0, d0, .0700, .0115, (12, 9)[k], (5, 4)[k], 1.5).col('#808080').tinta(3).mat(PIENO).luce(.70), 'brS' if s > 0 else 'brD'))
    return unisci(L)
def f_stivale(p, r=0): q = ax(p); d = smin(dell(q, (.104, .060, .034), (.086, .066, .128)), dcap(q, (.099, .185, -.004), (.102, .075, -.010), .090, .080), .06); return smax(d, .003 - p[:, 1], .022)
def stivali(k):
    n = (300, 150, 80)[k]; m = rid(scol(lambda p: f_stivale(p), (.0, -.01, -.13), (.21, .29, .19), .009), n); m = tieni(m, lambda p: p[:, 1] - .196); m.col('#808080').tinta(1).mat(STOFFA).lucido(.25); m = dipingi(m, lambda p: p[:, 1] - .026 - .010 * ss(.06, .14, p[:, 2]), lambda q: q.tinta(0).col('#f4f0fb').mat(PIENO)) if k < 2 else m
    L = [m, anello_asse((.099, .196, -.004), (0, 1, 0), .086, .024, (14, 10, 7)[k], (6, 5, 4)[k]).col('#808080').tinta(2).mat(PELO)]; L[-1].u[:] = 0
    if k < 2: L.append(anello_su(lambda p: np.maximum(f_stivale(p), .012 - p[:, 0]), .132, .0095, (14, 10)[k], 4, 1.35, .001, (.101, -.006)).col('#808080').tinta(3).mat(PIENO).luce(.70))
    m = unisci(L); m = unisci([m, m.specchio()]); ombre(m, None, .2); return _piedi(m)
def zaino(k):
    L = []; f = lambda p: smax(dbox(p, (0, .505, -.232), (.128, .135, .068), .055), dell(p, (0, .505, -.20), (.19, .20, .15)), .05); m = rid(scol(f, (-.16, .34, -.34), (.16, .68, -.12), .010), (420, 180, 80)[k]); m.col('#808080').tinta(1).mat(STOFFA); m = dipingi(m, lambda p: .545 + .030 * np.cos(p[:, 0] * 14) - p[:, 1], lambda q: q.lum(.80)) if k < 2 else m; L.append(m)
    if k < 2:
        t = rid(scol(lambda p: dbox(p, (0, .445, -.302), (.080, .052, .028), .024), (-.10, .38, -.35), (.10, .51, -.26), .008), (150, 70)[k]).col('#808080').tinta(1).mat(STOFFA).lum(1.15); L.append(t); L.append(scatola(.030, .040, .012, .004).tr(0, .528, -.3085).col('#e9c46b').mat(METALLO).lucido(.5)); L.append(lastra(stemma(.05).p[:0, :2] if False else rett(.034, .034, .010, 2), .006, .002).rot('y', 180).tr(0, .447, -.329).col('#808080').tinta(3).mat(PIENO).luce(.7))
    r = tubo([(-.135, .655, -.215), (0, .660, -.215), (.135, .655, -.215)], [.044, .047, .044], (12, 8, 6)[k]).col('#f3e2c4').mat(LANA); L.append(r)
    for x in (-.070, .070): L.append(anello_asse((x, .657, -.215), (1, 0, 0), .047, .008, (12, 8, 6)[k], 4).col('#7a4b33').mat(STOFFA))
    m = unisci(L); ombre(m, 'busto', .3); lega(m, {'sch': np.ones(len(m.p))}); B = []
    for s in (1, -1): # bretelle: dallo zaino sopra la spalla, giù sul petto e sotto il braccio
        Q = curva([(s * .080, .650, -.150), (s * .092, .700, -.050), (s * .100, .690, .060), (s * .100, .600, .140), (s * .108, .500, .150), (s * .150, .425, .090), (s * .165, .405, .0), (s * .120, .420, -.135)], (4, 2, 1)[k]); g = lambda p: d_busto(p) - .020
        for _ in range(8): Q = Q - gradn(g, Q, .003) * g(Q)[:, None] * .8
        q = tubo(Q, .0215, (6, 5, 4)[k], False, schiaccia=.45).col('#808080').tinta(1).mat(STOFFA).lum(.80); B.append(pesi(q, 'b'))
    return unisci([m] + B)
PEZZI = {}; EXTRA = {}; ABITI = set()
def pz(nome, f, **extra): PEZZI[nome] = f; EXTRA[nome] = extra
pz('testa', lambda: [testa(n) for n in (1300, 560, 230)]); pz('naso', lambda: [naso(k) for k in range(3)]); pz('baffi', lambda: [baffi()]); pz('ciuffo', lambda: [ciuffo(k) for k in range(3)])
for i in range(4): pz(f'or{i}', lambda i=i: [orecchie(i, k) for k in range(3)])
for i in range(5): pz(f'coda{i}', lambda i=i: [coda(i, k) for k in range(3)])
pz('busto', lambda: [busto(n) for n in (760, 320, 140)]); pz('gambe', lambda: [gambe(k) for k in range(3)]); pz('braccia', lambda: [braccia(n) for n in (170, 80, 40)]); pz('mani', lambda: [mani(n, k) for k, n in enumerate((260, 120, 56))]); pz('zampe', lambda: [zampe(n) for n in (330, 150, 70)])
pz('top0', lambda: [tuta(k) for k in range(3)], gambe=2); pz('feet0', lambda: [stivali(k) for k in range(3)], alti=1); pz('back1', lambda: [zaino(k) for k in range(3)])
def _fai(n): return n, PEZZI[n]()
def kit(solo=None, operai=4):
    """modella i pezzi (in parallelo): restituisce il pacco dei gatti (corpo e abiti di base) e quello del guardaroba"""
    import multiprocessing as mp
    A, V = Pacco(), Pacco(); A.dati('ossa', OSSA.astype('f4'), padre=PADRE, nomi=NOMI); A.dati('mantelli', mantelli(), n=NM); corpo(); N = [n for n in PEZZI if not solo or n in solo]
    with mp.get_context('fork').Pool(operai) as q: R = dict(q.imap_unordered(_fai, N, 1))
    for n in N: (V if n in ABITI and not solo else A).mesh(n, *R[n], reticolo=RET, **EXTRA[n]); print(n, [len(m.t) for m in R[n]], end='  ')
    print(); return A, V
if __name__ == '__main__': # gatti.py ../data/gatti.txt → scrive anche vestiti.txt lì accanto; con dei nomi di pezzi scrive solo quelli
    import time; t0 = time.time(); import gatti, vestiti # importato per nome: i vestiti aggiungono i loro pezzi allo stesso elenco
    A, V = gatti.kit(sys.argv[2:] or None); print(A.scrivi(sys.argv[1]), V.scrivi(sys.argv[1].replace('gatti', 'vestiti')) if V.j else '', round(time.time() - t0, 1), 's')
