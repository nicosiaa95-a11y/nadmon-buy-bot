# Il guardaroba cripto: cappuccio alzato, giacche a tema per ogni moneta e accessori da launchpad. Stesse regole di abiti.py e accessori.py.
# Le forme sono nostre: dalle monete si prendono i colori e i temi (la moneta, il sole, il cristallo, i rombi, gli occhi, gli archi), non i marchi.
from persone import *
from persone import _sx, _suola
import ragazzo as R, persone as P0, vestiti as VV
from vestiti import giri, su_f, posa, fasce, cristallo, luna, toppa, ovale, palla, torcia
from abiti import SI, LU, SO, d_corpo, d_man, d_gonna, apri, pesi2, capo, tinto, girocollo, orlo_su, pat, spec, bottoni, striscia, sotto, collo_alto, sotto_a, _facce, _polso, _gonfia, risvolti
from accessori import HC, HR, d_hat, capo_, archetto, cima, mesh_hat, OX, OY, sul_viso, stanghetta, montatura, _giro_viso, FT, petto, _catena, schiena
# ---- cappuccio alzato -------------------------------------------------------------------------------------------------------------------
CO, RO = V3(0, 1.088, -.040), V3(.312, .316, .300)
def _apre(p): """la bocca del cappuccio: un arco a sesto acuto, piu' largo agli occhi (0 sul bordo)"""; x, y = np.abs(p[:, 0]), p[:, 1]; u = (y - 1.010) / np.where(y > 1.010, .262, .238); return (np.hypot(x / (.216 - .034 * np.clip(u, 0, 1) ** 2), u) - 1) * .20
def _guscio(p): return smin(smin(dell(p, CO, RO), dell(p, (0, .900, .004), (.214, .150, .160)), .050), dell(p, (0, .768, .002), (.176, .064, .152)), .055)
def d_cappa(p):
    d = _guscio(p); punta = np.minimum(dcap(p, (-.020, 1.335, -.190), (-.052, 1.372, -.300), .110, .058), dcap(p, (-.052, 1.372, -.300), (-.072, 1.318, -.372), .058, .022)); d = smin(d, punta, .090)
    return d + .0030 * np.sin(p[:, 1] * 34 + p[:, 2] * 22) * ss(.02, -.20, p[:, 2]) * ss(.80, .95, p[:, 1])
def _bocca(n=30): """il bordo della bocca, steso sul guscio""";  a = np.linspace(-math.pi / 2, math.pi / 2, n); u = np.sin(a); y = 1.010 + u * np.where(u > 0, .262, .238); x = np.cos(a) * (.216 - .034 * np.clip(u, 0, 1) ** 2); x[0] = x[-1] = 0; return np.c_[x, y, fronte(lambda p: _guscio(p) + .012, x, y, .5, 0)]
def cappuccio_su(k, orecchie=False):
    """cappuccio alzato: guscio tondo con la punta che cade dietro, bordo arrotolato, fodera scura"""
    P = _bocca(); r = np.interp(np.linspace(0, 1, len(P)), [0, .12, .45, 1], [.0165, .0165, .0175, .0165]); dentro = lambda p: smin(np.minimum(dell(p, CO - [0, .004, 0], RO - .026), dell(p, (0, .900, .0), (.188, .150, .134))), dcap(p, (0, .70, -.012), (0, .92, -.012), .084, .140), .02)
    def f(p):
        q = ax(p); d = smax(d_cappa(p), -dentro(p), .010); d = smax(d, -np.maximum(_apre(p), .015 - p[:, 2]), .010); c = np.full(len(p), 1e9)
        for i in range(len(P) - 1): c = np.minimum(c, dcap(q, P[i], P[i + 1], r[i], r[i + 1]))
        d = smin(d, c, .010); d = smax(d, -dcap(q, (0, .712, .160), (0, .752, .168), .0050, .0030), .006) # la spaccatura sotto il mento
        if orecchie: e = q - V3(.160, 1.336, -.036); c_, s_ = math.cos(.36), math.sin(.36); e = np.c_[e[:, 0] * c_ - e[:, 1] * s_, e[:, 0] * s_ + e[:, 1] * c_, e[:, 2]]; t = np.clip((e[:, 1] + .03) / .172, 0, 1); d = smin(d, smax(smax(np.abs(e[:, 0]) - .088 * (1 - t) ** .80 - .006, np.abs(e[:, 2]) - .030 * (1 - t) - .014, .020), np.maximum(-.05 - e[:, 1], e[:, 1] - .132), .012), .032); d = smax(d, -dell(e, (0, .046, .034), (.040, .066, .020)), .008)
        return d
    vx = .0100; m = rid(scol(f, (-.36, .70, -.44), (.36, 1.56, .24), vx), Z(k, 3600, 1500, 480)); st(m, A_); m = tieni(m, lambda p: np.where((dell(p, CO, RO - .013) < 0) & (p[:, 1] > .86), .010 - p[:, 2], -1.))
    m = dipingi(m, lambda p: np.where(p[:, 1] > .80, _guscio(p) + .013, 1.), lambda q: st(q, B_, STOFFA, .50)) if k < 2 else m; y = m.p[:, 1]; w = ss(.785, .875, y); m = lega(m, {'testa': w, 'petto': 1 - w})
    if k == 0: Q = P.copy(); Q[:, 0] *= 1.150; Q[:, 1] = 1.010 + (Q[:, 1] - 1.010) * 1.135; Q = Q[3:]; Q[:, 2] = fronte(d_cappa, Q[:, 0], Q[:, 1], .5, 0); c = chiaro(st(unisci([cordone(Q, d_cappa, .0013, 4, 0, 2), _sx(cordone(Q, d_cappa, .0013, 4, 0, 2))]), A_, PIENO, .66), .8); y = c.p[:, 1]; w = ss(.785, .875, y); m = unisci([m, lega(c, {'testa': w, 'petto': 1 - w})]) # l'impuntura del bordo
    return m
pz('capS', cappuccio_su, 'capo', .22, .80); pz('capO', lambda k: cappuccio_su(k, True), 'capo', .22, .80)
def gemma_(P):
    """solido a facce nette che racchiude i punti P"""
    from scipy.spatial import ConvexHull; P = np.asarray(P, 'f8'); h = ConvexHull(P); T_ = h.simplices.copy(); c = P.mean(0); n = np.cross(P[T_[:, 1]] - P[T_[:, 0]], P[T_[:, 2]] - P[T_[:, 0]]); q = np.sum(n * (P[T_[:, 0]] - c), 1) < 0; T_[q] = T_[q][:, ::-1]; return M(P, T_)
def foglio_(P, I, g=.008):
    """lamina rigida a facce attorno al collo: fuori un colore, dentro (spostata di g verso l'asse) un altro"""
    P = np.asarray(P, 'f8'); I = np.array(I); n = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); c = P[I].mean(1) * [1, 0, 1]; q = np.sum(n * c, 1) < 0; I[q] = I[q][:, ::-1]; d = P * [1, 0, 1]; d = d / np.linalg.norm(d, axis=1, keepdims=True).clip(1e-6); return M(P, I), M(P - d * g, I[:, ::-1])
# ---- giacche a tema -----------------------------------------------------------------------------------------------------------------------
def lungo_manica(q): return np.where((q - B1) @ norm(D1 + D2) < 0, (q - B0) @ D1, np.linalg.norm(B1 - B0) + (q - B1) @ D2) # metri dalla spalla
def su_z(P, f): P = np.array(P, 'f8'); P[:, 2] = fronte(f, P[:, 0], P[:, 1]); return P # la quota sul davanti
def neon_su(P, f, r=.0042, su=.0016, k=0, l=1., n=5): return lume(cordone(P, f, r, Z(k, 5, 4, 3), su, Z(k, n, 3, 1)), l)
def zip_(k, f, y0, y1, w=.0125, t=E_, l=.95, n=16, passo=.0125):
    """cerniera: un nastro con la riga accesa in mezzo e i dentini"""
    y = np.linspace(y0, y1, Z(k, n, 7, 3)); P = np.c_[0 * y, y, fronte(f, 0 * y, y)]; L = [st(striscia(P, f, w * 2, .0032, .0008, Z(k, 3, 2, 1)), t, STOFFA, .62), lume(striscia(P, f, w * .52, .0040, .0026, Z(k, 3, 2, 1)), l)]
    if k == 0: Y = np.arange(y0 + .004, y1 - .004, passo); X = np.tile([1, -1], len(Y))[:len(Y)] * w * .60; Z_ = fronte(f, X, Y); L.append(ferro(unisci([cubo(w * .55, .0056, .0036).tr(x, a, z + .0022) for x, a, z in zip(X, Y, Z_)]), .9))
    return L
