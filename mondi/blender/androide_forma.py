# Mondi — forma dell'androide del Game Mode (dalla 4.51), in numpy puro: si usa da Blender (androide.py) e dalle prove.
# Il corpo è una funzione di distanza (SDF): negativa dentro, positiva fuori. Un solo corpo femminile continuo (busto e bacino
# come loft a quattro raggi, gambe e braccia come loft lungo l'osso, seno, glutei, scapole, deltoidi come ellissoidi raccordati),
# poi diviso nelle 15 parti rigide del gioco con giunti a sfera centrati nei perni: ruotando, le parti scorrono sulla sfera e non
# si compenetrano. Fra una parte e l'altra resta una fessura scura (FESSURA); i bordi dei gusci sono arrotondati.
# Materiali per regioni (fasce, pannelli, righe proiettate sulla superficie da davanti, da dietro, di lato o intorno a un asse).
#
# Assi di Blender: x = sinistra dell'androide, y = dietro (guarda verso -y), z = alto; metri.
import math
import numpy as np

# ═════════════════════════ operazioni di base ═════════════════════════
def lun(v):
    return np.sqrt(np.einsum('...i,...i->...', v, v))


def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0.0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def smax(a, b, k):
    return -smin(-a, -b, k)


def smin_var(a, b, k):
    """smin con il raggio del raccordo che cambia da punto a punto (k = 0: unione netta)."""
    kk = np.maximum(k, 1e-9)
    h = np.maximum(kk - np.abs(a - b), 0.0) / kk
    return np.minimum(a, b) - h * h * kk * 0.25


def V(*a):
    return np.array(a, dtype=np.float64)


def sfera(p, c, r):
    return lun(p - c) - r


def ellissoide(p, c, r, M=None):
    q = p - c
    if M is not None:
        q = q @ M          # M: colonne = assi locali (q locale = q · assi)
    q = q / r
    k0 = lun(q)
    k1 = lun(q / r)
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)


def capsula(p, a, b, r):
    pa, ba = p - a, b - a
    h = np.clip((pa @ ba) / (ba @ ba), 0.0, 1.0)
    return lun(pa - h[:, None] * ba) - r


def cono(p, a, b, r1, r2):
    """Cono con le punte arrotondate (sfere r1 in a, r2 in b), distanza esatta (Quilez)."""
    ba = b - a
    l2 = ba @ ba
    rr = r1 - r2
    a2 = l2 - rr * rr
    il2 = 1.0 / l2
    pa = p - a
    y = pa @ ba
    z = y - l2
    xv = pa * l2 - y[:, None] * ba
    x2 = np.einsum('ij,ij->i', xv, xv)
    y2 = y * y * l2
    z2 = z * z * l2
    k = np.sign(rr) * rr * rr * x2
    d = (np.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1
    m2 = np.sign(y) * a2 * y2 < k
    d = np.where(m2, np.sqrt(x2 + y2) * il2 - r1, d)
    m1 = np.sign(z) * a2 * z2 > k
    d = np.where(m1, np.sqrt(x2 + z2) * il2 - r2, d)
    return d


def scatola(p, c, b, r, M=None):
    q = p - c
    if M is not None:
        q = q @ M
    q = np.abs(q) - (np.asarray(b) - r)
    return lun(np.maximum(q, 0.0)) + np.minimum(np.max(q, axis=1), 0.0) - r


def rot(asse, gradi):
    """Matrice di rotazione 3×3 (colonne = assi ruotati)."""
    a = np.asarray(asse, float)
    a = a / np.linalg.norm(a)
    t = math.radians(gradi)
    c, s = math.cos(t), math.sin(t)
    x, y, z = a
    return np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s],
                     [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s],
                     [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]])


# ═════════════════════════ profili lisci (Hermite monotono) ═════════════════════════
class Profilo:
    """Colonne di valori in funzione di t, interpolate con curve di Hermite monotone (niente onde fra un punto e l'altro)."""

    def __init__(self, t, Y):
        self.t = np.asarray(t, float)
        self.Y = np.asarray(Y, float)          # (n, colonne)
        h = np.diff(self.t)
        d = np.diff(self.Y, axis=0) / h[:, None]
        n = len(self.t)
        m = np.zeros_like(self.Y)
        if n > 2:
            w1 = (2 * h[1:] + h[:-1])[:, None]
            w2 = (h[1:] + 2 * h[:-1])[:, None]
            stesso = d[:-1] * d[1:] > 0
            with np.errstate(divide='ignore', invalid='ignore'):
                mm = (w1 + w2) / (w1 / d[:-1] + w2 / d[1:])
            m[1:-1] = np.where(stesso, mm, 0.0)
        m[0] = d[0] * 0.5 if n > 1 else 0
        m[-1] = d[-1] * 0.5 if n > 1 else 0
        self.m, self.h = m, h

    def __call__(self, tq):
        t = self.t
        tq = np.clip(tq, t[0], t[-1])
        i = np.clip(np.searchsorted(t, tq) - 1, 0, len(t) - 2)
        h = self.h[i]
        s = ((tq - t[i]) / h)[:, None]
        s2, s3 = s * s, s * s * s
        h00 = 2 * s3 - 3 * s2 + 1
        h10 = s3 - 2 * s2 + s
        h01 = -2 * s3 + 3 * s2
        h11 = s3 - s2
        return h00 * self.Y[i] + h10 * h[:, None] * self.m[i] + h01 * self.Y[i + 1] + h11 * h[:, None] * self.m[i + 1]


class Loft:
    """Solido a sezioni lungo un asse: in ogni sezione una superellisse con quattro raggi (fuori, dentro, davanti, dietro).
    righe: (t, cx, cy, r_fuori, r_dentro, r_davanti, r_dietro, esponente). t lungo l'asse (da o, verso a); cx verso ex, cy verso
    ey (dietro). Le estremità sono chiuse con un raccordo (tappo)."""

    def __init__(self, righe, o=(0, 0, 0), a=(0, 0, 1), ex=(1, 0, 0), tappo=0.01):
        R = np.asarray(righe, float)
        R = R[np.argsort(R[:, 0])]          # t crescente
        self.P = Profilo(R[:, 0], R[:, 1:])
        self.t0, self.t1 = R[0, 0], R[-1, 0]
        self.o = np.asarray(o, float)
        a = np.asarray(a, float)
        self.a = a / np.linalg.norm(a)
        ex = np.asarray(ex, float)
        ex = ex - self.a * (ex @ self.a)
        self.ex = ex / np.linalg.norm(ex)
        self.ey = np.cross(self.a, self.ex)
        if self.ey @ np.array([0, 1.0, 0]) < 0 and abs(self.a[2]) > 0.5:
            self.ey = -self.ey       # ey verso dietro (+y) per gli assi verticali
        self.tappo = tappo

    def __call__(self, p):
        q = p - self.o
        t = q @ self.a
        u = q @ self.ex
        v = q @ self.ey
        Y = self.P(t)
        cx, cy, ro, ri, rf, rb, e = (Y[:, i] for i in range(7))
        du, dv = u - cx, v - cy
        rx = np.where(du > 0, ro, ri)
        ry = np.where(dv > 0, rb, rf)
        rx = np.maximum(rx, 1e-4)
        ry = np.maximum(ry, 1e-4)
        X, Y2 = np.abs(du) / rx, np.abs(dv) / ry
        Xe, Ye = X ** e, Y2 ** e
        k = (Xe + Ye) ** (1.0 / e)
        # distanza approssimata: (k - 1) / |grad k|
        kk = np.maximum(k, 1e-6) ** (e - 1)
        gx = np.where(X > 0, X ** (e - 1), 0.0) / rx / kk
        gy = np.where(Y2 > 0, Y2 ** (e - 1), 0.0) / ry / kk
        g = np.sqrt(gx * gx + gy * gy) + 1e-9
        d = (k - 1.0) / g
        d = np.where(k > 1.0, d, np.maximum(d, (k - 1.0) * np.minimum(rx, ry)))
        if self.tappo > 0:
            d = smax(d, self.t0 - t, self.tappo)
            d = smax(d, t - self.t1, self.tappo)
        return d


