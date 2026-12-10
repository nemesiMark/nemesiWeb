"""Ricostruisce dalla foto (mondi/sorgenti/tuta-foto.jpg) la camera e la posa del pilota, con il modello di pilota.bin:
punti chiave segnati a mano sulla foto + sagoma tracciata (sagoma.py). Uscita: posa.json, che pilota.py usa con posa=.
Uso: VECLIB_MAXIMUM_THREADS=1 python3 adatta.py ../../pilota.bin posa.json   (circa 2 minuti)"""
import sys, json, os
os.environ.setdefault('PILOTA_BIN', sys.argv[1])
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
from base import *  # noqa
OUT = sys.argv[2]
PESO_KP = float(os.environ.get('PESO_KP', '12'))   # px: più piccolo = i punti chiave contano di più della sagoma

def scompatta(x):
    cam = x[:7]; ang = {g: x[7 + 3 * i:10 + 3 * i] for i, g in enumerate(GIUNTI)}
    return cam, ang
def residui(x, sag=True):
    cam, ang = scompatta(x); M = mondo(ang); r = []
    for nome, parte, p, uv in KP:
        R, t = M[ID[parte]]
        P = t if p is None else R @ (np.array(p) - parti[ID[parte]]['perno']) + t
        if nome == 'caviglia.R' or not nome.startswith(('polso', 'gomito')) or True:
            r.extend((proietta(cam, P[None])[0] - uv) / PESO_KP)
    if sag:
        P = np.concatenate([CAMP[i] @ M[i][0].T + M[i][1] for i in CAMP])
        uv = proietta(cam, P)
        ui = np.clip((uv / S).astype(int), [0, 0], [W // S - 1, H // S - 1])
        dentro = (uv[:, 0] >= 0) & (uv[:, 0] < W) & (uv[:, 1] < H)
        r.extend(np.where(dentro, fuori[ui[:, 1], ui[:, 0]], 0) / 60)
        d, _ = cKDTree(uv).query(bordo)
        r.extend(d / 25)
    r.extend(x[7:] / LIBERTA)                   # posa naturale: angoli piccoli se non servono
    return np.array(r)
# terzo giro: più libertà a busto, testa (collo) e spalle, che nella foto si piegano più del resto
LIBERTA = np.concatenate([[np.radians(150 if g in ('busto', 'testa', 'braccio.L', 'braccio.R') else 60)] * 3 for g in GIUNTI])
# partenza: camera davanti, in alto a sinistra del pilota, che guarda in giù
x0 = np.zeros(7 + 3 * len(GIUNTI))
x0[:7] = [-0.8, -3.6, 3.0, np.radians(55), 0, np.radians(-12), 40]
lo = np.full_like(x0, -np.pi); hi = np.full_like(x0, np.pi)
lo[:3], hi[:3] = [-6, -9, 1.9], [6, -1, 7]   # più in basso l'errore cresce (provato: 0,8 m → 36 px)
lo[6], hi[6] = 20, 120
lo[3], hi[3] = np.radians(15), np.radians(88); lo[4], hi[4] = -0.4, 0.4
r1 = least_squares(lambda x: residui(x, False), x0, bounds=(lo, hi), x_scale='jac')
r2 = least_squares(residui, r1.x, bounds=(lo, hi), x_scale='jac', max_nfev=400)
cam, ang = scompatta(r2.x)
M = mondo(ang)
err = []
for nome, parte, p, uv in KP:
    R, t = M[ID[parte]]; P = t if p is None else R @ (np.array(p) - parti[ID[parte]]['perno']) + t
    e = np.linalg.norm(proietta(cam, P[None])[0] - uv); err.append(e); print('%-12s %5.1f px' % (nome, e))
print('errore medio punti chiave %.1f px' % np.mean(err))
json.dump({'camera': {'pos': list(cam[:3]), 'euler': list(cam[3:6]), 'lente': cam[6], 'sensore': 36, 'W': W, 'H': H},
           'posa': {k: list(v) for k, v in ang.items()}}, open(OUT, 'w'), indent=1)
print('camera', np.round(cam[:3], 3), np.round(np.degrees(cam[3:6]), 1), 'lente %.1f mm' % cam[6])
