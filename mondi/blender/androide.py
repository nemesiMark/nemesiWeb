# Mondi — l'androide del Game Mode (dalla 4.50): prende il posto del pilota con la tuta (pilota.py, che resta per nemesiGame).
# Personaggio originale di Nemesi: manichino androide bianco lucido, testa ovale senza viso, righe scure incise sul corpo,
# giunti grigio scuro a sfera (spalle, gomiti, anche, ginocchia, caviglie), mani grigio canna di fucile. Stile dei manichini
# da laboratorio dei motori di gioco (richiesta di Mark, dal video del blockout in Unreal), con forme e righe disegnate qui.
# I propulsori sono nascosti: un piccolo foro nel palmo e nella suola, con il fondo che si accende con la spinta.
#
# Stesse parti, stessi perni e stessi punti dei propulsori di pilota.py: mondi/gioco.js lo muove senza cambiare nulla
# (pose, passi, cinematica inversa, laser dal palmo destro). Usa le funzioni di pilota.py (loft, lastra, superficie,
# occlusione, esportazione nel formato di pilota.bin).
#
# Uso (dalla cartella mondi/blender):
#   B=/Applications/Blender.app/Contents/MacOS/Blender
#   telefono:  $B -b --factory-startup --python androide.py -- out=../pilota.bin
#   computer:  $B -b --factory-startup --python androide.py -- livello=pc out=../pilota-pc.bin [anteprima=/tmp/androide] \
#              [campioni=48] [viste=tre,lato,dietro,viso,volo]
import math, os, sys
from mathutils import Vector, Matrix

QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, QUI)
import pilota as B   # noqa: E402  (solo funzioni e impostazioni: il vecchio pilota non si costruisce)
from pilota import (Pezzo, loft, ellissoide, lastra, superficie, anello, ruota, fronte, dang, interp,  # noqa: E402
                    occlusione, togli_nascoste, crea_oggetti, esporta, anteprima, svuota, NA, FRONTE)

# nome, colore (sRGB), metallo, ruvidità, emissione, tipo (0 pieno, 2 ugello che si accende con la spinta, 3 vernice lucida)
B.MATERIALI = [
    ('bianco', '#E3E3DF', 0.0, 0.42, 0.0, 3),      # gusci del corpo: plastica bianca con la vernice trasparente
    ('grigio', '#2F3237', 0.35, 0.4, 0.0, 0),      # giunti, fasce, collo
    ('riga', '#1E2024', 0.1, 0.5, 0.0, 0),         # righe incise
    ('mano', '#3D4046', 0.6, 0.36, 0.0, 0),        # mani
    ('ugello', '#FF2A0E', 0.2, 0.4, 3.0, 2),       # fondo dei fori dei propulsori
    ('fuliggine', '#141210', 0.0, 0.85, 0.0, 0),
]
BIA, GRI, RIG, MAN, UGE, FUL = range(6)
B.UGELLI = (UGE, FUL)
B.MI = {m[0]: i for i, m in enumerate(B.MATERIALI)}
CIMA = 1.807            # cima della testa (metri): l'altezza del modello
B.ALTEZZA = CIMA
MANO = 1.12             # scala delle mani intorno al polso
PERNI = B.PERNI
PUNTI = B.PUNTI
PI2 = math.pi / 2       # dietro
DIETRO = PI2


def bump(a, w, a0, w0, la, lw):
    return math.exp(-(dang(a, a0) / la) ** 2 - ((w - w0) / lw) ** 2)


