"""Confronto oggettivo fra la foto (mondi/sorgenti/tuta-foto.jpg) e i render di pilota.py con la camera ricostruita.
Uso: python3 confronta.py /tmp/pc /tmp/pc/confronto
Legge fotocamera.png, codici.png (stessa camera, metà risoluzione della foto), gioco.png e gioco-davanti.png; scrive:
  sovrapposizione.png  foto e render mescolati a metà
  sagoma.png           verde = in comune, rosso = modello fuori dalla foto, giallo = foto scoperta
  misura.png           sagoma nera e a colori alle altezze vere del pilota nel gioco (205, 130, 100 px)
  numeri.json          IoU, distanza media dei contorni, colori per zona (ΔE) e accordo delle zone
"""
import sys, os, json, colorsys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_erosion, distance_transform_edt
QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, QUI)
from sagoma import SAGOMA  # noqa

REND, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
FOTO = os.path.join(QUI, '..', '..', 'sorgenti', 'tuta-foto.jpg')
foto = Image.open(FOTO).convert('RGB')
fc = Image.open(os.path.join(REND, 'fotocamera.png')).convert('RGBA')
cod = Image.open(os.path.join(REND, 'codici.png')).convert('RGBA')
W, H = fc.size
S = foto.width / W
F = np.asarray(foto.resize((W, H), Image.LANCZOS)).astype(float) / 255
R = np.asarray(fc).astype(float) / 255
C = np.asarray(cod)
mk = Image.new('L', (W, H), 0)
ImageDraw.Draw(mk).polygon([(x / S, y / S) for x, y in SAGOMA], fill=255)
foto_m = np.asarray(mk) > 0
mod_m = C[..., 3] > 127

# ── sagoma ──
I, U = (foto_m & mod_m).sum(), (foto_m | mod_m).sum()


def contorno(m):
    return m & ~binary_erosion(m)


cf, cm = contorno(foto_m), contorno(mod_m)
cf[-2:, :] = False
cm[-2:, :] = False          # il bordo basso della foto taglia le gambe: non è sagoma
d_fm = distance_transform_edt(~cm)[cf].mean() * S
d_mf = distance_transform_edt(~cf)[cm].mean() * S
num = {'iou': round(float(I / U), 4), 'contorni_px_foto': round(float((d_fm + d_mf) / 2), 1),
       'modello_fuori_%': round(100 * float((mod_m & ~foto_m).sum() / foto_m.sum()), 1),
       'foto_scoperta_%': round(100 * float((foto_m & ~mod_m).sum() / foto_m.sum()), 1)}

# ── zone (dai colori in codice dei materiali: indice i → verde 255 - i*16, che resta preciso anche dopo la curva sRGB) ──
MAT = ['ceramica', 'titanio', 'tessuto', 'gomma', 'visiera', 'luce', 'ugello', 'solco', 'blu', 'tela', 'cinghia', 'oro',
       'stella', 'bronzo', 'campana', 'fuliggine']
idx = np.clip(np.round((255 - C[..., 1].astype(float)) / 16), 0, len(MAT) - 1).astype(int)
ZONE = {'bianco': ('ceramica', 'tessuto'), 'blu': ('blu', 'tela', 'cinghia'), 'oro': ('oro',), 'azzurro': ('luce',),
        'stella': ('stella',)}


def lab(rgb):
    c = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = (c @ M.T) / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def classe(rgb):
    """Classe di colore di un pixel della foto (stessi criteri della tabella dei colori)."""
    h, s, v = colorsys.rgb_to_hsv(*rgb)
    h *= 360
    if s < 0.12 and v > 0.35:
        return 'bianco'
    if 200 < h < 245 and v < 0.4 and s > 0.25:
        return 'blu'
    if 28 < h < 55 and s > 0.3 and v > 0.3:
        return 'oro'
    if 178 < h < 205 and s > 0.3 and v > 0.6:
        return 'stella' if v > 0.93 and s < 0.25 else 'azzurro'
    return None


def esad(c):
    return '#%02X%02X%02X' % tuple(int(round(x * 255)) for x in c)


num['zone'] = {}
for z, mats in ZONE.items():
    m = np.isin(idx, [MAT.index(k) for k in mats]) & mod_m & foto_m
    if z not in ('azzurro', 'stella'):
        m = binary_erosion(m, iterations=2)
    n = int(m.sum())
    if n < 20:
        num['zone'][z] = {'pixel': n}
        continue
    pf, pr = np.median(F[m], 0), np.median(R[m][:, :3], 0)
    de = float(np.linalg.norm(lab(pf) - lab(pr)))
    campione = F[m][:: max(1, n // 3000)]
    acc = float(np.mean([classe(p) == z for p in campione]))
    # colore della zona nella foto indipendente dall'allineamento: i pixel della sagoma che la foto stessa mette in quella classe
    sf = F[foto_m][::7]
    cl = np.array([classe(p) == z for p in sf])
    pc = np.median(sf[cl], 0) if cl.sum() > 20 else pf
    dc = float(np.linalg.norm(lab(pc) - lab(pr)))
    num['zone'][z] = {'pixel': n, 'foto_qui': esad(pf), 'foto_classe': esad(pc), 'render': esad(pr), 'deltaE_qui': round(de, 1),
                      'deltaE_classe': round(dc, 1), 'accordo_%': round(100 * acc, 1)}

# ── immagini ──
x0, y0, x1, y1 = [int(round(v / S)) for v in (760, 60, 1820, 1530)]
mix = F * (1 - R[..., 3:] * 0.5) + R[..., :3] * R[..., 3:] * 0.5
Image.fromarray((mix * 255).astype(np.uint8)).crop((x0, y0, x1, y1)).save(os.path.join(OUT, 'sovrapposizione.png'))
col = np.zeros_like(F)
col[foto_m & mod_m] = (0, 1, 0)
col[mod_m & ~foto_m] = (1, 0, 0)
col[foto_m & ~mod_m] = (1, 0.8, 0)
sg = np.where((foto_m | mod_m)[..., None], F * 0.45 + col * 0.55, F * 0.6)
Image.fromarray((sg * 255).astype(np.uint8)).crop((x0, y0, x1, y1)).save(os.path.join(OUT, 'sagoma.png'))
# misura vera nel gioco: computer a terra 205 px, telefono a terra 130 px, telefono in volo 100 px
tav = Image.new('RGB', (1500, 720), (24, 26, 30))
x = 10
for nome in ('gioco', 'gioco-davanti'):
    g = Image.open(os.path.join(REND, nome + '.png')).convert('RGBA')
    bb = g.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox() or (0, 0, g.width, g.height)
    g = g.crop(bb)
    for h in (205, 130, 100):
        s = g.resize((max(1, round(g.width * h / g.height)), h), Image.LANCZOS)
        nero = Image.new('RGB', s.size, (230, 230, 230))
        nero.paste((0, 0, 0), mask=s.getchannel('A'))
        sfondo = Image.new('RGB', s.size, (24, 26, 30))
        sfondo.paste(s, mask=s.getchannel('A'))
        for im, yy in ((nero, 10), (sfondo, 360)):
            tav.paste(im.resize((im.width * 1, im.height * 1)), (x, yy))
        x += s.width + 14
    x += 30
tav.save(os.path.join(OUT, 'misura.png'))
json.dump(num, open(os.path.join(OUT, 'numeri.json'), 'w'), indent=1, ensure_ascii=False)
print(json.dumps(num, indent=1, ensure_ascii=False))