# ═════════════════════════ scheletro (perni delle parti) ═════════════════════════
CIMA = 1.807
PERNI = {
    'bacino': ((0.0, 0.0, 0.98), None),
    'busto': ((0.0, 0.0, 1.06), 'bacino'),
    'testa': ((0.0, 0.0, 1.54), 'busto'),
    'braccio.L': ((0.156, 0.0, 1.435), 'busto'),
    'avambraccio.L': ((0.181, 0.0, 1.148), 'braccio.L'),
    'mano.L': ((0.2, 0.0, 0.885), 'avambraccio.L'),
    'coscia.L': ((0.1, 0.0, 0.935), 'bacino'),
    'gamba.L': ((0.104, 0.0, 0.52), 'coscia.L'),
    'piede.L': ((0.106, 0.004, 0.105), 'gamba.L'),
}
PN = {k: np.array(v[0]) for k, v in PERNI.items()}
SPALLA, GOMITO, POLSO = PN['braccio.L'], PN['avambraccio.L'], PN['mano.L']
ANCA, GINOCCHIO, CAVIGLIA = PN['coscia.L'], PN['gamba.L'], PN['piede.L']
VITA, NUCA = PN['busto'], PN['testa']

# raggi delle sfere dei giunti (la fessura sta su queste sfere)
R_SPALLA, R_GOMITO, R_POLSO = 0.066, 0.038, 0.027
R_ANCA, R_GINOCCHIO, R_CAVIGLIA = 0.118, 0.054, 0.046
R_VITA, R_COLLO = 0.142, 0.05
FESSURA = 0.0024      # larghezza della fessura fra due parti
BORDO = 0.0022        # raggio dell'arrotondamento dei bordi dei gusci

# ═════════════════════════ il corpo (lato sinistro per gli arti; il destro è lo specchio) ═════════════════════════
# busto e bacino: t = z; cx = 0; raggi: fianco (fuori = dentro), davanti, dietro
TORSO = Loft([
    # z      cx   cy      fuori  dentro davanti dietro  e
    (0.776, 0.0, 0.000, 0.012, 0.012, 0.012, 0.012, 2.0),
    (0.795, 0.0, 0.004, 0.040, 0.040, 0.036, 0.046, 2.0),
    (0.825, 0.0, 0.010, 0.096, 0.096, 0.060, 0.076, 2.1),
    (0.870, 0.0, 0.016, 0.139, 0.139, 0.074, 0.094, 2.25),
    (0.920, 0.0, 0.016, 0.157, 0.157, 0.080, 0.098, 2.3),
    (0.970, 0.0, 0.010, 0.154, 0.154, 0.083, 0.092, 2.3),
    (1.020, 0.0, 0.002, 0.137, 0.137, 0.083, 0.078, 2.2),
    (1.070, 0.0, -0.004, 0.115, 0.115, 0.080, 0.066, 2.1),
    (1.110, 0.0, -0.007, 0.104, 0.104, 0.078, 0.062, 2.1),
    (1.160, 0.0, -0.009, 0.111, 0.111, 0.083, 0.067, 2.2),
    (1.220, 0.0, -0.010, 0.128, 0.128, 0.092, 0.078, 2.3),
    (1.280, 0.0, -0.009, 0.138, 0.138, 0.097, 0.087, 2.4),
    (1.340, 0.0, -0.005, 0.143, 0.143, 0.096, 0.094, 2.5),
    (1.400, 0.0, 0.000, 0.148, 0.148, 0.089, 0.095, 2.6),
    (1.440, 0.0, 0.008, 0.122, 0.122, 0.079, 0.086, 2.5),
    (1.468, 0.0, 0.012, 0.094, 0.094, 0.067, 0.074, 2.3),
    (1.495, 0.0, 0.014, 0.084, 0.084, 0.056, 0.062, 2.2),
    (1.515, 0.0, 0.012, 0.063, 0.063, 0.05, 0.056, 2.0),
    (1.537, 0.0, 0.010, 0.048, 0.048, 0.044, 0.05, 2.0),
], tappo=0.012)

SENO_C, SENO_R = V(0.062, -0.062, 1.3), V(0.057, 0.051, 0.055)
SENO_M = rot((0, 0, 1), 14) @ rot((1, 0, 0), -8)
GLUTEO_C, GLUTEO_R = V(0.067, 0.062, 0.866), V(0.082, 0.079, 0.092)
SCAPOLA_C, SCAPOLA_R = V(0.07, 0.07, 1.36), V(0.062, 0.03, 0.075)


def torso(p):
    d = TORSO(p)
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])        # simmetria
    d = smin(d, ellissoide(q, SENO_C, SENO_R, SENO_M), 0.045)
    d = smin(d, ellissoide(q, GLUTEO_C, GLUTEO_R), 0.05)
    d = smin(d, ellissoide(q, SCAPOLA_C, SCAPOLA_R), 0.04)
    # clavicole appena accennate
    d = smin(d, capsula(q, V(0.018, -0.046, 1.498), V(0.14, -0.03, 1.478), 0.009), 0.018)
    # incavo del collo: foro rotondo col bordo arrotondato (il colletto ha uno spessore vero, niente lama sottile)
    rc = np.sqrt(p[:, 0] ** 2 + (p[:, 1] - 0.004) ** 2)
    d = smax(d, -np.maximum(rc - 0.05, 1.497 - p[:, 2]), 0.007)
    return d


