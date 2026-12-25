# Le persone del Rift: corpo, viso, capelli a pezzi (frangia, dietro, extra), vestiti e accessori, tutti sullo stesso scheletro.
# Ogni pezzo è una funzione del dettaglio k (0 vicino, 2 lontano) e porta i colori come canali: il gioco li tinge come vuole chi gioca.
# Canali: 1 pelle · 2 capelli · 3 primo colore · 4 secondo colore · 5 terzo colore · 6 luce · 7 metallo · 0 colore fisso.
# Nei capelli il colore del vertice non è un colore: rosso = ombra della ciocca, verde = quanto è punta, blu = ciocca colorata.
# Uso: python persone.py ../data/persone.txt [pezzi…]   (con dei nomi rifà solo quelli e prende gli altri dalla dispensa)
import numpy as np, math, sys, os, pickle, hashlib
from forme import *
import ragazzo as R
from ragazzo import V3, OSSA, PADRE_R, RET, B0, B1, B2, D1, D2, G0, G1, G2, _dir, d_testa, d_collo, d_tronco, d_manica, d_orecchio, d_massa0, d_massa, d_mano, d_aperta, OR, C0
OR = (.234, .941, -.013)
from ragazzo import fronte, stendi, avvolgi, aderisci, cordone, stella, piatto, cubo, _sx, _tela, _giro, pesi, pianta
from gatti import lega, rigido, ax, anello_asse, anello_su, rid, scol, IX, NOMI
P_, C_, A_, B_, E_, L_, F_ = 1, 2, 3, 4, 5, 6, 7 # pelle, capelli, A, B, terzo, luce, ferro
G128 = 128 / 255
def Z(k, *a): return a[min(k, len(a) - 1)]
def st(m, t=A_, s=STOFFA, k=1.): m.c[:] = np.clip(G128 * k, 0, 1); m.s[:] = t; m.e[:, 0] = s; return m
def fisso(m, c, s=PIENO): return m.col(c).mat(s).tinta(0)
def ferro(m, l=.9): return st(m, F_, METALLO).lucido(l)
def lume(m, l=.6, t=L_): return st(m, t, PIENO).luce(l)
def neutro(m, c, t, s=None):
    """da colore fisso a canale: resta solo il chiaroscuro"""
    m.c = np.clip(m.c / hx(c) * G128, 0, 1); m.s[:] = t
    if s is not None: m.e[:, 0] = s
    return m
def poi(m, *f):
    for g in f: g(m)
    return m
# ---- registro dei pezzi -----------------------------------------------------------------------------------------------------------
PEZZI = {}; EXTRA = {}
def pz(nome, f, sfondo='tutto', dist=.30, forza=.88, **extra): PEZZI[nome] = (f, sfondo, dist, forza); EXTRA[nome] = extra
_sf = {}
def sfondo(n):
    """corpi grossolani che fanno ombra ai pezzi: testa, busto, braccia, gambe"""
    if n not in _sf:
        A = {'testa': lambda: scol(d_viso, (-.24, .77, -.26), (.24, 1.34, .23), .02), 'chioma': lambda: scol(lambda p: np.minimum(d_massa(p), d_viso(p)), (-.31, .77, -.32), (.31, 1.39, .25), .02), 'busto': lambda: scol(lambda p: smin(d_tronco(p) - .012, d_manica(p), .036), (-.42, .36, -.2), (.42, .80, .2), .02), 'gambe': lambda: scol(R.d_pant, (-.24, .13, -.16), (.24, .50, .16), .02), 'piedi': lambda: scol(lambda p: dell(ax(p), (.108, .06, .03), (.07, .075, .12)), (-.2, -.02, -.12), (.2, .15, .17), .02),
             'nudo': lambda: scol(lambda p: np.minimum(d_tronco(p) + .010, d_braccio(p)), (-.42, .34, -.2), (.42, .80, .2), .018), 'tronco': lambda: scol(lambda p: d_tronco(p) + .004, (-.24, .28, -.2), (.24, .80, .2), .018), 'gambe0': lambda: scol(d_gamba, (-.24, .03, -.12), (.24, .46, .12), .018), 'piedi0': lambda: scol(lambda p: dell(ax(p), (.108, .04, .03), (.05, .05, .10)), (-.2, -.02, -.12), (.2, .12, .17), .02)}
        N = {'tutto': ('chioma', 'busto', 'gambe', 'piedi'), 'corpo': ('testa', 'busto', 'gambe', 'piedi'), 'sotto': ('busto', 'gambe', 'piedi'), 'capo': ('testa', 'busto'), 'abito': ('testa', 'nudo', 'gambe0', 'piedi0'), 'calzoni': ('nudo', 'gambe0', 'piedi0'), 'pelle': ('testa', 'tronco')}.get(n, (n,)); V, T, k = [], [], 0
        for a in N:
            m = _sf.get('_' + a) or A[a](); _sf['_' + a] = m; V.append(m.p); T.append(m.t + k); k += len(m.p)
        _sf[n] = (np.concatenate(V), np.concatenate(T))
    return _sf[n]
def ombra(m, sf='tutto', dist=.30, forza=.88, n=56): return ao(m, dist, n, suolo=False, passo=.0006, mxs=4, su=.006, extra=sfondo(sf) if sf else None, forza=forza, liscio=1)
def chiaro(m, a): m.u = np.zeros((len(m.p), 2)); m.u[:, 1] = 100 + a * 100; return m # l'ombra non scende sotto a: per cuciture e bordi sottili
# ---- corpo ------------------------------------------------------------------------------------------------------------------------
def d_viso(p): u = np.maximum(.905 - p[:, 1], 0); q = p.copy(); q[:, 1] -= .25 * u * u / (u + .03); return d_testa(q) # mento piu' corto e tondo
def testa(k):
    m = rid(scol(d_viso, (-.24, .77, -.26), (.24, 1.34, .23), .0105), Z(k, 1700, 700, 260)); st(m, P_, CARTA); m.e[:, 1] = ss(.02, .07, m.p[:, 2]); L = [m] # vento = maschera del viso
    c = rid(scol(d_collo, (-.06, .70, -.07), (.06, .86, .05), .010), Z(k, 160, 80, 40)); L.append(st(c, P_, CARTA, .97)); return rigido(unisci(L), 'testa')
OG = -46
def _orecchie(k, f, hi=1.03, n=(460, 160, 54)):
    o = rid(scol(f, (.16, .83, -.10), (.36, hi, .06), .0074), Z(k, *n)); o = tieni(o, lambda p: .172 - p[:, 0]); st(o, P_, CARTA); q = _giro(o.p, OR, OG); o.c = o.c * (1 - .34 * np.exp(-((q[:, 1] - .006) / .034) ** 2 - ((q[:, 2] - .000) / .024) ** 2)[:, None] * V3(.35, .9, 1.) * (q[:, 0] > -.006)[:, None]); return rigido(unisci([o, o.specchio()]), 'testa')
def d_orecchio2(p):
    """orecchio con elice, antelice e lobo, la conca verso chi guarda"""
    q = _giro(ax(p), OR, OG); d = dell(q, (0, .004, 0), (.022, .056, .050)); d = smin(d, dell(q, (0, -.038, .012), (.018, .022, .024)), .018); d = smax(d, -dell(q, (.022, .008, -.004), (.021, .038, .032)), .008); return smin(d, dcap(q, (.007, .022, .006), (.006, -.012, .016), .0055, .0075), .010)
def d_elfo(p):
    q = _giro(ax(p), OR, OG); return smin(d_orecchio2(p), dcap(q, (-.004, .030, -.018), (.004, .118, -.050), .026, .004), .035)
