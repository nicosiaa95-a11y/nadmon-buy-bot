# La pianta del Rift: livelli, lago, fiume, sentieri, scale, luoghi. Tutto in metri, x verso est, z verso sud.
import numpy as np, math
from shapely.geometry import Polygon, MultiPolygon, LineString, Point, box
from shapely.geometry.polygon import orient
from shapely import affinity
from shapely.ops import unary_union
H = [0, 2.0, 4.6, 7.2, 9.8, 15.5]           # quota dei livelli (0 = fondo lago, 5 = creste)
ACQUA_FIUME = 1.55; LAGO = (.35, 1.55)      # superficie del fiume; lago in secca e in piena
E = 70                                       # semilato del mondo modellato
def morb(P, r=2.2, r2=None): r2 = r if r2 is None else r2; return P.buffer(r, quad_segs=5).buffer(-r - r2, quad_segs=5).buffer(r2, quad_segs=5)
LAGO_P = [(-90, 62), (-40, 57), (-24, 52), (-11, 47), (-4, 40), (-5, 30), (-11, 22), (-13, 12), (-12, 2), (-8, -7), (1, -13), (12, -16.5), (24, -17), (35, -14), (43, -6), (46, 5), (45, 18), (49, 31), (57, 42), (90, 52), (90, 120), (-90, 120)]
L2_P = [(-90, 27), (-52, 26), (-42, 21), (-34.5, 13), (-31, 6), (-31, -4), (-33, -12), (-28, -20), (-20, -25), (-19.5, -34), (-20.5, -48), (-14, -52), (-8, -48), (-8.5, -34), (-7, -27), (0, -26), (9, -26), (20, -29), (32, -28.5), (42, -25), (51, -17), (56, -6), (58, 10), (64, 21), (90, 25), (90, -90), (-90, -90)]
L3_P = [(-90, 9), (-61, 7), (-51, -1), (-47, -9), (-47, -18), (-41, -28), (-31, -33), (-20.3, -36), (-21, -49), (-14, -53), (-7.5, -49), (-7, -40), (5, -38.5), (14, -39), (27, -39), (38, -37), (49, -30), (58, -18), (62, -3), (68, 6), (90, 9), (90, -90), (-90, -90)]
L4A_P = [(-90, -13), (-64, -15), (-58, -24), (-51, -35), (-39, -42), (-27, -46), (-22, -52), (-21, -90), (-90, -90)]
L4B_P = [(6, -90), (8, -53), (16, -47.5), (32, -47.5), (42, -44), (53, -36), (62, -24), (68, -13), (90, -9), (90, -90)]
CR_P = [[(-90, -52), (-60, -48), (-52, -56), (-38, -55), (-30, -61), (-21, -60), (-14, -56), (-6, -60), (4, -62), (14, -60), (26, -62), (36, -58), (48, -60), (56, -50), (64, -42), (90, -38), (90, -90), (-90, -90)], [(-90, -52), (-63, -40), (-67, -26), (-63, -8), (-68, 8), (-65, 24), (-69, 40), (-66, 56), (-90, 60)], [(90, -40), (69, -28), (73, -12), (69, 6), (74, 22), (70, 38), (90, 46)]]
FIUME = LineString([(-14, -44), (-14.6, -36), (-12.6, -28), (-13.6, -19), (-12.2, -11), (-9.0, -4), (-7, 2)])
ISOLA = Polygon([(3.0, 3.6), (6.0, .4), (11, .6), (14.2, 4.4), (13.6, 9.2), (9.6, 12.2), (5.0, 11.2), (2.4, 7.6)])
# scale: (x, z) del bordo alto, direzione di discesa (gradi: 0=sud, 90=est), larghezza, livello alto
SCALE = [(-31.0, 1.0, 90, 3.6, 2), (4.5, -26.0, 0, 3.6, 2), (53.6, -11.3, 295 + 180 - 180, 3.2, 2), (-47.0, -13.5, 90, 3.0, 3), (20.5, -39.0, 0, 3.0, 3), (24.0, -47.5, 0, 3.0, 4), (-36.2, -30.3, 28, 3.0, 3)]
def _sc():
    """aggancia ogni scala al bordo del suo livello, che lì viene reso diritto"""
    return SCALE