# gamba sinistra: t = z (asse verticale), cx assoluto in x, cy in y
GAMBA = Loft([
    # z      cx     cy      fuori  dentro davanti dietro  e
    (0.990, 0.098, 0.000, 0.068, 0.058, 0.068, 0.068, 2.0),
    (0.930, 0.100, 0.000, 0.077, 0.068, 0.076, 0.078, 2.0),
    (0.860, 0.102, 0.000, 0.076, 0.069, 0.075, 0.077, 2.0),
    (0.780, 0.103, -0.002, 0.072, 0.065, 0.073, 0.07, 2.0),
    (0.700, 0.103, -0.004, 0.066, 0.06, 0.068, 0.063, 2.0),
    (0.620, 0.103, -0.004, 0.061, 0.056, 0.062, 0.058, 2.0),
    (0.565, 0.104, -0.002, 0.053, 0.049, 0.055, 0.050, 2.0),
    (0.520, 0.104, 0.000, 0.048, 0.045, 0.050, 0.047, 2.0),
    (0.480, 0.104, 0.002, 0.047, 0.044, 0.047, 0.049, 2.0),
    (0.430, 0.104, 0.005, 0.051, 0.047, 0.044, 0.058, 2.0),
    (0.380, 0.104, 0.008, 0.053, 0.049, 0.042, 0.064, 2.0),
    (0.310, 0.105, 0.007, 0.047, 0.044, 0.039, 0.056, 2.0),
    (0.230, 0.106, 0.004, 0.039, 0.036, 0.034, 0.042, 2.0),
    (0.160, 0.106, 0.003, 0.033, 0.030, 0.030, 0.034, 2.0),
    (0.110, 0.106, 0.004, 0.032, 0.029, 0.031, 0.033, 2.0),
    (0.075, 0.106, 0.006, 0.030, 0.028, 0.030, 0.032, 2.0),
], o=(0, 0, 0), a=(0, 0, 1), ex=(1, 0, 0), tappo=0.01)


def gamba(p):
    """Gamba sinistra intera (coscia, ginocchio, polpaccio), senza il piede."""
    q = p - V(0, 0, 0)
    d = GAMBA(q)
    d = smin(d, ellissoide(p, V(0.104, -0.038, 0.532), V(0.03, 0.017, 0.036)), 0.02)      # rotula
    d = smin(d, ellissoide(p, V(0.117, -0.01, 0.76), V(0.05, 0.06, 0.13), rot((0, 1, 0), 4)), 0.04)   # quadricipite esterno
    return d


def piede(p):
    """Piede sinistro: scarpetta liscia del manichino con la suola piatta."""
    d = ellissoide(p, V(0.106, 0.034, 0.046), V(0.033, 0.036, 0.046))                 # tallone
    d = smin(d, ellissoide(p, V(0.108, -0.035, 0.042), V(0.039, 0.07, 0.041)), 0.04)  # arco
    d = smin(d, ellissoide(p, V(0.111, -0.128, 0.028), V(0.043, 0.066, 0.028)), 0.04)  # avampiede e dita
    d = smin(d, ellissoide(p, V(0.106, 0.004, 0.095), V(0.033, 0.034, 0.05)), 0.03)   # caviglia
    d = smax(d, -p[:, 2], 0.006)                                                      # suola piatta a z = 0
    return d


# braccio sinistro: dalla spalla al gomito, dal gomito al polso
A_BR = (GOMITO - SPALLA) / np.linalg.norm(GOMITO - SPALLA)
A_AV = (POLSO - GOMITO) / np.linalg.norm(POLSO - GOMITO)
L_BR = float(np.linalg.norm(GOMITO - SPALLA))
L_AV = float(np.linalg.norm(POLSO - GOMITO))
BRACCIO = Loft([
    # t      cx     cy     fuori  dentro davanti dietro  e
    (-0.02, 0.000, 0.000, 0.035, 0.032, 0.036, 0.036, 2.0),
    (0.040, 0.000, 0.000, 0.037, 0.034, 0.038, 0.039, 2.0),
    (0.120, 0.000, 0.000, 0.034, 0.031, 0.034, 0.036, 2.0),
    (0.200, 0.000, 0.000, 0.033, 0.03, 0.032, 0.034, 2.0),
    (0.260, 0.000, 0.000, 0.031, 0.029, 0.03, 0.031, 2.0),
    (L_BR + 0.012, 0.000, 0.000, 0.03, 0.028, 0.029, 0.03, 2.0),
], o=SPALLA, a=A_BR, ex=(1, 0, 0), tappo=0.008)
AVAMBRACCIO = Loft([
    (-0.012, 0.000, 0.000, 0.03, 0.028, 0.029, 0.031, 2.0),
    (0.040, 0.000, 0.002, 0.033, 0.03, 0.031, 0.032, 2.0),
    (0.090, 0.000, 0.000, 0.031, 0.028, 0.028, 0.028, 2.0),
    (0.160, 0.000, 0.000, 0.026, 0.024, 0.024, 0.024, 2.0),
    (0.220, 0.000, 0.000, 0.021, 0.02, 0.022, 0.022, 2.0),
    (L_AV + 0.008, 0.000, 0.000, 0.0175, 0.0165, 0.023, 0.023, 2.0),
], o=GOMITO, a=A_AV, ex=(1, 0, 0), tappo=0.008)
DELTOIDE_C, DELTOIDE_R = SPALLA + V(0.006, 0.0, -0.014), V(0.045, 0.048, 0.054)


def braccio(p):
    """Braccio sinistro: deltoide, braccio, avambraccio (la mano a parte)."""
    d = BRACCIO(p)
    d = smin(d, ellissoide(p, DELTOIDE_C, DELTOIDE_R), 0.03)
    d = smin(d, AVAMBRACCIO(p), 0.012)
    return d


# mano sinistra: pende col palmo verso la coscia (-x), le dita giù, il pollice davanti (-y)
DITA = [  # y della nocca, lunghezze delle falangi, raggio alla base
    (-0.0262, (0.042, 0.026, 0.021), 0.0093),
    (-0.0087, (0.046, 0.029, 0.022), 0.0096),
    (0.0088, (0.043, 0.027, 0.021), 0.0091),
    (0.0258, (0.034, 0.021, 0.019), 0.0081),
]
PIEGA_DITA = (10.0, 24.0, 16.0)        # gradi di piega di ogni falange verso il palmo (cumulati)