def _nudo(d, k, n, lo, hi, vx, via, parti):
    m = rid(scol(d, lo, hi, vx), Z(k, *n)); m = tieni(m, via) if via else m; return pesi(st(m, P_, CARTA), parti)
def d_braccio(p, r=0): q = ax(p); return smin(dcap(q, B0, B1, .041 + r, .0365 + r), dcap(q, B1, B2 - D2 * .012, .0365 + r, .0390 + r), .012) # al polso copre l'attacco della mano
def d_gamba(p, r=0): q = ax(p); return smin(dcap(q, G0, G1, .064 + r, .050 + r), dcap(q, G1, G2 + [0, -.03, 0], .051 + r, .038 + r), .015)
def braccia(k): return _nudo(d_braccio, k, (640, 260, 90), (-.42, .38, -.12), (.42, .78, .12), .0085, None, 'bm') # si vedono sotto le maniche corte
def gambe(k): return _nudo(lambda p: smin(d_gamba(p), dell(p, (0, .415, -.004), (.120, .062, .096)), .04), k, (760, 300, 110), (-.2, .05, -.13), (.2, .49, .13), .0095, lambda p: p[:, 1] - .46, 'g')
_am = math.radians(40); PA2 = R.PALMO * math.cos(_am) - R.LARGO * math.sin(_am); LA2 = R.LARGO * math.cos(_am) + R.PALMO * math.sin(_am)
def d_pugno(p):
    q = (ax(p) - B2) / 1.17; l = np.c_[q @ D2, q @ PA2, q @ LA2]; d = smin(dcap(l, (-.04, 0, 0), (.010, 0, 0), .032, .034), dell(l, (.036, -.001, .000), (.043, .030, .043)), .022)
    for i, b in enumerate((-.0315, -.0108, .0108, .0322)): e = (.009, .002, .000, .003)[i]; f = np.minimum(dcap(l, (.046 - e, -.008, b), (.073 - e, .000, b), .0150, .0150), np.minimum(dcap(l, (.073 - e, .000, b), (.079 - e, .024, b * .96), .0150, .0142), dcap(l, (.079 - e, .024, b * .96), (.062 - e, .037, b * .94), .0142, .0130))); d = smin(d, f, .0030)
    t = np.minimum(dcap(l, (.006, .008, .032), (.036, .016, .055), .0180, .0168), dcap(l, (.036, .016, .055), (.064, .026, .052), .0168, .0150)); return smin(d, t, .0050) * 1.17
def mani(k):
    """pugni morbidi e mani aperte (il gioco mostra le une o le altre)"""
    m = rid(scol(d_pugno, (.17, .25, -.12), (.45, .53, .16), .0044), Z(k, 1300, 360, 90)); m = tieni(m, lambda p: -((p - B2) @ D2 + .020)); st(m, P_, CARTA); q = m.p - B2; m.c = m.c * (1 - .12 * ss(.045, .115, q @ D2)[:, None] * V3(.10, .72, .85)); m = unisci([m, m.specchio()]); x = m.p[:, 0] > 0; s = ss(-.022, .006, (ax(m.p) - B2) @ D2); return lega(m, {'co4': s * x, 'avS': (1 - s) * x, 'co3': s * ~x, 'avD': (1 - s) * ~x})
def aperte(k):
    m = rid(scol(d_aperta, (.16, .24, -.08), (.45, .53, .13), .0048), Z(k, 560, 200, 60)); m = tieni(m, lambda p: -((p - B2) @ D2 + .020)); st(m, P_, CARTA); q = m.p - B2; m.c = m.c * (1 - .12 * (ss(.085, .125, q @ D2) + .6 * ss(.0, .02, q @ R.NF) * ss(.02, .05, q @ D2))[:, None] * V3(.10, .72, .80)); return unisci([rigido(m.copia(), 'co2'), rigido(m.specchio(), 'co1')])
