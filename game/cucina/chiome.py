# Le acconciature: frange (capF), tagli (capD), code e ciuffi (capX), barbe. Si combinano liberamente fra loro.
# Coordinate in metri attorno alla testa: x a sinistra del personaggio, cima dei capelli a 1.36, occhi a .97, mento a .80.
from persone import *
from persone import _pelo, _pa, _sx, _seme
import ragazzo as R
ID = lambda x, y: (x, y)
def pc(nome, f, sf='capo', dist=.24, forza=.70, **e): pz(nome, f, sf, dist, forza, capelli=1, **e)
class Ch(Chioma):
    def f(s, U, W, **q): q.setdefault('piega', 3.6); s.traccia(U, W, I=ID, **q)
    def fila(s, az, t0, t1, W, su, fuori, *a, **q): f = ss(.0, .5, math.cos(math.radians(az))); q.setdefault('piega', 4.2 + 3. * f); super().fila(az, t0, t1, W, su - .008 * f, fuori * (1 - .6 * f), *a, **q)
    def diretta(s, C, W, om=1., sp=.50, liv=2, r=.70, gu=0., **q):
        if s.k > liv: _seme[0] += 1; return
        q.setdefault('lati', s.lati); q.setdefault('piega', 3.); s.L.append(ciocca(np.asarray(C, 'f8'), W, s.k, sp, om, r, gu, **q))
    def cade(s, az, y1, W, su=.004, onda=0., fuori=0., fase=0., om=1., liv=2, stringe=0., n=11, **q):
        """ciocca lunga: parte dal vortice, passa sulla massa e cade fino a y1; onda = ampiezza, fuori = quanto si apre in fondo"""
        if s.k > liv: _seme[0] += 1; return
        q.setdefault('piega', 3.6 + 3.4 * ss(.10, .55, math.cos(math.radians(az)))); su -= .010 * ss(.0, .45, math.cos(math.radians(az))); a = math.radians(az); d = V3(math.sin(a), 0, math.cos(a)); Y = np.r_[1.315, 1.25, 1.17, np.linspace(1.08, y1, n - 3)]; C = [V3(.03 + d[0] * .04, 1.352, -.03 + d[2] * .04)]; R1 = None
        for y in Y:
            if y >= 1.0:
                lo, hi = 0., .6
                for _ in range(24): m = (lo + hi) / 2; lo, hi = (m, hi) if d_massa0((V3(0, y, -.04) + d * m)[None])[0] < su else (lo, m)
                R1 = lo; r = lo
            else: t = (1.0 - y) / (1.0 - y1); r = R1 * (1 - stringe * t) + fuori * t ** 1.6
            t = np.clip((1.12 - y) / (1.12 - y1), 0, 1); w = onda * math.sin(t * 9.5 + fase) * t ** .6; e = V3(math.cos(a), 0, -math.sin(a)); C.append(V3(0, y, -.04) + d * (r + abs(w) * .3) + e * w)
        q.setdefault('lati', s.lati); q.setdefault('sfuma', .62); q.setdefault('punta', 2.2); q.setdefault('piega', 3.6); q.setdefault('n', Z(s.k, 15, 8, 5)); s.L.append(ciocca(np.array(C), W, s.k, .42, om, .55, 0., **q))
def basette(H, y=.905, W=.044, f=1.): # ciocche davanti alle orecchie, incorniciano il viso
    for s in (1, -1): H.diretta([V3(s * .150, 1.250, .075), V3(s * .234, 1.140, .052), V3(s * .256 * f, 1.040, .044), V3(s * .246 * f, (y + 1.04) / 2, .048), V3(s * .212 * f, y, .058)], W, .98, .50, gu=.55, r=.8)
# ---- frange -------------------------------------------------------------------------------------------------------------------------
def vortice(k):
    """la frangia del ragazzo turchese, ricalcata dal suo disegno"""
    H = Ch(k, (.20, 1., .15), 3); H.lati = Z(k, (6, 2), (3, 1), (2, 1)); D = lambda U, W, su=.004, dz=0., su1=None, ch=1., sp=.46, liv=2, r=.70: H.traccia(U, W, su, dz, su1, ch, sp, liv, r, I=R.I)
    D([(845, 185), (795, 320), (752, 470), (738, 610), (752, 710), (785, 799)], .052, .000, su1=.010); D([(712, 640), (694, 712), (666, 780)], .016, .008, liv=1); D([(735, 200), (625, 370), (590, 510), (616, 630), (664, 744)], .040, .004, su1=.012); D([(705, 185), (570, 300), (508, 430), (480, 570), (464, 702)], .050, .004, su1=.012); D([(610, 185), (430, 320), (350, 480), (328, 630), (344, 735), (386, 818)], .058, .002, su1=.012)
    D([(895, 200), (908, 390), (886, 540), (848, 660), (806, 737)], .046, .004, su1=.012); D([(905, 200), (972, 370), (1008, 530), (1032, 640), (1052, 728)], .050, .002, su1=.012); D([(955, 190), (1098, 380), (1160, 540), (1178, 640)], .050, .000); basette(H, .912, .046)
    D([(925, 195), (1012, 350), (1084, 490), (1160, 594)], .042, .016, su1=.022, ch=1.03, liv=1); D([(705, 180), (575, 250), (492, 340), (443, 442)], .042, .018, su1=.026, ch=1.04, liv=1); D([(620, 235), (460, 385), (355, 460), (240, 498)], .038, .018, dz=-.01, su1=.036, ch=1.03); D([(935, 170), (1088, 260), (1186, 402), (1279, 492)], .038, .018, dz=-.03, ch=1.03, su1=.030)
    D([(850, 168), (735, 192), (655, 292), (640, 410), (668, 515), (728, 604)], .038, .020, ch=1.06, su1=.026); D([(858, 170), (926, 262), (916, 362), (866, 455), (804, 513), (737, 548)], .039, .024, ch=1.05, su1=.028); return lega_capelli(H.fine())
