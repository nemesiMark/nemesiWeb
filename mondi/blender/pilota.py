# Mondi — il pilota del Game Mode (dalla 3.90): personaggio originale di Nemesi con i propulsori nei palmi e sotto gli stivali.
# Dalla 3.92 tuta «ceramica e titanio» (scelta da Mark): piastre di ceramica bianca lucida (con la vernice trasparente) appoggiate
# su una sottotuta di tessuto tecnico grafite, finiture di titanio satinato, visiera fumé, luci verdi #CDFD67, simbolo di Nemesi
# acceso sul petto. Le piastre sono lastre vere (spessore, bordo arrotondato, scanalature): fra l'una e l'altra si vede la
# sottotuta. L'occlusione ambientale di ogni parte si calcola qui (raggi sul modello) e si salva nel file, vertice per vertice.
# Tutto da script in Blender: ogni parte del corpo è un oggetto con l'origine nel suo giunto (bacino, busto, testa, braccia,
# avambracci, mani, cosce, gambe, piedi), così in pagina mondi/gioco.js lo muove come un manichino (pose e passi calcolati a ogni
# fotogramma, gambe con la cinematica inversa). I punti dei propulsori (palmi e suole) si salvano con la direzione della spinta.
#
# Uso (dalla cartella mondi/blender):
#   B=/Applications/Blender.app/Contents/MacOS/Blender
#   $B -b --factory-startup --python pilota.py -- out=../pilota.bin [anteprima=/tmp/pilota] [campioni=64] [viste=tre,lato,dietro,volo,viso]
# Con anteprima= salva anche i render di prova (Cycles): davanti di tre quarti, di lato, dietro, in volo e il primo piano.
#
# Formato di pilota.bin (little endian, sezioni allineate a 4 byte dall'inizio del file, come nomi.bin):
#   'PILO', uint32 versione (2), uint32 materiali, uint32 parti, uint32 punti, float32 altezza (metri, dalle suole alla cima del casco)
#   materiali: 8 float32 ciascuno: colore lineare r g b, metallo, ruvidità, emissione, tipo (0 pieno, 1 visiera, 2 ugello, 3 ceramica
#              con la vernice trasparente), riservato
#   parti: uint8 lunghezza + nome + riempimento, int32 genitore (-1 = radice), float32 perno[3] (coordinate di Three, posa a riposo),
#          float32 min[3] max[3] (scatola dei vertici rispetto al perno), uint32 vertici, uint32 indici,
#          posizioni uint16×3, normali int8×3, materiale uint8, occlusione uint8 (255 = libero; dalla versione 2), riempimento,
#          indici uint16 (uint32 oltre 65535), riempimento
#   punti: uint8 lunghezza + nome + riempimento, int32 parte, float32 posizione[3] (rispetto al perno), direzione[3]
# Assi: Blender (x, y, z), z in alto, il pilota guarda verso -y  →  Three (x, z, -y): y in alto, guarda verso +z.
# La sinistra del pilota è +x; le parti di destra sono lo specchio di quelle di sinistra.
import bpy, math, os, struct, sys
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, QUI)
from comune import argomenti, svuota, cycles  # noqa

A = argomenti()
OUT = os.path.abspath(A.get('out', os.path.join(QUI, '..', 'pilota.bin')))
ANTEPRIMA = A.get('anteprima', '')
CAMPIONI = int(A.get('campioni', '64'))
VISTE = A.get('viste', 'tre,lato,dietro,volo,viso').split(',')
MANO = 1.2           # scala delle mani
LISCIO = 40          # gradi: sotto quest'angolo le facce si raccordano (normali lisce), sopra lo spigolo resta vivo
ALTEZZA = 1.86       # suole → cima del casco (metri); in pagina si scala all'altezza del pilota nel gioco
AO_RAGGI = 40        # occlusione: raggi per vertice
AO_DIST = 0.11       # occlusione: fin dove si guarda (metri)


def hex_lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


# nome, colore (sRGB), metallo, ruvidità, emissione, tipo (0 pieno, 1 vetro della visiera, 2 ugello: si accende con la spinta,
# 3 ceramica: sopra c'è la vernice trasparente lucida)
MATERIALI = [
    ('ceramica', '#E6E4DF', 0.0, 0.36, 0.0, 3),
    ('titanio', '#A9AEB5', 1.0, 0.3, 0.0, 0),
    ('tessuto', '#1C1F24', 0.0, 0.8, 0.0, 0),
    ('gomma', '#15171A', 0.0, 0.6, 0.0, 0),
    ('visiera', '#05070A', 0.0, 0.04, 0.0, 1),
    ('luce', '#CDFD67', 0.0, 0.4, 6.0, 0),
    ('ugello', '#CDFD67', 0.3, 0.3, 3.0, 2),
    ('solco', '#0A0B0D', 0.2, 0.6, 0.0, 0),
    ('grafite', '#2C3037', 0.6, 0.38, 0.0, 0),
]
MI = {m[0]: i for i, m in enumerate(MATERIALI)}
CER, TIT, TES, GOM, VIS, LUC, UGE, SOL, GRA = (MI[k] for k in ('ceramica', 'titanio', 'tessuto', 'gomma', 'visiera', 'luce', 'ugello', 'solco', 'grafite'))
FRONTE = -math.pi / 2   # angolo del davanti (-y) nelle sezioni lungo z; dietro = +π/2, fuori (+x) = 0


# ═════════════════════════ geometria: pezzi, sezioni, ellissoidi, lastre ═════════════════════════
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
        crescente = sez[-1]['w'] > sez[0]['w']
        for w in tagli:
            if not any(abs(s['w'] - w) < 1e-7 for s in sez):
                sez.append(interp(sorted(sez, key=lambda s: s['w']), w))
        sez.sort(key=lambda s: s['w'], reverse=not crescente)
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


