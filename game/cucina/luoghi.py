# Dove sta ogni cosa nel Rift: edifici, ponti, lampioni, arredi. Scrive ../data/luoghi.json, letto dal gioco e dalla semina del bosco.
import json, sys, math, numpy as np, shapely
import pianta as W, terra as Te
from shapely.geometry import Point, LineString
O = []
def liv(x, z): return int(Te.livello(np.array([x]), np.array([z]))[0])
def q(x, z): k = liv(x, z); return W.H[k] if k else 0.
def metti(m, x, z, r=0, y=None, k=1., c=None, **e): o = dict(m=m, p=[round(float(x), 2), round(float(q(x, z) if y is None else y), 2), round(float(z), 2)], r=round(float(r), 1)); o.update({} if k == 1 else dict(k=k)); o.update({} if c is None else dict(c=c)); o.update(e); O.append(o); return o
# edifici ------------------------------------------------------------------------------------------------------------
metti('cupola', -22.5, -15.5, 0, id='colonia'); metti('sartoria', -28.4, 11.5, 90, id='sartoria', c=['2b2930', 'f5b81c', '1f1d24', '9a4dff']); metti('emporio', -28.0, 21.0, 90, id='emporio', c=['2b2f3a', '19b8b0', '1d1f2a', 'ff5fb8']); metti('bacheca', -17.4, 3.6, -50, id='bacheca'); metti('fontana', -22, 0, 0, id='fontana'); metti('capsula', -20, 38.4, 0, id='capsula'); metti('osservatorio', 24, -55.4, 0, id='osservatorio'); metti('palco', 38.6, -22.2, -20, id='palco'); metti('soglia', -54.6, -11.4, 60, id='soglia')
CASE = [('casa0', -42.6, -6.6, 90, ['34323a', '2a282f', '26242b', 'f7902a']), ('casa1', -35.2, 13.0, 200, ['ebe6ea', '9c82d8', '5a32b4', 'a06bff']), ('casa2', -49.8, 8.6, 60, ['3a3f6c', '1fb4c8', 'ffb84f', '8fe9ff']), ('casa3', -34.6, -10.6, -90, ['3f3868', '4a35a8', 'ffb84f', 'ffe2a8']), ('casa1', -56.4, 17.8, 90, ['cfe6ee', '4a8fd0', '2a5a9a', '5ff0ff']), ('casa2', -45.8, 18.6, 180, ['38466e', '5f7df0', 'ffb84f', 'b9c8ff'])]
for i, (m, x, z, r, c) in enumerate(CASE):
    metti(m, x, z, r, c=c, id=f'casa{i + 1}'); d, f = W.rot2(r); a = np.array([x, z]); D = 2.55 if m == 'casa2' else 3.3 if m == 'casa1' else 2.2; p = a + d * (D + 1.5) + f * 1.55; metti('posta', *p, r, c=['ffffff', 'ffffff', 'ffffff', c[1]])
    for s in (-1, 1) if m not in ('casa0', 'casa1') else (): # staccionata ai due lati del giardino
        for t in (.0, 2.0): b = a + f * s * (3.55 if m != 'casa2' else 3.45) + d * (t + .7); metti('staccionata', *b, r + 90)
        b = a + f * s * 2.55 + d * 3.72; metti('staccionata', *b, r)
