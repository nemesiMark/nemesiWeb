# Mondi — il pilota del Game Mode (dalla 3.90): personaggio originale di Nemesi in armatura (grafite satinata, piastre bianco
# perla, visiera scura a fascia unica, luci verdi #CDFD67, simbolo di Nemesi sul petto) con i propulsori nei palmi e sotto gli stivali.
# Tutto da script in Blender: ogni parte del corpo è un oggetto con l'origine nel suo giunto (bacino, busto, testa, braccia,
# avambracci, mani, cosce, gambe con gli stivali), così in pagina mondi/gioco.js lo muove come un manichino (pose calcolate a ogni
# fotogramma). I punti dei propulsori (palmi e suole) si salvano con la direzione della spinta.
#
# Uso (dalla cartella mondi/blender):
#   B=/Applications/Blender.app/Contents/MacOS/Blender
#   $B -b --factory-startup --python pilota.py -- out=../pilota.bin [anteprima=/tmp/pilota] [campioni=64] [viste=tre,volo]
# Con anteprima= salva anche i render di prova (Cycles): davanti di tre quarti, di lato, dietro e in posa di volo.
#
# Formato di pilota.bin (little endian, sezioni allineate a 4 byte dall'inizio del file, come nomi.bin):
#   'PILO', uint32 versione, uint32 materiali, uint32 parti, uint32 punti, float32 altezza (metri, dalle suole alla cima del casco)
#   materiali: 8 float32 ciascuno: colore lineare r g b, metallo, ruvidità, emissione, tipo (0 pieno, 1 vetro, 2 ugello), riservato
#   parti: uint8 lunghezza + nome + riempimento, int32 genitore (-1 = radice), float32 perno[3] (coordinate di Three, posa a riposo),
#          float32 min[3] max[3] (scatola dei vertici rispetto al perno), uint32 vertici, uint32 indici,
#          posizioni uint16×3, normali int8×3, materiale uint8, riempimento, indici uint16 (uint32 oltre 65535), riempimento
#   punti: uint8 lunghezza + nome + riempimento, int32 parte, float32 posizione[3] (rispetto al perno), direzione[3]
# Assi: Blender (x, y, z), z in alto, il pilota guarda verso -y  →  Three (x, z, -y): y in alto, guarda verso +z.
# La sinistra del pilota è +x; le parti di destra sono lo specchio di quelle di sinistra.
import bpy, math, os, struct, sys
import numpy as np
from mathutils import Vector, Matrix

QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, QUI)
from comune import argomenti, svuota, cycles  # noqa

A = argomenti()
OUT = os.path.abspath(A.get('out', os.path.join(QUI, '..', 'pilota.bin')))
ANTEPRIMA = A.get('anteprima', '')
CAMPIONI = int(A.get('campioni', '64'))
VISTE = A.get('viste', 'tre,lato,dietro,volo').split(',')
MANO = 1.2           # scala delle mani
LISCIO = 40          # gradi: sotto quest'angolo le facce si raccordano (normali lisce), sopra lo spigolo resta vivo
ALTEZZA = 1.863      # suole → cima del casco (metri); in pagina si scala all'altezza del pilota nel gioco


def hex_lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


# nome, colore (sRGB), metallo, ruvidità, emissione, tipo (0 pieno, 1 vetro della visiera, 2 ugello: si accende con la spinta)
MATERIALI = [
    ('corazza', '#363B45', 0.72, 0.34, 0.0, 0),
    ('piastra', '#E8E6E1', 0.0, 0.27, 0.0, 0),
    ('tuta', '#17191E', 0.2, 0.66, 0.0, 0),
    ('metallo', '#A9B0BA', 1.0, 0.22, 0.0, 0),
    ('visiera', '#040507', 0.0, 0.05, 0.0, 1),
    ('luce', '#CDFD67', 0.0, 0.4, 6.0, 0),
    ('ugello', '#CDFD67', 0.3, 0.3, 3.0, 2),
    ('solco', '#0B0C0F', 0.4, 0.55, 0.0, 0),
]
MI = {m[0]: i for i, m in enumerate(MATERIALI)}


# ═════════════════════════ geometria: pezzi, sezioni, ellissoidi ═════════════════════════
class Pezzo:
    """Vertici e facce (con il loro materiale) in coordinate di Blender; alla fine ogni parte diventa una mesh."""

    def __init__(self):
        self.v = []
        self.f = []   # (indici, materiale)

    def vert(self, p):
        self.v.append(Vector(p))
        return len(self.v) - 1

    def aggiungi(self, altro, M=None):
        base = len(self.v)
        flip = M is not None and M.to_3x3().determinant() < 0
        for p in altro.v:
            self.v.append(M @ p if M is not None else p.copy())
        for idx, m in altro.f:
            idx2 = tuple(i + base for i in idx)
            self.f.append((idx2[::-1] if flip else idx2, m))
        return self

    def trasformato(self, M):
        return Pezzo().aggiungi(self, M)

    def orienta(self):
        """Facce verso l'esterno: se il volume viene negativo le gira tutte (i pezzi sono chiusi)."""
        if not self.f:
            return self
        c = sum(self.v, Vector()) / len(self.v)
        vol = 0.0
        for idx, _ in self.f:
            p0 = self.v[idx[0]] - c
            for k in range(1, len(idx) - 1):
                vol += p0.dot((self.v[idx[k]] - c).cross(self.v[idx[k + 1]] - c))
        if vol < 0:
            self.f = [(idx[::-1], m) for idx, m in self.f]
        return self