def di_lato(k):
    H = Ch(k, seme=4); f = H.f; basette(H, .925, .040)
    f([(-.10, 1.30), (-.165, 1.21), (-.205, 1.12), (-.222, 1.04), (-.226, .965)], .046, su=.010, su1=.014, om=.96); f([(-.09, 1.28), (-.135, 1.18), (-.168, 1.10), (-.196, 1.03), (-.212, .985)], .036, su=.016, su1=.018)
    f([(-.02, 1.32), (.07, 1.24), (.15, 1.15), (.205, 1.06), (.236, .955)], .052, su=.010, su1=.018, om=.96); f([(-.05, 1.31), (.02, 1.22), (.10, 1.135), (.170, 1.05), (.222, .975)], .052, su=.016, su1=.022); f([(-.07, 1.29), (-.045, 1.19), (.015, 1.11), (.085, 1.05), (.160, 1.005)], .048, su=.020, su1=.026, tinta=1); f([(-.082, 1.275), (-.085, 1.175), (-.050, 1.095), (.010, 1.045), (.078, 1.020)], .040, su=.018, su1=.024); f([(-.088, 1.265), (-.110, 1.165), (-.100, 1.090), (-.060, 1.040), (-.012, 1.020)], .030, su=.016, su1=.022, liv=1)
    f([(-.055, 1.33), (.03, 1.285), (.115, 1.225), (.185, 1.140), (.248, 1.075)], .040, su=.024, su1=.034, om=1.03, liv=1); return lega_capelli(H.fine())
def pari(k):
    H = Ch(k, seme=5); basette(H, .860, .046)
    for i, x in enumerate(np.linspace(-.196, .196, 11)): j = (i * 7 % 5) * .0022; H.f([(x * .30, 1.325), (x * .72, 1.235), (x * .95, 1.13), (x * 1.0, 1.060), (x * 1.0, 1.014 - j + .30 * abs(x) ** 2)], .030, su=.010 + .006 * (i % 2), su1=.014 + .006 * (i % 2), sfuma=.90, punta=3., r=.62, om=.96 + .05 * (i % 3) / 2, tinta=1. if i == 7 else 0.)
    return lega_capelli(H.fine())
def tendina(k):
    H = Ch(k, (0, 1., .16), 6); f = H.f
    for s in (1, -1):
        f([(s * .016, 1.325), (s * .100, 1.235), (s * .172, 1.135), (s * .220, 1.030), (s * .246, .915), (s * .236, .835)], .052, su=.008, su1=.018, om=.97); f([(s * .010, 1.318), (s * .055, 1.205), (s * .108, 1.110), (s * .168, 1.030), (s * .222, .950)], .050, su=.016, su1=.026, tinta=float(s > 0)); f([(s * .006, 1.300), (s * .026, 1.195), (s * .060, 1.110), (s * .112, 1.045), (s * .172, .998)], .036, su=.022, su1=.032, om=1.02); f([(s * .012, 1.335), (s * .115, 1.265), (s * .200, 1.165), (s * .262, 1.060), (s * .300, 1.010)], .040, su=.018, su1=.036, om=1.03, liv=1)
    return lega_capelli(H.fine())
def _sopra(H, x, a0, a1, W, su=.010, alza=0., **q):
    """ciocca che dall'attaccatura va indietro sopra la testa: a0, a1 = gradi (0 davanti, 90 in cima, 180 dietro)"""
    A = np.radians(np.linspace(a0, a1, 7)); C = []
    for i, a in enumerate(A):
        d = norm(V3(x * (1 + .15 * i / 6), math.sin(a), math.cos(a))); lo, hi = 0., .7
        for _ in range(24): m = (lo + hi) / 2; p = C0 + d * m; lo, hi = (m, hi) if min(d_massa0(p[None])[0], d_testa(p[None])[0]) < su + alza * math.sin(i / 6 * math.pi) else (lo, m)
        C.append(C0 + d * lo)
    H.diretta(C, W, **q)
def indietro(k):
    H = Ch(k, seme=7)
    for i, x in enumerate((-.86, -.62, -.40, -.20, 0., .20, .40, .62, .86)): _sopra(H, x, 18 + 26 * abs(x), 128 - 8 * abs(x), .052, .006 + .006 * (i % 2), .014, om=.97 + .05 * (i % 2), r=.80, tinta=1. if i == 5 else 0.)
    for x in (-.72, -.30, .10, .52): _sopra(H, x, 40 + 14 * abs(x), 116, .034, .020, .010, om=1.03, liv=1)
    return lega_capelli(H.fine())
def su_forma(H, f, x, a0, a1, W, su=.004, cen=V3(0, 1.10, -.03), storta=0., n=8, **q):
    """ciocca stesa su una forma f: parte davanti (a0 gradi) e va indietro (a1), storta = quanto scivola di lato"""
    C = []
    for i, a in enumerate(np.radians(np.linspace(a0, a1, n))):
        d = norm(V3(x + storta * (i / (n - 1)) ** 1.5, math.sin(a), math.cos(a))); lo, hi = 0., .7
        for _ in range(26): m = (lo + hi) / 2; lo, hi = (m, hi) if f((cen + d * m)[None])[0] < su else (lo, m)
        C.append(cen + d * lo)
    H.diretta(C, W, **q)
def d_ciuffo(p): return smin(smin(np.minimum(d_massa0(p) + .004, d_testa(p) - .012), dell(p, (.012, 1.315, .092), (.205, .088, .128)), .06), dell(p, (.050, 1.345, .060), (.165, .082, .130)), .05)
def ciuffo_alto(k):
    """ciuffo voluminoso pettinato in su e all'indietro"""
    H = Ch(k, seme=8); base = rid(scol(lambda p: smax(d_ciuffo(p) + .010, 1.150 + .12 * np.maximum(-p[:, 2], 0) - p[:, 1], .03), (-.30, 1.10, -.22), (.30, 1.46, .27), .014), Z(k, 520, 240, 120)); T = norm(V3(.25, .2, -1.) - base.n * (base.n @ V3(.25, .2, -1.))[:, None]); q = base.p - C0; H.L.append(_pelo(base, T, np.c_[q[:, 0] * 8., np.arctan2(q[:, 1], q[:, 2]) * 2.], .84))
    for i, (x, a1, w) in enumerate(((-.80, 92, .056), (-.54, 112, .060), (-.28, 128, .062), (-.03, 136, .062), (.22, 132, .062), (.47, 120, .060), (.72, 102, .056))): su_forma(H, d_ciuffo, x, 9 + 15 * x * x, a1, w, .004 + .007 * (i % 2), storta=.26, om=.97 + .05 * (i % 2), sp=.44, r=.60, n=11, sfuma=.58, punta=2.2, sotto=.040, tinta=1. if i == 3 else 0.)
    for s in (1, -1): su_forma(H, d_ciuffo, s * 1.15, 26, 92, .044, .004, storta=.12 * s, om=.95, liv=1)
    return lega_capelli(H.fine())
