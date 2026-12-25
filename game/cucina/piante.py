# Giardini del Rift: alberi in fiore con rami veri, glicini che pendono accesi, cipressi, siepi potate, fiori, fili d'erba con la punta luminosa, funghi, cristalli, massi.
# I colori delle chiome sono "a sfumatura": slot 10 = mescola tinta scura/tinta chiara, così lo stesso albero esiste in più colori.
from forme import *
TRONCO0, TRONCO1 = '#231b40', '#6d5a92'
def _scuro(m, t): m.c = np.repeat(np.clip(np.asarray(t, 'f8'), 0, 1).reshape(-1, 1), 3, 1); m.s[:] = 10; return m
def sway(m, y0, y1, k=1.): return m.vento(lambda p: k * np.clip((p[:, 1] - y0) / (y1 - y0), 0, 1) ** 1.3)
def uvfacce(m, scala):
    """coordinate di texture scelte faccia per faccia (asse dominante): niente stirature dove la superficie gira"""
    q = m.p[m.t]; f = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); k = np.argmax(np.abs(f), 1); n = len(m.p); key = (m.t + n * k[:, None]).ravel(); u, inv = np.unique(key, return_inverse=True); src = u % n; ax = u // n
    for a in m.CAMPI: setattr(m, a, getattr(m, a)[src])
    m.t = inv.reshape(-1, 3); p = m.p; m.u = np.stack([np.where(ax == 0, p[:, 2], p[:, 0]), np.where(ax == 1, p[:, 2], p[:, 1])], 1) / scala + np.c_[ax * .37, ax * .61]; return m
def gemma(r): # lucina a otto facce
    return M(np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) * r, [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]], np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]))
def _ramo(P, r, seg=7, n=5): return tubo(curva(P, n), r, seg, tappi=False).mat(CORTECCIA).col(TRONCO0, TRONCO1, (0, 3.2))
def fusto(h, r, seme=1, piega=.22, seg=10, righe=8):
    """tronco che si torce appena, con la base larga"""
    g = np.random.default_rng(seme); a = g.random() * 6.28; t = np.linspace(0, 1, righe + 1); P = np.c_[piega * np.sin(t * 2.6) * math.cos(a), t * h - .04, piega * np.sin(t * 2.6) * math.sin(a)]; R = r * (1 - .42 * t) + r * .75 * np.exp(-t * h / .16); m = tubo(P, list(R), seg, tappi=False); q = np.arctan2(m.p[:, 2], m.p[:, 0]); m.p[:, [0, 2]] *= (1 + .07 * np.sin(q * 4 + m.p[:, 1] * 3.1))[:, None]; m.mat(CORTECCIA).col(TRONCO0, TRONCO1, (0, h)); return m, P[-1]
def nuvole(P, seme=1, vx=.085, lobi=11, piatto=.34, k=.10):
    """chioma scolpita: cuscini di fiori (x,y,z,raggio) coperti di gobbe più piccole, con il ventre piatto"""
    g = np.random.default_rng(seme); P = np.asarray(P, 'f8'); S = []
    for x, y, z, r in P:
        i = np.arange(lobi) + .5; v = 1 - i / lobi * 1.15; a = i * 2.39996 + g.random() * 6; q = np.sqrt(np.maximum(1 - v * v, 0)); c = np.c_[x + r * .84 * q * np.cos(a), y + r * .60 * v, z + r * .84 * q * np.sin(a)] + g.normal(0, .06 * r, (lobi, 3)); S.append(np.c_[c, r * g.uniform(.30, .44, lobi)])
    S = np.concatenate(S)
    def f(p):
        d = np.full(len(p), 9.)
        for x, y, z, r in P: e = dell(p, (x, y, z), (r, r * .62, r)); d = smin(d, smax(e, (y - r * piatto) - p[:, 1], .10), .16)
        for x, y, z, r in S: d = smin(d, np.sqrt((p[:, 0] - x) ** 2 + (p[:, 1] - y) ** 2 + (p[:, 2] - z) ** 2) - r, k)
        return d
    lo = (P[:, :3] - P[:, 3:] * 1.25).min(0); hi = (P[:, :3] + P[:, 3:] * 1.25).max(0); return scolpisci(f, lo, hi, vx)
