"""Caballo de Lumen: malla, pintura, huesos y animaciones en un GLB.
python3 tools/caballo/esculpir.py [salida.glb]   (pide numpy, scipy, scikit-image y bpy)
"""
import sys, math, json, struct, numpy as np
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import forma
from forma import NUCA, DIR
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
OUT = sys.argv[1] if len(sys.argv) > 1 else __file__.rsplit('/tools/', 1)[0] + '/forest-horror/biblioteca/modelos_glb/caballo.glb'
h = .0105
xs, ys, zs = np.arange(-3 * h, .42, h), np.arange(-4 * h, 2.2, h), np.arange(-1.10, 1.36, h)
P = forma.field(*np.meshgrid(xs, ys, zs, indexing='ij'), h); T = P['total']; G = np.gradient(T, h)
def look(A, v): return map_coordinates(A, [(np.abs(v[:, 0]) - xs[0]) / h, (v[:, 1] - ys[0]) / h, (v[:, 2] - zs[0]) / h], order=1, mode='nearest')
def normal(v):
    n = np.stack([look(g, v) for g in G], 1); n[:, 0] *= np.where(v[:, 0] < 0, -1, 1); return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
def onto(v, off=0):
    """Pega puntos a la piel y los separa lo que se pida."""
    v = np.array(v, float)
    for _ in range(6): v -= normal(v) * np.clip(look(T, v), -.05, .05)[:, None]
    return v + normal(v) * off
unit = lambda a: np.asarray(a, float) / (np.linalg.norm(a) or 1)

