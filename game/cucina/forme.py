# Cassetta degli attrezzi per modellare a codice: solidi smussati, tornio, tubi, lastre, forme scolpite, occlusione, esportazione.
# Unità: metri, y in alto. Colori in sRGB. Ogni vertice porta: posizione, normale, colore, uv (metri), tinta e quattro extra
# (strato di texture, vento, luce propria, lucido) più l'occlusione cotta.
import numpy as np, math, ctypes, json, gzip, struct
import meshoptimizer as mo
from meshoptimizer._loader import lib as _ml
from numba import njit
from embreex import rtcore_scene as rts
from embreex.mesh_construction import TriangleMesh
import mapbox_earcut as earcut

# strati della texture condivisa (vedi tessuti.py)
PIENO, ERBA, LASTRE, TERRA, ROCCIA, LEGNO, CORTECCIA, INTONACO, STOFFA, FOGLIA, METALLO, TEGOLE, SABBIA, PELO, CARTA, LANA, FRONDA = range(17)

def hx(h):
    if isinstance(h, str): h = h.lstrip('#'); return np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], 'f8') / 255
    return np.asarray(h, 'f8')
def misto(a, b, t): t = np.asarray(t, 'f8')[..., None] if np.ndim(t) else t; return hx(a) * (1 - t) + hx(b) * t
def ss(a, b, x): t = np.clip((np.asarray(x, 'f8') - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def norm(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def rotm(ax, g):
    a = math.radians(g); c, s = math.cos(a), math.sin(a)
    if isinstance(ax, str): return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax])
    k = norm(np.asarray(ax, 'f8')); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + s * K + (1 - c) * K @ K
_semi = [1]
def _r(): _semi[0] = (_semi[0] * 1103515245 + 12345) & 0x7fffffff; return _semi[0] / 0x7fffffff

class M:
    """una mesh; i metodi modificano e restituiscono se stessa"""
    def __init__(s, p, t, n=None, u=None):
        s.p = np.asarray(p, 'f8').reshape(-1, 3); s.t = np.asarray(t, 'i8').reshape(-1, 3); k = len(s.p); s.n = None if n is None else np.asarray(n, 'f8').reshape(-1, 3)
        s.c = np.full((k, 3), .8); s.u = np.zeros((k, 2)) if u is None else np.asarray(u, 'f8').reshape(-1, 2); s.e = np.zeros((k, 4)); s.a = np.ones(k); s.s = np.zeros(k, 'u1'); s.j = None; s.w = None
        if s.n is None: s.liscia(35)
    CAMPI = ('p', 'n', 'c', 'u', 'e', 'a', 's')
    def copia(s): o = object.__new__(M); o.__dict__ = {k: (v.copy() if v is not None else None) for k, v in s.__dict__.items()}; return o
    def __add__(s, o): return unisci([s, o])
    def __len__(s): return len(s.t)
    # trasformazioni
    def tr(s, x=0, y=0, z=0): s.p = s.p + np.array([x, y, z], 'f8'); return s
    def rot(s, ax, g, c=(0, 0, 0)): R = rotm(ax, g); c = np.asarray(c, 'f8'); s.p = (s.p - c) @ R.T + c; s.n = s.n @ R.T; return s
    def sc(s, x, y=None, z=None):
        y = x if y is None else y; z = x if z is None else z; k = np.array([x, y, z], 'f8'); s.p = s.p * k; s.n = norm(s.n / np.where(k == 0, 1e-9, k)) * (1 if x * y * z > 0 else 1)
        if x * y * z < 0: s.t = s.t[:, ::-1]
        return s
    def specchio(s, ax='x'): i = 'xyz'.index(ax); o = s.copia(); o.p[:, i] *= -1; o.n[:, i] *= -1; o.t = o.t[:, ::-1]; return o
    def deforma(s, f, h=1e-3):
        """applica p->f(p) e aggiorna le normali con lo jacobiano"""
        p = s.p; q = f(p); J = np.stack([(f(p + np.eye(3)[i] * h) - f(p - np.eye(3)[i] * h)) / (2 * h) for i in range(3)], -1); n = np.einsum('nij,nj->ni', np.linalg.inv(np.transpose(J, (0, 2, 1)) + np.eye(3) * 1e-9), s.n); s.p = q; s.n = norm(n); return s
    # aspetto
    def col(s, c, c2=None, y=None):
        """colore pieno, oppure sfumato in altezza fra c (basso) e c2 (alto)"""
        if callable(c): s.c = np.asarray(c(s.p, s.n), 'f8'); return s
        if c2 is None: s.c[:] = hx(c); return s
        y0, y1 = y if y else (s.p[:, 1].min(), s.p[:, 1].max()); s.c = misto(c, c2, ss(y0, y1, s.p[:, 1])); return s
    def lum(s, k): s.c = np.clip(s.c * k, 0, 1); return s
    def mat(s, strato, scala=None, giro=0):
        s.e[:, 0] = strato
        if scala is not None: s.boxuv(scala, giro)
        return s
    def vento(s, v): s.e[:, 1] = v(s.p) if callable(v) else v; return s
    def luce(s, v): s.e[:, 2] = v(s.p) if callable(v) else v; return s
    def lucido(s, v): s.e[:, 3] = v; return s
    def tinta(s, k): s.s[:] = k; return s
    def boxuv(s, scala=1., giro=0):
        """coordinate texture dal lato della faccia, in metri; giro=1 scambia gli assi"""
        q = s.p; a = np.abs(s.n); k = np.argmax(a, 1); u = np.where(k == 0, q[:, 2], q[:, 0]); v = np.where(k == 1, q[:, 2], q[:, 1]); uv = np.stack([u, v], 1)
        if giro: uv = uv[:, ::-1]
        s.u = uv / scala + np.array([_r(), _r()]); return s
    # topologia
    def liscia(s, ang=35):
        """normali medie fra facce vicine con spigolo sotto l'angolo dato; divide i vertici dove serve"""
        q = np.round(s.p * 20000).astype('i8'); _, w = np.unique(q, axis=0, return_inverse=True); w = w.reshape(-1); T = s.t; P = s.p[T]; f = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); l = np.linalg.norm(f, axis=1); ok = l > 1e-14; T = T[ok]; f = f[ok]; P = P[ok]
        fn = norm(f); N = _corner_n(w[T].ravel().astype('i8'), np.repeat(fn, 3, 0), _angoli(P).ravel(), int(w.max()) + 1, math.cos(math.radians(ang)))
        idx = T.ravel(); key = np.c_[idx, np.round(N * 500).astype('i8')]; _, fi, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); src = idx[fi]
        for a in ('c', 'u', 'e', 'a', 's'):
            if hasattr(s, a) and getattr(s, a) is not None: setattr(s, a, getattr(s, a)[src])
        if getattr(s, 'j', None) is not None: s.j = s.j[src]; s.w = s.w[src]
        s.p = s.p[src]; s.n = N[fi]; s.t = inv.reshape(-1, 3); return s
    def suddividi(s, mx):
        """taglia a metà i lati più lunghi di mx (per occlusione e mondo curvo)"""
        for _ in range(12):
            T = s.t; P = s.p[T]; L = np.stack([np.linalg.norm(P[:, (i + 1) % 3] - P[:, i], axis=1) for i in range(3)], 1); E = np.stack([T, np.roll(T, -1, 1)], -1); long = L > mx
            if not long.any(): break
            # un solo taglio per triangolo: il lato più lungo, deciso in modo uguale dai due triangoli vicini
            k = np.argmax(L + 1e-6 * (np.minimum(E[..., 0], E[..., 1]) % 97), 1); r = np.arange(len(T)); sel = long[r, k]; ed = np.sort(E[r, k], 1)[sel]; ue, inv = np.unique(ed, axis=0, return_inverse=True); inv = inv.reshape(-1); b = len(s.p); m = lambda a: np.concatenate([a, (a[ue[:, 0]] + a[ue[:, 1]]) / 2])
            sl = s.s; s.p = m(s.p); s.n = norm(m(s.n)); s.c = m(s.c); s.u = m(s.u); lay = s.e[:, 0]; s.e = m(s.e); s.e[b:, 0] = lay[ue[:, 0]]; s.a = m(s.a); s.s = np.concatenate([sl, sl[ue[:, 0]]])
            t = T[sel]; kk = k[sel]; n = len(t); a_, b_, c_ = t[np.arange(n), kk], t[np.arange(n), (kk + 1) % 3], t[np.arange(n), (kk + 2) % 3]; mid = b + inv; s.t = np.concatenate([T[~sel], np.stack([a_, mid, c_], 1), np.stack([mid, b_, c_], 1)])
            s._cuci(ue, b)
        return s
    def _cuci(s, ue, b):
        """i triangoli vicini che non hanno tagliato lo stesso lato lo tagliano adesso (niente fessure)"""
        d = {(int(x), int(y)): b + i for i, (x, y) in enumerate(ue)}; T = s.t
        for _ in range(4):
            n = len(s.p); key = lambda a, c: np.minimum(a, c) * n + np.maximum(a, c); K = np.array([x * n + y for x, y in d.keys()], 'i8'); V = np.array(list(d.values()), 'i8'); o = np.argsort(K); K = K[o]; V = V[o]; hit = False; out = []
            res = T; done = np.zeros(len(T), bool); add = []
            for i in range(3):
                k = key(res[:, i], res[:, (i + 1) % 3]); q = np.searchsorted(K, k); q = np.minimum(q, len(K) - 1); h = (K[q] == k) & ~done
                if h.any(): t = res[h]; m = V[q[h]]; add += [np.stack([t[:, i], m, t[:, (i + 2) % 3]], 1), np.stack([m, t[:, (i + 1) % 3], t[:, (i + 2) % 3]], 1)]; done |= h
            if not add: break
            T = np.concatenate([res[~done]] + add)
        s.t = T
    def semplifica(s, quota, err=.02, peso=.4, bordo=True):
        I = np.ascontiguousarray(s.t.ravel(), 'u4'); A = np.c_[s.n, s.c]; k = max(12, int(len(s.t) * quota)) * 3; s.t = _semp(I, s.p, A, [peso] * 3 + [peso] * 3, k, err, (1 if bordo else 0) | 4).astype('i8'); return s.pulisci()
    def grezzo(s, n, err=.25):
        """sagoma grossolana con circa n triangoli: basta per le ombre"""
        d = np.zeros(s.t.size, 'u4'); k = mo.simplify_sloppy(d, np.ascontiguousarray(s.t.ravel(), 'u4'), np.ascontiguousarray(s.p, 'f4'), target_index_count=n * 3, target_error=err); s.t = d[:k].reshape(-1, 3).astype('i8'); return s.pulisci()
    def fuso(s, pc=40, pa=6):
        """unisce i vertici che stanno nello stesso punto con lo stesso colore; le normali si rifanno dopo"""
        k = np.c_[np.round(s.p * 2500), np.round(s.c * pc), np.round(s.a * pa)[:, None], np.round(s.e * 20)].astype('i4'); _, i, v = np.unique(k, axis=0, return_index=True, return_inverse=True); o = s.copia()
        for a in o.CAMPI + (('j', 'w') if o.j is not None else ()): setattr(o, a, getattr(s, a)[i])
        T = v.ravel()[s.t]; o.t = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; return o
    def snello(s, n, err=.05, pc=.12, ang=38, pa=6, cc=40):
        """meno triangoli senza sporcare i colori: gli spigoli vivi non fermano più lo snellimento (le normali si rifanno), i pezzi minuti spariscono interi"""
        o = s.fuso(cc, pa); I = np.ascontiguousarray(o.t.ravel(), 'u4'); o.t = _semp(I, o.p, o.c, [pc] * 3, int(n) * 3, err, 4 | 8).astype('i8'); return o.pulisci().liscia(ang)
    def snello_luci(s, n, err=.012):
        """per i tubi accesi: contano solo la forma e la continuità"""
        o = s.copia(); I = np.ascontiguousarray(o.t.ravel(), 'u4'); o.t = _semp(I, o.p, np.c_[o.n, o.c], [0.] * 6, int(n) * 3, err, 4 | (8 if err > .03 else 0)).astype('i8'); return o.pulisci()
    def pulisci(s):
        T = s.t; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; d = np.zeros(T.size, 'u4'); mo.optimize_vertex_cache(d, np.ascontiguousarray(T.ravel(), 'u4'), T.size, len(s.p)); u, f = np.unique(d, return_index=True); o = u[np.argsort(f)]; r = np.zeros(len(s.p), 'i8'); r[o] = np.arange(len(o))
        for a in s.CAMPI + (('j', 'w') if s.j is not None else ()): setattr(s, a, getattr(s, a)[o])
        s.t = r[d].reshape(-1, 3); return s
    def doppia(s):
        """aggiunge il retro (per foglie e stoffe sottili)"""
        o = s.copia(); o.t = o.t[:, ::-1]; o.n = -o.n; return unisci([s, o])

