# Le altre tre case a tema: Ethereum (un cristallo sfaccettato), Solana (tre piani inclinati che sfumano), BNB (rombi neri e gialli).
# Forme e disegni sono nostri: richiamano le monete senza copiarne i marchi. Stesse regole di cyber.py (VETRO, OLO e LUCI a parte).
from botteghe import *
import cyber as Y, onda as W
def sl(m, k, v=.5, g=.45, l=0.): return slot(m, k, v).mat(PIENO).lucido(g).luce(l)
def col_(m, c, l=0., g=.2, c2=None, y=None): return (m.col(c, c2, y) if c2 is not None else m.col(c)).mat(PIENO).luce(l).lucido(g)
def bordi(g): return np.array(g.exterior.coords)[:-1]
def su_z(L, z): L = np.asarray(L, 'f8'); return np.c_[L, np.full(len(L), z)]
def vano(g, sp=.10, prof=.55, cose=(), corn=1, contro=2, largo=.11, dietro='#ffdba0', lati='#e8a05c', pav='#a86a44', lu=(.62, .42), vc=.53, fuori=.0):
    """finestra di forma qualsiasi (poligono g): cornice, controcornice, stanzina accesa con le cose dentro; torna (pieno, vetro)"""
    P = [sl(lastre(g.buffer(largo).difference(g.buffer(.014)), sp, .035, seg=2), corn, vc).tr(0, 0, -.03 + fuori), sl(lastre(g.buffer(.030).difference(g.buffer(-.028)), .05, .012), contro, .56, .35).tr(0, 0, -.03 + fuori)]
    P += [nicchia(bordi(q), prof, dietro, lati, lu, pav).tr(0, 0, -.02) for q in pezzi(g)]; P += [c.tr(0, 0, -prof - .02) for c in cose]; return unisci(P), vetro(lastre(g, .006, 0, retro=False).tr(0, 0, -.012 + fuori), '#fff1dc', .06)
def aiuola(g, h=.40, k_fascia=2, k_bordo=1, terra='#4e7a42', bordo_=.13, vb=.55):
    """vasca col bordo spesso e la fascia colorata"""
    q = h / .46; return unisci([sl(piana(g, 0, .13 * q, .03, seg=1, retro=False), k_bordo, .40), sl(piana(g.buffer(.012), .11 * q, .27 * q, .06 * q, seg=2, retro=False), k_fascia, .5, .45, .10), sl(piana(g.buffer(-.01).difference(g.buffer(-bordo_)), .36 * q, .10 * q, .03, seg=1, retro=False), k_bordo, vb), piana(g.buffer(-bordo_ + .03), .34 * q, .06 * q, 0, retro=False).col(terra).mat(ERBA, 1.2)])
def ringhiera(P, h=.34, k=1, luce=4, passo=2):
    """parapetto leggero: montantini e due fili di luce"""
    P = np.asarray(P, 'f8'); return unisci([sl(tubo(P + [0, h, 0], .018, 5), k, .6), slot(tubo(P + [0, h * .58, 0], .008, 4, False), luce, .56).luce(1.).mat(PIENO), *[sl(tubo([p, p + [0, h, 0]], .014, 4, False), k, .55) for p in P[::passo]]])
def masso(r, seme=1, c=('#6d6a8c', '#a9a4cc')): m = sfera(r, 7, r * .72, r * .86, 5); g = np.random.default_rng(seme); u, w = np.unique(m.p.round(4), axis=0, return_inverse=True); m.p = m.p * (1 + .22 * g.uniform(-1, 1, len(u)))[w.ravel()][:, None]; m.n[:] = 0; return m.liscia(12).col(*c, (-r * .5, r * .7)).mat(PIENO).lucido(.25)
def passi(L, k=1, v=.62, h=.05): return unisci([sl(piana(Af.rotate(Polygon(q), a), 0, h, .02, seg=1, retro=False).tr(x, 0, z), k, v, .3) for q, a, x, z in L])
def casse(n, seme=2): g = np.random.default_rng(seme); return unisci([pacco_(.24, .18, .20, ('#8a5bff', '#2bb7b0', '#f0a030')[i % 3]).rot('y', g.uniform(-20, 20)).tr(.27 * i, 0, 0) for i in range(n)])
def monitor(w=.46, h=.28, c='#8f6bff'):
    """schermo acceso con le candele del grafico"""
    P = [col_(lastra(rett(w, h, .03, 2), .03, .008), '#1c1930', .1, .5), col_(lastra(rett(w - .04, h - .04, .02, 2), .004, 0).tr(0, 0, .03), '#241c52', .9)]; g = np.random.default_rng(3); y = -h * .24
    for i in range(7): d = g.uniform(.02, .07) * (1 if i not in (2, 5) else -.7); P.append(col_(scatola(w * .065, abs(d) + .01, .004, .0).tr(-w * .36 + i * w * .12, min(y, y + d), .036), '#62f5c6' if d > 0 else '#ff6fb0', 1.)); y += d
    return unisci(P + [col_(scatola(.05, .10, .03, .008).tr(0, -h / 2 - .10, .0), '#3a3550', .1)])
# ---- casa Ethereum -----------------------------------------------------------------------------------------------------------
OTT = math.radians(22.5)
def faccia(m, a, R0, y0, R1, y1, su=0.):
    """porta un pezzo piano (x di lato, y lungo la pendenza, z in fuori) sulla faccia dell'ottagono in direzione a (gradi)"""
    a = math.radians(a); d = np.array([math.sin(a), 0, math.cos(a)]); t = np.array([math.cos(a), 0, -math.sin(a)]); D0, D1 = R0 * math.cos(OTT), R1 * math.cos(OTT); s = d * (D1 - D0) + np.array([0, y1 - y0, 0]); L = np.linalg.norm(s); s = s / L; n = np.cross(t, s); R = np.c_[t, s, n]; m.p = m.p @ R.T + d * D0 + np.array([0, y0, 0]) + n * su; m.n = m.n @ R.T; return m