def superficie(sezioni, w, a, forma=None, asse='z'):
    """Punto della superficie di un loft, con i versori: intorno (t), lungo l'asse (b), fuori (n)."""
    sez = [dict(DEF, **s) for s in sezioni]
    lo, hi = min(s['w'] for s in sez), max(s['w'] for s in sez)

    def p(a, w):
        w = min(hi, max(lo, w))
        s = interp(sez, w)
        u, v = se(a, s['rx'], s['ry'], s['e'])
        if forma:
            f = forma(a, w)
            u *= f
            v *= f
        return Vector(pt(u + s['cx'], v + s['cy'], w, asse))
    p0 = p(a, w)
    t = (p(a + 1e-3, w) - p(a - 1e-3, w)).normalized()
    b = (p(a, w + 1e-3) - p(a, w - 1e-3)).normalized()
    n = t.cross(b).normalized()
    if asse == 'y':
        n = -n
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


def lastra(sez, a0, a1, w0, w1, spess, bordo, mat, na=20, nw=10, forma=None, asse='z', solchi=(), solco=(0.0028, 0.0042),
           solchi_luce=False, solchi_u=()):
    """Piastra dell'armatura appoggiata sulla superficie di un loft (sez): copre gli angoli a0..a1 (a1 None = anello intero) e le
    quote w0..w1 (numeri o funzioni dell'angolo); sporge di spess (numero o funzione di u, v in 0..1) con il bordo arrotondato
    largo bordo (metri) e gli angoli tondi. Il bordo affonda un poco nella superficie: la giunzione non si vede.
    solchi: frazioni dell'altezza (0..1) in cui la piastra ha una scanalatura (profondità, mezza larghezza in solco);
    solchi_luce: il fondo delle scanalature è una luce verde; solchi_u: scanalature lungo l'asse (frazioni degli angoli)."""
    chiusa = a1 is None
    if chiusa:
        a0, a1 = 0.0, 2 * math.pi
    W0 = w0 if callable(w0) else (lambda a, _v=w0: _v)
    W1 = w1 if callable(w1) else (lambda a, _v=w1: _v)
    SP = spess if callable(spess) else (lambda u, v, _s=spess: _s)
    S = [dict(DEF, **s) for s in sez]
    am = 0.5 * (a0 + a1)
    sm = interp(S, 0.5 * (W0(am) + W1(am)))
    rm = 0.5 * (sm['rx'] + sm['ry'])
    La = (a1 - a0) * rm
    Lw = abs(W1(am) - W0(am))

    def campioni(n, L, aperto, extra=()):
        gw = solco[1] / max(L, 1e-6)
        if not aperto:
            xs = [j / n for j in range(n)]
            for g in extra:
                xs += [g - gw, g - 0.4 * gw, g, g + 0.4 * gw, g + gw]
            return sorted(set(round(x % 1.0, 7) for x in xs))
        f = min(0.45, bordo / max(L, 1e-6))
        xs = [0.0, 0.3 * f, 0.65 * f, f] + [f + (1 - 2 * f) * j / n for j in range(1, n)] + [1 - f, 1 - 0.65 * f, 1 - 0.3 * f, 1.0]
        for g in extra:
            xs += [g - gw, g - 0.4 * gw, g, g + 0.4 * gw, g + gw]
        return sorted(set(round(x, 7) for x in xs if 0.0 <= x <= 1.0))
    us = campioni(na, La, not chiusa, solchi_u)
    vs = campioni(nw, Lw, True, solchi)
    P = Pezzo()
    griglia, nref = [], None
    for iu, u in enumerate(us):
        a = a0 + (a1 - a0) * u
        wa, wb = W0(a), W1(a)
        col = []
        for iv, v in enumerate(vs):
            w = wa + (wb - wa) * v
            p, t, b, n = superficie(sez, w, a, forma, asse)
            if iu == len(us) // 2 and iv == len(vs) // 2:
                nref = n
            du = 1e9 if chiusa else min(u, 1 - u) * La
            dv = min(v, 1 - v) * abs(wb - wa)
            if du < bordo and dv < bordo:
                d = bordo - math.hypot(bordo - du, bordo - dv)
            else:
                d = min(du, dv)
            s = max(0.0, min(1.0, d / bordo))
            h = SP(u, v) * (-0.25 + 1.25 * math.sqrt(max(0.0, 1 - (1 - s) ** 2)))
            for g in solchi:
                dg = abs(v - g) * abs(wb - wa)
                if dg < solco[1] and s > 0.99:
                    h -= solco[0] * (1 - dg / solco[1])
            for g in solchi_u:
                dg = abs(u - g) * La
                if dg < solco[1] and s > 0.99:
                    h -= solco[0] * (1 - dg / solco[1])
            col.append(P.vert(p + n * h))
        griglia.append(col)
    nu = len(us)
    for i in range(nu if chiusa else nu - 1):
        i1 = (i + 1) % nu
        for j in range(len(vs) - 1):
            q = (griglia[i][j], griglia[i1][j], griglia[i1][j + 1], griglia[i][j + 1])
            c = sum((P.v[k] for k in q), Vector()) / 4
            vm = 0.5 * (vs[j] + vs[j + 1])
            m = mat(c, us[i], vm) if callable(mat) else mat
            if solchi_luce and any(abs(vm - g) * Lw < solco[1] * 0.45 for g in solchi):
                m = LUC
            P.f.append((q, m))
    # facce verso fuori (la piastra è aperta: si confronta con la normale della superficie)
    i, j = nu // 2, len(vs) // 2
    q = (griglia[i][j], griglia[(i + 1) % nu][j], griglia[(i + 1) % nu][j + 1])
    fn = (P.v[q[1]] - P.v[q[0]]).cross(P.v[q[2]] - P.v[q[0]])
    if nref is not None and fn.dot(nref) < 0:
        P.f = [(idx[::-1], m) for idx, m in P.f]
    return P


