"""La stanza al neon della quarta foto: scocche bianche tonde, fili di luce, stoffe viola, tanto verde.
Ogni pezzo sta in piedi su y=0 e guarda +z; quelli da parete hanno il muro in z=0 e il centro nell'origine.
Slot 1 = tinta scelta da chi gioca (stoffe e luci), slot 2 = scocca della stanza (segue le pareti). Foglie, legno, nero e oro restano fissi."""
from mobili0 import *
from cyber import slot, foglie, edera, fiorellini, monstera, vaso, pianticella
from arredi import toppa, piatto, giro
from ville import masso
import cyber as Y, arredi as A
NERO, NERO1 = '#14111f', '#2a2540'; AMBRA = '#ffb45e'
# ---- basamento verde: zolle da un metro e dieci, ripetute lungo i lati. y=0 = piano della pietra, z=0 = il suo filo esterno --------------
_LASTRA = scatola(20, .4, 1., .0001).tr(0, .315, -.455); _PIETRA = scatola(20, .6, 1., .0001).tr(0, -.602, -.503); _FONDO = scatola(20, .5, .1, .0001).tr(0, 0, -.275)
_SOTTO = unisci([_LASTRA, _PIETRA, _FONDO])
def muschio(x0, x1, seme, h=.06, z0=-.23, z1=.012):
    """cuscino di muschio: gonfio in mezzo, frastagliato verso il bordo"""
    r = np.random.default_rng(seme); f = r.uniform(0, 6, 6); w = x1 - x0
    def g(u, v): u, v = np.clip(u, 0, 1), np.clip(v, 0, 1); x = x0 + u * w; o = (.5 + .5 * np.sin(x * 9 + f[0])) * .5 + (.5 + .5 * np.sin(x * 21 + f[1])) * .3; b = np.sin(math.pi * u) ** .45; z = z0 + (z1 - .07 * (1 - o) - z0) * v * (.35 + .65 * b); y = h * b * np.sin(math.pi * np.clip(v * .96 + .03, 0, 1)) ** .5 * (.55 + .45 * np.sin(x * 17 + z * 30 + f[2]) * np.sin(z * 41 + f[3])) - .012; return np.c_[x, y, z]
    m = griglia(g, 10, 4); m.n[m.n[:, 1] < 0] *= -1; m.c = misto('#3d6b36', '#9ccb62', np.clip(m.p[:, 1] / h * .8 + .25 * np.sin(m.p[:, 0] * 31 + f[4]), 0, 1)); return A.verso(m).mat(ERBA, .5)
def sasso(r, seme, x, z, y=0., giro=0): return masso(r, seme, ('#7f6ba4', '#dccff2')).rot('y', giro).tr(x, r * .30 + y, z)
def ciuffo(x, z, seme, n=8, L=.15, y=.02, c0='#2f6f3c', c1='#a6dc78'): return foglie(n, L, L * .42, (18, 74), seme, c0, c1, .012, .85).tr(x, y, z)
def pende(x, z, seme, giu=.34, n=15, L=.072): r = np.random.default_rng(seme); a = r.uniform(-.05, .05); return edera([(x, .05, z - .10), (x + a * .3, .075, z - .02), (x + a * .6, .02, z + .035), (x + a, -giu * .55, z + .042), (x + a * 1.6, -giu, z + .035)], n, L, seme)
def spia(x, z, c=AMBRA): return unisci([scatola(.085, .05, .06, .014).tr(x, .0, z).col('#fff0dc').mat(PIENO), scatola(.062, .030, .012, .004).tr(x, .010, z + .030).col(c).luce(.95).mat(PIENO)])
def zolla(P, lumi=()):
    m = unisci(P); ao(m, .42, 40, suolo=False, passo=.0035, mxs=2, extra=(_SOTTO.p, _SOTTO.t), forza=.92)
    for x, y, z, r in lumi: k = np.exp(-((m.p - [x, y, z]) ** 2).sum(1) / (r * r)); k = k * (m.e[:, 2] < .5); m.c = np.clip(m.c * (1 + k[:, None] * [.9, .45, .05]) + k[:, None] * [.20, .10, .02], 0, 1); m.e[:, 2] = np.maximum(m.e[:, 2], k * .42); m.a = np.maximum(m.a, k * .9)
    return m