def se(a, rx, ry, e):
    """Punto della superellisse: e = 2 ellisse, più alto = più squadrata."""
    c, s = math.cos(a), math.sin(a)
    return rx * math.copysign(abs(c) ** (2.0 / e), c), ry * math.copysign(abs(s) ** (2.0 / e), s)


DEF = {'rx': 0.0, 'ry': 0.0, 'e': 2.0, 'cx': 0.0, 'cy': 0.0}


def pt(u, v, w, asse):
    return (u, v, w) if asse == 'z' else (u, w, v)


def interp(sez, w):
    for s0, s1 in zip(sez, sez[1:]):
        if (s0['w'] - w) * (s1['w'] - w) <= 0 and s0['w'] != s1['w']:
            t = (w - s0['w']) / (s1['w'] - s0['w'])
            s = {k: s0[k] + (s1[k] - s0[k]) * t for k in DEF}
            s['w'] = w
            return s
    raise ValueError('quota fuori dalle sezioni: %r' % w)


def loft(sezioni, n=32, mat=0, tagli=(), forma=None, asse='z', tappi=(True, True)):
    """Superficie per sezioni (superellissi) lungo l'asse: ogni sezione ha w (quota), rx, ry, e, cx, cy.
    tagli: quote in cui aggiungere una sezione (i cambi di materiale cadono proprio lì).
    mat: indice o funzione (centro della faccia, angolo, numero della fascia) → indice.
    forma: funzione (angolo, quota) → fattore del raggio (gobbe, visiera)."""
    sez = [dict(DEF, **s) for s in sezioni]
    if tagli:
        for w in tagli:
            if not any(abs(s['w'] - w) < 1e-7 for s in sez):
                sez.append(interp(sorted(sez, key=lambda s: s['w']), w))
        sez.sort(key=lambda s: s['w'])
    P = Pezzo()
    anelli = []
    for s in sez:
        if s['rx'] <= 1e-7 and s['ry'] <= 1e-7:
            anelli.append([P.vert(pt(s['cx'], s['cy'], s['w'], asse))])
            continue
        an = []
        for j in range(n):
            a = 2 * math.pi * j / n
            u, v = se(a, s['rx'], s['ry'], s['e'])
            if forma:
                f = forma(a, s['w'])
                u *= f
                v *= f
            an.append(P.vert(pt(u + s['cx'], v + s['cy'], s['w'], asse)))
        anelli.append(an)
    for i in range(len(anelli) - 1):
        A0, A1 = anelli[i], anelli[i + 1]
        if len(A0) == 1 and len(A1) == 1:
            continue
        for j in range(n):
            j1 = (j + 1) % n
            if len(A0) == 1:
                q = [A0[0], A1[j1], A1[j]]
            elif len(A1) == 1:
                q = [A0[j], A0[j1], A1[0]]
            else:
                q = [A0[j], A0[j1], A1[j1], A1[j]]
            c = sum((P.v[k] for k in q), Vector()) / len(q)
            a = 2 * math.pi * (j + 0.5) / n
            P.f.append((tuple(q), mat(c, a, i) if callable(mat) else mat))
    for fine, an in ((0, anelli[0]), (1, anelli[-1])):
        if tappi[fine] and len(an) > 1:
            c = sum((P.v[k] for k in an), Vector()) / len(an)
            ci = P.vert(c)
            m = mat(c, 0.0, -1 if fine == 0 else len(anelli)) if callable(mat) else mat
            for j in range(n):
                j1 = (j + 1) % n
                P.f.append(((ci, an[j1], an[j]) if fine == 0 else (ci, an[j], an[j1]), m))
    return P.orienta()


def ellissoide(c, r, e=(2.0, 2.0), n=(20, 10), mat=0, M=None, tagli=()):
    """Superellissoide di semiassi r: e[0] esponente intorno, e[1] lungo i meridiani (2 = ellissoide, più alti = scatola smussata).
    Il materiale (se è una funzione) riceve il centro della faccia in coordinate locali. M: rotazione locale prima di spostarlo in c."""
    rx, ry, rz = r
    sez = []
    for i in range(n[1] + 1):
        phi = -math.pi / 2 + math.pi * i / n[1]
        cp, sp = math.cos(phi), math.sin(phi)
        fx = abs(cp) ** (2.0 / e[1]) if i not in (0, n[1]) else 0.0
        fz = math.copysign(abs(sp) ** (2.0 / e[1]), sp)
        sez.append({'w': rz * fz, 'rx': rx * fx, 'ry': ry * fx, 'e': e[0]})
    P = loft(sez, n[0], mat, tagli=tagli, tappi=(False, False))
    T = Matrix.Translation(Vector(c)) @ (M if M is not None else Matrix.Identity(4))
    return P.trasformato(T).orienta()


