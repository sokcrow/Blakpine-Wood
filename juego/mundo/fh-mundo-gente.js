/* Lumen · mundo sin cuadrícula — lo que la gente ve, oye y opina de ti.
 * Ven hacia donde apunta su cabeza, no hacia donde caminan. Oyen según lo fuerte del ruido y las paredes de por medio.
 * Tratan distinto a quien les habla con el arma desnuda; el juego no lo explica: se nota en cómo reaccionan. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(typeof module === 'object' && module.exports ? require('./fh-mundo-ojos.js') : root.FHMundoOjos));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoGente = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Ojos) {
  'use strict';
  const {sin, cos, hypot, atan2, abs, min, max, PI} = Math, NECK = 1.2, CLEAR = PI * .31, EDGE = PI * .47, KEEN = 24, near = a => ((a % (2 * PI)) + 3 * PI) % (2 * PI) - PI;
  // El cuello en segundos: a dónde se le van los ojos mientras camina o espera, y cuánto se queda ahí.
  const ROAM = [[0, 1.6], [.95, 1.3], [.2, .8], [-1.0, 1.5], [0, 2.2], [-.55, 1], [1.1, 1.1], [0, 1.2]];

  // Trabajando se mira lo que se tiene entre manos; andando, el camino. De vez en cuando se levanta la vista.
  const TASK = [[0, 5.5], [.35, .9], [0, 4.2], [-.4, .8]], WALK = [[0, 3.2], [.5, .8], [0, 2.6], [-.5, .8]];
  /* Años en el oficio: 0 recluta o gente común, 1 guardia, 2 veterano, 3 capitán. De ahí sale hasta dónde distingue y qué tan fino oye. */
  const sight = p => min(Ojos.FAR, Ojos.range(p.passive || 10) + (p.rango || 0) * 3), /* 10 pies por punto de Percepción pasiva; el oficio suma otros 10 por grado */ ear = p => 1 + (p.rango || 0) * .17 + max(-3, min(6, (p.passive || 11) - 11)) * .05;
  // Los ojos están en la cabeza: más abajo sentado, casi en el piso acostado.
  const eye = p => { const w = p.w, r = w.rest, tall = w.height * (r ? r.seat.kind === 'acuesta' ? .3 : .72 : .92); return [w.pos[0], w.pos[1] + tall, w.pos[2]]; };

  // Avanza la cabeza. p.heed = {at:[x,y,z], t} es lo que le llamó la atención; to = a quién mira de frente, si platica.
  function head(p, dt, to = null) {
    const w = p.w; p.gaze ||= [0, 0]; p.roam ||= {i: (p.name || '').length % 4, t: 0}; let goal, list = w.work && w.work !== 'charla' ? TASK : w.speed > .3 ? WALK : p.mind && !p.watch ? WALK : ROAM; if (p.heed && (p.heed.t -= dt) <= 0) p.heed = null; const at = p.heed?.at || to;
    if (at) goal = near(atan2(at[0] - w.pos[0], at[2] - w.pos[2]) - w.yaw); else { const r = p.roam; r.t += dt; r.i %= list.length; if (r.t > list[r.i][1]) { r.t = 0; r.i = (r.i + 1) % list.length; } goal = list[r.i][0]; }
    p.behind = abs(goal) > NECK * .8 && !!at && !w.rest && (!!to || p.heed?.turn !== false) ? goal : 0; goal = max(-NECK, min(NECK, goal)); const v = (p.heed ? 6 : 2.6) * dt; p.gaze[0] += max(-v, min(v, goal - p.gaze[0])); p.gaze[1] += ((at ? max(-.4, min(.4, atan2(w.pos[1] + w.height * .92 - at[1], hypot(at[0] - w.pos[0], at[2] - w.pos[2])))) : 0) - p.gaze[1]) * min(1, dt * 5); return p.gaze;
  }
  const facing = p => p.w.yaw + (p.gaze ? p.gaze[0] : 0);
  /* ¿Le cae en la mirada? De frente lo ve claro; por el rabillo del ojo solo nota lo que se mueve de prisa y está cerca. Las paredes se miran aparte. */
  function sees(p, at, {speed = 0} = {}) { const e = eye(p), dx = at[0] - e[0], dz = at[2] - e[2], d = hypot(dx, dz), a = abs(near(atan2(dx, dz) - facing(p))), up = atan2(at[1] + 1 - e[1], max(d, .4)), reach = p.watch !== undefined || p.day ? sight(p) : KEEN; return {d, angle: a, up, look: d < reach && up < .62 && up > -1.05 && (d < .5 || a < CLEAR || a < EDGE && d < 8 && speed > 1.2), clear: a < CLEAR && d < reach * .6}; }
  // Cada pared entre el ruido y el oído le quita a su alcance; una puerta cerrada también cuenta como pared.
  function hears(space, p, e) {
    const a = eye(p), v = [e.at[0] - a[0], e.at[1] - a[1], e.at[2] - a[2]], d = hypot(...v); const keen = e.r * ear(p); if (d > keen) return false; if (d < .5) return true; const n = v.map(c => c / d); let r = keen, o = a, left = d - .35; for (let k = 0; k < 4 && left > 0; k++) { const h = space.ray(o, n, left, {want: s => !s.ghost && s.hi[1] - s.lo[1] > .5}); if (!h) break; r *= .62; left -= h.t + .35; o = [0, 1, 2].map(i => o[i] + n[i] * (h.t + .35)); } return d <= r;
  }
  // Un arma desnuda pesa mientras la ven y un rato después. Un bastón de mago en la mano es solo un bastón.
  function mood(p, {drawn = false, focus = false, seen = false} = {}, dt = 0) { const threat = drawn && !focus && seen; p.wary = threat ? 9 : max(0, (p.wary || 0) - dt * (drawn && !focus ? .5 : 1)); return threat; }
  // Regla de la casa: +5 con el arma en la mano (lo que resta una desventaja en una pasiva), +2 mientras le dura el susto, −2 con todo enfundado.
  const difficulty = (p, {drawn = false, focus = false} = {}) => (p.dc || 12) + (p.wary > 0 ? drawn && !focus ? 5 : 2 : -2);
  function talk(p, {drawn = false, focus = false, mod = 0, roll = 10} = {}) { const dc = difficulty(p, {drawn, focus}), total = roll + mod, tense = p.wary > 0, set = (p.says || {})[tense ? 'tenso' : 'calma'] || {}, ok = total >= dc; return {ok, total, dc, tense, text: (ok ? set.si : set.no) || (tense ? 'No me gusta cómo sostienes eso.' : 'Buen día.')}; }
  return {head, facing, eye, sight, ear, sees, hears, mood, difficulty, talk, CLEAR, EDGE};
});
