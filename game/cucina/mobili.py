"""Pacco dei mobili: python mobili.py ../data/mobili.txt [nomi]. Con dei nomi rifà solo quelli; gli altri vengono dalla dispensa (cartella DISPENSA)."""
import os, pickle, sys, time
from mobili0 import *
import stanza, stanza2
PIATTI = ('tappeto', 'tappetoL', 'tappetoS', 'zerbino', 'ore', 'minuti', 'zolla1', 'zolla2', 'zolla3', 'zollaC')
DISP = os.environ.get('DISPENSA', '/tmp/dispensa_mobili')
TANTI = {**stanza.TANTI, **stanza2.TANTI2}
def tutti(): return {**stanza.CYBER, **stanza2.CYBER2}
def _fai(n):
    t = time.time(); m = tutti()[n](); L = [m]; mx = TANTI.get(n, 5200)
    if len(m.t) > mx: L[0] = m = m.semplifica(mx / len(m.t), .006, .5)
    if len(m.t) > 900: L.append(m.copia().semplifica(.38, .018, .35))
    if n not in PIATTI: L.append(dentro(m.copia().grezzo(420 if len(m.t) > 2500 else 200, .10)))
    pickle.dump(L, open(f'{DISP}/{n}.pk', 'wb')); print(f'{n:11s} {[len(x.t) for x in L]} {np.round(m.p.min(0), 2)} {np.round(m.p.max(0), 2)} {time.time() - t:.1f}s', flush=True); return n, L
def cuoci(uscita, solo=None, operai=4):
    import multiprocessing as mp
    os.makedirs(DISP, exist_ok=True); O = list(tutti()); N = [n for n in O if (n in solo if solo else 0) or not os.path.exists(f'{DISP}/{n}.pk')] if solo else O
    with mp.get_context('fork').Pool(operai) as q: Q = dict(q.imap_unordered(_fai, N, 1))
    P = Pacco()
    for n in O: L = Q.get(n) or pickle.load(open(f'{DISP}/{n}.pk', 'rb')); P.mesh(n, *L, **({} if n in PIATTI else dict(om=len(L) - 1)))
    return P.scrivi(uscita)
if __name__ == '__main__': t = time.time(); print(cuoci(sys.argv[1], sys.argv[2:] or None), round(time.time() - t, 1), 's')