def ruota(gradi, asse, centro=(0, 0, 0)):
    c = Vector(centro)
    return Matrix.Translation(c) @ Matrix.Rotation(math.radians(gradi), 4, asse) @ Matrix.Translation(-c)


def superficie(sezioni, w, a, forma=None):
    """Punto della superficie di un loft lungo z, con i versori: intorno (t), lungo l'asse (b), fuori (n)."""
    sez = [dict(DEF, **s) for s in sezioni]

    def p(a, w):
        s = interp(sez, w)
        u, v = se(a, s['rx'], s['ry'], s['e'])
        if forma:
            f = forma(a, w)
            u *= f
            v *= f
        return Vector((u + s['cx'], v + s['cy'], w))
    p0 = p(a, w)
    t = (p(a + 1e-3, w) - p(a - 1e-3, w)).normalized()
    b = (p(a, w + 1e-3) - p(a, w - 1e-3)).normalized()
    n = t.cross(b).normalized()
    b = n.cross(t).normalized()
    return p0, t, b, n


def placca(sup, du, dv, r, mat, gradi=0.0, e=(4.0, 4.0), n=(12, 6), sopra=0.0):
    """Pezzo appoggiato su una superficie (punto e versori da superficie()): r = mezza larghezza (intorno), mezzo spessore
    (fuori), mezza altezza (lungo l'asse); du, dv spostano sul piano tangente, gradi lo gira intorno alla normale."""
    p, t, b, nn = sup
    base = Matrix((t, nn, b)).transposed().to_4x4()
    c = p + t * du + b * dv + nn * (r[1] * 0.35 + sopra)
    M = Matrix.Translation(c) @ base @ Matrix.Rotation(math.radians(gradi), 4, 'Y')
    return ellissoide((0, 0, 0), r, e, n, mat).trasformato(M).orienta()


def ugello(c, d, r):
    """Propulsore: bordo di metallo con il labbro, parete interna e fondo che si accende (materiale 'ugello').
    Costruito lungo z con la bocca verso -z, poi girato verso la direzione della spinta d e portato in c (centro della bocca)."""
    prof = r * 0.55
    sez = [
        {'w': prof, 'rx': r * 0.9, 'ry': r * 0.9},
        {'w': 0.0, 'rx': r * 1.08, 'ry': r * 1.08},
        {'w': -r * 0.12, 'rx': r * 1.04, 'ry': r * 1.04},
        {'w': -r * 0.16, 'rx': r * 0.88, 'ry': r * 0.88},
        {'w': -r * 0.02, 'rx': r * 0.76, 'ry': r * 0.76},
        {'w': prof * 0.4, 'rx': r * 0.72, 'ry': r * 0.72},
        {'w': prof * 0.4, 'rx': 0.0, 'ry': 0.0},
    ]

    def m(cc, a, i):
        if i >= 5:
            return MI['ugello']
        if i >= 3:
            return MI['tuta']
        return MI['metallo']
    P = loft(sez, 28, m, tappi=(True, False))
    # alette dentro la bocca (quattro raggi sottili davanti al fondo acceso)
    for k in range(4):
        P.aggiungi(ellissoide((0, 0, prof * 0.25), (r * 0.72, r * 0.07, r * 0.05), (4, 4), (8, 4), MI['metallo'], M=Matrix.Rotation(k * math.pi / 4, 4, 'Z')))
    q = Vector((0, 0, -1)).rotation_difference(Vector(d).normalized()).to_matrix().to_4x4()
    return P.trasformato(Matrix.Translation(Vector(c)) @ q).orienta()


def fronte(a):    # 1 davanti (-y), -1 dietro
    return -math.sin(a)


def fuori(a):     # 1 verso +x (fuori per il lato sinistro)
    return math.cos(a)


# ═════════════════════════ le parti (lato sinistro, +x; posa a riposo) ═════════════════════════
PERNI = {
    'bacino': ((0.0, 0.0, 0.98), None),
    'busto': ((0.0, 0.0, 1.06), 'bacino'),
    'testa': ((0.0, 0.0, 1.535), 'busto'),
    'braccio.L': ((0.2, 0.0, 1.45), 'busto'),
    'avambraccio.L': ((0.215, 0.0, 1.15), 'braccio.L'),
    'mano.L': ((0.222, 0.0, 0.882), 'avambraccio.L'),
    'coscia.L': ((0.1, 0.0, 0.94), 'bacino'),
    'gamba.L': ((0.106, 0.0, 0.52), 'coscia.L'),
}
PUNTI = []   # (nome, parte, posizione, direzione) in coordinate di Blender