def ugello(c, d, r):
    """Propulsore: bordo di titanio con il labbro, parete interna scura e fondo che si accende (materiale 'ugello').
    Costruito lungo z con la bocca verso -z, poi girato verso la direzione della spinta d e portato in c (centro della bocca)."""
    prof = r * 0.6
    sez = [
        {'w': prof, 'rx': r * 0.92, 'ry': r * 0.92},
        {'w': r * 0.05, 'rx': r * 1.1, 'ry': r * 1.1},
        {'w': -r * 0.1, 'rx': r * 1.08, 'ry': r * 1.08},
        {'w': -r * 0.16, 'rx': r * 0.96, 'ry': r * 0.96},
        {'w': -r * 0.14, 'rx': r * 0.84, 'ry': r * 0.84},
        {'w': -r * 0.02, 'rx': r * 0.78, 'ry': r * 0.78},
        {'w': prof * 0.45, 'rx': r * 0.7, 'ry': r * 0.7},
        {'w': prof * 0.45, 'rx': 0.0, 'ry': 0.0},
    ]

    def m(cc, a, i):
        if i >= 6:
            return UGE
        if i >= 4:
            return SOL
        return TIT
    P = loft(sez, 28, m, tappi=(True, False))
    # alette dentro la bocca (quattro raggi sottili davanti al fondo acceso) e anello acceso sul labbro
    for k in range(4):
        P.aggiungi(ellissoide((0, 0, prof * 0.28), (r * 0.7, r * 0.06, r * 0.045), (4, 4), (8, 4), TIT, M=Matrix.Rotation(k * math.pi / 4, 4, 'Z')))
    q = Vector((0, 0, -1)).rotation_difference(Vector(d).normalized()).to_matrix().to_4x4()
    return P.trasformato(Matrix.Translation(Vector(c)) @ q).orienta()


def fronte(a):    # 1 davanti (-y), -1 dietro
    return -math.sin(a)


def fuori(a):     # 1 verso +x (fuori per il lato sinistro)
    return math.cos(a)


def campana(a, centro, larg):
    """0 al centro, 1 alla distanza larg (angoli)."""
    return min(1.0, abs(a - centro) / larg)


# ═════════════════════════ le parti (lato sinistro, +x; posa a riposo) ═════════════════════════
PERNI = {
    'bacino': ((0.0, 0.0, 0.98), None),
    'busto': ((0.0, 0.0, 1.06), 'bacino'),
    'testa': ((0.0, 0.0, 1.54), 'busto'),
    'braccio.L': ((0.205, 0.0, 1.445), 'busto'),
    'avambraccio.L': ((0.222, 0.0, 1.15), 'braccio.L'),
    'mano.L': ((0.23, 0.0, 0.885), 'avambraccio.L'),
    'coscia.L': ((0.1, 0.0, 0.935), 'bacino'),
    'gamba.L': ((0.104, 0.0, 0.52), 'coscia.L'),
    'piede.L': ((0.106, 0.004, 0.105), 'gamba.L'),
}
PUNTI = []   # (nome, parte, posizione, direzione) in coordinate di Blender


def piede():
    X, Y0 = 0.106, 0.004
    P = Pezzo()
    # stivale: sezioni lungo y (dal tallone alla punta), nel piano xz: w = y, rx = mezza larghezza, ry = mezza altezza, cy = centro in z
    bs = [{'w': w, 'rx': rx, 'ry': rz, 'cx': X, 'cy': cz, 'e': e} for w, rx, rz, cz, e in [
        (0.094, .034, .040, .062, 3.0), (0.078, .049, .058, .066, 3.4), (0.035, .056, .068, .070, 3.6), (-0.02, .057, .064, .064, 3.6),
        (-0.065, .056, .055, .055, 3.6), (-0.10, .054, .047, .047, 3.5), (-0.13, .051, .041, .041, 3.4), (-0.155, .047, .035, .035, 3.2),
        (-0.172, .041, .030, .031, 3.0), (-0.186, .025, .020, .028, 2.6), (-0.19, 0.0, 0.0, .028, 2.0)]]

    def mb(c, a, i):
        if c.z < 0.0125:
            return GOM                                  # suola
        if c.z < 0.02:
            return TIT                                  # bordo della suola
        if c.y > 0.045 and c.z < 0.085:
            return TIT                                  # tallone
        return CER
    P.aggiungi(loft(bs, 40, mb, asse='y', tagli=(0.045, -0.13, 0.03)))
    # punta e collo del piede: lastre di ceramica sopra lo stivale
    P.aggiungi(lastra(bs, math.pi / 2 - 1.1, math.pi / 2 + 1.1, -0.176, -0.105, 0.0045, 0.004, CER, na=14, nw=6, asse='y'))
    # gambaletto: sale fino sotto il bordo dello stinco (gira con il piede)
    gl = [{'w': w, 'rx': rx, 'ry': ry, 'cx': X, 'cy': Y0 + cy, 'e': 2.6} for w, rx, ry, cy in [
        (0.07, .05, .056, .006), (0.1, .049, .054, .004), (0.13, .046, .05, .002), (0.152, .043, .047, 0.0), (0.158, .036, .04, 0.0), (0.16, 0, 0, 0)]]

    def mg(c, a, i):
        return TIT if c.z > 0.142 else CER
    P.aggiungi(loft(gl, 36, mg, tagli=(0.142,)))
    P.aggiungi(ugello((X, -0.03, 0.0005), (0, 0, -1), 0.033))                                         # propulsore della suola
    PUNTI.append(('suola.L', 'piede.L', Vector((X, -0.03, -0.004)), Vector((0, 0, -1))))
    return P


SEZ_GAMBA = [{'w': w, 'rx': rx, 'ry': ry, 'cx': 0.105, 'cy': cy, 'e': 2.5} for w, rx, ry, cy in [
    (0.105, .036, .038, .004), (0.15, .041, .045, .006), (0.24, .05, .057, .010), (0.34, .056, .065, .013),
    (0.42, .053, .061, .008), (0.48, .048, .053, .003), (0.53, .043, .046, 0.0), (0.545, 0.0, 0.0, 0.0)]]