pz('testa', testa, 'capo'); pz('orec0', lambda k: _orecchie(k, d_orecchio2), 'testa', .12); pz('orec1', lambda k: _orecchie(k, d_elfo, 1.09, (460, 170, 60)), 'testa', .12)
pz('braccia', braccia, 'pelle', .15); pz('gambe', gambe, None); pz('mani', mani, 'pelle', .2); pz('aperte', aperte, None, .06)
# ---- capelli ----------------------------------------------------------------------------------------------------------------------
KA = .00088
def IA(u, v): return (u - 712) * KA, .968 + (625.5 - v) * KA # dalla foto dell'amministratore ai metri
_seme = [0]
def ciocca(C, W, k, sp=.46, ombra_=1., radice=.70, guarda=0., n=None, punta=1.75, sfuma=.36, tinta=0., tip=(.42, 1.), lati=None, sotto=.018, piega=0., dorso=None):
    """petalo bombato lungo la curva: dorso verso fuori, punta affilata, bordo netto sotto. tinta=1 → ciocca colorata; piega = quanto abbraccia la testa (1/raggio)"""
    _seme[0] += 1; j = _seme[0]; rg = np.random.default_rng(j * 7 + 1); n = n or Z(k, 10, 6, 4); a1, a2 = lati or Z(k, (5, 2), (3, 1), (2, 1)); Q = curva(C, 8); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; t = 1 - (1 - np.linspace(0, 1, n)) ** 1.2; t = np.r_[0, .022, .065, 1 - (1 - np.linspace(.03, 1, n - 2)[1:]) ** 1.2] if k == 0 else t; n = len(t); Q = np.stack([np.interp(t * L[-1], L, Q[:, i]) for i in range(3)], 1); T = norm(np.gradient(Q, axis=0)); O = norm(Q - np.c_[np.zeros(n), np.minimum(Q[:, 1], 1.10), np.full(n, -.04)]) + V3(0, .1, 1.) * guarda if dorso is None else dorso(Q); N = norm(O - T * np.sum(O * T, 1)[:, None])
    for _ in range(2): N = norm(np.r_[N[:1], (N[:-2] + 2 * N[1:-1] + N[2:]) / 4, N[-1:]])
    N = norm(N - T * np.sum(N * T, 1)[:, None]); B = np.cross(T, N); x = np.clip((t - sfuma) / (1 - sfuma), 0, 1); Q = Q - N * (sotto * (1 - ss(0, .24, t)))[:, None]; w = W * (radice + (1 - radice) * np.sin(np.clip(t / .36, 0, 1) * math.pi / 2)) * np.sqrt(np.clip(1 - (1 - np.clip(t / .11, 0, 1)) ** 2, .02 if k == 0 else .3, 1)) * np.maximum(1 - x ** punta, 0) ** .95; h = sp * np.sqrt(w * W); O_ = []
    for a in (np.linspace(0, math.pi, a1 + 1), np.linspace(math.pi, 2 * math.pi, a2 + 1)):
        cs, sn = np.cos(a), np.sin(a); y = np.where(sn > 0, np.abs(sn) ** .95, -.20 * np.abs(sn)); P = Q[:, None] + B[:, None] * (cs * w[:, None])[..., None] + N[:, None] * (y * h[:, None] - piega / 2 * (cs * w[:, None]) ** 2)[..., None]; m_ = len(a); du = np.gradient(P, axis=0); dv = np.gradient(P, axis=1); nn = norm(np.cross(du, dv)); nn[-1] = nn[-2]; s_ = np.sign(np.sum(nn[1, m_ // 2] * (N[1] if a[0] == 0 else -N[1]))); nn = nn * (s_ or 1)
        g = np.arange(n * m_).reshape(n, m_); a_, b_, c_, d_ = g[:-1, :-1].ravel(), g[:-1, 1:].ravel(), g[1:, 1:].ravel(), g[1:, :-1].ravel(); tr = np.r_[np.c_[a_, b_, c_], np.c_[a_, c_, d_]]; p = P.reshape(-1, 3); q = p[tr]; tr = tr[np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) > 1e-11]; tt = np.repeat(t, m_); cc = np.tile(np.abs(cs), n); m = M(p, tr, nn.reshape(-1, 3)).orienta()
        O_.append(_pelo(m, np.repeat(T, m_, 0), np.c_[np.tile(cs, n) * W * 6. + j * 1.37 % 9, tt * L[-1] * 6. + j * .71 % 5], ombra_ * (1 + (rg.random() - .5) * .07) * (.86 + .14 * ss(0, .34, tt) + .06 * ss(.55, 1, tt)) * (1 - .10 * cc ** 5), ss(tip[0], tip[1], tt), tinta))
    return unisci(O_)
def _pelo(m, T, u, ombra_, punta=0., tinta=0.):
    m.c = np.c_[np.clip(np.broadcast_to(np.asarray(ombra_, 'f8'), len(m.p)) * G128, 0, 1), np.broadcast_to(np.asarray(punta, 'f8'), len(m.p)), np.broadcast_to(np.asarray(tinta, 'f8'), len(m.p))]; m.s[:] = C_; m.e[:, 0] = PELO; m.e[:, 1:4] = norm(T) * .5 + .5; m.u = np.asarray(u, 'f8'); return m # gli extra portano il verso dei fili
class Chioma:
    """raccoglie le ciocche di un pezzo; K = direzione del vortice da cui escono"""
    def __init__(s, k, K=(.10, 1., .18), seme=0): s.k = k; s.L = []; s.K = norm(V3(*K)); s.F = norm(V3(0, 0, 1.) - s.K * s.K[2]); r = np.cross(s.F, s.K); s.R = r * np.sign(r[0]); s.rg = np.random.default_rng(23 + seme); _seme[0] = seme * 100; s.lati = Z(k, (7, 2), (4, 1), (2, 1))
    def piu(s, *a, **q): s.L.append(ciocca(*a, **q))
    def traccia(s, U, W, su=.004, dz=0., su1=None, om=1., sp=.46, liv=2, r=.70, I=IA, **q):
        """ciocca ricalcata: punti (u, v) della foto stesi sulla massa o sulla fronte, sollevati di su (su1 in punta), punta spinta indietro di dz"""
        if s.k > liv: _seme[0] += 1; return
        if 262 < U[0][1] < 345 and su < .03: U = [(712 + (U[0][0] - 712) * .28, 254 + (U[0][1] - 254) * .22)] + list(U); r = min(r, .52)
        X, Y = np.array([I(*q_[:2]) for q_ in U]).T; t = np.linspace(0, 1, len(U)); S = su + ((su if su1 is None else su1) - su) * t ** 2; P = np.array([[x, y, fronte(lambda p, h=h: np.minimum(d_massa0(p), d_testa(p) - .008) - h, [x], [y])[0]] for x, y, h in zip(X, Y, S)]); P[:, 2] += dz * t ** 1.4; q.setdefault('lati', s.lati); s.L.append(ciocca(P, W, s.k, sp, om, r, **q))
    def libera(s, C, W, om=1., sp=.60, liv=2, r=.80, gu=1.1, **q):
        if s.k > liv: _seme[0] += 1; return
        C = np.asarray(C, 'f8')
        if C[0, 1] > 1.13 and abs(C[0, 0]) > .05: x, y = C[0, 0] * .30, 1.297 + (C[0, 1] - 1.297) * .25; C = np.r_[[V3(x, y, max(fronte(d_massa0, [x], [y])[0] + .002, C[0, 2]))], C]; r = min(r, .55)
        q.setdefault('lati', s.lati); s.L.append(ciocca(C, W, s.k, sp, om, r, gu, **q))
    def sfer(s, az, th, su, f=None):
        """punto sulla massa: th gradi dal vortice, az gradi (0 davanti, 90 a sinistra del personaggio, 180 dietro)"""
        a, t = math.radians(az), math.radians(th); d = s.K * math.cos(t) + (s.F * math.cos(a) + s.R * math.sin(a)) * math.sin(t); lo, hi = 0., .7; f = f or (lambda q: min(d_massa0(q)[0], d_testa(q)[0]))
        for _ in range(26): m = (lo + hi) / 2; lo, hi = (m, hi) if f((C0 + d * m)[None]) < su else (lo, m)
        return C0 + d * lo
    def fila(s, az, t0, t1, W, su, fuori, om=1., liv=2, giro=1., sp=.46, **q):
        """ciocca della nuca: scende dal vortice e si apre in fondo; ogni fila copre l'attacco di quella sotto"""
        r = s.rg.random(6); az += (r[0] - .5) * 9 * giro; t1 += (r[1] - .5) * 11 * giro; W *= .90 + .24 * r[2]; lato = 1 if az < 183 else -1; tw = (lato * (-6 - 13 * r[3]) if r[5] < .72 else lato * 12 * r[3]) * (1 + .4 * math.cos(math.radians(az))) * giro; fuori *= .7 + .6 * r[4]
        if s.k > liv: _seme[0] += 1; return
        T_ = np.linspace(0, 1, 6); C = np.array([s.sfer(az + tw * t * t, t0 + (t1 - t0) * t, su) for t in T_]); g = np.clip((T_ - .45) / .55, 0, 1)[:, None] ** 1.7; o = C - V3(0, 1.0, -.03); o[:, 1] = 0; s.L.append(ciocca(C + norm(o) * fuori * g + V3(0, .022, 0) * g, W, s.k, sp, om * (.97 + .06 * r[5]), **q))
    def fine(s): return unisci(s.L)
def lega_capelli(m, extra=None, vicino=None):
    """le ciocche ai lati e dietro oscillano un poco (ossa orS e orD); extra = peso sull'osso a molla co5"""
    p = m.p; w = ss(.20, .33, np.abs(p[:, 0])) * .55 + ss(-.22, -.33, p[:, 2]) * .30; w = np.clip(w, 0, .7) * ss(1.36, 1.20, p[:, 1]); c = np.zeros(len(p)) if extra is None else extra; w = w * (1 - c); return lega(m, {'orS': w * (p[:, 0] > 0), 'orD': w * (p[:, 0] <= 0), 'co5': c, 'testa': 1 - w - c})
def massa(k):
    """la calotta piena sotto le ciocche, comune a tutte le acconciature"""
    m = rid(scol(d_massa, (-.31, .80, -.32), (.31, 1.39, .25), .014), Z(k, 900, 380, 150)); K = norm(V3(.10, 1., .18)); F = norm(V3(0, 0, 1.) - K * K[2]); r = np.cross(F, K); r = r * np.sign(r[0]); q = m.p - C0; T = -K + m.n * (m.n @ K)[:, None]; az = np.arctan2(q @ r, q @ F); th = np.arccos(np.clip(norm(q) @ K, -1, 1)); return lega_capelli(_pelo(m, T, np.c_[az * 1.5, th * 1.6], .84))
pz('massa', massa, 'capo', capelli=1)
# frangia dell'amministratore: ricalcata dalla foto, ciocca per ciocca
def _pa(*q): return np.array([V3(*IA(u, v), z) for u, v, z in q])
def fronte_cascata(k):
    H = Chioma(k, seme=1); D = H.traccia; A = H.libera
    D([(585, 300), (478, 392), (428, 482), (420, 568), (440, 632), (481, 679)], .038, .004, su1=.012, om=.95)
    D([(618, 288), (532, 372), (474, 462), (456, 548), (468, 612), (497, 648)], .046, .012, su1=.016)
    D([(645, 292), (592, 378), (552, 452), (530, 520), (518, 579)], .037, .018, su1=.018)
    D([(655, 320), (628, 410), (632, 490), (652, 555), (674, 606)], .031, .016, su1=.016, om=.98)
    D([(740, 285), (776, 372), (788, 450), (778, 522), (752, 592)], .034, .012, su1=.014, om=.97)
    D([(672, 318), (662, 420), (682, 504), (716, 572), (766, 626)], .046, .024, su1=.018, sp=.52, tinta=1)
    D([(752, 285), (806, 366), (842, 440), (868, 512), (907, 588)], .032, .014, su1=.016)
    D([(770, 275), (842, 345), (894, 425), (928, 508), (969, 598)], .046, .020, su1=.018)
    D([(790, 262), (900, 335), (964, 425), (992, 515), (1023, 600)], .048, .016, su1=.020, om=.99)
    D([(955, 520), (962, 585), (948, 635), (924, 674)], .027, .010, su1=.012, om=.95, liv=1, r=.85); D([(985, 545), (984, 610), (964, 655), (932, 694)], .029, .006, su1=.010, om=.92, liv=1, r=.85)
    D([(445, 520), (432, 600), (446, 640), (468, 668)], .022, .000, su1=.006, om=.90, liv=0, r=.85)
    # la ciocca a esse che attraversa la frangia
    D([(724, 292), (702, 262), (671, 257), (650, 290), (662, 338), (705, 380), (767, 411), (831, 426), (893, 431)], .041, .034, su1=.040, sp=.62, r=.55, om=1.03, n=Z(k, 18, 9, 5), punta=2.1, sfuma=.34, lati=Z(k, (9, 3), (4, 1), (2, 1)))
    # il corno in alto a sinistra di chi guarda, e le ciocche piccole attorno al vortice
    A(_pa((716, 246, .128), (640, 238, .126), (566, 234, .092), (508, 214, .058), (479, 176, .036), (467, 128, .026)), .037, 1.03, .66, r=.55, n=Z(k, 16, 8, 5), punta=2.0, lati=Z(k, (9, 3), (4, 1), (2, 1)))
    A(_pa((704, 268, .134), (712, 228, .128), (742, 204, .110), (782, 198, .088), (826, 214, .070), (872, 250, .058)), .024, 1.0, .60, liv=1, r=.6, n=Z(k, 13, 6, 4))
    A(_pa((716, 276, .140), (748, 246, .134), (806, 244, .118), (880, 284, .096), (944, 350, .070), (990, 420, .044)), .036, 1.01, .50, r=.55)
    A(_pa((640, 212, .060), (600, 205, .040), (552, 214, .024), (506, 232, .010), (450, 262, -.010)), .036, .97, .50, liv=1); A(_pa((700, 196, .050), (744, 172, .030), (800, 172, .012), (850, 196, .000), (900, 238, -.010)), .040, .97, .50, liv=1)
    return lega_capelli(H.fine())
pz('capF1', fronte_cascata, 'capo', capelli=1)
def dietro_punte(k):
    """dietro e ai lati: ciuffi corti che si aprono a punta (l'amministratore)"""
    H = Chioma(k, (.03, 1., .22), 2); H.lati = Z(k, (6, 2), (3, 1), (2, 1)); A = H.libera
    # fianco a sinistra di chi guarda
    A(_pa((640, 262, .100), (548, 262, .070), (456, 292, .030), (392, 306, .004), (352, 294, -.006), (326, 267, -.010)), .034, 1.02, .56); A(_pa((575, 290, .080), (470, 330, .030), (396, 364, -.010), (346, 398, -.028), (315, 433, -.040)), .034, .98, .56)
    A(_pa((585, 300, .110), (482, 368, .074), (406, 436, .030), (346, 474, .006), (308, 480, -.004), (278, 471, -.010)), .042, 1.0, .54); A(_pa((530, 372, .090), (442, 440, .050), (380, 494, .014), (338, 540, -.008), (313, 583, -.020)), .040, .97, .54); A(_pa((500, 410, .080), (430, 478, .040), (382, 542, .010), (356, 582, -.006), (347, 612, -.014)), .036, .95, .54, liv=1); A(_pa((470, 455, .060), (416, 532, .022), (388, 600, -.004), (352, 650, -.020)), .036, .93, .54)
    # fianco a destra
    A(_pa((860, 236, .020), (944, 276, .000), (1004, 342, -.020), (1040, 392, -.030), (1068, 404, -.034), (1096, 392, -.038)), .038, 1.0, .56); A(_pa((940, 300, .050), (1014, 392, .018), (1052, 452, .000), (1080, 474, -.008), (1108, 469, -.012)), .036, 1.0, .54)
    A(_pa((960, 350, .080), (1030, 448, .040), (1070, 512, .014), (1096, 530, .004), (1124, 516, -.002)), .046, .99, .54); A(_pa((930, 320, .110), (986, 396, .084), (1012, 446, .066), (1048, 472, .054)), .030, 1.02, .50, liv=1); A(_pa((950, 370, .104), (1002, 452, .074), (1024, 500, .058), (1058, 523, .048)), .034, 1.01, .50); A(_pa((960, 430, .096), (1004, 506, .068), (1028, 550, .054), (1061, 568, .044)), .032, .99, .50, liv=1)
    A(_pa((990, 440, .060), (1040, 530, .020), (1064, 588, .000), (1082, 606, -.008), (1104, 598, -.014)), .042, .96, .54); A(_pa((1000, 510, .040), (1022, 590, .004), (1040, 634, -.012), (1064, 650, -.020)), .036, .93, .54, liv=1); A(_pa((1000, 580, .010), (1016, 640, -.014), (1012, 690, -.030)), .028, .90, .54, liv=1)
    # nuca vista da davanti, sotto le orecchie
    for u, v, z, w in ((416, 724, -.100, .030), (456, 760, -.092, .034), (500, 783, -.080, .032), (536, 786, -.072, .026), (1010, 692, -.110, .028), (934, 776, -.092, .034), (880, 800, -.080, .030)): x, y = IA(u, v); A(np.array([V3(x * .82, y + .150, z - .02), V3(x * .92, y + .070, z - .012), V3(x, y, z)]), w, .90, .60, liv=1, gu=.5)
    B = H.fila
    for az in (122, 142, 161, 180, 199, 218, 238): B(az, 118, 166, .044, -.004, .036, .90)
    for az in (108, 131, 153, 175, 197, 219, 241, 260): B(az, 88, 141, .054, -.002, .050, .93)
    for az in (92, 117, 142, 167, 192, 217, 242, 268): B(az, 58, 114, .060, .002, .054, .97)
    for az in (74, 101, 130, 160, 190, 220, 248, 282): B(az, 28, 88, .064, .007, .046, 1.)
    for az in (70, 108, 150, 192, 236, 284): B(az, 4, 60, .066, .012, .034, 1.02)
    return lega_capelli(H.fine())
pz('capD1', dietro_punte, 'capo', capelli=1)
def anello(k):
    """il ciuffo ad anello: un nastro pieno che esce dal vortice, fa il giro e rientra"""
    n = Z(k, 36, 16, 8); s = Z(k, 13, 8, 5); P = _pa((712, 232, .070), (678, 206, .074), (655, 172, .070), (650, 132, .062), (672, 92, .052), (722, 66, .040), (784, 60, .028), (846, 78, .018), (888, 116, .012), (901, 160, .010), (888, 202, .010), (860, 232, .012), (836, 262, .016)); Q = curva(P, 6); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; t = np.linspace(0, 1, n); Q = np.stack([np.interp(t * L[-1], L, Q[:, i]) for i in range(3)], 1); T = norm(np.gradient(Q, axis=0)); c = V3(*IA(776, 146), .036); N = norm(Q - c); N = norm(N - T * np.sum(N * T, 1)[:, None]); B = np.cross(T, N); w = np.interp(t, [0, .10, .30, .62, .90, 1], [.020, .026, .0285, .0235, .0205, .016]); h = np.interp(t, [0, .10, .30, .62, .90, 1], [.026, .034, .036, .033, .028, .020]); a = np.linspace(0, 2 * math.pi, s + 1); e = .82
    cs, sn = np.cos(a), np.sin(a); X = np.sign(cs) * np.abs(cs) ** e; Y = np.sign(sn) * np.abs(sn) ** e; G = Q[:, None] + N[:, None] * (X * w[:, None])[..., None] + B[:, None] * (Y * h[:, None])[..., None]; nn = norm(N[:, None] * (np.sign(cs) * np.abs(cs) ** (2 - e) / w[:, None])[..., None] + B[:, None] * (np.sign(sn) * np.abs(sn) ** (2 - e) / h[:, None])[..., None]); g = np.arange(n * (s + 1)).reshape(n, s + 1); a_, b_, c_, d_ = g[:-1, :-1].ravel(), g[:-1, 1:].ravel(), g[1:, 1:].ravel(), g[1:, :-1].ravel(); m = M(G.reshape(-1, 3), np.r_[np.c_[a_, b_, c_], np.c_[a_, c_, d_]], nn.reshape(-1, 3)).orienta(); tt = np.repeat(t, s + 1)
    m = _pelo(m, np.repeat(T, s + 1, 0), np.c_[np.tile(a, n) * .19, tt * L[-1] * 6.], (1.0 + .05 * np.sin(np.tile(a, n) + .6)) * (.84 + .16 * ss(0, .14, tt)), ss(.35, .95, tt), 0); x = ss(.0, .16, tt) * ss(1., .88, tt) * .55 + .45 * np.sin(np.clip(tt, 0, 1) * math.pi); x = np.clip(x, 0, 1); return lega(m, {'co5': x, 'testa': 1 - x})
pz('capX1', anello, 'capo', .2, capelli=1, molla=[.030, 1.318, .040])
# ---- sarta: strumenti ---------------------------------------------------------------------------------------------------------------
def sfuma(m, f):
    """canale 8: sfumatura fra primo e secondo colore, f(p) da 0 a 1"""
    m.c = np.c_[np.clip(m.c[:, :1], 0, 1), np.clip(f(m.p), 0, 1), np.zeros(len(m.p))]; m.s[:] = 8; return m
def fettuccia(Q, N, w, h, n=4):
    """striscia piatta lungo Q: larga 2w, spessa 2h, con la faccia verso N"""
    Q = np.asarray(Q, 'f8'); T = norm(np.gradient(Q, axis=0)); N = np.asarray(N, 'f8'); N = norm(N - T * np.sum(N * T, 1)[:, None]); W_ = np.cross(T, N); a = np.linspace(0, 2 * math.pi, 9); e = .35; X = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** e; Y = np.sign(np.sin(a)) * np.abs(np.sin(a)) ** e; P = Q[:, None] + W_[:, None] * (X * w)[None, :, None] + N[:, None] * (Y * h)[None, :, None]; nn = norm(W_[:, None] * (np.cos(a) * h)[None, :, None] + N[:, None] * (np.sin(a) * w)[None, :, None]); k = len(Q); g = np.arange(k * 9).reshape(k, 9); a_, b_, c_, d_ = g[:-1, :-1].ravel(), g[:-1, 1:].ravel(), g[1:, 1:].ravel(), g[1:, :-1].ravel(); return M(P.reshape(-1, 3), np.r_[np.c_[a_, b_, c_], np.c_[a_, c_, d_]], nn.reshape(-1, 3)).orienta()
def cucitura(P, f, r=.0016, k=0, c=.62, t=A_, n=2): return chiaro(st(cordone(P, f, r, 3 if k else 4, 0, n), t, PIENO, c), .8)
def occhiello(c, r=.0088, h=.0032, k=0): a = np.linspace(0, 2 * math.pi, 12, False); return ferro(tubo(np.c_[c[0] + np.sin(a) * r, c[1] + np.cos(a) * r, np.full(12, c[2])], h, 5, False, True)).lum(.55)
def laccio(P, k, t=B_, r=.0042, nodo=True, punta_='#2b2624', gira=8.5):
    """cordino intrecciato con il nodo e la punta"""
    Q = curva(np.asarray(P, 'f8'), Z(k, 6, 3, 2)); L = []
    if k == 0:
        a = np.linspace(0, 1, len(Q)) * math.pi * gira
        for h in (0, math.pi): L.append(st(tubo(Q + np.c_[np.sin(a + h) * r * .7, np.zeros(len(Q)), np.cos(a + h) * r * .63], r, 4, False), t, LANA))
    else: L.append(st(tubo(Q, r * 1.45, 4, False), t, LANA))
    if k < 2 and nodo: L.append(st(sfera(r * 1.75, 7 if k == 0 else 5, an=4).sc(1, .62, 1).tr(*(Q[-1] + V3(0, .002, 0))), t, LANA, 1.03)); L.append(fisso(tubo([Q[-1] - V3(0, .004, 0), Q[-1] - V3(0, .026, 0)], r * 1.32, 6), punta_).lucido(.6))
    return unisci(L)
def d_manica_a(p, r0=.0625, r1=.0705, r2=.0665, pieghe=1.):
    q = ax(p); d = np.minimum(dcap(q, B0, B1, r0, r1), dcap(q, B1, B2 - D2 * .020, r1, r2)); s = (q - B0) @ norm(B2 - B0); return d - pieghe * (.0040 * np.sin(s * 104. + q[:, 2] * 20. + .6) + .0020 * np.sin(s * 57. - q[:, 2] * 41.)) * ss(.055, .13, s) * ss(.285, .225, s)
def d_felpa(p):
    y = p[:, 1]; d = d_tronco(p) - .008 - .012 * np.exp(-((y - .478) / .042) ** 2) - .0024 * np.sin(y * 74. + np.abs(p[:, 0]) * 30.) * ss(.09, .16, np.abs(p[:, 0])) * ss(.44, .50, y); d = smin(d, d_manica_a(p), .036); return smax(d, .428 - y, .016)
def polsini(k, t=A_, r=.0535, h=.0135, alto=1.95, giu=.010, om=.97): return [rigido(st(anello_asse((B2 - D2 * giu) * V3(s, 1, 1), D2 * V3(s, 1, 1), r, h, Z(k, 18, 11, 7), Z(k, 7, 5, 4), alto), t, STOFFA, om), 'avS' if s > 0 else 'avD') for s in (1, -1)]
def cappuccio_giu(k, P, r, t=A_, fodera=B_, sacco=(0, .735, -.158), sr=(.140, .104, .070)):
    """bordo largo attorno al collo, aperto davanti a punta, con il sacco che cade dietro"""
    P = curva(np.asarray(P, 'f8'), 4); r = np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(r)), r)
    def f(p):
        q = ax(p); d = np.full(len(p), 1e9)
        for i in range(len(P) - 1): d = np.minimum(d, dcap(q, P[i], P[i + 1], r[i], r[i + 1]))
        return smin(d, smax(dell(p, sacco, sr), -dcap(p, (0, .70, -.01), (0, .95, -.01), .070, .110), .02), .035)
    m = st(rid(scol(f, (-.21, .60, -.26), (.21, .90, .18), .0088), Z(k, 1150, 460, 170)), t)
    def dentro(p): q = ax(p); i = np.argmin(np.linalg.norm(q[:, None] - P[None], axis=2), 1); c = P[i]; o = c - np.array([0, 0, -.012]); o[:, 1] = 0; return np.sum((q - c) * (norm(o) * .86 + V3(0, -.50, 0)), 1) + r[i] * .20
    m = dipingi(m, dentro, lambda q: st(q, fodera, STOFFA, .80)) if k < 2 else m; w = ss(-.03, -.13, m.p[:, 2]) * .6; return lega(m, {'sch': w, 'petto': 1 - w})