def gamba():
    X = 0.106
    P = Pezzo()
    sez = [{'w': w, 'rx': rx, 'ry': ry, 'cx': X, 'cy': cy, 'e': 2.5} for w, rx, ry, cy in [
        (0.104, .047, .052, .004), (0.15, .052, .058, .004), (0.25, .060, .068, .010), (0.36, .066, .075, .012),
        (0.45, .062, .069, .006), (0.50, .055, .060, .002), (0.535, .040, .044, 0.0)]]

    def m(c, a, i):
        f = fronte(a)
        if 0.462 < c.z < 0.47 and f > 0.25:
            return MI['luce']
        if f > 0.98 and 0.25 < c.z < 0.44:
            return MI['piastra']
        if 0.194 < c.z < 0.206:
            return MI['solco']
        return MI['corazza']
    P.aggiungi(loft(sez, 36, m, tagli=(0.194, 0.206, 0.25, 0.44, 0.462, 0.47)))
    # stivale: sezioni lungo y (dal tallone alla punta), nel piano xz
    bs = [{'w': w, 'rx': rx, 'ry': rz, 'cx': X, 'cy': cz, 'e': e} for w, rx, rz, cz, e in [
        (0.088, .038, .044, .060, 3.0), (0.068, .050, .060, .064, 3.4), (0.0, .057, .072, .072, 3.6), (-0.065, .056, .056, .056, 3.6),
        (-0.10, .053, .048, .048, 3.5), (-0.128, .050, .041, .041, 3.4), (-0.15, .046, .036, .036, 3.2), (-0.163, .042, .032, .032, 3.0), (-0.179, .027, .021, .028, 2.6),
        (-0.183, 0.0, 0.0, .028, 2.0)]]

    def mb(c, a, i):
        if c.z < 0.011:
            return MI['tuta']
        if c.y < -0.15 and c.z > 0.011:
            return MI['piastra']
        return MI['corazza']
    P.aggiungi(loft(bs, 36, mb, asse='y'))
    P.aggiungi(ellissoide((X, 0.006, 0.118), (0.055, 0.06, 0.03), (2.5, 2.5), (28, 8), MI['corazza']))     # caviglia
    P.aggiungi(ellissoide((X, 0.0, 0.52), (0.05, 0.05, 0.05), (2, 2), (20, 10), MI['tuta']))               # giunto del ginocchio
    P.aggiungi(ellissoide((X, -0.048, 0.526), (0.042, 0.022, 0.05), (2.6, 2.6), (20, 10), MI['piastra']))  # ginocchiera
    P.aggiungi(ugello((X, -0.012, 0.0005), (0, 0, -1), 0.034))                                              # propulsore della suola
    PUNTI.append(('suola.L', 'gamba.L', Vector((X, -0.012, -0.004)), Vector((0, 0, -1))))
    return P


def coscia():
    X0, X1 = 0.100, 0.106

    def cx(w):
        return X1 + (X0 - X1) * (w - 0.52) / (0.94 - 0.52)
    sez = [{'w': w, 'rx': rx, 'ry': ry, 'cx': cx(w), 'cy': cy, 'e': 2.4} for w, rx, ry, cy in [
        (0.53, .050, .054, 0.0), (0.58, .062, .068, -.002), (0.70, .077, .083, -.004), (0.83, .087, .093, -.006),
        (0.92, .086, .090, -.002), (0.975, .068, .072, 0.0), (0.995, 0.0, 0.0, 0.0)]]

    def m(c, a, i):
        f = fronte(a)
        if f > 0.98 and 0.66 < c.z < 0.86:
            return MI['piastra']
        if abs(a) < 0.12 and 0.64 < c.z < 0.86:
            return MI['luce']
        if 0.58 < c.z < 0.59:
            return MI['solco']
        return MI['corazza']
    P = loft(sez, 36, m, tagli=(0.58, 0.59, 0.64, 0.66, 0.86))
    P.aggiungi(ellissoide((X0, 0.0, 0.94), (0.072, 0.072, 0.072), (2, 2), (20, 10), MI['tuta']))
    return P


def bacino():
    sez = [{'w': w, 'rx': rx, 'ry': ry, 'e': 2.8} for w, rx, ry in [
        (0.835, .092, .068), (0.875, .145, .092), (0.935, .170, .106), (1.0, .171, .108), (1.05, .150, .099), (1.095, .132, .090), (1.11, 0, 0)]]

    def m(c, a, i):
        if 0.995 < c.z < 1.04:
            return MI['tuta']
        return MI['corazza']
    P = loft(sez, 40, m, tagli=(0.995, 1.04))
    for du in (-0.05, 0.0, 0.05):     # luci della cintura
        P.aggiungi(placca(superficie(sez, 1.0175, -math.pi / 2 + du / 0.17), 0, 0, (0.014, 0.004, 0.0075), MI['luce']))
    for s in (-1, 1):                 # luci sui fianchi
        P.aggiungi(placca(superficie(sez, 1.0175, (0 if s > 0 else math.pi)), 0, 0, (0.022, 0.004, 0.006), MI['luce']))
    return P


SEZ_BUSTO = [{'w': w, 'rx': rx, 'ry': ry, 'cy': cy, 'e': e} for w, rx, ry, cy, e in [
    (1.03, .128, .088, 0.0, 2.6), (1.10, .136, .092, -.004, 2.6), (1.18, .150, .100, -.008, 2.7), (1.26, .173, .112, -.012, 2.8),
    (1.34, .193, .121, -.014, 3.0), (1.41, .203, .123, -.012, 3.2), (1.46, .190, .112, -.004, 3.0), (1.50, .128, .084, 0.0, 2.6),
    (1.53, .068, .057, 0.0, 2.4), (1.545, .058, .050, 0.0, 2.2), (1.55, 0.0, 0.0, 0.0, 2.0)]]