def gamba():
    X = 0.105
    P = Pezzo()
    P.aggiungi(loft(SEZ_GAMBA, 32, TES))
    # schiniere davanti (punta verso il ginocchio) e polpaccio dietro; fra i due, sul fianco esterno, il filo acceso
    P.aggiungi(lastra(SEZ_GAMBA, FRONTE - 1.3, FRONTE + 1.3, 0.16, lambda a: 0.452 - 0.05 * campana(a, FRONTE, 1.3) ** 2, 0.011, 0.008, CER,
                      na=22, nw=12, solchi=(0.3,)))
    P.aggiungi(lastra(SEZ_GAMBA, math.pi / 2 - 1.18, math.pi / 2 + 1.18, 0.2, 0.425, 0.009, 0.008, CER, na=18, nw=10))
    P.aggiungi(placca(superficie(SEZ_GAMBA, 0.3, 0.05), 0, 0, (0.0034, 0.003, 0.07), LUC))
    # bordo di titanio in fondo allo stinco (il gambaletto dello stivale ci entra sotto)
    P.aggiungi(lastra(SEZ_GAMBA, 0, None, 0.122, 0.162, 0.013, 0.006, TIT, na=32, nw=4))
    # ginocchio: giunto di tessuto, ginocchiera di ceramica con la piastrina di titanio
    P.aggiungi(ellissoide((X, 0.0, 0.52), (0.05, 0.05, 0.05), (2, 2), (20, 10), TES))
    P.aggiungi(ellissoide((X, -0.046, 0.528), (0.041, 0.024, 0.05), (2.8, 2.6), (22, 12), TIT))
    # caviglia: giunto di tessuto (sta dentro il gambaletto)
    P.aggiungi(ellissoide((X, 0.004, 0.105), (0.043, 0.045, 0.04), (2.2, 2.2), (20, 10), TES))
    return P


def coscia():
    X0, X1 = 0.100, 0.104

    def cx(w):
        return X1 + (X0 - X1) * (w - 0.52) / (0.935 - 0.52)
    sez = [{'w': w, 'rx': rx, 'ry': ry, 'cx': cx(w), 'cy': cy, 'e': 2.4} for w, rx, ry, cy in [
        (0.53, .049, .053, 0.0), (0.58, .059, .065, -.002), (0.70, .073, .079, -.004), (0.82, .083, .089, -.006),
        (0.91, .083, .087, -.002), (0.965, .067, .071, 0.0), (0.99, 0.0, 0.0, 0.0)]]
    P = loft(sez, 36, TES)
    # piastra davanti e di fuori (più alta sul fianco), piastra dietro; nel taglio sul fianco il filo acceso
    P.aggiungi(lastra(sez, FRONTE - 0.95, -0.13, 0.6, lambda a: 0.862 + 0.04 * (1 - campana(a, -0.13, 1.45 + 0.95)), 0.012, 0.009, CER,
                      na=22, nw=12, solchi=(0.62,)))
    P.aggiungi(lastra(sez, 0.13, math.pi / 2 + 0.95, 0.63, 0.85, 0.01, 0.008, CER, na=18, nw=10))
    P.aggiungi(placca(superficie(sez, 0.745, 0.0), 0, 0, (0.0036, 0.003, 0.075), LUC))
    P.aggiungi(ellissoide((X0, 0.0, 0.935), (0.07, 0.07, 0.07), (2, 2), (20, 10), TES))
    return P


SEZ_BACINO = [{'w': w, 'rx': rx, 'ry': ry, 'e': 2.8} for w, rx, ry in [
    (0.835, .092, .068), (0.875, .142, .09), (0.935, .163, .103), (1.0, .163, .103), (1.05, .146, .096), (1.095, .13, .088), (1.11, 0, 0)]]


def bacino():
    S = SEZ_BACINO
    P = loft(S, 44, TES)
    # cintura di titanio con le luci; piastre sui fianchi, davanti (a punta) e dietro
    P.aggiungi(lastra(S, 0, None, 0.995, 1.045, 0.012, 0.006, TIT, na=48, nw=4))
    for du in (-0.05, 0.0, 0.05):
        P.aggiungi(placca(superficie(S, 1.02, FRONTE + du / 0.17), 0, 0, (0.013, 0.004, 0.0065), LUC, sopra=0.009))
    for c in (0.0, math.pi):
        P.aggiungi(placca(superficie(S, 1.02, c), 0, 0, (0.02, 0.004, 0.0055), LUC, sopra=0.009))
        P.aggiungi(lastra(S, c - 0.72, c + 0.72, 0.862, 0.985, 0.011, 0.008, CER, na=16, nw=8))
    P.aggiungi(lastra(S, FRONTE - 0.56, FRONTE + 0.56, lambda a: 0.848 + 0.05 * campana(a, FRONTE, 0.56) ** 1.4, 0.986, 0.012, 0.008, CER,
                      na=16, nw=8))
    P.aggiungi(lastra(S, math.pi / 2 - 0.66, math.pi / 2 + 0.66, 0.874, 0.986, 0.011, 0.008, CER, na=16, nw=8))
    return P


SEZ_BUSTO = [{'w': w, 'rx': rx, 'ry': ry, 'cy': cy, 'e': e} for w, rx, ry, cy, e in [
    (1.03, .124, .087, 0.0, 2.6), (1.10, .128, .089, -.004, 2.6), (1.18, .143, .096, -.008, 2.7), (1.26, .167, .107, -.012, 2.8),
    (1.34, .189, .117, -.014, 3.0), (1.41, .2, .12, -.012, 3.2), (1.46, .188, .11, -.004, 3.0), (1.50, .128, .084, 0.0, 2.6),
    (1.53, .068, .057, 0.0, 2.4), (1.545, .058, .05, 0.0, 2.2), (1.55, 0.0, 0.0, 0.0, 2.0)]]


