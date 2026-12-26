/* Lumen · mundo sin cuadrícula — cansancio, descanso y sueño.
 * Las cuentas de Blakpine: a las 12 horas despierto da sueño, dormir 8 horas repone todo y acostarse no es dormirse, primero se cabecea.
 * Reglas de la casa: de pie apenas se descansa; dormir pide estar cómodo; dormido no se ve ni se distingue nada, y despiertas solo por peligro, ruido o descanso. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoSueno = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {min, max, round} = Math, clamp = (v, a, b) => max(a, min(b, v));
  const SLEEPY = 720, LIMIT = 1440, FULL = 480, REAL = 360; // minutos: da sueño, ya no aguanta, noche completa y lo menos que cuenta como descanso largo
  // Cuánto rinde cada postura al descansar, y cuántos minutos del juego pasan por segundo mientras no se hace otra cosa.
  const POSES = Object.freeze({pie: {name: 'De pie', rest: .5, pace: 0}, sentado: {name: 'Sentado', rest: 1, pace: 1.5}, acostado: {name: 'Acostado', rest: 1, pace: 3}});

  /* ¿Se puede dormir aquí? temp en °C. bed: cama; indoors: con techo y paredes; covered: con techo; damp y snow del suelo (0 a 1); rain ahora; soaked: qué tan mojado está uno. */
  function comfort({temp = 18, bed = false, indoors = false, covered = indoors, rain = 0, damp = 0, snow = 0, water = 0, soaked = 0, slope = 0, danger = false, noise = 0} = {}) {
    const felt = (indoors ? temp + (19 - temp) * .7 : temp) - soaked * 7, low = bed ? 4 : 10, high = bed ? 33 : 31, why = [];
    if (danger) why.push('hay peligro cerca'); if (water > 0) why.push('aquí hay agua'); if (!covered && rain > .08) why.push('te está lloviendo encima'); else if (!bed && !covered && snow > .1) why.push('el suelo tiene nieve'); else if (!bed && !covered && damp > .35) why.push('el suelo está mojado');
    if (soaked > .35) why.push('traes la ropa empapada'); if (felt < low) why.push('hace demasiado frío'); if (felt > high) why.push('hace demasiado calor'); if (!bed && slope > .3) why.push('el suelo está muy inclinado'); if (noise > .6) why.push('hay mucho ruido');
    return {ok: !why.length, why, felt: round(felt), text: why.length ? 'Así no te duermes: ' + why.join(', ').replace(/, ([^,]*)$/, ' y $1') + '.' : ''};
  }

  function create({saved = null, awake = 180} = {}) {
    const n = v => Number.isFinite(v) && v >= 0, s = {awake: n(saved?.awake) ? saved.awake : awake, eased: 0, slept: 0, stage: 'despierto', t: 0, soaked: 0, shut: 0, next: 0}, api = {
      get stage() { return s.stage; }, get asleep() { return s.stage === 'dormido'; }, get awake() { return s.awake; }, get slept() { return s.slept; }, get soaked() { return s.soaked; }, get shut() { return s.shut; },
      get sleepy() { return s.awake >= SLEEPY; },
      // Segundos reales acostado hasta dormirse: con mucho sueño, unos pocos.
      get onset() { return 3 + 6 * (1 - clamp(s.awake / SLEEPY, 0, 1)); }, get need() { return clamp(round(s.awake * .5 / 30) * 30, 60, FULL); },
      // Pasan minutos del juego. ease: cuánto rinde dormir con lo que se trae puesto (1 cómodo).
      // pose: 'pie', 'sentado' o 'acostado'; work: qué tanto se esfuerza (0 quieto, 1 andando, 2 corriendo).
      pass(minutes, {pose = 'pie', work = 0, wet = 0, warm = false, calm = pose !== 'pie', ease = 1} = {}) {
        if (!(minutes > 0)) return; s.soaked = wet > .4 ? clamp(wet, s.soaked, 1) : max(0, s.soaked - minutes / (warm ? 45 : 120));
        if (s.stage === 'dormido') { s.slept += minutes; s.awake = max(0, s.awake - minutes * max(2, s.from / FULL) * ease); } else { s.awake += minutes * (pose === 'acostado' ? .5 : pose === 'sentado' ? .75 : 1 + .25 * max(0, work - 1)); }
        // Un descanso corto es una hora seguida de calma: sentado o acostado; de pie, cuenta la mitad.
        const was = s.eased; s.eased = calm && work < .3 ? s.eased + minutes * POSES[pose].rest : 0; if (was < 60 && s.eased >= 60 && s.stage !== 'dormido') s.short = true;
      },
      // Segundos reales. lying: ya está acostado; ok: está cómodo. Devuelve 'cabeceo' o 'dormido' cuando cambia.
      step(dt, {lying = false, ok = true} = {}) {
        let news = null; if (s.stage !== 'dormido') { if (lying && ok) { s.t += dt; const k = s.t / api.onset; if (k >= 1) { s.stage = 'dormido'; s.slept = 0; s.from = max(s.awake, 1); s.t = 0; news = 'dormido'; } else if (k > .4 && s.stage !== 'cabeceo') { s.stage = 'cabeceo'; news = 'cabeceo'; } } else { s.t = 0; s.stage = 'despierto'; } }
        // Los párpados: se cierran a ratos al cabecear y del todo al dormir; al despertar se abren de golpe.
        const want = s.stage === 'dormido' ? 1 : s.stage === 'cabeceo' ? .35 + .25 * Math.sin(s.t * 3) : 0; s.shut += clamp(want - s.shut, -dt * 1.6, dt * .9); return news;
      },
      // Se queda dormido donde esté. force: ya no aguantó.
      // Durmió, y ya: amanece descansado.
      reset() { s.stage = 'despierto'; s.awake = s.slept = s.t = s.next = 0; },
      drop() { s.stage = 'dormido'; s.slept = 0; s.from = max(s.awake, 1); s.t = 0; },
      // ¿Acaba de completar un descanso corto? Solo lo dice una vez.
      get short() { const v = !!s.short; s.short = false; return v; },
      wake() { if (s.stage !== 'dormido') return null; const slept = s.slept; s.stage = 'despierto'; s.t = 0; s.slept = 0; return {slept, long: slept >= REAL - .5}; },
      // Pasadas 24 horas sin dormir, cada hora Constitución CD 10 +1 por hora; si falla, se cae de sueño.
      strain(roll, mod = 0) { if (s.stage === 'dormido' || s.awake < LIMIT) { s.next = 0; return null; } const over = Math.floor((s.awake - LIMIT) / 60); if (over < s.next) return null; s.next = over + 1; const d = roll(), dc = 10 + over; return {d, mod, total: d + mod, dc, ok: d + mod >= dc}; },
      say() { return s.awake >= LIMIT ? 'Te caes de sueño' : s.awake >= SLEEPY ? 'Tienes sueño' : ''; }, save: () => ({awake: round(s.awake)})
    }; return api;
  }
  return {create, comfort, POSES, SLEEPY, LIMIT, FULL, REAL};
});