# ═════════════════════════ righe incise e fasce ═════════════════════════
def riga(sez, punti, mat=RIG, larg=0.0052, h=0.0009, forma=None, asse='z', chiusa=False):
    """Riga scura sulla superficie di un loft: curva liscia (Catmull-Rom) per i punti (angolo, quota); sezione a trapezio
    con i bordi che affondano nella superficie e le punte che si assottigliano."""
    pts = list(punti)
    n = len(pts)
    S = lambda a, w: superficie(sez, w, a, forma, asse)   # noqa: E731
    cam = []
    nseg = n if chiusa else n - 1
    for i in range(nseg):
        a, b = pts[i], pts[(i + 1) % n]
        p0 = pts[(i - 1) % n] if (chiusa or i > 0) else tuple(2 * x - y for x, y in zip(a, b))
        p3 = pts[(i + 2) % n] if (chiusa or i + 2 < n) else tuple(2 * y - x for x, y in zip(a, b))
        L = (S(*b)[0] - S(*a)[0]).length
        k = max(2, int(math.ceil(L / (0.006 / B.FA ** 0.5))))
        for j in range(k):
            t = j / k
            t2, t3 = t * t, t * t * t
            cam.append(tuple(0.5 * (2 * a[c] + (-p0[c] + b[c]) * t + (2 * p0[c] - 5 * a[c] + 4 * b[c] - p3[c]) * t2 +
                                    (-p0[c] + 3 * a[c] - 3 * b[c] + p3[c]) * t3) for c in range(2)))
    if not chiusa:
        cam.append(pts[-1])
    sup = [S(a, w) for a, w in cam]
    m = len(sup)
    lung = [0.0]
    for i in range(1, m):
        lung.append(lung[-1] + (sup[i][0] - sup[i - 1][0]).length)
    Ltot = lung[-1] + ((sup[0][0] - sup[-1][0]).length if chiusa else 0.0)
    P = Pezzo()
    anelli = []
    for i in range(m):
        p, _, _, nn = sup[i]
        T = sup[(i + 1) % m][0] - sup[(i - 1) % m][0] if chiusa else sup[min(i + 1, m - 1)][0] - sup[max(i - 1, 0)][0]
        lato = T.cross(nn).normalized()
        f = 1.0 if chiusa else max(0.15, min(1.0, lung[i] / 0.012, (Ltot - lung[i]) / 0.012))
        hw = larg * 0.5 * f
        prof = [(-hw, -0.0012), (-0.5 * hw, h * f), (0.5 * hw, h * f), (hw, -0.0012)]
        anelli.append([P.vert(p + lato * x + nn * (y + 0.0002)) for x, y in prof])
    for i in range(m if chiusa else m - 1):
        A0, A1 = anelli[i], anelli[(i + 1) % m]
        for j in range(3):
            P.f.append(((A0[j], A0[j + 1], A1[j + 1], A1[j]), mat))
    # facce verso fuori
    i = m // 2
    p0 = P.v[anelli[i][1]]
    fn = (P.v[anelli[i][2]] - p0).cross(P.v[anelli[(i + 1) % m][1]] - p0)
    if fn.dot(sup[i][3]) < 0:
        P.f = [(idx[::-1], mm) for idx, mm in P.f]
    return P


def fascia(sez, w0, w1, mat=GRI, spess=0.0022, a0=0.0, a1=None, forma=None, solchi=()):
    """Fascia scura appoggiata su un loft (anello intero se a1 è None)."""
    return lastra(sez, a0, a1, w0, w1, spess, 0.0025, mat, na=40 if a1 is None else 16, nw=5, forma=forma, solchi=solchi,
                  solco=(0.0012, 0.002))


def sfera(c, r, mat=GRI, n=(20, 10)):
    return ellissoide(c, (r, r, r), (2, 2), n, mat)


def foro(c, d, r, mat_bordo=GRI):
    """Propulsore nascosto: foro poco profondo con il bordo scuro e il fondo che si accende."""
    d = Vector(d).normalized()
    P = Pezzo()
    P.aggiungi(anello(c, d, r * 0.7, r * 1.25, 0.0016, mat_bordo, n=28))
    fondo = ellissoide((0, 0, 0), (r * 0.78, r * 0.78, 0.0012), (2, 2), (20, 4), UGE)
    q = Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
    P.aggiungi(fondo.trasformato(Matrix.Translation(Vector(c) - d * 0.0004) @ q).orienta())
    return P


# ═════════════════════════ le parti (lato sinistro, +x; posa a riposo) ═════════════════════════
RU_SUOLA, Y_SUOLA = 0.022, -0.03


