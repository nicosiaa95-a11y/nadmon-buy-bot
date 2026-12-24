# Cornici, targhe, pergamena e velluto dell'interfaccia: disegni originali fatti a formule. Uso: python cornici.py ../assets/ui
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter
OUT = sys.argv[1] if len(sys.argv) > 1 else '../assets/ui'
R = lambda v: f'{v:.2f}'.rstrip('0').rstrip('.')
ORO = '<linearGradient id="o" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0c6"/><stop offset=".28" stop-color="#d9b066"/><stop offset=".52" stop-color="#8d6530"/><stop offset=".74" stop-color="#e9c983"/><stop offset="1" stop-color="#a77a3a"/></linearGradient>'
def svg(nome, w, h, corpo, defs=''):
    open(f'{OUT}/{nome}.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}"><defs>{ORO}{defs}</defs>{corpo}</svg>')
# ---- cornice dei pannelli: doppio filo, angoli con ventaglio e ricciolo -------------------------------------------
def angolo():
    s = ''
    s += '<path d="M6 100V34M34 6H100" stroke="url(#o)" stroke-width="3.4" fill="none"/>'                                     # filo esterno
    s += '<path d="M15 100V44C15 38 19 34 25 34S35 30 35 25 38 15 44 15H100" stroke="url(#o)" stroke-width="1.5" fill="none"/>'  # filo interno con la rientranza
    s += '<path d="M6 34C6 18 18 6 34 6" stroke="url(#o)" stroke-width="3.4" fill="none"/>'
    raggi = ''.join(f'<path d="M{R(9.5 + 6 * math.cos(a))} {R(9.5 + 6 * math.sin(a))}L{R(9.5 + 17.5 * math.cos(a))} {R(9.5 + 17.5 * math.sin(a))}" stroke="url(#o)" stroke-width="1.7" stroke-linecap="round"/>' for a in [math.radians(x) for x in (12, 28.5, 45, 61.5, 78)])
    s += raggi + '<circle cx="9.5" cy="9.5" r="4.2" fill="url(#o)"/>'
    s += '<path d="M48 22c6-4 13-3 15 2s-3 9-7 7-3-7 1-7M22 48c-4 6-3 13 2 15s9-3 7-7-7-3-7 1" stroke="url(#o)" stroke-width="1.7" fill="none" stroke-linecap="round"/>'
    s += '<path d="M74 15l4-4 4 4-4 4zM15 74l-4 4 4 4 4-4z" fill="url(#o)"/>'
    return s
A = angolo(); N = 300
svg('cornice', N, N, f'<g id="a">{A}</g><use href="#a" transform="matrix(-1 0 0 1 {N} 0)"/><use href="#a" transform="matrix(1 0 0 -1 0 {N})"/><use href="#a" transform="matrix(-1 0 0 -1 {N} {N})"/><path d="M100 6H200M100 294H200M6 100V200M294 100V200" stroke="url(#o)" stroke-width="3.4"/><path d="M100 15H200M100 285H200M15 100V200M285 100V200" stroke="url(#o)" stroke-width="1.5"/>')
# ---- targhe con gli angoli rientranti: bottoni, etichette, cartellini ------------------------------------------------
def contorno(m, r, n=120):
    a, b = m, n - m
    return f'M{a + r} {a}H{b - r}A{r} {r} 0 0 0 {b} {a + r}V{b - r}A{r} {r} 0 0 0 {b - r} {b}H{a + r}A{r} {r} 0 0 0 {a} {b - r}V{a + r}A{r} {r} 0 0 0 {a + r} {a}Z'
def targa(nome, alto, basso, filo, dentro, spes=3.2):
    d = f'<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{alto}"/><stop offset="1" stop-color="{basso}"/></linearGradient>'
    svg(nome, 120, 120, f'<path d="{contorno(1, 16)}" fill="url(#f)"/><path d="{contorno(2.6, 16)}" fill="none" stroke="{filo}" stroke-width="{spes}"/><path d="{contorno(9.5, 17)}" fill="none" stroke="{dentro}" stroke-width="1.5" opacity=".75"/>', d)