def _tinta_chioma(m, scala=.95, luce=.0):
    """chiaro in alto e sulle gobbe, scuro nelle pieghe e sotto; le cime raccolgono un po' di luce propria"""
    y = m.p[:, 1]; y0, y1 = y.min(), y.max(); t = np.clip(.16 + .36 * ss(y0, y1, y) + .34 * np.clip(m.n[:, 1], -.35, 1) + .07 * np.sin(m.p[:, 0] * 3.1 + m.p[:, 2] * 2.3), 0, 1); _scuro(m, t); m.e[:, 2] = luce * ss(.30, .85, t); m.e[:, 0] = FRONDA; m.lucido(.06); return uvfacce(m, scala)
def _morbida(c, B, pallone=.30):
    """normali della scultura intera sul modello alleggerito: con pochi triangoli la chioma resta soffice, senza spigoli"""
    from scipy.spatial import cKDTree
    c.liscia(180); d, i = cKDTree(B.p).query(c.p, k=8); w = 1 / (d + .02); n = norm((B.n[i] * w[:, :, None]).sum(1)); o = c.p - B.p.mean(0); c.n = norm(n * (1 - pallone) + norm(o * [1, 1.35, 1]) * pallone); return c
def _palle(P, B, seg=8):
    """da lontano: un cuscino tondo per nuvola, con le normali della scultura"""
    m = unisci([sfera(r * 1.10, seg, r * .70).tr(x, y + r * .06, z) for x, y, z, r in np.asarray(P, 'f8')[:, :4]]); m.a[:] = 1; return _morbida(m, B, .4)
def petali(m, n, dim, seme=1, tono=.78):
    """petali staccati che sporgono dalla chioma e ne rompono il profilo"""
    g = np.random.default_rng(seme); q = m.p[m.t]; ar = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1); i = g.choice(len(m.t), n, p=ar / ar.sum()); u = g.random((n, 2)); f = u.sum(1) > 1; u[f] = 1 - u[f]; B = np.c_[1 - u.sum(1), u]; P = (q[i] * B[:, :, None]).sum(1); N = norm((m.n[m.t[i]] * B[:, :, None]).sum(1)); X, Y = assi(N); a = g.random(n) * 6.28; X, Y = X * np.cos(a)[:, None] + Y * np.sin(a)[:, None], -X * np.sin(a)[:, None] + Y * np.cos(a)[:, None]; s = (dim * g.uniform(.6, 1.25, n))[:, None]; al = .55
    V = np.stack([P - N * .02, P + X * s * .46 + (Y * .45 + N * al) * s * .55, P + (Y * .8 + N * al * 1.25) * s, P - X * s * .46 + (Y * .45 + N * al) * s * .55], 1); T = (np.array([[0, 1, 2], [0, 2, 3]])[None] + np.arange(n)[:, None, None] * 4).reshape(-1, 3); o = M(V.reshape(-1, 3), T, np.repeat(norm(N + np.array([0, .25, 0])), 4, 0), np.tile([[.5, .1], [.85, .5], [.5, .9], [.15, .5]], (n, 1)) * .10 + np.repeat(g.random((n, 2)), 4, 0)); v = o.p[o.t]; b = np.sum(np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]) * o.n[o.t[:, 0]], 1) < 0; o.t[b] = o.t[b][:, ::-1]; _scuro(o, np.repeat(tono + g.normal(0, .10, n), 4) * np.tile([.55, .95, 1.1, .95], n)); o.mat(FRONDA); return o
def anello_luce(r, y=.035, seg=22, w=.030): # cerchio di luce nell'erba attorno al tronco, del colore dei fiori
    m = tubo(np.array([(r * math.cos(a), y, r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, seg, endpoint=False)]), w, 4, chiuso=True); _scuro(m, np.full(len(m.p), .80)); return m.mat(PIENO).luce(1.)
def _livelli(L, d=2.4, pie=1.2):
    from scipy.spatial import cKDTree
    ao(L[0], d, 56, passo=.01, mxs=3, forza=.92); L[0].a[L[0].e[:, 2] > .9] = 1.; q = cKDTree(np.c_[L[0].p, L[0].n * .25])
    for m in L[1:]: _, i = q.query(np.c_[m.p, m.n * .25], k=6); m.a = L[0].a[i].mean(1); m.a[m.e[:, 2] > .9] = 1.
    return L