def moneta_b(k, r, h=.0050):
    """monetina con la B in rilievo, guarda +z: il pendaglio della cerniera"""
    m = ferro(tornio([(r * .92, 0), (r, h * .25), (r, h * .80), (r * .90, h), (r * .82, h * .72), (0, h * .72)], Z(k, 20, 12, 7), 35).rot('x', 90), .92)
    if k > 1: return m
    b = lambda P: np.array(P) * r * 1.24; f = np.r_[[(-.34, -.36), (.06, -.36)], arco(.205, -90, 78, Z(k, 7, 4), (.10, -.155)), arco(.180, -62, 90, Z(k, 7, 4), (.055, .180)), [(-.34, .36), (-.34, .245), (-.25, .245), (-.25, -.245), (-.34, -.245)]]; b1 = np.r_[[(-.095, .055), (.03, .055)], arco(.0975, -90, 90, 5, (.03, .1525)), [(-.095, .25)]]; b2 = np.r_[[(-.095, -.25), (.06, -.25)], arco(.1025, -90, 90, 5, (.06, -.1475)), [(-.095, -.045)]]
    L = [lastra(b(f), h * .5, 0, [b(b1), b(b2)] if k == 0 else (), retro=False)] + [lastra(b([(x - .042, y0), (x + .042, y0), (x + .042, y1), (x - .042, y1)]), h * .5, 0, retro=False) for x in (-.135, .035) for y0, y1 in ((.33, .48), (-.48, -.33))]
    return unisci([m, ferro(unisci(L).rot('z', -13).tr(0, 0, h * .70), .92).lum(1.25)])
# --- Bitcoin: piumino a salsicciotti, bicolore, collo gonfio e cerniera accesa
PZ = .0512
def _sb(u, a): return a * ((np.sin(np.pi * u) ** 2 + .035) ** .36 - .66)
def d_piumino(p, a=.0125):
    q = ax(p); y = p[:, 1]; c = d_tronco(p) - .0200 - _sb((y - .430) / PZ, a); s = lungo_manica(q); m = np.minimum(dcap(q, B0, B1, .0680, .0760), dcap(q, B1, B2, .0760, .0700)) - _sb((s + .008) / PZ, a); return smin(c, m, .026)
def piumino(k):
    f = lambda p: smax(d_piumino(p), .430 - p[:, 1], .010); m = capo(f, k, (3900, 1250, 430), vx=.0070 if k == 0 else .0092, s=PIENO); m = dipingi(m, lambda p: np.where(ax(p)[:, 0] > .165, lungo_manica(ax(p)) - PZ + .008, .686 - p[:, 1]), lambda q: q.tinta(B_)); m.lucido(.42); L = [pesi(m)]; g = lambda p: d_piumino(p, .004)
    L += [orlo_su(k, lambda p: d_tronco(p) - .0110, .4240, .0125, E_, .95, 1.7), *polsini(k, E_, r=.0625, h=.0165, alto=1.7, om=.95)]
    for y0, r, h, z, a0 in ((.7550, .1130, .0400, .136, 8), (.8030, .1350, .0315, .146, 13)): # collo gonfio a due giri, accostato davanti
        a = giri(Z(k, 30, 17, 10), a0, 360 - a0, False); q_ = np.minimum(a, 2 * math.pi - a); rr = h * (1 + .050 * np.cos(a * 11)) * (.42 + .58 * ss(math.radians(a0 - 3), math.radians(a0 + 34), q_)); q = st(tubo(np.c_[np.sin(a) * r, y0 - .020 * np.cos(a) - .010 * ss(.9, .1, q_), -.004 + np.cos(a) * np.where(np.cos(a) > 0, z - .010, r)], rr, Z(k, 9, 7, 5)), B_, PIENO).lucido(.42); L.append(rigido(q, 'petto'))
    a = giri(Z(k, 26, 15, 9), 10, 350, False); L.append(rigido(st(tubo(np.c_[np.sin(a) * .098, .770 - .018 * np.cos(a), -.004 + np.cos(a) * np.where(np.cos(a) > 0, .108, .098)], .0230, Z(k, 6, 5, 4), schiaccia=1.), E_, PIENO, .8), 'petto')) # fodera scura del collo
    L += [pesi(q, 'b') for q in zip_(k, g, .428, .722, .0115)]
    for s in SI:
        L.append(pesi(neon_su([(s * .062, .548, .2), (s * .108, .505, .2), (s * .118, .466, .2)], g, .0034, .003, k), 'b'))
        if k < 2: q = avvolgi(piatto(np.c_[np.cos(giri(Z(k, 22, 12))), np.sin(giri(Z(k, 22, 12)))] * .0250, .0060, .0016), s, B0, B1, .86, 46, lambda p: d_piumino(p, .0125), .02); L.append(rigido(st(q, B_, PIENO).lucido(.4), 'brS' if s > 0 else 'brD'))
    z = fronte(g, [0.], [.680])[0]; L.append(rigido(unisci([ferro(tubo([(0, .716, z + .006), (0, .694, z + .012)], .0030, 4, False)), moneta_b(k, .0205).tr(0, .674, z + .010)]), 'petto')); return unisci(L)
# --- Solana: bomber di raso che sfuma dal viola al verde, coste a righe, fodera accesa
def d_bomber(p): return smin(d_corpo(p, .0160, pieghe=1.5), d_man(p, .0670, .0760, .0700, 1.5), .036)
def bomber(k):
    ap = lambda y: .006 + .070 * ss(.640, .745, y); f = lambda p: smax(apri(d_bomber(p), p, ap(p[:, 1]), .010), .432 - p[:, 1], .014); m = capo(f, k, (2300, 860, 330), s=PIENO); sfuma(m, lambda p: ss(-.24, .26, (p[:, 0] + .01) * .62 - (p[:, 1] - .585) * 1.25)); m.lucido(.55); m = dipingi(m, lambda p: np.maximum(-((ax(p) - B2) @ D2) - .030, np.linalg.norm(ax(p) - B2, axis=1) - .115), lambda q: st(q, E_, LANA)) if k < 2 else m; m = dipingi(m, lambda p: np.maximum(p[:, 1] - .4470, d_tronco(p) - .045), lambda q: st(q, E_, LANA)) if k < 2 else m
    L = [pesi(m), sotto(k, E_, .002, .085, .42), orlo_su(k, lambda p: d_tronco(p) - .0120, .4270, .0145, E_, 1., 1.8, LANA), *[q.mat(LANA) for q in polsini(k, E_, r=.0590, h=.0160, alto=1.75, om=1.)]]
    if k < 2: # righine accese sulle coste
        for e, y in ((.0262, .4330), (.0262, .4180)): L.append(pesi(lume(anello_su(lambda p: d_tronco(p) - e, y, .0024, Z(k, 34, 20), 4, 1.2), .9, B_ if y > .425 else A_), 'b'))
        for g_, t in ((.004, B_), (-.012, A_)): L += [rigido(lume(anello_asse((B2 - D2 * (.010 + g_)) * V3(s, 1, 1), D2 * V3(s, 1, 1), .0742, .0024, Z(k, 20, 12), 4, 1.2), .9, t), 'avS' if s > 0 else 'avD') for s in SI]
    L.append(collo_alto(k, E_, [(.050, .682, .140), (.074, .726, .118), (.098, .757, .064), (.104, .771, -.016), (.072, .778, -.086), (0, .779, -.106)], [.009, .016, .021, .025, .026, .026], LANA)); y = np.linspace(.436, .738, Z(k, 26, 8, 4))
    for s in SI:
        X = s * (ap(y) + .0005); Z_ = fronte(d_bomber, s * (ap(y) + .010), y) - .0045; L.append(pesi(lume(tubo(np.c_[X + s * .0030, y, Z_ + .0010], .0034, Z(k, 5, 4, 3), False), .85, B_ if s > 0 else A_), 'b'))
        if k == 0: L.append(rigido(ferro(unisci([cubo(.0070, .0058, .0060).tr(X[i] - s * .0025, y[i], Z_[i] - .001) for i in range(len(y))])), 'petto'))
        if k < 2: L.append(pesi(st(stendi(piatto(rett(.064, .017, .004, 1), .0050, .0016), d_bomber, s * .104, .512, -56 * s, .02), E_, PIENO), 'b')); L.append(pesi(neon_su([(s * .086, .540, .2), (s * .104, .512, .2), (s * .122, .484, .2)], lambda p: d_bomber(p) - .0050, .0022, .0004, k), 'b'))
    if k < 2: # tasca sulla manica con la cerniera
        q = avvolgi(piatto(rett(.052, .066, .008, 2), .0052, .0018), 1, B0, B1, .84, 44, d_bomber, .024); L.append(rigido(st(q, E_, PIENO).lucido(.3), 'brS')); q = avvolgi(cubo(.0060, .052, .0082), 1, B0, B1, .84, 44, d_bomber, .024); L.append(rigido(ferro(q), 'brS'))
        L.append(rigido(ferro(tubo([(.003, .640, fronte(d_bomber, [.012], [.640])[0] + .004), (.003, .612, fronte(d_bomber, [.012], [.612])[0] + .010)], [.0030, .0052], 6)), 'petto'))
    return unisci(L)
