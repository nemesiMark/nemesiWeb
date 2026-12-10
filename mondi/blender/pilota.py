# Mondi — il pilota del Game Mode (dalla 3.90): personaggio originale di Nemesi con i propulsori nei palmi e sotto gli stivali.
# Dalla 4.39 la tuta è quella della foto scelta da Mark (mondi/sorgenti/tuta-foto.jpg, fuori dal repo): piastre bianco
# perla lucide (con la vernice trasparente) col filo d'oro intorno, sottotuta blu notte, pantaloni di tessuto chiaro, luci azzurre,
# stella accesa sul petto, casco bianco con la visiera fumé nella cornice d'oro. Propulsori a campana come i motori a razzo (gola
# che si accende di rosso, metallo brunito dal calore). Le piastre sono lastre vere (spessore, bordo arrotondato, scanalature):
# fra l'una e l'altra si vede la sottotuta. L'occlusione ambientale di ogni parte si calcola qui (raggi sul modello) e si salva
# nel file, vertice per vertice.
# Tutto da script in Blender: ogni parte del corpo è un oggetto con l'origine nel suo giunto (bacino, busto, testa, braccia,
# avambracci, mani, cosce, gambe, piedi), così in pagina mondi/gioco.js lo muove come un manichino (pose e passi calcolati a ogni
# fotogramma, gambe con la cinematica inversa). I punti dei propulsori (palmi e suole) si salvano con la direzione della spinta.
#
# Uso (dalla cartella mondi/blender):
#   B=/Applications/Blender.app/Contents/MacOS/Blender
#   $B -b --factory-startup --python pilota.py -- out=../pilota.bin [anteprima=/tmp/pilota] [campioni=64] [viste=foto,tre,lato,dietro,volo,viso,ugelli]
#   computer (dalla 4.40): $B -b --factory-startup --python pilota.py -- livello=pc out=../pilota-pc.bin anteprima=/tmp/pc \
#                          posa=foto/posa.json viste=fotocamera,codici,gioco,tre,lato,dietro,volo,ugelli
#   Con posa= e le viste 'fotocamera' e 'codici' fa il render con la camera ricostruita dalla foto (e i colori in codice per
#   zona, per misurare lo scostamento con foto/confronta.py); 'gioco' è la vista da dietro come nel Game Mode (prova della sagoma).
# Con anteprima= salva anche i render di prova (Cycles): come nella foto, davanti di tre quarti, di lato, dietro, in volo e il primo piano.
# livello=sito (normale, per la pagina) o livello=alto (per il gioco in Unreal, nemesiGame/strumenti/pilota_fbx.py: circa 7 volte i
# triangoli, sezioni lisce più fitte e i dettagli del tessuto: trapunte, cuciture, soffietti, tubi corrugati).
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
VISTE = A.get('viste', 'foto,tre,lato,dietro,volo,viso,ugelli').split(',')
MANO = 1.2           # scala delle mani
LISCIO = 40          # gradi: sotto quest'angolo le facce si raccordano (normali lisce), sopra lo spigolo resta vivo
ALTEZZA = 1.86       # suole → cima del casco (metri); in pagina si scala all'altezza del pilota nel gioco
# 'sito' (telefono: pilota.bin, fermo alla 4.39), 'pc' (computer: pilota-pc.bin, dalla 4.40, fedele alla foto),
# 'alto' (per Unreal: più segmenti e i dettagli fini)
LIVELLO = A.get('livello', 'sito')
ALTO = LIVELLO == 'alto'
PC = LIVELLO == 'pc'
DETT = ALTO or PC                    # dettagli del tessuto (trapunte, cuciture, soffietti, tubi corrugati)
FA = 3.0 if ALTO else 1.8 if PC else 1.0            # moltiplicatore dei segmenti
PASSO_W = 0.005 if ALTO else 0.014 if PC else 0.03  # distanza massima fra le sezioni dei loft (metri)
AO_RAGGI = 20 if ALTO else 28 if PC else 40         # occlusione: raggi per vertice
LUCE_FOTO = float(A.get('luce', '1'))   # dalla 4.40: forza delle luci della vista 'fotocamera' (tarata sull'esposizione della foto)
POSA = A.get('posa', '')             # posa.json (camera e posa della foto, da mondi/blender/foto/adatta.py) per la vista 'fotocamera'
AO_DIST = 0.11       # occlusione: fin dove si guarda (metri)


def hex_lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


# nome, colore (sRGB), metallo, ruvidità, emissione, tipo (0 pieno, 1 vetro della visiera, 2 ugello: si accende con la spinta,
# 3 ceramica: sopra c'è la vernice trasparente lucida)
# Dalla 4.39 tuta della foto di Mark (mondi/sorgenti/tuta-foto.jpg, fuori dal repo): piastre bianco perla lucide su una
# sottotuta blu notte, finiture d'oro intorno alle piastre, luci azzurre, stella accesa sul petto, pantaloni di tessuto chiaro.
# Ugelli a campana veri (camera, gola, campana brunita dal calore), dentro fuliggine e la gola che si accende di rosso.
MATERIALI = [
    ('ceramica', '#E8EAED', 0.0, 0.26, 0.0, 3),
    ('titanio', '#B3B9C1', 1.0, 0.3, 0.0, 0),
    ('tessuto', '#D5D8DC', 0.0, 0.82, 0.0, 0),
    ('gomma', '#15171B', 0.0, 0.62, 0.0, 0),
    ('visiera', '#04060A', 0.0, 0.04, 0.0, 1),
    ('luce', '#7FE6FF', 0.0, 0.4, 6.0, 0),
    ('ugello', '#FF2A0E', 0.2, 0.4, 3.0, 2),
    ('solco', '#0A0B0D', 0.2, 0.6, 0.0, 0),
    ('blu', '#1F2B47', 0.35, 0.42, 0.0, 0),
    ('tela', '#19223A', 0.0, 0.8, 0.0, 0),
    ('cinghia', '#121827', 0.0, 0.7, 0.0, 0),
    ('oro', '#C9A045', 1.0, 0.3, 0.0, 0),
    ('stella', '#EAFBFF', 0.0, 0.3, 8.0, 0),
    ('bronzo', '#A8834F', 1.0, 0.36, 0.0, 0),
    ('campana', '#4E5674', 1.0, 0.32, 0.0, 0),
    ('fuliggine', '#17130F', 0.0, 0.85, 0.0, 0),
]
if PC or ALTO:
    # dalla 4.40: colori misurati sulla foto (zone in luce, corrette per la luce) e approvati da Mark
    NUOVI = {'ceramica': '#DEDCD6', 'tessuto': '#D2D1CC', 'blu': '#1C2737', 'tela': '#18202E', 'cinghia': '#121A26',
             'oro': '#B8995F', 'luce': '#6FD8EE', 'stella': '#EAFAFC'}
    MATERIALI = [(n, NUOVI.get(n, c), *r) for n, c, *r in MATERIALI]
    # luci meno bruciate: nella foto l'azzurro è colorato (#76ADC4) e la stella ha l'alone azzurrino
    MATERIALI = [(n, c, me, r, {'luce': 1.2, 'stella': 2.0}.get(n, e), t) for n, c, me, r, e, t in MATERIALI]
    MATERIALI = [(n, '#D4F2F8' if n == 'stella' else c, *r) for n, c, *r in MATERIALI]
MI = {m[0]: i for i, m in enumerate(MATERIALI)}
# collo più corto (dalla 4.40, terzo giro sulla foto): casco più basso, dentro la gorgiera
COLLO = -0.035 if (PC or ALTO) else 0.0
ALTEZZA += COLLO
# righe azzurre e stella più larghe (computer e Unreal): nella foto coprono più pixel
K_RIGA = 2.0 if (PC or ALTO) else 1.0
# proporzioni della foto (dalla 4.40, solo computer e Unreal): casco più grande, busto e cosce più larghi, spallacci grandi e alti
K_CASCO, K_BUSTO, K_COSCIA = (1.12, 1.08, 1.06) if (PC or ALTO) else (1.0, 1.0, 1.0)
SPALLA = (1.5, 1.47, 28) if (PC or ALTO) else (1.28, 1.452, 22)   # scala, quota, inclinazione dello spallaccio
CER, TIT, TES, GOM, VIS, LUC, UGE, SOL, BLU, TELA, CIN, ORO, STE, BRO, CAM, FUL = (MI[k] for k in (
    'ceramica', 'titanio', 'tessuto', 'gomma', 'visiera', 'luce', 'ugello', 'solco', 'blu', 'tela', 'cinghia', 'oro', 'stella',
    'bronzo', 'campana', 'fuliggine'))