@njit(cache=True, fastmath=True)
def _angoli(P):
    n = len(P); A = np.empty((n, 3))
    for i in range(n):
        for k in range(3):
            a = P[i, k]; u = P[i, (k + 1) % 3] - a; v = P[i, (k + 2) % 3] - a; d = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / math.sqrt((u[0] ** 2 + u[1] ** 2 + u[2] ** 2) * (v[0] ** 2 + v[1] ** 2 + v[2] ** 2) + 1e-30); A[i, k] = math.acos(min(max(d, -1.), 1.))
    return A
@njit(cache=True, fastmath=True)
def _corner_n(w, F, A, nv, cs):
    n = len(w); st = np.zeros(nv + 1, np.int64)
    for i in range(n): st[w[i] + 1] += 1
    for i in range(nv): st[i + 1] += st[i]
    pos = st[:-1].copy(); L = np.empty(n, np.int64)
    for i in range(n): L[pos[w[i]]] = i; pos[w[i]] += 1
    N = np.empty((n, 3))
    for i in range(n):
        x = y = z = 0.
        for q in range(st[w[i]], st[w[i] + 1]):
            k = L[q]
            if F[k, 0] * F[i, 0] + F[k, 1] * F[i, 1] + F[k, 2] * F[i, 2] >= cs: x += F[k, 0] * A[k]; y += F[k, 1] * A[k]; z += F[k, 2] * A[k]
        l = math.sqrt(x * x + y * y + z * z) + 1e-12; N[i, 0] = x / l; N[i, 1] = y / l; N[i, 2] = z / l
    return N