def busto():
    def m(c, a, i):
        f = fronte(a)
        if 1.145 < c.z < 1.155 or 1.2 < c.z < 1.21:
            return MI['solco']
        if f > 0.12 and 1.395 < c.z < 1.458:
            return MI['piastra']
        if f > 0.62 and 1.25 < c.z < 1.385:
            return MI['solco'] if (1.25 < c.z < 1.256 or 1.379 < c.z < 1.385) else MI['corazza']
        if 1.46 < c.z < 1.505 and f > -0.2:
            return MI['tuta']
        return MI['corazza']
    P = loft(SEZ_BUSTO, 48, m, tagli=(1.145, 1.155, 1.2, 1.21, 1.25, 1.256, 1.379, 1.385, 1.395, 1.458, 1.46, 1.505))
    # simbolo di Nemesi sul petto, acceso: l'arco (due aste che si incontrano in alto) e l'asta dritta a destra
    s = superficie(SEZ_BUSTO, 1.318, -math.pi / 2)
    P.aggiungi(placca(s, -0.019, 0.0, (0.0068, 0.004, 0.032), MI['luce'], gradi=32))
    P.aggiungi(placca(s, 0.015, 0.0, (0.0068, 0.004, 0.032), MI['luce'], gradi=-32))
    P.aggiungi(placca(s, 0.05, -0.004, (0.0066, 0.004, 0.027), MI['luce']))
    # fessure del petto (sotto le piastre): due righe verdi sottili ai lati
    for k in (-1, 1):
        P.aggiungi(placca(superficie(SEZ_BUSTO, 1.27, -math.pi / 2 + k * 0.62), 0, 0, (0.03, 0.003, 0.0035), MI['luce'], gradi=90 + k * 20))
    # zaino con le alette
    P.aggiungi(ellissoide((0, 0.118, 1.315), (0.112, 0.048, 0.125), (5, 5), (28, 12), MI['corazza']))
    P.aggiungi(ellissoide((0, 0.163, 1.33), (0.05, 0.008, 0.085), (5, 5), (16, 8), MI['piastra']))
    for k in (-1, 1):
        R = ruota(12 * k, 'Y', (0.07 * k, 0.17, 1.40))
        P.aggiungi(ellissoide((0.07 * k, 0.172, 1.40), (0.008, 0.042, 0.09), (5, 5), (12, 8), MI['corazza']).trasformato(R).orienta())
        P.aggiungi(ellissoide((0.07 * k, 0.2135, 1.40), (0.0055, 0.004, 0.08), (4, 4), (8, 6), MI['luce']).trasformato(R).orienta())
        P.aggiungi(ellissoide((0.045 * k, 0.168, 1.205), (0.022, 0.012, 0.016), (3, 3), (12, 6), MI['metallo']))   # prese in basso
    return P


SEZ_CASCO = [{'w': w, 'rx': rx, 'ry': ry, 'cy': cy, 'e': 2.3} for w, rx, ry, cy in [
    (1.562, .056, .060, -.010), (1.58, .082, .094, -.012), (1.615, .099, .116, -.010), (1.665, .106, .126, -.006),
    (1.715, .108, .128, -.004), (1.765, .103, .123, -.002), (1.808, .089, .107, 0.0), (1.838, .066, .080, .002),
    (1.856, .036, .044, .004), (1.863, 0.0, 0.0, .004)]]


def forma_casco(a, w):
    f = fronte(a)
    k = 1.0 + 0.07 * max(0.0, f) ** 8                         # leggera cresta davanti
    if 1.672 < w < 1.748:                                      # la visiera sporge appena
        k *= 1.0 + 0.016 * math.sin((w - 1.672) / 0.076 * math.pi) * max(0.0, f) ** 0.6
    return k


def testa():
    P = loft([{'w': 1.49, 'rx': .05, 'ry': .05}, {'w': 1.585, 'rx': .048, 'ry': .05}], 20, MI['tuta'])   # collo

    def m(c, a, i):
        f = fronte(a)
        if f > 0.2 and 1.677 < c.z < 1.742:
            return MI['visiera']
        if f > 0.16 and 1.664 < c.z < 1.671:
            return MI['luce']
        if c.z > 1.752 and abs(c.x) < 0.024:
            return MI['piastra']
        if c.z < 1.6 and f > 0.7:
            return MI['piastra']
        return MI['corazza']
    P.aggiungi(loft(SEZ_CASCO, 64, m, tagli=(1.6, 1.664, 1.671, 1.677, 1.742, 1.752), forma=forma_casco))
    # dischi ai lati del casco con l'anello acceso
    disco = [{'w': -0.012, 'rx': .034, 'ry': .034}, {'w': 0.004, 'rx': .034, 'ry': .034}, {'w': 0.008, 'rx': .030, 'ry': .030},
             {'w': 0.008, 'rx': .023, 'ry': .023}, {'w': 0.011, 'rx': .019, 'ry': .019}, {'w': 0.011, 'rx': 0.0, 'ry': 0.0}]

    def md(c, a, i):
        return MI['luce'] if i == 2 else (MI['metallo'] if i >= 3 else MI['corazza'])
    D = loft(disco, 28, md, tappi=(True, False))
    for k in (-1, 1):
        M = Matrix.Translation(Vector((0.103 * k, 0.01, 1.70))) @ Matrix.Rotation(math.radians(90 * k), 4, 'Y')
        P.aggiungi(D.trasformato(M).orienta())
    return P


