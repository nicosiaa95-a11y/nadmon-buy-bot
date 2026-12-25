# Edifici e arredi del Rift: case con le orecchie, botteghe, colonia, osservatorio, ponti, lanterne.
# Tinte cambiabili: 1 muri, 2 tetto, 3 porta e infissi, 4 accento. Le luci (per la mappa dei lampioni) stanno in LUCI.
from forme import *
import piante as Pi
import cyber as Y, arredi as A, onda as On, botteghe as Q, ville as Z, palazzi as Pz
LUCI = {}; CREMA = '#808080'  # .5 = tinta piena
AMBRA = '#ffc873'; LEGNO1, LEGNO2 = '#8c6552', '#b98a6c'; PIETRA1, PIETRA2 = '#4b4390', '#a296de'; OTTONE = '#e9b866'; MET1, MET2 = '#8f83c9', '#d9d2f2'
def slot(m, k, v=.5): m.c[:] = v; return m.tinta(k)
def portale(w, h, n=9, giu=0): r = w / 2; return np.r_[[(-r, giu), (r, giu)], arco(r, 0, 180, n, (0, h - r))]
def lastra_z(poly, h, z, bev=.02, **k): return lastra(poly, h, bev, **k).tr(0, 0, z)
def anello(r, s, seg=20, sez=6, c=(0, 0, 0)): a = np.linspace(0, 2 * math.pi, seg + 1)[:-1]; return tubo(np.c_[r * np.cos(a), r * np.sin(a), 0 * a], s, sez, chiuso=True).tr(*c)
def bordo_arco(w, h, s, sez=6, n=12): r = w / 2; return tubo(np.r_[[(r, 0, 0)], np.c_[arco(r, 0, 180, n, (0, h - r)), np.zeros(n + 1)], [(-r, 0, 0)]], s, sez)
def stella(R, r=None, punte=4): r = R * .36 if r is None else r; a = np.arange(punte * 2) * math.pi / punte + math.pi / 2; q = np.where(np.arange(punte * 2) % 2 == 0, R, r); return np.c_[q * np.cos(a), q * np.sin(a)]
def orecchio(w=.95, h=1.05, sp=.42, piega=12):
    """orecchio di gatto: mezza goccia imbottita, conca chiara davanti; la punta è in alto"""
    def f(p):
        y = np.clip(p[:, 1] / h, -.3, 1.2); W = w / 2 * np.clip(1.06 - y, 0.02, 2) ** .72 * np.where(y > 0, 1, 1); d = np.maximum(np.abs(p[:, 0]) / np.maximum(W, .02), 0); T = sp / 2 * np.clip(1.08 - y, .05, 2) ** .55; e = np.sqrt((p[:, 0] / np.maximum(W, .03)) ** 2 + (p[:, 2] / np.maximum(T, .03)) ** 2 + 1e-9) - 1; b = e * np.minimum(W, T) * .8; b = smax(b, p[:, 1] - h * .97, .06); return smax(b, -.12 - p[:, 1], .05)
    con = lambda p: np.sqrt((p[:, 0] / (w * .30 * np.clip(1.02 - p[:, 1] / h, .03, 2) ** .8)) ** 2 + ((p[:, 2] - sp * .52) / (sp * .34)) ** 2) - 1
    g = lambda p: smax(f(p), -con(p) * w * .16, .05); m = scolpisci(g, (-w * .7, -.2, -sp), (w * .7, h * 1.08, sp), w / 26); d = (np.abs(m.p[:, 0]) < w * .345 * np.clip(1.0 - m.p[:, 1] / h * .98, .0, 2) ** .85) & (m.n[:, 2] > .12) & (m.p[:, 1] > h * .03) & (m.p[:, 2] > 0); m.c = np.repeat(np.where(d, .85, .15)[:, None], 3, 1); m.semplifica(.22, .02, .35); d = m.c[:, 0] > .5; m.s[:] = np.where(d, 4, 2); m.c = np.repeat((np.where(d, .5, .49) + .03 * m.p[:, 1] / h)[:, None], 3, 1); m.mat(INTONACO, 1.2); return m.rot('x', -piega * .4)
def orecchio_col(w, h, sp, fuori, dentro, strato=INTONACO):
    """orecchio con colori fissi (non cambiabili)"""
    o = orecchio(w, h, sp); d = (o.s == 4)[:, None]; o.s[:] = 0; o.c = np.where(d, hx(dentro), np.clip(hx(fuori) * (.96 + .08 * np.clip(o.p[:, 1:2] / h, 0, 1)), 0, 1)); return o.mat(strato, 1.4)
def tegola(w, l, sp=.055, n=5):
    """tegola a lingua: faccia sopra e bordo davanti; l'origine è in alto, scende lungo +z"""
    a = np.linspace(0, math.pi, n + 1); r = w / 2; q = np.r_[[(-r, 0)], np.c_[-r * np.cos(a), l - r * .62 + r * .62 * np.sin(a)], [(r, 0)]]; k = len(q); T = []; P = [(x, .018 * (1 - (x / r) ** 2), z) for x, z in q] + [(x * 1.0, -sp, z) for x, z in q]; N = [norm(np.array([x / r * .35, 1, 0])) for x, z in q]; nl = [norm(np.array([x, .15, max(z - (l - r * .62), 0) + .02])) for x, z in q]; T += [[0, i, i + 1] for i in range(1, k - 1)]; P = np.array(P); R = np.r_[P[:k] , P[k:]]; m = M(P[:k], T, N, np.c_[q[:, 0], q[:, 1]]); v = m.p[m.t[0]]
    if np.cross(v[1] - v[0], v[2] - v[0])[1] < 0: m.t = m.t[:, ::-1]
    e = np.arange(k - 1); b = M(np.r_[P[:k], P[k:]], np.r_[np.c_[e, e + 1, e + 1 + k], np.c_[e, e + 1 + k, e + k]], np.r_[nl, nl], np.r_[q, q]); v = b.p[b.t[2]]
    if np.cross(v[1] - v[0], v[2] - v[0]) @ np.array(nl[3]) < 0: b.t = b.t[:, ::-1]
    m.c[:] = .52; b.c[:] = .40; return unisci([m, b])
def falda(prof, x0, x1, righe, lar, seme=1, sp=.05):
    """copre un lato del tetto: prof = [(z,y)] dal colmo alla gronda; tegole sfalsate lungo x"""
    rng = np.random.default_rng(seme); P = np.asarray(prof, 'f8'); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; tot = l[-1]; out = []; pas = tot / righe; T0 = tegola(lar * .98, pas * 1.42)
    for r in range(righe):
        s0 = r * pas; a = np.array([np.interp(s0, l, P[:, 0]), np.interp(s0, l, P[:, 1])]); b = np.array([np.interp(min(s0 + pas * 1.3, tot), l, P[:, 0]), np.interp(min(s0 + pas * 1.3, tot), l, P[:, 1])]); inc = math.degrees(math.atan2(a[1] - b[1], b[0] - a[0])); n = int(round((x1 - x0) / lar)); w = (x1 - x0) / n; off = .5 if r % 2 else 0
        for i in range(n + (1 if off else 0)):
            x = x0 + (i + .5 - off) * w; x = min(max(x, x0 + w * .30), x1 - w * .30); t = T0.copia(); t.rot('x', inc + rng.normal(0, .8) - 4).tr(x, a[1] + sp + .012, a[0]); t.c *= 1 + rng.normal(0, .045); out.append(t)
    m = unisci(out); m.s[:] = 2; return m.mat(TEGOLE)
def finestra(r=.36, forma='tonda', w=.8, h=1.0, vaso=False, seme=1):
    """origine al centro del vetro, guarda +z"""
    P = []
    if forma == 'tonda': g = lastra(arco(r, 0, 360, 24)[:-1], .05, 0); P.append(g.col(AMBRA).luce(1.).lucido(.8).mat(PIENO)); P.append(slot(anello(r, .065, 24, 8, (0, 0, .05)), 3).mat(LEGNO, .5)); b = r * 2
    else: g = lastra(portale(w, h, 9), .05, 0).tr(0, -h / 2, 0); P.append(g.col(AMBRA).luce(1.).lucido(.8).mat(PIENO)); P.append(slot(bordo_arco(w, h, .06).tr(0, -h / 2, .05), 3).mat(LEGNO, .5)); P.append(slot(scatola(w + .22, .10, .20, .03).tr(0, -h / 2 - .06, .06), 3).mat(LEGNO, .5)); b = h
    P.append(slot(scatola(.045, b * .96, .05, .015).tr(0, -b * .48, .05), 3).mat(LEGNO, .5)); P.append(slot(scatola((r * 2 if forma == 'tonda' else w) * .97, .045, .05, .015).tr(0, .0, .05), 3).mat(LEGNO, .5))
    if vaso: P.append(vasetto(max(b, w if forma != 'tonda' else 0) * .95, seme).tr(0, -b / 2 - .20, .14))
    return unisci(P)
def vasetto(w=.8, seme=1):
    rng = np.random.default_rng(seme); P = [scatola(w, .17, .20, .035).col('#a9745c', '#c98f70').mat(LEGNO, .6)]; col = ['#ff9ac8', '#fff2a8', '#c9a2ff', '#8fe7ff']
    for i in range(int(w / .085)): x = -w / 2 + .06 + i * .085; s = sfera(.052 + .016 * rng.random(), 7, .045).tr(x, .20 + .05 * rng.random(), rng.uniform(-.03, .06)); P.append(s.col(col[rng.integers(4)]).mat(PELO))
    for i in range(int(w / .07)): f = Pi.fogliolina(.15, .07, 30 + 30 * rng.random(), rng.uniform(-80, 80)); P.append(f.doppia().tr(-w / 2 + .05 + i * .07, .15, .03))
    return unisci(P)
def porta(w=.98, h=1.62, obl=True):
    """origine a terra, guarda +z"""
    d = slot(lastra(portale(w, h, 10), .09, .02), 3); d.u = np.c_[d.p[:, 1], d.p[:, 0]] / .9; d.mat(LEGNO); P = [d, slot(bordo_arco(w + .06, h + .03, .075).tr(0, 0, .06), 3, .40).mat(LEGNO, .5)]
    for x in (-.24, 0, .24): P.append(slot(scatola(.018, h * .84, .02, .004).tr(x * w, .03, .085), 3, .36).mat(PIENO))
    if obl: P.append(lastra(arco(.15, 0, 360, 16)[:-1], .02, 0).tr(0, h * .70, .09).col(AMBRA).luce(1.).lucido(.8)); P.append(anello(.155, .028, 16, 6, (0, h * .70, .10)).col(OTTONE).mat(METALLO).lucido(.7))
    P.append(sfera(.05, 10).tr(w * .34, h * .44, .14).col(OTTONE).mat(METALLO).lucido(.8)); return unisci(P)
def lanterna(h=.34):
    """lanterna appesa: gancio nell'origine"""
    P = [tubo([(0, 0, 0), (0, -.08, 0)], .012, 5).col('#5b4a86').mat(METALLO), tornio([(0, -.08), (.05, -.09), (.13, -.145), (.115, -.16)][::-1], 8, 30).col('#5b4a86', '#7f6cb4').mat(METALLO).lucido(.4), tornio([(.075, -h), (.098, -h + .05), (.098, -.17), (.085, -.155)], 8, 30).col('#ffd88f').luce(1.).mat(PIENO), tornio([(0, -h - .05), (.09, -h - .035), (.105, -h - .005), (.08, -h + .02)], 8, 30).col('#5b4a86').mat(METALLO).lucido(.4)]
    for k in range(4): a = k * math.pi / 2 + .4; P.append(tubo([(.10 * math.cos(a), -h, .10 * math.sin(a)), (.10 * math.cos(a), -.155, .10 * math.sin(a))], .010, 4, False).col('#5b4a86').mat(METALLO))
    return unisci(P)