def fiorito(seme, P, h, r, tri=(1350, 460, 150), pet=(210, 40, 0), forca=.9, cerchio=.62):
    """albero in fiore: tronco, un ramo per ogni cuscino, chioma a nuvole"""
    P = np.asarray(P, 'f8'); g = np.random.default_rng(seme); B = nuvole(P, seme); L = []
    for l in range(3):
        c = _palle(P, B) if l == 2 else _morbida(B.copia().semplifica(tri[l] / len(B.t), (.12, .25)[l], (.35, .20)[l]), B); _tinta_chioma(c, luce=.30); Q = [c]
        if pet[l]: Q.append(petali(c, pet[l], .085, seme + 5))
        t, cima = fusto(h, r, seme, seg=(9, 6, 4)[l], righe=(8, 4, 2)[l]); Q.append(t)
        for i, (x, y, z, q) in enumerate(P):
            if l == 2 and i > 3: break
            f0 = cima * [1, forca + .10 * (i % 2), 1]; e = np.array([x * .82, y - q * .10, z * .82]); m1 = f0 + (e - f0) * [.52, .34, .52] + [0, .02, 0]; rr = r * (.60 - .05 * min(i, 5)); Q.append(_ramo([f0 - [0, .10, 0], m1, e], [rr, rr * .72, rr * .40], (6, 4, 3)[l], (4, 2, 1)[l]))
        if cerchio: Q.append(anello_luce(cerchio, seg=(22, 12, 7)[l]))
        m = unisci(Q); sway(m, 1.2, P[:, 1].max() + .6, .50); L.append(m)
    return _livelli(L)
def glicine(seme=4, H=3.55, R=1.75, n=(66, 26, 12), tri=(760, 280, 100)):
    """glicine: ombrello di fiori e grappoli lunghi che pendono, più chiari e accesi in punta"""
    P = [(0, H + .16, 0, 1.02)] + [(R * .60 * math.cos(a), H - .06 + .10 * (i % 2), R * .60 * math.sin(a), .86) for i, a in enumerate(np.linspace(0, 2 * math.pi, 5, endpoint=False) + .4)]; B = nuvole(P, seme, lobi=9, piatto=.16); L = []; g = np.random.default_rng(seme); K = []
    for i in range(max(n)): a = i * 2.39996; q = R * .98 * math.sqrt((i + 1.2) / max(n)); K.append((q * math.cos(a), q * math.sin(a), g.uniform(.75, 1.55) * (.62 + .45 * q / R), g.uniform(.055, .085), g.random() * 6))
    for l in range(3):
        c = _palle(P, B, 7) if l == 2 else _morbida(B.copia().semplifica(tri[l] / len(B.t), (.12, .25)[l], (.35, .20)[l]), B); _tinta_chioma(c, luce=.26); Q = [c]; ns = (4, 3, 3)[l]; rg = (4, 2, 1)[l]
        for x, z, ln, w, f in K[:n[l]]:
            w = w * (1, 1.6, 2.6)[l]; y0 = H - .10 - .10 * (x * x + z * z) / R ** 2; t = np.linspace(0, 1, rg + 1); a = np.arange(ns + 1) / ns * 2 * math.pi + f; ra = w * np.interp(t, [0, .18, .55, 1], [.55, 1.05, .85, .10]); V = np.stack([x + ra[:, None] * np.cos(a), np.repeat((y0 - ln * t)[:, None], ns + 1, 1), z + ra[:, None] * np.sin(a)], -1); nn = np.tile(np.c_[np.cos(a), np.full(ns + 1, .15), np.sin(a)], (rg + 1, 1)); k = np.arange((rg + 1) * (ns + 1)).reshape(rg + 1, ns + 1); A, B_, C, D = k[:-1, :-1].ravel(), k[1:, :-1].ravel(), k[1:, 1:].ravel(), k[:-1, 1:].ravel(); m = M(V.reshape(-1, 3), np.r_[np.c_[A, C, B_], np.c_[A, D, C]], nn, np.stack([np.repeat((a / 6.28 * .30)[None], rg + 1, 0) + f, np.repeat((t * ln * .9)[:, None], ns + 1, 1)], -1).reshape(-1, 2)); v = m.p[m.t]; b = np.sum(np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]) * m.n[m.t[:, 0]], 1) < 0; m.t[b] = m.t[b][:, ::-1]; tt = np.repeat(t, ns + 1); _scuro(m, .34 + .56 * tt); m.mat(FRONDA).luce(.12 + .46 * tt ** 2); Q.append(m)
        t, cima = fusto(1.75, .25, seme, .34, (9, 6, 4)[l], (8, 4, 2)[l]); Q.append(t)
        for i, (x, y, z, q) in enumerate(P[1:]):
            if l == 2 and i > 2: break
            e = np.array([x * 1.05, y - .02, z * 1.05]); Q.append(_ramo([cima * [1, .92, 1], cima + (e - cima) * [.42, .62, .42], e], [.150, .105, .055], (6, 4, 3)[l], (4, 2, 1)[l]))
        Q.append(anello_luce(.60, seg=(22, 12, 7)[l])); m = unisci(Q); sway(m, 1.0, H + .5, .62); m.e[:, 1] = np.where((m.e[:, 0] == FRONDA) & (m.p[:, 1] < H - .2), np.maximum(m.e[:, 1], .5), m.e[:, 1]); L.append(m)
    return _livelli(L)