def braccio():
    P = Pezzo()
    P.aggiungi(ellissoide((0.2, 0.0, 1.45), (0.062, 0.062, 0.062), (2, 2), (20, 10), MI['tuta']))

    def cx(w):
        return 0.214 + (0.205 - 0.214) * (w - 1.15) / 0.29
    sez = [{'w': w, 'rx': rx, 'ry': ry, 'cx': cx(w), 'e': 2.4} for w, rx, ry in [
        (1.15, .047, .050), (1.20, .055, .058), (1.30, .061, .063), (1.40, .060, .063), (1.44, .049, .053), (1.455, 0, 0)]]

    def m(c, a, i):
        if fuori(a) > 0.3 and 1.22 < c.z < 1.38:
            return MI['piastra']
        if 1.2 < c.z < 1.21:
            return MI['solco']
        return MI['corazza']
    P.aggiungi(loft(sez, 32, m, tagli=(1.2, 1.21, 1.22, 1.38)))

    def mp(c, a, i):
        if -0.004 < c.z < 0.006:
            return MI['luce']
        return MI['piastra'] if c.z > 0.006 else MI['corazza']
    spalla = ellissoide((0, 0, 0), (0.08, 0.085, 0.064), (2.7, 2.4), (32, 16), mp, tagli=(-0.004, 0.006))
    P.aggiungi(spalla.trasformato(Matrix.Translation(Vector((0.224, 0.0, 1.462))) @ Matrix.Rotation(math.radians(16), 4, 'Y')).orienta())
    return P


def avambraccio():
    P = Pezzo()
    P.aggiungi(ellissoide((0.215, 0.0, 1.15), (0.047, 0.047, 0.047), (2, 2), (18, 9), MI['tuta']))

    def cx(w):
        return 0.222 + (0.216 - 0.222) * (w - 0.88) / 0.25
    sez = [{'w': w, 'rx': rx, 'ry': ry, 'cx': cx(w), 'e': 2.8} for w, rx, ry in [
        (0.872, .036, .040), (0.895, .044, .048), (0.96, .058, .061), (1.04, .059, .061), (1.10, .050, .053), (1.13, .038, .042), (1.14, 0, 0)]]

    def m(c, a, i):
        if 0.903 < c.z < 0.912:
            return MI['luce']
        if fuori(a) > 0.15 and 0.925 < c.z < 1.085:
            return MI['piastra']
        return MI['corazza']
    P.aggiungi(loft(sez, 32, m, tagli=(0.903, 0.912, 0.925, 1.085)))
    return P


def mano():
    X = 0.222
    P = Pezzo()

    def mp(c, a, i):
        return MI['tuta'] if c.x < -0.004 else MI['corazza']
    P.aggiungi(ellissoide((X, 0.0, 0.828), (0.021, 0.041, 0.047), (3.4, 3.0), (20, 10), mp))
    for k, (y, L) in enumerate(zip((-0.028, -0.0095, 0.0095, 0.028), (0.034, 0.038, 0.036, 0.03))):
        dito = ellissoide((X - 0.002, y, 0.781 - L), (0.0125, 0.0092, L), (2.6, 2.4), (12, 8), MI['tuta'])
        P.aggiungi(dito.trasformato(ruota(10, 'Y', (X - 0.002, y, 0.781))).orienta())
    pollice = ellissoide((X - 0.01, -0.044, 0.818), (0.011, 0.011, 0.026), (2.4, 2.4), (12, 8), MI['tuta'])
    P.aggiungi(pollice.trasformato(ruota(-35, 'X', (X - 0.01, -0.044, 0.84))).orienta())
    P.aggiungi(ellissoide((X + 0.012, 0.0, 0.787), (0.012, 0.046, 0.012), (4, 3), (16, 6), MI['corazza']))   # nocche
    P.aggiungi(ugello((X - 0.0205, 0.0, 0.83), (-1, 0, 0), 0.022))
    # un poco più grande, intorno al polso (in pagina il pilota è piccolo e le mani devono leggersi)
    polso = Vector(PERNI['mano.L'][0])
    S = Matrix.Translation(polso) @ Matrix.Scale(MANO, 4) @ Matrix.Translation(-polso)
    PUNTI.append(('palmo.L', 'mano.L', S @ Vector((X - 0.025, 0.0, 0.83)), Vector((-1, 0, 0))))
    return P.trasformato(S)


# ═════════════════════════ in Blender: oggetti, materiali, anteprima ═════════════════════════
def materiale_blender(nome, col, met, ruv, emis, tipo):
    m = bpy.data.materials.new(nome)
    try:
        m.use_nodes = True
    except Exception:
        pass
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Metallic'].default_value = met
    b.inputs['Roughness'].default_value = ruv
    if emis > 0:
        b.inputs['Emission Color'].default_value = (*col, 1)
        b.inputs['Emission Strength'].default_value = emis * (1.0 if tipo != 2 else 1.5)
    if tipo == 1:
        b.inputs['Coat Weight'].default_value = 1.0
        b.inputs['Coat Roughness'].default_value = 0.02
    if nome == 'piastra':
        b.inputs['Coat Weight'].default_value = 0.6
        b.inputs['Coat Roughness'].default_value = 0.08
    return m