_ric = {}
def centri(nome, zona, passo, seme):
    """punti sparsi in modo uniforme sulla massa dei capelli, dove dice zona"""
    if nome not in _ric:
        rg = np.random.default_rng(seme); N = norm(rg.normal(size=(5200, 3))); lo, hi = np.zeros(len(N)), np.full(len(N), .7); g = lambda p: np.minimum(d_massa0(p), d_viso(p) - .010)
        for _ in range(22): m = (lo + hi) / 2; s = g(C0 + N * m[:, None]) < 0; lo, hi = np.where(s, m, lo), np.where(s, hi, m)
        P = C0 + N * lo[:, None]; P = P[zona(P)]; O = [P[0]]; D = np.linalg.norm(P - P[0], axis=1)
        while D.max() > passo: O.append(P[np.argmax(D)]); D = np.minimum(D, np.linalg.norm(P - O[-1], axis=1)) # sempre il punto piu' scoperto: niente vuoti
        O = np.array(O); _ric[nome] = (O, gradn(g, O, .012), passo * (1.02 + .20 * rg.random(len(O))), rg.random(len(O)) * 6.28, np.where(rg.random(len(O)) < .5, 1., -1.))
    return _ric[nome]
def ricciuta(k, nome, zona, passo, n, seme, vx=.0085, g128=.97):
    """nuvola di riccioli: bozzi grandi e morbidi, su ognuno la spirale disegnata dai fili e un solco vero"""
    from scipy.spatial import cKDTree
    C, N, r, fa, vs = centri(nome, zona, passo, seme); K = cKDTree(C); A = norm(np.cross(N, V3(.3, 1., .2))); B_ = np.cross(N, A); w = 2 * math.pi / .042
    def giro(p, i): d = p - C[i]; x, y = np.sum(d * A[i], 1), np.sum(d * B_[i], 1); rh = np.hypot(x, y); return rh, .5 + .5 * np.cos(vs[i] * np.arctan2(y, x) + rh * w + fa[i]), d
    def f(p):
        D, I_ = K.query(p, k=min(5, len(C)), distance_upper_bound=.15); I2 = np.minimum(I_, len(C) - 1); d = D - r[I2]; d[~np.isfinite(d)] = .09; o = d[:, 0]
        for j in range(1, d.shape[1]): o = smin(o, d[:, j], .010)
        i = I2[:, 0]; rh, s, _ = giro(p, i); return smin(o + .0105 * ss(.35, 1, s) * ss(.004, .018, rh) * (1 - ss(r[i] * .74, r[i] * .95, rh)), np.minimum(d_massa(p), d_viso(p)) + .012, .010)
    lo, hi = C.min(0) - .08, C.max(0) + .08; m = rid(scol(f, tuple(lo), tuple(hi), vx), Z(k, *n)); m = tieni(m, lambda p: .004 - d_viso(p)); m = tieni(m, lambda p: K.query(p)[0] - passo * 1.5); i = K.query(m.p)[1]; rh, s, d = giro(m.p, i); T = np.cross(N[i], d) * vs[i][:, None] + 1e-6; s = ss(.35, 1, s) * ss(.004, .018, rh) * (1 - ss(r[i] * .74, r[i] * .95, rh)); al = np.sum(d * N[i], 1) / r[i]
    return _pelo(m, T, np.c_[rh * 22 + i * .37, np.full(len(i), .13) * i], g128 * (1.03 - .24 * s) * (.74 + .26 * ss(-.35, .50, al)), ss(.2, .95, al), (i % 9 == 4) * 1.)
def ricci_davanti(k): return lega_capelli(ricciuta(k, 'F', lambda P: (P[:, 2] > .0) & (P[:, 1] > 1.090 + .10 * np.maximum(.12 - np.abs(P[:, 0]), 0) - .60 * np.maximum(np.abs(P[:, 0]) - .165, 0)) & (P[:, 1] < 1.235), .050, (2300, 820, 190), 9))
def corta(k):
    H = Ch(k, seme=10); f = H.f
    for i, (x0, x1, y1, w) in enumerate(((-.080, -.205, 1.045, .040), (-.060, -.150, 1.060, .038), (-.030, -.085, 1.036, .036), (.000, -.030, 1.066, .034), (.020, .034, 1.040, .036), (.045, .100, 1.062, .036), (.070, .160, 1.040, .038), (.090, .212, 1.050, .040))): xm = (x0 + x1) / 2; f([(x0 * .6, 1.325), (xm * .9, 1.215), (xm * .5 + x1 * .5, 1.125), (x1, y1)], w, su=.008 + .008 * (i % 2), su1=.022 + .010 * (i % 2), om=.97 + .05 * (i % 2), tinta=1. if i == 4 else 0.)
    basette(H, .985, .030); return lega_capelli(H.fine())
def lunga_occhio(k):
    H = Ch(k, seme=11); f = H.f; basette(H, .850, .046)
    f([(-.09, 1.30), (-.160, 1.210), (-.204, 1.120), (-.224, 1.030), (-.226, .940)], .046, su=.010, su1=.014, om=.96); f([(-.08, 1.28), (-.120, 1.175), (-.140, 1.095), (-.165, 1.040), (-.196, 1.000)], .032, su=.016, su1=.022)
    f([(-.04, 1.32), (.080, 1.235), (.170, 1.130), (.216, 1.010), (.214, .880), (.180, .826)], .052, su=.010, su1=.020, om=.97); f([(-.055, 1.305), (.035, 1.210), (.115, 1.110), (.165, 1.000), (.172, .900), (.142, .838)], .050, su=.018, su1=.028, tinta=1); f([(-.070, 1.290), (-.010, 1.190), (.060, 1.100), (.112, 1.010), (.126, .930), (.102, .872)], .044, su=.024, su1=.032); f([(-.078, 1.275), (-.060, 1.175), (-.010, 1.095), (.045, 1.040), (.094, 1.012)], .036, su=.020, su1=.026, liv=1); return lega_capelli(H.fine())
