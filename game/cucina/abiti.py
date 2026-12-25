# I vestiti delle persone: maglie e giacche (top), pantaloni e gonne (leg), scarpe (fee), guanti (glo). Ogni capo e' cucito sul corpo di persone.py.
# Colori: A principale, B secondo, C terzo (rifiniture), luce, metallo. extra: braccia/gambe = si vede la pelle sotto · intero = porta gia' i pantaloni.
from persone import *
from persone import _sx, _tela, _suola, _coll
import ragazzo as R, persone as P0
from vestiti import giri, su_f, posa, fasce, cristallo, fiocco_f
# ---- strumenti ------------------------------------------------------------------------------------------------------------------------
SI = (1, -1)
def d_corpo(p, su=.006, vita=0., svaso=0., pieghe=1.): x, y = np.abs(p[:, 0]), p[:, 1]; return d_tronco(p) - su - svaso * ss(.58, .42, y) + vita * np.exp(-((y - .525) / .055) ** 2) - pieghe * .0022 * np.sin(y * 74. + x * 30.) * ss(.09, .16, x)
def d_man(p, r0=.0600, r1=.0670, r2=.0630, pieghe=1.): return d_manica_a(p, r0, r1, r2, pieghe)
def d_corta(p, r0=.0600, r1=.0720, L=.112): q = ax(p); return smax(dcap(q, B0, B0 + D1 * (L + .06), r0, r1), (q - B0) @ D1 - L, .010)
def d_gonna(p, y0, y1, r0, r1, sch=.82, onde=0., n=9, c=-.008, e=.9, taglio=.012):
    """campana piena da y0 (raggio r0) a y1 (raggio r1), schiacciata in profondita'"""
    y = p[:, 1]; t = np.clip((y0 - y) / (y0 - y1), 0, 1.3); z = (p[:, 2] - c) / sch; rr = np.hypot(p[:, 0], z); a = np.arctan2(p[:, 0], z); return smax(smax((rr - r0 - (r1 - r0) * t ** e - onde * np.cos(a * n) * t) * .88, y1 - y, taglio), y - y0, .03)
def apri(d, p, lar, k=.012, z0=.05): """apertura davanti: lar = mezza larghezza a ogni altezza"""; return smax(d, -np.maximum(np.abs(p[:, 0]) - lar, z0 - p[:, 2]), k)
def pesi2(m, parti='bm', lungo=None):
    """come pesi, ma il fondo dei capi lunghi segue in parte le cosce"""
    p = m.p; q = ax(p); y = p[:, 1]; sx = ss(-.03, .03, p[:, 0]); AB = norm(D1 + D2); br = np.zeros(len(p)); W = {}
    if 'm' in parti: br = ss(-.030, .034, d_tronco(p) - (d_manica(p) + .004)) * ss(-.085, .015, (q - B0) @ D1) * ss(.095, .150, q[:, 0]) * ss(.36, .42, y + .25 * np.maximum(q[:, 0] - .20, 0) * 4)
    ga = ss(.400, .315, y) * (1 - br) if 'g' in parti else np.zeros(len(p)); tr = 1 - br - ga; a = 1 - ss(.38, .50, y); c = ss(.51, .64, y); go = ss(lungo[0], lungo[1], y) * lungo[2] * tr if lungo else 0.; tr = tr - go; s2x = ss(-.075, .075, p[:, 0]); W['bacino'] = tr * a; W['petto'] = tr * c; W['busto'] = tr * (1 - a - c)
    s1 = ss(-.045, .045, (q - B1) @ AB); s2 = ss(-.022, .016, (q - B2) @ D2) * 0; g1 = ss(.305, .222, y); g2 = ss(.165, .135, y)
    for L, w, wx in (('S', sx, s2x), ('D', 1 - sx, 1 - s2x)): W['br' + L] = br * w * (1 - s1); W['av' + L] = br * w * s1; W['ga' + L] = ga * w * (1 - g1) + go * wx; W['gi' + L] = ga * w * g1 * (1 - g2); W['pi' + L] = ga * w * g1 * g2
    return lega(m, W)
LU = (.42, .20, .60)
def _polso(p): q = ax(p) - B2; return np.minimum(q @ D2 + .004, .098 - np.linalg.norm(q, axis=1)) # taglia solo la manica, non le falde lunghe
def giromanica(k, f, cy, cz, ry, rz, h=.0050, t=A_, om=.9):
    """bordino dove la forma f incontra il foro del braccio"""
    a = np.linspace(0, 2 * math.pi, Z(k, 22, 14, 8), False); lo = np.full(len(a), .05); hi = np.full(len(a), .27); P = lambda u: np.c_[u, cy + np.cos(a) * ry, cz + np.sin(a) * rz]
    for _ in range(24): m = (lo + hi) / 2; g = f(P(m)) < 0; lo = np.where(g, m, lo); hi = np.where(g, hi, m)
    m = st(tubo(P(lo), h, Z(k, 5, 4, 4), False, True), t, STOFFA, om); return [pesi(m, 'bm'), pesi(_sx(m), 'bm')]
def capo(f, k, n, lo=(-.42, .38, -.20), hi=(.42, .79, .19), vx=.0088, polso=True, t=A_, s=STOFFA, om=1.):
    m = st(rid(scol(f, lo, hi, vx), Z(k, *n)), t, s, om); return tieni(m, _polso) if polso else m
def tinto(m, t, polso=0, orlo=0, s=None):
    """colora in modo netto la fine delle maniche (lunga polso) e il fondo del capo (sotto orlo): l'anello che ci sta sopra non lascia bordi sfrangiati"""
    def fai(q): q.tinta(t); (q.mat(s) if s else None)
    if polso: m = dipingi(m, lambda p: np.maximum(-((ax(p) - B2) @ D2) - polso, np.linalg.norm(ax(p) - B2, axis=1) - .115), fai)
    if orlo: m = dipingi(m, lambda p: np.maximum(p[:, 1] - orlo, d_tronco(p) - .045), fai)
    return m
def girocollo(k, t=A_, r=.060, h=.0095, y=.754, om=.95, s=STOFFA): a = np.linspace(0, 2 * math.pi, Z(k, 20, 12, 8), False); return rigido(st(tubo(np.c_[np.sin(a) * r, y - np.cos(a) * .010, -.006 + np.cos(a) * (r + .006)], h, Z(k, 6, 5, 4), False, True), t, s, om), 'petto')
def orlo_su(k, f, y, h, t=A_, om=.95, alto=1.6, s=STOFFA, lungo=None): return pesi2(st(anello_su(f, y, h, Z(k, 30, 18, 10), Z(k, 6, 5, 4), alto), t, s, om), 'b', lungo)
def manichini(k, L, r, h=.0065, t=A_, om=.95, alto=1.5, s=STOFFA): return [pesi(st(anello_asse((B0 + D1 * L) * V3(q, 1, 1), D1 * V3(q, 1, 1), r, h, Z(k, 16, 10, 7), Z(k, 6, 5, 4), alto), t, s, om), 'm') for q in SI]
def pat(poly, f, x, y, h=.0040, g=0., t=B_, om=1., s=STOFFA, bev=.0014, mx=.026): return st(stendi(piatto(np.asarray(poly, 'f8'), h, bev), f, x, y, g, mx), t, s, om)
def spec(P): return np.asarray(P, 'f8')[::-1] * [-1, 1] # lo stesso contorno dall'altra parte
def bottoni(k, f, XY, r=.0085, h=.0060, t=F_, s=METALLO, luc=.85): return [st(stendi(tornio([(r, 0), (r, h * .55), (r * .72, h), (r * .55, h * .80), (0, h * .80)], Z(k, 10, 7, 5)).rot('x', 90), f, x, y, 0, 0), t, s).lucido(luc) for x, y in XY] if k < 2 else []
def striscia(P, f, w, h, su=.002, n=6, giri_=8):
    """nastro piatto steso sulla forma f lungo i punti P"""
    Q = aderisci(curva(np.asarray(P, 'f8'), n), f, su, giri_); return fettuccia(Q, gradn(f, Q, .006), w, h)
def sotto(k, t=B_, su=-.004, lar=.105, y0=.40, om=.98): return rigido(st(rid(scol(lambda p: smax(d_tronco(p) - su, np.maximum(np.abs(p[:, 0]) - lar, np.maximum(y0 - p[:, 1], .0 - p[:, 2])), .01), (-.13, y0 - .02, -.02), (.13, .79, .15), .011), Z(k, 260, 120, 56)), t, STOFFA, om), 'petto')
def pianeta(k, f, x, y, r, t1=B_, t2=E_, h=.0016):
    """stampa: il pianeta con l'anello e una stella"""
    a = np.linspace(0, 2 * math.pi, Z(k, 24, 14, 10), False); L = [pat(np.c_[np.cos(a), np.sin(a)] * r * .66, f, x, y, h, t=t1, bev=.0004)]; g = np.linspace(0, 2 * math.pi, Z(k, 34, 18, 12), False); c, s = math.cos(.40), math.sin(.40); q = np.c_[np.cos(g) * r * 1.22, np.sin(g) * r * .34]; q = np.c_[q[:, 0] * c - q[:, 1] * s, q[:, 0] * s + q[:, 1] * c]; z = fronte(f, x + q[:, 0], y + q[:, 1]); P = np.c_[x + q[:, 0], y + q[:, 1], z + h * .8 + .0014 * np.where(np.sin(g) < 0, 1, -1.6)]; L.append(chiaro(st(tubo(P, r * .060, 4, False, True), t2, PIENO, 1.05), .8))
    if k < 2: L.append(pat(stella(r * .26, .42, 4), f, x + r * .92, y + r * .78, h, t=t2, bev=.0004))
    return pesi(unisci(L), 'b')
