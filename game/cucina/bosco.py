# Semina del Rift: alberi, siepi, fiori, cristalli, sassi; poi la mappa del suolo (ombra ambientale, chiazze, sentieri).
from forme import *
import terra as Te, pianta as W, piante as Pi, shapely, sys, time
from shapely.geometry import Point
from scipy.ndimage import distance_transform_edt, gaussian_filter, zoom
from PIL import Image, ImageDraw
import json, os
DATI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); OGG = json.load(open(DATI + '/luoghi.json'))['oggetti']
RAGGIO = dict(cupola=5.6, sartoria=4.2, emporio=4.4, bacheca=1.7, fontana=2.1, capsula=3.2, osservatorio=5.0, palco=4.4, soglia=3.0, casa0=4.1, casa1=4.1, casa2=4.1, casa3=4.1, casa4=4.1, ponte=0, molo=0, ponte_pietra=2.6, arco=0, guglia1=2.6, guglia2=2.4, panchina=.95, stendardo=.45, cartello=.5, cassa=.6, barile=.6, lampione=.45, lampione2=.45, paletto=.35, posta=.4, staccionata=.75, portico=0, vasca=1.35, fioriera=1.35, braciere=.7, totem1=.8, totem2=.8, totem3=.8, totem4=.8, isola1=0, isola2=0, isola3=0)
LUOGHI = [(o['p'][0], o['p'][2], RAGGIO[o['m']] * o.get('k', 1), o['m'] not in ('lampione', 'lampione2', 'paletto', 'staccionata', 'posta')) for o in OGG if RAGGIO[o['m']]]; LUOGHI += [(o['p'][0] + math.cos(math.radians(o['r'])) * u, o['p'][2] - math.sin(math.radians(o['r'])) * u, 1.15, True) for o in OGG if o['m'] == 'portico' for u in (-3.2, -1.6, 0, 1.6, 3.2)]; LX = np.array([l[:3] for l in LUOGHI])
def rumore(x, z, s=0): return .5 + .25 * np.sin(x * .11 + s + 1.7 * np.sin(z * .07 + s)) + .25 * np.sin(z * .13 - s * 1.3 + 1.3 * np.sin(x * .09 - s))
SENT = W.sentieri(); TS = SENT[0].union(SENT[1]); shapely.prepare(TS); BORDI = {k: v.boundary for k, v in Te.L.items()}; SCA = shapely.union_all([W.rettangolo(s[:2], s[2], s[3] + 1.2, 5.6, 1.2) for s in Te.SC]); shapely.prepare(SCA)
def libero(x, z, r, sent=.4, bordo=.9, luoghi=1.):
    p = shapely.points(x, z); k = Te.livello(x, z); ok = (k > 0) & (np.abs(x) < 69) & (np.abs(z) < 69); ok &= shapely.distance(TS, p) > r + sent; ok &= shapely.distance(SCA, p) > r
    for i, b in BORDI.items(): ok &= shapely.distance(b, p) > bordo + r * .35
    for a, b, q, gr in LUOGHI: ok &= np.hypot(x - a, z - b) > (q * luoghi if q > 1.5 else q) + r
    return ok, k
def semina(rng, prova, passo, rmin, occ, dens, **k):
    """punti sparsi a distanza minima; occ = lista condivisa di (x,z,r)"""
    x = rng.uniform(-68, 68, prova); z = rng.uniform(-68, 68, prova); ok, lv = libero(x, z, rmin, **k); ok &= rng.random(prova) < dens(x, z, lv); o = []
    for a, b, l in zip(x[ok], z[ok], lv[ok]):
        if all((a - c) ** 2 + (b - d) ** 2 > (passo * .5 + e) ** 2 for c, d, e in occ): occ.append((a, b, passo * .5)); o.append((a, b, l))
    return o