def camino(h=1.1): return unisci([scatola(.52, h, .52, .05, 1).col(PIETRA1, PIETRA2).mat(ROCCIA, 1.2), scatola(.66, .14, .66, .05, 1).tr(0, h - .04, 0).col('#8576bd').mat(ROCCIA, 1.2), tornio([(.13, h), (.13, h + .24), (.09, h + .24), (.09, h)], 10, 30).col('#7a6a9c').mat(INTONACO)])
def casa(tipo=0, W=5.0, D=4.3, Hm=2.05, Ht=1.95):
    """0 = muso di gatto (colmo di traverso, orecchie), 1 = timpano davanti, 2 = cupola tonda"""
    P = []; zf = D / 2
    if tipo < 2:
        so = .42; ps = lambda half: [(t * (half + so), Hm + Ht * (1 - t) ** 1.22 - .16 * ss(.7, 1, t) - .0) for t in np.linspace(0, 1, 9)]
        A, B = (W, D) if tipo == 0 else (D, W); pr = np.array(ps(B / 2)); half = B / 2; top = [(z, y - .05) for z, y in pr if z < half - .02]; sez = np.array([(half, .12), (half, np.interp(half, pr[:, 0], pr[:, 1]) - .06)] + top[::-1] + [(-z, y) for z, y in top[1:]] + [(-half, np.interp(half, pr[:, 0], pr[:, 1]) - .06), (-half, .12)]); c = lastra(sez, A - .1, .10, liscio=28, seg=2); c.tr(0, 0, -(A - .1) / 2); c.rot('y', 90) if tipo == 0 else None; P.append(slot(c, 1, .5).mat(INTONACO, 1.6))
        sp = .17; est = np.array(ps(B / 2)); n2 = normali_prof(est); giu = est - n2 * sp; an = np.r_[est, giu[::-1]]; an = np.r_[an, (an * [-1, 1])[::-1][len(giu):][:0]] if False else an
        for s in (1, -1): q = an * [s, 1]; g = lastra(q, A + .72, .05, liscio=40, seg=1); g.tr(0, 0, -(A + .72) / 2); g.rot('y', 90) if tipo == 0 else None; P.append(slot(g, 2, .42).mat(LEGNO, .8))
        for s in (0, 180): f = falda([(z, y) for z, y in pr], -(A + .60) / 2, (A + .60) / 2, 6, .50, 3 + s, .02); f.rot('y', s); f.rot('y', 90) if tipo == 1 else None; P.append(f)
        yc = pr[0][1]; co = [scatola(.46, .20, .40, .09, 1).tr(x, yc - .05, 0) for x in np.arange(-(A + .5) / 2 + .2, (A + .5) / 2, .43)]; co = unisci(co); co.rot('y', 90) if tipo == 1 else None; P.append(slot(co, 2, .47).mat(TEGOLE, 1.))
        for s in (-1, 1): # orecchie
            if tipo == 0: o = orecchio(1.18, 1.12, .50); o.rot('z', -s * 13).tr(s * (A / 2 - .52), yc - .28, .14)
            else: o = orecchio(1.02, .98, .44); o.rot('z', -s * 26).tr(s * .98, yc - .62, D / 2 - .30)
            P.append(o)
    else:
        R = W / 2 * .98; P.append(slot(tornio(raccorda([(R - .1, .1), (R, .3), (R, Hm - .1), (R - .3, Hm + .1)], .12, 3), 36, 40), 1).mat(INTONACO, 1.6)); q = [(math.cos(a) * (R + .42) * (1 if a > .1 else 1), Hm - .12 + math.sin(a) * 2.35) for a in np.linspace(0, math.pi / 2, 9)]; P.append(slot(tornio(q, 36, 60), 2, .42).mat(TEGOLE, 1.)); P.append(slot(tornio([(R - .3, Hm - .05), (R + .42, Hm - .22), (R + .47, Hm - .16), (R + .42, Hm - .04)], 36, 40), 2, .40).mat(LEGNO, .8)); rng = np.random.default_rng(4)
        for r in range(6):
            a = math.pi / 2 * (1 - (r + .15) / 6.2); y = Hm - .12 + math.sin(a) * 2.35; rr = math.cos(a) * (R + .42); n = max(7, int(2 * math.pi * (rr + .34) / .56)); inc = math.degrees(math.atan2(2.35 * math.cos(a - .13), (R + .42) * math.sin(a - .13))); T0 = tegola(2 * math.pi * (rr + .36) / n * .99, .74, .05)
            for i in range(n): t = T0.copia(); t.rot('x', inc - 3).tr(0, y + .055, rr).rot('y', 360 / n * (i + .5 * (r % 2))); t.c *= 1 + rng.normal(0, .045); t.s[:] = 2; P.append(t.mat(TEGOLE))
        P.append(slot(sfera(.44, 14, .20).tr(0, Hm + 2.20, 0), 2, .47).mat(TEGOLE)); zf = R
        for s in (-1, 1): o = orecchio(1.15, 1.10, .5); o.rot('z', -s * 26).tr(s * 1.32, Hm + 1.52, .35); P.append(o)
    # zoccolo, gradino, porta, finestre
    if tipo < 2: P.append(scatola(W + .22, .34, D + .22, .08, 1).tr(0, -.12, 0).col(PIETRA1, PIETRA2).mat(ROCCIA, 1.6))
    else: P.append(tornio([(R + .16, -.12), (R + .16, .16), (R + .08, .24), (R - .1, .24)], 36, 30).col(PIETRA1, PIETRA2).mat(ROCCIA, 1.6))
    P.append(lastra(arco(.92, 180, 360, 12) * [1, .82], .16, .05).rot('x', -90).tr(0, 0, zf + .04).rot('y', 0).col(PIETRA2).mat(ROCCIA, 1.4)); P[-1].p[:, 2] = zf + .04 + (P[-1].p[:, 2] - zf - .04)
    P.append(porta().tr(0, .16, zf - .02 if tipo < 2 else zf - .06))
    if tipo == 0:
        for s in (-1, 1): P.append(finestra(.40, vaso=True, seme=5 + s).tr(s * W * .315, 1.28, zf + .0))
        for s in (-1, 1): P.append(finestra(.34).rot('y', s * 90).tr(s * (W / 2 - .0), 1.45, 0))
    elif tipo == 1:
        for s in (-1, 1): P.append(finestra(0, 'arco', .72, .92, True, 5 + s).tr(s * W * .32, 1.20, zf))
        P.append(finestra(.30).tr(0, Hm + .72, zf)); [P.append(finestra(0, 'arco', .72, .92).rot('y', s * 90).tr(s * (W / 2), 1.24, 0)) for s in (-1, 1)]
    else:
        for a in (-48, 48, 128, -128): f = finestra(.36, vaso=abs(a) < 90, seme=200 + a); P.append(f.tr(0, 1.32, R - .02).rot('y', a))
    P.append(camino(1.15 if tipo < 2 else .9).tr(-W * .26, Hm + (.55 if tipo < 2 else .95), -D * .20))
    la = lanterna(); P.append(tubo([(0, 0, 0), (0, .05, .16), (0, .02, .30)], .022, 6).col('#5b4a86').mat(METALLO).tr(.78, 1.78, zf - .02)); P.append(la.tr(.78, 1.80, zf + .28)); m = unisci(P); LUCI[f'casa{tipo}'] = [(.78, 1.6, zf + .3, 4.2, (1, .74, .40), .8), (0, 1.2, zf + .9, 3.2, (1, .78, .48), .45)]; return ao(m, 3.0, 48, passo=.03, mxs=3, forza=.80, liscio=1)
def ingranaggio(R=.36, denti=10, h=.07, foro=.42, col=OTTONE):
    """ruota dentata piatta, guarda +z"""
    a = []; q = math.pi / denti
    for i in range(denti): b = 2 * q * i; a += [(R * .84 * math.cos(b - q * .62), R * .84 * math.sin(b - q * .62)), (R * math.cos(b - q * .34), R * math.sin(b - q * .34)), (R * math.cos(b + q * .34), R * math.sin(b + q * .34)), (R * .84 * math.cos(b + q * .62), R * .84 * math.sin(b + q * .62))]
    P = [lastra(np.array(a), h, 0, buchi=[arco(R * foro * 1.32, 0, 360, 14)[:-1]], retro=False), tornio([(R * .22, .0), (R * .22, h * 1.1), (R * .14, h * 1.35), (0, h * 1.4)], 9, 30).rot('x', 90)]
    for i in range(4): P.append(scatola(R * .13, R * 1.02, h * .7, 0).tr(0, -R * .51, h * .5).rot('z', 45 * i))
    return unisci(P).col(col).mat(METALLO).lucido(.6)
def cono_tegole(r, y0, h, righe, seme=5, gobba=.16, fuori=.0):
    """tetto a cono appena incavato, come un cappello: falda liscia sotto e tegole a lingua sopra; origine in basso"""
    prof = lambda t: (r * (1 - t) ** 1.0 - gobba * r * math.sin(math.pi * t) * (1 - t * .35), y0 + h * t); Q = np.array([prof(t) for t in np.linspace(0, .985, 14)]); P = [slot(tornio(Q, 36, 60), 2, .42).mat(TEGOLE, 1.), slot(tornio(raccorda([(r - .42, y0 + .02), (r + .02, y0 - .13), (r + .07, y0 - .06), (r - .02, y0 + .05)], .02, 2), 36, 40), 2, .40).mat(LEGNO, .8)]; rng = np.random.default_rng(seme)
    for k in range(righe):
        t = 1 - (k + 1.0) / (righe + .15); a, b = prof(max(t, 0)), prof(min(t + 1.35 / righe, .985)); n = max(6, int(round(2 * math.pi * (a[0] + .05) / .50))); inc = math.degrees(math.atan2(b[1] - a[1], a[0] - b[0])); l = math.hypot(b[1] - a[1], a[0] - b[0]); T0 = tegola(2 * math.pi * (a[0] + .06) / n * .99, l * 1.06, .05)
        for i in range(n): g = T0.copia(); g.rot('x', inc - 3).tr(0, b[1] + .045, b[0]).rot('y', 360 / n * (i + .5 * (k % 2))); g.c *= 1 + rng.normal(0, .045); g.s[:] = 2; P.append(g.mat(TEGOLE))
    return unisci(P)
def quadrante(r=.70):
    """orologio grande: quadrante caldo acceso, ghiera d'ottone, dodici segni, due lancette e due orecchie; guarda +z"""
    P = [tornio([(r + .14, 0), (r + .15, .10), (r + .05, .15), (r - .01, .10)], 32, 34).rot('x', 90).col(OTTONE).mat(METALLO).lucido(.62), lastra(arco(r, 0, 360, 32)[:-1], .07, 0, retro=False).col('#fff0cf', '#fffaf0').luce(.42).mat(PIENO), anello(r * .60, .012, 24, 3, (0, 0, .075)).col('#b98b45')]
    for i in range(12): g = i % 3 == 0; P.append(scatola(.055 if g else .030, .17 if g else .10, .022, 0).tr(0, r - (.21 if g else .16), .075).rot('z', 30 * i).col('#4a2f77' if g else '#7a5a9c'))
    for w, l, g, z in ((.075, r * .52, -62, .095), (.052, r * .78, 58, .115)): q = np.array([(-w * .5, -r * .12), (w * .5, -r * .12), (w * .62, l * .55), (0, l), (-w * .62, l * .55)]); P.append(lastra(q, .02, .004).tr(0, 0, z).rot('z', g).col('#3a235f').mat(METALLO).lucido(.3))
    P.append(sfera(.062, 12, .05).tr(0, 0, .135).col(OTTONE).mat(METALLO).lucido(.8)); return unisci(P)
