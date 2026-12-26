/* Lumen · mundo sin cuadrícula — a qué paso corre el tiempo cuando hay varios jugadores, un DM y un Director.
 * Sin hacer nada, un día del juego dura cuatro horas reales. Lo que toma tiempo lo adelanta: quien está ocupado (descansa, espera, trabaja) empuja el reloj,
 * y quien sigue explorando lo ve correr más aprisa mientras más compañeros estén ocupados. Si todos lo están, corre hasta que el primero termine.
 * El DM manda sobre el paso; el Director solo puede frenarlo cuando hay peligro. Puro: cuentas, sin reloj propio. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoTiempo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {min, max} = Math, DAY = 1440, HOURS = 4, BASE = DAY / (HOURS * 3600), PUSH = 3; // PUSH: con casi todos ocupados, hasta 300 % más rápido
  const clamp = (v, a, b) => max(a, min(b, v)), SCALES = Object.freeze([0, .5, 1, 2, 4]);
  // Lo que ocupa a alguien, en minutos del juego. Los descansos son los del manual (2014).
  const TASKS = Object.freeze({platica: {name: 'Platicar', minutes: 2}, compra: {name: 'Comprar', minutes: 3}, come: {name: 'Comer con calma', minutes: 30}, corto: {name: 'Descanso corto', minutes: 60}, largo: {name: 'Descanso largo', minutes: 480}, espera: {name: 'Esperar', minutes: 60}, faena: {name: 'Trabajar', minutes: 60}, viste: {name: 'Cambiarse', minutes: 5}, sueno: {name: 'Dormir', minutes: 480}, sentado: {name: 'Descansas sentado', minutes: Infinity, pace: 1.5}, acostado: {name: 'Descansas acostado', minutes: Infinity, pace: 3}});

  /* saved: lo que devolvió save(). me: el id de este jugador. */
  function create({saved = null, me = 'yo'} = {}) {
    const all = new Map([[me, null]]), set = {scale: SCALES.includes(saved?.scale) ? saved.scale : 1}; let danger = 0, last = {rate: BASE, times: 1, why: ''};
    const list = () => [...all.values()], busy = () => list().filter(Boolean);
    const api = {
      me, set, players: all, get danger() { return danger; }, set danger(v) { danger = clamp(+v || 0, 0, 1); }, get scale() { return set.scale; }, set scale(v) { if (SCALES.includes(v)) set.scale = v; },
      join(id) { if (!all.has(id)) all.set(id, null); }, leave(id) { if (id !== me) all.delete(id); },
      // Se ocupa en algo; si ya lo estaba, se suma.
      begin(what, minutes = TASKS[what]?.minutes, id = me) { if (!all.has(id) || !(minutes > 0)) return null; const was = all.get(id), v = was && was.what === what ? {...was, total: was.total + minutes, left: was.left + minutes} : {what, name: TASKS[what]?.name || what, total: minutes, left: minutes, pace: TASKS[what]?.pace || 0}; all.set(id, v); return v; },
      stop(id = me) { const v = all.get(id); if (all.has(id)) all.set(id, null); return v || null; }, task: (id = me) => all.get(id) || null,
      // Minutos del juego por segundo real, ahora mismo.
      rate() {
        const n = all.size, b = busy(), some = b.length / n, calm = danger < .5; let times = 1, why = '';
        if (set.scale === 0) return last = {rate: 0, times: 0, busy: b.length, of: n, why: 'El DM detuvo el tiempo'};
        if (b.length === n && calm) { const rate = min(...b.map(v => v.pace || v.total / (v.secs || clamp(1.4 + v.total / 130, 1.6, 7)))); return last = {rate, times: Infinity, busy: b.length, of: n, why: n > 1 ? 'Todos están ocupados' : ''}; }
        if (b.length && calm) { times = 1 + PUSH * some; why = `${b.length} de ${n} ${b.length > 1 ? 'están ocupados' : 'está ocupado'}`; } else if (b.length) why = 'Hay peligro: el Director no deja correr el tiempo';
        return last = {rate: BASE * times * set.scale, times: times * set.scale, busy: b.length, of: n, why};
      },
      // Avanza dt segundos reales: cuántos minutos pasaron y quién terminó. Nunca se pasa del primero que acaba.
      step(dt) { const r = api.rate(), b = busy(); let go = r.rate * max(0, dt); if (r.times === Infinity) go = min(go, ...b.map(v => v.left)); const done = []; for (const [id, v] of all) if (v && go > 0) { v.left -= go; if (v.left <= 1e-6) { all.set(id, null); done.push({id, ...v, left: 0}); } } return {minutes: go, done}; },
      get last() { return last; }, save: () => ({scale: set.scale})
    };
    return api;
  }
  const span = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return [h && `${h} h`, (r || !h) && `${r} min`].filter(Boolean).join(' '); };
  return {create, span, TASKS, SCALES, BASE, PUSH, HOURS};
});