_fp = ctypes.POINTER(ctypes.c_float); _up = ctypes.POINTER(ctypes.c_uint); _sw = _ml.meshopt_simplifyWithAttributes; _sw.restype = ctypes.c_size_t
_sw.argtypes = [_up, _up, ctypes.c_size_t, _fp, ctypes.c_size_t, ctypes.c_size_t, _fp, ctypes.c_size_t, _fp, ctypes.c_size_t, ctypes.POINTER(ctypes.c_ubyte), ctypes.c_size_t, ctypes.c_float, ctypes.c_uint, _fp]
def _semp(I, P, A, w, target, err, opt):
    P = np.ascontiguousarray(P, 'f4'); A = np.ascontiguousarray(A, 'f4'); w = np.ascontiguousarray(w, 'f4'); d = np.zeros(I.size, 'u4'); e = ctypes.c_float(0)
    k = _sw(d.ctypes.data_as(_up), I.ctypes.data_as(_up), I.size, P.ctypes.data_as(_fp), len(P), 12, A.ctypes.data_as(_fp), A.shape[1] * 4, w.ctypes.data_as(_fp), len(w), None, target, err, opt | 4 if False else opt, ctypes.byref(e)); return d[:k].reshape(-1, 3).copy()

def unisci(L):
    L = [m for m in L if m is not None and len(m.p)]; o = object.__new__(M); k = 0; T = []
    for m in L: T.append(m.t + k); k += len(m.p)
    for a in M.CAMPI: setattr(o, a, np.concatenate([getattr(m, a) for m in L]))
    if any(m.j is not None for m in L): o.j = np.concatenate([m.j if m.j is not None else np.zeros((len(m.p), 4), 'u1') for m in L]); o.w = np.concatenate([m.w if m.w is not None else np.tile([1., 0, 0, 0], (len(m.p), 1)) for m in L])
    else: o.j = o.w = None
    o.t = np.concatenate(T); return o

# ---- solidi -----------------------------------------------------------------------------------------------------------
def scatola(w, h, d, r=.02, seg=0, giro=None):
    """parallelepipedo centrato in x,z con la base a y=0. seg=0: smusso leggero con normali pesate (44 triangoli)"""
    H = np.array([w, h, d], 'f8') / 2; r = min(r, H.min() * .98)
    if seg == 0:
        P = []; N = []; T = []; idx = {}
        for a in range(3):
            for sg in (-1, 1):
                b, c = (a + 1) % 3, (a + 2) % 3; q = []
                for sb, sc in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    p = np.zeros(3); p[a] = sg * H[a]; p[b] = sb * (H[b] - r); p[c] = sc * (H[c] - r); n = np.zeros(3); n[a] = sg; idx[(a, sg, sb, sc)] = len(P); q.append(len(P)); P.append(p); N.append(n)
                T += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] if sg > 0 else [[q[0], q[2], q[1]], [q[0], q[3], q[2]]]
        def v(a, sg, **k): b, c = (a + 1) % 3, (a + 2) % 3; return idx[(a, sg, k[str(b)], k[str(c)])]
        def ori(t):
            p = np.array([P[i] for i in t]); return t if np.dot(np.cross(p[1] - p[0], p[2] - p[0]), p.mean(0)) > 0 else t[::-1]
        for a in range(3):
            b, c = (a + 1) % 3, (a + 2) % 3
            for sa in (-1, 1):
                for sb in (-1, 1):
                    k = lambda ax, sc: v(ax, sa if ax == a else sb, **{str(a): sa, str(b): sb, str(c): sc}); A, B, C, D = k(a, -1), k(a, 1), k(b, 1), k(b, -1); T += [ori([A, B, C]), ori([A, C, D])]
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1): k = {'0': sx, '1': sy, '2': sz}; T.append(ori([v(0, sx, **k), v(1, sy, **k), v(2, sz, **k)]))
        P = np.array(P); N = np.array(N)
    else:
        P = []; N = []; T = []; ph = np.tan(np.linspace(0, math.pi / 4, seg + 1))
        for a in range(3):
            b, c = (a + 1) % 3, (a + 2) % 3; lb = np.r_[-(H[b] - r) - r * ph[::-1], (H[b] - r) + r * ph]; lc = np.r_[-(H[c] - r) - r * ph[::-1], (H[c] - r) + r * ph]
            for sg in (-1, 1):
                B, C = np.meshgrid(lb, lc, indexing='ij'); p = np.zeros(B.shape + (3,)); p[..., a] = sg * H[a]; p[..., b] = B; p[..., c] = C; q = np.clip(p, -(H - r), H - r); n = norm(p - q); k0 = sum(len(x) for x in P); P.append((q + n * r).reshape(-1, 3)); N.append(n.reshape(-1, 3)); m = len(lb); g = np.arange(m * m).reshape(m, m) + k0; A, B2, C2, D = g[:-1, :-1].ravel(), g[1:, :-1].ravel(), g[1:, 1:].ravel(), g[:-1, 1:].ravel(); t = np.r_[np.c_[A, B2, C2], np.c_[A, C2, D]]; T.append(t if sg > 0 else t[:, ::-1])
        P = np.concatenate(P); N = np.concatenate(N); T = np.concatenate(T)
    m = M(P, T, N); m.tr(0, h / 2, 0); return m.boxuv(1., (1 if giro is None and h > max(w, d) else 0) if giro is None else giro)
