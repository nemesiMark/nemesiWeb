# Mondi — dalla forma dell'androide (androide_forma.py) alle mesh del gioco (dalla 4.51), in numpy puro.
# Per ogni parte: valori della distanza su una griglia, superficie a quadrati (surface nets), vertici portati esattamente sulla
# superficie (Newton), lisciatura lungo la superficie, triangoli più fitti vicino alle righe, bordi dei materiali tagliati
# esattamente sul confine (bisezione), solchi incisi, normali, occlusione ambientale dalla distanza. Poi il file pilota.bin.
import math
import struct
import numpy as np

import androide_forma as F


# ═════════════════════════ griglia e superficie ═════════════════════════
def valori(fn, P, blocco=300000):
    out = np.empty(len(P))
    for s in range(0, len(P), blocco):
        out[s:s + blocco] = fn(P[s:s + blocco])
    return out


def griglia(fn, lo, hi, h):
    xs = np.arange(lo[0], hi[0] + h * 0.5, h)
    ys = np.arange(lo[1], hi[1] + h * 0.5, h)
    zs = np.arange(lo[2], hi[2] + h * 0.5, h)
    X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij')
    P = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
    return valori(fn, P).reshape(X.shape), np.array([xs[0], ys[0], zs[0]])


def surface_nets(G, o, h):
    """Superficie a quadrati dalla griglia G (negativa dentro): un vertice per cella attraversata (media dei punti di
    attraversamento degli spigoli), un quadrato per ogni spigolo della griglia che cambia segno."""
    nx, ny, nz = G.shape
    nc = (nx - 1) * (ny - 1) * (nz - 1)
    acc = np.zeros((nc, 3))
    cnt = np.zeros(nc)
    sh = (nx - 1, ny - 1, nz - 1)

    def cid(i, j, k):
        return (i * (ny - 1) + j) * (nz - 1) + k
    quadri = []
    for ax in range(3):
        b, c = (ax + 1) % 3, (ax + 2) % 3
        s0 = [slice(None)] * 3
        s1 = [slice(None)] * 3
        s0[ax] = slice(0, -1)
        s1[ax] = slice(1, None)
        f0, f1 = G[tuple(s0)], G[tuple(s1)]
        ii = np.nonzero((f0 < 0) != (f1 < 0))
        a0, a1 = f0[ii], f1[ii]
        t = a0 / (a0 - a1)
        pos = np.stack([o[a] + h * (ii[a] + (t if a == ax else 0.0)) for a in range(3)], 1)
        celle = []
        for db, dc in ((0, 0), (-1, 0), (-1, -1), (0, -1)):
            ci = [ii[0].copy(), ii[1].copy(), ii[2].copy()]
            ci[b] = ci[b] + db
            ci[c] = ci[c] + dc
            ok = (ci[b] >= 0) & (ci[b] < sh[b]) & (ci[c] >= 0) & (ci[c] < sh[c]) & (ci[ax] < sh[ax])
            celle.append((ci, ok))
            idc = cid(ci[0][ok], ci[1][ok], ci[2][ok])
            np.add.at(acc, idc, pos[ok])
            np.add.at(cnt, idc, 1.0)
        tutti = celle[0][1] & celle[1][1] & celle[2][1] & celle[3][1]
        q = np.stack([cid(*celle[k][0]) for k in range(4)], 1)[tutti]
        dentro_basso = (a0 < 0)[tutti]
        q[~dentro_basso] = q[~dentro_basso][:, ::-1]
        quadri.append(q)
    Q = np.concatenate(quadri)
    attive = np.nonzero(cnt > 0)[0]
    mappa = -np.ones(nc, np.int64)
    mappa[attive] = np.arange(len(attive))
    P = acc[attive] / cnt[attive, None]
    return P, mappa[Q]


def a_triangoli(P, Q):
    """Quadrati → triangoli lungo la diagonale più corta."""
    a, b, c, d = Q[:, 0], Q[:, 1], Q[:, 2], Q[:, 3]
    ac = np.sum((P[a] - P[c]) ** 2, 1)
    bd = np.sum((P[b] - P[d]) ** 2, 1)
    u = ac <= bd
    T1 = np.where(u[:, None], np.stack([a, b, c], 1), np.stack([a, b, d], 1))
    T2 = np.where(u[:, None], np.stack([a, c, d], 1), np.stack([b, c, d], 1))
    return np.concatenate([T1, T2])