for i, f in enumerate((vortice, di_lato, pari, tendina, indietro, ciuffo_alto, ricci_davanti, corta, lunga_occhio)): pc(f'capF{i + 2}', f)
# ---- tagli: nuca e fianchi ------------------------------------------------------------------------------------------------------------
def _attaccatura(p): x, z = np.abs(p[:, 0]), p[:, 2]; a = ss(.075, -.005, z); b = ss(-.05, -.16, z); return (1.122 - .100 * ss(.08, .20, x)) * (1 - a) + a * (.985 * (1 - b) + .845 * b)
def _cuoio(k, su, y0=None, n=(900, 380, 150)):
    """capelli cortissimi, aderenti alla testa"""
    m = rid(scol(lambda p: d_viso(p) - su, (-.25, .80, -.27), (.25, 1.36, .22), .0125), Z(k, *n)); m = tieni(m, lambda p: np.maximum(_attaccatura(p) + .006 * np.sin(p[:, 0] * 90) - p[:, 1], (p[:, 1] - y0) if y0 else -1.)); q = m.p - C0; T = -V3(0, 1, 0) + m.n * m.n[:, 1:2]; return _pelo(m, T, np.c_[np.arctan2(q[:, 0], q[:, 2]) * 2.2, q[:, 1] * 9.], .80)
def rasati_lati(k):
    """fianchi rasati che sfumano nella massa in cima"""
    su = lambda p: .0065 + .042 * ss(1.105, 1.225, p[:, 1] - .10 * p[:, 2]); m = rid(scol(lambda p: d_viso(p) - su(p), (-.29, .80, -.31), (.29, 1.42, .25), .013), Z(k, 1300, 520, 200)); m = tieni(m, lambda p: _attaccatura(p) + .006 * np.sin(p[:, 0] * 90) - p[:, 1]); q = m.p - C0; t = ss(1.10, 1.24, m.p[:, 1]); T = V3(0, -1, 0) * (1 - t)[:, None] + V3(0, .1, -1.) * t[:, None]; L = [_pelo(m, T - m.n * np.sum(T * m.n, 1)[:, None], np.c_[np.arctan2(q[:, 0], q[:, 2]) * 2., q[:, 1] * 8.], .74 + .16 * t)]; H = Ch(k, seme=12); g = lambda p: d_viso(p) - .046
    for i, (az, t1) in enumerate(((88, 62), (112, 66), (138, 68), (164, 70), (190, 70), (216, 68), (242, 66), (270, 62))): H.fila(az, 8, t1, .060, .010, .010, .97 + .04 * (i % 2), giro=.6, tinta=1. if i == 2 else 0.)
    for az in (100, 150, 200, 254): H.fila(az, 2, 44, .062, .018, .010, 1.03, giro=.6, liv=1)
    return unisci([rigido(unisci(L), 'testa'), lega_capelli(H.fine())])
def ordinati(k):
    H = Ch(k, (.03, 1., .10), 13); B = lambda *a, **q: H.fila(*a, giro=.45, **q)
    for az in (112, 138, 162, 186, 210, 236, 258): B(az, 96, 158, .056, -.004, .006, .93)
    for az in (84, 108, 134, 160, 186, 212, 238, 264, 284): B(az, 62, 126, .062, .000, .008, .97)
    for az in (70, 98, 128, 158, 188, 218, 248, 280): B(az, 26, 88, .066, .006, .010, 1., tinta=1. if az == 128 else 0.)
    for az in (64, 104, 148, 192, 238, 290): B(az, 2, 54, .066, .012, .012, 1.02, liv=1)
    return lega_capelli(H.fine())
def _cortina(k, y1, a0=104, r=1., spessa=.020):
    """il pieno dietro le ciocche lunghe, così fra una e l'altra non si vede attraverso"""
    ax_ = math.radians(a0)
    def f(p):
        y = p[:, 1]; X = .262 * r; Z_ = .222; e = np.hypot(p[:, 0] / X, (p[:, 2] + .040) / Z_); d = np.abs(e - .90) * .235 - spessa; a = np.arctan2(np.abs(p[:, 0]) / X, (p[:, 2] + .040) / Z_); return smax(smax(d, (ax_ - a) * .23, .02), np.maximum(y - 1.06, y1 - y), .02)
    m = rid(scol(f, (-.32, y1 - .03, -.32), (.32, 1.09, .10), .017), Z(k, 420, 190, 80)); q = m.p; return _pelo(m, np.tile(V3(0, -1, 0), (len(q), 1)), np.c_[np.arctan2(q[:, 0], q[:, 2]) * 1.5, q[:, 1] * 6.], .72)
def lega_lunghi(m, giu=.42):
    """i capelli lunghi seguono la testa in alto, oscillano in mezzo e si appoggiano al busto in fondo"""
    p = m.p; y = p[:, 1]; t = ss(1.04, .74, y); pe = ss(.80, .56, y) * giu * ss(.02, -.10, p[:, 2]); o = (t * .85) * (1 - pe); s = ss(-.08, .08, p[:, 0]); return lega(m, {'orS': o * s, 'orD': o * (1 - s), 'petto': pe, 'testa': 1 - o - pe})
def caschetto(k):
    H = Ch(k, (0, 1., .10), 14); L = [_cortina(k, .845, 76, 1.0, .026)]
    for i, az in enumerate((78, 98, 119, 140, 161, 180, 199, 220, 241, 262, 282)): H.cade(az, .812 + .010 * (i % 2), .048, .004 + .006 * (i % 2), 0., -.030, om=.96 + .05 * (i % 2), sfuma=.88, punta=3., stringe=.02, tinta=1. if i == 2 else 0.)
    for az in (66, 90, 128, 172, 214, 252, 294): H.cade(az, .90, .046, .014, 0., -.012, om=1.02, liv=1, sfuma=.7)
    return lega_capelli(unisci(L + H.L))