# --- Ethereum: giacca a facce, spalle a punta, collo alto a cristallo, davanti incrociato
def _facc(poly, h, cen=None, top=.35):
    """placca a piramide tronca con le facce nette"""
    P = np.asarray(poly, 'f8'); c = P.mean(0) if cen is None else np.asarray(cen); Q = c + (P - c) * top; n = len(P); V = np.r_[np.c_[P, 0 * P[:, 0]], np.c_[Q, 0 * P[:, 0] + h]]; i = np.arange(n); j = (i + 1) % n; T_ = np.r_[np.c_[i, j, j + n], np.c_[i, j + n, i + n], np.c_[np.full(n - 2, n), n + i[1:-1], n + i[2:]]]; m = M(V, T_); return m
def d_etere(p): return smin(d_corpo(p, .0165, vita=.006, pieghe=0), d_man(p, .0640, .0715, .0670, 0), .028)
def etere(k):
    f = lambda p: smax(d_etere(p), (.452 - .092 * np.clip(1 - np.abs(p[:, 0]) / .150, 0, 1)) - p[:, 1], .006); m = capo(f, 0 if k < 2 else 1, (1500, 700, 300), (-.42, .33, -.21), s=PIENO); m = st(_facce(m, Z(k, 760, 420, 170)), A_, PIENO).lucido(.62); m = dipingi(m, lambda p: np.maximum(-((ax(p) - B2) @ D2) - .046, np.linalg.norm(ax(p) - B2, axis=1) - .125), lambda q: q.tinta(E_)) if k < 2 else m
    L = [pesi2(m, 'bm', (.44, .34, .30)), girocollo(k, E_, .062, .0130, .757)]
    for s in SI: # spalline a ottaedro, con la punta in fuori
        o = 'brS' if s > 0 else 'brD'; c = V3(s * .172, .716, -.004); V = np.array([(-.070, .034, .054), (-.070, .034, -.054), (-.052, -.022, .070), (-.052, -.022, -.070), (.004, .064, .012), (.004, .064, -.012), (.112, .036, 0), (.040, -.046, .060), (.040, -.046, -.060)]) * V3(s, 1, 1); q = st(gemma_(V + c), B_, PIENO).lucido(.85); q.c = np.clip(q.c * (1 + .25 * q.n[:, 1:2]), 0, 1); L.append(rigido(q, o)); L.append(rigido(lume(tubo(V[[7, 6, 8]] + c + V3(0, -.002, 0), .0036, Z(k, 5, 4, 3), False), 1.), o))
        # ali del collo: due punte alte che incorniciano il viso
        P = np.array([(.016, .690, .150), (.050, .752, .160), (.124, .834, .126), (.174, .868, .026), (.138, .818, -.066), (.106, .752, -.040), (.100, .738, .040), (.060, .708, .114), (.078, .834, -.128), (.062, .752, -.092), (0, .812, -.146), (0, .754, -.106)]) * V3(s, 1, 1); I = [(0, 1, 7), (1, 2, 7), (2, 6, 7), (2, 3, 6), (3, 5, 6), (3, 4, 5), (4, 8, 9), (4, 9, 5), (8, 10, 11), (8, 11, 9)]; q, r = foglio_(P, I); L += [rigido(st(q, B_, PIENO).lucido(.8), 'petto'), rigido(st(r, E_, PIENO, .8), 'petto'), rigido(lume(tubo(P[[0, 1, 2, 3, 4, 8, 10]], .0036, Z(k, 5, 4, 3), False), 1.), 'petto')]
        L.append(pesi2(neon_su(su_z([(s * .070, .560, 0), (s * .112, .520, 0), (s * .104, .474, 0)], d_etere), d_etere, .0030, .002, k), 'b', (.44, .34, .30)))
    # dietro: schienale a punta; davanti: chiusura in diagonale con la spilla di cristallo
    L.append(pesi2(lume(cordone(su_z([(-.060, .706, 0), (-.030, .640, 0), (.030, .540, 0), (.076, .440, 0), (.080, .428, 0)], d_etere), d_etere, .0040, Z(k, 5, 4, 3), .003, Z(k, 6, 3, 1)), 1.), 'b', (.44, .34, .30))); c = V3(-.012, .598, 0); c[2] = fronte(d_etere, [c[0]], [c[1]])[0]; q = unisci([gemma_([(0, .036, .003), (-.0205, -.001, .003), (.0205, -.001, .003), (0, -.0135, .003), (0, -.001, .0165), (0, .036, -.002), (-.0205, -.001, -.002), (.0205, -.001, -.002), (0, -.0135, -.002)]), gemma_([(-.0190, -.0085, .003), (.0190, -.0085, .003), (0, -.0205, .0130), (0, -.0365, .003), (-.0190, -.0085, -.002), (.0190, -.0085, -.002), (0, -.0365, -.002)])]); L.append(rigido(st(q.tr(*(c + V3(0, 0, .006))), B_, PIENO).luce(.45).lucido(.95), 'petto'))
    L.append(pesi2(lume(cordone([(-.150, .452, .1), (-.075, .408, .2), (0, .364, .2), (.075, .408, .2), (.150, .452, .1)], d_etere, .0032, Z(k, 5, 4, 3), .001, Z(k, 5, 3, 1)), .9), 'b', (.44, .34, .30))); return unisci(L)