PIANETA = lambda l: [lastra(np.c_[np.cos(a) * l * .56, np.sin(a) * l * .56], .0030, .0012, retro=False) for a in (np.linspace(0, 2 * math.pi, 16, False),)]
def stemmino(k, f, x, y, l=.0200):
    """il pianeta con l'anello, ricamato sul petto"""
    n = Z(k, 18, 10, 8); a = np.linspace(0, 2 * math.pi, n, False); d = st(stendi(piatto(np.c_[np.cos(a), np.sin(a)] * l * .60, .0026, .0008), f, x, y, 0, .02), E_, PIENO, 1.06); g = np.linspace(0, 2 * math.pi, Z(k, 22, 12, 8), False); q = np.c_[np.cos(g) * l * 1.18, np.sin(g) * l * .34]; c, s = math.cos(.42), math.sin(.42); q = np.c_[q[:, 0] * c - q[:, 1] * s, q[:, 0] * s + q[:, 1] * c]; z = fronte(f, x + q[:, 0], y + q[:, 1]); P = np.c_[x + q[:, 0], y + q[:, 1], z + .0022 + .0016 * np.where(np.sin(g) < 0, 1, -.8)]; return unisci([d, st(tubo(P, .0021, 4, False, True), E_, PIENO, 1.35)])