def piede():
    X, Y0 = 0.106, 0.004
    P = Pezzo()
    # scarpa liscia del manichino: sezioni lungo y (dal tallone alla punta): rx mezza larghezza, ry mezza altezza, cy quota del centro
    bs = [{'w': w, 'rx': rx, 'ry': rz, 'cx': X, 'cy': cz, 'e': e} for w, rx, rz, cz, e in [
        (0.078, .026, .036, .052, 2.6), (0.064, .037, .05, .056, 3.0), (0.032, .042, .06, .062, 3.2), (-0.02, .044, .054, .057, 3.3),
        (-0.07, .045, .043, .046, 3.3), (-0.11, .044, .034, .036, 3.1), (-0.145, .04, .026, .028, 2.9), (-0.17, .032, .02, .022, 2.6),
        (-0.184, .02, .013, .016, 2.4), (-0.19, 0.0, 0.0, .016, 2.0)]]

    def mb(c, a, i):
        return GRI if c.z < 0.011 else BIA     # suola scura sottile
    S = loft(bs, 40, mb, asse='y')
    via = []
    for idx, m in S.f:
        c = sum((S.v[k] for k in idx), Vector()) / len(idx)
        via.append(c.z < 0.012 and math.hypot(c.x - X, c.y - Y_SUOLA) < RU_SUOLA * 1.05)
    S.f = [f for f, v in zip(S.f, via) if not v]
    P.aggiungi(S)
    # righe: punta delle dita, fianchi, tallone
    P.aggiungi(riga(bs, [(PI2 - 1.3, -0.118), (PI2 - 0.5, -0.128), (PI2 + 0.5, -0.128), (PI2 + 1.3, -0.118)], asse='y'))
    P.aggiungi(riga(bs, [(0.15, 0.05), (0.35, -0.01), (0.45, -0.08)], asse='y'))
    P.aggiungi(riga(bs, [(math.pi - 0.15, 0.05), (math.pi - 0.35, -0.01), (math.pi - 0.45, -0.08)], asse='y'))
    # collo del piede: manica bianca fino sotto lo stinco, orlo scuro
    gl = [{'w': w, 'rx': rx, 'ry': ry, 'cx': X, 'cy': Y0 + cy, 'e': 2.3} for w, rx, ry, cy in [
        (0.06, .041, .05, .002), (0.09, .036, .041, .002), (0.118, .033, .036, 0.0), (0.124, .029, .032, 0.0), (0.126, 0, 0, 0)]]
    P.aggiungi(loft(gl, 32, lambda c, a, i: GRI if c.z > 0.115 else BIA))
    # propulsore nascosto nella suola
    P.aggiungi(foro((X, Y_SUOLA, 0.0035), (0, 0, -1), RU_SUOLA * 0.8))
    PUNTI.append(('suola.L', 'piede.L', Vector((X, Y_SUOLA, -0.002)), Vector((0, 0, -1))))
    return P


SEZ_GAMBA = [{'w': w, 'rx': rx, 'ry': ry, 'cx': 0.105, 'cy': cy, 'e': 2.2} for w, rx, ry, cy in [
    (0.1, .029, .031, .004), (0.14, .032, .035, .006), (0.22, .041, .047, .012), (0.31, .046, .054, .016),
    (0.39, .044, .05, .011), (0.46, .041, .044, .003), (0.51, .039, .042, 0.0), (0.53, 0.0, 0.0, 0.0)]]


def gamba():
    X = 0.105
    S = SEZ_GAMBA
    P = loft(S, 32, BIA)
    # righe: lungo lo stinco e intorno al polpaccio
    P.aggiungi(riga(S, [(FRONTE + 0.35, 0.44), (FRONTE + 0.15, 0.32), (FRONTE + 0.05, 0.2), (FRONTE + 0.25, 0.13)]))
    P.aggiungi(riga(S, [(0.15, 0.42), (0.45, 0.34), (DIETRO - 0.2, 0.26), (DIETRO + 0.5, 0.21)]))
    P.aggiungi(fascia(S, 0.115, 0.13))
    # ginocchio: sfera scura del giunto e rotula bianca davanti, col bordo scuro
    P.aggiungi(sfera((X, 0.0, 0.52), 0.043))
    P.aggiungi(ellissoide((X, -0.03, 0.525), (0.036, 0.02, 0.046), (2.6, 2.6), (20, 10), GRI))
    P.aggiungi(ellissoide((X, -0.035, 0.527), (0.032, 0.019, 0.042), (2.6, 2.6), (20, 10), BIA))
    # caviglia: giunto scuro (sta dentro la manica del piede)
    P.aggiungi(ellissoide((X, 0.004, 0.105), (0.034, 0.036, 0.034), (2.2, 2.2), (18, 9), GRI))
    return P


