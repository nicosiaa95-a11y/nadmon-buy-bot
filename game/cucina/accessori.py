# Accessori delle persone: cappelli (hat), occhiali (eye), collo (nec), orecchini (orn), schiena (bac).
# I cappelli sono costruiti attorno al volume dei capelli; extra "dentro" = ellissoide in cui il gioco fa rientrare i capelli sopra la fascia,
# "ciuffi" = le code e i ciuffi alti restano, "orecchie" = le orecchie non si vedono, senza capelli il gioco rimpicciolisce il cappello.
from persone import *
from persone import _sx, _tela
from ragazzo import _giro
import ragazzo as R
from vestiti import giri, su_f, posa, fasce, cristallo, fiocco_f, luna, bozzoli, toppa, ovale, palla
from abiti import SI, d_corpo, striscia, pianeta, pat, pesi2, LU
import vestiti as VV
from gatti import torcia
HC, HR = V3(0, 1.126, -.040), V3(.268, .232, .248)
def d_hat(p, s=.012): return dell(p, HC, HR + s)
def piano(y0, inc): return lambda p: y0 + inc * (p[:, 2] + .04) - p[:, 1]
def cerchio(y0, inc, f, n, a0=0, a1=360): a = giri(n, a0, a1, a1 - a0 == 360); return su_f(f, (0, y0, -.04), np.c_[np.sin(a), inc * np.cos(a), np.cos(a)])
def cupola(k, f, y0, inc, n, t=A_, s=STOFFA, vx=.0115): m = rid(scol(f, (-.36, y0 - abs(inc) * .35 - .03, -.38), (.36, 1.56, .34), vx), Z(k, *n)); return st(tieni(m, piano(y0, inc)), t, s)
def rientra(su, y0, inc, r=(0, 0, 0)): return [*HC.tolist(), *(HR + su + np.asarray(r)).tolist(), y0, inc]
def nodo_(k, w, h, s, n=(560, 220, 80)):
    """fiocco a due ali gonfie, piu' rifinito di quello piccolo"""
    def f(p): q = ax(p); y = q[:, 1] / (.34 + .66 * ss(.0, w * .9, q[:, 0])); e = np.c_[q[:, 0], y, q[:, 2]]; d = dell(e, (w * .78, 0, 0), (w * .62, h, s)); d = smax(d, -dell(e, (w * .98, .0, s * 1.2), (w * .30, h * .55, s * .9)), .012); return smin(d, dell(p, (0, 0, s * .25), (w * .24, h * .42, s * 1.0)), .006)
    e = V3(w * 1.6, h * 1.3, s * 1.8); return rid(scol(f, -e, e, w / 15), Z(k, *n))
def capo_(L): return rigido(unisci([q for q in L if q is not None]), 'testa')
def ruota(L, x=0, z=0, y=0, c=(0, 1.126, -.04)): m = unisci(L); m.rot('x', x, c); m.rot('z', z, c); return m.rot('y', y, c)
def falda(k, f, nu, nv, t, sp=.0075, s=STOFFA, bordo=.0058, tb=None, chiusa=False):
    """foglio curvo f(u,v) con spessore e bordo tondo"""
    m = griglia(f, nu, nv, chiusa).orienta(); m.n = -m.n if m.n[:, 1].mean() < 0 else m.n; q = np.cross(m.p[m.t[:, 1]] - m.p[m.t[:, 0]], m.p[m.t[:, 2]] - m.p[m.t[:, 0]]); m.t = m.t[:, ::-1] if q[:, 1].sum() < 0 else m.t; st(m, t, s); d = m.copia(); d.p = d.p - V3(0, sp, 0); d.n = -d.n; d.t = d.t[:, ::-1]; d.lum(.78); L = [m, d]
    if bordo: u = np.linspace(0, 1, nu + 1)[:-1 if chiusa else None]; P = f(u, 0 * u + 1.) - V3(0, sp / 2, 0); L.append(st(tubo(P, bordo, Z(k, 5, 4, 3), not chiusa, chiusa), tb or t, s))
    return L
# ---- cappelli ---------------------------------------------------------------------------------------------------------------------------
def cappellino(k):
    y0, inc = 1.162, .10; f = lambda p: dell(p, HC + [0, .012, 0], HR + [.013, .020, .013]); m = cupola(k, f, y0, inc, (620, 280, 120)); L = []; yb = y0 - inc * .22
    if k < 2: m = tieni(m, lambda p: np.where(p[:, 2] < -.08, 1 - np.hypot(p[:, 0] / .066, (p[:, 1] - yb) / .068), -1.) * .06)
    L.append(m); pol = V3(0, HC[1] + .012 + HR[1] + .020, HC[2])
    if k < 2:
        for a in Z(k, (0, 60, 120, 180, 240, 300), (0, 120, 240)): w = math.radians(a); t = np.radians(np.linspace(4, 74, 9)); L.append(st(cordone(HC + np.c_[np.sin(t) * math.sin(w), np.cos(t), np.sin(t) * math.cos(w)] * .27, f, .0018, 4, .0004, 2), A_, STOFFA, .80)) if a != 180 or k else None
        a = np.radians(np.linspace(-90, 90, 11)); Q = su_f(f, (0, yb, -.04), np.c_[np.sin(a) * .245, 0 * a - .010, -np.ones(11)]); L.append(st(fettuccia(Q, gradn(f, Q, .006), .0135, .0040), B_, STOFFA)); s_ = su_f(f, HC, [[0, .30, -1.]])[0]
    L.append(st(sfera(.0165, Z(k, 10, 7, 5), an=Z(k, 6, 5, 4)).sc(1, .62, 1).tr(*pol), B_, STOFFA)); L.append(st(tubo(cerchio(y0 + .006, inc, lambda p: f(p) - .001, Z(k, 34, 20, 12), 38, 322), .0068, Z(k, 6, 5, 4), schiaccia=1.6), A_, STOFFA, .92))
    def v(u, w): a = (np.asarray(u) * 2 - 1) * 1.13; b = su_f(f, (0, y0, -.04), np.c_[np.sin(a), inc * np.cos(a), np.cos(a)]); l = .165 * np.cos(a / 1.13 * 1.45) ** .55 * w; x = b[:, 0] * (1 + .10 * w); return np.c_[x, b[:, 1] + .010 - .016 * w - .85 * x * x * (.35 + .65 * w), b[:, 2] - .004 + l]
    L += falda(k, v, Z(k, 20, 12, 8), Z(k, 6, 3, 2), B_, .0085, bordo=.0062)
    if k == 0:
        for w in (.45, .62, .79): u = np.linspace(.10, .90, 22); L.append(st(tubo(v(u, 0 * u + w) + V3(0, .0006, 0), .0013, 3, False), B_, STOFFA, .78))
    L.append(pianeta(min(k, 1), f, 0, 1.268, .046, E_, B_)); return capo_(L)
def pompon(k):
    y0, inc = 1.150, .13; f = lambda p: dell(p, HC + [0, .022, -.006], HR + [.016, .040, .016]) - .0030 * np.cos(np.arctan2(p[:, 0], p[:, 2] + .04) * 26) * ss(1.44, 1.36, p[:, 1]) * (k == 0); L = [cupola(k, f, y0, inc, (900, 260, 110), A_, LANA, .0100)]; g = lambda p: dell(p, HC + [0, .022, -.006], HR + [.016, .040, .016])
    L.append(st(tubo(cerchio(y0 + .012, inc, lambda p: g(p) - .004, Z(k, 36, 22, 13)), .0225, Z(k, 9, 6, 5), False, True, schiaccia=1.75), B_, LANA)); L.append(st(bozzoli(HC + [0, .022 + HR[1] + .040 + .040, -.006], .062, Z(k, 240, 100, 40), .006, 100), E_, LANA)); return capo_(L)
