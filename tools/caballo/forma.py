"""Forma del caballo de Lumen: volúmenes dibujados por secciones y unidos en un campo.
Metros del GLB: y arriba, z hacia la cabeza, x a los lados. Pie en y=0, grupa y cruz a 1.60.
Cada tabla es un corte: se lee como un dibujo de perfil (dónde empieza y dónde acaba) y de frente (medio ancho).
"""
import numpy as np
from scipy.interpolate import PchipInterpolator as Pchip

def table(rows):
    a = np.array(rows, float); a = a[np.argsort(a[:, 0])]
    f = Pchip(a[:, 0], a[:, 1:], axis=0); lo, hi = a[0, 0], a[-1, 0]
    return lambda t: f(np.clip(t, lo, hi)), lo, hi

# z: lomo, vientre, medio ancho, dónde va lo más ancho (0 abajo, 1 arriba), qué tan angosto arriba
TRONCO = [
    (-.985, 1.36, 1.20, .03, .5, 0), (-.95, 1.465, 1.09, .125, .5, .05), (-.88, 1.530, 1.02, .205, .5, .08), (-.75, 1.588, .975, .278, .50, .10),
    (-.60, 1.605, .955, .312, .50, .14), (-.42, 1.570, .935, .306, .47, .14), (-.22, 1.520, .892, .312, .44, .14), (-.02, 1.504, .866, .322, .42, .16),
    (.15, 1.530, .858, .312, .40, .24), (.30, 1.592, .868, .282, .38, .36), (.42, 1.575, .895, .258, .38, .36), (.52, 1.50, .935, .232, .42, .22),
    (.60, 1.40, .99, .188, .46, .10), (.655, 1.29, 1.08, .110, .5, 0), (.675, 1.22, 1.14, .03, .5, 0)]
# y: crin (atrás), garganta (adelante), medio ancho
CUELLO = [(1.05, .12, .60, .15), (1.22, .10, .668, .195), (1.38, .13, .672, .182), (1.52, .22, .690, .152), (1.64, .330, .728, .130), (1.76, .425, .778, .114),
          (1.88, .515, .842, .102), (1.97, .597, .895, .094), (2.035, .680, .900, .078), (2.072, .765, .868, .03)]
# t a lo largo de la cabeza (nuca a belfo): hacia la frente, hacia la quijada, medio ancho
NUCA, DIR = np.array([.805, 2.000]), np.array([.600, -.800])
CABEZA = [(-.035, .02, .05, .03), (.0, .056, .100, .076), (.06, .074, .165, .100), (.13, .082, .208, .112), (.20, .078, .212, .109), (.27, .068, .178, .096),
          (.34, .058, .130, .080), (.42, .051, .100, .068), (.50, .050, .092, .067), (.57, .052, .094, .070), (.62, .046, .084, .064), (.655, .028, .058, .046), (.675, .004, .012, .01)]
# y: atrás, adelante, medio ancho, a qué distancia del centro
MANO = [(1.46, .20, .44, .045, .150), (1.34, .17, .56, .085, .168), (1.20, .165, .595, .108, .176), (1.08, .180, .575, .112, .180), (.98, .212, .505, .100, .178), (.88, .234, .455, .083, .173),
        (.75, .266, .424, .065, .168), (.645, .288, .406, .054, .165), (.565, .286, .420, .060, .163), (.505, .288, .420, .059, .163), (.44, .302, .398, .046, .162), (.34, .311, .390, .041, .162),
        (.26, .301, .394, .045, .162), (.205, .286, .402, .055, .162), (.15, .316, .414, .046, .162), (.105, .332, .448, .057, .162), (.10, .330, .456, .062, .162), (.0, .326, .505, .080, .162), (-.05, .324, .53, .087, .162)]
PIE = [(1.48, -.86, -.52, .05, .150), (1.36, -.955, -.44, .098, .168), (1.22, -.985, -.40, .122, .178), (1.08, -.965, -.40, .122, .180), (.98, -.930, -.425, .108, .177), (.89, -.900, -.475, .092, .172),
       (.80, -.890, -.548, .074, .168), (.72, -.905, -.632, .059, .165), (.655, -.935, -.712, .052, .163), (.60, -.948, -.750, .053, .162), (.53, -.924, -.768, .053, .162), (.45, -.893, -.779, .045, .162),
       (.34, -.876, -.783, .042, .162), (.26, -.880, -.776, .046, .162), (.205, -.892, -.765, .056, .162), (.15, -.862, -.752, .047, .162), (.105, -.846, -.718, .058, .162), (.10, -.848, -.710, .063, .162), (.0, -.852, -.662, .081, .162), (-.05, -.854, -.638, .088, .162)]