targa('targa-viola', '#46327d', '#2c1f55', 'url(#o)', '#b98f4c')
targa('targa-notte', '#2b1e50', '#1b1238', 'url(#o)', '#8d6530')
targa('targa-oro', '#fbe9b8', '#d3a455', '#7d5727', '#8d6530', 2.6)
targa('targa-carta', '#f8eed9', '#ecdcbc', '#8d6530', '#c6a268', 2.6)
targa('targa-cera', '#c23a50', '#8d1c33', '#5d0f20', '#e88a96', 2.6)
targa('targa-mare', '#1d8f9e', '#0f5f70', '#8fe9f2', '#8fe9f2', 2.6)
# ---- ruota dentata ---------------------------------------------------------------
def dentata(cx, cy, r0, r1, n, k=.5):
    p = []
    for i in range(n):
        for u, r in ((-.5 * k, r0), (-.34 * k, r1), (.34 * k, r1), (.5 * k, r0)):
            a = (i + u) * 2 * math.pi / n; p.append(f'{R(cx + r * math.sin(a))} {R(cy - r * math.cos(a))}')
    return 'M' + 'L'.join(p) + 'Z'
# ---- filetto sotto i titoli ------------------------------------------------------------------------------------------
svg('filetto', 240, 14, '<path d="M0 7H104M136 7H240" stroke="url(#f)" stroke-width="1.6"/><path d="M120 1l6 6-6 6-6-6zM106 7l3-3 3 3-3 3zM128 7l3-3 3 3-3 3z" fill="url(#o)"/>', '<linearGradient id="f" gradientUnits="userSpaceOnUse" x1="0" x2="240" y1="0" y2="0"><stop offset="0" stop-color="#d9b066" stop-opacity="0"/><stop offset=".3" stop-color="#d9b066"/><stop offset=".7" stop-color="#d9b066"/><stop offset="1" stop-color="#d9b066" stop-opacity="0"/></linearGradient>')
# ---- pergamena e velluto: tessere che si ripetono senza bordo --------------------------------------------------------
rng = np.random.default_rng(7)
def nube(n, b):  # rumore periodico: filtro nel dominio delle frequenze
    f = np.fft.fftfreq(n)[:, None], np.fft.fftfreq(n)[None]; k = np.hypot(*f) * n; q = np.fft.fft2(rng.standard_normal((n, n))) * np.exp(-(k / b) ** 2); q[0, 0] = 0; q = np.real(np.fft.ifft2(q)); return q / q.std()
def fibre(n, m):
    im = np.zeros((n, n))
    for _ in range(m):
        x, y = rng.uniform(0, n, 2); a = rng.uniform(0, math.pi); v = rng.uniform(-.8, .8)
        for _ in range(int(rng.uniform(8, 34))): im[int(y) % n, int(x) % n] += 1; x += math.cos(a); y += math.sin(a); a += rng.normal(0, .12)
    return im - im.mean() + v * 0
n = 512; c = np.array([242, 229, 203.]); L = nube(n, 3.2) * 4.2 + nube(n, 9) * 2.6 + nube(n, 40) * 1.6 + nube(n, 190) * 1.7 - gaussian_filter(fibre(n, 620), .55, mode='wrap') * 9
im = c + L[..., None] * np.array([.86, 1.0, 1.22]); m = np.clip(nube(n, 5) - 1.5, 0, 2)[..., None]; im -= m * np.array([7, 11, 17.])
Image.fromarray(np.clip(im, 0, 255).astype('uint8')).save(f'{OUT}/pergamena.webp', quality=90, method=6)
# velluto: rombi a ogiva con mezzaluna, stella e orecchie, appena più chiari del fondo
S = 4; w = 192; g = Image.new('L', (w * S, w * S), 0); d = ImageDraw.Draw(g)
def disegna(cx, cy):
    for ox in (-w, 0, w):
        for oy in (-w, 0, w):
            X, Y = (cx + ox) * S, (cy + oy) * S; P = lambda q: [(X + a * S, Y + b * S) for a, b in q]
            og = [(48 * math.copysign(abs(math.cos(t)) ** 1.0, math.cos(t)) * (1 - .30 * abs(math.sin(t)) ** 3), 96 * math.copysign(abs(math.sin(t)) ** 1.35, math.sin(t))) for t in np.linspace(0, 2 * math.pi, 120)]
            for k, sp in ((.93, 2.2), (.80, 1.0)): d.line(P([(a * k, b * k) for a, b in og]), fill=150, width=int(sp * S), joint='curve')
            d.ellipse((X - 17 * S, Y - 17 * S, X + 17 * S, Y + 17 * S), fill=170); d.ellipse((X - 6 * S, Y - 21 * S, X + 24 * S, Y + 9 * S), fill=0)
            d.polygon(P([(9, -14), (11, -8), (17, -6), (11, -4), (9, 2), (7, -4), (1, -6), (7, -8)]), fill=170)
            for q in (1, -1): d.polygon(P([(-15, q * 34), (-19, q * 56), (-3, q * 44)]), fill=130); d.polygon(P([(15, q * 34), (19, q * 56), (3, q * 44)]), fill=130)