def cuffie(k):
    a = giri(Z(k, 26, 16, 10), -84, 84, False); g = lambda p: d_hat(p, .016); P = su_f(g, (0, 1.02, -.030), np.c_[np.sin(a), np.cos(a), 0 * a]); L = [st(tubo(P, .0150, Z(k, 8, 6, 4), schiaccia=1.9), A_, PIENO).lucido(.45)]
    if k < 2: b = giri(Z(k, 14, 9), -34, 34, False); L.append(st(tubo(su_f(lambda p: d_hat(p, .006), (0, 1.02, -.030), np.c_[np.sin(b), np.cos(b), 0 * b]), .0190, Z(k, 7, 5), schiaccia=1.7), B_, STOFFA))
    for s in SI:
        c = V3(s * .272, .972, -.026); F = lambda m: m.rot('z', -s * 90).tr(*c); L.append(st(F(tornio([(.046, -.030), (.074, -.032), (.084, -.014), (.080, .004), (.052, .010)], Z(k, 22, 13, 8), 60)), B_, STOFFA)); L.append(st(F(tornio([(.074, -.004), (.077, .020), (.066, .036), (.052, .040), (.050, .036), (0, .036)], Z(k, 22, 13, 8), 40)), A_, PIENO).lucido(.55)); L.append(st(tubo([P[0 if s < 0 else -1], c + V3(s * .030, .070, 0), c + V3(s * .036, .030, 0)], .0100, Z(k, 6, 5, 4)), F_, METALLO).lucido(.85))
        if k < 2: L.append(lume(tubo(np.c_[np.full(Z(k, 22, 12), c[0] + s * .0395), c[1] + np.cos(giri(Z(k, 22, 12))) * .0585, c[2] + np.sin(giri(Z(k, 22, 12))) * .0585], .0055, 5, False, True), .95)); q = piatto(R.stella(.030, .36, 4), .0050, .0012).rot('y', s * 90).tr(c[0] + s * .0365, c[1], c[2]); L.append(st(q, E_, PIENO))
    return capo_(L)
def basco(k):
    f = lambda p: smin(dell(p, (.034, .046, -.004), (.268, .070, .256)), dell(p, (0, .004, 0), (.214, .040, .206)), .03); L = [st(rid(scol(f, (-.30, -.06, -.30), (.34, .15, .30), .0120), Z(k, 420, 180, 80)), A_, LANA)]; n = Z(k, 26, 16, 10); a = giri(n); L.append(st(tubo(np.c_[np.sin(a) * .206, np.full(n, -.020), np.cos(a) * .198], .0165, Z(k, 7, 5, 4), False, True, schiaccia=1.3), B_, STOFFA)); L.append(st(tubo([(.036, .108, 0), (.040, .136, .004), (.050, .156, .010)], [.0105, .0090, .0070], 6), A_, LANA))
    if k < 2: L.append(ferro(posa(piatto(R.stella(.026, .42, 5), .0060, .0016), (.150, .030, .168), (.55, .25, .80))))
    m = unisci(L).rot('z', -11).rot('x', -8).tr(.004, 1.246, -.036); return capo_([m])
def mago(k):
    n = Z(k, 30, 18, 11); m = tornio([(.215, -.004), (.226, .010), (.222, .040), (.196, .120), (.148, .240), (.096, .360), (.050, .460), (.018, .530), (.0004, .552)], n, 55)
    def piega(p): t = np.clip((p[:, 1] - .12) / .43, 0, 1); q = p.copy(); q[:, 0] += .150 * t ** 2; q[:, 1] -= .090 * t ** 2.4; q[:, 2] -= .055 * t ** 2; return q
    m = m.suddividi(.10) if k == 0 else m; m.p += (m.n * (.006 * np.sin(m.p[:, 1] * 62 + np.arctan2(m.p[:, 0], m.p[:, 2]) * 2) * ss(.06, .20, m.p[:, 1]))[:, None]) if k < 2 else 0; m.deforma(piega); L = [st(m, A_, STOFFA)]
    def tesa(u, v): a = np.asarray(u) * 2 * math.pi; v = np.maximum(v, 0); r = .205 + .185 * v; return np.c_[np.sin(a) * r * 1.02, -.004 - .030 * v + .026 * np.cos(a * 2 + .5) * v ** 1.5, np.cos(a) * r]
    L += falda(k, tesa, Z(k, 40, 24, 14), Z(k, 4, 2, 1), A_, .0085, bordo=.0062, tb=B_, chiusa=True); a = giri(n); L.append(st(tubo(np.c_[np.sin(a) * .222, np.full(n, .030), np.cos(a) * .222], .0165, Z(k, 7, 5, 4), False, True, schiaccia=1.5), B_, STOFFA))
    if k < 2:
        for a, y, r in ((10, .150, .038), (-40, .250, .028), (52, .270, .026), (145, .170, .036), (-120, .210, .030), (100, .330, .020), (-85, .110, .022), (-10, .345, .018))[:Z(k, 8, 5)]: w = math.radians(a); r_ = np.interp(y, [.04, .12, .24, .36, .46], [.222, .196, .148, .096, .050]); s = posa(piatto(R.stella(r, .42, 5, a), .0060, .0012), (0, 0, 0), (math.sin(w), .36, math.cos(w))); s.tr(math.sin(w) * (r_ + .002), y, math.cos(w) * (r_ + .002)); s.deforma(piega); L.append(lume(s, .85))
        q = lume(unisci([piatto(R.stella(.044, .42, 5), .012, .003), piatto(R.stella(.044, .42, 5), .012, .003).rot('y', 180)]), 1.); q.p += piega(np.array([[0, .575, 0.]]))[0]; L.append(q); L.append(ferro(lastra(rett(.066, .054, .008, 2), .010, .003, [rett(.040, .028, .004, 1)] if k == 0 else ()).tr(0, .030, .232)))
    return capo_([unisci(L).rot('x', -9).rot('z', -4).tr(0, 1.232, -.046)])
def corona(k):
    n = 6; m_ = Z(k, 60, 36, 18); a = np.linspace(0, 2 * math.pi, m_, False); T_ = np.abs((a * n / (2 * math.pi)) % 1 - .5) * 2; r = .136; H = .050 + .088 * (1 - T_) ** 1.2; O = []; i = np.arange(m_); j = (i + 1) % m_
    for R_, sg in ((r, 1), (r - .012, -1)): P = np.r_[np.c_[np.sin(a) * R_, 0 * a, np.cos(a) * R_], np.c_[np.sin(a) * R_ * 1.13, H, np.cos(a) * R_ * 1.13]]; T = np.r_[np.c_[i, j, j + m_], np.c_[i, j + m_, i + m_]]; O.append(M(P, T if sg > 0 else T[:, ::-1], np.tile(np.c_[np.sin(a), 0 * a, np.cos(a)] * sg, (2, 1))))
    P0, P1 = O[0].p[m_:], O[1].p[m_:]; q = M(np.r_[P0, P1], np.r_[np.c_[i, j, j + m_], np.c_[i, j + m_, i + m_]], np.tile([0, 1., 0], (2 * m_, 1))); b = giri(Z(k, 30, 18, 10)); an = lambda y, h: tubo(np.c_[np.sin(b) * r * (1 + .10 * y / .05), np.full(len(b), y), np.cos(b) * r * (1 + .10 * y / .05)], h, Z(k, 6, 4, 4), False, True); L = [st(x, A_, METALLO).lucido(.92) for x in ([unisci(O + [q]).liscia(40), an(.006, .0115)] + ([an(.046, .0058)] if k < 2 else []))]; w0 = 2 * math.pi / n
    for h in range(n):
        w = w0 * (h + .5); L.append(st(palla((math.sin(w) * r * 1.13, .146, math.cos(w) * r * 1.13), .0165, Z(k, 9, 6, 4)), B_, PIENO).lucido(.90))
        if k < 2: w -= w0 / 2; L.append(lume(cristallo(.036, .0135, 6 if k == 0 else 4).tr(0, -.018, 0).sc(1, 1, .6).rot('y', math.degrees(w)).tr(math.sin(w) * r * 1.075, .028, math.cos(w) * r * 1.075), .45, E_).lucido(.92))
    return capo_([unisci(L).rot('z', -9).rot('x', -7).tr(.012, 1.335, -.020)])
def archetto(k, z=.020, r=.0120, a=80, t=A_, s=STOFFA, su=.010): b = giri(Z(k, 26, 15, 9), -a, a, False); return st(tubo(su_f(lambda p: d_hat(p, su), (0, 1.02, z), np.c_[np.sin(b), np.cos(b), 0 * b]), r, Z(k, 7, 5, 4), schiaccia=1.5), t, s)
def cima(x, z, su=.012): return su_f(lambda p: d_hat(p, su), (x, 1.05, z), [(0, 1., 0)])[0]
def cerchietto(k):
    L = [archetto(k)]; c = cima(0, .020); L.append(lume(luna(.086, .024).rot('z', -28).tr(0, c[1] + .098, .020), .95)); L.append(ferro(palla(c + V3(0, .014, 0), .0175, Z(k, 9, 7, 5))))
    if k < 2:
        for x, r in ((.110, .034), (-.110, .034), (.182, .024), (-.182, .024)): q = cima(x, .020); L.append(st(piatto(R.stella(r, .44, 5), .014, .003).tr(x, q[1] + r + .008, .013), B_, PIENO).luce(.35)); d = q + V3(0, .004, 0)
    return capo_(L)