def ring(a, b, w, p=2.25):
    """1 en el borde de un corte ovalado un poco cuadrado."""
    return (np.abs(a) ** p + np.abs(b) ** p + 1e-12) ** (1 / p) - 1

def norm(f, h, along):
    """Campo a distancia aproximada. A lo largo del corte (along) el gradiente se limita: en las puntas de la tabla se dispara."""
    g = np.gradient(f, h); side = np.sqrt(sum(g[i] ** 2 for i in range(3) if i != along)); m = np.sqrt(side ** 2 + np.minimum(np.abs(g[along]), 1.5 * side) ** 2)
    return np.clip(f / np.maximum(m, .5), -.2, .6)

def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)

def field(X, Y, Z, h):
    """Campo del caballo: negativo por dentro. Devuelve el total y cada parte."""
    out = {}
    T, lo, hi = table(TRONCO); v = T(Z); top, bot, w, mid, thin = [v[..., i] for i in range(5)]
    c = bot + (top - bot) * mid; up = Y > c; u = np.where(up, (Y - c) / np.maximum(top - c, .01), (Y - c) / np.maximum(c - bot, .01))
    q = ring(X / (w * (1 - thin * np.clip(u, 0, 1) ** 1.5)), u, 2.2); out['tronco'] = np.maximum(norm(q, h, 2), np.maximum(lo - Z, Z - hi))
    T, lo, hi = table(CUELLO); v = T(Y); zb, zf, w = [v[..., i] for i in range(3)]; c = (zb + zf) / 2; u = (Z - c) / ((zf - zb) / 2)
    out['cuello'] = norm(ring(X / (w * (1 + .18 * np.clip(u, -1, 1))), u, 2.1), h, 1); out['cuello'] = np.maximum(out['cuello'], np.maximum(lo - Y, Y - hi))
    dz, dy = Z - NUCA[0], Y - NUCA[1]; t = dz * DIR[0] + dy * DIR[1]; n = dz * -DIR[1] + dy * DIR[0]
    T, lo, hi = table(CABEZA); v = T(t); a, b, w = [v[..., i] for i in range(3)]; u = np.where(n > 0, n / a, n / b)
    # La quijada es más angosta que la frente; el morro se redondea.
    out['cabeza'] = norm(ring(X / (w * (1 - .30 * np.clip(-u, 0, 1) ** 1.6 - .10 * np.clip(u, 0, 1) ** 2)), u, 2.3), h, 1); out['cabeza'] = np.where(np.abs(n) > .35, .6, np.maximum(out['cabeza'], np.maximum(lo - t, t - hi)))
    ax = np.abs(X)
    for name, rows in (('mano', MANO), ('pie', PIE)):
        T, lo, hi = table(rows); v = T(Y); zb, zf, w, xc = [v[..., i] for i in range(4)]
        out[name] = norm(ring((ax - xc) / w, (Z - (zb + zf) / 2) / ((zf - zb) / 2), 2.15), h, 1); out[name] = np.maximum(out[name], np.maximum(lo - Y, Y - hi))
    f = smin(out['tronco'], out['cuello'], .085); f = smin(f, out['cabeza'], .035)
    ball = lambda c, r: (np.sqrt(((ax - c[0]) / r[0]) ** 2 + ((Y - c[1]) / r[1]) ** 2 + ((Z - c[2]) / r[2]) ** 2) - 1) * min(r)
    at = lambda t, n: (NUCA[1] + DIR[1] * t + DIR[0] * n, NUCA[0] + DIR[0] * t - DIR[1] * n)   # y, z desde la cabeza
    # Mejilla, arco del ojo, ollar y barba: lo que hace cara de caballo.
    y, z = at(.165, -.085); f = smin(f, ball((.062, y, z), (.050, .088, .088)), .03)
    y, z = at(.150, .026); f = smin(f, ball((.090, y, z), (.027, .036, .042)), .022)
    y, z = at(.585, .020); f = smin(f, ball((.045, y, z), (.032, .038, .040)), .020)
    y, z = at(.600, -.072); f = smin(f, ball((0, y, z), (.042, .030, .038)), .025)
    f = smin(f, out['mano'], .040); f = smin(f, out['pie'], .042)
    # Pecho partido en dos y ollar hundido.
    f = smin(f, ball((.095, 1.17, .600), (.095, .130, .085)), .05)
    y, z = at(.603, .022); f = -smin(-f, ball((.079, y, z), (.013, .021, .013)), .010)
    f = np.maximum(f, -Y)
    out['total'] = f; return out