def busto():
    S = SEZ_BUSTO
    P = loft(S, 56, TES)
    # pettorale: una piastra spessa, bordo di sotto che sale sui fianchi; scanalatura accesa sotto il collo
    def pett(u, v):     # due pettorali in rilievo
        return 0.011 + 0.008 * sum(math.exp(-((u - c) / 0.17) ** 2 - ((v - 0.52) / 0.32) ** 2) for c in (0.31, 0.69))
    P.aggiungi(lastra(S, FRONTE - 1.2, FRONTE + 1.2, lambda a: 1.25 + 0.08 * campana(a, FRONTE, 1.2) ** 1.5,
                      lambda a: 1.468 - 0.02 * campana(a, FRONTE, 1.2) ** 2, pett, 0.01, CER, na=34, nw=16))
    # addominali: tre fasce
    for w0, w1, la in ((1.188, 1.236, 0.8), (1.133, 1.181, 0.72), (1.078, 1.126, 0.63)):
        P.aggiungi(lastra(S, FRONTE - la, FRONTE + la, w0, w1, 0.009, 0.006, CER, na=18, nw=5, solchi_u=(0.5,)))
    # schiena e fianchi di titanio
    P.aggiungi(lastra(S, math.pi / 2 - 1.12, math.pi / 2 + 1.12, 1.2, 1.466, 0.012, 0.009, CER, na=26, nw=12, solchi=(0.42,)))
    for c in (0.0, math.pi):
        P.aggiungi(lastra(S, c - 0.3, c + 0.3, 1.215, 1.39, 0.007, 0.006, TIT, na=10, nw=8))
    # collare di titanio (il casco ci si appoggia)
    P.aggiungi(lastra(S, 0, None, 1.47, 1.516, 0.012, 0.006, TIT, na=56, nw=4))
    # simbolo di Nemesi sul petto, acceso: l'arco (due aste che si incontrano in alto) e l'asta dritta a destra
    s = superficie(S, 1.392, FRONTE)
    P.aggiungi(placca(s, -0.016, 0.0, (0.0058, 0.004, 0.027), LUC, gradi=32, sopra=0.0135))
    P.aggiungi(placca(s, 0.013, 0.0, (0.0058, 0.004, 0.027), LUC, gradi=-32, sopra=0.0135))
    P.aggiungi(placca(s, 0.043, -0.003, (0.0056, 0.004, 0.023), LUC, sopra=0.0135))
    # fessure accese ai lati, sotto il pettorale
    for k in (-1, 1):
        P.aggiungi(placca(superficie(S, 1.262, FRONTE + k * 0.78), 0, 0, (0.03, 0.003, 0.0032), LUC, gradi=90 + k * 16))
    # zaino: guscio di ceramica, cornice di grafite, due luci verticali, alette e due bocchette in basso
    P.aggiungi(ellissoide((0, 0.126, 1.318), (0.112, 0.05, 0.13), (5, 4.5), (36, 16), CER))
    P.aggiungi(ellissoide((0, 0.17, 1.33), (0.062, 0.012, 0.095), (5, 5), (20, 10), GRA))
    for k in (-1, 1):
        P.aggiungi(ellissoide((0.044 * k, 0.18, 1.335), (0.0045, 0.004, 0.072), (4, 4), (8, 6), LUC))
        R = ruota(14 * k, 'Y', (0.085 * k, 0.15, 1.43))
        P.aggiungi(ellissoide((0.085 * k, 0.15, 1.43), (0.009, 0.05, 0.075), (5, 5), (12, 8), CER).trasformato(R).orienta())
        P.aggiungi(ellissoide((0.085 * k, 0.197, 1.43), (0.0055, 0.004, 0.06), (4, 4), (8, 6), TIT).trasformato(R).orienta())
        P.aggiungi(ugello((0.052 * k, 0.13, 1.186), (0, 0.25, -1), 0.02))
    return P


SEZ_CASCO = [{'w': w, 'rx': rx, 'ry': ry, 'cy': cy, 'e': 2.35} for w, rx, ry, cy in [
    (1.565, .056, .062, -.008), (1.585, .083, .094, -.01), (1.62, .098, .113, -.008), (1.665, .104, .122, -.005),
    (1.715, .105, .124, -.003), (1.765, .1, .119, -.001), (1.805, .087, .104, 0.0), (1.833, .065, .079, .002),
    (1.851, .036, .044, .004), (1.86, 0.0, 0.0, .004)]]


def forma_casco(a, w):
    f = fronte(a)
    return 1.0 + 0.05 * max(0.0, f) ** 8 * (1 - min(1, abs(w - 1.7) / 0.16))    # leggera prua davanti


def testa():
    P = loft([{'w': 1.49, 'rx': .05, 'ry': .05}, {'w': 1.59, 'rx': .047, 'ry': .05}], 20, TES)   # collo

    def m(c, a, i):
        if c.z < 1.598:
            return TIT                                   # anello del collo
        return CER
    P.aggiungi(loft(SEZ_CASCO, 72, m, tagli=(1.598,), forma=forma_casco))
    # visiera: vetro fumé che avvolge il viso (bordo di sotto più basso al centro), su una cornice di grafite
    def w0(a):
        return 1.652 + 0.04 * campana(a, FRONTE, 1.15) ** 1.25

    def w1(a):
        return 1.772 - 0.006 * (1 - campana(a, FRONTE, 0.3)) - 0.016 * campana(a, FRONTE, 1.15) ** 2
    P.aggiungi(lastra(SEZ_CASCO, FRONTE - 1.15, FRONTE + 1.15, w0, w1, 0.0045, 0.004, GRA, na=34, nw=10, forma=forma_casco))
    P.aggiungi(lastra(SEZ_CASCO, FRONTE - 1.1, FRONTE + 1.1, lambda a: w0(a) + 0.004, lambda a: w1(a) - 0.004, 0.0085, 0.006, VIS,
                      na=34, nw=10, forma=forma_casco))
    # riga accesa sotto la visiera, cresta di titanio dietro, presa sulla nuca
    P.aggiungi(lastra(SEZ_CASCO, FRONTE - 0.5, FRONTE + 0.5, 1.632, 1.6375, 0.0025, 0.0015, LUC, na=14, nw=2, forma=forma_casco))
    P.aggiungi(lastra(SEZ_CASCO, math.pi / 2 - 0.12, math.pi / 2 + 0.12, 1.62, 1.848, 0.006, 0.005, TIT, na=6, nw=16, forma=forma_casco))
    P.aggiungi(lastra(SEZ_CASCO, FRONTE - 0.12, FRONTE + 0.12, 1.784, 1.848, 0.006, 0.005, TIT, na=6, nw=8, forma=forma_casco))
    # dischi ai lati del casco con l'anello acceso
    disco = [{'w': -0.012, 'rx': .036, 'ry': .036}, {'w': 0.005, 'rx': .036, 'ry': .036}, {'w': 0.009, 'rx': .031, 'ry': .031},
             {'w': 0.009, 'rx': .024, 'ry': .024}, {'w': 0.012, 'rx': .02, 'ry': .02}, {'w': 0.012, 'rx': 0.0, 'ry': 0.0}]

    def md(c, a, i):
        return LUC if i == 2 else (TIT if i >= 3 else CER)
    D = loft(disco, 28, md, tappi=(True, False))
    for k in (-1, 1):
        M = Matrix.Translation(Vector((0.1 * k, 0.012, 1.695))) @ Matrix.Rotation(math.radians(90 * k), 4, 'Y')
        P.aggiungi(D.trasformato(M).orienta())
    return P