def lunghi_lisci(k):
    H = Ch(k, (0, 1., .10), 15); L = [_cortina(k, .56, 112)]
    for i, az in enumerate((112, 127, 142, 157, 172, 188, 203, 218, 233, 248)): H.cade(az, .455 + .030 * ((i * 3) % 4) / 3, .046, .003 + .006 * (i % 2), 0., .010, om=.96 + .05 * (i % 2), stringe=.04, tinta=1. if i == 3 else 0.)
    for i, az in enumerate((78, 95, 265, 282)): H.cade(az, .765 + .02 * (i % 2), .044, .006, .004, .006, om=.98)
    for s in (1, -1): H.diretta([V3(s * .170, 1.250, .070), V3(s * .246, 1.130, .046), V3(s * .264, 1.000, .040), V3(s * .246, .880, .062), V3(s * .206, .770, .118), V3(s * .182, .660, .150), V3(s * .176, .590, .150)], .036, 1., .46, gu=.5, n=Z(k, 14, 8, 5))
    for az in (100, 134, 165, 196, 226, 260): H.cade(az, .70, .048, .014, 0., .008, om=1.02, liv=1)
    return lega_lunghi(unisci(L + H.L))
def lunghi_mossi(k):
    H = Ch(k, (0, 1., .10), 16); L = [_cortina(k, .58, 110, 1.05)]
    for i, az in enumerate((108, 124, 140, 156, 172, 188, 204, 220, 236, 252)): H.cade(az, .470 + .035 * ((i * 3) % 4) / 3, .052, .006 + .008 * (i % 2), .026, .035, i * 1.7, om=.95 + .06 * (i % 2), tinta=1. if i % 5 == 3 else 0., n=13)
    for i, az in enumerate((74, 92, 268, 286)): H.cade(az, .745 + .02 * (i % 2), .050, .010, .022, .030, i * 2.1, om=.98)
    for s in (1, -1): H.diretta([V3(s * .165, 1.250, .072), V3(s * .250, 1.130, .046), V3(s * .276, 1.010, .040), V3(s * .246, .905, .068), V3(s * .240, .800, .110), V3(s * .196, .710, .150), V3(s * .206, .620, .152)], .040, 1., .48, gu=.5, n=Z(k, 15, 8, 5))
    for i, az in enumerate((98, 132, 165, 198, 230, 262)): H.cade(az, .69, .052, .018, .022, .024, i * 1.3 + 1, om=1.03, liv=1)
    return lega_lunghi(unisci(L + H.L))
def tutti_ricci(k): return lega_capelli(ricciuta(k, 'D', lambda P: (P[:, 1] > .880) & ~((P[:, 2] > .045) & (P[:, 1] < 1.205)) & ~((P[:, 2] > -.040) & (P[:, 1] < 1.050)), .055, (6400, 2100, 480), 17))
def medi(k):
    """taglio medio a punte, sfilato, che arriva alle spalle"""
    H = Ch(k, (.03, 1., .16), 18); L = [_cortina(k, .80, 96, .98)]
    for i, az in enumerate((100, 118, 137, 156, 175, 194, 213, 232, 251)): H.cade(az, .700 + .035 * ((i * 5) % 4) / 3, .044, .002, .008, .030 + .02 * (i % 2), i * 2., om=.93 + .04 * (i % 2), sfuma=.5)
    for i, az in enumerate((76, 92, 268, 284)): H.cade(az, .790, .042, .006, .010, .040, i * 2., om=.97, sfuma=.5)
    for az in (88, 112, 138, 163, 188, 213, 238, 264): H.fila(az, 58, 122, .058, .004, .050, .98)
    for az in (74, 101, 130, 160, 190, 220, 248, 282): H.fila(az, 26, 88, .062, .010, .044, 1.01, tinta=1. if az == 130 else 0.)
    for az in (90, 140, 196, 250): H.fila(az, 4, 58, .064, .014, .034, 1.03, liv=1)
    basette(H, .845, .040); return lega_lunghi(unisci(L + H.L), .15)
def spettinati(k):
    """i fianchi larghi del ragazzo turchese"""
    H = Ch(k, (.20, 1., .15), 19); H.lati = Z(k, (6, 2), (3, 1), (2, 1)); P_ = lambda *q: np.array([V3(*R.I(u, v), z) for u, v, z in q]); A = lambda C, W, ch=1., sp=.60, liv=2, r=.80, gu=1.1: H.libera(C, W, ch, sp, liv, r, gu)
    A(P_((868, 215, .06), (852, 128, .045), (788, 66, .030), (715, 38, .024), (648, 32, .030)), .042, 1.03, .50); A(P_((868, 195, .05), (926, 134, .032), (1002, 121, .020), (1086, 164, .020)), .034, 1.02, .50)
    A(P_((820, 165, .03), (645, 98, .0), (520, 101, -.02), (455, 88, -.03), (424, 53, -.03)), .040, 1.02); A(P_((620, 130, -.02), (500, 138, -.05), (394, 126, -.07)), .024, .96, liv=1); A(P_((640, 150, .03), (440, 196, .0), (300, 264, -.02), (164, 274, -.03)), .050, 1.01); A(P_((480, 250, -.03), (302, 336, -.07), (212, 402, -.09), (150, 460, -.10)), .046, .96, liv=1)
    A(P_((430, 330, .02), (266, 462, -.02), (154, 540, -.04), (90, 555, -.05), (30, 535, -.05)), .056, 1.0); A(P_((340, 450, .01), (236, 608, -.03), (144, 668, -.05), (82, 674, -.06), (26, 656, -.06)), .060, .98); A(P_((300, 580, -.02), (220, 718, -.05), (188, 790, -.06), (157, 845, -.07)), .050, .95); A(P_((300, 640, -.06), (246, 790, -.09), (205, 892, -.10)), .040, .92, liv=1)
    A(P_((950, 172, .02), (1120, 242, -.01), (1226, 370, -.03), (1270, 428, -.04), (1315, 436, -.04)), .044, 1.0); A(P_((1130, 330, -.01), (1216, 500, -.04), (1272, 618, -.05), (1345, 658, -.06)), .056, .98); A(P_((1180, 480, -.02), (1220, 650, -.05), (1252, 738, -.06), (1304, 776, -.07)), .048, .96); A(P_((1176, 620, -.04), (1204, 772, -.07), (1254, 864, -.08)), .042, .94, liv=1)
    for u, v, z, w in ((262, 996, -.110, .034), (326, 1062, -.095, .034), (402, 1086, -.080, .030), (1190, 1002, -.110, .034), (1064, 1078, -.090, .034), (978, 1110, -.080, .030)): x, y = R.I(u, v); A(np.array([V3(x * .82, y + .150, z - .02), V3(x * .92, y + .070, z - .012), V3(x, y, z)]), w, .92, liv=1, gu=.5)
    for az in (122, 142, 161, 180, 199, 218, 238): H.fila(az, 118, 168, .044, -.004, .034, .90)
    for az in (108, 131, 153, 175, 197, 219, 241, 260): H.fila(az, 88, 141, .054, -.002, .046, .93)
    for az in (92, 117, 142, 167, 192, 217, 242, 268): H.fila(az, 58, 114, .060, .002, .050, .97)
    for az in (74, 101, 130, 160, 190, 220, 248, 282): H.fila(az, 28, 88, .064, .007, .044, 1.)
    for az in (88, 128, 168, 208, 250): H.fila(az, 4, 60, .066, .012, .034, 1.03)
    return lega_capelli(H.fine())
