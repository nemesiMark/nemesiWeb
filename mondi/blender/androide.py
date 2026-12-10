# Mondi — l'androide del Game Mode (dalla 4.51; prima, nella 4.50, un manichino fatto di tubi). Personaggio di Nemesi:
# manichino androide femminile bianco lucido, testa a uovo senza viso con le mezzelune grigie sui lati, collo scuro coi
# tendini, medaglione ovale sul petto, fianchi scuri a clessidra sulla schiena, lacci sui reni, fasce scure sopra i gomiti e
# ai polsi, ginocchia scure, mani scure con le piastre bianche sul dorso. Propulsori nascosti nel palmo e nella suola.
#
# La forma sta in androide_forma.py (corpo come funzione di distanza, parti con giunti a sfera nei perni, materiali, righe);
# le mesh in androide_mesh.py (superficie, bordi netti, solchi, occlusione, file del gioco). Qui: le parti in Blender, i
# render di prova con Cycles e il file pilota.bin (stesso formato e stessi nomi di parti e punti di prima: mondi/gioco.js
# lo legge senza cambiare nulla).
#
# Uso (dalla cartella mondi/blender):
#   B=/Applications/Blender.app/Contents/MacOS/Blender
#   telefono:  $B -b --factory-startup --python androide.py -- out=../pilota.bin
#   computer:  $B -b --factory-startup --python androide.py -- livello=pc out=../pilota-pc.bin [anteprima=/tmp/androide]
#              [viste=r4,r3,r2,r5,r1,testa,mano,volo] [campioni=48] [cache=/tmp/androide-cache] [solo=render]
#   cache=…: salva le parti costruite (npz) e le riusa; solo=render rifà solo i render dalla cache.
import bpy, math, os, sys, time
import numpy as np
from mathutils import Vector, Matrix

QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, QUI)
from comune import argomenti, svuota, cycles  # noqa: E402
import androide_forma as F  # noqa: E402
import androide_mesh as M  # noqa: E402

A = argomenti()
LIVELLO = A.get('livello', 'tel')
OUT = os.path.abspath(A.get('out', os.path.join(QUI, '..', 'pilota-pc.bin' if LIVELLO == 'pc' else 'pilota.bin')))
ANTEPRIMA = A.get('anteprima', '')
VISTE = A.get('viste', 'r4,r3,r2,r5,r1,testa,mano').split(',')
CAMPIONI = int(A.get('campioni', '48'))
CACHE = A.get('cache', '')
SOLO = A.get('solo', '')

# passo della griglia (millimetri) per parte: computer fitto (circa 300.000 triangoli), telefono leggero
PASSI = {
    'pc': {'bacino': 4.9, 'busto': 4.7, 'testa': 3.8, 'braccio': 4.4, 'avambraccio': 4.0, 'mano': 2.9, 'coscia': 5.1,
           'gamba': 4.8, 'piede': 4.2},
    'tel': {'bacino': 8.6, 'busto': 8.0, 'testa': 6.4, 'braccio': 7.6, 'avambraccio': 7.0, 'mano': 4.8, 'coscia': 9.2,
            'gamba': 8.8, 'piede': 7.6},
}

# nome, colore (sRGB), metallo, ruvidità, emissione, tipo (0 pieno, 2 fondo del propulsore che si accende, 3 vernice lucida)
MATERIALI = [
    ('bianco', '#E5E5E1', 0.0, 0.34, 0.0, 3),
    ('grigio', '#2B2E33', 0.3, 0.42, 0.0, 0),
    ('riga', '#17191C', 0.1, 0.55, 0.0, 0),
    ('mano', '#32353A', 0.55, 0.38, 0.0, 0),
    ('ugello', '#FF2A0E', 0.2, 0.4, 3.0, 2),
    ('fuliggine', '#141210', 0.0, 0.85, 0.0, 0),
    ('lacci', '#A7ABB1', 0.6, 0.32, 0.0, 0),
    ('grigio medio', '#5A5F66', 0.25, 0.4, 0.0, 0),
]


def log(*a):
    print(*a, flush=True)