def torre():
    """casa3: la torre dell'orologio. Un corpo basso di traverso e, davanti, la torre con la porta, il grande orologio e il cappello di tegole"""
    P = []; W, D, Hm = 5.0, 3.05, 2.15; zb = -.62; zf = 2.15; L = 2.46; zt = zf - L / 2
    # corpo basso: colmo di traverso, timpani ai lati
    so = .36; Ht = 1.72; pr = np.array([(t * (D / 2 + so), Hm + Ht * (1 - t) ** 1.15 - .12 * ss(.7, 1, t)) for t in np.linspace(0, 1, 9)]); half = D / 2; yh = np.interp(half, pr[:, 0], pr[:, 1]) - .06; top = [(z, y - .05) for z, y in pr if z < half - .02]; sez = np.array([(half, .12), (half, yh)] + top[::-1] + [(-z, y) for z, y in top[1:]] + [(-half, yh), (-half, .12)]); P.append(slot(lastra(sez, W - .1, .10, liscio=28, seg=2).tr(0, 0, -(W - .1) / 2).rot('y', 90), 1, .5).mat(INTONACO, 1.6).tr(0, 0, zb))
    est = pr; n2 = normali_prof(est); an = np.r_[est, (est - n2 * .16)[::-1]]
    for s in (1, -1): P.append(slot(lastra(an * [s, 1], W + .60, .05, liscio=40, seg=1).tr(0, 0, -(W + .60) / 2).rot('y', 90), 2, .42).mat(LEGNO, .8).tr(0, 0, zb))
    for s in (0, 180): P.append(falda(pr, -(W + .5) / 2, (W + .5) / 2, 5, .50, 13 + s, .02).rot('y', s).tr(0, 0, zb))
    P.append(slot(unisci([scatola(.62, .19, .38, .08, 0).tr(x, pr[0][1] - .05, zb) for x in np.linspace(-(W + .02) / 2 + .27, (W + .02) / 2 - .27, 9)]), 2, .47).mat(TEGOLE, 1.))
    for s in (-1, 1): # punte d'ottone sui timpani e finestrella tonda di lato
        P.append(tornio([(0, 0), (.07, .02), (.045, .10), (.08, .17), (.05, .25), (.018, .42), (0, .50)], 10, 40).tr(s * (W + .3) / 2, pr[0][1] + .06, zb).col(OTTONE).mat(METALLO).lucido(.6)); P.append(finestra(.28).rot('y', s * 90).tr(s * (W / 2 - .02), Hm + .52, zb)); P.append(finestra(0, 'arco', .74, .96).rot('y', s * 90).tr(s * (W / 2 - .02), 1.24, zb))
    P.append(scatola(W + .20, .34, D + .20, .08, 1).tr(0, -.12, zb).col(PIETRA1, PIETRA2).mat(ROCCIA, 1.6))
    zc = zb + D / 2
    for s in (-1, 1): P.append(finestra(0, 'arco', .66, .94, True, 15 + s).tr(s * 1.90, 1.20, zc))
    # torre: pianta quadrata dagli angoli tondi, fascia, piano dell'orologio, cornicione
    pi = lambda k, r=.40: rett(L + k, L + k, r + k / 2, 5); st = lambda p, y0, y1, b=.05, seg=1: lastra(p, y1 - y0, b, seg=seg).rot('x', -90).tr(0, y0, zt)
    P.append(slot(st(pi(0), .10, 4.70), 1, .5).mat(INTONACO, 1.6)); P.append(st(pi(.20), -.12, .24, .07).col(PIETRA1, PIETRA2).mat(ROCCIA, 1.6)); P.append(slot(st(pi(.16), 2.20, 2.38, .05), 3, .47).mat(LEGNO, .6)); P.append(st(pi(.21), 2.27, 2.31, .012).col(OTTONE).mat(METALLO).lucido(.5))
    P.append(slot(st(pi(.18), 4.42, 4.58, .05), 3, .47).mat(LEGNO, .6)); P.append(slot(st(pi(.42), 4.58, 4.76, .06, 2), 3, .52).mat(LEGNO, .6)); P.append(st(pi(.45), 4.66, 4.70, .012).col(OTTONE).mat(METALLO).lucido(.5))
    for sx in (-1, 1): # lesene agli angoli davanti e mensole sotto il cornicione
        P.append(slot(scatola(.15, 2.06, .09, .03).tr(sx * (L / 2 - .47), 2.38, zf - .015), 3, .50).mat(LEGNO, .6))
        for x in (.32, .86): P.append(slot(lastra(np.array([(0, 0), (.22, 0), (.20, -.09), (.08, -.17), (.04, -.30), (0, -.32)]), .09, .02).tr(0, 0, -.045).rot('y', -90).tr(sx * x, 4.58, zf - .01), 3, .44).mat(LEGNO, .6))
    P.append(quadrante(.66).tr(0, 3.38, zf + .0)); 
    for s in (-1, 1): o = orecchio(.46, .44, .20).semplifica(.62, .012, .3); o.rot('z', -s * 34).tr(s * .46, 4.02, zf + .09); P.append(o)
    P.append(ingranaggio(.30, 10).rot('z', 9).tr(.63, 2.66, zf + .015)); P.append(ingranaggio(.19, 8, .06).tr(.985, 2.93, zf + .012)); P.append(ingranaggio(.21, 8, .06).rot('z', 12).tr(-.70, 2.60, zf + .012))
    for s in (-1, 1): P.append(finestra(0, 'arco', .62, .98).rot('y', s * 90).tr(s * (L / 2 - .015), 3.42, zt)); P.append(finestra(.24).rot('y', s * 90).tr(s * (L / 2 - .02), 1.42, zf - .62))
    P.append(cono_tegole(1.82, 4.86, 2.30, 6, 5).tr(0, 0, zt)); y = 7.10
    P.append(tornio([(.25, y - .26), (.24, y - .06), (.10, y + .02), (.15, y + .11), (.09, y + .20), (.03, y + .26), (.025, y + .62), (0, y + .64)], 14, 40).tr(0, 0, zt).col(OTTONE).mat(METALLO).lucido(.62))
    lu = np.r_[arco(.25, 40, 320, 18), arco(.19, 306, 54, 14, (.10, 0))]; P.append(lastra(lu, .05, .012).tr(0, 0, -.025).rot('z', 18).tr(-.02, y + .80, zt).col('#ffd98a').luce(.35).mat(METALLO).lucido(.6))
    for a in (0, 90, -90): # abbaini sul cappello
        d = unisci([slot(lastra(portale(.50, .56, 7), .42, .03), 1, .5).mat(INTONACO, 1.2), lastra(portale(.32, .40, 7), .03, 0).tr(0, .06, .42).col(AMBRA).luce(1.).lucido(.8), slot(bordo_arco(.35, .43, .035, 6, 8).tr(0, .06, .44), 3).mat(LEGNO, .5), slot(lastra(np.r_[arco(.36, -14, 194, 10, (0, .31)), arco(.28, 194, -14, 10, (0, .31))], .50, .02).tr(0, 0, 0), 2, .46).mat(TEGOLE, 1.)]); P.append(d.tr(0, 5.20, .84).rot('y', a).tr(0, 0, zt))
    P.append(lastra(arco(.95, 180, 360, 12) * [1, .80], .16, .05).rot('x', -90).tr(0, 0, zf + .04).col(PIETRA2).mat(ROCCIA, 1.4)); P.append(porta().tr(0, .16, zf - .02))
    te = lastra(np.r_[arco(.86, 8, 172, 12, (0, -.18)), arco(.70, 172, 8, 12, (0, -.18))], .50, .03).tr(0, 1.36, zf - .02); P.append(slot(te, 2, .46).mat(TEGOLE, 1.)) # pensilina tonda sulla porta
    P.append(camino(1.35).tr(-W * .34, Hm + .75, zb - .42)); P.append(tubo([(0, 0, 0), (0, .05, .16), (0, .02, .30)], .022, 6).col('#5b4a86').mat(METALLO).tr(.93, 1.86, zf - .03)); P.append(lanterna().tr(.93, 1.88, zf + .27))
    LUCI['casa3'] = [(.93, 1.65, zf + .3, 4.2, (1, .74, .40), .8), (0, 1.2, zf + .9, 3.4, (1, .78, .48), .45), (0, 3.0, zf + .8, 3.6, (1, .84, .60), .30)]; return ao(unisci(P), 3.0, 48, passo=.03, mxs=3, forza=.80, liscio=1)
def razzo():
    """casa4: il razzo per la Luna. Corpo tondo con oblò, muso colorato con le orecchie, quattro pinne, piazzola di lancio"""
    P = []; zf = 2.15; corpo = curva([(1.02, .42), (1.50, .86), (1.84, 1.55), (1.97, 2.35), (1.90, 3.15), (1.66, 3.92), (1.45, 4.36)], 5); R = lambda y: float(np.interp(y, corpo[:, 1], corpo[:, 0])); PN = lambda y: float(np.degrees(np.arctan2(R(y - .05) - R(y + .05), .10)))
    # piazzola, ugello con bagliore
    P.append(tornio(raccorda([(2.62, -.16), (2.62, .06), (2.50, .16), (2.0, .16), (0, .16)], [0, .05, .06, 0, 0], 2), 44, 30).col(PIETRA1, PIETRA2, (-.2, .2)).mat(ROCCIA, 1.6)); P.append(tornio([(2.36, .15), (2.33, .20), (2.17, .20), (2.14, .15)], 44, 30).col('#ffd58a').luce(.9)); P.append(tornio([(1.06, .16), (.90, .24), (.80, .44), (1.0, .60)], 28, 40).col('#5b4a86', '#8a7cc4').mat(METALLO).lucido(.4)); P.append(tornio([(1.18, .15), (1.16, .23), (1.02, .27)], 28, 40).col('#ffb95c').luce(1.))
    P.append(slot(tornio(corpo, 40, 60), 1, .5).mat(PIENO).lucido(.46)); [P.append(slot(tornio([(R(y) - .01, y - .022), (R(y) + .012, y), (R(y) - .01, y + .022)], 40, 60), 1, .37)) for y in (1.36,)]; mu = curva([(1.50, 4.30), (1.24, 4.82), (.86, 5.42), (.46, 5.92), (.0, 6.20)], 5); P.append(slot(tornio(mu, 40, 60), 2, .5).mat(PIENO).lucido(.52)); P.append(slot(tornio([(.985, 5.21), (1.0, 5.235), (.955, 5.26)], 36, 60), 2, .38))
    for y, s in ((4.33, .075), (.80, .055)): P.append(tornio(raccorda([(R(y) - .02, y - .09), (R(y) + s, y - .07), (R(y) + s, y + .07), (R(y) - .04, y + .09)], .03, 2), 40, 30).col(OTTONE).mat(METALLO).lucido(.62))
    fa = [(R(y) + .018, y) for y in np.linspace(3.80, 4.08, 5)]; P.append(slot(tornio([(R(3.80) - .02, 3.79)] + fa + [(R(4.08) - .02, 4.09)], 40, 50), 4, .5).mat(PIENO).lucido(.5))
    for i in range(16): a = 22.5 * i + 11.25; P.append(sfera(.044, 6, .036).tr(0, 4.33, R(4.33) + .085).rot('y', a).col('#ffe6ac').mat(METALLO).lucido(.7))
    # pinne
    for a in (45, 135, 225, 315):
        q = np.r_[curva([(1.42, 2.50), (1.98, 2.24), (2.46, 1.50), (2.72, .62), (2.78, .14)], 4), [(2.34, .14)], curva([(2.20, .52), (1.86, .92), (1.30, 1.02)], 4)]; f = lastra(q, .24, .08, seg=2, liscio=50).tr(0, 0, -.12).rot('y', -90); P.append(slot(f, 2, .5).mat(PIENO).lucido(.50).rot('y', a)); P.append(sfera(.17, 12, .10).tr(0, .16, 2.55).rot('y', a).col(OTTONE).mat(METALLO).lucido(.6))
    # oblò con ghiera e bulloni
    def oblo(r, y, a):
        F = [lastra(arco(r, 0, 360, 24)[:-1], .05, 0).col(AMBRA).luce(1.).lucido(.8), slot(tornio([(r - .01, .02), (r + .02, .10), (r + .10, .12), (r + .15, .05), (r + .14, -.12)][::-1], 28, 36).rot('x', 90), 3, .5).mat(METALLO, 1.).lucido(.4)]
        for k in range(6): F.append(sfera(.034, 5, .028).tr(0, r + .075, .116).rot('z', 60 * k + 30).col(OTTONE).mat(METALLO).lucido(.7))
        F.append(slot(scatola(.04, r * 1.9, .04, .012).tr(0, -r * .95, .05), 3).mat(METALLO)); F.append(slot(scatola(r * 1.9, .04, .04, .012).tr(0, 0, .05), 3).mat(METALLO)); return unisci(F).rot('x', -PN(y) * .9).tr(0, y, R(y) - .02).rot('y', a)
    P.append(oblo(.42, 2.86, 0)); [P.append(oblo(.38, 1.94, a)) for a in (64, -64, 117, -117, 180)]
    # portello: bussola sporgente con la porta
    b = lastra(portale(1.46, 2.02, 14), 1.05, .08, seg=2).tr(0, .10, zf - 1.05); P.append(slot(b, 1, .5).mat(PIENO).lucido(.40)); P.append(bordo_arco(1.40, 1.98, .05, 6, 14).tr(0, .12, zf + .0).col(OTTONE).mat(METALLO).lucido(.6)); P.append(porta().tr(0, .16, zf - .02))
    for s in (-1, 1): P.append(orecchio(.98, .94, .42).semplifica(.6, .02, .3).rot('z', -s * 30).tr(s * 1.03, 4.72, .22))
    # in cima la falce di luna, sui fianchi le candele del grafico: salgono sempre verso destra di chi guarda
    P.append(tornio([(.10, 6.08), (.12, 6.18), (.05, 6.24), (.025, 6.30), (.025, 6.52), (0, 6.54)], 12, 40).col(OTTONE).mat(METALLO).lucido(.6)); lu = np.r_[arco(.30, 40, 320, 18), arco(.23, 306, 54, 14, (.12, 0))]; P.append(lastra(lu, .06, .014).tr(0, 0, -.03).rot('z', 18).tr(-.02, 6.78, 0).col('#ffd98a').luce(.45).mat(METALLO).lucido(.6))
    C = [(0, .24), (.16, .44), (.40, .20), (.26, .60), (.54, .36), (.42, .74), (.68, .52), (.58, 1.0)]
    for s in (1, -1):
        for i, (o, c) in enumerate(C):
            a = math.radians(s * (37 + 14.4 * (i if s > 0 else 7 - i))); y0, y1 = 2.60 + min(o, c), 2.60 + max(o, c); su = c > o; ym = (y0 + y1) / 2; g = slot(unisci([scatola(.25, y1 - y0, .085, .025).tr(0, y0, 0), scatola(.050, y1 - y0 + .22, .045, 0).tr(0, y0 - .11, 0)]), 4 if su else 3, .5).mat(PIENO).lucido(.45); P.append(g.tr(0, -ym, 0).rot('x', -PN(ym)).tr(0, ym, R(ym) + .004).rot('y', math.degrees(a)))
    for i in range(3): P.append(lastra(arco(1.12 - .20 * i, 180, 360, 12) * [1, .62], .10, .03).rot('x', -90).tr(0, .0 + .05 * i, zf + .02).col(PIETRA2).mat(ROCCIA, 1.4))
    P.append(tubo([(0, 0, 0), (0, .05, .14), (0, .02, .26)], .022, 6).col('#5b4a86').mat(METALLO).tr(.86, 1.86, zf - .22)); P.append(lanterna().tr(.86, 1.88, zf + .02))
    LUCI['casa4'] = [(.86, 1.65, zf + .15, 4.2, (1, .74, .40), .8), (0, 1.2, zf + .9, 3.2, (1, .78, .48), .45)] + [(math.sin(a) * 2.3, .5, math.cos(a) * 2.3, 2.6, (1, .76, .42), .35) for a in np.radians((90, 180, 270))]; return ao(unisci(P), 3.0, 48, passo=.03, mxs=3, forza=.80, liscio=1)
