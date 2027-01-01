"""Esculpe los animales de granja y los guarda como un archivo de JavaScript (juego/mundo/fh-mundo-animales-malla.js).
Uso: python3 esculpir.py [vaca toro cerdo gallina]. Necesita numpy, scipy, scikit-image y fast-simplification.
Igual que el caballo: volúmenes unidos en un campo, medio cuerpo con pocos triángulos, espejo, pintura con borde limpio y pesos por hueso.
"""
import sys, math, json, base64, os, numpy as np, fast_simplification
from scipy.interpolate import PchipInterpolator as Pchip, CubicSpline
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes
import formas
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../juego/mundo/fh-mundo-animales-malla.js')
PELO, MANCHA, MANCHA2, HOCICO, PEZUNA, CUERNO, PUNTA, OJO, BRILLO, OREJA, MECHA, UBRE, CRESTA, PICO, PATA, COLA, CALCETA = range(17)
unit = lambda a: np.asarray(a, float) / (np.linalg.norm(a) or 1)
step = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)

class Linea:
    """Un volumen que sigue una línea de perfil con cortes ovalados."""
    def __init__(s, rows, xc=0, p=2.25, n=70):
        a = np.array(rows, float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(a[:, :2], axis=0).T))]; f = Pchip(d, a, axis=0); s.q = f(np.linspace(0, d[-1], n)); s.long = d[-1]; s.xc, s.p = xc, p
    def plano(s, y, z):
        """De cada punto del perfil: a cuánto va por la línea, qué tan separado y cuánto se pasa de las puntas."""
        q = s.q; best = np.full(y.shape, 1e9); T = np.zeros(y.shape); N = np.zeros(y.shape); E = np.zeros(y.shape)
        for i in range(len(q) - 1):
            a, b = q[i, :2], q[i + 1, :2]; l = np.hypot(*(b - a)); u = (b - a) / l; dy, dz = y - a[0], z - a[1]; raw = dy * u[0] + dz * u[1]; t = np.clip(raw, 0, l); e = raw - t; n = dy * u[1] - dz * u[0]; d = np.hypot(e, n); m = d < best
            best = np.where(m, d, best); T = np.where(m, i + t / l, T); N = np.where(m, n, N); E = np.where(m, np.abs(e), E)
        return T, N, E
    def campo(s, ax, y, z, h):
        T, N, E = s.plano(y, z); k = np.clip(T.astype(int), 0, len(s.q) - 2); u = (T - k)[..., None]; v = s.q[k] * (1 - u) + s.q[k + 1] * u; w, up, dn = v[..., 2], v[..., 3], v[..., 4]; r = np.where(N > 0, up, dn); cap = np.minimum(np.minimum(w, r), .12) * .75
        X = np.abs(ax - s.xc)[:, None, None]; f = (np.abs(X / w[None]) ** s.p + np.abs(N / r)[None] ** s.p + np.abs(E / cap)[None] ** s.p + 1e-12) ** (1 / s.p) - 1; g = np.gradient(f, h); return np.clip(f / np.maximum(np.sqrt(sum(q * q for q in g)), 1), -.3, .6), np.clip(f * np.minimum(w, r)[None], -.3, 2)