def cifre(k, n, f, x, y, a, t, h=.0018):
    """numeri a segmenti, cuciti sulla maglia"""
    S = {'0': 'abcdef', '7': 'abc', '1': 'bc', '9': 'abcdfg', 'N': 'N'}; O = []; w = a * .56; g = a * .17
    for i, c in enumerate(n):
        X = x + (i - (len(n) - 1) / 2) * (w + a * .24); B = dict(a=(0, a / 2, w, g), g=(0, 0, w, g), d=(0, -a / 2, w, g), b=(w / 2 - g / 2, a / 4, g, a / 2 + g), c=(w / 2 - g / 2, -a / 4, g, a / 2 + g), f=(-w / 2 + g / 2, a / 4, g, a / 2 + g), e=(-w / 2 + g / 2, -a / 4, g, a / 2 + g))
        for q in S[c]: u, v, lw, lh = B[q]; O.append(pat(rett(lw, lh, g * .22, 1), f, X + u, y + v, h, t=t, bev=0))
    return pesi(unisci(O), 'b')
def ali_colletto(k, f, t=B_, w=.072, y=.742, giu=.052, x0=.010, om=1.03, h=.0062):
    """le due punte del colletto della camicia"""
    P = [(0, 0), (w * .55, .012), (w, .006), (w * .86, -giu * .72), (w * .46, -giu)]; return [rigido(pat(Q, f, s * x0, y, h, t=t, om=om, bev=.0016, mx=.018), 'petto') for s, Q in ((1, P[::-1]), (-1, spec(P[::-1])))]
def risvolti(k, f, t, su_=.735, giu=.520, w=.060, x0=.034, om=1., tacca=True, h=.0060):
    """i revers della giacca"""
    H = su_ - giu; P = [(0, -H), (x0 * .30, -H * .55), (x0, 0), (x0 + w * .50, -.004), (x0 + w * .78, -H * .22)] + ([(x0 + w * .62, -H * .27), (x0 + w * 1.02, -H * .36)] if tacca else [(x0 + w * .98, -H * .34)]) + [(x0 + w * .60, -H * .66)]; return [rigido(pat(Q, f, 0, su_, h, t=t, om=om, bev=.0018, mx=.020), 'petto') for Q in (P, spec(P))]
def collo_alto(k, t, P, r, s=LANA, bolle=0., om=1.):
    """collo pieno e aperto davanti (P da un lato, poi si specchia)"""
    P = np.asarray(P, 'f8'); P = np.r_[P[:-1], [P[-1]], P[:-1][::-1] * [-1, 1, 1]]; r = np.r_[r[:-1], r[-1], r[:-1][::-1]]; Q = curva(P, Z(k, 5, 3, 2)); q = np.interp(np.linspace(0, 1, len(Q)), np.linspace(0, 1, len(r)), r); m = tubo(Q, q, Z(k, 9, 6, 5))
    if bolle and k == 0: m.p += m.n * (bolle * (np.sin(m.p[:, 0] * 150 + 1) * np.sin(m.p[:, 1] * 170) * np.sin(m.p[:, 2] * 160 + 2)))[:, None]
    return lega(st(m, t, s, om), {'petto': np.full(len(m.p), 1.)})
def canali(fn, k, **mappa):
    """cuce un pezzo di ragazzo.py e ne trasforma i colori fissi in canali: ogni colore viene cambiato con un segnaposto e poi riconosciuto"""
    N = dict(BIANCO=(A_, '#800000'), NERO=(B_, '#008000'), NEON=(E_, '#000080'), LUCE_=(L_, '#808000'), PELLE=(9, '#800080')); N.update({a: (b, N[a][1]) for a, b in mappa.items()}); prima = {a: getattr(R, a) for a in N}
    try:
        for a, (_, h) in N.items(): setattr(R, a, h)
        m = fn(k)
    finally:
        for a, v in prima.items(): setattr(R, a, v)
    c = m.c.copy(); on = c > .004; key = on @ np.array([1, 2, 4]); m.s[:] = 0
    for a, (t, h) in N.items(): q = (key == int((hx(h) > .1) @ np.array([1, 2, 4]))) & (np.abs(c[:, on.any(0)].max(1) - c.max(1)) < 9); i = np.where(q)[0]; m.c[i] = (c[i].max(1) / hx('#800000')[0] * G128)[:, None]; m.s[i] = t
    met = (m.e[:, 0] == METALLO) & (m.s == 0); m.c[met] = np.clip(c[met].mean(1) / .66 * G128, 0, 1)[:, None]; m.s[met] = F_; return m
# ---- sopra ------------------------------------------------------------------------------------------------------------------------------
def maglietta(k):
    f = lambda p: smax(smin(d_corpo(p, .0065, svaso=.005), d_corta(p), .032), .425 - p[:, 1], .012); L = [pesi(capo(f, k, (1500, 600, 230), (-.34, .40, -.18), (.34, .79, .17), polso=False)), girocollo(k), orlo_su(k, lambda p: d_tronco(p) - .0095, .4300, .0062), *manichini(k, .107, .0665)]; return unisci(L)
def maglietta_m(k): return pianeta(min(k, 1), lambda p: smax(smin(d_corpo(p, .0065, svaso=.005), d_corta(p), .032), .425 - p[:, 1], .012), 0, .588, .046)
def sportiva(k, fn=lambda k: unisci([R.giacca(k), R.maglia(k)])): m = canali(fn, k); q = (m.s == 0) & (m.c.mean(1) < .2); m.s[q] = B_; m.c[q] = .5; q = (m.s == 0) & (m.c.mean(1) > .7); m.s[q] = B_ if False else 0; return m
def maglione(k):
    g = lambda p: smin(d_corpo(p, .0135, svaso=.004, pieghe=.8), d_man(p, .0655, .0735, .0690), .038); f = lambda p: smax(g(p), .428 - p[:, 1], .016); m = capo(f, k, (2000, 760, 300), s=LANA); L = []
    if k < 2: m = fasce(m, lambda p: p[:, 1], [(.505, .531), (.550, .562)], lambda q: q.tinta(B_), lambda p: np.abs(p[:, 0]) - .190)
    L += [pesi(m), orlo_su(k, lambda p: d_tronco(p) - .0095, .4260, .0130, om=.96, alto=2., s=LANA), *polsini(k, r=.0560, h=.0150, alto=1.8, om=.96)]
    for q in L[-2:]: q.mat(LANA)
    for y, r, h in ((.7520, .0640, .0150), (.7740, .0600, .0165)): L.append(girocollo(k, r=r, h=h, y=y, om=1.02, s=LANA))
    if k == 0: # trecce a maglia
        for x0 in (-.062, .062):
            t = np.linspace(0, 1, 34); y = .700 - .255 * t
            for h in (0, math.pi): Q = np.c_[x0 + np.sin(t * 26 + h) * .0085, y, np.zeros(34)]; Q[:, 2] = fronte(f, Q[:, 0], Q[:, 1]) + .0020 + .0022 * np.cos(t * 26 + h); m = tubo(Q, .0052, 5); L.append(pesi(chiaro(st(m, A_, LANA, 1.03), .72), 'b'))
    return unisci(L)
def _pilota_ap(y): return .024 + .020 * ss(.66, .42, y) + .060 * ss(.655, .735, y)
def pilota(k):
    d = lambda p: smin(d_corpo(p, .0150, pieghe=1.4), d_man(p, .0660, .0745, .0700, 1.2), .036); f = lambda p: smax(apri(d(p), p, _pilota_ap(p[:, 1])), .428 - p[:, 1], .014); L = [pesi(tinto(capo(f, k, (2100, 780, 320)), B_, .030, .4430, LANA)), sotto(k, E_), *[q.mat(LANA) for q in polsini(k, B_, r=.0600, h=.0160, alto=1.7, om=1.)], orlo_su(k, lambda p: d_tronco(p) - .0105, .4250, .0140, B_, 1., 1.7, LANA)]
    L.append(collo_alto(k, B_, [(.052, .655, .140), (.070, .705, .130), (.108, .757, .082), (.132, .784, .000), (.094, .795, -.098), (0, .797, -.128)], [.014, .022, .029, .032, .034, .034], bolle=.0045)); y = np.linspace(.436, .640, Z(k, 18, 6, 3))
    for s in SI:
        X = s * (_pilota_ap(y) - .001); Z_ = fronte(f, s * (_pilota_ap(y) + .012), y) - .006
        if k == 0: L += [rigido(ferro(cubo(.0085, .0060, .0065).tr(X[i], y[i], Z_[i])), 'petto') for i in range(len(y))]
        L.append(pesi(ferro(tubo(np.c_[X + s * .0035, y, Z_ - .001], .0044, 4, False), .7).lum(.8), 'b'))
        if k < 2: L.append(pesi(pat(rett(.052, .016, .004, 1), d, s * .105, .495, .0052, -58 * s, A_, 1.12), 'b'))
    if k < 2:
        L.append(rigido(P0.stemmino(k, d, .1050, .6300, .024), 'petto')); q = avvolgi(piatto(rett(.050, .040, .006, 1), .0036, .0012), 1, B0, B1, .62, 40, lambda p: d_man(p, .0660, .0745, .0700, 1.2), .026); L.append(rigido(st(q, B_, STOFFA), 'brS')); q = avvolgi(piatto(stella(.0140, .42, 5), .0062, .0008), 1, B0, B1, .62, 40, lambda p: d_man(p, .0660, .0745, .0700, 1.2), .026); L.append(rigido(st(q, E_, STOFFA), 'brS'))
        for s in SI: L.append(pesi(cucitura(np.array([(.045, .600, .15), (.10, .602, .14), (.150, .612, .10)]) * V3(s, 1, 1), d, .0011, k, .88), 'b')) if k == 0 else None
    return unisci([q for q in L if q is not None])