def rot2(a): a = math.radians(a); return np.array([math.sin(a), math.cos(a)]), np.array([math.cos(a), -math.sin(a)])  # (verso, fianco)
def rettangolo(c, a, largo, davanti, dietro):
    d, f = rot2(a); c = np.array(c); return Polygon([c + f * largo / 2 + d * davanti, c - f * largo / 2 + d * davanti, c - f * largo / 2 - d * dietro, c + f * largo / 2 - d * dietro])
def _aggancia(P, s):
    x, z, a, w, k = s; d, f = rot2(a); best = (x, z); l = LineString([(x - d[0] * 7, z - d[1] * 7), (x + d[0] * 7, z + d[1] * 7)]).intersection(P.boundary)
    if not l.is_empty: q = min(getattr(l, 'geoms', [l]), key=lambda g: g.distance(Point(x, z))); best = (q.centroid.x, q.centroid.y)
    return (best[0], best[1], a, w, k)
SCALE[2] = (55.0, -8.4, 296, 3.2, 2)
def livelli():
    mondo = box(-90, -90, 90, 90); lago = morb(Polygon(LAGO_P), 3.0); L = {1: mondo.difference(lago)}; L[2] = morb(Polygon(L2_P), 2.4); L[3] = morb(Polygon(L3_P), 2.4); L[4] = unary_union([morb(Polygon(L4A_P), 2.4), morb(Polygon(L4B_P), 2.4)]); L[5] = unary_union([morb(Polygon(p), 1.6) for p in CR_P])
    canale = unary_union([FIUME.buffer(1.75, quad_segs=6), Point(-14, -44.5).buffer(4.6, quad_segs=10)]); foce = Polygon([(-11.6, -5.4), (-8, -8.4), (-3, -2), (-9, 2)])
    S = []
    for s in SCALE:
        s = _aggancia(L[s[4]], s); x, z, a, w, k = s; fi = rettangolo((x, z), a, w + 1.6, 0, 3.2); fu = rettangolo((x, z), a, w + 1.6, 3.2, 0); L[k] = L[k].union(fi).difference(fu); S.append(s)
    for k in (2, 3, 4): L[k] = L[k].buffer(-.35, quad_segs=4).buffer(.7, quad_segs=4).buffer(-.35, quad_segs=4)
    L[1] = L[1].difference(canale); L[1] = L[1].buffer(-.6, quad_segs=4).buffer(1.2, quad_segs=4).buffer(-.6, quad_segs=4); L[1] = unary_union([L[1], morb(ISOLA, 1.4)])
    for k in (2, 3, 4, 5): L[k] = L[k].intersection(mondo)
    return L, S, canale, lago