def coscia():
    X0, X1 = 0.100, 0.104

    def cx(w):
        return X1 + (X0 - X1) * (w - 0.52) / (0.935 - 0.52)
    S = [{'w': w, 'rx': rx, 'ry': ry, 'cx': cx(w), 'cy': cy, 'e': 2.2} for w, rx, ry, cy in [
        (0.525, .042, .045, 0.0), (0.58, .049, .054, -.002), (0.7, .061, .066, -.004), (0.82, .07, .074, -.004),
        (0.9, .073, .075, 0.0), (0.95, .066, .068, 0.0), (0.975, 0.0, 0.0, 0.0)]]
    P = loft(S, 36, BIA)
    # righe: a spirale dal fianco al ginocchio, dietro sotto il gluteo, fascia scura sopra il ginocchio
    P.aggiungi(riga(S, [(0.35, 0.9), (0.05, 0.8), (FRONTE + 0.75, 0.66), (FRONTE + 0.3, 0.59)]))
    P.aggiungi(riga(S, [(FRONTE - 0.55, 0.88), (FRONTE - 0.35, 0.74), (FRONTE - 0.5, 0.62)]))
    P.aggiungi(riga(S, [(DIETRO - 0.9, 0.62), (DIETRO, 0.6), (DIETRO + 0.9, 0.62)]))
    P.aggiungi(fascia(S, 0.56, 0.578, a0=DIETRO - 1.6, a1=DIETRO + 1.6))
    P.aggiungi(sfera((X0, 0.0, 0.935), 0.058))
    return P


SEZ_BACINO = [{'w': w, 'rx': rx, 'ry': ry, 'e': 2.6} for w, rx, ry in [
    (0.84, .08, .058), (0.875, .128, .08), (0.93, .15, .09), (0.99, .145, .086), (1.04, .126, .078), (1.09, .11, .072), (1.105, 0, 0)]]


def forma_bacino(a, w):
    # glutei dietro, un poco di rilievo sulle anche
    return 1.0 + 0.08 * (bump(a, w, DIETRO - 0.55, 0.905, 0.5, 0.05) + bump(a, w, DIETRO + 0.55, 0.905, 0.5, 0.05))


def bacino():
    S, F = SEZ_BACINO, forma_bacino
    P = loft(S, 48, BIA, forma=F)
    for k in (-1, 1):
        # davanti: righe a V dalle anche verso l'inguine; dietro: sotto i glutei e sui fianchi
        P.aggiungi(riga(S, [(FRONTE + k * 1.45, 1.03), (FRONTE + k * 0.95, 0.96), (FRONTE + k * 0.45, 0.89), (FRONTE + k * 0.18, 0.855)], forma=F))
        P.aggiungi(riga(S, [(FRONTE + k * 1.1, 1.06), (FRONTE + k * 0.6, 1.0), (FRONTE + k * 0.4, 0.97)], forma=F))
        P.aggiungi(riga(S, [(DIETRO - k * 0.12, 0.86), (DIETRO - k * 0.7, 0.865), (DIETRO - k * 1.2, 0.92), (DIETRO - k * 1.5, 1.0)], forma=F))
        P.aggiungi(riga(S, [(DIETRO - k * 0.15, 1.06), (DIETRO - k * 0.5, 0.99), (DIETRO - k * 0.62, 0.94)], forma=F))
    # cintura sottile scura in vita
    P.aggiungi(fascia(S, 1.055, 1.068, forma=F))
    return P


SEZ_BUSTO = [{'w': w, 'rx': rx, 'ry': ry, 'cy': cy, 'e': e} for w, rx, ry, cy, e in [
    (1.03, .108, .074, 0.0, 2.4), (1.09, .104, .072, -.002, 2.4), (1.17, .12, .079, -.004, 2.5), (1.26, .14, .088, -.008, 2.6),
    (1.34, .155, .096, -.012, 2.7), (1.41, .162, .096, -.01, 2.9), (1.455, .158, .088, -.004, 2.9), (1.49, .128, .074, 0.0, 2.6),
    (1.515, .07, .055, 0.0, 2.2), (1.535, .05, .046, 0.0, 2.2), (1.545, 0.0, 0.0, 0.0, 2.0)]]