GRA = BLU
UGELLI = (UGE, BRO, CAM, FUL)   # le facce degli ugelli non si tolgono mai (dentro la campana le pareti si guardano)


def NA(n):
    """Segmenti intorno, secondo il livello."""
    return max(4, int(round(n * FA)))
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


_CURVE = {}


def _curva(sez):
    """Sezioni ordinate per quota con le pendenze di Hermite monotone (Fritsch-Butland) di ogni grandezza, o None se le quote
    non salgono (o scendono) sempre: allora si interpola in linea retta."""
    k = id(sez)
    if k in _CURVE and _CURVE[k][0] is sez:
        return _CURVE[k][1]
    ws = [s['w'] for s in sez]
    d = [b - a for a, b in zip(ws, ws[1:])]
    if len(sez) < 3 or not (all(x > 1e-9 for x in d) or all(x < -1e-9 for x in d)):
        cur = None
    else:
        ss = [dict(DEF, **x) for x in (sez if d[0] > 0 else sez[::-1])]
        xs = [s['w'] for s in ss]
        h = [b - a for a, b in zip(xs, xs[1:])]
        m = {}
        for key in DEF:
            ys = [s[key] for s in ss]
            dd = [(ys[i + 1] - ys[i]) / h[i] for i in range(len(h))]
            mm = [dd[0]] + [0.0] * (len(xs) - 2) + [dd[-1]]
            for i in range(1, len(xs) - 1):
                if dd[i - 1] * dd[i] > 0:
                    w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
                    mm[i] = (w1 + w2) / (w1 / dd[i - 1] + w2 / dd[i])
            m[key] = mm
        cur = (ss, xs, m)
    _CURVE[k] = (sez, cur)
    return cur


def interp(sez, w):
    cur = _curva(sez)
    if cur is not None:
        ss, xs, m = cur
        w = min(xs[-1], max(xs[0], w))
        i = 0
        while i < len(xs) - 2 and w > xs[i + 1]:
            i += 1
        h = xs[i + 1] - xs[i]
        t = (w - xs[i]) / h
        t2, t3 = t * t, t * t * t
        a0, a1, b0, b1 = 2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2
        s = {k: a0 * ss[i][k] + a1 * h * m[k][i] + b0 * ss[i + 1][k] + b1 * h * m[k][i + 1] for k in DEF}
        s['rx'], s['ry'] = max(0.0, s['rx']), max(0.0, s['ry'])
        s['w'] = w
        return s
    for s0, s1 in zip(sez, sez[1:]):
        if (s0['w'] - w) * (s1['w'] - w) <= 0 and s0['w'] != s1['w']:
            t = (w - s0['w']) / (s1['w'] - s0['w'])
            s = {k: s0.get(k, DEF[k]) + (s1.get(k, DEF[k]) - s0.get(k, DEF[k])) * t for k in DEF}
            s['w'] = w
            return s
    raise ValueError('quota fuori dalle sezioni: %r' % w)


def loft(sezioni, n=32, mat=0, tagli=(), forma=None, asse='z', tappi=(True, True), rilievo=None, liscio=True):
    """Superficie per sezioni (superellissi) lungo l'asse: ogni sezione ha w (quota), rx, ry, e, cx, cy.
    tagli: quote in cui aggiungere una sezione (i cambi di materiale cadono proprio lì).
    mat: indice o funzione (centro della faccia, angolo, numero della fascia) → indice.
    forma: funzione (angolo, quota) → fattore del raggio (gobbe, visiera).
    rilievo: funzione (angolo, quota) → metri in fuori (+) o in dentro (-): trapunte, cuciture, soffietti; solo nel livello alto.
    liscio: fra le sezioni si aggiungono quelle della curva liscia (passo PASSO_W) se le quote vanno sempre nello stesso verso."""
    n = NA(n)
    sez = [dict(DEF, **s) for s in sezioni]
    if not DETT:
        rilievo = None
    if liscio and _curva(sez) is not None:
        base = sez
        extra = []
        for s0, s1 in zip(base, base[1:]):
            k = int(math.ceil(abs(s1['w'] - s0['w']) / PASSO_W))
            for j in range(1, k):
                extra.append(interp(base, s0['w'] + (s1['w'] - s0['w']) * j / k))
        tagli = tuple(tagli) + tuple(e['w'] for e in extra)
    if tagli:
        crescente = sez[-1]['w'] > sez[0]['w']
        base_s = sorted(sez, key=lambda s: s['w'])
        gia = set(round(s['w'], 7) for s in sez)
        for w in tagli:
            if round(w, 7) not in gia:
                gia.add(round(w, 7))
                sez.append(interp(base_s, w))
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
            if rilievo:
                rr = math.hypot(u, v)
                if rr > 1e-6:
                    f = 1.0 + rilievo(a, s['w']) / rr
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
    n1 = max(4, int(round(n[1] * FA)))
    for i in range(n1 + 1):
        phi = -math.pi / 2 + math.pi * i / n1
        cp, sp = math.cos(phi), math.sin(phi)
        fx = abs(cp) ** (2.0 / e[1]) if i not in (0, n1) else 0.0
        fz = math.copysign(abs(sp) ** (2.0 / e[1]), sp)
        sez.append({'w': rz * fz, 'rx': rx * fx, 'ry': ry * fx, 'e': e[0]})
    P = loft(sez, n[0], mat, tagli=tagli, tappi=(False, False), liscio=False)
    T = Matrix.Translation(Vector(c)) @ (M if M is not None else Matrix.Identity(4))
    return P.trasformato(T).orienta()


def ruota(gradi, asse, centro=(0, 0, 0)):
    c = Vector(centro)
    return Matrix.Translation(c) @ Matrix.Rotation(math.radians(gradi), 4, asse) @ Matrix.Translation(-c)


_SEZ = {}


def superficie(sezioni, w, a, forma=None, asse='z', rilievo=None):
    """Punto della superficie di un loft, con i versori: intorno (t), lungo l'asse (b), fuori (n)."""
    k = id(sezioni)
    if k not in _SEZ or _SEZ[k][0] is not sezioni:
        _SEZ[k] = (sezioni, [dict(DEF, **s) for s in sezioni])
    sez = _SEZ[k][1]
    if not DETT:
        rilievo = None
    lo, hi = min(s['w'] for s in sez), max(s['w'] for s in sez)

    def p(a, w):
        w = min(hi, max(lo, w))
        s = interp(sez, w)
        u, v = se(a, s['rx'], s['ry'], s['e'])
        if forma:
            f = forma(a, w)
            u *= f
            v *= f
        if rilievo:
            rr = math.hypot(u, v)
            if rr > 1e-6:
                f = 1.0 + rilievo(a, w) / rr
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
           solchi_luce=False, solchi_u=(), rilievo=None):
    """Piastra dell'armatura appoggiata sulla superficie di un loft (sez): copre gli angoli a0..a1 (a1 None = anello intero) e le
    quote w0..w1 (numeri o funzioni dell'angolo); sporge di spess (numero o funzione di u, v in 0..1) con il bordo arrotondato
    largo bordo (metri) e gli angoli tondi. Il bordo affonda un poco nella superficie: la giunzione non si vede.
    solchi: frazioni dell'altezza (0..1) in cui la piastra ha una scanalatura (profondità, mezza larghezza in solco);
    solchi_luce: il fondo delle scanalature è una luce verde; solchi_u: scanalature lungo l'asse (frazioni degli angoli)."""
    na, nw = NA(na), NA(nw)
    chiusa = a1 is None
    if chiusa:
        a0, a1 = 0.0, 2 * math.pi
    W0 = w0 if callable(w0) else (lambda a, _v=w0: _v)
    W1 = w1 if callable(w1) else (lambda a, _v=w1: _v)
    SP = spess if callable(spess) else (lambda u, v, _s=spess: _s)
    S = sez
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
            p, t, b, n = superficie(sez, w, a, forma, asse, rilievo)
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