def valore_grad(fn, P, eps=1.2e-4):
    n = len(P)
    E = np.eye(3) * eps
    Q = np.concatenate([P] + [P + E[i] for i in range(3)] + [P - E[i] for i in range(3)])
    v = valori(fn, Q)
    f = v[:n]
    g = np.stack([(v[(1 + i) * n:(2 + i) * n] - v[(4 + i) * n:(5 + i) * n]) / (2 * eps) for i in range(3)], 1)
    return f, g


def proietta(fn, P, it=4):
    for _ in range(it):
        f, g = valore_grad(fn, P)
        g2 = np.maximum(np.sum(g * g, 1), 1e-10)
        passo = (f / g2)[:, None] * g
        lim = np.linalg.norm(passo, axis=1, keepdims=True)
        passo *= np.minimum(1.0, 0.004 / np.maximum(lim, 1e-12))       # niente salti grandi
        P = P - passo
    return P


def normali_sdf(fn, P):
    _, g = valore_grad(fn, P)
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-12)


def spigoli(T):
    E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    E.sort(1)
    return np.unique(E, axis=0)


def liscia(fn, P, T, it=3, k=0.5):
    """Lisciatura lungo la superficie (i vertici si distribuiscono meglio), poi di nuovo sulla superficie."""
    E = spigoli(T)
    E2 = np.concatenate([E, E[:, ::-1]])
    cnt = np.bincount(E2[:, 0], minlength=len(P)).astype(float)
    for _ in range(it):
        N = normali_sdf(fn, P)
        S = np.zeros_like(P)
        np.add.at(S, E2[:, 0], P[E2[:, 1]])
        A = S / np.maximum(cnt, 1)[:, None]
        D = A - P
        D -= N * np.sum(D * N, 1)[:, None]
        P = P + k * D
        P = proietta(fn, P, 2)
    return P


def pulisci(P, T):
    """Toglie i triangoli degeneri e i vertici non usati."""
    a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]) & (area > 1e-12)
    T = T[ok]
    usati = np.unique(T)
    m = -np.ones(len(P), np.int64)
    m[usati] = np.arange(len(usati))
    return P[usati], m[T]


# ═════════════════════════ divisione degli spigoli ═════════════════════════
def dividi(P, T, E, nuovi):
    """Divide gli spigoli E (coppie ordinate) nei punti nuovi; i triangoli si spezzano in 2, 3 o 4 (sempre conformi)."""
    if len(E) == 0:
        return P, T
    n0 = len(P)
    P = np.concatenate([P, nuovi])
    chiave = E[:, 0].astype(np.int64) * (n0 + 1) + E[:, 1]
    ordine = np.argsort(chiave)
    chiave = chiave[ordine]
    idx_nuovo = n0 + ordine

    def cerca(a, b):
        lo = np.minimum(a, b).astype(np.int64)
        hi = np.maximum(a, b).astype(np.int64)
        k = lo * (n0 + 1) + hi
        pos = np.clip(np.searchsorted(chiave, k), 0, len(chiave) - 1)
        trovato = chiave[pos] == k
        return np.where(trovato, idx_nuovo[pos], -1)
    v0, v1, v2 = T[:, 0], T[:, 1], T[:, 2]
    m01, m12, m20 = cerca(v0, v1), cerca(v1, v2), cerca(v2, v0)
    s = (m01 >= 0).astype(int) + (m12 >= 0) + (m20 >= 0)
    out = [T[s == 0]]
    # un solo spigolo diviso: due triangoli
    for mm, a, b, c in ((m01, v0, v1, v2), (m12, v1, v2, v0), (m20, v2, v0, v1)):
        sel = (s == 1) & (mm >= 0)
        out.append(np.stack([a[sel], mm[sel], c[sel]], 1))
        out.append(np.stack([mm[sel], b[sel], c[sel]], 1))
    # due spigoli: il vertice in comune resta da solo
    for mA, mB, a, b, c in ((m01, m20, v0, v1, v2), (m12, m01, v1, v2, v0), (m20, m12, v2, v0, v1)):
        sel = (s == 2) & (mA >= 0) & (mB >= 0)
        pa, pb = mA[sel], mB[sel]
        out.append(np.stack([a[sel], pa, pb], 1))
        out.append(np.stack([pa, b[sel], c[sel]], 1))
        out.append(np.stack([pa, c[sel], pb], 1))
    sel = s == 3
    out.append(np.stack([v0[sel], m01[sel], m20[sel]], 1))
    out.append(np.stack([m01[sel], v1[sel], m12[sel]], 1))
    out.append(np.stack([m20[sel], m12[sel], v2[sel]], 1))
    out.append(np.stack([m01[sel], m12[sel], m20[sel]], 1))
    return P, np.concatenate(out)