def sfera(r=1, seg=16, ry=None, rz=None, an=None, meta=None):
    """ellissoide; meta=y minima (0..1) per cupole"""
    k = max(6, an or seg // 2 + 1); v = np.linspace(0, 1, k); y = np.cos(v * math.pi) if meta is None else np.cos(v * math.acos(meta)); R = np.sqrt(np.maximum(1 - y * y, 0)); a = np.linspace(0, 2 * math.pi, seg + 1); X = np.outer(R, np.sin(a)); Z = np.outer(R, np.cos(a)); Y = np.repeat(y[:, None], seg + 1, 1); n = np.stack([X, Y, Z], -1).reshape(-1, 3); g = np.arange(k * (seg + 1)).reshape(k, seg + 1); A, B, C, D = g[:-1, :-1].ravel(), g[1:, :-1].ravel(), g[1:, 1:].ravel(), g[:-1, 1:].ravel(); T = np.r_[np.c_[A, B, C], np.c_[A, C, D]]; p = n[T]; T = T[np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1) > 1e-9]
    q = np.array([r, r if ry is None else ry, r if rz is None else rz]); U = np.stack([np.outer(np.ones(k), a) * r, np.repeat((v * math.pi * r)[:, None], seg + 1, 1)], -1).reshape(-1, 2); return M(n * q, T, norm(n / q), U)
def tornio(prof, seg=16, liscio=40, arco=360, chiudi=False):
    """rotazione attorno a y di un profilo [(raggio, quota)] dal basso verso l'alto (lato esterno)"""
    P = np.asarray(prof, 'f8'); d = np.diff(P, axis=0); l = np.linalg.norm(d, axis=1); keep = np.r_[True, l > 1e-7]; P = P[keep]; d = np.diff(P, axis=0); sn = norm(np.c_[d[:, 1], -d[:, 0]]); rows = []; L = np.r_[0, np.cumsum(np.linalg.norm(d, axis=1))]
    for i in range(len(P)):
        a = sn[i - 1] if i else sn[0]; b = sn[i] if i < len(sn) else sn[-1]
        if i in (0, len(P) - 1) or a @ b >= math.cos(math.radians(liscio)): rows.append((P[i], norm(a + b), L[i], i))
        else: rows += [(P[i], a, L[i], i), (P[i], b, L[i], i)]
    ang = np.radians(np.linspace(0, arco, seg + 1)); S, C = np.sin(ang), np.cos(ang); pos = []; nor = []; uv = []; T = []; R = max(P[:, 0].max(), 1e-6)
    for (q, n, ll, i) in rows: pos.append(np.c_[q[0] * S, np.full(seg + 1, q[1]), q[0] * C]); nor.append(np.c_[n[0] * S, np.full(seg + 1, n[1]), n[0] * C]); uv.append(np.c_[ang * R, np.full(seg + 1, ll)])
    g = np.arange(len(rows) * (seg + 1)).reshape(len(rows), seg + 1)
    for k in range(len(rows) - 1):
        if rows[k][3] == rows[k + 1][3]: continue
        a, b, c, e = g[k, :-1], g[k, 1:], g[k + 1, 1:], g[k + 1, :-1]
        if rows[k][0][0] > 1e-6: T.append(np.c_[a, b, c])
        if rows[k + 1][0][0] > 1e-6: T.append(np.c_[a, c, e])
    return M(np.concatenate(pos), np.concatenate(T), np.concatenate(nor), np.concatenate(uv))
def raccorda(P, r, seg=3):
    """arrotonda gli angoli interni di una spezzata 2D; r può essere un numero o una lista"""
    P = [np.asarray(p, 'f8') for p in P]; o = [P[0]]; R = r if hasattr(r, '__len__') else [r] * len(P)
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1], P[i], P[i + 1]; u = a - b; v = c - b; lu, lv = np.linalg.norm(u), np.linalg.norm(v); k = min(R[i], lu * .49, lv * .49)
        if k < 1e-6: o.append(b); continue
        p0, p1 = b + u / lu * k, b + v / lv * k
        for t in np.linspace(0, 1, seg + 1): o.append((1 - t) ** 2 * p0 + 2 * t * (1 - t) * b + t * t * p1)
    return np.array(o + [P[-1]])
def curva(P, n=8, chiusa=False):
    """Catmull-Rom centripeta attraverso i punti"""
    P = np.asarray(P, 'f8'); m = len(P); o = []; K = m if chiusa else m - 1
    for i in range(K):
        g = (lambda k: P[k % m]) if chiusa else (lambda k: P[k] if 0 <= k < m else (2 * P[0] - P[1] if k < 0 else 2 * P[-1] - P[-2])); a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2); t0 = 0; t1 = t0 + max(np.linalg.norm(b - a), 1e-6) ** .5; t2 = t1 + max(np.linalg.norm(c - b), 1e-6) ** .5; t3 = t2 + max(np.linalg.norm(d - c), 1e-6) ** .5
        for t in np.linspace(t1, t2, n, endpoint=False): A = (t1 - t) / (t1 - t0) * a + (t - t0) / (t1 - t0) * b; B = (t2 - t) / (t2 - t1) * b + (t - t1) / (t2 - t1) * c; C = (t3 - t) / (t3 - t2) * c + (t - t2) / (t3 - t2) * d; D = (t2 - t) / (t2 - t0) * A + (t - t0) / (t2 - t0) * B; E = (t3 - t) / (t3 - t1) * B + (t - t1) / (t3 - t1) * C; o.append((t2 - t) / (t2 - t1) * D + (t - t1) / (t2 - t1) * E)
    if not chiusa: o.append(P[-1])
    return np.array(o)