class Animal:
    def __init__(s, name):
        s.name = name; A = s.A = formas.TODOS[name]; h = s.h = A['h']; s.B = A['huesos']; s.ID = {b[0]: i for i, b in enumerate(s.B)}; s.AT = {b[0]: np.array(b[2], float) for b in s.B}; s.ave = A['mano'] is None
        rows = [r for k in ('tronco', 'cuello', 'cabeza') for r in A[k]]; wide = max(r[2] for r in rows) + 5 * h; top = max(r[0] + r[3] for r in rows) + 8 * h; zs = [r[1] for r in rows]
        s.xs = np.arange(0, wide, h); s.ys = np.arange(-4 * h if not s.ave else .09, top + .08 * (not s.ave), h); s.zs = np.arange(min(zs) - 12 * h, max(zs) + 12 * h, h); Y, Z = np.meshgrid(s.ys, s.zs, indexing='ij'); s.P, s.Q = {}, {}
        for k in ('tronco', 'cuello', 'cabeza'): s.P[k], s.Q[k] = Linea(A[k], p=2.5 if k == 'tronco' and not s.ave else 2.2).campo(s.xs, Y, Z, h)
        for k in ('mano', 'pie'):
            if A[k]: s.P[k], s.Q[k] = Linea(A[k][1], xc=A[k][0], p=2.3).campo(s.xs, Y, Z, h)
        k = A['k']; T = smin(smin(s.P['tronco'], s.P['cuello'], k), s.P['cabeza'], k * .45)
        for c, r in A['bolas']: X = s.xs[:, None, None]; q = np.sqrt(((X - c[0]) / r[0]) ** 2 + ((Y - c[1]) / r[1])[None] ** 2 + ((Z - c[2]) / r[2])[None] ** 2 + 1e-9); T = smin(T, (q - 1) * min(r), k * .7)
        for n in ('mano', 'pie'):
            if n in s.P: T = smin(T, s.P[n], k * .55)
        s.T = np.maximum(T, -Y[None]) if not s.ave else np.maximum(T, .115 - Y[None]); s.G = np.gradient(s.T, h)
    def look(s, F, v): return map_coordinates(F, [np.abs(v[:, 0]) / s.h, (v[:, 1] - s.ys[0]) / s.h, (v[:, 2] - s.zs[0]) / s.h], order=1, mode='nearest')
    def normal(s, v): n = np.stack([s.look(g, v) for g in s.G], 1); n[:, 0] *= np.where(v[:, 0] < 0, -1, 1); return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
    def onto(s, v, off=0):
        v = np.array(v, float)
        for _ in range(6): v -= s.normal(v) * np.clip(s.look(s.T, v), -3 * s.h, 3 * s.h)[:, None]
        return v + s.normal(v) * off
    def side(s, y, z, off=0):
        """La piel vista de lado: desde afuera hacia el centro."""
        x = np.linspace(s.xs[-1] - s.h, 0, 400); f = s.look(s.T, np.c_[x, np.full(400, y), np.full(400, z)]); i = np.argmax(f < 0); return np.array([x[i] + off, y, z])
    def medio(s):
        v, f, _, _ = marching_cubes(s.T, 0, spacing=(s.h,) * 3); v = v + [0, s.ys[0], s.zs[0]]; v, f = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), target_count=s.A['tris'] // 2, agg=3); v = v.astype(float)
        e = np.sort(np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); edge = np.unique(u[c == 1]); mid = np.zeros(len(v), bool); mid[edge] = v[edge, 0] < 4 * s.h; v[mid, 0] = 0; v = s.onto(v); v[mid, 0] = 0
        if not s.ave: v[:, 1] = np.where(v[:, 1] < s.h * .6, 0, v[:, 1])
        q = np.einsum('ij,ij->i', np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), s.normal(v[f].mean(1))); f = np.where((q < 0)[:, None], f[:, ::-1], f); return v, f
def cut(v, f, c, fn, role):
    d = fn(v); d = np.where(np.abs(d) < 1e-4, -1e-4, d); v = list(map(np.array, v)); d = list(d); F, C, new = [], [], {}
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in new: t = d[a] / (d[a] - d[b]); new[k] = len(v); v.append(v[a] + (v[b] - v[a]) * t); d.append(0)
        return new[k]
    for t, r in zip(f, c):
        s = [d[i] < 0 for i in t]
        if all(s) or not any(s): F.append(list(t)); C.append(role(r) if all(s) else r); continue
        k = next(i for i in range(3) if s[i] != s[(i + 1) % 3] and s[i] != s[(i + 2) % 3]); a, b, q = t[k], t[(k + 1) % 3], t[(k + 2) % 3]; m, n = mid(a, b), mid(a, q); i, o = (role(r), r) if s[k] else (r, role(r)); F += [[a, m, n], [m, b, q], [m, q, n]]; C += [i, o, o]
    return np.array(v), np.array(F), C
keep = lambda new, over=(PELO, MANCHA, MANCHA2, CALCETA): lambda r: new if r in over else r
blob = lambda v, c, r, w=.22: np.sqrt((((v - c) / r) ** 2).sum(1)) - 1 + w * (np.sin(v[:, 1] * 9 / r[1] * .5 + v[:, 2] * 7 / r[2] * .4 + v[:, 0] * 5) + .6 * np.sin(v[:, 2] * 15 / r[2] * .3 - v[:, 1] * 11 / r[1] * .3))

class Pieza:
    def __init__(s): s.v, s.n, s.f, s.c, s.w, s.ink = [], [], [], [], [], []
    def add(s, v, f, c, w, n=None, ink=1.):
        v = np.asarray(v, float); f = np.asarray(f, int); o = sum(map(len, s.v))
        if n is None:
            n = np.zeros_like(v); q = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
            for i in range(3): np.add.at(n, f[:, i], q)
            n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        s.v.append(v); s.n.append(np.asarray(n, float)); s.f.append(f + o); s.c += list(c) if hasattr(c, '__len__') else [c] * len(f); s.w.append(w); s.ink += [ink] * len(v)