disegna(0, 0); disegna(w / 2, w / 2)
g = np.asarray(g.resize((w, w), Image.LANCZOS), float) / 255; tr = (np.sin(np.arange(w) * 2 * np.pi / 3)[None] + np.sin(np.arange(w) * 2 * np.pi / 3)[:, None]) * .5
b = np.array([35, 24, 66.]); im = b + (g * 15 + tr * .8)[..., None] * np.array([1.0, .86, 1.45]); Image.fromarray(np.clip(im, 0, 255).astype('uint8')).save(f'{OUT}/velluto.webp', quality=88, method=6)
# ---- pezzi tondi: stemma vuoto (l'icona della schermata va dentro), ingranaggio del menu, medaglia, cammeo, ceralacca -----
P2 = lambda cx, cy, r, a: f'{R(cx + r * math.sin(a))} {R(cy - r * math.cos(a))}'
SCURO = '<radialGradient id="v" cx=".5" cy=".36" r=".7"><stop offset="0" stop-color="#4a3684"/><stop offset="1" stop-color="#1f1440"/></radialGradient>'
svg('stemma', 240, 104, '<path d="M4 66H78M162 66H236" stroke="#d9b066" stroke-width="3"/><path d="M26 74H72M168 74H214" stroke="#a77a3a" stroke-width="1.400"/><path d="M16 66l8-7 8 7-8 7zM208 66l8-7 8 7-8 7z" fill="url(#o)"/>'
    f'<path d="M85 46 86 12 112 27M155 46 154 12 128 27" fill="#34245f" stroke="url(#o)" stroke-width="3.2" stroke-linejoin="round"/><path d="{dentata(120, 62, 35.5, 40.5, 24, .9)}" fill="url(#o)"/><circle cx="120" cy="62" r="32.500" fill="url(#v)" stroke="#6f4c20" stroke-width="2"/><circle cx="120" cy="62" r="28" fill="none" stroke="url(#o)" stroke-width="1.300"/>', SCURO)
svg('ingranaggio', 120, 120, f'<path d="{dentata(60, 60, 47, 58, 12, .84)}" fill="url(#o)" stroke="#6f4c20" stroke-width="1.2"/><circle cx="60" cy="60" r="41" fill="url(#v)" stroke="#6f4c20" stroke-width="2.4"/><circle cx="60" cy="60" r="36" fill="none" stroke="url(#o)" stroke-width="1.6"/>', SCURO)
svg('medaglia', 120, 120, '<circle cx="60" cy="60" r="55" fill="url(#v)" stroke="url(#o)" stroke-width="6"/><circle cx="60" cy="60" r="47.500" fill="none" stroke="url(#o)" stroke-width="1.600"/>'
    + ''.join(f'<path d="M{P2(60, 60, 60, a)}L{P2(60, 60, 55, a + .085)}L{P2(60, 60, 49, a)}L{P2(60, 60, 55, a - .085)}Z" fill="#fff0c6" stroke="#6f4c20" stroke-width=".8"/>' for a in (0, math.pi / 2, math.pi, -math.pi / 2)), SCURO)
def cammeo():
    s = '<ellipse cx="90" cy="112" rx="70" ry="86" fill="none" stroke="#5a3c17" stroke-width="15"/><ellipse cx="90" cy="112" rx="70" ry="86" fill="none" stroke="url(#o)" stroke-width="11.500"/><ellipse cx="90" cy="112" rx="63" ry="79" fill="none" stroke="#5a3c17" stroke-width="1.600"/><ellipse cx="90" cy="112" rx="75.500" ry="91.500" fill="none" stroke="#fff0c6" stroke-width="1.100" opacity=".8"/>'
    n = 44
    for i in range(n): a = i * 2 * math.pi / n; s += f'<circle cx="{R(90 + 70 * math.sin(a))}" cy="{R(112 - 86 * math.cos(a))}" r="2.500" fill="#fff0c6" stroke="#7d5727" stroke-width=".7"/>'
    s += '<path d="M58 30 57 4 80 16M122 30 123 4 100 16" fill="#34245f" stroke="url(#o)" stroke-width="3.200" stroke-linejoin="round"/><path d="M52 34c10-12 24-17 38-17s28 5 38 17c-12-5-24-7-38-7s-26 2-38 7Z" fill="url(#o)" stroke="#5a3c17" stroke-width="1.400"/><path d="M90 10l6 9-6 9-6-9z" fill="#7be3ee" stroke="#5a3c17" stroke-width="1.400"/>'
    s += '<path d="M90 194l9 8-9 9-9-9z" fill="url(#o)" stroke="#5a3c17" stroke-width="1.400"/><path d="M62 190c8 9 17 12 24 11M118 190c-8 9-17 12-24 11" fill="none" stroke="url(#o)" stroke-width="3" stroke-linecap="round"/>'
    return s
