/* Lumen · mundo sin cuadrícula — puertas con bisagra.
 * La hoja es una pieza sólida más: cerrada frena, tapa la vista y para conjuros; al girar, todo eso gira con ella.
 * Se abre alejándose de quien la empuja y no atraviesa a nadie. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(typeof module === 'object' && module.exports ? require('./fh-mundo-forma.js') : root.FHMundoForma));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoPuerta = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (F) {
  'use strict';
  const {sin, cos, hypot, atan2, abs, min, max, PI} = Math, THICK = .06, OPEN = PI * .53, HANDLE = 1.02;

  /* hinge: [x,z] de la bisagra; dir: hacia dónde queda la hoja cerrada; y: el umbral; lock: CD para abrirla sin llave (0, sin llave). */
  function create(space, {hinge, dir, y = 0, w = 1.09, h = 2.1, lock = 0, tint = '#7d5432'}) {
    const n = [dir[1], -dir[0]], door = {hinge, dir, n, y, w, h, tint, lock, locked: lock > 0, angle: 0, piece: null, busy: null};
    const along = a => [dir[0] * cos(a) + n[0] * sin(a), dir[1] * cos(a) + n[1] * sin(a)], yawOf = d => atan2(-d[1], d[0]);
    function set(a) { const d = along(a), next = F.box(hinge[0] + d[0] * w / 2, y, hinge[1] + d[1] * w / 2, w, h, THICK, yawOf(d), {mat: 'tabla', tint, hidden: true, door}); if (door.piece) space.drop(door.piece); space.add(next); door.piece = next; door.angle = a; }
    // Gira hasta «a» si no hay nadie en medio. who: quien la mueve, que ya se aparta solo.
    function turn(a, who) {
      const d = along(a); for (const b of space.bodies?.() || []) { if (b === who || b.pos[1] > y + h || b.pos[1] + b.height < y) continue; const x = b.pos[0] - hinge[0], z = b.pos[2] - hinge[1], t = min(w, max(0, x * d[0] + z * d[1])); if (hypot(x - d[0] * t, z - d[1] * t) < .28) return false; }
      set(a); return true;
    }
    const side = p => (p[0] - hinge[0]) * n[0] + (p[2] - hinge[1]) * n[1] >= 0 ? 1 : -1;
    Object.defineProperties(door, {yaw: {get: () => yawOf(along(door.angle))}, open: {get: () => abs(door.angle) > .1}}); Object.assign(door, {turn, side, center: [hinge[0] + dir[0] * w / 2, y, hinge[1] + dir[1] * w / 2],
      // La manija, del lado s de la hoja, tal como está girada ahora.
      handle(s) { const d = along(door.angle), m = [d[1], -d[0]]; return [hinge[0] + d[0] * (w - .11) + m[0] * s * .09, y + HANDLE, hinge[1] + d[1] * (w - .11) + m[1] * s * .09]; }});
    set(0); return door;
  }
  // La hoja para dibujar, medida desde su bisagra: tablas, dos herrajes y manija por ambos lados.
  function leaf({w, h, tint}) {
    const iron = {mat: 'yeso', tint: '#3b3835'}, out = [], n = 5; for (let i = 0; i < n; i++) out.push(F.box(w * (i + .5) / n, 0, 0, w / n, h, THICK - (i % 2 ? .012 : 0), 0, {mat: 'madera', tint}));
    for (const y of [.3, h - .42]) out.push(F.box(w * .44, y, 0, w * .84, .09, THICK + .025, 0, iron)); out.push(F.box(w - .11, HANDLE - .09, 0, .07, .18, THICK + .02, 0, iron), F.box(w - .11, HANDLE - .02, 0, .035, .035, .2, 0, iron)); for (const s of [-1, 1]) out.push(F.box(w - .15, HANDLE - .025, s * .1, .13, .045, .03, 0, iron)); return out;
  }
  return {create, leaf, OPEN, HANDLE};
});