def lung(R0, y0, R1, y1): return math.hypot((R1 - R0) * math.cos(OTT), y1 - y0)
def trap(R0, y0, R1, y1, m=0.): w0, w1, L = R0 * math.sin(OTT), R1 * math.sin(OTT), lung(R0, y0, R1, y1); return Polygon([(-w0, 0), (w0, 0), (w1, L), (-w1, L)]).buffer(-m, join_style=2)
def ott(R, y, n=8, g=22.5): a = np.radians(g + 360 / n * np.arange(n)); return np.c_[R * np.sin(a), np.full(n, y), R * np.cos(a)]
def rombo(a, b, r=.0): return Polygon([(a, 0), (0, b), (-a, 0), (0, -b)]).buffer(-r).buffer(r, 4) if r else Polygon([(a, 0), (0, b), (-a, 0), (0, -b)])
def etere():
    """casa2: corpo a tronco di piramide rovesciata, tetto di cristallo con gli spigoli accesi, soffitta di vetro abitata"""
    P = []; G = []; B0, Y0, B1, Y1 = 2.20, .24, 2.86, 2.24; led = lambda L, r=.026, ch=False, seg=5: neon(L, r, None, ch, seg); oro = lambda i, z: su_z(i, z)
    # basamento e gradini
    P.append(sl(tornio([(2.62, -.02), (2.62, .10), (2.56, .16)], 8, 10).rot('y', 22.5), 3, .5)); P.append(sl(lastra(ott(2.44, 0)[:, [0, 2]] * [1, -1], .09, .03).rot('x', -90).tr(0, .15, 0), 1, .62)); P.append(led(ott(2.60, .125), .017, True))
    # facce del corpo: davanti il portale, ai lati le finestre a rombo, dietro pannelli
    T = trap(B0, Y0, B1, Y1); L = lung(B0, Y0, B1, Y1); tono = {0: .50, 45: .56, 90: .47, 135: .42, 180: .46, 225: .42, 270: .47, 315: .56}
    fin = {45: (rombo(.62, .74, .05), [mensola(1.1, -.34, .2, '#8a7ac0', .32), pianticella(.30, .08, 4, '#6f7fd8').tr(-.20, -.30, .24), monitor(.40, .26).tr(.17, -.10, .22), lampadina(-.12, .28, .22)]), 315: (rombo(.62, .74, .05), [mensola(1.1, -.34, .2, '#8a7ac0', .32), libri(-.34, -.30, .18, 6, 2), robottino('#dfe6ff', '#7df0ff', .75).tr(.14, -.30, .24), lampadina(.14, .28, .22)]), 90: (rombo(.40, .50, .04), [mensola(.7, -.20, .2, '#8a7ac0', .3), cristallo_v('#8fb4ff', .26).tr(0, -.17, .22)]), 270: (rombo(.40, .50, .04), [mensola(.7, -.20, .2, '#8a7ac0', .3), pianticella(.24, .07, 8, '#6f7fd8').tr(0, -.17, .22)]), 180: (rombo(.50, .60, .05), [mensola(.9, -.28, .2, '#8a7ac0', .3), libri(-.20, -.24, .18, 7, 5)])}
    for a in range(0, 360, 45):
        t = T; f = (lambda m, su=0., a=a: faccia(m, a, B0, Y0, B1, Y1, su))
        if a == 0: t = T.difference(box(-.78, -1, .78, 1.78))
        if a in fin:
            g, cose = fin[a]; g = Af.translate(g, 0, L * .50); t = T.difference(g); p, v = vano(g, .10, .50, [c.tr(0, L * .50, 0) for c in cose], 1, 2, .10, '#ffe0b0', '#dba070', '#7a6cc0'); P.append(f(p)); G.append(f(v)); P.append(f(led(su_z(bordi(g.buffer(.155, join_style=2)), .012), .013, True, 4)))
        P.append(f(sl(lastre(t, .06, .0), 1, tono[a]).tr(0, 0, -.06)))
        for s in (-1, 1): P.append(f(giunto([(s * T.bounds[2] * .30, .10, .003), (s * T.bounds[2] * .30, L * (.13 if a in fin else .92), .003)], .008, 3, .5))) if a else None
        if a in (135, 225): P.append(f(sl(lastre(box(-.42, .55, .42, 1.25).buffer(.03), .03, .01), 3, .52))); P += [f(sl(scatola(.76, .03, .05, .006).rot('x', 24).tr(0, .62 + .10 * i, .03), 1, .36)) for i in range(6)]; P.append(f(led([(-.34, 1.42, .012), (.34, 1.42, .012)], .016)))
    A, Bq = ott(B0, Y0), ott(B1, Y1); P += [sl(tubo([a, b], .048, 6, False), 3, .55) for a, b in zip(A, Bq)]; P.append(sl(tubo(ott(B1 + .02, Y1), .06, 6, False, True), 3, .5)); P.append(sl(tubo(ott(B0 + .01, Y0 + .02), .05, 6, False, True), 3, .5))
    # anello di luce e gronda: il tetto sembra sospeso
    P.append(col_(tornio([(2.72, 2.26), (2.40, 2.29), (2.40, 2.44)], 8, 10).rot('y', 22.5), '#1d2040', .1)); P.append(led(ott(2.50, 2.345), .055, True, 6)); P.append(sl(tornio([(0, 2.40), (2.98, 2.40), (3.10, 2.47), (3.06, 2.58), (2.90, 2.62), (0, 2.62)], 8, 10).rot('y', 22.5), 3, .56))
    # cristallo: fascia di vetro e punta sfaccettata
    C0, Q0, C1, Q1, CIMA = 2.94, 2.62, 2.34, 3.92, 5.70; Lb = lung(C0, Q0, C1, Q1); tb = trap(C0, Q0, C1, Q1); vb = {0, 45, 90, 270, 315}
    for a in range(0, 360, 45):
        f = lambda m, su=0., a=a: faccia(m, a, C0, Q0, C1, Q1, su)
        if a in vb: G.append(f(vetro(lastre(tb, .006, 0, retro=False), '#cfe6ff', .09)))
        else: P.append(f(sl(lastre(tb, .05, 0), 2, {135: .42, 180: .50, 225: .44}[a]).tr(0, 0, -.05))); P.append(f(led([(-.7, Lb * .5, .012), (.7, Lb * .5, .012)], .018)))
        # interno: pareti calde dietro
        if a in (135, 180, 225): P.append(f(col_(lastre(tb.buffer(-.02), .01, 0), '#e9b98a', .62, .0, '#b98ad0', (0, Lb))).tr(0, 0, 0).tr(*(np.array([-math.sin(math.radians(a)), 0, -math.cos(math.radians(a))]) * .10))); P[-1].t = P[-1].t[:, ::-1]; P[-1].n *= -1
        R1 = ott(C1, Q1); i = a // 45; p0, p1 = R1[(i - 1) % 8], R1[i]; ap = np.array([0, CIMA, 0]); me = (p0 + p1) / 2; k = (me * .52 + ap * .48) * [1.16, 1, 1.16] # ogni faccia della punta ha una piega centrale
        q = M(np.array([p0, p1, k, p1, ap, k, ap, p0, k]), [[0, 1, 2], [3, 4, 5], [6, 7, 8]]); nn = np.cross(q.p[q.t[:, 1]] - q.p[q.t[:, 0]], q.p[q.t[:, 2]] - q.p[q.t[:, 0]]); q.t[np.sum(nn * (q.p[q.t].mean(1) - [0, 3.8, 0]), 1) < 0] = q.t[np.sum(nn * (q.p[q.t].mean(1) - [0, 3.8, 0]), 1) < 0][:, ::-1]; q.liscia(4); sl(q, 2, .5, .7, .10); ce = q.p; q.c[:] = np.where(np.abs(q.n[:, 1:2]) > .80, .66, np.where(q.n[:, :1] > .15, .58, np.where(q.n[:, :1] < -.15, .40, .50))) * (1 - .06 * (i % 2)); P.append(q)
    for a, b in zip(ott(C0, Q0), ott(C1, Q1)): P.append(sl(tubo([a, b], .046, 6, False), 3, .56))
    P.append(sl(tubo(ott(C1 + .015, Q1), .052, 6, False, True), 3, .56)); P += [led([a * [1.005, 1, 1.005] + [0, .02, 0], np.array([0, CIMA + .02, 0])], .022) for a in ott(C1, Q1)]; P.append(slot(tornio([(0, -.30), (.17, 0), (0, .34)], 4, 5).tr(0, CIMA + .52, 0), 4, .56).luce(1.).mat(PIENO))
    # soffitta: tavolato, piante, lampada, telescopio, poltrona a sacco
    P.append(col_(lastra(ott(2.80, 0)[:, [0, 2]] * [1, -1], .012, 0).rot('x', -90).tr(0, 2.622, 0), '#a8744e', .34).mat(LEGNO, .7)); P.append(col_(tornio([(2.25, 3.915), (0, 3.95)], 8, 10).rot('x', 180).tr(0, 7.86, 0).rot('y', 22.5), '#5d58a8', .42)); P += [monstera(6, .46, 5, .72).tr(-1.20, 2.62, 1.10), cespo(.34, 7).tr(1.45, 2.60, .95), pianticella(.50, .13, 3, '#6f7fd8').tr(1.05, 2.63, 1.45), pianticella(.40, .11, 9, '#dfe6ff').tr(-1.75, 2.63, .30)]
    P.append(col_(sfera(.26, 16).tr(.10, 3.30, -.35), '#fff0c8', 1.)); P.append(sl(tubo([(.10, 3.90, -.35), (.10, 3.54, -.35)], .012, 4, False), 3, .5)); P.append(pouf('#7f8cff', .36, .34).tr(.15, 2.63, .55)); P.append(unisci([sl(tubo([(0, .62, 0), (.30, .92, .20)], [.075, .10], 10), 1, .60), *[sl(tubo([(0, .62, 0), (.24 * math.cos(q), 0, .24 * math.sin(q))], .018, 4), 3, .6) for q in (0, 2.1, 4.2)]]).tr(-.55, 2.63, 1.05).rot('y', 0))
    P += [edera([(x, 2.52, z), (x * 1.03, 2.25, z * 1.03), (x * 1.02, 1.80 - .2 * (i % 2), z * 1.02)], 13, .08, 30 + i, '#2f8a72', '#a8f0c8') for i, (x, z) in enumerate(((2.05, 2.25), (2.35, 1.90), (-2.40, 1.86), (-1.95, 2.32)))]
    # portale: arco a punta con la cornice accesa, porta a due ante col cristallo inciso
    por = lambda w, h, t: Polygon([(-w, 0), (w, 0), (w, h), (0, t), (-w, h)]); O_, I_ = por(.92, 1.52, 2.16).buffer(-.05).buffer(.05, 3), por(.70, 1.42, 1.90); P.append(sl(lastre(O_.difference(I_.union(box(-.70, -.1, .70, .3))), 1.05, .07, seg=2).tr(0, Y0, 1.66), 3, .56)); P.append(sl(lastre(por(.80, 1.47, 2.03).difference(I_.union(box(-.70, -.1, .70, .3))), .05, .012).tr(0, Y0, 2.70), 1, .62)); e = np.array([(-.835, .10), (-.835, 1.47), (0, 2.045), (.835, 1.47), (.835, .10)]); P.append(led(su_z(raccorda(e, .05, 2), 2.728) + [0, Y0, 0], .022)); P.append(sl(lastre(I_, .06, .0).tr(0, Y0, 2.24), 3, .40))
    for s in (-1, 1): an = I_.buffer(-.045, join_style=2).intersection(box(min(s * .012, s), .02, max(s * .012, s), 2)); P.append(sl(lastre(an, .05, .018).tr(0, Y0, 2.29), 2, .46)); P.append(sl(lastre(an.buffer(-.10, join_style=2).intersection(box(-1, 0, 1, .52)), .02, .008).tr(0, Y0, 2.34), 2, .56))
    P.append(sl(lastre(rombo(.30, .46).buffer(.045, join_style=2), .035, .012).tr(0, Y0 + 1.02, 2.335), 3, .60)); P.append(slot(lastre(Af.scale(s_otta(), 2.9, 3.0, origin=(0, 0)), .02, .006).tr(0, Y0 + 1.03, 2.362), 4, .56).luce(1.).mat(PIENO)); P += [sl(tubo([(s * .10, Y0 + .40, 2.38), (s * .10, Y0 + .66, 2.38)], .018, 6), 1, .7) for s in (-1, 1)]
    for w, z1, h in ((1.02, 3.52, .08), (.98, 3.20, .16), (.94, 2.90, .24)): P.append(sl(piana(Polygon([(-w, 1.9), (w, 1.9), (w, z1 - .16), (w - .16, z1), (-w + .16, z1), (-w, z1 - .16)]), 0, h, .028, seg=1, retro=False), 1, .60)); P.append(led([(-w + .28, h * .55 + .012, z1 + .002), (w - .28, h * .55 + .012, z1 + .002)], .012, False, 4))
    # giardino: vasche esagonali, cristalli, massi, erbe azzurre
    esag = lambda x, z, r, g=0: Polygon(arco(r, g, g + 360, 6, (x, z))[:-1]).buffer(-.05).buffer(.05, 3); q1, q2 = esag(-2.10, 2.35, .92, 30), esag(2.18, 2.28, .86, 30); P += [aiuola(q1, .40, 2, 3), aiuola(q2, .40, 2, 3)]
    P += [cristallo_v('#6f8cff', 1.05, 1.35).tr(-2.20, .30, 2.10), lavanda(9, .50, .20, 4, '#4a62d0', '#a8c4ff').tr(-1.80, .34, 2.72), fiorellini(3, ('#bfe9ff', '#ffffff'), 8, .30, .22).tr(-2.42, .34, 2.78), agave(.34).tr(2.26, .32, 2.20), lavanda(8, .46, .18, 6, '#4a62d0', '#a8c4ff').tr(1.80, .34, 2.60), fiorellini(5, ('#bfe9ff', '#ffffff'), 7, .28, .20).tr(2.46, .34, 2.70), masso(.34, 2).tr(-3.02, .12, 1.62), masso(.22, 5).tr(-3.12, .08, 2.12), masso(.30, 3).tr(3.02, .10, 1.52), masso(.19, 8).tr(3.12, .06, 1.98), cristallo_v('#7df0ff', .50).tr(-1.28, .02, 3.14), cristallo_v('#8fa4ff', .40).tr(1.36, .02, 3.06)]
    P.append(sl(tornio([(.34, 0), (.34, .16), (.28, .22), (.28, .30), (0, .30)], 6, 10).tr(-3.05, 0, 2.90), 3, .56)); P.append(slot(tornio([(.22, .303), (0, .306)], 6, 10).tr(-3.05, 0, 2.90), 4, .60).luce(1.).mat(PIENO)); P.append(led(ott(.345, .11, 6, 0) + [-3.05, 0, 2.90], .012, True, 4))
    VETRO['casa2'] = unisci(G); OLO['casa2'] = [('etere', -3.05, 1.34, 2.90, 1.)]; LUCI['casa2'] = [(0, 1.3, 3.5, 4.2, (.42, .62, 1.), .95), (-1.9, 1.3, 2.9, 3.4, (1, .72, .46), .8), (1.9, 1.3, 2.9, 3.4, (1, .72, .46), .8), (0, 3.2, 2.7, 4.0, (1, .76, .52), .6), (-3.05, 1.2, 2.9, 2.4, (.4, .6, 1.), .6)]; return bordo(unisci(P))