def falangi():
    """Segmenti delle dita e del pollice: (a, b, r1, r2, dorso) in coordinate del corpo (mano sinistra a riposo)."""
    segs = []
    base_z = POLSO[2] - 0.098
    for k, (y, L, r0) in enumerate(DITA):
        p = V(POLSO[0] + 0.001, y, base_z + 0.004 * abs(y) / 0.0265 * (1 if k in (0, 3) else 0))
        ang = 0.0
        apri = (k - 1.5) * 2.5        # dita appena aperte a ventaglio (gradi)
        r = r0
        for f, l in enumerate(L):
            ang += PIEGA_DITA[f]
            # direzione: giù, piegata verso il palmo (-x), aperta in y
            d = rot((0, 1, 0), ang) @ V(0, 0, -1)
            d = rot((1, 0, 0), apri) @ d
            b = p + d * l
            r2 = r * (0.86 if f < 2 else 0.8)
            segs.append((p.copy(), b.copy(), r, r2, d.copy(), (k, f)))
            p, r = b, r2
    # pollice: dalla base del palmo davanti, in avanti e in giù, piegato verso l'indice
    p = V(POLSO[0] - 0.005, -0.025, POLSO[2] - 0.03)
    dirs = [V(-0.33, -0.38, -0.86), V(-0.36, -0.16, -0.92), V(-0.3, 0.0, -0.95)]
    lens = (0.036, 0.03, 0.024)
    r = 0.0122
    for f, (d, l) in enumerate(zip(dirs, lens)):
        d = d / np.linalg.norm(d)
        b = p + d * l
        r2 = r * 0.84
        segs.append((p.copy(), b.copy(), r, r2, d, (4, f)))
        p, r = b, r2
    return segs


FALANGI = falangi()
PALMO_C = V(POLSO[0], 0.001, POLSO[2] - 0.053)
PALMO_B = V(0.0128, 0.036, 0.043)


MANO_S = 1.06


def mano(p):
    p = (p - POLSO) / MANO_S + POLSO
    return _mano(p) * MANO_S


def _mano(p):
    d = scatola(p, PALMO_C, PALMO_B, 0.0115)
    d = smin(d, ellissoide(p, PALMO_C + V(-0.004, 0.0, -0.03), V(0.012, 0.037, 0.014)), 0.01)     # nocche dal palmo
    d = smin(d, ellissoide(p, PALMO_C + V(-0.006, -0.018, -0.002), V(0.014, 0.02, 0.03)), 0.012)   # eminenza del pollice
    d = smin(d, ellissoide(p, POLSO + V(0, 0, -0.012), V(0.017, 0.025, 0.02)), 0.012)             # polso
    for a, b, r1, r2, _, _ in FALANGI:
        d = smin(d, cono(p, a, b, r1, r2), 0.005)
    return d


# testa e collo: uovo inclinato in avanti, collo scuro sottile con i tendini
TESTA_M = rot((1, 0, 0), 33)         # inclinazione dell'uovo (il mento avanti)
TESTA_S = 1.16                       # scala della testa intorno al collo
CRANIO_C, CRANIO_R = V(0.0, 0.014, 1.706), V(0.074, 0.098, 0.097)
VISO_C, VISO_R = V(0.0, -0.024, 1.646), V(0.049, 0.066, 0.07)
TESTA_O = V(0.0, 0.0, 1.6)
TESTA_D = V(0.0, 0.004, -0.016)      # spostamento della testa (più bassa: collo corto)


def testa(p):
    c0 = V(0, 0, 1.68)
    p = (p - TESTA_D - TESTA_O) / TESTA_S + TESTA_O
    q = (p - c0) @ TESTA_M.T + c0      # punti nel riferimento dell'uovo dritto
    d = ellissoide(q, CRANIO_C, CRANIO_R)
    d = smin(d, ellissoide(q, VISO_C, VISO_R), 0.06)
    return d * TESTA_S


def collo(p):
    d = cono(p, V(0, 0.01, 1.47), V(0, 0.0, 1.62), 0.04, 0.034)
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    d = smin(d, capsula(q, V(0.033, 0.008, 1.625), V(0.012, -0.034, 1.5), 0.0115), 0.012)    # tendini
    return d


# ═════════════════════════ componenti e corpo intero ═════════════════════════
def specchio(p):
    q = p.copy()
    q[:, 0] = -q[:, 0]
    return q


def componenti(p, lati=(1, -1)):
    """Distanze dei pezzi del corpo: torso, gamba/piede/braccio/mano per lato, testa, collo."""
    c = {'torso': torso(p), 'testa': testa(p), 'collo': collo(p), '_p': p}
    for s in lati:
        q = p if s > 0 else specchio(p)
        k = 'L' if s > 0 else 'R'
        c['gamba.' + k] = gamba(q)
        c['piede.' + k] = piede(q)
        c['braccio.' + k] = braccio(q)
        c['mano.' + k] = mano(q)
    return c


K_GAMBA, K_PIEDE, K_SPALLA, K_MANO = 0.035, 0.02, 0.04, 0.01


def arti(c):
    """Gambe (col piede) e braccia (con la mano) già raccordate al loro interno."""
    A = {}
    for k in ('L', 'R'):
        A['gamba.' + k] = smin(c['gamba.' + k], c['piede.' + k], K_PIEDE)
        A['braccio.' + k] = smin(c['braccio.' + k], c['mano.' + k], K_MANO)
    return A


def k_spalla(p, s):
    """Raccordo fra braccio e busto solo intorno alla spalla (pieno entro 6 cm dal perno, niente oltre 13 cm)."""
    q = p if s > 0 else specchio(p)
    d = lun(q - SPALLA)
    return K_SPALLA * np.clip((0.13 - d) / 0.07, 0.0, 1.0)


def corpo_da(c, p=None):
    """Corpo intero (senza testa e collo) dalle componenti; p serve per il raccordo locale delle spalle."""
    A = c.get('_arti') or arti(c)
    c['_arti'] = A
    d = smin(c['torso'], A['gamba.L'], K_GAMBA)
    d = smin(d, A['gamba.R'], K_GAMBA)
    if p is None:
        p = c['_p']
    d = smin_var(d, A['braccio.L'], k_spalla(p, 1))
    d = smin_var(d, A['braccio.R'], k_spalla(p, -1))
    return d


def testa_collo(c):
    """Testa e collo uniti con un piccolo raccordo (niente spigolo frastagliato sotto il mento)."""
    return smin(c['testa'], c['collo'], 0.01)


def corpo(p):
    c = componenti(p)
    return np.minimum(corpo_da(c), testa_collo(c))


# ═════════════════════════ le parti: regioni separate da giunti a sfera ═════════════════════════
def _piano(p, c, n):
    return (p - c) @ n


