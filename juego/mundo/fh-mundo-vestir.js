/* Lumen · mundo sin cuadrícula — vestirse y desvestirse. Cada pieza tiene su movimiento para ponérsela y otro para quitársela.
 * cover: el momento en que las manos ya la tapan; ahí, y solo ahí, aparece o se va. Mientras el cuerpo nuevo no está listo, las manos siguen amarrando.
 * Las medidas van en estaturas, desde el hueso que dice from (como en fh-mundo-gesto). Debajo siempre hay ropa: aquí nunca se quita nada que no sea armadura, abrigo o mochila. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoVestir = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {sin, PI, min, max} = Math, sat = v => min(1, max(0, v)), ease = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, k) => a + (b - a) * k, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  const ORDER = Object.freeze(['piernas', 'botas', 'pecho', 'guantes', 'casco']), FIST = [.62, .68, .74, .80, .55], OPEN = [.16, .20, .24, .30, .15], HOLD = [.42, .48, .54, .60, .40];
  // Una mano que va de punto en punto. list: [[u, p], …]; w: el reloj del vaivén, para cuando amarra.
  const path = (list, u) => { let i = 0; while (i < list.length - 2 && u > list[i + 1][0]) i++; const [a, p] = list[i], [b, q] = list[i + 1]; return mix(p, q, ease(a, b, u)); };
  const tug = (w, k = 1, f = 2.1) => sin(w * 2 * PI * f) * k;
  // En cuclillas, con el tronco hacia adelante: sirve sin silla.
  const squat = (k, lean = .5) => ({hip: [0, -.205 * k, -.045 * k], hips: [lean * .30 * k, 0, 0], spine: [lean * .55 * k, 0, 0], chest: [lean * .45 * k, 0, 0], neck: [-.10 * k, 0, 0], head: [.14 * k, 0, 0]});
  const nod = (k, x = .16) => ({neck: [x * k, 0, 0], head: [x * .8 * k, 0, 0], chest: [.05 * k, 0, 0]});
  const MOVES = {
    // Sube una pierna y luego la otra; las manos jalan desde la rodilla hasta la cintura y amarran.
    piernas: {
      pone: {T: 2.6, cover: .56, body: u => { const k = ease(0, .18, u) * (1 - ease(.50, .74, u)); return {...squat(k * .55, .95), ...(k < .02 && nod(ease(.7, .8, u) * (1 - ease(.92, 1, u)), .20))}; }, feet: (m, u) => .085 * (m > 0 ? sin(sat((u - .16) / .17) * PI) : sin(sat((u - .35) / .17) * PI)),
        hand: (m, u, w) => ({from: 'Hips', p: [.010, 0, 0].map((v, i) => v + path([[0, [.105, -.06, .09]], [.20, [.085, -.25, .135]], [.56, [.088, -.10, .125]], [.74, [.030, .015, .120]], [1, [.030, .015, .120]]], u)[i]).map((v, i) => i === 0 && u > .7 ? v + .008 * tug(w) * m : v), point: [-m * .35, -.55, .6], palm: [-m * .6, 0, -1], curl: u < .2 ? HOLD : FIST, pole: [m, -.1, -.5]})},
      quita: {T: 2.0, cover: .36, body: u => squat(ease(.20, .46, u) * (1 - ease(.78, 1, u)) * .55, .95), feet: (m, u) => .075 * (m > 0 ? sin(sat((u - .44) / .16) * PI) : sin(sat((u - .60) / .16) * PI)),
        hand: (m, u, w) => ({from: 'Hips', p: path([[0, [.040, .015, .120]], [.24, [.036 + .006 * tug(w), .010, .120]], [.58, [.088, -.24, .135]], [1, [.10, -.10, .11]]], u), point: [-m * .3, -.7, .5], palm: [-m * .6, 0, -1], curl: FIST, pole: [m, -.1, -.5]})}},
    // En cuclillas mete un pie y luego el otro, y jala la caña con las dos manos.
    botas: {
      pone: {T: 2.8, cover: .52, body: u => squat(ease(0, .22, u) * (1 - ease(.80, 1, u)), .95), feet: (m, u) => .035 * (m > 0 ? sin(sat((u - .22) / .20) * PI) : sin(sat((u - .46) / .20) * PI)),
        hand: (m, u, w) => { const pull = .030 * max(0, sin(sat((u - .28) / .44) * PI * 2.5)); return {from: m > 0 ? 'FootL' : 'FootR', p: path([[0, [.030, .20, .09]], [.24, [.030, .075, .045]], [.78, [.030, .100, .045]], [1, [.030, .22, .09]]], u).map((v, i) => i === 1 ? v + pull + (u > .5 ? .004 * tug(w) : 0) : v), point: [-m * .2, -1, .25], palm: [-m, 0, -.2], curl: FIST, pole: [m, .1, .2]}; }},
      quita: {T: 2.2, cover: .44, body: u => squat(ease(0, .22, u) * (1 - ease(.76, 1, u)), .92), feet: (m, u) => .050 * (m > 0 ? sin(sat((u - .24) / .18) * PI) : sin(sat((u - .44) / .18) * PI)),
        hand: (m, u) => ({from: m > 0 ? 'FootL' : 'FootR', p: path([[0, [.030, .20, .09]], [.22, [.022, .030, -.030]], [.66, [.022, .012, -.040]], [1, [.030, .22, .09]]], u), point: [-m * .3, -.7, -.5], palm: [-m, 0, .3], curl: HOLD, pole: [m, .1, .2]})}},
    // La pone al frente, la cierra por el costado y jala las correas.
    pecho: {
      pone: {T: 3.0, cover: .40, body: (u, w) => { const k = ease(.50, .62, u) * (1 - ease(.88, 1, u)); return {chest: [.06 * ease(.1, .3, u) * (1 - ease(.5, .7, u)), .05 * k, .035 * k], spine: [0, .05 * k, 0], ...nod(ease(.2, .4, u) * (1 - ease(.88, 1, u)), .15), shrug: .5 * ease(.25, .4, u) * (1 - ease(.45, .6, u)) + .1 * k * tug(w)}; },
        hand: (m, u, w) => ({from: 'Chest', p: path([[0, [.090, -.14, .170]], [.24, [.080, -.030, .165]], [.42, [.066, .010, .135]], [.60, [.100, -.075, .070]], [.88, [.104 + .008 * tug(w), -.080, .062]], [1, [.11, -.14, .10]]], u), point: u < .5 ? [-m * .35, .8, .1] : [-m * .5, -.15, .5], palm: [-m * .7, 0, -1], curl: u < .5 ? OPEN : FIST, pole: [m, -.6, -.35]})},
      quita: {T: 2.4, cover: .50, body: u => ({chest: [.05 * ease(.35, .5, u) * (1 - ease(.7, .95, u)), 0, 0], ...nod(ease(.05, .2, u) * (1 - ease(.75, 1, u)), .15), shrug: .7 * ease(.36, .5, u) * (1 - ease(.6, .8, u))}),
        hand: (m, u, w) => ({from: 'Chest', p: path([[0, [.11, -.12, .08]], [.14, [.104, -.075, .064]], [.32, [.100 + .006 * tug(w), -.070, .066]], [.50, [.064, .012, .138]], [.74, [.090, -.060, .190]], [1, [.095, -.15, .160]]], u), point: u < .35 ? [-m * .5, -.1, .5] : [-m * .35, .8, .15], palm: [-m * .7, 0, -1], curl: u < .35 ? FIST : HOLD, pole: [m, -.6, -.35]})}},
    // Primero uno y luego el otro; al final abre y cierra los dedos.
    guantes: {
      pone: {T: 2.4, cover: .46, body: u => nod(ease(.05, .2, u) * (1 - ease(.85, 1, u)), .20), hand: (m, u, w) => { const turn = ease(.44, .54, u), act = m > 0 ? 1 - turn : turn, test = ease(.84, .88, u), slide = .030 * sin(sat(((m > 0 ? u : u - .44) - .12) / .30) * PI); return {from: 'Chest', far: true, p: [lerp(m * .030, m * .018 - m * .030 * act, 1) + .003 * tug(w), lerp(-.055, -.048, act) - slide * act, lerp(.150, .172, act)], point: lerp(0, 1, act) > .5 ? [-m, -.05, .25] : [-m * .55, .45, .75], palm: act > .5 ? [0, -1, -.3] : [0, 1, -.2], curl: test > .5 ? [.2, .2, .2, .2, .2].map((v, i) => v + .55 * max(0, sin(w * 9 - i * .35))) : act > .5 ? FIST : OPEN, pole: [m, -1, -.2]}; }},
      quita: {T: 1.9, cover: .50, body: u => nod(ease(.05, .2, u) * (1 - ease(.85, 1, u)), .18), hand: (m, u) => { const turn = ease(.46, .56, u), act = m > 0 ? 1 - turn : turn, v = sat(((m > 0 ? u : u - .48) - .10) / .34), off = .060 * ease(.35, 1, v) * act; return {from: 'Chest', far: true, p: [m * (.016 + .020 * (1 - act)) - m * off * .4, -.052, .165 + off], point: act > .5 ? [-m, 0, .15] : [-m * .4, .15, 1], palm: act > .5 ? [0, -1, 0] : [0, 1, 0], curl: act > .5 ? [.55, .62, .8, .85, .5] : OPEN, pole: [m, -1, -.2]}; }}},
    // Dos manos, baja derecho y ajusta la barbilla.
    casco: {
      pone: {T: 2.1, cover: .46, body: (u, w) => ({neck: [.10 * ease(.25, .46, u) * (1 - ease(.5, .7, u)), 0, 0], head: [-.12 * ease(.58, .7, u) * (1 - ease(.88, 1, u)), .012 * tug(w) * ease(.6, .7, u) * (1 - ease(.85, 1, u)), 0]}),
        hand: (m, u, w) => ({from: 'Head', p: path([[0, [.085, -.22, .17]], [.26, [.072, .175, .030]], [.48, [.074, .060, .012]], [.66, [.030, -.030, .075]], [.88, [.026 + .005 * tug(w), -.034, .076]], [1, [.075, -.22, .15]]], u), point: u < .56 ? [-m * .25, 1, .05] : [-m * .6, .7, .1], palm: [-m, 0, u < .56 ? 0 : -.6], curl: u < .56 ? OPEN : HOLD, pole: [m, -.35, .15]})},
      quita: {T: 1.8, cover: .38, body: u => ({neck: [.14 * ease(.15, .4, u) * (1 - ease(.5, .8, u)), 0, 0], head: [.02, .10 * sin(sat((u - .6) / .3) * PI), 0]}),
        hand: (m, u) => ({from: 'Head', p: path([[0, [.075, -.20, .15]], [.24, [.076, .045, .010]], [.40, [.076, .070, .012]], [.58, [.078, .165, .055]], [1, [.080, -.24, .18]]], u), point: [-m * .25, 1, .1], palm: [-m, 0, 0], curl: OPEN, pole: [m, -.35, .15]})}},
    // Da la vuelta sobre los hombros y cae.
    abrigo: {
      pone: {T: 2.2, cover: .44, body: u => { const k = sin(sat((u - .12) / .5) * PI); return {spine: [0, .16 * k, 0], chest: [0, .18 * k, .04 * k], head: [0, -.14 * k, 0], shrug: .8 * ease(.42, .54, u) * (1 - ease(.62, .8, u))}; },
        hand: (m, u) => ({from: 'Neck', p: path([[0, [.11, -.20, .13]], [.28, [.135, .020, .030]], [.46, [.080, .004, .055]], [.66, [.030, -.030, .090]], [.84, [.030, -.032, .090]], [1, [.10, -.22, .12]]], u), point: u < .5 ? [-m * .3, .8, -.4] : [-m * .6, .55, 0], palm: [-m * .4, 0, -1], curl: FIST, pole: [m, -.5, .1]})},
      quita: {T: 1.8, cover: .50, body: u => ({shrug: .8 * sin(sat((u - .3) / .3) * PI), chest: [-.06 * sin(sat((u - .3) / .4) * PI), 0, 0]}),
        hand: (m, u) => ({from: 'Neck', p: path([[0, [.08, -.20, .12]], [.22, [.028, -.030, .090]], [.50, [.100, .010, .030]], [.72, [.135, -.10, -.010]], [1, [.115, -.24, .04]]], u), point: u < .4 ? [-m * .6, .55, 0] : [m * .2, -.6, -.3], palm: [-m * .4, 0, -1], curl: FIST, pole: [m, -.5, -.1]})}},
    // Un tirante, el otro y un brinco corto para acomodarla.
    mochila: {
      pone: {T: 1.9, cover: .34, body: u => { const a = sin(sat((u - .05) / .34) * PI), b = sin(sat((u - .34) / .28) * PI), j = sin(sat((u - .70) / .16) * PI); return {hip: [0, .022 * j - .018 * sin(sat((u - .62) / .09) * PI), 0], spine: [.10 * a, .14 * a - .12 * b, 0], chest: [.05 * a, .14 * a - .10 * b, .05 * a - .05 * b], shrug: .6 * j}; }, feet: (m, u) => .018 * sin(sat((u - .70) / .16) * PI),
        hand: (m, u) => { const v = m > 0 ? u : u - .22; return {from: 'Chest', p: path([[0, [.12, -.20, .05]], [.16, [.115, -.10, -.020]], [.34, [.088, .055, .055]], [.56, [.072, -.015, .092]], [.80, [.072, -.030, .092]], [1, [.11, -.17, .07]]], sat(v)), point: [-m * .2, .7, -.35], palm: [-m * .5, 0, -1], curl: FIST, pole: [m, -.7, -.3]}; }},
      quita: {T: 1.5, cover: .56, body: u => { const a = sin(sat((u - .12) / .36) * PI), b = sin(sat((u - .42) / .44) * PI); return {spine: [.08 * b, -.12 * a + .16 * b, 0], chest: [0, -.10 * a + .12 * b, -.06 * a + .05 * b], shrug: .5 * a}; },
        hand: (m, u) => { const v = m > 0 ? u + .10 : u - .08; return {from: 'Chest', p: path([[0, [.11, -.16, .08]], [.22, [.070, .010, .092]], [.44, [.108, .030, .040]], [.64, [.130, -.12, -.030]], [1, [.11, -.22, .05]]], sat(v)), point: [-m * .2, v < .45 ? .7 : -.7, -.2], palm: [-m * .5, 0, -1], curl: FIST, pole: [m, -.6, -.35]}; }}},
    // Quien ayuda: detrás de ti, cierra las correas de la espalda. Sigue hasta que se le diga.
    ayuda: {
      pone: {T: 2.4, cover: 1, loop: true, body: (u, w) => ({spine: [.10, .02 * tug(w, 1, .4), 0], ...nod(1, .16)}), hand: (m, u, w) => ({from: 'Chest', p: [.055 + .012 * tug(w + m * .12, 1, .9), -.050 - .030 * sin(w * 1.3 + m), .215 + .012 * tug(w + m * .2, 1, .9)], point: [-m * .4, .15, 1], palm: [-m, 0, 0], curl: [.45, .5, .62, .7, .45], pole: [m * .8, -1, -.2]})}}
  };
  MOVES.ayuda.quita = MOVES.ayuda.pone;
  const of = (part, off) => MOVES[part]?.[off ? 'quita' : 'pone'] || null, time = (part, off) => of(part, off)?.T || 0;
  const begin = (part, off = false) => of(part, off) ? {part, off: !!off, t: 0, w: 0, k: 0, T: time(part, off), cover: of(part, off).cover, done: false, over: false} : null;
  /* Un paso. ready: ya se puede cambiar lo que se ve. Sin eso, las manos se quedan en el amarre. Devuelve true en el momento justo del cambio. */
  function step(v, dt, ready = true) {
    if (!v || v.over) return false; v.w += dt; const g = of(v.part, v.off); if (v.out) { v.k = max(0, v.k - dt * 5); v.over = v.k <= 0; return false; }
    v.k = min(1, v.k + dt * 4.5); if (g.loop) { v.t = (v.t + dt) % v.T; return false; } const at = v.cover * v.T, next = v.t + dt; if (!v.done && next >= at) { v.t = at; if (!ready) return false; v.done = true; return true; }
    v.t = min(v.T, next); if (v.t >= v.T) v.out = true; return false;
  }
  const stop = v => { if (v) v.out = true; };
  // Lo que entiende el cuerpo (fh-mundo-cuerpo), igual que un gesto suelto.
  function pose(v) { if (!v || v.over) return null; const g = of(v.part, v.off), u = sat(v.t / v.T), k = ease(0, 1, v.k); return {k, name: v.part, set: 'viste', main: 'R', side: -1, tilt: 0, flip: false, body: g.body?.(u, v.w) || null, feet: g.feet ? m => max(0, g.feet(m, u)) : null, L: g.hand(1, u, v.w), R: g.hand(-1, u, v.w)}; }
  // En qué orden: piernas, botas, pecho, guantes y casco; para quitarse, al revés.
  const order = (slots, off = false) => { const l = ORDER.filter(s => slots.includes(s)); return off ? l.reverse() : l; };
  return {ORDER, MOVES, of, time, begin, step, stop, pose, order};
});