def infittisci_righe(fn, P, T, giri=1):
    """Spigoli vicini alle righe divisi a metà: le righe sottili non cadono fra un vertice e l'altro."""
    R = F.righe()
    for _ in range(giri):
        E = spigoli(T)
        M = 0.5 * (P[E[:, 0]] + P[E[:, 1]])
        L = np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1)
        vicino = np.zeros(len(E), bool)
        for r in R:
            vicino |= r.dist(M) < r.w + 0.6 * L
        E = E[vicino]
        P, T = dividi(P, T, E, 0.5 * (P[E[:, 0]] + P[E[:, 1]]))
        nn = len(P) - len(E)
        P[nn:] = proietta(fn, P[nn:], 2)
    return P, T


def taglia_materiali(fn, fmat, P, T, it=8):
    """Gli spigoli fra due materiali diversi si dividono esattamente sul confine (bisezione sul materiale)."""
    m = fmat(P)
    E = spigoli(T)
    d = m[E[:, 0]] != m[E[:, 1]]
    E = E[d]
    a, b = P[E[:, 0]], P[E[:, 1]]
    ma = m[E[:, 0]]
    lo = np.zeros(len(E))
    hi = np.ones(len(E))
    for _ in range(it):
        mid = 0.5 * (lo + hi)
        mm = fmat(a + (b - a) * mid[:, None])
        same = mm == ma
        lo = np.where(same, mid, lo)
        hi = np.where(same, hi, mid)
    t = np.clip(0.5 * (lo + hi), 0.04, 0.96)
    nuovi = a + (b - a) * t[:, None]
    n0 = len(P)
    P, T = dividi(P, T, E, nuovi)
    P[n0:] = proietta(fn, P[n0:], 2)
    return P, T


# ═════════════════════════ una parte ═════════════════════════
PROFONDO = 0.024     # facce di taglio più profonde di così (dentro il corpo) si tolgono
def bbox_parti(h=0.008):
    """Scatole delle parti (dalla distanza su una griglia grossa)."""
    lo, hi = np.array([-0.32, -0.24, -0.02]), np.array([0.32, 0.22, 1.86])
    xs, ys, zs = (np.arange(lo[i], hi[i], h) for i in range(3))
    X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij')
    P = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
    d = np.empty(len(P))
    idx = np.empty(len(P), np.int32)
    for s in range(0, len(P), 200000):
        dd, ii, _, _ = F.tutte_parti(P[s:s + 200000])
        d[s:s + 200000] = dd
        idx[s:s + 200000] = ii
    B = {}
    for i, n in enumerate(F.ORDINE):
        sel = (idx == i) & (d < 0)
        q = P[sel]
        B[n] = (q.min(0) - 2 * h, q.max(0) + 2 * h)
    return B