# --- BNB: chiodo trapuntato a rombi, cerniera storta e borchie d'oro
def d_chiodo(p): return smin(d_corpo(p, .0135, vita=.004, pieghe=.5), d_man(p, .0640, .0715, .0670, .9), .034)
def _borchie(k, f, XY, r=.0075): return [ferro(stendi(M(np.array([(r, 0, 0), (0, r, 0), (-r, 0, 0), (0, -r, 0), (0, 0, r * .85)]), np.array([(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)])), f, x, y, 0, 0), .92) for x, y in XY] if k < 2 else []
def chiodo(k):
    f = lambda p: smax(d_chiodo(p), .446 - p[:, 1], .012); m = capo(f, k, (2200, 820, 320), s=PIENO); m.lucido(.55); m = dipingi(m, lambda p: np.maximum(-((ax(p) - B2) @ D2) - .040, np.linalg.norm(ax(p) - B2, axis=1) - .115), lambda q: q.tinta(E_)) if k < 2 else m; m = dipingi(m, lambda p: np.where(p[:, 2] > .02, np.maximum(p[:, 1] - 2, -(p[:, 0] - (.052 - .36 * (p[:, 1] - .45)) + .034) * np.sign(.034 + .0 * p[:, 0])), 1.), lambda q: q) if False else m; L = [pesi(m), girocollo(k, E_, .062, .0120, .757)]
    zx = lambda y: .066 - .44 * (y - .455); y = np.linspace(.462, .690, Z(k, 26, 9, 4)); P = np.c_[zx(y), y, fronte(d_chiodo, zx(y), y)]; L.append(pesi(st(striscia(P, d_chiodo, .0220, .0040, .0008, Z(k, 2, 1, 1)), E_, PIENO, .8), 'b')); L.append(pesi(ferro(striscia(P, d_chiodo, .0050 if k == 0 else .0110, .0058, .0024, Z(k, 2, 1, 1)), .9), 'b')) # cerniera in diagonale
    if k == 0: Y = np.arange(.468, .688, .0098); L.append(rigido(ferro(unisci([stendi(cubo(.0098, .0052, .0078), d_chiodo, zx(b) + (1 if i % 2 else -1) * .0046, b, 24, 0) for i, b in enumerate(Y)]), .95), 'petto'))
    for s in SI: # risvolti larghi, con le punte borchiate
        A = [(-.004, -.004), (.026, .092), (.040, .150), (.088, .142), (.108, .098), (.086, .086), (.100, .062), (.050, .004)] if s > 0 else [(-.004, .010), (.020, .092), (.040, .150), (.088, .142), (.108, .098), (.086, .086), (.104, .060), (.064, .010)]; A = np.array(A); C = np.c_[A[:, 0] * s + (-.030 if s < 0 else -.010), A[:, 1]]; C = C[::-1] if s > 0 else C; L.append(rigido(st(stendi(piatto(C, .0078, .0026), d_chiodo, 0, .586, 0, .020), E_, PIENO).lucido(.6), 'petto')); L += [rigido(q, 'petto') for q in _borchie(k, lambda p: d_chiodo(p) - .0078, [(s * .068 + (-.030 if s < 0 else -.010), .586 + .114), (s * .086 + (-.030 if s < 0 else -.010), .586 + .112), (s * .080 + (-.030 if s < 0 else -.010), .586 + .064)])]
        q = lega(st(piatto(rett(.112, .038, .010, 2), .0085, .0026).rot('x', -90).rot('z', -s * 14).tr(s * .118, .7760, -.004), E_, PIENO).lucido(.6), {('petto'): .7, ('brS' if s > 0 else 'brD'): .3}); L.append(q) # controspalline
        if k < 2: L.append(rigido(ferro(M(np.array([(.0085, 0, 0), (0, .0085, 0), (-.0085, 0, 0), (0, -.0085, 0), (0, 0, .0080)]), np.array([(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)])).rot('x', -90).rot('z', -s * 14).tr(s * .086, .7920, -.004), .95), 'petto')); L.append(pesi(ferro(striscia([(s * .060, .566 if s > 0 else .556, .2), (s * .104, .548, .2), (s * .134, .540, .15)], d_chiodo, .0070, .0050, .002, 3), .9) if s < 0 else ferro(striscia([(s * .090, .532, .2), (s * .112, .500, .2), (s * .128, .474, .15)], d_chiodo, .0070, .0050, .002, 3), .9), 'b'))
        o = 'avS' if s > 0 else 'avD'; q = avvolgi(cubo(.0070, .070, .0050), s, B1, B2, .72, -58, d_chiodo, .024); L.append(rigido(ferro(q), o)) if k < 2 else None
    L.append(collo_alto(k, E_, [(.036, .716, .134), (.066, .744, .112), (.094, .768, .056), (.098, .780, -.020), (.068, .784, -.084), (0, .784, -.102)], [.009, .015, .020, .024, .025, .025], PIENO)); b = lambda p: d_tronco(p) - .0165; L.append(pesi(st(anello_su(b, .456, .0125, Z(k, 30, 18, 10), Z(k, 6, 5, 4), 1.9), E_, PIENO).lucido(.6), 'b')) # cintura con la fibbia a rombo
    z = fronte(b, [.030], [.456])[0] + .010; R_ = lambda r: np.array([(r, 0), (0, r), (-r, 0), (0, -r)]); L.append(rigido(unisci([ferro(lastra(R_(.037), .0095, .0024, [R_(.0225)[::-1]] if k == 0 else ()).tr(.030, .456, z), .95), ferro(lastra(R_(.0125), .0095, .0022).tr(.030, .456, z), .95)]), 'busto')); L += [pesi(q, 'b') for q in _borchie(k, lambda p: b(p) - .0110, [(x, .456) for x in (-.110, -.084, -.058, -.032, .086, .112)], .0065)]
    return unisci([q for q in L if q is not None])
