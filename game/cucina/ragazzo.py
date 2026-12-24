# Il ragazzo dai capelli turchesi (disegnato dall'utente): testa, ciocche, giacca con l'arco luminoso, pantaloni e scarpe.
# Stesso scheletro a 24 ossa dei gatti, con altre misure: così camminata, saluti e gesti funzionano già.
# Uso: python ragazzo.py ../data/ragazzo.txt
import numpy as np, math, sys
from forme import *
from gatti import lega, rigido, ax, anello_asse, anello_su, rid, scol, IX, NOMI, PADRE
RET = ((0, .8, 0), 1.05 / 32767)
V3 = lambda *v: np.array(v, 'f8')
_dir = lambda g, z: norm(V3(math.cos(math.radians(g)), -math.sin(math.radians(g)), z)); D1 = _dir(48, .012); D2 = _dir(65, .075)
B0 = V3(.147, .688, -.006); B1 = B0 + D1 * .148; B2 = B1 + D2 * .124; G0, G1, G2 = V3(.088, .385, 0), V3(.097, .262, .004), V3(.104, .128, -.010)
S_ = lambda p: V3(-p[0], p[1], p[2])
OSSA = np.array([(0, .400, 0), (0, .490, 0), (0, .610, 0), (0, .785, -.010), (.19, 1.12, -.03), (-.19, 1.12, -.03), B0, B1, B2, S_(B0), S_(B1), S_(B2), G0, G1, G2, S_(G0), S_(G1), S_(G2), (0, .38, -.1), (0, .37, -.12), (0, .36, -.14), (0, .35, -.16), (0, .34, -.18), (0, .735, -.095)], 'f8')
# non ha la coda: quelle cinque ossa reggono mani aperte (co1 destra, co2 sinistra), pugni (co3, co4) e il ciuffo sul vortice (co5)
PADRE_R = list(PADRE)
for _i, _o in ((18, 'maD'), (19, 'maS'), (20, 'maD'), (21, 'maS'), (22, 'testa')): PADRE_R[_i] = IX[_o]
OSSA[[18, 20]] = S_(B2); OSSA[[19, 21]] = B2; OSSA[22] = (.078, 1.305, .045)
PELLE, TURC, BIANCO, NERO, NEON, LUCE_, FERRO = '#fddcc4', '#63c3bc', '#efebe6', '#29282b', '#46cbc6', '#9dfff6', '#a9adb6'
# ---- forme -------------------------------------------------------------------------------------------------------------------
def d_testa(p):
    d = smin(dell(p, (0, 1.095, -.024), (.208, .222, .208)), dell(p, (0, .954, .006), (.194, .132, .180)), .15); d = smin(d, dell(p, (0, .884, .036), (.134, .066, .126)), .11)
    return smin(d, dell(p, (0, .9135, .186), (.017, .0135, .017)), .030)
def d_collo(p): return dcap(p, (0, .70, -.010), (0, .86, -.010), .050)
OR = (.228, .938, -.016)
def _giro(p, c, g):
    R = rotm('y', g); return (p - np.asarray(c)) @ R
def d_orecchio(p):
    q = _giro(ax(p), OR, 50); d = dell(q, (0, 0, 0), (.024, .061, .052)); d = smin(d, dell(q, (0, -.040, .012), (.020, .028, .030)), .02); return smax(d, -dell(q, (.022, .006, .000), (.020, .039, .032)), .012)
def d_tronco(p):
    q = ax(p); d = smin(dell(p, (0, .470, -.008), (.172, .185, .138)), dell(p, (0, .620, -.010), (.156, .130, .126)), .12); return smin(d, dcap(q, (0, .694, -.012), (.132, .688, -.010), .054, .054), .07)
def d_manica(p):
    q = ax(p); d = np.minimum(dcap(q, B0, B1, .062, .0675), dcap(q, B1, B2 - D2 * .016, .0675, .061)); s = (q - B0) @ norm(B2 - B0)
    return d - (.0042 * np.sin(s * 118. + q[:, 2] * 20. + 1.0) + .0020 * np.sin(s * 63. - q[:, 2] * 41.)) * ss(.045, .12, s) * ss(.275, .225, s)
def aper(y): return .028 + .024 * ss(.67, .42, y) + .060 * ss(.672, .735, y)
def d_giacca(p):
    d = smin(d_tronco(p), d_manica(p), .036); y = p[:, 1]; d = d - .0030 * np.sin(y * 70. + np.abs(p[:, 0]) * 26.) * ss(.11, .16, np.abs(p[:, 0])) * ss(.40, .46, y); w = np.maximum(np.abs(p[:, 0]) - aper(y), .066 - .11 * ss(.66, .72, y) - p[:, 2]); return smax(smax(d, -w, .013), .386 - y, .014)
def d_maglia(p): return d_tronco(p) + .029
def d_pant(p):
    q = ax(p); y = p[:, 1]; d = smin(dcap(q, G0, G1, .083, .080), dcap(q, G1, G2 + [0, .055, 0], .080, .080), .02); d = smin(d, dell(p, (0, .408, -.006), (.134, .070, .110)), .045)
    d = d - .0052 * np.sin(y * 88. + q[:, 2] * 16. + q[:, 0] * 12.) * ss(.275, .215, y) - .0014 * np.sin(y * 55. + q[:, 2] * 26.); return smax(d, .163 - y, .022)
# ---- strumenti ----------------------------------------------------------------------------------------------------------------
def fronte(f, X, Y, z0=.6, z1=-.30, n=56):
    """z della superficie vista da davanti; dove si esce dalla sagoma, il punto in cui le si passa più vicino"""
    X, Y = np.asarray(X, 'f8'), np.asarray(Y, 'f8'); Z = np.linspace(z0, z1, n); G = np.stack([f(np.c_[X, Y, np.full(len(X), z)]) for z in Z]); i = np.argmax(G < 0, 0); ok = (G < 0).any(0); a = Z[np.maximum(i - 1, 0)]; b = Z[i]
    for _ in range(22): c = (a + b) / 2; d = f(np.c_[X, Y, c]) < 0; b = np.where(d, c, b); a = np.where(d, a, c)
    return np.where(ok, (a + b) / 2, Z[np.argmin(G, 0)])
def _tela(m, P, N, su=(0, 1., 0)):
    R = norm(np.cross(np.asarray(su, 'f8'), N)); U = np.cross(N, R); h = m.p[:, 2:3]; n = m.n; m.n = norm(R * n[:, :1] + U * n[:, 1:2] + N * n[:, 2:3]); m.p = P + N * h; return m
def stendi(m, f, x, y, giro=0, mx=.016):
    """stende un pezzo piatto (u, v, spessore) sulla superficie f, vista da davanti"""
    m = m.suddividi(mx) if mx else m; m = m.rot('z', giro); X, Y = x + m.p[:, 0], y + m.p[:, 1]; Z = fronte(f, X, Y); P = np.c_[X, Y, Z]; return _tela(m, P, gradn(f, P, .006))