def alberello(seme=9):
    """bonsai da terrazza: tronco che serpeggia, quattro cuscini piatti sfalsati, lucine sul bordo"""
    P = np.array([(.62, 1.42, .16, .52), (-.58, 1.86, -.10, .56), (.34, 2.34, -.24, .50), (-.10, 2.80, .10, .62)]); B = nuvole(P * [1, 1, 1, 1], seme, .06, 10, .16, .07); g = np.random.default_rng(seme); L = []; S = curva([(0, -.05, 0), (.16, .50, .06), (.20, 1.05, .10), (-.14, 1.55, -.02), (-.10, 2.05, -.08), (.06, 2.62, .04)], 9)
    for l in range(3):
        c = _palle(P, B, 7) if l == 2 else _morbida(B.copia().semplifica((820, 300)[l] / len(B.t), (.10, .22)[l], (.35, .20)[l]), B, .2); _tinta_chioma(c, .72, .26); Q = [c, tubo(S[::(1, 2, 3)[l]], list(np.interp(np.linspace(0, 1, len(S[::(1, 2, 3)[l]])), [0, .12, .5, 1], [.27, .17, .13, .07])), (8, 6, 4)[l], tappi=False).mat(CORTECCIA).col(TRONCO0, TRONCO1, (0, 2.6))]
        for i, (x, y, z, r) in enumerate(P[:3]):
            if l < 2: k = np.argmin(np.abs(S[:, 1] - y + .34)); Q.append(_ramo([S[k], (S[k] + [x, y, z]) / 2 + [0, -.08, 0], (x * .92, y - .04, z)], [.085, .07, .045], (5, 4)[l], (3, 1)[l]))
        if l < 2:
            for x, y, z, r in P:
                for a in np.arange((7, 3)[l]) * 6.2832 / (7, 3)[l] + g.random(): b = gemma(.026).tr(x + r * .98 * math.cos(a), y - .05, z + r * .98 * math.sin(a)); _scuro(b, np.full(len(b.p), 1.)); Q.append(b.mat(PIENO).luce(1.))
        m = unisci(Q); sway(m, 1., 3.1, .30); L.append(m)
    return _livelli(L, 1.6)
def cipresso(seme=3, H=5.4, R=.62):
    """cipresso: fuso stretto e scuro, solcato in verticale"""
    L = []; g = np.random.default_rng(seme); fa = g.random(6) * 6.28
    for l in range(3):
        nu, nv = (16, 10, 6)[l], (13, 8, 5)[l]
        def f(u, v):
            a = u * 2 * math.pi; t = v; r = R * np.interp(t, [0, .03, .12, .34, .62, .86, .96, 1], [.30, .62, .92, 1., .80, .40, .16, .0]); r = r * (1 + .10 * np.cos(a * 5 + fa[0] + t * 2.4) * ss(1, .7, t) + .07 * np.cos(a * 8 + fa[1] - t * 4) * ss(1, .7, t) + .05 * np.sin(t * 17 + a * 3 + fa[2])); return np.stack([r * np.sin(a) + .05 * np.sin(t * 5 + fa[3]), .42 + t * (H - .42), r * np.cos(a) + .05 * np.cos(t * 4 + fa[4])], 1)
        m = griglia(f, nu, nv); v = m.p[m.t]; b = np.sum(np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]) * (v.mean(1) * [1, 0, 1])) < 0
        if b: m.t = m.t[:, ::-1]
        m.liscia(80); a = np.arctan2(m.p[:, 0], m.p[:, 2]); t = (m.p[:, 1] - .42) / (H - .42); rr = np.hypot(m.p[:, 0], m.p[:, 2]); so = np.cos(a * 5 + fa[0] + t * 2.4); _scuro(m, .12 + .40 * t + .16 * so + .08 * np.cos(a * 8 + fa[1] - t * 4)); m.mat(ERBA); m.u = np.c_[a / 6.2832 * 3, -m.p[:, 1] * .62]; m.lucido(.05); T = tornio([(.20, -.03), (.12, .12), (.10, .9)], (8, 6, 4)[l], 50).mat(CORTECCIA).col(TRONCO0, TRONCO1, (0, 1)); m = unisci([m, T]); sway(m, .8, H, .42); L.append(m)
    return _livelli(L, 1.5)