def forma_busto(a, w):
    # pettorali appena accennati e scapole
    return 1.0 + 0.06 * (bump(a, w, FRONTE - 0.55, 1.34, 0.4, 0.06) + bump(a, w, FRONTE + 0.55, 1.34, 0.4, 0.06)) \
        + 0.03 * (bump(a, w, DIETRO - 0.6, 1.37, 0.45, 0.07) + bump(a, w, DIETRO + 0.6, 1.37, 0.45, 0.07))


def busto():
    S, F = SEZ_BUSTO, forma_busto
    P = loft(S, 56, BIA, forma=F)
    # davanti: bordo della corazza sotto il petto (a U), goccia al centro, righe dei fianchi che scendono in vita
    P.aggiungi(riga(S, [(FRONTE - 0.62, 1.48), (FRONTE - 0.78, 1.38), (FRONTE - 0.55, 1.28), (FRONTE, 1.245), (FRONTE + 0.55, 1.28),
                        (FRONTE + 0.78, 1.38), (FRONTE + 0.62, 1.48)], forma=F))
    P.aggiungi(riga(S, [(FRONTE, 1.425), (FRONTE + 0.14, 1.395), (FRONTE + 0.1, 1.35), (FRONTE, 1.33), (FRONTE - 0.1, 1.35),
                        (FRONTE - 0.14, 1.395)], forma=F, chiusa=True))
    for k in (-1, 1):
        P.aggiungi(riga(S, [(FRONTE + k * 1.3, 1.44), (FRONTE + k * 1.2, 1.3), (FRONTE + k * 0.75, 1.17), (FRONTE + k * 0.42, 1.08),
                            (FRONTE + k * 0.38, 1.04)], forma=F))
        P.aggiungi(riga(S, [(FRONTE + k * 0.25, 1.2), (FRONTE + k * 0.2, 1.12), (FRONTE + k * 0.22, 1.05)], forma=F))
        # dietro: scapole e fianchi
        P.aggiungi(riga(S, [(DIETRO - k * 0.22, 1.48), (DIETRO - k * 0.75, 1.42), (DIETRO - k * 1.05, 1.3), (DIETRO - k * 0.7, 1.2),
                            (DIETRO - k * 0.3, 1.16)], forma=F))
        P.aggiungi(riga(S, [(DIETRO - k * 1.35, 1.38), (DIETRO - k * 1.25, 1.2), (DIETRO - k * 0.85, 1.08)], forma=F))
    # spina dorsale: riga dalla nuca ai reni, pannello scuro a coste sui reni
    P.aggiungi(riga(S, [(DIETRO, 1.5), (DIETRO, 1.32), (DIETRO, 1.16)], forma=F))
    P.aggiungi(fascia(S, 1.045, 1.13, a0=DIETRO - 0.5, a1=DIETRO + 0.5, forma=F, solchi=(0.25, 0.5, 0.75)))
    # attacco del collo scuro
    P.aggiungi(fascia(S, 1.515, 1.532))
    return P


SEZ_TESTA = [{'w': 1.6 + (w - 1.603) * 0.92, 'rx': rx * 0.93, 'ry': ry * 0.93, 'cy': cy * 0.93, 'e': 2.15} for w, rx, ry, cy in [
    (1.603, .0, .0, -.034), (1.607, .03, .034, -.032), (1.627, .054, .064, -.026), (1.66, .07, .087, -.013), (1.7, .078, .099, -.004),
    (1.74, .08, .103, 0.002), (1.78, .075, .097, .006), (1.806, .06, .079, .008), (1.821, .036, .047, .008), (1.828, 0.0, 0.0, .008)]]


def forma_testa(a, w):
    # viso un poco piatto davanti, guance strette verso il mento
    return 1.0 - 0.035 * max(0.0, fronte(a)) ** 6 * bump(0, w, 0, 1.7, 1, 0.07) - 0.04 * abs(math.cos(a)) * max(0.0, (1.67 - w) / 0.06)