def tutto(seme=7):
    r = np.random.default_rng(seme); I = {}; occ = []; H = np.array(W.H)
    def metti(n, x, z, k, giro=None, sc=1., tinta=0, dy=0): I.setdefault(n, []).append((x, H[k] + dy if k else float(Te.letto(np.array([x]), np.array([z]))[0]) + dy, z, r.uniform(0, 360) if giro is None else giro, sc, tinta))
    # alberi nelle vasche; filari di cipressi dietro il colonnato e ai lati delle scale
    for i, o in enumerate(o for o in OGG if o['m'] == 'vasca'): I.setdefault(['albero1', 'albero2', 'albero1'][i % 3], []).append((o['p'][0], o['p'][1] + .33, o['p'][2], 47 * i, (.80, .74, .82)[i % 3], (1, 0, 3, 1, 0, 3)[i % 6]))
    fila = [(-22 + 9.5 * math.sin(math.radians(a)), 9.5 * math.cos(math.radians(a))) for a in (119, 131, 143, 155, 205, 217, 229)] + [(-32.6, -5.2), (-32.6, 7.2), (-30.4, 28.6), (-28.6, 30.4), (2.0, -27.6), (7.0, -27.6), (17.8, -41.2), (23.4, -41.0), (18.6, -53.6), (29.4, -53.6)]
    for i, (a, b) in enumerate(fila):
        k = int(Te.livello(np.array([a]), np.array([b]))[0])
        if k: occ.append((a, b, .9)); metti('abete2' if i % 3 else 'abete1', a, b, k, sc=(.92, 1.04, .98)[i % 3], tinta=i % 2)
    vill = lambda x, z: np.exp(-(((x + 34) / 16) ** 2 + ((z - 2) / 20) ** 2))
    # alberi: 0 smeraldo 1 menta 2 viola 3 rosa 4 ciano 5 oro ; abeti: 0 pino 1 pino viola
    for a, b, k in semina(r, 9000, 4.5, 1.1, occ, lambda x, z, k: np.where(k >= 5, .0, .10 + .40 * (rumore(x, z) > .52) - .22 * vill(x, z) - .10 * (k == 1)), bordo=1.5):
        alto = k >= 3 or (k == 2 and r.random() < .22); q = rumore(a, b, 2.1)
        if alto and r.random() < .74: metti(['abete1', 'abete1', 'abete2'][r.integers(3)], a, b, k, sc=r.uniform(.86, 1.16), tinta=int(r.random() < .22))
        else: t = [0, 2, 3, 4, 1][int(q * 4.99)] if r.random() < .72 else r.integers(0, 5); metti(['albero1', 'albero2', 'albero1', 'alberello'][r.integers(4)], a, b, k, sc=r.uniform(.88, 1.12), tinta=int(t))
    for a, b, k in semina(r, 9000, 5.2, .5, occ, lambda x, z, k: (k == 5) * .6, bordo=1.2): metti('abete1', a, b, k, sc=r.uniform(.8, 1.25), tinta=int(r.random() < .3))
    for a, b, k in semina(r, 6000, 1.9, .6, occ, lambda x, z, k: np.where(k >= 5, 0, .05 + .30 * (rumore(x, z, 5) > .62)), bordo=.7): metti(['cespuglio1', 'cespuglio2'][r.integers(2)], a, b, k, sc=r.uniform(.85, 1.2), tinta=int([0, 1, 2, 3, 4][r.integers(5)]))
    # cristalli: campo a est, qualcuno sparso
    for a, b, k in semina(r, 9000, 2.6, .7, occ, lambda x, z, k: np.where(k >= 5, 0, .9 * np.exp(-(((x - 53) / 8) ** 2 + ((z - 9) / 13) ** 2)) + .012)): metti(['cristalli1', 'cristalli2', 'cristalli3', 'cristalli2'][r.integers(4)], a, b, k, sc=r.uniform(.8, 1.15))
    for a, b, k in semina(r, 3000, 2.0, .5, occ, lambda x, z, k: np.where(k >= 5, 0, .06)): metti(f'sasso{r.integers(1, 4)}', a, b, k, sc=r.uniform(.7, 1.1))
    # sassi in acqua e sulla riva
    x = r.uniform(-68, 68, 2600); z = r.uniform(-20, 68, 2600); lv = Te.livello(x, z); d = shapely.distance(Te.RIVA, shapely.points(x, z)); n = 0
    for a, b, l, q in zip(x, z, lv, d):
        if l == 0 and .5 < q < 9 and r.random() < .10 and all((a - c) ** 2 + (b - e) ** 2 > 5 for c, e, _ in occ): occ.append((a, b, 1.)); metti(f'sasso{r.integers(1, 4)}', a, b, 0, sc=r.uniform(.6, 1.7), dy=-.08)
    for a, b, k in semina(r, 2600, 1.3, .3, occ, lambda x, z, k: np.where(k >= 5, 0, .02 + .16 * (rumore(x, z, 9) > .7))): metti(f'fungo{r.integers(1, 4)}', a, b, k, sc=r.uniform(.8, 1.25))
    # fiori: ai lati dei sentieri e a gruppi
    F = ['fiore_stella', 'fiore_galassia', 'fiore_luna', 'fiore_coppa']; x = r.uniform(-66, 66, 26000); z = r.uniform(-62, 62, 26000); ok, lv = libero(x, z, .12, sent=.05, bordo=.45, luoghi=.86); d = shapely.distance(TS, shapely.points(x, z)); p = .50 * np.exp(-(d - .35) ** 2 / .12) * (rumore(x * 2, z * 2, 3) > .46) + .10 * (rumore(x * 1.6, z * 1.6, 8) > .74); n = 0
    for a, b, k in np.c_[x, z, lv][ok & (r.random(26000) < p) & (lv < 5)]:
        if all((a - c) ** 2 + (b - e) ** 2 > (.26 + q) ** 2 for c, e, q in occ): occ.append((a, b, .26)); q = rumore(a * 1.5, b * 1.5, 4); metti(F[int(q * 3.99)], a, b, int(k), sc=r.uniform(.85, 1.2), tinta=int(rumore(a * 2.3, b * 2.3, 1) * 3.99))
    x = r.uniform(-66, 66, 9000); z = r.uniform(-62, 62, 9000); ok, lv = libero(x, z, .1, sent=.02, bordo=.4, luoghi=.8)
    for a, b, k in np.c_[x, z, lv][ok & (r.random(9000) < .20) & (lv < 5)]: metti(f'ciuffo{r.integers(1, 4)}', a, b, int(k), sc=r.uniform(.8, 1.3))
    # davanti al palco si balla: niente cespugli, fiori alti o sassi in platea
    platea = lambda x, z: math.hypot((x - 37.9) / 6.4, (z + 15.2) / 4.8) < 1
    for n in list(I):
        if not n.startswith('ciuffo'): I[n] = [v for v in I[n] if not platea(v[0], v[2])]
    # davanti al cancello di chi gioca resta il vialetto: da lì si guarda la propria casa
    for n in list(I):
        if not n.startswith(('ciuffo', 'fiore')): I[n] = [v for v in I[n] if math.hypot(v[0] + 36.6, v[2] + 6.2) > 1.7]
    return {k: np.array(v, 'f4') for k, v in I.items() if v}
