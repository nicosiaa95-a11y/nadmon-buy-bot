# Dati per camminare: contorni solidi di edifici e arredi, pedane e ponti, rete dei sentieri. Scrive ../data/fisica.json
# Tutto è in coordinate del modello (x, z) in metri; il gioco applica posto, giro e scala di luoghi.json.
import json, sys, math, gzip, struct, numpy as np, shapely
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import unary_union
import pianta as W
from pacco import leggi
def maglia(pk, nome, l=0):
    j, b, o = pk; d = j[nome]; a = d['l'][min(l, len(d['l']) - 1)]; p = np.frombuffer(b, 'i2', a['n'] * 4, o + a['p']).reshape(-1, 4)[:, :3] * d['q'] + np.array(d['o']); t = np.frombuffer(b, 'u2' if a['n'] < 65536 else 'u4', a['k'], o + a['i']).reshape(-1, 3); return p, t
def taglia(q, y, su):
    """tiene la parte di poligono sopra (o sotto) la quota y"""
    o = []; n = len(q)
    for i in range(n):
        a, b = q[i], q[(i + 1) % n]; da, db = (a[1] - y) * su, (b[1] - y) * su
        if da >= 0: o.append(a)
        if da * db < 0: t = da / (da - db); o.append(a + (b - a) * t)
    return o
def impronta(p, t, y0, y1, chiudi=.09, sempl=.045):
    q = p[t]; s = (q[:, :, 1].max(1) > y0) & (q[:, :, 1].min(1) < y1); P = []
    for tr in q[s]:
        r = taglia(taglia(list(tr), y0, 1), y1, -1)
        if len(r) < 2: continue
        c = np.array(r)[:, [0, 2]]
        g = Polygon(c).buffer(.012) if len(r) > 2 else LineString(c).buffer(.012)
        if not g.is_empty: P.append(g)
    u = unary_union(P).buffer(chiudi).buffer(-chiudi).simplify(sempl); return [Polygon(g.exterior) for g in getattr(u, 'geoms', [u]) if g.area > .006]
def solidi(pk, nome, y0, y1, alto=None, **k):
    """contorno del modello nella fascia del corpo: cerchi dove si può, altrimenti segmenti"""
    p, t = maglia(pk, nome); al = float(p[:, 1].max()) if alto is None else alto; S = []; C = []
    for g in impronta(p, t, y0, y1, **k):
        m = shapely.minimum_bounding_circle(g); r = math.sqrt(m.area / math.pi); c = m.centroid
        if g.area / m.area > .74 or r < .2: C.append([round(c.x, 3), round(c.y, 3), round(r * (.97 if r > .2 else 1), 3), 0, round(al, 2)]); continue
        g = shapely.geometry.polygon.orient(g, 1); e = list(g.exterior.coords)
        S += [[round(v, 3) for v in (*e[i], *e[i + 1])] for i in range(len(e) - 1)]
    o = {}; S and o.update(s=S, h=[0, round(al, 2)]); C and o.update(c=C); return o