def ghirlanda(k):
    n = Z(k, 15, 10, 7); g = lambda p: d_hat(p, .014); P = cerchio(1.215, .16, g, n * 2); L = [st(tubo(P, .0125, Z(k, 5, 4, 4), False, True), B_, CORTECCIA)]
    for i in range(n):
        p = P[i * 2]; o = norm((p - HC) * [1, 0, 1]); u = norm(o * .62 + [0, 1., 0]); h = (.108, .072, .088)[i % 3] * (1.14 if i in (0, 1, n - 1) else 1); q = cristallo(h, h * .24, 6 if k == 0 else 4); posa(q.rot('x', 90), p, u, (o[2], .2, -o[0])); st(q, A_ if i % 2 else E_, PIENO).luce(.50).lucido(.92); L.append(q)
        if k == 0: p = P[i * 2 + 1]; o = norm((p - HC) * [1, 0, 1]); f = sfera(1, 7, an=5).sc(.017, .040, .008).tr(0, .032, 0).rot('z', 32 if i % 2 else -32); L.append(st(posa(f, p, norm(o + [0, .55, 0])), B_, FOGLIA, 1.25))
    return capo_(L)
def antenne(k):
    L = [archetto(k)]
    for s in SI:
        c = cima(s * .092, .020); L.append(st(tubo(curva([c, c + V3(s * .012, .085, .004), c + V3(s * .056, .160, .018)], Z(k, 5, 3, 2)), [.0088, .0068, .0062], Z(k, 6, 5, 4)), A_, PIENO)); L.append(lume(palla(c + V3(s * .060, .182, .020), .035, Z(k, 13, 9, 6)), .95))
        if k == 0: a = giri(30, 0, 1440, False); t = np.linspace(0, 1, 30); L.append(st(tubo(c + np.c_[s * .012 * t + np.cos(a) * .0145, .010 + .072 * t, np.sin(a) * .0145], .0038, 4, False), B_, PIENO))
    return capo_(L)
def bandana(k):
    y0, inc = 1.140, .24; f = lambda p: d_hat(p, .009); m = cupola(k, f, y0, inc, (620, 260, 110)); L = [m, st(tubo(cerchio(y0 + .006, inc, f, Z(k, 34, 20, 12)), .0072, Z(k, 6, 5, 4), False, True, schiaccia=1.6), B_, STOFFA)]; b = su_f(f, (0, 1.095, -.04), [(0, 0, -1.)])[0]; L.append(st(palla(b + [0, 0, -.012], .032, Z(k, 10, 7, 5)), A_, STOFFA))
    for s in SI: L.append(st(tubo(curva([b + [0, 0, -.012], b + [s * .055, -.010, -.045], b + [s * .100, -.075, -.055], b + [s * .112, -.140, -.045]], Z(k, 4, 2, 1)), [.012, .030, .036, .010], Z(k, 7, 5, 4), schiaccia=.32), A_, STOFFA, .94))
    return capo_(L)
def elmetto(k):
    y0, inc = 1.170, .08; f = lambda p: dell(p, HC + [0, .014, 0], HR + [.024, .034, .026]); m = cupola(k, f, y0, inc, (420, 200, 90), A_, PIENO); m.lucido(.55); L = [m]
    def tesa(u, v): a = np.asarray(u) * 2 * math.pi; b = su_f(f, (0, y0, -.04), np.c_[np.sin(a), inc * np.cos(a), np.cos(a)]); o = norm((b - HC) * [1, 0, 1]); l = (.030 + .040 * np.maximum(np.cos(a), 0) ** 2) * np.asarray(v); return b + o * l[:, None] - np.c_[0 * l, .35 * l, 0 * l] - o * .004
    L += [q.lucido(.5) for q in falda(k, tesa, Z(k, 36, 22, 13), Z(k, 2, 1, 1), A_, .0085, PIENO, .0060, chiusa=True)]; L.append(st(tubo(cerchio(y0 + .014, inc, lambda p: f(p) - .001, Z(k, 34, 20, 12)), .0085, Z(k, 6, 5, 4), False, True, schiaccia=1.7), B_, PIENO).lucido(.4))
    for x in Z(k, (-.080, 0, .080), (0,), ()): t = np.radians(np.linspace(-66, 66, 15)); L.append(st(cordone(HC + np.c_[np.full(15, x / .3), np.cos(t), np.sin(t)] * .30, f, .0130, 6, .002, 1), A_, PIENO, .92).lucido(.5))
    c = su_f(f, HC, [(0, .52, 1.)])[0]; n = gradn(f, c[None], .004)[0]; F = lambda m: posa(m.rot('x', 90), c, n); q = Z(k, 18, 12, 8); L.append(ferro(F(tornio([(0, -.010), (.050, -.010), (.058, .020), (.066, .046), (.058, .054)], q, 40)), .8)); L.append(lume(F(tornio([(.058, .044), (.044, .056), (0, .062)], q, 60)), 1.)); return capo_(L)
def esploratore(k):
    C = V3(0, 1.082, -.030); r = V3(.318, .306, .312); viso = lambda p: np.where(p[:, 2] > .0, np.hypot(p[:, 0] / .238, (p[:, 1] - 1.030) / .212) - 1, 1.) * .22; f = lambda p: dell(p, C, r); m = rid(scol(f, (-.36, .72, -.38), (.36, 1.44, .34), .0125), Z(k, 900, 380, 160)); m = tieni(m, lambda p: np.maximum(.800 - p[:, 1], -viso(p))); st(m, A_, PIENO).lucido(.62)
    m = dipingi(m, lambda p: np.where(p[:, 1] > 1.0, np.abs(p[:, 0]) - .045, 1.), lambda q: q.tinta(B_)) if k < 2 else m; L = [m]; a = giri(Z(k, 40, 24, 14)); Q = np.c_[np.sin(a) * .238, 1.030 + np.cos(a) * .212]; z = fronte(f, Q[:, 0], Q[:, 1]); L.append(st(tubo(np.c_[Q, z], .0165, Z(k, 7, 5, 4), False, True), B_, PIENO).lucido(.5)); Q = np.c_[np.sin(a) * .222, 1.030 + np.cos(a) * .197]; L.append(lume(tubo(np.c_[Q, fronte(f, Q[:, 0], Q[:, 1]) - .004], .0050, Z(k, 5, 4, 3), False, True), .8)) if k < 2 else None
    b = giri(Z(k, 34, 20, 12)); q = math.sqrt(1 - ((.800 - C[1]) / r[1]) ** 2); L.append(st(tubo(np.c_[np.sin(b) * r[0] * q, np.full(len(b), .802), C[2] + np.cos(b) * r[2] * q], .0165, Z(k, 7, 5, 4), False, True, schiaccia=1.2), B_, PIENO).lucido(.5))
    for s in SI:
        c = V3(s * .312, 1.010, -.030); F = lambda m: m.rot('z', -s * 90).tr(*c); L.append(st(F(tornio([(.066, -.030), (.066, .006), (.056, .020), (0, .022)], Z(k, 18, 12, 8), 35)), B_, PIENO).lucido(.5)); L.append(lume(F(tornio([(.030, .016), (.028, .028), (0, .030)], Z(k, 14, 9, 6), 35)), .9))
    c = V3(.312, 1.060, -.030); L.append(ferro(tubo([c, c + V3(.020, .110, -.010), c + V3(.024, .200, -.020)], [.0075, .0050, .0045], Z(k, 6, 4, 4)))); L.append(lume(palla(c + V3(.024, .212, -.021), .0165, Z(k, 9, 6, 4)), 1.)); return capo_(L)
def fioccone(k):
    c = su_f(lambda p: d_hat(p, .012), HC, [(.42, .86, .22)])[0]; n = gradn(lambda p: d_hat(p), c[None], .004)[0]; m = st(nodo_(k, .112, .084, .036), A_, STOFFA); m = dipingi(m, lambda p: np.abs(p[:, 0]) - .030, lambda q: q.tinta(B_)) if k < 2 else m; m.rot('z', -18); L = [posa(m, c + n * .030, norm(n * [.7, .45, 1.] + [0, 0, .55]))]
    if k < 2: d = unisci([lastra(raccorda([(-.014, 0), (.016, 0), (.034, -.105), (.006, -.090), (-.024, -.108), (-.014, 0)], .003, 1)[:-1], .010, .003).rot('z', g).tr(x, -.006, -.010) for x, g in ((-.012, -24), (.014, 26))]); L.append(posa(st(d, A_, STOFFA, .90), c + n * .026, norm(n * [.7, .45, 1.] + [0, 0, .55])))
    return capo_(L)
