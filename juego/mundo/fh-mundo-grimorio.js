/* Lumen · mundo sin cuadrícula — qué conjuros tiene cada quien y para qué sirven fuera de combate. Solo reglas: aquí no se dibuja.
 * Los de pelea son los de fh-mundo-duelo (mismos números). Los demás abren, alumbran o curan. Regla de la casa donde el manual deja hueco:
 * se tiene todo lo de su clase hasta el nivel de espacio que ya alcanza. Alcances en pies, los del SRD. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(typeof module === 'object' && module.exports ? require('./fh-mundo-duelo.js') : root.FHMundoDuelo));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoGrimorio = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (D) {
  'use strict';
  const {hypot, abs} = Math, FT = D.FT;
  // blanco: 'persona' (alguien o tú), 'puerta', 'lugar' (un punto o tú) o 'dano' (alguien o un punto). dano: es agresión si alcanza a alguien.
  const OWN = {
    luz: {name: 'Luz', level: 0, tone: 'radiante', shape: 'curar', reach: 5, blanco: 'lugar', self: true, use: 'Alumbra donde la pongas durante una hora.', who: ['bard', 'cleric', 'sorcerer', 'wizard', 'artificer'], race: ['aasimar']},
    mano: {name: 'Mano de mago', level: 0, tone: 'fuerza', shape: 'rayo', reach: 30, blanco: 'puerta', use: 'Abre o cierra de lejos una puerta sin llave.', who: ['bard', 'sorcerer', 'warlock', 'wizard', 'artificer']},
    taumaturgia: {name: 'Taumaturgia', level: 0, tone: 'radiante', shape: 'onda', reach: 30, blanco: 'lugar', use: 'Abre o cierra de golpe una puerta sin llave, o hace tronar tu voz.', who: ['cleric'], race: ['moonfae']},
    abrir: {name: 'Apertura', level: 2, tone: 'fuerza', shape: 'rayo', reach: 60, blanco: 'puerta', use: 'Quita la llave de una puerta. El golpe se oye muy lejos.', who: ['bard', 'sorcerer', 'wizard']},
    palabra: {name: 'Palabra curativa', level: 1, tone: 'curar', shape: 'curar', reach: 60, blanco: 'persona', self: true, heal: true, dice: [1, 4], use: 'Cura a quien veas, aunque esté lejos.', who: ['bard', 'cleric', 'druid']}
  };
  // Para qué sirve fuera de pelea cada uno de los de combate.
  const FIGHT = {
    escarcha: 'Daña y frena a alguien.', helado: 'Daña a alguien.', llama: 'Daña a alguien.', acido: 'Daña a quien esté junto al punto.', misil: 'Tres dardos que no fallan.',
    trueno: 'Estruendo a tu alrededor. Se oye en toda la calle.', cono: 'Abanico de fuego frente a ti. Enciende y espanta.', curar: 'Cura tocando: a ti o a quien tengas al lado.', bola: 'Explosión de fuego. Alcanza a todos los que estén cerca del punto.', relampago: 'Rayo en línea: a todo lo que cruce.'
  };
  function entry(id) {
    const own = OWN[id]; if (own) return {id, harm: false, ...own};
    const s = D.SPELLS[id]; if (!s) return null;
    // Alcance: los de área que salen de ti miden su forma; los demás, su alcance.
    const reach = s.cone || (s.ring ? s.ring : s.line || s.reach);
    return {id, level: s.level, reach, harm: !s.heal, heal: !!s.heal, dice: s.dice, self: !!(s.heal || s.ring), blanco: s.heal ? 'persona' : 'dano', use: FIGHT[id] || s.use || '', ...(s.name && {name: s.name}), ...(s.plus && {plus: s.plus}), ...(s.bonus && {quick: true})};
  }
  // Los conjuros que tiene esta ficha, trucos primero.
  function of(h) {
    const level = D.levelOf(h), slots = D.slotsOf(h.classId, level, D.subOf(h)).length;
    const mine = D.chosen?.(h), own = Object.keys(OWN).filter(k => { const s = OWN[k]; if (mine && !mine.has(k)) return !!s.race?.includes(h.speciesId); if (k === 'palabra' && D.SPELLS['healing-word']) return false; return s.race?.includes(h.speciesId) || s.who.includes(D.listOf(h)) && (!s.level || slots >= s.level); });
    return [...D.spellsOf(h), ...own].map(entry).sort((a, b) => a.level - b.level);
  }
  /* A quiénes alcanza un conjuro lanzado desde «from» (pies del lanzador) hacia «to». people: [{pos, who}]. Los de área no distinguen. */
  function reached(id, from, to, people) {
    const s = D.SPELLS[id]; if (!s || s.heal) return [];
    const f = [to[0] - from[0], to[2] - from[2]], l = hypot(...f) || 1, n = [f[0] / l, f[1] / l];
    const rel = p => { const x = p[0] - from[0], z = p[2] - from[2]; return {r: hypot(x, z), a: x * n[0] + z * n[1], b: abs(x * n[1] - z * n[0])}; };
    return people.filter(({pos}) => {
      const level = abs(pos[1] - from[1]) < 2.5;
      if (s.area) return hypot(pos[0] - to[0], pos[2] - to[2]) < s.area + .35 && abs(pos[1] - to[1]) < 2.5;
      const r = rel(pos);
      if (s.cone) return level && r.r < s.cone * FT + .4 && r.a > r.r * .86;
      if (s.ring) return level && r.r < s.ring * FT * .75 && r.a > -.2;
      if (s.line) return level && r.a > 0 && r.r < s.line * FT && r.b < .95;
      return false;
    }).map(v => v.who);
  }
  // Cuánto cura fuera de pelea.
  const heal = (s, mod, roll) => { let n = 0; for (let i = 0; i < s.dice[0]; i++) n += roll(s.dice[1]); return Math.max(1, n + (s.plus || 0) + mod); };
  return {OWN, entry, of, reached, heal};
});