# ponti e molo ---------------------------------------------------------------------------------------------------------
def fra(m, a, b, y, **e): v = np.array(b) - np.array(a); return metti(m, a[0], a[1], math.degrees(math.atan2(v[0], v[1])), y=y, **e)
fra('ponte', (-11.7, 8.05), (2.83, 7.0), 2.03, id='passerella'); fra('molo', (-6.4, 32.1), (6.0, 32.1), 2.02, id='molo'); F = W.FIUME; s0 = F.project(Point(-13.4, -19.2)); A, B = F.interpolate(s0 - .5), F.interpolate(s0 + .5); metti('ponte_pietra', -13.5, -19.3, 81, y=2.02, id='ponte'); a, b = np.array([30.5, 6.2]), np.array([44.6, -2.0]); m = (a + b) / 2; v = b - a; metti('arco', *m, -math.degrees(math.atan2(v[1], v[0])), y=.35, k=.92, id='arco')
# guglie di roccia ------------------------------------------------------------------------------------------------------
for i, (x, z, k, y) in enumerate([(-56, -60, 1.5, 15.2), (-11.5, -63.5, 1.25, 15.2), (47, -63, 1.6, 15.2), (66, -47, 1.5, 15.2), (-67, -39, 1.4, 15.2), (-67.5, 30, 1.3, 15.2), (68, 26, 1.2, 15.2)]): metti(['guglia1', 'guglia2'][i % 2], x, z, i * 71, y=y, k=k)
# isole sospese sul lago ---------------------------------------------------------------------------------------------------
for m, x, z, r, y, k in (('isola1', 21.0, 25.0, -35, 8.2, 1.05), ('isola2', 35.0, 13.5, 20, 9.4, .9), ('isola3', -1.4, 20.8, 60, 4.7, .62), ('isola3', 27.0, -9.4, 140, 5.6, .55), ('isola2', 52, 45, -60, 14.5, 1.5), ('isola1', 9, 53, 10, 12.5, 1.25)): metti(m, x, z, r, y=y, k=k)
# la piazza dell'agorà: due ali di colonne attorno alla fontana, bracieri, vasche con gli alberi, insegne -----------------------
FX, FZ, RP = -22, 0, 7.9
def attorno(a, r): return FX + r * math.sin(math.radians(a)), FZ + r * math.cos(math.radians(a))
for a in (136, 224): metti('portico', *attorno(a, RP), a)
for x, z in (attorno(156.5, 6.7), attorno(203.5, 6.7), (-25.6, -1.55), (-25.6, 3.55), (17.6, -37.6), (23.4, -37.6), (-23.4, 32.6), (-15.6, 41.6)): metti('braciere', x, z)
for x, z, r in ((*attorno(78, 6.8), 0), (*attorno(309, 6.9), 0), (-18.5, 12.9, 0), (-18.3, 17.9, 0), (-18.1, 22.9, 0)): metti('vasca', x, z, r)
for x, z, r in ((-18.4, 15.4, 90), (-18.2, 20.4, 90), (-33.4, 4.6, 90), (-33.4, -2.6, 90), (19.6, -48.9, 0), (28.4, -48.9, 0)): metti('fioriera', x, z, r)
for m, x, z, r in (('totem1', -17.5, 27.6, 0), ('totem2', -18.2, 10.9, 0), ('totem3', -14.0, 31.5, 90), ('totem4', -38.6, -10.9, 90)): metti(m, x, z, r)
# arredi ----------------------------------------------------------------------------------------------------------------
for a in (135, 225, 338): x, z = -22 + 4.75 * math.sin(math.radians(a)), 4.75 * math.cos(math.radians(a)); metti('panchina', x, z, a + 180)
for x, z, r in ((-14.2, 5.4, 95), (-14.2, 11.2, 85), (-24.2, 41.2, 150), (-15.0, 34.2, -40), (19.2, -51.2, 15), (28.8, -51.2, -15), (9.6, 7.4, -100), (30.2, -18.6, 0), (47.6, 13.4, -95), (-58.0, -7.6, 100)): metti('panchina', x, z, r)
for x, z, r in ((-25.4, 36.4, 0), (-13.2, 39.2, 0), (21.0, -47.0, 0), (27.0, -47.0, 0)): metti('stendardo', x, z, r)
for x, z, r in ((-26.4, -2.7, 40), (-17.6, -18.4, -30), (7.0, -22.6, 10), (-38.2, -1.4, 0), (22.6, -36.0, 0), (48.4, -2.2, -40)): metti('cartello', x, z, r)
for x, z, r in ((-25.4, 25.2, 12), (-26.1, 25.4, 40), (-7.4, 34.0, 10), (43.0, -19.2, 25)): metti('cassa', x, z, r)
metti('cassa', -25.7, 25.25, 60, y=2.6)
for x, z in ((-24.7, 25.7), (-8.3, 34.3), (42.6, -20.2)): metti('barile', x, z)
# lampioni e paletti lungo i sentieri --------------------------------------------------------------------------------------
S = W.sentieri(); T = S[0].union(S[1]); SC = shapely.union_all([W.rettangolo(s[:2], s[2], s[3] + 1.0, 5.4, 1.0) for s in Te.SC]); ACQ = Te.RIVA; messi = []; lato = 1
def buono(x, z, r): p = Point(x, z); return liv(x, z) > 0 and T.distance(p) > .12 and SC.distance(p) > .4 and all(np.hypot(x - o['p'][0], z - o['p'][2]) > {'cupola': 6.2, 'osservatorio': 5.4, 'palco': 4.6, 'capsula': 3.6, 'fontana': 3., 'soglia': 3.2, 'staccionata': 1.4, 'portico': 3.9, 'vasca': 1.7, 'fioriera': 1.6, 'braciere': 1.5, 'totem1': 1.4, 'totem2': 1.4, 'totem3': 1.4, 'totem4': 1.4, 'isola1': 0, 'isola2': 0, 'isola3': 0}.get(o['m'], 4.4 if o['m'][:4] in ('casa', 'sart', 'empo') and o['m'] != 'cassa' else .9) for o in O if not o['m'].startswith('guglia')) and all(np.hypot(x - a, z - b) > r for a, b in messi) and min(b.distance(p) for b in Te.L_BORDI.values()) > .55
Te.L_BORDI = {k: v.boundary for k, v in Te.L.items()}
for t, w, P in W.SENTIERI:
    L = LineString(P); n = ('lampione', 'lampione2')[len(messi) % 2] if t == 0 else 'paletto'; passo = 7.6 if t == 0 else 6.4; d = 1.2
    while d < L.length:
        for prova in (lato, -lato):
            a, b = L.interpolate(max(d - .3, 0)), L.interpolate(min(d + .3, L.length)); v = np.array([b.x - a.x, b.y - a.y]); v /= np.linalg.norm(v) + 1e-9; c = L.interpolate(d); s = np.array([v[1], -v[0]]) * prova * (w / 2 + .50); x, z = c.x + s[0], c.y + s[1]
            if buono(x, z, passo * .8): g = math.degrees(math.atan2(s[1], -s[0])); metti(n, x, z, g if n != 'paletto' else 0); messi.append((x, z)); lato = -prova; d += passo - 1.2; break
        d += 1.2
if __name__ == '__main__':
    json.dump(dict(oggetti=O), open(sys.argv[1], 'w'), separators=(',', ':')); from collections import Counter; print(len(O), dict(Counter(o['m'] for o in O)))