def gilet(k):
    c = lambda p: smin(d_corpo(p, .0040), d_man(p, .0585, .0645, .0605), .034); L = [pesi(capo(lambda p: smax(c(p), .420 - p[:, 1], .012), k, (1500, 560, 220), t=B_)), *polsini(k, B_, r=.0520, h=.0090, alto=2.5, om=1.03)]
    def g(p): x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; d = smin(d_corpo(p, .0135, vita=.004, pieghe=.3), d_man(p, .0585, .0645, .0605, 0) - .0100 + .30 * ss(.665, .620, y), .034); d = smax(d, x - .134 - .026 * ss(.745, .670, y) - .14 * ss(.640, .585, y), .004); d = smax(d, -np.maximum((x - (y - .592) * .64) * .84, .015 - z), .008); return smax(d, .405 + .030 * np.abs(x - .050) / .05 * ss(.0, .06, z) - y, .010)
    L.append(pesi(capo(g, k, (1100, 440, 170), polso=False), 'b'));  L += ali_colletto(k, lambda p: d_corpo(p, .010), B_); L.append(girocollo(k, B_, .0585, .0125, .7580, 1.02))
    if k < 2:
        L += [rigido(q, 'busto') for q in bottoni(k, g, [(0, y) for y in (.566, .530, .494, .458)])]
        for s in SI: L.append(pesi(pat(rett(.050, .0085, .002, 1), g, s * .098, .500, .0040, 6 * s, A_, .80), 'b'))
        if k == 0: L.append(rigido(ferro(cordone([(0, .530, .16), (.030, .496, .16), (.062, .488, .15), (.094, .502, .13)], g, .0021, 4, .002, 6), .95), 'busto'))
        for s in SI: q = avvolgi(tornio([(.0062, 0), (.0062, .002), (0, .003)], 8).rot('x', 90).tr(0, 0, .019), s, B1, B2, .955, 70, lambda p: d_man(p, .0585, .0645, .0605, 0), 0); L.append(rigido(ferro(q), 'avS' if s > 0 else 'avD'))
    return unisci(L)
def cappotto(k):
    """cappotto lungo da investigatore, con la mantellina sulle spalle"""
    d = lambda p: smin(smin(d_corpo(p, .0140, vita=.004), d_gonna(p, .52, .205, .168, .238, .80, .006, 7), .045), d_man(p, .0660, .0740, .0720), .036); f = lambda p: smax(d(p), -np.maximum(np.abs(p[:, 0]) - .004 - .13 * np.maximum(.395 - p[:, 1], 0), .03 - p[:, 2]), .008); L = [pesi2(tinto(capo(f, k, (2500, 900, 340), (-.42, .18, -.24), (.42, .79, .23), .0095), B_, .036), 'bm', LU), *polsini(k, B_, r=.0640, h=.0105, alto=2.0, giu=.016)]
    def g(p): y = p[:, 1]; t = np.clip((.752 - y) / .165, 0, 1.2); z = (p[:, 2] + .006) / .74; r = np.hypot(p[:, 0], z); a = np.arctan2(p[:, 0], z); return smax(np.abs((r - .090 - .176 * t ** .72 - .006 * np.cos(a * 8) * t) * .80 + .010) - .008, .590 - y - .010 * np.cos(a * 2), .006)
    m = capo(lambda p: smax(g(p), -np.maximum(np.abs(p[:, 0]) - .010 - .20 * np.maximum(.735 - p[:, 1], 0), .02 - p[:, 2]), .008), k, (1500, 560, 200), (-.33, .56, -.24), (.33, .78, .24), .0088, polso=False, om=1.03); q = m.p; w = ss(.14, .27, np.abs(q[:, 0])) * ss(.75, .62, q[:, 1]) * .50; s = q[:, 0] > 0; L.append(lega(m, {'petto': 1 - w, 'brS': w * s, 'brD': w * ~s}))
    a = np.radians(np.linspace(14, 346, Z(k, 34, 20, 12))); R_ = .090 + .176 * (.154 / .165) ** .72; L.append(None if k == 2 else lega(st(tubo(np.c_[np.sin(a) * (R_ + .006 * np.cos(a * 8)), .596 + .010 * np.cos(a * 2), -.006 + np.cos(a) * (R_ + .006 * np.cos(a * 8)) * .74], .0062, 5, True), B_, STOFFA), {'petto': np.full(len(a) * 0 + 1, 1.)}) if False else None)
    L.append(collo_alto(k, A_, [(.030, .698, .136), (.066, .738, .112), (.100, .766, .054), (.104, .780, -.020), (.070, .784, -.084), (0, .784, -.102)], [.010, .019, .025, .029, .031, .031], STOFFA, om=1.06))
    L.append(pesi(st(anello_su(lambda p: smin(d_corpo(p, .0150, vita=.004), d_gonna(p, .52, .205, .168, .238, .80), .045), .478, .0100, Z(k, 28, 18, 10), Z(k, 6, 5, 4), 1.9), B_, STOFFA), 'b'))
    if k < 2:
        z = fronte(d, [0.], [.478])[0]; L.append(rigido(ferro(lastra(rett(.040, .044, .006, 2), .007, .0018, [rett(.024, .028, .004, 1)] if k == 0 else ()).tr(0, .478, z + .014)), 'busto')); L += [rigido(q, 'petto') for q in bottoni(k, d, [(s * .036, y) for s in SI for y in (.560, .435)], .0100)]
        for s in SI: L.append(pesi2(pat(rett(.066, .026, .005, 2), d, s * .112, .395, .0060, 8 * s, A_, 1.10), 'b', LU))
        L.append(rigido(ferro(tornio([(.0105, 0), (.0115, .004), (.008, .008), (0, .0085)], 12).rot('x', 90).tr(0, .716, fronte(g, [.030], [.712])[0] + .004), .95), 'petto'))
    return unisci([q for q in L if q is not None])
def completo(k):
    ap = lambda y: np.where(y > .505, .004 + .33 * np.maximum(y - .505, 0), .004 + .26 * np.maximum(.470 - y, 0) ** 1.0); d = lambda p: smin(d_corpo(p, .0120, vita=.007, pieghe=.4), d_man(p, .0605, .0665, .0625, .8), .034); f = lambda p: smax(apri(d(p), p, ap(p[:, 1]), .008, .03), .392 - p[:, 1], .012)
    L = [pesi2(capo(f, k, (2000, 760, 300), (-.42, .36, -.20)), 'bm', (.42, .36, .3)), sotto(k, B_, .002, .10, .44, 1.02), *polsini(k, B_, r=.0520, h=.0085, alto=1.5, giu=-.002, om=1.03)]; L += risvolti(k, d, E_, .738, .508, .058, .026); L += ali_colletto(k, lambda p: d_corpo(p, .012), B_, .058, .752, .044, .006); L.append(girocollo(k, B_, .0575, .0120, .7600, 1.02))
    if k < 2:
        L += [rigido(q, 'busto') for q in bottoni(k, d, [(.012, .488), (.016, .452)], .0092, t=E_, s=PIENO, luc=.7)]; L += [rigido(q, 'petto') for q in bottoni(k, lambda p: d_tronco(p) - .002, [(0, .640), (0, .604), (0, .568)], .0052, .004, t=F_)]; L.append(pesi(pat(rett(.044, .010, .002, 1), d, .100, .618, .0045, 8, A_, .86), 'b')); L.append(pesi(pat([(-.018, 0), (-.012, .016), (-.002, .007), (.006, .020), (.018, .002)][::-1], d, .100, .622, .0050, 6, E_, 1.1), 'b'))
        for s in SI: L.append(pesi2(pat(rett(.058, .020, .004, 1), d, s * .108, .444, .0052, 6 * s, A_, 1.12), 'b'))
    return unisci(L)
def kimono(k):
    man = lambda p: smax(np.minimum(dcap(ax(p), B0, B1, .0600, .0760), dcap(ax(p), B1, B2 + D2 * .030, .0760, .1020)), (ax(p) - B2) @ D2 + .012, .008); d = lambda p: smin(smin(d_corpo(p, .0100, pieghe=.5), d_gonna(p, .50, .262, .166, .200, .80, .004, 6), .040), man(p), .034); m = capo(d, k, (2300, 860, 340), (-.44, .24, -.20), (.44, .79, .19), .0095, polso=False)
    if k < 2: m = dipingi(m, lambda p: np.maximum(-((ax(p) - B2) @ D2) - .030, np.linalg.norm(ax(p) - B2, axis=1) - .135), lambda q: q.tinta(B_)); m = fasce(m, lambda p: p[:, 1], [(.20, .284)], lambda q: q.tinta(B_), lambda p: .10 - np.hypot(p[:, 0], p[:, 2]))
    L = [pesi2(m, 'bm', LU)]; b = lambda p: smin(d_corpo(p, .0100, pieghe=0), d_gonna(p, .50, .262, .166, .200, .80), .04)
    for Q, su in (([(-.030, .764, -.090), (-.072, .770, -.040), (-.084, .752, .030), (-.066, .706, .100), (-.030, .650, .140), (.004, .606, .150)], .0020), ([(.030, .764, -.090), (.072, .770, -.040), (.084, .752, .030), (.066, .706, .100), (.030, .650, .140), (-.014, .594, .150), (-.062, .536, .145)], .0060)): L.append(rigido(st(striscia(Q, b, .0165, .0042, su, Z(k, 5, 3, 2)), B_, STOFFA), 'petto'))
    L.append(rigido(st(striscia([(-.044, .766, -.080), (0, .764, -.094), (.044, .766, -.080)], b, .0165, .0042, .003, 4), B_, STOFFA), 'petto')); o = lambda p: smax(smin(d_corpo(p, .0190, pieghe=0), d_gonna(p, .56, .40, .172, .186, .80), .04), np.abs(p[:, 1] - .496) - .046, .008); L.append(pesi(capo(o, k, (520, 230, 100), (-.24, .43, -.20), (.24, .56, .20), .0095, polso=False, t=E_), 'b')); L.append(pesi(st(anello_su(o, .496, .0062, Z(k, 28, 16, 10), Z(k, 5, 4, 4), 1.2), F_, METALLO).lucido(.8), 'b'))
    n = st(fiocco_f(k, .070, .056, .026), E_, STOFFA, 1.06); posa(n, (0, .520, -.188), (0, .05, -1.)); L.append(rigido(n, 'busto'))
    for s in SI: L.append(rigido(st(posa(lastra([(-.018, 0), (.018, 0), (.026, -.150), (-.012, -.160)][::-1], .010, .003), (s * .022, .500, -.172), (s * .10, .10, -1.)), E_, STOFFA, .94), 'busto'))
    return unisci(L)
