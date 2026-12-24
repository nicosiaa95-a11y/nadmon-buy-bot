# Verde e cristalli del Rift: alberi a ciuffi tondi, abeti a balze, siepi, fiori, ciuffi, funghi, cristalli, sassi.
# I colori delle chiome sono "a sfumatura": slot 10 = mescola tinta scura/tinta chiara, così lo stesso albero esiste in più colori.
from forme import *
TRONCO0, TRONCO1 = '#6d4c5e', '#b0877f'
def sagoma(ricca=True):
    """foglia vista di piatto: base in (0,0), punta in y=1; primo punto = centro sulla nervatura, poi il giro del bordo in senso antiorario dalla punta"""
    D = [(.21, .87), (.43, .62), (.47, .30), (.27, .055)] if ricca else [(.42, .66), (.42, .18)]; return np.array([(0, .46), (0, 1.)] + [(-x, y) for x, y in D] + [(0, -.02)] + [(x, y) for x, y in D[::-1]])
def fogliame(pos, nor, dim, seme=1, ricca=True, alza=21, giro=22, tono=None, dir0=None):
    """tante foglie appoggiate a una chioma: pendono verso il basso e sporgono in punta, come tegole"""
    rng = np.random.default_rng(seme); F = sagoma(ricca); k = len(F); n = len(pos); g = np.array([0, -1., 0]); d = g - nor * (nor @ g)[:, None]; ld = np.linalg.norm(d, axis=1); r = rng.normal(size=(n, 3)); r = r - nor * np.sum(r * nor, 1)[:, None]; d = np.where(ld[:, None] < .25, norm(norm(r) + d * 2), norm(d)) if dir0 is None else dir0
    a = np.radians(rng.normal(0, giro, n)); s = np.cross(nor, d); d = d * np.cos(a)[:, None] + s * np.sin(a)[:, None]; s = np.cross(d, nor); e = np.radians(alza + rng.normal(0, 4, n)); y = d * np.cos(e)[:, None] + nor * np.sin(e)[:, None]; z = np.cross(s, y) * 1.; z = np.where((np.sum(z * nor, 1) < 0)[:, None], -z, z); D = np.broadcast_to(dim, (n,)) * (1 + rng.normal(0, .10, n))
    # piegata lungo la nervatura e curva verso la chioma in punta
    fx, fy = F[:, 0], F[:, 1]; h = -.24 * np.abs(fx) - .27 * np.maximum(fy - .34, 0) ** 1.7 - .14 * np.maximum(.30 - fy, 0); P = pos[:, None] + (s[:, None] * F[None, :, :1] + y[:, None] * (F[None, :, 1:] - .45) + z[:, None] * h[None, :, None]) * D[:, None, None]
    nf = z[:, None] + s[:, None] * (.42 * np.sign(fx))[None, :, None] + y[:, None] * (.46 * np.maximum(fy - .34, 0) ** .7)[None, :, None]; N = norm(norm(nf) * .30 + nor[:, None] * .84); i = np.arange(1, k); T = np.stack([np.zeros(k - 1, int), i, np.r_[i[1:], 1]], 1); T = (T[None] + (np.arange(n) * k)[:, None, None]).reshape(-1, 3); m = M(P.reshape(-1, 3), T, N.reshape(-1, 3), np.tile(np.c_[.5 + fx * 1.02, np.clip(fy, .01, .99)], (n, 1))); v = m.p[m.t]; f = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]); sb = np.sum(f * m.n[m.t[:, 0]], 1) < 0; m.t[sb] = m.t[sb][:, ::-1]
    # tono 0..1: base scura (sta sotto la foglia di sopra), punta chiara, ogni foglia un po' diversa
    t = .16 + .40 * ss(0, .85, fy); tt = t[None] + rng.normal(0, .05, n)[:, None] + (0 if tono is None else tono[:, None]); m.c = np.repeat(np.clip(tt, 0, 1).reshape(-1, 1), 3, 1); m.s[:] = 10; m.mat(FRONDA).lucido(.10); return m