def cornici(P, chiuso=False):
    """tangente e due assi trasversali senza torsione"""
    T = norm(np.roll(P, -1, 0) - np.roll(P, 1, 0)) if chiuso else norm(np.gradient(P, axis=0)); r = np.array([0, 1., 0]) if abs(T[0][1]) < .9 else np.array([1., 0, 0]); A = [norm(np.cross(r, T[0]))]
    for i in range(1, len(P)): a = A[-1] - T[i] * (A[-1] @ T[i]); A.append(norm(a))
    A = np.array(A)
    if chiuso:
        b = A[-1] - T[0] * (A[-1] @ T[0]); b = norm(b); w = math.atan2(np.cross(b, A[0]) @ T[0], b @ A[0]); k = np.linspace(0, w, len(P)); B = np.cross(T, A); A = A * np.cos(k)[:, None] + B * np.sin(k)[:, None]
    return T, A, np.cross(T, A)
def tubo(P, r=.05, seg=8, tappi=True, chiuso=False, schiaccia=1., punta=False):
    """tubo lungo un percorso; r numero o lista; schiaccia riduce il secondo asse"""
    P = np.asarray(P, 'f8'); k = len(P); R = np.full(k, r, 'f8') if np.ndim(r) == 0 else np.interp(np.linspace(0, 1, k), np.linspace(0, 1, len(r)), r); T, A, B = cornici(P, chiuso); a = np.linspace(0, 2 * math.pi, seg + 1); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; pos = []; nor = []; uv = []; dR = np.gradient(R) / np.maximum(np.gradient(L), 1e-6) if k > 1 else np.zeros(k)
    def anello(c, i, rr, nn, tt, l): d = np.outer(np.cos(a), A[i]) + np.outer(np.sin(a), B[i]) * schiaccia; m = norm(np.outer(np.cos(a), A[i]) + np.outer(np.sin(a), B[i]) / schiaccia); pos.append(c + d * rr); nor.append(norm(m * nn + T[i] * tt)); uv.append(np.c_[a * R.max(), np.full(seg + 1, l)])
    if tappi and not chiuso:
        for f in ((0., -1), (.38, -.92), (.72, -.69), (.93, -.36)): anello(P[0] + T[0] * R[0] * (f[1]) * .6, 0, R[0] * f[0], f[0], f[1], L[0])
    for i in range(k): anello(P[i], i, R[i], 1., -dR[i], L[i])
    if chiuso: pos.append(pos[0]); nor.append(nor[0]); uv.append(np.c_[a * R.max(), np.full(seg + 1, L[-1] + np.linalg.norm(P[0] - P[-1]))])
    if tappi and not chiuso and not punta:
        for f in ((.93, .36), (.72, .69), (.38, .92), (0., 1)): anello(P[-1] + T[-1] * R[-1] * f[1] * .6, k - 1, R[-1] * f[0], f[0], f[1], L[-1])
    n = len(pos); g = np.arange(n * (seg + 1)).reshape(n, seg + 1); a_, b_, c_, d_ = g[:-1, :-1].ravel(), g[:-1, 1:].ravel(), g[1:, 1:].ravel(), g[1:, :-1].ravel(); t = np.r_[np.c_[a_, b_, c_], np.c_[a_, c_, d_]]; p = np.concatenate(pos); q = p[t]; t = t[np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) > 1e-11]; return M(p, t, np.concatenate(nor), np.concatenate(uv))
def cubo(w, h, d):
    """dodici triangoli, base a y = 0: da lontano gli smussi non servono"""
    x, z = w / 2, d / 2; F = [((1, 0, 0), [(x, 0, z), (x, 0, -z), (x, h, -z), (x, h, z)]), ((-1, 0, 0), [(-x, 0, -z), (-x, 0, z), (-x, h, z), (-x, h, -z)]), ((0, 0, 1), [(-x, 0, z), (x, 0, z), (x, h, z), (-x, h, z)]), ((0, 0, -1), [(x, 0, -z), (-x, 0, -z), (-x, h, -z), (x, h, -z)]), ((0, 1, 0), [(-x, h, z), (x, h, z), (x, h, -z), (-x, h, -z)]), ((0, -1, 0), [(-x, 0, -z), (x, 0, -z), (x, 0, z), (-x, 0, z)])]
    return M([p for _, q in F for p in q], [t for i in range(6) for t in ((i * 4, i * 4 + 1, i * 4 + 2), (i * 4, i * 4 + 2, i * 4 + 3))], [n for n, _ in F for _ in range(4)])
def sfoltisci(P, tol, chiuso=False):
    """toglie da una linea spezzata i punti che non la cambiano (Douglas-Peucker)"""
    P = np.asarray(P, 'f8')
    if len(P) < 3: return P
    Q = np.r_[P, P[:1]] if chiuso else P; k = np.zeros(len(Q), bool); k[[0, -1]] = True; m = int(np.argmax(np.linalg.norm(Q - Q[0], axis=1))) if chiuso else 0; k[m] = True; L = [(0, m), (m, len(Q) - 1)]
    while L:
        a, b = L.pop()
        if b - a < 2: continue
        d = Q[b] - Q[a]; v = Q[a + 1:b] - Q[a]; t = np.clip(v @ d / max(d @ d, 1e-12), 0, 1); e = np.linalg.norm(v - t[:, None] * d, axis=1); i = int(np.argmax(e))
        if e[i] > tol: k[a + 1 + i] = True; L += [(a, a + 1 + i), (a + 1 + i, b)]
    return Q[k][:-1] if chiuso else Q[k]
def nastro_olo(P, r, chiuso=False, scala=1., tol=.35):
    """linea che lo shader allarga di traverso allo sguardo: per ogni punto due vertici uguali; normale = verso, uv.y = mezzo spessore × scala, luce 0/1 = lato. r numero o lista"""
    P = np.asarray(P, 'f8'); R = np.full(len(P), r, 'f8') if np.ndim(r) == 0 else np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(r)), r)
    if np.ndim(r) == 0: P = sfoltisci(P, tol * r, chiuso); R = R[:len(P)]
    n = len(P); d = norm(np.roll(P, -1, 0) - P); a, b = (np.roll(d, 1, 0), d) if chiuso else (np.r_[d[:1], d[:-1]], np.r_[d[:-1], d[-2:-1]]); T = norm(a + b + 1e-9); k = 1 / np.clip((T * b).sum(1), .66, 1); i = np.arange(n if chiuso else n - 1); j = (i + 1) % n
    m = M(np.repeat(P, 2, 0), np.r_[np.c_[2 * i, 2 * i + 1, 2 * j + 1], np.c_[2 * i, 2 * j + 1, 2 * j]], np.repeat(T, 2, 0), np.c_[np.zeros(2 * n), np.repeat(R * k * scala, 2)]); m.e[:, 2] = np.tile([0., 1.], n); return m