def poncho(k):
    n = 10; tri = lambda a: .5 + .5 * np.cos(a * n); an = lambda p: np.arctan2(p[:, 0], (p[:, 2] + .004) / .62); zig = lambda p: .024 * tri(an(p))
    def f(p): q = ax(p); y = p[:, 1]; a = an(p); d = smin(d_corpo(p, .0200, pieghe=0), dcap(q, B0, B2, .0720, .0900), .115) + .0055 * np.cos(a * 7) * ss(.68, .52, y); return smax(d, .492 + zig(p) - y, .008)
    c = lambda p: smin(d_corpo(p, .0040), d_man(p, .0560, .0600, .0560), .034); m = capo(f, k, (1900, 700, 260), (-.42, .46, -.22), (.42, .79, .21), .0105, polso=False, s=LANA)
    if k < 2: h = lambda p: p[:, 1]; m.p[:, 1] -= zig(m.p); m = fasce(m, h, [(.512, .526), (.576, .586)], lambda q: q.tinta(B_)); m = fasce(m, h, [(.537, .564)], lambda q: q.tinta(E_)); m.p[:, 1] += zig(m.p)
    L = [pesi(m, 'bm'), pesi(capo(lambda p: smax(c(p), .425 - p[:, 1], .012), k, (800, 340, 160), t=B_, om=.96)), *polsini(k, B_, r=.0480, h=.0100, alto=2.)]; L.append(girocollo(k, A_, .066, .0170, .7600, 1.03, LANA))
    if k == 0:
        A = np.linspace(0, 2 * math.pi, 58, False); y = .492 + .024 * tri(A) + .004; D = np.c_[np.sin(A), 0 * A, np.cos(A) * .62]; lo = np.zeros(58); hi = np.full(58, .45); g = lambda p: smin(d_corpo(p, .0150, pieghe=0), dcap(ax(p), B0, B2, .0670, .0850), .115) + .0055 * np.cos(an(p) * 7) * ss(.68, .52, p[:, 1])
        for _ in range(22): u = (lo + hi) / 2; w = g(D * u[:, None] + np.c_[0 * A, y, 0 * A - .004]) < 0; lo = np.where(w, u, lo); hi = np.where(w, hi, u)
        E = D * lo[:, None] + np.c_[0 * A, y, 0 * A - .004]; L.append(pesi(unisci([st(tubo([e, e - V3(0, .015, 0), e - V3(0, .030, 0)], [.0046, .0050, .0024], 4, False), E_ if i % 2 else B_, LANA) for i, e in enumerate(E)]), 'bm'))
    return unisci(L)
def _facce(m, n, ang=1.): return m.semplifica(n).liscia(ang) if n else m.liscia(ang)
def armatura(k):
    """corazza di cristallo sfaccettato sopra una tuta aderente"""
    c = lambda p: smin(d_corpo(p, .0030, pieghe=.4), d_man(p, .0560, .0600, .0560, .6), .034); L = [pesi(capo(lambda p: smax(c(p), .415 - p[:, 1], .012), k, (1100, 440, 190), t=B_)), girocollo(k, B_, .060, .0125, .757)]; rng = np.random.default_rng(8)
    def g(p): x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; d = d_corpo(p, .0190, pieghe=0); d = smax(d, -dcap(ax(p), B0 - [.006, 0, 0], B1, .064, .085), .006); d = smax(d, y - (.735 - .30 * np.maximum(.07 - x, 0) * ss(.0, .08, z)), .006); return smax(d, .520 - .55 * np.maximum(.085 - x, 0) - y, .004)
    L.append(rigido(st(_facce(capo(g, 0, (300,), (-.22, .44, -.19), (.22, .77, .18), .0105, polso=False), Z(k, 230, 120, 60)), A_, PIENO).lucido(.90), 'petto')); z = fronte(g, [0.], [.610])[0]; L.append(rigido(lume(cristallo(.062, .020, 6 if k == 0 else 4).tr(0, -.031, 0).sc(1, 1, .62).tr(0, .612, z + .002), .9).lucido(.9), 'petto'))
    if k < 2:
        for s in SI: L.append(rigido(ferro(cordone(np.array([(.020, .640, .17), (.066, .676, .16), (.108, .668, .13)]) * V3(s, 1, 1), g, .0032, 4, .002, 3)), 'petto'))
    for s in SI:
        for i, (a, h, r, z_) in enumerate(((62, .150, .040, 0.), (36, .120, .034, .030), (88, .112, .032, -.030), (14, .088, .026, -.004))[:Z(k, 4, 3, 2)]): q = cristallo(h, r, 6 if k == 0 else 4, .02).sc(1, 1, .80).rot('z', -s * a).tr(s * .148, .715 - i * .006, z_ - .006); t = np.clip(np.linalg.norm(q.p - V3(s * .148, .71, 0), axis=1) / .15, 0, 1); st(q, A_, PIENO).lucido(.92); q.c = np.clip(q.c * (.86 + .55 * t)[:, None], 0, 1); q.luce(.10 + .30 * t); L.append(rigido(q, 'brS' if s > 0 else 'brD'))
        L.append(rigido(st(_facce(anello_asse((B2 - D2 * .030) * V3(s, 1, 1), D2 * V3(s, 1, 1), .0560, .0150, Z(k, 8, 7, 6), 4, 2.4), 0), A_, PIENO).lucido(.88), 'avS' if s > 0 else 'avD')); L.append(rigido(lume(anello_asse((B2 - D2 * .030) * V3(s, 1, 1), D2 * V3(s, 1, 1), .0700, .0042, Z(k, 12, 8, 6), 4), .8), 'avS' if s > 0 else 'avD'))
    L.append(pesi(st(anello_su(lambda p: d_tronco(p) - .010, .450, .0130, Z(k, 14, 12, 8), 4, 1.8), E_, STOFFA), 'b')); h = lambda p: d_corpo(p, .016, pieghe=0)
    for x in (0, .092, -.092): P = np.array([(-.036, .012), (.036, .012), (.040, -.030), (0, -.086 if x == 0 else -.070), (-.040, -.030)])[::-1]; L.append(pesi2(st(stendi(piatto(P, .016, .006).liscia(12), h, x, .440, -np.sign(x) * 10, .03), A_, PIENO).lucido(.88), 'b', (.42, .34, .35)))
    L.append(rigido(ferro(tornio([(.0200, 0), (.0220, .006), (.012, .012), (0, .013)], Z(k, 12, 8, 6), 40).rot('x', 90).tr(0, .450, fronte(lambda p: d_tronco(p) - .020, [0.], [.450])[0]), .95), 'busto')); return unisci(L)
def canotta(k):
    man = lambda p: dcap(ax(p), B0 + [.004, .004, 0], B1 + [.05, 0, 0], .078, .100); col = lambda p: dell(p, (0, .775, .055), (.074, .098, .120)); d = lambda p: smax(smax(smax(d_corpo(p, .0075, svaso=.006), -man(p), .006), -col(p), .006), .405 - p[:, 1], .010); m = capo(d, k, (1300, 520, 200), (-.24, .38, -.18), (.24, .78, .17), polso=False)
    if k < 2: m = dipingi(m, lambda p: np.minimum(man(p), col(p)) - .0135, lambda q: q.tinta(B_)); m = dipingi(m, lambda p: np.where(p[:, 1] < .5, p[:, 1] - .424, 1.), lambda q: q.tinta(B_)); m = dipingi(m, lambda p: np.where((np.abs(p[:, 0]) > .12) & (p[:, 1] < .60), np.abs(p[:, 2] + .004) - .020, 1.), lambda q: q.tinta(E_))
    return pesi(m)
def canotta_m(k):
    k = min(k, 1); man = lambda p: dcap(ax(p), B0 + [.004, .004, 0], B1 + [.05, 0, 0], .078, .100); d = lambda p: smax(smax(d_corpo(p, .0075, svaso=.006), -man(p), .006), .405 - p[:, 1], .010); b = cifre(k, '07', lambda p: d(p * [1, 1, -1]), 0, .580, .092, B_).rot('y', 180); return unisci([cifre(k, '07', d, 0, .545, .074, B_), pesi(b, 'b')])