def crea_oggetti(parti):
    mats = [materiale_blender(n, hex_lin(c), me, r, e, t) for n, c, me, r, e, t in MATERIALI]
    ogg = {}
    for nome, (P, perno, genitore) in parti.items():
        pv = Vector(perno)
        me = bpy.data.meshes.new(nome)
        me.from_pydata([tuple(v - pv) for v in P.v], [], [list(f) for f, _ in P.f])
        for mm in mats:
            me.materials.append(mm)
        me.polygons.foreach_set('material_index', [m for _, m in P.f])
        me.update()
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(LISCIO))
        ob = bpy.data.objects.new(nome, me)
        bpy.context.scene.collection.objects.link(ob)
        ogg[nome] = ob
    for nome, (P, perno, genitore) in parti.items():
        ob = ogg[nome]
        if genitore:
            ob.parent = ogg[genitore]
            ob.location = Vector(perno) - Vector(parti[genitore][1])
        else:
            ob.location = Vector(perno)
    return ogg


def esporta(parti, ogg):
    nomi = list(parti.keys())
    dati = bytearray(b'PILO' + struct.pack('<IIII', 1, len(MATERIALI), len(nomi), len(PUNTI)) + struct.pack('<f', ALTEZZA))

    def allinea():
        dati.extend(b'\0' * ((-len(dati)) % 4))

    def three(v):
        return (v[0], v[2], -v[1])
    for n, c, me, r, e, t in MATERIALI:
        dati.extend(struct.pack('<8f', *hex_lin(c), me, r, e, t, 0.0))
    tri_tot = 0
    for nome in nomi:
        P, perno, genitore = parti[nome]
        me = ogg[nome].data
        me.calc_loop_triangles()
        nv = len(me.vertices)
        co = np.empty(nv * 3, np.float32)
        me.vertices.foreach_get('co', co)
        co = co.reshape(-1, 3)
        nl = len(me.loops)
        lv = np.empty(nl, np.int32)
        me.loops.foreach_get('vertex_index', lv)
        cn = np.empty(nl * 3, np.float32)
        me.corner_normals.foreach_get('vector', cn)
        cn = cn.reshape(-1, 3)
        nt = len(me.loop_triangles)
        tl = np.empty(nt * 3, np.int32)
        me.loop_triangles.foreach_get('loops', tl)
        tp = np.empty(nt, np.int32)
        me.loop_triangles.foreach_get('polygon_index', tp)
        pm = np.empty(len(me.polygons), np.int32)
        me.polygons.foreach_get('material_index', pm)
        lm = np.repeat(pm[tp], 3)                      # materiale di ogni angolo dei triangoli
        nq = np.clip(np.round(cn[tl] * 127), -127, 127).astype(np.int64)
        chiave = np.concatenate([lv[tl][:, None].astype(np.int64), nq, lm[:, None].astype(np.int64)], axis=1)
        uniche, inv = np.unique(chiave, axis=0, return_inverse=True)
        inv = inv.reshape(-1)
        pos = co[uniche[:, 0]]
        pos = np.stack([pos[:, 0], pos[:, 2], -pos[:, 1]], axis=1).astype(np.float32)      # → Three
        nor = uniche[:, 1:4]
        nor = np.stack([nor[:, 0], nor[:, 2], -nor[:, 1]], axis=1).astype(np.int8)
        mat = uniche[:, 4].astype(np.uint8)
        idx = inv.astype(np.int64)
        mn, mx = pos.min(0), pos.max(0)
        q = np.round((pos - mn) / np.maximum(mx - mn, 1e-9) * 65535).astype(np.uint16)
        b = nome.encode('utf-8')
        dati.extend(struct.pack('<B', len(b)) + b)
        allinea()
        dati.extend(struct.pack('<i', nomi.index(genitore) if genitore else -1))
        dati.extend(struct.pack('<3f', *three(perno)))
        dati.extend(struct.pack('<6f', *mn, *mx))
        dati.extend(struct.pack('<II', len(pos), len(idx)))
        dati.extend(q.tobytes())
        dati.extend(nor.tobytes())
        dati.extend(mat.tobytes())
        allinea()
        dati.extend((idx.astype(np.uint16) if len(pos) <= 65535 else idx.astype(np.uint32)).tobytes())
        allinea()
        tri_tot += len(idx) // 3
        print('%-14s %6d vertici %6d triangoli' % (nome, len(pos), len(idx) // 3))
    for nome, parte, p, d in PUNTI:
        b = nome.encode('utf-8')
        dati.extend(struct.pack('<B', len(b)) + b)
        allinea()
        perno = Vector(parti[parte][1])
        dati.extend(struct.pack('<i', nomi.index(parte)))
        dati.extend(struct.pack('<3f', *three(p - perno)))
        dati.extend(struct.pack('<3f', *three(d)))
    with open(OUT, 'wb') as f:
        f.write(bytes(dati))
    print('salvato', OUT, len(dati), 'byte,', tri_tot, 'triangoli')


def anteprima(ogg):
    os.makedirs(ANTEPRIMA, exist_ok=True)
    sc = cycles(CAMPIONI, gpu=True)
    try:
        sc.cycles.use_denoising = True
    except Exception:
        pass
    sc.render.resolution_x, sc.render.resolution_y = 800, 1100
    sc.render.film_transparent = False
    w = bpy.data.worlds.new('mondo')
    sc.world = w
    try:
        w.use_nodes = True
    except Exception:
        pass
    bg = w.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.012, 0.014, 0.02, 1)
    bg.inputs['Strength'].default_value = 1.0

    def luce(nome, tipo, pos, energia, col, dim=1.0, mira=(0, 0, 1.0)):
        ld = bpy.data.lights.new(nome, tipo)
        ld.energy = energia
        ld.color = col
        if tipo == 'AREA':
            ld.size = dim
        ob = bpy.data.objects.new(nome, ld)
        sc.collection.objects.link(ob)
        ob.location = pos
        d = Vector(mira) - Vector(pos)
        ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        return ob
    luce('chiave', 'AREA', (-2.2, -2.6, 3.0), 900, (1.0, 0.95, 0.88), 2.2)
    luce('verde', 'AREA', (2.4, 2.2, 1.8), 700, (0.75, 1.0, 0.35), 1.5)
    luce('blu', 'AREA', (2.6, -2.0, 0.6), 260, (0.55, 0.7, 1.0), 2.0)
    luce('alto', 'AREA', (0.0, 0.5, 3.6), 300, (1.0, 1.0, 1.0), 3.0)
    # pavimento scuro lucido (per vedere le fiamme e le luci riflesse)
    bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, -0.002))
    pav = bpy.context.active_object
    mp = bpy.data.materials.new('pavimento')
    try:
        mp.use_nodes = True
    except Exception:
        pass
    pb = mp.node_tree.nodes.get('Principled BSDF')
    pb.inputs['Base Color'].default_value = (0.02, 0.022, 0.026, 1)
    pb.inputs['Roughness'].default_value = 0.35
    pav.data.materials.append(mp)
    cd = bpy.data.cameras.new('cam')
    cam = bpy.data.objects.new('cam', cd)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cd.lens = 70

    def scatta(nome, pos, mira=(0, 0, 0.93)):
        cam.location = pos
        d = Vector(mira) - Vector(pos)
        cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(ANTEPRIMA, nome + '.png')
        bpy.ops.render.render(write_still=True)
        print('anteprima', sc.render.filepath)
    if 'tre' in VISTE:
        scatta('tre-quarti', (1.7, -3.9, 1.45))
    if 'lato' in VISTE:
        scatta('lato', (4.3, 0.0, 1.1))
    if 'dietro' in VISTE:
        scatta('dietro', (-1.6, 3.9, 1.5))
    if 'volo' in VISTE:
        # posa di prova: in volo stazionario, braccia aperte e palmi verso il basso, ginocchia un poco piegate
        for k, s in (('L', 1), ('R', -1)):
            ogg['braccio.' + k].rotation_euler = (0, math.radians(-28 * s), 0)
            ogg['avambraccio.' + k].rotation_euler = (math.radians(-12), 0, 0)
            ogg['mano.' + k].rotation_euler = (0, math.radians(-80 * s), 0)
            ogg['coscia.' + k].rotation_euler = (math.radians(-8), math.radians(-4 * s), 0)
            ogg['gamba.' + k].rotation_euler = (math.radians(14), 0, 0)
        ogg['bacino'].location.z += 0.35
        scatta('volo', (2.2, -3.6, 1.2), (0, 0, 1.2))