def olo_etere(c='#5f86ff', c2='#d6e4ff', c3='#7df0ff'):
    """due piramidi staccate, a spigoli di luce"""
    def pir(r, y0, y1, s=.86): b = np.array([(r, y0, 0), (0, y0, r * s), (-r, y0, 0), (0, y0, -r * s)]); a = np.array([0, y1, 0.]); return b, a
    L = []
    for r, y0, y1 in ((.36, .02, .62), (.36, -.08, -.46)):
        b, a = pir(r, y0, y1); L.append(filo(b, c2, .010, 1., True, .60, 0, 4)); L += [filo([p, a], c2, .010, 1., False, .60, 0, 4) for p in b]
        for i in range(4): q = M(np.array([b[i], b[(i + 1) % 4], a]), np.array([[0, 1, 2], [0, 2, 1]]), np.tile([0., 0, 1.], (3, 1))); L.append(Y._o(q, 3, c if i % 2 else c3, .30, .60))
    L += [filo(cerchio(.62, .0, 48, (10, -6)), c3, .006, .9, True, .56, 0, 3), filo(cerchio(.54, .0, 44, (-9, 8)), c, .004, .7, True, .60, 0, 3)]; return unisci(L + base_olo(.24, -.98, c, .56))
# ---- casa Solana -------------------------------------------------------------------------------------------------------------
def sfuma_(m, v=.5, g=.5, l=.10, x=0.):
    """tinta 2 a sinistra e tinta 4 a destra: fra i vertici lontani il colore sfuma da solo"""
    m.c[:] = v; m.s[:] = np.where(m.p[:, 0] < x, 2, 4); return m.mat(PIENO).lucido(g).luce(l)