def vestito(k):
    b = lambda p: smax(d_corpo(p, .0060, vita=.013, pieghe=0), p[:, 1] - (.742 - .55 * np.maximum(.075 - np.abs(p[:, 0]), 0) * ss(-.02, .06, p[:, 2])), .008); g = lambda p: d_gonna(p, .545, .262, .142, .272, .86, .013, 10, e=.78); d = lambda p: smin(b(p), g(p), .022); L = [pesi2(capo(d, k, (2100, 800, 300), (-.31, .24, -.27), (.31, .78, .25), .0098, polso=False), 'b', (.42, .24, .5))]
    for s in SI: q = st(rid(scol(lambda p: smax(dell(p, B0 + D1 * .030, (.070, .060, .066)) - .0030 * np.sin(np.arctan2(p[:, 2], p[:, 1] - B0[1]) * 9), (ax(p) - B0) @ D1 - .070, .01), (.06, .58, -.09), (.24, .78, .08), .0092), Z(k, 260, 120, 56)), A_, STOFFA, 1.03); q = q if s > 0 else _sx(q); L.append(pesi(q, 'bm'))
    L += manichini(k, .072, .0520, .0075, B_, 1.); a = giri(Z(k, 60, 30, 18), 0, 360, False); R_ = .272 + .013 * np.cos(a * 10); L.append(pesi2(st(tubo(np.c_[np.sin(a) * R_, np.full(len(a), .268), -.008 + np.cos(a) * R_ * .86], .0105, Z(k, 6, 5, 4), False, True), B_, STOFFA, 1.03), 'b', (.42, .24, .5)))
    if k < 2: R2 = .272 * .82 + .142 * .18 + .0135 + .011 * np.cos(a * 10); L.append(pesi2(st(tubo(np.c_[np.sin(a) * R2 * .985, np.full(len(a), .322), -.008 + np.cos(a) * R2 * .86 * .985], .0048, 4, False, True), B_, STOFFA), 'b', (.42, .24, .5)))
    L.append(pesi(st(anello_su(lambda p: d_corpo(p, .0060, vita=.013, pieghe=0), .535, .0105, Z(k, 26, 16, 10), Z(k, 6, 5, 4), 1.9), E_, STOFFA), 'b')); n = st(fiocco_f(k, .078, .056, .026), E_, STOFFA, 1.05); posa(n, (0, .540, -.150), (0, .05, -1.)); L.append(rigido(n, 'busto'))
    for s in SI: L.append(rigido(st(posa(lastra([(-.016, 0), (.016, 0), (.030, -.130), (-.006, -.140)][::-1], .008, .002), (s * .020, .525, -.146), (s * .15, .55, -1.)), E_, STOFFA, .94), 'busto'))
    if k < 2:
        n = st(fiocco_f(k, .034, .024, .012), E_, STOFFA, 1.05); L.append(rigido(posa(n, (0, .682, fronte(b, [0.], [.682])[0] + .010), (0, .15, 1.)), 'petto')); L += [rigido(q, 'petto') for q in bottoni(k, b, [(0, .636), (0, .600), (0, .564)], .0062, .005)]
    L.append(rigido(st(cordone([(.092, .735, -.02), (.076, .722, .060), (.034, .700, .105), (0, .694, .115), (-.034, .700, .105), (-.076, .722, .060), (-.092, .735, -.02)], b, .0062, Z(k, 5, 4, 4), .001, 3), B_, STOFFA), 'petto')); return unisci(L)
def salopette(k):
    t = lambda p: smin(d_corpo(p, .0045), d_corta(p, .0585, .0690), .032); L = [pesi(capo(lambda p: smax(t(p), .440 - p[:, 1], .012), k, (1200, 480, 190), (-.34, .42, -.18), (.34, .79, .17), polso=False, t=B_)), girocollo(k, B_), *manichini(k, .107, .0640, t=B_)]
    g = lambda p: smin(d_gambe(p, .0830, .0790, .0790, .158), smax(d_corpo(p, .0085, pieghe=0), p[:, 1] - .508, .008), .030); L.append(pesi(capo(g, k, (1500, 580, 240), (-.23, .14, -.18), (.23, .53, .17), .0096, polso=False), 'g')); h = lambda p: d_corpo(p, .0075, pieghe=0)
    L.append(pesi(pat(rett(.172, .160, .026, 3), h, 0, .566, .0095, bev=.003, t=A_, om=1.02), 'b'))
    for s in SI:
        c = (G2 + [0, .036, 0]) * V3(s, 1, 1); L.append(pesi(st(anello_asse(c, (0, 1, 0), .0750, .0110, Z(k, 18, 11, 7), Z(k, 6, 5, 4), 2.2), A_, STOFFA, 1.18), 'g')); Q = [(s * .066, .622, .150), (s * .084, .700, .110), (s * .098, .752, .020), (s * .086, .735, -.080), (s * .050, .640, -.150), (s * -.010, .520, -.150)]; L.append(pesi(st(striscia(Q, h, .0165, .0046, .003, Z(k, 5, 3, 2)), A_, STOFFA, 1.05), 'b'))
        if k < 2: L += [rigido(q, 'petto') for q in bottoni(k, lambda p: h(p) - .010, [(s * .064, .620)], .0125, .0070)]; L.append(pesi(pat(rett(.052, .060, .008, 2), lambda p: d_gambe(p, .083, .079, .079, .158), s * .118, .398, .0050, 10 * s, A_, 1.10), 'g'))
    if k < 2:
        L.append(pesi(pat(rett(.088, .066, .010, 2), lambda p: h(p) - .0095, 0, .566, .0045, t=A_, om=1.12), 'b')); L.append(rigido(P0.stemmino(k, lambda p: h(p) - .0140, 0, .566, .028), 'petto'))
        if k == 0: L.append(pesi(cucitura([(-.038, .590, .18), (0, .591, .18), (.038, .590, .18)], lambda p: h(p) - .0140, .0011, k, .8), 'b'))
    return unisci(L)
def impermeabile(k):
    d = lambda p: smin(smin(d_corpo(p, .0140, pieghe=.5), d_gonna(p, .54, .238, .158, .236, .82, .005, 6), .045), d_man(p, .0660, .0740, .0730, .7), .036); L = [pesi2(tinto(capo(d, k, (2200, 820, 320), (-.42, .21, -.23), (.42, .79, .22), .0096, s=PIENO), B_, .026), 'bm', LU)]; L[0].lucido(.62)
    L += [q.mat(PIENO).lucido(.55) for q in polsini(k, B_, r=.0660, h=.0085, alto=1.9, giu=.013)]; 
    L.append(pesi2(st(striscia([(.004, y, .30) for y in (.705, .640, .560, .470, .380, .300, .248)], d, .0190, .0044, .001, Z(k, 5, 2, 1)), A_, PIENO, 1.08).lucido(.6), 'b', LU))
    if k < 2:
        L += [pesi2(q, 'b', LU) for q in bottoni(k, lambda p: d(p) - .005, [(.004, y) for y in (.650, .560, .470, .380, .300)], .0105, .0075, E_, PIENO, .8)]
        for s in SI: L.append(pesi2(pat(rett(.076, .070, .010, 2), d, s * .124, .372, .0050, 6 * s, A_, 1.07, PIENO).lucido(.6), 'b', LU)); L.append(pesi2(pat(rett(.084, .028, .006, 1), lambda p: d(p) - .004, s * .122, .408, .0052, 6 * s, B_, 1., PIENO).lucido(.6), 'b', LU))
    a = giri(Z(k, 40, 24, 14), 0, 360, False); R_ = .236 + .005 * np.cos(a * 6); L.append(pesi2(st(tubo(np.c_[np.sin(a) * R_, np.full(len(a), .246), -.008 + np.cos(a) * R_ * .82], .0070, Z(k, 5, 4, 4), False, True), B_, PIENO).lucido(.5), 'b', LU)); return unisci(L)
def impermeabile_c(k): m = cappuccio_giu(k, [(.012, .724, .130), (.044, .742, .134), (.086, .764, .122), (.126, .786, .078), (.146, .800, .006), (.112, .806, -.086), (.050, .800, -.126), (0, .797, -.132)], [.008, .018, .027, .032, .036, .040, .041, .041], sacco=(0, .716, -.146), sr=(.146, .108, .052)); m.e[:, 0] = np.where(m.s == A_, PIENO, m.e[:, 0]); m.e[:, 3] = np.where(m.s == A_, .5, 0); return m
def tunica(k):
    """veste lunga con le maniche a campana e le stelle ricamate"""
    man = lambda p: smin(dcap(ax(p), B0, B1, .0600, .0700), dcap(ax(p), B1, B2 + D2 * .030, .0700, .1000), .02); d0 = lambda p: smin(d_corpo(p, .0100, vita=.004, pieghe=.4), d_gonna(p, .56, .160, .150, .240, .84, .007, 8), .045); d = lambda p: smin(d0(p), smax(man(p), (ax(p) - B2) @ D2 + .004, .008), .034); m = capo(d, k, (2500, 920, 350), (-.44, .13, -.24), (.44, .79, .23), .0100, polso=False)
    if k < 2: m = fasce(m, lambda p: p[:, 1], [(.100, .206), (.214, .221)], lambda q: q.tinta(B_), lambda p: d_gonna(p, .56, .10, .150, .240, .84, .007, 8) - .04); m = tinto(m, B_, .016)
    L = [pesi2(m, 'bm', (.42, .16, .55)), collo_alto(k, B_, [(.020, .706, .118), (.056, .736, .100), (.082, .760, .050), (.088, .772, -.020), (.060, .776, -.072), (0, .776, -.088)], [.009, .016, .021, .025, .026, .026], STOFFA)]
    L.append(pesi2(st(striscia([(0, y, .30) for y in (.705, .640, .560, .480, .400, .320, .240, .175)], d0, .0230, .0036, .001, Z(k, 4, 2, 1)), B_, STOFFA), 'b', (.42, .16, .55))); L.append(pesi(st(anello_su(d0, .508, .0088, Z(k, 28, 18, 10), Z(k, 6, 5, 4), 1.1), E_, LANA), 'b'))
    if k < 2:
        z = fronte(d0, [.040], [.508])[0]
        for x, h in ((.034, .150), (.050, .118)): Q = [(x, .508, z + .010), (x + .004, .508 - h * .5, z + .020), (x + .002, .508 - h, z + .026)]; L.append(pesi2(st(tubo(curva(np.array(Q), 3), .0050, 5), E_, LANA), 'b', (.42, .25, .5))); L.append(pesi2(st(tubo([Q[-1], np.array(Q[-1]) - [0, .032, 0]], [.0062, .0100], 7), E_, LANA, 1.08), 'b', (.42, .25, .5)))
        L.append(rigido(st(sfera(.0135, 8, an=6).tr(.042, .508, z + .011), E_, LANA), 'busto'))
        for x, y, r, g in ((.090, .640, .0135, 8), (-.095, .590, .0165, -10), (.110, .400, .0190, 12), (-.080, .345, .0150, 0), (-.128, .450, .0110, 20), (.066, .290, .0140, -14), (-.150, .270, .0120, 6), (.150, .305, .0100, 0)): L.append(pesi2(lume(stendi(piatto(stella(r, .40, 5), .0022, .0005), d0, x, y, g, .02), .7), 'b', (.42, .16, .55)))
        for a in np.radians((-150, -120, -90, -60, -30, 30, 60, 90, 120, 150, 180)): t = (.56 - .182) / .40; r = .150 + .090 * t ** .9 + .007 * math.cos(a * 8) * t + .002; q = lume(posa(piatto(stella(.0130, .40, 5), .0024, .0005), (math.sin(a) * r, .182, -.008 + math.cos(a) * r * .84), (math.sin(a), -.2, math.cos(a))), .75); L.append(pesi2(q, 'b', (.42, .16, .55)))
    return unisci(L)
