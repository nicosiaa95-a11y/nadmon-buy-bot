# Dipinge le texture dei materiali: 17 strati (i primi 16 ripetibili, l'ultimo è una foglia sola), tutti originali e fatti a codice.
# Sono quasi neutri (medio 0.5 = colore del vertice invariato) così lo stesso legno o la stessa roccia prende ogni tinta.
# Canale alfa = altezza, usata per il rilievo e il lucido.
import numpy as np, math, sys, os
from numba import njit
from scipy import ndimage as nd
from PIL import Image
S = 512
rng = np.random.default_rng(7)
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def rum(k, seme, n=S, st=(1, 1)):
    """rumore liscio ripetibile con k celle per lato"""
    r = np.random.default_rng(seme); kx, ky = int(k * st[0]), int(k * st[1]); g = r.random((ky, kx)); y = np.arange(n) / n * ky; x = np.arange(n) / n * kx; yi = y.astype(int); xi = x.astype(int); fy = y - yi; fx = x - xi; fy = fy ** 3 * (fy * (fy * 6 - 15) + 10); fx = fx ** 3 * (fx * (fx * 6 - 15) + 10); a = g[yi % ky][:, xi % kx]; b = g[yi % ky][:, (xi + 1) % kx]; c = g[(yi + 1) % ky][:, xi % kx]; d = g[(yi + 1) % ky][:, (xi + 1) % kx]; return (a * (1 - fx) + b * fx) * (1 - fy[:, None]) + (c * (1 - fx) + d * fx) * fy[:, None]
def fbm(k, seme, o=5, st=(1, 1), n=S):
    s = np.zeros((n, n)); w = 0; a = 1.
    for i in range(o): s += a * rum(k * 2 ** i, seme + i * 13, n, st); w += a; a *= .55
    return s / w
def blur(a, s): return nd.gaussian_filter(a, s if a.ndim == 2 else (s, s, 0), mode='wrap')
def std(a): return (a - a.mean()) / (a.std() + 1e-9)
def luci(h, forza=1.): return (np.roll(h, -2, 0) - np.roll(h, 2, 0)) * forza + (np.roll(h, -2, 1) - np.roll(h, 2, 1)) * forza * .5   # luce dall'alto a sinistra
@njit(cache=True)
def voronoi(P, n, px, py):
    """distanza dal bordo di cella più vicino e indice, ripetibile"""
    F = np.empty((n, n)); I = np.empty((n, n), np.int64); m = len(P)
    for j in range(n):
        for i in range(n):
            x = (i + .5) / n; y = (j + .5) / n; b1 = 1e9; k1 = -1; bx = by = 0.
            for k in range(m):
                dx = P[k, 0] - x; dy = P[k, 1] - y; dx -= round(dx); dy -= round(dy); d = dx * dx + dy * dy
                if d < b1: b1 = d; k1 = k; bx = dx; by = dy
            e = 1e9
            for k in range(m):
                if k == k1: continue
                dx = P[k, 0] - x; dy = P[k, 1] - y; dx -= round(dx); dy -= round(dy); vx = dx - bx; vy = dy - by; l = math.sqrt(vx * vx + vy * vy)
                if l < 1e-9: continue
                e = min(e, ((dx + bx) * vx + (dy + by) * vy) * .5 / l)
            F[j, i] = e; I[j, i] = k1
    return F, I
def rilassa(m, it, seme, asp=1.):
    r = np.random.default_rng(seme); P = r.random((m, 2)); g = (np.stack(np.meshgrid(np.arange(96), np.arange(96)), -1).reshape(-1, 2) + .5) / 96
    for _ in range(it):
        d = g[:, None] - P[None]; d -= np.round(d); q = (d ** 2 * [1, asp]).sum(-1).argmin(1)
        for k in range(m):
            s = q == k
            if s.any(): P[k] = (P[k] + d[s, k].mean(0)) % 1
    return P
@njit(cache=True)
def pennella(A, X, Y, ang, L, W, V, al):
    """pennellate sfumate ripetibili: accumula V con opacità al"""
    n = A.shape[0]
    for k in range(len(X)):
        c = math.cos(ang[k]); s = math.sin(ang[k]); R = int(L[k] + W[k]) + 2
        for j in range(-R, R + 1):
            for i in range(-R, R + 1):
                u = i * c + j * s; v = -i * s + j * c; t = u / L[k]
                if abs(t) > 1: continue
                w = W[k] * (1 - (t * .5 + .5) ** 1.6)   # larga alla base, a punta in cima
                if w <= .05: continue
                q = 1 - abs(v) / w
                if q <= 0: continue
                a = min(q * 2.2, 1.) * al[k]; y = (int(Y[k]) + j) % n; x = (int(X[k]) + i) % n; A[y, x] = A[y, x] * (1 - a) + V[k] * a
    return A