def fasce_sole(r, g=9, n=3):
    """disco tagliato in fasce inclinate: l'emblema della casa del sole"""
    h = 2 * r / n; return [Point(0, 0).buffer(r, 24).intersection(Af.rotate(box(-1, y - h * .40, 1, y + h * .40), g * (1 if i % 2 else -1), origin=(0, y))) for i, y in enumerate((i - (n - 1) / 2) * h for i in range(n))]
def sole():
    """casa3: tre piani a parallelogramma spostati uno sull'altro, cornici che sfumano dal verde menta al viola, terrazze coi rampicanti"""
    P = []; G = []; X = 0.
    def para(w, h, sh, y0, dx=0., r=.16): q = Polygon([(-w / 2 - sh / 2 + dx, y0), (w / 2 - sh / 2 + dx, y0), (w / 2 + sh / 2 + dx, y0 + h), (-w / 2 + sh / 2 + dx, y0 + h)]); return q.buffer(-r, join_style=2).buffer(r, 5)
    def luce(x0, x1, y, z, r=.024): m = tubo([(x0, y, z), (x1, y, z)], r, 6); return sfuma_(m, .56, 0, 1., (x0 + x1) / 2)
    PIANI = ((5.30, 1.95, .62, .26, .10, 1.92, -2.05), (4.55, 1.22, -.52, 2.36, .28, 1.52, -1.80), (3.45, .92, .44, 3.73, -.28, 1.14, -1.45))
    # basamento
    pb = box(-2.75, -2.25, 2.85, 2.15).buffer(-.5).buffer(.5, 6); P.append(sl(piana(pb, 0, .14, .04, seg=1, retro=False), 3, .5)); P.append(sl(piana(pb.buffer(-.10), .12, .14, .04, seg=1, retro=False), 1, .62)); e = bordi(pb.buffer(.004)); P.append(sfuma_(tubo(np.c_[e[:, 0], np.full(len(e), .10), e[:, 1]], .016, 5, False, True), .56, 0, 1.))
    for i, (w, h, sh, y0, dx, zf, zb) in enumerate(PIANI):
        q = para(w, h, sh, y0, dx); win = q.buffer(-.21, join_style=2).buffer(-.05).buffer(.05, 4); cor = q.difference(win.buffer(.005)); D = zf - zb
        P.append(sfuma_(lastre(cor, .42, .10, seg=3).tr(0, 0, zf - .42), .5, .55, .16, dx)); int_ = q.buffer(-.055); P.append(sl(lastre(int_.difference(win.buffer(.045)), D - .30, .02).tr(0, 0, zb), 1, .5)); P.append(sl(lastre(int_, .10, .05, seg=2).rot('y', 180).tr(2 * 0, 0, 0).tr(0, 0, zb + .06).specchio('x'), 1, .46))
        P.append(nicchia(bordi(win), 1.35, ('#ffd9a6', '#f3c0a0', '#e9b8e0')[i], ('#c98a60', '#9a78b8', '#8a70c8')[i], (.56, .38), '#8a5a44').tr(0, 0, zf - .12)); G.append(vetro(lastre(win, .006, 0, retro=False).tr(0, 0, zf - .10), '#e6f2ff', .07))
        for k in (-.27, .27) if i == 0 else (0,): xm = dx + k * w; P.append(sl(lastra(np.array([(xm - sh * .40 - .03, y0 + .2), (xm - sh * .40 + .03, y0 + .2), (xm + sh * .40 + .03, y0 + h - .2), (xm + sh * .40 - .03, y0 + h - .2)]), .07, .015).tr(0, 0, zf - .16), 1, .56))
        x0, x1 = dx + (sh - w) / 2 + .32, dx + (sh + w) / 2 - .32
        if i < 2: P.append(luce(x0, x1, y0 + h + .055, PIANI[i + 1][5] + .02, .030)); P.append(sl(scatola(PIANI[i + 1][0] - .7, .14, PIANI[i + 1][5] - PIANI[i + 1][6] - .3, .02).tr(PIANI[i + 1][4], y0 + h - .02, (PIANI[i + 1][5] + PIANI[i + 1][6]) / 2), 3, .5))
        # tagli di luce sul fianco e giunti
        for s in (-1, 1): xs = dx + s * (w / 2 - .052) ; P.append(neon([(xs + sh * (-.5 + .28), y0 + h * .28, zf - .62), (xs + sh * (-.5 + .28), y0 + h * .28, zb + .5)], .016, seg=4)); P.append(giunto([(xs + sh * (-.5 + .70), y0 + h * .70, zf - .55), (xs + sh * (-.5 + .70), y0 + h * .70, zb + .3)], .008, 3, .3))
    # piano terra: divano e lampada a sinistra, scrivania coi grafici a destra
    z = .62; I = [col_(scatola(1.25, .22, .55, .08, 1).tr(-1.72, .46, z), '#7a5bd8', .28), col_(scatola(1.25, .42, .20, .08, 1).tr(-1.72, .55, z - .26), '#8a6be8', .28), *[col_(scatola(.30, .26, .12, .05, 1).rot('x', -14).tr(x, .70, z - .06), c, .30) for x, c in ((-2.08, '#4fe0b8'), (-1.42, '#ffd27a'))], lampadina(-1.05, 1.62, z + .1, .085, .4), pianticella(.44, .12, 5, '#3a3560').tr(-2.45, .47, z + .25), mensola(.95, 1.42, -.1, '#8a6a9a', .26).tr(-1.75, 0, .0), libri(-2.05, 1.46, -.1, 6, 3), robottino('#d8fff0', '#ff8fe0', .62).tr(-1.45, 1.46, -.08)]
    I += [col_(scatola(1.30, .06, .55, .02).tr(1.62, .95, z), '#f0ecff', .30), *[col_(scatola(.05, .48, .45, .01).tr(1.62 + s * .58, .47, z), '#4a4470', .2) for s in (-1, 1)], monitor(.52, .32).rot('y', 14).tr(1.32, 1.27, z - .08), monitor(.52, .32, '#40e0b0').rot('y', -12).tr(1.92, 1.27, z - .08), pouf('#4fe0b8', .20, .30).tr(1.55, .47, z + .45), lampadina(2.25, 1.66, z, .07, .4)]
    # primo piano: serra; ultimo: osservatorio
    I += [monstera(5, .36, 4, .42).tr(-.95, 2.57, .55), pianticella(.40, .12, 6, '#5a4a9a').tr(-.40, 2.57, .75), cespo(.26, 6).tr(1.35, 2.55, .70), pianticella(.34, .10, 11, '#dff8ec').tr(1.95, 2.57, .75), lampadina(.45, 3.10, .55, .085, .3), col_(scatola(.60, .30, .30, .05, 1).tr(.52, 2.57, .55), '#ffd27a', .34), col_(sfera(.17, 14).tr(-.45, 4.25, .45), '#fff0c8', 1.), pianticella(.30, .09, 2, '#5a4a9a').tr(-1.15, 3.94, .55), pianticella(.28, .09, 8, '#dff8ec').tr(.35, 3.94, .55)]; P += I
    # terrazze: vasche verdi, tralci che scendono, ringhiere di luce
    P += [cespo(.30, 21).sc(1.3, .7, .8).tr(-1.95, 2.24, 1.42), lavanda(7, .36, .15, 3).tr(-1.45, 2.24, 1.58), cespo(.26, 22).sc(1.4, .7, .8).tr(2.35, 2.22, 1.20), fiorellini(4, ('#ffffff', '#b8ffe0'), 7, .22, .17).tr(-2.32, 2.24, 1.60), cespo(.28, 23).sc(1.5, .7, .8).tr(1.85, 3.60, .72), lavanda(6, .32, .13, 6).tr(1.45, 3.60, 1.12), cespo(.22, 25).sc(1.2, .7, .8).tr(-1.66, 3.60, 1.10)]
    for i, (x, y, zz) in enumerate(((-2.15, 2.26, 1.90), (-1.55, 2.26, 1.92), (2.55, 2.24, 1.90), (1.70, 3.62, 1.52), (2.10, 3.62, 1.50), (-1.75, 3.62, 1.50))): P.append(edera([(x, y, zz - .10), (x + .02, y - .10, zz + .05), (x - .02, y - .55 - .18 * (i % 3), zz + .05)], 14, .075, 60 + i, '#2f8a5a', '#a8f0a0'))
    P.append(ringhiera([(-2.32, 2.22, 1.72), (-1.9, 2.22, 1.74), (-1.4, 2.22, 1.74), (-.9, 2.22, 1.74), (-.4, 2.22, 1.74)], .34, 1, 2)); P.append(ringhiera([(1.20, 3.60, 1.38), (1.6, 3.60, 1.38), (2.0, 3.60, 1.36), (2.3, 3.60, 1.30)], .30, 1, 4))
    # tetto: tre pannelli solari inclinati, comignolo, antenna
    P.append(sl(scatola(3.0, .10, 2.1, .04, 1).tr(-.06, 4.63, -.15), 1, .56))
    for i in range(3): m = [sl(lastra(rett(.80, .95, .04, 2), .045, .012), 1, .60), col_(lastra(rett(.72, .87, .02, 1), .012, 0).tr(0, 0, .04), '#23306e', .16, .9), *[col_(scatola(.72, .008, .006, 0).tr(0, y, .052), '#6f8cff', .7) for y in (-.22, 0, .22)], *[col_(scatola(.008, .87, .006, 0).tr(x, -.435, .052), '#6f8cff', .7) for x in (-.18, .18)]]; P.append(unisci(m).rot('x', -52).tr(-1.02 + i * .92, 5.02, -.12)); P.append(sl(tubo([(-1.02 + i * .92, 4.70, -.42), (-1.02 + i * .92, 5.12, -.32)], .022, 5, False), 1, .4))
    P.append(sl(tubo([(1.42, 4.60, -.70), (1.42, 5.62, -.70)], [.045, .022], 7), 1, .56)); P.append(neon([(1.42, 5.62, -.70), (1.42, 5.74, -.70)], .050))
    # porta: cornice inclinata come i piani, tre barre accese al posto della maniglia
    k = .62 / 1.95; dp = lambda w, h, m=0.: Polygon([(-w - k * h / 2, 0), (w - k * h / 2, 0), (w + k * h / 2, h), (-w + k * h / 2, h)]).buffer(-.10, join_style=2).buffer(.10, 4); O_, I_ = dp(.86, 1.98), Af.translate(dp(.63, 1.74), 0, 0); P.append(sfuma_(lastre(O_.difference(I_.union(Af.translate(I_, 0, -.12))), .58, .07, seg=2).tr(0, .26, 1.72), .5, .55, .14)); P.append(sl(lastre(I_, .05, 0).tr(0, .26, 1.86), 3, .42)); P.append(sl(lastre(I_.buffer(-.045), .06, .02, seg=1).tr(0, .26, 1.90), 3, .56)); e = bordi(I_.buffer(-.12)); P.append(neon(su_z(e, 1.965) + [0, .26, 0], .012, None, True, 4))
    for q in fasce_sole(.34): P.append(sfuma_(lastre(q, .03, .010).tr(.12 * k, .26 + 1.04, 1.958), .58, 0, 1., .12 * k))
    P.append(sl(tubo([(.40, .26 + .66, 1.99), (.44, .26 + .92, 1.99)], .018, 6), 1, .72))
    P.append(sfuma_(tubo(su_z(bordi(O_.buffer(-.10)), 2.312) + [0, .26, 0], .018, 5, False, True), .56, 0, 1.))
    for w, z1, h, d in ((1.00, 3.06, .09, .06), (.96, 2.74, .18, 0), (.92, 2.44, .26, -.05)): P.append(sl(piana(Polygon([(-w + d, 1.8), (w + d, 1.8), (w + d + .10, z1), (-w + d + .10, z1)]).buffer(-.05).buffer(.05, 3), 0, h, .028, seg=1, retro=False), 1, .62)); P.append(luce(-w + d + .24, w + d - .04, h * .55 + .01, z1 + .002, .013))
    # giardino
    q1, q2 = Polygon([(-3.10, 1.50), (-1.30, 1.95), (-1.20, 2.85), (-2.90, 3.00), (-3.30, 2.40)]).buffer(-.18).buffer(.18, 6), Polygon([(1.45, 1.95), (3.10, 1.45), (3.35, 2.30), (2.90, 2.90), (1.55, 2.80)]).buffer(-.18).buffer(.18, 6)
    for q, lato in ((q1, 2), (q2, 4)): P += [aiuola(q, .36, lato, 3)]
    P += [monstera(5, .44, 3, .58).tr(-2.75, .28, 2.22), cespo(.34, 31).tr(-2.10, .26, 2.30), lavanda(9, .48, .18, 5).tr(-1.72, .28, 2.52), fiorellini(3, ('#c8ffe6', '#ffffff'), 8, .28, .20).tr(-2.38, .28, 2.72), agave(.30).tr(2.75, .26, 2.15), cespo(.30, 33).tr(2.18, .26, 2.22), lavanda(8, .46, .17, 7).tr(1.88, .28, 2.52), fiorellini(6, ('#e0c8ff', '#ffffff'), 8, .28, .20).tr(2.45, .28, 2.62), masso(.26, 4).tr(-3.45, .08, 1.95), masso(.20, 6).tr(3.45, .06, 1.75)]
    P.append(paletto_sfera(VIO).tr(3.42, 0, 2.62).sc(1)); P.append(unisci([lampada_cubo(.24)]).rot('y', 20).tr(-3.38, .0, 2.85))
    VETRO['casa3'] = unisci(G); OLO['casa3'] = [('sole', -1.02, 6.35, .35, 1.)]; LUCI['casa3'] = [(0, 1.3, 2.9, 3.8, (.55, .55, 1.), .9), (-1.9, 1.2, 2.7, 3.6, (.45, 1., .78), .8), (2.0, 1.2, 2.7, 3.6, (.78, .48, 1.), .85), (.4, 3.0, 2.1, 3.4, (1, .76, .52), .6), (-1.0, 5.6, .4, 3.0, (.6, .7, 1.), .4)]; return bordo(unisci(P))
