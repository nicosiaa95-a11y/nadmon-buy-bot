# Il Rift al neon: gusci lisci con giunti e strisce di luce, vetri veri con le stanze accese dietro, ologrammi.
# Ogni costruttore restituisce la parte piena; la parte di vetro va in VETRO[nome], gli ologrammi in OLO[nome].
from forme import *
import piante as Pi
LUCI = {}    # nome -> [(x, y, z, raggio, colore, forza)]
EDIFICI = ('casa0', 'casa1', 'casa2', 'casa3', 'casa4', 'sartoria', 'emporio', 'cupola', 'osservatorio', 'palco', 'soglia', 'capsula')  # quelli ricchi: livelli di dettaglio più curati
VETRO = {}   # nome -> mesh trasparente (colore = tinta del vetro, occlusione = quanto è opaco)
OLO = {}     # nome -> [(ologramma, x, y, z, scala, giro)]
NERO, NERO1, GOMMA = '#33313a', '#45424d', '#232127'
PIETRA, PIETRA2 = '#a79a98', '#cdc1bd'
CALDO, CALDO1 = '#ffb868', '#ffe2b0'

def slot(m, k, v=.5): m.c[:] = v; return m.tinta(k)
# ---- attrezzi ------------------------------------------------------------------------------------------------------------
def tocca(f, o, d, t1=6., su=0.):
    """punto e normale dove il raggio che torna da o + d*t1 verso o incontra il guscio f"""
    o = np.asarray(o, 'f8'); d = norm(np.asarray(d, 'f8')); t = np.linspace(t1, 0, 700); v = f(o + d * t[:, None]); k = int(np.argmax(v < 0)); a, b = t[max(k - 1, 0)], t[k]
    for _ in range(22):
        m = (a + b) / 2
        if f((o + d * m)[None])[0] > 0: a = m
        else: b = m
    p = o + d * b; n = gradn(f, p[None], .012)[0]; return p + n * su, n
def posa(m, p, n, giro=0):
    """porta un pezzo che guarda +z (y in alto) sul punto p con la faccia verso n"""
    n = norm(np.asarray(n, 'f8')); x = np.cross([0, 1., 0], n); x = norm(x) if np.linalg.norm(x) > 1e-3 else np.array([1., 0, 0]); R = np.c_[x, np.cross(n, x), n]
    if giro: m.rot('z', giro)
    m.p = m.p @ R.T + np.asarray(p, 'f8'); m.n = m.n @ R.T; return m
def lungo(f, coppie, su=0., t1=6.): return np.array([tocca(f, o, d, t1, su)[0] for o, d in coppie])
def neon(P, r=.022, c=None, chiuso=False, seg=6, k=4, v=.56):
    """tubo di luce; senza colore prende la tinta 4 della casa"""
    m = tubo(P, r, seg, not chiuso, chiuso); m = slot(m, k, v) if c is None else m.col(c); return m.luce(1.).mat(PIENO)
def giunto(P, r=.010, k=1, v=.20, c=None, chiuso=False): m = tubo(P, r, 4, False, chiuso); m = slot(m, k, v) if c is None else m.col(c); return m.mat(PIENO)
def rr2(x, y, a, b, r): qx = np.abs(x) - a + r; qy = np.abs(y) - b + r; return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
def cil(p, c, n, r, h0, h1, t=.0):
    """cilindro smussato lungo n fra le quote h0 e h1"""
    q = p - np.asarray(c, 'f8'); a = q @ n; e = np.linalg.norm(q - a[:, None] * n, axis=1); dx = e - r + t; dy = np.abs(a - (h0 + h1) / 2) - (h1 - h0) / 2 + t; return np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - t
def nicchia(poly, prof, dietro=CALDO1, lati=CALDO, lu=(.62, .40), pav=None):
    """stanzina accesa dietro un vetro: contorno nel piano z=0, si apre verso +z e va indietro di prof"""
    m = lastra(poly, prof, 0); m.t = m.t[:, ::-1]; m.n = -m.n; z = m.p[:, 2]; m = pezzo(m, ~(z[m.t] > prof - 1e-6).all(1)); f = (m.n[:, 2] > .5); su = m.n[:, 1] > .6; m.c = np.where(f[:, None], hx(dietro), hx(lati)) * (.80 + .20 * ss(0, prof, m.p[:, 2]))[:, None]; m.e[:, 2] = np.where(f, lu[0], lu[1])
    if pav is not None: m.c[su] = hx(pav); m.e[su, 2] = lu[1] * .55
    return m.tr(0, 0, -prof).mat(PIENO)
def vetro(m, c='#e8f4ff', a=.10): m.col(c); m.a[:] = a; return m
def vaso(r=.10, h=.16, c='#5b4d5c', c2=None): return tornio(raccorda([(0, 0), (r * .74, 0), (r, h * .92), (r, h), (r * .86, h), (r * .84, h * .84), (0, h * .84)], [0, .02, .01, 0, 0, 0, 0], 2), 14, 40).col(c, c2 or c).mat(INTONACO, .4)
def foglie(n, L, W, inc=(20, 60), seme=1, c0='#3a7f45', c1='#a4dc74', r=.0, punta=.8):
    rng = np.random.default_rng(seme); P = []
    for i in range(n): m = Pi.petalo(L * rng.uniform(.8, 1.1), W, punta, 3, .3); m.col(lambda p, q: misto(c0, c1, np.clip(p[:, 2] / L * .9 + rng.uniform(-.08, .08), 0, 1))); m.tr(0, 0, r); m.rot('x', -rng.uniform(*inc)).rot('y', i * 360 / n * 1.0 + rng.uniform(-14, 14)); P.append(m)
    return unisci(P).doppia().mat(FOGLIA)
def pianticella(h=.30, r=.09, seme=1, vc='#5b4d5c', n=9): return unisci([vaso(r, r * 1.5, vc), foglie(n, h, h * .36, (28, 78), seme).tr(0, r * 1.25, 0)])
def agave(r=.40, pot=NERO, seme=2):
    """agave nel vaso scuro con l'anello acceso"""
    rng = np.random.default_rng(seme); P = [slot(tornio(raccorda([(0, 0), (r * .86, 0), (r, .06), (r, .30), (r * .93, .33), (r * .86, .33), (r * .84, .27), (0, .27)], [0, .03, .05, .03, 0, 0, 0, 0], 2), 24, 40), 1, .5).mat(PIENO).lucido(.35), slot(tornio([(r * 1.0, .20), (r * 1.022, .215), (r * 1.022, .245), (r * 1.0, .26)], 24, 30), 4, .5).luce(.55).mat(PIENO)]
    for g, (n, L, inc) in enumerate(((9, .80, 34), (8, .82, 54), (6, .74, 74))):
        for i in range(n): m = Pi.petalo(L * r * 2.2 * rng.uniform(.92, 1.06), r * .52, .92, 5, .42); l = m.p[:, 2].max(); m.c = misto('#3d8258', '#b2dc92', ss(-.1, 1.1, m.p[:, 2] / l)) * (1 + .18 * (np.abs(m.p[:, 0]) / (r * .26)))[:, None]; m.c = np.clip(m.c, 0, 1); m.rot('x', -inc - rng.uniform(-4, 4)).rot('y', 360 / n * (i + .5 * g) + rng.uniform(-6, 6)).tr(0, .27, 0); P.append(m.doppia().mat(FOGLIA).lucido(.2))
    return unisci(P)