def rete():
    """sentieri, scale e ponti come grafo: nodi [x, z, y] e archi [a, b, tipo]"""
    import terra as Te
    L = [LineString(p) for _, _, p in W.SENTIERI]; N = []; A = {}
    def nodo(x, z, y=None):
        for i, (a, b, c) in enumerate(N):
            if math.hypot(a - x, b - z) < .9 and (y is None or abs(c - y) < 1): return i
        N.append((round(x, 2), round(z, 2), round(float(W.H[int(Te.livello(np.array([x]), np.array([z]))[0])]) if y is None else y, 2))); return len(N) - 1
    def arco(a, b, k=0):
        if a != b: A[(min(a, b), max(a, b))] = k
    tagli = {i: {0., l.length} for i, l in enumerate(L)}
    for i, l in enumerate(L):
        for c in l.coords: tagli[i].add(l.project(Point(c)))
        for j, m in enumerate(L):
            if i == j: continue
            for c in (m.coords[0], m.coords[-1]):
                if l.distance(Point(c)) < 1.6: tagli[i].add(l.project(Point(c)))
            x = l.intersection(m)
            for g in getattr(x, 'geoms', [x]):
                if g.geom_type == 'Point': tagli[i].add(l.project(g))
    capi = []
    for i, l in enumerate(L):
        s = sorted(tagli[i]); q = []
        for a, b in zip(s, s[1:]): n = max(1, round((b - a) / 5.)); q += [a + (b - a) * k / n for k in range(n)]
        q.append(s[-1]); v = [nodo(*l.interpolate(d).coords[0]) for d in q]
        for a, b in zip(v, v[1:]): arco(a, b)
        capi += [v[0], v[-1]]
    vic = lambda i, r, dy=.6: [j for j in range(len(N)) if j != i and math.hypot(N[i][0] - N[j][0], N[i][1] - N[j][1]) < r and abs(N[i][2] - N[j][2]) < dy]
    for i in set(capi):
        for j in vic(i, 1.9): arco(i, j)
    for x, z, a, w, k in Te.SC:
        d, _ = W.rot2(a); su = nodo(x - d[0] * .9, z - d[1] * .9, W.H[k]); giu = nodo(x + d[0] * 5.7, z + d[1] * 5.7, W.H[k - 1]); arco(su, giu, 1)
        for i in (su, giu):
            v = sorted(vic(i, 7.), key=lambda j: math.hypot(N[i][0] - N[j][0], N[i][1] - N[j][1]))[:2]; [arco(i, j) for j in v]
    # passerella verso l'isolotto, molo
    a = nodo(-12.6, 8.1, 2.); b = nodo(3.6, 6.9, 2.); arco(a, b, 2); c = nodo(8.2, 6.0, 2.); arco(b, c); [arco(a, j) for j in sorted(vic(a, 6), key=lambda j: math.hypot(N[a][0] - N[j][0], N[a][1] - N[j][1]))[:1]]
    m = nodo(3.6, 32.1, 2.); n = min((j for j in range(len(N)) if j != m), key=lambda j: math.hypot(-6.6 - N[j][0], 32.1 - N[j][1])); arco(n, m, 2)
    # deve essere tutto collegato
    par = list(range(len(N)))
    def r(i):
        while par[i] != i: i = par[i]
        return i
    for a, b in A: par[r(a)] = r(b)
    g = {}; [g.setdefault(r(i), []).append(i) for i in range(len(N))]; print('rete', len(N), 'nodi', len(A), 'archi', len(g), 'pezzi', [[N[i] for i in v][:3] for v in g.values()][1:]); return N, [[a, b, k] for (a, b), k in A.items()]
def fiume(pk):
    """quota della superficie lungo il corso: [x, z, y]"""
    p, _ = maglia(pk, 'fiume'); o = []
    for d in np.arange(0, W.FIUME.length + .01, 1.5): c = W.FIUME.interpolate(d); q = p[np.argsort(np.hypot(p[:, 0] - c.x, p[:, 2] - c.y))[:4]]; o.append([round(c.x, 2), round(c.y, 2), round(float(q[:, 1].mean()), 2)])
    return o