def _area(P): x, y = P[:, 0], P[:, 1]; return .5 * np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y)
def triangola(anelli):
    """poligono con buchi -> triangoli (antiorari)"""
    V = np.concatenate(anelli).astype('f8'); e = np.cumsum([len(a) for a in anelli]).astype('u4'); t = earcut.triangulate_float64(V, e).reshape(-1, 3).astype('i8'); p = V[t]; s = (p[:, 1, 0] - p[:, 0, 0]) * (p[:, 2, 1] - p[:, 0, 1]) - (p[:, 1, 1] - p[:, 0, 1]) * (p[:, 2, 0] - p[:, 0, 0]); t[s < 0] = t[s < 0][:, ::-1]; return V, t
def rientra(P, d):
    """sposta verso l'interno un anello antiorario"""
    a = norm(P - np.roll(P, 1, 0)); b = norm(np.roll(P, -1, 0) - P); na = np.c_[-a[:, 1], a[:, 0]]; nb = np.c_[-b[:, 1], b[:, 0]]; k = 1 + np.sum(na * nb, 1); return P + (na + nb) / np.maximum(k, .35)[:, None] * d
def lastra(poly, h, bev=.01, buchi=(), liscio=40, retro=True, seg=1):
    """sagoma piana (x,y) estrusa lungo z da 0 a h con bordo smussato; la faccia vista guarda +z"""
    A = [np.asarray(poly, 'f8')] + [np.asarray(b, 'f8') for b in buchi]; A[0] = A[0] if _area(A[0]) > 0 else A[0][::-1]; A[1:] = [a if _area(a) < 0 else a[::-1] for a in A[1:]]; L = []
    an = [(bev * (1 - math.sin(t)), h - bev * (1 - math.cos(t))) for t in np.linspace(math.pi / 2, 0, seg + 1)][::-1] if bev > 0 else [(0, h)]   # (rientro, quota)
    top = [rientra(a, bev) for a in A] if bev > 0 else A; V, t = triangola(top); L.append(M(np.c_[V, np.full(len(V), h)], t, np.tile([0, 0, 1.], (len(V), 1))))
    if retro: V2, t2 = triangola(A); L.append(M(np.c_[V2, np.zeros(len(V2))], t2[:, ::-1], np.tile([0, 0, -1.], (len(V2), 1))))
    for a in A:
        e = norm(np.roll(a, -1, 0) - a); on = np.c_[e[:, 1], -e[:, 0]]; m = len(a); cs = math.cos(math.radians(liscio)); prev = np.roll(on, 1, 0); jn = np.sum(on * prev, 1) >= cs; nm = norm(on + prev); n0 = np.where(jn[:, None], nm, on); n1 = np.where(np.roll(jn, -1)[:, None], np.roll(nm, -1, 0), on); per = np.r_[0, np.cumsum(np.linalg.norm(np.roll(a, -1, 0) - a, axis=1))]
        rows = [(a, 0., 0.)] + ([(rientra(a, r), z, k / max(len(an) - 1, 1)) for k, (r, z) in enumerate(an[::-1])] if bev > 0 else [(a, h, 0.)])
        if bev > 0: rows = [(a, 0., 0.), (a, h - bev, 0.)] + [(rientra(a, bev * (1 - math.cos(q))), h - bev + bev * math.sin(q), math.sin(q)) for q in np.linspace(0, math.pi / 2, seg + 1)[1:]]
        for (pa, za, ka), (pb, zb, kb) in zip(rows[:-1], rows[1:]):
            q = np.arange(m); r = (q + 1) % m; P = np.concatenate([np.c_[pa[q], np.full(m, za)], np.c_[pa[r], np.full(m, za)], np.c_[pb[r], np.full(m, zb)], np.c_[pb[q], np.full(m, zb)]]); f = lambda n, k: norm(np.c_[n * math.sqrt(max(1 - k * k, 0)), np.full(m, k)]); Nn = np.concatenate([f(n0, ka), f(n1, ka), f(n1, kb), f(n0, kb)]); L.append(M(P, np.r_[np.c_[q, q + m, q + 2 * m], np.c_[q, q + 2 * m, q + 3 * m]], Nn))
    return unisci(L).boxuv(1.)
def griglia(f, nu, nv, chiusa_u=False, uv=None):
    """superficie parametrica f(u,v)->punti con u,v in 0..1"""
    U, V = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij'); P = f(U.ravel(), V.ravel()); h = 1e-4; du = f(U.ravel() + h, V.ravel()) - f(U.ravel() - h, V.ravel()); dv = f(U.ravel(), V.ravel() + h) - f(U.ravel(), V.ravel() - h); n = norm(np.cross(du, dv)); g = np.arange((nu + 1) * (nv + 1)).reshape(nu + 1, nv + 1); a, b, c, d = g[:-1, :-1].ravel(), g[1:, :-1].ravel(), g[1:, 1:].ravel(), g[:-1, 1:].ravel(); return M(P, np.r_[np.c_[a, b, c], np.c_[a, c, d]], n, np.c_[U.ravel(), V.ravel()] if uv is None else np.c_[U.ravel() * uv[0], V.ravel() * uv[1]])
def arco(r, a0, a1, n, c=(0, 0)): a = np.radians(np.linspace(a0, a1, n + 1)); return np.c_[c[0] + r * np.cos(a), c[1] + r * np.sin(a)]
def rett(w, h, r=0, seg=3, c=(0, 0)):
    x, y = w / 2, h / 2
    if r <= 0: return np.array([[-x, -y], [x, -y], [x, y], [-x, y]]) + c
    return np.concatenate([arco(r, -90, 0, seg, (x - r, -y + r)), arco(r, 0, 90, seg, (x - r, y - r)), arco(r, 90, 180, seg, (-x + r, y - r)), arco(r, 180, 270, seg, (-x + r, -y + r))]) + np.asarray(c)