def cespuglio(seme=5, P=((0, .34, 0, .62),), tri=(330, 120), ricco=True, bacche=0):
    """siepe a nuvola bassa"""
    B = nuvole(P, seme, .055, 13, .50, .07); L = []
    for l in range(2):
        c = _morbida(B.copia().semplifica(tri[l] / len(B.t), (.10, .24)[l], .35), B, .2); _tinta_chioma(c, .62, .22)
        if not ricco: c.e[:, 0] = ERBA; uvfacce(c, .8)
        Q = [c] + ([petali(c, 46, .10, seme + 3)] if ricco and l == 0 else [])
        if bacche and l == 0:
            g = np.random.default_rng(seme); q = c.p[c.t].mean(1); n = norm(c.n[c.t].mean(1)); k = g.choice(np.where(n[:, 1] > -.1)[0], bacche)
            for i in k: b = gemma(.024).tr(*(q[i] + n[i] * .012)); _scuro(b, np.full(len(b.p), 1.)); Q.append(b.mat(PIENO).luce(1.))
        m = unisci(Q); sway(m, .1, 1.1, .22); L.append(m)
    return _livelli(L, 1.2)
def petalo(L, W, punte=0, n=4, conca=.25):
    """petalo lungo z+ dalla base nell'origine"""
    t = np.linspace(0, 1, n + 1); w = W / 2 * (np.sin(np.minimum(t * 1.12, 1) * math.pi * .5) ** .8) * np.where(t > .72, np.sqrt(np.maximum(1 - ((t - .72) / .28) ** 2, 0)) * (1 - punte) + (1 - (t - .72) / .28) * punte, 1); P = []; 
    for i in range(n + 1): P += [(-w[i], conca * w[i], t[i] * L), (0, 0, t[i] * L), (w[i], conca * w[i], t[i] * L)]
    T = []
    for i in range(n):
        for j in range(2): a = i * 3 + j; T += [[a, a + 3, a + 4], [a, a + 4, a + 1]]
    Q = np.array(P); T = np.array(T); T = T[np.linalg.norm(np.cross(Q[T[:, 1]] - Q[T[:, 0]], Q[T[:, 2]] - Q[T[:, 0]]), axis=1) > 1e-9]; m = M(P, T, np.tile([0, 1., 0], (len(P), 1)), Q[:, ::2] * 2); m.p[:, 1] += .35 * L * (m.p[:, 2] / L) ** 2 * .6; return m
def corolla(np_, L, W, inc, punte=0, c0='#ffffff', c1='#ffffff', giri=1, slot=1, n=4):
    P = []
    for g in range(giri):
        for k in range(np_): m = petalo(L * (1 - .22 * g), W * (1 - .15 * g), punte, n); t = m.p[:, 2] / L; m.c = np.repeat((.40 + .16 * np.clip(t, 0, 1))[:, None], 3, 1); m.s[:] = slot; m.rot('x', -inc - 16 * g); m.rot('y', 360 / np_ * (k + .5 * g)); P.append(m)
    m = unisci(P); m.n = norm(m.n * .5 + norm(m.p + [0, L * .9, 0]) * .6); return m