def cilindro(k):
    n = Z(k, 36, 22, 13); y = 1.258; m = tornio([(.206, .0), (.203, .020), (.196, .110), (.202, .190), (.213, .226), (.210, .237), (.198, .240), (0, .238)], n, 32); L = [st(m, A_, PELO if False else STOFFA).lucido(.35)]
    def tesa(u, v): a = np.asarray(u) * 2 * math.pi; v = np.maximum(v, 0); r = .200 + .112 * v; return np.c_[np.sin(a) * r * 1.03, .004 - .004 * v + .040 * np.sin(a) ** 2 * v ** 1.6 - .016 * np.cos(a) ** 2 * v, np.cos(a) * r]
    L += falda(k, tesa, Z(k, 44, 26, 14), Z(k, 5, 3, 1), A_, .0090, bordo=.0070, tb=B_, chiusa=True); a = giri(n); L.append(st(tornio([(.2035, .010), (.2085, .012), (.2040, .062), (.1990, .064)], n, 40), B_, STOFFA))
    if k < 2: # ingranaggio e piumetta
        t = np.linspace(0, 2 * math.pi, 48, False); g = np.where((t * 10 / (2 * math.pi)) % 1 < .5, .033, .026); L.append(ferro(posa(lastra(np.c_[np.cos(t), np.sin(t)] * g[:, None], .009, .0015, [np.c_[np.cos(t[::4]), np.sin(t[::4])] * .012] if k == 0 else ()), (.128, .038, .162), (.62, 0, .785)))); L.append(st(posa(sfera(1, Z(k, 10, 7), an=Z(k, 8, 6)).sc(.022, .085, .006).tr(0, .088, 0).rot('z', -16), (.146, .040, .146), (.70, 0, .71)), E_, STOFFA, 1.05))
    return capo_([unisci(L).rot('x', -5).rot('z', -6).tr(.006, y, -.050)])
def investigatore(k):
    """berretto da investigatore: due visiere e i paraorecchi legati in cima"""
    y0, inc = 1.160, .02; f = lambda p: dell(p, HC + [0, .012, 0], HR + [.014, .020, .014]); L = [cupola(k, f, y0, inc, (560, 260, 110))]
    for v_ in (1, -1):
        def v(u, w, v_=v_): a = (np.asarray(u) * 2 - 1) * 1.02 + (0 if v_ > 0 else math.pi); w = np.asarray(w); b = su_f(f, (0, y0, -.04), np.c_[np.sin(a), inc * np.cos(a), np.cos(a)]); l = .118 * np.cos((np.asarray(u) * 2 - 1) * 1.42) ** .6 * w; x = b[:, 0] * (1 + .08 * w); return np.c_[x, b[:, 1] + .006 - .046 * w - .9 * x * x * w, b[:, 2] + v_ * (l - .004)]
        L += falda(k, v, Z(k, 18, 11, 7), Z(k, 5, 3, 1), A_, .0085, bordo=.0060, tb=B_)
    L.append(st(tubo(cerchio(y0 + .008, inc, lambda p: f(p) - .001, Z(k, 34, 20, 12)), .0085, Z(k, 6, 5, 4), False, True, schiaccia=1.7), B_, STOFFA)); g = lambda p: f(p) - .004
    for s in SI: # paraorecchi rialzati
        t = np.linspace(0, 1, Z(k, 7, 5, 3)); P = su_f(g, HC, np.c_[s * np.cos(np.radians(8 + 70 * t)), np.sin(np.radians(8 + 70 * t)), 0 * t + .02]); L.append(st(fettuccia(P, gradn(g, P, .006), .062, .0070), A_, STOFFA, 1.08))
    if k < 2: n = st(fiocco_f(k, .052, .036, .016), B_, STOFFA); L.append(n.rot('x', -90).rot('y', 14).tr(*(cima(0, -.03, .030) + V3(0, .006, 0))))
    return capo_(L)
def mesh_hat(i, f, **e): pz(f'hat{i}', f, 'capo', .22, .75, **e)
mesh_hat(1, cappellino, dentro=rientra(.006, 1.162, .10, (0, .014, 0))); mesh_hat(2, pompon, dentro=rientra(.006, 1.150, .13, (0, .02, 0))); mesh_hat(3, cuffie, ciuffi=1); mesh_hat(4, basco, dentro=rientra(-.006, 1.200, .0, (0, -.034, 0))); mesh_hat(5, mago, dentro=rientra(-.010, 1.200, .06, (0, .02, 0)))
mesh_hat(6, corona, ciuffi=1); mesh_hat(7, cerchietto, ciuffi=1); mesh_hat(8, ghirlanda, ciuffi=1); mesh_hat(9, antenne, ciuffi=1); mesh_hat(10, bandana, dentro=rientra(.002, 1.140, .24)); mesh_hat(11, elmetto, dentro=rientra(.010, 1.170, .08, (0, .01, 0)))
mesh_hat(12, esploratore, orecchie=1, dentro=[0, 1.082, -.030, .306, .294, .296, -9., 0.]); mesh_hat(13, fioccone, ciuffi=1); mesh_hat(14, cilindro, dentro=rientra(-.012, 1.215, .0, (0, -.010, 0))); mesh_hat(15, investigatore, dentro=rientra(.006, 1.160, .02, (0, .012, 0)))
# ---- sul viso: tutto segue la curva del volto, attorno agli occhi (±.110, .969) -----------------------------------------------------------
OX, OY = .110, .969
def sul_viso(x, y, o): x = np.atleast_1d(np.asarray(x, 'f8')); y = np.broadcast_to(np.asarray(y, 'f8'), x.shape); return np.c_[x, y, fronte(lambda p: d_viso(p) - o, x, y, .6, 0)]
def stanghetta(s, k, o=.012, y=.982, r=.0058, a0=62, a1=104, y1=.968): a = giri(Z(k, 9, 6, 4), a0, a1, False); c = np.c_[0 * a, np.linspace(y, y1, len(a)), 0 * a - .02]; return tubo(su_f(lambda p: d_viso(p) - o, c, np.c_[s * np.sin(a), 0 * a, np.cos(a)]), r, Z(k, 5, 4, 3), schiaccia=1.4)
def montatura(k, rx, ry, r, o=.020, q=2., n=30, cy=OY): t = giri(Z(k, n, 18, 11)); c, s = np.cos(t), np.sin(t); e = 2 / q; return [tubo(sul_viso(v * (OX + rx * np.sign(c) * np.abs(c) ** e), cy + ry * np.sign(s) * np.abs(s) ** e, o), r, Z(k, 7, 5, 4), False, True) for v in SI]
def tondi(k): x = np.linspace(-.040, .040, 7); L = [*montatura(k, .070, .070, .0070), tubo(sul_viso(x, OY + .012 + .012 * np.cos(x * 34), .024), .0062, Z(k, 6, 4, 4)), *[stanghetta(s, k) for s in SI]]; return capo_([st(m, A_, METALLO).lucido(.85) for m in L])
def _giro_viso(g): return lambda Q: su_f(g, np.c_[0 * Q[:, 0], Q[:, 1], 0 * Q[:, 0] - .05], np.c_[np.sin(Q[:, 0]), 0 * Q[:, 0], np.cos(Q[:, 0])])
def visore(k):
    g = lambda p: d_viso(p) - .026; pr = _giro_viso(g); C = ovale(1.20, .060, (0, OY + .002), 5., Z(k, 44, 26, 16)); m = toppa(C, g, Z(k, 5, 3, 2), pr); sfuma(st(m, A_, PIENO).lucido(.94), lambda p: ss(.045, -.055, p[:, 1] - OY)); L = [m, st(tubo(pr(C), .0105, Z(k, 7, 5, 4), False, True), E_, PIENO).lucido(.6)]; x = np.linspace(-1.04, 1.04, Z(k, 20, 12, 7)); L.append(lume(tubo(pr(np.c_[x, 0 * x + OY - .026]) + 0, .0050, 4), 1.)); t = giri(Z(k, 14, 9, 6), 70, 290, False); L.append(st(tubo(su_f(lambda p: d_viso(p) - .008, (0, OY, -.02), np.c_[np.sin(t), 0 * t, np.cos(t)]), .0110, Z(k, 5, 4, 3), schiaccia=1.8), E_, STOFFA, .8)); return capo_(L)