# --- Argus: cappotto lungo aperto, collo alto, profili accesi e le due fibule d'oro
LA = (.44, .16, .62)
def _capp_ap(y): return .014 + .30 * np.maximum(.500 - y, 0) ** 1.25 + .105 * ss(.600, .745, y)
def d_argo(p): return smin(smin(d_corpo(p, .0165, vita=.007, pieghe=.6), d_gonna(p, .535, .150, .165, .268, .84, .0095, 7), .045), smin(dcap(ax(p), B0, B1, .0670, .0740), dcap(ax(p), B1, B2 + D2 * .004, .0740, .0880), .012), .036)
def argo(k):
    f = lambda p: smax(smax(d_argo(p), -np.maximum(np.abs(p[:, 0]) - _capp_ap(p[:, 1]), .02 - p[:, 2]), .008), .150 - p[:, 1], .012); m = capo(f, k, (3000, 1150, 400), (-.44, .12, -.27), (.44, .79, .26), .0098, s=PIENO); m.lucido(.18); m = tinto(m, E_, .020); L = [pesi2(m, 'bm', LA), sotto(k, E_, .0035, .100, .400)]
    # fodera: la stessa campana, un po' piu' stretta, vista dall'apertura
    g = lambda p: smax(smax(np.abs(d_gonna(p, .535, .150, .165, .268, .84, .0095, 7) + .020) - .005, -np.maximum(np.abs(p[:, 0]) - _capp_ap(p[:, 1]) - .004, .02 - p[:, 2]), .004), np.maximum(.156 - p[:, 1], p[:, 1] - .46), .006); q = st(rid(scol(g, (-.30, .13, -.27), (.30, .48, .26), .0125), Z(k, 700, 300, 110)), B_, PIENO, .8); L.append(pesi2(tieni(q, lambda p: .0 * p[:, 0] - 1.), 'b', LA))
    n = Z(k, 30, 14, 7); y = np.linspace(.160, .742, n) # bordi accesi dal collo all'orlo e tutto attorno al fondo
    for s in SI: X = s * (_capp_ap(y) + .0015); L.append(pesi2(lume(tubo(np.c_[X, y, fronte(d_argo, X + s * .007, y) - .001], .0042, Z(k, 5, 4, 3), False), 1.), 'b', LA))
    a = giri(Z(k, 54, 30, 16), 0, 360, False); a = a[np.abs(np.where(a > math.pi, a - 2 * math.pi, a)) > math.atan2(_capp_ap(.156), .200)]; t = (.535 - .160) / (.535 - .150); R_ = .165 + .103 * t ** .9 + .0095 * np.cos(a * 7) * t; L.append(pesi2(lume(tubo(np.c_[np.sin(a) * R_, np.full(len(a), .160), -.008 + np.cos(a) * R_ * .84], .0040, Z(k, 5, 4, 3), False), .9), 'b', LA))
    for s in SI: L.append(rigido(lume(anello_asse((B2 - D2 * .016) * V3(s, 1, 1), D2 * V3(s, 1, 1), .0880, .0036, Z(k, 20, 12, 7), 4), .9), 'avS' if s > 0 else 'avD'))
    # collo alto svasato, aperto davanti
    def c(p): u = np.clip((p[:, 1] - .735) / .125, 0, 1); z = (p[:, 2] + .010) / (1.0 + .10 * u); r = np.hypot(p[:, 0], z); an = np.abs(np.arctan2(p[:, 0], z)); return smax(smax(np.abs(r - .104 - .074 * u ** 1.15) - .0085, p[:, 1] - .872 + .030 * np.cos(an) - .012 * ss(1.0, .55, an), .008), np.maximum(.715 - p[:, 1], (.44 + .22 * u - an) * r), .006)
    q = st(rid(scol(c, (-.24, .70, -.24), (.24, .92, .23), .0085), Z(k, 800, 330, 120)), A_, PIENO).lucido(.18); q = dipingi(q, lambda p: np.hypot(p[:, 0], (p[:, 2] + .010) / (1.0 + .10 * np.clip((p[:, 1] - .735) / .125, 0, 1))) - .104 - .074 * np.clip((p[:, 1] - .735) / .125, 0, 1) ** 1.15, lambda q: st(q, B_, PIENO, .85)) if k < 2 else q; L.append(rigido(q, 'petto'))
    a = giri(Z(k, 36, 20, 11), math.degrees(.47), 360 - math.degrees(.47), False); an = np.minimum(a, 2 * math.pi - a); yb = .872 - .030 * np.cos(an) + .012 * ss(1.0, .55, an); u = np.clip((yb - .735) / .125, 0, 1); r = .104 + .074 * u ** 1.15; L.append(rigido(lume(tubo(np.c_[np.sin(a) * r, yb, -.010 + np.cos(a) * r * (1 + .10 * u)], .0044, Z(k, 5, 4, 3), False), 1.), 'petto'))
    b = lambda p: smin(d_corpo(p, .0175, vita=.007, pieghe=0), d_gonna(p, .535, .150, .165, .268, .84, .0095, 7), .045); L.append(pesi(st(anello_su(b, .486, .0100, Z(k, 30, 18, 10), Z(k, 6, 5, 4), 2.0), E_, PIENO).lucido(.5), 'b')); z = fronte(b, [0.], [.486])[0] + .006 # cintura con l'occhio
    C = ovale(.040, .026, (0, 0), 1.45, Z(k, 26, 16, 10)); L.append(rigido(unisci([ferro(lastra(C, .0090, .0026).tr(0, .486, z), .95), st(tornio([(.0165, 0), (.0150, .0050), (0, .0090)], Z(k, 16, 10, 7), 60).rot('x', 90).tr(0, .486, z + .0088), B_, PIENO).luce(.75).lucido(.95), st(sfera(.0075, Z(k, 8, 6, 4), an=Z(k, 6, 5, 4)).sc(1, 1, .4).tr(0, .486, z + .0175), E_, PIENO, .3)]), 'busto'))
    for s in SI: # fibule rotonde con l'alloro e la catenella fra le due
        x = s * .098; c0 = V3(x, .706, 0); c0[2] = fronte(d_argo, [x], [.706])[0] + .001; nn = gradn(d_argo, c0[None], .008)[0]; q = [ferro(tornio([(.0275, 0), (.0290, .003), (.0275, .0075), (.0225, .0060), (.0205, .0085), (0, .0110)], Z(k, 22, 13, 8), 35).rot('x', 90), .95)]
        if k < 2: q.append(st(sfera(.0085, 8, an=6).sc(1, 1, .7).tr(0, 0, .0110), B_, PIENO).luce(.6).lucido(.9))
        if k == 0: q.append(ferro(unisci([sfera(.0030, 5, an=4).tr(.0250 * math.cos(w), .0250 * math.sin(w), .0070) for w in np.linspace(0, 2 * math.pi, 14, False)]), .95))
        L.append(rigido(posa(unisci(q), c0, nn), 'petto'))
    Q = curva([(-.098, .694, .30), (-.060, .650, .30), (0, .632, .30), (.060, .650, .30), (.098, .694, .30)], Z(k, 8, 4, 2)); Q[:, 2] = fronte(lambda p: d_argo(p) - .004, Q[:, 0], Q[:, 1]); L.append(rigido(ferro(tubo(Q, .0044, Z(k, 5, 4, 3), False), .9) if k else ferro(unisci([tubo(Q[i] + np.outer(np.cos(giri(8)) * .0082, norm(Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)])) + np.outer(np.sin(giri(8)) * .0050, V3(0, .2, 1) if i % 2 else V3(0, 1, 0)), .0022, 4, False, True) for i in range(1, len(Q) - 1)]), .95), 'petto')); return unisci(L)
# --- Arc: guscio tecnico a mezza cerniera con gli archi che sorgono dal petto
def d_arco(p): return smin(d_corpo(p, .0165, svaso=.004, pieghe=.8), d_man(p, .0670, .0755, .0700, 1.), .036)
def arco_(k):
    f = lambda p: smax(d_arco(p), .404 - p[:, 1], .012); m = capo(f, k, (2400, 900, 330), (-.42, .37, -.20), s=PIENO); m.lucido(.30); m = dipingi(m, lambda p: np.maximum(-((ax(p) - B2) @ D2) - .042, np.linalg.norm(ax(p) - B2, axis=1) - .125), lambda q: q.tinta(E_)); L = [pesi(m), *polsini(k, E_, r=.0610, h=.0100, alto=2.2, om=.95), orlo_su(k, lambda p: d_tronco(p) - .0135, .4060, .0085, E_, 1., 1.6)]; y0 = .476
    for r, w, t, om in ((.158, .0300, B_, 1.), (.108, .0240, B_, .82), (.066, .0180, B_, .66)): # gli archi, dal piu' grande al piu' piccolo
        a = np.radians(np.linspace(-2, 182, Z(k, 30, 15, 8))); P = np.c_[np.cos(a) * r, y0 + np.sin(a) * r * 1.02, 0 * a]; P[:, 2] = fronte(d_arco, P[:, 0], P[:, 1], .5, 0); L.append(pesi(st(fettuccia(P + [0, 0, .0005], np.c_[P[:, 0] * 2.2, 0 * a + .05, 0 * a + .30], w, .0042), t, PIENO, om).lucido(.3), 'b'))
    a = np.radians(np.linspace(0, 180, Z(k, 28, 14, 7))); P = np.c_[np.cos(a) * .1345, y0 + np.sin(a) * .1345 * 1.02, 0 * a]; P[:, 2] = fronte(d_arco, P[:, 0], P[:, 1], .5, 0) + .002; L.append(pesi(lume(tubo(P, .0036, Z(k, 5, 4, 3), False), 1.), 'b'))
    L += [pesi(q, 'b') for q in zip_(k, d_arco, .594, .722, .0105, n=8)]; t = lambda w, h, dy, s_, su_, om, tt=E_: L.append(pesi(st(stendi(piatto(rett(w, h, .010, 2), s_, .0030), lambda p: d_arco(p) - su_, 0, .468 + dy, 0, .022), tt, PIENO, om).lucido(.3), 'b')); t(.208, .086, .0, .0130, 0, 1.)
    if k < 2: t(.214, .030, .036, .0060, .0120, 1.18); [L.append(rigido(q, 'busto')) for q in bottoni(k, lambda p: d_arco(p) - .0175, [(x, .5035) for x in (-.080, .080)], .0082, .0052)]
    if k < 2:
        for s in SI: # cordino con il fermo al fondo, linguetta ai polsi
            z = fronte(d_arco, [s * .125], [.408])[0]; L.append(pesi(st(tubo(curva([(s * .120, .410, z + .004), (s * .127, .386, z + .012), (s * .134, .372, z + .010), (s * .140, .392, z + .003)], 3), .0030, 4, False), B_, STOFFA), 'b')); L.append(pesi(st(tubo([(s * .1235, .398, z + .010), (s * .1275, .382, z + .013)], .0074, 6), E_, PIENO, 1.3).lucido(.5), 'b')); q = avvolgi(piatto(rett(.040, .018, .004, 1), .0060, .0016), s, B1, B2, .74, 30, d_arco, .02); L.append(rigido(st(q, B_, PIENO), 'avS' if s > 0 else 'avD'))
    L.append(girocollo(k, E_, .064, .0150, .758, 1.)); return unisci(L)