def tubo(path, size, sides=5, face=(1., 0, 0)):
    p = np.asarray(path, float); d = np.gradient(p, axis=0); V, F = [], []
    for i, (q, t) in enumerate(zip(p, d)):
        t = unit(t); out = np.asarray(face[i] if np.ndim(face) == 2 else face, float); out = unit(out - t * (out @ t)); b = np.cross(t, out); a, g = size[i] if np.ndim(size[i]) else (size[i],) * 2; V += [q + b * g * math.cos(k * 2 * math.pi / sides) + out * a * math.sin(k * 2 * math.pi / sides) for k in range(sides)]
    m = len(p)
    for i in range(m - 1):
        for k in range(sides): a, b = i * sides + k, i * sides + (k + 1) % sides; F += [[a, b, b + sides], [a, b + sides, a + sides]]
    for i, turn in ((0, -1), (m - 1, 1)):
        for k in range(1, sides - 1): F.append([i * sides, i * sides + k, i * sides + k + 1][::turn])
    V = np.array(V); F = np.array(F); c = V.mean(0); vol = ((V[F[:, 0]] - c) * np.cross(V[F[:, 1]] - c, V[F[:, 2]] - c)).sum(); return V, F if vol > 0 else F[:, ::-1]
def curva(pts, n): p = np.asarray(pts, float); return CubicSpline(np.linspace(0, 1, len(p)), p, axis=0)(np.linspace(0, 1, n))
def hoja(grid):
    """Una hoja con dos caras (oreja, pluma): filas de puntos; se cierra por las orillas."""
    G = np.asarray(grid, float); m, n, _ = G.shape; V = np.vstack([G[:, :, :].reshape(-1, 3)] * 2); F = []
    for i in range(m - 1):
        for j in range(n - 1): a, b, c, d = i * n + j, i * n + j + 1, (i + 1) * n + j, (i + 1) * n + j + 1; F += [[a, b, d], [a, d, c]]; o = m * n; F += [[o + d, o + b, o + a], [o + c, o + d, o + a]]
    return V, np.array(F), (m - 1) * (n - 1) * 2
def mirror(v): return np.asarray(v, float) * [-1, 1, 1]