def da_sole(k):
    g = lambda p: d_viso(p) - .022; L = []
    for s in SI: C = ovale(.071, .054, (0, 0), 3.2, Z(k, 28, 18, 11)); C = np.c_[s * (OX + .001 + C[:, 0]), OY - .004 + C[:, 1] * (1 + .10 * C[:, 0] / .07) + .10 * C[:, 0]]; m = toppa(C, g, Z(k, 4, 3, 2)); L += [sfuma(st(m, B_, PIENO).lucido(.95), lambda p: 1. - .0 * p[:, 0]) if False else st(m, B_, PIENO).lucido(.95), st(tubo(VV.fronte(C, g), .0088, Z(k, 7, 5, 4), False, True), A_, PIENO).lucido(.7)]
    x = np.linspace(-.045, .045, 5); L.append(st(tubo(sul_viso(x, OY + .016, .026), .0082, Z(k, 6, 4, 4)), A_, PIENO).lucido(.7)); return capo_(L + [st(stanghetta(s, k, .014, .984, .0070, 60), A_, PIENO).lucido(.6) for s in SI])
def monocolo(k):
    L = [st(montatura(k, .070, .072, .0082, .020)[1], A_, METALLO).lucido(.9)]; P = np.r_[sul_viso(-.178, OY - .020, .022), su_f(lambda p: d_viso(p) - .016, (0, .89, 0), [(-1, 0, .60)]), su_f(lambda p: d_viso(p) - .016, (0, .84, 0), [(-1, 0, .60)]), [(-.150, .775, .130)], [(-.110, .690, .140)]]; L.append(st(tubo(curva(P, Z(k, 6, 3, 2)), .0034, Z(k, 5, 4, 3), False), A_, METALLO).lucido(.85)); L.append(st(palla(sul_viso(-.180, OY - .020, .024)[0], .0100, Z(k, 8, 6, 4)), A_, METALLO).lucido(.9)); return capo_(L)
def benda(k):
    g = lambda p: d_viso(p) - .014; C = ovale(.070, .068, (0, 0), 2.4, Z(k, 26, 16, 10)); C = np.c_[OX + C[:, 0] * (1 - .18 * np.clip(-C[:, 1] / .068, 0, 1)), OY - .002 + C[:, 1]]; a = giri(Z(k, 30, 18, 11)); D = np.c_[np.sin(a), .10 * np.cos(a) + .22 * -np.sin(a), np.cos(a)]; L = [st(toppa(C, g, Z(k, 4, 3, 2)), A_, STOFFA), st(tubo(VV.fronte(C, g), .0072, Z(k, 6, 4, 4), False, True), A_, STOFFA, .78), st(tubo(su_f(lambda p: d_viso(p) - .004, (0, 1.012, -.02), D), .0080, Z(k, 5, 4, 3), False, True, schiaccia=1.6), A_, STOFFA, .85)]
    if k < 2: c = sul_viso(OX, OY - .002, .014)[0]; L.append(st(posa(piatto(R.stella(.030, .36, 4), .0046, .0010), c, gradn(d_viso, c[None], .004)[0]), B_, PIENO, 1.05))
    return capo_(L)
def mascherina(k):
    g = lambda p: d_viso(p) - .012 - .014 * np.exp(-(p[:, 0] / .045) ** 2 - ((p[:, 1] - .912) / .040) ** 2); C = ovale(.128, .052, (0, 0), 2.7, Z(k, 30, 20, 12)); C = np.c_[C[:, 0], .874 + C[:, 1] + (C[:, 1] > 0) * .018 * np.clip(1 - (C[:, 0] / .075) ** 2, -.35, 1)]; m = st(toppa(C, g, Z(k, 6, 4, 2), c=(0, .874)), A_, STOFFA); L = [m, st(tubo(VV.fronte(C, g), .0062, Z(k, 6, 4, 4), False, True), B_, STOFFA)]
    if k < 2:
        for y in (.856, .888): x = np.linspace(-.105, .105, Z(k, 15, 9)); L.append(st(tubo(np.c_[x, y - .10 * x * x, fronte(g, x, y - .10 * x * x)], .0016, 3), A_, STOFFA, .80))
    for s in SI: L += [st(tubo(su_f(lambda p: d_viso(p) - .005, (0, y0, -.02), np.c_[s * np.sin(giri(10, 35, 108, False)), np.linspace(0, y1, 10), np.cos(giri(10, 35, 108, False))]), .0052, 4 if k == 0 else 3, False), B_, STOFFA) for y0, y1 in ((.902, .24), (.846, .44))]
    return capo_(L)
def pixel(k):
    """occhiali a quadretti"""
    q = .0200; g = lambda p: d_viso(p) - .016; F = ["XXXXXXXXXXXXXXXXX", "XoXoXX.....XoXoXX", "XXoXoX.....XXoXoX", ".XXXX.......XXXX."]; O = {'X': [], 'o': []}; X0 = -(len(F[0]) - 1) / 2 * q
    for r, riga in enumerate(F):
        c = 0
        while c < len(riga):
            t = riga[c]; e = c
            while e < len(riga) and riga[e] == t: e += 1
            if t != '.': w = (e - c) * q; O[t].append(cubo(w, q, .016).suddividi(.034 if k == 0 else .06).tr(X0 + (c + e - 1) / 2 * q, OY + .028 - r * q, 0))
            c = e
    for t in O: O[t] = unisci(O[t]); m = O[t]; m.p[:, 2] += fronte(g, m.p[:, 0], np.full(len(m.p), OY))
    return capo_([st(O['X'], A_, PIENO).lucido(.35), st(O['o'], B_, PIENO).luce(.35)] + [st(stanghetta(s, k, .012, OY + .028, .0085, 52, 104, OY + .012), A_, PIENO) for s in SI])
for i, f in enumerate((tondi, visore, da_sole, monocolo, benda, mascherina, pixel)): pz(f'eye{i + 1}', f, None, .10)
# ---- al collo -----------------------------------------------------------------------------------------------------------------------------
FT = lambda p: d_corpo(p, .0190, pieghe=0)
def petto(L): return rigido(unisci([q for q in L if q is not None]), 'petto')
def sciarpa(k):
    n = Z(k, 30, 18, 11); a = giri(n); C = np.c_[np.sin(a) * .098, .764 - .014 * np.cos(a), -.008 + np.cos(a) * .096]; L = [st(tubo(C, .0370, Z(k, 10, 7, 5), False, True, schiaccia=1.10), A_, LANA)]; Q = aderisci(curva([(.050, .738, .130), (.070, .680, .150), (.080, .600, .150), (.086, .516, .145)], Z(k, 6, 3, 2)), FT, .010, 8); m = st(fettuccia(Q, gradn(FT, Q, .006), .0370, .0150), A_, LANA); m = fasce(m, lambda p: p[:, 1], [(.532, .552), (.568, .578)], lambda q: q.tinta(B_)) if k < 2 else m; L.append(m); L.append(st(palla((.046, .742, .118), .040, Z(k, 11, 8, 5)).sc(1, 1, 1), A_, LANA, .95))
    if k < 2: e = Q[-1]; L += [st(tubo([e + [x, .004, 0], e + [x * 1.08, -.024, .004], e + [x * 1.12, -.042, .002]], [.0085, .0085, .0050], 5 if k == 0 else 4, False), B_ if i % 2 else A_, LANA, .95) for i, x in enumerate((-.030, -.015, 0, .015, .030))]
    if k == 0: L[0] = dipingi(L[0], lambda p: np.abs((np.arctan2(p[:, 0], p[:, 2] + .008) + .35) % 1.05 - .52) - .13, lambda q: q.tinta(B_))
    return petto(L)