def college(k):
    d = lambda p: smin(d_corpo(p, .0140), d_man(p, .0650, .0730, .0690, 1.1), .036); f = lambda p: smax(apri(d(p), p, .010 + .055 * ss(.66, .735, p[:, 1]), .010), .432 - p[:, 1], .014); m = capo(f, k, (2000, 760, 310)); m = dipingi(m, lambda p: d_man(p, .0650, .0730, .0690, 0) - .012 - (d_tronco(p) - .010), lambda q: q.tinta(B_)) if k < 2 else dipingi(m, lambda p: .185 - np.abs(p[:, 0]), lambda q: q.tinta(B_)); L = [pesi(tinto(m, E_, .030, .4440)), sotto(k, B_, -.002, .07, .42)]
    for t, y, h in ((E_, .4280, .0130),): L.append(orlo_su(k, lambda p: d_tronco(p) - .0080, y, h, t, 1., 2.)); L += polsini(k, t, r=.0570, h=.0150, alto=1.8, om=1.)
    if k < 2:
        L.append(orlo_su(k, lambda p: d_tronco(p) - .0205, .4280, .0036, B_, 1., 1.2)); L += [rigido(st(anello_asse((B2 - D2 * .010) * V3(s, 1, 1), D2 * V3(s, 1, 1), .0690, .0036, Z(k, 18, 11), 4), B_, STOFFA), 'avS' if s > 0 else 'avD') for s in SI]; L += [rigido(q, 'petto') for q in bottoni(k, d, [(.020, y) for y in (.660, .606, .552, .498, .452)], .0085, .0060)]
    L.append(collo_alto(k, E_, [(.034, .696, .134), (.060, .732, .112), (.086, .758, .060), (.092, .769, -.016), (.064, .774, -.078), (0, .775, -.096)], [.010, .015, .019, .022, .023, .023], STOFFA))
    if k < 2: L += [pesi(pat(rett(.062, .013, .004, 1), d, s * .106, .488, .0046, -52 * s, B_), 'b') for s in SI]
    return unisci(L)
def college_m(k):
    k = min(k, 1); d = lambda p: smin(d_corpo(p, .0140), d_man(p, .0650, .0730, .0690, 1.1), .036); a = .070; w = a * .78; g = a * .22; N = [(-w / 2, -a / 2), (-w / 2 + g, -a / 2), (-w / 2 + g, a * .12), (w / 2 - g, -a / 2), (w / 2, -a / 2), (w / 2, a / 2), (w / 2 - g, a / 2), (w / 2 - g, -a * .12), (-w / 2 + g, a / 2), (-w / 2, a / 2)]; c = np.array(N); return pesi(unisci([pat(c * 1.16, d, .088, .610, .0030, 4, E_, 1., LANA), pat(c, d, .088, .610, .0052, 4, B_, 1., LANA)]), 'b')
def sotto_a(y0=.60, y1=.424, r0=.171, r1=.171, sch=.80, e=.9, via=.013, n=6):
    """quanto spazio c'e' sotto il capo: il gioco ci fa rientrare tasche, cinghie e cinture dei pantaloni [schiacciamento, y in basso, passo, raggi...]"""
    y = np.linspace(y1 + .004, .484, n); return [sch, round(float(y[0]), 4), round(float(y[1] - y[0]), 5), *[round(float(r0 + (r1 - r0) * np.clip((y0 - q) / (y0 - y1), 0, 1) ** e - via), 4) for q in y]]
SO = sotto_a()
for i, (f, e) in enumerate(((maglietta, dict(braccia=1)), (None, None), (sportiva, dict(largo=1.06, cuore=1, sotto=sotto_a(y1=.388))), (maglione, {}), (pilota, dict(largo=1.07, cuore=1)), (gilet, dict(cuore=1)), (cappotto, dict(largo=1.13, sotto=sotto_a(.52, .205, .168, .238))), (completo, dict(cuore=1, sotto=sotto_a(y1=.396))), (kimono, dict(braccia=1, cuore=1, sotto=sotto_a(.50, .262, .166, .200))), (poncho, dict(largo=1.16)), (armatura, {}), (canotta, dict(braccia=1)), (vestito, dict(braccia=1, intero=1, gambe=1)), (salopette, dict(braccia=1, intero=1)), (impermeabile, dict(largo=1.10, sotto=sotto_a(.54, .238, .158, .236, .82))), (tunica, dict(braccia=1, largo=1.06, sotto=sotto_a(.56, .160, .150, .240, .84))), (college, dict(largo=1.06, cuore=1)))):
    if f: pz(f'top{i}', f, 'abito', **{'sotto': SO, **e})
pz('top2c', lambda k: sportiva(k, R.cappuccio), 'abito'); pz('top14c', impermeabile_c, 'abito')
for i, f, c in ((0, maglietta_m, 0), (11, canotta_m, 0), (16, college_m, 1)): pz(f'top{i}m', f, None, .10, cuore=c) # disegni sul petto: una stampa scelta li sostituisce
# ---- sotto ------------------------------------------------------------------------------------------------------------------------------
def d_gambe(p, r0=.0820, r1=.0780, r2=.0780, giu=.150, pieghe=1., fondo=.055):
    q = ax(p); y = p[:, 1]; d = smin(dcap(q, G0, G1, r0, r1), dcap(q, G1, G2 + [0, fondo, 0], r1, r2), .02); d = smin(d, dell(p, (0, .408, -.006), (.135, .071, .111)), .045); return smax(d - pieghe * (.0036 * np.sin(y * 92. + q[:, 2] * 16. + q[:, 0] * 12.) * ss(.285, .215, y) + .0014 * np.sin(y * 55. + q[:, 2] * 26.)), giu - y, .012)
def _panta(f, k, n=(1300, 520, 210), s=STOFFA): m = st(rid(scol(f, (-.25, .06, -.17), (.25, .50, .16), .0096), Z(k, *n)), A_, s); return tieni(m, lambda p: p[:, 1] - .462)
def fondi(k, y, r, h, t=A_, om=1.05, alto=1.7, s=STOFFA): return [st(anello_asse(V3(G2[0] * q, y, G2[2]), (0, 1, 0), r, h, Z(k, 18, 11, 7), Z(k, 6, 5, 4), alto), t, s, om) for q in SI]
def cintura(k, f, t=B_, y=.440): L = [st(anello_su(f, y, .0085, Z(k, 28, 18, 10), Z(k, 6, 5, 4), 1.8), t, STOFFA)]; return L + ([ferro(lastra(rett(.040, .032, .005, 2), .006, .0016, [rett(.026, .018, .003, 1)] if k == 0 else ()).tr(0, y, fronte(f, [0.], [y])[0] + .006))] if k < 2 else [])
def cuci(k, f, P, c=.80, r=.0013): return [chiaro(st(cordone(np.array(P) * V3(s, 1, 1), f, r, 4, 0, 3), E_, PIENO, c), .8) for s in SI] if k == 0 else []
def dritti(k):
    f = lambda p: d_gambe(p, .0815, .0765, .0760, .146); L = [_panta(f, k), *fondi(k, .162, .0735, .0105, A_, 1.22, 2.3), *cintura(k, f)]; L += cuci(k, f, [(.045, .428, .11), (.060, .412, .11), (.105, .396, .09), (.138, .392, .05)]); L += cuci(k, f, [(.165, .380, .0), (.172, .300, .004), (.180, .215, .0), (.182, .175, 0)])
    if k == 0: L.append(chiaro(st(cordone([(0, .428, .12), (.002, .395, .12), (.004, .358, .11)], f, .0013, 4, 0, 3), E_, PIENO, .8), .8))
    if k < 2:
        for s in SI: q = st(stendi(piatto(np.array([(-.026, .026), (.026, .026), (.026, -.018), (0, -.032), (-.026, -.018)])[::-1], .0044, .0012), lambda p: f(p * [1, 1, -1]), s * .070, .392, 0, .02).rot('y', 180), A_, STOFFA, 1.10); L.append(q)
    return pesi(unisci(L), 'g')