def zolla1(): return zolla([muschio(-.56, .20, 1), muschio(.12, .56, 2, .05), sasso(.085, 3, .27, -.075, giro=20), sasso(.055, 5, .39, -.045), sasso(.040, 8, -.02, -.030), pende(-.36, -.02, 4), pende(-.27, -.03, 9, .20, 9), ciuffo(-.42, -.10, 6, 9, .17), ciuffo(-.16, -.12, 7, 8, .14), fiorellini(3, ('#e9e2ff', '#8f7bff'), 4, .13, .07).tr(.08, .02, -.10), spia(.50, -.10)], [(.50, .02, -.05, .20)])
def zolla2(): return zolla([muschio(-.50, .10, 4, .05), muschio(.18, .56, 5, .06), sasso(.070, 13, -.44, -.060, giro=50), sasso(.098, 14, .14, -.085, giro=10), sasso(.045, 15, .24, -.030), fiorellini(6, ('#8f7bff', '#f2ecff'), 6, .15, .10).tr(-.22, .02, -.09), ciuffo(-.05, -.11, 16, 8, .13), ciuffo(.42, -.09, 17, 10, .18, c1='#c2ea8c'), pende(.40, -.02, 18, .26, 12), spia(-.33, -.09)], [(-.33, .02, -.04, .20)])
def zolla3(): return zolla([muschio(-.56, .56, 7, .065), sasso(.060, 23, -.10, -.055), sasso(.050, 24, -.20, -.035, giro=33), pende(-.46, -.02, 25, .40, 18, .080), pende(.12, -.02, 26, .22, 10), pende(.20, -.03, 27, .32, 14), ciuffo(-.36, -.10, 28, 9, .17), ciuffo(.02, -.12, 29, 7, .13), fiorellini(9, ('#ffd9f2', '#b49bff'), 4, .13, .07).tr(.38, .02, -.08)])
def zollaC():
    """angolo tondo: z verso la diagonale"""
    return zolla([muschio(-.24, .24, 11, .07, -.24, .0), sasso(.085, 33, .10, -.075), sasso(.050, 34, .19, -.040), ciuffo(-.06, -.09, 35, 10, .19), fiorellini(12, ('#8f7bff', '#f2ecff'), 4, .15, .07).tr(-.17, .02, -.08), pende(-.10, -.01, 36, .36, 16, .078), pende(.02, -.01, 37, .24, 10)])
def zerbino():
    """tappeto scuro davanti alla porta: filo di luce e la toppa della chiave"""
    P = [sdraia(lastra(rett(1.0, .56, .12, 5), .020, .007, retro=False)).col(NERO1, '#3a3358').mat(LANA, .35), sdraia(tubo(np.c_[rett(.88, .44, .08, 5), np.full(24, .020)], .007, 4, False, True)).tinta(1), sdraia(lastra(toppa(.17), .006, .002, retro=False)).tr(0, .019, .008)]
    P[1] = slot(P[1], 1, .56).luce(.95).mat(PIENO); P[2] = slot(P[2], 1, .60).luce(.60).mat(PIENO)
    for s in (-1, 1): P.append(slot(sdraia(lastra(raccorda([(-.05, .05), (0, -.01), (.05, .05), (.05, .02), (0, -.045), (-.05, .02), (-.05, .05)], .004, 1)[:-1], .005, .001, retro=False)).tr(s * .26, .019, .0), 1, .56).luce(.75).mat(PIENO))
    return fine(unisci(P), .3)
CYBER = dict(zolla1=zolla1, zolla2=zolla2, zolla3=zolla3, zollaC=zollaC, zerbino=zerbino)
TANTI = {} # pezzi che possono avere più triangoli
