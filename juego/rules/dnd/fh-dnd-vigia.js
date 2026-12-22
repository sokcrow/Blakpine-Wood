/* Blakpine Wood — la Vigía: director IA de las partidas D&D (fase 1: solo mira).
 * Exclusivo del reglamento DnD. «El Director» en los documentos es la persona que dirige;
 * esta IA se llama Vigía para no confundirlas.
 *
 * Ve todo lo que pasa (posiciones, quién ve a quién, heridas, ruidos) y mide la tensión de 0 a 100.
 * No mueve a nadie ni manda pistas todavía: eso llega en las fases 2 y 3.
 * Es pura: no toca la página, ni el azar de los dados, ni el estado del motor.
 *
 * observe(state, world, nowMs) -> nuevo state
 *  world = {
 *   players:[{id, floor, x, z, hp, maxHp}],          // posiciones en metros
 *   hostiles:[{id, floor, x, z, seesPlayer}],         // criaturas hostiles vivas
 *   noises?:[{floor, x, z, level:'faint'|'loud'}],    // ruidos nuevos desde la última vez
 *   combat?:boolean                                   // hay un encuentro con turnos
 *  }
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FHDndVigia = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const FT = .3048;

  /* Tabla para afinar jugando. Tiempos en segundos reales. */
  const CONFIG = Object.freeze({
    nearFt: 60,            // a partir de aquí una criatura hostil empieza a pesar
    nearPoints: 25,        // lo que suma una criatura pegada al personaje
    seenPoints: 20,        // una criatura que lo ve
    hurtPoints: 1.5,       // por cada 1 % de PG perdidos de golpe
    loudPoints: 15,        // ruido fuerte (golpe, puerta forzada)
    faintPoints: 5,        // ruido leve (ganzúa que roza)
    hearFt: 90,            // un ruido lejos del personaje no cuenta
    eventSeconds: 20,      // cuánto dura el efecto de un ruido o una herida
    rise: .5,              // qué tan rápido sube hacia la presión (fracción por segundo)
    fall: 3,               // puntos por segundo que baja cuando no pasa nada
    stalkAt: 35,           // desde aquí la fase es Acecho
    peakAt: 70,            // tensión alta
    peakSeconds: 90,       // tanto tiempo alta en exploración pide un respiro
    restSeconds: 60,       // lo que dura el respiro
    maxGapSeconds: 5       // una pausa larga (pestaña en segundo plano) no cuenta como tiempo de juego
  });
  const PHASES = Object.freeze(['calm', 'stalk', 'rest']);
  const LABEL = Object.freeze({calm: 'Calma', stalk: 'Acecho', rest: 'Respiro'});
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const num = (v, d = 0) => Number.isFinite(Number(v)) ? Number(v) : d;

  function create(saved) {
    const s = saved && typeof saved === 'object' ? saved : {};
    return {
      version: 1,
      tension: clamp(num(s.tension), 0, 100),
      phase: PHASES.includes(s.phase) ? s.phase : 'calm',
      peakFor: Math.max(0, num(s.peakFor)),
      restFor: Math.max(0, num(s.restFor)),
      atMs: null,
      lastHp: {},
      events: [],
      reasons: []
    };
  }

  const distFt = (a, b) => a && b && a.floor === b.floor ? Math.hypot(a.x - b.x, a.z - b.z) / FT : Infinity;

  /* Presión del momento: cuánto miedo «debería» haber ahora mismo. */
  function pressure(world, events, cfg = CONFIG) {
    const players = (world?.players || []).filter(p => p && num(p.hp) > 0);
    let total = 0;
    const reasons = [];
    let near = 0, seen = 0;
    for (const h of world?.hostiles || []) {
      let best = Infinity;
      for (const p of players) best = Math.min(best, distFt(h, p));
      if (best < cfg.nearFt) {
        near++;
        total += cfg.nearPoints * (1 - best / cfg.nearFt);
      }
      if (h.seesPlayer === true && Number.isFinite(best)) {
        seen++;
        total += cfg.seenPoints;
      }
    }
    if (near) reasons.push(near === 1 ? 'una criatura hostil cerca' : near + ' criaturas hostiles cerca');
    if (seen) reasons.push(seen === 1 ? 'una criatura te ve' : seen + ' criaturas te ven');
    let heard = 0, hurt = 0;
    for (const e of events) {
      total += e.points * e.left;
      if (e.kind === 'noise') heard++; else hurt++;
    }
    if (hurt) reasons.push('heridas recientes');
    if (heard) reasons.push('ruido reciente');
    return {value: clamp(total, 0, 100), reasons};
  }

  function observe(previous, world, nowMs, cfg = CONFIG) {
    const s = {...create(previous), atMs: previous?.atMs ?? null, lastHp: {...(previous?.lastHp || {})},
      events: (previous?.events || []).map(e => ({...e}))};
    const now = num(nowMs, s.atMs ?? 0);
    const dt = s.atMs == null ? 0 : clamp((now - s.atMs) / 1000, 0, cfg.maxGapSeconds);
    s.atMs = now;

    // Los ruidos y las heridas se desvanecen con el tiempo.
    for (const e of s.events) e.left = Math.max(0, e.left - dt / cfg.eventSeconds);
    s.events = s.events.filter(e => e.left > 0);

    const players = (world?.players || []).filter(p => p && p.id);
    for (const p of players) {
      const was = s.lastHp[p.id], hp = num(p.hp), max = Math.max(1, num(p.maxHp, hp));
      if (Number.isFinite(was) && hp < was) {
        const lost = (was - hp) / max * 100;
        s.events.push({kind: 'hurt', points: lost * cfg.hurtPoints, left: 1});
      }
      s.lastHp[p.id] = hp;
    }
    for (const n of world?.noises || []) {
      if (!n || (n.level !== 'loud' && n.level !== 'faint')) continue;
      let best = Infinity;
      for (const p of players) best = Math.min(best, distFt(n, p));
      if (best > cfg.hearFt) continue;
      s.events.push({kind: 'noise', points: n.level === 'loud' ? cfg.loudPoints : cfg.faintPoints, left: 1});
    }
    if (s.events.length > 40) s.events = s.events.slice(-40);

    const p = pressure(world, s.events, cfg);
    if (p.value > s.tension) s.tension += (p.value - s.tension) * Math.min(1, dt * cfg.rise);
    else s.tension = Math.max(p.value, s.tension - cfg.fall * dt);
    s.tension = clamp(s.tension, 0, 100);
    s.reasons = p.reasons;

    // Fases como en Alien Isolation: mucha tensión sostenida pide un respiro.
    // En combate la Vigía solo observa: no cuenta el tiempo para el respiro.
    if (s.phase === 'rest') {
      s.restFor += dt;
      if (s.restFor >= cfg.restSeconds) { s.phase = 'calm'; s.restFor = 0; s.peakFor = 0; }
    } else {
      if (s.tension >= cfg.peakAt && !world?.combat) s.peakFor += dt;
      else if (s.tension < cfg.peakAt) s.peakFor = Math.max(0, s.peakFor - dt);
      if (s.peakFor >= cfg.peakSeconds) { s.phase = 'rest'; s.restFor = 0; s.peakFor = 0; }
      else s.phase = s.tension >= cfg.stalkAt ? 'stalk' : 'calm';
    }
    return s;
  }

  /* Lo que ve el DM. Los jugadores nunca ven la Vigía. */
  function view(state, cfg = CONFIG) {
    const s = state || create();
    const tension = Math.round(clamp(num(s.tension), 0, 100));
    let detail = s.reasons?.length ? s.reasons.join(', ') : 'nada pasa cerca de los personajes';
    if (s.phase === 'rest') detail = 'la tensión estuvo alta mucho tiempo; toca dejarlos respirar';
    return Object.freeze({tension, phase: s.phase, label: LABEL[s.phase] || LABEL.calm,
      text: LABEL[s.phase] + ' · ' + tension + '/100 · ' + detail.charAt(0).toUpperCase() + detail.slice(1) + '.',
      low: cfg.stalkAt, high: cfg.peakAt});
  }

  return Object.freeze({CONFIG, PHASES, LABEL, create, pressure, observe, view});
});