svg('cammeo', 180, 214, cammeo())
def goccia(r, amp, seme, n=90):
    g = np.random.default_rng(seme); f = g.uniform(0, 6.28, 5); p = []
    for i in range(n): a = i * 2 * math.pi / n; k = r + amp * (math.sin(3 * a + f[0]) * .5 + math.sin(5 * a + f[1]) * .6 + math.sin(8 * a + f[2]) * .35 + math.sin(13 * a + f[3]) * .16); p.append(P2(60, 60, k, a))
    return 'M' + 'L'.join(p) + 'Z'
svg('ceralacca', 120, 120, f'<path d="{goccia(52, 4.2, 3)}" fill="#6d1226"/><path d="{goccia(50, 4.0, 3)}" fill="url(#c)"/><circle cx="60" cy="60" r="36" fill="#8d1a32"/><circle cx="60" cy="61.500" r="35" fill="#b62f47"/><circle cx="60" cy="60" r="35" fill="none" stroke="#ee8c98" stroke-width="1.200" opacity=".7"/>'
    '<path d="M40 63 39 38 52 47a24 24 0 0 1 16 0L81 38 80 63a20 20 0 0 1-40 0Z" fill="#7b1429"/><path d="M40 61.500 39 36.500 52 45.500a24 24 0 0 1 16 0L81 36.500 80 61.500a20 20 0 0 1-40 0Z" fill="#d95268"/><path d="M52 60l1.600 3.900 3.900 1.600-3.900 1.600L52 71l-1.600-3.900-3.900-1.600 3.900-1.600zM68 60l1.600 3.900 3.900 1.600-3.900 1.600L68 71l-1.600-3.900-3.900-1.600 3.900-1.600z" fill="#7b1429"/>',
    '<radialGradient id="c" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#d9475f"/><stop offset=".6" stop-color="#ad2640"/><stop offset="1" stop-color="#7f162d"/></radialGradient>')