def ugello(c, d, r, L=None, attuatori=True):
    """Propulsore a campana (come un motore a razzo): flangia e camera di combustione di titanio, gola stretta, campana che si
    allarga fino alla bocca (raggio r) con due costole di rinforzo; fuori il metallo è brunito dal calore (paglia vicino alla gola,
    blu verso la bocca), dentro fuliggine e la gola che si accende (materiale 'ugello') con la spinta.
    Costruito lungo z con la bocca in w = 0 verso -z, poi girato verso la direzione della spinta d e portato in c (centro della bocca)."""
    L = L or r * 1.9
    # (quota, raggio, materiale della fascia che parte da qui verso la sezione dopo)
    prof = [
        (L * 0.70, 0.0, UGE),           # fondo acceso in cima alla camera
        (L * 0.70, r * 0.30, UGE),
        (L * 0.58, r * 0.25, UGE),      # gola (dentro)
        (L * 0.47, r * 0.37, FUL),
        (L * 0.27, r * 0.62, FUL),
        (L * 0.09, r * 0.85, FUL),
        (0.0, r * 0.925, TIT),          # bocca: labbro arrotondato
        (-r * 0.025, r * 0.965, TIT),
        (0.0, r * 1.0, CAM),
        (L * 0.10, r * 0.95, CAM),
        (L * 0.17, r * 0.895, TIT),     # prima costola
        (L * 0.185, r * 0.92, TIT),
        (L * 0.215, r * 0.915, TIT),
        (L * 0.23, r * 0.86, CAM),
        (L * 0.34, r * 0.72, BRO),
        (L * 0.40, r * 0.645, TIT),     # seconda costola
        (L * 0.415, r * 0.67, TIT),
        (L * 0.44, r * 0.66, TIT),
        (L * 0.455, r * 0.6, BRO),
        (L * 0.56, r * 0.44, TIT),
        (L * 0.63, r * 0.37, TIT),      # gola (fuori)
        (L * 0.70, r * 0.46, TIT),      # camera di combustione
        (L * 0.86, r * 0.5, TIT),
        (L * 0.88, r * 0.62, TIT),      # flangia
        (L * 1.0, r * 0.62, TIT),
        (L * 1.0, 0.0, TIT),
    ]
    sez = [{'w': w, 'rx': rr, 'ry': rr} for w, rr, _ in prof]
    mats = [m for _, _, m in prof]
    P = loft(sez, 28, lambda cc, a, i: mats[max(0, min(i, len(mats) - 1))], tappi=(False, False), liscio=False)
    if attuatori:
        # due attuatori dello snodo: dalla flangia alla campana
        for k in (-1, 1):
            P.aggiungi(tubo([(k * r * 0.6, 0, L * 0.94), (k * r * 0.78, 0, L * 0.62), (k * r * 0.93, 0, L * 0.3)], r * 0.06, TIT, n=8))
            P.aggiungi(ellissoide((k * r * 0.92, 0, L * 0.3), (r * 0.1, r * 0.1, r * 0.1), (2, 2), (8, 4), TIT))
    q = Vector((0, 0, -1)).rotation_difference(Vector(d).normalized()).to_matrix().to_4x4()
    return P.trasformato(Matrix.Translation(Vector(c)) @ q).orienta()


def anello(c, d, r0, r1, h, mat, n=32):
    """Anello piatto (rondella) di raggi r0..r1 e spessore h, con la faccia verso d, appoggiato in c."""
    sez = [{'w': 0.0, 'rx': r1, 'ry': r1}, {'w': h, 'rx': r1, 'ry': r1}, {'w': h, 'rx': r0, 'ry': r0}, {'w': 0.0, 'rx': r0, 'ry': r0},
           {'w': 0.0, 'rx': r1, 'ry': r1}]
    P = loft(sez, n, mat, tappi=(False, False), liscio=False)
    q = Vector((0, 0, 1)).rotation_difference(Vector(d).normalized()).to_matrix().to_4x4()
    return P.trasformato(Matrix.Translation(Vector(c)) @ q).orienta()