pc('capD0', rasati_lati, massa=0); pc('capD2', ordinati); pc('capD3', caschetto); pc('capD4', lunghi_lisci, 'corpo', pende=1); pc('capD5', lunghi_mossi, 'corpo', pende=1); pc('capD6', tutti_ricci); pc('capD7', medi, 'corpo', pende=1); pc('capD8', spettinati)
pc('capD9', lambda k: rigido(_cuoio(k, .009, n=(1100, 460, 170)), 'testa'), massa=0, nuda=1)
# ---- code, trecce, ciuffi ----------------------------------------------------------------------------------------------------------------
def elastico(k, c, asse, r=.030, h=.0125): return st(anello_asse(np.array(c, 'f8'), norm(np.array(asse, 'f8')), r, h, Z(k, 14, 9, 6), Z(k, 6, 5, 4), 1.15), A_, STOFFA)
def molla5(L, pivot, raggio=.10, cap=None):
    m = unisci(L); d = np.linalg.norm(m.p - np.asarray(pivot, 'f8'), axis=1); w = ss(.0, raggio, d); return lega(m, {'co5': w, 'testa': 1 - w})
def molla_lati(m, y0, y1, forza=1.): w = ss(y0, y1, m.p[:, 1]) * forza; s = m.p[:, 0] > 0; return lega(m, {'orS': w * s, 'orD': w * ~s, 'testa': 1 - w})
def antenna(k): H = Ch(k, seme=30); H.lati = Z(k, (8, 3), (4, 1), (2, 1)); H.diretta([V3(.024, 1.330, .030), V3(.004, 1.400, .040), V3(.036, 1.462, .052), V3(.100, 1.474, .062), V3(.150, 1.432, .066)], .026, 1.03, .85, r=.62, n=Z(k, 16, 8, 5)); H.diretta([V3(.026, 1.330, .020), V3(.052, 1.376, .022), V3(.094, 1.392, .028), V3(.128, 1.372, .030)], .018, 1., .8, liv=1); return molla5(H.L, (.024, 1.335, .030))
def _coda(H, c, verso, y1, W=.046, R_=.066, fuori=.105, su=.050, n=7, giu=.66, onda=0.):
    """coda piena: ciocche attorno a un asse che esce dall'elastico c, fa un arco e ricade fino a y1"""
    c = np.asarray(c, 'f8'); v = norm(np.asarray(verso, 'f8') * [1, 0, 1]); e = norm(np.cross(v, V3(0, 1, 0))); h = c[1] - y1
    s_ = lambda o, y: c + v * fuori * o + V3(0, y, 0); X = curva([s_(-.16, -.004), s_(.30, su * .62), s_(.72, su * .92), s_(1.02, su * .30), s_(1.10, -h * .24), s_(1.02, -h * .52), s_(.88, -h * .78), s_(giu, -h)], 6); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]; L /= L[-1]; T = norm(np.gradient(X, axis=0)); F = np.cross(T, np.tile(e, (len(X), 1)))
    rag = R_ * np.interp(L, [0, .05, .16, .42, .74, 1], [.34, .42, .74, 1., .80, .28]); dors = lambda Q: Q - X[np.argmin(np.linalg.norm(Q[:, None] - X[None], axis=2), 1)]; H.diretta(X[1:-2:2], R_ * .70, .86, .92, r=.40, n=Z(H.k, 12, 8, 5), dorso=lambda Q: np.tile(v, (len(Q), 1)), piega=0., sotto=0., sfuma=.6)
    for i in range(n):
        r_ = H.rg.random(4) - .5; a = 2 * math.pi * (i + .25) / n; w = np.sin(L * 8. + i * 2.1) * onda * ss(.2, .6, L); q = X + (e * math.cos(a) + F * math.sin(a)) * (rag * (.66 + .10 * r_[0]))[:, None] + e * w[:, None]; m = max(6, int(len(X) * (.90 + .14 * r_[1]))); m = min(m, len(X)); H.diretta(q[:m:3] if (m - 1) % 3 == 0 else np.r_[q[:m:3], q[m - 1:m]], W * (.92 + .2 * r_[2]), .96 + .06 * (i % 2), .55, r=.42, liv=2 if i % 2 == 0 else 1, n=Z(H.k, 15, 9, 6), sfuma=.52, punta=2., dorso=dors, piega=3., sotto=0., tinta=1. if i == 2 else 0., lati=Z(H.k, (5, 2), (3, 1), (2, 1)))