def tinta(l, cal=0., sat=0.):
    """luminosità attorno a .5 con una punta di caldo/freddo"""
    l = np.asarray(l); return np.stack([l * (1 + cal * .5), l, l * (1 - cal)], -1)
def erba():
    # tappeto di fili corti e morbidi: base sfumata + migliaia di fili
    b = .5 + .055 * std(fbm(5, 3, 4)) + .02 * std(fbm(24, 9, 3)); A = b.copy(); r = np.random.default_rng(11); n = 15000
    for giro, (m, l, w, amp) in enumerate(((n, 9, 2.6, .085), (n, 7, 2.0, .10), (int(n * .55), 6, 1.6, .15))): A = pennella(A, r.integers(0, S, m).astype('f8'), r.integers(0, S, m).astype('f8'), -math.pi / 2 + r.normal(0, .55, m), l * (.7 + .6 * r.random(m)), w * (.7 + .6 * r.random(m)), .5 + r.normal(0, amp, m) + .02 * giro, np.full(m, .55))
    A = A * .8 + .2 * blur(A, 1.2); w = std(fbm(4, 31, 3)); c = tinta(A, 0); c[..., 0] *= 1 + .022 * w; c[..., 2] *= 1 - .022 * w
    # motivo: scintille a quattro punte e virgole di luna, sparse (distanza con segno in alfa)
    P = rilassa(13, 30, 5); q = np.full((S, S), 9.); Y, X = np.mgrid[0:S, 0:S] / S; r = np.random.default_rng(4)
    for k, p in enumerate(P):
        x = X - p[0]; y = Y - p[1]; x -= np.round(x); y -= np.round(y); a = r.random() * 6.28; u = x * math.cos(a) - y * math.sin(a); v = x * math.sin(a) + y * math.cos(a); z = .030 + .014 * r.random()
        if k % 3: d = (np.abs(u) ** .62 + np.abs(v) ** .62) ** (1 / .62) - z * 1.15
        else: d = np.maximum(np.hypot(u, v) - z * .85, z * .72 - np.hypot(u - z * .42, v))
        q = np.minimum(q, d)
    return c, np.clip(.5 - q * 14, 0, 1)
def lastre(m=17, seme=2, gap=.0075, var=.10, tondo=.034, cal=.10):
    """pavimentazione a lastre tonde: ogni pietra ha il suo tono, bordo arrotondato, fuga chiara"""
    P = rilassa(m, 14, seme); d, i = voronoi(P, S, 0, 0); wob = .006 * std(fbm(9, seme + 5, 3)); d = d + wob * .55; r = np.random.default_rng(seme + 1); t = r.normal(0, 1, m); h = 1 - np.clip(1 - (d - gap) / tondo, 0, 1) ** 2; dentro = sm(gap - .003, gap + .003, d); g = .5 + var * .5 * np.clip(t[i], -1.6, 1.6) + .013 * std(fbm(7, seme + 9, 4)) + .010 * std(fbm(40, seme + 17, 3)); L = luci(blur(h, 2.2), .9); a = g + np.clip(L, -.085, .085); a = a * dentro + (1 - dentro) * .585; ww = np.clip(r.normal(0, 1, m), -1.5, 1.5)[i] * dentro; c = tinta(a); c[..., 0] *= 1 + cal * .35 * ww; c[..., 1] *= 1 - cal * .12 * ww; c[..., 2] *= 1 - cal * .5 * ww; return c, np.clip(h * dentro, 0, 1)
def terra(gr=1.):
    a = .5 + .017 * std(fbm(4, 21, 4)) + .011 * std(fbm(60, 22, 2)); r = np.random.default_rng(3); m = 260; A = a.copy()
    for k in range(m):
        x, y, z, v = r.integers(0, S), r.integers(0, S), 1.5 + 3.8 * r.random() ** 2, r.normal(0, .045); j, i = np.mgrid[-8:9, -8:9]; q = np.clip(1.3 - np.hypot(i, j * 1.25) / z, 0, 1); f = np.minimum(q * 2, 1) * .8; yy, xx = (y + j) % S, (x + i) % S; A[yy, xx] = A[yy, xx] * (1 - f) + f * (.5 + v - j / z * .045)
    return tinta(A, .04), np.clip(.5 + (A - .5) * 2, 0, 1)
