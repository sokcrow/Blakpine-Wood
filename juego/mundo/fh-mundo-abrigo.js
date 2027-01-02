/* Lumen · mundo sin cuadrícula — lo que hace la ropa contra el clima, y cuánto frío o calor siente quien la trae.
 * La regla: cuenta lo que se ve puesto. Todo sale de la ficha con la que se dibuja el cuerpo, así que vale igual para el jugador y para los vecinos.
 * Frío extremo (−18 °C o menos) y ropa de abrigo: manual de 2014. Lo demás es de la casa. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(...(node ? [require('./fh-mundo-gesto.js'), require('./fh-mundo-ropero.js'), require('./fh-mundo-equipo.js')] : [root.FHMundoGesto, root.FHMundoRopero, root.FHMundoEquipo])));
  if (node) module.exports = api;
  root.FHMundoAbrigo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Gesto, Ropero, Equipo) {
  'use strict';
  const {min, max, abs, floor} = Math, clamp = (v, a, b) => min(b, max(a, v)), on = g => !!g && !!g.type && g.type !== 'ninguno';

  // Las prendas están en fh-mundo-ropero. slot: una por lugar. perk: lo que se gana. look: cómo cambia la ficha. magic: lo que hace si está encantada.
  const {PIECES, WHERE} = Ropero;
  const piece = id => Object.prototype.hasOwnProperty.call(PIECES, id) && WHERE[PIECES[id].slot] ? PIECES[id] : null; // los cascos van con la armadura
  // Lista limpia: solo prendas que existen y una por lugar. Lo que llega de otro aparato también pasa por aquí.
  const tidy = list => { const by = {}; for (const id of Array.isArray(list) ? list : []) { const p = typeof id === 'string' && piece(id); if (p) by[p.slot] = id; } return Object.keys(WHERE).map(s => by[s]).filter(Boolean); };
  const wear = (spec, list) => Equipo.cover(tidy(list).reduce((s, id) => ({...s, ...PIECES[id].look(s)}), spec)); // la armadura, encima

  // Lo que dan los encantos de lo puesto. ac y save suman; dark: pies que se ven a oscuras. ties: cuántas piden sintonía.
  function gifts(list) { const g = {ac: 0, save: 0, warm: 0, cool: 0, dark: 0, ties: 0, snow: false, grip: false, stealth: false, climb: false}; for (const id of tidy(list)) { const m = PIECES[id].magic; if (!m) continue; if (m.tie && ++g.ties > Ropero.TIES) continue; for (const k in m) if (typeof m[k] === 'number') g[k] = k === 'dark' ? max(g.dark, m.dark) : g[k] + m[k]; else if (k in g) g[k] = true; } return g; }
  // Copos y soles por lugar. Cuenta solo lo más abrigador de cada lugar, y bajo una pieza de armadura no hay fresco. [copos, soles]
  const IRON = {casco: 'cabeza', pecho: 'torso', piernas: 'piernas', guantes: 'manos', botas: 'pies'};
  function places(full, list = []) {
    const s = Equipo.beneath(full), A = s.armor || {}, has = t => (s.accessories || []).some(a => t.test(a.type)), by = Object.fromEntries(tidy(list).map(id => [PIECES[id].slot, id])), out = {};
    // Lo que no es prenda de la mochila se cuenta por cómo viene en la ficha.
    const own = {
      cabeza: () => [/^(gorro_|capucha)/.test(A.helmet || '') && !full.arnes?.casco || has(/^cinta_pelo$/) ? 1 : 0, A.helmet === 'sombrero_mago' ? 1 : 0], cuello: () => [has(/^bufanda$/) ? 1 : 0, 0], manos: () => [has(/^(guantes|manoplas)$/) ? 1 : 0, 0],
      torso: () => [s.dress?.type === 'pieles' ? 2 : s.dress?.type === 'habito' || s.top?.type === 'sueter' || s.vest?.type === 'sobretunica' ? 1 : 0, !on(s.dress) && (!on(s.top) || s.top.type === 'sin_mangas') && (!A.chest || A.chest === 'ninguno') ? 1 : 0],
      hombros: () => [on(s.outer) ? s.outer.type === 'capa' ? s.outer.cape === 'piel' ? 2 : 1 : /^(pelliza|zamarra)$/.test(s.outer.type) ? 2 : 1 : s.over?.type === 'cuello_piel' ? 1 : 0, 0], piernas: () => [A.legs === 'pieles' && !full.arnes ? 1 : 0, /^(short|falda_media)$/.test(s.bottom?.type || '') ? 1 : 0], pies: () => [s.shoes?.type === 'bota_piel' ? 1 : 0, /^(sandalias|descalzo)$/.test(s.shoes?.type || '') ? 1 : 0]
    };
    for (const w in WHERE) { const id = by[w]; out[w] = id ? [Ropero.COPOS[id] || 0, Ropero.SOLES[id] || 0] : own[w]?.() || [0, 0]; }
    for (const k in IRON) { const id = full.arnes?.[k]; if (id) out[IRON[k]] = [max(out[IRON[k]][0], Equipo.snow(k, id)), 0]; } return out;
  }
  /* Lo que gana quien trae esta ropa. copos y soles: enteros; lo abrigado quita un sol por cada dos copos. por: lo de cada lugar. list: sus prendas de la mochila.
   * warm, de 0 a 1, es para los gestos de frío. snow: botas forradas; grip: guantes; dry: capa con capucha. */
  function perks(s, list = null) {
    if (!s) return {copos: 0, soles: 0, por: {}, warm: .3, snow: false, grip: false, dry: false, wax: false}; const por = places(s, list || []), G = list ? gifts(list) : null, c = Object.values(por), W = Equipo.wearing(s.arnes), fx = W?.full ? W.set.fx : {}, sum = c.reduce((n, p) => n + p[0], 0), copos = max(0, sum + (fx.copos || 0)), soles = c.reduce((n, p) => n + p[1], 0) - floor(sum / 2) + (fx.soles || 0); s = Equipo.beneath(s); const has = t => (s.accessories || []).some(a => a.type === t);
    return {copos, soles, por, warm: clamp(Gesto.warmth(s) + (G?.warm || 0) + max(0, fx.copos || 0) * .12, 0, 1), snow: s.shoes?.type === 'bota_piel' || !!G?.snow, grip: has('guantes') || !!G?.grip, dry: !!fx.wax || on(s.outer) && s.outer.cape === 'capucha', wax: !!fx.wax};
  }
  /* Los niveles: desde qué grados y cuántas piezas piden. was: el lado y nivel de antes, para no brincar en la orilla. */
  const COLD = [13.5, 1.5, -10.5], HEAT = [27.5, 37.5];
  function need(t, was = null) {
    const edge = (side, i) => was && was.side === side && was.n > i ? .7 : 0, n = COLD.filter((v, i) => t < v + edge(-1, i)).length, m = HEAT.filter((v, i) => t > v - edge(1, i)).length;
    return n ? {side: -1, n, want: n * 2, name: 'Frío ' + n} : m ? {side: 1, n: m, want: m * 2, name: 'Calor ' + m} : {side: 0, n: 0, want: 0, name: ''};
  }
  // Cuántas faltan para ese nivel, y en qué lugares se podría poner algo.
  const lack = (N, P) => N.side ? max(0, N.want - (N.side < 0 ? P.copos : P.soles)) : 0, free = P => ['cabeza', 'manos', 'pies', 'cuello', 'hombros', 'torso', 'piernas'].filter(w => !P.por[w]?.[0]);
  // De qué grados a qué grados se está a gusto así vestido.
  const range = P => [[14, 2, -10, -25][clamp(floor(P.copos / 2), 0, 3)], [27, 37, 45][clamp(floor(P.soles / 2), 0, 2)]];
  // Cuántos copos y soles más da una manera que otra. Positivo: ayuda.
  const gain = (P, Q) => ({cold: Q.copos - P.copos, heat: Q.soles - P.soles}), share = (spec, slot, list = []) => { const [cold, heat] = places(spec, list)[slot] || [0, 0]; return {cold, heat}; };
  // Los grados que se sienten. c: {inside, fire: 0 a 1, soak: 0 a 1 lo empapado, speed}.
  function felt(sky, {inside = false, fire = 0, soak = 0, speed = 0} = {}) { let t = sky?.temp ?? 15; if (inside) t += (17 - t) * .7; else if (t < 22) t -= 4 * (sky?.wind || 0); if (t < 24) t -= 9 * soak; return t + 3 * clamp((speed - 1.6) / 2, 0, 1) + 16 * fire; }
  // Lo que se siente: −1 helado, 0 a gusto, 1 sofocado. Si falta 1 se nota, si faltan 2 pega y de 3 en adelante cala.
  const PEGA = [0, .25, .53, 1], sense = (sky, P, c = {}, was = null) => { const N = need(felt(sky, c), was); return N.side * PEGA[min(3, lack(N, P))] || 0; };
  // Cuántos vidrios se encienden: 0 a gusto, 1 se nota, 2 pega, 3 cala. was: los de antes, para que no parpadee en la orilla.
  const STEPS = [.10, .38, .68]; function level(v, was = 0) { const a = abs(v), side = v < 0 ? -1 : 1, old = Math.sign(was) === side ? abs(was) : 0; let n = 0; STEPS.forEach((s, i) => { if (a > s - (old > i ? .05 : 0)) n = i + 1; }); return n ? n * side : 0; }
  const NAMES = {'-3': 'Te cala el frío', '-2': 'Frío', '-1': 'Fresco', 0: 'A gusto', 1: 'Templado', 2: 'Calor', 3: 'Te sofoca el calor'};
  // Con el último vidrio encendido el cuerpo rinde menos.
  const vigor = n => abs(n) >= 3 ? .9 : 1;
  // Lo que la ropa está haciendo por ti en este momento.
  function helps(P, {snow = false, ice = false, wet = false, rain = false} = {}) { const l = []; if (P.snow && snow) l.push({id: 'bota', text: 'Botas forradas: la nieve honda no te frena'}); if (P.grip && (ice || wet)) l.push({id: 'guante', text: `Guantes: ${ice ? 'el hielo' : 'lo mojado'} no te estorba al escalar`}); if (P.dry && rain) l.push({id: 'capa', text: 'Capa con capucha: la lluvia no te cala'}); return l; }

  /* Lo que lleva la cuenta de alguien: se empapa, se seca y el cuerpo tarda en notarlo. step() devuelve el vidrio de ahora. */
  function body() {
    const me = {v: 0, soak: 0, level: 0, first: true, step(dt, sky, P, c = {}) {
      const rain = !c.inside && !P.dry ? sky.rain || 0 : 0; me.soak = c.water && !P.wax ? min(1, me.soak + dt * .5) : clamp(me.soak + dt * (rain * .03 - (rain > .04 ? 0 : .006 + (c.inside ? .008 : 0) + .05 * (c.fire || 0))), 0, 1);
      const C = {...c, soak: me.soak}, to = sense(sky, P, C, me.band); me.band = need(felt(sky, C), me.band); me.v = me.first ? to : me.v + (to - me.v) * (1 - Math.exp(-dt * .45)); me.first = false; return me.level = level(me.v, me.level);
    }}; return me;
  }
  return {PIECES, WHERE, MAIN: Ropero.MAIN, TIES: Ropero.TIES, has: Ropero.has, piece, tidy, wear, gifts, perks, need, lack, free, range, gain, share, sense, level, NAMES, vigor, helps, body};
});