def corti(k):
    f = lambda p: d_gambe(p, .0850, .0900, .0900, .262, .7, .12); L = [_panta(f, k, (900, 380, 160)), *[st(anello_asse(V3(.097 * s, .272, .004), (.02 * s, 1, 0), .0830, .0085, Z(k, 18, 11, 7), Z(k, 6, 5, 4), 1.7), B_, STOFFA) for s in SI], *cintura(k, f, A_)[:1]]
    if k < 2:
        for s in SI: L.append(st(avvolgi(piatto(rett(.074, .066, .008, 2), .0090, .0030), s, G0, G1, .52, 26, f, .03, .084), A_, STOFFA, 1.08)); L.append(st(avvolgi(piatto(rett(.080, .024, .005, 1), .0130, .0026), s, G0, G1, .28, 26, f, .03, .084), A_, STOFFA, 1.14))
        z = fronte(f, [0.], [.430])[0]
        for s in SI: L.append(st(tubo(curva([(s * .008, .436, z + .004), (s * .020, .410, z + .010), (s * .024, .378, z + .008)], 3), .0036, 5), B_, LANA))
    return pesi(unisci(L), 'g')
def gonna(k):
    n = 16
    def f(p): y = p[:, 1]; z = (p[:, 2] + .008) / .82; a = np.arctan2(p[:, 0], z) * n / (2 * math.pi); t = np.clip((.436 - y) / .140, 0, 1.3); return smax(smax((np.hypot(p[:, 0], z) - .150 - .088 * t ** .82 + .018 * (a % 1.) * ss(.05, .5, t) - .008 * t) * .86, .292 - y, .006), y - .480, .02)
    m = st(rid(scol(f, (-.28, .27, -.25), (.28, .50, .22), .0085), Z(k, 1900, 720, 240)), A_, STOFFA); m = tieni(m, lambda p: p[:, 1] - .462)
    if k < 2: fuori = lambda p: np.where(np.hypot(p[:, 0], p[:, 2]) > .14, -1., 1.); m = fasce(m, lambda p: p[:, 1], [(.312, .324)], lambda q: q.tinta(B_), fuori); m = fasce(m, lambda p: p[:, 1], [(.331, .337)], lambda q: q.tinta(E_), fuori)
    return pesi2(m, 'b', (.42, .28, .55))
def tecnici(k): return canali(R.pantaloni, k, NERO=A_, NEON=E_)
def larghi(k):
    f = lambda p: d_gambe(p, .0860, .0930, .1040, .072, 1.3, .010); L = [_panta(f, k, (1500, 600, 230)), *cintura(k, f)]
    if k < 2:
        for s in SI: L.append(st(avvolgi(piatto(rett(.052, .010, .002, 1), .0040, .0010), s, G0, G1, .16, 40, f, .03, .086), A_, STOFFA, .85)); L.append(st(cordone(np.array([(.100, .425, .12), (.108, .330, .14), (.116, .220, .14), (.120, .110, .14)]) * V3(s, 1, 1), f, .0022, 4, 0, 4), A_, STOFFA, 1.12))
    return pesi(unisci(L), 'g')
def eleganti(k):
    f = lambda p: d_gambe(p, .0790, .0700, .0670, .122, .45, .045); L = [_panta(f, k), *cintura(k, f)]
    if k < 2:
        for s in SI: L.append(chiaro(st(cordone(np.array([(.094, .410, .12), (.100, .310, .12), (.106, .210, .12), (.108, .135, .10)]) * V3(s, 1, 1), f, .0026, 4, -.0004, 5), A_, STOFFA, 1.14), .7)); L.append(st(avvolgi(piatto(rett(.046, .0070, .002, 1), .0036, .0010), s, G0, G1, .14, 38, f, .03, .080), A_, STOFFA, .84))
    return pesi(unisci(L), 'g')
def tuta(k):
    f = lambda p: d_gambe(p, .0825, .0775, .0730, .160); m = _panta(f, k); b = lambda p: np.where(np.abs(p[:, 0]) > .10, np.abs(p[:, 2] + .002) - .0165, 1.); m = dipingi(m, b, lambda q: q.tinta(B_)); m = dipingi(m, lambda p: np.where(np.abs(p[:, 0]) > .10, np.abs(p[:, 2] + .002) - .0050, 1.), lambda q: q.tinta(E_)) if k < 2 else m; L = [m, *fondi(k, .168, .0530, .0135, A_, 1.08, 1.7), *cintura(k, f, A_, .446)[:1]]
    if k < 2:
        z = fronte(f, [0.], [.436])[0]
        for s in SI: L.append(st(tubo(curva([(s * .006, .440, z + .004), (s * .016, .412, z + .010), (s * .018, .372, z + .006)], 3), .0034, 5), E_, LANA))
    return pesi(unisci(L), 'g')
for i, (f, e) in enumerate(((dritti, {}), (corti, dict(gambe=1)), (gonna, dict(gambe=1)), (tecnici, {}), (larghi, {}), (eleganti, {}), (tuta, {}))): pz(f'leg{i + 1}', f, 'calzoni', **e)
# ---- scarpe (un piede nell'origine, la punta verso +z) -----------------------------------------------------------------------------------
def d_piede(p):
    d = smin(dell(p, (.002, .030, .058), (.0440, .030, .060)), dell(p, (0, .042, -.040), (.0360, .044, .040)), .040); d = smin(d, dcap(p, (0, .055, -.026), (0, .175, -.012), .0330, .0370), .030)
    for x, z, r in ((-.0250, .1130, .0165), (-.0035, .1170, .0125), (.0140, .1130, .0118), (.0285, .1040, .0110), (.0400, .0920, .0100)): d = smin(d, dell(p, (x, r * .92, z), (r * .95, r * .95, r * 1.25)), .0045)
    return smax(d, -p[:, 1], .004)
def piede(k, t=P_): return st(tieni(rid(scol(d_piede, (-.07, -.01, -.11), (.08, .20, .15), .0062), Z(k, 560, 200, 80)), lambda p: p[:, 1] - .172), t, CARTA)
def piedi(k): return scarpe(piede, k, y0=.080, y1=.125)
def _sul(g):
    def su(x, z):
        lo, hi = .03, .20
        for _ in range(26): m = (lo + hi) / 2; lo, hi = (m, hi) if g(V3(x, m, z)[None])[0] < 0 else (lo, m)
        return V3(x, lo, z)
    return su
def suola(k, t=B_, e=0., alta=1., n=(520, 160, 60), s=PIENO): m = rid(scol(lambda p: _suola(p, e), (-.10, -.006, -.14), (.11, .066, .19), .0068), Z(k, *n)); m.p[:, 1] *= alta; return st(m, t, s)
def d_gambale(p, y1, r0, r1, sotto_=d_tom): return smin(smax(sotto_(p), p[:, 1] - .135, .01), smax(dcap(p, (0, .090, -.030), (0, y1 + .05, -.014), r0, r1), p[:, 1] - y1, .008), .030)
def stivale(k):
    g = lambda p: d_gambale(p, .205, .0540, .0610); m = tieni(rid(scol(g, (-.08, .02, -.13), (.08, .23, .17), .0076), Z(k, 760, 300, 120)), lambda p: .036 - p[:, 1]); L = [st(m, A_, PIENO).lucido(.35), suola(k, B_), st(tubo(np.c_[np.sin(giri(Z(k, 18, 11, 7), 0, 360, False)) * .0605, np.full(Z(k, 18, 11, 7), .203), -.0165 + np.cos(giri(Z(k, 18, 11, 7), 0, 360, False)) * .0605], .0105, Z(k, 6, 5, 4), False, True, schiaccia=1.), E_, STOFFA)]
    if k < 2:
        for y, r in ((.112, .0585), (.160, .0595)): a = giri(Z(k, 18, 11), 0, 360, False); L.append(st(tubo(aderisci(np.c_[np.sin(a) * r, np.full(len(a), y), -.024 + np.cos(a) * r], g, .001, 6), .0056, 5, False, True), B_, PIENO).lucido(.3)); L.append(ferro(lastra(rett(.0190, .0220, .003, 1), .005, .001, [rett(.010, .012, .002, 1)] if k == 0 else ()).rot('y', 72).tr(aderisci([(.058, y, .002)], g, .004, 6)[0][0], y, .002)))
        if k == 0: su = _sul(d_tom); L.append(chiaro(st(cordone([su(math.sin(q) * .048, .070 + math.cos(q) * .050) for q in np.radians(np.linspace(-80, 80, 9))], d_tom, .0014, 4, 0, 2), A_, PIENO, 1.25), .8))
    return unisci(L)
def sandalo(k):
    g = d_piede; L = [piede(k), suola(k, B_, -.001, .62)]; L.append(st(tieni(rid(scol(lambda p: _suola(p, -.004), (-.10, -.006, -.14), (.11, .066, .19), .0085), Z(k, 160, 70, 30)), lambda p: .030 - p[:, 1]).tr(0, -.0165, 0), A_, STOFFA, 1.06))
    f = lambda p: d_piede(p) - .003; F = lambda P, w: L.append(st(striscia(P, f, w, .0030, .001, Z(k, 6, 3, 2)), A_, PIENO).lucido(.25)); F([(-.050, .012, .072), (-.030, .052, .072), (.004, .064, .070), (.036, .050, .066), (.050, .012, .060)], .0125); F([(-.040, .014, .010), (-.034, .060, .018), (0, .088, .022), (.034, .060, .018), (.040, .014, .010)], .0090); a = giri(Z(k, 16, 10, 7), 0, 360, False); L.append(st(tubo(aderisci(np.c_[np.sin(a) * .040, .108 + .012 * np.cos(a), -.020 + np.cos(a) * .040], f, .001, 6), .0048, Z(k, 5, 4, 4), False, True), A_, PIENO).lucido(.25))
    if k < 2: L.append(ferro(tornio([(.0080, 0), (.0086, .003), (.005, .005), (0, .0055)], 9, 40).rot('z', -90).tr(aderisci([(.045, .108, -.010)], f, .004, 6)[0][0], .108, -.010)))
    return unisci(L)