def felpa(k):
    f = d_felpa; m = st(rid(scol(f, (-.42, .40, -.20), (.42, .79, .19), .0088), Z(k, 2300, 820, 330))); m = tieni(m, lambda p: (ax(p) - B2) @ D2 + .004); L = [pesi(m)]; o = []; g = lambda p: smin(d_tronco(p) - .008, d_manica_a(p, pieghe=0), .036)
    o.append(st(anello_su(lambda p: d_tronco(p) - .004, .421, .0115, Z(k, 30, 18, 10), Z(k, 7, 5, 4), 2.05), A_, STOFFA, .97)) # orlo a costine
    if k == 0:
        for s in (1, -1): z = V3(s, 1, 1); o.append(cucitura(np.array([(.158, .744, .040), (.150, .712, .078), (.136, .672, .104), (.128, .628, .112), (.134, .590, .100)]) * z, f, .0010, k, .95)); o.append(cucitura(np.array([(.158, .744, -.050), (.150, .706, -.088), (.138, .660, -.108), (.134, .600, -.104)]) * z, f, .0010, k, .95))
    L.append(pesi(unisci(o), 'b')); L += polsini(k)
    a = np.linspace(0, 2 * math.pi, Z(k, 20, 12, 8), False); L.append(rigido(st(tubo(np.c_[np.sin(a) * .060, .7540 - np.cos(a) * .010, -.006 + np.cos(a) * .066], .0095, Z(k, 6, 5, 4), False, True), B_, STOFFA), 'petto')); chiaro(L[-1], .78) # girocollo della maglia sotto
    v = st(rid(scol(lambda p: smax(d_tronco(p) + .004, np.maximum(np.abs(p[:, 0]) - .075, .690 - p[:, 1]), .01), (-.09, .67, .0), (.09, .79, .14), .010), Z(k, 160, 70, 30)), B_, STOFFA, .98); L.append(rigido(chiaro(v, .72), 'petto'))
    for s in (1, -1):
        x = s * .0800; q = []
        if k == 0: q.append(occhiello((x, .7610, .1475), k=k))
        q.append(laccio([(x, .7600, .1440), (x * 1.01, .7420, .1560), (x * 1.03, .7000, .1500), (x * 1.05, .6480, .1500 - .004), (x * 1.06, .6330, .1470)], k, B_)); L.append(rigido(unisci(q), 'petto'))
    return unisci(L)