# ═════════════════════════ costruzione delle parti ═════════════════════════
def costruisci():
    if CACHE and os.path.isdir(CACHE) and (SOLO == 'render' or os.path.exists(os.path.join(CACHE, 'bacino.npz'))) \
            and A.get('rifai', '') != '1':
        parti = {}
        for n in F.ORDINE:
            if n.endswith('.R'):
                continue
            d = np.load(os.path.join(CACHE, n + '.npz'))
            parti[n] = {k: d[k] for k in d.files}
        log('parti lette dalla cache', CACHE)
    else:
        t0 = time.time()
        B = M.bbox_parti()
        log('scatole delle parti in %.1f s' % (time.time() - t0))
        parti = {}
        for n in F.ORDINE:
            if n.endswith('.R'):
                continue
            h = PASSI[LIVELLO][n.split('.')[0]] / 1000.0
            lo, hi = B[n]
            t0 = time.time()
            parti[n] = M.costruisci_parte(n, lo, hi, h, log, fitte=1 if LIVELLO == 'pc' else 0)   # telefono: righe senza infittire
            log('   (%.1f s)' % (time.time() - t0))
        if CACHE:
            os.makedirs(CACHE, exist_ok=True)
            for n, R in parti.items():
                np.savez(os.path.join(CACHE, n + '.npz'), **R)
    for n in list(parti):
        if n.endswith('.L'):
            parti[n[:-2] + '.R'] = M.specchia(parti[n])
    return {n: parti[n] for n in F.ORDINE}


def perni():
    P = {}
    for n, (p, g) in F.PERNI.items():
        P[n] = (np.array(p), g)
        if n.endswith('.L'):
            gr = g[:-2] + '.R' if g and g.endswith('.L') else g
            P[n[:-2] + '.R'] = (np.array((-p[0], p[1], p[2])), gr)
    return P


def punti():
    out = []
    for nome, parte, c, d, r, pr in F.FORI:
        p = c + d * 0.0006
        out.append((nome, parte, p, d))
    for nome, parte, p, d in list(out):
        out.append((nome[:-2] + '.R', parte[:-2] + '.R', np.array((-p[0], p[1], p[2])), np.array((-d[0], d[1], d[2]))))
    return out


# ═════════════════════════ Blender: materiali, oggetti ═════════════════════════
def hex_lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def materiale(nome, col, met, ruv, emis, tipo):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    c = hex_lin(col)
    b.inputs['Base Color'].default_value = (*c, 1.0)
    b.inputs['Metallic'].default_value = met
    b.inputs['Roughness'].default_value = ruv
    if tipo == 3:
        for k, v in (('Coat Weight', 1.0), ('Coat Roughness', 0.05)):
            if k in b.inputs:
                b.inputs[k].default_value = v
    if emis > 0:
        for k, v in (('Emission Color', (*c, 1.0)), ('Emission Strength', 0.4)):
            if k in b.inputs:
                b.inputs[k].default_value = v
    return m


def crea_oggetti(parti, PN):
    mats = [materiale(*m) for m in MATERIALI]
    ogg = {}
    for nome, R in parti.items():
        perno, gen = PN[nome]
        me = bpy.data.meshes.new(nome)
        V = R['P'] - perno[None, :]
        me.from_pydata([tuple(v) for v in V], [], [tuple(int(i) for i in t) for t in R['T']])
        for mm in mats:
            me.materials.append(mm)
        me.polygons.foreach_set('material_index', R['mat'].astype(np.int32))
        me.update()
        me.shade_smooth()
        try:
            me.normals_split_custom_set_from_vertices([tuple(n) for n in R['N']])
        except Exception as e:
            log('normali personalizzate non disponibili:', e)
        ob = bpy.data.objects.new(nome, me)
        bpy.context.scene.collection.objects.link(ob)
        ogg[nome] = ob
    for nome in parti:
        perno, gen = PN[nome]
        ob = ogg[nome]
        if gen:
            ob.parent = ogg[gen]
            ob.location = Vector(perno - PN[gen][0])
        else:
            ob.location = Vector(perno)
    return ogg


# ═════════════════════════ render di prova ═════════════════════════
VISTE_CAM = {   # occhio, punto guardato, campo verticale (gradi), larghezza, altezza
    'r1': ((-2.3, -0.5, 0.55), (0.0, 0.0, 1.18), 24, 560, 900),
    'r2': ((-0.35, 2.1, 1.42), (0.0, 0.0, 1.15), 30, 640, 900),
    'r3': ((0.95, -1.75, 1.55), (0.02, 0.0, 1.38), 26, 680, 900),
    'r4': ((-0.25, -1.95, 1.6), (0.0, 0.0, 1.3), 28, 700, 900),
    'r5': ((-0.9, 1.75, 1.55), (0.0, 0.0, 1.2), 28, 680, 900),
    'tutta': ((1.6, -3.2, 1.3), (0.0, 0.0, 0.92), 32, 600, 1000),
    'dietro': ((-1.2, 3.3, 1.3), (0.0, 0.0, 0.92), 32, 600, 1000),
    'testa': ((0.42, -0.72, 1.74), (0.0, 0.0, 1.66), 20, 720, 720),
    'mano': ((0.75, -0.55, 0.9), (0.2, 0.0, 0.81), 15, 720, 720),
    'volo': ((1.4, -1.9, 1.9), (0.0, 0.0, 1.0), 36, 900, 720),
}
POSA_VOLO = {   # angoli (radianti) delle parti in volo: corpo disteso in avanti, braccia lungo i fianchi
    'bacino': (1.25, 0, 0), 'testa': (-0.9, 0, 0), 'braccio.L': (0.28, 0, 0.15), 'braccio.R': (0.28, 0, -0.15),
    'avambraccio.L': (-0.05, 0, 0), 'avambraccio.R': (-0.05, 0, 0), 'piede.L': (0.68, 0, 0), 'piede.R': (0.68, 0, 0),
    'gamba.L': (0.1, 0, 0), 'gamba.R': (0.1, 0, 0),
}