def avvolgi(m, lato, a, b, t, ang, f, mx=.020, r=.068):
    """stende un pezzo piatto attorno a braccio o gamba: v sale lungo l'arto, ang gira da fuori (0) a davanti (90)"""
    m = m.suddividi(mx) if mx else m; m = m if lato > 0 else _sx(m); d = norm(b - a); fu = norm(V3(-d[1], d[0], 0)); fu = fu * np.sign(fu[0]); fr = np.cross(fu, d); fr = fr * np.sign(fr[2]); s = t * np.linalg.norm(b - a) - m.p[:, 1]; c = a + d * s[:, None]; an = math.radians(ang) - m.p[:, 0] / r; D = fu * np.cos(an)[:, None] + fr * np.sin(an)[:, None]; lo = np.zeros(len(c)); hi = np.full(len(c), .16)
    for _ in range(24): mi = (lo + hi) / 2; g = f(c + D * mi[:, None]) < 0; lo = np.where(g, mi, lo); hi = np.where(g, hi, mi)
    P = c + D * lo[:, None]; N = norm(gradn(f, P, .010) + D * 1.2); R = norm(np.cross(np.broadcast_to(-d, N.shape), N)); U = np.cross(N, R); n = m.n; h = m.p[:, 2:3]; m.n = norm(R * n[:, :1] + U * n[:, 1:2] + N * n[:, 2:3]); m.p = P + N * h
    return m if lato > 0 else _sx(m)
def _sx(m): m.p[:, 0] *= -1; m.n[:, 0] *= -1; m.t = m.t[:, ::-1]; return m
def aderisci(P, f, su=0., n=10):
    P = np.array(P, 'f8')
    for _ in range(n): P = P - gradn(f, P, .004) * (f(P) - su)[:, None] * .85
    return P
def cordone(P, f, r, seg, su=0., n=5, chiuso=False): return tubo(aderisci(curva(P, n, chiuso), f, su), r, seg, not chiuso, chiuso)
def stella(R_, r=.30, n=4, giro=0): a = np.radians(90 + giro) + np.arange(2 * n) * math.pi / n; q = np.where(np.arange(2 * n) % 2 == 0, R_, R_ * r); return np.c_[np.cos(a) * q, np.sin(a) * q]
def sasso(m, *W): return lega(m, {k: np.full(len(m.p), v) for k, v in W})
# ---- ossa ---------------------------------------------------------------------------------------------------------------------
def pesi(m, parti='bm'):
    p = m.p; q = ax(p); y = p[:, 1]; W = {}; sx = ss(-.03, .03, p[:, 0]); AB = norm(D1 + D2); br = np.zeros(len(p))
    if 'm' in parti: br = ss(-.030, .034, d_tronco(p) - (d_manica(p) + .004)) * ss(-.085, .015, (q - B0) @ D1) * ss(.095, .150, q[:, 0])
    ga = ss(.400, .315, y) if 'g' in parti else np.zeros(len(p)); ga = ga * (1 - br); tr = 1 - br - ga; a = 1 - ss(.38, .50, y); c = ss(.51, .64, y); W['bacino'] = tr * a; W['petto'] = tr * c; W['busto'] = tr * (1 - a - c)
    s1 = ss(-.045, .045, (q - B1) @ AB); s2 = ss(-.022, .016, (q - B2) @ D2); g1 = ss(.305, .222, y); g2 = ss(.165, .135, y)
    for L, w in (('S', sx), ('D', 1 - sx)): W['br' + L] = br * w * (1 - s1); W['av' + L] = br * w * s1 * (1 - s2); W['ma' + L] = br * w * s1 * s2; W['ga' + L] = ga * w * (1 - g1); W['gi' + L] = ga * w * g1 * (1 - g2); W['pi' + L] = ga * w * g1 * g2
    return lega(m, W)
# ---- testa --------------------------------------------------------------------------------------------------------------------
def testa(k):
    n = (1700, 700, 260)[k]; m = rid(scol(lambda p: d_testa(p), (-.24, .77, -.26), (.24, 1.34, .23), .0105), n); m = tieni(m, lambda p: np.minimum(1.17 - p[:, 1], 9) * -1 - .0) if False else m; m.col(PELLE).mat(CARTA); m.e[:, 1] = ss(.02, .07, m.p[:, 2]) # vento = maschera del viso
    L = [m]; o = rid(scol(d_orecchio, (.16, .83, -.10), (.32, 1.03, .06), .0078), (340, 130, 50)[k]); o = tieni(o, lambda p: .172 - p[:, 0]); o.col(PELLE).mat(CARTA); q = _giro(o.p, OR, 50); o.c = o.c * (1 - .24 * np.exp(-((q[:, 1] - .006) / .034) ** 2 - ((q[:, 2] - .000) / .024) ** 2)[:, None] * V3(.35, .9, 1.) * (q[:, 0] > -.006)[:, None]); L += [o, o.specchio()]
    c = rid(scol(d_collo, (-.06, .70, -.07), (.06, .86, .05), .010), (160, 80, 40)[k]).col(PELLE).mat(CARTA).lum(.97); L.append(c)
    if k < 2: L.append(tubo(V3(.2360, .874, .022) + np.c_[np.zeros(14), np.cos(np.linspace(0, 2 * math.pi, 14, False)) * .0125, np.sin(np.linspace(0, 2 * math.pi, 14, False)) * .0125], .0032, 6 if k == 0 else 4, False, True).col(FERRO).mat(METALLO).lucido(.9))
    g = np.linspace(0, 2 * math.pi, (20, 12, 8)[k], False); L.append(tubo(np.c_[np.sin(g) * .0545, np.full(len(g), .757) + np.cos(g) * -.006, -.010 + np.cos(g) * .0545], .0062, 5 if k < 2 else 4, False, True, schiaccia=1.).col('#1d1d22').mat(PIENO).lucido(.55))
    if k == 0:
        for a in (-24, 8): L.append(lastra(stella(.0075, .34), .002, .0006).tr(0, 0, .0615).rot('y', a).tr(0, .7515 + (.001 if a > 0 else 0), -.010).col('#d8dbe2').mat(METALLO).lucido(.9))
    m = unisci(L); return rigido(m, 'testa')
# ---- capelli ------------------------------------------------------------------------------------------------------------------
# Una massa piena (come nel disegno: quasi 9 cm oltre la testa) e sopra le ciocche, ricalcate da davanti; dietro, tre file irregolari dal vortice.
def I(u, v): return ((230 + u / 1.5 - 712) * .00085, (1725 - 40 - v / 1.5) * .00085) # dal ritaglio del disegno ai metri
def d_massa0(p): return smin(dell(p, (0, 1.126, -.040), (.268, .232, .248)), dell(p, (0, .985, -.098), (.216, .178, .158)), .09)
def d_massa(p):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; a = ss(.075, -.005, z); b = ss(-.05, -.16, z); L = (1.118 - .110 * ss(.09, .22, x)) * (1 - a) + a * (.985 * (1 - b) + .815 * b); return smax(d_massa0(p), L - y, .035)
C0 = V3(0, 1.075, -.030); K0 = norm(V3(.20, 1., .15)); F0 = norm(V3(0, 0, 1.) - K0 * K0[2]); R0 = np.cross(F0, K0) * -1; R0 = R0 * np.sign(R0[0])
def sfer(az, th, su):
    """punto sulla massa: th gradi dal vortice, az gradi (0 davanti, 90 a sinistra del personaggio, 180 dietro)"""
    a, t = math.radians(az), math.radians(th); d = K0 * math.cos(t) + (F0 * math.cos(a) + R0 * math.sin(a)) * math.sin(t); lo, hi = 0., .6
    for _ in range(26): m = (lo + hi) / 2; q = (C0 + d * m)[None]; lo, hi = (m, hi) if min(d_massa0(q)[0], d_testa(q)[0]) < su else (lo, m)
    return C0 + d * lo