def testa():
    # collo scuro con due anelli
    P = loft([{'w': 1.49, 'rx': .036, 'ry': .04}, {'w': 1.63, 'rx': .032, 'ry': .036, 'cy': -.008}], 20, GRI)
    for w in (1.565, 1.59):
        P.aggiungi(ellissoide((0, -0.004, w), (0.038, 0.042, 0.006), (2, 2), (20, 4), GRI))
    S, F = SEZ_TESTA, forma_testa
    P.aggiungi(loft(S, 64, BIA, forma=F))
    for k in (-1, 1):
        # due righe a fiamma sui lati del viso, che girano verso la nuca, e una sulla mascella
        P.aggiungi(riga(S, [(FRONTE + k * 0.28, 1.785), (FRONTE + k * 0.75, 1.765), (FRONTE + k * 1.3, 1.725), (FRONTE + k * 1.85, 1.67),
                            (FRONTE + k * 2.3, 1.64)], mat=GRI, forma=F, larg=0.011))
        P.aggiungi(riga(S, [(FRONTE + k * 0.55, 1.715), (FRONTE + k * 1.0, 1.69), (FRONTE + k * 1.4, 1.66)], forma=F, larg=0.0045))
        P.aggiungi(riga(S, [(FRONTE + k * 0.35, 1.632), (FRONTE + k * 0.9, 1.645), (FRONTE + k * 1.45, 1.67)], forma=F, larg=0.0035))
    return P


def braccio():
    P = Pezzo()
    P.aggiungi(sfera((0.205, 0.0, 1.445), 0.047))

    def cx(w):
        return 0.222 + (0.208 - 0.222) * (w - 1.15) / 0.29
    S = [{'w': w, 'rx': rx, 'ry': ry, 'cx': cx(w), 'e': 2.2} for w, rx, ry in [
        (1.15, .033, .036), (1.19, .037, .04), (1.28, .042, .045), (1.36, .046, .049), (1.42, .047, .05), (1.44, 0, 0)]]
    P.aggiungi(loft(S, 32, BIA))
    P.aggiungi(fascia(S, 1.3, 1.325))
    P.aggiungi(riga(S, [(FRONTE + 0.4, 1.29), (FRONTE + 0.2, 1.21), (FRONTE + 0.45, 1.17)]))
    # deltoide: guscio bianco sopra la spalla, con la riga intorno
    d = [{'w': w, 'rx': rx, 'ry': ry, 'cx': 0.21, 'e': 2.2} for w, rx, ry in [
        (1.33, .046, .05), (1.37, .056, .06), (1.42, .062, .064), (1.46, .058, .06), (1.49, .04, .044), (1.5, 0, 0)]]
    P.aggiungi(loft(d, 36, BIA))
    P.aggiungi(riga(d, [(FRONTE - 0.5, 1.47), (FRONTE + 0.3, 1.43), (0.2, 1.38), (DIETRO - 0.3, 1.43), (DIETRO + 0.5, 1.47)]))
    return P


def avambraccio():
    P = Pezzo()
    P.aggiungi(sfera((0.222, 0.0, 1.15), 0.036, n=(18, 9)))

    def cx(w):
        return 0.23 + (0.223 - 0.23) * (w - 0.885) / 0.255
    S = [{'w': w, 'rx': rx, 'ry': ry, 'cx': cx(w), 'e': 2.3} for w, rx, ry in [
        (0.88, .025, .028), (0.92, .029, .033), (1.0, .036, .04), (1.07, .04, .043), (1.12, .036, .039), (1.14, 0, 0)]]
    P.aggiungi(loft(S, 32, BIA))
    P.aggiungi(fascia(S, 0.89, 0.912))
    P.aggiungi(riga(S, [(0.1, 1.09), (-0.2, 1.0), (-0.05, 0.93)]))
    P.aggiungi(riga(S, [(DIETRO + 0.6, 1.1), (DIETRO + 0.9, 1.0)]))
    return P