def corpo_ombra(I, extra=None):
    """tutto ciò che fa ombra ambientale sul prato, in un'unica mesh leggera"""
    P = Pi.kit(Pacco(), solo=2); G = []
    for n, a in I.items():
        if n.startswith(('ciuffo', 'fiore')): continue
        m = P[n]
        for x, y, z, g, s, _ in a: q = m.copia(); q.sc(float(s)).rot('y', float(g)).tr(x, y, z); G.append(q)
    return G
def corpo_edifici():
    import case as Ca; F = Ca.tutti(); G = []; memo = {}
    for o in OGG:
        n = o['m']; memo.setdefault(n, F[n]() if n not in memo else None); q = memo[n].copia(); G.append(q.sc(o.get('k', 1)).rot('y', o['r']).tr(*o['p']))
    return G
def mappe(I, terreno, extra=(), n=1024):
    """due immagini: colonna di 2 mappe grigie (occlusione, chiazze); vie = distanza dal bordo dei sentieri (rosso) e tipo (verde), senza perdita: il cordolo e il filo di luce nascono da qui"""
    t = time.time(); c = (np.arange(n) + .5) / n * 140 - 70; X, Z = np.meshgrid(c, c); x, z = X.ravel(), Z.ravel(); h = Te.quota(x, z); G = unisci([terreno] + corpo_ombra(I) + list(extra)); R = Raggi(G.p, G.t); O = np.c_[x, h, z]; N = np.tile([0, 1., 0], (len(x), 1)); a = cielo_ao(R, O, N, 28, 4.5, .06).reshape(n, n); lv = Te.livello(x, z).reshape(n, n)
    w = (a > .02).astype('f8'); a = gaussian_filter(a * w, .8) / np.maximum(gaussian_filter(w, .8), .05); a = np.where(gaussian_filter(w, .8) < .06, .5, a); a = np.clip(.20 + .80 * a ** .9, 0, 1)
    v = rumore(X, Z, 1.) * .5 + rumore(X * 3.1, Z * 3.1, 6.) * .3 + rumore(X * 7.3, Z * 7.3, 3.) * .2; k = 4; Q = {}
    for t_, p in SENT.items():
        im = Image.new('L', (n * k // 2, n * k // 2)); d = ImageDraw.Draw(im); s = n * k / 2 / 140
        for g in getattr(p, 'geoms', [p]):
            d.polygon([((a_ + 70) * s, (b_ + 70) * s) for a_, b_ in g.exterior.coords], fill=255)
            for h_ in g.interiors: d.polygon([((a_ + 70) * s, (b_ + 70) * s) for a_, b_ in h_.coords], fill=0)
        q = np.asarray(im) > 127; Q[t_] = (distance_transform_edt(q) - distance_transform_edt(~q)) / s
    sd = np.maximum(Q[0], Q[1]); ty = gaussian_filter((Q[1] > Q[0]).astype('f8'), 2); f = lambda q: q.reshape(n, k // 2, n, k // 2).mean((1, 3)); sd = np.clip(f(sd) / 1.6 * .5 + .5, 0, 1); g8 = lambda q: np.round(np.clip(q, 0, 1) * 255).astype('u1'); print('mappe', round(time.time() - t, 1), 's'); return Image.fromarray(g8(np.concatenate([a, v]))), Image.fromarray(np.dstack([g8(sd), g8(f(ty)), 0 * g8(sd)]))
if __name__ == '__main__':
    d = sys.argv[1]; I = tutto(); print({k: len(v) for k, v in I.items()}, sum(len(v) for v in I.values())); P = Pacco()
    for n, a in I.items(): P.dati('i_' + n, a)
    print(P.scrivi(d + '/semina.txt')); m, _ = Te.tutto(); a, b = mappe(I, m, corpo_edifici()); a.save(d + '/mappe.webp', quality=88, method=6); b.save(d + '/vie.webp', lossless=True, quality=100, method=6)