for n, f, e in ((17, piumino, dict(largo=1.12, cuore=1, sotto=sotto_a(y1=.418))), (18, bomber, dict(largo=1.07, cuore=1)), (19, etere, dict(largo=1.06, cuore=1, sotto=sotto_a(y1=.400))), (20, chiodo, dict(largo=1.05, cuore=1)), (21, argo, dict(largo=1.16, cuore=1, sotto=sotto_a(.535, .150, .165, .268, .84))), (22, arco_, dict(largo=1.07, sotto=sotto_a(y1=.396)))): pz(f'top{n}', f, 'abito', **{'sotto': SO, **e})
pz('top22c', lambda k: cappuccio_giu(k, [(.012, .728, .134), (.044, .744, .138), (.086, .766, .126), (.126, .788, .080), (.146, .802, .006), (.112, .808, -.088), (.050, .806, -.134), (0, .804, -.144)], [.008, .018, .027, .034, .040, .045, .047, .047], A_, B_).mat(PIENO).lucido(.3), 'abito')
# ---- accessori: quelli che si vedono addosso alla gente dei launchpad, rifatti a modo nostro ------------------------------------------------
from accessori import bretelle, petto as _petto
def serratura(h, n=16): r = h * .30; a = np.radians(np.linspace(-56, 236, n)); return np.r_[[(h * .27, -h * .5)], np.c_[np.cos(a) * r, h * .20 + np.sin(a) * r], [(-h * .27, -h * .5)]] # contorno antiorario
def d_capo_(su): return lambda p: np.minimum(d_viso(p) - su, d_hat(p, su)) # viso e capelli insieme: per le fasce che girano dietro
def corna(k):
    """due cornetti lucidi piantati nei capelli, con la punta che schiarisce"""
    L = []
    for s in SI:
        b = cima(s * .128, .062, -.006); Q = curva([b, b + V3(s * .040, .060, .006), b + V3(s * .064, .128, .012), b + V3(s * .040, .208, .030)], Z(k, 7, 4, 2)); t = np.linspace(0, 1, len(Q)); r = .0450 * (1 - t) ** .72 + .0020; r = r * (1 + (.045 * np.sin(t * 46) * (t < .55) if k == 0 else 0)); m = tubo(Q, r, Z(k, 14, 9, 6)); L.append(sfuma(st(m, A_, PIENO), lambda p, y=b[1]: ss(.070, .185, p[:, 1] - y)).luce(.10).lucido(.86)); d = norm(Q[2] - Q[0])
        if k < 2: L.append(st(anello_asse(b + d * .046, d, .0440, .0075, Z(k, 18, 11), Z(k, 6, 5), 1.5), F_, METALLO).lucido(.9))
    return capo_(L)
def aureola(k):
    a = giri(Z(k, 52, 30, 16)); F = lambda m: m.rot('x', -10).rot('z', 7).tr(.004, 1.520, -.050); L = [lume(F(tubo(np.c_[np.sin(a) * .160, 0 * a, np.cos(a) * .160], .0135, Z(k, 8, 6, 4), False, True)), 1., A_)]
    if k < 2: L += [lume(F(tubo(np.c_[np.sin(a) * .190, 0 * a + .003, np.cos(a) * .190], .0032, 4, False, True)), .8, B_)] + [lume(F(cristallo(.030, .0085, 4).tr(math.sin(w) * .190, -.012, math.cos(w) * .190)), .9, B_) for w in giri(Z(k, 6, 3))]
    return capo_(L)
def cuffie_orecchie(k):
    """cuffie grandi con due orecchie a punta sull'archetto, il filo di luce e la serratura sui padiglioni"""
    a = giri(Z(k, 26, 16, 10), -84, 84, False); g = lambda p: d_hat(p, .018); P = su_f(g, (0, 1.02, -.030), np.c_[np.sin(a), np.cos(a), 0 * a]); L = [st(tubo(P, .0165, Z(k, 8, 6, 4), schiaccia=2.), A_, PIENO).lucido(.5)]
    if k < 2: b = giri(Z(k, 14, 9), -20, 20, False); L.append(st(tubo(su_f(lambda p: d_hat(p, .008), (0, 1.02, -.030), np.c_[np.sin(b), np.cos(b), 0 * b]), .0200, Z(k, 7, 5), schiaccia=1.8), B_, STOFFA))
    for s in SI:
        c = V3(s * .276, .972, -.026); F = lambda m: m.rot('z', -s * 90).tr(*c); q = Z(k, 24, 14, 8); L += [st(F(tornio([(.048, -.032), (.080, -.034), (.092, -.014), (.088, .006), (.056, .012)], q, 60)), B_, STOFFA), st(F(tornio([(.080, -.004), (.084, .022), (.074, .040), (.058, .044), (.056, .039), (0, .039)], q, 40)), A_, PIENO).lucido(.55), ferro(tubo([P[0 if s < 0 else -1], c + V3(s * .032, .074, 0), c + V3(s * .038, .034, 0)], .0105, Z(k, 6, 5, 4)))]
        u = giri(Z(k, 24, 13, 8)); L.append(lume(tubo(np.c_[np.full(len(u), c[0] + s * .0430), c[1] + np.cos(u) * .0650, c[2] + np.sin(u) * .0650], .0058, Z(k, 5, 4, 3), False, True), 1.))
        if k < 2: L.append(lume(piatto(serratura(.058, Z(k, 16, 9)), .0050, .0012).rot('y', s * 90).tr(c[0] + s * .0385, c[1], c[2]), .95))
        w = math.radians(33); o = su_f(g, (0, 1.02, -.030), [(s * math.sin(w), math.cos(w), 0)])[0]; T_ = raccorda([(.066, -.010), (.066, .012), (.012, .124), (-.012, .124), (-.066, .012), (-.066, -.010)], .020, Z(k, 4, 2, 1)); G_ = lambda m: m.rot('z', -s * 33).tr(*(o + V3(s * .001, .002, 0))) # le orecchie
        L.append(st(G_(lastra(T_, .034, .0090, seg=Z(k, 2, 1, 1), liscio=50).tr(0, 0, -.017)), A_, PIENO).lucido(.5)); I_ = raccorda([(.040, .012), (.040, .022), (.007, .092), (-.007, .092), (-.040, .022), (-.040, .012)], .010, Z(k, 3, 2, 1)); L.append(st(G_(piatto(I_, .0035).tr(0, 0, .0165)), E_, PIENO).luce(.35))
        if k < 2: L.append(lume(G_(tubo(np.c_[I_, np.full(len(I_), .0195)], .0034, 4, False, True)), 1.)); L.append(st(G_(piatto(I_, .0030).rot('y', 180).tr(0, 0, -.0168)), B_, PIENO))
    return capo_(L)
mesh_hat(16, corna, ciuffi=1); mesh_hat(17, aureola, ciuffi=1); mesh_hat(18, cuffie_orecchie, ciuffi=1)
# --- viso
def maschera_neve(k):
    """maschera da sci: lente grande a specchio, montatura morbida, elastico attorno alla testa"""
    g = lambda p: d_viso(p) - .036; pr = _giro_viso(g); n = Z(k, 50, 30, 16); C = ovale(.86, .084, (0, OY), 3.4, n); C[:, 1] += np.where(C[:, 1] < OY, .036 * np.exp(-(C[:, 0] / .19) ** 2), 0); m = st(toppa(C, g, Z(k, 6, 4, 2), pr, c=(0, OY + .012)), A_, PIENO).lucido(.97); sfuma(m, lambda p: ss(-.075, .075, p[:, 1] - OY + .10 * p[:, 0])); m.luce(.16); L = [m, st(tubo(pr(C), .0165, Z(k, 8, 6, 4), False, True, schiaccia=1.2), E_, PIENO).lucido(.55), st(tubo(_giro_viso(lambda p: d_viso(p) - .014)(C * [1.02, 1]), .0190, Z(k, 7, 5, 4), False, True), E_, STOFFA, .72)]
    if k < 2: # riflessi sulla lente
        for x0, w in ((-.50, .030), (-.40, .014)): y = np.linspace(OY - .048, OY + .052, 6); L.append(lume(tubo(_giro_viso(lambda p: d_viso(p) - .0365)(np.c_[x0 + (y - OY) * 1.6, y]), w * np.array([.12, .16, .18, .18, .16, .12]), 4, schiaccia=.35), .55, B_))
    t = giri(Z(k, 22, 13, 8), 50, 310, False); f = d_capo_(.010); Q = su_f(f, (0, OY + .004, -.03), np.c_[np.sin(t), 0 * t, np.cos(t)]); L.append(st(fettuccia(Q, norm((Q - V3(0, 0, -.03)) * [1, 0, 1]), .046, .0070), E_, STOFFA, .85)); L += [st(q, B_, PIENO).luce(.5) for q in ([fettuccia(Q * [1, 1, 1] + norm((Q - V3(0, 0, -.03)) * [1, 0, 1]) * .0042, norm((Q - V3(0, 0, -.03)) * [1, 0, 1]), .0085, .0040)] if k < 2 else [])]
    return capo_(L)