def scena_render():
    sc = cycles(CAMPIONI)
    try:
        sc.cycles.use_denoising = True
    except Exception:
        pass
    sc.view_settings.view_transform = 'AgX' if 'AgX' in [v.identifier for v in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    w = bpy.data.worlds.new('mondo')
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.62, 0.66, 0.72, 1.0)
    bg.inputs['Strength'].default_value = 0.75

    def luce(nome, pos, energia, col, dim, mira=(0, 0, 1.1)):
        ld = bpy.data.lights.new(nome, 'AREA')
        ld.energy = energia
        ld.color = col
        ld.size = dim
        ob = bpy.data.objects.new(nome, ld)
        sc.collection.objects.link(ob)
        ob.location = pos
        d = Vector(mira) - Vector(pos)
        ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    luce('chiave', (-1.6, -2.4, 3.2), 900, (1.0, 0.97, 0.92), 2.5)
    luce('riempimento', (2.6, -1.2, 1.6), 300, (0.9, 0.95, 1.0), 2.5)
    luce('dietro', (0.6, 2.8, 2.6), 520, (1.0, 1.0, 1.0), 2.5)
    luce('alto', (0.0, 0.0, 3.8), 260, (1.0, 1.0, 1.0), 3.0)
    me = bpy.data.meshes.new('pavimento')
    me.from_pydata([(-8, -8, 0), (8, -8, 0), (8, 8, 0), (-8, 8, 0)], [], [(0, 1, 2, 3)])
    pv = bpy.data.objects.new('pavimento', me)
    sc.collection.objects.link(pv)
    mp = bpy.data.materials.new('pavimento')
    mp.use_nodes = True
    b = mp.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (0.5, 0.5, 0.5, 1)
    b.inputs['Roughness'].default_value = 0.8
    me.materials.append(mp)
    cd = bpy.data.cameras.new('cam')
    cam = bpy.data.objects.new('cam', cd)
    sc.collection.objects.link(cam)
    sc.camera = cam
    return sc, cam


def posa(ogg, angoli):
    for n, ob in ogg.items():
        a = angoli.get(n, (0, 0, 0))
        ob.rotation_euler = a


def anteprima(ogg):
    os.makedirs(ANTEPRIMA, exist_ok=True)
    sc, cam = scena_render()
    for v in VISTE:
        if v not in VISTE_CAM:
            continue
        eye, tgt, fov, W, H = VISTE_CAM[v]
        posa(ogg, POSA_VOLO if v == 'volo' else {})
        if v == 'volo':
            ogg['bacino'].location = Vector((0, 0, 1.1))
        else:
            ogg['bacino'].location = Vector(F.PERNI['bacino'][0])
        cam.location = eye
        d = Vector(tgt) - Vector(eye)
        cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        cam.data.sensor_fit = 'VERTICAL'
        cam.data.angle = math.radians(fov)
        sc.render.resolution_x, sc.render.resolution_y = W, H
        sc.render.resolution_percentage = 100
        sc.render.filepath = os.path.join(ANTEPRIMA, v + '.png')
        t0 = time.time()
        bpy.ops.render.render(write_still=True)
        log('render %s in %.1f s' % (v, time.time() - t0))


def main():
    svuota()
    parti = costruisci()
    PN = perni()
    cima = max(float(R['P'][:, 2].max()) for R in parti.values())
    log('altezza (cima della testa): %.4f m' % cima)
    if SOLO != 'render':
        M.esporta(OUT, {n: (parti[n], PN[n][0], PN[n][1]) for n in F.ORDINE}, MATERIALI, punti(), cima, log)
    if ANTEPRIMA:
        ogg = crea_oggetti(parti, PN)
        anteprima(ogg)


main()