def mano():
    X = 0.23
    P = Pezzo()
    P.aggiungi(ellissoide((X, 0.0, 0.875), (0.017, 0.02, 0.016), (2, 2), (12, 6), GRI))          # polso
    P.aggiungi(ellissoide((X, 0.0, 0.83), (0.019, 0.039, 0.045), (3.2, 2.8), (20, 10), MAN))      # palmo
    # dita a tre falangi, sempre più piegate verso il palmo
    for y, L in zip((-0.027, -0.009, 0.009, 0.027), (0.072, 0.08, 0.076, 0.062)):
        p = Vector((X - 0.002, y, 0.786))
        ang = 8.0
        for f, seg in enumerate((L * 0.44, L * 0.31, L * 0.25)):
            R = Matrix.Rotation(math.radians(ang), 4, 'Y')
            d = R @ Vector((0, 0, -1))
            c = p + d * (seg * 0.5)
            rr = (0.0098 - 0.001 * f, 0.0078 - 0.0007 * f)
            P.aggiungi(ellissoide(c, (rr[0], rr[1], seg * 0.5 + 0.0026), (2.4, 2.2), (12, 6), MAN, M=R))
            P.aggiungi(ellissoide(p, (rr[0] * 0.9, rr[1] * 0.9, rr[1] * 0.9), (2, 2), (8, 4), GRI))   # nocca
            p = p + d * seg
            ang += 13.0
    perno = Vector((X - 0.01, -0.044, 0.842))
    P.aggiungi(ellissoide((X - 0.01, -0.044, 0.82), (0.0098, 0.0098, 0.025), (2.3, 2.3), (12, 8), MAN).trasformato(ruota(-35, 'X', perno)).orienta())
    P.aggiungi(ellissoide((X - 0.012, -0.044, 0.79), (0.0088, 0.0088, 0.015), (2.3, 2.3), (12, 6), MAN).trasformato(ruota(-35, 'X', perno)).orienta())
    # propulsore nascosto al centro del palmo
    P.aggiungi(foro((X - 0.0188, 0.0, 0.832), (-1, 0, 0), 0.011))
    polso = Vector(PERNI['mano.L'][0])
    Sm = Matrix.Translation(polso) @ Matrix.Scale(MANO, 4) @ Matrix.Translation(-polso)
    PUNTI.append(('palmo.L', 'mano.L', Sm @ Vector((X - 0.022, 0.0, 0.832)), Vector((-1, 0, 0))))
    return P.trasformato(Sm)


BRACCIA = -0.02     # le braccia (perni, geometria, palmo) più vicine al corpo di così rispetto a pilota.py


def main():
    svuota()
    PERNI = dict(B.PERNI)
    for k in ('braccio.L', 'avambraccio.L', 'mano.L'):
        p, g = PERNI[k]
        PERNI[k] = ((p[0] + BRACCIA, p[1], p[2]), g)
    costruttori = {'bacino': bacino, 'busto': busto, 'testa': testa, 'braccio.L': braccio, 'avambraccio.L': avambraccio,
                   'mano.L': mano, 'coscia.L': coscia, 'gamba.L': gamba, 'piede.L': piede}
    parti = {}
    specchio = Matrix.Scale(-1, 4, Vector((1, 0, 0)))
    for nome, fn in costruttori.items():
        P = fn()
        if nome in ('braccio.L', 'avambraccio.L', 'mano.L'):
            P = P.trasformato(Matrix.Translation(Vector((BRACCIA, 0, 0))))
        ao = occlusione(P)
        via = togli_nascoste(P)
        print('%-14s %5d facce nascoste tolte' % (nome, via))
        perno, gen = PERNI[nome]
        parti[nome] = (P, perno, gen, ao)
        if nome.endswith('.L'):
            nr = nome[:-2] + '.R'
            gr = gen[:-2] + '.R' if gen and gen.endswith('.L') else gen
            parti[nr] = (P.trasformato(specchio), (-perno[0], perno[1], perno[2]), gr, ao)
    for i, (nome, parte, p, d) in enumerate(PUNTI):
        if parte == 'mano.L':
            PUNTI[i] = (nome, parte, p + Vector((BRACCIA, 0, 0)), d)
    for nome, parte, p, d in list(PUNTI):
        PUNTI.append((nome[:-2] + '.R', parte[:-2] + '.R', Vector((-p.x, p.y, p.z)), Vector((-d.x, d.y, d.z))))
    ordine = ['bacino', 'busto', 'testa', 'braccio.L', 'avambraccio.L', 'mano.L', 'braccio.R', 'avambraccio.R', 'mano.R',
              'coscia.L', 'gamba.L', 'piede.L', 'coscia.R', 'gamba.R', 'piede.R']
    parti = {k: parti[k] for k in ordine}
    ogg = crea_oggetti(parti)
    esporta(parti, ogg)
    if B.ANTEPRIMA:
        anteprima(ogg)


main()