def hacer(name):
    s = Animal(name); A, ID, AT, cara = s.A, s.ID, s.AT, s.A['cara']; M = Pieza(); nb = len(s.B); nuca, hoc = np.array(cara['nuca']), np.array(cara['hocico']); eje = unit(hoc - nuca); largo = np.linalg.norm(hoc - nuca)
    along = lambda v: (v[:, 1] - nuca[0]) * eje[0] + (v[:, 2] - nuca[1]) * eje[1]
    def solo(n, w): W = np.zeros((n, nb)); [W.__setitem__((slice(None), ID[k]), x) for k, x in (w.items() if isinstance(w, dict) else {w: 1}.items())]; return W
    def pesos(v):
        W = np.zeros((len(v), nb)); y, z = v[:, 1], v[:, 2]; t, cu, ca = [s.look(s.Q[k], v) for k in ('tronco', 'cuello', 'cabeza')]; lado = np.where(v[:, 0] < 0, 'L', 'R')
        def over(n, k): nonlocal W; W *= (1 - k)[:, None]; W[:, ID[n]] += k
        W[:, ID['Pelvis']] = 1; N, P, H = AT['Neck'], AT['Poll'], AT['Head']; L = np.linalg.norm(H - N)
        if not s.ave: p, q = AT['Pelvis'][2], AT['Spine'][2]; over('Spine', step(z, q - .45 * (q - p), q + .25 * (q - p)))
        r = .55 * step(-y, -AT['Ribs'][1] - .30 * L, -AT['Ribs'][1] + .15 * L) * (np.abs(z - AT['Ribs'][2]) < 9); over('Ribs', r * np.exp(-((z - AT['Ribs'][2]) / (.55 * L if not s.ave else .06)) ** 2))
        d = unit(P - N); a = (v - N) @ d / np.linalg.norm(P - N); over('Neck', step(a, -.45, .55)); d2 = unit(H - P); a = (v - P) @ d2 / np.linalg.norm(H - P); over('Poll', step(a, -.35, .65) * step((v - N) @ d, 0, L * .2)); b = np.maximum(step(a, .55, 1.15), step(cu - ca, -.01 * L, .10 * L) * step(along(v), .02 * largo, .16 * largo)) * (along(v) > -.5 * largo) * step((v - N) @ d, L * .1, L * .4); over('Head', b)
        n = (v[:, 1] - nuca[0]) * eje[1] - (v[:, 2] - nuca[1]) * eje[0]; j = along(v) / largo; over('Jaw', .9 * step(j, .42, .62) * step(-n, .012 if not s.ave else 9, .030 if not s.ave else 10) * b)
        for part, names in (('mano', ('FUp', 'FLow', 'FHoof')), ('pie', ('Thigh', 'Shin', 'Cannon') + (() if s.ave else ('Hoof',)))):
            if part not in s.P: continue
            zc = (AT.get('FUpL', AT['Pelvis'])[2] + AT['ThighL'][2]) / 2 if not s.ave else 0; leg = s.look(s.Q[part], v); mine = np.maximum(step(t - leg, -.30 * A['k'], .75 * A['k']), (leg < s.h * 2) * (t > s.h * 4)) * (1 - b) * ((z > zc) if part == 'mano' else (z <= zc) if not s.ave else 1) * step(-y, -AT[names[0] + 'L'][1] - .25 * L, -AT[names[0] + 'L'][1] + .05 * L)
            for i, nm in enumerate(names):
                h = AT[nm + 'L'][1]; w = (.30, .20, .09, .06)[i] * L if not s.ave else .018; k = mine if i == 0 else mine * step(-y, -h - w * .5, -h + w * .5)
                for e in 'LR': over(nm + e, k * (lado == e))
        return W
    Z, Y_, Cz = A.get('Z', lambda z: z), A.get('Y', lambda y: y), A.get('C', lambda y, z: (y, z)); CC = lambda P: [(x, *Cz(y, z)) for x, y, z in P]; zz = lambda q, r: (np.array([q[0], Y_(q[1]), Z(q[2])]), np.array([r[0], r[1], (Z(q[2] + r[2]) - Z(q[2] - r[2])) / 2]))
    v, f = s.medio(); c = [PELO] * len(f)
    if not s.ave:
        v, f, c = cut(v, f, c, lambda v: np.where(v[:, 1] < A['pezuna'] * 2, v[:, 1] - A['pezuna'] - .10 * (np.where(v[:, 2] > 0, AT['FHoofL'][2], AT['HoofL'][2]) - v[:, 2]), 1), lambda r: PEZUNA)
        if name != 'cerdo': v, f, c = cut(v, f, c, lambda v: np.where(v[:, 1] < A['pezuna'] * 5, v[:, 1] - A['pezuna'] * 3.4 - .02 * np.sin(v[:, 2] * 60), 1), keep(CALCETA))
        m0 = {'vaca': .76, 'toro': .78, 'cerdo': .955}[name]; v, f, c = cut(v, f, c, lambda v: m0 - along(v) / largo + .25 * np.abs(v[:, 0]) * (name != 'cerdo'), keep(HOCICO))
        if A['tetas']: v, f, c = cut(v, f, c, lambda v: np.maximum(np.sqrt(((v[:, 0]) / .15) ** 2 + ((v[:, 1] - Y_(.59)) / .115) ** 2 + ((v[:, 2] - Z(-.42)) / .165) ** 2) - 1, -9), keep(UBRE))
    n = s.normal(v); n[v[:, 0] == 0, 0] = 0; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6); k = len(v); m = v[:, 0] != 0; back = np.where(m, k + np.cumsum(m) - 1, np.arange(k)); v = np.vstack([v, mirror(v[m])]); f = np.vstack([f, back[f][:, ::-1]]); c = c + c
    a = np.array
    if name == 'vaca':
        for q, r, w in ((a([.28, 1.10, .28]), a([.34, .42, .30]), MANCHA), (a([-.26, 1.20, -.02]), a([.36, .36, .26]), MANCHA), (a([.12, 1.25, -.66]), a([.42, .34, .26]), MANCHA), (a([-.30, .95, -.62]), a([.2, .30, .22]), MANCHA2), (a([.0, 1.20, .78]), a([.5, .40, .20]), MANCHA2)): v, f, c = cut(v, f, c, lambda v: blob(v, *zz(q, r)), keep(w, (PELO,)))
        v, f, c = cut(v, f, c, lambda v: np.where((v[:, 2] > nuca[1] - .02), np.abs(v[:, 0]) - .040 - .016 * np.sin(v[:, 2] * 22), 1), keep(MANCHA, (PELO, MANCHA2)))
    if name == 'cerdo':
        for q, r, w in ((a([.15, .62, -.30]), a([.2, .20, .17]), MANCHA), (a([-.2, .55, .12]), a([.15, .17, .13]), MANCHA), (a([.08, .62, .55]), a([.11, .15, .12]), MANCHA2)): v, f, c = cut(v, f, c, lambda v: blob(v, *zz(q, r), .16), keep(w, (PELO,)))
    if s.ave:
        v, f, c = cut(v, f, c, lambda v: .335 - v[:, 1] + .010 * np.sin(np.arctan2(v[:, 0], v[:, 2] - .11) * 7), keep(MANCHA)); v, f, c = cut(v, f, c, lambda v: np.sqrt((v[:, 0] / .07) ** 2 + ((v[:, 1] - .20) / .075) ** 2 + ((v[:, 2] - .02) / .12) ** 2) - 1, keep(MANCHA2, (PELO,)))
        v, f, c = cut(v, f, c, lambda v: v[:, 1] - .137 + .0, lambda r: PATA)
    n = s.normal(v); n[v[:, 0] == 0, 0] = 0; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6); M.add(v, f, c, pesos(v), n)
    esc = largo / .41
    for k, e in ((1, 'R'), (-1, 'L')):
        put = lambda v: np.asarray(v, float) * [k, 1, 1]; flip = lambda f: f if k > 0 else np.asarray(f)[:, ::-1]
        # ojo: una pieza oscura que apenas sobresale, su brillo y el párpado que sale a parpadear
        oy, oz, r = cara['ojo']; p = s.side(oy, oz); nn = s.normal(p[None])[0]; ax = unit([0, eje[0], eje[1]]); up = unit(np.cross(nn, ax)); up = up if up[1] > 0 else -up; ax = unit(np.cross(up, nn)); ax = ax if ax[2] > 0 else -ax
        def disco(cn, rx, ry, al, sides, c, hueso, ink=0.):
            V = [cn + nn * al] + [cn + ax * rx * math.cos(q) + up * ry * math.sin(q) + nn * al * .15 for q in np.arange(sides) * 2 * math.pi / sides]; F = np.array([[0, i + 1, (i + 1) % sides + 1] for i in range(sides)]); V = np.array(V); q = np.cross(V[F[0, 1]] - V[0], V[F[0, 2]] - V[0]) @ nn; F = F if q > 0 else F[:, ::-1]; M.add(put(V), flip(F), c, solo(len(V), hueso), n=put(np.tile(nn, (len(V), 1))), ink=ink)
        disco(p - nn * r * .10, r * 1.25, r, r * .42, 8, OJO, 'Head', .35); disco(p + nn * r * .36 + up * r * .36 + ax * r * .30, r * .34, r * .34, r * .10, 4, BRILLO, 'Head'); disco(p - nn * r * 1.5, r * 1.55, r * 1.30, r * .80, 6, MANCHA if name in ('vaca', 'gallina') else PELO, 'Lid' + e)
        if s.ave: continue
        o = AT['EarR'] * [1, 1, 1]
        if name == 'cerdo': pts = [(.000, .0, .0), (.022, .050, .030), (.034, .058, .082), (.030, .012, .128)]; wid = [.036, .062, .052, .008]; face = [0, .5, .85]
        else: pts = [(-.015, .0, .0), (.055, .006, -.012), (.115, -.008, -.020), (.172, -.036, -.018)]; wid = [.024, .046, .042, .005]; face = [0, .35, .9]
        P_ = curva(pts, 5) * (esc if name == 'toro' else 1) + o; W_ = np.interp(np.linspace(0, 1, 5), np.linspace(0, 1, 4), wid); d = np.gradient(P_, axis=0); G = []
        for q, t, w in zip(P_, d, W_): t = unit(t); fw = unit(np.array(face, float) - t * (np.array(face, float) @ t)); sd = np.cross(t, fw); G.append([q + sd * w * j - fw * w * (.45 * (1 - j * j)) for j in (-1, 0, 1)])
        V, F, cut_ = hoja(G); g = (V[F[0, 1]] - V[F[0, 0]]); q = np.cross(g, V[F[0, 2]] - V[F[0, 0]]) @ np.array(face); col = [OREJA] * (len(F) // 2) + [PELO if name != 'vaca' else MANCHA] * (len(F) // 2)
        cols = [(OREJA if (i // 2) % 2 == 0 else (MANCHA if name == 'vaca' else PELO)) if q > 0 else (OREJA if (i // 2) % 2 == 1 else (MANCHA if name == 'vaca' else PELO)) for i in range(len(F))]
        half = len(V) // 2; N_ = np.zeros_like(V); Q = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        for i in range(3): np.add.at(N_, F[:, i], Q)
        N_ /= np.maximum(np.linalg.norm(N_, axis=1, keepdims=True), 1e-9); V = V + N_ * .004 * (1 if name != 'cerdo' else .7); M.add(put(V), flip(F), cols, solo(len(V), 'Ear' + e), n=put(N_), ink=.7)
        if name in ('vaca', 'toro'):
            if name == 'vaca': P_ = curva(CC([(.060, 1.400, 1.030), (.135, 1.432, 1.035), (.190, 1.490, 1.065), (.188, 1.560, 1.085)]), 7); R_ = [.026, .025, .023, .020, .016, .011, .003]
            else: P_ = curva(CC([(.085, 1.355, 1.085), (.190, 1.370, 1.100), (.275, 1.405, 1.165), (.272, 1.475, 1.245)]), 7); R_ = [.040, .039, .036, .031, .025, .016, .004]
            V, F = tubo(P_, R_, 6); M.add(put(V), flip(F), [CUERNO if max(t) < 5 * 6 else PUNTA for t in F], solo(len(V), 'Head'), ink=.8)
        # hoyo de la nariz
        if name == 'cerdo': q = np.array([.020, Cz(.418, .78)[0], 0]); z = np.linspace(hoc[1] + .12, hoc[1] - .13, 300); g = s.look(s.T, np.c_[np.full(300, q[0]), np.full(300, q[1]), z]); p = np.array([q[0], q[1], z[np.argmax(g < 0)]]); rr = .0105
        else: p = s.onto(np.array([[.046, hoc[0] + .016, hoc[1] + .030]]))[0]; rr = .014 * (1.2 if name == 'toro' else 1)
        nn = s.normal(p[None])[0]; up = unit(np.array([0, 1, 0]) - nn * nn[1]); ax = np.cross(up, nn); disco(p - nn * .001, rr * .8, rr * 1.25, .003, 6, OJO, 'Head')
    if A['tetas']:
        for y_, y, z in [(t[0], t[1], t[2]) for t in A['tetas']]:
            for k in (1, -1): V, F = tubo([(k * y_, y + .035, z), (k * y_ * 1.05, y - .012, z), (k * y_ * 1.05, y - .032, z)], [.018, .016, .009], 5); M.add(V, F, UBRE, solo(len(V), 'Pelvis'), ink=.5)
    if A['cola']:
        T_ = [AT[f'Tail{i}'] for i in range(4)]; fin = T_[3] + (T_[3] - T_[2]) * .9; P_ = curva([T_[0] + [0, .0, .04], *T_, fin] if name != 'cerdo' else [(x, Y_(y), Z(z)) for x, y, z in [(0, .630, -.535), (0, .672, -.572), (.022, .700, -.606), (.0, .672, -.632), (-.020, .645, -.615), (.004, .640, -.590)]], 12); g = A['cola']['grueso']; R_ = [g * (1.5 - .08 * i) for i in range(4)] + [g * (1.05 - .06 * i) for i in range(8)]
        V, F = tubo(P_, R_, 5); W = np.zeros((len(V), nb)); js = np.linspace(0, 3.6, 12)
        for i in range(12): q = min(3, int(js[i])); u = js[i] - q; W[i * 5:i * 5 + 5, ID[f'Tail{q}']] = 1 - u if q < 3 else 1; W[i * 5:i * 5 + 5, ID[f'Tail{min(3, q + 1)}']] += u if q < 3 else 0
        W[:5] = solo(5, 'Pelvis'); M.add(V, F, MANCHA if name == 'vaca' else PELO, W, ink=.7)
        g = A['cola']['mecha']
        if g: q = T_[3]; V, F = tubo([q + [0, .09, .0], q + [0, .0, -.01], q + [0, -.10, -.012], q + [0, -.19, .0], q + [0, -.25, .012]], [g * .4, g * .78, g, g * .7, g * .08], 6); M.add(V, F, MECHA, solo(len(V), 'Tail3'), ink=.9)
    if s.ave:
        # cresta, barbas, pico, alas, cola de abanico y dedos
        def placa(pts, grueso, c, hueso, ink=.7):
            p = np.asarray(pts, float); n_ = len(p); V = np.vstack([p + [grueso, 0, 0], p - [grueso, 0, 0], [p.mean(0) + [grueso * 2, 0, 0]], [p.mean(0) - [grueso * 2, 0, 0]]]); F = []
            for i in range(n_): j = (i + 1) % n_; F += [[i, j, 2 * n_], [n_ + j, n_ + i, 2 * n_ + 1], [i, n_ + i, n_ + j], [i, n_ + j, j]]
            F = np.array(F); cc = V.mean(0); vol = ((V[F[:, 0]] - cc) * np.cross(V[F[:, 1]] - cc, V[F[:, 2]] - cc)).sum(); M.add(V, F if vol > 0 else F[:, ::-1], c, solo(len(V), hueso), ink=ink)
        placa([(0, .436, .158), (0, .454, .154), (0, .447, .146), (0, .467, .139), (0, .453, .131), (0, .468, .120), (0, .449, .114), (0, .455, .100), (0, .434, .106), (0, .436, .130)], .0035, CRESTA, 'Head')
        for k in (1, -1): V, F = tubo([(k * .008, .407, .153), (k * .011, .393, .152), (k * .010, .379, .149)], [.006, .010, .003], 5); M.add(V, F, CRESTA, solo(len(V), 'Jaw'), ink=.5)
        V, F = tubo([(0, .4165, .160), (0, .416, .174), (0, .410, .187)], [(.008, .009), (.0055, .0065), (.001, .001)], 6, (0, 1., 0)); M.add(V, F, PICO, solo(len(V), 'Head'), ink=.5); V, F = tubo([(0, .4085, .160), (0, .4075, .172), (0, .406, .180)], [(.004, .007), (.003, .0045), (.001, .001)], 5, (0, 1., 0)); M.add(V, F, PICO, solo(len(V), 'Jaw'), ink=.3)
        for k, e in ((1, 'R'), (-1, 'L')):
            rows = []
            for z, top, bot, x in ((.072, .272, .240, .066), (.045, .298, .205, .080), (.005, .304, .196, .088), (-.045, .297, .205, .087), (-.095, .285, .225, .074), (-.140, .272, .246, .050)): rows.append([(x - .014 * (1 - (2 * u - 1) ** 2 * 0) * (u > .9) - .016 * (u < .1), bot + (top - bot) * u, z - .018 * (1 - u)) for u in (1, .66, .33, 0)])
            G = np.array(rows); G[:, 1:3, 0] += .007; V, F, _ = hoja(G); V[len(V) // 2:, 0] -= .008; q = np.cross(V[F[0, 1]] - V[F[0, 0]], V[F[0, 2]] - V[F[0, 0]])[0]; F = F if q > 0 else F[:, ::-1]; n2 = len(V) // 2; rim = [(i, 0) for i in range(6)] + [(5, j) for j in range(1, 4)] + [(i, 3) for i in range(4, -1, -1)] + [(0, j) for j in range(2, 0, -1)]; R = [i * 4 + j for i, j in rim]; E_ = []
            for i in range(len(R)): a_, b_ = R[i], R[(i + 1) % len(R)]; E_ += [[a_, b_ + n2, b_], [a_, a_ + n2, b_ + n2]]
            E_ = np.array(E_); ce = V.mean(0); vol = np.cross(V[E_[:, 1]] - V[E_[:, 0]], V[E_[:, 2]] - V[E_[:, 0]]); out = (vol * (V[E_].mean(1) - ce)).sum(1); E_ = np.where((out < 0)[:, None], E_[:, ::-1], E_)
            W = np.zeros((len(V), nb)); u = step(-V[:, 2], .0, .055); W[:, ID['Wing' + e]] = 1 - u; W[:, ID['Tip' + e]] = u; FF = np.vstack([F, E_]); M.add(V * [k, 1, 1], FF if k > 0 else FF[:, ::-1], [COLA if V[t, 2].mean() < -.055 or V[t, 1].mean() < .222 else PELO for t in FF], W, ink=.8)
            # pata: caña, tres dedos adelante y uno atrás
            x = .045; V, F = tubo([(k * x, .140, -.016), (k * x, .112, -.021), (k * x, .060, -.010), (k * x, .016, .004)], [.0085, .0085, .0065, .008], 5); W = np.zeros((len(V), nb)); W[:5, ID['Shin' + e]] = .8; W[:5, ID['Cannon' + e]] = .2; W[5:, ID['Cannon' + e]] = 1; W[15:] = solo(5, 'Hoof' + e); M.add(V, F, PATA, W, ink=.6)
            for an, l, b in ((0, .060, 1), (.55, .050, 1), (-.55, .050, 1), (math.pi - .2, .030, 0)): d = np.array([math.sin(an) * 1, 0, math.cos(an)]); o = np.array([k * x, .010, .006]); V, F = tubo([o, o + d * l * .55 + [0, .001, 0], o + d * l + [0, -.007, 0]], [.0065, .0055, .002], 4, (0, 1., 0)); W = np.zeros((len(V), nb)); W[:4, ID['Hoof' + e]] = 1; W[4:, ID[('Toes' if b else 'Hoof') + e]] = 1; M.add(V, F, PATA, W, ink=.5)
        for i, an in enumerate((-.62, -.38, -.14, .14, .38, .62)):
            o = np.array([an * .035, .288 - abs(an) * .020, -.132]); d = unit([an * .55, 1.0 - abs(an) * .55, -.80]); l = .125 - abs(an) * .035; sd = unit(np.cross(d, [1, 0, 0])); w = .024; r = unit(np.cross(d, sd)); G = [[o + d * l * t + sd * w * q * j for j in (-1, 1)] for t, q in ((0, .55), (.5, 1), (.85, .95), (1, .45))]; V, F, _ = hoja(G); h2 = len(V) // 2; V[:h2] += r * .0025; V[h2:] -= r * .0025; q = np.cross(V[F[0, 1]] - V[F[0, 0]], V[F[0, 2]] - V[F[0, 0]]) @ r; F = F if q > 0 else F[:, ::-1]; nn = np.vstack([np.tile(r, (h2, 1)), np.tile(-r, (h2, 1))]); M.add(V, F, COLA, solo(len(V), 'Tail0'), n=nn, ink=.9)
    return s, M

def guardar(s, M):
    """Un vértice por color: los bordes de pintura quedan limpios. Posiciones en enteros de 16 bits."""
    v, n, f, c, w, ink = np.vstack(M.v), np.vstack(M.n), np.vstack(M.f), np.array(M.c), np.vstack(M.w), np.array(M.ink); key = {}; V, idx = [], []
    for t, r in zip(f, c):
        for i in t:
            k = (i, r)
            if k not in key: key[k] = len(V); V.append(k)
            idx.append(key[k])
    at = np.array([k[0] for k in V]); col = np.array([k[1] for k in V], np.uint8); amp = np.abs(v).max() * 1.0001; w = w[at]; o = np.argsort(-w, 1)[:, :3]; q = np.take_along_axis(w, o, 1); q /= q.sum(1, keepdims=True); q = np.round(q * 255).astype(int); q[:, 0] += 255 - q.sum(1); b64 = lambda a: base64.b64encode(a.tobytes()).decode()
    return dict(n=len(V), t=len(f), amp=round(float(amp), 5), p=b64(np.round(v[at] / amp * 32767).astype('<i2')), o=b64(np.round(n[at] * 127).astype(np.int8)), c=b64(col), k=b64(np.round(ink[at] * 255).astype(np.uint8)), b=b64(o.astype(np.uint8)), w=b64(q.astype(np.uint8)), i=b64(np.array(idx, '<u2')), huesos=[[b[0], s.ID[b[1]] if b[1] else -1, *[round(float(x), 4) for x in b[2]]] for b in s.B])

if __name__ == '__main__':
    old = {}
    if os.path.exists(OUT): t = open(OUT).read(); old = json.loads(t[t.index('/*D*/') + 5:t.rindex('/*D*/')])
    for name in sys.argv[1:] or formas.TODOS: s, M = hacer(name); old[name] = guardar(s, M); print(name, 'vértices', old[name]['n'], 'triángulos', old[name]['t'])
    open(OUT, 'w').write("/* Generado por tools/animales/esculpir.py: no se edita a mano. Cuerpo, pintura y huesos de los animales de granja. */\n(function (root) { 'use strict'; const api = /*D*/" + json.dumps(old, separators=(',', ':')) + "/*D*/;\n  if (typeof module === 'object' && module.exports) module.exports = api; root.FHMundoAnimalesMalla = api; })(typeof globalThis !== 'undefined' ? globalThis : this);\n"); print(os.path.getsize(OUT) // 1024, 'KB')