def chioma(R, c, n, dim, seme, gobbe=6, amp=.16, giu=-.78, ricca=True, alza=21, **k):
    """palla irregolare di foglie; R=(rx,ry,rz)"""
    rng = np.random.default_rng(seme); i = np.arange(n) + .5; y = 1 - i / n * (1 - giu); a = i * math.pi * (3 - 5 ** .5) + rng.normal(0, .12, n); r = np.sqrt(np.maximum(1 - y * y, 0)); d = norm(np.stack([r * np.cos(a), y, r * np.sin(a)], 1) + rng.normal(0, .035, (n, 3))); G = norm(np.array([[math.cos(q * 2.4 + seme), .15 + .5 * math.sin(q * 1.7 + seme), math.sin(q * 2.4 + seme)] for q in range(gobbe)])); f = lambda d: 1 + amp * (np.exp(7 * (d @ G.T - 1))).max(1) - amp * .35
    R = np.asarray(R, 'f8'); P = d * f(d)[:, None] * R; e = 1e-2; X, Y = assi(d); dx = norm(d + X * e); dy = norm(d + Y * e); N = norm(np.cross(dx * f(dx)[:, None] * R - P, dy * f(dy)[:, None] * R - P)); N = np.where((np.sum(N * d, 1) < 0)[:, None], -N, N); fo = fogliame(P * .97, N, dim, seme + 9, ricca, alza, tono=.10 * d[:, 1], **k)
    g = sfera(1, 14 if ricca else 9); gd = norm(g.p); g.p = gd * f(gd)[:, None] * R * .92; g.n = gd.copy(); g.c[:] = .24; g.s[:] = 10; g.mat(FOGLIA); q = unisci([fo, g]).tr(*c); return q
def tronco(h, r, seme=1, radici=5, piega=.12, seg=20, righe=8, cima=.66):
    rng = np.random.default_rng(seme); fa = rng.random() * 6.28; ka = rng.random() * 6.28
    def f(u, v):
        a = u * 2 * math.pi + fa; v = v * (.35 + .65 * np.abs(v)); y = v * h; w = .5 + .5 * np.cos((a - fa) * radici); fl = np.exp(-np.maximum(y, 0) / .24); R = r * (cima + (1 - cima) * np.maximum(1 - v, 0) ** 1.3) + r * fl * (.12 + .86 * w) + r * .05 * np.cos(a * 3 + 1) * (1 - v); b = piega * h * .25 * np.sin(v * 2.2); return np.stack([R * np.sin(a) + b * math.cos(ka), y - .03, R * np.cos(a) + b * math.sin(ka)], 1)
    m = griglia(f, seg, righe, uv=(r * 6.3 * 1.2, h * .8)); m.orienta() if False else None; v = m.p[m.t]; 
    if np.sum(np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]) * (v.mean(1) - np.array([0, h / 2, 0]))) < 0: m.t = m.t[:, ::-1]
    m.n = np.where((np.sum(m.n * (m.p - np.c_[np.zeros(len(m.p)), m.p[:, 1], np.zeros(len(m.p))]), 1) < 0)[:, None], -m.n, m.n); return m.mat(CORTECCIA).col(TRONCO0, TRONCO1, (0, h * .9))
def sway(m, y0, y1, k=1.): return m.vento(lambda p: k * np.clip((p[:, 1] - y0) / (y1 - y0), 0, 1) ** 1.3)
def albero(seme=1, H=3.38, R=(1.56, 1.36, 1.56), n=(430, 280, 108), dim=(.56, .67, 1.06), gobbe=6, amp=.17):
    L = []
    for l in range(3):
        c = chioma(R, (0, H, 0), n[l], dim[l], seme, gobbe, amp, ricca=l < 1); t = tronco(H - .35, .31 * min(1, R[0] / 1.4) ** .5, seme, 5, seg=(20, 10, 5)[l], righe=(8, 5, 3)[l]); m = unisci([c, t]); sway(m, 1.2, H + 1.2, .62); L.append(m)
    ao(L[0], 2.2, 56, passo=.01, mxs=3, forza=1.05); L[0].a = np.where(L[0].e[:, 0] == FOGLIA, np.maximum(L[0].a, .42), L[0].a)
    # i livelli lontani copiano l'occlusione del vicino più prossimo
    from scipy.spatial import cKDTree
    q = cKDTree(np.c_[L[0].p, L[0].n * .25])
    for m in L[1:]: d, i = q.query(np.c_[m.p, m.n * .25], k=8); m.a = L[0].a[i].mean(1)
    return L