if __name__ == '__main__':
    ca = leggi('../data/case.txt'); ve = leggi('../data/verde.txt'); M = {}
    for n in ('casa0', 'casa1', 'casa2', 'casa3', 'casa4', 'sartoria', 'emporio'): M[n] = solidi(ca, n, .30, 1.15, sempl=.07)
    def gradi(*L): return [[round(x, 3), round(z, 3), r, h] for w, z0, z1, h in L for r in [min(.54, (z1 - z0) / 2 + .2)] for z in np.arange(z1 - r, z0 + r - .3, -.62) for x in (-(w - r), 0, w - r)] # gradini larghi w da z0 a z1, alti h
    M['casa0']['d'] = [[0, 2.28, 1.20, .05], [0, 2.20, .98, .11]]; M['casa1']['d'] = [[0, 2.30, .92, .09], [0, 2.10, .88, .187], [0, 1.72, .92, .28]]
    M['casa2']['d'] = gradi((1.02, 2.9, 3.52, .08), (.98, 2.6, 3.20, .16), (.94, 1.7, 2.90, .24)); M['casa3']['d'] = gradi((1.0, 2.5, 3.06, .09), (.96, 2.2, 2.74, .18), (.92, 1.4, 2.44, .26)); M['casa4']['d'] = gradi((.98, 2.5, 3.06, .07), (.94, 2.2, 2.74, .14), (.90, 1.2, 2.44, .21))
    for n in ('sartoria', 'emporio'): M[n]['d'] = [[0, 2.02, .80, .20]]
    for n in ('lampione', 'lampione2', 'paletto', 'panchina', 'staccionata', 'bacheca', 'cartello', 'posta', 'stendardo', 'cassa', 'barile', 'vasca', 'fioriera', 'braciere', 'totem1', 'totem2', 'totem3', 'totem4'): M[n] = solidi(ca, n, .12, .9)
    for n in ('guglia1', 'guglia2'): M[n] = solidi(ca, n, 1.5, 4.5, sempl=.12)
    M['arco'] = solidi(ca, 'arco', -1.4, 2.6, sempl=.16, alto=9.2)
    M['portico'] = dict(c=[[round(7.9 * math.sin(math.radians(a)), 3), round(7.9 * math.cos(math.radians(a)) - 7.9, 3), .36, 0, 4.7] for a in (-24, -8, 8, 24)])
    M['fontana'] = dict(c=[[0, 0, 2.0, 0, .46], [0, 0, .5, 0, 2.1]])
    # pedane: d = dischi [x, z, raggio, altezza]
    c = solidi(ca, 'cupola', .75, 1.6, sempl=.07); c['d'] = [[0, 0, 4.72, .12], [0, 0, 4.45, .42]]; M['cupola'] = c
    c = solidi(ca, 'osservatorio', .70, 1.6, sempl=.07); c['d'] = [[0, 0, 3.62, .16], [0, 0, 3.36, .34], [0, 3.3, 1.1, .30]]; M['osservatorio'] = c
    c = solidi(ca, 'capsula', .5, 1.4, sempl=.07); c['d'] = [[0, 0, 2.88, .22]]; M['capsula'] = c
    c = solidi(ca, 'soglia', .75, 1.6, sempl=.05); c['d'] = [[0, 0, 2.68, .22], [0, 0, 2.08, .34]]; M['soglia'] = c
    c = solidi(ca, 'palco', .95, 1.7, sempl=.06); c['d'] = [[0, 0, 3.28, .60], [0, 3.18, 1.08, .20], [0, 3.10, .86, .40]]; M['palco'] = c
    # ponti: p = [semilarghezza, z0, z1, forma, altezza]; forma 0 = piano, 1 = arco, 2 = catenaria
    Z = np.linspace(0, 15, 9); M['ponte'] = dict(p=[.84, 0, 15, 2, .55], s=[[s * .88, float(a), s * .88, float(b)] for s in (-1, 1) for a, b in zip(Z, Z[1:])], h=[-.35, 1.5], c=[[s * .87, z, .15, -.5, 1.4] for s in (-1, 1) for z in (0, 15)])
    M['ponte_pietra'] = dict(p=[1.24, -3.1, 3.1, 1, .75], s=[[s * 1.29, a, s * 1.29, b] for s in (-1, 1) for a, b in ((-3.3, 3.3),)], h=[.35, 2.2]); M['molo'] = dict(p=[1.14, 0, 11, 0, 0], c=[[s * 1.17, 10.5, .13, -.3, 1.] for s in (-1, 1)])
    T = {}
    for n in ve[0]:
        if n[:4] in ('albe', 'abet'): p, t = maglia(ve, n); q = p[(p[:, 1] > .25) & (p[:, 1] < .7)]; r = np.hypot(*(q[:, [0, 2]] - 0).T); T[n] = [round(float(np.percentile(r, 40 if n[0] == 'a' and 'abete' not in n else 30)), 2), 3.]
    T.update(abete1=[.52, 3.], abete2=[.44, 3.], cespuglio1=[.62, .8], cespuglio2=[.74, .9], cristalli1=[.42, 1.5], cristalli2=[.30, .6], cristalli3=[.62, 2.1], sasso1=[.40, .3], sasso3=[.66, .5], fungo2=[.13, .7])
    N, A = rete(); import terra as Te; o = dict(modelli=M, fiume=fiume(leggi('../data/terra.txt')), quote=W.H, tronchi=T, scale=[[round(v, 3) for v in s] for s in Te.SC], nodi=N, archi=A); json.dump(o, open(sys.argv[1], 'w'), separators=(',', ':')); print(T); [print(k, len(v.get('s', [])), 'segmenti', len(v.get('c', [])), 'cerchi', [x[:3] for x in v.get('c', [])][:4]) for k, v in M.items()]