def laser(k):
    """occhi laser: un nucleo bianco, l'alone e i raggi a stella"""
    L = []
    for s in SI:
        c = sul_viso(s * OX, OY, .032)[0]; L.append(lume(sfera(.0260, Z(k, 11, 8, 5), an=Z(k, 8, 6, 4)).sc(1, 1, .5).tr(*c), 1., A_)); L.append(lume(sfera(.0145, Z(k, 9, 6, 4), an=Z(k, 6, 5, 4)).sc(1, 1, .7).tr(*(c + V3(0, 0, .010))), 1., B_))
        for g_, l, r in ((0, .158, .0110), (90, .092, .0082), (42, .056, .0050), (138, .056, .0050))[:Z(k, 4, 4, 2)]:
            t = np.linspace(-1, 1, Z(k, 15, 9, 5)); w = math.radians(g_); X, Y = c[0] + math.cos(w) * l * t, OY + math.sin(w) * l * t; Q = np.c_[X, Y, np.maximum(sul_viso(np.clip(X, -.235, .235), Y, .034)[:, 2], c[2] - .55 * np.abs(X - c[0]))]; L.append(lume(tubo(Q, r * (1 - np.abs(t)) ** 1.5 + .0004, Z(k, 6, 4, 3), False), 1., A_))
    return capo_(L)
def bandana_viso(k):
    """fazzoletto a triangolo sul naso, annodato dietro"""
    g = lambda p: d_viso(p) - .013; A = 1.30
    def f(u, v):
        a = (np.asarray(u) * 2 - 1) * A; v = np.maximum(np.asarray(v, 'f8'), 0); q = np.abs(a) / A; yt = .930 + .012 * np.exp(-(a / .20) ** 2) + .012 * q; yb = .742 + .160 * q ** 1.15; y = yt + (yb - yt) * v; P = su_f(g, np.c_[0 * a, np.maximum(y, .842), 0 * a - .05], np.c_[np.sin(a), 0 * a, np.cos(a)]); r = 1 - .13 * ss(.850, .735, y) + (.016 * np.sin(a * 11) * v ** 1.5 + .010 * np.sin(a * 23 + 1) * v) * (1 - q); return np.c_[P[:, 0] * r, y, (P[:, 2] + .05) * r - .05]
    m = griglia(f, Z(k, 34, 20, 11), Z(k, 10, 6, 3)).orienta(); o = m.p * [1, 0, 1] + [0, 0, .05]; e = np.cross(m.p[m.t[:, 1]] - m.p[m.t[:, 0]], m.p[m.t[:, 2]] - m.p[m.t[:, 0]])
    if np.sum(e * o[m.t[:, 0]]) < 0: m.t = m.t[:, ::-1]
    if np.sum(m.n * o) < 0: m.n = -m.n
    st(m, A_, STOFFA); d = m.copia(); d.p = d.p - d.n * .0070; d.n = -d.n; d.t = d.t[:, ::-1]; d.lum(.70); u = np.linspace(0, 1, Z(k, 34, 20, 11)); L = [m, d, st(tubo(f(u, 0 * u + 1.), .0062, Z(k, 6, 4, 3), False), B_, STOFFA), st(tubo(f(u, 0 * u), .0068, Z(k, 6, 4, 3), False), A_, STOFFA, 1.05)]
    if k < 2: Q = f(np.linspace(.08, .92, 34), np.full(34, .84)); L.append(st(tubo(Q + norm((Q + [0, 0, .05]) * [1, 0, 1]) * .0030, .0042, 5, False), B_, STOFFA))
    h = d_capo_(.006); t = giri(Z(k, 16, 10, 6), math.degrees(A) - 2, 362 - math.degrees(A), False); L.append(st(tubo(su_f(h, (0, .925, -.04), np.c_[np.sin(t), .02 * np.cos(t), np.cos(t)]), .0140, Z(k, 6, 5, 4), schiaccia=2.), A_, STOFFA, .95)); b = su_f(h, (0, .925, -.04), [(0, 0, -1.)])[0]; L.append(st(palla(b + [0, 0, -.010], .026, Z(k, 9, 7, 5)), A_, STOFFA)); L += [st(tubo(curva([b + [0, 0, -.010], b + [s * .030, -.026, -.020], b + [s * .042, -.066, -.012]], Z(k, 4, 2, 1)), np.interp(np.linspace(0, 1, 2 * Z(k, 4, 2, 1) + 1), [0, .5, 1], [.010, .024, .012]), Z(k, 7, 5, 4), schiaccia=.35), A_, STOFFA, .94) for s in SI]; return capo_(L)
def occhialini(k):
    """tondi piccoli e scuri, bassi sul naso"""
    g = lambda p: d_viso(p) - .030; L = []; cy, x0 = .914, .068
    for s in SI: C = ovale(.0500, .0480, (0, 0), 2., Z(k, 30, 18, 11)) + [s * x0, cy]; L += [st(toppa(C, g, Z(k, 4, 3, 2)), B_, PIENO).lucido(.96), st(tubo(VV.fronte(C, g), .0060, Z(k, 7, 5, 4), False, True), A_, METALLO).lucido(.92), st(tubo(su_f(lambda p: d_viso(p) - .016, np.c_[np.zeros(Z(k, 9, 6, 4)), np.linspace(cy + .012, .985, Z(k, 9, 6, 4)), np.full(Z(k, 9, 6, 4), -.02)], (lambda a: np.c_[s * np.sin(a), 0 * a, np.cos(a)])(giri(Z(k, 9, 6, 4), 25, 104, False))), .0050, Z(k, 5, 4, 3)), A_, METALLO).lucido(.85)]
    x = np.linspace(-.024, .024, 5); L.append(st(tubo(sul_viso(x, cy + .016 + .006 * np.cos(x * 60), .034), .0052, Z(k, 6, 4, 4)), A_, METALLO).lucido(.9)); return capo_(L)
for i, f in ((8, maschera_neve), (9, laser), (10, bandana_viso), (11, occhialini)): pz(f'eye{i}', f, None, .10)
# --- collo
def maglie(k, giu=.098, r=.0215):
    x = np.linspace(-1, 1, 61); X = .104 * np.sin(x * 1.32) / math.sin(1.32); Y = .748 - giu * (1 - np.abs(x) ** 1.8); P = np.c_[X, Y, fronte(FT, np.clip(X, -.098, .098), np.minimum(Y, .735)) + .006]; P[:, 2] = np.convolve(np.pad(P[:, 2], 4, 'edge'), np.ones(9) / 9, 'valid') + .004
    if k: return st(tubo(P[::Z(k, 1, 4, 10)], r * .50, Z(k, 6, 4, 3), False), A_, METALLO).lucido(.9)
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = int(l[-1] / (r * 1.50)); t = np.linspace(0, l[-1], n); Q = np.stack([np.interp(t, l, P[:, i]) for i in range(3)], 1); T_ = norm(np.gradient(Q, axis=0)); N = norm(gradn(FT, Q, .006) * [.6, .35, 1]); a = giri(12); O = []
    for i in range(n): u = T_[i]; v = norm(np.cross(N[i], u)); w = np.cross(u, v); v = norm(v * .82 + w * .57) if i % 2 else norm(v * .82 - w * .57); O.append(tubo(Q[i] + np.outer(np.cos(a) * r * 1.16, u) + np.outer(np.sin(a) * r * .80, v), r * .30, 5, False, True))
    return st(unisci(O), A_, METALLO).luce(.13).lucido(.94)
