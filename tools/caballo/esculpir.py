import sys, numpy as np, pickle
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import forma
from skimage.measure import marching_cubes
h = .0105
xs, ys, zs = np.arange(-3*h, .42, h), np.arange(-4*h, 2.2, h), np.arange(-1.10, 1.36, h)
X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij')
F = forma.field(X, Y, Z, h)
v, f, n, _ = marching_cubes(F['total'], 0, spacing=(h,)*3); v += [xs[0], ys[0], zs[0]]
print(len(v), len(f), v.min(0), v.max(0))
pickle.dump({'v': v, 'f': f[:, ::-1], 'F': F, 'xs': xs, 'ys': ys, 'zs': zs, 'h': h}, open('/tmp/caballo.pkl', 'wb'))