def _tinta_c(m, T, u, c): m.col(TURC); m.c = np.clip(m.c * np.asarray(c)[:, None], 0, 1); m.mat(PELO); m.e[:, 1:4] = norm(T) * .5 + .5; m.u = u; return m # gli extra portano il verso dei fili
_nc = [0]
def ciocca(C, W, k, sp=.46, chiaro=1., radice=.70, guarda=0., n=None):
    """petalo bombato lungo la curva: dorso verso fuori (guarda: quanto si gira verso davanti), punta affilata, bordo netto sotto"""
    _nc[0] += 1; rg = np.random.default_rng(_nc[0] * 7 + 1); n = n or (9, 6, 4)[k]; a1, a2 = ((5, 2), (3, 1), (2, 1))[k]; Q = curva(C, 8); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; t = 1 - (1 - np.linspace(0, 1, n)) ** 1.2; Q = np.stack([np.interp(t * L[-1], L, Q[:, i]) for i in range(3)], 1); T = norm(np.gradient(Q, axis=0)); O = norm(Q - np.c_[np.zeros(n), np.minimum(Q[:, 1], 1.10), np.full(n, -.04)]) + V3(0, .1, 1.) * guarda; N = norm(O - T * np.sum(O * T, 1)[:, None])
    for _ in range(2): N = norm(np.r_[N[:1], (N[:-2] + 2 * N[1:-1] + N[2:]) / 4, N[-1:]])
    N = norm(N - T * np.sum(N * T, 1)[:, None]); B = np.cross(T, N); x = np.clip((t - .36) / .64, 0, 1); w = W * (radice + (1 - radice) * np.sin(np.clip(t / .36, 0, 1) * math.pi / 2)) * np.maximum(1 - x ** 1.75, 0) ** .95; h = sp * np.sqrt(w * W); O_ = []
    for a in (np.linspace(0, math.pi, a1 + 1), np.linspace(math.pi, 2 * math.pi, a2 + 1)):
        cs, sn = np.cos(a), np.sin(a); y = np.where(sn > 0, np.abs(sn) ** .95, -.20 * np.abs(sn)); P = Q[:, None] + B[:, None] * (cs * w[:, None])[..., None] + N[:, None] * (y * h[:, None])[..., None]; m_ = len(a); du = np.gradient(P, axis=0); dv = np.gradient(P, axis=1); nn = norm(np.cross(du, dv)); nn[-1] = nn[-2]; s_ = np.sign(np.sum(nn[1, m_ // 2] * (N[1] if a[0] == 0 else -N[1]))); nn = nn * (s_ or 1)
        g = np.arange(n * m_).reshape(n, m_); a_, b_, c_, d_ = g[:-1, :-1].ravel(), g[:-1, 1:].ravel(), g[1:, 1:].ravel(), g[1:, :-1].ravel(); tr = np.r_[np.c_[a_, b_, c_], np.c_[a_, c_, d_]]; p = P.reshape(-1, 3); q = p[tr]; tr = tr[np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) > 1e-11]; tt = np.repeat(t, m_); cc = np.tile(np.abs(cs), n); m = M(p, tr, nn.reshape(-1, 3)).orienta()
        O_.append(_tinta_c(m, np.repeat(T, m_, 0), np.c_[np.tile(cs, n) * W * 6. + _nc[0] * 1.37 % 9, tt * L[-1] * 6. + _nc[0] * .71 % 5], chiaro * (1 + (rg.random() - .5) * .07) * (.86 + .14 * ss(0, .34, tt) + .06 * ss(.55, 1, tt)) * (1 - .10 * cc ** 5)))
    return unisci(O_)
def davanti_c(U, su, dz=0., su1=None):
    """ciocca ricalcata dal disegno: punti (u, v) → sulla massa o sulla fronte, sollevati di su (su1 in punta) e spinti indietro di dz in punta"""
    X, Y = np.array([I(*q[:2]) for q in U]).T; t = np.linspace(0, 1, len(U)); S = su + ((su if su1 is None else su1) - su) * t ** 2; P = np.array([[x, y, fronte(lambda p, s=s: np.minimum(d_massa0(p), d_testa(p) - .008) - s, [x], [y])[0]] for x, y, s in zip(X, Y, S)]); P[:, 2] += dz * t ** 1.4; return P
def capelli(k):
    _nc[0] = 0; L = []; m = rid(scol(d_massa, (-.31, .80, -.32), (.31, 1.39, .25), .014), (900, 380, 150)[k]); q = m.p - C0; T = -K0 + m.n * (m.n @ K0)[:, None]; az = np.arctan2(q @ R0, q @ F0); th = np.arccos(np.clip(norm(q) @ K0, -1, 1)); L.append(_tinta_c(m, T, np.c_[az * 1.5, th * 1.6], np.full(len(m.p), .84)))
    D = lambda U, W, su=.004, dz=0., su1=None, ch=1., sp=.46, liv=2, r=.70: L.append(ciocca(davanti_c(U, su, dz, su1), W, k, sp, ch, r)) if k <= liv else None
    P = lambda *q: np.array([V3(*I(u, v), z) for u, v, z in q]); A = lambda C, W, ch=1., sp=.60, liv=2, r=.80, gu=1.1: L.append(ciocca(C, W, k, sp, ch, r, gu)) if k <= liv else None
    # frangia, dal basso in alto
    D([(845, 185), (795, 320), (752, 470), (738, 610), (752, 710), (785, 799)], .052, .000, su1=.010)
    D([(712, 640), (694, 712), (666, 780)], .016, .008, liv=1)
    D([(735, 200), (625, 370), (590, 510), (616, 630), (664, 744)], .040, .004, su1=.012)
    D([(705, 185), (570, 300), (508, 430), (480, 570), (464, 702)], .050, .004, su1=.012)
    D([(610, 185), (430, 320), (350, 480), (328, 630), (344, 735), (386, 818)], .058, .002, su1=.012)
    D([(895, 200), (908, 390), (886, 540), (848, 660), (806, 737)], .046, .004, su1=.012)
    D([(905, 200), (972, 370), (1008, 530), (1032, 640), (1052, 728)], .050, .002, su1=.012)
    D([(955, 190), (1098, 380), (1160, 540), (1178, 640)], .050, .000)
    for s_, x, y in ((1, .200, .905), (-1, -.205, .920)): L.append(ciocca(np.array([V3(s_ * .150, 1.250, .075), V3(s_ * .232, 1.140, .050), V3(s_ * .256, 1.040, .040), V3(s_ * .240, y + .056, .044), V3(x, y, .052)]), .046, k, .50, .98, .8, .55)) # basette
    # secondo strato
    D([(925, 195), (1012, 350), (1084, 490), (1160, 594)], .042, .016, su1=.022, ch=1.03, liv=1)
    D([(705, 180), (575, 250), (492, 340), (443, 442)], .042, .018, su1=.026, ch=1.04, liv=1)
    D([(620, 235), (460, 385), (355, 460), (240, 498)], .038, .018, dz=-.01, su1=.036, ch=1.03)
    D([(395, 610), (315, 652), (230, 663)], .015, .022, dz=-.01, liv=0)
    D([(935, 170), (1088, 260), (1186, 402), (1279, 492)], .038, .018, dz=-.03, ch=1.03, su1=.030)
    D([(850, 168), (735, 192), (655, 292), (640, 410), (668, 515), (728, 604)], .038, .020, ch=1.10, su1=.026)
    D([(858, 170), (926, 262), (916, 362), (866, 455), (804, 513), (737, 548)], .039, .024, ch=1.05, su1=.028)
    # ciuffi in alto
    j0 = len(L); A(P((868, 215, .06), (852, 128, .045), (788, 66, .030), (715, 38, .024), (648, 32, .030)), .042, 1.03, .50); A(P((868, 195, .05), (926, 134, .032), (1002, 121, .020), (1086, 164, .020)), .034, 1.02, .50); j1 = len(L)
    # fianco a sinistra di chi guarda
    A(P((820, 165, .03), (645, 98, .0), (520, 101, -.02), (455, 88, -.03), (424, 53, -.03)), .040, 1.02); A(P((620, 130, -.02), (500, 138, -.05), (394, 126, -.07)), .024, .96, liv=1)
    A(P((640, 150, .03), (440, 196, .0), (300, 264, -.02), (164, 274, -.03)), .050, 1.01); A(P((480, 250, -.03), (302, 336, -.07), (212, 402, -.09), (150, 460, -.10)), .046, .96, liv=1)
    A(P((430, 330, .02), (266, 462, -.02), (154, 540, -.04), (90, 555, -.05), (30, 535, -.05)), .056, 1.0); A(P((340, 450, .01), (236, 608, -.03), (144, 668, -.05), (82, 674, -.06), (26, 656, -.06)), .060, .98); A(P((300, 580, -.02), (220, 718, -.05), (188, 790, -.06), (157, 845, -.07)), .050, .95); A(P((300, 640, -.06), (246, 790, -.09), (205, 892, -.10)), .040, .92, liv=1)
    # fianco a destra
    A(P((950, 172, .02), (1120, 242, -.01), (1226, 370, -.03), (1270, 428, -.04), (1315, 436, -.04)), .044, 1.0); A(P((1130, 330, -.01), (1216, 500, -.04), (1272, 618, -.05), (1345, 658, -.06)), .056, .98)
    A(P((1180, 480, -.02), (1220, 650, -.05), (1252, 738, -.06), (1304, 776, -.07)), .048, .96); A(P((1176, 620, -.04), (1204, 772, -.07), (1254, 864, -.08)), .042, .94, liv=1)
    # nuca vista da davanti, sotto le orecchie
    for u, v, z, w in ((262, 996, -.110, .034), (326, 1062, -.095, .034), (402, 1086, -.080, .030), (1190, 1002, -.110, .034), (1064, 1078, -.090, .034), (978, 1110, -.080, .030)): x, y = I(u, v); A(np.array([V3(x * .82, y + .150, z - .02), V3(x * .92, y + .070, z - .012), V3(x, y, z)]), w, .92, liv=1, gu=.5)
    # dietro e ai lati: file irregolari dal vortice, ognuna copre l'attacco di quella sotto
    rg = np.random.default_rng(23)
    def B_(az, t0, t1, W, su, fuori, ch=1., liv=2):
        r = rg.random(6); az += (r[0] - .5) * 9; t1 += (r[1] - .5) * 11; W *= .90 + .24 * r[2]; tw = ((1 if az < 183 else -1) * (-6 - 13 * r[3]) if r[5] < .72 else (1 if az < 183 else -1) * 12 * r[3]) * (1 + .4 * math.cos(math.radians(az))); fuori *= .7 + .6 * r[4]
        if k > liv: _nc[0] += 1; return
        T_ = np.linspace(0, 1, 6); C = np.array([sfer(az + tw * t * t, t0 + (t1 - t0) * t, su) for t in T_]); q = np.clip((T_ - .45) / .55, 0, 1)[:, None] ** 1.7; o = C - V3(0, 1.0, -.03); o[:, 1] = 0; L.append(ciocca(C + norm(o) * fuori * q + V3(0, .022, 0) * q, W, k, .46, ch * (.97 + .06 * r[5])))
    for az in (122, 142, 161, 180, 199, 218, 238): B_(az, 118, 168, .044, -.004, .034, .90)
    for az in (108, 131, 153, 175, 197, 219, 241, 260): B_(az, 88, 141, .054, -.002, .046, .93)
    for az in (92, 117, 142, 167, 192, 217, 242, 268): B_(az, 58, 114, .060, .002, .050, .97)
    for az in (74, 101, 130, 160, 190, 220, 248, 282): B_(az, 28, 88, .064, .007, .044, 1.)
    for az in (88, 128, 168, 208, 250): B_(az, 4, 60, .066, .012, .034, 1.03)
    m = unisci(L); p = m.p; w = ss(.20, .33, np.abs(p[:, 0])) * .55 + ss(-.22, -.33, p[:, 2]) * .30; w = np.clip(w, 0, .7) * ss(1.36, 1.20, p[:, 1]); a = sum(len(q.p) for q in L[:j0]); b = a + sum(len(q.p) for q in L[j0:j1]); c = np.zeros(len(p)); c[a:b] = ss(.0, .09, np.linalg.norm(p[a:b] - OSSA[22], axis=1)); w = w * (1 - c); lega(m, {'orS': w * (p[:, 0] > 0), 'orD': w * (p[:, 0] <= 0), 'co5': c, 'testa': 1 - w - c}); O = [m]
    if k < 2: # fermaglio a stella con catenella
        g = lambda p: np.minimum(d_massa0(p), d_testa(p) - .008) - .030; s = stendi(lastra(stella(.0250, .36, 5), .006, .0022, retro=False), g, *I(385, 562), 14, 0); H = [s.col('#c9ccd4').mat(METALLO).lucido(.95)]
        if k == 0:
            Q = np.linspace(V3(*I(366, 592), 0), V3(*I(312, 654), 0), 7); Q[:, 1] -= np.sin(np.linspace(0, math.pi, 7)) * .006; Q[:, 2] = fronte(g, Q[:, 0], Q[:, 1]) + .002
            for q in Q: H.append(sfera(.0038, 6, an=4).sc(1.3, 1, .8).tr(*q).col('#b4b8c2').mat(METALLO).lucido(.9))
        O.append(rigido(unisci(H), 'testa'))
    return unisci(O)
# ---- giacca -------------------------------------------------------------------------------------------------------------------
def cubo(w, h, d): return lastra(rett(w, h), d, 0, retro=False)
def piatto(poly, h, bev=0.): return lastra(poly, h, bev, retro=False)
def cappuccio(k):
    """bordo largo attorno al collo, aperto davanti, con la fodera nera all'interno e il sacco che cade dietro"""
    P = curva([(.040, .664, .119), (.062, .700, .117), (.094, .736, .094), (.121, .760, .042), (.125, .780, -.040), (.080, .792, -.112), (0, .795, -.138)], 4); r = np.interp(np.linspace(0, 1, len(P)), [0, .17, .34, .5, .68, .84, 1], [.011, .019, .029, .038, .043, .046, .046])
    def f(p):
        q = ax(p); d = np.full(len(p), 1e9)
        for i in range(len(P) - 1): d = np.minimum(d, dcap(q, P[i], P[i + 1], r[i], r[i + 1]))
        return smin(d, smax(dell(p, (0, .728, -.150), (.136, .100, .066)), -dcap(p, (0, .70, -.01), (0, .95, -.01), .070, .110), .02), .035)
    m = rid(scol(f, (-.19, .62, -.24), (.19, .87, .16), .0088), (1000, 420, 160)[k]).col(BIANCO).mat(STOFFA)
    def dentro(p): q = ax(p); i = np.argmin(np.linalg.norm(q[:, None] - P[None], axis=2), 1); c = P[i]; o = c - np.array([0, 0, -.012]); o[:, 1] = 0; return np.sum((q - c) * (norm(o) * .86 + V3(0, -.50, 0)), 1) + r[i] * .12
    m = dipingi(m, dentro, lambda q: q.col('#1f1f23').mat(STOFFA)) if k < 2 else m; w = ss(-.03, -.13, m.p[:, 2]) * .6; return lega(m, {'sch': w, 'petto': 1 - w})
def giacca(k):
    m = rid(scol(d_giacca, (-.42, .36, -.19), (.42, .79, .18), .0088), (2300, 800, 340)[k]); m = tieni(m, lambda p: (ax(p) - B2) @ D2 + .004); m.col(BIANCO).mat(STOFFA)
    if k == 2: q = (np.abs(m.p[:, 0]) < aper(m.p[:, 1]) + .012) & (m.p[:, 2] > .0); m.c[q] = hx(NERO) # da lontano l'apertura si chiude: la si dipinge
    f = lambda p: smin(d_tronco(p), d_manica(p), .036); L = [pesi(m)]; o = []; se = (5, 4, 4)[k]; st = lambda pz, x, y, g=0, mx=.030: stendi(pz, f, x, y, g, mx); neon = lambda q, l=.55: q.col(NEON).mat(PIENO).luce(l)
    if k < 2: # cuciture e profili accesi della spalla
        cu = lambda P: o.append(cordone(P, d_giacca, .0017, 3 if k else 4, .0, 2).col(BIANCO).lum(.60).mat(PIENO))
        for s_ in (1, -1):
            Z = V3(s_, 1, 1); cu(np.array([(.046, .5725, .128), (.100, .5725, .118), (.146, .5725, .085)]) * Z); cu(np.array([(.056, .4230, .128), (.112, .4230, .112), (.166, .4230, .03), (.160, .4230, -.05), (.10, .4230, -.12), (0, .4230, -.145)]) * Z)
            o.append(neon(cordone(np.array([(.180, .714, .010), (.176, .694, .042), (.168, .670, .068), (.162, .646, .084), (.160, .622, .092)]) * Z, f, .0044, se, .001, 3))); o.append(neon(cordone(np.array([(.180, .714, -.028), (.174, .692, -.062), (.166, .664, -.088), (.160, .632, -.104)]) * Z, f, .0040, se, .001, 3), .45))
    # arco luminoso con la stella
    def arcata(R1, R2, giu): a = np.radians(np.linspace(0, 180, (14, 9, 6)[k])); return np.r_[[(R1, -giu)], np.c_[np.cos(a) * R1, np.sin(a) * R1], [(-R1, -giu), (-R2, -giu)], np.c_[np.cos(a[::-1]) * R2, np.sin(a[::-1]) * R2], [(R2, -giu)]]
    X, Y = -.0935, .6335; o.append(neon(st(piatto(arcata(.0555, .0270, .0555), .0044, .0012), X, Y, 0, .022))); o.append(st(piatto(arcata(.0515, .0425, .0535), .0058), X, Y, 0, .022).col(LUCE_).mat(PIENO).luce(1.))
    if k == 0: o.append(st(piatto(arcata(.0365, .0320, .0535), .0056), X, Y, 0, .022).col(LUCE_).mat(PIENO).luce(.85))
    if k < 2:
        o.append(neon(st(piatto(stella(.0245, .34), .0072, .0010), X + .020, Y - .010, 6, .02), .7)); o.append(st(piatto(stella(.0172, .32), .0086), X + .020, Y - .010, 6, .02).col('#dffaf6').mat(PIENO).luce(.75))
        # petto a destra: riga e bretellina accese
        o.append(neon(st(piatto(rett(.0062, .098), .0036), .0480, .621, 4))); o.append(neon(cordone([(.052, .572, .12), (.057, .552, .12), (.066, .527, .12)], f, .0026, 4, .001, 2))); o.append(neon(st(piatto(rett(.0120, .060, .003, 1), .0050, .0010), .092, .712, 22), .45)); o.append(st(piatto(rett(.0150, .024, .002, 1), .0060, .0010), .070, .655).col(NERO).mat(STOFFA))
        for s_ in (1, -1): # tasche: riquadro, fascia nera obliqua con la stella, linguetta turchese
            g = 46 * s_; o.append(st(piatto(rett(.070, .092, .013, 2), .0034, .0014), s_ * .106, .474).col(BIANCO).mat(STOFFA).lum(.99)); o.append(st(piatto(rett(.0265, .082, .004, 2), .0060, .0016), s_ * .1270, .5165, g, .02).col(NERO).mat(STOFFA)); y = .5245; x = s_ * .1105
            if k == 0:
                o.append(st(piatto(stella(.0108, .40, 5), .0074), s_ * .1420, .5040, 10, 0).col('#e8eaef').mat(METALLO).lucido(.8)); q = st(cubo(.0110, .0200, .0055).tr(0, 0, .0060), x, y, 0, 0); o.append(q.col('#8b9099').mat(METALLO).lucido(.9)); q = st(tubo([(0, .010, .009), (0, -.030, .012)], [.0050, .0078], 6), x, y - .026, 0, 0); o.append(neon(q, .35))
            else: o.append(neon(st(cubo(.012, .042, .009), x, y - .034, 0, 0), .35))
    # cerniera
    y = np.linspace(.396, .672, (21, 7, 4)[k])
    for s_ in (1, -1):
        X_ = s_ * (aper(y) - .001); Z_ = fronte(d_giacca, s_ * (aper(y) + .012), y) - .010
        if k == 0:
            for i in range(len(y)): o.append(cubo(.0092, .0068, .0070).tr(X_[i], y[i], Z_[i] - .001).col('#a3a8b0').mat(METALLO).lucido(.9))
        o.append(tubo(np.c_[X_ + s_ * .003, y, Z_ - .002], .0045 if k == 0 else .0060, 4, False).col('#3a3d44' if k == 0 else '#8d929b').mat(PIENO))
    if k == 0: Z = fronte(d_giacca, [aper(.392) + .010], [.400])[0]; x = aper(.392) + .003; o.append(cubo(.0150, .026, .011).tr(x, .403, Z - .004).col('#8f949e').mat(METALLO).lucido(.9)); a = np.linspace(0, 2 * math.pi, 12, False); o.append(tubo(np.c_[x + np.sin(a) * .0088, .372 + np.cos(a) * .0180, np.full(12, Z + .003)], .0028, 5, False, True).col('#8f949e').mat(METALLO).lucido(.9))
    if k < 2: o.append(st(piatto(rett(.031, .032, .002, 1), .0034), .117, .405).col(NERO).mat(PIENO))
    if k == 0: o.append(st(cubo(.0150, .0025, .0042), .117, .4115, 0, 0).col('#d7dae0').mat(PIENO)); o.append(st(cubo(.0190, .0025, .0042), .117, .4045, 0, 0).col('#d7dae0').mat(PIENO)); o.append(st(tornio([(.0062, 0), (.0062, .002), (.0040, .0040), (0, .0040)], 8).rot('x', 90), .081, .406, 0, 0).col('#5f646d').mat(METALLO).lucido(.9))
    L.append(pesi(unisci(o), 'b'))
    # polsini: fascia bianca, linguetta e anello turchesi
    fp = lambda p: np.linalg.norm(np.cross(ax(p) - B2, D2), axis=1) - .0690
    for s_ in (1, -1):
        Z = V3(s_, 1, 1); d = D2 * Z; c = B2 * Z; a = 'avS' if s_ > 0 else 'avD'; q = [anello_asse(c - d * .012, d, .0555, .0125, (16, 10, 7)[k], (6, 5, 4)[k], 1.75).col(BIANCO).mat(STOFFA), neon(anello_asse(c + d * .011, d, .0535, .0092, (16, 10, 7)[k], (6, 4, 4)[k]), .40)]
        if k < 2: q.append(neon(avvolgi(piatto(rett(.046, .023, .004, 1), .0040, .0012), s_, B1, B2, .905, 58, fp, .024), .5))
        L.append(rigido(unisci(q), a))
    if k < 2: # toppe: sul braccio a sinistra di chi guarda la targa nera con la stella; sull'altro la zip con la cinghia
        T_ = lambda q, s_, a, b, t, an, os_: L.append(rigido(avvolgi(q, s_, a, b, t, an, d_manica, .026), os_)); T_(neon(piatto(rett(.066, .072, .005, 1), .0040, .0012), .5), -1, B0, B1, .56, 40, 'brD'); T_(piatto(rett(.056, .062, .005, 1), .0085, .0020).col(NERO).mat(STOFFA), -1, B0, B1, .56, 38, 'brD'); T_(piatto(stella(.0165, .28), .0098).col('#eceef3').mat(METALLO).lucido(.7), -1, B0, B1, .56, 40, 'brD')
        T_(piatto(rett(.044, .084, .007, 1), .0038, .0014).col(BIANCO).mat(STOFFA).lum(.97), 1, B0, B1, .56, 40, 'brS'); T_(piatto(rett(.022, .078, .003, 1), .0075, .0016).col(NERO).mat(STOFFA), 1, B0, B1, .58, 38, 'brS'); T_(cubo(.010, .024, .0110).col('#a3a8b2').mat(METALLO).lucido(.9), 1, B0, B1, .44, 38, 'brS'); T_(piatto(rett(.016, .054, .004, 1), .0070, .0016).col(NERO).mat(STOFFA), 1, B1, B2, .16, 34, 'avS')
        for s_ in (1, -1): # la riga accesa che scende lungo la manica
            fu = norm(V3(-D2[1], D2[0], 0)); Q = np.array([B1 + D2 * t + fu * .07 + V3(0, 0, .012 * math.sin(t * 60)) for t in np.linspace(-.030, .092, 5)]) * V3(s_, 1, 1); L.append(pesi(neon(cordone(Q, d_manica, .0046, se, .001, 3), .5), 'm'))
    # lacci intrecciati
    for s_ in (1, -1):
        x = s_ * .0835; q = []; Q = curva([(x, .738, .122), (x * 1.01, .710, .138), (x * 1.02, .660, .136), (x * 1.02, .612, .132)], (6, 3, 2)[k]); Q[:, 2] = np.maximum(Q[:, 2], fronte(f, Q[:, 0], Q[:, 1]) + .010)
        if k == 0: # due trefoli che si avvolgono
            t = np.linspace(0, 1, len(Q)) * math.pi * 8.5
            for h in (0, math.pi): q.append(tubo(Q + np.c_[np.sin(t + h) * .0038, np.zeros(len(Q)), np.cos(t + h) * .0034], .0054, 4, False).col('#f2efea').mat(LANA))
        else: q.append(tubo(Q, .0078, 4, False).col('#f2efea').mat(LANA))
        if k < 2: q.append(tubo([Q[-1] + V3(0, .004, 0), Q[-1] - V3(0, .022, 0)], .0072, 6).col('#1c1c20').mat(PIENO).lucido(.6))
        if k == 0: a = np.linspace(0, 2 * math.pi, 9, False); q.append(tubo(np.c_[x + np.sin(a) * .0088, .741 + np.cos(a) * .0088, np.full(9, .1205)], .0034, 4, False, True).col('#55585f').mat(METALLO).lucido(.8))
        L.append(rigido(unisci(q), 'petto'))
    return unisci(L)
def maglia(k):
    m = rid(scol(d_maglia, (-.18, .36, -.02), (.18, .78, .15), .011), (420, 200, 90)[k]); m = tieni(m, lambda p: np.maximum(np.maximum(np.abs(p[:, 0]) - .100, .01 - p[:, 2]), .418 - p[:, 1])); m.col(NERO).mat(STOFFA); L = [m]
    if k < 2: L.append(cordone([(-.085, .448, .10), (0, .448, .11), (.085, .448, .10)], d_maglia, .0018, 4, 0, 4).col('#131315').mat(PIENO))
    a = np.linspace(0, 2 * math.pi, (16, 10, 8)[k], False); L.append(tubo(np.c_[np.sin(a) * .067, .7265 - np.cos(a) * .010, -.008 + np.cos(a) * .080], .0090, (5, 4, 4)[k], False, True).col('#2f2e32').mat(STOFFA)); return pesi(unisci(L), 'b')
# ---- pantaloni e scarpe -----------------------------------------------------------------------------------------------------------
def pantaloni(k):
    m = rid(scol(d_pant, (-.23, .13, -.15), (.23, .50, .15), .0096), (1300, 520, 220)[k]); m = tieni(m, lambda p: p[:, 1] - .452); m.col(NERO).mat(STOFFA); L = [m]; g = lambda q, s_, t, an, mx=.028: L.append(avvolgi(q, s_, G0, G1, t, an, d_pant, mx, .084))
    if k < 2: L.append(cordone([(0, .425, .12), (0, .395, .12), (0, .350, .11)], d_pant, .0017, 4, 0, 2).col('#141416').mat(PIENO))
    for s_ in (1, -1):
        c = (G2 + [0, .024, 0]) * V3(s_, 1, 1); L.append(anello_asse(c, (0, 1, 0), .0530, .0150, (16, 10, 7)[k], (6, 5, 4)[k], 1.35).col(NERO).mat(STOFFA).lum(1.10)) # polsino alla caviglia
        if k < 2: # tascone con la patta, un poco girato in avanti
            g(piatto(rett(.088, .092, .010, 2), .0150, .0045).col(NERO).mat(STOFFA).lum(1.12), s_, .86, 30); g(piatto(rett(.094, .032, .006, 1), .0195, .0030).col(NERO).mat(STOFFA).lum(1.24), s_, .55, 30); g(cubo(.0065, .0220, .0175).col(NEON).mat(PIENO).luce(.5), s_, 1.12, 52, 0)
            if s_ < 0: g(cubo(.0200, .0070, .0165).col(NEON).mat(PIENO).luce(.5), s_, 1.19, 12, 0)
    if k < 2: # cinghietta con l'anello
        x = -.112; L.append(stendi(piatto(rett(.021, .058, .003, 1), .0052, .0012), d_pant, x, .368, 0, .03).col(NERO).mat(STOFFA).lum(1.30)); z = fronte(d_pant, [x], [.328])[0]; a = np.linspace(0, 2 * math.pi, 14, False); L.append(tubo(np.c_[x + np.sin(a) * .0165, .326 + np.cos(a) * .0150, np.full(14, z + .010)], .0032, 5 if k == 0 else 4, False, True).col('#c4c8d1').mat(METALLO).lucido(.95))
    return pesi(unisci(L), 'g')
def pianta(x, z, r=0): # orma della scarpa
    P = np.c_[x, np.zeros(len(x)), z]; return smin(smin(dell(P, (.004, 0, .078), (.066 + r, 1, .074 + r)), dell(P, (0, 0, -.048), (.055 + r, 1, .054 + r)), .05), dcap(P, (.002, 0, -.04), (.004, 0, .07), .050 + r, .058 + r), .02)
def _colletto(z): return .137 - .012 * np.exp(-((z + .030) / .022) ** 2) + .008 * ss(-.060, -.085, z)
def d_tomaia(p):
    x, y, z = p.T; d = smin(dell(p, (.003, .036, .080), (.0605, .038, .066)), dell(p, (0, .062, -.050), (.0500, .092, .048)), .05); d = smin(d, dcap(p, (.001, .058, .046), (0, .094, -.004), .044, .046), .035); d = smax(d, y - _colletto(z), .010); return smax(d, -dcap(p, (0, .118, -.026), (0, .22, -.030), .036, .044), .008)
def scarpa(k):
    L = []; so = rid(scol(lambda p: smax(pianta(p[:, 0], p[:, 2]), np.abs(p[:, 1] - .0185) - .0185, .012), (-.08, -.006, -.12), (.09, .045, .17), .0078), (260, 130, 60)[k]).col('#efebe5').mat(PIENO); g = d_tomaia
    if k < 2: so = dipingi(so, lambda p: np.maximum(p[:, 2] + .040, .012 - p[:, 1]), lambda q: q.col(NEON).luce(.30))
    if k == 0: a = np.linspace(0, 2 * math.pi, 26, False); Q = np.c_[np.sin(a) * .064, np.full(26, .0245), .016 + np.cos(a) * .125]; L.append(cordone(Q, lambda p: smax(pianta(p[:, 0], p[:, 2]), np.abs(p[:, 1] - .0245) - .5, .001), .0013, 3, 0, 1, True).col('#a9a49d').mat(PIENO))
    L.append(so); t = rid(scol(g, (-.08, .02, -.12), (.08, .17, .16), .0074), (520, 240, 110)[k]); t = tieni(t, lambda p: .030 - p[:, 1]); t.col(BIANCO).mat(PIENO).lum(1.01)
    if k < 2: t = dipingi(t, lambda p: p[:, 2] + .062 + .42 * (p[:, 1] - .05), lambda q: q.col(NEON).luce(.25)); t = dipingi(t, lambda p: np.where((np.abs(p[:, 0]) > .02) & (p[:, 1] < .100), np.abs(p[:, 2] - .050 + .50 * (p[:, 1] - .05)) - .0085, 1), lambda q: q.col(NEON).luce(.25))
    L.append(t); v = lambda P, r=.0014, c=.66, n=3: L.append(cordone(P, g, r, 3, 0, n).col(BIANCO).lum(c).mat(PIENO))
    def su(x, z): # punto sul collo del piede, visto dall'alto
        lo, hi = .03, .17
        for _ in range(26): m = (lo + hi) / 2; lo, hi = (m, hi) if g(V3(x, m, z)[None])[0] < 0 else (lo, m)
        return V3(x, lo, z)
    if k == 0: # cuciture della punta, forellini, rinforzo dei lacci
        a = np.radians(np.linspace(-78, 78, 9)); v([su(math.sin(q) * .046, .070 + math.cos(q) * .046) for q in a], n=2)
        for s_ in (1, -1): v([su(s_ * .030, .078), su(s_ * .036, .050), su(s_ * .040, .022)] + [V3(s_ * .046, .112, -.004)], n=2)
        for x, z in ((0, .104), (.014, .102), (-.014, .102), (.026, .094), (-.026, .094), (.007, .093), (-.007, .093), (.019, .086), (-.019, .086), (0, .083)): c = su(x, z); n_ = gradn(g, c[None], .004)[0]; q = piatto(stella(.0019, .92, 3), .0004); L.append(_tela(q, np.tile(c, (len(q.p), 1)) + q.p * [1, 0, 0] + np.c_[np.zeros(len(q.p)), np.zeros(len(q.p)), -q.p[:, 1]], np.tile(n_, (len(q.p), 1))).col('#8d8a88').mat(PIENO))
    # linguetta imbottita con l'etichetta accesa
    lg = rid(scol(lambda p: dbox(p, (0, .118, .012), (.029, .040, .0085), .008), (-.04, .07, -.01), (.04, .17, .04), .0075), (70, 40, 20)[k]).rot('x', -20, (0, .10, .012)).tr(0, .010, .010).col(BIANCO).mat(PIENO).lum(1.01); L.append(lg)
    if k < 2: L.append(piatto(rett(.033, .015, .003, 1), .0030, .0008).rot('x', -20).tr(0, .1530, .0165).col(NEON).mat(PIENO).luce(.55))
    B_ = lambda Q, r=.0047, n=3: L.append(tubo(curva(Q, n), r, 4, False).col('#f7f4ef').mat(PIENO))
    if k == 0: # lacci incrociati e fiocco
        up = V3(0, .0040, .0010); zz = (.074, .058, .042, .026)
        for i, z in enumerate(zz):
            x = .023 + i * .003
            for s_ in (1, -1): B_([su(-s_ * x, z) + up * .4, su(-s_ * x * .3, z - .005) + up * (1.6 if s_ > 0 else 1.0), su(s_ * x * .4, z - .010) + up * (1.6 if s_ > 0 else 1.0), su(s_ * x, z - .015) + up * .4], n=2)
        c = su(0, .012) + V3(0, .010, .011)
        for s_ in (1, -1):
            B_([c, c + V3(s_ * .022, .007, .004), c + V3(s_ * .044, -.006, .002), c + V3(s_ * .050, -.022, .002), c + V3(s_ * .030, -.017, .008), c + V3(0, -.003, .005)], .0046); B_([c, c + V3(s_ * .016, -.012, .012), c + V3(s_ * .032, -.036, .013), c + V3(s_ * .043, -.052, .006)], .0040, 2)
        L.append(sfera(.0085, 7, an=5).tr(*c).col('#f7f4ef').mat(PIENO))
    elif k == 1:
        for i, z in enumerate((.066, .044, .022)): x = .026 + i * .003; B_([su(-x, z), su(0, z - .004) + V3(0, .004, 0), su(x, z)], .0055, 1)
        c = su(0, .012) + V3(0, .010, .011); B_([c + V3(-.048, -.016, .002), c + V3(-.024, .003, .003), c + V3(.024, .003, .003), c + V3(.048, -.016, .002)], .0055, 1)
    if k < 2: # stella nera sui fianchi
        for s_ in (1, -1):
            st = piatto(stella(.0235, .28), .0032, .0006); st = st.suddividi(.014) if k == 0 else st; st.p[:, 0] *= .74; Z = .013 - st.p[:, 0] * s_; Y = .068 + st.p[:, 1]; X = np.abs(fronte(lambda p: g(np.c_[p[:, 2] * s_, p[:, 1], p[:, 0]]), Z, Y, .12, .0)) * s_; P = np.c_[X, Y, Z]; N = gradn(g, P, .008); R = norm(np.cross(V3(0, 1, 0), N)); U = np.cross(N, R); h = st.p[:, 2:3]; n = st.n; st.n = norm(R * n[:, :1] + U * n[:, 1:2] + N * n[:, 2:3]); st.p = P + N * h; L.append(st.col('#1d1d22').mat(PIENO).lucido(.4))
    L.append(tubo(np.c_[np.zeros(2), [.105, .150], [-.024, -.020]], .038, (9, 7, 5)[k], False).col(PELLE).mat(CARTA)) # caviglia
    z = np.concatenate([np.linspace(.012, -.092, (7, 5, 4)[k]), np.linspace(-.092, .012, (7, 5, 4)[k])[1:-1]]); a = np.linspace(0, 2 * math.pi, (14, 9, 6)[k], False); Q = np.c_[np.sin(a) * .0430, np.zeros(len(a)), -.036 + np.cos(a) * .0470]; Q[:, 1] = _colletto(Q[:, 2]) - .001; L.append(tubo(Q, .0072, (5, 4, 3)[k], False, True).col(NEON).mat(PIENO).luce(.25)) # bordo
    return unisci(L)
def scarpe(k):
    O = []
    for s in (1, -1):
        m = scarpa(k); m = m if s > 0 else _sx(m); m.rot('y', 23 * s); m.tr(G2[0] * s, 0, .004); y = m.p[:, 1]; g = ss(.115, .150, y); O.append(lega(m, {'pi' + ('S' if s > 0 else 'D'): 1 - g, 'gi' + ('S' if s > 0 else 'D'): g}))
    return unisci(O)
# ---- mani ----------------------------------------------------------------------------------------------------------------------
PALMO = norm(V3(-.82, -.57, 0) - D2 * (V3(-.82, -.57, 0) @ D2)); LARGO = np.cross(D2, PALMO); LARGO = LARGO * np.sign(LARGO[2])
def d_mano(p):
    q = (ax(p) - B2) / 1.12; l = np.c_[q @ D2, q @ PALMO, q @ LARGO]; d = smin(dcap(l, (-.04, 0, 0), (.010, 0, 0), .034, .035), dell(l, (.040, .000, .000), (.042, .029, .041)), .022)
    for i, b in enumerate((-.0320, -.0108, .0108, .0315)): e = (.007, .001, .000, .004)[i]; f = np.minimum(dcap(l, (.050 - e, -.006, b), (.076 - e, .002, b), .0150, .0148), np.minimum(dcap(l, (.076 - e, .002, b), (.081 - e, .026, b * .96), .0148, .0140), dcap(l, (.081 - e, .026, b * .96), (.062 - e, .038, b * .94), .0140, .0125))); d = smin(d, f, .0040)
    t = np.minimum(dcap(l, (.012, .008, .030), (.040, .022, .049), .0185, .0165), dcap(l, (.040, .022, .049), (.066, .034, .041), .0165, .0140)); return smin(d, t, .006) * 1.12
def mani(k):
    m = rid(scol(d_mano, (.19, .27, -.10), (.43, .53, .14), .0050), (760, 260, 80)[k]); m = tieni(m, lambda p: -((p - B2) @ D2 + .020)); m.col(PELLE).mat(CARTA); q = m.p - B2; m.c = m.c * (1 - .13 * ss(.050, .105, q @ D2)[:, None] * V3(.12, .75, .85)); m = unisci([m, m.specchio()]); x = m.p[:, 0] > 0; s = ss(-.022, .006, (ax(m.p) - B2) @ D2); return lega(m, {'co4': s * x, 'avS': (1 - s) * x, 'co3': s * ~x, 'avD': (1 - s) * ~x})
# mano aperta: palmo in avanti e pollice in fuori con il braccio giù; alzando il braccio diventa il saluto
NF = norm(V3(0, 0, 1.) - D2 * D2[2]); WF = np.cross(D2, NF); WF = WF * np.sign(WF[0])
def d_aperta(p):
    q = (ax(p) - B2) / 1.12; l = np.c_[q @ D2, q @ NF, q @ WF]; d = smin(dcap(l, (-.04, 0, 0), (.012, 0, 0), .033, .031), dell(l, (.044, -.001, .000), (.040, .0205, .0385)), .022)
    for b, g, n, r in ((-.0300, -15, .034, .0118), (-.0105, -5, .044, .0126), (.0100, 4, .047, .0128), (.0295, 13, .040, .0124)): c = V3(.066, 0, b); d = smin(d, dcap(l, c, c + V3(math.cos(math.radians(g)), .12, math.sin(math.radians(g))) * n, r + .001, r), .0065)
    return smin(d, dcap(l, (.016, .003, .024), (.050, .012, .064), .0165, .0135), .011) * 1.12
def aperte(k):
    m = rid(scol(d_aperta, (.16, .24, -.08), (.45, .53, .13), .0048), (520, 200, 60)[k]); m = tieni(m, lambda p: -((p - B2) @ D2 + .020)); m.col(PELLE).mat(CARTA); q = m.p - B2; m.c = m.c * (1 - .12 * (ss(.085, .125, q @ D2) + .6 * ss(.0, .02, q @ NF) * ss(.02, .05, q @ D2))[:, None] * V3(.10, .72, .80)); return unisci([rigido(m.copia(), 'co2'), rigido(m.specchio(), 'co1')])
PARTI = dict(testa=testa, capelli=capelli, cappuccio=cappuccio, giacca=giacca, maglia=maglia, pantaloni=pantaloni, scarpe=scarpe, mani=mani, aperte=aperte)
def _uno(a): n, k = a; return a, PARTI[n](k)
def tutto(solo=None):
    import multiprocessing as mp
    J = [(n, k) for k in range(3) for n in PARTI if not solo or n in solo]
    with mp.get_context('fork').Pool(4) as q: R = dict(q.imap_unordered(_uno, J, 1))
    O = []
    for k in range(3): P = [R[n, k] for n in PARTI if (n, k) in R]; print(k, {n: len(R[n, k].t) for n in PARTI if (n, k) in R}, sum(len(m.t) for m in P)); O.append((unisci(P[:-1] if len(P) > 1 else P), P[-1] if len(P) > 1 else None))
    return O
def _ombra(z): f = lambda m, d: ao(m, d, 56, suolo=False, passo=.0005, mxs=4, su=.005, forza=.88, liscio=1); return unisci([f(z[0], .40)] + ([f(z[1], .06)] if z[1] is not None else [])) # le mani aperte stanno dove sta il pugno: si ombreggiano a parte
if __name__ == '__main__':
    import time, multiprocessing as mp; t0 = time.time(); L = tutto(sys.argv[2].split(',') if len(sys.argv) > 2 else None); print(round(time.time() - t0, 1), 's modelli')
    with mp.get_context('fork').Pool(3) as q: L = q.map(_ombra, L)
    A = Pacco(); A.dati('ossa', OSSA.astype('f4'), padre=PADRE_R, nomi=NOMI); A.mesh('testa', *L, reticolo=RET); print(A.scrivi(sys.argv[1]), round(time.time() - t0, 1), 's')