def edera(P, n=16, L=.085, seme=1, c0='#3f8a44', c1='#a8e074'):
    """tralcio che pende lungo la spezzata P, foglioline alternate"""
    rng = np.random.default_rng(seme); c = curva(P, 6); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; o = [tubo(c, .006, 3, False).col('#4a7a3a').mat(FOGLIA)]
    for i in range(n):
        t = s[-1] * (i + .4) / n; q = np.array([np.interp(t, s, c[:, k]) for k in range(3)]); l = L * rng.uniform(.7, 1.15); a = i * 137.5 + rng.uniform(-25, 25); f = M([(0, 0, 0), (-.42 * l, -.03 * l, .45 * l), (0, .06 * l, .5 * l), (.42 * l, -.03 * l, .45 * l), (0, -.05 * l, l)], [[0, 2, 1], [0, 3, 2], [1, 2, 4], [2, 3, 4]]); f.col(misto(c0, c1, rng.random())); f.n[:] = [0, 1, 0]; f.rot('x', rng.uniform(15, 60)).rot('y', a); f.n = norm(f.n * .4 + norm(f.p + [0, .02, 0]) * .6); o.append(f.tr(*q).doppia().mat(FOGLIA))
    return unisci(o).vento(lambda p: .35 * np.clip((c[:, 1].max() - p[:, 1]) / 1.2, 0, 1))
def lavanda(n=9, h=.42, r=.16, seme=1, c0='#5a3fae', c1='#b49af2'):
    rng = np.random.default_rng(seme); P = []
    for i in range(n):
        a = i * 2.4; q = r * math.sqrt((i + .5) / n); x, z = q * math.cos(a), q * math.sin(a); H = h * rng.uniform(.78, 1.08); dx, dz = x * .55 + rng.uniform(-.02, .02), z * .55 + rng.uniform(-.02, .02); P.append(tubo([(x * .5, 0, z * .5), (x + dx * .5, H * .62, z + dz * .5)], .007, 3, False).col('#5d9a58').mat(FOGLIA)); s = tornio([(.004, 0), (.020, .02), (.013, .045), (.024, .062), (.015, .088), (.022, .104), (.012, .128), (.016, .142), (0, .175)], 6, 60).col(c0, c1).mat(PELO); P.append(s.tr(x + dx * .5, H * .60, z + dz * .5))
    P.append(foglie(12, h * .55, .030, (35, 75), seme + 3, '#4d8a55', '#9fcf8a', r * .3, 1.)); return unisci(P).vento(lambda p: .40 * np.clip(p[:, 1] / h, 0, 1) ** 1.3)
def monstera(n=6, L=.42, seme=1, h=.45):
    """foglie grandi a cuore con i tagli"""
    rng = np.random.default_rng(seme); P = []
    def foglia(l):
        a = np.radians(np.linspace(-164, 164, 60)); R = .5 * l * (1 - .30 * np.abs(a / math.pi) ** 2.2); q = np.degrees(np.abs(a)); taglio = 1 - .42 * np.clip(np.cos(np.radians((q - 34) * 360 / 27)) * 6 - 4.9, 0, 1) * ((q > 20) & (q < 142)); R = R * taglio; s = np.c_[R * np.sin(a) * .92, l * .46 + R * np.cos(a)]; s = np.r_[s, [(0, l * .13)]]; V, t = triangola([s if _ar(s) > 0 else s[::-1]]); m = M(np.c_[V[:, 0], np.zeros(len(V)), V[:, 1]], t[:, ::-1], np.tile([0, 1., 0], (len(V), 1))); x, z = m.p[:, 0].copy(), m.p[:, 2].copy(); m.p[:, 1] = -.55 * z * z / l + .16 * np.abs(x) - .5 * x * x / l; m.n = norm(np.c_[-.16 * np.sign(x), np.ones(len(x)), 1.1 * z / l]); m.c = misto('#2f7d40', '#98d870', np.clip(.25 + .9 * np.abs(x) / l + .25 * z / l, 0, 1)); return m
    for i in range(n): l = L * rng.uniform(.78, 1.08); g = i * 360 / n + rng.uniform(-16, 16); H = h * rng.uniform(.55, 1.05); a = math.radians(g); e = np.array([math.sin(a), 0, math.cos(a)]); c = curva([(0, 0, 0), e * .08 + [0, H * .6, 0], e * .20 + [0, H, 0]], 4); P.append(tubo(c, .012, 4, False).col('#4d8a45').mat(FOGLIA)); f = foglia(l); f.rot('x', rng.uniform(8, 34)).rot('y', g); P.append(f.tr(*c[-1]).doppia().mat(FOGLIA).lucido(.25))
    return unisci(P).vento(lambda p: .22 * np.clip(p[:, 1] / (h + .1), 0, 1) ** 1.5)
def _ar(P): x, y = P[:, 0], P[:, 1]; return .5 * np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y)
def costola(P, C, w=.055, h=.05, n=1):
    """fascia piatta e bombata che segue la spezzata P su una palla di centro C"""
    P = np.asarray(P, 'f8'); C = np.asarray(C, 'f8'); T = norm(np.gradient(P, axis=0)); N = norm(P - C); B = norm(np.cross(T, N)); u = np.array([-1, -1, -.62, .62, 1, 1]) * w; v = np.array([-h * .7, h * .35, h, h, h * .35, -h * .7]); V = (P[:, None] + B[:, None] * u[None, :, None] + N[:, None] * v[None, :, None]); k, m = V.shape[:2]; g = np.arange(k * m).reshape(k, m); a, b, c, d = g[:-1, :-1].ravel(), g[:-1, 1:].ravel(), g[1:, 1:].ravel(), g[1:, :-1].ravel(); o = M(V.reshape(-1, 3), np.r_[np.c_[a, b, c], np.c_[a, c, d]]); f = o.p[o.t]; q = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); e = f.mean(1) - np.repeat(P[:-1] + (P[1:] - P[:-1]) * .5, m - 1, 0).reshape(-1, 3)[np.r_[np.arange((k - 1) * (m - 1)), np.arange((k - 1) * (m - 1))]]; s = np.sum(q * e, 1) < 0; o.t[s] = o.t[s][:, ::-1]; return o.liscia(40)