def braccio():
    P = Pezzo()
    P.aggiungi(ellissoide((0.205, 0.0, 1.445), (0.06, 0.06, 0.06), (2, 2), (20, 10), TES))

    def cx(w):
        return 0.222 + (0.207 - 0.222) * (w - 1.15) / 0.29
    sez = [{'w': w, 'rx': rx, 'ry': ry, 'cx': cx(w), 'e': 2.4} for w, rx, ry in [
        (1.15, .046, .049), (1.20, .053, .056), (1.30, .058, .061), (1.40, .057, .06), (1.44, .048, .052), (1.455, 0, 0)]]
    P.aggiungi(loft(sez, 32, TES))
    P.aggiungi(lastra(sez, -1.75, 1.75, 1.205, 1.36, 0.01, 0.008, CER, na=20, nw=10, solchi=(0.5,), solchi_luce=True))
    # spallaccio: cupola di ceramica, labbro di titanio sotto, filo acceso fra i due
    sp = [{'w': w, 'rx': rx, 'ry': ry, 'e': 2.6} for w, rx, ry in [
        (-0.05, .07, .074), (-0.03, .084, .088), (-0.004, .088, .092), (0.02, .085, .089), (0.045, .072, .076), (0.062, .046, .05), (0.07, 0, 0)]]

    def ms(c, a, i):
        if c.z < -0.03:
            return TIT
        if c.z < -0.024:
            return LUC
        return CER
    spalla = loft(sp, 40, ms, tagli=(-0.03, -0.024), tappi=(True, False))
    # secondo strato: una piastra sopra la cupola, di fuori, con la sua scanalatura accesa
    spalla.aggiungi(lastra(sp, -1.25, 1.25, -0.012, 0.05, 0.007, 0.006, CER, na=20, nw=8, solchi=(0.38,), solchi_luce=True))
    Mspalla = Matrix.Translation(Vector((0.226, 0.0, 1.462))) @ Matrix.Rotation(math.radians(17), 4, 'Y')
    P.aggiungi(spalla.trasformato(Mspalla))
    return P


def avambraccio():
    P = Pezzo()
    P.aggiungi(ellissoide((0.222, 0.0, 1.15), (0.046, 0.046, 0.046), (2, 2), (18, 9), TES))

    def cx(w):
        return 0.23 + (0.223 - 0.23) * (w - 0.885) / 0.255
    sez = [{'w': w, 'rx': rx, 'ry': ry, 'cx': cx(w), 'e': 2.8} for w, rx, ry in [
        (0.874, .036, .04), (0.9, .042, .046), (0.96, .052, .055), (1.04, .054, .056), (1.1, .047, .05), (1.135, .037, .041), (1.145, 0, 0)]]
    P.aggiungi(loft(sez, 32, TES))
    # bracciale di ceramica che si allarga verso il polso, anello acceso al polso, gomito di titanio
    P.aggiungi(lastra(sez, 0, None, 0.918, 1.085, lambda u, v: 0.009 + 0.009 * (1 - v) ** 2, 0.007, CER, na=40, nw=12, solchi=(0.55,)))
    P.aggiungi(lastra(sez, 0, None, 0.899, 0.906, 0.004, 0.002, LUC, na=32, nw=2))
    P.aggiungi(lastra(sez, math.pi / 2 - 0.85, math.pi / 2 + 0.85, 1.088, 1.13, 0.008, 0.006, TIT, na=12, nw=5))
    return P


def mano():
    X = 0.23
    P = Pezzo()

    def mp(c, a, i):
        return GOM if c.x < X - 0.004 else CER
    P.aggiungi(ellissoide((X, 0.0, 0.83), (0.021, 0.041, 0.047), (3.4, 3.0), (20, 10), mp))
    for y, L in zip((-0.028, -0.0095, 0.0095, 0.028), (0.034, 0.038, 0.036, 0.03)):
        dito = ellissoide((X - 0.002, y, 0.783 - L), (0.0125, 0.0092, L), (2.6, 2.4), (12, 8), GOM)
        P.aggiungi(dito.trasformato(ruota(10, 'Y', (X - 0.002, y, 0.783))).orienta())
        P.aggiungi(ellissoide((X + 0.004, y, 0.772 - L * 0.6), (0.006, 0.0075, L * 0.42), (3, 3), (8, 6), TIT).trasformato(ruota(10, 'Y', (X - 0.002, y, 0.783))).orienta())
    pollice = ellissoide((X - 0.01, -0.044, 0.82), (0.011, 0.011, 0.026), (2.4, 2.4), (12, 8), GOM)
    P.aggiungi(pollice.trasformato(ruota(-35, 'X', (X - 0.01, -0.044, 0.842))).orienta())
    P.aggiungi(ellissoide((X + 0.012, 0.0, 0.789), (0.012, 0.046, 0.012), (4, 3), (16, 6), TIT))       # nocche
    P.aggiungi(ellissoide((X + 0.016, 0.0, 0.836), (0.008, 0.032, 0.03), (4, 4), (12, 6), CER))       # dorso
    P.aggiungi(ugello((X - 0.0205, 0.0, 0.832), (-1, 0, 0), 0.022))
    # un poco più grande, intorno al polso (in pagina il pilota è piccolo e le mani devono leggersi)
    polso = Vector(PERNI['mano.L'][0])
    S = Matrix.Translation(polso) @ Matrix.Scale(MANO, 4) @ Matrix.Translation(-polso)
    PUNTI.append(('palmo.L', 'mano.L', S @ Vector((X - 0.025, 0.0, 0.832)), Vector((-1, 0, 0))))
    return P.trasformato(S)