# ---------- pintura: cada zona es un número; el juego le pone color
PELO, HOCICO, CRIN, MECHA, CASCO, OJO, BRILLO, OREJA, MEDIA, IRIS, CUERO, CUERO2, HIERRO, MANTA, RIBETE = range(15)
COLOR = ['b9673a', '6d4234', '35231f', '56382c', 'd9bd98', '1c1210', 'fff3df', '7d4636', '8a4a2e', '6e3b1f', '5d3a24', '7d5231', '8f8c86', '8e2f2c', 'e0b75e']
rgb = lambda c: [((int(c[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 if int(c[i:i + 2], 16) > 10 else int(c[i:i + 2], 16) / 255 / 12.92 for i in (0, 2, 4)]

# ---------- cuerpo: medio volumen, menos triángulos, espejo exacto
def body(target):
    import bpy, bmesh
    v, f, _, _ = marching_cubes(T, 0, spacing=(h,) * 3); v = v + [xs[0], ys[0], zs[0]]
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('c'); me.from_pydata(v.tolist(), [], f.tolist()); ob = bpy.data.objects.new('c', me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), dist=1e-5, plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True); bm.to_mesh(me); bm.free()
    # La cara y los pies llevan más detalle que la panza.
    g = ob.vertex_groups.new(name='d')
    for q in me.vertices:
        y, z = q.co[1], q.co[2]; t = (z - NUCA[0]) * DIR[0] + (y - NUCA[1]) * DIR[1]; w = .85 if t > .02 and y > 1.4 and z > .72 else 0 if y < .09 else .3 if y < .75 else .35 if z > .1 and y > 1.5 else .0
        if w: g.add([q.index], w, 'REPLACE')
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = target / 2 / len(me.polygons); m.use_collapse_triangulate = True; m.vertex_group = 'd'; m.invert_vertex_group = True; m.vertex_group_factor = .8
    bpy.ops.object.modifier_apply(modifier='d'); me = ob.data
    v = np.array([q.co[:] for q in me.vertices]); f = np.array([p.vertices[:] for p in me.polygons]); v[np.abs(v[:, 0]) < .003, 0] = 0
    mid = v[:, 0] == 0; v = onto(v); v[mid, 0] = 0; v[:, 1] = np.where(v[:, 1] < .004, 0, v[:, 1])
    f = f[[len(set(t)) == 3 and not mid[t].all() for t in f]]
    return v, f

def cut(v, f, c, fn, role):
    """Parte los triángulos por la orilla fn=0 para que la pintura quede con borde limpio; dentro (fn<0) va role."""
    d = fn(v); d = np.where(np.abs(d) < 1e-4, -1e-4, d); v = list(map(np.array, v)); d = list(d); F, C, new = [], [], {}
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in new:
            t = d[a] / (d[a] - d[b]); new[k] = len(v); v.append(v[a] + (v[b] - v[a]) * t); d.append(0)
        return new[k]
    for t, r in zip(f, c):
        s = [d[i] < 0 for i in t]
        if all(s) or not any(s): F.append(list(t)); C.append(role(r) if all(s) else r); continue
        k = next(i for i in range(3) if s[i] != s[(i + 1) % 3] and s[i] != s[(i + 2) % 3]); a, b, q = t[k], t[(k + 1) % 3], t[(k + 2) % 3]; m, n = mid(a, b), mid(a, q); i, o = (role(r), r) if s[k] else (r, role(r))
        F += [[a, m, n], [m, b, q], [m, q, n]]; C += [i, o, o]
    return np.array(v), np.array(F), C
head = lambda v: ((v[:, 2] - NUCA[0]) * DIR[0] + (v[:, 1] - NUCA[1]) * DIR[1], (v[:, 2] - NUCA[0]) * -DIR[1] + (v[:, 1] - NUCA[1]) * DIR[0])

def painted(target):
    v, f = body(target); c = [PELO] * len(f)
    def muzzle(v): t, n = head(v); return np.where((v[:, 1] > 1.35) & (v[:, 2] > .85), .505 - t + .5 * np.abs(v[:, 0]) - .25 * n, 1)
    def hoof(v): z = v[:, 2]; return np.where(v[:, 1] < .3, v[:, 1] - .098 - .10 * (np.where(z > 0, .41, -.76) - z), 1)
    def sock(v): a = np.arctan2(v[:, 2] - np.where(v[:, 2] > 0, .35, -.83), np.abs(v[:, 0]) - .163); return np.where(v[:, 1] < .7, v[:, 1] - .40 - .035 * np.abs(((a / np.pi * 3.5) % 1) * 2 - 1), 1)
    keep = lambda new: lambda r: new if r == PELO or r == MEDIA else r
    v, f, c = cut(v, f, c, sock, keep(MEDIA)); v, f, c = cut(v, f, c, hoof, lambda r: CASCO); v, f, c = cut(v, f, c, muzzle, keep(HOCICO))
    n = normal(v); n[v[:, 0] == 0, 0] = 0; n[v[:, 1] < .014, 1] = 0; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6); k = len(v); m = v[:, 0] != 0; back = np.where(m, k + np.cumsum(m) - 1, np.arange(k))
    V = np.vstack([v, v[m] * [-1, 1, 1]]); N = np.vstack([n, n[m] * [-1, 1, 1]]); return V, N, np.vstack([f, back[f][:, ::-1]]), c + c

# ---------- piezas sueltas
class Piece:
    def __init__(s): s.v, s.n, s.f, s.c, s.w, s.kind = [], [], [], [], [], []
    def add(s, v, f, c, weight=None, n=None, kind='piel'):
        v = np.asarray(v, float); f = np.asarray(f, int); o = sum(len(x) for x in s.v)
        if n is None:
            n = np.zeros_like(v); q = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
            for i in range(3): np.add.at(n, f[:, i], q)
            n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        s.v.append(v); s.n.append(np.asarray(n, float)); s.f.append(f + o); s.c += list(c) if hasattr(c, '__len__') else [c] * len(f); s.w += [weight] * len(v) if not isinstance(weight, list) else weight; s.kind += [kind] * len(f)
    def join(s): return np.vstack(s.v), np.vstack(s.n), np.vstack(s.f), np.array(s.c), s.w, np.array(s.kind)

def tube(path, size, sides=5, face=None, tip=True):
    """Tubo por una línea; size da (ancho, grueso) en cada punto y face hacia dónde mira lo ancho. Las dos puntas se cierran."""
    p = np.asarray(path, float); d = np.gradient(p, axis=0); V, F = [], []
    for i, (q, t) in enumerate(zip(p, d)):
        t = unit(t); out = unit((face[i] if face is not None else np.array([1., 0, 0])) - 0); out = unit(out - t * (out @ t)); s = np.cross(t, out); a, b = size[i]
        V += [q + s * a * math.cos(k * 2 * math.pi / sides) + out * b * math.sin(k * 2 * math.pi / sides) for k in range(sides)]
    m = len(p)
    for i in range(m - 1):
        for k in range(sides): a, b = i * sides + k, i * sides + (k + 1) % sides; F += [[a, b, b + sides], [a, b + sides, a + sides]]
    for i, turn in ((0, -1), (m - 1, 1)):
        for k in range(1, sides - 1): F.append([i * sides, i * sides + k, i * sides + k + 1][::turn])
    V = np.array(V); F = np.array(F); vol = (V[F[:, 0]] * np.cross(V[F[:, 1]], V[F[:, 2]])).sum(); return V, F if vol > 0 else F[:, ::-1]
def curve(pts, n):
    p = np.asarray(pts, float); from_ = np.linspace(0, 1, len(p)); from scipy.interpolate import CubicSpline
    return CubicSpline(from_, p, axis=0)(np.linspace(0, 1, n))

# ---------- huesos: los mismos nombres y el mismo orden de siempre. Todos sin giro en reposo.
B = [('Root', None, (0, 0, 0)), ('Pelvis', 'Root', (0, 1.36, -.62)), ('Spine', 'Pelvis', (0, 1.33, -.12)), ('Neck', 'Spine', (0, 1.36, .36)), ('Poll', 'Neck', (0, 1.70, .54)), ('Head', 'Poll', (0, 1.94, .79)),
     ('Ear.L', 'Head', (-.055, 2.03, .79)), ('Ear.R', 'Head', (.055, 2.03, .79))]
for s, k in (('L', -1), ('R', 1)): B += [('Shoulder.' + s, 'Spine', (k * .17, 1.284, .40)), ('Forearm.' + s, 'Shoulder.' + s, (k * .172, .93, .325)), ('Carpus.' + s, 'Forearm.' + s, (k * .162, .53, .352)), ('ForeHoof.' + s, 'Carpus.' + s, (k * .162, .205, .348))]
B += [('Tail0', 'Pelvis', (0, 1.50, -.86)), ('Tail1', 'Tail0', (0, 1.44, -1.00)), ('Tail2', 'Tail1', (0, 1.22, -1.06)), ('Tail3', 'Tail2', (0, .97, -1.06)), ('Tail4', 'Tail3', (0, .74, -1.08))]
for s, k in (('L', -1), ('R', 1)): B += [('Thigh.' + s, 'Pelvis', (k * .17, 1.30, -.66)), ('Shin.' + s, 'Thigh.' + s, (k * .17, .955, -.525)), ('Hock.' + s, 'Shin.' + s, (k * .163, .60, -.845)), ('HindHoof.' + s, 'Hock.' + s, (k * .162, .205, -.828))]
B += [('Lid.L', 'Head', (-.10, 1.90, .90)), ('Lid.R', 'Head', (.10, 1.90, .90))]; B += [('Ribs', 'Spine', (0, 1.22, -.08))]; LID = .045   # párpados: el juego los saca para parpadear
ID = {b[0]: i for i, b in enumerate(B)}; AT = {b[0]: np.array(b[2], float) for b in B}
# Donde se agarran las cosas: riendas, tiros del arado o de la carreta, y lomera.
POINTS = [('BocadoL', 'Head'), ('BocadoR', 'Head'), ('TiroL', 'Spine', (-.300, 1.20, .47)), ('TiroR', 'Spine', (.300, 1.20, .47)), ('LomoL', 'Spine', (-.325, 1.30, -.02)), ('LomoR', 'Spine', (.325, 1.30, -.02))]

step = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def weigh(v):
    """Cuánto manda cada hueso en cada punto."""
    v = np.asarray(v, float); y, z, W = v[:, 1], v[:, 2], np.zeros((len(v), len(B))); t, cu, ca = [look(P[k], v) for k in ('tronco', 'cuello', 'cabeza')]; side = np.where(v[:, 0] < 0, 'L', 'R')
    a = step(z, -.52, -.06); W[:, ID['Pelvis']] = 1 - a; W[:, ID['Spine']] = a
    s = (z - .36) * .611 + (y - 1.36) * .792
    def over(name, k): nonlocal W; W *= (1 - k)[:, None]; W[:, ID[name]] += k
    over('Neck', step(s, -.13, .22) * step(y, 1.20, 1.50) * step(z, .02, .30)); over('Poll', step(s, .24, .52) * step(y, 1.4, 1.6)); over('Head', np.maximum(step(s, .62, .78), step(cu - ca, -.015, .05) * step(z, .72, .84)) * step(y, 1.3, 1.45))
    # Las costillas son una hoja aparte: se inflan al respirar sin mover cuello ni patas.
    k = .85 * step(z, -.50, -.25) * (1 - step(z, .05, .30)) * (1 - step(y, 1.42, 1.54)); W[:, ID['Ribs']] = W[:, ID['Spine']] * k; W[:, ID['Spine']] *= 1 - k
    for part, top, names in (('mano', (1.27, 1.00), ('Shoulder', 'Forearm', 'Carpus', 'ForeHoof')), ('pie', (1.38, 1.04), ('Thigh', 'Shin', 'Hock', 'HindHoof'))):
        mine = step(t - look(P[part], v), -.05, .06) * (z > -.15 if part == 'mano' else z <= -.15) * (y < 1.45); k = mine * step(-y, -top[0], -top[1])
        for i, n in enumerate(names):
            j = AT[n + '.L'][1]; w = (.09, .09, .05, .032)[i]; q = k if i == 0 else mine * step(-y, -j - w, -j + w)
            for e in 'LR': over(n + '.' + e, q * (side == e))
    return W
def weigh_tail(v):
    v = np.asarray(v, float); W = np.zeros((len(v), len(B))); js = [1.50, 1.40, 1.20, .95, .72]
    for i, y in enumerate(v[:, 1]):
        k = np.interp(-y, [-j for j in js], range(5)); a = int(k); u = k - a; W[i, ID['Tail%d' % a]] = 1 - u
        if u: W[i, ID['Tail%d' % (a + 1)]] = u
        r = float(np.clip((v[i, 2] + .93) / .06, 0, 1)); W[i] *= 1 - r; W[i, ID['Pelvis']] += r
    return W
def only(name, n): W = np.zeros((n, len(B))); W[:, ID[name]] = 1; return W

# ---------- armar
def face_point(t, n, x): return np.array([x, NUCA[1] + DIR[1] * t + DIR[0] * n, NUCA[0] + DIR[0] * t - DIR[1] * n])
def ray(o, d, off=0):
    """Del centro hacia afuera hasta salir de la piel."""
    o, d = np.array(o, float), unit(d); r = np.linspace(0, .62, 240); f = look(T, o + d * r[:, None]); out = np.where(f > 0)[0]; i = out[0] if len(out) else 100; a = r[max(i - 1, 0)] + (r[1] * abs(f[i - 1]) / (abs(f[i - 1]) + abs(f[i]) + 1e-9)); return o + d * (a + off)
def side(p, k, off=0):
    """De afuera hacia adentro: la primera piel que se ve de costado."""
    r = np.linspace(.40, 0, 200); f = look(T, np.array([[k * x, p[1], p[2]] for x in r])); q = np.where(f < 0)[0]; x = r[q[0]] if len(q) else 0; return np.array([k * (x + off), p[1], p[2]])
def sheet(grid, off, color, border=None, back=-.004):
    """Tela o correa sobre la piel: grid[i][j] = (centro, dirección). La orilla baja a la piel para que tenga grueso."""
    m, n = len(grid), len(grid[0]); top = [[ray(o, d, off) for o, d in r] for r in grid]; low = [[ray(o, d, back) for o, d in r] for r in grid]; V, F, C = [p for r in top for p in r], [], []
    for i in range(m - 1):
        for j in range(n - 1): a = i * n + j; edge = border is not None and (i in (0, m - 2) or j in (0, n - 2)); F += [[a, a + 1, a + n + 1], [a, a + n + 1, a + n]]; C += [border if edge else color] * 2
    ring = [(0, j) for j in range(n)] + [(i, n - 1) for i in range(1, m)] + [(m - 1, j) for j in range(n - 2, -1, -1)] + [(i, 0) for i in range(m - 2, 0, -1)]; k = len(V); V += [low[i][j] for i, j in ring]
    for q in range(len(ring)): a, b = ring[q], ring[(q + 1) % len(ring)]; A, D = a[0] * n + a[1], b[0] * n + b[1]; F += [[A, k + q, k + (q + 1) % len(ring)], [A, k + (q + 1) % len(ring), D]]; C += [border if border is not None else color] * 2
    V, F = np.array(V), np.array(F); o, d = grid[m // 2][n // 2]; f = F[(m // 2 - (m > 2)) * (n - 1) * 2 + (n // 2 - (n > 2)) * 2] if m > 1 else F[0]
    return V, F if np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]) @ np.asarray(d, float) > 0 else F[:, ::-1], C

def build():
    M = Piece(); V, N, F, C = painted(3300); W = weigh(V)
    nb = [set() for _ in V]
    for t in F:
        for i in range(3): nb[t[i]].update((t[(i + 1) % 3], t[(i + 2) % 3]))
    for _ in range(3): W2 = np.array([W[list(q)].mean(0) for q in nb]); k = (.5 * (V[:, 1] > .26))[:, None]; W = W * (1 - k) + W2 * k
    M.add(V, F, C, list(W), N)
    # Orejas
    for e, k in (('L', -1), ('R', 1)):
        p = curve([(k * .050, 1.985, .795), (k * .062, 2.06, .800), (k * .074, 2.12, .815), (k * .070, 2.178, .842)], 5); f = [unit((k * .45, .1, 1))] * 5; v, t = tube(p, [(.032, .024), (.045, .025), (.042, .020), (.025, .013), (.003, .003)], 6, f); M.add(v, t, PELO, list(only('Ear.' + e, len(v))))
        s = unit(np.cross((0, 1, 0), f[0])); o = np.array(f[0]) * .0225; q = [p[1] + o * 1.10 - s * .024, p[1] + o * 1.10 + s * .024, p[2] + o * .92 + s * .023, p[3] + o * .62 + s * .010, p[4] + o * .20, p[3] + o * .62 - s * .010, p[2] + o * .92 - s * .023]
        q = np.array(q); t = np.array([[0, 1, 2], [0, 2, 6], [6, 2, 3], [6, 3, 5], [5, 3, 4]]); t = t if np.cross(q[1] - q[0], q[2] - q[0]) @ f[0] > 0 else t[:, ::-1]; M.add(q, t, OREJA, list(only('Ear.' + e, len(q))), np.tile(f[0], (len(q), 1)), 'pinta')
    # Ojos, ollares y boca: pintura pegada a la piel, sin contorno propio
    def patch(k, t0, n0, a, b, turn, off, color, n=12, lid=0, bone='Head'):
        r = [(math.cos(i * 2 * math.pi / n), math.sin(i * 2 * math.pi / n)) for i in range(n)]; q = [(0, 0)] + [(u * a, w * b * (1 - lid * (w > 0) * abs(u))) for u, w in r]; c, s = math.cos(turn), math.sin(turn)
        v = np.array([ray(face_point(t0 + u * c - w * s, n0 + u * s + w * c, 0), (k, 0, 0), off) for u, w in q]); f = np.array([[0, 1 + i, 1 + (i + 1) % n] for i in range(n)]); f = f if np.cross(v[f[0][1]] - v[0], v[f[0][2]] - v[0])[0] * k > 0 else f[:, ::-1]; M.add(v, f, color, list(only(bone, len(v))), normal(v), 'pinta')
    for k in (-1, 1):
        e, m = .150, .028; patch(k, e, m, .041, .029, .30, .0025, OJO, 14, .15); patch(k, e + .001, m - .0035, .0285, .0205, .30, .0045, IRIS, 12); patch(k, e, m - .001, .0165, .0165, .30, .0060, OJO, 10); patch(k, e - .009, m + .009, .0095, .0080, 0, .0075, BRILLO, 8); patch(k, e + .012, m - .010, .0045, .0040, 0, .0075, BRILLO, 6)
        b = 'Lid.' + 'LR'[k > 0]; patch(k, e, m, .0405, .0285, .30, .0100, PELO, 14, .15, b); patch(k, e + .004, m - .016, .036, .0045, .30, .0112, OJO, 10, 0, b)
        patch(k, .602, .020, .021, .0125, .5, .002, OJO, 9)
        q = [ray(face_point(t, n + s, 0), (k, 0, 0), .002) for t, n in ((.520, -.040), (.560, -.041), (.600, -.036), (.638, -.026)) for s in (-.0032, .0032)]; q = np.array(q); f = np.array([x for i in (0, 2, 4) for x in ([i, i + 1, i + 3], [i, i + 3, i + 2])]); f = f if np.cross(q[1] - q[0], q[3] - q[0])[0] * k > 0 else f[:, ::-1]; M.add(q, f, OJO, list(only('Head', len(q))), normal(q), 'pinta')
    # Trazos de músculo, como dibujados a pluma: paleta, codo, babilla, nalga y quijada
    def stroke(k, pts, w, color):
        p = curve([(0, *q) for q in pts], 9); d = np.gradient(p, axis=0); q, m = [], len(p)
        for i in range(m): s_ = unit(np.cross((1, 0, 0), d[i])) * w * math.sin(math.pi * (.06 + .88 * i / (m - 1))); q += [side(p[i] - s_, k, .004), side(p[i] + s_, k, .004)]
        q = np.array(q); f = np.array([x for i in range(0, 2 * m - 2, 2) if min(abs(q[i:i + 4, 0])) > .05 for x in ([i, i + 1, i + 3], [i, i + 3, i + 2])]); f = f if np.cross(q[f[-1][1]] - q[f[-1][0]], q[f[-1][2]] - q[f[-1][0]])[0] * k > 0 else f[:, ::-1]; M.add(q, f, color, list(weigh(q)), normal(q), 'pinta')
    for k in (-1, 1):
        for pts, w in ((((1.50, .27), (1.36, .17), (1.20, .135), (1.04, .175)), .0065), (((1.36, .47), (1.24, .53), (1.12, .50)), .0050), (((1.30, -.36), (1.16, -.365), (1.03, -.42), (.93, -.47)), .0065), (((1.34, -.86), (1.16, -.84), (1.00, -.80)), .0050), (((.90, .36), (.80, .375), (.70, .37)), .0035), (((.84, -.70), (.74, -.79), (.66, -.85)), .0040)): stroke(k, pts, w, MEDIA)
        stroke(k, [tuple(face_point(t, n, 0)[1:]) for t, n in ((.075, -.10), (.13, -.155), (.20, -.158), (.265, -.115))], .0045, MEDIA)
    # Crin: picos que caen a un lado, como en la de Sok, más copete
    T0, _, _ = forma.table(forma.CUELLO); crest = lambda y: np.array([0, y, float(T0(np.array([y]))[0][0])]); ridge = np.array([crest(y) + [0, .004, -.006] for y in np.linspace(1.60, 2.05, 9)] + [(0, 2.078, .835)])
    v, t = tube(ridge, [(.012, .012)] + [(.036, .038)] * 8 + [(.014, .012)], 6, [unit((0, .75, -.66))] * 10); M.add(v, t, CRIN, list(weigh(v)))
    rng = np.random.RandomState(4)
    def lock(root, k, L, w, color, back=.02, lift=.030):
        q = [root + [k * .006, .012, 0]]
        for i, u in enumerate((.22, .5, .78, 1)): y = root[1] - L * u; z = root[2] + .035 * (1 - u) - back * u + .045 * math.sin(u * 2.2); q.append(ray((0, y, min(z, .84) + .03), (k, 0, 0), (lift * .7, lift, lift * .9, lift * .8)[i]))
        q = np.array(q); f = [unit((k * .5, .8, -.2))] + [normal(np.array([p]))[0] * [1, .2, .4] for p in q[1:]]; v, t = tube(q, [(w * .75, .017), (w, .021), (w * .86, .018), (w * .5, .012), (.003, .003)], 5, f); M.add(v, t, color, list(weigh(v)))
    for i, y in enumerate(np.linspace(1.63, 2.045, 11)): lock(crest(y), 1, .175 + .075 * math.sin(i * .55 + .3) + .035 * (i % 2), .060, MECHA if i % 3 == 1 else CRIN, .035 + .02 * (i % 2))
    for i, y in enumerate(np.linspace(1.66, 2.03, 8)): lock(crest(y), -1, .085 + .02 * (i % 2), .052, CRIN if i % 3 else MECHA, .015, .020)
    for x0, x1, L, c in ((-.018, -.040, .120, CRIN), (.022, .046, .135, CRIN), (.002, .006, .190, MECHA)):
        q = [np.array([x0, 2.088, .800])] + [face_point(L * u, .0, x0 + (x1 - x0) * u) for u in (.25, .55, 1)]; q = np.array([q[0]] + [ray(p, unit(np.array([0, .6, .8]) * 1.), o) for p, o in zip(q[1:], (.020, .020, .012))]); v, t = tube(q, [(.020, .014), (.032, .018), (.025, .015), (.003, .003)], 5, [unit((0, .7, .7))] * 4); M.add(v, t, c, list(only('Head', len(v))))
    # Cola
    for x, end, w, c, b in ((0, .56, .058, CRIN, 0), (.040, .70, .046, MECHA, .012), (-.042, .66, .046, CRIN, .010), (.026, .62, .044, CRIN, -.034), (-.024, .76, .042, MECHA, -.040), (.008, .82, .044, CRIN, .040)):
        q = curve([(x * .15, 1.525, -.915), (x * .55, 1.485 + b * .2, -1.005 + b * .3), (x, 1.31, -1.068 + b), (x * 1.5, (1.31 + end) / 2 + .04, -1.066 + b * 1.4), (x * 1.3, end, -1.13 + b)], 7); v, t = tube(q, [(w * .5, w * .46), (w * .9, w * .8), (w * 1.2, w), (w * 1.35, w * 1.1), (w * 1.2, w * .95), (w * .7, w * .55), (.003, .003)], 5, [np.array([0, .1, -1.])] * 7); M.add(v, t, c, list(weigh_tail(v)))
    tack(M); return M.join()

def tack(M):
    mid = lambda z, y=1.24: np.array([0, y, z]); turn = lambda a: np.array([math.sin(a), math.cos(a), 0]); R = math.radians
    def put(kind, s, w=None): v, f, c = s; M.add(v, f, c, list(w(v) if w else weigh(v)), None, kind)
    spine = lambda v: only('Spine', len(v)); hd = lambda v: only('Head', len(v))
    # Silla: manta, faldones, asiento y cincha
    put('silla', sheet([[(mid(z), turn(R(a))) for a in np.linspace(-98, 98, 15)] for z in (-.44, -.40, -.28, -.14, .0, .12, .16)], .016, MANTA, RIBETE))
    for k in (-1, 1): put('silla', sheet([[(mid(z + s), turn(R(k * a))) for a, s in zip((24, 40, 58, 76, 90, 101), (0, .01, .02, .03, .03, .03))] for z in (-.21, -.14, -.05, .03, .06)], .030, CUERO))
    rows = [(-.375, 1.665, .060, .03), (-.350, 1.708, .135, .05), (-.290, 1.655, .165, .07), (-.200, 1.603, .172, .075), (-.100, 1.590, .160, .075), (.000, 1.606, .135, .07), (.075, 1.660, .098, .06), (.110, 1.690, .055, .04), (.135, 1.650, .030, .03)]; V, F, n = [], [], 10
    for z, y, w, d in rows:
        u = np.linspace(-1, 1, 6); V += [(w * x, y - d * abs(x) ** 2.2, z) for x in u] + [(w * x * .92, min(y - d * abs(x) ** 2.2 - .02, float(ray(mid(z), turn(math.atan2(w * x, .32)))[1]) + .008), z) for x in u[1:-1][::-1]]
    for i in range(len(rows) - 1):
        for k in range(n): a, b = i * n + k, i * n + (k + 1) % n; F += [[a, b, b + n], [a, b + n, a + n]]
    F += [[0, k, k + 1] for k in range(1, n - 1)] + [[(len(rows) - 1) * n, (len(rows) - 1) * n + k + 1, (len(rows) - 1) * n + k] for k in range(1, n - 1)]; V, F = np.array(V), np.array(F); s = (V[F[:, 0]] * np.cross(V[F[:, 1]], V[F[:, 2]])).sum(); M.add(V, F if s > 0 else F[:, ::-1], [CUERO2 if (f // n == 1).any() or (f // n >= 7).any() else CUERO for f in F], list(spine(V)), None, 'silla')
    put('silla', sheet([[(mid(z), turn(R(a))) for a in np.linspace(96, 264, 13)] for z in (-.02, .045)], .012, CUERO2))
    # Cabezada: muserola, frontalera, nuca y carrilleras
    ax = lambda t, a: (face_point(t, -.02, 0), np.array([math.sin(a), math.cos(a) * DIR[0], -math.cos(a) * DIR[1]])); loop = lambda t, a0, a1, n, lean=0: [[ax(t + s + lean * (1 - math.cos(R(a))) / 2, R(a)) for a in np.linspace(a0, a1, n)] for s in (-.014, .014)]
    put('brida', sheet(loop(.395, -180, 180, 13), .014, CUERO), hd); put('brida', sheet(loop(.070, -88, 88, 9), .007, CUERO2), hd)
    for k in (-1, 1):
        put('brida', sheet([[(face_point(t, n + s, 0), (k, 0, 0)) for t, n in ((.020, .010), (.090, -.028), (.20, -.052), (.30, -.045), (.40, -.030), (.500, -.030))] for s in (-.0095, .0095)], .008, CUERO), hd)
        c = ray(face_point(.505, -.031, 0), (k, 0, 0), .010); r = [c + face_point(math.cos(a) * .020, math.sin(a) * .020, 0) - face_point(0, 0, 0) for a in np.linspace(0, 2 * math.pi, 9)]; v, f = tube(r, [(.0055, .0055)] * 9, 4, [np.array([k, 0, 0.])] * 9); M.add(v, f, HIERRO, list(hd(v)), None, 'brida'); AT['Bocado' + 'LR'[k > 0]] = c + [k * .006, 0, 0]
    # Arnés de tiro: collera, costillas de hierro, lomera y tirantes hasta la argolla
    c0, up = np.array([0, 1.33, .43]), unit((0, .86, -.50)); fr = lambda a: np.array([math.sin(a), up[1] * math.cos(a), up[2] * math.cos(a)]); ring = [ray(c0, fr(a), .016) for a in np.linspace(0, 2 * math.pi, 19)]; v, f = tube(ring, [(.046, .036)] * 19, 6, [fr(a) for a in np.linspace(0, 2 * math.pi, 19)]); M.add(v, f, CUERO, list(spine(v) * .75 + weigh(v) * .25), None, 'arnes')
    for k in (-1, 1):
        aa = np.radians((-4, 18, 45, 75, 105, 135)) * k; p = [ray(c0, fr(a), .058 if i else .10) for i, a in enumerate(aa)]; v, f = tube(p, [(.013, .010), (.017, .012), (.018, .012), (.018, .012), (.017, .012), (.012, .010)], 4, [fr(a) for a in aa]); M.add(v, f, HIERRO, list(spine(v)), None, 'arnes')
        g = AT['Tiro' + 'LR'[k > 0]] = ray(c0, fr(R(92) * k), .075); p = [g, ray((0, 1.16, .20), (k, 0, 0), .030), ray((0, 1.10, -.02), (k, 0, 0), .026), ray((0, 1.05, -.30), (k, 0, 0), .035)]; v, f = tube(p, [(.018, .008)] * 4, 4, [np.array([k, 0, 0.])] * 4); M.add(v, f, CUERO2, list(weigh(v)), None, 'arnes'); AT['Lomo' + 'LR'[k > 0]] = ray((0, 1.30, -.02), (k, 0, 0), .03)
    put('arnes', sheet([[(mid(z), turn(R(a))) for a in np.linspace(-180, 180, 23)] for z in (-.055, .015)], .013, CUERO, None)); put('arnes', sheet([[(mid(z), turn(R(a))) for a in np.linspace(-38, 38, 7)] for z in (-.085, -.02, .045)], .034, CUERO2, RIBETE))

# ---------- animaciones. Las patas usan la misma cuenta que el juego (fh-mundo-transporte.js), que después las ajusta al piso.
# metros por ciclo, apoyo, alto del casco, cuándo pisa cada pata y cuánto sigue de largo la pata antes de regresar
AIRES = {'Walk': (1.58, .61, .07, (.25, .75, 0, .50), .12), 'Trot': (2.15, .43, .115, (0, .50, .50, 0), .22), 'Gallop': (3.70, .26, .21, (.36, .51, 0, .14), .46)}
LEGS = [('Shoulder.L', 'Forearm.L', 'Carpus.L', 'ForeHoof.L'), ('Shoulder.R', 'Forearm.R', 'Carpus.R', 'ForeHoof.R'), ('Thigh.L', 'Shin.L', 'Hock.L', 'HindHoof.L'), ('Thigh.R', 'Shin.R', 'Hock.R', 'HindHoof.R')]
rot = lambda a, v: np.array([v[0] * math.cos(a) - v[1] * math.sin(a), v[0] * math.sin(a) + v[1] * math.cos(a)])   # (y, z) girando sobre x
def solve(seg, front, target):
    """Tres tramos: se doblan juntos hasta dar la distancia y luego todo apunta al pie."""
    k = (-.75, .95) if front else (1., -.15)
    def end(p): a, b = k[0] * p, k[1] * p; return seg[0] + rot(a, seg[1]) + rot(b, seg[2]), a, b
    d = np.linalg.norm(target); lo, hi = (0, 1.7) if front else (-.42, 1.15)
    for _ in range(18): m = (lo + hi) / 2; lo, hi = (m, hi) if np.linalg.norm(end(m)[0]) > d else (lo, m)
    e, a, b = end((lo + hi) / 2); t = math.atan2(target[1], target[0]) - math.atan2(e[1], e[0]); return t, t + a, t + b
def foot(name, i, p):
    m, st, H, starts, far = AIRES[name]; u = (p - starts[i]) % 1; half = m * st / 2
    if u < st: return half - m * u, 0, 0
    t = (u - st) / (1 - st); s = t * t * (3 - 2 * t); g = m * (1 - st) * far * ((1.3 if t > .5 else .8) if i < 2 else 1); b = t * (1 - t) * (1 - 2 * t)      # sale hacia atrás, se recoge, se estira y regresa a pisar
    return -half + 2 * half * s - g * b, H * math.sin(math.pi * t ** (1.12 if i < 2 else .80)) ** 2 * (1 if i < 2 else .8), (.95 + .5 * far) * math.sin(math.pi * min(1, t * 1.12)) ** 2 * (1 - .7 * t)
STAND = (.045, -.035, -.05, .04)
edge = lambda p, a=.12: min(1, p / a, (1 - p) / a) ** 2 * (3 - 2 * min(1, p / a, (1 - p) / a))
def still(name, i, p):
    """Pies de las animaciones sin avanzar: (adelante, arriba, doblez del casco)."""
    z, y, a = STAND[i], 0, 0
    if name == 'Eat': z = (.17, -.11, -.05, .04)[i]
    if name in ('RestL', 'RestR') and i == (2 if name == 'RestL' else 3): z, y, a = .085, .034, .58          # descansa una pata, de punta
    if name == 'Paw' and i == 0:                                                                            # escarba tres veces
        c = min(.9999, max(0, (p - .14) / .72)) * 3; k = c % 1; e = edge(p, .16); u = k / .42
        if 0 < c < 2.9998: z, y, a = (-.08 + .34 * (u * u * (3 - 2 * u)), .17 * math.sin(math.pi * u), .95 * math.sin(math.pi * u)) if k < .42 else (.26 - .34 * (k - .42) / .58, .008, .16)
        z, y, a = STAND[0] + (z - STAND[0]) * e, y * e, a * e
    if name == 'Stomp' and i == 2:                                                                          # patada a la mosca y pisotón
        g = lambda a_, b_: float(step(p, a_, b_)); k = g(.14, .34) * (1 - g(.50, .60)); z, y, a = z + .17 * k, .23 * k + .05 * g(.60, .68) * (1 - g(.70, .76)), .80 * k
    return z, y, a
Q = lambda x=0, y=0, z=0: (lambda a, b, c: np.array([a[0] * b[1], b[0] * a[1], 0, a[1] * b[1]]) if not c else quat(x, y, z))((math.sin(x / 2), math.cos(x / 2)), (math.sin(y / 2), math.cos(y / 2)), z)
def quat(x, y, z):
    q = np.array([0, 0, 0, 1.])
    for ax, a in ((1, y), (0, x), (2, z)): r = np.zeros(4); r[ax] = math.sin(a / 2); r[3] = math.cos(a / 2); a1, a2 = q[:3], r[:3]; q = np.append(q[3] * a2 + r[3] * a1 + np.cross(a1, a2), q[3] * r[3] - a1 @ a2)
    return q
W2 = 2 * math.pi
def pose(name, p):
    """Lo que hace cada hueso en el momento p del ciclo: ({hueso: (x, y, z)}, bajada de la cadera)."""
    s, c = (lambda n, a=0: math.sin(W2 * (n * p - a))), (lambda n, a=0: math.cos(W2 * (n * p - a)))
    tail = lambda base, x, y, n=1: {'Tail%d' % i: ((base[i] + x * s(n, .10 * i)), 0, y * s(n / 2 if n > 1 else 1, .12 * i)) for i in range(5)}
    f = lambda a, b: math.exp(-((((p - a + .5) % 1) - .5) / b) ** 2)
    swish = lambda a, b, k=.26: {'Tail%d' % i: (0, 0, (k - .03 * i) * (f(a + .02 * i, .05) - .9 * f(b + .02 * i, .06))) for i in range(5)}
    if name == 'Walk': o, y = {'Pelvis': (.010 * s(2), .030 * s(1), .030 * c(1)), 'Spine': (-.010 * s(2), -.045 * s(1), -.02 * c(1)), 'Neck': (.050 * c(2, .1) + .05, .02 * s(1), 0), 'Poll': (.02 * c(2, .15), 0, 0), 'Head': (-.045 * c(2, .1) - .03, 0, 0), 'Ear.L': (.05 * s(1), 0, 0), 'Ear.R': (.05 * s(1, .3), 0, 0), **tail((.10, .04, 0, 0, 0), .03, .07)}, -.030 + .010 * c(2, .06)
    elif name == 'Trot': o, y = {'Pelvis': (.012 * s(2), .02 * s(1), .02 * s(1)), 'Spine': (-.012 * s(2), -.03 * s(1), 0), 'Neck': (-.035 + .02 * c(2, .3), 0, 0), 'Poll': (.05, 0, 0), 'Head': (.03 - .025 * c(2, .3), 0, 0), 'Ear.L': (-.05, 0, 0), 'Ear.R': (-.05, 0, 0), **tail((.34, .10, .05, .04, .03), .05, .05, 2)}, -.045 - .024 * c(2, .44)
    elif name == 'Gallop':
        # mece: sube el pecho cuando pisan las de atrás y baja cuando pisan las de adelante; dobla: se recoge en el aire y se estira a medio tranco.
        r = .105 * c(1, .60) + .012 * c(2, .1); x = .085 * c(1, .96) + .012 * c(2, .45); o, y = {'Pelvis': (r + x, .018 * s(1), .022 * s(1)), 'Spine': (-1.55 * x, -.022 * s(1, .06), -.02 * s(1, .05)), 'Neck': (.24 - .55 * r + .075 * c(1, .52) + .02 * c(2, .2), 0, 0), 'Poll': (.03 + .045 * c(1, .66), 0, 0), 'Head': (-.20 - .08 * c(1, .62), 0, 0), 'Ear.L': (-.45 + .06 * c(1, .7), 0, 0), 'Ear.R': (-.45 + .06 * c(1, .76), 0, 0), **tail((.66, .20, .10, .04, 0), .15, .06)}, -.030 + .082 * c(1, .90) + .55 * r
    elif name == 'Idle':
        o, y = {'Pelvis': (0, 0, .012 * s(1)), 'Spine': (.004 * s(3), 0, -.008 * s(1)), 'Neck': (.035 * s(1) + .02 * s(3), .10 * (f(.62, .09) - f(.25, .06)), 0), 'Poll': (.01 * s(3, .1), .10 * (f(.63, .09) - f(.26, .06)), 0), 'Head': (.03 * s(1, .2) + .10 * f(.80, .025) - .06 * f(.85, .03), .06 * f(.62, .09), 0), **{'Tail%d' % i: (.05 * f(.5, .2), 0, (.30 - .03 * i) * (f(.42 + .02 * i, .035) - .9 * f(.52 + .02 * i, .04)) + .03 * s(2, .1 * i)) for i in range(5)}}, .0
    elif name == 'Eat':  # baja el cuello, arranca y mastica
        g = .02 * s(8); tug = f(.2, .03) + f(.55, .03) + f(.85, .03); o, y = {'Pelvis': (.085, 0, 0), 'Spine': (.06, 0, 0), 'Neck': (1.50 - .05 * tug, .06 * s(1), 0), 'Poll': (.42, .05 * s(1, .1), 0), 'Head': (-1.36 + g - .06 * tug, .03 * s(2), 0), 'Ear.L': (-.35 * f(.35, .03), .2, 0), 'Ear.R': (-.35 * f(.70, .03), -.2, 0), **{'Tail%d' % i: (0, 0, (.32 - .03 * i) * (f(.30 + .02 * i, .04) - .9 * f(.42 + .02 * i, .05)) + .03 * s(1, .1 * i)) for i in range(5)}}, -.03
    elif name in ('RestL', 'RestR'):  # dormita: cadera ladeada, cuello bajo, orejas flojas
        k = -1 if name == 'RestL' else 1; o, y = {'Pelvis': (0, .02 * k, -.055 * k + .006 * s(1)), 'Spine': (.006 * s(3), 0, .04 * k), 'Neck': (.30 + .03 * s(1) + .012 * s(3), .03 * s(1, .2), 0), 'Poll': (.13 + .02 * s(1, .1), 0, 0), 'Head': (-.10 + .03 * s(1, .2) - .10 * f(.72, .03), 0, 0), 'Ear.L': (-.18, .25, .38), 'Ear.R': (-.18, -.25, -.38), **swish(.22, .46)}, -.018
    elif name == 'Shake':  # se sacude desde la nuca
        e = edge(p, .3); w = lambda a: e * math.sin(W2 * (6 * p - a)); o, y = {'Spine': (0, 0, .025 * w(.3)), 'Neck': (.20 * e, .04 * w(.1), .10 * w(.2)), 'Poll': (.08 * e, .05 * w(.1), .20 * w(.1)), 'Head': (-.10 * e, .06 * w(.05), .34 * w(0)), 'Ear.L': (-.2 * e, 0, .5 * w(.12)), 'Ear.R': (-.2 * e, 0, .5 * w(.12)), **swish(.3, .6)}, -.012 * e
    elif name == 'Snort':  # toma aire, resopla
        o, y = {'Spine': (-.012 * f(.25, .12) + .014 * f(.5, .1), 0, 0), 'Neck': (-.10 * f(.27, .12) + .14 * f(.52, .11), 0, 0), 'Poll': (.05 * f(.5, .1), 0, 0), 'Head': (-.08 * f(.27, .1) + .20 * f(.45, .05) - .06 * f(.54, .03) + .14 * f(.63, .04), 0, 0), 'Ear.L': (-.3 * f(.5, .12), 0, 0), 'Ear.R': (-.3 * f(.5, .12), 0, 0), **swish(.5, .7)}, 0
    elif name == 'Paw':
        e = edge(p, .16); c_ = math.sin(W2 * (3 * (p - .14) / .72)) * (.14 < p < .86); o, y = {'Pelvis': (0, 0, -.012 * e), 'Spine': (.02 * e, .03 * e, .035 * e), 'Neck': (.20 * e + .05 * c_, .10 * e, 0), 'Poll': (.10 * e, 0, 0), 'Head': (-.05 * e - .05 * c_, 0, 0), 'Ear.L': (.12 * e, 0, 0), 'Ear.R': (.12 * e, 0, 0), **swish(.3, .5)}, -.012 * e
    elif name == 'Stomp':
        k = f(.38, .16); o, y = {'Pelvis': (0, 0, .040 * k), 'Spine': (0, 0, -.02 * k), 'Neck': (.06 * k, -.16 * k, 0), 'Poll': (0, -.14 * k, 0), 'Head': (.05 * k + .05 * f(.62, .04), -.08 * k, 0), 'Ear.L': (-.45 * k, 0, 0), 'Ear.R': (-.3 * k, 0, 0), **{'Tail%d' % i: (.06 * k, 0, (.46 - .04 * i) * (f(.30 + .025 * i, .07) - .95 * f(.48 + .025 * i, .08))) for i in range(5)}}, -.008 * k - .012 * f(.62, .04)
    elif name == 'Flank':  # voltea a morderse el costado
        e = edge(p, .30); n = e * s(7) * (.35 < p < .68); o, y = {'Spine': (0, -.09 * e, .02 * e), 'Neck': (.12 * e, -.62 * e, .10 * e), 'Poll': (.16 * e, -.62 * e, .06 * e), 'Head': (.22 * e + .05 * n, -.46 * e, -.10 * e), 'Ear.L': (-.35 * e, 0, 0), 'Ear.R': (-.15 * e, 0, 0), **swish(.45, .62)}, -.01 * e
    elif name == 'Look':  # algo le llamó la atención
        e = edge(p, .14); o, y = {'Spine': (-.012 * e, 0, 0), 'Neck': (-.17 * e, .12 * e * s(1, .1), 0), 'Poll': (-.05 * e, .14 * e * s(1, .14), 0), 'Head': (.13 * e, .08 * e * s(1, .16), 0), 'Ear.L': (.16 * e, .12 * e, 0), 'Ear.R': (.16 * e, -.12 * e, 0), **swish(.7, .84)}, .006 * e
    elif name == 'Toss':  # cabeceo, sobre todo montado
        o, y = {'Neck': (-.12 * f(.22, .09) + .10 * f(.40, .09) - .08 * f(.58, .09), .03 * s(1), 0), 'Poll': (.04 * s(3) * edge(p), 0, 0), 'Head': (-.24 * f(.24, .08) + .24 * f(.42, .08) - .16 * f(.60, .08), 0, .05 * s(2) * edge(p)), 'Ear.L': (-.25 * f(.4, .2), 0, 0), 'Ear.R': (-.25 * f(.4, .2), 0, 0), **swish(.5, .7)}, 0
    return o, y
def clip(name, secs, n):
    ch, hip = {b[0]: [] for b in B if b[0] != 'Root' and b[0][:3] not in ('Lid', 'Rib')}, []
    for i in range(n + 1):
        p = i / n; o, dy = pose(name, p); o.setdefault('Pelvis', (0, 0, 0)); o.setdefault('Spine', (0, 0, 0)); hip.append(AT['Pelvis'] + [0, dy, 0]); th = {'Pelvis': o['Pelvis'][0]}; th['Spine'] = th['Pelvis'] + o['Spine'][0]; org = lambda b, par, at, a: at + rot(a, (AT[b] - AT[par])[1:])
        spine = org('Spine', 'Pelvis', hip[-1][1:], th['Pelvis'])
        for l, names in enumerate(LEGS):
            root = 'Spine' if l < 2 else 'Pelvis'; at = org(names[0], root, spine if l < 2 else hip[-1][1:], th[root]); z, lift, pitch = foot(name, l, p) if name in AIRES else still(name, l, p); seg = [(AT[names[j + 1]] - AT[names[j]])[1:] for j in range(3)]
            a = solve(seg, l < 2, AT[names[3]][1:] + [lift, z] - at); prev = th[root]
            for b, x in zip(names, (*a, pitch)): o[b] = (x - prev, 0, 0); prev = x
        for b in ch: ch[b].append(quat(*o.get(b, (0, 0, 0))))
    t = np.linspace(0, secs, n + 1); return name, t, {k: np.array(v) for k, v in ch.items()}, np.array(hip)
CLIPS = [('Idle', 9, 72), ('Walk', 1, 24), ('Trot', .7, 24), ('Gallop', .65, 32), ('Eat', 8, 80), ('RestL', 10, 50), ('RestR', 10, 50), ('Shake', 1.7, 44), ('Snort', 1.8, 30), ('Paw', 3.4, 60), ('Stomp', 2.0, 40), ('Flank', 4.0, 56), ('Look', 3.6, 36), ('Toss', 1.9, 34)]

def write(path):
    v, n, f, c, w, kind = build(); w = np.array(w); buf, views, acc = bytearray(), [], []
    def put(a, comp, typ, norm=False, box=False, target=None):
        while len(buf) % 4: buf.append(0)
        views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes, **({'target': target} if target else {})}); buf.extend(a.tobytes()); e = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': typ}
        if norm: e['normalized'] = True
        if box: e['min'], e['max'] = np.atleast_1d(a.min(0)).tolist(), np.atleast_1d(a.max(0)).tolist()
        acc.append(e); return len(acc) - 1
    # Sombra pintada muy suave: panza y entrepierna más oscuras, lomo más claro.
    pal = np.array([rgb(x) for x in COLOR]); meshes, nodes = [], [{'name': b[0], 'translation': (AT[b[0]] - (AT[b[1]] if b[1] else 0) - ([math.copysign(LID, b[2][0]), 0, 0] if b[0][:3] == 'Lid' else 0)).round(5).tolist()} for b in B]
    for i, b in enumerate(B): kids = [ID[x[0]] for x in B if x[1] == b[0]]; nodes[i].update({'children': kids} if kids else {})
    for q in POINTS: nodes.append({'name': q[0], 'translation': (AT[q[0]] - AT[q[1]]).round(5).tolist()}); nodes[ID[q[1]]].setdefault('children', []).append(len(nodes) - 1)
    skin = []
    for name, kinds in (('Caballo_Mesh', ('piel', 'pinta')), ('Silla', ('silla',)), ('Brida', ('brida',)), ('Arnes', ('arnes',))):
        sel = np.where(np.isin(kind, kinds))[0]; key, V, F = {}, [], []
        for t in sel:
            r = []
            for i in f[t]:
                k = (i, c[t], kind[t] == 'pinta')
                if k not in key: key[k] = len(V); V.append(k)
                r.append(key[k])
            F.append(r)
        i = np.array([k[0] for k in V]); r = np.array([k[1] for k in V]); flat = np.array([k[2] for k in V]); body = np.isin(r, (PELO, MEDIA)); shade = np.where(body, 1 + .10 * np.clip(n[i, 1], -1, 1) - .10 * np.clip((1.0 - np.abs(v[i, 1] - .9) / .35), 0, 1) * (np.abs(v[i, 0]) < .12), 1); col = np.clip(pal[r] * shade[:, None], 0, 1)
        o = np.argsort(-w[i], 1)[:, :4]; ww = np.take_along_axis(w[i], o, 1); ww = np.where(ww < .02, 0, ww); ww /= ww.sum(1, keepdims=True); q8 = np.round(ww * 255).astype(int); q8[:, 0] += 255 - q8.sum(1)
        at = {'POSITION': put(v[i].astype('<f4'), 5126, 'VEC3', box=True, target=34962), 'NORMAL': put(n[i].astype('<f4'), 5126, 'VEC3', target=34962), 'COLOR_0': put(col.astype('<f4'), 5126, 'VEC3', target=34962), '_INK': put(np.where(flat, 0, 1).astype('<f4'), 5126, 'SCALAR', target=34962), 'JOINTS_0': put(np.where(q8 > 0, o, 0).astype('u1'), 5121, 'VEC4', target=34962), 'WEIGHTS_0': put(q8.astype('u1'), 5121, 'VEC4', True, target=34962)}
        meshes.append({'name': name, 'primitives': [{'attributes': at, 'indices': put(np.array(F).ravel().astype('<u2'), 5123, 'SCALAR', target=34963), 'material': 0}]}); nodes.append({'name': name, 'mesh': len(meshes) - 1, 'skin': 0}); skin.append(len(nodes) - 1); print(name, len(V), 'vértices', len(F), 'triángulos')
    ibm = np.tile(np.eye(4, dtype='<f4').ravel(), (len(B), 1)); ibm[:, 12:15] = [-AT[b[0]] for b in B]; anims = []
    for name, secs, m in CLIPS:
        name, t, ch, hip = clip(name, secs, m); ti = put(t.astype('<f4'), 5126, 'SCALAR', box=True); S, C = [], []
        for b, q in list(ch.items()) + [('hip', hip)]:
            if b != 'hip' and np.abs(q - [0, 0, 0, 1]).max() < 1e-5: continue
            S.append({'input': ti, 'interpolation': 'LINEAR', 'output': put(q.astype('<f4'), 5126, 'VEC3' if b == 'hip' else 'VEC4')}); C.append({'sampler': len(S) - 1, 'target': {'node': ID['Pelvis' if b == 'hip' else b], 'path': 'translation' if b == 'hip' else 'rotation'}})
        anims.append({'name': name, 'samplers': S, 'channels': C})
    nodes.append({'name': 'Caballo', 'children': skin + [0]}); j = {'asset': {'version': '2.0', 'generator': 'tools/caballo/esculpir.py'}, 'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes, 'meshes': meshes, 'materials': [{'name': 'Caballo', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .9}}], 'skins': [{'name': 'Caballo', 'joints': list(range(len(B))), 'inverseBindMatrices': put(ibm, 5126, 'MAT4')}], 'animations': anims}
    j.update({'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}); s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4); buf.extend(b'\0' * (-len(buf) % 4))
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(s) + len(buf)) + struct.pack('<II', len(s), 0x4E4F534A) + s + struct.pack('<II', len(buf), 0x004E4942) + buf); print(path, round((28 + len(s) + len(buf)) / 1024), 'KB')
if __name__ == '__main__': write(OUT)