def papillon(k): m = st(nodo_(k, .066, .046, .021, (420, 170, 60)), A_, STOFFA); m = dipingi(m, lambda p: np.abs(p[:, 0]) - .017, lambda q: q.tinta(B_)) if k < 2 else m; a = giri(Z(k, 24, 15, 9)); return petto([posa(m, (0, .728, fronte(FT, [0.], [.728])[0] + .006), (0, .30, 1.)), st(tubo(np.c_[np.sin(a) * .066, .756 - np.cos(a) * .014, -.006 + np.cos(a) * .074], .0105, Z(k, 6, 5, 4), False, True, schiaccia=1.5), B_, STOFFA)])
def _giro_collo(giu, n=18, x0=.086): t = np.linspace(-1, 1, n); return np.c_[t * x0 * (1 - .25 * (1 - np.abs(t)) ** 2) * np.minimum(1, .35 + 1.2 * np.abs(t)) / np.minimum(1, 1.55), .762 - giu * (1 - np.abs(t) ** 1.7), .16 * (1 - np.abs(t) ** 3) - .010]
def _catena(k, giu, r=.0098, t=F_, x0=.092):
    Q = curva([(-x0, .765, -.030), (-x0 * .98, .742, .050), (-x0 * .66, .742 - giu * .55, .13), (0, .748 - giu, .15), (x0 * .66, .742 - giu * .55, .13), (x0 * .98, .742, .050), (x0, .765, -.030)], 14); Q = aderisci(Q, FT, .004, 8)
    if k: return st(tubo(Q[::Z(k, 1, 4, 9)], r * .52, Z(k, 5, 4, 3), False), t, METALLO).lucido(.9)
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; n = int(l[-1] / (r * 1.62)); s = np.linspace(0, l[-1], n); P = np.stack([np.interp(s, l, Q[:, i]) for i in range(3)], 1); T_ = norm(np.gradient(P, axis=0)); N = gradn(FT, P, .006); a = giri(9); O = []
    for i in range(n): u, v = T_[i], N[i] if i % 2 else norm(np.cross(T_[i], N[i])); O.append(tubo(P[i] + np.outer(np.cos(a) * r * 1.22, u) + np.outer(np.sin(a) * r * .74, norm(np.cross(u, v))), r * .27, 4, False, True))
    return st(unisci(O), t, METALLO).lucido(.92)
def moneta(k):
    c = V3(0, .594, 0); c[2] = fronte(FT, [0.], [c[1]])[0] + .002; n = gradn(FT, c[None], .006)[0]; F = lambda m: posa(m, c, n); q = Z(k, 32, 20, 11); L = [_catena(k, .108), st(F(tornio([(.0445, .000), (.0480, .003), (.0480, .008), (.0445, .011), (.0405, .0085), (0, .0085)], q, 30).rot('x', 90)), A_, METALLO).lucido(.92)]
    if k < 2: a = giri(22); L.append(st(F(piatto(np.c_[np.cos(a), np.sin(a)] * .0170, .0032, .0010).tr(0, 0, .0085)), B_, METALLO).lucido(.9)); g = giri(Z(k, 28, 16)); w = np.c_[np.cos(g) * .0320, np.sin(g) * .0095]; w = w @ np.array([[.921, .389], [-.389, .921]]); L.append(st(F(tubo(np.c_[w, .0105 + .0020 * np.where(np.sin(g) < 0, 1, -.6)], .0022, 4, False, True)), B_, METALLO).lucido(.9))
    if k == 0: L += [st(F(cubo(.0030, .0050, .0030).tr(0, .0445, .0095).rot('z', h * 15)), A_, METALLO, .86).lucido(.8) for h in range(24)]
    L.append(st(posa(torcia(np.c_[np.cos(giri(12)) * .0100, np.sin(giri(12)) * .0100, 0 * giri(12)], .0032, 5).rot('y', 90), c + V3(0, .054, .003), n), F_, METALLO).lucido(.9)); return petto(L)
def medaglia(k):
    L = []; g = FT
    for s in SI: Q = aderisci(curva([(s * .086, .762, -.010), (s * .076, .735, .070), (s * .044, .670, .13), (s * .008, .610, .15)], Z(k, 5, 3, 2)), g, .003, 8); N = gradn(g, Q, .006); L.append(st(fettuccia(Q, N, .0165, .0045), A_, STOFFA)); L.append(st(fettuccia(Q + N * .0022, N, .0055, .0040), B_, STOFFA)) if k < 2 else None
    c = V3(0, .560, 0); c[2] = fronte(g, [0.], [c[1]])[0] + .002; n = gradn(g, c[None], .006)[0]; F = lambda m: posa(m, c, n); t = np.linspace(0, 2 * math.pi, 32, False); L.append(ferro(F(lastra(np.c_[np.cos(t), np.sin(t)] * (.050 + .0040 * np.cos(t * 16))[:, None], .010, .0022, retro=False)), .92)); L.append(st(F(piatto(R.stella(.036, .42, 5), .0055, .0015).tr(0, 0, .010)), E_, METALLO).lucido(.95)); return petto(L)
def foulard(k):
    g = lambda p: d_corpo(p, .0220, pieghe=0); bas = lambda p: .728 - .150 * ss(.20, .0, np.abs(p[:, 0])) * ss(-.04, .08, p[:, 2]); m = rid(scol(lambda p: smin(g(p), dcap(p, (0, .72, -.006), (0, .778, -.008), .100, .078), .03), (-.25, .54, -.22), (.25, .80, .22), .0105), Z(k, 560, 240, 110)); m = st(tieni(m, lambda p: np.maximum(p[:, 1] - .776, bas(p) - p[:, 1])), A_, STOFFA); m = dipingi(m, lambda p: p[:, 1] - bas(p) - .0165, lambda q: q.tinta(B_)) if k < 2 else m; a = giri(Z(k, 26, 16, 10)); L = [m, st(tubo(np.c_[np.sin(a) * .080, .774 - .008 * np.cos(a), -.008 + np.cos(a) * .080], .0140, Z(k, 7, 5, 4), False, True), A_, STOFFA)]; z = -fronte(lambda p: g(p * [1, 1, -1]), [0.], [.742])[0]
    L.append(st(palla((0, .748, z - .010), .0240, Z(k, 9, 7, 5)), A_, STOFFA)); L += [st(tubo([(0, .748, z - .010), (s * .040, .726, z - .030), (s * .058, .676, z - .028)], [.010, .022, .006], Z(k, 6, 5, 4), schiaccia=.35), A_, STOFFA) for s in SI]; return petto(L)
def collana(k):
    L = [_catena(1 if k == 0 else k, .070)]; Q = aderisci(curva([(-.092, .765, -.030), (-.090, .742, .050), (-.061, .704, .13), (0, .678, .15), (.061, .704, .13), (.090, .742, .050), (.092, .765, -.030)], 14), FT, .004, 8); m = len(Q) // 2
    for d, h in Z(k, ((0, .080), (9, .060), (-9, .060), (18, .046), (-18, .046)), ((0, .08), (9, .06), (-9, .06)), ((0, .08),)): p = Q[m + d]; n = gradn(FT, p[None], .006)[0]; q = cristallo(h, h * .24, 6 if k == 0 else 4, .010).sc(1, 1, .8).rot('z', 180 + d * .9); posa(q, p + n * .010, norm(n * [1, .4, 1])); L.append(st(q, A_ if d else E_, PIENO).luce(.45).lucido(.95))
    return petto(L)
def cravatta(k):
    P = np.array([(-.0150, 0), (.0150, 0), (.0285, -.190), (0, -.226), (-.0285, -.190)])[::-1]; g = lambda p: d_corpo(p, .0150, pieghe=0); m = st(stendi(piatto(P, .0075, .0018), g, 0, .716, 0, .020), A_, STOFFA); f = lambda p: p[:, 1] + .55 * p[:, 0]; m = fasce(m, f, [(.655, .667), (.615, .627), (.575, .587), (.535, .547)], lambda q: q.tinta(B_)) if k < 2 else m; L = [m]; q = st(stendi(piatto(np.array([(-.0240, .017), (.0240, .017), (.0140, -.020), (-.0140, -.020)])[::-1], .0160, .0040), g, 0, .728, 0, .020), A_, STOFFA, 1.06); L.append(q); a = giri(Z(k, 24, 15, 9)); L.append(st(tubo(np.c_[np.sin(a) * .066, .756 - np.cos(a) * .014, -.006 + np.cos(a) * .074], .0095, Z(k, 6, 5, 4), False, True, schiaccia=1.5), A_, STOFFA, .9))
    if k < 2: c = V3(0, .610, fronte(g, [0.], [.610])[0] + .0085); L.append(ferro(cubo(.044, .0060, .0040).tr(*c)))
    return petto(L)