# ═════════════════════════ occlusione ambientale (per parte, nella posa a riposo) ═════════════════════════
def occlusione(P):
    """Per ogni vertice: quanta luce del cielo arriva (1 = libero, 0 = chiuso), con AO_RAGGI raggi nell'emisfero della normale
    (distribuiti col coseno) contro la parte stessa. Solo la parte: le parti si muovono l'una rispetto all'altra."""
    nv = len(P.v)
    norm = [Vector() for _ in range(nv)]
    polys = []
    for idx, _ in P.f:
        polys.append(list(idx))
        p0 = P.v[idx[0]]
        for k in range(1, len(idx) - 1):
            fn = (P.v[idx[k]] - p0).cross(P.v[idx[k + 1]] - p0)
            for i in (idx[0], idx[k], idx[k + 1]):
                norm[i] += fn
    bvh = BVHTree.FromPolygons([tuple(v) for v in P.v], polys, all_triangles=False, epsilon=0.0)
    # direzioni nell'emisfero (spirale di Fibonacci, distribuite col coseno)
    dirs = []
    for k in range(AO_RAGGI):
        r = math.sqrt((k + 0.5) / AO_RAGGI)
        ph = k * 2.399963229728653
        dirs.append((r * math.cos(ph), r * math.sin(ph), math.sqrt(max(0.0, 1 - r * r))))
    ao = np.ones(nv, np.float32)
    for i in range(nv):
        n = norm[i]
        if n.length < 1e-12:
            continue
        n = n.normalized()
        t = n.orthogonal().normalized()
        b = n.cross(t)
        o = P.v[i] + n * 0.0006
        occ = 0.0
        for dx, dy, dz in dirs:
            d = t * dx + b * dy + n * dz
            hit = bvh.ray_cast(o, d, AO_DIST)
            if hit[0] is not None:
                occ += 1.0 - (hit[3] / AO_DIST) ** 1.5
        ao[i] = 1.0 - occ / AO_RAGGI
    return ao


def togli_nascoste(P, dist=0.035):
    """Toglie le facce coperte (sottotuta sotto le piastre, cornice sotto il vetro della visiera, retro dello zaino…): una faccia
    sparisce se da ognuno dei suoi vertici un raggio lungo la normale incontra la parte stessa entro dist. Il bordo delle piastre
    affonda nella sottotuta, quindi dove una faccia manca sopra c'è sempre la piastra: nessun buco si vede."""
    nv = len(P.v)
    norm = [Vector() for _ in range(nv)]
    for idx, _ in P.f:
        p0 = P.v[idx[0]]
        for k in range(1, len(idx) - 1):
            fn = (P.v[idx[k]] - p0).cross(P.v[idx[k + 1]] - p0)
            for i in (idx[0], idx[k], idx[k + 1]):
                norm[i] += fn
    bvh = BVHTree.FromPolygons([tuple(v) for v in P.v], [list(i) for i, _ in P.f], all_triangles=False, epsilon=0.0)
    coperto = [False] * nv
    for i in range(nv):
        n = norm[i]
        if n.length < 1e-12:
            continue
        n = n.normalized()
        hit = bvh.ray_cast(P.v[i] + n * 0.0008, n, dist)
        coperto[i] = hit[0] is not None
    prima = len(P.f)
    P.f = [(idx, m) for idx, m in P.f if not all(coperto[i] for i in idx)]
    return prima - len(P.f)


# ═════════════════════════ in Blender: oggetti, materiali, anteprima ═════════════════════════
def materiale_blender(nome, col, met, ruv, emis, tipo):
    m = bpy.data.materials.new(nome)
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Metallic'].default_value = met
    b.inputs['Roughness'].default_value = ruv
    if emis > 0:
        b.inputs['Emission Color'].default_value = (*col, 1)
        b.inputs['Emission Strength'].default_value = emis * (1.0 if tipo != 2 else 1.5)
    if tipo == 1:
        b.inputs['Coat Weight'].default_value = 1.0
        b.inputs['Coat Roughness'].default_value = 0.02
        try:
            b.inputs['Thin Film Thickness'].default_value = 420.0
            b.inputs['Thin Film IOR'].default_value = 1.9
        except Exception:
            pass
    if tipo == 3:
        b.inputs['Coat Weight'].default_value = 1.0
        b.inputs['Coat Roughness'].default_value = 0.05
    return m


def mostra_occlusione(attiva):
    """Per la vista di controllo 'ao': ogni materiale del pilota mostra solo l'occlusione cotta nei vertici (bianco = libero)."""
    for n, *_ in MATERIALI:
        m = bpy.data.materials.get(n)
        nt = m.node_tree
        out = nt.nodes.get('Material Output')
        if attiva:
            attr = nt.nodes.new('ShaderNodeVertexColor')
            attr.layer_name = 'ao'
            em = nt.nodes.new('ShaderNodeEmission')
            nt.links.new(attr.outputs['Color'], em.inputs['Color'])
            nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
        else:
            nt.links.new(nt.nodes.get('Principled BSDF').outputs['BSDF'], out.inputs['Surface'])


