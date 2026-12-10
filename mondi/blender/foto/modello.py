"""Legge pilota.bin (coordinate di Three) e restituisce le parti in coordinate di Blender (z in alto), rispetto al perno."""
import struct, numpy as np
def al(x): return (x + 3) & ~3
def leggi(percorso):
    b = open(percorso, 'rb').read()
    _, ver, nm, npt, npu, alt = struct.unpack_from('<4sIIIIf', b, 0); o = 24
    mats = [struct.unpack_from('<8f', b, o + 32 * i) for i in range(nm)]; o += 32 * nm
    parti = []
    for _ in range(npt):
        L = b[o]; nome = b[o + 1:o + 1 + L].decode(); o = al(o + 1 + L)
        gen, = struct.unpack_from('<i', b, o); o += 4
        perno = np.array(struct.unpack_from('<3f', b, o)); o += 12
        mn = np.array(struct.unpack_from('<3f', b, o)); mx = np.array(struct.unpack_from('<3f', b, o + 12)); o += 24
        nv, ni = struct.unpack_from('<II', b, o); o += 8
        q = np.frombuffer(b, np.uint16, nv * 3, o).reshape(-1, 3); o += nv * 6
        nn = np.frombuffer(b, np.int8, nv * 3, o).reshape(-1, 3); o += nv * 3
        mat = np.frombuffer(b, np.uint8, nv, o); o += nv
        o += nv; o = al(o)
        idx = np.frombuffer(b, np.uint32 if nv > 65535 else np.uint16, ni, o).astype(np.int64); o = al(o + ni * (4 if nv > 65535 else 2))
        pos = mn + q / 65535 * (mx - mn)
        tb = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)   # Three → Blender
        parti.append(dict(nome=nome, gen=gen, perno=tb(perno), v=tb(pos), mat=mat, tri=idx.reshape(-1, 3)))
    return parti, mats, alt
