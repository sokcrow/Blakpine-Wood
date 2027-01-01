/* Lumen · mundo sin cuadrícula — puertas con bisagra.
 * La hoja es una pieza sólida más: cerrada frena, tapa la vista y para conjuros; al girar, todo eso gira con ella.
 * Gira hacia los dos lados o hacia uno solo; no atraviesa a nadie. Suelta con fuerza sigue sola, y lo rápido que llega decide cuánto se oye. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(typeof module === 'object' && module.exports ? require('./fh-mundo-forma.js') : root.FHMundoForma));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoPuerta = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (F) {
  'use strict';
  const {sin, cos, hypot, atan2, abs, min, max, PI} = Math, THICK = .06, OPEN = PI / 2, HANDLE = 1.02, FLING = 4.2;
  // A cuántos metros se oye una puerta que llega a su tope a tantos radianes por segundo: de un susurro a un portazo de 20 m.
  const din = v => v < 1.25 ? 1.5 : min(20, 1.5 + (v - 1.25) * 3.8);

  /* hinge: [x,z] de la bisagra; dir: hacia dónde queda la hoja cerrada; y: el umbral; lock: CD para abrirla sin llave (0, sin llave);
   * only: hacia qué lado gira (1 o −1, el signo de su ángulo); 0, hacia los dos. */
  function create(space, {hinge, dir, y = 0, w = 1.09, h = 2.1, only = 0, lock = 0, inner = false, tint = '#7d5432'}) {
    const n = [dir[1], -dir[0]], door = {hinge, dir, n, y, w, h, tint, only, lock, locked: lock > 0, angle: 0, piece: null, busy: null, spin: 0, way: 0, thrower: null};
    const along = a => [dir[0] * cos(a) + n[0] * sin(a), dir[1] * cos(a) + n[1] * sin(a)], yawOf = d => atan2(-d[1], d[0]);
    function set(a) { const d = along(a), next = F.box(hinge[0] + d[0] * w / 2, y, hinge[1] + d[1] * w / 2, w, h, THICK, yawOf(d), {mat: 'tabla', tint, hidden: true, door, ...(inner && {climbable: false})}); if (door.piece) space.drop(door.piece); space.add(next); door.piece = next; door.angle = a || 0; if (!door.angle && door.relock) { door.locked = true; door.relock = false; door.deferredClose = false; } }
    // Gira hasta «a» si no hay nadie en medio. who: quien la mueve, que ya se aparta solo.
    function clear(a, who) {
      const d = along(a); for (const b of space.bodies?.() || []) { if (b === who || b.pos[1] > y + h || b.pos[1] + b.height < y) continue; const x = b.pos[0] - hinge[0], z = b.pos[2] - hinge[1], t = min(w, max(0, x * d[0] + z * d[1])); if (hypot(x - d[0] * t, z - d[1] * t) < .28) return false; }
      return true;
    }
    function turn(a, who) {
      if (!clear(a, who)) return false;
      set(a); if (a) door.way = a < 0 ? -1 : 1; return true;
    }
    // Solo una cerradura que un vecino abrió con llave y dejó pendiente por
    // tránsito. Mantiene el cierre pendiente sin bloquear al vecino ni cerrar
    // las puertas que el jugador dejó abiertas. Nunca barre un cuerpo.
    function settle(dt) {
      if (!door.deferredClose || !door.relock || door.busy || door.spin || traffic()) return;
      if (!door.angle) { door.locked = true; door.relock = door.deferredClose = false; return; }
      const steps = Math.max(1, Math.ceil(abs(door.angle) / .08));
      for (let i=0;i<=steps;i++) if (!clear(door.angle*(1-i/steps))) return;
      // Bisagra suave en pasos breves, incluso si el cuadro llega retrasado.
      move(-Math.sign(door.angle)*.85, min(.05,dt), null);
    }
    function cancelDeferred() { door.deferredClose = door.relock = false; }
    const tell = (what, v) => space.noise?.({at: door.handle(1), r: din(v), what, v, door});
    /* La mueve a cierta velocidad (radianes por segundo) sin pasar de cerrada ni de los 90 grados. Devuelve 'tope', 'cerrada', 'choca' o ''. */
    function move(spin, dt, who) {
      const w = door.way || only || (spin < 0 ? -1 : 1), a = max(0, min(OPEN, (door.angle + spin * dt) * w)) * w, was = door.angle; if (abs(a - was) < 1e-9) return ''; if (!turn(a, who)) return 'choca';
      if (abs(a) >= OPEN - 1e-6) { tell('abre', abs(spin) * .8); return 'tope'; } if (abs(a) < 1e-6) { door.way = 0; tell('cierra', abs(spin)); return 'cerrada'; } return '';
    }
    // Tras un empujón: sigue por su cuenta y se frena.
    function tick(dt) {
      if (!door.spin) return; door.spin *= Math.exp(-dt * .9); const r = move(door.spin, dt, door.thrower); if (r === 'choca') tell('golpea', abs(door.spin) * .7); if (r || abs(door.spin) < .25) { door.spin = 0; door.thrower = null; }
    }
    // También cuenta el jugador o un vecino que no sigue una ruta.
    function traffic(who) {
      if (door.line?.length) return true;
      for (const b of space.bodies?.() || []) {
        if (b === who || abs(b.pos[1]-y) > .85) continue;
        const x = b.pos[0]-door.center[0], z = b.pos[2]-door.center[2];
        if (abs(x*n[0]+z*n[1]) < w+.38 && abs(x*dir[0]+z*dir[1]) < w*.5+.32) return true;
      }
      return false;
    }
    const side = p => (p[0] - hinge[0]) * n[0] + (p[2] - hinge[1]) * n[1] >= 0 ? 1 : -1;
    Object.defineProperties(door, {yaw: {get: () => yawOf(along(door.angle))}, open: {get: () => abs(door.angle) > .1}}); Object.assign(door, {turn, move, tick, settle, cancelDeferred, tell, side, traffic,
      // Hacia dónde mira la hoja girada, y de qué lado de ella está alguien.
      frame() { const d = along(door.angle); return {d, m: [d[1], -d[0]]}; }, face(p) { const d = along(door.angle); return (p[0] - hinge[0]) * d[1] - (p[2] - hinge[1]) * d[0] >= 0 ? 1 : -1; }, center: [hinge[0] + dir[0] * w / 2, y, hinge[1] + dir[1] * w / 2],
      // La manija, del lado s de la hoja, tal como está girada ahora.
      handle(s) { const d = along(door.angle), m = [d[1], -d[0]]; return [hinge[0] + d[0] * (w - .11) + m[0] * s * .09, y + HANDLE, hinge[1] + d[1] * (w - .11) + m[1] * s * .09]; }});
    set(0); return door;
  }
  // La hoja para dibujar, medida desde su bisagra: tablas, dos herrajes y manija por ambos lados.
  function leaf({w, h, tint, house, room, lock}) {
    const iron = {mat: 'yeso', tint: '#3b3835'}, out = [], n = 5; for (let i = 0; i < n; i++) out.push(F.box(w * (i + .5) / n, 0, 0, w / n, h, THICK - (i % 2 ? .012 : 0), 0, {mat: 'madera', tint}));
    for (const y of [.3, h - .42]) out.push(F.box(w * .44, y, 0, w * .84, .09, THICK + .025, 0, iron)); out.push(F.box(w - .11, HANDLE - .09, 0, .07, .18, THICK + .02, 0, iron), F.box(w - .11, HANDLE - .02, 0, .035, .035, .2, 0, iron)); for (const s of [-1, 1]) out.push(F.box(w - .15, HANDLE - .025, s * .1, .13, .045, .03, 0, iron));
    if (lock || room || house?.privateWindows) {
      const brass = {mat:'metal', tint:'#c79749'}, keyhole = {mat:'metal', tint:'#271e19'};
      for (const side of [-1,1]) {
        const x = w-.115, y = HANDLE-.255, z = side*(THICK/2+.018);
        out.push(F.box(x,y,z,.13,.15,.035,0,iron),
          F.box(x,y+.014,z+side*.02,.092,.122,.013,0,brass),
          F.box(x,y+.072,z+side*.031,.039,.04,.012,0,keyhole),
          F.box(x,y+.036,z+side*.031,.019,.045,.012,0,keyhole));
      }
    }
    return out;
  }
  return {create, leaf, din, OPEN, HANDLE, FLING};
});