def codini(k):
    H = Ch(k, seme=31); E = []
    for s in (1, -1): c = V3(s * .232, 1.175, -.085); _coda(H, c, (s * 1., 0, -.22), .735, .040, .056, .098, .034, 6, .80, .010); E.append(elastico(k, c + V3(s * .010, .008, -.002), (s, .30, -.22), .030, .015))
    m = unisci(H.L + E); d = np.minimum(np.linalg.norm(m.p - V3(.232, 1.175, -.085), axis=1), np.linalg.norm(m.p - V3(-.232, 1.175, -.085), axis=1)); w = ss(.02, .13, d); s = m.p[:, 0] > 0; return lega(m, {'orS': w * s, 'orD': w * ~s, 'testa': 1 - w})
def coda_alta(k):
    H = Ch(k, seme=32); c = V3(0, 1.290, -.235); _coda(H, c, (0, 0, -1.), .720, .050, .076, .120, .050, 8, .62, .010)
    for az in (70, 100, 130, 160, 200, 230, 260, 290): a = H.sfer(az, 66, .012); H.diretta([a, (a + c) / 2 + norm((a + c) / 2 - C0) * .022, c + V3(0, 0, .010)], .042, .98, .45, liv=1, sfuma=.9, punta=3.)
    return molla5(H.L + [elastico(k, c + V3(0, .006, -.016), (0, .35, -1), .040, .016)], c, .14)
def _nodo(H, c, r, n=9, fase=0.):
    c = np.asarray(c, 'f8'); up = norm(c - C0); a0 = norm(np.cross(up, V3(1, .1, .2))); b0 = np.cross(up, a0); m = st(sfera(1, Z(H.k, 12, 8, 6), an=Z(H.k, 9, 6, 4)).sc(r * .92, r * .80, r * .92).tr(*c), C_, PELO); H.L.append(_pelo(m, np.cross(norm(m.p - c), up) + 1e-6, np.c_[(m.p - c) @ a0 * 9, (m.p - c) @ b0 * 9], .86))
    for i in range(n):
        f = fase + i * 2 * math.pi / n; t = np.linspace(0, 1, 7); an = f + t * 2.4; h = np.linspace(-.72, .86, 7); q = np.sqrt(np.clip(1 - h ** 2 * .96, .02, 1)); C = c + a0 * (np.cos(an) * q * r)[:, None] + b0 * (np.sin(an) * q * r)[:, None] + up * (h * r * .84)[:, None]; H.diretta(C, r * .46, .95 + .07 * (i % 2), .46, r=.8, sotto=.006, liv=2 if i % 3 == 0 else 1, sfuma=.7)
def chignon(k): H = Ch(k, seme=33); _nodo(H, (0, 1.392, -.130), .088, 9); return molla5(H.L + [elastico(k, (0, 1.330, -.112), (0, 1, -.22), .066, .013)], (0, 1.32, -.11), .16)
def due_chignon(k):
    H = Ch(k, seme=34); E = []
    for s in (1, -1): _nodo(H, (s * .165, 1.342, -.050), .070, 8, s); E.append(elastico(k, V3(s * .140, 1.300, -.046), (s * .62, 1, -.03), .054, .012))
    return rigido(unisci(H.L + E), 'testa')
def _treccia(H, P, W, n, tinta=0.):
    """tre capi intrecciati lungo la curva P"""
    Q = curva(np.array(P, 'f8'), 10); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; t = np.linspace(0, L[-1], n * 6 + 1); Q = np.stack([np.interp(t, L, Q[:, i]) for i in range(3)], 1); T = norm(np.gradient(Q, axis=0)); F = norm(V3(0, .1, 1.) * 1. - T * T[:, 2:3]); B_ = np.cross(T, F); u = np.linspace(0, 1, len(Q)); g = W * (1 - .45 * u)
    for j in range(3):
        a = u * n * math.pi + j * 2 * math.pi / 3; C = Q + B_ * (np.sin(a) * g)[:, None] + F * (np.sin(2 * a) * g * .42)[:, None]; m_ = Z(H.k, n * 5, n * 3, n * 2); q = np.stack([np.interp(np.linspace(0, 1, m_), u, C[:, i]) for i in range(3)], 1); tb = tubo(q, np.interp(np.linspace(0, 1, m_), [0, 1], [W * .72, W * .46]), Z(H.k, 7, 5, 4)); TT = norm(np.gradient(q, axis=0)); i_ = np.argmin(np.linalg.norm(tb.p[:, None] - q[None], axis=2), 1); H.L.append(_pelo(tb, TT[i_], np.c_[(tb.p - q[i_]) @ V3(1, .3, .4) * 9, i_ / m_ * 5 + j], np.clip(.90 + 2.2 * np.sum((tb.p - Q[np.argmin(np.linalg.norm(tb.p[:, None] - Q[None, ::3], axis=2), 1) * 3]) * norm(tb.p - q[i_]), 1), .72, 1.05), ss(.55, 1., i_ / m_), tinta if j == 1 else 0.))
    return Q[-1], T[-1]
def trecce(k):
    H = Ch(k, seme=35); E = []
    for s in (1, -1):
        e, t = _treccia(H, [(s * .222, 1.010, -.080), (s * .258, .900, -.040), (s * .232, .780, .060), (s * .196, .670, .128), (s * .190, .580, .142)], .026, 5, float(s > 0)); E.append(elastico(k, e, t, .018, .0095))
        for i in range(4): a = i * 1.57; H.diretta([e - t * .004, e + t * .030 + V3(math.cos(a) * .014, 0, math.sin(a) * .010), e + t * .068 + V3(math.cos(a) * .008, 0, math.sin(a) * .006)], .017, 1., .7, r=.5, liv=1 if i else 2)
        H.diretta([V3(s * .150, 1.240, -.05), V3(s * .246, 1.120, -.07), V3(s * .232, 1.000, -.080)], .060, .96, .4, sfuma=.9, punta=3.)
    m = unisci(H.L + E); p = m.p; w = ss(1.03, .84, p[:, 1]) * .8; pe = ss(.80, .60, p[:, 1]) * .45; s = p[:, 0] > 0; o = w * (1 - pe); return lega(m, {'orS': o * s, 'orD': o * ~s, 'petto': pe, 'testa': 1 - o - pe})
