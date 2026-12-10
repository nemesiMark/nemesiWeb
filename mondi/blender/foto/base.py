"""Parte comune: modello, cinematica, proiezione, maschera della foto (per confronta.py)."""
import sys, json, numpy as np
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt
from PIL import Image, ImageDraw
from modello import leggi
from sagoma import SAGOMA
W, H = 2720, 1530
import os
BIN = os.environ.get('PILOTA_BIN') or (os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'pilota.bin'))
FOTO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'sorgenti', 'tuta-foto.jpg')
parti, _, _ = leggi(BIN)
ID = {p['nome']: i for i, p in enumerate(parti)}
# PILOTA_COLLO: prova del collo più corto senza rifare il modello (sposta in giù il perno della testa, in metri)
if os.environ.get('PILOTA_COLLO'):
    parti[ID['testa']]['perno'][2] += float(os.environ['PILOTA_COLLO'])
DZ_TESTA = parti[ID['testa']]['perno'][2] - 1.54      # di quanto il casco è più basso del modello del telefono
# punti chiave nella foto (pixel) e sul modello (parte, punto in coordinate di Blender a riposo)
KP = [('cima', 'testa', (0, 0, 1.86 + DZ_TESTA), (1395, 110)), ('visiera', 'testa', (0, -0.15, 1.716 + DZ_TESTA), (1395, 275)),
      ('stella', 'busto', (0, -0.155, 1.33), (1335, 560)), ('cintura', 'bacino', (0, -0.115, 0.98), (1360, 860)),
      ('spalla.R', 'braccio.R', None, (1185, 470)), ('spalla.L', 'braccio.L', None, (1640, 450)),
      ('gomito.R', 'avambraccio.R', None, (1030, 660)), ('gomito.L', 'avambraccio.L', None, (1700, 720)),
      ('polso.R', 'mano.R', None, (900, 780)), ('polso.L', 'mano.L', None, (1720, 930)),
      ('anca.R', 'coscia.R', None, (1260, 890)), ('anca.L', 'coscia.L', None, (1480, 890)),
      ('ginocchio.R', 'gamba.R', None, (995, 1070)), ('ginocchio.L', 'gamba.L', None, (1548, 1295)),
      ('caviglia.R', 'piede.R', None, (1090, 1420))]
GIUNTI = ['busto', 'testa', 'braccio.L', 'braccio.R', 'avambraccio.L', 'avambraccio.R', 'mano.L', 'mano.R',
          'coscia.L', 'coscia.R', 'gamba.L', 'gamba.R', 'piede.L', 'piede.R']
def rot(e):
    x, y, z = e
    cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Rz @ Ry @ Rx
def mondo(ang):
    """Matrici (R, t) di ogni parte: punto del mondo = R @ (v) + t, con v rispetto al perno."""
    M = []
    for i, p in enumerate(parti):
        R = rot(ang.get(p['nome'], (0, 0, 0)))
        if p['gen'] < 0:
            M.append((R, p['perno'].copy()))
        else:
            Rg, tg = M[p['gen']]
            M.append((Rg @ R, Rg @ (p['perno'] - parti[p['gen']]['perno']) + tg))
    return M
rng = np.random.default_rng(1)
CAMP = {i: p['v'][rng.choice(len(p['v']), min(len(p['v']), 200), replace=False)] for i, p in enumerate(parti)}
def proietta(cam, P):
    C, e, f = np.array(cam[:3]), cam[3:6], cam[6]
    R = rot(e); pc = (P - C) @ R            # R^T (P - C)
    z = -pc[:, 2]; k = f / 36 * W
    return np.stack([W / 2 + k * pc[:, 0] / z, H / 2 - k * pc[:, 1] / z], 1)
# maschera della foto (a metà risoluzione per le distanze)
S = 2
mk = Image.new('L', (W // S, H // S), 0); ImageDraw.Draw(mk).polygon([(x / S, y / S) for x, y in SAGOMA], fill=255)
mk = np.asarray(mk) > 0
fuori = distance_transform_edt(~mk) * S
bordo = np.array(SAGOMA, float)
bordo = np.concatenate([np.linspace(bordo[i], bordo[(i + 1) % len(bordo)], 8, endpoint=False) for i in range(len(bordo))])
bordo = bordo[bordo[:, 1] < H - 3]           # il bordo della foto non è sagoma