def regioni_lato(p, c, s):
    """Regioni (negative dentro) delle parti di un lato per i punti p; c = componenti. s = 1 sinistra, -1 destra."""
    q = p if s > 0 else specchio(p)
    k = 'L' if s > 0 else 'R'
    o = 'R' if s > 0 else 'L'
    A = c.get('_arti') or arti(c)
    c['_arti'] = A
    sp = lun(q - SPALLA) - R_SPALLA
    # più vicino a questo braccio che a tutto il resto (busto, gambe, altro braccio)
    resto_b = np.minimum(np.minimum(c['torso'], np.minimum(A['gamba.L'], A['gamba.R'])), A['braccio.' + o])
    br_vic = A['braccio.' + k] - resto_b
    braccio_tot = np.minimum(np.maximum(sp, -q[:, 0] + 0.06), br_vic)
    resto_g = np.minimum(np.minimum(c['torso'], np.minimum(A['braccio.L'], A['braccio.R'])), A['gamba.' + o])
    br_vic_g = A['gamba.' + k] - resto_g
    an = lun(q - ANCA) - R_ANCA
    gamba_tot = np.maximum(np.minimum(an, br_vic_g), -q[:, 0] + 0.002)            # solo dal proprio lato
    # gomito: sotto il piano del gomito e fuori dalla sfera → avambraccio (con la mano)
    sg = lun(q - GOMITO) - R_GOMITO
    sotto_g = _piano(q, GOMITO, A_BR) * -1.0          # negativo sotto il gomito
    avamb_tot = np.maximum(-sg, sotto_g)
    avamb_tot = np.maximum(avamb_tot, braccio_tot)
    spo = lun(q - POLSO) - R_POLSO
    sotto_p = -_piano(q, POLSO, A_AV)
    mano_tot = np.maximum(np.minimum(spo, sotto_p), braccio_tot)      # la mano: dentro la sfera del polso o sotto
    sgi = lun(q - GINOCCHIO) - R_GINOCCHIO
    sotto_gi = q[:, 2] - GINOCCHIO[2]
    gamba_sotto = np.maximum(np.maximum(-sgi, sotto_gi), gamba_tot)
    sca = lun(q - CAVIGLIA) - R_CAVIGLIA
    piede_tot = np.maximum(np.minimum(sca, q[:, 2] - CAVIGLIA[2]), gamba_tot)
    R = {}
    R['mano.' + k] = mano_tot
    R['avambraccio.' + k] = np.maximum(avamb_tot, -mano_tot)
    R['braccio.' + k] = np.maximum(np.maximum(braccio_tot, -avamb_tot), -mano_tot)
    R['piede.' + k] = piede_tot
    R['gamba.' + k] = np.maximum(gamba_sotto, -piede_tot)
    R['coscia.' + k] = np.maximum(np.maximum(gamba_tot, -gamba_sotto), -piede_tot)
    return R, braccio_tot, gamba_tot


def regioni(p, c=None):
    """Tutte le regioni delle 15 parti (negative dentro la regione)."""
    if c is None:
        c = componenti(p)
    R = {}
    fuori = None
    for s in (1, -1):
        Rl, bt, gt = regioni_lato(p, c, s)
        R.update(Rl)
        u = np.minimum(bt, gt)
        fuori = u if fuori is None else np.minimum(fuori, u)
    # testa e collo: la loro forma (non tagliata); il busto ha l'incavo del collo
    tc = testa_collo(c) - corpo_da(c, p)
    sc = lun(p - NUCA - V(0, 0.004, 0)) - R_COLLO
    R['testa'] = np.minimum(sc, np.maximum(tc, 1.585 - p[:, 2]))      # sotto il mento conta solo la sfera: bordo del colletto pulito
    resto = np.maximum(-fuori, -R['testa'])          # busto + bacino
    sv = lun(p - VITA) - R_VITA
    sopra = p[:, 2] - VITA[2]
    busto_r = np.maximum(np.maximum(-sv, -sopra), resto)
    R['busto'] = busto_r
    R['bacino'] = np.maximum(resto, -busto_r)
    return R


ORDINE = ['bacino', 'busto', 'testa', 'braccio.L', 'avambraccio.L', 'mano.L', 'braccio.R', 'avambraccio.R', 'mano.R',
          'coscia.L', 'gamba.L', 'piede.L', 'coscia.R', 'gamba.R', 'piede.R']


def _incavo(p, centro, d, r, prof):
    """Calotta sferica da togliere: incavo poco profondo di raggio r."""
    R = (r * r + prof * prof) / (2 * prof)
    return sfera(p, centro + d * (R - prof), R)


FORI = [  # propulsori nascosti (lato sinistro): centro sulla superficie, direzione della spinta, raggio, profondità
    ('palmo.L', 'mano.L', None, V(-1.0, 0.0, 0.0), 0.0105, 0.0022),
    ('suola.L', 'piede.L', V(0.108, -0.03, 0.0), V(0.0, 0.0, -1.0), 0.0165, 0.0026),
]


def _fori():
    out = []
    for nome, parte, c, d, r, pr in FORI:
        if c is None:      # al centro del palmo (mano scalata intorno al polso)
            c = POLSO + (PALMO_C + V(-PALMO_B[0], 0.0, -0.004) - POLSO) * MANO_S
        out.append((nome, parte, c, d, r, pr))
    return out


FORI = _fori()


def parte_sdf(p, nome, c=None):
    """Distanza del guscio di una parte: il corpo tagliato dalla sua regione, con la fessura e i bordi arrotondati."""
    if c is None:
        c = componenti(p)
    R = regioni(p, c)
    if nome == 'testa':
        base = testa_collo(c)
    else:
        base = corpo_da(c, p)
    d = smax(base, R[nome] + FESSURA * 0.5, BORDO)
    for _, parte, ce, dd, r, pr in FORI:
        if nome.split('.')[0] == parte.split('.')[0]:
            q = p if nome.endswith('.L') else specchio(p)
            d = smax(d, -_incavo(q, ce, dd, r, pr), 0.0012)
    return d


def tutte_parti(p):
    """Distanza di tutte le parti insieme (con le fessure), e l'indice della parte più vicina."""
    c = componenti(p)
    R = regioni(p, c)
    cb = corpo_da(c, p)
    tc = testa_collo(c)
    best = np.full(len(p), 1e9)
    idx = np.zeros(len(p), np.int32)
    for i, n in enumerate(ORDINE):
        base = tc if n == 'testa' else cb
        d = smax(base, R[n] + FESSURA * 0.5, BORDO)
        m = d < best
        best = np.where(m, d, best)
        idx = np.where(m, i, idx)
    return best, idx, cb, tc


# ═════════════════════════ materiali: pannelli, fasce e righe ═════════════════════════
# indici dei materiali (stesso ordine di androide.py)
BIA, GRI, RIG, MAN, UGE, FUL, LAC, GRM = range(8)   # bianco, grigio dei giunti, riga, mano, fondo del propulsore, fuliggine, lacci, grigio medio
TESTA_C = V(0.0, 0.008, 1.686)                  # centro per le righe della testa (proiezione sferica)