def codino_basso(k):
    H = Ch(k, seme=36); c = V3(0, .905, -.262); _coda(H, c, (0, 0, -1.), .640, .034, .044, .052, .000, 6, .30, .005)
    for az in (112, 136, 158, 180, 202, 224, 248): a = H.sfer(az, 84, .010); H.diretta([a, (a + c) / 2 + norm((a + c) / 2 - C0) * .012, c + V3(0, 0, .012)], .044, .97, .42, liv=1, sfuma=.9, punta=3.)
    return molla5(H.L + [elastico(k, c + V3(0, -.004, -.008), (0, -.35, -1), .028, .013)], c, .12)
def cresta(k):
    """cresta: punte sovrapposte lungo la mezzeria, dalla fronte alla nuca"""
    H = Ch(k, seme=37); H.lati = Z(k, (4, 2), (3, 1), (2, 1)); X = V3(1, 0, 0)
    for i, a in enumerate(np.radians(np.linspace(20, 166, 11))):
        d = V3(0, math.sin(a), math.cos(a)); g = V3(0, math.cos(a), -math.sin(a)); lo, hi = 0., .5
        for _ in range(24): m = (lo + hi) / 2; lo, hi = (m, hi) if d_viso((C0 + d * m)[None])[0] < 0 else (lo, m)
        b = C0 + d * lo; h = .145 + .062 * math.sin((i + .8) / 11.6 * math.pi)
        for s in (0, 1, -1): r_ = H.rg.random(2) - .5; q = h * (1.06 if s == 0 else .90 + .10 * r_[0]); o = X * s; j = g * (.018 * s * (1 if i % 2 else -1)); H.diretta([b + o * .022 - d * .012 + j, b + o * .032 + d * q * .36 + g * .010 + j, b + o * .020 + d * q * .74 + g * .046 + j, b + o * .004 + d * q + g * .100 + j], .058, .94 + .05 * (i % 2) + .03 * (s == 0), .46, r=.86, liv=2 if s else 1, dorso=lambda Q, z=X * (s or 1): np.tile(z, (len(Q), 1)), piega=0., sotto=0., sfuma=.25, tinta=1. if i % 3 == 1 and s == 0 else 0., tip=(.30, .92))
    return molla5(H.L, C0, .55)
for i, (f, e) in enumerate(((antenna, dict(molla=[.024, 1.335, .030])), (codini, dict(basso=1, lati=[.232, 1.175, -.085], pende=1)), (coda_alta, dict(molla=[0, 1.290, -.235], pende5=1, basso=1)), (chignon, dict(molla=[0, 1.32, -.11])), (trecce, dict(basso=1, pende=1)), (codino_basso, dict(molla=[0, .905, -.262], pende5=1, basso=1)), (due_chignon, {}), (cresta, dict(molla=[0, 1.10, -.03], ferma=1)))): pc(f'capX{i + 2}', f, 'chioma' if i not in (4,) else 'tutto', .18, **e)
# ---- barbe (canale 3: il loro colore) --------------------------------------------------------------------------------------------------------
def _barba(m): c = m.c[:, :1]; m.c = np.repeat(np.clip(c, 0, 1), 3, 1); m.s[:] = A_; return m
def _zona(k, su, dentro, n, lo=(-.23, .76, -.04), hi=(.23, .96, .24), vx=.0085):
    m = rid(scol(lambda p: d_viso(p) - su - .0025 * np.sin(p[:, 0] * 170 + p[:, 1] * 60) * ss(0, .01, su), lo, hi, vx), Z(k, *n)); m = tieni(m, dentro); return _barba(_pelo(m, np.tile(V3(0, -1, .1), (len(m.p), 1)) + m.n * m.n[:, 1:2], np.c_[m.p[:, 0] * 16., m.p[:, 1] * 9.], .92))
_boc = lambda p: np.hypot(p[:, 0] / .052, (p[:, 1] - .868) / .020)
def baffi(k):
    H = Ch(k, seme=40); g = lambda p: d_viso(p)
    for s in (1, -1): X = np.array([.002, .022, .046, .070, .090]) * s; Y = np.array([.8940, .8960, .8900, .8850, .8960]); z = fronte(g, X, Y); H.diretta(np.c_[X, Y, z + .004], .0125, .97, .70, r=.8, gu=1., n=Z(k, 10, 6, 4), lati=Z(k, (4, 1), (2, 1), (2, 1)), sotto=.002, sfuma=.5)
    return rigido(_barba(H.fine()), 'testa')
def pizzetto(k): return rigido(_zona(k, .010, lambda p: np.maximum(np.maximum(np.abs(p[:, 0]) - .034 - .02 * (p[:, 1] - .80) / .05, p[:, 1] - .848), .03 - p[:, 2]), (420, 170, 60), (-.075, .755, .03), (.075, .872, .25), .0070), 'testa')
def barba_piena(k):
    def f(p): x, y = np.abs(p[:, 0]), p[:, 1]; alto = .846 + .30 * np.maximum(x - .075, 0) + .62 * np.maximum(x - .150, 0); return np.maximum(np.maximum(y - alto, 1 - _boc(p)), -.030 - p[:, 2])
    return unisci([rigido(_zona(k, .013, f, (620, 280, 110)), 'testa'), baffi(k)])
def barba_lunga(k):
    H = Ch(k, seme=42)
    for i, x in enumerate((-.150, -.100, -.050, 0., .050, .100, .150)): a = 1 - (x / .17) ** 2; H.diretta([V3(x, .850 + .55 * abs(x) ** 1.4, .170 - 2.4 * x * x), V3(x * 1.02, .790, .186 - 2.8 * x * x), V3(x * .86, .720 + .05 * (1 - a), .190 - 2.2 * x * x), V3(x * .55, .640 + .12 * (1 - a), .186 - 1.5 * x * x)], .036, .95 + .06 * (i % 2), .6, r=.8, gu=.8, sfuma=.4, n=Z(k, 11, 6, 4))
    m = _barba(unisci(H.L)); w = ss(.80, .66, m.p[:, 1]) * .35; return unisci([lega(m, {'testa': 1 - w, 'petto': w}), barba_piena(k)])
for i, f in enumerate((pizzetto, baffi, barba_piena, barba_lunga)): pz(f'bar{i + 2}', f, 'testa', .08, .6)