def stelo(h, dx, dz, r=.012, c='#3b8f94'): P = curva([(0, 0, 0), (dx * .3, h * .55, dz * .3), (dx, h, dz)], 3); return tubo(P, [r * 1.2, r], 5, False).col('#1e4a68', c).mat(FOGLIA)
def fogliolina(L, W, inc, giro, c0='#1f5670', c1='#56c4b8'): m = petalo(L, W, .8, 3, .3); m.col(lambda p, n: misto(c0, c1, np.clip(p[:, 2] / L, 0, 1))); m.rot('x', -inc).rot('y', giro); return m.mat(FOGLIA)
def fiore(tipo, seme=1, l=0):
    """gruppetto di tre corolle"""
    rng = np.random.default_rng(seme); P = []; nn = (4, 2, 2)[l]
    for k in range(3):
        a = k * 2.094 + .5; r = .15 + .03 * rng.random(); h = .34 + .09 * rng.random(); x, z = r * math.cos(a), r * math.sin(a); dx, dz = x * .55, z * .55; P.append(stelo(h, dx, dz).tr(x * .45, 0, z * .45)); q = []
        if tipo == 'stella': q.append(corolla(6, .165, .082, 14, .85, giri=1, n=nn)); q.append(sfera(.032, 9 - 2 * l, .022).col('#ffd25e').tr(0, .012, 0))
        elif tipo == 'galassia': q.append(corolla(5, .150, .150, 20, .0, n=nn)); q.append(corolla(5, .085, .085, 24, .0, slot=2, n=nn)) if l < 2 else 0; q.append(sfera(.026, 8 - 2 * l, .02).col('#ffe28a').tr(0, .016, 0))
        elif tipo == 'luna': m = tornio([(.012, .10), (.055, .085), (.074, .03), (.070, -.035), (.088, -.075), (.080, -.072), (.060, -.03), (.055, .03), (.01, .07)], 10, 60); m.c = np.repeat((.42 + .14 * ss(.1, -.08, m.p[:, 1]))[:, None], 3, 1); m.s[:] = 1; m.luce(lambda p: .55 * ss(.06, -.08, p[:, 1])); q.append(m)
        elif tipo == 'coppa': 
            for g in range(5): m = petalo(.15, .115, .15, nn, .5); m.c = np.repeat((.38 + .18 * m.p[:, 2] / .15)[:, None], 3, 1); m.s[:] = 1; m.rot('x', -66).rot('y', g * 72); q.append(m)
        c = unisci(q); c.rot('x', 26 + 8 * rng.random()).rot('y', math.degrees(math.atan2(x, z))).rot('x', 14); c.tr(x * .45 + dx, h, z * .45 + dz); c.e[:, 2] = np.maximum(c.e[:, 2], .40); P.append(c.mat(PELO)); 
        for j in range(2 if l < 2 else 1): P.append(fogliolina(.21, .085, 34 + 14 * rng.random(), math.degrees(a) * -1 + 90 + 70 * (j * 2 - 1)).tr(x * .4, .03, z * .4))
    m = unisci(P); q = m.copia(); q.t = q.t[:, ::-1]; q.n = -q.n; m = unisci([m, q]) if tipo in ('stella', 'galassia', 'coppa') and l == 0 else m; ao(m, .35, 40, passo=.002, mxs=2, su=.004); m.a = np.where(m.e[:, 0] == PELO, np.maximum(m.a, .80), np.maximum(m.a, .5)); m.sc(1.32); return sway(m, .06, .62, .42)
def ciuffo(seme=1, n=7, h=.24, r=.10, c0='#1c4560', c1='#86f4e6'):
    rng = np.random.default_rng(seme); P = []
    for k in range(n):
        a = rng.random() * 6.28; q = r * rng.random() ** .5; hh = h * (.65 + .5 * rng.random()); w = .020 + .012 * rng.random(); d = .32 * hh * (q / r + .25); ca, sa = math.cos(a), math.sin(a); p = []
        for f, g in ((0, 1.), (.5, .8), (1., .0)):
            x = ca * (q + d * f * f * 1.4); z = sa * (q + d * f * f * 1.4); y = hh * f * (1 - .12 * f); p += [(x - sa * w * g, y, z + ca * w * g), (x + sa * w * g, y, z - ca * w * g)] if g else [(x, y, z)]
        m = M(p, [[0, 1, 3], [0, 3, 2], [2, 3, 4]], np.tile(norm(np.array([ca * .35, 1., sa * .35])), (5, 1))); m.c = misto(c0, c1, np.array([0, 0, .55, .55, 1.])); P.append(m)
    m = unisci(P).doppia(); m.n = np.abs(m.n) * [0, 1, 0] + m.n * [1, 0, 1] * .4; m.n = norm(m.n); m.a = .55 + .45 * np.clip(m.p[:, 1] / h * 1.6, 0, 1); m.mat(FOGLIA); m.luce(lambda p: .85 * ss(.45 * h, 1.05 * h, p[:, 1])); m.vento(lambda p: .5 * np.clip(p[:, 1] / h, 0, 1.5) ** 1.4); return m