def btc(h=.85, sp=.07):
    """la B con le due barre (il simbolo è di pubblico dominio); origine al centro, guarda +z"""
    k = h / 1.; b = lambda pts: np.array(pts) * k
    f = np.r_[[(-.34, -.36), (.06, -.36)], arco(.205, -90, 78, 9, (.10, -.155)), arco(.180, -62, 90, 9, (.055, .180)), [(-.34, .36), (-.34, .245), (-.25, .245), (-.25, -.245), (-.34, -.245)]]; b1 = np.r_[[(-.095, .055), (.03, .055)], arco(.0975, -90, 90, 7, (.03, .1525)), [(-.095, .25)]]; b2 = np.r_[[(-.095, -.25), (.06, -.25)], arco(.1025, -90, 90, 7, (.06, -.1475)), [(-.095, -.045)]]; P = [lastra(b(f), sp, .012 * k, [b(b1), b(b2)], liscio=35)]
    for x in (-.135, .035): P += [lastra(b([(x - .042, y0), (x + .042, y0), (x + .042, y1), (x - .042, y1)]), sp, .010 * k) for y0, y1 in ((.33, .48), (-.48, -.33))]
    return unisci(P)
def bordo(m, forza=.80, d=3.0): return ao(m, d, 48, passo=.03, mxs=3, forza=forza, liscio=1)
def aiuola_curva(a0, a1, R, Rz, w=.24, h=.13, c=(0, 0), n=44, neonr=.016, col=(PIETRA, PIETRA2), fascia=None):
    """cordolo di pietra a tratti d'ellisse con la striscia accesa verso fuori; a0..a1 in gradi da +z verso +x"""
    a = np.radians(np.linspace(a0, a1, n)); E = lambda r: np.c_[c[0] + (R + r) * np.sin(a), -(c[1] + (Rz + r) * np.cos(a))]; q = np.r_[E(0), E(-w)[::-1]]; P = [lastra(q, h, .035, seg=1, liscio=50).rot('x', -90).tr(0, -.02, 0).col(*col).mat(INTONACO, .7)]; e = E(.035); f = np.r_[E(.045), E(-.01)[::-1]]; g = lastra(f, h * .62, .012, liscio=50).rot('x', -90).tr(0, -.03, 0); P.append(slot(g, 1, .42) if fascia is None else g.col(fascia)); P.append(neon(np.c_[e[:, 0], np.full(n, h * .62), -e[:, 1]], neonr, seg=5)); return unisci(P)

def fiorellini(seme=1, col=('#ff9a3c', '#fff4e6'), n=6, h=.26, r=.17):
    """ciuffetto fiorito leggero: petali a cinque punte, cuore giallo, foglie"""
    rng = np.random.default_rng(seme); P = [foglie(11, h * .95, .055, (28, 72), seme, '#3f8a44', '#a8dc74', r * .25, .9)]
    for i in range(n):
        a = i * 2.4 + seme; q = r * math.sqrt((i + .4) / n) * 1.15; H = h * rng.uniform(.82, 1.3); x, z = q * math.cos(a), q * math.sin(a); P.append(tubo([(x * .4, 0, z * .4), (x, H, z)], .0065, 3, False).col('#5d9a58').mat(FOGLIA)); k = Pi.corolla(5, .072, .062, 16, .12, n=2).tinta(0); d = np.linalg.norm(k.p[:, [0, 2]], axis=1) / .072; k.col(lambda p, m: misto(misto(col[i % len(col)], '#ffd36a', .35), col[i % len(col)], np.clip(d * 1.6, 0, 1))); k = unisci([k, sfera(.017, 6, .012).col('#ffd84f').tr(0, .008, 0)]); k.rot('x', 18 + 16 * rng.random()).rot('y', math.degrees(math.atan2(x, z))); P.append(k.tr(x, H, z).mat(PELO))
    return unisci(P).vento(lambda p: .35 * np.clip(p[:, 1] / h, 0, 1.2) ** 1.4)
def cespo(R=.42, seme=1, c0='#2f7d40', c1='#9edc6e', n=70, dim=.30):
    """cespuglio di foglie larghe, verde naturale"""
    m = Pi.nuvole([(0, R * .62, 0, R * .92)], seme, R * .18, lobi=9, piatto=.5, k=R * .2); m = m.semplifica(min(1, 330 / len(m.t)), .20, .3); m.liscia(58); y = m.p[:, 1]; t = np.clip(.10 + .55 * ss(0, R * 1.2, y) + .40 * np.clip(m.n[:, 1], -.3, 1), 0, 1); m.c = misto(c0, c1, t); m.s[:] = 0; m.mat(FOGLIA); Pi.uvfacce(m, 1.3); return m.vento(lambda p: .22 * np.clip(p[:, 1] / R, 0, 1))
def gancio(h=2.2, base=.17, k=None, acc='#ff9a3c', luce='#7deaff'):
    """lampione a gancio: base con l'anello acceso, palo nero, punta ricurva azzurra; il gancio va verso +x"""
    e = h / 2.2; P = [tornio(raccorda([(base * 1.18, 0), (base * 1.18, .05), (base, .09), (base * .98, .15), (base * .5, .19), (.034 * (1 + e) / 2, .27), (.030, h * .5)], .02, 2), 16, 40).col(NERO, NERO1).mat(PIENO).lucido(.45), tornio([(base * 1.02, .085), (base * 1.10, .10), (base * 1.10, .125), (base * 1.0, .14)], 16, 30).col(acc).luce(.70).mat(PIENO)]
    P.append(tubo([(0, h * .48, 0), (0, h * .80, 0)], .032 * (1 + e) / 2, 6, False).col(NERO).mat(PIENO).lucido(.45)); c = raccorda([(0, h * .72), (0, h), (.42 * e, h * .985)], .13 * e, 5); c = curva(np.c_[c, np.zeros(len(c))], 2); P.append(tubo(c, .020 * (1 + e) / 2, 6).col(NERO1).mat(PIENO).lucido(.5)); q = np.r_[c[:-1] + [.014, -.014, 0], [c[-1] + [-.03, -.016, 0]]]; P.append(tubo(q, .012, 5).col(luce).luce(1.).mat(PIENO)); P.append(tubo([(.015, h * .30, .030), (.015, h * .62, .030)], .007, 4).col(luce).luce(1.).mat(PIENO)); return unisci(P)
def lampione(col='#7deaff', acc='#ff9a3c', L=(.42, .82, 1.), nome='lampione', olo='pianeta'):
    m = gancio(2.35, .20, acc=acc, luce=col); OLO[nome] = [(olo, .42, 1.36, 0, 1.)]; LUCI[nome] = [(.35, 1.5, 0, 5.2, L, 1.)]; return ao(m, 1., 32, passo=.01, mxs=2)