def catena_grossa(k):
    """maglie d'oro spesse e un medaglione con la serratura"""
    c = V3(0, .590, 0); c[2] = fronte(FT, [0.], [c[1]])[0] + .006; n = gradn(FT, c[None], .006)[0]; F = lambda m: posa(m, c, n); q = Z(k, 30, 18, 10); L = [maglie(k), st(F(tornio([(.047, 0), (.0520, .004), (.0520, .011), (.047, .015), (.042, .0110), (0, .0110)], q, 30).rot('x', 90)), A_, METALLO).luce(.13).lucido(.94), st(F(piatto(serratura(.056, Z(k, 16, 10, 6)), .0050, .0014).tr(0, -.002, .0105)), B_, PIENO).lucido(.8)]
    if k == 0: L += [st(F(sfera(.0036, 5, an=4).tr(.0470 * math.cos(w), .0470 * math.sin(w), .0140)), A_, METALLO, 1.05).lucido(.9) for w in giri(18)]
    if k < 2: L.append(st(posa(torcia(np.c_[np.cos(giri(12)) * .0125, np.sin(giri(12)) * .0125, 0 * giri(12)], .0044, 5).rot('y', 90), c + V3(0, .058, .005), n), A_, METALLO).lucido(.92))
    return _petto(L)
def lucchetto(k):
    c = V3(0, .586, 0); c[2] = fronte(FT, [0.], [c[1]])[0] + .003; n = gradn(FT, c[None], .006)[0]; F = lambda m: posa(m, c, n); R_ = rett(.092, .076, .018, Z(k, 4, 2, 1)); a = np.linspace(0, math.pi, Z(k, 14, 8, 5)); L = [_catena(k, .072, .0100), st(F(lastra(R_, .028, .0070, seg=Z(k, 2, 1, 1), liscio=50)), A_, METALLO).luce(.13).lucido(.92), st(F(tubo(np.r_[[(.027, .026, .014)], np.c_[np.cos(a) * .027, .046 + np.sin(a) * .030, 0 * a + .014], [(-.027, .026, .014)]], .0082, Z(k, 8, 6, 4), False)), F_, METALLO).lucido(.95), lume(F(piatto(serratura(.046, Z(k, 16, 10, 6)), .0036, .0010).tr(0, -.001, .0278)), 1.)]
    if k < 2: L.append(lume(F(tubo(np.c_[rett(.076, .060, .013, Z(k, 4, 2)), np.full(4 * (Z(k, 4, 2) + 1), .0285)], .0019, 4, False, True)), 1.) if len(rett(.076, .060, .013, Z(k, 4, 2))) == 4 * (Z(k, 4, 2) + 1) else None)
    return _petto(L)
pz('nec9', catena_grossa, None, .10); pz('nec10', lucchetto, None, .10)
# --- mani, piedi, schiena
def diamanti(k):
    """mani di diamante: il guanto diventa pietra tagliata"""
    L = []
    for m, n in ((mani(k), Z(k, 300, 170, 80)), (aperte(k), Z(k, 260, 150, 60))): m = _gonfia(st(m, A_, PIENO), .0068); m = m.semplifica(min(1., n / len(m.t)), .5, .02).liscia(1.); st(m, A_, PIENO); q = np.abs(m.n[:, 1] * .55 + m.n[:, 0] * .30 + m.n[:, 2] * .45); m.c = np.clip(m.c * (.82 + .55 * q)[:, None], 0, 1); L.append(m.luce(.16).lucido(.95))
    return unisci(L + polsini(k, B_, r=.0505, h=.0130, alto=1.7, giu=-.004, om=1.) + [q.mat(PIENO) for q in []])
def guanti_neon(k):
    L = [_gonfia(st(mani(k), A_, PIENO), .0034), _gonfia(st(aperte(k), A_, PIENO), .0034)]; [q.lucido(.35) for q in L]; L += polsini(k, B_, r=.0490, h=.0130, alto=1.9, giu=-.004, om=1.)
    for s in SI:
        Zx = V3(s, 1, 1); o = 'avS' if s > 0 else 'avD'
        for g_ in Z(k, (.002, -.014), (-.006,), (-.006,)): L.append(rigido(lume(anello_asse((B2 + D2 * g_) * Zx, D2 * Zx, .0545, .0038, Z(k, 20, 12, 8), 4, 1.), 1.), o))
    if k < 2: # nocche accese
        for s in SI: L += [rigido(lume(q if s > 0 else _sx(q), 1.), 'co4' if s > 0 else 'co3') for q in [sfera(.0088, Z(k, 7, 5), an=Z(k, 5, 4)).tr(*(B2 + D2 * .060 + P0.PA2 * -.0405 + P0.LA2 * z)) for z in (-.030, -.010, .010, .030)]]
    return unisci(L)
pz('glo5', diamanti, 'busto', .2, mani=1); pz('glo6', guanti_neon, 'busto', .2, mani=1)
def neon_basse(k):
    """sneakers con la suola accesa tutto attorno, il fulmine sul fianco e il tallone di luce"""
    m = P0.bassa(k); n = Z(k, 40, 22, 12); a = giri(n); g = P0.d_tom; O = aderisci(np.c_[np.sin(a) * .070, np.full(n, .0225), .014 + np.cos(a) * .130], lambda p: P0.pianta(p[:, 0], p[:, 2], .0050), 0, 6); O[:, 1] += .006 * ss(.095, .165, O[:, 2]); L = [m, lume(tubo(O, .0072, Z(k, 6, 5, 3), False, True), 1.)]
    if k < 2:
        for s in SI: L.append(lume(cordone([(s * .062, .108, -.040), (s * .070, .074, -.004), (s * .066, .084, .012), (s * .068, .058, .052)], g, .0040, 5 if k == 0 else 4, .001, Z(k, 4, 2)), 1.))
        L.append(lume(cordone([(0, .128, -.100), (0, .100, -.110), (0, .070, -.112)], g, .0060, 5, .001, 2), 1.))
    return unisci(L)
pz('fee8', lambda k: P0.scarpe(neon_basse, k), 'gambe', .15)
def cubo_zaino(k):
    """zaino a cubo: spigoli accesi e l'emblema del cubo"""
    c, h = V3(0, .590, -.236), V3(.118, .118, .080); L = [st(rid(scol(lambda p: dbox(p, c, h, .020), c - h - .02, c + h + .02, .0105), Z(k, 420, 190, 80)), A_, PIENO).lucido(.45)]; z = c[2] - h[2]; q = rett(.196, .196, .022, Z(k, 4, 2, 1)); L.append(lume(tubo(np.c_[q[:, 0], c[1] + q[:, 1], np.full(len(q), z - .001)], .0045, Z(k, 5, 4, 3), False, True), 1.))
    e = np.radians([90, 30, -30, -90, -150, 150]); H = np.c_[np.cos(e), np.sin(e)] * .066; T3 = lambda P: np.c_[np.asarray(P)[:, 0], c[1] + np.asarray(P)[:, 1], np.full(len(P), z - .0015)]; L.append(lume(tubo(T3(H), .0050, Z(k, 5, 4, 3), False, True), 1., E_)); L += [lume(tubo(T3([(0, 0), H[i] * .96]), .0050, Z(k, 5, 4, 3), False), 1., E_) for i in (1, 3, 5)]
    if k < 2:
        L += [st(rid(scol(lambda p, s=s: dbox(p, (s * .128, .560, -.236), (.016, .060, .052), .010), (s * .128 - .03, .48, -.31), (s * .128 + .03, .64, -.16), .0085), Z(k, 110, 60)), B_, PIENO).lucido(.4) for s in SI]; L.append(st(tubo(curva([(-.034, .704, -.215), (-.030, .744, -.220), (.030, .744, -.220), (.034, .704, -.215)], 4), .0090, Z(k, 6, 5)), B_, STOFFA)); L += [ferro(palla((x, c[1] + y, z - .001), .0062, 6)) for x in (-.080, .080) for y in (-.080, .080)]
    return unisci([schiena(L), *bretelle(k)])
pz('bac8', cubo_zaino, None, .15)