def abete(seme=3, H=5.0, balze=8, R=1.32):
    rng = np.random.default_rng(seme); L = []
    for l in range(3):
        P = []
        for b in range(balze):
            t = b / (balze - 1); y = .95 + (H - 1.15) * (1 - (1 - t) ** 1.12); r = R * (1 - t) ** .86 + .10; ln = (.98 - .48 * t); m = int((25, 15, 9)[l] * (.36 + .64 * r / R)); inc = 34 + 16 * t; w = 2 * math.pi * r / m * (1.55, 1.7, 1.75)[l]
            for giro in range(2 if l == 0 else 1):
                for k in range(m):
                    a = (k + .5 * giro + rng.normal(0, .06)) / m * 2 * math.pi + b * .7; ll = ln * (1 + rng.normal(0, .05)) * (1. if giro == 0 else .90); ro = .30 * r + .02; ca, sa = math.cos(a), math.sin(a); e = math.radians(inc + rng.normal(0, 3) - 5 * giro); fr = (0, .34, .70, .91, 1.) if l == 0 else (0, .66, 1.); wr = (.42, .86, 1., .86, .46) if l == 0 else (.5, 1., .56); rows = []; hor = r + .02
                    for f, g in zip(fr, wr):
                        s = hor - (1 - f) * ll * math.cos(e); yy = y + .30 * (1 - t * .5) - f * ll * math.sin(e) - .10 * f * f * ll + (.0 if giro == 0 else -.05); rows.append((s, yy, w / 2 * g))
                    p = []; nn = []; tn = []
                    for q, (s, yy, h) in enumerate(rows):
                        for sg, dz in ((-1, -.05), (0, 0.), (1, -.05)): p.append((ca * s - sa * sg * h, yy + dz * w * 1.6, sa * s + ca * sg * h)); nn.append(norm(np.array([ca * .78 - sa * sg * .45, .62, sa * .78 + ca * sg * .45]))); tn.append(.16 + .66 * fr[q] ** 1.4 - (.05 if sg == 0 else 0))
                    T = []; 
                    for q in range(len(rows) - 1):
                        for j in range(2): i0 = q * 3 + j; T += [[i0, i0 + 1, i0 + 4], [i0, i0 + 4, i0 + 3]]
                    x = M(p, T, nn, [(.5 + .47 * sg * g / max(wr), .12 + .48 * f) for f, g in zip(fr, wr) for sg in (-1, 0, 1)]); x.mat(FRONDA).lucido(.06); v = x.p[x.t[0]]; 
                    if np.cross(v[1] - v[0], v[2] - v[0]) @ np.array([ca * .6, .8, sa * .6]) < 0: x.t = x.t[:, ::-1]
                    x.c = np.repeat(np.clip(np.array(tn) + rng.normal(0, .05) + .10 * (t - .4), 0, 1)[:, None], 3, 1); P.append(x)
        co = tornio([(R * .80, .98), (R * .62, 1.5), (R * .40, H * .55), (R * .16, H * .86), (.02, H + .10)], (14, 9, 6)[l], 60); co.c[:] = .16; co.mat(FOGLIA); pu = tornio([(.150, H - .40), (.100, H - .08), (.052, H + .20), (0, H + .44)], (9, 6, 4)[l], 60); pu.c = np.repeat((.24 + .40 * ss(H - .40, H + .40, pu.p[:, 1]))[:, None], 3, 1); pu.mat(FOGLIA); ch = unisci(P + [co, pu]); ch.s[:] = 10; m = unisci([ch, tronco(1.6, .24, seme, 5, 0, (16, 10, 6)[l], (6, 4, 2)[l], .8)]); sway(m, 1., H, .45); L.append(m)
    ao(L[0], 1.6, 56, passo=.01, mxs=3, forza=1.05); from scipy.spatial import cKDTree; q = cKDTree(np.c_[L[0].p, L[0].n * .25])
    for m in L[1:]: d, i = q.query(np.c_[m.p, m.n * .25], k=8); m.a = L[0].a[i].mean(1)
    return L
def cespuglio(seme=5, R=(.64, .52, .64), n=(190, 80), dim=(.33, .50), sq=False):
    L = []
    for l in range(2): m = chioma(R, (0, R[1] * .72, 0), n[l], dim[l], seme, 5, .14, giu=-.55, ricca=l < 1, alza=20); sway(m, .1, 1.1, .3); L.append(m)
    ao(L[0], 1.4, 56, passo=.005, mxs=3); L[0].a = np.where(L[0].e[:, 0] == FOGLIA, np.maximum(L[0].a, .42), L[0].a); from scipy.spatial import cKDTree; q = cKDTree(np.c_[L[0].p, L[0].n * .2]); d, i = q.query(np.c_[L[1].p, L[1].n * .2], k=8); L[1].a = L[0].a[i].mean(1); return L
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
def stelo(h, dx, dz, r=.012, c='#3f9a6b'): P = curva([(0, 0, 0), (dx * .3, h * .55, dz * .3), (dx, h, dz)], 3); return tubo(P, [r * 1.2, r], 5, False).col('#2f7f5e', c).mat(FOGLIA)
def fogliolina(L, W, inc, giro, c0='#2f8a5c', c1='#6fd08a'): m = petalo(L, W, .8, 3, .3); m.col(lambda p, n: misto(c0, c1, np.clip(p[:, 2] / L, 0, 1))); m.rot('x', -inc).rot('y', giro); return m.mat(FOGLIA)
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
        c = unisci(q); c.rot('x', 26 + 8 * rng.random()).rot('y', math.degrees(math.atan2(x, z))).rot('x', 14); c.tr(x * .45 + dx, h, z * .45 + dz); P.append(c.mat(PELO)); 
        for j in range(2 if l < 2 else 1): P.append(fogliolina(.21, .085, 34 + 14 * rng.random(), math.degrees(a) * -1 + 90 + 70 * (j * 2 - 1)).tr(x * .4, .03, z * .4))
    m = unisci(P); q = m.copia(); q.t = q.t[:, ::-1]; q.n = -q.n; m = unisci([m, q]) if tipo in ('stella', 'galassia', 'coppa') and l == 0 else m; ao(m, .35, 40, passo=.002, mxs=2, su=.004); m.a = np.where(m.e[:, 0] == PELO, np.maximum(m.a, .80), np.maximum(m.a, .5)); m.sc(1.32); return sway(m, .06, .62, .42)