def roccia():
    # pietra morbida: grandi scaglie appena accennate, ognuna con la sua sfumatura; niente righe
    P = rilassa(22, 5, 6); r = np.random.default_rng(8); Y, X = np.mgrid[0:S, 0:S] / S; wx = .028 * std(fbm(5, 141, 3)); wy = .028 * std(fbm(5, 142, 3)); b = np.full((S, S), 9.); g = np.zeros((S, S))
    for p in P:
        x = X + wx - p[0]; y = Y + wy - p[1]; x -= np.round(x); y -= np.round(y); d = np.hypot(x * 1.25, y * .85); a = r.random() * 6.28; t = r.normal(0, .042) + (x * math.cos(a) + y * math.sin(a)) * .42; m = d < b; g = np.where(m, t, g); b = np.minimum(b, d)
    A = .5 + blur(g, 3.2) + .020 * std(fbm(4, 41, 4)) + .012 * std(fbm(22, 43, 3)); c = tinta(A); w = std(fbm(3, 53, 2)); c[..., 0] *= 1 + .018 * w; c[..., 2] *= 1 - .012 * w; return c, np.clip(.6 + (A - .5) * 1.8, 0, 1)
def legno():
    Y, X = np.mgrid[0:S, 0:S] / S; w = .007 * std(fbm(2, 61, 2, (1, 2))); r = (Y * 7 + w * 9 + .25 * np.sin(X * 2 * math.pi) * .3); g = .5 + .055 * np.sin(r * 2 * math.pi) + .03 * np.sin(r * 4.0 * math.pi + 1.3) + .05 * std(fbm(3, 63, 4, (1, 14))) + .02 * std(fbm(6, 65, 3, (1, 26))); c = tinta(blur(g, .5), .05); return c, np.clip(.5 + (g - .5) * 2, 0, 1)
def corteccia():
    Y, X = np.mgrid[0:S, 0:S] / S; f = fbm(5, 71, 4, (3, 1)); cr = sm(.09, 0, np.abs(f - .5)); a = .51 + .048 * std(fbm(6, 73, 3, (3, 1))) - .10 * blur(cr, 4.) + .05 * np.roll(blur(cr, 4.), 6, 1); return tinta(blur(a, .6), .04), np.clip(.6 + (a - .5) * 2, 0, 1)
def intonaco(): a = .5 + .006 * std(fbm(3, 81, 3)) + .007 * std(fbm(40, 82, 2)); return tinta(a), np.clip(a, 0, 1)
def stoffa():
    Y, X = np.mgrid[0:S, 0:S] / S; k = 40; a = .5 + .045 * np.sin(X * k * 2 * math.pi) * np.sin(Y * k * 2 * math.pi) + .022 * std(fbm(9, 83, 4)) + .018 * std(fbm(90, 84, 1)); return tinta(a), np.clip(a, 0, 1)
def foglia():
    a = .5 + .03 * std(fbm(6, 85, 4)); return tinta(a), np.clip(a, 0, 1)
def metallo(): a = .5 + .018 * std(fbm(3, 86, 4, (1, 10))) + .012 * std(fbm(40, 87, 2)); return tinta(a), np.clip(a, 0, 1)
def tegole(): a = .5 + .016 * std(fbm(3, 88, 3, (3, 1))) + .009 * std(fbm(30, 89, 2)); return tinta(a, .01), np.clip(a, 0, 1)
def sabbia():
    Y, X = np.mgrid[0:S, 0:S] / S; a = .5 + .011 * std(fbm(4, 90, 3)) + .013 * std(blur(rum(200, 91), .6)) + .009 * np.sin((Y * 11 + .35 * fbm(3, 92, 3) * 4) * 2 * math.pi); r = np.random.default_rng(6); m = 110; s = np.zeros((S, S)); s[r.integers(0, S, m), r.integers(0, S, m)] = 1; a = a + .42 * blur(s, .8); return tinta(a, .03), np.clip(a, 0, 1)
def pelo():
    r = np.random.default_rng(12); m = 15000; A = pennella(.5 + .02 * std(fbm(5, 93, 3)), r.integers(0, S, m).astype('f8'), r.integers(0, S, m).astype('f8'), math.pi / 2 + r.normal(0, .35, m), 7 + 6 * r.random(m), 1.2 + 1.2 * r.random(m), .5 + r.normal(0, .05, m), np.full(m, .5)); return tinta(A), np.clip(A, 0, 1)