# sentieri: (tipo, larghezza, punti); tipo 0 = lastre della colonia, 1 = terra battuta
SENTIERI = [
    (0, 4.4, [(-19, 36), (-20.5, 27), (-22, 18), (-22, 9), (-21.5, 1)]), (0, 3.8, [(-31, 1), (-26, 1), (-21.5, 1)]), (0, 4.4, [(-21.5, 1), (-22, -8)]), (0, 2.8, [(-22, -8), (-20, -15), (-13.4, -19.2), (-6, -20), (4.5, -20.4)]),
    (0, 2.4, [(4.5, -20.4), (4.5, -26)]), (1, 2.2, [(4.5, -20.4), (16, -22.2), (28, -21.6), (37, -19)]), (1, 2.1, [(37, -19), (45, -12), (49.5, -5), (51, 6), (52, 17), (55, 27)]), (1, 2.0, [(50.2, -4), (52.5, -6.6)]),
    (0, 3.0, [(-19, 36), (-12, 34), (-5.5, 32)]), (0, 3.2, [(-21.8, 9), (-15, 8.4), (-11.5, 8)]),
    (0, 2.8, [(-31, 1), (-38, .6), (-42, 1.4)]), (0, 2.5, [(-40, 1), (-40, -7), (-39.6, -13.5), (-47, -13.5)]), (0, 2.5, [(-40, 1), (-43, 8), (-48, 14), (-54, 18)]), (0, 2.1, [(-43.4, 9), (-37.5, 11)]), (0, 2.1, [(-40, -6), (-36, -9)]), (1, 1.9, [(-39.6, -13.5), (-37, -21), (-34, -26)]),
    (1, 2.0, [(-47, -13.5), (-53, -13), (-57, -7)]), (1, 2.0, [(-36.4, -30.8), (-37.6, -34), (-33, -37.4), (-26, -40)]),
    (1, 2.1, [(4.5, -26), (4.5, -31), (12, -33.5), (20.5, -34)]), (1, 2.1, [(4.5, -31), (-3, -32.6), (-6, -36)]), (1, 2.1, [(20.5, -34), (32, -33.4), (43, -28.6), (52, -20), (56, -9.4)]), (0, 2.2, [(20.5, -39), (20.5, -43), (24, -44.2), (24, -47.5)]), (0, 2.3, [(24, -47.5), (24, -52.5)]), (1, 1.9, [(24, -43.8), (36, -41.4), (47, -35)]),
    (1, 1.9, [(-13.4, -19.2), (-9.6, -24), (-9.6, -32), (-9.8, -39)]),
]
PIAZZE = [(0, Point(-22, 0).buffer(8.0, quad_segs=14)), (0, Polygon([(-30.3, 7.2), (-17.4, 7.2), (-16.6, 26.0), (-29.6, 26.0)])), (0, Point(-19, 37).buffer(6.0, quad_segs=12)), (0, Point(24, -53.4).buffer(5.6, quad_segs=10)), (0, Point(37.5, -20.6).buffer(4.4, quad_segs=10)), (1, Point(52, 10).buffer(4.0, quad_segs=8)), (0, Point(-41, 1).buffer(3.2, quad_segs=8)), (1, Point(-54, -10).buffer(3.4)), (0, Point(8.2, 6.0).buffer(2.4, quad_segs=8))]
def sentieri():
    o = {0: [], 1: []}
    for t, w, p in SENTIERI: o[t].append(LineString(p).buffer(w / 2, quad_segs=6, join_style='round'))
    for t, p in PIAZZE: o[t].append(p)
    return {t: morb(unary_union(v), .5, .35) for t, v in o.items()}
if __name__ == '__main__':
    import sys; from PIL import Image, ImageDraw
    L, S, can, lago = livelli(); k = 8; im = Image.new('RGB', (140 * k, 140 * k), '#3aa7c9'); d = ImageDraw.Draw(im); q = lambda c: [((x + 70) * k, (z + 70) * k) for x, z in c]; col = {1: '#6fcf8f', 2: '#58b87c', 3: '#46a06d', 4: '#378a5e', 5: '#8672c4'}
    for n in L:
        for g in getattr(L[n], 'geoms', [L[n]]):
            d.polygon(q(g.exterior.coords), fill=col[n], outline='#333')
            for h in g.interiors: d.polygon(q(h.coords), fill='#3aa7c9')
    for t, p in sentieri().items():
        for g in getattr(p, 'geoms', [p]): d.polygon(q(g.exterior.coords), fill=['#e3d7f0', '#d8b48a'][t])
    for s in S: d.polygon(q(rettangolo(s[:2], s[2], s[3], 5.0, .3).exterior.coords), fill='#ffffff', outline='#000'); d.text(q([s[:2]])[0], str(S.index(s)), fill='#f00')
    im.save(sys.argv[1]); print(S)