def costruisci_parte(nome, lo, hi, h, log=print, fitte=1):
    fn = lambda p: F.parte_sdf(p, nome)       # noqa: E731
    G, o = griglia(fn, lo, hi, h)
    P, Q = surface_nets(G, o, h)
    T = a_triangoli(P, Q)
    P, T = pulisci(P, T)
    P = proietta(fn, P, 4)
    # via le facce di taglio profonde (dentro il corpo, non si vedono mai dalle fessure)
    cc = F.componenti(P)
    base = F.testa_collo(cc) if nome == 'testa' else F.corpo_da(cc, P)
    vicino_collo = np.linalg.norm(P - F.NUCA[None, :], axis=1) < 0.1          # dalla fessura del collo si vede in fondo
    T = T[~np.all((base[T] < -PROFONDO) & ~vicino_collo[T], axis=1)]
    P, T = pulisci(P, T)
    P = liscia(fn, P, T, 3)
    P, T = pulisci(P, T)
    n0 = len(T)
    if fitte:
        P, T = infittisci_righe(fn, P, T, fitte)
    idx = F.ORDINE.index(nome)

    serve_n = nome.startswith('mano')

    def fmat(X):
        N = normali_sdf(fn, X) if serve_n else np.zeros_like(X)
        return F.materiali(X, N, np.full(len(X), idx))[0]
    nprima = len(P)
    P, T = taglia_materiali(fn, fmat, P, T)
    confine_v = np.zeros(len(P), bool)
    confine_v[nprima:] = True                 # vertici nuovi: stanno sul confine fra due materiali
    N = normali_sdf(fn, P)
    # materiale di ogni triangolo: quello di un suo vertice che non sta sul confine; se stanno tutti sul confine, al baricentro
    mv, prof = F.materiali(P, N, np.full(len(P), idx))
    libero = ~confine_v[T]
    primo = np.argmax(libero, axis=1)
    mt = mv[T[np.arange(len(T)), primo]]
    tutti = ~libero.any(1)
    if tutti.any():
        C = (P[T[tutti, 0]] + P[T[tutti, 1]] + P[T[tutti, 2]]) / 3
        mt[tutti] = F.materiali(C, normali_sdf(fn, C), np.full(len(C), idx))[0]
    usati = np.unique(T)
    tenere = np.zeros(len(P), bool)
    tenere[usati] = True
    if not tenere.all():
        mappa = -np.ones(len(P), np.int64)
        mappa[tenere] = np.arange(tenere.sum())
        P, N, prof, T = P[tenere], N[tenere], prof[tenere], mappa[T]
    # solchi: i vertici dentro la riga scendono di prof; quelli sul confine (fra bianco e scuro) di metà
    scuro_v = np.zeros(len(P), bool)
    bianco_v = np.zeros(len(P), bool)
    incavo = np.isin(mt, [F.RIG, F.GRI, F.GRM, F.LAC]) & True
    for k in range(3):
        scuro_v[T[incavo, k]] = True
        bianco_v[T[~incavo, k]] = True
    confine = scuro_v & bianco_v
    spost = np.where(confine, 0.5, 1.0) * prof
    spost[~scuro_v] = 0.0
    P2 = P - N * spost[:, None]
    # normali: dalla superficie dove non ci sono solchi, dalla mesh nei solchi e intorno
    Nm = normali_mesh(P2, T)
    tocca = np.zeros(len(P), bool)
    mosso = spost > 1e-6
    for k in range(3):
        tocca[T[np.any(mosso[T], 1), k]] = True
    Nf = np.where(tocca[:, None], Nm, N)
    # occlusione ambientale dalla distanza della parte stessa
    ao = occlusione(fn, P, N)
    ao = np.where(mosso, ao * 0.78, ao)
    log('%-14s griglia %.1f mm: %6d triangoli (prima delle righe %d), %6d vertici' % (nome, h * 1000, len(T), n0, len(P)))
    return {'P': P2, 'N': Nf, 'T': T, 'mat': mt.astype(np.uint8), 'ao': ao}


def normali_mesh(P, T):
    a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
    fnrm = np.cross(b - a, c - a)
    N = np.zeros_like(P)
    for k in range(3):
        np.add.at(N, T[:, k], fnrm)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def occlusione(fn, P, N):
    ao = np.zeros(len(P))
    w = 1.0
    for s in (0.003, 0.008, 0.016, 0.03, 0.05, 0.08):
        d = valori(fn, P + N * s)
        ao += w * np.clip(s - d, 0, None) / s
        w *= 0.62
    return np.clip(1.0 - 0.42 * ao, 0.18, 1.0)