def olo_sole(c='#38e8b0', c2='#e8fff6', c3='#a070ff'):
    """un sole tagliato in tre fasce inclinate, con le orbite"""
    L = []; f = lambda q: np.c_[q, 0 * q[:, 0]]
    for i, (y, s) in enumerate(((.26, 1), (0, -1), (-.26, 1))):
        q = Point(0, 0).buffer(.44, 24).intersection(Af.rotate(box(-1, y - .105, 1, y + .105), 9 * s, origin=(0, y))); e = bordi(q); cc = (c3, '#6fb0e0', c)[i]; L += [filo(f(e), c2, .011, 1., True, .30, 0, 4), filo(f(e * 1.02), cc, .006, .8, True, .30, 0, 3), W._v(q, cc, .55, .30)]
    L += [filo(cerchio(.70, .0, 48, (12, 8)), c, .006, .9, True, .56, 0, 3), filo(cerchio(.62, .0, 44, (-10, -6)), c3, .005, .8, True, .60, 0, 3)]; return unisci(L + fascio(c3, .20, .44, -.96, -.40) + base_olo(.24, -.96, c3, .30))
# ---- casa BNB ----------------------------------------------------------------------------------------------------------------
def diamante():
    """casa4: un grande rombo nero bordato di giallo piantato a terra, due rombi più piccoli ai fianchi, tetto a spioventi col giardino"""
    P = []; G = []; led = lambda L, r=.026, ch=False, seg=5: neon(L, r, None, ch, seg); R_ = lambda x, y, r, t=.28: Af.translate(rombo(r, r, t), x, y); terra = box(-9, .20, 9, 9); CY = 2.16
    # basamento
    pb = Polygon([(-3.6, .1), (-1.7, -2.05), (1.7, -2.05), (3.6, .1), (1.9, 2.05), (-1.9, 2.05)]).buffer(-.25).buffer(.25, 5); P.append(sl(piana(pb, 0, .12, .035, seg=1, retro=False), 3, .5)); P.append(sl(piana(pb.buffer(-.10), .10, .11, .04, seg=1, retro=False), 2, .5, .45, .12)); e = bordi(pb.buffer(-.02)); P.append(led(np.c_[e[:, 0], np.full(len(e), .118), e[:, 1]], .013, True, 4))
    # rombo centrale: guscio nero profondo, cornice gialla doppia
    est = R_(0, CY, 2.92, .42); q = est.intersection(terra); WY = 1.12; win = R_(0, CY + WY, .98, .08); por = Polygon([(-.64, .18), (.64, .18), (.64, 1.34), (0, 1.94), (-.64, 1.34)]).buffer(-.03).buffer(.03, 3); zf, zb = 1.72, -1.85
    P.append(sl(lastre(q.buffer(-.06).difference(win).difference(por), zf - zb - .16, .02).tr(0, 0, zb), 1, .5)); P.append(sl(lastre(q.buffer(-.06), .08, .05, seg=1).rot('y', 180).tr(0, 0, zb + .05).specchio('x'), 1, .46)); P.append(sl(lastre(q.difference(est.buffer(-.36).union(box(-1.2, -1, 1.2, .26))), .40, .10, seg=3).tr(0, 0, zf - .32), 2, .5, .5, .20)); P.append(sl(lastre(est.buffer(-.42).difference(est.buffer(-.52)).intersection(terra), .10, .02).tr(0, 0, zf - .20), 1, .64))
    e = bordi(est.buffer(-.39)); q0 = np.mod(np.arctan2(e[:, 0], CY - e[:, 1]), 2 * math.pi); e = e[np.argsort(q0)]; e = np.r_[[[1.02, CY - (2.92 - .39 * math.sqrt(2)) + 1.02 + .165]], e[(e[:, 1] > .9)], [[-1.02, CY - (2.92 - .39 * math.sqrt(2)) + 1.02 + .165]]]; P.append(led(su_z(e, zf - .03), .024))
    # pannelli del guscio davanti: giunti che disegnano altri rombi
    for d in (.62, .95): e = bordi(R_(0, CY, 2.92 - .52 - d, .06)); [P.append(giunto(su_z([a, a + (b - a) * .30], zf - .155), .007, 2, .32)) for a, b in zip(e, np.roll(e, -1, 0)) if np.linalg.norm(b - a) > .5 and min(a[1], b[1]) > .4]
    # finestrone a rombo con le stecche che ne formano altri quattro
    cose = [mensola(1.3, -.36, .30, '#8a6a4a', .5), pianticella(.36, .11, 5, '#2f2b36').tr(-.34, -.32, .34), libri(.14, -.32, .28, 6, 3, .9), robottino('#ffe9a8', '#ff9d2e', .72).tr(-.05, -.32, .36), lampadina(0, .42, .30, .08, .4), mensola(.8, .14, .16, '#8a6a4a', .28), libri(-.28, .18, .16, 5, 6), cristallo_v('#ffd24a', .22).tr(.16, .18, .18)]; p, v = vano(Af.translate(win, 0, -CY - WY), .12, .85, cose, 2, 1, .12, '#ffdf9e', '#c98a50', '#6a4a38'); P.append(p.tr(0, CY + WY, zf - .16)); P[-1].e[:, 2] = np.where(P[-1].s == 2, .20, P[-1].e[:, 2]); G.append(v.tr(0, CY + WY, zf - .16)); P += [sl(tubo([(a * .47, CY + WY + b * .47, zf - .15), (-b * .47, CY + WY + a * .47, zf - .15)], .020, 5, False), 1, .6) for a, b in ((1.02, 0), (0, 1.02), (-1.02, 0), (0, -1.02))]; P.append(led(su_z(bordi(win.buffer(-.045)), zf - .13), .010, True, 4))
    # porta
    P.append(sl(lastre(por.buffer(.16, join_style=2).intersection(box(-9, .20, 9, 9)).difference(por), .40, .06, seg=2).tr(0, 0, zf - .18), 3, .56)); P.append(led(su_z(raccorda([(-.725, .30), (-.725, 1.375), (0, 2.055), (.725, 1.375), (.725, .30)], .03, 2), zf + .225), .020)); P.append(sl(lastre(por, .05, 0).tr(0, 0, zf - .22), 3, .40))
    for s in (-1, 1): an = por.buffer(-.04, join_style=2).intersection(box(min(s * .012, s), 0, max(s * .012, s), 3)); P.append(sl(lastre(an, .05, .018).tr(0, 0, zf - .17), 3, .56)); P.append(sl(tubo([(s * .10, .80, zf - .09), (s * .10, 1.10, zf - .09)], .018, 6), 2, .6, .6, .2))
    P.append(slot(lastre(Af.scale(s_rombo(), 2.5, 2.5, origin=(0, 0)), .025, .008).tr(0, 1.28, zf - .125), 4, .56).luce(1.).mat(PIENO))
    # rombi ai fianchi
    for s in (-1, 1):
        c = (s * 2.52, 1.14); a1 = R_(*c, 1.30, .24); q = a1.intersection(terra); w1 = R_(*c, .62, .06); z1, z0 = 1.30, -1.30; P.append(sl(lastre(q.buffer(-.05).difference(w1), z1 - z0 - .12, .02).tr(0, 0, z0), 1, .47)); P.append(sl(lastre(q.buffer(-.05), .06, .04).rot('y', 180).tr(0, 0, z0 + .03).specchio('x'), 1, .46)); P.append(sl(lastre(q.difference(a1.buffer(-.22)), .30, .07, seg=2).tr(0, 0, z1 - .24), 2, .5, .5, .20))
        cose = [mensola(.9, -.24, .20, '#8a6a4a', .34), (pianticella(.28, .08, 7, '#2f2b36') if s < 0 else ampolla('#ffb52e', 1.1)).tr(-.16, -.20, .24), (ampolla('#ff7f50', 1.) if s < 0 else pianticella(.26, .08, 9, '#2f2b36')).tr(.16, -.20, .24), lampadina(0, .22, .20, .06, .25)]; p, v = vano(Af.translate(w1, -c[0], -c[1]), .09, .50, cose, 2, 1, .13, '#ffdf9e', '#c98a50', '#6a4a38'); P.append(p.tr(*c, z1 - .12)); P[-1].e[:, 2] = np.where(P[-1].s == 2, .20, P[-1].e[:, 2]); G.append(v.tr(*c, z1 - .12)); P.append(led(su_z(bordi(a1.buffer(-.30).intersection(box(-9, .42, 9, 9))), z1 - .115), .012, True, 4))
    # spioventi del tetto: lastre spesse, tegole a rombo, giardino da un lato, pannelli dall'altro
    for s in (-1, 1):
        L = 3.05; m = [sl(lastra(rett(L, zf - zb + .34, .16, 4), .13, .045, seg=2), 1, .56)]
        for i in range(5):
            for j in range(5):
                if s < 0 and 1 <= i <= 3 and 1 <= j <= 3: continue
                m.append(sl(lastre(rombo(.235, .27).buffer(-.012), .028, .010).tr(-L / 2 + .42 + .55 * i, -1.45 + .72 * j, .128), 1, .42 if (i + j) % 2 else .64, .6)); m[-1].s[:] = 2 if (i * 3 + j) % 7 == 0 else 1
        m.append(neon([(L / 2 - .16, -1.6, .135), (L / 2 - .16, 1.6, .135)], .020)); u = unisci(m)
        if s < 0: u = unisci([u, sl(lastre(Polygon(rett(1.9, 2.2, .22, 5)).difference(Polygon(rett(1.68, 1.98, .16, 5))), .22, .04).tr(0, 0, .10), 3, .56), col_(lastra(rett(1.7, 2.0, .16, 4), .10, 0).tr(0, 0, .12), '#4e7a42').mat(ERBA, 1.2)])
        u.rot('x', -90).rot('z', -45 * s).tr(s * 1.52, CY + 1.52 - .02, (zf + zb) / 2 + .02); P.append(u)
    nt = norm(np.array([-1., 1., 0])); sp = lambda u_, z_, h=0.: np.array([-1.52, CY + 1.50, (zf + zb) / 2]) + np.array([1., 1., 0]) / math.sqrt(2) * u_ + np.array([0, 0, z_]) + nt * (.20 + h)
    for i, (u_, z_, r) in enumerate(((-.45, .55, .34), (.25, .65, .32), (-.40, -.30, .36), (.35, -.20, .34), (0, .15, .30), (-.1, -.75, .30))): P.append(cespo(r, 50 + i).sc(1.1, .60, 1.1).rot('z', 45).tr(*sp(u_, z_, -.04)))
    for i, (u_, z_) in enumerate(((-.55, .20), (.10, .85), (.50, .30), (.15, -.55))): P.append(lavanda(6, .34, .14, 70 + i, '#c98a10', '#ffe07a').tr(*sp(u_, z_, .06)))
    P += [edera([sp(-.95, z_, .06), sp(-1.20, z_, .10), sp(-1.24, z_, .10) + [0, -.45 - .14 * i, 0]], 13, .075, 80 + i) for i, z_ in enumerate((.9, .35, -.25))]
    # colmo: faretto e proiettore
    P.append(sl(tornio(raccorda([(.42, -.30), (.42, 0), (.34, .07), (.28, .07), (.27, .05), (0, .05)], [0, .04, .02, .01, 0, 0], 2), 4, 10).rot('y', 45).tr(0, CY + 2.92 + .02, 0), 3, .56)); P.append(slot(tornio([(.255, .055), (0, .06)], 4, 10).rot('y', 45).tr(0, CY + 2.94, 0), 4, .6).luce(1.).mat(PIENO))
    # gradini e sentiero di rombi
    for w, z1, h in ((.98, 3.06, .07), (.94, 2.74, .14), (.90, 2.44, .21)): P.append(sl(piana(Polygon([(-w, 1.6), (w, 1.6), (w, z1 - .20), (w - .20, z1), (-w + .20, z1), (-w, z1 - .20)]), 0, h, .025, seg=1, retro=False), 1, .60)); P.append(led([(-w + .30, h * .55 + .01, z1 + .002), (w - .30, h * .55 + .01, z1 + .002)], .012, False, 4))
    P.append(col_(piana(Polygon(rett(1.0, .52, .06, 2)), .212, .014, 0, retro=False).tr(0, 0, 2.10), '#3a3640', 0, .1)); P.append(slot(piana(Af.scale(s_rombo(), 1.9, 1.9, origin=(0, 0)), .226, .004, 0, retro=False).tr(0, 0, 2.10), 4, .56).luce(1.).mat(PIENO))
    # giardino: vasche a punta, fiori gialli, agave, lampade
    q1, q2 = (Polygon([(s * 1.25, 2.02), (s * 2.35, 1.50), (s * 3.55, 1.60), (s * 3.20, 2.55), (s * 1.95, 2.95)]).buffer(-.12).buffer(.12, 4) for s in (-1, 1)); P += [aiuola(q1, .36, 2, 3), aiuola(q2, .36, 2, 3)]; c1 = ('#ffd23f', '#ffffff', '#ffc21a')
    P += [agave(.32).tr(-2.95, .26, 1.98), cespo(.30, 41).tr(-2.30, .26, 1.95), fiorellini(3, c1, 9, .32, .22).tr(-2.45, .28, 2.45), fiorellini(5, c1, 8, .28, .20).tr(-1.92, .28, 2.52), lavanda(7, .44, .16, 6).tr(-1.62, .28, 2.22), monstera(5, .42, 6, .54).tr(2.90, .26, 1.95), cespo(.32, 44).tr(2.25, .26, 1.95), fiorellini(8, c1, 9, .32, .22).tr(2.42, .28, 2.45), lavanda(7, .44, .16, 9).tr(1.75, .28, 2.30), fiorellini(2, c1, 7, .26, .18).tr(1.98, .28, 2.62), masso(.26, 9, ('#4a4650', '#85808e')).tr(-3.62, .08, 1.30), masso(.20, 7, ('#4a4650', '#85808e')).tr(3.66, .06, 1.24)]
    P.append(lampada_cubo(.26).rot('y', 45).tr(1.52, .0, 3.05)); P.append(paletto_sfera('#ffc93c').tr(-1.55, 0, 3.05)); P.append(passi([(rombo(.34, .24).exterior.coords[:-1], 0, x, z) for x, z in ((-.42, 3.36), (.42, 3.36), (0, 3.62))], 1, .66))
    VETRO['casa4'] = unisci(G); OLO['casa4'] = [('rombi', 0, CY + 4.10, 0, 1.)]; LUCI['casa4'] = [(0, 1.3, 2.9, 4.0, (1, .78, .30), .9), (0, 3.1, 2.5, 3.6, (1, .76, .44), .6), (-2.5, 1.2, 2.2, 3.2, (1, .74, .40), .8), (2.5, 1.2, 2.2, 3.2, (1, .74, .40), .8), (0, 5.6, .2, 3.0, (1, .80, .35), .4)]; return bordo(unisci(P))