def normali_prof(P): t = norm(np.gradient(np.asarray(P, 'f8'), axis=0)); n = np.c_[-t[:, 1], t[:, 0]]; return np.where(n[:, 1:] < 0, -n, n)
def stendardo(h=2.1, w=.72, asta=True):
    """stendardo viola con il muso di gatto e la mezzaluna (disegno nostro); origine in alto al centro, guarda +z"""
    n = 7; f = lambda x, y: np.c_[x, y, .05 * np.sin(y * 4.2 + 1) * np.clip(-y / h * 1.4, 0, 1)]; Y = np.linspace(0, -h, n); P = []; T = []
    for i, y in enumerate(Y): P += [(-w / 2, y), (0, y - (.22 if i == n - 1 else 0) + (.0)), (w / 2, y)]
    P = np.array(P); P[-2, 1] = -h + .24
    for i in range(n - 1):
        for j in range(2): a = i * 3 + j; T += [[a, a + 3, a + 4], [a, a + 4, a + 1]]
    m = M(f(P[:, 0], P[:, 1]), T, np.tile([0, 0, 1.], (len(P), 1)), P).col('#5a34c8', '#7d55ea').doppia().mat(STOFFA); m.vento(lambda p: .16 * np.clip(-p[:, 1] / h, 0, 1)); L = [m]
    muso = np.array([(-.20, .16), (-.17, .0), (-.10, -.12), (0, -.17), (.10, -.12), (.17, 0), (.20, .16), (.09, .07), (0, .09), (-.09, .07)]) * .95
    for s in (1, -1): e = lastra(muso, .012, 0, retro=False); e.rot('y', 0 if s > 0 else 180).tr(0, -h * .40, s * .012); e.col('#f4eaff').luce(.25).mat(STOFFA); e.vento(.05); L.append(e)
    if asta: L.append(tubo([(-w / 2 - .08, .03, 0), (w / 2 + .08, .03, 0)], .032, 7).col(OTTONE).mat(METALLO).lucido(.5))
    return unisci(L)
def cupola():
    """la Colonia: disco abitato con anello di finestre ambra, antenne, parabola e due orecchie sul tetto"""
    P = [tornio(raccorda([(4.75, -.3), (4.75, .10), (4.55, .42), (4.0, .42)], .08, 2), 48, 30).col(PIETRA1, PIETRA2, (-.3, .4)).mat(ROCCIA, 2.), tornio([(4.0, .40), (4.0, 1.95)], 48).col('#8c7cc8', '#b6a8e4').mat(METALLO, 2.)]
    for i in range(24):
        a = 360 / 24 * (i + .5)
        if abs((a + 180) % 360 - 180) < 14: continue
        g = lastra(rett(.78, .86, .16, 3), .05, .0).col('#ffb95c', '#ffe0a0').luce(1.).lucido(.7); P.append(g.tr(0, 1.22, 4.0).rot('y', a)); P.append(scatola(.13, 1.52, .16, .05, 1).tr(0, .42, 4.05).rot('y', a + 7.5).col(MET1, MET2).mat(METALLO, 1.))
    disco = raccorda([(4.0, 1.88), (5.05, 1.96), (5.32, 2.16), (5.05, 2.44), (3.6, 3.02), (2.2, 3.36), (1.35, 3.42)], [0, .12, .16, .3, .5, .5, 0], 4); P.append(tornio(disco, 56, 40).col(lambda p, n: misto('#a79adb', '#e6e0f8', ss(1.9, 3.3, p[:, 1]))).mat(METALLO, 2.).lucido(.28)); P.append(tornio([(5.29, 2.06), (5.36, 2.12), (5.36, 2.20), (5.29, 2.26)], 56, 20).col('#b98cff').luce(.95).mat(PIENO))
    for i in range(12): r = tubo([(3.55 * 1, 3.05, 0), (2.9, 3.24, 0), (2.25, 3.37, 0)], .035, 5, False).rot('y', 30 * i + 15); P.append(r.col('#8f7fd0').mat(METALLO))
    P.append(tornio(raccorda([(1.4, 3.34), (1.4, 3.95), (1.62, 4.0), (1.62, 4.12), (1.1, 4.52), (0, 4.70)], [0, .05, .04, .06, .4, 0], 3), 30, 40).col('#9d8fd6', '#ece6fb').mat(METALLO, 1.5).lucido(.3))
    for i in range(8): P.append(lastra(rett(.42, .30, .08, 2), .03, 0).col('#ffcf86').luce(1.).tr(0, 3.68, 1.39).rot('y', 45 * i + 22.5))
    for s in (-1, 1): P.append(orecchio_col(1.6, 1.5, .66, '#c9bdf0', '#e59be6', METALLO).lucido(.25).rot('z', -s * 24).tr(s * 2.35, 2.85, .75))
    for x, z, h in ((-.55, -.5, 2.9), (.05, -.9, 3.7), (.62, -.45, 2.4)): P.append(tornio([(.11, 4.35), (.10, 4.35 + h * .45), (.055, 4.35 + h * .5), (.04, 4.35 + h), (0, 4.35 + h + .02)], 8, 30).tr(x, 0, z).col('#6f62ad', '#a99cdc').mat(METALLO).lucido(.3)); P.append(tornio([(.0, 0), (.09, .03), (.10, .12), (.10, .3), (0, .38)], 8, 40).tr(x, 4.35 + h * .5, z).col('#ffc06a').luce(1.)); P.append(sfera(.085, 8).tr(x, 4.38 + h, z).col('#ffd58a').luce(1.))
    d = tornio([(0, 0), (.35, .05), (.70, .22), (.92, .48), (.88, .50), (.66, .27), (.33, .11), (0, .07)], 20, 40).col('#d9d2f2', '#f4f0ff').mat(METALLO).lucido(.4); d = unisci([d, tubo([(0, .06, 0), (0, .62, 0)], .03, 5).col('#7a6cb8').mat(METALLO), sfera(.07, 8).tr(0, .64, 0).col('#ffc06a').luce(1.)]); P.append(d.rot('x', 48).rot('y', 38).tr(2.55, 3.72, -1.2)); P.append(tubo([(2.5, 3.1, -1.25), (2.55, 3.75, -1.2)], .09, 8).col('#7a6cb8').mat(METALLO))
    # ingresso ad arco con scalini e stendardi
    P.append(lastra(portale(2.5, 2.75, 14), .75, .09, seg=2).tr(0, 0, 3.62).col('#9d8fd6', '#d9d2f2').mat(METALLO, 1.5).lucido(.2)); P.append(lastra(portale(1.75, 2.2, 12), .06, 0).tr(0, .18, 4.36).col('#ffca80', '#ffe4ae').luce(1.)); P.append(bordo_arco(1.78, 2.22, .075, 8, 14).tr(0, .18, 4.40).col('#7d55ea').mat(METALLO).lucido(.3))
    for s in (-1, 1): P.append(lastra(rett(.80, 1.9, .10, 3), .07, .02).tr(s * .43, 1.10, 4.36).col('#8a6fdc', '#b7a0f4').mat(METALLO).lucido(.3)); P.append(lastra(arco(.17, 0, 360, 16)[:-1], .03, 0).tr(s * .43, 1.45, 4.44).col(AMBRA).luce(1.)); P.append(stendardo(1.45, .74).rot('y', s * 24).tr(s * 2.02, 1.93, 4.62))
    for i in range(3): P.append(lastra(arco(1.75 - .28 * i, 180, 360, 16) * [1, .55], .14, .04).rot('x', -90).tr(0, .14 * i, 4.32).col(PIETRA2).mat(ROCCIA, 1.5))
    m = unisci(P); LUCI['cupola'] = [(math.sin(a) * 5.3, 1.3, math.cos(a) * 5.3, 4.4, (1, .72, .38), .42) for a in np.radians(np.arange(0, 360, 45))] + [(0, 1.5, 5.6, 5., (1, .78, .45), .8)]; return ao(m, 3.5, 44, passo=.06, mxs=3)
def osservatorio():
    R = 3.1; P = [tornio(raccorda([(R + .55, -.3), (R + .55, .16), (R + .3, .34), (R, .34)], .06, 2), 44, 30).col(PIETRA1, PIETRA2, (-.3, .3)).mat(ROCCIA, 2.), tornio([(R + .06, .3), (R - .10, 2.75)], 44).col('#d9cdf4', '#f6f0ff').mat(INTONACO, 2.), tornio(raccorda([(R - .15, 2.66), (R + .22, 2.72), (R + .22, 2.98), (R - .05, 3.05)], .05, 2), 44, 30).col('#7d6ac6', '#a493e6').mat(METALLO).lucido(.3)]
    cu = [(math.cos(a) * R, 3.02 + math.sin(a) * R) for a in np.linspace(0, math.pi / 2, 13)]; P.append(tornio(cu, 44, 60).col(lambda p, n: misto('#5b49b4', '#8f7ce0', ss(3, 6, p[:, 1]))).mat(METALLO, 2.).lucido(.38))
    fe = lambda u, v: (lambda a, w: np.stack([w, 3.02 + (R + .05) * np.sin(a) * np.sqrt(np.maximum(1 - (w / R) ** 2, 0)), (R + .05) * np.cos(a) * np.sqrt(np.maximum(1 - (w / R) ** 2, 0))], 1))(.08 + u * 1.75, (v - .5) * .95); g = griglia(fe, 14, 3); g.orienta(); q = g.p[g.t].mean(1); fl = np.sum(np.cross(g.p[g.t[:, 1]] - g.p[g.t[:, 0]], g.p[g.t[:, 2]] - g.p[g.t[:, 0]]) * (q - [0, 3, 0]), 1) < 0; g.t[fl] = g.t[fl][:, ::-1]; g.n = norm(g.p - [0, 3, 0]); P.append(g.col('#2a1f6a').luce(.25))
    for s in (-1, 1): a = np.linspace(.08, 1.83, 14); w = s * .50; k = math.sqrt(1 - (w / R) ** 2); P.append(tubo(np.c_[np.full(14, w), 3.02 + (R + .05) * np.sin(a) * k, (R + .05) * np.cos(a) * k], .07, 6).col('#c9bdf4').mat(METALLO).lucido(.4))
    t = unisci([tornio([(.24, -.6), (.27, .6), (.33, .62), (.33, 1.35), (.36, 1.37), (.36, 1.62), (.30, 1.62), (.28, 1.45), (0, 1.45)], 16, 30).col('#e6b45e', '#ffdf9c').mat(METALLO).lucido(.7), tornio([(0, 1.5), (.28, 1.5)][::-1], 16).col('#9ff0ff').luce(.5).lucido(1.)]); P.append(t.rot('x', 42).tr(0, 4.55, 1.55))
    for i in range(7): a = 360 / 7 * i; P.append(finestra(0, 'arco', .78, 1.20).tr(0, 1.62, R - .03).rot('y', a)) if i else P.append(porta(1.1, 1.8).tr(0, .32, R - .02))
    rng = np.random.default_rng(3)
    for i in range(26): # stelle d'ottone sulla cupola
        a = rng.uniform(0, 6.28); e = rng.uniform(.12, 1.15); 
        if abs((a + math.pi) % (2 * math.pi) - math.pi) < .40: continue
        s = lastra(stella(rng.uniform(.10, .22)), .02, 0, retro=False).col('#ffd98a').luce(.45).mat(PIENO); s.tr(0, 0, R + .005).rot('x', -math.degrees(e)).rot('y', math.degrees(a)).tr(0, 3.02, 0); P.append(s)
    for s in (-1, 1): P.append(orecchio_col(1.45, 1.35, .58, '#7564cf', '#eba6ee', METALLO).lucido(.3).rot('z', -s * 30).tr(s * 1.75, 5.33, .2))
    P.append(lastra(arco(1.15, 180, 360, 14) * [1, .8], .30, .05).rot('x', -90).tr(0, 0, R + .2).col(PIETRA2).mat(ROCCIA, 1.5)); la = lanterna(); [P.append(la.copia().tr(s * .92, 2.05, R + .28)) or P.append(tubo([(s * .92, 2.02, R - .1), (s * .92, 2.08, R + .28)], .022, 6).col('#5b4a86').mat(METALLO)) for s in (-1, 1)]
    m = unisci(P); LUCI['osservatorio'] = [(0, 1.7, R + 1.0, 5., (1, .76, .42), .9)] + [(math.sin(a) * (R + .8), 1.6, math.cos(a) * (R + .8), 3.4, (1, .76, .42), .4) for a in (1.8, 2.7, 3.6, 4.5)]; return ao(m, 3.5, 44, passo=.06, mxs=3)