def specchia(M):
    P = M['P'].copy()
    P[:, 0] = -P[:, 0]
    N = M['N'].copy()
    N[:, 0] = -N[:, 0]
    return {'P': P, 'N': N, 'T': M['T'][:, ::-1].copy(), 'mat': M['mat'], 'ao': M['ao']}


# ═════════════════════════ file del gioco (formato di pilota.bin, versione 2) ═════════════════════════
def esporta(percorso, parti, materiali, punti, altezza, log=print):
    """parti: {nome: (mesh, perno, genitore)}; materiali: [(nome, '#rrggbb', metallo, ruvidità, emissione, tipo)];
    punti: [(nome, parte, posizione, direzione)] in coordinate di Blender."""
    nomi = list(parti.keys())
    dati = bytearray(b'PILO' + struct.pack('<IIII', 2, len(materiali), len(nomi), len(punti)) + struct.pack('<f', altezza))

    def allinea():
        dati.extend(b'\0' * ((-len(dati)) % 4))

    def three(v):
        return (v[0], v[2], -v[1])

    def lin(hx):
        hx = hx.lstrip('#')
        c = [int(hx[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    for n, c, me, r, e, t in materiali:
        dati.extend(struct.pack('<8f', *lin(c), me, r, e, t, 0.0))
    tot = 0
    for nome in nomi:
        M, perno, gen = parti[nome]
        P, N, T, mt, ao = M['P'], M['N'], M['T'], M['mat'], M['ao']
        # un vertice per (vertice, materiale): i triangoli hanno un materiale solo
        cv = T.reshape(-1)
        cm = np.repeat(mt, 3).astype(np.int64)
        chiave = cv.astype(np.int64) * 16 + cm
        uniche, inv = np.unique(chiave, return_inverse=True)
        vi = uniche // 16
        vm = (uniche % 16).astype(np.uint8)
        pos = P[vi] - np.asarray(perno)[None, :]
        pos = np.stack([pos[:, 0], pos[:, 2], -pos[:, 1]], 1).astype(np.float32)
        nor = N[vi]
        nor = np.stack([nor[:, 0], nor[:, 2], -nor[:, 1]], 1)
        nq = np.clip(np.round(nor * 127), -127, 127).astype(np.int8)
        occ = np.clip(np.round(ao[vi] * 255), 0, 255).astype(np.uint8)
        idx = inv.reshape(-1).astype(np.int64)
        mn, mx = pos.min(0), pos.max(0)
        q = np.round((pos - mn) / np.maximum(mx - mn, 1e-9) * 65535).astype(np.uint16)
        b = nome.encode('utf-8')
        dati.extend(struct.pack('<B', len(b)) + b)
        allinea()
        dati.extend(struct.pack('<i', nomi.index(gen) if gen else -1))
        dati.extend(struct.pack('<3f', *three(perno)))
        dati.extend(struct.pack('<6f', *mn, *mx))
        dati.extend(struct.pack('<II', len(pos), len(idx)))
        dati.extend(q.tobytes())
        dati.extend(nq.tobytes())
        dati.extend(vm.tobytes())
        dati.extend(occ.tobytes())
        allinea()
        dati.extend((idx.astype(np.uint16) if len(pos) <= 65535 else idx.astype(np.uint32)).tobytes())
        allinea()
        tot += len(idx) // 3
        log('%-14s %6d vertici %6d triangoli' % (nome, len(pos), len(idx) // 3))
    for nome, parte, p, d in punti:
        b = nome.encode('utf-8')
        dati.extend(struct.pack('<B', len(b)) + b)
        allinea()
        perno = np.asarray(parti[parte][1])
        dati.extend(struct.pack('<i', nomi.index(parte)))
        dati.extend(struct.pack('<3f', *three(np.asarray(p) - perno)))
        dati.extend(struct.pack('<3f', *three(np.asarray(d))))
    with open(percorso, 'wb') as f:
        f.write(bytes(dati))
    log('salvato %s: %d byte, %d triangoli' % (percorso, len(dati), tot))
    return tot, len(dati)
