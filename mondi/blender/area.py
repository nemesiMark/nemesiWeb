# Area riservata (dalla 3.88): i pianeti del sito resi in 3D come immagini, per il menu e per la pagina d'accesso.
# Usa le stesse texture dei mondi (mondi/tex/m, cotte da pianeti.py) su una sfera con le UV di Three.js.
# Uso:
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python area.py -- out=/tmp/area-png [quali=nemesi,bio,rame,ghiaccio,ossidiana,lava,eroe] [campioni=96]
# Escono PNG trasparenti: nemesi.png, bio.png, rame.png, ghiaccio.png (512 px, dalla 3.95 per le Note), ossidiana.png (512 px, dalla 3.99 per Tool), lava.png (512 px, dalla 4.20 per Comandi) ed eroe.png (1600 px, Nemesi grande con gli anelli al neon).
# Poi: cwebp -resize 256 256 per le icone, cwebp -q 82 per l'eroe → images/area/*.webp
import bpy, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comune import argomenti, svuota, cycles, sfera_three, hex_lin  # noqa

A = argomenti()
OUT = os.path.abspath(A.get('out', '/tmp/area-png'))
QUALI = A.get('quali', 'nemesi,bio,rame,ghiaccio,eroe').split(',')
CAMPIONI = int(A.get('campioni', '96'))
TEX = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tex'))
os.makedirs(OUT, exist_ok=True)


def immagine(nome, colore=True):
    for cart in ('m', 'png', ''):
        for est in ('.jpg', '.png'):
            p = os.path.join(TEX, cart, nome + est)
            if os.path.exists(p):
                im = bpy.data.images.load(p, check_existing=True)
                im.colorspace_settings.name = 'sRGB' if colore else 'Non-Color'
                return im
    raise FileNotFoundError(nome)


class M:
    """Materiale a nodi, scritto a mano (poche righe per pianeta)."""
    def __init__(self, nome):
        self.mat = bpy.data.materials.new(nome)
        try:
            self.mat.use_nodes = True
        except Exception:
            pass
        self.nt = self.mat.node_tree
        self.nt.nodes.clear()
        self.out = self.n('ShaderNodeOutputMaterial')

    def n(self, tipo, **k):
        x = self.nt.nodes.new(tipo)
        for a, b in k.items():
            setattr(x, a, b)
        return x

    def l(self, a, b):
        self.nt.links.new(a, b)

    def tex(self, nome, colore=True, uv=None):
        t = self.n('ShaderNodeTexImage')
        t.image = immagine(nome, colore)
        t.interpolation = 'Cubic'
        return t

    def val(self, op, a, b=None):
        m = self.n('ShaderNodeMath', operation=op)
        self._in(m.inputs[0], a)
        if b is not None:
            self._in(m.inputs[1], b)
        return m.outputs[0]

    def _in(self, s, v):
        if isinstance(v, (int, float)):
            s.default_value = v
        else:
            self.l(v, s)

    def rgb(self, c):
        r = self.n('ShaderNodeRGB')
        r.outputs[0].default_value = c
        return r.outputs[0]

    def mixc(self, f, a, b, modo='MIX'):
        m = self.n('ShaderNodeMix', data_type='RGBA', blend_type=modo)
        self._in(m.inputs['Factor'], f)
        for s, v in ((m.inputs[6], a), (m.inputs[7], b)):
            if isinstance(v, tuple):
                s.default_value = v
            else:
                self.l(v, s)
        return m.outputs[2]