def tenda(w, d, strisce=8, c0='#ffffff', c1='#ff9fc6'):
    """tendalino a strisce con bordo smerlato; attaccato in alto a z=0, scende verso +z"""
    P = []
    for i in range(strisce):
        x0 = -w / 2 + w / strisce * i; x1 = x0 + w / strisce; n = 5; pr = [(0, 0), (d * .45, -.14), (d * .85, -.34), (d, -.46), (d + .02, -.66)]; V = []; 
        for z, y in pr: V += [(x0, y, z), ((x0 + x1) / 2, y + .02, z + (.02 if y < -.4 else 0)), (x1, y, z)]
        V[-2] = (V[-2][0], V[-2][1] - .10, V[-2][2]); T = []
        for r in range(len(pr) - 1):
            for j in range(2): a = r * 3 + j; T += [[a, a + 3, a + 4], [a, a + 4, a + 1]]
        m = M(V, T, None, np.array(V)[:, [0, 2]]).liscia(60); m.col(c0 if i % 2 else c1); P.append(m)
    m = unisci(P).doppia().mat(STOFFA); return m
def bottega(tipo):
    """sartoria (0) ed emporio (1): facciata larga, vetrina, insegna grande e riconoscibile da lontano"""
    W, D, Hm = 6.2, 4.6, 2.95; P = []; c1, c2, ct = (('#f7dfee', '#fff6fb', '#c65aa8') if tipo == 0 else ('#d9e4f7', '#f4f9ff', '#3f8fb8'))
    b = lastra(rett(W, D, .35, 4), Hm + .3, .06).rot('x', -90).col(c1, c2, (0, Hm)).mat(INTONACO, 2.); P.append(b); P.append(lastra(rett(W + .3, D + .3, .45, 4), .30, .08, seg=2).rot('x', -90).tr(0, -.1, 0).col(PIETRA1, PIETRA2).mat(ROCCIA, 2.))
    # tetto a botte con tegole larghe
    so = .45; pr = [((D / 2 + so) * math.sin(a), Hm + .10 + 1.35 * math.cos(a)) for a in np.linspace(0, math.pi / 2 * .98, 9)]; est = np.array(pr); n2 = normali_prof(est); an = np.r_[est, (est - n2 * .16)[::-1]]; 
    for s in (1, -1): g = lastra(an * [s, 1], W + .7, .05, liscio=40).tr(0, 0, -(W + .7) / 2).rot('y', 90); P.append(g.col(ct).lum(.72).mat(LEGNO, .8))
    sez = np.r_[est * [1, 1] - [0, .06], (est * [-1, 1] - [0, .06])[::-1][:-1]]; P.append(lastra(sez[(sez[:, 1] > Hm - .3)], W - .5, .04, liscio=40).tr(0, 0, -(W - .5) / 2).rot('y', 90).col(c2).mat(INTONACO, 2.))
    for s in (0, 180): f = falda(pr, -(W + .6) / 2, (W + .6) / 2, 6, .54, 5 + s, .02).rot('y', s); f.s[:] = 0; f.c = np.clip(f.c * 2 * hx(ct), 0, 1); P.append(f)
    z = D / 2; P.append(porta(1.15, 1.95).tr(W * .24, .18, z)); P[-1].s[:] = 0; q = P[-1]; tg = q.e[:, 0] == LEGNO; q.c[tg] = np.clip(q.c[tg] * 2 * hx('#a9705a' if tipo == 0 else '#7c6bc0'), 0, 1)
    vx, leg = -W * .19, ('#a9705a' if tipo == 0 else '#7c6bc0'); P.append(lastra(rett(2.72, 1.52, .10, 3), .05, 0).tr(vx, 1.26, z).col('#ffd8a0', '#fff1d4').luce(.42).mat(PIENO))
    for y, h_ in ((.40, .14), (2.02, .12)): P.append(scatola(3.0, h_, .62, .04).tr(vx, y, z + .26).col(leg).mat(LEGNO, .8))
    for sx in (-1, 1): P.append(scatola(.13, 1.52, .56, .035).tr(vx + sx * 1.42, .50, z + .25).col(leg).mat(LEGNO, .8, 1))
    P.append(scatola(2.72, .045, .26, .012).tr(vx, 1.30, z + .15).col(leg).lum(1.1).mat(LEGNO, .8)) if tipo == 1 else None
    P.append(tenda(W - .5, 1.0, 11, '#fffafc', '#f08fc0' if tipo == 0 else '#62bde0').tr(0, Hm + .06, z - .02))
    if tipo == 0: # manichini con sciarpa e grande gomitolo in insegna
        for x, c, c2 in ((-.92, '#8f6fe0', '#ffd98a'), (0, '#ff9ac8', '#fff4d8'), (.92, '#4fc0cb', '#ff9a78')): # manichini con vestito e sciarpa
            t = [tornio([(0, .54), (.26, .55), (.24, .70), (.15, .98), (.17, 1.16), (.13, 1.30), (.05, 1.36), (.05, 1.43), (0, 1.44)], 14, 50).col(c).mat(STOFFA, .4), sfera(.15, 12, .14).tr(0, 1.58, 0).col('#f3e3cf').mat(LEGNO, .5), anello(.105, .045, 14, 6, (0, 0, 0)).rot('x', 90).tr(0, 1.38, 0).col(c2).mat(LANA, .3), tubo([(.05, 1.36, .10), (.08, 1.18, .19), (.07, 1.02, .22)], .04, 6).col(c2).mat(LANA, .3)]; P.append(unisci(t).tr(vx + x, .02, z + .24))
        go = [sfera(.62, 22).col('#e471b0', '#ffb3d9').mat(LANA, .5)]; rng = np.random.default_rng(2)
        for i in range(9): ax = norm(rng.normal(size=3)); r = anello(.625, .035, 26, 5); u = norm(np.cross([0, 0, 1], ax)); r.rot(u, math.degrees(math.acos(np.clip(ax[2], -1, 1)))); go.append(r.col('#ff9fd0', '#ffd6ea').mat(LANA, .3))
        g = unisci(go); P.append(g.tr(-W * .19, Hm + 1.75, z - .15)); [P.append(tubo([(-W * .19 + s * .75, Hm + 1.1, z - .1 + .25), (-W * .19 - s * .75, Hm + 2.55, z - .1 + .25)], [.045, .03], 7).col('#f3d9a8').mat(LEGNO, .4)) for s in (-1, 1)]; [P.append(sfera(.09, 10).tr(-W * .19 - s * .77, Hm + 2.58, z + .15).col('#ffcf5e').lucido(.5)) for s in (-1, 1)]
    else: # ingranaggio in insegna, casse e barili
        n = 9; q = []; [q.extend([(.52 * math.cos(b0), .52 * math.sin(b0)), (.70 * math.cos(b0 + .09), .70 * math.sin(b0 + .09)), (.70 * math.cos(b0 + .30), .70 * math.sin(b0 + .30)), (.52 * math.cos(b0 + .39), .52 * math.sin(b0 + .39))]) for b0 in np.arange(n) * 2 * math.pi / n]; P.append(lastra(np.array(q), .24, .04, [arco(.24, 0, 360, 18)[:-1][::-1]], liscio=20, seg=2).tr(-W * .19, Hm + 1.55, z - .1).col('#e0a04c', '#ffd68c').mat(METALLO, 1.).lucido(.55)); P += [q.tr(vx, 0, z + .16) for q in merce()]; P.append(cassa(.62).tr(-2.62, .0, z + .95)); P.append(cassa(.5).rot('y', 20).tr(-2.55, .62, z + .92)); P.append(barile().tr(2.62, 0, z + .55))
    for x in (-W / 2 + .1, W / 2 - .1): P.append(lanterna().tr(x, Hm - .42, z + .30)); P.append(tubo([(x, Hm - .45, z - .1), (x, Hm - .40, z + .3)], .022, 6).col('#5b4a86').mat(METALLO))
    for s in (-1, 1): P.append(orecchio_col(1.4, 1.25, .55, ct, '#ffd0e2').rot('z', -s * 14).tr(s * (W / 2 - .5), Hm + 1.2, .1))
    P.append(camino(1.0).tr(W * .22, Hm + .8, -D * .22)); m = unisci(P); n = ['sartoria', 'emporio'][tipo]; LUCI[n] = [(-W * .19, 1.2, z + .9, 4.2, (1, .80, .50), .95), (W / 2 - .1, 1.8, z + .5, 3.6, (1, .74, .40), .7), (-W / 2 + .1, 1.8, z + .5, 3.6, (1, .74, .40), .7)]; return ao(m, 3.0, 44, passo=.04, mxs=3, forza=.80, liscio=1)
def merce():
    """oggetti in vetrina: lampada a stella, pianta, ampolle, libri, gomitolo, orologio"""
    P = []; amp = lambda x, y, c, k=1.: P.append(tornio([(0, 0), (.09, .01), (.13, .09), (.11, .18), (.045, .23), (.045, .31), (.06, .33), (0, .33)], 12, 50).sc(k).tr(x, y, 0).col(c).luce(.12).lucido(.8))
    amp(-1.10, .54, '#ff8fc4', 1.2); amp(-.78, .54, '#7fe3f0', 1.); amp(-.50, .54, '#c39bff', 1.3)
    P.append(tornio([(.0, 0), (.13, 0), (.16, .20), (.17, .22), (0, .21)], 12, 40).tr(.05, .54, 0).col('#e08a68', '#f3b08f').mat(INTONACO)); [P.append(Pi.fogliolina(.32, .13, 35 + 12 * (i % 3), i * 51).doppia().tr(.05, .74, 0)) for i in range(8)]
    for i, c in enumerate(('#7a5be0', '#ffb45e', '#4fb7a8', '#ff8f9f')): P.append(scatola(.085, .30 - .03 * (i % 2), .20, .012).tr(.48 + .095 * i, .54, 0).col(c).mat(CARTA))
    P.append(tornio(raccorda([(0, 0), (.13, .0), (.13, .03), (.03, .06), (.025, .30)], .01, 2), 10, 30).tr(1.12, .54, 0).col(OTTONE).mat(METALLO).lucido(.5)); P.append(lastra(stella(.24, .11, 5), .12, .04).tr(1.12, 1.02, -.06).col('#ffe08f').luce(.8))
    P.append(anello(.17, .035, 18, 6).tr(-.95, 1.54, 0).col(OTTONE).mat(METALLO).lucido(.5)); P.append(lastra(arco(.16, 0, 360, 18)[:-1], .04, 0).tr(-.95, 1.54, -.03).col('#fff8ea')); P.append(tubo([(-.95, 1.64, .03), (-.95, 1.54, .03), (-.88, 1.50, .03)], .012, 5).col('#4a3f7a')); P.append(sfera(.16, 14).tr(-.45, 1.51, 0).col('#ff9fd0').mat(LANA, .3)); amp(.02, 1.345, '#ffd75e', .95); P.append(scatola(.34, .22, .22, .03, 1).tr(.45, 1.345, 0).col('#8fd8c8').mat(CARTA)); P.append(scatola(.36, .05, .24, .015).tr(.45, 1.545, 0).col('#ff9f7a').mat(CARTA)); amp(.95, 1.345, '#8fb4ff', 1.05); return P