for i, f in enumerate((sciarpa, papillon, moneta, medaglia, foulard, collana, None, cravatta)): f and pz(f'nec{i + 1}', f, None, .10)
# ---- orecchini: colore unico, appesi al lobo -----------------------------------------------------------------------------------------------
def lobo(v): return _giro(np.asarray(v, 'f8')[None], V3(0, 0, 0), -P_OG)[0] + R.OR
import persone as _P; P_OG = _P.OG
def _orec(k, fai):
    m = fai(k); m.p = np.array([lobo(p) for p in m.p]); m.n = _giro(m.n, V3(0, 0, 0), -P_OG); return rigido(unisci([m, m.specchio()]), 'testa')
LB = V3(.012, -.050, .014)
def cerchi(k): a = giri(Z(k, 24, 14, 8)); r = .0265; return st(tubo(LB + np.c_[0 * a, -r + np.cos(a) * r, np.sin(a) * r], .0046, Z(k, 7, 5, 4), False, True), A_, METALLO).lucido(.92)
def punti(k): return st(unisci([cristallo(.0125, .0110, 8 if k == 0 else 6, .006).rot('z', -90).tr(*(LB + [.004, .006, 0]))]), A_, PIENO).luce(.40).lucido(.95)
def pendenti(k): L = [st(sfera(.0062, 7, an=5).tr(*LB), A_, METALLO).lucido(.9), st(tubo([LB, LB - V3(0, .022, 0)], .0020, 4), A_, METALLO).lucido(.9)]; q = piatto(R.stella(.0210, .42, 5), .0070, .0018); q = unisci([q, q.copia().rot('y', 180)]).rot('y', 90).tr(*(LB - V3(0, .040, 0))); L.append(st(q, A_, METALLO).lucido(.92)); return unisci(L)
def monete(k): L = [st(sfera(.0062, 7, an=5).tr(*LB), A_, METALLO).lucido(.9)]; q = tornio([(0, -.0030), (.0165, -.0030), (.0185, -.001), (.0185, .001), (.0165, .003), (.0140, .0020), (0, .0020)], Z(k, 20, 12, 7), 35).rot('z', -90).tr(*(LB - V3(0, .024, 0))); L.append(st(q, A_, METALLO).lucido(.92)); return unisci(L)
def cuff(k):
    L = []
    for y, z in ((.040, -.020), (.022, -.034)): a = giri(Z(k, 14, 9, 6), 20, 320, False); L.append(tubo(V3(.004, y, z) + np.c_[np.cos(a) * .0125, 0 * a, np.sin(a) * .0125], .0040, Z(k, 6, 4, 4)))
    L.append(cristallo(.0110, .0085, 6, .005).rot('z', -90).tr(*(LB + [.004, .006, 0]))); return st(unisci(L), A_, METALLO).lucido(.92)
for i, f in enumerate((cerchi, punti, pendenti, monete, cuff)): pz(f'orn{i + 1}', lambda k, f=f: _orec(k, f), None, .06)
# ---- sulla schiena --------------------------------------------------------------------------------------------------------------------------
def schiena(L): return rigido(unisci([q for q in L if q is not None]), 'sch')
def bretelle(k, t=B_, w=.0190, fibbie=True):
    B = []; g = lambda p: d_corpo(p, .0220, pieghe=0)
    for s in SI:
        Q = curva([(s * .064, .690, -.160), (s * .080, .752, -.090), (s * .090, .772, -.010), (s * .094, .740, .075), (s * .100, .660, .125), (s * .112, .570, .140), (s * .150, .490, .090), (s * .176, .462, .0), (s * .140, .470, -.120), (s * .096, .482, -.176)], Z(k, 5, 3, 1)); B.append(st(striscia(Q, g, w, .0060, .001, 1), t, STOFFA))
        if k < 2 and fibbie: c = V3(s * .104, .625, 0); c[2] = fronte(g, [c[0]], [c[1]])[0]; B.append(ferro(posa(lastra(rett(.046, .024, .004, 1), .008, .002, [rett(.032, .010, .002, 1)] if k == 0 else ()), c + V3(0, 0, .002), gradn(g, c[None], .006)[0])))
    return [pesi(q, 'b') for q in B]
def zaino(k):
    c = V3(0, .570, -.232); b = lambda p, e=0: dbox(p, c, (.112 + e, .130 + e, .074 + e), .045); L = [st(rid(scol(b, (-.15, .41, -.33), (.15, .73, -.13), .0105), Z(k, 420, 190, 80)), A_, STOFFA)]; pt = lambda p: smax(dell(p, (0, .665, -.236), (.128, .085, .094)), .632 + .040 * np.minimum(np.abs(p[:, 0]) / .1, 1) ** 2 - p[:, 1], .010); L.append(st(rid(scol(pt, (-.16, .60, -.35), (.16, .78, -.12), .0100), Z(k, 380, 170, 70)), B_, STOFFA)); L.append(st(rid(scol(lambda p: dbox(p, (0, .508, -.300), (.070, .046, .030), .020), (-.10, .44, -.36), (.10, .58, -.26), .0095), Z(k, 160, 80, 36)), A_, STOFFA, 1.10))
    if k < 2:
        for s in SI: L.append(st(rid(scol(lambda p, s=s: dbox(p, (s * .116, .520, -.232), (.026, .058, .046), .020), (s * .118 - .04, .43, -.30), (s * .118 + .04, .61, -.16), .0100), Z(k, 110, 60)), A_, STOFFA, 1.08)); L.append(st(tubo(curva([(s * .052, .660, -.332), (s * .052, .620, -.324), (s * .052, .575, -.312)], 3), .0092, 5, schiaccia=.5), E_, STOFFA)); L.append(ferro(lastra(rett(.030, .024, .003, 1), .008, .002, [rett(.018, .011, .002, 1)] if k == 0 else ()).rot('y', 180).tr(s * .052, .585, -.316)))
        L.append(st(tubo(curva([(-.030, .744, -.215), (-.026, .776, -.225), (.026, .776, -.225), (.030, .744, -.215)], 4), .0085, Z(k, 6, 5)), B_, STOFFA)); L.append(st(tubo([(-.105, .420, -.240), (.105, .420, -.240)], .0330, Z(k, 12, 8)), E_, LANA)); L += [st(tubo(np.c_[np.full(14, s * .060), .420 + np.cos(giri(14)) * .0345, -.240 + np.sin(giri(14)) * .0345], .0058, 4, False, True), B_, STOFFA) for s in SI]
        q = st(piatto(R.stella(.026, .42, 5), .0050, .0012).rot('y', 180).tr(0, .508, -.3305), E_, PIENO); L.append(q)
    return unisci([schiena(L), *bretelle(k)])
def _telo(k, y1, lx, lz, onde, A=1.34, y0=.752, dentro=B_):
    def f(u, v): w = np.asarray(u) * 2 - 1; y = y0 + (y1 - y0) * np.asarray(v); t = np.maximum((y0 - y) / (y0 - y1), 0); a = w * A; X = .118 + lx * t ** .60; D = .080 + lz * t ** .80 + onde * np.cos(a * 6.) * t; return np.c_[np.sin(a) / math.sin(A) * X, y - .012 * np.cos(a * 6.) * t, -(.030 + .062 * np.minimum(t * 3.2, 1)) - np.cos(a) * D]
    m = griglia(f, Z(k, 36, 20, 12), Z(k, 12, 6, 3)).orienta(); g = np.cross(m.p[m.t[:, 1]] - m.p[m.t[:, 0]], m.p[m.t[:, 2]] - m.p[m.t[:, 0]])
    if g[:, 2].sum() > 0: m.t = m.t[:, ::-1]
    if m.n[:, 2].mean() > 0: m.n = -m.n
    st(m, A_, STOFFA); d = m.copia(); d.p = d.p - d.n * .0085; d.n = -d.n; d.t = d.t[:, ::-1]; st(d, dentro, STOFFA, .88); return m, d, f
