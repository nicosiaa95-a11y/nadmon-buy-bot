# Il formato dei pacchi: JSON + dati, ogni colonna di numeri scritta come differenze e per piani di byte (si comprime molto meglio),
# poi gzip e base64: un file di testo passa ovunque, anche dove i binari non sono serviti.
import base64, gzip, json, struct
import numpy as np
T = dict(p=('i2', 4), m=('i1', 4), c=('u1', 4), e=('u1', 4), u=('i2', 2), s=('u1', 1), j=('u1', 4), w=('u1', 4))
def zone(J):
    """tutte le colonne del corpo: (posizione, tipo, componenti, righe)"""
    Z = {}
    for d in J.values():
        for a in d.get('l', []):
            for k, (t, s) in T.items():
                if k in a: Z[a[k]] = (t, s, a['n'])
            Z[a['i']] = ('u2' if a['n'] < 65536 else 'u4', 1, a['k'])
        if 't' in d: n = int(np.prod(d['d'])); s = d['d'][-1] if len(d['d']) > 1 and d['d'][-1] <= 16 else 1; Z[d['b']] = (d['t'], s, n // s)
    return sorted((o, *z) for o, z in Z.items())
def filtra(b, Z):
    out = bytearray(b)
    for o, t, s, n in Z:
        w = int(t[1]); x = np.frombuffer(b, 'u%d' % w, n * s, o).reshape(n, s).astype('i8').T
        if t[0] != 'f': d = np.diff(x, axis=1, prepend=0); B = 1 << 8 * w; d = (d + B // 2) % B - B // 2; x = np.where(d < 0, -2 * d - 1, 2 * d)
        out[o:o + n * s * w] = np.stack([(x >> 8 * q) & 255 for q in range(w)], 1).astype('u1').tobytes()
    return bytes(out)
def scrivi(f, J, b):
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); z = gzip.compress(b'NC03' + struct.pack('<I', len(j)) + j + filtra(b, zone(J)), 9, mtime=0); open(f, 'wb').write(base64.b64encode(z)); return len(z)
def _apri(f):
    b = open(f, 'rb').read(); b = base64.b64decode(b) if b[:4] == b'H4sI' else b; b = gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b; n = struct.unpack('<I', b[4:8])[0]; return b[:4], json.loads(b[8:8 + n]), b[8 + n:]
def leggi(f):
    """(J, corpo, 0): il corpo torna com'era prima del filtro"""
    v, J, b = _apri(f)
    if v == b'NC02': return J, b, 0
    out = bytearray(b)
    for o, t, s, n in zone(J):
        w = int(t[1]); x = np.frombuffer(b, 'u1', n * s * w, o).reshape(s, w, n).astype('i8'); x = sum(x[:, q] << 8 * q for q in range(w))
        if t[0] != 'f': d = np.where(x & 1, -(x + 1) // 2, x // 2); x = np.cumsum(d, 1) % (1 << 8 * w)
        out[o:o + n * s * w] = x.T.astype('u%d' % w).tobytes()
    return J, bytes(out), 0
if __name__ == '__main__': # converte i vecchi .bin
    import sys
    for f in sys.argv[1:]: J, b, _ = leggi(f); g = f.replace('.bin', '.txt'); z = scrivi(g, J, b); J2, b2, _ = leggi(g); print(g, z, 'uguale' if J == J2 and b == b2 else 'DIVERSO')