def cassa(s=.6): P = [scatola(s, s, s, .02).col('#b58a6b', '#cfa483').mat(LEGNO, .5)]; k = .07; [P.append(scatola(s + .03, k, k, .012).tr(0, y, z).col('#8c6552').mat(LEGNO, .5)) for y in (0, s - k) for z in (-s / 2, s / 2)]; [P.append(scatola(k, s, k, .012).tr(x, 0, z).col('#8c6552').mat(LEGNO, .5, 1)) for x in (-s / 2, s / 2) for z in (-s / 2, s / 2)]; return unisci(P)
def barile(r=.32, h=.78): P = [tornio([(0, .02), (r * .82, .02), (r * .86, .05), (r, h * .5), (r * .86, h - .03), (r * .82, h - .03), (r * .80, h - .07), (0, h - .07)], 18, 30).col('#9b6f56', '#c3947a').mat(LEGNO, .5)]; [P.append(tornio([(q, y), (q + .015, y + .01), (q + .015, y + .06), (q, y + .07)], 18, 30).col('#6d5f9e').mat(METALLO).lucido(.4)) for y, q in ((.12, r * .92), (h - .22, r * .92))]; return unisci(P)
def lampione(h=2.35):
    P = [tornio(raccorda([(.20, 0), (.20, .08), (.12, .16), (.07, .30), (.055, h * .8)], .03, 2), 10, 30).col('#4f4385', '#7a6bb8').mat(METALLO).lucido(.35)]; c = curva([(0, h * .78, 0), (.02, h * .96, 0), (.18, h * 1.06, 0), (.36, h * 1.01, 0), (.40, h * .92, 0)], 5); P.append(tubo(c, .035, 7).col('#7a6bb8').mat(METALLO).lucido(.35)); P.append(lanterna(.40).sc(1.25).tr(.40, h * .92 + .01, 0))
    for s in (-1, 1): e = lastra([(0, 0), (.075, 0), (.052, .11)], .03, .008).tr(s * .045 - .0375, h * .79, -.015); P.append(e.col('#7a6bb8').mat(METALLO))
    LUCI['lampione'] = [(.40, h * .75, 0, 5.4, (1, .76, .42), 1.)]; return ao(unisci(P), 1., 32, passo=.01, mxs=2)
def paletto_luce(h=.62): P = [tornio(raccorda([(.10, 0), (.10, .05), (.055, .10), (.05, h * .62)], .02, 2), 8, 30).col('#5b4a86', '#7f6cb4').mat(METALLO), tornio([(.085, h * .62), (.10, h * .66), (.10, h * .92), (.085, h * .95)], 10, 30).col('#ffd88f').luce(1.), tornio([(.12, h * .94), (.13, h * .96), (.03, h * 1.10), (0, h * 1.11)], 10, 30).col('#5b4a86').mat(METALLO)]; LUCI['paletto'] = [(0, h * .8, 0, 3.0, (1, .78, .46), .75)]; return ao(unisci(P), .6, 32, passo=.004, mxs=2)
def panchina(): P = []; [P.append(scatola(1.55, .055, .13, .02).tr(0, .42, z).col('#a87a5f', '#c99a7b').mat(LEGNO, .7)) for z in (-.16, 0, .16)]; [P.append(scatola(1.55, .13, .05, .02).rot('x', -14).tr(0, y, -.27 - (y - .5) * .24).col('#a87a5f', '#c99a7b').mat(LEGNO, .7)) for y in (.56, .74)]; [P.append(tubo(curva([(x, 0, .22), (x, .40, .20), (x, .41, -.18), (x, .92, -.36)], 4), .035, 6).col('#5b4a86').mat(METALLO).lucido(.3)) or P.append(tubo([(x, .40, -.16), (x, 0, -.26)], .035, 6).col('#5b4a86').mat(METALLO)) for x in (-.66, .66)]; return ao(unisci(P), .9, 40, passo=.01, mxs=2)
def staccionata(l=2.0):
    P = [] # paletti a punta di gatto
    for i in range(5): x = -l / 2 + l / 5 * (i + .5); q = np.array([(-.11, 0), (.11, 0), (.11, .60), (.075, .74), (.03, .63), (-.03, .63), (-.075, .74), (-.11, .60)]); P.append(lastra(q, .06, .014).tr(x, 0, -.03).col('#e9ddf8', '#ffffff').mat(LEGNO, .5, 1))
    for y in (.20, .46): P.append(scatola(l, .07, .05, .015).tr(0, y, -.055).col('#d6c8ee').mat(LEGNO, .6))
    return ao(unisci(P), .7, 40, passo=.01, mxs=2)
def ponte_corda(L=15.0, larg=1.7, calo=.55):
    """passerella di assi con corde e lanterne, da (0,0,0) a (0,0,L); la fisica usa la stessa curva"""
    y = lambda z: -calo * 4 * (z / L) * (1 - z / L); P = []; n = int(L / .34); rng = np.random.default_rng(3)
    for i in range(n): z = (i + .5) * L / n; inc = math.degrees(math.atan(-calo * 4 / L * (1 - 2 * z / L))); P.append(scatola(larg + rng.uniform(-.06, .06), .07, L / n * .86, .018).rot('x', -inc).rot('y', rng.normal(0, 1.)).tr(rng.uniform(-.02, .02), y(z) - .07, z).col(*(('#a5785f', '#c99b7d') if i % 3 else ('#94695a', '#b98b72'))).mat(LEGNO, .6))
    Z = np.linspace(0, L, 25)
    for s in (-1, 1):
        x = s * (larg / 2 + .02); P.append(tubo(np.c_[np.full(25, x), [y(z) - .09 for z in Z], Z], .035, 5).col('#d9c3a4').mat(LANA, .3)); P.append(tubo(np.c_[np.full(25, x), [y(z) * .82 + .84 for z in Z], Z], .032, 5).col('#e4d0b2').mat(LANA, .3))
        for i in range(1, 12): z = L / 12 * i; P.append(tubo([(x, y(z) - .07, z), (x, y(z) * .82 + .84, z)], .018, 4, False).col('#e4d0b2').mat(LANA, .3))
        for z in (0, L): P.append(tornio(raccorda([(.15, -.5), (.15, .06), (.11, .12), (.10, 1.22), (.14, 1.26), (.14, 1.34), (0, 1.40)], .02, 2), 10, 30).tr(x, 0, z).col('#8a624f', '#b98a6c').mat(CORTECCIA, .8)); P.append(lanterna().tr(x + s * .22, 1.22, z)); P.append(tubo([(x, 1.18, z), (x + s * .22, 1.24, z)], .018, 5).col('#5b4a86').mat(METALLO))
        for z in (L * .25, L * .5, L * .75): P.append(lanterna(.28).sc(.8).tr(x, y(z) * .82 + .84, z))
    LUCI['ponte'] = [(s * 1.05, .95, z, 3.8, (1, .74, .40), .75) for s in (-1, 1) for z in (0, L)] + [(0, .4, z, 3.0, (1, .76, .44), .5) for z in (L * .25, L * .5, L * .75)]; return ao(unisci(P), 1.2, 32, False, passo=.02, mxs=2)
def ponte_pietra(L=6.2, larg=2.7, alza=.75):
    n = 18; Z = np.linspace(-L / 2, L / 2, n + 1); y = lambda z: alza * np.cos(z / L * math.pi) ** 1.0; est = np.r_[np.c_[Z, y(Z)]]; r = L / 2 - .95; int_ = [(r * math.cos(a), -.95 + 1.22 * math.sin(a)) for a in np.linspace(0, math.pi, 14)]; sez = np.r_[est, [(L / 2, -.95)], int_, [(-L / 2, -.95)]]; P = [lastra(sez, larg, .05, liscio=40).tr(0, 0, -larg / 2).rot('y', -90).col(PIETRA1, PIETRA2, (-.9, .7)).mat(ROCCIA, 2.)]; g = griglia(lambda u, v: np.stack([(u - .5) * (larg - .3), y((v - .5) * L) + .02, (v - .5) * L], 1), 1, n, uv=(larg / 1.8, L / 1.8)); g.n = np.abs(g.n); q = g.p[g.t]; fl = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])[:, 1] < 0; g.t[fl] = g.t[fl][:, ::-1]; P.append(g.col('#d8cdf0').mat(LASTRE))
    for s in (-1, 1):
        mu = np.r_[est + [0, .46], (est + [0, -.05])[::-1]]; P.append(lastra(mu, .26, .05, liscio=40, seg=2).tr(0, 0, -.13).rot('y', -90).tr(s * (larg / 2 - .06), 0, 0).col('#a99cd8', '#d9d0f4').mat(ROCCIA, 1.6))
        for z in (-L / 2, L / 2): P.append(scatola(.44, .92, .44, .07, 2).tr(s * (larg / 2 - .06), -.22, z).col('#a99cd8', '#e2daf8').mat(ROCCIA, 1.4)); P.append(paletto_luce(.52).tr(s * (larg / 2 - .06), .68, z))
    LUCI['ponte_pietra'] = [(s * larg / 2, 1.0, z, 3.4, (1, .76, .42), .7) for s in (-1, 1) for z in (-L / 2, L / 2)]; return ao(unisci(P), 1.6, 40, False, passo=.04, mxs=2)
def molo(L=11., larg=2.3):
    P = []; n = int(L / .30); rng = np.random.default_rng(5)
    for i in range(n): P.append(scatola(larg + rng.uniform(-.08, .08), .075, L / n * .88, .018).tr(rng.uniform(-.02, .02), -.075, (i + .5) * L / n).col(*(('#b08a72', '#d3ae92') if i % 4 else ('#9c7763', '#c39b82'))).mat(LEGNO, .6))
    for s in (-1, 1):
        P.append(scatola(.12, .16, L, .02).tr(s * (larg / 2 - .16), -.235, L / 2).col('#8a624f').mat(LEGNO, .7))
        for z in np.arange(.4, L + .1, 2.55): P.append(tornio(raccorda([(.13, -3.4), (.13, .30), (.10, .36), (0, .38)], .03, 2), 9, 30).tr(s * (larg / 2 + .02), 0, z).col('#7d5a4a', '#b28870').mat(CORTECCIA, .8)); P.append(tornio([(.137, .10), (.15, .12), (.15, .20), (.137, .22)], 9, 30).tr(s * (larg / 2 + .02), 0, z).col('#efe2ca').mat(LANA, .3))
    for s in (-1, 1): P.append(paletto_luce(.55).tr(s * (larg / 2 + .02), .37, L - .5 if L > 5 else L))
    LUCI['molo'] = [(s * 1.1, .8, L - .4, 3.8, (1, .76, .42), .9) for s in (-1, 1)]; return ao(unisci(P), 1.2, 32, False, passo=.03, mxs=2)
from numba import njit
@njit(cache=True, fastmath=True)
def _piani(P, G, C, D, N, R, k):
    for i in range(len(P)):
        g = G[i]
        for j in range(len(C)):
            a = P[i, 0] - C[j, 0]; b = P[i, 1] - C[j, 1]; c = P[i, 2] - C[j, 2]; q = a * a + b * b + c * c
            if q > R[j] * R[j]: continue
            d = a * N[j, 0] + b * N[j, 1] + c * N[j, 2] + D[j]; l = R[j] - math.sqrt(q); d = min(d, l); h = max(k - abs(g - d), 0.) / k; g = max(g, d) + h * h * k * .25
        G[i] = g
    return G
def roccia_piani(f, lo, hi, vx, piani, taglio, raggio, quota=.12, seme=1, k=.10, blocchi=.55):
    """roccia "giocattolo": forma morbida tagliata da piani larghi, con gli spigoli smussati"""
    rng = np.random.default_rng(seme); m0 = scolpisci(f, lo, hi, vx * 1.8); q = m0.p[m0.t]; ar = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1); i = rng.choice(len(ar), piani, p=ar / ar.sum()); C = q[i].mean(1); N = norm(m0.n[m0.t[i]].mean(1)); B = norm(np.round(N * 1.6) / 1.6 + 1e-3); N = norm(N * (1 - blocchi) + B * blocchi + rng.normal(0, .10, N.shape)); D = rng.uniform(taglio * .35, taglio, piani); R = rng.uniform(raggio * .7, raggio, piani)
    g = lambda p: _piani(np.ascontiguousarray(p, 'f8'), np.ascontiguousarray(f(p), 'f8').copy(), C, D, N, R, k); m = scolpisci(g, lo, hi, vx); m.n = gradn(g, m.p, vx * .9); m.semplifica(quota, .03, .5); return m
def muschio(m, soglia=.62, y0=-9e9, su=.035, c0='#1d5a78', c1='#3f9fb4'):
    """i piani rivolti in alto diventano prato (pezzo separato: gli strati di texture non si mescolano)"""
    n = m.n[m.t].mean(1)[:, 1]; y = m.p[m.t].mean(1)[:, 1]; s = (n > soglia) & (y > y0)
    if not s.any(): return [m]
    b = m.copia(); b.t = m.t[s]; b.p = b.p + b.n * su + [0, su, 0]; b.n = norm(b.n + [0, .6, 0]); rng = np.random.default_rng(2); b.c = misto(c0, c1, .3 + .5 * rng.random(len(b.p))); b.mat(ERBA); b.u = b.p[:, [0, 2]] * .25; return [m, b.pulisci()]