def crea_oggetti(parti):
    mats = [materiale_blender(n, hex_lin(c), me, r, e, t) for n, c, me, r, e, t in MATERIALI]
    ogg = {}
    for nome, (P, perno, genitore, ao) in parti.items():
        pv = Vector(perno)
        me = bpy.data.meshes.new(nome)
        me.from_pydata([tuple(v - pv) for v in P.v], [], [list(f) for f, _ in P.f])
        for mm in mats:
            me.materials.append(mm)
        me.polygons.foreach_set('material_index', [m for _, m in P.f])
        me.update()
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(LISCIO))
        ca = me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT')
        col = np.repeat(ao[:, None], 4, axis=1).astype(np.float32)
        col[:, 3] = 1.0
        ca.data.foreach_set('color', col.reshape(-1))
        ob = bpy.data.objects.new(nome, me)
        bpy.context.scene.collection.objects.link(ob)
        ogg[nome] = ob
    for nome, (P, perno, genitore, ao) in parti.items():
        ob = ogg[nome]
        if genitore:
            ob.parent = ogg[genitore]
            ob.location = Vector(perno) - Vector(parti[genitore][1])
        else:
            ob.location = Vector(perno)
    return ogg


def esporta(parti, ogg):
    nomi = list(parti.keys())
    dati = bytearray(b'PILO' + struct.pack('<IIII', 2, len(MATERIALI), len(nomi), len(PUNTI)) + struct.pack('<f', ALTEZZA))

    def allinea():
        dati.extend(b'\0' * ((-len(dati)) % 4))

    def three(v):
        return (v[0], v[2], -v[1])
    for n, c, me, r, e, t in MATERIALI:
        dati.extend(struct.pack('<8f', *hex_lin(c), me, r, e, t, 0.0))
    tri_tot = 0
    for nome in nomi:
        P, perno, genitore, ao = parti[nome]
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
        occ = np.clip(np.round(ao[uniche[:, 0]] * 255), 0, 255).astype(np.uint8)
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
        dati.extend(occ.tobytes())
        allinea()
        dati.extend((idx.astype(np.uint16) if len(pos) <= 65535 else idx.astype(np.uint32)).tobytes())
        allinea()
        tri_tot += len(idx) // 3
        print('%-14s %6d vertici %6d triangoli  occlusione media %.2f' % (nome, len(pos), len(idx) // 3, float(occ.mean()) / 255))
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
    try:
        sc.view_settings.view_transform = 'AgX'
    except Exception:
        pass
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
    luce('chiave', 'AREA', (-2.2, -2.6, 3.0), 700, (1.0, 0.95, 0.88), 2.2)
    luce('verde', 'AREA', (2.4, 2.2, 1.8), 500, (0.75, 1.0, 0.35), 1.5)
    luce('blu', 'AREA', (2.6, -2.0, 0.6), 200, (0.55, 0.7, 1.0), 2.0)
    luce('alto', 'AREA', (0.0, 0.5, 3.6), 220, (1.0, 1.0, 1.0), 3.0)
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

    def scatta(nome, pos, mira=(0, 0, 0.93), lente=70):
        cd.lens = lente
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
    if 'viso' in VISTE:
        scatta('viso', (0.75, -1.7, 1.62), (0, 0, 1.45), 85)
    if 'ao' in VISTE:
        mostra_occlusione(True)
        scatta('ao', (1.7, -3.9, 1.45))
        scatta('ao-dietro', (-1.6, 3.9, 1.5))
        mostra_occlusione(False)
    if 'volo' in VISTE:
        # posa di prova: in volo stazionario, braccia aperte e palmi verso il basso, ginocchia un poco piegate, punte giù
        for k, s in (('L', 1), ('R', -1)):
            ogg['braccio.' + k].rotation_euler = (0, math.radians(-28 * s), 0)
            ogg['avambraccio.' + k].rotation_euler = (math.radians(-12), 0, 0)
            ogg['mano.' + k].rotation_euler = (0, math.radians(-80 * s), 0)
            ogg['coscia.' + k].rotation_euler = (math.radians(-8), math.radians(-4 * s), 0)
            ogg['gamba.' + k].rotation_euler = (math.radians(14), 0, 0)
            ogg['piede.' + k].rotation_euler = (math.radians(24), 0, 0)
        ogg['bacino'].location.z += 0.35
        scatta('volo', (2.2, -3.6, 1.2), (0, 0, 1.2))


def main():
    svuota()
    costruttori = {'bacino': bacino, 'busto': busto, 'testa': testa, 'braccio.L': braccio, 'avambraccio.L': avambraccio,
                   'mano.L': mano, 'coscia.L': coscia, 'gamba.L': gamba, 'piede.L': piede}
    parti = {}
    specchio = Matrix.Scale(-1, 4, Vector((1, 0, 0)))
    for nome, fn in costruttori.items():
        P = fn()
        ao = occlusione(P)
        via = togli_nascoste(P)
        print('%-14s %5d facce nascoste tolte' % (nome, via))
        perno, gen = PERNI[nome]
        parti[nome] = (P, perno, gen, ao)
        if nome.endswith('.L'):
            nr = nome[:-2] + '.R'
            gr = gen[:-2] + '.R' if gen and gen.endswith('.L') else gen
            parti[nr] = (P.trasformato(specchio), (-perno[0], perno[1], perno[2]), gr, ao)
    for nome, parte, p, d in list(PUNTI):
        PUNTI.append((nome[:-2] + '.R', parte[:-2] + '.R', Vector((-p.x, p.y, p.z)), Vector((-d.x, d.y, d.z))))
    # ordine: ogni genitore prima dei suoi figli
    ordine = ['bacino', 'busto', 'testa', 'braccio.L', 'avambraccio.L', 'mano.L', 'braccio.R', 'avambraccio.R', 'mano.R',
              'coscia.L', 'gamba.L', 'piede.L', 'coscia.R', 'gamba.R', 'piede.R']
    parti = {k: parti[k] for k in ordine}
    ogg = crea_oggetti(parti)
    esporta(parti, ogg)
    if ANTEPRIMA:
        anteprima(ogg)


main()