# il cappuccio abbassato e lo stemma stanno a parte: il gioco li toglie quando il cappuccio e' alzato o quando si sceglie una stampa
pz('top1', felpa, 'corpo', sotto=[.80, .426, .0116, .158, .158, .158, .158, .158, .158])
pz('top1c', lambda k: cappuccio_giu(k, [(.012, .724, .126), (.044, .742, .130), (.086, .764, .118), (.126, .786, .074), (.146, .800, .004), (.112, .806, -.086), (.050, .804, -.132), (0, .802, -.142)], [.008, .018, .027, .034, .040, .046, .048, .048]), 'corpo')
pz('top1m', lambda k: rigido(stemmino(k, lambda p: smin(d_tronco(p) - .008, d_manica_a(p, pieghe=0), .036), .1120, .6720), 'petto'), None, .10, cuore=1)
def _chiave():
    r = .0405; a = np.radians(np.linspace(-66, 246, 30)); T_ = np.c_[np.cos(a), np.sin(a)] * r; S = [(-.0165, -.0400), (-.0125, -.0440), (-.0125, -.0490), (-.0172, -.0512), (-.0172, -.0565), (-.0125, -.0590), (-.0125, -.0960), (-.0160, -.0985), (-.0160, -.1060), (-.0118, -.1095), (-.0150, -.1200), (.0040, -.1346), (.0165, -.1230), (.0165, -.1126), (.0395, -.1126), (.0395, -.0977), (.0165, -.0977), (.0165, -.0915), (.0378, -.0915), (.0378, -.0774), (.0165, -.0774), (.0165, -.0400)]; h = np.radians(np.linspace(-58, 238, 16)); F = np.r_[np.c_[np.cos(h), np.sin(h)] * .0100 + [.0010, .0020], [(-.0042, -.0230), (.0062, -.0230)]]; return np.r_[T_, S], F
def chiave(k):
    """la chiave viola e blu appesa al cordino nero"""
    P, F = _chiave(); f = d_felpa; y0 = .6430; x0 = .0060; z0 = fronte(f, [x0], [y0])[0]; L = []
    if k == 2: P = P[::3]
    m = lastra(P, .0170, Z(k, .0042, .0036, .0), [F] if k < 2 else (), seg=Z(k, 2, 1, 1)); m.p[:, 0] += x0; m.p[:, 1] += y0; m.p[:, 2] += z0 + .0010 + (y0 - m.p[:, 1]) * -.02 * 0; zz = fronte(f, np.full(len(m.p), x0), m.p[:, 1]) - z0; m.p[:, 2] += np.maximum(zz, -.004) * .9
    st(m, A_, PIENO).lucido(.80); sfuma(m, lambda p: .62 * ss(.020, -.085, p[:, 1] - y0) + .55 * ss(-.012, .036, p[:, 0] - x0)); L.append(m)
    if k == 0: g = np.linspace(0, 2 * math.pi, 26, False); q = tubo(np.c_[x0 + np.cos(g) * .0270, y0 + np.sin(g) * .0270, np.full(26, z0 + .0176)], .0014, 4, False, True); st(q, A_, PIENO, 1.18).lucido(.8); L.append(sfuma(q, lambda p: .2 + .55 * ss(-.012, .036, p[:, 0] - x0)))
    n = fisso(sfera(.0125, Z(k, 9, 6, 4), an=Z(k, 7, 5, 4)).sc(.86, 1.50, .95).tr(x0, y0 + .0440, z0 + .0125), '#28221f').lucido(.35); L.append(n)
    for s in (1, -1): C = [(s * .0600, .7360, .1460), (s * .0500, .7250, .150), (s * .0310, .7050, .150), (x0 + s * .0080, y0 + .0500, z0 + .0120)]; Q = curva(np.array(C, 'f8'), Z(k, 5, 3, 1)); Q[:, 2] = np.maximum(Q[:, 2], fronte(f, Q[:, 0], Q[:, 1]) + .003); L.append(fisso(tubo(Q, .0044, Z(k, 6, 5, 3)), '#28221f').lucido(.30))
    return rigido(unisci(L), 'petto')