def vene(m, seme=1, n=7, passi=26, largo=.05, su=.012, c='#c06bff', alto=(.2, 9)):
    """vene luminose: percorsi che camminano sulla superficie, appoggiati di poco sopra"""
    rng = np.random.default_rng(seme); R = Raggi(m.p, m.t); q = m.p[m.t]; ar = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1); ce = q.mean(1); fn = norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])); ok = (ce[:, 1] > alto[0]) & (ce[:, 1] < alto[1]); w = ar * ok; from scipy.spatial import cKDTree; K = cKDTree(ce); out = []
    for _ in range(n):
        i = rng.choice(len(ce), p=w / w.sum()); p = ce[i].copy(); P = [p + fn[i] * su]; N = [fn[i]]; d = np.array([rng.normal() * .5, -1., rng.normal() * .5]); passo = .16
        for k in range(passi):
            nn = N[-1]; t = d - nn * (d @ nn); t = norm(t + rng.normal(size=3) * .55); p2 = p + t * passo; dd, j = K.query(p2, 6); n2 = norm(fn[j].mean(0)); c0 = ce[j[0]]; p2 = p2 - fn[j[0]] * ((p2 - c0) @ fn[j[0]])
            if p2[1] < alto[0] - .3 or np.linalg.norm(p2 - p) > passo * 2.4: break
            p = p2; P.append(p + n2 * su); N.append(n2)
        if len(P) < 5: continue
        P = np.array(P); N = np.array(N); T = norm(np.gradient(P, axis=0)); S = norm(np.cross(T, N)); k = len(P); L = largo * np.sin(np.linspace(.35, math.pi - .1, k)) * rng.uniform(.7, 1.3); V = np.concatenate([P - S * L[:, None], P + N * largo * .25, P + S * L[:, None]]); a = np.arange(k - 1); TT = np.concatenate([np.c_[a, a + 1, a + 1 + k], np.c_[a, a + 1 + k, a + k], np.c_[a + k, a + k + 1, a + k + 1 + k], np.c_[a + k, a + k + 1 + k, a + 2 * k]]); g = M(V, TT, np.concatenate([N, N, N])); g.orienta(); out.append(g.col(c).luce(.95).mat(PIENO).lucido(.3))
    return unisci(out) if out else None
def arco_rift():
    """il grande arco di roccia con le vene luminose: piedi a x=-9 (nel lago) e x=+9 (riva)"""
    C = np.array([[-9.6, -3.2, .2], [-8.9, .8, .1], [-7.0, 4.6, -.1], [-3.6, 7.2, -.2], [0.4, 8.1, 0], [4.4, 7.3, .2], [7.6, 4.8, .2], [9.2, 1.0, 0], [9.6, -2.6, -.2]]); R = [2.9, 2.15, 1.75, 1.5, 1.42, 1.5, 1.85, 2.4, 3.1]; Q = curva(C, 5); rr = np.interp(np.linspace(0, 1, len(Q)), np.linspace(0, 1, len(R)), R)
    def f(p):
        d = np.full(len(p), 1e9)
        for i in range(len(Q) - 1): d = smin(d, dcap(p * [1, 1, 1.15], Q[i], Q[i + 1], rr[i], rr[i + 1]), .25)
        return d
    b = roccia_piani(f, (-13.6, -3.4, -4), (13.8, 11, 4), .17, 110, .42, 3.4, .085, 4, .16, .4); b.col(lambda p, n: misto(misto('#2c2862', '#6259b4', ss(-1, 8, p[:, 1] + n[:, 1] * 2)), '#8d82dc', .55 * ss(.35, .9, n[:, 1]))).mat(ROCCIA, 3.0); v = vene(b, 3, 16, 30, .10, .02, alto=(.4, 9.5)); P = muschio(b, .66, 5.2) + [v]
    LUCI['arco'] = [(-8.6, 1.5, 2.2, 5.5, (.70, .38, 1), .7), (8.6, 2.6, 2.2, 5.5, (.70, .38, 1), .7), (0, .5, 0, 7, (.55, .4, 1), .35)]; m = unisci(P); return ao(m, 6, 40, False, passo=.1, mxs=3, liscio=4)
def guglia(seme=1, H=7., R=1.7):
    rng = np.random.default_rng(seme); inc = rng.normal(0, .05, 2)
    def f(p): y = np.clip(p[:, 1] / H, -.2, 1.2); q = p[:, [0, 2]] - inc * p[:, 1:2] * 2; r = R * (1.02 - .78 * np.clip(y, 0, 1) ** .8); return smax(np.linalg.norm(q, axis=1) - r, p[:, 1] - H, .3) * .8
    m = roccia_piani(f, (-R * 1.7, -.6, -R * 1.7), (R * 1.7, H * 1.08, R * 1.7), .11, 44, .24, 1.9, .06, seme + 20, .12, .3); m.col(lambda p, n: misto(misto('#2a265e', '#5d54ac', ss(0, H, p[:, 1])), '#8d82dc', .5 * ss(.4, .9, n[:, 1]))).mat(ROCCIA, 3.0); v = vene(m, seme, 6, 26, .085, .02, alto=(.3, H)); LUCI['guglia'] = [(0, 1.2, R + .5, 4, (.70, .38, 1), .6)]; return ao(unisci(muschio(m, .7, H * .55) + [v]), 5, 40, passo=.06, mxs=3, liscio=4)
def fontana():
    P = [tornio(raccorda([(2.0, 0), (2.0, .30), (1.94, .46), (1.70, .46), (1.62, .40), (1.60, .16), (0, .14)], .05, 2), 40, 30).col(PIETRA1, PIETRA2, (0, .46)).mat(ROCCIA, 1.6), tornio([(1.62, .34), (0, .34)], 40).col('#4cc6e8').luce(.22).lucido(1.)]; P.append(tornio(raccorda([(.42, .14), (.42, .42), (.24, .62), (.20, 1.0), (.34, 1.14), (.78, 1.30), (.82, 1.40), (.74, 1.42), (.3, 1.32), (0, 1.32)], .05, 2), 28, 30).col(PIETRA1, PIETRA2).mat(ROCCIA, 1.4)); P.append(tornio([(.74, 1.385), (0, 1.385)], 28).col('#62d6f2').luce(.3).lucido(1.))
    g = tubo(np.c_[.30 * np.cos(np.linspace(.6, 5.4, 18)), np.linspace(1.72, 1.98, 18), .30 * np.sin(np.linspace(.6, 5.4, 18))], [.02, .10, .12, .10, .02], 10); P.append(g.col('#ffd98a', '#fff0c0').luce(.45).mat(METALLO).lucido(.6).rot('x', 90, (0, 1.85, 0))); P.append(sfera(.12, 12).tr(0, 1.86, 0).col('#9ff0ff').luce(.9)); P.append(tornio([(.10, 1.32), (.06, 1.40), (.05, 1.52), (.09, 1.56), (0, 1.58)], 10, 40).col('#ffd98a').mat(METALLO).lucido(.6))
    # gli zampilli si muovono: li disegna js/motore/acqua.js
    LUCI['fontana'] = [(0, 1.0, 0, 4.4, (.35, .75, 1), .55)]; return ao(unisci(P), 1.8, 40, passo=.02, mxs=2)
def bacheca():
    """tabellone dell'andamento: lo schermo (1.9 x 1.2 m, centro a 1.62) lo disegna il gioco"""
    P = [scatola(2.5, 1.72, .16, .06, 1).tr(0, .78, 0).col('#8d6a58', '#b98f77').mat(LEGNO, .8), lastra(rett(2.16, 1.38, .08, 3), .02, 0).tr(0, 1.64, .08).col('#17123a').luce(.2)]; P += [tornio(raccorda([(.10, 0), (.10, 2.35), (.13, 2.39), (.13, 2.46), (0, 2.52)], .02, 2), 10, 30).tr(s * 1.26, 0, 0).col('#8a624f', '#b98a6c').mat(CORTECCIA, .8) for s in (-1, 1)]
    pr = [(0, 2.92), (.16, 2.88), (.34, 2.74), (.50, 2.52)]; 
    for s in (0, 180): f = falda(pr, -1.55, 1.55, 3, .44, 3 + s, .01).rot('y', s); f.s[:] = 0; f.c = np.clip(f.c * 2 * hx('#7a5be0'), 0, 1); P.append(f)
    P.append(lastra(np.array([(-.5, 2.46), (.5, 2.46), (0, 2.90)]), 2.6, .02).tr(0, 0, -1.3).rot('y', 90).col('#8d6a58').mat(LEGNO, .8)); 
    for s in (-1, 1): o = orecchio_col(.72, .70, .30, '#7a5be0', '#ffb7da'); P.append(o.rot('z', -s * 14).tr(s * 1.05, 2.66, .02)); P.append(lanterna(.28).sc(.9).tr(s * 1.52, 2.36, .12)); P.append(tubo([(s * 1.26, 2.34, .05), (s * 1.52, 2.38, .12)], .018, 5).col('#5b4a86').mat(METALLO))
    LUCI['bacheca'] = [(0, 1.2, .8, 3.8, (.8, .6, 1), .8)]; return ao(unisci(P), 1.6, 40, passo=.02, mxs=2)
def palco():
    P = [lastra(arco(3.3, 0, 360, 36)[:-1], .55, .06, seg=2).rot('x', -90).col('#8d6a58', '#b98f77').mat(LEGNO, 1.)]; n = 15
    for i in range(n): x = -3.1 + 6.2 / n * (i + .5); l = 2 * math.sqrt(max(3.12 ** 2 - x * x, .1)); P.append(scatola(6.2 / n * .93, .06, l, .015).tr(x, .54, 0).col(*(('#b98a6e', '#d9b295') if i % 2 else ('#a97c62', '#cda488'))).mat(LEGNO, .7, 1))
    f = lambda u, v: (lambda a, e: np.stack([3.35 * np.sin(a) * np.cos(e), .60 + 3.05 * np.sin(e), -3.35 * np.cos(a) * np.cos(e) + .4], 1))((u - .5) * math.pi * .98, v * math.pi / 2); g = griglia(f, 26, 9); g2 = g.copia(); g2.t = g2.t[:, ::-1]; g2.n = -g2.n; est = unisci([g, g2]); st = lambda p, n: np.where((np.floor((np.arctan2(p[:, 0], -(p[:, 2] - .4)) / math.pi + .5) * 9) % 2 == 0)[:, None], hx('#a07cf2'), hx('#fff3fb')); P.append(est.col(st).mat(STOFFA)); 
    for i in range(10): a = (i / 9 - .5) * math.pi * .98; q = np.array([[3.38 * math.sin(a) * math.cos(e), .60 + 3.08 * math.sin(e), -3.38 * math.cos(a) * math.cos(e) + .4] for e in np.linspace(0, math.pi / 2, 9)]); P.append(tubo(q, .045, 5).col(OTTONE).mat(METALLO).lucido(.5))
    Q = np.array([[3.38 * math.sin(a), .62 + 0 * a, -3.38 * math.cos(a) + .4] for a in np.linspace(-math.pi * .49, math.pi * .49, 20)]); fr = np.array([[3.38 * math.cos(e), .60 + 3.08 * math.sin(e), .4] for e in np.linspace(0, math.pi, 25)]); P.append(tubo(fr, .11, 8).col('#f2c263').mat(METALLO).lucido(.5))
    for i in range(13): e = math.pi * (i + .5) / 13; P.append(sfera(.10, 8).tr(3.38 * math.cos(e), .60 + 3.08 * math.sin(e), .52).col('#ffe0a0').luce(1.))
    for s in (-1, 1): o = orecchio_col(1.3, 1.25, .5, '#7d5fe0', '#ffb7da'); P.append(o.rot('z', -s * 32).tr(s * 1.95, 2.95, .35)); P.append(scatola(.62, 1.05, .52, .06, 1).tr(s * 2.45, .60, .35).col('#3a3166', '#5b4e93').mat(PIENO)); P.append(tornio([(.0, 0), (.20, .02), (.22, .05)][::-1], 14).rot('x', 90).tr(s * 2.45, 1.25, .62).col('#8f7fe0').lucido(.4)); P.append(tornio([(.0, 0), (.13, .02), (.15, .05)][::-1], 14).rot('x', 90).tr(s * 2.45, .86, .62).col('#8f7fe0').lucido(.4))
    for i in range(2): P.append(lastra(arco(1.1 - .22 * i, 180, 360, 12) * [1, .5], .18 * (i + 1), .03).rot('x', -90).tr(0, 0, 3.18).col('#b98a6e').mat(LEGNO, .8))
    LUCI['palco'] = [(0, 1.8, 1.4, 5.5, (1, .72, .62), 1.)]; return ao(unisci(P), 2.0, 40, passo=.05, mxs=2, forza=.42)