def elegante(k):
    g = lambda p: smax(d_tom(p * [1.06, 1.12, .97]), p[:, 1] - .098 - .012 * ss(-.05, -.09, p[:, 2]), .008); L = [calza(k)]; t = tieni(rid(scol(g, (-.08, .01, -.13), (.08, .14, .17), .0072), Z(k, 600, 250, 100)), lambda p: .022 - p[:, 1]); L.append(st(t, A_, PIENO).lucido(.80)); L.append(suola(k, B_, -.003, .46)); L.append(st(rid(scol(lambda p: smax(pianta(p[:, 0], p[:, 2], .002), np.maximum(np.abs(p[:, 1] - .012) - .012, p[:, 2] + .040), .004), (-.08, -.006, -.13), (.08, .03, -.02), .0075), Z(k, 90, 44, 20)), B_, PIENO)); su = _sul(g)
    if k < 2:
        L.append(chiaro(st(cordone([su(x, .072 + .012 * (1 - (x / .046) ** 2)) for x in np.linspace(-.046, .046, 7)], g, .0018, 4, 0, 2), A_, PIENO, .75), .8))
        for z in (.046, .030, .014): L.append(st(tubo([su(-.016, z), su(0, z) + V3(0, .003, 0), su(.016, z)], .0036, 4, False), E_, PIENO))
        c = su(0, .014) + V3(0, .006, .006)
        for s in SI: L.append(st(tubo(curva([c, c + V3(s * .016, .006, .002), c + V3(s * .030, -.004, .002), c + V3(s * .018, -.008, .006), c], 3), .0034, 4, False), E_, PIENO))
    return unisci(L)
def antigravita(k):
    g = lambda p: d_gambale(p, .175, .0560, .0590); t = tieni(rid(scol(g, (-.08, .03, -.13), (.08, .20, .17), .0076), Z(k, 620, 260, 110)), lambda p: .062 - p[:, 1]); L = [st(t, A_, PIENO).lucido(.55)]; n = Z(k, 26, 15, 9); a = giri(n, 0, 360, False); O = np.c_[np.sin(a) * .070, np.zeros(n), .014 + np.cos(a) * .130]; o = lambda e, y: aderisci(np.c_[O[:, 0], np.full(n, y), O[:, 2]], lambda p: pianta(p[:, 0], p[:, 2], e), 0, 5)
    L.append(st(rid(scol(lambda p: smax(pianta(p[:, 0], p[:, 2], .010), np.abs(p[:, 1] - .058) - .012, .008), (-.10, .03, -.14), (.11, .08, .19), .0080), Z(k, 260, 120, 50)), B_, PIENO).lucido(.5)); L.append(lume(rid(scol(lambda p: smax(pianta(p[:, 0], p[:, 2], -.004), np.abs(p[:, 1] - .036) - .013, .006), (-.10, .01, -.14), (.11, .06, .19), .0095), Z(k, 160, 80, 40)), 1.)); L.append(st(rid(scol(lambda p: smax(pianta(p[:, 0], p[:, 2], .006), np.abs(p[:, 1] - .012) - .012, .007), (-.10, -.01, -.14), (.11, .03, .19), .0080), Z(k, 260, 120, 50)), B_, PIENO).lucido(.5)); L.append(st(tubo(np.c_[np.sin(giri(Z(k, 18, 11, 7), 0, 360, False)) * .0585, np.full(Z(k, 18, 11, 7), .173), -.018 + np.cos(giri(Z(k, 18, 11, 7), 0, 360, False)) * .0585], .0100, Z(k, 6, 5, 4), False, True), E_, STOFFA))
    if k < 2:
        L.append(lume(cordone([(.0, .118, .060), (0, .140, .044), (0, .160, .044)], g, .0048, 5, .001, 3), .9))
        for s in SI: L.append(ferro(lastra([(0, 0), (.050, .016), (.058, .040), (.010, .030)][::-1], .008, .002).rot('y', 90).tr(s * .060, .088, .004), .7))
    return unisci(L)
def peloso(k):
    g = lambda p: d_gambale(p, .165, .0560, .0600); f = lambda p: smax(smax(dcap(p, (0, .110, -.030), (0, .220, -.014), .0700, .0740), np.abs(p[:, 1] - .150) - .042, .016) - .0035 * np.sin(p[:, 0] * 130) * np.sin(p[:, 1] * 120 + 1) * np.sin(p[:, 2] * 125 + 2), -9., .001); L = [suola(k, B_), st(tieni(rid(scol(g, (-.08, .02, -.13), (.08, .19, .17), .0080), Z(k, 420, 190, 80)), lambda p: .036 - p[:, 1]), A_, STOFFA), st(rid(scol(f, (-.10, .09, -.13), (.10, .21, .08), .0078), Z(k, 620, 240, 90)), B_, LANA)]
    if k < 2:
        for x, y in ((-.016, .086), (.020, .080)): c = V3(x, y, .064); L.append(st(sfera(.0150, Z(k, 9, 6), an=Z(k, 7, 5)).tr(*c), E_, LANA)); L.append(st(tubo([c, (0, .116, .046)], .0034, 4, False), E_, LANA))
    return unisci(L)
def alte(k): return canali(R.scarpe, k)
pz('piedi', piedi, 'gambe', .15)
for i, f in enumerate((None, stivale, sandalo, elegante, antigravita, peloso)): pz(f'fee{i + 1}', (lambda k, f=f: scarpe(f, k, y0=.110, y1=.150)) if f else alte, 'gambe', .15)
# ---- mani ---------------------------------------------------------------------------------------------------------------------------------
def _gonfia(m, d): m.p = m.p + m.n * d; m.c[:] = G128; return m
def guanti(k):
    L = [_gonfia(st(mani(k), A_, STOFFA), .0030), _gonfia(st(aperte(k), A_, STOFFA), .0030)]; L += polsini(k, B_, r=.0470, h=.0125, alto=1.5, giu=-.006, om=1.)
    if k < 2:
        for q in L[:1]: pass
    return unisci(L)
def mezzi(k):
    L = []
    for m in (mani(k), aperte(k)): m = _gonfia(st(m, A_, STOFFA), .0032); L.append(tieni(m, lambda p: (ax(p) - B2) @ D2 - .056))
    L += polsini(k, B_, r=.0465, h=.0095, alto=1.5, giu=-.006, om=1.)
    if k < 2:
        for s in SI: L += [rigido(ferro(q if s > 0 else _sx(q)), 'co4' if s > 0 else 'co3') for q in [sfera(.0062, 7, an=5).tr(*(B2 + D2 * .036 + P0.PA2 * -.034 + P0.LA2 * z)) for z in (-.020, 0, .020)]]
    return unisci(L)
def _orologio(k, r):
    c, d = B2 - D2 * .012, D2; fu = norm(V3(-d[1], d[0], 0)); n = norm(fu + V3(0, 0, .75)); L = [st(anello_asse(c, d, r, .0058, Z(k, 20, 12, 8), Z(k, 6, 5, 4), 2.3), A_, PIENO).lucido(.35)]; q = c + n * (r + .004); F = lambda m: posa(m, q, n, -d); L.append(ferro(F(tornio([(.0225, -.004), (.0250, .002), (.0235, .008), (.0200, .0095), (.0190, .0070), (0, .0070)], Z(k, 18, 11, 7), 40).rot('x', 90)))); L.append(lume(F(tornio([(.0186, .0074), (0, .0076)], Z(k, 16, 10, 6)).rot('x', 90)), .55))
    if k < 2: L += [st(F(cubo(.0024, l, .0022).tr(0, l / 2, .0086).rot('z', a)), B_, PIENO) for l, a in ((.0135, -20), (.0095, 118))]; L.append(ferro(F(sfera(.0040, 6, an=4).tr(.0265, 0, .003))))
    return rigido(unisci(L), 'avS')
def _bracciali(k, r):
    L = []
    for s in SI:
        Zx = V3(s, 1, 1); o = 'avS' if s > 0 else 'avD'; q = [ferro(anello_asse((B2 - D2 * .006) * Zx, D2 * Zx, r + .0010, .0052, Z(k, 20, 12, 8), Z(k, 6, 5, 4), 1.), .95), st(anello_asse((B2 - D2 * .022) * Zx, D2 * Zx, r + .0008, .0062, Z(k, 20, 12, 8), Z(k, 6, 5, 4), 1.2), A_, PIENO).lucido(.6)]
        if k < 2:
            for i in range(Z(k, 10, 6)): a = 2 * math.pi * i / Z(k, 10, 6); fu = norm(V3(-D2[1], D2[0], 0)); c = B2 - D2 * .038 + (fu * math.cos(a) + V3(0, 0, 1) * math.sin(a)) * (r + .003); q.append(st(sfera(.0080, 6, an=5).tr(*(c * Zx)), B_ if i % 2 else E_, PIENO).lucido(.75))
        L.append(rigido(unisci(q), o))
    return unisci(L)
pz('glo1', guanti, 'busto', .2, mani=1); pz('glo2', mezzi, 'busto', .2); pz('glo3', lambda k: _orologio(k, .0690), 'busto', .1); pz('glo3n', lambda k: _orologio(k, .0410), None, .1); pz('glo4', lambda k: _bracciali(k, .0690), 'busto', .1); pz('glo4n', lambda k: _bracciali(k, .0410), None, .1)