def pianeta(nome, colore, luce=None, normale=None, emissione=None, forza=1.0, ruvido=0.72, segmenti=(256, 128)):
    ob = sfera_three(nome, *segmenti)
    m = M(nome)
    p = m.n('ShaderNodeBsdfPrincipled')
    m.l(m.tex(colore).outputs['Color'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = ruvido
    if normale:
        nm = m.n('ShaderNodeNormalMap', space='OBJECT')
        nm.inputs['Strength'].default_value = 0.9
        m.l(m.tex(normale, False).outputs['Color'], nm.inputs['Color'])
        m.l(nm.outputs['Normal'], p.inputs['Normal'])
    if emissione is not None:
        # come nel sito: le luci sono piene sul lato in ombra e appena accese al sole
        geo = m.n('ShaderNodeNewGeometry')
        dp = m.n('ShaderNodeVectorMath', operation='DOT_PRODUCT')
        m.l(geo.outputs['Normal'], dp.inputs[0])
        L = [-x for x in SOLE]; n_ = math.sqrt(sum(x * x for x in L))
        dp.inputs[1].default_value = [x / n_ for x in L]
        mr = m.n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        m.l(dp.outputs['Value'], mr.inputs['Value'])
        mr.inputs['From Min'].default_value = -0.15; mr.inputs['From Max'].default_value = 0.45
        mr.inputs['To Min'].default_value = 1.0; mr.inputs['To Max'].default_value = 0.22
        m.l(m.mixc(1.0, emissione(m), _grigio(m, mr.outputs['Result']), 'MULTIPLY'), p.inputs['Emission Color'])
        p.inputs['Emission Strength'].default_value = forza
    m.l(p.outputs[0], m.out.inputs['Surface'])
    ob.data.materials.append(m.mat)
    return ob


def nascondi_luce(ob):
    """Si vede in camera ma non illumina il pianeta: altrimenti alone e anelli lo tingono tutto di verde sul lato in ombra."""
    for k in ('visible_shadow', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter'):
        try:
            setattr(ob, k, False)
        except Exception:
            pass


def atmosfera(raggio, colore, forza=2.0, esp=3.0):
    """Guscio appena più grande: luce solo sul bordo (limbo), trasparente al centro."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=raggio)
    ob = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    m = M('atmo')
    lw = m.n('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.5
    f = m.val('POWER', lw.outputs['Facing'], esp)
    em = m.n('ShaderNodeEmission')
    em.inputs['Color'].default_value = colore
    m._in(em.inputs['Strength'], m.val('MULTIPLY', f, forza))
    tr = m.n('ShaderNodeBsdfTransparent')
    ad = m.n('ShaderNodeAddShader')
    m.l(tr.outputs[0], ad.inputs[0]); m.l(em.outputs[0], ad.inputs[1])
    m.l(ad.outputs[0], m.out.inputs['Surface'])
    ob.data.materials.append(m.mat)
    nascondi_luce(ob)
    return ob


def anello_neon(raggio, spessore, rot, colore, forza, alone=0.0):
    """Tubo di luce (toro); con alone > 0 un secondo tubo largo e tenue intorno, come nel sito."""
    obs = []
    for r_min, f, trasp in ((spessore, forza, False), (alone, forza * 0.06, True)):
        if r_min <= 0:
            continue
        bpy.ops.mesh.primitive_torus_add(major_radius=raggio, minor_radius=r_min, major_segments=256, minor_segments=24)
        ob = bpy.context.active_object
        bpy.ops.object.shade_smooth()
        ob.rotation_euler = [math.radians(a) for a in rot]
        m = M('neon')
        em = m.n('ShaderNodeEmission')
        em.inputs['Color'].default_value = colore
        em.inputs['Strength'].default_value = f
        if trasp:   # alone: più forte verso il centro del tubo, trasparente ai bordi
            lw = m.n('ShaderNodeLayerWeight')
            fac = m.val('POWER', m.val('SUBTRACT', 1.0, lw.outputs['Facing']), 3.0)
            tr = m.n('ShaderNodeBsdfTransparent')
            mx = m.n('ShaderNodeMixShader')
            m.l(fac, mx.inputs[0]); m.l(tr.outputs[0], mx.inputs[1]); m.l(em.outputs[0], mx.inputs[2])
            m.l(mx.outputs[0], m.out.inputs['Surface'])
        else:
            m.l(em.outputs[0], m.out.inputs['Surface'])
        ob.data.materials.append(m.mat)
        nascondi_luce(ob)
        obs.append(ob)
    return obs


def anelli_rame(r0, r1, rot):
    """Disco ad anello: il colore e la trasparenza vengono dal profilo radiale anelli.png (1024×4), tinto di rame."""
    n = 256
    verts = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), 0) for r in (r0, r1) for i in range(n)]
    facce = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    me = bpy.data.meshes.new('anelli')
    me.from_pydata(verts, [], facce)
    me.update()
    ob = bpy.data.objects.new('anelli', me)
    bpy.context.scene.collection.objects.link(ob)
    ob.rotation_euler = [math.radians(a) for a in rot]
    m = M('anelli')
    co = m.n('ShaderNodeTexCoord')
    sep = m.n('ShaderNodeSeparateXYZ')
    m.l(co.outputs['Object'], sep.inputs[0])
    r = m.val('SQRT', m.val('ADD', m.val('MULTIPLY', sep.outputs[0], sep.outputs[0]), m.val('MULTIPLY', sep.outputs[1], sep.outputs[1])))
    u = m.val('DIVIDE', m.val('SUBTRACT', r, r0), r1 - r0)
    cmb = m.n('ShaderNodeCombineXYZ')
    m.l(u, cmb.inputs[0]); cmb.inputs[1].default_value = 0.5
    t = m.tex('anelli')
    t.extension = 'EXTEND'
    m.l(cmb.outputs[0], t.inputs['Vector'])
    tinta = m.mixc(1.0, t.outputs['Color'], (1.0, 0.66, 0.46, 1.0), 'MULTIPLY')
    p = m.n('ShaderNodeBsdfPrincipled')
    m.l(tinta, p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = 0.85
    tr = m.n('ShaderNodeBsdfTransparent')
    mx = m.n('ShaderNodeMixShader')
    m._in(mx.inputs[0], m.val('MULTIPLY', t.outputs['Alpha'], 0.94))
    m.l(tr.outputs[0], mx.inputs[1]); m.l(p.outputs[0], mx.inputs[2])
    m.l(mx.outputs[0], m.out.inputs['Surface'])
    ob.data.materials.append(m.mat)
    return ob


def emissione_nemesi(m):
    sep = m.n('ShaderNodeSeparateColor')
    m.l(m.tex('nemesi-luce', False).outputs['Color'], sep.inputs[0])
    soglia = m.n('ShaderNodeMapRange')   # toglie il chiarore largo intorno alle venature
    m.l(sep.outputs[0], soglia.inputs['Value']); soglia.inputs['From Min'].default_value = 0.4; soglia.inputs['From Max'].default_value = 0.9
    e = _grigio(m, soglia.outputs['Result'])
    e2 = m.mixc(1.0, e, e, 'MULTIPLY')   # al quadrato: venature sottili e accese, il resto della roccia scuro
    return m.mixc(1.0, e2, hex_lin('#CDFD67'), 'MULTIPLY')


def emissione_bio(m):
    e = m.tex('bio-luce', False).outputs['Color']
    sep = m.n('ShaderNodeSeparateColor')
    m.l(m.tex('bio-fase', False).outputs['Color'], sep.inputs[0])
    sm = m.n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
    m.l(sep.outputs[0], sm.inputs['Value']); sm.inputs['From Min'].default_value = 0.3; sm.inputs['From Max'].default_value = 0.72
    tinta = m.mixc(sm.outputs['Result'], (0.16, 1.0, 0.86, 1.0), (0.62, 0.34, 1.0, 1.0))
    sepe = m.n('ShaderNodeSeparateColor')
    m.l(e, sepe.inputs[0])
    k = m.val('ADD', m.val('MULTIPLY', m.val('MULTIPLY', sepe.outputs[0], sepe.outputs[0]), 1.6), m.val('MULTIPLY', sepe.outputs[0], 0.12))
    return m.mixc(1.0, tinta, m.n('ShaderNodeCombineColor').outputs[0] if False else _grigio(m, k), 'MULTIPLY')


def emissione_ghiaccio(m):
    # crepe di Contatti accese di turchese, quasi bianche dove sono più larghe (come nel sito)
    e = m.tex('crepe-luce', False).outputs['Color']
    return m.mixc(1.0, e, hex_lin('#4FF0E4', 1.0), 'MULTIPLY')


def emissione_ossidiana(m):
    # giunti fra le faccette di Tool accesi del verde del marchio (3.99)
    e = m.tex('ossidiana-luce', False).outputs['Color']
    return m.mixc(1.0, e, hex_lin('#CDFD67', 1.0), 'MULTIPLY')


def emissione_lava(m):
    # colate e crepe del pianeta di lava (Area riservata del sito) accese di arancio, per i Comandi (4.20)
    e = m.tex('lava-luce', False).outputs['Color']
    return m.mixc(1.0, e, hex_lin('#FF4A10', 1.0), 'MULTIPLY')


def _grigio(m, x):
    c = m.n('ShaderNodeCombineColor')
    for i in range(3):
        m.l(x, c.inputs[i])
    return c.outputs[0]


SOLE = (-1.0, -0.3, -0.35)


def scena(lato, quadro, distanza=6.0, sole=SOLE, sole_forza=4.5):
    """Camera davanti al pianeta (origine), sole da sinistra in alto: a destra resta il lato in ombra con le luci accese."""
    sc = bpy.context.scene
    sc.render.resolution_x = sc.render.resolution_y = lato
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.color_depth = '8'
    sc.cycles.samples = CAMPIONI
    try:
        sc.cycles.use_denoising = True
    except Exception:
        pass
    try:
        sc.view_settings.view_transform = 'AgX'
        sc.view_settings.exposure = 0.35
    except Exception:
        pass
    w = bpy.data.worlds.new('mondo')
    sc.world = w
    try:
        w.color = (0.004, 0.005, 0.008)
    except Exception:
        pass
    try:
        w.use_nodes = True
        bg = w.node_tree.nodes.get('Background')
        bg.inputs[0].default_value = (0.006, 0.007, 0.012, 1)
        bg.inputs[1].default_value = 1.0
    except Exception:
        pass
    cam_d = bpy.data.cameras.new('cam')
    cam_d.type = 'ORTHO'
    cam_d.ortho_scale = quadro
    cam = bpy.data.objects.new('cam', cam_d)
    sc.collection.objects.link(cam)
    cam.location = (0, -distanza, 0)
    cam.rotation_euler = (math.radians(90), 0, 0)
    sc.camera = cam
    sd = bpy.data.lights.new('sole', 'SUN')
    sd.energy = sole_forza
    sd.angle = math.radians(1.5)
    so = bpy.data.objects.new('sole', sd)
    sc.collection.objects.link(so)
    # il sole guarda verso il pianeta da sinistra-alto-davanti
    from mathutils import Vector
    so.rotation_euler = (-Vector(sole)).normalized().to_track_quat('-Z', 'Y').to_euler()   # provato: così il lato illuminato è quello da cui arriva il sole (sinistra in alto)
    return sc


def rendi(nome):
    sc = bpy.context.scene
    sc.render.filepath = os.path.join(OUT, nome + '.png')
    bpy.ops.render.render(write_still=True)
    print('fatto', sc.render.filepath)


def nuovo():
    svuota()
    for d in (bpy.data.meshes, bpy.data.lights, bpy.data.cameras):
        for x in list(d):
            d.remove(x)
    cycles(CAMPIONI, gpu=True)


for q in QUALI:
    nuovo()
    if q == 'nemesi':
        scena(512, 2.62, sole_forza=5.0)
        ob = pianeta('nemesi', 'nemesi-colore', normale='nemesi-normale', emissione=emissione_nemesi, forza=10.0)
        ob.rotation_euler = (math.radians(12), 0, math.radians(-30))
        atmosfera(1.02, hex_lin('#CDFD67', 1.0), forza=0.7, esp=6.0)
        rendi('nemesi')
    elif q == 'bio':
        scena(512, 2.62, sole_forza=4.0)
        ob = pianeta('bio', 'bio-colore', normale='bio-normale', emissione=emissione_bio, forza=6.0)
        ob.rotation_euler = (math.radians(-10), 0, math.radians(60))
        atmosfera(1.035, hex_lin('#A68BFF', 1.0), forza=1.6, esp=5.0)
        rendi('bio')
    elif q == 'rame':
        scena(512, 4.9, sole_forza=5.0)
        ob = pianeta('rame', 'rame-colore', ruvido=0.9)
        ob.rotation_euler = (math.radians(-18), math.radians(14), math.radians(20))
        atmosfera(1.03, hex_lin('#F0B488', 1.0), forza=1.1, esp=5.0)
        anelli_rame(1.28, 2.35, (16, 14, 20))
        rendi('rame')
    elif q == 'ghiaccio':
        scena(512, 2.62, sole_forza=4.0)
        ob = pianeta('ghiaccio', 'crepe-colore', emissione=emissione_ghiaccio, forza=7.0, ruvido=0.35)
        ob.rotation_euler = (math.radians(20), 0, math.radians(40))
        atmosfera(1.03, hex_lin('#9EF0F2', 1.0), forza=1.2, esp=5.0)
        rendi('ghiaccio')
    elif q == 'ossidiana':
        scena(512, 2.62, sole_forza=4.5)
        ob = pianeta('ossidiana', 'ossidiana-colore', normale='ossidiana-normale', emissione=emissione_ossidiana, forza=8.0, ruvido=0.3)
        ob.rotation_euler = (math.radians(16), 0, math.radians(-20))
        atmosfera(1.03, hex_lin('#CDFD67', 1.0), forza=0.8, esp=6.0)
        rendi('ossidiana')
    elif q == 'lava':
        scena(512, 2.62, sole_forza=4.0)
        ob = pianeta('lava', 'lava-colore', normale='lava-normale', emissione=emissione_lava, forza=3.0, ruvido=0.8)
        ob.rotation_euler = (math.radians(-14), 0, math.radians(30))
        atmosfera(1.03, hex_lin('#FF7A3D', 1.0), forza=1.0, esp=5.0)
        rendi('lava')
    elif q == 'eroe':
        scena(1600, 3.75, sole_forza=5.0)
        ob = pianeta('nemesi', 'nemesi-colore', normale='nemesi-normale', emissione=emissione_nemesi, forza=11.0, segmenti=(512, 256))
        ob.rotation_euler = (math.radians(14), 0, math.radians(-50))
        atmosfera(1.018, hex_lin('#CDFD67', 1.0), forza=0.8, esp=6.0)
        anello_neon(1.40, 0.011, (14, 12, 0), hex_lin('#CDFD67', 1.0), 18.0, alone=0.06)
        anello_neon(1.62, 0.008, (20, -10, 0), hex_lin('#CDFD67', 1.0), 12.0, alone=0.05)
        rendi('eroe')