def soglia():
    """la Soglia: anello di pietra con due orecchie; dentro il gioco accende il portale"""
    P = [anello(1.95, .34, 40, 12).tr(0, 2.25, 0).col(lambda p, n: misto('#7d70bd', '#cfc3f0', ss(0, 4.4, p[:, 1]))).mat(ROCCIA, 1.6), anello(1.60, .05, 40, 6).tr(0, 2.25, .18).col('#a6f4ff').luce(1.), anello(1.60, .05, 40, 6).tr(0, 2.25, -.18).col('#a6f4ff').luce(1.), lastra(arco(2.7, 0, 360, 36)[:-1], .24, .06, seg=2).rot('x', -90).tr(0, -.02, 0).col(PIETRA1, PIETRA2).mat(ROCCIA, 1.8), lastra(arco(2.1, 0, 360, 36)[:-1], .14, .04, seg=2).rot('x', -90).tr(0, .20, 0).col(PIETRA2).mat(LASTRE, 1.8)]
    for i in range(12): a = 2 * math.pi / 12 * i; s = lastra(stella(.15, .055), .05, .01, retro=False); P.append(s.tr(1.95 * math.cos(a), 2.25 + 1.95 * math.sin(a), .32).col('#c9f7ff').luce(.9)); P.append(s.copia().rot('y', 180).tr(3.9 * math.cos(a) * 0, 0, 0).col('#c9f7ff').luce(.9))
    for s in (-1, 1): o = orecchio_col(1.2, 1.2, .5, '#a497dc', '#c79bff'); P.append(o.rot('z', -s * 34).tr(s * 1.45, 3.72, 0)); c = Pi.cristallo(1.2, .24, 6, 3 + s, (8 * s, 6)); P.append(c.tr(s * 2.45, .1, .5)); P.append(Pi.cristallo(.7, .17, 6, 5 + s, (18 * s, -8)).tr(s * 2.75, .1, .15))
    LUCI['soglia'] = [(0, 1.8, 1.2, 5., (.40, .82, 1), .9), (0, 1.8, -1.2, 5., (.40, .82, 1), .9)]; return ao(unisci(P), 2., 40, passo=.03, mxs=2)
def capsula():
    """navicella-taxi dei viaggiatori: qui arrivano gli altri giocatori"""
    P = [lastra(arco(2.9, 0, 360, 40)[:-1], .22, .05, seg=2).rot('x', -90).col('#9a8dd4', '#cfc5ee').mat(METALLO, 1.6), tornio([(2.62, .22), (2.72, .235), (2.72, .255), (2.62, .27)], 40, 30).col('#ffd58a').luce(.9)]; b = tornio(raccorda([(0, .75), (.95, .82), (1.55, 1.35), (1.62, 2.0), (1.35, 2.75), (.72, 3.28), (0, 3.45)], [0, .3, .4, .4, .5, .4, 0], 4), 36, 60).col(lambda p, n: misto('#d8cdf6', '#ffffff', ss(.8, 3.2, p[:, 1]))).mat(PIENO).lucido(.75); P.append(b); P.append(tornio([(1.60, 1.42), (1.655, 1.48), (1.665, 1.62), (1.625, 1.70)], 36, 30).col('#7d5fe0').lucido(.6))
    v = griglia(lambda u, w: (lambda a, y: np.stack([np.interp(y, [1.35, 2.0, 2.75, 3.1], [1.585, 1.655, 1.385, 1.0]) * np.sin(a), y, np.interp(y, [1.35, 2.0, 2.75, 3.1], [1.585, 1.655, 1.385, 1.0]) * np.cos(a)], 1))((u - .5) * 1.7, 1.85 + w * .95), 12, 5); v.orienta(); q = v.p[v.t[0]]; 
    if np.cross(q[1] - q[0], q[2] - q[0]) @ (q.mean(0) * [1, 0, 1]) < 0: v.t = v.t[:, ::-1]; v.n = -v.n
    P.append(v.col('#5fd8f2', '#c8fbff').luce(.5).lucido(1.)); 
    for i in range(3): a = 2 * math.pi / 3 * i + math.pi; g = tubo(curva([(1.1 * math.sin(a), 1.05, 1.1 * math.cos(a)), (1.75 * math.sin(a), .85, 1.75 * math.cos(a)), (1.95 * math.sin(a), .26, 1.95 * math.cos(a))], 4), [.13, .08], 8); P.append(g.col('#7d5fe0').lucido(.5)); P.append(sfera(.24, 12, .10).tr(1.95 * math.sin(a), .26, 1.95 * math.cos(a)).col('#5b46b0').lucido(.4))
    for s in (-1, 1): o = orecchio_col(.95, .92, .38, '#efe8ff', '#ffb7da'); P.append(o.lucido(.6).rot('z', -s * 28).tr(s * .72, 2.98, .05))
    P.append(tubo([(0, 3.4, -.1), (0, 3.95, -.25)], .025, 6).col('#7d5fe0')); P.append(sfera(.09, 10).tr(0, 4.0, -.26).col('#ffd58a').luce(1.)); P.append(lastra(rett(1.1, 1.5, .03), .05, .01).rot('x', -72).tr(0, .55, 2.05).col('#b3a7e2').mat(METALLO, .8)); LUCI['capsula'] = [(0, .8, 2., 4.6, (1, .78, .48), .8)]; return ao(unisci(P), 2., 40, passo=.04, mxs=2)
def cartello(n=2):
    P = [tornio(raccorda([(.07, 0), (.065, 1.55), (.09, 1.58), (0, 1.66)], .02, 2), 8, 30).col('#8a624f', '#b98a6c').mat(CORTECCIA, .8)]
    for i in range(n): s = -1 if i % 2 else 1; q = np.array([(-.12, -.13), (.52, -.13), (.70, 0), (.52, .13), (-.12, .13)]) * [s, 1]; P.append(lastra(q, .06, .015).rot('y', -18 * s + 10 * i).tr(0, 1.34 - .33 * i, .03).col('#c79c7e', '#e6c3a4').mat(LEGNO, .6))
    return ao(unisci(P), .8, 32, passo=.01, mxs=2)
def cassetta_posta():
    b = lastra(portale(.34, .36, 8), .46, .03, seg=2).tr(0, .82, -.23); P = [slot(b, 4, .5).mat(METALLO).lucido(.4), tornio([(.05, 0), (.045, .84)], 8).col('#8a624f', '#b98a6c').mat(CORTECCIA, .8), lastra(portale(.27, .28, 8), .015, 0).tr(0, .85, .232).col('#fff4e0'), scatola(.025, .26, .05, .01).tr(.20, .95, .05).col('#ff6fa5')]; return ao(unisci(P), .6, 32, passo=.004, mxs=2)
def stendardo_palo(): P = [tornio(raccorda([(.13, 0), (.13, .10), (.06, .18), (.05, 3.5), (.09, 3.55), (0, 3.68)], .02, 2), 10, 30).col('#5b4a86', '#8f7fcf').mat(METALLO).lucido(.3), stendardo(1.9, .72).tr(0, 3.30, .10), tubo([(0, 3.33, 0), (0, 3.33, .10)], .025, 5).col(OTTONE)]; return ao(unisci(P), 1.2, 32, passo=.01, mxs=2)
def tutti():
    return dict(casa0=Y.bitcoin, casa1=On.chiave, casa2=Z.etere, casa3=Z.sole, casa4=Z.diamante, cupola=Pz.colonia, osservatorio=Pz.osservatorio, sartoria=Q.negozio, emporio=Q.emporio, lampione=lambda: Y.lampione(), lampione2=lambda: Y.lampione('#d79bff', '#b45cff', (.72, .42, 1.), 'lampione2', 'lumaca'), paletto=Y.paletto, panchina=A.panchina, staccionata=A.staccionata, ponte=A.ponte_luce, ponte_pietra=A.ponte_arco, molo=A.molo, arco=arco_rift, guglia1=lambda: guglia(1), guglia2=lambda: guglia(5, 5.2, 1.5), fontana=A.fontana, bacheca=A.bacheca, portico=A.portico, braciere=A.braciere, vasca=A.vasca, fioriera=A.fioriera, totem1=lambda: A.totem('NCAT', nome='totem1'), totem2=lambda: A.totem('AΓOPA', (A.AMBRA, '#ffd98c'), 3.75, 'totem2'), totem3=lambda: A.totem('HODL', (A.CIANO, '#b48aff'), nome='totem3'), totem4=lambda: A.totem('GM', (A.ROSA, A.AMBRA), 2.2, 'totem4'), isola1=lambda: A.isola(1), isola2=lambda: A.isola(2), isola3=lambda: A.isola(3), palco=Pz.palco, soglia=Pz.soglia, capsula=Pz.capsula, cartello=A.cartello, posta=A.cassetta_posta, stendardo=A.stendardo_palo, cassa=A.cassa, barile=A.barile)
GRANDI = ('casa0', 'casa1', 'casa2', 'casa3', 'casa4', 'cupola', 'osservatorio', 'sartoria', 'emporio', 'arco', 'ponte', 'ponte_pietra', 'molo', 'palco', 'soglia', 'capsula', 'portico', 'fontana', 'isola1', 'isola2')
def dentro(m, d=.045): m.p = m.p - m.n * d; return m # la sagoma d'ombra sta appena sotto la superficie vera
def senza(m, d):
    """toglie i pezzi staccati più piccoli di d metri: da lontano non si vedono"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    _, q = np.unique(np.round(m.p, 4), axis=0, return_inverse=True); q = q.ravel(); t = q[m.t]; n = q.max() + 1; e = np.r_[t[:, :2], t[:, 1:]]; _, g = cc(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), False); g = g[q]; k = g.max() + 1; lo = np.full((k, 3), 9e9); hi = -lo; np.minimum.at(lo, g, m.p); np.maximum.at(hi, g, m.p); return pezzo(m, (np.linalg.norm(hi - lo, axis=1) > d)[g[m.t[:, 0]]])
def cuoci(n):
    """un modello con i suoi livelli di dettaglio; torna anche luci, vetri e ologrammi, perché si lavora in più processi"""
    import time
    t = time.time(); m = tutti()[n](); L = [m]
    if n in Y.EDIFICI:
        for g, a, b in ((.13, (8000, .07, .16), (2600, .012)), (.55, (2400, .30, .10, 38, 2, 16), (700, .06))): x = senza(m, g); f = x.e[x.t[:, 0], 2] >= .9; L.append(unisci([pezzo(x, ~f).snello(*a), pezzo(x, f).snello_luci(*b)])) # muri da una parte, tubi accesi dall'altra: così le luci restano intere anche da lontano
        L.append(dentro(senza(m, .5).grezzo(700)))
    elif len(m.t) > 700: L += [m.copia().semplifica(.30, .035, .25), m.copia().semplifica(.075, .20, .06), dentro(m.copia().grezzo(700 if len(m.t) > 5000 else 260))]
    elif len(m.t) > 180: L += [m.copia().semplifica(.35, .10, .10), m.copia().grezzo(70)]
    return n, L, {**LUCI, **Y.LUCI}.get(n), Y.VETRO.get(n), Y.OLO.get(n), time.time() - t
def kit(P, solo=None):
    from multiprocessing import Pool; N = [n for n in tutti() if not solo or n in solo]; peso = lambda n: -(n in GRANDI)
    with Pool(4) as pool: R = {r[0]: r for r in pool.imap_unordered(cuoci, sorted(N, key=peso))}
    for n in N:
        _, L, lu, ve, ol, t = R[n]; P.mesh(n, *L, om=len(L) - 1) # l'ultimo livello serve solo per le ombre
        if lu: LUCI[n] = lu
        if ve is not None: P.mesh(n + '_v', ve)
        if ol: Y.OLO[n] = ol
        print(f'{n:14s} {[len(x.t) for x in L]}  {t:.1f}s', flush=True)
    return P
if __name__ == '__main__':
    import sys
    P = Pacco(); kit(P, sys.argv[2:] or None); P.mesh('armilla1', A.armilla(), A.armilla(n=28, leggera=True)); P.mesh('armilla2', A.armilla(1.64, .055, A.VIOLA), A.armilla(1.64, .055, A.VIOLA, 32, True)); P.dati('occhi', A.occhi(), y=A.SFERA_Y, r=A.SFERA_R); [P.mesh(n, m) for n, m in Y.ologrammi().items()]; P.dati('olo', np.zeros(1, 'u1'), tab=Y.OLO); P.dati('luci', np.array([[list(LUCI).index(k), *l[:4], *l[4], l[5]] for k in LUCI for l in LUCI[k]], 'f4'), nomi=list(LUCI)); print(P.scrivi(sys.argv[1]))