pz('nec7', chiave, 'corpo', .10, sfumato=1)
# ---- pantaloni ------------------------------------------------------------------------------------------------------------------------
def d_cargo(p, gonfio=1.):
    q = ax(p); y = p[:, 1]; d = smin(dcap(q, G0, G1, .083, .079), dcap(q, G1, G2 + [0, .060, 0], .079, .080), .02); d = smin(d, dell(p, (0, .408, -.006), (.136, .072, .112)), .045); d = d - gonfio * .0052 * np.exp(-((y - .218) / .030) ** 2) - .0040 * np.sin(y * 92. + q[:, 2] * 16. + q[:, 0] * 12.) * ss(.275, .215, y) - .0014 * np.sin(y * 55. + q[:, 2] * 26.); return smax(d, .176 - y, .022)
def cargo(k):
    f = d_cargo; m = st(rid(scol(f, (-.23, .14, -.15), (.23, .50, .15), .0096), Z(k, 1300, 520, 220))); m = tieni(m, lambda p: p[:, 1] - .462); L = [m]; g = lambda q, s_, t, an, mx=Z(k, .024, .06): avvolgi(q, s_, G0, G1, t, an, f, mx, .084); O = []
    if k == 0:
        L.append(cucitura([(0, .440, .12), (.002, .405, .12), (.004, .362, .11), (0, .345, .09)], f, .0014, k, .80))
        for s in (1, -1): z = V3(s, 1, 1); L.append(cucitura(np.array([(.045, .440, .11), (.066, .424, .11), (.110, .404, .09), (.140, .398, .05)]) * z, f, .0013, k, .80)); L.append(cucitura(np.array([(.034, .330, .05), (.030, .270, .06), (.036, .215, .07), (.040, .185, .06)]) * z, f, .0013, k, .80, n=3))
    for s in (1, -1):
        c = (G2 + [0, .044, 0]) * V3(s, 1, 1); L.append(st(anello_asse(c, (0, 1, 0), .0530, .0135, Z(k, 18, 11, 7), Z(k, 7, 5, 4), 1.75), A_, STOFFA, 1.06))
        if k < 2: # tascone a soffietto con la patta e i bordi cuciti
            L.append(st(g(piatto(rett(.092, .118, .010, 2), .0150, .0045), s, .74, 26), A_, STOFFA, 1.05)); (L.append(st(g(piatto(rett(.060, .100, .008, 2), .0205, .0040), s, .78, 24), A_, STOFFA, 1.09)) if k == 0 else 0); L.append(st(g(piatto(rett(.098, .036, .006, 1), .0235, .0036), s, .30, 26), A_, STOFFA, 1.12)); L.append(ferro(g(tornio([(.0052, 0), (.0052, .0016), (.0030, .0030), (0, .0030)], 8).rot('x', 90).tr(0, 0, .0232), s, .40, 24, 0)) if k == 0 else st(g(cubo(.01, .008, .0245), s, .40, 24, 0), F_, METALLO))
    if k < 2: # bretella corta con l'anello a D e la cinghia che pende dietro alla coscia destra
        x = -.128; L.append(st(stendi(piatto(rett(.0220, .062, .003, 1), .0060, .0014), f, x, .392, -5, .02), B_, STOFFA)); z0 = fronte(f, [x], [.350])[0] + .014; a = np.linspace(-.5 * math.pi, 1.5 * math.pi, 18, False); q = np.c_[np.cos(a) * .0190, np.sin(a) * .0165]; q[:, 1] = np.minimum(q[:, 1], .0118); L.append(ferro(tubo(np.c_[x - .002 + q[:, 0], .3520 + q[:, 1], z0 + .004 - q[:, 0] * .55], .0034, Z(k, 6, 4, 4), False, True), .95))
        T_ = [(52, .345, .096), (46, .312, .103), (34, .276, .112), (16, .252, .119), (-6, .248, .122), (-28, .272, .117), (-44, .322, .106), (-52, .380, .092)]; Q = []; N = []
        for t_, y, r in T_: c = G0 + (G1 - G0) * np.clip((G0[1] - y) / (G0[1] - G1[1]), 0, 1.2); a = math.radians(t_); d = V3(-math.cos(a), 0, math.sin(a)); Q.append(c * V3(-1, 1, 1) + d * r); N.append(d)
        Q = curva(np.array(Q), Z(k, 4, 2, 1)); N = np.stack([np.interp(np.linspace(0, 1, len(Q)), np.linspace(0, 1, len(N)), np.array(N)[:, i]) for i in range(3)], 1); O.append(st(fettuccia(Q, N, .0125, .0030), B_, STOFFA))
    m = pesi(unisci(L), 'g')
    if O: o = unisci(O); m = unisci([m, lega(o, {'gaD': np.full(len(o.p), .85), 'bacino': np.full(len(o.p), .15)})])
    return m
pz('leg0', cargo, 'corpo')
# ---- scarpe ---------------------------------------------------------------------------------------------------------------------------
def _coll(z): return .128 - .016 * np.exp(-((z + .034) / .026) ** 2) + .012 * ss(-.062, -.092, z) + .010 * ss(-.004, .022, z)
def d_tom(p):
    x, y, z = p.T; d = smin(dell(p, (.003, .046, .086), (.0640, .038, .070)), dell(p, (0, .066, -.052), (.0520, .086, .050)), .05); d = smin(d, dcap(p, (.001, .066, .050), (0, .100, -.002), .045, .045), .035); d = smax(d, y - _coll(z), .010); return smax(d, -dcap(p, (0, .112, -.030), (0, .22, -.032), .0365, .044), .008)