def pesi_telo(m): y = m.p[:, 1]; a = ss(.68, .48, y); b = ss(.46, .26, y); q = ss(.44, .20, y) * .42; sx = ss(-.10, .10, m.p[:, 0]); return lega(m, {'petto': 1 - a, 'busto': a * (1 - b), 'bacino': a * b * (1 - q), 'gaS': a * b * q * sx, 'gaD': a * b * q * (1 - sx)})
def _bordo(f, k, r=.0085, t=B_, s=STOFFA): n = Z(k, 44, 24, 13); return st(tubo(f(np.r_[np.zeros(6), np.linspace(0, 1, n), np.ones(6)], np.r_[np.linspace(0, 1, 6, endpoint=False), np.ones(n), np.linspace(1, 0, 7)[1:]]), r, Z(k, 5, 4, 3), False), t, s)
def _collare(k, t=A_, s=STOFFA): a = giri(Z(k, 28, 17, 10)); return st(tubo(np.c_[np.sin(a) * .102, .760 - .014 * np.cos(a), -.010 + np.cos(a) * .100], .0270, Z(k, 8, 6, 5), False, True, schiaccia=1.15), t, s)
def mantello(k):
    m, d, f = _telo(k, .165, .170, .105, .013); L = [m, d, _bordo(f, k), _collare(k)]; z = .122
    L.append(ferro(tornio([(0, .004), (.026, .004), (.029, .010), (.024, .014), (0, .014)], Z(k, 18, 11, 7), 40).rot('x', 78).tr(0, .738, z - .004))); L.append(st(piatto(R.stella(.018, .40, 4), .0050, .001).rot('x', -12).tr(0, .741, z + .008), E_, PIENO).luce(.4)) if k < 2 else None; return pesi_telo(unisci([q for q in L if q is not None]))
def aurora(k):
    m, d, f = _telo(k, .150, .185, .125, .018, dentro=A_); L = [m, d]
    for q, l in ((m, 1.), (d, .82)): y = q.p[:, 1]; t = np.clip((.752 - y) / .60 + .09 * np.sin(np.arctan2(q.p[:, 0], -q.p[:, 2]) * 5), 0, 1); q.c[:] = np.clip(G128 * l, 0, 1); q.s[:] = A_; sfuma(q, lambda p, t=t: ss(.10, .85, t)); q.luce(.10 + .55 * ss(.30, 1., t))
    L.append(lume(_bordo(f, k, .0088), .95)); L.append(_collare(k)); L.append(lume(piatto(R.stella(.034, .40, 4), .010, .0025).rot('x', -12).tr(0, .738, .112), 1.)) if k < 2 else None
    if k == 0: rg = np.random.default_rng(3); L += [lume(posa(piatto(R.stella(r, .34, 4), .0024, .0004), f(np.array([u]), np.array([v]))[0] + V3(0, 0, -.001), (0, .0, -1.)), .95) for u, v, r in zip(rg.uniform(.14, .86, 14), rg.uniform(.25, .92, 14), rg.uniform(.009, .018, 14))]
    return pesi_telo(unisci([q for q in L if q is not None]))
def razzo(k):
    L = [st(rid(scol(lambda p: dbox(p, (0, .590, -.205), (.062, .080, .030), .026), (-.10, .46, -.28), (.10, .72, -.13), .0100), Z(k, 130, 70, 36)), B_, PIENO).lucido(.45)]
    for s in SI:
        c = (s * .092, .088, -.258); n = Z(k, 20, 12, 8); L.append(st(tornio([(.052, .372), (.068, .392), (.072, .47), (.070, .555), (.055, .605), (.030, .640), (0, .655)], n, 40).tr(*c), A_, PIENO).lucido(.70)); L.append(ferro(tornio([(.034, .372), (.050, .340), (.059, .316), (.046, .320), (.030, .370)], n, 40).tr(*c), .8)); L.append(lume(tornio([(0, .228), (.016, .268), (.033, .302), (.042, .325), (0, .33)], n, 60).tr(*c), 1.))
        if k < 2: a = giri(n); L.append(lume(tubo(np.c_[c[0] + np.cos(a) * .0735, np.full(n, c[1] + .470), c[2] + np.sin(a) * .0735], .0066, 5, False, True), .9)); L.append(st(lastra([(0, 0), (.054, -.058), (.054, -.096), (0, -.064)][::-1] if s < 0 else [(0, 0), (.054, -.058), (.054, -.096), (0, -.064)][::-1], .012, .003).tr(0, 0, -.006).rot('y', 0 if s > 0 else 180).tr(c[0] + s * .060, c[1] + .455, c[2]), E_, PIENO).lucido(.4)); L.append(ferro(torcia(np.c_[c[0] + np.cos(a) * .0590, np.full(n, c[1] + .598), c[2] + np.sin(a) * .0590], .0062, 5)))
    return unisci([schiena(L), *bretelle(k)])
def ali(k):
    L = [ferro(palla((0, .640, -.172), .034, Z(k, 12, 8, 6)))]
    for s in SI:
        for i, (g, h, r) in enumerate(((20, .42, .046), (42, .47, .048), (64, .41, .044), (86, .31, .037), (108, .22, .031))[:Z(k, 5, 5, 3)]): q = cristallo(h, r, 6 if k == 0 else 4, .02).sc(1, 1, .42).rot('z', -s * g).rot('y', s * (24 + i * 2)).tr(s * .046, .640 - i * .013, -.186 - i * .006); t = np.clip(np.linalg.norm(q.p - V3(0, .64, -.18), axis=1) / .45, 0, 1); st(q, A_, PIENO).lucido(.94); sfuma(q, lambda p, t=t: ss(.25, 1., t)); q.luce(.20 + .38 * t); L.append(q)
    return schiena(L)
def lanterna(k):
    c = (0, .085, -.246); n = Z(k, 18, 12, 8); L = [lume(tornio([(.060, .418), (.074, .455), (.074, .535), (.060, .572)], n, 50).tr(*c), 1.), st(tornio([(0, .360), (.070, .362), (.084, .378), (.084, .402), (.062, .420)], n, 35).tr(*c), A_, METALLO).lucido(.8), st(tornio([(.062, .570), (.084, .586), (.078, .606), (.040, .640), (.020, .655), (0, .657)], n, 35).tr(*c), A_, METALLO).lucido(.8)]
    if k < 2: L += [st(tubo([(math.sin(a) * .080, .485, c[2] + math.cos(a) * .080), (math.sin(a) * .087, .580, c[2] + math.cos(a) * .087), (math.sin(a) * .080, .675, c[2] + math.cos(a) * .080)], .0072, 5), A_, METALLO).lucido(.8) for a in giri(6)]; L.append(st(tubo(curva([(-.050, .725, c[2]), (-.040, .775, c[2] - .01), (.040, .775, c[2] - .01), (.050, .725, c[2])], 4), .0066, 5), A_, METALLO).lucido(.8))
    return unisci([schiena(L), *bretelle(k)])
def chitarra(k):
    t = giri(Z(k, 40, 26, 16)); r = .092 + .021 * np.cos(2 * t) - .021 * np.cos(t); P = np.c_[np.sin(t) * r * .98, -np.cos(t) * r * 1.42]; b = st(lastra(P, .060, .012, seg=Z(k, 2, 1, 1)), A_, LEGNO).lucido(.60); b = dipingi(b, lambda p: .055 - p[:, 2], lambda q: q.lum(1.24)) if k < 2 else b; L = [b, st(scatola(.031, .280, .020, .006).tr(0, .110, .058), B_, LEGNO), st(lastra(np.array([(-.022, 0), (.022, 0), (.032, .070), (.010, .082), (-.010, .082), (-.032, .070)])[::-1], .018, .005).tr(0, .385, .048), B_, LEGNO).lucido(.4)]
    if k < 2:
        L.append(fisso(tornio([(0, 0), (.032, 0), (.036, .003)], 18, 60).rot('x', 90).tr(0, .010, .0605), '#1b1626')); L.append(st(scatola(.066, .012, .010, .003).tr(0, -.078, .062), B_, LEGNO)); L += [fisso(tubo([(x, -.074, .072), (x * .8, .400, .080)], .0013, 3, False), '#f6f1ff') for x in (-.009, -.003, .003, .009)] if k == 0 else []; L += [ferro(sfera(.0085, 6, an=4).tr(s * .038, y, .057)) for s in SI for y in (.410, .440)] if k == 0 else []
    m = unisci(L).rot('y', 180).tr(0, -.02, -.030).rot('z', 50).tr(-.055, .560, -.190); m.rot('x', 5, (0, .58, -.2)); g = lambda p: d_corpo(p, .0220, pieghe=0); Q = curva([(.092, .770, -.040), (.090, .748, .060), (.020, .660, .150), (-.080, .560, .150), (-.168, .490, .060), (-.166, .480, -.060), (-.070, .540, -.150), (.050, .690, -.140)], Z(k, 5, 3, 2), True); T_ = st(striscia(np.r_[Q, Q[:1]], g, .0180, .0055, .001, 1), E_, STOFFA); return unisci([schiena([m]), pesi(T_, 'b')])
for i, f in enumerate((zaino, mantello, razzo, ali, lanterna, chitarra, aurora)): pz(f'bac{i + 1}', f, None, .20)