def fronda():
    """fioritura fitta: corolle a cinque petali una sull'altra, bordi chiari e vuoti scuri"""
    m = 230; P = rilassa(m, 4, 33); r = np.random.default_rng(33); A = .27 + .02 * std(fbm(9, 96, 3)); H = np.zeros((S, S))
    for k in r.permutation(m):
        R = .047 * (.78 + .50 * r.random()) * S; n = int(R * 1.5); cx, cy = P[k] * S; ix, iy = int(cx), int(cy); g = np.arange(-n, n + 1); xx = (ix + g) % S; yy = (iy + g) % S; dx = (ix + g + .5 - cx)[None]; dy = (iy + g + .5 - cy)[:, None]; rr = np.hypot(dx, dy) / R; th = np.arctan2(dy, dx) + r.random() * 6.28; q = np.abs(np.cos(2.5 * th)); bo = .46 + .54 * q ** .6; d = rr / bo; q0 = A[np.ix_(yy, xx)]
        q0 = q0 * (1 - .34 * sm(1.42, .92, d)); v = .36 + .36 * np.clip(rr, 0, 1) ** .8 + .07 * (q - .5) - .05 * np.cos(5 * th) * rr; v = v + .30 * np.exp(-(rr / .15) ** 2) - .10 * np.exp(-((rr - .27) / .09) ** 2) + r.normal(0, .035); c = sm(1.04, .94, d); A[np.ix_(yy, xx)] = q0 * (1 - c) + v * c; H[np.ix_(yy, xx)] = H[np.ix_(yy, xx)] * (1 - c) + (.45 + .5 * rr) * c
    a = .5 + (A - A.mean()) * 1.05; return tinta(blur(a, .5), .05), np.clip(H, 0, 1)
def carta(): a = .5 + .012 * std(fbm(6, 94, 4)); return tinta(a), np.clip(a, 0, 1)
def lana():
    Y, X = np.mgrid[0:S, 0:S] / S; k = 22; u = (X * k) % 1; v = (Y * k * 1.3 + np.abs(u - .5) * 1.1) % 1; h = np.sin(np.clip(v, 0, 1) * math.pi) ** .6 * np.sin(u * math.pi * 2) ** 2; a = .44 + .14 * h + .015 * std(rum(200, 95)); return tinta(a), h
LISTA = [('pieno', lambda: (tinta(.5 + .006 * std(rum(120, 1))), np.full((S, S), .5))), ('erba', erba), ('lastre', lastre), ('terra', terra), ('roccia', roccia), ('legno', legno), ('corteccia', corteccia), ('intonaco', intonaco), ('stoffa', stoffa), ('foglia', foglia), ('metallo', metallo), ('tegole', tegole), ('sabbia', sabbia), ('pelo', pelo), ('carta', carta), ('lana', lana), ('fronda', fronda)]
def rumore_acqua(n=256):
    """increspature: due pendenze (r,g) e altezza (b), schiuma cellulare (a)"""
    h = np.zeros((n, n)); r = np.random.default_rng(21); Y, X = np.mgrid[0:n, 0:n] / n
    for _ in range(46): k = r.integers(1, 9, 2) * r.choice([-1, 1], 2); w = 1 / np.hypot(*k) ** 1.15; h += w * np.sin(2 * math.pi * (k[0] * X + k[1] * Y) + r.random() * 6.28)
    h = std(h); h = np.exp(h * .45); h = std(h); gx = np.roll(h, -1, 1) - np.roll(h, 1, 1); gy = np.roll(h, -1, 0) - np.roll(h, 1, 0); P = rilassa(34, 6, 9); d, _ = voronoi(P, n, 0, 0); f = np.clip(1 - d / .036, 0, 1); return np.stack([.5 + gx * 1.6, .5 + gy * 1.6, .5 + h * .16, blur(f, .7)], -1)
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); L = []
    for n, f in LISTA: c, h = f(); c = c * (.5 / c.reshape(-1, 3).mean(0)); L.append(np.dstack([np.clip(c, 0, 1), np.clip(h, 0, 1)]))
    A = np.concatenate(L); im = (A * 255 + .5).astype('u1')
    # due immagini: colore (senza perdita visibile) e altezza in scala di grigi, una colonna di quadrati
    Image.fromarray(im[..., :3]).save(out + '/materiali.webp', quality=88, method=6); Image.fromarray(im[..., 3]).save(out + '/altezze.webp', quality=80, method=6); w = (np.clip(rumore_acqua(), 0, 1) * 255 + .5).astype('u1'); Image.fromarray(w).save(out + '/acqua.webp', lossless=True, exact=True); print({f: os.path.getsize(out + '/' + f) for f in os.listdir(out) if f.endswith('.webp')})
    if len(sys.argv) > 2:
        t = np.concatenate([np.concatenate([im[k * S:(k + 1) * S, :, :3] for k in range(j, j + 4)], 1) for j in range(0, 16, 4)]); Image.fromarray(t).resize((1536, 1536), 3).save(sys.argv[2])