# ---- cornice per la carta: la stessa, in bruno ---------------------------------------------------------------------------
t = open(f'{OUT}/cornice.svg').read()
for a, b in (('#fff0c6', '#a97b3c'), ('#d9b066', '#7d5727'), ('#8d6530', '#5a3c17'), ('#e9c983', '#a97b3c'), ('#a77a3a', '#6f4c20')): t = t.replace(a, b)
open(f'{OUT}/cornice-carta.svg', 'w').write(t)
# ---- francobollo: il valore (i cristalli della missione) lo scrive la pagina nella fascia in basso -------------------------
def dentelli(w, h, p=12, r=3.3):
    s = 'M0 0'
    for i in range(w // p): s += f'H{R(i * p + p / 2 - r)}A{r} {r} 0 0 0 {R(i * p + p / 2 + r)} 0'
    s += f'H{w}'
    for i in range(h // p): s += f'V{R(i * p + p / 2 - r)}A{r} {r} 0 0 0 {w} {R(i * p + p / 2 + r)}'
    s += f'V{h}'
    for i in range(w // p)[::-1]: s += f'H{R(i * p + p / 2 + r)}A{r} {r} 0 0 0 {R(i * p + p / 2 - r)} {h}'
    s += 'H0'
    for i in range(h // p)[::-1]: s += f'V{R(i * p + p / 2 + r)}A{r} {r} 0 0 0 0 {R(i * p + p / 2 - r)}'
    return s + 'Z'
def francobollo():
    stella = lambda x, y, k: f'<path d="M{R(x)} {R(y - k)}l{R(k * .26)} {R(k * .74)} {R(k * .74)} {R(k * .26)} {R(-k * .74)} {R(k * .26)} {R(-k * .26)} {R(k * .74)} {R(-k * .26)} {R(-k * .74)} {R(-k * .74)} {R(-k * .26)} {R(k * .74)} {R(-k * .26)}z"/>'
    righe = ''.join(f'<path d="M{R(60 - 21.5 * math.sqrt(max(0, 1 - ((y - 45) / 21.5) ** 2)))} {y}H{R(60 + 21.5 * math.sqrt(max(0, 1 - ((y - 45) / 21.5) ** 2)))}"/>' for y in range(28, 66, 4))
    return (f'<path d="{dentelli(120, 144)}" fill="#fdf6e6"/><rect x="10" y="10" width="100" height="124" fill="#efe0bf"/><rect x="10" y="10" width="100" height="92" fill="url(#n)"/>'
        f'<g fill="#fff0c6">{stella(26, 25, 5)}{stella(94, 22, 4)}{stella(98, 62, 3)}{stella(21, 58, 3.2)}{stella(82, 74, 2.4)}</g>'
        '<path d="M22 57C6 66 12 70 38 63l44-16c24-10 30-19 12-17" fill="none" stroke="#f7e3ae" stroke-width="3.4" stroke-linecap="round"/><circle cx="60" cy="45" r="22" fill="url(#g)"/>'
        f'<g stroke="#ffffff" stroke-width=".9" opacity=".34">{righe}</g><path d="M37.500 63.200c14-3.700 31-9.700 44.500-16.200" fill="none" stroke="#f7e3ae" stroke-width="3.4" stroke-linecap="round"/>'
        '<path d="M10 90c14-12 28-12 42-3s34 5 58-9v24H10Z" fill="#6a4bb0"/><path d="M10 98c18-9 40-7 56-2s30 1 44-6v12H10Z" fill="#3b2673"/><path d="M27 86l5-13 5 13-5 6zM36 88l3-8 3 8-3 4z" fill="#7be3ee" stroke="#cffaff" stroke-width=".9"/><path d="M80 90a11 11 0 0 1 22-3l0 3z" fill="#fdf0d2"/><path d="M88 90v-5a3 3 0 0 1 6 0v5z" fill="#ffb84f"/>'
        '<rect x="10" y="10" width="100" height="124" fill="none" stroke="#8c6a34" stroke-width="1.8"/><rect x="13.500" y="13.500" width="93" height="117" fill="none" stroke="#c6a268" stroke-width=".9"/><path d="M10 102H110" stroke="#8c6a34" stroke-width="1.8"/>')
svg('francobollo', 120, 144, francobollo(), '<linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1a63"/><stop offset=".62" stop-color="#6b3fae"/><stop offset="1" stop-color="#e58fc4"/></linearGradient><radialGradient id="g" cx=".34" cy=".28" r=".85"><stop offset="0" stop-color="#e6fbff"/><stop offset=".5" stop-color="#7fd4ea"/><stop offset="1" stop-color="#3a6fb5"/></radialGradient>')
# ---- il francobollo con il volto: la finestra la riempie la pagina con il ritratto, la fascia in basso dice i giorni di fila -----
svg('effigie', 120, 144, f'<path d="{dentelli(120, 144)}" fill="#fdf6e6"/><rect x="9" y="9" width="102" height="126" fill="#efe0bf" stroke="#8c6a34" stroke-width="1.8"/><rect x="13" y="13" width="94" height="94" fill="#4a3392" stroke="#c6a268" stroke-width="1.2"/><path d="M9 111.500H111" stroke="#8c6a34" stroke-width="1.6"/>'
    '<path d="M17 123.500l4-4 4 4-4 4zM95 123.500l4-4 4 4-4 4z" fill="#b98f4c"/>')
# ---- annullo postale: due cerchi e le onde; il francobollo su cui cade è già stato usato -----------------------------------
svg('annullo', 200, 100, '<g fill="none" stroke="#43206b" stroke-width="3" stroke-linecap="round"><circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="31" stroke-width="1.800"/>'
    + ''.join(f'<path d="M97 {y}' + ''.join(f'q6.500 -7 13 0t13 0' for _ in range(4)) + '"/>' for y in (28, 42, 56, 70))
    + '</g><g fill="#43206b">' + ''.join(f'<path d="{dentata(50 + 37.5 * math.sin(a), 50 - 37.5 * math.cos(a), 1.2, 3.2, 4, .8)}"/>' for a in [i * math.pi / 6 for i in range(12)])
    + '<path d="M34 53 33 36 42 42a17 17 0 0 1 16 0L67 36 66 53a16 14 0 0 1-32 0Z" opacity=".85"/></g>')