def olo_rombi(c='#ffc02e', c2='#fff2c4', c3='#ff8f2e'):
    """un cubo in equilibrio sulla punta con quattro rombi che gli girano attorno"""
    L = []; f = lambda g, x=0, y=0: np.c_[bordi(g) + [x, y], np.zeros(len(bordi(g)))]; s = .24; V = np.array([(x, y, z) for x in (-s, s) for y in (-s, s) for z in (-s, s)]) @ rotm('x', 45).T @ rotm('z', 35.26).T
    for i in range(8):
        for j in range(i + 1, 8):
            if abs(np.linalg.norm(V[i] - V[j]) - 2 * s) < 1e-6: L.append(filo([V[i], V[j]], c2, .010, 1., False, .60, 0, 4))
    q = scatola(2 * s, 2 * s, 2 * s, .002).tr(0, -s, 0); q.p = q.p @ rotm('x', 45).T @ rotm('z', 35.26).T; q.n = q.n @ rotm('x', 45).T @ rotm('z', 35.26).T; L.append(Y._o(q, 1, c, .60, .60))
    for a in range(4): t = a * math.pi / 2; g = rombo(.13, .13); m = [filo(f(g), c2, .008, 1., True, .60, 0, 4), W._v(g, c, .55, .60)]; m = unisci(m); m.rot('y', math.degrees(t) + 90).tr(.62 * math.cos(t), 0, -.62 * math.sin(t)); L.append(m)
    L += [filo(cerchio(.74, .0, 52, (9, 6)), c3, .006, .85, True, .56, 0, 3)]; return unisci(L + fascio(c, .20, .40, -1.10, -.46) + base_olo(.24, -1.10, c3, .30))
Y.OLOGRAMMI.update(etere=olo_etere, sole=olo_sole, rombi=olo_rombi)
