/* Lumen · mundo sin cuadrícula — lo que hace la ropa contra el clima, y cuánto frío o calor siente quien la trae.
 * La regla: cuenta lo que se ve puesto. Todo sale de la ficha con la que se dibuja el cuerpo, así que vale igual para el jugador y para los vecinos.
 * Frío extremo (−18 °C o menos) y ropa de abrigo: manual de 2014. Lo demás es de la casa. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('./fh-mundo-gesto.js') : root.FHMundoGesto));
  if (node) module.exports = api;
  root.FHMundoAbrigo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Gesto) {
  'use strict';
  const {min, max, abs, hypot} = Math, clamp = (v, a, b) => min(b, max(a, v)), NONE = {type: 'ninguno'}, on = g => !!g && !!g.type && g.type !== 'ninguno';

  // Las prendas que se compran y se ponen desde la mochila. slot: una por lugar. perk: lo que se gana. look: cómo cambia la ficha.
  const cloak = (cape, color, color2) => s => ({outer: {type: 'capa', cape, color, color2, lining: '#33261c'}, ...(/esclavina|medio_manto|cuello_piel/.test(s.over?.type || '') && {over: NONE})}), adorn = (type, color, color2) => s => ({accessories: [{type, color, color2}, ...(s.accessories || []).filter(a => a.type !== type)].slice(0, 5)});
  const PIECES = Object.freeze({
    botas_nieve: {slot: 'pies', icon: 'bota', perk: 'La nieve honda no te frena', look: () => ({shoes: {type: 'bota_piel', color: '#6a5038', color2: '#d8dadd'}})},
    sandalias: {slot: 'pies', icon: 'bota', perk: 'El calor te pega menos', look: () => ({shoes: {type: 'sandalias', color: '#7a5a3a', color2: '#4a3020'}, legwear: NONE})},
    guantes: {slot: 'manos', icon: 'guante', perk: 'Lo mojado y el hielo no estorban al escalar', look: adorn('guantes', '#5a4030', '#d8cdb4')},
    bufanda: {slot: 'cuello', icon: 'bufanda', perk: 'Quita algo de frío', look: adorn('bufanda', '#8c3f35', '#d8cdb4')},
    capa: {slot: 'hombros', icon: 'capa', perk: 'La lluvia no te cala', look: cloak('capucha', '#4f5a48', '#8a6a41')},
    manto: {slot: 'hombros', icon: 'capa', perk: 'Lo que más abriga', look: cloak('piel', '#8a6a4a', '#4a3020')}
  }), WHERE = Object.freeze({pies: 'En los pies', manos: 'En las manos', cuello: 'Al cuello', hombros: 'En los hombros'});
  const piece = id => Object.prototype.hasOwnProperty.call(PIECES, id) ? PIECES[id] : null;
  // Lista limpia: solo prendas que existen y una por lugar. Lo que llega de otro aparato también pasa por aquí.
  const tidy = list => { const by = {}; for (const id of Array.isArray(list) ? list : []) { const p = typeof id === 'string' && piece(id); if (p) by[p.slot] = id; } return Object.keys(WHERE).map(s => by[s]).filter(Boolean); };
  const wear = (spec, list) => tidy(list).reduce((s, id) => ({...s, ...PIECES[id].look(s)}), spec);

  /* Lo que gana quien trae esta ropa. warm y cool van de 0 a 1.
   * snow: botas forradas; grip: guantes; dry: capa con capucha. */
  function perks(s) {
    if (!s) return {warm: .3, cool: 0, snow: false, grip: false, dry: false}; const has = t => (s.accessories || []).some(a => a.type === t), warm = Gesto.warmth(s), bare = /^(ninguna|corta|remangada|codo)$/, A = s.armor || {}; let n = 0;
    if (/^(sandalias|descalzo)$/.test(s.shoes?.type || '')) n += .35; if (!on(s.top) || s.top.type === 'sin_mangas' || bare.test(s.top.sleeve || '')) n += .3; if (/short|falda/.test(s.bottom?.type || '')) n += .2; if (!on(s.outer) && !on(s.over) && !on(s.vest)) n += .15; if (A.chest && !/^(ninguno|correas|cuero|gambeson)$/.test(A.chest)) n -= .3;
    return {warm, cool: clamp(n, 0, 1), snow: s.shoes?.type === 'bota_piel', grip: has('guantes'), dry: on(s.outer) && s.outer.cape === 'capucha'};
  }
  // De qué grados a qué grados se está a gusto así vestido. Con toda la ropa de abrigo se aguanta el frío extremo del manual.
  const range = P => [14 - 32 * P.warm, 27 + 10 * P.cool - 8 * P.warm];
  /* Lo que se siente: −1 helado, 0 a gusto, 1 sofocado. sky: el cielo. c: {inside, fire: 0 a 1, soak: 0 a 1 lo empapado, speed}. */
  function sense(sky, P, {inside = false, fire = 0, soak = 0, speed = 0} = {}) {
    let t = sky?.temp ?? 15; if (inside) t += (17 - t) * .7; else if (t < 22) t -= 4 * (sky.wind || 0); if (t < 24) t -= 9 * soak; t += 3 * clamp((speed - 1.6) / 2, 0, 1) + 16 * fire;
    const [lo, hi] = range(P); return t < lo ? -clamp((lo - t) / 15, 0, 1) : t > hi ? clamp((t - hi) / 13, 0, 1) : 0;
  }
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
      const rain = !c.inside && !P.dry ? sky.rain || 0 : 0; me.soak = c.water ? min(1, me.soak + dt * .5) : clamp(me.soak + dt * (rain * .03 - (rain > .04 ? 0 : .006 + (c.inside ? .008 : 0) + .05 * (c.fire || 0))), 0, 1);
      const to = sense(sky, P, {...c, soak: me.soak}); me.v = me.first ? to : me.v + (to - me.v) * (1 - Math.exp(-dt * .45)); me.first = false; return me.level = level(me.v, me.level);
    }}; return me;
  }
  // Qué tan cerca está de unas brasas: 1 junto a ellas, 0 a más de tres metros.
  const fire = (list, p) => max(0, ...list.map(q => abs((q[1] ?? p[1]) - p[1]) > 2 ? 0 : clamp(1.35 - hypot(q[0] - p[0], q[2] - p[2]) / 2.4, 0, 1)));
  return {PIECES, WHERE, piece, tidy, wear, perks, range, sense, level, NAMES, vigor, helps, body, fire};
});