def cristallo(h, r, lati=6, seme=1, inc=(0, 0), c0='#5a35e0', c1='#7df3ff'):
    rng = np.random.default_rng(seme); k = 1 + rng.normal(0, .10, lati); A = np.arange(lati) / lati * 2 * math.pi + rng.random(); b = .16 * r; prof = [(r * .78, 0), (r, h * .16), (r * .92, h * .70), (.0, h)]; ring = [np.c_[np.sin(A) * p[0] * k, np.full(lati, p[1]) + (rng.normal(0, .04 * h, lati) if 0 < i < 3 else 0), np.cos(A) * p[0] * k] for i, p in enumerate(prof)]; ring[3][:, 0] += .12 * r; P = []; T = []
    V = np.concatenate(ring); 
    for i in range(3):
        for j in range(lati): a, b_, c, d = i * lati + j, i * lati + (j + 1) % lati, (i + 1) * lati + (j + 1) % lati, (i + 1) * lati + j; T += [[a, b_, c]] + ([[a, c, d]] if i < 2 else [])
    m = M(V, T); m.liscia(18); y = m.p[:, 1] / h; f = .5 + .5 * np.sin(np.arctan2(m.n[:, 0], m.n[:, 2]) * 2 + seme); m.c = misto(c0, c1, np.clip(y * .75 + .22 * f, 0, 1)); m.c = np.clip(m.c * (1 + .10 * f[:, None]), 0, 1); m.mat(PIENO).luce(lambda p: .34 + .30 * np.clip(p[:, 1] / h, 0, 1)).lucido(.85); m.rot('x', inc[0]).rot('z', inc[1]); return m
def cristalli(seme=1, n=6, H=1.3, c0='#5a35e0', c1='#7df3ff', c2='#ff7ae0'):
    rng = np.random.default_rng(seme); P = []
    for k in range(n): a = k * 2.4 + rng.random() * .5; t = k / max(n - 1, 1); q = .42 * H * t ** .8 * .62; h = H * (1 - .62 * t) * (.9 + .2 * rng.random()); m = cristallo(h, h * .155 + .03, 6, seme * 7 + k, (math.sin(a) * 26 * t + rng.normal(0, 3), -math.cos(a) * 26 * t), c0, c1 if k % 3 else c2); P.append(m.tr(math.cos(a) * q, -.05, math.sin(a) * q))
    for k in range(4): a = k * 1.7 + 1; P.append(sasso(seme * 3 + k, .13 + .07 * rng.random(), .7, 1)[0].tr(math.cos(a) * H * .34, -.03, math.sin(a) * H * .34))
    m = unisci(P); return ao(m, .8, 48, passo=.004, mxs=4, forza=.8)
def sasso(seme=1, R=.5, sch=.75, lod=2, c0='#2a2560', c1='#8478cc'):
    """sasso a facce morbide: taglio di una palla con piani, spigoli arrotondati"""
    rng = np.random.default_rng(seme); D = norm(rng.normal(size=(13, 3)) * [1, .85, 1]); D[0] = [0, 1, 0]; h = .74 + .20 * rng.random(13); h[0] = .72
    def f(p):
        q = p / np.array([R, R * sch, R]); d = np.linalg.norm(q, axis=1) - 1.
        for n_, k in zip(D, h): d = smax(d, q @ n_ - k, .16)
        return d * R * sch
    m = scolpisci(f, (-R * 1.1, -R * .25, -R * 1.1), (R * 1.1, R * sch * 1.1, R * 1.1), R / 11); m.semplifica(.34, .02, .5); m.mat(ROCCIA, R * 3.2); L = [m]
    if lod > 1: q = m.copia().semplifica(.3, .06, .2); L.append(q)
    for x in L: x.col(lambda p, n: misto(c0, c1, np.clip(.30 + .55 * n[:, 1] + .25 * p[:, 1] / (R * sch), 0, 1)))
    if lod > 1: ao(L[0], 1., 40, passo=.003, mxs=3); L[1].a = np.interp(L[1].p[:, 1], [0, R * .5], [.6, 1])
    return L