def _suola(p, e=0): x, y, z = p.T; alza = .010 * ss(.095, .165, z); return smax(pianta(x, z, .0045 + e) + .0030 * ss(.040, .052, y), np.abs(y - alza * .6 - .0245) - .0245, .010)
def bassa(k):
    """sneaker bassa e piena: suola alta, puntale forato, lacci col fiocco"""
    L = []; so = st(rid(scol(_suola, (-.09, -.006, -.13), (.10, .066, .18), .0064), Z(k, 620, 170, 64)), B_, PIENO); g = d_tom; L.append(so)
    if k == 0:
        for y_, c in ((.0400, .86), (.0130, .88)): a = np.linspace(0, 2 * math.pi, 28, False); Q = np.c_[np.sin(a) * .068, np.full(28, y_), .016 + np.cos(a) * .128]; Q[:, 1] += .006 * ss(.095, .165, Q[:, 2]); L.append(chiaro(st(cordone(Q, lambda p: pianta(p[:, 0], p[:, 2], .0045), .0012, 3, 0, 1, True), B_, PIENO, c), .85))
    t = rid(scol(g, (-.08, .02, -.12), (.08, .17, .17), .0074), Z(k, 560, 250, 110)); t = tieni(t, lambda p: .036 - p[:, 1]); L.append(st(t, A_, PIENO))
    def su(x, z):
        lo, hi = .03, .17
        for _ in range(26): m = (lo + hi) / 2; lo, hi = (m, hi) if g(V3(x, m, z)[None])[0] < 0 else (lo, m)
        return V3(x, lo, z)
    v = lambda P, r=.0012, c=.95, n=3: L.append(chiaro(st(cordone(P, g, r, 3, 0, n), A_, PIENO, c), .82))
    if k == 0:
        a = np.radians(np.linspace(-80, 80, 9)); v([su(math.sin(q) * .048, .074 + math.cos(q) * .050) for q in a], n=2)
        for s in (1, -1): v([su(s * .031, .084), su(s * .037, .054), su(s * .041, .024), V3(s * .046, .112, -.004)], n=2); v([V3(s * .062, .060, .046), V3(s * .056, .084, .020), V3(s * .052, .104, -.006)], n=2); v([V3(s * .050, .050, -.058), V3(s * .050, .080, -.046), V3(s * .048, .108, -.050)], n=2)
        for x, z in ((0, .118), (.015, .116), (-.015, .116), (.029, .108), (-.029, .108), (.008, .107), (-.008, .107), (.021, .099), (-.021, .099), (0, .096), (.034, .097), (-.034, .097)): c = su(x, z); n_ = gradn(g, c[None], .004)[0]; q = piatto(stella(.0020, .92, 3), .0004); L.append(st(_tela(q, np.tile(c, (len(q.p), 1)) + q.p * [1, 0, 0] + np.c_[np.zeros(len(q.p)), np.zeros(len(q.p)), -q.p[:, 1]], np.tile(n_, (len(q.p), 1))), A_, PIENO, .66))
    lg = rid(scol(lambda p: dbox(p, (0, .124, .014), (.030, .036, .0090), .0085), (-.04, .08, -.01), (.04, .17, .04), .0075), Z(k, 80, 44, 20)).rot('x', -22, (0, .10, .012)).tr(0, .008, .010); L.append(st(lg, A_, PIENO, 1.01))
    if k < 2: L.append(st(piatto(rett(.030, .014, .003, 1), .0030, .0008).rot('x', -22).tr(0, .1520, .0205), E_, PIENO, 1.))
    b_ = lambda Q, r=.0050, n=3: L.append(st(tubo(curva(Q, n), r, 4, False), E_, PIENO, 1.02))
    if k == 0:
        up = V3(0, .0042, .0010)
        for i, z in enumerate((.080, .063, .046, .029)):
            x = .024 + i * .003
            for s in (1, -1): b_([su(-s * x, z) + up * .4, su(-s * x * .3, z - .005) + up * (1.6 if s > 0 else 1.0), su(s * x * .4, z - .010) + up * (1.6 if s > 0 else 1.0), su(s * x, z - .015) + up * .4], n=2)
        c = su(0, .014) + V3(0, .011, .012)
        for s in (1, -1): b_([c, c + V3(s * .022, .008, .004), c + V3(s * .046, -.004, .002), c + V3(s * .053, -.020, .003), c + V3(s * .032, -.016, .010), c + V3(0, -.003, .005)], .0050); b_([c, c + V3(s * .016, -.012, .013), c + V3(s * .033, -.036, .015), c + V3(s * .044, -.054, .007)], .0043, 2)
        L.append(st(sfera(.0092, 7, an=5).tr(*c), E_, PIENO, 1.02))
    elif k == 1:
        for i, z in enumerate((.072, .050, .028)): x = .027 + i * .003; b_([su(-x, z), su(0, z - .004) + V3(0, .004, 0), su(x, z)], .0058, 1)
        c = su(0, .014) + V3(0, .011, .012); b_([c + V3(-.050, -.014, .002), c + V3(-.024, .004, .003), c + V3(.024, .004, .003), c + V3(.050, -.014, .002)], .0058, 1)
    z = np.concatenate([np.linspace(.014, -.094, Z(k, 7, 5, 4)), np.linspace(-.094, .014, Z(k, 7, 5, 4))[1:-1]]); a = np.linspace(0, 2 * math.pi, Z(k, 16, 10, 6), False); Q = np.c_[np.sin(a) * .0430, np.zeros(len(a)), -.038 + np.cos(a) * .0480]; Q[:, 1] = _coll(Q[:, 2]) - .001; L.append(st(tubo(Q, .0076, Z(k, 5, 4, 3), False, True), A_, STOFFA, 1.02))
    L.append(calza(k)); return unisci(L)
def calza(k, y1=.166, t=9):
    q = lambda y: np.array([0, y, -.0265 + (y - .085) * .12]); L = [tubo([q(.080), q(.110), q(.140), q(y1)], [.0425, .0425, .0445, .0465], Z(k, 12, 9, 6), False)]
    if k < 2: a = np.linspace(0, 2 * math.pi, Z(k, 16, 10), False); L.append(tubo(q(y1 - .003) + np.c_[np.sin(a) * .0455, 0 * a, np.cos(a) * .0455], .0052, Z(k, 6, 4), False, True, schiaccia=1.7))
    return st(unisci(L), t, STOFFA)
def scarpe(f, k, giro=23, y0=.115, y1=.150):
    O = []
    for s in (1, -1): m = f(k); m = m if s > 0 else _sx(m); m.rot('y', giro * s); m.tr(G2[0] * s, 0, .004); g = ss(y0, y1, m.p[:, 1]); O.append(lega(m, {'pi' + ('S' if s > 0 else 'D'): 1 - g, 'gi' + ('S' if s > 0 else 'D'): g}))
    return unisci(O)
pz('fee0', lambda k: scarpe(bassa, k), 'gambe', .15)
# ---- cottura ----------------------------------------------------------------------------------------------------------------------------
DISP = os.environ.get('DISPENSA', '/tmp/dispensa_persone')
def _min(m): q = m.u[:, 1] >= 100; m.a = np.where(q, np.maximum(m.a, (m.u[:, 1] - 100) / 100), m.a); m.u[q] = 0; return m
def _fai(n): f, sf, d, fo = PEZZI[n]; L = [_min(ombra(f(k), sf, d, fo, (56, 44, 32)[k])) for k in range(3)]; pickle.dump(L, open(f'{DISP}/{n}.pk', 'wb')); return n, L
def cuoci(uscita, solo=None, operai=4):
    import multiprocessing as mp
    os.makedirs(DISP, exist_ok=True); N = [n for n in PEZZI if not solo or n in solo or not os.path.exists(f'{DISP}/{n}.pk')]; [sfondo(s) for s in {PEZZI[n][1] for n in N} if s]
    with mp.get_context('fork').Pool(operai) as q: Q = dict(q.imap_unordered(_fai, sorted(N, key=lambda n: -len(n)), 1))
    A, F = Pacco(), Pacco(); A.dati('ossa', OSSA.astype('f4'), padre=PADRE_R, nomi=NOMI) # due pacchi: forme leggere (si parte subito), poi i dettagli fini da vicino
    for n in PEZZI: L = Q.get(n) or pickle.load(open(f'{DISP}/{n}.pk', 'rb')); A.mesh(n, *L[1:], reticolo=RET, da=1, **EXTRA[n]); F.mesh(n, L[0], reticolo=RET); print(n, [len(m.t) for m in L], end='  ' if n not in Q else ' *  ')
    print(); return A.scrivi(uscita), F.scrivi(uscita.replace('.txt', '_fini.txt'))
if __name__ == '__main__':
    import time; t0 = time.time(); import persone, chiome, abiti, accessori, cripto; print(persone.cuoci(sys.argv[1], sys.argv[2:] or None), round(time.time() - t0, 1), 's')