def catmull(pts, chiusa=False, passo=0.003, scala=(1.0, 1.0)):
    """Curva liscia (Catmull-Rom) per i punti 2D, campionata fitta."""
    P = np.asarray(pts, float)
    n = len(P)
    out = []
    nseg = n if chiusa else n - 1
    for i in range(nseg):
        p0 = P[(i - 1) % n] if (chiusa or i > 0) else 2 * P[0] - P[1]
        p1, p2 = P[i], P[(i + 1) % n]
        p3 = P[(i + 2) % n] if (chiusa or i + 2 < n) else 2 * P[-1] - P[-2]
        L = math.hypot((p2[0] - p1[0]) * scala[0], (p2[1] - p1[1]) * scala[1])
        k = max(2, int(math.ceil(L / passo)))
        for j in range(k):
            t = j / k
            t2, t3 = t * t, t * t * t
            out.append(0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    if not chiusa:
        out.append(P[-1])
    else:
        out.append(out[0])
    return np.array(out)


# assi degli arti per le proiezioni (θ, t): θ = 0 fuori (+x), -90 davanti, +90 dietro
ASSI = {
    'braccio': (SPALLA, A_BR),
    'avambraccio': (GOMITO, A_AV),
    'coscia': (ANCA, (GINOCCHIO - ANCA) / np.linalg.norm(GINOCCHIO - ANCA)),
    'gamba': (GINOCCHIO, (CAVIGLIA - GINOCCHIO) / np.linalg.norm(CAVIGLIA - GINOCCHIO)),
}


def _base_asse(a):
    a = np.asarray(a, float)
    ex = np.array([1.0, 0, 0]) - a * a[0]
    ex /= np.linalg.norm(ex)
    ey = np.cross(a, ex)
    if ey[1] < 0:
        ey = -ey
    return ex, ey


def _fuori(fn, O, D, rmax=0.4):
    """Dal punto interno O lungo D fino alla superficie (primo passaggio da dentro a fuori), poi bisezione."""
    n = len(O)
    t = np.full(n, 0.0)
    f = fn(O)
    dentro_t = np.zeros(n)
    fuori_t = np.full(n, rmax)
    attivi = np.arange(n)
    for _ in range(400):
        if len(attivi) == 0:
            break
        tt = t[attivi] + np.maximum(np.abs(f[attivi]) * 0.8, 0.0015)
        ff = fn(O[attivi] + D[attivi] * tt[:, None])
        usc = ff > 0
        dentro_t[attivi[~usc]] = tt[~usc]
        fuori_t[attivi[usc]] = tt[usc]
        t[attivi] = tt
        f[attivi] = ff
        attivi = attivi[(~usc) & (tt < rmax)]
    a, b = dentro_t, fuori_t
    for _ in range(30):
        m = 0.5 * (a + b)
        fm = fn(O + D * m[:, None])
        a = np.where(fm < 0, m, a)
        b = np.where(fm < 0, b, m)
    return O + D * (0.5 * (a + b))[:, None]


def _dentro(fn, O, D, tmax=2.0):
    """Dal punto esterno O lungo D fino alla superficie (sphere tracing)."""
    t = np.zeros(len(O))
    for _ in range(300):
        d = fn(O + D * t[:, None])
        t += np.maximum(d * 0.9, 0.0)
        if np.all(d < 2e-5):
            break
    return O + D * t[:, None]


def proietta(tipo, pts):
    """Punti 2D di una curva → punti sulla superficie del corpo (3D)."""
    P = np.asarray(pts, float)
    n = len(P)
    if tipo in ('F', 'B'):
        s = -1.0 if tipo == 'F' else 1.0
        O = np.stack([P[:, 0], np.full(n, s * 0.6), P[:, 1]], 1)
        D = np.tile(V(0, -s, 0), (n, 1))
        return _dentro(corpo, O, D)
    if tipo == 'T':
        th = np.radians(P[:, 0])
        O = np.stack([np.zeros(n), np.zeros(n), P[:, 1]], 1)
        D = np.stack([np.cos(th), np.sin(th), np.zeros(n)], 1)
        return _fuori(lambda q: corpo_da(componenti(q), q), O, D)
    if tipo == 'H':
        az, el = np.radians(P[:, 0]), np.radians(P[:, 1])
        O = np.tile(TESTA_C, (n, 1))
        D = np.stack([np.cos(el) * np.cos(az), np.cos(el) * np.sin(az), np.sin(el)], 1)
        return _fuori(testa, O, D, 0.2)
    o, a = ASSI[tipo]
    ex, ey = _base_asse(a)
    th = np.radians(P[:, 0])
    O = o[None, :] + a[None, :] * P[:, 1:2]
    D = np.cos(th)[:, None] * ex[None, :] + np.sin(th)[:, None] * ey[None, :]
    return _fuori(lambda q: corpo_da(componenti(q), q), O, D, 0.2)


# righe incise: (proiezione, punti 2D, chiusa, mezza larghezza, materiale, profondità, specchio)
RIGHE_DEF = [
    # ── petto: medaglione ovale sullo sterno, linee sotto il seno, bordi della corazza dal collo ai fianchi
    ('F', [(0, 1.378), (0.037, 1.37), (0.056, 1.344), (0.059, 1.308), (0.05, 1.272), (0.028, 1.249), (0, 1.242),
           (-0.028, 1.249), (-0.05, 1.272), (-0.059, 1.308), (-0.056, 1.344), (-0.037, 1.37)], True, 0.0034, RIG, 0.0019, False),
    ('F', [(-0.12, 1.2), (-0.098, 1.218), (-0.072, 1.226), (-0.05, 1.224), (-0.028, 1.228), (-0.012, 1.236), (0, 1.242),
           (0.012, 1.236), (0.028, 1.228), (0.05, 1.224), (0.072, 1.226), (0.098, 1.218), (0.12, 1.2)], False, 0.0034, RIG, 0.0019, False),
    ('F', [(0.036, 1.5), (0.066, 1.466), (0.1, 1.425), (0.124, 1.37), (0.135, 1.305), (0.13, 1.245), (0.115, 1.18),
           (0.104, 1.12), (0.106, 1.06), (0.12, 1.0)], False, 0.0032, RIG, 0.0018, True),
    ('F', [(0.0, 1.452), (0.016, 1.474), (0.03, 1.5)], False, 0.0024, RIG, 0.0014, True),
    # ── addome: pannello centrale verso l'inguine, linee orizzontali
    ('F', [(0.045, 1.2), (0.048, 1.13), (0.044, 1.05), (0.034, 0.97), (0.02, 0.885), (0.008, 0.815)], False, 0.0025, RIG, 0.0015, True),
    ('F', [(-0.1, 1.118), (-0.05, 1.103), (0, 1.099), (0.05, 1.103), (0.1, 1.118)], False, 0.0024, RIG, 0.0014, False),
    # ── schiena: ferro di cavallo sulle scapole, sfiati, spina
    ('B', [(0.07, 1.455), (0.1, 1.41), (0.112, 1.34), (0.1, 1.27), (0.07, 1.22), (0.035, 1.196), (0, 1.19), (-0.035, 1.196),
           (-0.07, 1.22), (-0.1, 1.27), (-0.112, 1.34), (-0.1, 1.41), (-0.07, 1.455)], False, 0.0032, RIG, 0.0018, False),
    ('B', [(0.0, 1.43), (0.035, 1.415), (0.058, 1.37), (0.062, 1.31), (0.048, 1.262), (0.022, 1.238), (0, 1.232), (-0.022, 1.238),
           (-0.048, 1.262), (-0.062, 1.31), (-0.058, 1.37), (-0.035, 1.415)], True, 0.0024, RIG, 0.0014, False),
    ('B', [(0.074, 1.352), (0.088, 1.352)], False, 0.0016, RIG, 0.0012, True),
    ('B', [(0.074, 1.343), (0.088, 1.343)], False, 0.0016, RIG, 0.0012, True),
    ('B', [(0.0, 1.21), (0.0, 1.12)], False, 0.0022, RIG, 0.0014, False),
    # ── glutei: righe sotto i glutei e sui fianchi
    ('B', [(0.012, 0.8), (0.05, 0.79), (0.1, 0.8), (0.145, 0.83)], False, 0.0026, RIG, 0.0015, True),
    # ── testa: righe che dal pannello del viso girano verso la nuca
    ('H', [(-80, 44), (-58, 40), (-36, 30), (-24, 14), (-22, -4), (-30, -24), (-46, -40), (-62, -48)], False, 0.0022, RIG, 0.0012, True),
    ('H', [(-30, 26), (0, 22), (35, 10), (65, -8), (85, -26), (90, -40)], False, 0.0024, RIG, 0.0013, True),
    ('H', [(-26, -20), (5, -24), (40, -30), (70, -40)], False, 0.0022, RIG, 0.0012, True),
    # ── braccia, gambe
    ('avambraccio', [(-70, 0.03), (-40, 0.1), (-30, 0.17), (-50, 0.22)], False, 0.0018, RIG, 0.0011, True),
    ('coscia', [(-150, 0.13), (-115, 0.2), (-80, 0.28), (-55, 0.35), (-45, 0.39)], False, 0.0018, RIG, 0.0011, True),
    ('coscia', [(55, 0.2), (85, 0.25), (120, 0.25)], False, 0.0018, RIG, 0.0011, True),
    ('gamba', [(-75, 0.07), (-90, 0.18), (-95, 0.3), (-80, 0.36)], False, 0.0018, RIG, 0.0011, True),
    ('gamba', [(30, 0.06), (70, 0.12), (110, 0.14)], False, 0.0018, RIG, 0.0011, True),
]

# pannelli scuri (regioni piene): (proiezione, poligono 2D, materiale, profondità, specchio, parti)
ZONE_DEF = [
    # fianchi della schiena scuri (a clessidra) dall'ascella ai reni
    ('T', [(8, 1.372), (22, 1.40), (34, 1.395), (40, 1.34), (46, 1.27), (54, 1.2), (64, 1.135), (76, 1.08), (84, 1.05),
           (80, 1.035), (68, 1.07), (56, 1.12), (44, 1.19), (32, 1.27), (22, 1.33), (12, 1.35)], GRI, 0.0012, True, ('busto', 'bacino')),
    # nuca: V scura sotto il cranio
    ('H', [(62, -8), (90, 2), (118, -8), (112, -30), (96, -44), (84, -44), (68, -30)], GRM, 0.001, False, ('testa',)),
    # pannello del viso: goccia scura sui lati della testa
    ('H', [(-80, 44), (-58, 40), (-36, 30), (-24, 14), (-22, -4), (-30, -24), (-46, -40), (-62, -48), (-58, -36),
           (-48, -20), (-44, -2), (-48, 16), (-62, 32)], GRM, 0.0012, True, ('testa',)),
]


def _dist_seg(P, A, B):
    """Distanza dei punti P (n,3) dai segmenti A→B (m,3): matrice n×m."""
    AB = B - A
    L2 = np.maximum(np.einsum('ij,ij->i', AB, AB), 1e-14)
    AP = P[:, None, :] - A[None, :, :]
    t = np.clip(np.einsum('nmk,mk->nm', AP, AB) / L2[None, :], 0, 1)
    Q = A[None, :, :] + t[..., None] * AB[None, :, :]
    return np.sqrt(np.sum((P[:, None, :] - Q) ** 2, axis=2))


class Riga:
    def __init__(self, pts3, w, mat, prof):
        self.p = pts3
        self.w, self.mat, self.prof = w, mat, prof
        self.lo = pts3.min(0) - 0.03
        self.hi = pts3.max(0) + 0.03

    def dist(self, P):
        out = np.full(len(P), 1.0)
        m = np.all((P >= self.lo) & (P <= self.hi), axis=1)
        idx = np.where(m)[0]
        A, B = self.p[:-1], self.p[1:]
        for s in range(0, len(idx), 4000):
            sub = idx[s:s + 4000]
            out[sub] = _dist_seg(P[sub], A, B).min(1)
        return out


_RIGHE = None


def righe():
    """Le righe proiettate sul corpo (calcolate una volta sola), con lo specchio per il lato destro."""
    global _RIGHE
    if _RIGHE is None:
        _RIGHE = []
        for tipo, pts, chiusa, w, mat, prof, sp in RIGHE_DEF:
            if tipo in ('F', 'B'):
                c2 = catmull(pts, chiusa, 0.003)
            elif tipo in ('T', 'H') or tipo in ASSI:
                sc = (math.radians(1) * (0.12 if tipo == 'T' else 0.09 if tipo == 'H' else 0.045), 1.0)
                if tipo == 'H':
                    sc = (math.radians(1) * 0.09, math.radians(1) * 0.09)
                c2 = catmull(pts, chiusa, 0.003, sc)
            p3 = proietta(tipo, c2)
            _RIGHE.append(Riga(p3, w, mat, prof))
            if sp:
                q = p3.copy()
                q[:, 0] = -q[:, 0]
                _RIGHE.append(Riga(q, w, mat, prof))
    return _RIGHE


def _poli2d(Q, poly):
    """Distanza con segno (negativa dentro) dei punti 2D Q dal poligono chiuso."""
    Pp = np.asarray(poly, float)
    A, B = Pp, np.roll(Pp, -1, axis=0)
    AB = B - A
    L2 = np.maximum(np.sum(AB * AB, 1), 1e-14)
    AQ = Q[:, None, :] - A[None]
    t = np.clip(np.einsum('nmk,mk->nm', AQ, AB) / L2[None], 0, 1)
    C = A[None] + t[..., None] * AB[None]
    d = np.sqrt(np.sum((Q[:, None, :] - C) ** 2, 2)).min(1)
    # dentro: numero di attraversamenti
    y = Q[:, 1:2]
    c1 = (A[None, :, 1] > y) != (B[None, :, 1] > y)
    xint = A[None, :, 0] + (y - A[None, :, 1]) * (B[None, :, 0] - A[None, :, 0]) / np.where(np.abs(AB[None, :, 1]) < 1e-12, 1e-12, AB[None, :, 1])
    dentro = (np.sum(c1 & (Q[:, 0:1] < xint), 1) % 2) == 1
    return np.where(dentro, -d, d)


def coord2d(tipo, P):
    """Coordinate 2D (in metri circa) dei punti nella proiezione di una zona."""
    if tipo == 'T':
        th = np.degrees(np.arctan2(P[:, 1], P[:, 0]))
        return np.stack([th * math.radians(1) * 0.12, P[:, 2]], 1), (math.radians(1) * 0.12, 1.0)
    if tipo == 'H':
        q = P - TESTA_C
        az = np.degrees(np.arctan2(q[:, 1], q[:, 0]))
        el = np.degrees(np.arcsin(np.clip(q[:, 2] / np.maximum(lun(q), 1e-9), -1, 1)))
        k = math.radians(1) * 0.09
        return np.stack([az * k, el * k], 1), (k, k)
    raise ValueError(tipo)


def zona(tipo, poly, P):
    Q, sc = coord2d(tipo, P)
    pp = np.asarray(poly, float) * np.asarray(sc)[None, :]
    return _poli2d(Q, pp)


def materiali(P, N, parte, solo_base=False):
    """Materiale di ogni punto della superficie (parte = indice in ORDINE). Restituisce anche la profondità del solco."""
    n = len(P)
    mat = np.full(n, BIA, np.int32)
    prof = np.zeros(n)
    nomi = np.array(ORDINE)[parte]
    c = componenti(P)
    cb = corpo_da(c, P)
    tc = testa_collo(c)
    # base: mani scure, collo scuro
    mano = np.char.startswith(nomi, 'mano')
    mat[mano] = MAN
    is_t = nomi == 'testa'
    collo = is_t & (c['collo'] < c['testa'] - 0.0005)
    mat[collo] = GRI
    nuca = collo & (P[:, 1] > 0.012 + 0.0 * P[:, 2]) & (np.abs(P[:, 0]) < 0.022) & (P[:, 2] > 1.5)
    mat[nuca] = BIA
    # specchio per le zone e i giunti del lato destro
    Pl = P.copy()
    destra = np.char.endswith(nomi, '.R')
    Pl[destra, 0] = -Pl[destra, 0]
    q = Pl.copy()
    q[:, 0] = np.abs(q[:, 0])
    # giunti scuri: gomito (sul braccio), ginocchio (sulla coscia), caviglia (sul piede), fascia del braccio, polso
    br = np.char.startswith(nomi, 'braccio')
    av = np.char.startswith(nomi, 'avambraccio')
    co = np.char.startswith(nomi, 'coscia')
    pi = np.char.startswith(nomi, 'piede')
    tb = (Pl - SPALLA) @ A_BR
    mat[br & (lun(Pl - GOMITO) < R_GOMITO)] = GRI
    mat[br & (tb > L_BR - 0.062)] = GRI
    ta = (Pl - GOMITO) @ A_AV
    mat[av & (ta > L_AV - 0.034) & (ta < L_AV - 0.01)] = GRI
    mat[co & (lun(Pl - GINOCCHIO) < R_GINOCCHIO)] = GRI
    mat[pi & (lun(Pl - CAVIGLIA) < R_CAVIGLIA)] = GRI
    mat[pi & (Pl[:, 2] < 0.012)] = GRI                                  # suola
    # fessura della spalla larga e scura
    fs = (np.abs(lun(Pl - SPALLA) - R_SPALLA) < 0.0055) & (c['torso'] < 0.012)
    mat[(br | np.isin(nomi, ['busto'])) & fs & (Pl[:, 2] > 1.3)] = GRI
    # fascia scura dell'inguine (sul lato della coscia, davanti)
    dA = lun(Pl - ANCA)
    mat[co & (dA > R_ANCA - 0.007) & (dA < R_ANCA + 0.001) & (Pl[:, 1] < 0.02)] = GRI
    # zone
    for tipo, poly, m, pr, sp, parti in ZONE_DEF:
        sel = np.isin(nomi, [x for x in ORDINE if x.split('.')[0] in parti])
        if not sel.any():
            continue
        Pz = q[sel] if sp else P[sel]
        dz = zona(tipo, poly, Pz)
        idx = np.where(sel)[0][dz < 0]
        mat[idx] = m
        prof[idx] = np.maximum(prof[idx], pr)
    # lacci dei reni: chevron chiari su fondo scuro
    larg = 0.012 + (P[:, 2] - 0.985) * 0.2
    lz = (np.abs(P[:, 0]) < larg) & (P[:, 2] > 0.985) & (P[:, 2] < 1.13) & (P[:, 1] > 0.02) & np.isin(nomi, ['busto', 'bacino'])
    ch = np.mod((P[:, 2] + 1.25 * np.abs(P[:, 0])) / 0.0105, 1.0) < 0.42
    mat[lz] = GRI
    mat[lz & ch & (np.abs(P[:, 0]) > 0.003)] = LAC
    prof[lz] = 0.0022
    if not solo_base:
        for r in righe():
            d = r.dist(P)
            m = d < r.w
            m &= ~mano
            mat[m] = r.mat
            prof[m] = np.maximum(prof[m], r.prof)
    # mani: piastre bianche sul dorso delle falangi e del palmo
    if mano.any():
        im = np.where(mano)[0]
        Pm = (Pl[im] - POLSO) / MANO_S + POLSO
        Nm = N[im].copy()
        Nm[destra[im], 0] = -Nm[destra[im], 0]
        bianco = np.zeros(len(im), bool)
        for a, b, r1, r2, d, (k, f) in FALANGI:
            ab = b - a
            t = np.clip(((Pm - a) @ ab) / (ab @ ab), -1, 2)
            rad = lun(Pm - (a + t[:, None] * ab))
            dorso = (Nm @ V(1, 0, 0)) > 0.25 if k < 4 else (Nm @ V(0.4, -0.6, 0.2)) > 0.2
            bianco |= (t > 0.2) & (t < 0.8) & (rad < max(r1, r2) * 1.35) & dorso
        dp = (Pm - PALMO_C)
        bianco |= (Nm[:, 0] > 0.55) & ((dp[:, 1] / 0.022) ** 2 + ((dp[:, 2] + 0.012) / 0.026) ** 2 < 1.0)
        mat[im[bianco]] = BIA
    # tagli (facce dentro il corpo originale): scuri
    base = np.where(is_t, tc, cb)
    mat[base < -0.0006] = GRI
    # propulsori nascosti: anello scuro e fondo che si accende
    for _, parte, ce, dd, r, pr in FORI:
        sel = np.char.startswith(nomi, parte.split('.')[0])
        if not sel.any():
            continue
        w = Pl - ce
        ax = w @ dd
        rad = lun(w - ax[:, None] * dd[None, :])
        vic = sel & (ax > -0.006) & (ax < 0.004)
        mat[vic & (rad < r * 1.08)] = GRI
        mat[vic & (rad < r * 0.74)] = UGE
        prof[vic & (rad < r * 1.08)] = 0.0
    return mat, prof