# ---- forme scolpite (distanze con segno) ----------------------------------------------------------------------------------
def scolpisci(f, lo, hi, vx, ang=None):
    """isosuperficie f=0 (f<0 dentro) con normali dal gradiente"""
    from skimage.measure import marching_cubes
    lo = np.asarray(lo, 'f8'); hi = np.asarray(hi, 'f8'); n = np.ceil((hi - lo) / vx).astype(int) + 1; ax = [lo[i] + np.arange(n[i]) * vx for i in range(3)]; G = np.empty(n, 'f4'); Y, Z = np.meshgrid(ax[1], ax[2], indexing='ij')
    for k in range(0, n[0], 24): x = ax[0][k:k + 24]; P = np.empty((len(x),) + Y.shape + (3,)); P[..., 0] = x[:, None, None]; P[..., 1] = Y; P[..., 2] = Z; G[k:k + 24] = f(P.reshape(-1, 3)).reshape(P.shape[:-1])
    v, t, _, _ = marching_cubes(G, 0., allow_degenerate=False); p = v * vx + lo; return M(p, t[:, ::-1], gradn(f, p, vx * .5)).orienta()
def gradn(f, p, h): return norm(np.stack([f(p + np.eye(3)[i] * h) - f(p - np.eye(3)[i] * h) for i in range(3)], 1))
def _ori(s):
    q = s.p[s.t]; f = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); k = np.sum(f * s.n[s.t].mean(1), 1).sum()
    if k < 0: s.t = s.t[:, ::-1]
    return s
M.orienta = _ori
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def dell(p, c, r):
    """ellissoide (distanza approssimata)"""
    q = p - np.asarray(c, 'f8'); r = np.asarray(r, 'f8'); a = np.linalg.norm(q / r, axis=1); b = np.linalg.norm(q / (r * r), axis=1); return np.where(b > 1e-9, a * (a - 1) / np.maximum(b, 1e-9), -r.min())
def dcap(p, a, b, r0, r1=None):
    """capsula fra a e b con raggio variabile"""
    a = np.asarray(a, 'f8'); b = np.asarray(b, 'f8'); r1 = r0 if r1 is None else r1; d = b - a; t = np.clip((p - a) @ d / (d @ d), 0, 1); return np.linalg.norm(p - a - t[:, None] * d, axis=1) - (r0 + (r1 - r0) * t)
def dbox(p, c, h, r=0): q = np.abs(p - np.asarray(c, 'f8')) - (np.asarray(h, 'f8') - r); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r

# ---- colori con bordo netto: la mesh viene tagliata lungo f=0 -----------------------------------------------------------------
def taglia(m, f, it=4):
    """taglia i triangoli lungo f(p)=0; restituisce la mesh e quali triangoli stanno dove f<0"""
    v = np.asarray(f(m.p), 'f8'); v = np.where(np.abs(v) < 1e-7, 1e-7, v); T = m.t; neg = v < 0; k = neg[T].sum(1); mix = (k == 1) | (k == 2)
    if not mix.any(): o = m.copia(); return o, k == 3
    t = T[mix]; solo = np.where((k[mix] == 1)[:, None], neg[t], ~neg[t]); r = np.argmax(solo, 1); i = np.arange(len(t)); a, b, c = t[i, r], t[i, (r + 1) % 3], t[i, (r + 2) % 3]
    E = np.sort(np.concatenate([np.c_[a, b], np.c_[a, c]]), 1); ue, inv = np.unique(E, axis=0, return_inverse=True); inv = inv.reshape(-1); A, B = ue[:, 0], ue[:, 1]; lo = np.zeros(len(ue)); hi = np.ones(len(ue)); fa, fb = v[A].copy(), v[B].copy(); s = fa / (fa - fb)
    for _ in range(it): P = m.p[A] + (m.p[B] - m.p[A]) * s[:, None]; fs = np.asarray(f(P), 'f8'); g = np.sign(fs) == np.sign(fa); lo = np.where(g, s, lo); fa = np.where(g, fs, fa); hi = np.where(g, hi, s); fb = np.where(g, fb, fs); d = fa - fb; s = np.clip(np.where(np.abs(d) > 1e-12, lo + (hi - lo) * fa / np.where(np.abs(d) > 1e-12, d, 1), (lo + hi) / 2), lo, hi)
    n0 = len(m.p); L = lambda x: x[A] + (x[B] - x[A]) * (s[:, None] if x.ndim > 1 else s); o = m.copia()
    for q in ('p', 'c', 'u', 'a'): setattr(o, q, np.concatenate([getattr(m, q), L(getattr(m, q))]))
    o.n = np.concatenate([m.n, norm(L(m.n))]); e = L(m.e); e[:, 0] = m.e[A, 0]; o.e = np.concatenate([m.e, e]); o.s = np.concatenate([m.s, m.s[A]])
    if m.j is not None: q = s < .5; o.j = np.concatenate([m.j, np.where(q[:, None], m.j[A], m.j[B])]); o.w = np.concatenate([m.w, np.where(q[:, None], m.w[A], m.w[B])])
    ab, ac = n0 + inv[:len(t)], n0 + inv[len(t):]; o.t = np.concatenate([T[~mix], np.c_[a, ab, ac], np.c_[ab, b, c], np.c_[ab, c, ac]]); u = k[mix] == 1; side = np.concatenate([k[~mix] == 3, u, ~u, ~u]); return o, side
def pezzo(m, sel): o = m.copia(); o.t = m.t[sel]; return o.pulisci()
def dipingi(m, f, fai):
    """applica fai(mesh) alla sola zona f<0, con bordo netto"""
    o, q = taglia(m, f)
    if not q.any(): return o
    a = pezzo(o, q); fai(a); return a if q.all() else unisci([pezzo(o, ~q), a])
def tieni(m, f): o, q = taglia(m, f); return pezzo(o, q)

# ---- occlusione -----------------------------------------------------------------------------------------------------------
def fib(n): i = np.arange(n) + .5; ph = np.arccos(np.sqrt(1 - i / n)); th = np.pi * (1 + 5 ** .5) * i; return np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1)
def assi(N): s = np.where(N[:, 2] >= 0, 1., -1.); a = -1 / (s + N[:, 2]); b = N[:, 0] * N[:, 1] * a; return np.stack([1 + s * N[:, 0] ** 2 * a, s * b, -s * N[:, 0]], 1), np.stack([b, s + N[:, 1] ** 2 * a, -N[:, 1]], 1)
class Raggi:
    def __init__(s, V, T): s.sc = rts.EmbreeScene(); s.m = TriangleMesh(s.sc, np.asarray(V, 'f4'), np.asarray(T, 'i4'))
    def occl(s, O, D, dist): r = s.sc.run(np.asarray(O, 'f4'), np.asarray(D, 'f4'), dists=np.full(len(O), dist, 'f4'), query='OCCLUDED'); return r >= 0 if r.dtype.kind == 'i' else r