def paletto(acc='#ff9a3c', L=(1, .62, .30)):
    """paletto a cupola con la fessura accesa"""
    P = [tornio(raccorda([(.135, 0), (.135, .035), (.105, .05), (.105, .17), (.105, .175)], .012, 2), 16, 40).col(NERO).mat(PIENO).lucido(.45), tornio([(.090, .17), (.092, .25)], 14, 30).col(acc).luce(1.).mat(PIENO), tornio([(.095, .245), (.112, .25), (.112, .29), (.103, .325), (.080, .355), (.045, .374), (0, .380)], 16, 50).col(NERO1).mat(PIENO).lucido(.5)]
    P += [scatola(.012, .09, .012, .003).tr(0, .165, .098).rot('y', a).col(NERO).mat(PIENO) for a in range(0, 360, 60)]; LUCI['paletto'] = [(0, .5, 0, 2.8, L, .75)]; return ao(unisci(P), .6, 32, passo=.004, mxs=2)
# ---- ologrammi: 0 filo di luce, 1 velo che si vede di taglio, 2 fascio, 3 disco. giro < .5 dondola, > .5 gira; fisso = non galleggia ----
CIANO = '#3fd2ff'
def _o(m, tipo, c, a, giro=.62, fisso=0): m.col(c) if isinstance(c, str) else m.col(*c); m.a[:] = a; m.e[:, 0] = tipo; m.e[:, 1] = giro; m.e[:, 2] = 0; m.e[:, 3] = fisso; return m
def filo(P, c=CIANO, r=.0075, a=.95, chiuso=False, giro=.62, fisso=0, seg=0):
    """filo di luce: un nastro che il gioco gira sempre verso chi guarda, due triangoli a tratto (normale = verso del filo, uv.y = spessore, luce = lato)"""
    m = nastro_olo(P, r, chiuso, 16.); l = m.e[:, 2].copy(); _o(m, 0, c, a, giro, fisso); m.e[:, 2] = l; return m
def punto(p, r, c, a=1., giro=.62, fisso=0):
    """un puntino tondo: quattro vertici nello stesso posto, il gioco li allarga"""
    m = M(np.tile(np.asarray(p, 'f8'), (4, 1)), [[0, 1, 2], [0, 2, 3]], np.tile([r * 8, 0, 0.], (4, 1)), [(0, 0), (.5, 0), (.5, .5), (0, .5)]); return _o(m, 4, c, a, giro, fisso)
def cerchio(r, y=0, n=36, inc=(0, 0)): a = np.linspace(0, 2 * math.pi, n + 1)[:-1]; P = np.c_[r * np.cos(a), 0 * a, r * np.sin(a)]; return P @ rotm('x', inc[0]).T @ rotm('z', inc[1]).T + [0, y, 0]
def base_olo(r=.22, y=-.40, c=CIANO, h=.26):
    """cerchi del proiettore e fascio che sale"""
    L = [filo(cerchio(q, y, 28), c, .006 if i else .008, .9, True, .5, 1, 3) for i, q in enumerate((r, r * .68, r * .36))]; L.append(_o(griglia(lambda u, v: np.stack([(r * (1 + .10 * v)) * np.cos(u * 2 * math.pi), y + h * v, (r * (1 + .10 * v)) * np.sin(u * 2 * math.pi)], 1), 28, 1), 2, c, .34, .5, 1)); d = tornio([(r, 0), (0, .0)], 24); L.append(_o(d.tr(0, y - .004, 0), 3, c, .10, .5, 1)); return L
def globo(r, c=CIANO, mer=4, par=3, giro=.62, a=.75):
    L = [_o(sfera(r * .985, 12, r * .985), 1, c, .55, giro)]
    for i in range(mer): q = cerchio(r, 0, 26) @ rotm('x', 90).T @ rotm('y', 180 / mer * i).T; L.append(filo(q, c, .0045, a, True, giro, 0, 3))
    for i in range(par): t = math.radians(-90 + 180 * (i + 1) / (par + 1)); L.append(filo(cerchio(r * math.cos(t), r * math.sin(t), 26), c, .0045, a, True, giro, 0, 3))
    return L
def olo_pianeta(c=CIANO, c2='#86ecff'):
    I = (18, 14); L = globo(.185, c); L += [filo(cerchio(q, 0, 40, I), c2, .006, .95, True, .56, 0, 3) for q in (.255, .335)]; k = tornio([(.335, 0), (.255, 0)], 40); k.p = k.p @ rotm('x', I[0]).T @ rotm('z', I[1]).T; L.append(_o(k, 3, c, .22, .56)); a = np.array([.295, 0, 0]) @ rotm('x', I[0]).T @ rotm('z', I[1]).T; L.append(punto(a, .026, '#ffffff', .95, .56)); return unisci(L + base_olo(.23, -.42, c))
def olo_lumaca(c=CIANO, c2='#86ecff'):
    """conchiglia a spirale con la testina, come nella foto"""
    t = np.linspace(0, 5.2 * math.pi, 84); r = .020 * np.exp(.155 * t); f = lambda t, k=1.: np.c_[-.020 * np.exp(.155 * t) * k * np.cos(t), .020 * np.exp(.155 * t) * k * np.sin(t), 0 * t]; L = [filo(f(t), c2, .008, .95, giro=.30)]
    for q in np.linspace(2.4 * math.pi, 5.2 * math.pi, 17): a, b = f(np.array([q - 2 * math.pi]))[0], f(np.array([q]))[0]; m = (a + b) / 2 + [0, 0, .045]; L.append(filo(curva([a, m, b], 4), c, .0045, .8, giro=.30, seg=3)); L.append(filo(curva([a, m * [1, 1, -1], b], 4), c, .0045, .8, giro=.30, seg=3))
    q = f(t[-28:]); e = f(t[-28:] - 2 * math.pi); n = len(q); L.append(_o(M(np.r_[q, e], np.r_[np.c_[np.arange(n - 1), np.arange(1, n), n + np.arange(n - 1)], np.c_[np.arange(1, n), n + np.arange(1, n), n + np.arange(n - 1)]]), 3, c, .22, .30)); p = f(np.array([5.2 * math.pi]))[0]; L.append(filo(curva([p, p + [.02, -.06, 0], p + [-.06, -.12, 0], p + [-.22, -.13, 0]], 5), c2, .008, .95, giro=.30)); L += [filo(curva([p + [0, -.02, z * .3], p + [.05, .05, z], p + [.055, .10, z * 1.3]], 4), c2, .006, .95, giro=.30) for z in (-.03, .03)]; m = unisci(L); m.tr(.02, -.02, 0); return unisci([m] + base_olo(.24, -.40, c))