def fungo(seme=1, h=.42, R=.26, c0='#ff7ab8', c1='#ffd0e6', luce=.55):
    g = tornio(raccorda([(.0, 0), (R * .30, 0), (R * .21, h * .4), (R * .24, h * .86)], .05, 3), 12, 60).col('#5a4c96', '#cfc2f2').mat(INTONACO, .5); t = np.linspace(0, 1, 9); cp = [(R * math.sin(a * math.pi / 2), h * .80 + R * .72 * math.cos(a * math.pi / 2)) for a in t]; c = tornio([(R * .22, h * .84), (R * .92, h * .755)] + cp[::-1], 18, 50); c.col(lambda p, n: misto(c0, c1, np.clip((p[:, 1] - h * .78) / (R * .8), 0, 1) ** 1.4)); c.mat(INTONACO, .5).luce(lambda p: luce * (.35 + .65 * ss(h * 1.1, h * .74, p[:, 1]))); P = [g, c]; rng = np.random.default_rng(seme)
    for k in range(7): a = k * 2.4 + rng.random(); e = .35 + .55 * (k / 7); d = np.array([math.sin(e * 1.4) * math.cos(a), math.cos(e * 1.4), math.sin(e * 1.4) * math.sin(a)]); s = sfera(.030 + .02 * rng.random(), 8, .012); s.col('#fffaff').luce(luce * .7); ax = np.cross([0, 1, 0], d); s.rot(ax if np.linalg.norm(ax) > 1e-3 else 'x', math.degrees(math.acos(d[1]))); P.append(s.tr(d[0] * R * .99, h * .80 + d[1] * R * .73, d[2] * R * .99))
    return ao(unisci(P), .5, 40, passo=.002, mxs=4)
def modelli():
    O = {}; rag = lambda n, R, y, r, f=0., dy=.0: [(R * math.cos(a + f), y + dy * (i % 2), R * math.sin(a + f), r * (1 + .10 * math.sin(i * 2.1))) for i, a in enumerate(np.linspace(0, 2 * math.pi, n, endpoint=False))]
    O['albero1'] = lambda: fiorito(1, rag(5, 1.42, 2.95, .74, .3, .42) + [(.42, 3.95, -.30, .80), (-.62, 3.78, .50, .66), (.05, 3.40, .95, .52)], 1.80, .25)
    O['albero2'] = lambda: glicine(4)
    O['alberello'] = lambda: alberello(9)
    O['abete1'] = lambda: cipresso(3); O['abete2'] = lambda: cipresso(6, 3.9, .52)
    O['cespuglio1'] = lambda: cespuglio(5, ricco=False, bacche=20); O['cespuglio2'] = lambda: cespuglio(8, ((-.34, .30, .02, .52), (.36, .34, .06, .56), (.04, .46, -.16, .50)), (420, 150))
    for t in ('stella', 'galassia', 'luna', 'coppa'): O['fiore_' + t] = lambda t=t: [fiore(t, 3, l) for l in range(3)]
    for k in range(3): O[f'ciuffo{k+1}'] = lambda k=k: [ciuffo(k + 1, 7 + k, .20 + .05 * k)]
    O['cristalli1'] = lambda: [cristalli(1, 7, 1.5)]; O['cristalli2'] = lambda: [cristalli(2, 5, .8, '#8a2be8', '#ff9af0', '#8df6ff')]; O['cristalli3'] = lambda: [cristalli(3, 9, 2.4, '#3b46e0', '#86f7ff', '#c08aff')]
    for k, (r, s) in enumerate(((.55, .78), (.34, .72), (.85, .82))): O[f'sasso{k+1}'] = lambda k=k, r=r, s=s: sasso(k + 1, r, s)
    O['fungo1'] = lambda: [fungo(1)]; O['fungo2'] = lambda: [fungo(2, .62, .40, '#7a5cff', '#d8c6ff')]; O['fungo3'] = lambda: [fungo(3, .30, .17, '#2cc4e0', '#c4fbff')]; return O
def kit(P, solo=None):
    """tutti i modelli nel pacco; con solo=l torna invece {nome: mesh} al livello di dettaglio l (per le ombre del suolo)"""
    if solo is not None: return {n: (lambda L: L[min(solo, len(L) - 1)])(f()) for n, f in modelli().items() if not n.startswith(('fiore', 'ciuffo'))}
    for n, f in modelli().items():
        L = f(); m = L[0]
        if n.startswith(('cristalli', 'fungo')) or n == 'fiore_luna': L = [m, m.copia().semplifica(.26, .10, .12), m.copia().semplifica(.09, .30, .04), m.copia().grezzo(120)]
        elif n.startswith('fiore'): L.append(L[2])
        elif n.startswith('cespuglio'): L.append(m.copia().grezzo(140))
        elif n.startswith('sasso'): L.append(m.copia().semplifica(.07, .35, .04))
        elif n.startswith(('alb', 'abe')): L.append(m.copia().grezzo(230) if n.startswith('abe') else L[2].copia().grezzo(260))
        print(n, [len(x.t) for x in L], flush=True); P.mesh(n, *L, **(dict(om=len(L) - 1) if len(L) > 1 else {}))
    return P
if __name__ == '__main__':
    import sys, time; t = time.time(); print(kit(Pacco()).scrivi(sys.argv[1]), round(time.time() - t, 1))