def ciuffo(seme=1, n=7, h=.24, r=.10, c0='#2f9a6a', c1='#8fe59a'):
    rng = np.random.default_rng(seme); P = []
    for k in range(n):
        a = rng.random() * 6.28; q = r * rng.random() ** .5; hh = h * (.65 + .5 * rng.random()); w = .020 + .012 * rng.random(); d = .32 * hh * (q / r + .25); ca, sa = math.cos(a), math.sin(a); p = []
        for f, g in ((0, 1.), (.5, .8), (1., .0)):
            x = ca * (q + d * f * f * 1.4); z = sa * (q + d * f * f * 1.4); y = hh * f * (1 - .12 * f); p += [(x - sa * w * g, y, z + ca * w * g), (x + sa * w * g, y, z - ca * w * g)] if g else [(x, y, z)]
        m = M(p, [[0, 1, 3], [0, 3, 2], [2, 3, 4]], np.tile(norm(np.array([ca * .35, 1., sa * .35])), (5, 1))); m.c = misto(c0, c1, np.array([0, 0, .55, .55, 1.])); P.append(m)
    m = unisci(P).doppia(); m.n = np.abs(m.n) * [0, 1, 0] + m.n * [1, 0, 1] * .4; m.n = norm(m.n); m.a = .55 + .45 * np.clip(m.p[:, 1] / h * 1.6, 0, 1); m.mat(FOGLIA); m.vento(lambda p: .5 * np.clip(p[:, 1] / h, 0, 1.5) ** 1.4); return m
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
def sasso(seme=1, R=.5, sch=.75, lod=2, c0='#6f64a8', c1='#b9add8'):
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
    g = tornio(raccorda([(.0, 0), (R * .30, 0), (R * .21, h * .4), (R * .24, h * .86)], .05, 3), 12, 60).col('#efe6f6', '#fff9ff').mat(INTONACO, .5); t = np.linspace(0, 1, 9); cp = [(R * math.sin(a * math.pi / 2), h * .80 + R * .72 * math.cos(a * math.pi / 2)) for a in t]; c = tornio([(R * .22, h * .84), (R * .92, h * .755)] + cp[::-1], 18, 50); c.col(lambda p, n: misto(c0, c1, np.clip((p[:, 1] - h * .78) / (R * .8), 0, 1) ** 1.4)); c.mat(INTONACO, .5).luce(lambda p: luce * (.35 + .65 * ss(h * 1.1, h * .74, p[:, 1]))); P = [g, c]; rng = np.random.default_rng(seme)
    for k in range(7): a = k * 2.4 + rng.random(); e = .35 + .55 * (k / 7); d = np.array([math.sin(e * 1.4) * math.cos(a), math.cos(e * 1.4), math.sin(e * 1.4) * math.sin(a)]); s = sfera(.030 + .02 * rng.random(), 8, .012); s.col('#fffaff').luce(luce * .7); ax = np.cross([0, 1, 0], d); s.rot(ax if np.linalg.norm(ax) > 1e-3 else 'x', math.degrees(math.acos(d[1]))); P.append(s.tr(d[0] * R * .99, h * .80 + d[1] * R * .73, d[2] * R * .99))
    return ao(unisci(P), .5, 40, passo=.002, mxs=4)
def modelli():
    A = lambda *a, **k: (lambda: albero(*a, **k)); O = {}
    O['albero1'] = A(1); O['albero2'] = A(4, 3.80, (1.42, 1.58, 1.42), (430, 280, 108), gobbe=7, amp=.2); O['alberello'] = A(9, 2.10, (1.02, .95, 1.02), (230, 150, 64), (.45, .55, .86), 5, .16)
    O['abete1'] = lambda: abete(3); O['abete2'] = lambda: abete(6, 3.6, 6, 1.05); O['cespuglio1'] = lambda: cespuglio(5); O['cespuglio2'] = lambda: cespuglio(8, (.84, .60, .68), (230, 96))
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