OLOGRAMMI = dict(pianeta=olo_pianeta, lumaca=olo_lumaca)
def ologrammi(): return {'olo_' + n: f() for n, f in OLOGRAMMI.items()}
# ---- casa Bitcoin ----------------------------------------------------------------------------------------------------------
def bitcoin():
    """casa0: guscio antracite, grande cupola di vetro abitata, oblò, portale acceso, balcone e pannelli solari"""
    P = []; G = []; X0 = -.62; C0 = np.array([-1.02, 2.24, .10]); R = 1.74; fra = lambda m: m.rot('x', 9).rot('z', 8).tr(*C0); ax = rotm('z', 8) @ rotm('x', 9) @ np.array([0, 1., 0]); nc = norm(np.array([.80, .12, -.58])); hc = .98
    Rf = rotm('z', 8) @ rotm('x', 9); loc = lambda p: (p - C0) @ Rf
    def grezzo(p): # senza scavi
        k = 1 + .045 * np.cos(np.clip((p[:, 1] - 1.15) / 1.6, -1, 1) * math.pi / 2); q = np.c_[(p[:, 0] - X0) / k, p[:, 1], (p[:, 2] + .10) / k]; a = dbox(q, (0, .85, 0), (2.55, 1.72, 2.02), 1.02); a = smax(a, (p - C0) @ ax - .02, .20); b = dbox(p, (.66, 2.20, -.52), (1.46, 1.36, 1.46), .95); s = np.linalg.norm(p - C0, axis=1) - (R + .03); cap = np.maximum(s, hc - (p - C0) @ nc); return smin(a, smin(b, cap, .25), .42)
    pp, np_ = tocca(grezzo, (X0, 1.04, -.1), (-.788, 0, .616)); np_ = norm(np_ * [1, 0, 1])
    def pieno(p): d = smin(grezzo(p), cil(p, pp, np_, .86, -.6, .15, .11), .12); return smin(d, dbox(p, (0, .40, 1.62), (1.12, 1.60, .74), .50), .20)
    cav = lambda p: np.maximum(np.maximum(np.linalg.norm(p - C0, axis=1) - (R - .06 - .15 * ss(.42, .0, hc - (p - C0) @ nc)), -((p - C0) @ ax) - .27), (p - C0) @ nc - (hc - .05)); tana = lambda p: cil(p, pp, np_, .665, -.64, 3.); uscio = lambda p: np.maximum(rr2(p[:, 0], p[:, 1] - .98, .80, .86, .34), 1.32 - p[:, 2])
    corpo = lambda p: smax(smax(smax(pieno(p), -cav(p), .05), -tana(p), .03), -uscio(p), .04)
    m = scolpisci(corpo, (-3.35, -.30, -2.45), (2.45, 3.75, 2.60), .062); m.semplifica(.105, .014, .5); m = slot(m, 1, .5).mat(PIENO).lucido(.50)
    su = lambda p: -(p[:, 1] - 2.02 - .10 * p[:, 0]); m = dipingi(m, su, lambda q: slot(q, 2, .5)); m = dipingi(m, lambda p: cav(p) - .035, lambda q: q.col(lambda p, n: misto('#6b4632', '#c98a58', ss(1.8, 3.6, p[:, 1]))).tinta(0).luce(.30).lucido(.1)); m = dipingi(m, lambda p: tana(p) - .02, lambda q: q.col('#c98a52').tinta(0).luce(.42).lucido(0)); m = dipingi(m, lambda p: uscio(p) - .02, lambda q: q.col(lambda p, n: misto('#5a3b2e', '#a06a44', ss(.1, 1.8, p[:, 1]))).tinta(0).luce(lambda p: .20 + .22 * ss(2.3, 1.3, p[:, 2])).lucido(.1)); P.append(m)
    # cupola: vetro, costole, anelli, lucernario
    at = math.acos(.62 / R); el = lambda a: (R * math.cos(a), R * math.sin(a)); v = fra(tornio([el(a) for a in np.linspace(.02, at, 10)], 44, 60)); G.append(vetro(tieni(v, lambda p: (p - C0) @ nc - hc - .02), '#ffd9b8', .085)); yt = R * math.sin(at)
    for az in (-132, -78, -28, 22, 70):
        q = np.array([(el(a)[0] * math.sin(math.radians(az)), el(a)[1], el(a)[0] * math.cos(math.radians(az))) for a in np.linspace(0, at, 11)]); mondo = q @ Rf.T + C0; ok = (mondo - C0) @ nc < hc
        if ok.sum() < 4: continue
        P.append(slot(fra(costola(q[ok], (0, 0, 0))), 2, .42).mat(PIENO).lucido(.5)); b = scatola(.19, .17, .13, .035).tr(0, -.01, R + .015).rot('y', az); P.append(slot(fra(b), 4, .5).mat(PIENO).lucido(.45)); P.append(slot(fra(scatola(.15, .06, .22, .02).rot('x', 58).tr(0, yt - .10, .74).rot('y', az)), 4, .5).lucido(.45))
    a = np.linspace(0, 2 * math.pi, 57)[:-1]; giro = lambda r, y: np.c_[r * np.sin(a), 0 * a + y, r * np.cos(a)]; P.append(slot(fra(tubo(giro(R + .015, -.015), .082, 7, False, True)), 2, .42).mat(PIENO).lucido(.5)); P.append(neon(fra(M(giro(R + .085, -.055), [[0, 1, 2]], giro(1, 0))).p, .015, chiuso=True, seg=5))
    u = np.cross(nc, ax); u = norm(u); w = np.cross(u, nc); w = -w if w @ ax < 0 else w; rc = math.sqrt(R * R - hc * hc); q = np.array([C0 + nc * hc + rc * (math.cos(t) * u + math.sin(t) * w) for t in np.linspace(-.35, math.pi + .35, 26)]); q = q[(q - C0) @ ax > -.05]; P.append(slot(tubo(q + nc * .010, .062, 7), 2, .42).mat(PIENO).lucido(.5)); P.append(neon(q[2:-2] - nc * .050 + norm(q[2:-2] - C0) * .030, .013, seg=5))
    q = C0 + nc * (hc - .05) + 1.222 * np.array([math.cos(t) * u + math.sin(t) * w for t in np.linspace(-.35, math.pi + .35, 26)]); P.append(slot(tubo(q[(q - C0) @ ax > -.27], .058, 6), 2, .42).mat(PIENO).lucido(.5))
    O_ = C0 + nc * (hc - .035); e = [(t, tocca(grezzo, O_, math.cos(t) * u + math.sin(t) * w, 3.4)[0]) for t in np.linspace(-.30, math.pi + .30, 40)]; e = [(t, p) for t, p in e if np.linalg.norm(p - O_) < rc + .42 and (p - C0) @ ax > -.02]; e = np.array([p for _, p in e]); P.append(slot(tubo(curva(e[::2], 2), .088, 8), 2, .42).mat(PIENO).lucido(.5))
    o = C0 + nc * (hc - .06) + w * .30; P.append(posa(unisci([slot(tornio(raccorda([(.36, 0), (.36, .07), (.27, .085), (.25, .02)][::-1], .02, 2), 28, 40).rot('x', 90), 4, .5).luce(.30).lucido(.2), lastra(arco(.27, 0, 360, 24)[:-1], .012, 0, retro=False).tr(0, 0, .004).col(lambda p, n: misto('#ffb35c', '#fff0c8', ss(-.3, .3, p[:, 1]))).luce(.92).lucido(.8)]), o, -nc))
    P.append(fra(slot(tornio(raccorda([(.50, yt - .06), (.50, yt + .10), (.66, yt + .13), (.72, yt + .04), (.70, yt - .10)], .035, 2), 36, 40), 4, .5).mat(PIENO).lucido(.55))); P.append(fra(slot(tornio(raccorda([(.69, yt + .06), (.80, yt + .03), (.83, yt - .08), (.74, yt - .15)], .03, 2), 36, 40), 2, .42).mat(PIENO).lucido(.5))); P.append(fra(tornio([(.52, yt + .055), (.30, yt + .085), (0, yt + .095)], 28, 60)).col('#1c2434', '#33445e').mat(PIENO).lucido(1.)); P.append(neon(fra(M(giro(.54, yt + .112), [[0, 1, 2]], giro(1, 0))).p, .010, chiuso=True, seg=4))
    # dentro la cupola: pavimento, poltrona tonda, monstera, lampada, mensola, tralci
    D = []; D.append(tornio([(R - .05, -.27), (0, -.265)], 36).col('#8a5a3c').luce(.30).mat(LEGNO, .7)); po = [tornio(raccorda([(.0, 0), (.36, 0), (.40, .10), (.40, .22), (.30, .26), (0, .26)], .04, 2), 22, 50).col('#f2d9b8').luce(.26).mat(STOFFA, .4)]; b = griglia(lambda u, v: (lambda t, y: np.stack([(.40 + .05 * np.sin(y * math.pi)) * np.sin(t), .10 + .42 * y * (.55 + .45 * np.cos(t * .5) ** 2) + 0 * t, -(.40 + .05 * np.sin(y * math.pi)) * np.cos(t)], 1))((u - .5) * 4.0, v), 16, 4); b.t = b.t[:, ::-1]; b.n = -b.n; po.append(slot(b.doppia(), 4, .5).luce(.24).mat(STOFFA, .4)); q = np.array([((.42) * math.sin(t), .10 + .42 * (.55 + .45 * math.cos(t * .5) ** 2), -.42 * math.cos(t)) for t in np.linspace(-2, 2, 15)]); po.append(slot(tubo(q, .062, 7), 4, .52).luce(.24).mat(STOFFA, .4)); po.append(sfera(.17, 12, .13, .08).rot('x', -22).tr(-.02, .40, -.22).col('#fff0da').luce(.28).mat(STOFFA, .4)); D.append(unisci(po).rot('y', 28).tr(.30, -.27, .62))
    D.append(scatola(1.0, .05, .30, .015).rot('y', 24).tr(-.62, .12, -.62).col('#b5794c').luce(.3).mat(LEGNO, .6)); D.append(unisci([vaso(.14, .20, '#b7a79f'), monstera(6, .44, 4, .42).tr(0, .16, 0)]).rot('y', 30).tr(-.58, .16, -.58)); D.append(pianticella(.26, .08, 5, '#e9853a').tr(-1.05, -.27, .40)); D.append(pianticella(.22, .07, 8, '#5b4d5c').tr(-.12, .16, -.78))
    D.append(tubo([(0, yt, 0), (.05, .62, .12)], .010, 4).col('#2a2326')); D.append(tornio([(.05, .60), (.07, .66), (0, .67)], 10).tr(.05, 0, .12).col('#2a2326')); D.append(sfera(.155, 16, .145).tr(.05, .48, .12).col('#ffca7a').luce(1.))
    for i, (g, l, r_) in enumerate(((-70, .95, 1.52), (15, .55, 1.62), (118, 1.0, 1.40), (150, .8, 1.45))): x, z = r_ * math.sin(math.radians(g)), r_ * math.cos(math.radians(g)); y = math.sqrt(max(R * R - r_ * r_, 0)) - .04; D.append(edera([(x, y, z), (x * .97, y - l * .5, z * .97), (x * .95, y - l, z * .95)], int(l * 17), .10, i + 3))
    P.append(fra(unisci(D)))
    # oblò: imbuto arancio acceso, vetro, lampada e piantine
    T = [slot(tornio([(.585, -.05), (.60, .03), (.70, .155), (.735, .165)][::-1], 40, 40).rot('x', 90), 4, .52).luce(.55).mat(PIENO).lucido(.3), slot(tornio(raccorda([(.73, .10), (.735, .185), (.80, .19), (.86, .10)][::-1], .03, 2), 40, 40).rot('x', 90), 2, .45).mat(PIENO).lucido(.5)]; T.append(neon(np.c_[.655 * np.cos(a), .655 * np.sin(a), 0 * a + .112], .024, chiuso=True))
    T.append(lastra(arco(.70, 0, 360, 24)[:-1], .02, 0, retro=False).tr(0, 0, -.60).col(lambda p, n: misto('#a8683c', '#ffcf94', ss(-.6, .5, p[:, 1]))).luce(.55)); T.append(scatola(1.1, .04, .22, .01).tr(0, -.18, -.45).col('#8a5a3c').luce(.3)); T.append(tubo([(.12, -.52, -.34), (.12, .16, -.34)], .014, 5).col('#4a3a38')); T.append(tornio([(.17, 0), (.145, .10), (.08, .17), (0, .18)], 16, 50).tr(.12, .14, -.34).col('#ffdf9e').luce(1.)); T.append(pianticella(.24, .075, 3, '#6a5a62').tr(-.20, -.15, -.42)); T.append(pianticella(.18, .06, 6, '#e9853a').tr(.30, -.15, -.46)); T += [scatola(.05, .20 - .03 * (i % 2), .14, .008).tr(-.04 + .055 * i, -.50, -.44).col(c).luce(.25).mat(CARTA) for i, c in enumerate(('#e9853a', '#f1d9b0', '#6d86a8', '#c0503a', '#efe2cc'))]; P.append(posa(unisci(T), pp, np_)); g = tornio([(.585, 0), (.40, .045), (0, .07)], 32, 60).rot('x', 90); G.append(posa(vetro(g, '#ffd9b0', .07), pp, np_))
    # portale: neon attorno, telaio, ante di vetro scuro con la maniglia accesa, ingresso con piante
    por = lambda dx, n=6: raccorda([(-.80 - dx, .10), (-.80 - dx, 1.84 + dx), (.80 + dx, 1.84 + dx), (.80 + dx, .10)], .34 + dx, n); nb = lambda p: np.maximum(pieno(p), -9); L = por(.115, 9); L = curva(L, 2); P.append(neon(lungo(nb, [((x, y, 1.), (0, 0, 1.)) for x, y in L], .012, 3.), .030)); q = por(.045); P.append(slot(tubo(np.c_[q[:, 0], q[:, 1], 0 * q[:, 0] + 2.335], .034, 6, False), 3, .42).mat(PIENO).lucido(.5)); q = np.r_[q, q[:1]]; P.append(slot(tubo(np.c_[por(-.015)[:, 0], por(-.015)[:, 1], 0 * por(0)[:, 0] + 2.10], .030, 6, False), 3, .42).lucido(.4))
    P.append(slot(lastra(rett(.86, 1.70, .11, 4), .055, .014, [rett(.71, 1.55, .06, 3)]), 3, .42).tr(0, .985, 2.085).mat(PIENO).lucido(.45)); P.append(slot(scatola(1.58, .05, .09, .015).tr(0, .10, 2.09), 3, .42).lucido(.4)); P.append(neon([(-.265, .74, 2.170), (-.265, 1.16, 2.170)], .024)); G.append(vetro(lastra(por(-.02), .012, 0).tr(0, 0, 2.085), '#4a2c1c', .34))
    P.append(scatola(1.6, .02, .80, 0).tr(0, .105, 1.72).col('#8a5a3c').luce(.22).mat(LEGNO, .6)); P.append(unisci([vaso(.13, .20, '#d9cfc8'), foglie(10, .34, .11, (35, 80), 3).tr(0, .17, 0)]).tr(-.55, .12, 1.72)); P.append(tornio(raccorda([(0, 0), (.20, 0), (.24, .10), (.20, .22), (0, .24)], .05, 2), 16, 50).tr(.46, .12, 1.62).col('#efe0cc').luce(.2).mat(STOFFA, .4)); P.append(unisci([vaso(.10, .15, '#e9853a'), foglie(9, .28, .09, (35, 80), 7).tr(0, .13, 0)]).tr(.46, .36, 1.62)); P.append(tubo([(.18, 1.80, 1.62), (.18, 1.55, 1.62)], .008, 4).col('#2a2326')); P.append(sfera(.105, 12, .10).tr(.18, 1.47, 1.62).col('#ffca7a').luce(1.)); P.append(scatola(.62, .035, .16, .01).tr(-.36, 1.02, 1.42).col('#7a4c30').luce(.25)); P.append(unisci([vaso(.06, .10, '#d9cfc8'), foglie(8, .16, .06, (35, 80), 5).tr(0, .08, 0)]).tr(-.50, 1.05, 1.42)); P += [scatola(.045, .15 - .02 * (i % 2), .10, .006).tr(-.26 + .05 * i, 1.055, 1.42).col(c).luce(.25) for i, c in enumerate(('#e9853a', '#f1d9b0', '#6d86a8', '#c0503a'))]
    # balcone: soletta di pietra con la striscia sotto, ringhiera di bronzo, tavolino, cuscini, edera
    bx, bz, by = 1.42, 1.52, 2.20; S = rett(2.10, 1.86, .82, 7); P.append(lastra(S, .17, .05, seg=2).rot('x', -90).tr(bx, by, bz).col(PIETRA, PIETRA2).mat(INTONACO, .7)); P.append(slot(lastra(S * .94, .10, .03).rot('x', -90).tr(bx, by - .09, bz), 2, .42).lucido(.4)); f = np.c_[S[:, 0] * 1.0 + bx, 0 * S[:, 0], -S[:, 1] * 1.0 + bz]; k = [i for i in range(len(f)) if grezzo((f[i] + [0, by + .3, 0])[None])[0] > .02]; j = next(i for i in range(len(k)) if (k[i] - k[i - 1]) % len(f) != 1); k = k[j:] + k[:j]; e = f[k]; e = np.c_[curva(e[:, [0, 2]], 3)]; e3 = lambda y, r=1.: np.c_[(e[:, 0] - bx) * r + bx, 0 * e[:, 0] + y, (e[:, 1] - bz) * r + bz]; P.append(neon(e3(by + .035, 1.012), .020)); P.append(slot(tubo(e3(by + .72, .965), .032, 6), 4, .36).mat(METALLO).lucido(.55)); P.append(tubo(e3(by + .24, .965), .012, 4, False).col('#5a3f34').mat(METALLO)); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(e, axis=0), axis=1))]
    for t in np.arange(.05, s[-1], .135): x = (np.interp(t, s, e[:, 0]) - bx) * .965 + bx; z = (np.interp(t, s, e[:, 1]) - bz) * .965 + bz; P.append(tubo([(x, by + .17, z), (x, by + .71, z)], .0085, 3, False).col('#5a3f34').mat(METALLO))
    P.append(slot(tornio(raccorda([(0, 0), (.20, 0), (.20, .08), (.10, .11), (.10, .20), (.27, .24), (.27, .30), (0, .31)], .02, 2), 20, 40), 1, .45).lucido(.4).tr(1.22, by + .17, 1.72)); P.append(slot(tornio([(.272, .245), (.28, .255), (.28, .285), (.272, .295)], 20, 30), 4, .5).tr(1.22, by + .17, 1.72)); P.append(unisci([slot(vaso(.085, .12), 4, .5), foglie(11, .24, .075, (30, 80), 9).tr(0, .10, 0)]).tr(1.22, by + .48, 1.72))
    for y, r_, c in ((0, .27, None), (.19, .24, '#e8d6c2'), (.36, .20, '#cdb6a4')): t = tornio(raccorda([(0, 0), (r_ * .85, 0), (r_, .09), (r_ * .85, .18), (0, .19)], .05, 3), 18, 60); P.append((slot(t, 4, .5) if c is None else t.col(c)).mat(STOFFA, .4).tr(1.88, by + .17 + y, 1.42))
    for i, (x, z, l) in enumerate(((.42, 2.20, 1.05), (.52, 2.32, .72), (.40, 1.98, .62), (.64, 2.40, .45))): P.append(edera([(x + .12, by + .72, z - .06), (x + .02, by + .62, z + .05), (x, by + .2, z + .08), (x + .02, by + .2 - l, z + .06)], int(8 + l * 15), .10, i + 11))
    # pannelli solari
    def pannello(w, h): q = [slot(lastra(rett(w, h, .09, 4), .07, .02), 1, .40).lucido(.4), slot(lastra(rett(w + .05, h + .05, .11, 4), .035, .012).tr(0, 0, -.012), 4, .5).lucido(.45), lastra(rett(w - .10, h - .10, .05, 3), .012, 0, retro=False).tr(0, 0, .066).col('#1b2c5a', '#2f4a86').mat(PIENO).lucido(1.)]; nx, ny = 6, 4; q += [scatola(.008, h - .12, .006, 0).tr(-(w - .1) / 2 + (w - .1) / nx * i, -(h - .12) / 2, .081).col('#a9b9dc') for i in range(1, nx)]; q += [scatola(w - .12, .008, .006, 0).tr(0, -(h - .1) / 2 + (h - .1) / ny * i, .081).col('#a9b9dc') for i in range(1, ny)]; return unisci(q)
    for d, g, al in (((.42, .95, .42), -6, .26), ((1.05, .50, .42), -8, .40)):
        p, n = tocca(grezzo, (.70, 2.36, -.50), d); n = norm(n * .45 + norm(np.array([.22, .52, .82])) * .75); P.append(posa(pannello(1.24, .92), p + n * al, n, g))
        for u, v in ((-.36, -.22), (.36, -.22), (0, .24)): x_ = norm(np.cross([0, 1., 0], n)); y_ = np.cross(n, x_); q = p + n * al + x_ * u + y_ * v; P.append(slot(tubo([q, q - n * (al + .12)], .035, 6), 2, .40).lucido(.4))
    # emblema, feritoie accese, giunti, luci
    p, n = tocca(pieno, (-1.70, 1.24, 0), (0, 0, 1)); P.append(slot(posa(btc(.98, .10).rot('z', -9), p - n * .035, norm(np.array([-.16, .02, 1]))), 4, .5).mat(PIENO).lucido(.35).luce(.16))
    for x, y, g, l in ((.02, 2.62, 9, .44), (-1.75, .36, -2, .50), (-.0 + 1.62, .52, 4, .34)): p, n = tocca(grezzo, (x, y, -.3), (0, 0, 1)); q = unisci([slot(lastra(rett(l + .09, .15, .07, 4), .03, .01), 2, .36).tr(0, 0, -.012), slot(lastra(rett(l, .055, .027, 4), .022, .008).tr(0, 0, .012), 4, .56).luce(1.)]); P.append(posa(q, p, n, g))
    p, n = tocca(grezzo, (.62, 2.98, -.3), (.10, 0, 1)); P.append(posa(unisci([slot(tornio(raccorda([(.17, 0), (.17, .05), (.11, .06), (.10, .02)][::-1], .015, 2), 20, 40).rot('x', 90), 4, .5).lucido(.4), sfera(.095, 12, .095, .05).tr(0, 0, .03).col('#ffc27a').luce(1.)]), p, n)); p, n = tocca(grezzo, (1.62, 1.42, -.3), (.05, 0, 1)); P.append(posa(unisci([slot(scatola(.13, .22, .10, .03).tr(0, -.02, .03), 2, .42).lucido(.4), sfera(.065, 10, .085).tr(0, -.02, .10).col('#ffca86').luce(1.)]), p, n))
    cy = (X0, 0, -.10); cer = lambda y, a0, a1, n: lungo(pieno, [((cy[0], y, cy[2]), (math.sin(math.radians(t)), 0, math.cos(math.radians(t)))) for t in np.linspace(a0, a1, n)], -.002); mer = lambda t, y0, y1, n: lungo(pieno, [((cy[0], y, cy[2]), (math.sin(math.radians(t)), 0, math.cos(math.radians(t)))) for y in np.linspace(y0, y1, n)], -.002)
    P.append(giunto(cer(1.72, -110, -300, 34))); P.append(giunto(cer(.24, -72, -22, 12))); P.append(giunto(cer(.24, 34, 200, 30))); [P.append(giunto(mer(t, y0, y1, 12))) for t, y0, y1 in ((-29, .05, 1.72), (-90, .05, 2.0), (62, .05, 2.1), (120, .05, 2.6), (180, .05, 2.4), (-135, .05, 2.0))]
    # zoccolo con feritoie, gradino, vaso d'agave, vaso arancio, cordolo acceso
    P.append(slot(tubo(lungo(pieno, [((cy[0], .10, cy[2]), (math.sin(math.radians(t)), 0, math.cos(math.radians(t)))) for t in np.linspace(26, 334, 60)], .02), .10, 6), 2, .38).mat(PIENO).lucido(.35))
    for i, (r_, h_) in enumerate(((1.22, .07), (1.02, .13))): P.append(lastra(np.r_[arco(r_, 180, 360, 20) * [1, .80]], h_, .03, seg=2).rot('x', -90).tr(0, 0, 2.28).col(PIETRA, PIETRA2).mat(INTONACO, .7))
    q = arco(1.235, 188, 352, 26) * [1, .80]; P.append(neon(np.c_[q[:, 0], 0 * q[:, 0] + .035, 2.28 - q[:, 1]], .016)); P.append(agave(.33).tr(-1.42, 0, 2.42)); P.append(unisci([slot(tornio(raccorda([(0, 0), (.20, 0), (.27, .12), (.25, .30), (.21, .30), (.20, .26), (0, .26)], .04, 2), 20, 40), 4, .5).mat(PIENO).lucido(.3), foglie(15, .42, .13, (30, 82), 12).tr(0, .24, 0)]).tr(1.52, 0, 2.20))
    P.append(aiuola_curva(25, 332, 3.16, 2.98, c=(-.52, .0)))
    for x, z, r_, k in ((-2.30, 2.50, .22, 3), (2.36, 1.62, .27, 5), (2.10, 1.98, .15, 8)): P.append(Pi.sasso(k, r_, .74, 1)[0].col('#8d8790', '#c3bcc2').tr(x, -.02, z))
    for x, z, k in ((-2.02, 2.74, 1), (-3.42, 1.42, 2), (2.02, 2.42, 3), (2.52, .92, 4), (-.98, 2.86, 5)): P.append(fiorellini(k, ('#ff9a3c', '#fff4e6')).tr(x, 0, z))
    for x, z, k in ((-3.35, .55, 1), (2.45, .30, 2), (2.30, -.75, 3)): P.append(cespo(.42 + .05 * (k % 2), k).tr(x, .02, z))
    for x, z, g in ((-3.12, 2.42, 0), (2.36, 2.62, 180)): P.append(gancio(1.72).rot('y', g).tr(x, 0, z))
    VETRO['casa0'] = unisci(G); OLO['casa0'] = [('lumaca', -3.12 + .30, 1.02, 2.42, .9), ('pianeta', 2.36 - .30, 1.04, 2.62, .9)]; LUCI['casa0'] = [(0, 1.1, 2.9, 4.4, (1, .62, .28), .95), (-3.0, 1.0, 2.1, 3.4, (1, .58, .24), .8), (1.5, 1.9, 2.4, 3.0, (1, .60, .26), .45), (-1.0, 2.9, .2, 3.2, (1, .72, .42), .5)]; return bordo(unisci(P))