SUOLO = (np.array([[-60, 0, -60], [60, 0, -60], [60, 0, 60], [-60, 0, 60.]]), np.array([[0, 2, 1], [0, 3, 2]]))
def cielo_ao(R, P, N, n, dist, su=.012, seme=3):
    X, Y = assi(N); h = fib(n); O = P + N * su; rot = np.random.default_rng(seme).random(len(P)) * 2 * np.pi; cr, sr = np.cos(rot), np.sin(rot); hit = np.zeros(len(P))
    for j in range(n): x = h[j, 0] * cr - h[j, 1] * sr; y = h[j, 0] * sr + h[j, 1] * cr; hit += R.occl(O, X * x[:, None] + Y * y[:, None] + N * h[j, 2], dist)
    return 1 - hit / n
def ao(m, dist=3., n=48, suolo=True, passo=.02, mxs=6, su=.012, extra=None, forza=1., liscio=0):
    """occlusione: campioni sulle facce riportati ai vertici (i punti sepolti non contano)"""
    V = [m.p]; T = [m.t]; k = len(m.p)
    if suolo: V.append(SUOLO[0]); T.append(SUOLO[1] + k); k += 4
    if extra is not None: V.append(extra[0]); T.append(np.asarray(extra[1]) + k)
    R = Raggi(np.concatenate(V), np.concatenate(T)); q = m.p[m.t]; ar = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) / 2; c = np.clip(np.ceil(ar / passo), 1, mxs).astype(int); rng = np.random.default_rng(5); ti = np.repeat(np.arange(len(m.t)), c); u = rng.random((len(ti), 2)); f = u.sum(1) > 1; u[f] = 1 - u[f]; B = np.c_[1 - u.sum(1), u]; w = ar[ti] / c[ti] + 1e-12
    P = (q[ti] * B[:, :, None]).sum(1); N = norm((m.n[m.t[ti]] * B[:, :, None]).sum(1)); a = cielo_ao(R, P, N, n, dist, su); buio = a < .015; w = np.where(buio, w * 1e-5, w); num = np.zeros(len(m.p)); den = np.zeros(len(m.p))
    for i in range(3): ww = w * (B[:, i] ** 1.5 + 1e-6); np.add.at(num, m.t[ti, i], ww * a); np.add.at(den, m.t[ti, i], ww)
    r = np.where(den > 0, num / np.maximum(den, 1e-30), .7); key = np.c_[np.round(m.p * 500).astype('i8'), np.round(m.n * 3).astype('i8')]; _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1); dw = np.maximum(den, 1e-30); r = (np.bincount(inv, r * dw) / np.bincount(inv, dw))[inv]
    if liscio: # media con i vicini: toglie il rumore dai triangoli sottili
        E = np.unique(np.sort(np.concatenate([m.t[:, [0, 1]], m.t[:, [1, 2]], m.t[:, [2, 0]]]), 1), axis=0); A, B2 = inv[E[:, 0]], inv[E[:, 1]]; nn = int(inv.max()) + 1; v = np.zeros(nn); v[inv] = r; g = np.bincount(A, minlength=nn) + np.bincount(B2, minlength=nn)
        for _ in range(liscio): v = np.where(g > 0, .4 * v + .6 * (np.bincount(A, v[B2], nn) + np.bincount(B2, v[A], nn)) / np.maximum(g, 1), v)
        r = v[inv]
    m.a = np.clip(1 - (1 - r) * forza, 0, 1); return m

# ---- esportazione ---------------------------------------------------------------------------------------------------------
class Pacco:
    """raccoglie mesh (con livelli di dettaglio) e le scrive compresse in un solo file"""
    def __init__(s): s.j = {}; s.b = []; s.o = 0
    def _met(s, a): b = np.ascontiguousarray(a).tobytes(); b += b'\0' * (-len(b) % 4); o = s.o; s.b.append(b); s.o += len(b); return o
    def mesh(s, nome, *lod, reticolo=None, **extra):
        lod = [m.copia().pulisci() for m in lod]; P = np.concatenate([m.p for m in lod]); lo, hi = P.min(0), P.max(0); c = (lo + hi) / 2; q = float((hi - lo).max() / 2) / 32767 + 1e-9; c, q = (np.array(reticolo[0], 'f8'), reticolo[1]) if reticolo else (c, q); L = []
        for m in lod:
            n = len(m.p); a = dict(n=n, k=m.t.size); a['p'] = s._met(np.c_[np.round((m.p - c) / q), np.zeros(n)].astype('i2')); a['m'] = s._met(np.c_[np.round(np.clip(m.n, -1, 1) * 127), np.zeros(n)].astype('i1')); a['c'] = s._met(np.round(np.clip(np.c_[m.c, m.a], 0, 1) * 255).astype('u1')); e = m.e.copy(); e[:, 1:] = np.clip(e[:, 1:], 0, 1) * 255; a['e'] = s._met(np.round(e).astype('u1')); u = m.u if reticolo else m.u - np.floor(np.median(m.u, 0)); a['u'] = s._met(np.clip(np.round(u * 1024), -32767, 32767).astype('i2'))
            if m.s.any(): a['s'] = s._met(m.s)
            if m.j is not None: a['j'] = s._met(m.j.astype('u1')); w = np.round(m.w / m.w.sum(1, keepdims=True) * 255); w[:, 0] += 255 - w.sum(1); a['w'] = s._met(w.astype('u1'))
            a['i'] = s._met(m.t.ravel().astype('u2' if n < 65536 else 'u4')); L.append(a)
        s.j[nome] = dict(o=[round(float(x), 5) for x in c], q=q, r=round(float(np.linalg.norm(P - c, axis=1).max()), 4), h=[round(float(x), 4) for x in np.r_[lo, hi]], l=L, **extra); return s
    def dati(s, nome, a, **extra): s.j[nome] = dict(t=a.dtype.str[1:], d=list(a.shape), b=s._met(a), **extra); return s
    def scrivi(s, f):
        import pacco; b = b''.join(s.b); z = pacco.scrivi(f, s.j, b); return dict(file=f.split('/')[-1], mesh=sum('l' in v for v in s.j.values()), tri=sum(v['l'][0]['k'] // 3 for v in s.j.values() if 'l' in v), MB=round(len(b) / 1e6, 2), zip=round(z / 1e6, 2))