def stella(sup, raggi, dentro, h, mat, sopra=0.0, du=0.0, dv=0.0):
    """Stella a punte sfaccettata appoggiata su una superficie: raggi delle punte a partire dall'alto, in senso orario
    (vista da fuori), dentro = raggio fra una punta e l'altra, h = altezza del colmo al centro."""
    p, t, b, nn = sup
    c = p + t * du + b * dv + nn * sopra
    P = Pezzo()
    cima = P.vert(c + nn * h)
    fondo = P.vert(c - nn * 0.003)
    n = len(raggi)
    giro = []
    for k in range(2 * n):
        ang = math.pi * k / n
        rr = raggi[k // 2] if k % 2 == 0 else dentro
        giro.append(P.vert(c + (b * math.cos(ang) + t * math.sin(ang)) * rr))
    for k in range(2 * n):
        k1 = (k + 1) % (2 * n)
        P.f.append(((cima, giro[k], giro[k1]), mat))
        P.f.append(((fondo, giro[k1], giro[k]), mat))
    return P.orienta()


def piastra(sez, a0, a1, w0, w1, spess, bordo, mat=None, rim=0.005, **kw):
    """Piastra (lastra) con sotto il filo d'oro: una lastra d'oro più larga di rim e più sottile, che si vede solo come bordo."""
    mat = CER if mat is None else mat
    P = Pezzo()
    if rim > 0:
        W0 = w0 if callable(w0) else (lambda a, _v=w0: _v)
        W1 = w1 if callable(w1) else (lambda a, _v=w1: _v)
        SP = spess if callable(spess) else (lambda u, v, _s=spess: _s)
        if a1 is None:
            b0, b1 = None, None
        else:
            am = 0.5 * (a0 + a1)
            s = interp(sez, 0.5 * (W0(am) + W1(am)))
            da = rim / max(0.02, 0.5 * (s['rx'] + s['ry']))
            b0, b1 = a0 - da, a1 + da
        ok = {k: v for k, v in kw.items() if k not in ('solchi', 'solchi_u', 'solchi_luce', 'solco')}
        P.aggiungi(lastra(sez, b0 if b0 is not None else 0.0, b1, lambda a: W0(a) - rim, lambda a: W1(a) + rim,
                          lambda u, v: SP(u, v) * 0.55, bordo, ORO, **ok))
    P.aggiungi(lastra(sez, a0, a1, w0, w1, spess, bordo, mat, **kw))
    return P


def fronte(a):    # 1 davanti (-y), -1 dietro
    return -math.sin(a)


def fuori(a):     # 1 verso +x (fuori per il lato sinistro)
    return math.cos(a)


def campana(a, centro, larg):
    """0 al centro, 1 alla distanza larg (angoli)."""
    return min(1.0, abs(a - centro) / larg)


# ═════════════════════════ dettagli del tessuto (solo nel livello alto) ═════════════════════════
def dang(a, b):
    """Differenza fra due angoli, fra -π e π."""
    return (a - b + math.pi) % (2 * math.pi) - math.pi


def solco(x, x0, larg, prof):
    """Cucitura: avvallamento morbido largo larg intorno a x0."""
    d = abs(x - x0)
    return -prof * (0.5 + 0.5 * math.cos(math.pi * d / larg)) if d < larg else 0.0


def coste(x, x0, x1, passo, prof, sfuma=0.006):
    """Soffietto: coste parallele (passo) fra x0 e x1, che sfumano ai bordi."""
    if not (x0 < x < x1):
        return 0.0
    f = min(1.0, (x - x0) / sfuma, (x1 - x) / sfuma)
    return -prof * f * 0.5 * (1 - math.cos(2 * math.pi * (x - x0) / passo))


def trapunta(x, y, px, py, prof):
    """Trapuntatura: cuscinetti di px × py (metri) con le cuciture affondate di prof."""
    c = abs(math.sin(math.pi * x / px) * math.sin(math.pi * y / py)) ** 0.35
    return prof * (c - 1.0)


def finestra(x, x0, x1, sfuma):
    """1 dentro x0..x1, sfuma a 0 ai bordi."""
    return max(0.0, min(1.0, (x - x0) / sfuma, (x1 - x) / sfuma))


def tubo(punti, r, mat, n=12, passo=0.0, prof=0.0, tratto=0.008):
    """Tubo lungo la curva liscia (Catmull-Rom) che passa per i punti; con passo e prof è corrugato."""
    n = NA(n)
    P0 = [Vector(p) for p in punti]
    cam = []
    for i in range(len(P0) - 1):
        a, b = P0[i], P0[i + 1]
        p0 = P0[i - 1] if i > 0 else a + (a - b)
        p3 = P0[i + 2] if i + 2 < len(P0) else b + (b - a)
        k = max(2, int(math.ceil((b - a).length / (tratto / FA ** 0.5))))
        for j in range(k):
            t = j / k
            t2, t3 = t * t, t * t * t
            cam.append(0.5 * ((2 * a) + (-p0 + b) * t + (2 * p0 - 5 * a + 4 * b - p3) * t2 + (-p0 + 3 * a - 3 * b + p3) * t3))
    cam.append(P0[-1])
    P = Pezzo()
    N = None
    s = 0.0
    anelli = []
    for i, c in enumerate(cam):
        T = (cam[min(i + 1, len(cam) - 1)] - cam[max(i - 1, 0)]).normalized()
        if N is None:
            N = T.orthogonal().normalized()
        N = (N - T * N.dot(T)).normalized()
        B = T.cross(N)
        if i:
            s += (c - cam[i - 1]).length
        rr = r - (prof * 0.5 * (1 - math.cos(2 * math.pi * s / passo)) if passo and DETT else 0.0)
        anelli.append([P.vert(c + (N * math.cos(2 * math.pi * j / n) + B * math.sin(2 * math.pi * j / n)) * rr) for j in range(n)])
    for A0, A1 in zip(anelli, anelli[1:]):
        for j in range(n):
            j1 = (j + 1) % n
            P.f.append(((A0[j], A0[j1], A1[j1], A1[j]), mat))
    for an, fine in ((anelli[0], 0), (anelli[-1], 1)):
        ci = P.vert(sum((P.v[k] for k in an), Vector()) / n)
        for j in range(n):
            j1 = (j + 1) % n
            P.f.append(((ci, an[j1], an[j]) if fine == 0 else (ci, an[j], an[j1]), mat))
    return P.orienta()


def tondo(sup, profilo, mat, n=24, du=0.0, dv=0.0, sopra=0.0):
    """Pezzo tondo appoggiato su una superficie (connettori, bottoni, fibbie tonde): profilo = [(quota fuori, raggio)] dal basso
    verso l'alto; mat: indice o funzione (numero della fascia) → indice."""
    p, t, b, nn = sup
    sez = [{'w': h, 'rx': r, 'ry': r} for h, r in profilo]
    P = loft(sez, n, (lambda c, a, i: mat(i)) if callable(mat) else mat, tappi=(True, True), liscio=False)
    base = Matrix((t, b, nn)).transposed().to_4x4()
    return P.trasformato(Matrix.Translation(p + t * du + b * dv + nn * sopra) @ base).orienta()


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


def fibbia(sup, larg, alt, sopra, luce=True):
    """Fibbia di titanio con il centro blu (e il punto acceso) su una cinghia."""
    P = placca(sup, 0, 0, (larg, 0.005, alt), TIT, sopra=sopra)
    P.aggiungi(placca(sup, 0, 0, (larg * 0.62, 0.003, alt * 0.55), BLU, sopra=sopra + 0.0042))
    if luce:
        P.aggiungi(placca(sup, 0, 0, (larg * 0.3, 0.0015, alt * 0.12), LUC, sopra=sopra + 0.0068))
    return P


RU_SUOLA, Y_SUOLA = 0.03, -0.03    # ugello della suola: raggio della bocca, posizione lungo il piede


def piede():
    X, Y0 = 0.106, 0.004
    P = Pezzo()
    # stivale: sezioni lungo y (dal tallone alla punta), nel piano xz: w = y, rx = mezza larghezza, ry = mezza altezza,
    # cy = centro in z; più basso e affusolato in punta
    bs = [{'w': w, 'rx': rx, 'ry': rz, 'cx': X, 'cy': cz, 'e': e} for w, rx, rz, cz, e in [
        (0.092, .033, .040, .062, 3.0), (0.077, .047, .057, .066, 3.4), (0.035, .053, .066, .069, 3.6), (-0.02, .054, .062, .063, 3.6),
        (-0.065, .053, .052, .053, 3.6), (-0.10, .051, .043, .044, 3.5), (-0.13, .048, .036, .037, 3.3), (-0.155, .043, .03, .031, 3.1),
        (-0.174, .036, .025, .027, 2.9), (-0.188, .022, .017, .024, 2.5), (-0.192, 0.0, 0.0, .024, 2.0)]]

    def mb(c, a, i):
        if c.z < 0.012:
            return GOM                                  # suola spessa
        if c.z < 0.02:
            return TIT                                  # bordo della suola
        return TELA
    B = loft(bs, 40, mb, asse='y', tagli=(0.04,))
    # buco nella suola per la bocca dell'ugello
    via = []
    for idx, m in B.f:
        c = sum((B.v[k] for k in idx), Vector()) / len(idx)
        via.append(c.z < 0.02 and math.hypot(c.x - X, c.y - Y_SUOLA) < RU_SUOLA * 1.12)
    B.f = [f for f, v in zip(B.f, via) if not v]
    P.aggiungi(B)
    # guscio bianco: punta e collo del piede, fianchi fino al tallone (fra l'uno e l'altro la tela blu)
    P.aggiungi(piastra(bs, math.pi / 2 - 1.25, math.pi / 2 + 1.25, -0.183, -0.078, 0.0055, 0.004, asse='y', na=16, nw=8,
                       solchi=(0.55,), rim=0.0035))
    P.aggiungi(piastra(bs, -0.5, 1.1, -0.06, 0.084, 0.005, 0.004, asse='y', na=12, nw=10, rim=0.0))
    P.aggiungi(piastra(bs, math.pi - 1.1, math.pi + 0.5, -0.06, 0.084, 0.005, 0.004, asse='y', na=12, nw=10, rim=0.0))
    # cinturino blu sul collo del piede con la fibbia d'argento
    P.aggiungi(lastra(bs, math.pi / 2 - 1.35, math.pi / 2 + 1.35, -0.074, -0.046, 0.0065, 0.002, CIN, na=16, nw=4, asse='y'))
    P.aggiungi(placca(superficie(bs, -0.06, math.pi / 2 - 0.95, asse='y'), 0, 0, (0.011, 0.004, 0.011), TIT, sopra=0.0065))
    # luce sul tallone
    P.aggiungi(placca(superficie(bs, 0.058, 0.25, asse='y'), 0, 0, (0.0035, 0.002, 0.012), LUC, gradi=90, sopra=0.0055))
    # gambaletto bianco con l'orlo d'oro, sale fino sotto lo stinco
    gl = [{'w': w, 'rx': rx, 'ry': ry, 'cx': X, 'cy': Y0 + cy, 'e': 2.6} for w, rx, ry, cy in [
        (0.07, .05, .056, .006), (0.1, .049, .054, .004), (0.13, .046, .05, .002), (0.152, .043, .047, 0.0), (0.158, .036, .04, 0.0), (0.16, 0, 0, 0)]]

    def mg(c, a, i):
        return ORO if c.z > 0.143 else CER
    P.aggiungi(loft(gl, 36, mg, tagli=(0.143,)))
    # cinturino alla caviglia con la fibbia di fuori, disco dello snodo
    P.aggiungi(lastra(gl, 0, None, 0.083, 0.101, 0.0045, 0.002, CIN, na=36, nw=4))
    P.aggiungi(fibbia(superficie(gl, 0.092, FRONTE + 0.9), 0.011, 0.011, 0.0045, luce=False))
    P.aggiungi(tondo(superficie(gl, 0.122, 0.0), [(-0.004, 0.019), (0.004, 0.019), (0.006, 0.016), (0.006, 0.011), (0.0075, 0.0)],
                     lambda i: ORO if i < 2 else (TIT if i < 3 else BLU), n=24))
    # propulsore della suola: la campana sta dentro lo stivale, la bocca a filo della suola con la rondella di titanio
    P.aggiungi(ugello((X, Y_SUOLA, 0.003), (0, 0, -1), RU_SUOLA, L=0.052))
    P.aggiungi(anello((X, Y_SUOLA, 0.0012), (0, 0, 1), RU_SUOLA * 0.97, RU_SUOLA * 1.22, 0.0035, TIT))
    PUNTI.append(('suola.L', 'piede.L', Vector((X, Y_SUOLA, -0.002)), Vector((0, 0, -1))))
    return P


SEZ_GAMBA = [{'w': w, 'rx': rx, 'ry': ry, 'cx': 0.105, 'cy': cy, 'e': 2.5} for w, rx, ry, cy in [
    (0.105, .036, .038, .004), (0.15, .04, .044, .006), (0.24, .048, .055, .010), (0.34, .053, .062, .013),
    (0.42, .051, .058, .008), (0.48, .047, .052, .003), (0.53, .043, .046, 0.0), (0.545, 0.0, 0.0, 0.0)]]


def gamba():
    X = 0.105
    P = Pezzo()

    def rg(a, w):
        v = 0.0
        if fronte(a) < -0.2:
            v += coste(w, 0.445, 0.53, 0.0095, 0.0024) * min(1.0, (-0.2 - fronte(a)) / 0.25)                  # dietro al ginocchio
        return v
    P.aggiungi(loft(SEZ_GAMBA, 32, TELA, rilievo=rg))
    # stinco bianco (punta verso il ginocchio) con il filo d'oro e la scanalatura, polpaccio bianco; sui fianchi la tela blu
    P.aggiungi(piastra(SEZ_GAMBA, FRONTE - 1.42, FRONTE + 1.42, 0.17, lambda a: 0.44 - 0.05 * campana(a, FRONTE, 1.42) ** 2, 0.009,
                       0.007, na=26, nw=12, solchi=(0.36,), rilievo=rg, rim=0.0045))
    P.aggiungi(piastra(SEZ_GAMBA, math.pi / 2 - 1.22, math.pi / 2 + 1.22, 0.19, 0.41, 0.0085, 0.007, na=22, nw=10, rilievo=rg, rim=0.0))
    # luce azzurra sul fianco esterno, nella fessura blu
    P.aggiungi(lastra(SEZ_GAMBA, 0.07, 0.15, 0.23, 0.37, 0.004, 0.0015, LUC, na=4, nw=12))
    # bordo blu in fondo allo stinco (il gambaletto dello stivale ci entra sotto)
    P.aggiungi(lastra(SEZ_GAMBA, 0, None, 0.122, 0.165, 0.012, 0.006, BLU, na=32, nw=4, solchi=(0.5,)))
    # ginocchio: giunto di tela, ginocchiera bianca a scudo su un fondo blu con il filo d'oro
    P.aggiungi(ellissoide((X, 0.0, 0.52), (0.048, 0.048, 0.048), (2, 2), (20, 10), TELA))
    P.aggiungi(ellissoide((X, -0.036, 0.527), (0.056, 0.032, 0.074), (3.2, 3.0), (24, 12), BLU))
    P.aggiungi(ellissoide((X, -0.052, 0.53), (0.05, 0.022, 0.066), (4.4, 3.6), (24, 12), ORO))
    P.aggiungi(ellissoide((X, -0.058, 0.531), (0.045, 0.021, 0.06), (4.6, 3.8), (24, 12), CER))
    # caviglia: giunto di tela (sta dentro il gambaletto)
    P.aggiungi(ellissoide((X, 0.004, 0.105), (0.043, 0.045, 0.04), (2.2, 2.2), (20, 10), TELA))
    return P


def coscia():
    X0, X1 = 0.100, 0.104

    def cx(w):
        return X1 + (X0 - X1) * (w - 0.52) / (0.935 - 0.52)
    sez = [{'w': w, 'rx': rx, 'ry': ry, 'cx': cx(w), 'cy': cy, 'e': 2.4} for w, rx, ry, cy in [
        (0.53, .048, .052, 0.0), (0.58, .057, .063, -.002), (0.70, .07, .076, -.004), (0.82, .079, .085, -.006),
        (0.91, .08, .084, -.002), (0.965, .066, .07, 0.0), (0.99, 0.0, 0.0, 0.0)]]
    for s_ in sez:
        s_['rx'] *= K_COSCIA
        s_['ry'] *= K_COSCIA
    FASCIA = 0.45 if (PC or ALTO) else 0.68      # nella foto il pannello blu sul fianco della coscia è largo

    def rc(a, w):
        return solco(dang(a, FRONTE - 0.45) * 0.075, 0, 0.003, 0.0015) + solco(dang(a, math.pi / 2 - 0.3) * 0.075, 0, 0.003, 0.0015)

    def mc(c, a, i):
        if fuori(a) > FASCIA or fuori(a) < -0.62:
            return TELA                      # fascia blu sul fianco esterno e interno della coscia
        return TES
    P = loft(sez, 36, mc, rilievo=rc)
    # piastra bianca sul davanti della coscia, col filo d'oro
    P.aggiungi(piastra(sez, FRONTE - 0.7, FRONTE + 0.62, 0.7, 0.9, 0.0075, 0.006, na=18, nw=10, rilievo=rc, rim=0.004))
    # fianco esterno: due fili d'oro ai bordi della fascia blu e la luce azzurra al centro
    for a0 in ((-1.134, 1.074) if (PC or ALTO) else (-0.86, 0.79)):
        P.aggiungi(lastra(sez, a0, a0 + 0.06, 0.58, 0.9, 0.004, 0.0015, ORO, na=3, nw=16))
    P.aggiungi(lastra(sez, -0.045 * K_RIGA, 0.045 * K_RIGA, 0.6, 0.86, 0.0045, 0.0015, LUC, na=4, nw=16))
    P.aggiungi(ellissoide((X0, 0.0, 0.935), (0.068, 0.068, 0.068), (2, 2), (20, 10), TELA))
    return P


SEZ_BACINO = [{'w': w, 'rx': rx, 'ry': ry, 'e': 2.8} for w, rx, ry in [
    (0.835, .09, .066), (0.875, .138, .088), (0.935, .158, .1), (1.0, .158, .1), (1.05, .143, .094), (1.095, .128, .087), (1.11, 0, 0)]]


def bacino():
    S = SEZ_BACINO

    def rb(a, w):
        v = 0.0
        for c in (FRONTE, math.pi / 2, FRONTE - 0.9, FRONTE + 0.9):
            v += solco(dang(a, c) * 0.15, 0, 0.003, 0.0015)
        return v

    def mb(c, a, i):
        return TELA if c.z < 0.905 and abs(c.x) < 0.075 else TES
    P = loft(S, 44, mb, rilievo=rb)
    # cintura blu larga con la fibbia d'oro davanti
    P.aggiungi(lastra(S, 0, None, 0.99, 1.045, 0.0075, 0.003, BLU, na=48, nw=5, rilievo=rb, solchi=(0.15, 0.85), solco=(0.001, 0.0015)))
    s = superficie(S, 1.0175, FRONTE, rilievo=rb)
    P.aggiungi(placca(s, 0, 0, (0.036, 0.006, 0.027), ORO, e=(5, 5), sopra=0.0075))
    P.aggiungi(placca(s, 0, 0, (0.022, 0.004, 0.014), BLU, e=(6, 6), sopra=0.0118))
    P.aggiungi(placca(s, 0, 0, (0.014, 0.002, 0.0028), ORO, e=(6, 6), sopra=0.0152))
    # tasche d'argento sui fianchi, davanti: corpo bianco, patta di titanio, bottone d'oro
    for k in (-1, 1):
        s = superficie(S, 1.0, FRONTE + k * 1.05, rilievo=rb)
        P.aggiungi(placca(s, 0, -0.004, (0.026, 0.016, 0.03), CER, e=(5, 5), sopra=0.004))
        P.aggiungi(placca(s, 0, 0.018, (0.028, 0.009, 0.011), TIT, e=(5, 4), sopra=0.012))
        P.aggiungi(placca(s, 0, 0.012, (0.005, 0.003, 0.005), ORO, sopra=0.025))
    # conchiglia blu davanti, con il filo d'oro
    P.aggiungi(piastra(S, FRONTE - 0.42, FRONTE + 0.42, lambda a: 0.872 + 0.04 * campana(a, FRONTE, 0.42) ** 2, 0.975, 0.006, 0.005,
                       mat=BLU, na=14, nw=8, rilievo=rb, rim=0.0035))
    # dietro: piastra bianca sui reni
    P.aggiungi(piastra(S, math.pi / 2 - 0.9, math.pi / 2 + 0.9, 0.92, 0.982, 0.006, 0.005, na=18, nw=6, rilievo=rb, rim=0.003))
    return P


SEZ_BUSTO = [{'w': w, 'rx': rx, 'ry': ry, 'cy': cy, 'e': e} for w, rx, ry, cy, e in [
    (1.03, .122, .086, 0.0, 2.6), (1.10, .126, .088, -.004, 2.6), (1.18, .14, .095, -.008, 2.7), (1.26, .163, .105, -.012, 2.8),
    (1.34, .184, .115, -.014, 3.0), (1.41, .194, .118, -.012, 3.2), (1.46, .183, .108, -.004, 3.0), (1.50, .126, .083, 0.0, 2.6),
    (1.53, .068, .057, 0.0, 2.4), (1.545, .058, .05, 0.0, 2.2), (1.55, 0.0, 0.0, 0.0, 2.0)]]
for _s in SEZ_BUSTO:
    _k = 1 + (K_BUSTO - 1) * max(0.0, min(1.0, (_s['w'] - 1.18) / 0.1)) * max(0.0, min(1.0, (1.5 - _s['w']) / 0.04))
    _s['rx'] *= _k
    _s['ry'] *= 1 + (_k - 1) * 0.6


def busto():
    S = SEZ_BUSTO

    def rs(a, w):
        return coste(w, 1.035, 1.105, 0.0105, 0.0028)                    # vita a soffietto
    P = loft(S, 56, TELA, rilievo=rs, tagli=(1.105,))
    # corazza del petto: grande, con i due pettorali, la punta in giù al centro e il filo d'oro intorno
    def pett(u, v):
        return 0.0095 + 0.005 * sum(math.exp(-((u - c) / 0.2) ** 2 - ((v - 0.5) / 0.35) ** 2) for c in (0.3, 0.7))
    P.aggiungi(piastra(S, FRONTE - 1.2, FRONTE + 1.2, lambda a: 1.3 + 0.034 * campana(a, FRONTE, 1.2) ** 1.1, 1.466, pett, 0.009,
                       na=34, nw=14, rim=0.005))
    # addome: piastre bianche a riquadri (scanalature), filo d'oro; sui fianchi la tela blu
    P.aggiungi(piastra(S, FRONTE - 0.5, FRONTE + 0.5, 1.118, 1.29, 0.0085, 0.006, na=20, nw=14, solchi=(0.34, 0.67), solchi_u=(0.5,),
                       solco=(0.0026, 0.0036), rilievo=rs, rim=0.004))
    for k in (-1, 1):
        # costole bianche sui fianchi e luce azzurra fra addome e costole
        a = FRONTE + k * 1.02
        P.aggiungi(piastra(S, a - 0.17, a + 0.17, 1.16, 1.272, 0.007, 0.005, na=8, nw=8, rilievo=rs, rim=0.0))
        a = FRONTE + k * 0.69
        P.aggiungi(lastra(S, a - 0.022 * K_RIGA, a + 0.022 * K_RIGA, 1.14, 1.27, 0.0045, 0.0015, LUC, na=4, nw=12))
        # due righe azzurre sui pettorali, dalla stella verso le spalle, e due trattini sotto
        P.aggiungi(placca(superficie(S, 1.408, FRONTE + k * 0.6), 0, 0, (0.0034 * K_RIGA, 0.0022, 0.068 * (1 + (K_RIGA - 1) * 0.15)), LUC, gradi=k * 64, sopra=0.0135))
        P.aggiungi(placca(superficie(S, 1.322, FRONTE + k * 0.74), 0, 0, (0.003 * K_RIGA, 0.002, 0.014 * K_RIGA), LUC, gradi=k * 75, sopra=0.009))
        # agganci del casco sulle spalle, vicino al collo
        s = superficie(S, 1.452, FRONTE + k * 0.78)
        P.aggiungi(placca(s, 0, 0, (0.016, 0.008, 0.022), TIT, e=(5, 5), sopra=0.008))
        for dv in (-0.008, 0.008):
            P.aggiungi(placca(s, 0, dv, (0.009, 0.003, 0.0028), BLU, e=(5, 5), sopra=0.0145))
    # schiena bianca (sotto lo zaino)
    P.aggiungi(piastra(S, math.pi / 2 - 1.25, math.pi / 2 + 1.25, 1.14, 1.466, 0.008, 0.007, na=26, nw=14, solchi=(0.5,), rim=0.004))
    # collare: anello bianco, anello d'oro, guarnizione blu (il casco ci si aggancia)
    P.aggiungi(lastra(S, 0, None, 1.466, 1.5, 0.015, 0.005, CER, na=56, nw=6))
    P.aggiungi(lastra(S, 0, None, 1.5, 1.513, 0.0125, 0.003, ORO, na=56, nw=4))
    P.aggiungi(lastra(S, 0, None, 1.513, 1.53, 0.0105, 0.004, BLU, na=56, nw=5, solchi=(0.5,), solco=(0.001, 0.0016)))
    # gorgiera: collare alto bianco intorno al collo, orlo d'oro in cima (il casco ci sta dentro)
    gor = [{'w': w, 'rx': rx, 'ry': ry, 'cy': cy} for w, rx, ry, cy in [
        (1.47, .158, .112, -.004), (1.51, .118, .1, -.004), (1.548, .1, .094, -.004), (1.566, .094, .09, -.004), (1.568, .086, .082, -.004),
        (1.54, .082, .078, -.004), (1.5, .09, .08, -.004)]]
    P.aggiungi(loft(gor, 56, lambda c, a, i: ORO if i in (2, 3) else (BLU if i >= 4 else CER), tappi=(True, True), liscio=False))
    # la stella accesa sul petto (quattro punte lunghe, quella in basso più lunga) sulla sua stella d'oro
    s = superficie(S, 1.372, FRONTE)
    raggi = [0.046, 0.022, 0.056, 0.022, 0.074, 0.022, 0.056, 0.022]
    dentro = 0.02
    if PC or ALTO:     # come nella foto: più grande, con le quattro punte diagonali ben visibili
        raggi, dentro = [0.056, 0.036, 0.066, 0.036, 0.084, 0.036, 0.066, 0.036], 0.017
    P.aggiungi(stella(s, [r * 1.2 + 0.004 for r in raggi], dentro + 0.006, 0.006, ORO, sopra=0.0135))
    P.aggiungi(stella(s, raggi, dentro, 0.011, STE, sopra=0.0158))
    # zaino dei propulsori: guscio bianco col filo d'oro, pannello blu con le prese d'aria, due luci azzurre, due ugelli a campana
    P.aggiungi(ellissoide((0, 0.138, 1.316), (0.122, 0.05, 0.15), (5, 4.2), (40, 18), ORO))
    P.aggiungi(ellissoide((0, 0.141, 1.316), (0.118, 0.052, 0.146), (5, 4.2), (40, 18), CER))
    P.aggiungi(ellissoide((0, 0.187, 1.322), (0.074, 0.009, 0.108), (6, 6), (24, 12), BLU))
    for j in range(6):
        P.aggiungi(ellissoide((0, 0.196, 1.262 + 0.022 * j), (0.056, 0.0035, 0.0032), (6, 4), (14, 4), TIT))
    for k in (-1, 1):
        P.aggiungi(ellissoide((0.088 * k, 0.189, 1.322), (0.0035, 0.004, 0.085), (4, 4), (8, 6), LUC))
        P.aggiungi(ellissoide((0.117 * k, 0.141, 1.316), (0.009, 0.034, 0.105), (4, 4), (12, 8), TIT))
        P.aggiungi(ugello((0.055 * k, 0.15, 1.15), (0, 0.2, -1), 0.026, L=0.055))
    P.aggiungi(tubo([(-0.05, 0.15, 1.452), (-0.045, 0.164, 1.476), (0.045, 0.164, 1.476), (0.05, 0.15, 1.452)], 0.0055, TIT, n=12))
    return P


SEZ_CASCO = [{'w': w, 'rx': rx, 'ry': ry, 'cy': cy, 'e': 2.3} for w, rx, ry, cy in [
    (1.565, .056, .062, -.008), (1.585, .083, .094, -.01), (1.62, .099, .114, -.008), (1.665, .105, .122, -.005),
    (1.715, .106, .124, -.003), (1.765, .101, .119, -.001), (1.805, .088, .104, 0.0), (1.833, .066, .079, .002),
    (1.851, .037, .044, .004), (1.86, 0.0, 0.0, .004)]]
for _s in SEZ_CASCO:
    _s['rx'] *= K_CASCO
    _s['ry'] *= K_CASCO


def forma_casco(a, w):
    f = fronte(a)
    return 1.0 + 0.05 * max(0.0, f) ** 8 * (1 - min(1, abs(w - 1.7) / 0.16))    # leggera prua davanti


def testa():
    P = loft([{'w': 1.49, 'rx': .05, 'ry': .05}, {'w': 1.59, 'rx': .047, 'ry': .05}], 20, TELA)   # collo

    def rc(a, w):
        v = coste(w, 1.567, 1.597, 0.0062, 0.0013, sfuma=0.002)        # anello del collo zigrinato
        v += solco(w, 1.612, 0.0022, 0.001)                             # giunto fra anello e calotta
        return v

    def m(c, a, i):
        if c.z < 1.6:
            return BLU                                   # anello del collo
        return CER
    P.aggiungi(loft(SEZ_CASCO, 72, m, tagli=(1.6,), forma=forma_casco, rilievo=rc))
    # visiera grande: vetro fumé che avvolge il viso, dentro una cornice d'oro spessa
    if PC or ALTO:
        # dalla 4.40 (terzo giro): visiera grande come nella foto, dalla fronte al mento, nella cornice d'oro spessa
        def w0(a):
            return 1.614 + 0.034 * campana(a, FRONTE, 1.46) ** 1.6

        def w1(a):
            return 1.818 - 0.004 * (1 - campana(a, FRONTE, 0.3)) - 0.03 * campana(a, FRONTE, 1.46) ** 2
        AV, AO_, BV, SV = 1.46, 1.36, 0.013, 0.0095
        MENTO = (1.589, 1.612)
    else:
        def w0(a):
            return 1.636 + 0.046 * campana(a, FRONTE, 1.3) ** 1.3

        def w1(a):
            return 1.792 - 0.006 * (1 - campana(a, FRONTE, 0.3)) - 0.024 * campana(a, FRONTE, 1.3) ** 2
        AV, AO_, BV, SV = 1.32, 1.24, 0.0065, 0.0075
        MENTO = (1.603, 1.633)
    P.aggiungi(lastra(SEZ_CASCO, FRONTE - AV, FRONTE + AV, w0, w1, SV, 0.004, ORO, na=40, nw=12, forma=forma_casco))
    P.aggiungi(lastra(SEZ_CASCO, FRONTE - AO_, FRONTE + AO_, lambda a: w0(a) + BV, lambda a: w1(a) - BV, 0.011, 0.007, VIS,
                      na=40, nw=12, forma=forma_casco))
    # mentoniera bianca con le feritoie sotto la visiera
    P.aggiungi(lastra(SEZ_CASCO, FRONTE - 0.42, FRONTE + 0.42, MENTO[0], MENTO[1], 0.0065, 0.003, CER, na=24, nw=4, forma=forma_casco,
                      solchi_u=(0.3, 0.4, 0.5, 0.6, 0.7), solco=(0.0025, 0.0028)))
    # fascia blu sulla cima, dalla fronte alla nuca, con due luci azzurre sulla fronte
    P.aggiungi(lastra(SEZ_CASCO, FRONTE - 0.14, FRONTE + 0.14, 1.799, 1.857, 0.004, 0.003, BLU, na=6, nw=10, forma=forma_casco))
    P.aggiungi(lastra(SEZ_CASCO, math.pi / 2 - 0.14, math.pi / 2 + 0.14, 1.64, 1.852, 0.004, 0.003, BLU, na=6, nw=16, forma=forma_casco))
    for k in (-1, 1):
        s = superficie(SEZ_CASCO, 1.806, FRONTE + k * 0.3, forma=forma_casco)
        P.aggiungi(placca(s, 0, 0, (0.007, 0.002, 0.003), LUC, gradi=-k * 15, sopra=0.001))
    # dischi sulle orecchie: bordo bianco, anello d'oro, centro blu con la luce azzurra
    for a in (0.0, math.pi):
        s = superficie(SEZ_CASCO, 1.7, a, forma=forma_casco)
        P.aggiungi(tondo(s, [(-0.006, 0.034), (0.004, 0.034), (0.008, 0.03), (0.008, 0.025), (0.0095, 0.021), (0.0095, 0.013),
                             (0.012, 0.009), (0.012, 0.0)],
                         lambda i: CER if i < 2 else (ORO if i < 4 else (BLU if i < 5 else LUC)), n=36))
    return P


def braccio():
    P = Pezzo()
    P.aggiungi(ellissoide((0.205, 0.0, 1.445), (0.058, 0.058, 0.058), (2, 2), (20, 10), TELA))

    def cx(w):
        return 0.222 + (0.207 - 0.222) * (w - 1.15) / 0.29
    sez = [{'w': w, 'rx': rx, 'ry': ry, 'cx': cx(w), 'e': 2.4} for w, rx, ry in [
        (1.15, .045, .048), (1.20, .051, .054), (1.30, .055, .058), (1.40, .055, .058), (1.44, .047, .05), (1.455, 0, 0)]]

    def rb(a, w):
        return coste(w, 1.152, 1.205, 0.0088, 0.0022)
    P.aggiungi(loft(sez, 32, TELA, rilievo=rb))
    # cuscinetto ovale blu scuro sul braccio
    s = superficie(sez, 1.3, -0.3, rilievo=rb)
    P.aggiungi(placca(s, 0, 0, (0.03, 0.006, 0.046), CIN, e=(2.3, 2.3), n=(20, 10)))
    # spallaccio bianco a due strati, filo d'oro, distintivo tondo con la luce azzurra
    sp = [{'w': w, 'rx': rx, 'ry': ry, 'e': 2.4} for w, rx, ry in [
        (-0.042, .057, .061), (-0.028, .066, .07), (-0.008, .069, .073), (0.012, .066, .07), (0.03, .056, .06), (0.042, .036, .04),
        (0.048, 0, 0)]]
    spalla = loft(sp, 40, BLU, tappi=(True, False))
    spalla.aggiungi(piastra(sp, -1.45, 1.45, -0.008, 0.04, 0.008, 0.006, na=24, nw=10, solchi=(0.5,), rim=0.0045))
    spalla.aggiungi(piastra(sp, -1.2, 1.2, -0.036, -0.013, 0.0075, 0.005, na=20, nw=5, rim=0.0035))
    spalla.aggiungi(tondo(superficie(sp, 0.012, 0.0), [(-0.003, 0.016), (0.008, 0.016), (0.011, 0.0135), (0.011, 0.0105), (0.0135, 0.0)],
                          lambda i: ORO if i < 3 else LUC, n=24))
    Mspalla = Matrix.Translation(Vector((0.222, 0.0, SPALLA[1]))) @ Matrix.Rotation(math.radians(SPALLA[2]), 4, 'Y') @ Matrix.Scale(SPALLA[0], 4)
    P.aggiungi(spalla.trasformato(Mspalla))
    return P


def avambraccio():
    P = Pezzo()
    P.aggiungi(ellissoide((0.222, 0.0, 1.15), (0.045, 0.045, 0.045), (2, 2), (18, 9), TELA))

    def cx(w):
        return 0.23 + (0.223 - 0.23) * (w - 0.885) / 0.255
    sez = [{'w': w, 'rx': rx, 'ry': ry, 'cx': cx(w), 'e': 2.8} for w, rx, ry in [
        (0.874, .036, .04), (0.9, .041, .045), (0.96, .05, .053), (1.04, .052, .054), (1.1, .046, .049), (1.135, .037, .041), (1.145, 0, 0)]]
    P.aggiungi(loft(sez, 32, TELA))
    # bracciale bianco aperto verso l'interno col filo d'oro, riga azzurra lungo il dorso, pannello blu al polso,
    # polsino d'oro, gomito bianco
    P.aggiungi(piastra(sez, -2.25, 2.25, 0.935, 1.08, lambda u, v: 0.007 + 0.006 * (1 - v) ** 2, 0.006, na=34, nw=12,
                       solchi=(0.55,), rim=0.004))
    s = superficie(sez, 1.0, -0.62)
    P.aggiungi(placca(s, 0, 0, (0.0034, 0.002, 0.05), LUC, sopra=0.0108))
    s = superficie(sez, 0.985, 0.25)
    P.aggiungi(placca(s, 0, 0, (0.016, 0.004, 0.024), BLU, e=(6, 6), sopra=0.0105))
    for j, L in enumerate((0.01, 0.006, 0.008)):
        P.aggiungi(placca(s, -0.01 + L, 0.011 - 0.0075 * j, (L, 0.0014, 0.0015), LUC, sopra=0.0135))
    P.aggiungi(lastra(sez, 0, None, 0.884, 0.92, 0.0115, 0.003, ORO, na=40, nw=6, solchi=(0.5,)))
    P.aggiungi(piastra(sez, math.pi / 2 - 0.95, math.pi / 2 + 0.95, 1.085, 1.135, 0.009, 0.006, na=12, nw=5, rim=0.0))
    return P


def mano():
    X = 0.23
    P = Pezzo()

    def mp(c, a, i):
        return GOM if c.x < X - 0.008 else TELA
    P.aggiungi(ellissoide((X, 0.0, 0.83), (0.021, 0.041, 0.047), (3.4, 3.0), (20, 10), mp))
    # guanto blu: dita a tre falangi, sempre più piegate verso il palmo; sul dorso della prima una piastrina bianca
    for y, L in zip((-0.028, -0.0095, 0.0095, 0.028), (0.074, 0.082, 0.078, 0.064)):
        p = Vector((X - 0.002, y, 0.786))
        ang = 8.0
        for f, seg in enumerate((L * 0.44, L * 0.31, L * 0.25)):
            R = Matrix.Rotation(math.radians(ang), 4, 'Y')
            d = R @ Vector((0, 0, -1))
            c = p + d * (seg * 0.5)
            rr = (0.0118 - 0.0012 * f, 0.0088 - 0.0008 * f)
            P.aggiungi(ellissoide(c, (rr[0], rr[1], seg * 0.5 + 0.0028), (2.6, 2.3), (12, 6), GOM if f == 2 else TELA, M=R))
            if f == 0:
                P.aggiungi(ellissoide(c + R @ Vector((0.0085, 0, 0)), (0.004, 0.0068, seg * 0.36), (3, 3), (8, 6), CER, M=R))
            p = p + d * seg
            ang += 13.0
    pollice = ellissoide((X - 0.01, -0.044, 0.82), (0.0108, 0.0108, 0.026), (2.4, 2.4), (12, 8), TELA)
    P.aggiungi(pollice.trasformato(ruota(-35, 'X', (X - 0.01, -0.044, 0.842))).orienta())
    punta = ellissoide((X - 0.012, -0.044, 0.79), (0.0098, 0.0098, 0.016), (2.4, 2.4), (12, 6), GOM)
    P.aggiungi(punta.trasformato(ruota(-35, 'X', (X - 0.01, -0.044, 0.842))).orienta())
    P.aggiungi(ellissoide((X + 0.012, 0.0, 0.79), (0.011, 0.045, 0.011), (4, 3), (16, 6), CER))       # nocche
    P.aggiungi(ellissoide((X + 0.014, 0.0, 0.836), (0.0085, 0.033, 0.031), (4, 4), (12, 6), ORO))     # dorso: filo d'oro
    P.aggiungi(ellissoide((X + 0.0165, 0.0, 0.836), (0.0075, 0.031, 0.029), (4, 4), (12, 6), CER))    # dorso bianco
    # propulsore del palmo: campana corta che esce dal palmo, rondella di titanio intorno
    P.aggiungi(ugello((X - 0.03, 0.0, 0.832), (-1, 0, 0), 0.016, L=0.032, attuatori=False))
    P.aggiungi(anello((X - 0.0215, 0.0, 0.832), (-1, 0, 0), 0.0155, 0.021, 0.003, TIT, n=24))
    # un poco più grande, intorno al polso (in pagina il pilota è piccolo e le mani devono leggersi)
    polso = Vector(PERNI['mano.L'][0])
    S = Matrix.Translation(polso) @ Matrix.Scale(MANO, 4) @ Matrix.Translation(-polso)
    PUNTI.append(('palmo.L', 'mano.L', S @ Vector((X - 0.032, 0.0, 0.832)), Vector((-1, 0, 0))))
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
    P.f = [(idx, m) for idx, m in P.f if m in UGELLI or not all(coperto[i] for i in idx)]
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


def fotocamera(sc, cam, cd, ogg):
    """Render con la camera ricostruita dalla foto (posa.json) e il pilota nella posa della foto: 'fotocamera' (Cycles, luce
    come nella foto) e 'codici' (Workbench, ogni materiale in un colore fisso, senza sfumature: serve a dividere le zone e a
    misurare la sagoma). Alla fine rimette la posa a riposo."""
    import json
    d = json.load(open(POSA))
    c = d['camera']
    W2, H2 = c['W'] // 2, c['H'] // 2
    for nome, e in d['posa'].items():
        ogg[nome].rotation_euler = tuple(e)
    cam.location = c['pos']
    cam.rotation_euler = c['euler']
    cd.lens, cd.sensor_width, cd.sensor_fit = c['lente'], c['sensore'], 'HORIZONTAL'
    r = sc.render
    r.resolution_x, r.resolution_y = W2, H2
    for o in sc.objects:          # il pavimento non c'è nella foto
        if o.type == 'MESH' and o.name not in ogg:
            o.hide_render = True
    # luce della foto: sole dall'alto a sinistra davanti, la Terra sotto che rimanda azzurro, contorno freddo da destra
    for o in [o for o in sc.objects if o.type == 'LIGHT']:
        o.hide_render = True
    luci = []
    for nome, pos, en, col, dim in (('sole', (-3.0, -4.0, 5.5), 1400, (1.0, 0.96, 0.9), 2.5),
                                    ('terra', (-1.5, -3.0, -2.5), 500, (0.6, 0.75, 1.0), 6.0),
                                    ('contorno', (3.0, 1.5, 2.5), 450, (0.75, 0.88, 1.0), 1.5)):
        ld = bpy.data.lights.new('f_' + nome, 'AREA')
        ld.energy, ld.color, ld.size = en * LUCE_FOTO, col, dim
        lo = bpy.data.objects.new('f_' + nome, ld)
        sc.collection.objects.link(lo)
        lo.location = pos
        lo.rotation_euler = (Vector((0, 0, 1.1)) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
        luci.append(lo)
    if 'fotocamera' in VISTE:
        r.film_transparent = True
        r.filepath = os.path.join(ANTEPRIMA, 'fotocamera.png')
        bpy.ops.render.render(write_still=True)
        print('anteprima', r.filepath)
    if 'codici' in VISTE:
        motore, vista = r.engine, sc.view_settings.view_transform
        r.engine = 'BLENDER_WORKBENCH'
        sc.display.shading.light = 'FLAT'
        sc.display.shading.color_type = 'MATERIAL'
        sc.display.render_aa = 'OFF'
        sc.view_settings.view_transform = 'Standard'
        r.film_transparent = True
        for i, (n, *_) in enumerate(MATERIALI):
            m = bpy.data.materials.get(n)
            m.diffuse_color = (((i * 16 + 8) / 255) ** 2.2, ((255 - i * 16) / 255) ** 2.2, (128 / 255) ** 2.2, 1)
        r.filepath = os.path.join(ANTEPRIMA, 'codici.png')
        bpy.ops.render.render(write_still=True)
        print('anteprima', r.filepath)
        r.engine, sc.view_settings.view_transform = motore, vista
    for lo in luci:
        bpy.data.objects.remove(lo, do_unlink=True)
    for o in sc.objects:
        o.hide_render = False
    for o in ogg.values():
        o.rotation_euler = (0, 0, 0)
    r.film_transparent = False
    r.resolution_x, r.resolution_y = 800, 1100
    cd.sensor_fit, cd.sensor_width = 'AUTO', 36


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
    luce('azzurra', 'AREA', (2.4, 2.2, 1.8), 500, (0.55, 0.8, 1.0), 1.5)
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
    if POSA and ('fotocamera' in VISTE or 'codici' in VISTE):
        fotocamera(sc, cam, cd, ogg)
    if 'gioco' in VISTE:
        # come nel Game Mode: da dietro e un poco dall'alto (PITCH0 = -0,3), alla distanza della camera del gioco
        # (DIST 0,33 con HP 0,07 → 8,8 m); a teleobiettivo, poi foto/confronta.py lo rimpicciolisce alla misura vera
        cd.sensor_fit = 'VERTICAL'
        cd.sensor_height = 24
        sc.render.resolution_x, sc.render.resolution_y = 800, 900
        sc.render.film_transparent = True
        pav.hide_render = True
        d = 8.8
        scatta('gioco', (0, d * math.cos(0.3), 0.93 + d * math.sin(0.3)), (0, 0, 0.93), 105)
        scatta('gioco-davanti', (0, -d * math.cos(0.3), 0.93 + d * math.sin(0.3)), (0, 0, 0.93), 105)
        cd.sensor_fit = 'AUTO'
        sc.render.resolution_x, sc.render.resolution_y = 800, 1100
        sc.render.film_transparent = False
        pav.hide_render = False
    if 'foto' in VISTE:
        scatta('foto', (-1.0, -3.3, 2.0), (0, 0, 1.2), 62)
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
    if 'ugelli' in VISTE:
        scatta('suola', (0.55, -0.9, 0.05), (0.106, -0.02, 0.04), 85)
        scatta('zaino', (0.5, 1.2, 0.95), (0.0, 0.15, 1.18), 85)
        scatta('palmo', (-0.15, -0.75, 0.86), (0.23, 0.0, 0.84), 90)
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
        if nome == 'testa' and COLLO:
            P = P.trasformato(Matrix.Translation(Vector((0, 0, COLLO))))
            perno = (perno[0], perno[1], perno[2] + COLLO)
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


# eseguito da Blender ('__main__') o da nemesiGame ('pilota_sito'); importato da androide.py usa solo le funzioni
if __name__ in ('__main__', 'pilota_sito'):
    main()