def main():
    svuota()
    costruttori = {'bacino': bacino, 'busto': busto, 'testa': testa, 'braccio.L': braccio, 'avambraccio.L': avambraccio,
                   'mano.L': mano, 'coscia.L': coscia, 'gamba.L': gamba}
    parti = {}
    specchio = Matrix.Scale(-1, 4, Vector((1, 0, 0)))
    for nome, fn in costruttori.items():
        P = fn()
        perno, gen = PERNI[nome]
        parti[nome] = (P, perno, gen)
        if nome.endswith('.L'):
            nr = nome[:-2] + '.R'
            gr = gen[:-2] + '.R' if gen and gen.endswith('.L') else gen
            parti[nr] = (P.trasformato(specchio), (-perno[0], perno[1], perno[2]), gr)
    for nome, parte, p, d in list(PUNTI):
        PUNTI.append((nome[:-2] + '.R', parte[:-2] + '.R', Vector((-p.x, p.y, p.z)), Vector((-d.x, d.y, d.z))))
    # ordine: ogni genitore prima dei suoi figli
    ordine = ['bacino', 'busto', 'testa', 'braccio.L', 'avambraccio.L', 'mano.L', 'braccio.R', 'avambraccio.R', 'mano.R',
              'coscia.L', 'gamba.L', 'coscia.R', 'gamba.R']
    parti = {k: parti[k] for k in ordine}
    ogg = crea_oggetti(parti)
    esporta(parti, ogg)
    if ANTEPRIMA:
        anteprima(ogg)


main()
