/* Lumen · mundo sin cuadrícula — los gestos sueltos: lo que hace alguien con las manos cuando no hace nada.
 * Cada gesto es corto y va seguido de una pausa; nunca se repite el mismo dos veces seguidas y cada quien tiene su propio ritmo.
 * Aquí se escoge qué gesto toca y se describe; fh-mundo-cuerpo lo pone en los huesos. También dice qué tan abrigada va una persona y cómo se toma algo.
 * Medidas en estaturas. x + es hacia afuera del lado de esa mano, y arriba, z al frente. curl: un número, o [índice, medio, anular, meñique, pulgar]. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoGesto = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {sin, cos, min, max, abs, hypot, floor, PI} = Math, sat = v => min(1, max(0, v)), ease = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, k) => a + (b - a) * k;
  const wave = (t, hz, o = 0) => sin((t * hz + o) * 2 * PI);
  const RELAX = [.16, .22, .28, .34, .18], POINT = [.02, .95, 1, 1, .8];

  /* T: cuánto dura. hands: cuántas manos ocupa. walk: también se puede andando. only: desde qué frío toca (0 a 1); under: hasta cuál.
   * hand(m, t, u, main): m = +1 la mano izquierda; main, la que guía. Sin p solo se mueven los dedos. body(t, u): lo que se doblan espalda y cabeza. */
  const FRIO = {
    // Palma con palma, frotando.
    frota: {T: [2.4, 3.6], hands: 2, walk: true, hand: (m, t, u, main) => { const k = wave(t, 2.3) * (main ? 1 : -1); return {from: 'Chest', p: [.010, .005 + .012 * k, .155 + .020 * k], point: [-m * .22, .50, 1], palm: [-m, 0, 0], curl: [.10, .12, .15, .2, .1], pole: [m * .8, -1, -.1]}; }, body: t => ({chest: [.08, .012 * wave(t, 2.3), 0], neck: [.08, 0, 0], shrug: .45})},
    // Las dos manos hechas cuenco frente a la boca, y un soplido.
    sopla: {T: [2.2, 3.0], hands: 2, walk: true, breath: [.30, .62], hand: (m, t, u) => ({from: 'Head', p: [.020, -.030 - .008 * ease(.3, .6, u), .128], point: [-m * .55, .85, .10], palm: [-m * .55, 0, -.85], curl: [.42, .46, .5, .55, .3], pole: [m * .55, -1, .1]}), body: (t, u) => { const puff = ease(.26, .36, u) * (1 - ease(.56, .70, u)); return {chest: [.05 + .05 * puff, 0, 0], neck: [.10, 0, 0], head: [.10 + .05 * puff, 0, 0], shrug: .55}; }},
    // Abrazarse y frotarse los brazos.
    abraza: {T: [3.2, 5.0], hands: 2, only: .35, hand: (m, t, u, main) => { const k = wave(t, .95, main ? 0 : .5); return {from: 'UpperArm' + (m > 0 ? 'R' : 'L'), far: true, p: [m * .012, -.050 + .024 * k, .052 + (main ? .020 : 0)], point: [-m, .42, -.30], palm: [-m * .25, 0, -1], curl: [.50, .54, .58, .62, .2], pole: [m * .55, -1, .35]}; }, body: t => ({spine: [.07, 0, 0], chest: [.12, .03 * wave(t, .95), 0], neck: [.10, 0, 0], head: [.04, .06 * wave(t, .31), 0], shrug: .7})},
    // Un pie y luego el otro contra el suelo.
    pisa: {T: [2.2, 3.0], hands: 0, only: .25, feet: (m, t) => max(0, wave(t, 1.25, m > 0 ? 0 : .5)) * .042, body: t => ({hips: [0, 0, .025 * wave(t, 1.25)], hip: [-.010 * wave(t, 1.25), -.006, 0], chest: [.05, 0, 0], shrug: .4})},
    // Un escalofrío que sube por la espalda.
    tirita: {T: [1.1, 1.7], hands: 0, only: .5, walk: true, body: (t, u) => { const k = sin(u * PI) ** 2; return {chest: [.08 * k, .020 * wave(t, 8.5) * k, .012 * wave(t, 7.1) * k], neck: [.05 * k, 0, 0], head: [0, .022 * wave(t, 8.1) * k, 0], shrug: 1.1 * k}; }},
    // Cerrarse el cuello de la ropa: el gesto de quien ya viene abrigado.
    cierra: {T: [1.8, 2.6], hands: 2, walk: true, hand: (m, t, u) => { const k = ease(.25, .55, u) * (1 - ease(.8, 1, u)); return {from: 'Neck', p: [.052 - .036 * k, -.030 + .014 * k, .092], point: [-m * .55, .75, -.1], palm: [-m * .3, 0, -1], curl: [.62, .7, .78, .84, .7], pole: [m * .7, -1, .1]}; }, body: (t, u) => ({neck: [.06, 0, 0], head: [.05, .05 * sin(u * 2 * PI), 0], shrug: .5 * ease(.25, .55, u)})},
    // Una sola mano a la boca: la otra trae la lanza o la antorcha.
    soplauna: {T: [1.8, 2.6], hands: 1, lone: true, walk: true, breath: [.30, .62], hand: (m, t, u) => ({from: 'Head', p: [.016, -.034, .118], point: [-m * .8, .6, .05], palm: [-m * .2, 0, -1], curl: [.62, .66, .7, .74, .4], pole: [m * .6, -1, .1]}), body: () => ({neck: [.08, 0, 0], head: [.08, 0, 0], shrug: .4})}
  };
  const CALMA = {
    cintura: {T: [4, 8], hands: 2, hand: (m, t) => ({from: 'Hips', p: [.112, .052, .012], point: [-m * .35, -.45, .8], palm: [-m, -.1, -.2], curl: [.34, .36, .4, .46, .05], pole: [m, .05, -.75]}), body: t => ({hips: [0, 0, .035], spine: [-.03, 0, -.03], head: [0, .10 * wave(t, .13), 0]})},
    cruza: {T: [5, 9], hands: 2, hand: (m, t, u, main) => main ? {from: 'Chest', p: [-.058, .014, .108], point: [-m, .38, -.30], palm: [-m * .2, 0, -1], curl: [.44, .48, .52, .56, .1], pole: [m * .85, -1, .15]} : {from: 'Chest', p: [-.050, -.022, .098], point: [-m, .10, -.40], palm: [0, 0, -1], curl: [.5, .54, .58, .62, .2], pole: [m * .85, -1, .15]}, body: t => ({chest: [-.02, 0, 0], hips: [0, 0, -.025], head: [0, .10 * wave(t, .11), 0]})},
    nuca: {ramp: 1.3, T: [1.8, 2.8], hands: 1, hand: (m, t) => ({from: 'Head', p: [.052, .002 + .010 * wave(t, 2.6), -.052], point: [-m * .75, .35, -.45], palm: [-m * .75, -.1, .7], curl: [.35 + .2 * wave(t, 2.6), .4 + .2 * wave(t, 2.6, .1), .45 + .2 * wave(t, 2.6, .2), .5, .2], pole: [m, .10, .10]}), body: (t, u) => ({head: [.12 * sin(u * PI), 0, 0]}), tilt: .10},
    barbilla: {T: [3, 5.5], hands: 1, hand: (m, t) => ({from: 'Head', p: [.014, -.052, .098], point: [-m * .45, .85, .05], palm: [-m * .2, 0, -1], curl: [.30 + .12 * max(0, wave(t, .7)), .75, .85, .9, .1], pole: [m * .35, -1, .25]}), body: t => ({head: [.05, 0, 0], chest: [.03, 0, 0]}), tilt: .07},
    unas: {T: [2.2, 3.4], hands: 1, hand: (m, t, u) => ({from: 'Chest', p: [.055, .010, .185], point: [-m * .25, .95, .15], palm: [0, .1, -1], curl: [.45 * ease(.45, .6, u), .45 * ease(.48, .63, u), .45 * ease(.51, .66, u), .45 * ease(.54, .69, u), .15], pole: [m * .8, -1, .05]}), body: (t, u) => ({neck: [.14 * sin(u * PI), 0, 0], head: [.16 * sin(u * PI), 0, 0]})},
    nudillos: {T: [2.0, 2.8], hands: 2, hand: (m, t, u, main) => { const k = ease(.35, .5, u) * (1 - ease(.7, .85, u)); return {from: 'Chest', p: [.014 + .004 * k, -.040, (main ? .172 : .150) + .030 * k], point: [-m * .85, .15, .5], palm: main ? [-m * .4, 0, -1] : [-m * .3, -1, -.3], curl: main ? [.55 + .3 * k, .6 + .3 * k, .65 + .3 * k, .7 + .3 * k, .5] : .85, pole: [m, -.7, -.1]}; }, body: (t, u) => ({neck: [.08, 0, 0], shrug: .25 * ease(.35, .5, u) * (1 - ease(.7, .85, u))})},
    sacude: {T: [1.8, 2.6], hands: 1, hand: (m, t) => { const k = .5 + .5 * wave(t, 1.6); return {from: 'Chest', p: [-.050 + .030 * k, .030 - .075 * k, .112], point: [-m * .8, -.15, .1], palm: [0, 0, -1], curl: [.12, .14, .18, .24, .1], pole: [m * .8, -1, .3]}; }, body: () => ({neck: [.16, 0, 0], head: [.14, 0, 0]})},
    estira: {ramp: 1.4, T: [2.8, 3.8], hands: 2, hand: (m, t, u) => { const k = sin(sat(u * 1.1) * PI); return {from: 'Head', p: [.10 - .04 * k, .02 + .15 * k, -.02 - .02 * k], point: [-m * .2, 1, -.15], palm: [0, .2, 1], curl: [.5 - .35 * k, .5 - .32 * k, .55 - .3 * k, .6 - .3 * k, .2], pole: [m, .25, -.1]}; }, body: (t, u) => { const k = sin(sat(u * 1.1) * PI); return {spine: [-.10 * k, 0, 0], chest: [-.13 * k, 0, 0], head: [-.12 * k, 0, 0], hip: [0, .004 * k, .012 * k]}; }},
    tamborilea: {T: [1.8, 3.2], hands: 1, hand: (m, t) => ({curl: [0, 1, 2, 3].map(i => .22 + .30 * max(0, wave(t, 1.9, -i * .14))).concat(.2)})},
    puno: {T: [1.4, 2.2], hands: 1, hand: (m, t, u) => { const k = sin(u * PI); return {curl: [0, 1, 2, 3].map(i => .2 + .75 * ease(i * .10, .6 + i * .06, k)).concat(.2 + .5 * k)}; }},
    peso: {T: [4, 8], hands: 0, side: true, body: () => ({hips: [0, .04, .055], spine: [0, -.02, -.045], chest: [0, 0, -.015], hip: [.022, -.006, 0]})},
    talon: {T: [1.8, 2.8], hands: 0, body: (t, u) => { const k = max(0, wave(t, .55, -.1)) * sin(u * PI); return {hip: [0, .010 * k, .010 * k], chest: [-.03 * k, 0, 0]}; }},
    cuello: {T: [2.2, 3.2], hands: 0, side: true, body: (t, u) => ({neck: [.05 * sin(u * PI), 0, .16 * sin(u * 2 * PI)], head: [.04 * sin(u * PI), 0, .14 * sin(u * 2 * PI)], shrug: .3 * sin(u * PI)})}
  };
  const HABLA = {
    explica: {T: [1.5, 2.6], hands: 1, hand: (m, t, u) => { const k = .5 - .5 * wave(t, .8); return {from: 'Chest', p: [.085 + .035 * k, -.085 + .025 * k, .165 + .03 * k], point: [m * .25, .12, 1], palm: [-m * .25, 1, .1], curl: [.10 + .1 * k, .16 + .1 * k, .24 + .1 * k, .32 + .1 * k, .05], pole: [m * .6, -1, -.4]}; }, body: (t, u) => ({head: [.03 * wave(t, .8), 0, 0]})},
    ambas: {T: [1.6, 2.6], hands: 2, hand: (m, t, u, main) => { const k = .5 - .5 * wave(t, .7, main ? 0 : .06); return {from: 'Chest', p: [.075 + .040 * k, -.095 + .030 * k, .160 + .02 * k], point: [m * .2, .15, 1], palm: [-m * .8, .6, 0], curl: [.12, .18, .26, .34, .05], pole: [m * .7, -1, -.4]}; }, body: t => ({chest: [.02, .02 * wave(t, .4), 0]})},
    // Uno, dos, tres: los dedos se abren de uno en uno.
    cuenta: {T: [2.6, 3.4], hands: 1, hand: (m, t, u) => { const o = i => .95 * (1 - ease(.12 + i * .22, .20 + i * .22, u)); return {from: 'Chest', p: [.090, .055, .165], point: [-m * .05, 1, .10], palm: [-m * .25, 0, -1], curl: [o(0), o(1), o(2), .95, .85], pole: [m * .7, -1, -.1]}; }, body: (t, u) => ({head: [.05 * max(0, sin((u - .12) / .22 * 2 * PI)), 0, 0]})},
    niega: {T: [1.2, 1.8], hands: 1, hand: (m, t) => ({from: 'Chest', p: [.105, .070, .170], point: [m * .22 * wave(t, 1.9), 1, .15], palm: [0, 0, 1], curl: POINT, pole: [m * .8, -1, -.1]}), body: t => ({head: [0, .10 * wave(t, 1.3), 0]})},
    encoge: {T: [1.2, 1.8], hands: 2, hand: (m, t, u) => { const k = sin(u * PI); return {from: 'Chest', p: [.110 + .03 * k, -.075 + .03 * k, .120], point: [m * .55, .10, .8], palm: [0, 1, .15], curl: [.10, .15, .2, .28, .05], pole: [m * .5, -1, -.5]}; }, body: (t, u) => ({shrug: 1.2 * sin(u * PI), head: [0, 0, .08 * sin(u * PI)]})},
    pecho: {T: [1.4, 2.2], hands: 1, hand: m => ({from: 'Chest', p: [-.018, .000, .106], point: [-m, .28, -.05], palm: [0, 0, -1], curl: [.08, .10, .14, .2, .15], pole: [m * .8, -1, .2]}), body: (t, u) => ({neck: [.06 * sin(u * PI), 0, 0]})},
    recalca: {T: [1.2, 2.0], hands: 1, hand: (m, t) => { const k = abs(wave(t, .95)); return {from: 'Chest', p: [.065, -.080 + .055 * k, .185], point: [-m * .1, .15 + .25 * k, 1], palm: [-m, 0, 0], curl: [.05, .06, .08, .12, .1], pole: [m * .7, -1, -.4]}; }, body: t => ({head: [.05 * (1 - abs(wave(t, .95))), 0, 0]})},
    asiente: {T: [.9, 1.5], hands: 0, walk: true, body: (t, u) => ({head: [.12 * max(0, wave(t, 1.5)) * sin(u * PI), 0, 0]})}
  };
  // Con lluvia, la mano hace visera; con calor, se limpia la frente.
  const LLUVIA = {visera: {T: [2.4, 4], hands: 1, walk: true, hand: m => ({from: 'Head', p: [.035, .109, .122], point: [-m, .16, .08], palm: [0, -1, 0], curl: .1, pole: [m, -.52, .35]}), body: () => ({neck: [.08, 0, 0], shrug: .3})}, encoge: FRIO.cierra},
    CALOR = {frente: {T: [1.5, 2], hands: 1, walk: true, hand: (m, t, u) => ({from: 'Head', p: [.085 - .083 * ease(.25, .85, u) * 1.4, .073, .096], point: [-m, .16, .08], palm: [0, 0, -1], curl: .12, pole: [m, -.52, .35]}), body: () => ({head: [-.06, 0, 0]})}, abanica: {T: [2, 3], hands: 1, walk: true, hand: (m, t) => ({from: 'Head', p: [.075, -.050, .150], point: [-m * (.5 + .35 * wave(t, 2.4)), .8, .1], palm: [-m * .3, 0, -1], curl: .06, pole: [m * .8, -1, 0]}), body: () => ({head: [-.08, 0, 0]})}};
  // Las manos al fuego: palmas abiertas hacia las brasas y, a ratos, una frotada. f: el fuego, {turn: cuánto queda de lado, low: qué tan abajo}.
  const palmas = (m, t, u, main, f) => { const rub = ease(.44, .50, u) * (1 - ease(.62, .68, u)), k = wave(t, 2.1) * (main ? 1 : -1), side = sin(max(-.8, min(.8, f?.turn || 0))) * .14, low = f?.low ?? 1; return {from: 'Chest', p: [lerp(.062, .010, rub) + m * side, lerp(-.070 - .050 * low, -.055, rub) + .006 * wave(t, .4, m * .1) + .010 * k * rub, lerp(.225, .175, rub) + .016 * k * rub], point: [-m * .22 * rub + m * .10 * (1 - rub), lerp(.42, .50, rub), 1], palm: [-m * rub, -(.85) * (1 - rub), .55 * (1 - rub)], curl: [.05, .06, .09, .14, .05].map((c, i) => c + .10 * rub + .05 * sin(t * 1.3 + i * .8 + m)), pole: [m * .75, -1, -.2]}; };
  const LUMBRE = {
    calienta: {T: [6.5, 9], hands: 2, hand: palmas, body: (t, u) => ({spine: [.05, 0, 0], chest: [.07, .012 * wave(t, .16), 0], neck: [.10, 0, 0], head: [.06, .05 * wave(t, .11), 0], shrug: .35 * (1 - ease(.3, .9, u))})},
    calientauna: {T: [5, 7], hands: 1, lone: true, hand: (m, t, u, main, f) => palmas(m, t, u < .4 ? u : .4, main, f), body: () => ({chest: [.05, 0, 0], neck: [.10, 0, 0], head: [.05, 0, 0], shrug: .25})}
  };
  const SETS = {lumbre: LUMBRE, frio: FRIO, calma: CALMA, habla: HABLA, lluvia: LLUVIA, calor: CALOR};

  /* Qué tan abrigada va una persona, de 0 (piel al aire) a 1 (pieles, guantes y bufanda). Sale de la ropa que de verdad trae. */
  function warmth(s, whole = false) { // whole: la suma entera, sin topar en 1
    if (!s) return .4; const on = g => !!g && !!g.type && g.type !== 'ninguno', has = t => (s.accessories || []).some(a => a.type === t), long = g => /^(recta|ajustada|holgada|farol|campana|auto)$/.test(g?.sleeve || 'recta'), A = s.armor || {}, plate = A.chest && A.chest !== 'ninguno'; let n = 0;
    if (on(s.dress)) n += s.dress.type === 'pieles' ? .30 : .18; if (on(s.top)) n += (s.top.type === 'sueter' ? .24 : s.top.type === 'sin_mangas' ? .04 : .10) * (long(s.top) ? 1 : .5); if (s.top?.neck === 'alto') n += .04; if (on(s.vest)) n += s.vest.type === 'sobretunica' ? .14 : .08; if (plate) n += A.chest === 'gambeson' || A.chest === 'cuero' ? .12 : .06;
    if (on(s.bottom) && !/short|media/.test(s.bottom.type)) n += .08; if (on(s.legwear)) n += .03; if (on(s.outer)) n += {pelliza: .38, zamarra: .33, chaqueta_pieles: .28}[s.outer.type] ?? {piel: .34, capucha: .28, clasica: .24, plumas: .24}[s.outer.cape] ?? (s.outer.type === 'poncho' ? .26 : .14); if (s.over?.type === 'cuello_piel') n += .26; else if (on(s.over)) n += .06; for (const p of ['shoulders', 'arms', 'legs', 'hips']) if (A[p] === 'pieles') n += .05;
    if (has('bufanda')) n += .12; if (has('manoplas')) n += .15; else if (has('guantes')) n += .12; if (/^(gorro_piel|capucha_piel)$/.test(A.helmet || '')) n += .11; else if (/gorro_lana|capucha|cofia/.test(A.helmet || '')) n += .06; else if (has('cinta_pelo')) n += .04; else if (has('cofia')) n += .02; if (on(s.shoes) && s.shoes.type !== 'descalzo') n += s.shoes.type === 'bota_piel' ? .10 : s.shoes.type === 'sandalias' ? .01 : .06; return whole ? n : sat(n);
  }
  /* Cuánto frío siente: el que hace, menos lo que lleva puesto. view: el cielo (fh-mundo-cielo). */
  const chill = (view, warm = .4) => { const t = view?.temp ?? 15; if (t > 9) return 0; const bite = sat((9 - t) / 16 + .18 + (view.wind || 0) * .12 + (view.flakes || 0) * .15); return sat(bite * 1.25 * (1 - warm * .92)); };

  const dice = seed => { let a = 2166136261; for (const c of String(seed)) a = Math.imul(a ^ c.charCodeAt(0), 16777619); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  /* Quien escoge. step(dt, c) → {k, name, body, L, R, feet} o null.
   * c: {ok: las manos y el cuerpo están libres, L, R: qué manos lo están, speed, talk, chill, rain, heat}. */
  function player(seed) {
    const rnd = dice(seed), one = l => l[floor(rnd() * l.length)], S = {g: null, set: '', name: '', t: 0, T: 0, k: 0, main: 'R', wait: 1 + rnd() * 7, last: '', still: 0, mood: '', warmed: false, since: 0, away: 0};
    const free = c => (c.L ? 1 : 0) + (c.R ? 1 : 0), mood = c => c.talk ? 'habla' : c.rain ? 'lluvia' : c.heat ? 'calor' : c.chill > .02 ? 'frio' : 'calma';
    const fits = (g, c) => g.hands <= free(c) && !(g.lone && free(c) > 1) && (g.walk || c.speed < .12) && c.speed < 2.4 && !(g.only > c.chill);
    // La pausa es casi todo: con mucho frío se repite cada pocos segundos; abrigado, muy de vez en cuando.
    const rest = (m, c) => (m === 'habla' ? .5 + rnd() * 2.2 : m === 'frio' ? lerp(26, 5, sat(c.chill * 1.3)) * (.6 + rnd() * .9) : m === 'calma' ? 7 + rnd() * 15 : 9 + rnd() * 13);
    function choose(c) {
      let m = mood(c); if (m === 'frio' && rnd() > .30 + c.chill * .45) m = 'calma'; const from = m === 'calma' && S.still < 2.5 ? null : SETS[m]; if (!from) return false;
      let l = Object.keys(from).filter(n => n !== S.last && fits(from[n], c)); if (m === 'frio' && c.chill < .2) l = l.filter(n => /cierra|frota|sopla/.test(n)); if (!l.length) return false;
      const n = one(l), g = from[n]; Object.assign(S, {g, set: m, name: n, last: n, t: 0, T: lerp(g.T[0], g.T[1], rnd()), k: 0, main: free(c) === 1 ? c.L ? 'L' : 'R' : rnd() < .62 ? 'R' : 'L', puffed: false}); return true;
    }
    /* Una vez por visita al fuego: se detiene, se calienta y ya. Vuelve a hacerlo si se fue de verdad, o si tras un buen rato sigue con frío. */
    const AGAIN = 45, STILL = 100; function hearth(dt, c) {
      S.since += dt; S.away = c.fire ? 0 : S.away + dt; if (S.warmed && (S.away > 4 && S.since > AGAIN || c.fire && S.since > STILL)) S.warmed = false;
      if (!c.fire || S.warmed || !c.ok || c.talk || S.still < .9 || S.set === 'lumbre' && S.g) return; if (S.g) { S.t = max(S.t, S.T); return; }
      const n = Object.keys(LUMBRE).find(n => fits(LUMBRE[n], c)); if (!n) return; const g = LUMBRE[n]; Object.assign(S, {g, set: 'lumbre', name: n, last: n, t: 0, T: lerp(g.T[0], g.T[1], rnd()), k: 0, main: free(c) === 1 ? c.L ? 'L' : 'R' : 'R', puffed: false, warmed: true, since: 0});
    }
    function step(dt, c) {
      const now = mood(c); S.still = c.ok && c.speed < .1 ? S.still + dt : 0; if (now !== S.mood) { if (now === 'habla') S.wait = min(S.wait, .4 + rnd() * .8); else if (S.mood) S.wait = max(S.wait, 1.5 + rnd() * 4); S.mood = now; }
      hearth(dt, c); if (!S.g) { if (!c.ok) return null; S.wait -= dt; if (S.wait > 0) return null; if (!choose(c)) { S.wait = 1 + rnd() * 2; return null; } }
      const g = S.g, able = c.ok && g.hands <= free(c) && (g.hands !== 1 || c[S.main]) && (g.walk || c.speed < .25) && (S.set !== 'lumbre' || !!c.fire) && (S.set === 'habla') === !!c.talk; S.t += dt; const on = able && S.t < S.T;
      S.k = min(1, max(0, S.k + dt * (on ? S.g?.ramp || 1.9 : able ? -(S.g?.ramp || 1.7) : -4.5))); if (!on && S.k <= 0) { S.g = null; S.wait = rest(now, c); return null; }
      const u = sat(S.t / (S.T + .3)), out = {k: ease(0, 1, S.k), name: S.name, set: S.set, main: S.main, side: S.main === 'L' ? 1 : -1, tilt: g.tilt || 0, body: g.body?.(S.t, u) || null, feet: g.feet ? m => g.feet(m, S.t) : null, flip: !!g.side};
      if (g.hands) for (const s of ['L', 'R']) if (g.hands === 2 || s === S.main) out[s] = g.hand(s === 'L' ? 1 : -1, S.t, u, s === S.main, c.fire);
      if (g.breath && !S.puffed && u > g.breath[0]) { S.puffed = true; out.puff = true; } return out;
    }
    return {step, state: S};
  }
  // La mano suelta tampoco está muerta: cada dedo se mueve un poco por su cuenta, y se cierra al correr.
  const loose = (t, m, speed = 0, tense = 0) => RELAX.map((c, i) => sat(c + .07 * sin(t * (.55 + i * .13) + i * 1.7 + m * 2.1) + .05 * sin(t * 1.9 + i * .9 - m) * (sin(t * .37 + m) > .55 ? 1 : 0) + .32 * ease(1.6, 3, speed) + .55 * tense));

  /* Tomar algo: la mano va, los dedos se cierran, y lo tomado se guarda en el costado o sube al pecho. grab(): lo que pasa en el momento de cerrar la mano.
   * put: al revés, la mano sale con la cosa y la deja. */
  const T = 1.05, GRASP = .46;
  function take(w, to, {grab = null, item = null, put = false, side = null, stow = 'costado', time = null} = {}) {
    if (!w || w.take) return false; const low = sat((.56 - (to[1] - w.pos[1]) / (w.height || 1.7)) / .5); w.take = {to: [...to], from: [...w.pos], u: 0, T: time || T + .35 * low, low, grab, item, put, side, stow, done: false}; return true;
  }
  // La hora la lleva el mundo, no el dibujo: aunque nadie mire, lo tomado se toma.
  function tick(w, dt) {
    const J = w?.take; if (!J) return; const far = hypot(w.pos[0] - J.from[0], w.pos[2] - J.from[2]);
    if (!J.done && (far > .7 || !/^(ground|rest)$/.test(w.mode))) { J.quit = true; } if (J.quit) { J.out = (J.out ?? 1) - dt * 5; if (J.out <= 0) w.take = null; return; }
    J.u = min(1, J.u + dt / J.T); if (!J.done && J.u >= GRASP) { J.done = true; J.grab?.(); } if (J.u >= 1) w.take = null;
  }
  // Dónde va la mano en este momento: go = 0 en el costado, 1 en la cosa; back = ya de regreso.
  const phase = J => ({k: ease(0, .16, J.u) * (1 - ease(.86, 1, J.u)) * (J.out ?? 1), go: J.u < GRASP ? ease(.03, .40, J.u) : 1 - ease(.54, .86, J.u), back: J.u >= GRASP, grip: J.put ? 1 - ease(.40, .50, J.u) * .85 : lerp(.12, .82, ease(.36, .48, J.u)), hold: J.put ? J.u > .10 && J.u < GRASP : J.u >= GRASP && J.u < .84});
  const front = (w, d = .5, h = .9) => [w.pos[0] + sin(w.yaw) * d, w.pos[1] + h, w.pos[2] + cos(w.yaw) * d];
  return {SETS, player, warmth, chill, loose, take, tick, phase, front, GRASP};
});
