/* Lumen · mundo sin cuadrícula — el combate por turnos, solo reglas: iniciativa, acciones, tiradas y daño. Aquí no se dibuja ni se camina.
 * Las hojas salen del SRD 5.1 (CC-BY-4.0); una prueba las compara con el bestiario completo, que no se carga en el teléfono.
 * Esqueleto, zombi, ghoul y momia traen la ficha del Motor de personajes, del SRD 5.2.1 (Wizards of the Coast LLC, CC-BY-4.0, https://www.dndbeyond.com/srd), traducida y adaptada.
 * Crítico de la casa, igual que en Blakpine: los dados al máximo, más una tirada, más el modificador una vez. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(...(node ? [require('../rules/dnd/fh-dnd-rules.js'), require('../rules/dnd/fh-dnd-starting-equipment.js'), require('../rules/dnd/fh-dnd-goap.js')] : [root.FHDndRules, root.FHDndStartingEquipment, root.FHDndGoap])));
  if (node) module.exports = api;
  root.FHMundoDuelo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Rules, Gear, Goap) {
  'use strict';
  const {floor, max, min, ceil} = Math, FT = .3048, mod = v => floor(((v ?? 10) - 10) / 2), SLACK = .55; // SLACK: lo que ocupan los dos cuerpos, en metros
  // Sin flechas, el arco sirve para pegar: arma improvisada, 1d4 y fuerza, sin competencia.
  const improvised = h => arm('golpe', 'Golpe con el arma', mod(h.str), 1, 4, mod(h.str), 'contundente', {str: true, wears: true});
  const arm = (id, name, bonus, count, die, plus, type, more = {}) => Object.freeze({id, name, bonus, count, die, mod: plus, type, reach: 5, ...more});
  // reach: pies que alcanza. far: pies a los que llega con desventaja. times: cuántas veces por acción.
  const FOES = Object.freeze({
    commoner: {hp: 4, ac: 10, dex: 10, con: 10, int: 10, cr: 0, xp: 10, attacks: [arm('garrote', 'Garrote', 2, 1, 4, 0, 'contundente')]},
    guard: {hp: 11, ac: 16, dex: 12, con: 12, int: 10, cr: .125, xp: 25, attacks: [arm('lanza', 'Lanza', 3, 1, 6, 1, 'perforante'), arm('lanza-tiro', 'Lanza arrojada', 3, 1, 6, 1, 'perforante', {ranged: true, reach: 20, far: 60})]},
    'tribal-warrior': {hp: 11, ac: 12, dex: 11, con: 12, int: 8, cr: .125, xp: 25, pack: true, attacks: [arm('lanza', 'Lanza', 3, 1, 6, 1, 'perforante'), arm('lanza-tiro', 'Lanza arrojada', 3, 1, 6, 1, 'perforante', {ranged: true, reach: 20, far: 60})]},
    scout: {hp: 16, ac: 13, dex: 14, con: 12, int: 11, cr: .5, xp: 100, attacks: [arm('espada', 'Espada corta', 4, 1, 6, 2, 'perforante', {times: 2}), arm('arco', 'Arco largo', 4, 1, 8, 2, 'perforante', {ranged: true, reach: 150, far: 600, times: 2})]},
    berserker: {hp: 67, ac: 13, dex: 12, con: 17, int: 9, cr: 2, xp: 450, reckless: true, attacks: [arm('hacha', 'Gran hacha', 5, 1, 12, 3, 'cortante')]},
    orc: {hp: 15, ac: 13, dex: 12, con: 16, int: 7, cr: .5, xp: 100, rush: true, attacks: [arm('hacha', 'Gran hacha', 5, 1, 12, 3, 'cortante'), arm('jabalina', 'Jabalina', 5, 1, 6, 3, 'perforante', {ranged: true, reach: 30, far: 120})]},
    // Los de las cuevas, con los números de sus hojas de 5e (2014).
    kobold: {hp: 5, ac: 12, dex: 15, con: 9, int: 8, cr: .125, xp: 25, pack: true, attacks: [arm('daga', 'Daga', 4, 1, 4, 2, 'perforante'), arm('honda', 'Honda', 4, 1, 4, 2, 'contundente', {ranged: true, reach: 30, far: 120})]},
    goblin: {hp: 7, ac: 15, dex: 14, con: 10, int: 10, cr: .25, xp: 50, attacks: [arm('cimitarra', 'Cimitarra', 4, 1, 6, 2, 'cortante'), arm('arco', 'Arco corto', 4, 1, 6, 2, 'perforante', {ranged: true, reach: 80, far: 320})]},
    // Los muertos del motor. weak: le duele el doble; immune: no le hace nada; grit: fortaleza de muerto viviente.
    skeleton: {hp: 13, ac: 14, str: 10, dex: 16, con: 15, int: 6, wis: 8, cha: 5, cr: .25, xp: 50, weak: ['contundente'], immune: ['veneno'], attacks: [arm('espada', 'Espada corta', 5, 1, 6, 3, 'perforante'), arm('arco', 'Arco corto', 5, 1, 6, 3, 'perforante', {ranged: true, reach: 80, far: 320})]},
    zombie: {hp: 15, ac: 8, str: 13, dex: 6, con: 16, int: 3, wis: 6, cha: 5, cr: .25, xp: 50, speed: 20, immune: ['veneno'], grit: true, attacks: [arm('golpe', 'Golpe', 3, 1, 8, 1, 'contundente')]},
    ghoul: {hp: 22, ac: 12, str: 13, dex: 15, con: 10, int: 7, wis: 10, cha: 6, cr: 1, xp: 200, immune: ['veneno'], attacks: [arm('mordisco', 'Mordisco', 4, 1, 6, 2, 'perforante', {times: 2, also: [1, 6, 'necrótico']}), arm('garra', 'Garra', 4, 1, 4, 2, 'cortante', {state: {name: 'held', stat: 'con', dc: 10}})]},
    mummy: {hp: 58, ac: 11, str: 16, dex: 8, con: 15, int: 6, wis: 12, cha: 12, cr: 3, xp: 700, speed: 20, glare: 11, saves: ['wis'], weak: ['fuego'], immune: ['necrótico', 'veneno'], attacks: [arm('puno', 'Puño putrefacto', 5, 1, 10, 3, 'contundente', {times: 2, also: [3, 6, 'necrótico'], state: {name: 'cursed'}})]},
    bugbear: {hp: 27, ac: 16, dex: 14, con: 13, int: 8, cr: 1, xp: 200, attacks: [arm('lucero', 'Lucero del alba', 4, 2, 8, 2, 'perforante')]},
    hobgoblin: {hp: 11, ac: 18, dex: 12, con: 12, int: 10, cr: .5, xp: 100, attacks: [arm('espada', 'Espada larga', 3, 1, 8, 1, 'cortante'), arm('arco', 'Arco largo', 3, 1, 8, 1, 'perforante', {ranged: true, reach: 150, far: 600})]},
    drow: {hp: 13, ac: 15, dex: 14, con: 10, int: 11, cr: .25, xp: 50, attacks: [arm('espada', 'Espada corta', 4, 1, 6, 2, 'perforante'), arm('ballesta', 'Ballesta de mano', 4, 1, 6, 2, 'perforante', {ranged: true, reach: 30, far: 120})]},
    duergar: {hp: 26, ac: 16, dex: 11, con: 14, int: 11, cr: 1, xp: 200, attacks: [arm('pico', 'Pico de guerra', 4, 1, 8, 2, 'perforante'), arm('jabalina', 'Jabalina', 4, 1, 6, 2, 'perforante', {ranged: true, reach: 30, far: 120})]},
    grimlock: {hp: 11, ac: 11, dex: 12, con: 12, int: 9, cr: .25, xp: 50, attacks: [arm('garrote', 'Garrote de hueso', 5, 1, 4, 3, 'contundente')]},
    lizardfolk: {hp: 22, ac: 15, dex: 10, con: 13, int: 7, cr: .5, xp: 100, attacks: [arm('garrote', 'Garrote pesado', 4, 1, 6, 2, 'contundente', {times: 2}), arm('jabalina', 'Jabalina', 4, 1, 6, 2, 'perforante', {ranged: true, reach: 30, far: 120})]},
    cultist: {hp: 9, ac: 12, dex: 12, con: 10, int: 10, cr: .125, xp: 25, attacks: [arm('cimitarra', 'Cimitarra', 3, 1, 6, 1, 'cortante')]},
    'cult-fanatic': {hp: 22, ac: 13, dex: 14, con: 12, int: 10, cr: 2, xp: 450, attacks: [arm('daga', 'Daga', 4, 1, 4, 2, 'perforante', {times: 2})]},
    ghast: {hp: 36, ac: 13, dex: 17, con: 10, int: 11, cr: 2, xp: 450, attacks: [arm('garras', 'Garras', 5, 2, 6, 3, 'cortante')]},
    shadow: {hp: 16, ac: 12, dex: 14, con: 13, int: 6, cr: .5, xp: 100, attacks: [arm('toque', 'Toque helado', 4, 2, 6, 2, 'necrótico')]},
    specter: {hp: 22, ac: 12, dex: 14, con: 11, int: 10, cr: 1, xp: 200, attacks: [arm('toque', 'Drenar vida', 4, 3, 6, 0, 'necrótico')]},
    wight: {hp: 45, ac: 14, dex: 14, con: 16, int: 10, cr: 3, xp: 700, attacks: [arm('espada', 'Espada larga', 4, 1, 8, 2, 'cortante', {times: 2}), arm('arco', 'Arco largo', 4, 1, 8, 2, 'perforante', {ranged: true, reach: 150, far: 600, times: 2})]},
    ogre: {hp: 59, ac: 11, dex: 8, con: 16, int: 5, cr: 2, xp: 450, attacks: [arm('garrote', 'Gran garrote', 6, 2, 8, 4, 'contundente'), arm('jabalina', 'Jabalina', 6, 2, 6, 4, 'perforante', {ranged: true, reach: 30, far: 120})]},
    troll: {hp: 84, ac: 15, dex: 13, con: 20, int: 7, cr: 5, xp: 1800, attacks: [arm('garras', 'Garras', 7, 2, 6, 4, 'cortante', {times: 2})]},
    minotaur: {hp: 76, ac: 14, dex: 11, con: 16, int: 6, cr: 3, xp: 700, attacks: [arm('hacha', 'Gran hacha', 6, 2, 12, 4, 'cortante')]},
    gargoyle: {hp: 52, ac: 15, dex: 11, con: 16, int: 6, cr: 2, xp: 450, attacks: [arm('garras', 'Garras', 4, 1, 6, 2, 'cortante', {times: 2})]},
    // Las bestias. also: daño que va junto con el golpe; save: lo que se resiste con una salvación; reel: pies desde los que jala.
    'giant-spider': {hp: 26, ac: 14, dex: 16, con: 12, int: 2, cr: 1, xp: 200, attacks: [arm('mordida', 'Mordida', 5, 1, 8, 3, 'perforante', {save: {stat: 'con', dc: 11, count: 2, die: 8, type: 'veneno', half: true}})]},
    'gelatinous-cube': {hp: 84, ac: 6, dex: 3, con: 20, int: 1, cr: 2, xp: 450, speed: 15, attacks: [arm('seudopodo', 'Seudópodo', 4, 3, 6, 0, 'ácido')]},
    mimic: {hp: 58, ac: 12, dex: 12, con: 15, int: 5, cr: 2, xp: 450, speed: 15, resist: ['ácido'], attacks: [arm('mordida', 'Mordida', 5, 1, 8, 3, 'perforante', {also: [1, 8, 'ácido']})]},
    otyugh: {hp: 114, ac: 14, dex: 11, con: 19, int: 6, cr: 5, xp: 1800, attacks: [arm('mordida', 'Mordida', 6, 2, 8, 3, 'perforante'), arm('tentaculo', 'Tentáculo', 6, 1, 8, 3, 'contundente', {reach: 10, times: 2, also: [1, 8, 'perforante']})]},
    chuul: {hp: 93, ac: 16, dex: 10, con: 16, int: 5, cr: 4, xp: 1100, resist: ['veneno'], attacks: [arm('tenaza', 'Tenaza', 6, 2, 6, 4, 'contundente', {reach: 10, times: 2})]},
    cloaker: {hp: 78, ac: 14, dex: 15, con: 12, int: 13, cr: 8, xp: 3900, speed: 40, attacks: [arm('mordida', 'Mordida', 6, 2, 6, 3, 'perforante'), arm('cola', 'Cola', 6, 1, 8, 3, 'cortante', {reach: 10})]},
    xorn: {hp: 73, ac: 19, dex: 10, con: 22, int: 11, cr: 5, xp: 1800, speed: 20, resist: ['perforante', 'cortante'], attacks: [arm('garras', 'Garras', 6, 1, 6, 3, 'cortante', {times: 3}), arm('mordida', 'Mordida', 6, 3, 6, 3, 'perforante')]},
    'rust-monster': {hp: 27, ac: 14, dex: 12, con: 13, int: 2, cr: .5, xp: 100, speed: 40, attacks: [arm('mordida', 'Mordida', 3, 1, 8, 1, 'perforante')]},
    roper: {hp: 93, ac: 20, dex: 8, con: 17, int: 7, cr: 5, xp: 1800, speed: 10, reel: 50, attacks: [arm('mordida', 'Mordida', 7, 4, 8, 4, 'perforante')]},
    'gibbering-mouther': {hp: 67, ac: 9, dex: 8, con: 16, int: 3, cr: 2, xp: 450, speed: 10, attacks: [arm('mordidas', 'Mordidas', 2, 5, 6, 0, 'perforante')]},
    darkmantle: {hp: 22, ac: 11, dex: 12, con: 13, int: 2, cr: .5, xp: 100, attacks: [arm('aplastar', 'Aplastar', 5, 1, 6, 3, 'contundente')]},
    grick: {hp: 27, ac: 14, dex: 14, con: 11, int: 3, cr: 2, xp: 450, resist: ['perforante', 'cortante', 'contundente'], attacks: [arm('tentaculos', 'Tentáculos', 4, 2, 6, 2, 'cortante')]},
    'giant-rat': {hp: 7, ac: 12, dex: 15, con: 11, int: 2, cr: .125, xp: 25, pack: true, attacks: [arm('mordida', 'Mordida', 4, 1, 4, 2, 'perforante')]},
    'giant-crab': {hp: 13, ac: 15, dex: 15, con: 11, int: 1, cr: .125, xp: 25, attacks: [arm('tenaza', 'Tenaza', 3, 1, 6, 1, 'contundente')]},
    'swarm-of-rats': {hp: 24, ac: 10, dex: 11, con: 9, int: 2, cr: .25, xp: 50, swarm: true, resist: ['perforante', 'cortante', 'contundente'], attacks: [arm('mordidas', 'Mordidas', 2, 2, 6, 0, 'perforante')]},
    'swarm-of-bats': {hp: 22, ac: 12, dex: 15, con: 10, int: 2, cr: .25, xp: 50, swarm: true, resist: ['perforante', 'cortante', 'contundente'], attacks: [arm('mordidas', 'Mordidas', 4, 2, 4, 0, 'perforante')]},
    'black-bear': {hp: 19, ac: 11, dex: 10, con: 14, int: 2, cr: .5, xp: 100, speed: 40, attacks: [arm('garras', 'Garras', 3, 2, 4, 2, 'cortante', {times: 2})]},
    'brown-bear': {hp: 34, ac: 11, dex: 10, con: 16, int: 2, cr: 1, xp: 200, speed: 40, attacks: [arm('garras', 'Garras', 5, 2, 6, 4, 'cortante', {times: 2})]},
    'ochre-jelly': {hp: 45, ac: 8, dex: 6, con: 14, int: 2, cr: 2, xp: 450, speed: 10, resist: ['ácido'], splits: ['cortante', 'relámpago'], attacks: [arm('seudopodo', 'Seudópodo', 4, 2, 6, 2, 'contundente', {also: [1, 6, 'ácido']})]},
    'black-pudding': {hp: 85, ac: 7, dex: 5, con: 16, int: 1, cr: 4, xp: 1100, speed: 20, rusts: true, attacks: [arm('seudopodo', 'Seudópodo', 5, 1, 6, 3, 'contundente', {also: [4, 8, 'ácido']})]},
    wolf: {hp: 11, ac: 13, dex: 15, con: 12, int: 3, cr: .25, xp: 50, speed: 40, pack: true, attacks: [arm('mordida', 'Mordida', 4, 2, 4, 2, 'perforante')]},
    'giant-bat': {hp: 22, ac: 13, dex: 16, con: 11, int: 2, cr: .25, xp: 50, speed: 60, attacks: [arm('mordida', 'Mordida', 4, 1, 6, 2, 'perforante')]},
    stirge: {hp: 2, ac: 14, dex: 16, con: 11, int: 2, cr: .125, xp: 25, speed: 40, attacks: [arm('trompa', 'Chupar sangre', 5, 1, 4, 3, 'perforante')]},
    'violet-fungus': {hp: 18, ac: 5, dex: 1, con: 10, int: 1, cr: .25, xp: 50, speed: 5, attacks: [arm('toque', 'Toque putrefacto', 2, 1, 8, 0, 'necrótico', {reach: 10, times: 2})]},
    'gray-ooze': {hp: 22, ac: 8, dex: 6, con: 16, int: 1, cr: .5, xp: 100, speed: 10, rusts: true, resist: ['ácido', 'frío', 'fuego'], attacks: [arm('seudopodo', 'Seudópodo', 3, 1, 6, 1, 'contundente', {also: [2, 6, 'ácido']})]},
    'giant-lizard': {hp: 19, ac: 12, dex: 12, con: 13, int: 2, cr: .25, xp: 50, attacks: [arm('mordida', 'Mordida', 4, 1, 8, 2, 'perforante')]},
    'giant-frog': {hp: 18, ac: 11, dex: 13, con: 11, int: 2, cr: .25, xp: 50, attacks: [arm('mordida', 'Mordida', 3, 1, 6, 1, 'perforante')]},
    'giant-wolf-spider': {hp: 11, ac: 13, dex: 16, con: 13, int: 3, cr: .25, xp: 50, speed: 40, attacks: [arm('mordida', 'Mordida', 3, 1, 6, 1, 'perforante', {save: {stat: 'con', dc: 11, count: 2, die: 6, type: 'veneno', half: true}})]},
    'giant-fire-beetle': {hp: 4, ac: 13, dex: 10, con: 12, int: 1, cr: 0, xp: 10, attacks: [arm('mordida', 'Mordida', 1, 1, 6, -1, 'cortante')]},
    'giant-centipede': {hp: 4, ac: 13, dex: 14, con: 12, int: 1, cr: .25, xp: 50, attacks: [arm('mordida', 'Mordida', 4, 1, 4, 2, 'perforante', {save: {stat: 'con', dc: 11, count: 3, die: 6, type: 'veneno'}})]},
    'bandit-captain': {hp: 65, ac: 15, dex: 16, con: 14, int: 14, cr: 2, xp: 450, attacks: [arm('cimitarra', 'Cimitarra', 5, 1, 6, 3, 'cortante', {times: 2}), arm('daga', 'Daga', 5, 1, 4, 3, 'perforante', {ranged: true, reach: 20, far: 60})]},
    bandit: {hp: 11, ac: 12, dex: 12, con: 12, int: 10, cr: .125, xp: 25, attacks: [arm('cimitarra', 'Cimitarra', 3, 1, 6, 1, 'cortante'), arm('ballesta', 'Ballesta ligera', 3, 1, 8, 1, 'perforante', {ranged: true, reach: 80, far: 320})]},
    veteran: {hp: 58, ac: 17, dex: 13, con: 14, int: 10, cr: 3, xp: 700, attacks: [arm('espada', 'Espada larga', 5, 1, 8, 3, 'cortante', {times: 2}), arm('ballesta', 'Ballesta pesada', 3, 1, 10, 1, 'perforante', {ranged: true, reach: 100, far: 400})]}
  });

  // ---- quien juega
  const TYPES = {slashing: 'cortante', piercing: 'perforante', bludgeoning: 'contundente'}, FULL = new Set(['bard', 'cleric', 'druid', 'sorcerer', 'wizard']), HALF = new Set(['paladin', 'ranger', 'artificer']), TWICE = new Set(['fighter', 'barbarian', 'paladin', 'ranger', 'monk']);
  const CAST = {wizard: 'int', artificer: 'int', cleric: 'wis', druid: 'wis', ranger: 'wis', bard: 'cha', sorcerer: 'cha', warlock: 'cha', paladin: 'cha'};
  const SLOTS = [[2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1]];
  // El nivel sale de la ficha; las de prueba solo traen su bono de competencia.
  const levelOf = h => max(1, min(20, h.level || ({2: 1, 3: 5, 4: 9, 5: 13, 6: 17})[h.prof || 2] || 1));
  // Quién lanza: completos, medios (paladín y explorador desde el 2), el brujo con su pacto y dos arquetipos desde el 3 con la lista del mago.
  const subOf = h => h.subclassId || h.progression?.subclassId || '', third = (classId, sub) => classId === 'fighter' && sub === 'eldritch-knight' || classId === 'rogue' && sub === 'arcane-trickster', listOf = h => third(h.classId, subOf(h)) ? 'wizard' : h.classId;
  function slotsOf(classId, level, sub = '') { if (FULL.has(classId)) return SLOTS[level - 1].slice(); if (HALF.has(classId)) return level < 2 && classId !== 'artificer' ? [] : SLOTS[ceil(level / 2) - 1].slice(); if (third(classId, sub)) return level < 3 ? [] : SLOTS[ceil(level / 3) - 1].slice(); if (classId === 'warlock') { const s = Array(min(5, ceil(level / 2))).fill(0); s[s.length - 1] = level < 2 ? 1 : level < 11 ? 2 : level < 17 ? 3 : 4; return s; } return []; }
  /* La hoja de combate de un personaje: PG, ataques y lo que su clase sabe hacer peleando. */
  function hero(h) {
    const level = levelOf(h), cls = Rules.classes[h.classId] || Rules.classes.fighter, con = h.con ?? 14, C = mod(con), prof = h.prof || Rules.proficiency(level), S = mod(h.str), D = mod(h.dex), half = floor(cls.hitDie / 2) + 1;
    const w = Gear.weapons[h.weaponId] || {die: 1, ability: 'str', type: 'bludgeoning', range: 5, bare: true}, A = w.ability === 'dex' ? D : w.ability === 'finesse' ? max(S, D) : S, ranged = w.range > 10, monk = h.classId === 'monk', die = w.bare && monk ? [4, 6, 8, 10][floor((level + 1) / 6)] || 10 : w.die;
    const attacks = [arm('arma', w.bare ? 'Puño' : 'Arma', (w.bare && monk ? max(S, D) : A) + prof, w.count || 1, die, w.bare && monk ? max(S, D) : A, TYPES[w.type] || 'contundente', {...(!w.bare && !ranged && {wears: true}), reach: w.range || 5, ranged, ...(ranged && {far: w.range * 4}), str: w.ability === 'str' || w.ability === 'finesse' && S > D, fine: w.ability === 'finesse' || ranged, times: TWICE.has(h.classId) && level >= 5 ? h.classId === 'fighter' && level >= 11 ? 3 : 2 : 1})];
    const key = third(h.classId, subOf(h)) ? 'int' : CAST[h.classId], K = mod(h[key] ?? 14);
    return {level, prof, elf: /^(elf|drow)$/.test(h.speciesId || ''), max: max(1, cls.hitDie + C + (level - 1) * max(1, half + C)), hitDie: cls.hitDie, con, dex: h.dex ?? 10, int: h.int ?? 10, str: h.str ?? 10, wis: h.wis ?? 10, speed: h.speed || 30, attacks, saves: cls.saves, slots: slotsOf(h.classId, level, subOf(h)), medicine: mod(h.wis) + (h.medicine ? prof : 0), spell: key ? {key, mod: K, bonus: K + prof, dc: 8 + K + prof} : null,
      sneak: h.classId === 'rogue' ? ceil(level / 2) : 0, bare: h.classId === 'barbarian' ? 10 + D + C : monk ? 10 + D + mod(h.wis) : 10 + D, powers: Object.keys(POWERS).filter(k => POWERS[k].who === h.classId && level >= (POWERS[k].from || 1))};
  }
  // Lo que cada clase hace con su acción adicional, y cuántas veces. rest: 'corto' o 'largo', cuándo vuelve.
  const POWERS = Object.freeze({
    aliento: {who: 'fighter', name: 'Segundo aliento', icon: 'curar', bonus: true, uses: 1, rest: 'corto'}, impetu: {who: 'fighter', from: 2, name: 'Ímpetu', icon: 'rayo', uses: 1, rest: 'corto'},
    furia: {who: 'barbarian', name: 'Furia', icon: 'fuego', bonus: true, uses: 3, rest: 'largo'}, carrera: {who: 'rogue', from: 2, name: 'Correr', icon: 'pie', bonus: true}, zafar: {who: 'rogue', from: 2, name: 'Destrabarse', icon: 'pasar', bonus: true},
    manos: {who: 'paladin', name: 'Imponer las manos', icon: 'curar', uses: 1, rest: 'largo'}, castigo: {who: 'paladin', from: 2, name: 'Castigo divino', icon: 'radiante', slot: 1}, marca: {who: 'ranger', from: 2, name: 'Marca del cazador', icon: 'foco', bonus: true, slot: 1}, maleficio: {who: 'warlock', name: 'Maleficio', icon: 'necrotico', bonus: true, slot: 1},
    rafaga: {who: 'monk', from: 2, name: 'Ráfaga de golpes', icon: 'rayo', bonus: true, uses: 3, rest: 'corto'}, defensa: {who: 'monk', from: 2, name: 'Defensa paciente', icon: 'escudo', bonus: true, uses: 3, rest: 'corto'}
  });
  /* Los conjuros del campo, con sus números del SRD. fh-mundo-saber añade el resto de juego/rules/dnd con «learn». level 0: truco. save: qué tira el otro; hit: tirada de ataque. */
  const SPELLS = {
    escarcha: {level: 0, hit: true, dice: [1, 8], type: 'frío', reach: 60, slow: 10, who: ['wizard', 'sorcerer', 'artificer']}, helado: {level: 0, hit: true, dice: [1, 8], type: 'necrótico', reach: 120, who: ['wizard', 'sorcerer', 'warlock']},
    llama: {level: 0, save: 'dex', dice: [1, 8], type: 'radiante', reach: 60, bare: true, who: ['cleric']}, acido: {level: 0, save: 'dex', dice: [1, 6], type: 'ácido', reach: 60, area: 1.5, who: ['wizard', 'sorcerer', 'artificer']},
    misil: {level: 1, sure: true, darts: 3, dice: [1, 4], plus: 1, type: 'fuerza', reach: 120, who: ['wizard', 'sorcerer']}, trueno: {level: 1, save: 'con', half: true, dice: [2, 8], type: 'trueno', reach: 5, ring: 15, push: 10, who: ['wizard', 'sorcerer', 'bard', 'druid']},
    cono: {level: 1, save: 'dex', half: true, dice: [3, 6], type: 'fuego', reach: 15, cone: 15, who: ['wizard', 'sorcerer']}, curar: {level: 1, heal: true, dice: [1, 8], reach: 5, who: ['cleric', 'druid', 'bard', 'paladin', 'ranger', 'artificer']},
    bola: {level: 3, save: 'dex', half: true, dice: [8, 6], type: 'fuego', reach: 150, area: 20 * FT, who: ['wizard', 'sorcerer']}, relampago: {level: 3, save: 'dex', half: true, dice: [8, 6], type: 'relámpago', reach: 100, line: 100, who: ['wizard', 'sorcerer']}
  };
  const learn = more => { for (const [k, v] of Object.entries(more)) if (!SPELLS[k]) SPELLS[k] = Object.freeze(v); };
  let granted = () => []; const grant = f => { granted = f; };
  // Los de su lista y los que regala su arquetipo, hasta el nivel de espacio que alcanza.
  const spellsOf = h => { const level = levelOf(h), top = slotsOf(h.classId, level, subOf(h)).length, list = listOf(h); if (!top && !third(h.classId, subOf(h)) && !FULL.has(h.classId) && h.classId !== 'warlock' && h.classId !== 'artificer') return []; const extra = new Set(granted(subOf(h), level)); return Object.keys(SPELLS).filter(k => (SPELLS[k].who.includes(list) || extra.has(k)) && (!SPELLS[k].level || top >= SPELLS[k].level)); }, beams = level => level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1;

  /* El cuerpo entre pelea y pelea: PG, espacios de conjuro, usos y dados de golpe. Se guarda con la partida. */
  function vida(h, saved = null) {
    const s = hero(h), ok = saved && typeof saved === 'object' ? saved : {}, int = (v, lo, hi, d) => Number.isFinite(v) ? max(lo, min(hi, floor(v))) : d;
    const me = {sheet: s, max: s.max, hp: int(ok.hp, 0, s.max, s.max), dice: int(ok.dice, 0, s.level, s.level), slots: s.slots.map((n, i) => int(ok.slots?.[i], 0, n, n)), used: Object.fromEntries(Object.keys(POWERS).map(k => [k, int(ok.used?.[k], 0, 9, 0)])),
      // La podredumbre de una momia: no deja recuperar PG hasta dormir una noche completa.
      cursed: ok.cursed === true,
      // Lo que el ácido se ha comido del arma que trae: cada punto es −1 al daño y con 5 ya no sirve. Se arregla al dormir la noche.
      wear: ok.wear && ok.wear[0] === h.weaponId ? int(ok.wear[1], 0, WORN, 0) : 0};
    me.left = k => POWERS[k].uses ? max(0, POWERS[k].uses - me.used[k]) : Infinity;
    me.slot = level => { if (!level) return true; for (let i = level - 1; i < me.slots.length; i++) if (me.slots[i] > 0) return i + 1; return false; };
    me.pay = level => { const i = me.slot(level); if (i === true) return 0; if (!i) return false; me.slots[i - 1]--; return i; };
    me.rest = (long, roll) => { const was = me.hp; if (long) me.cursed = false; for (const k in POWERS) if (long || POWERS[k].rest === 'corto') me.used[k] = 0; if (long) { me.wear = 0; me.hp = me.max; me.slots = s.slots.slice(); me.dice = min(s.level, me.dice + max(1, floor(s.level / 2))); } else { if (h.classId === 'warlock') me.slots = s.slots.slice(); if (h.classId === 'wizard') for (let i = min(4, me.slots.length - 1), left = ceil(s.level / 2); i >= 0; i--) while (i + 1 <= left && me.slots[i] < s.slots[i]) { me.slots[i]++; left -= i + 1; } while (!me.cursed && me.dice > 0 && me.max - me.hp >= s.hitDie / 2) { me.dice--; me.hp = min(me.max, me.hp + max(1, roll(s.hitDie) + mod(s.con))); } } return me.hp - was; };
    me.save = () => ({hp: me.hp, dice: me.dice, slots: me.slots.slice(), used: {...me.used}, ...(me.cursed && {cursed: true}), ...(me.wear && {wear: [h.weaponId, me.wear]})}); return me;
  }

  // Distancia entre dos cuerpos, en pies, ya descontado lo que ocupan.
  /* Hasta dónde llega de verdad el arma que se ve: brazo y hoja, en metros de cuerpo a cuerpo. up: lo que mide el arma arriba del puño; 0, a puño limpio.
   * La regla (5 pies además de lo que ocupan los cuerpos) deja pegar desde un poco más lejos: esa diferencia se cubre con un paso al frente. */
  const touch = (height = 1.75, up = 0) => max(.95, (up ? height * .33 + up * .85 : height * .42) + .15), stepIn = (metres, contact) => max(0, min(1.6, metres - contact));
  const gap = metres => max(0, (metres - SLACK) / FT), inReach = (a, metres) => gap(metres) <= a.reach + .3;

  const WORN = 5, OUTS = ['', 'caido', 'muriendo', 'estable', 'muerto', 'huyo'], FLAGS = ['dodge', 'loose', 'rage', 'open', 'stabbed'];
  const sound = rows => Array.isArray(rows) && rows.length > 1 && rows.length <= 24 && new Set(rows.map(r => r?.[0])).size === rows.length && rows.every(r => Array.isArray(r) && r.length >= 17 && typeof r[0] === 'string' && typeof r[2] === 'string' && r.slice(3, 17).every(v => Number.isFinite(v) && Math.abs(v) < 1e5) && (r[1] === 0 || r[1] === 1) && OUTS[r[7]] !== undefined && r[4] > 0);
  // Lo que se gana se reparte: monedas parejas y las cosas de una en una.
  const share = (purse, loot, n, i) => { n = max(1, n); const bag = {}; let turn = 0; for (const k of Object.keys(loot || {}).sort()) for (let j = 0; j < loot[k]; j++) if (turn++ % n === i) bag[k] = (bag[k] || 0) + 1; return {purse: floor((purse || 0) / n) + (i < (purse || 0) % n ? 1 : 0), bag}; };

  /* units: [{id, name, side: 'jugador'|'enemigo', hp, max, ac, dex, con, int, speed, attacks, …}]. roll(caras) tira un dado. */
  // Una salvación contra la muerte: tres bien y queda estable, tres mal y muere; un 20 lo levanta y un 1 cuenta doble.
  function breath(u, roll = s => 1 + floor(Math.random() * s)) { const d = roll(20), s = u.deaths; if (d === 20) { u.out = ''; u.hp = 1; return {d, ok: true, back: true}; } if (d >= 10) s.ok++; else s.bad += d === 1 ? 2 : 1; if (s.ok >= 3) u.out = 'estable'; if (s.bad >= 3) u.out = 'muerto'; return {d, ok: d >= 10, end: u.out !== 'muriendo'}; }
  function create({units, near = () => true, roll = s => 1 + floor(Math.random() * s)}) {
    const seat = u => ({wear: 0, speed: 30, saves: [], half: 1, ...u, max: u.max ?? u.hp, move: 0, action: 0, bonus: 0, reaction: 1, swings: 0, dodge: false, loose: false, rage: false, open: false, slow: 0, held: false, afraid: null, bold: {}, cursed: false, ...(u.cursed && {cursed: true}), out: u.hp > 0 ? '' : 'caido', deaths: {ok: 0, bad: 0}});
    const all = units.map(seat), by = id => all.find(u => u.id === id);
    const me = {units: all, order: [], round: 0, i: -1, by, surprised: new Set(), get now() { return all.length && me.order[me.i] || null; }}, up = u => !u.out && u.hp > 0, foes = u => all.filter(v => v.side !== u.side && up(v)), pals = u => all.filter(v => v.side === u.side && v !== u && up(v));
    me.up = up; me.foes = foes; me.pals = pals;
    me.begin = (surprised = []) => { me.surprised = new Set(surprised); for (const u of all) u.init = roll(20) + mod(u.dex); me.order = [...all].sort((a, b) => b.init - a.init || (b.dex ?? 10) - (a.dex ?? 10) || a.id.localeCompare(b.id)); me.round = 1; me.i = -1; for (const u of all) if (me.surprised.has(u.id)) u.reaction = 0; return me.order; };
    // Pasa al siguiente que pueda hacer algo. Quien va muriendo también tiene turno: tira por su vida.
    /* Estados. held: paralizado hasta el final de su siguiente turno. afraid: {by, n} asustado de alguien, hasta que esa criatura acabe n turnos. cursed: no recupera PG. */
    const acaba = u => { if (!u) return; u.held = false; for (const v of all) if (v.afraid?.by === u.id && --v.afraid.n <= 0) v.afraid = null; };
    me.scared = u => { const o = u.afraid && by(u.afraid.by); return o && up(o) ? o : null; };
    // Mirada aterradora: la usa además de sus golpes. Quien la resiste ya no le teme a esa momia.
    me.glare = (u, b) => { if (!u.glare || u.out || b.bold[u.id] || b.afraid) return null; const r = me.save(b, 'wis', u.glare); if (r.ok) b.bold[u.id] = true; else b.afraid = {by: u.id, n: 2}; return r; };
    me.next = () => { acaba(me.order[me.i]);
      for (let n = 0; n <= me.order.length * 2; n++) { if (++me.i >= me.order.length) { me.i = 0; me.round++; me.surprised.clear(); } const u = me.order[me.i]; if (u.out === 'muriendo') { u.move = u.action = u.bonus = u.swings = 0; return u; } if (!up(u)) continue; u.reaction = 1; if (me.round === 1 && me.surprised.has(u.id)) { me.surprised.delete(u.id); continue; } u.move = max(0, u.speed - u.slow); u.slow = 0; u.action = u.bonus = 1; u.swings = 0; u.dodge = u.loose = u.open = false; u.stabbed = false; if (u.held) u.move = u.action = u.bonus = u.reaction = 0; return u; } return null;
    };
    me.walk = (u, feet) => (u.move = max(0, u.move - feet)); me.dash = (u, bonus) => { if (!pay(u, bonus)) return false; u.move += u.speed; return true; };
    const pay = (u, bonus) => { const k = bonus ? 'bonus' : 'action'; if (!(u[k] > 0)) return false; u[k]--; return true; };
    me.pay = pay; me.guard = (u, bonus) => pay(u, bonus) && (u.dodge = true); me.slip = (u, bonus) => pay(u, bonus) && (u.loose = true);
    // ¿Le queda un golpe? La acción de atacar puede traer varios.
    me.canSwing = u => u.swings > 0 || u.action > 0;
    /* ctx: far (metros), cover (0, 2 o 5), near (un enemigo encima del que tira), flank (aliado junto al blanco), prone/low (quién está en el suelo), blind. */
    function edge(a, b, k, ctx) {
      const plus = [], minus = []; if (b.open) plus.push('se descuidó'); if (b.held) plus.push('paralizado'); if (me.scared(a)) minus.push('tiene miedo'); if (a.reckless && !k.ranged) plus.push('ataca sin cuidarse'); if (a.pack && ctx.flank) plus.push('en manada'); if (ctx.hidden) plus.push('no te ve'); if (b.dodge) minus.push('esquiva'); if (ctx.blind) minus.push('no lo ve'); if (k.ranged && ctx.near) minus.push('tiene a alguien encima'); if (k.ranged && k.far && gap(ctx.far) > k.reach) minus.push('está lejos'); if (ctx.prone) minus.push('desde el suelo'); if (ctx.low) (k.ranged ? minus : plus).push('en el suelo'); if (b.out === 'muriendo') plus.push('indefenso'); return {plus, minus, k: plus.length && minus.length ? 0 : plus.length ? 1 : minus.length ? -1 : 0};
    }
    // La posibilidad de acertar, para que se vea antes de tirar.
    me.chance = (a, b, k, ctx = {}) => { const need = b.ac + (ctx.cover || 0) - k.bonus, p = max(.05, min(.95, (21 - need) / 20)), e = edge(a, b, k, ctx).k; return e > 0 ? 1 - (1 - p) ** 2 : e < 0 ? p * p : p; };
    const dice = (n, s) => Array.from({length: n}, () => roll(s)).reduce((x, y) => x + y, 0), harm = (n, s, plus, crit) => max(0, dice(n, s) + (crit ? n * s : 0) + plus);
    me.attack = (a, b, k, ctx = {}) => {
      if (ctx.react) a.reaction = 0; else if (a.swings > 0) a.swings--; else { if (!pay(a)) return null; a.swings = (k.times || 1) - 1; } if (a.reckless && !k.ranged) a.open = true;
      const e = edge(a, b, k, ctx), x = roll(20), y = e.k ? roll(20) : x, d = e.k > 0 ? max(x, y) : e.k < 0 ? min(x, y) : x, total = d + k.bonus, ac = b.ac + (ctx.cover || 0), crit = d === 20 || (b.out === 'muriendo' || b.held) && !k.ranged && d !== 1 && total >= ac, hit = d !== 1 && (crit || total >= ac), r = {a, b, k, d, total, ac, crit, hit, edge: e, damage: 0}; if (!hit) return r;
      let n = harm(a.swarm && a.hp <= a.max / 2 ? ceil(k.count / 2) : k.count, k.die, k.mod - (k.wears ? a.wear : 0) + (a.rage && k.str && !k.ranged ? 2 : 0), crit); if (a.sneak && k.fine && !a.stabbed && e.k >= 0 && (e.k > 0 || ctx.flank)) { a.stabbed = true; r.sneak = harm(a.sneak, 6, 0, crit); n += r.sneak; } if (a.mark) n += harm(1, 6, 0, crit); if (a.smite && !k.ranged) { r.smite = harm(a.smite, 8, 0, crit); n += r.smite; a.smite = 0; } r.damage = me.hurt(b, n, k.type, crit); if (k.also && !b.out) r.damage += me.hurt(b, harm(k.also[0], k.also[1], 0, crit), k.also[2]);
      if (b.rusts) { if (k.wears) { a.wear = min(WORN, a.wear + 1); r.rust = a.wear; } else if (k.ranged) r.rust = 0; }
      if (k.state && !b.out && !b[k.state.name] && !(k.state.name === 'held' && b.elf)) { const v = k.state, s = v.stat ? me.save(b, v.stat, v.dc) : null; if (!s?.ok) { b[v.name] = true; if (v.name === 'held') b.reaction = 0; } r.state = {name: v.name, save: s, on: !s?.ok}; }
      if (k.save && !b.out) { const v = k.save; r.save = me.save(b, v.stat, v.dc); const m = harm(v.count, v.die, 0, false); r.damage += me.hurt(b, r.save.ok ? v.half ? floor(m / 2) : 0 : m, v.type); } return r;
    };
    me.hurt = (b, n, type, crit = false) => {
      if (b.rage && ['cortante', 'perforante', 'contundente'].includes(type)) n = floor(n / 2); if (b.immune?.includes(type)) n = 0; if ((b.resist || []).includes(type)) n = floor(n / 2); if (b.weak?.includes(type)) n = floor(n) * 2; n = max(0, floor(n)); b.guarded = 0; if (!n) return 0;
      // El resguardo de su armadura: gasta la reacción y una sola vez. No se usa en un rasguño.
      if (b.guard === type && !b.out && b.reaction > 0 && (n >= 4 || n >= b.hp)) { const k = ceil(n / 2); b.guard = null; b.reaction = 0; b.guarded = k; n -= k; if (!n) return 0; }
      if (b.out === 'estable') { b.out = 'muriendo'; b.deaths = {ok: 0, bad: 0}; }
      if (b.out === 'muriendo') { b.deaths.bad += crit ? 2 : 1; if (b.deaths.bad >= 3 || n >= b.max) b.out = 'muerto'; return n; } let left = b.hp - n;
      // Un zombi al que tumban puede seguir de pie con 1 PG, salvo que el golpe sea crítico o radiante.
      if (left <= 0 && b.grit && !crit && type !== 'radiante' && me.save(b, 'con', 5 + n).ok) { left = 1; b.stood = true; } b.hp = max(0, left); if (!b.hp) b.out = -left >= b.max ? 'muerto' : 'muriendo'; if (b.out) { b.rage = false; b.deaths = {ok: 0, bad: b.out === 'muerto' ? 3 : 0}; }
      if (!b.out && b.splits?.includes(type) && b.hp >= 10 && b.reaction > 0 && me.bud(b)) { b.reaction = 0; b.parted = true; } return n;
    };
    /* Lo que se divide: con 10 PG o más, un corte o un relámpago lo parte en dos más chicos con la mitad de lo que le quedaba, y gasta su reacción.
     * De grande a mediano y de mediano a chico; lo chico ya no se parte. El trozo lleva el id de donde salió: x → x~a, x~b; x~a → x~c. */
    const origin = u => u.id.split('~'), born = (u, k) => !!by(origin(u)[0] + '~' + k);
    me.shrunk = u => { const k = origin(u)[1]; return !k ? born(u, 'a') + born(u, 'b') : k === 'a' ? 1 + born(u, 'c') : 2; };
    me.bud = u => me.shrunk(u) > 1 ? null : origin(u)[0] + '~' + (origin(u)[1] ? 'c' : born(u, 'a') ? 'b' : 'a');
    me.split = (u, v) => { u.parted = false; if (by(v.id) || !up(u)) return null; const hp = floor(u.hp / 2), n = seat({...v, hp, max: hp}), at = me.order.indexOf(u) + 1; u.hp = u.max = hp; n.init = u.init; all.push(n); me.order.splice(at, 0, n); if (at <= me.i) me.i++; return n; };
    me.heal = (b, n) => { if (b.cursed || b.out && !['muriendo', 'estable', 'caido'].includes(b.out)) return 0; const was = b.hp; b.hp = min(b.max, b.hp + n); if (b.hp > 0) b.out = ''; return b.hp - was; };
    me.save = (b, ability, dc, plus = 0) => { const x = roll(20), y = ability === 'dex' && b.dodge ? roll(20) : x, d = max(x, y), total = d + mod(b[ability]) + (b.saves.includes(ability) ? b.prof || 2 : 0) + (b.ward || 0) + plus; return {d, total, dc, ok: total >= dc && !(b.held && (ability === 'dex' || ability === 'str'))}; };
    me.lastBreath = u => breath(u, roll);
    // Medicina CD 10: quien va muriendo queda estable. Gasta la acción.
    me.stabilize = (u, b, bonus = 0) => { if (b.out !== 'muriendo' || !pay(u)) return null; const d = roll(20), ok = d + bonus >= 10; if (ok) { b.out = 'estable'; b.deaths = {ok: 0, bad: 0}; } return {d, total: d + bonus, ok}; };
    // El conjuro ya con su blanco o blancos: tira lo que toque y reparte el daño. hits: [unidad, {cover}].
    me.cast = (a, id, hits, lift = 0) => {
      const s = SPELLS[id], out = []; if (!pay(a, s.bonus)) return null;
      // Los del campo suben un dado por espacio; los del manual traen su tabla.
      const q = s.roll ? s.roll(a.level, max(s.level, lift)) : {n: s.dice[0] * (s.level ? 1 : beams(a.level)) + (s.level && lift > s.level ? (lift - s.level) : 0), die: s.dice[1], plus: 0}, n = q.n;
      if (s.heal) { const b = hits[0]?.[0] || a, h = me.heal(b, dice(n, q.die) + q.plus + a.spell.mod); return [{b, heal: h}]; }
      if (s.hit) { const many = s.rays ? s.rays(a.level, max(s.level, lift)) : 1; for (let i = 0; i < many; i++) { const [b, ctx = {}] = hits[i % hits.length]; if (i && !up(b) && b.out !== 'muriendo') continue; const k = {bonus: a.spell.bonus, ranged: !s.melee, reach: s.reach}, e = edge(a, b, k, ctx), x = roll(20), y = e.k ? roll(20) : x, d = e.k > 0 ? max(x, y) : e.k < 0 ? min(x, y) : x, total = d + k.bonus, ac = b.ac + (ctx.cover || 0), crit = d === 20, hit = d !== 1 && (crit || total >= ac), r = {b, d, total, ac, hit, crit, damage: 0}; if (hit) { r.damage = me.hurt(b, harm(n, q.die, q.plus, crit) + (q.more || []).reduce((t, m) => t + harm(m.n, m.die, m.plus, crit), 0) + (a.mark ? roll(6) : 0), s.type, crit); if (s.slow) b.slow = s.slow; } out.push(r); } return out; }
      if (s.sure) { const darts = s.darts + max(0, lift - s.level); for (let i = 0; i < darts; i++) { const b = hits[i % hits.length][0]; if (!up(b) && b.out !== 'muriendo') continue; out.push({b, hit: true, damage: me.hurt(b, roll(s.dice[1]) + s.plus, s.type)}); } return out; }
      const total = dice(q.n, q.die) + q.plus + (q.more || []).reduce((t, m) => t + dice(m.n, m.die) + m.plus, 0); for (const [b, ctx = {}] of hits) { const again = () => me.save(b, s.save, a.spell.dc, s.save === 'dex' && !s.bare ? ctx.cover || 0 : 0); let v = again(); if (!v.ok) { const u = all.find(u => u !== b && u.side === b.side && u.banner && up(u) && near(u, b)); if (u) { u.banner = false; v = {...again(), rally: u}; } } const dmg = v.ok ? s.half ? floor(total / 2) : 0 : total; out.push({b, save: v, hit: !v.ok, damage: dmg ? me.hurt(b, dmg, s.type) : 0, push: !v.ok && s.push || 0}); } return out;
    };
    me.power = (u, id, life) => { const p = POWERS[id]; if (p.uses && life && !(life.left(id) > 0) || p.bonus && !(u.bonus > 0) || id === 'manos' && !(u.action > 0) || id === 'castigo' && u.smite || (id === 'marca' || id === 'maleficio') && u.mark) return null; let slot = 0; if (p.slot && life && (slot = life.pay(p.slot)) === false) return null; if (p.bonus) u.bonus--; if (p.uses && life) life.used[id]++; if (id === 'aliento') return {heal: me.heal(u, roll(10) + u.level)}; if (id === 'impetu') u.action++; if (id === 'furia') u.rage = true; if (id === 'carrera') u.move += u.speed; if (id === 'zafar') u.loose = true; if (id === 'manos') { u.action--; const who = [u, ...pals(u)].sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; return {heal: me.heal(who, 5 * u.level), who}; } if (id === 'castigo') u.smite = min(5, 1 + (slot || 1)); if (id === 'marca' || id === 'maleficio') u.mark = true; if (id === 'rafaga') u.swings += 2; if (id === 'defensa') u.dodge = true; return {}; };
    /* La pelea en común: una lista por cada quien, en el orden de los turnos, y de vuelta. Los dados los tira un solo aparato a la vez; los demás solo copian. */
    me.snap = () => me.order.map(u => [u.id, u.side === 'enemigo' ? 1 : 0, u.stat || '', u.hp, u.max, u.ac, u.init, OUTS.indexOf(u.out), floor(u.move), u.action, u.bonus, u.reaction, u.swings, FLAGS.reduce((n, k, i) => n + (u[k] ? 1 << i : 0), me.surprised.has(u.id) ? 32 : 0), u.slow, u.deaths.ok, u.deaths.bad, [u.held ? 'p' : '', u.cursed ? 'm' : '', u.afraid ? `a${u.afraid.n}${u.afraid.by}` : ''].join('|')]);
    // make: arma a quien falte a partir de su lista. Lo que no tenga la forma esperada no cambia nada.
    me.restore = (rows, round, i, make = () => null) => {
      if (!sound(rows) || !Number.isInteger(i) || i < -1 || i >= rows.length || !Number.isInteger(round)) return false; const list = []; for (const r of rows) { let u = by(r[0]); if (!u) { u = make(r); if (!u) return false; u = seat(u); } list.push([u, r]); }
      me.surprised.clear(); for (const [u, r] of list) { if (!all.includes(u)) all.push(u); [u.hp, u.max, u.ac, u.init] = [r[3], r[4], r[5], r[6]]; u.out = OUTS[r[7]]; [u.move, u.action, u.bonus, u.reaction, u.swings] = r.slice(8, 13); FLAGS.forEach((k, n) => { u[k] = !!(r[13] & 1 << n); }); if (r[13] & 32) me.surprised.add(u.id); u.slow = r[14]; u.deaths = {ok: r[15], bad: r[16]}; if (typeof r[17] === 'string') { const [p, m, a] = r[17].split('|'); u.held = p === 'p'; u.cursed = m === 'm'; u.afraid = a ? {n: +a[1] || 1, by: a.slice(2)} : null; } }
      me.order = list.map(v => v[0]); me.round = round; me.i = i; return true;
    };
    // Alguien llega a media pelea: tira su iniciativa y juega cuando le toque, sin mover el turno de nadie.
    me.join = u => { if (by(u.id)) return null; const v = seat(u); v.init = roll(20) + mod(v.dex); all.push(v); let at = me.order.findIndex(o => o.init < v.init); if (at < 0) at = me.order.length; me.order.splice(at, 0, v); if (at <= me.i) me.i++; return v; };
    me.over = () => { const side = s => all.some(u => u.side === s && up(u)); if (all.some(u => u.side === 'jugador' && u.lead && u.out === 'muriendo')) return null; if (!side('enemigo')) return 'gana'; if (!side('jugador')) return 'pierde'; return null; };
    /* Lo que decide una criatura, con el mismo planeador de Blakpine. spots: [{unit, metres, seen, reach}] de sus enemigos. */
    me.think = (u, spots, {stuck = false} = {}) => { const shot = {self: {id: u.id, hp: u.brave ? u.max : u.hp, maxHp: u.max, int: u.int, speedLeftFt: stuck ? 0 : u.move, actionAvailable: u.action > 0 || u.swings > 0, attackBonus: u.attacks[0]?.bonus, strikes: u.attacks.map(k => ({id: k.id, reach: k.reach, ranged: !!k.ranged, average: (k.count * (k.die + 1) / 2 + k.mod) * (k.times || 1)}))}, targets: spots.filter(s => up(s.unit)).map(s => ({id: s.unit.id, hp: s.unit.hp, maxHp: s.unit.max, ac: s.unit.ac, distanceFt: gap(s.metres), visible: s.seen, reachable: s.reach !== false})), allies: pals(u).length}, r = Goap.decide(shot); r.flee = Goap.wantsToFlee(shot);
      // Sin heridas no se retira: si ya no alcanza a nadie, se cubre y espera.
      if (!r.flee && r.steps[0]?.do === 'retreat') r.steps = u.action > 0 ? [{do: 'dodge'}] : [{do: 'hold'}]; return r; };
    return me;
  }
  // La hoja de una criatura, lista para pelear.
  let find = () => null; const lookup = f => { find = f; }, known = id => FOES[id] || find(id), foe = (id, more = {}) => ({...(known(id) || FOES.commoner), prof: 2, ...more});
  return {breath, grant, subOf, listOf, learn, lookup, known, improvised, WORN, OUTS, sound, share, FOES, POWERS, SPELLS, FT, SLACK, touch, stepIn, create, hero, vida, foe, gap, inReach, spellsOf, slotsOf, levelOf, mod};
});
