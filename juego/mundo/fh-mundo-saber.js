/* Lumen · mundo sin cuadrícula — lo que el duelo aprende de juego/rules/dnd: sus conjuros de pelea (daño y curación) y las hojas de sus criaturas.
 * Solo reglas. Los diez conjuros del campo se quedan como estaban; aquí entran los demás. Lo que deja estados (paralizar, dormir) o zonas todavía no. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, deps = node ? [require('./fh-mundo-duelo.js'), require('./fh-mundo-efectos.js'), require('../rules/dnd/fh-dnd-subclasses.js'), require('../rules/dnd/fh-dnd-content-2014.js'), require('../rules/dnd/fh-dnd-spell-rules.js'), require('../rules/dnd/fh-dnd-content-strings.js')] : [root.FHMundoDuelo, root.FHMundoEfectos, root.FHDndSubclasses, root.FHDndContent2014, root.FHDndSpellRules, root.FH_DND_CONTENT_TEXT];
  const api = Object.freeze(factory(...deps));
  if (node) module.exports = api;
  root.FHMundoSaber = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (D, E, Sub, C, R, Text) {
  'use strict';
  const {max, min, floor} = Math, FT = D.FT;
  const TYPE = {acid: 'ácido', bludgeoning: 'contundente', cold: 'frío', fire: 'fuego', force: 'fuerza', lightning: 'relámpago', necrotic: 'necrótico', piercing: 'perforante', poison: 'veneno', psychic: 'psíquico', radiant: 'radiante', slashing: 'cortante', thunder: 'trueno'};
  // Los que ya tiene el campo, con su nombre del manual.
  // Lo que el contenido trae como altura o alcance y no como lo que agarra en el suelo.
  const FIX = {'flame-strike': {type: 'cylinder', size: 10}, 'lightning-lure': null};
  const SAME = {'ray-of-frost': 'escarcha', 'chill-touch': 'helado', 'sacred-flame': 'llama', 'acid-splash': 'acido', 'magic-missile': 'misil', thunderwave: 'trueno', 'cure-wounds': 'curar', 'burning-hands': 'cono', fireball: 'bola', 'lightning-bolt': 'relampago'};
  // «3d4 + 3», «1d8», «70», «1d4 + MOD»: dados, caras y lo que se suma.
  function parse(text) { const m = /^(?:(\d+)d(\d+))?\s*(?:\+?\s*(\d+))?/.exec(String(text || '').trim()); return {n: +(m?.[1] || 0), die: +(m?.[2] || 1), plus: +(m?.[3] || 0)}; }
  const pick = (table, at) => { const keys = Object.keys(table || {}).map(Number).sort((a, b) => a - b), k = keys.filter(v => v <= at).pop() ?? keys[0]; return k === undefined ? null : table[k]; };
  const rays = {'eldritch-blast': level => level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1, 'scorching-ray': (level, slot) => 3 + max(0, slot - 2)};
  function spell(s) {
    const mode = R.mode(s.id); if (!['attack', 'save', 'auto', 'heal'].includes(mode) || SAME[s.id] || !['1 action', '1 bonus action'].includes(s.casting_time) || mode === 'auto' && !rays[s.id]) return null;
    const heal = mode === 'heal', hurt = s.damage || []; if (!heal && !hurt.length) return null;
    const touch = s.range === 'Touch', self = s.range === 'Self', feet = touch ? 5 : R.rangeFeet(s.id) || (self ? 30 : 60), area = FIX[s.id] !== undefined ? FIX[s.id] : s.area_of_effect, shape = area?.type, size = area?.size || 0;
    const at = (d, level, slot) => d.damage_at_character_level ? pick(d.damage_at_character_level, level) : pick(d.damage_at_slot_level, slot);
    // roll: lo que se tira con este nivel de personaje y este espacio.
    const roll = heal ? (level, slot) => parse(pick(s.heal_at_slot_level, slot)) : (level, slot) => { const [a, ...more] = hurt.map(d => parse(at(d, level, slot))); return more.length ? {...a, more} : a; };
    const base = roll(1, s.level), type = TYPE[hurt[0]?.type] || '';
    const o = {id: s.id, name: Text.spellNames[s.id] || s.id, level: s.level, who: s.classes || [], reach: feet, type, roll, dice: [base.n, base.die], plus: base.plus, bonus: s.casting_time === '1 bonus action', srd: true};
    if (heal) o.heal = true;
    else if (mode === 'save' && s.dc) { o.save = s.dc.dc_type.index; o.half = s.dc.dc_success === 'half'; }
    else { o.hit = true; o.melee = s.attack_type === 'melee' || touch; if (rays[s.id]) o.rays = rays[s.id]; if (s.id === 'scorching-ray') o.roll = () => ({n: 2, die: 6, plus: 0}), o.dice = [2, 6]; }
    if (!heal && area) { if (shape === 'cone') o.cone = size; else if (shape === 'line') o.line = size; else if (self) o.ring = size; else o.area = (shape === 'cube' ? size / 2 : size) * FT; }
    o.use = heal ? 'Cura a quien alcances.' : `Daño de ${type}${o.area ? ' en un punto y a su alrededor' : o.cone ? ' en abanico' : o.line ? ' en línea' : o.ring ? ' a tu alrededor' : ''}.`;
    return o;
  }
  const spells = Object.values(C.spells).map(spell).filter(Boolean);
  // Cómo se ve cada uno. De partida, las formas que saca fh-mundo-efectos del daño y el área; aquí, los que piden la suya.
  const R_ = n => ({shape: 'onda', radius: n}), BOLA = (radius, arc = 0) => ({shape: 'bola', radius, ...(arc && {arc})}), HAZ = {shape: 'rayo'}, MANO = {shape: 'mano'}, CAE = {shape: 'cae'}, MENTE = {shape: 'mente'};
  const LOOK = {
    'fire-bolt': BOLA(.7), 'produce-flame': BOLA(.5, 1), 'chromatic-orb': BOLA(1, 1), catapult: BOLA(.6, 1), 'meteor-swarm': BOLA(12, 1), 'ice-storm': CAE, 'flame-strike': CAE, sunburst: CAE,
    'scorching-ray': {shape: 'dardos', count: 3}, 'acid-arrow': {shape: 'dardos', count: 1}, disintegrate: HAZ, 'finger-of-death': HAZ, 'chain-lightning': HAZ, 'xge-agotamiento': HAZ, 'lightning-lure': HAZ,
    'poison-spray': {shape: 'cono', reach: 10 * FT}, 'thorn-whip': {shape: 'linea', reach: 30 * FT}, 'conjure-barrage': {shape: 'cono', reach: 60 * FT}, 'conjure-volley': CAE,
    infestation: {shape: 'nube', radius: 1.5}, 'xge-marchitamiento-horrible-de-abi-dalzim': {shape: 'nube', radius: 5}, 'arms-of-hadar': R_(10 * FT),
    'spiritual-weapon': CAE, 'arcane-sword': CAE, 'faithful-hound': CAE, 'xge-tanido-por-los-muertos': CAE, 'xge-inmolacion': CAE,
    'shocking-grasp': MANO, 'inflict-wounds': MANO, 'vampiric-touch': MANO, harm: MANO, blight: MANO, frostbite: MANO, 'heat-metal': MANO, 'primal-savagery': MANO, 'xge-inundacion-de-energia-negativa': MANO,
    'vicious-mockery': MENTE, 'dissonant-whispers': MENTE
  };
  // El gesto del cuerpo: toque, las dos manos, el brazo al cielo, la voz o el brazo tendido (el de siempre).
  const WORDS = new Set(['vicious-mockery', 'dissonant-whispers', 'healing-word', 'mass-healing-word', 'xge-grito-psiquico', 'misty-step', 'xge-tanido-por-los-muertos']);
  const gesture = (id, shape, touch) => WORDS.has(id) || shape === 'mente' ? 'voz' : touch ? 'toque' : shape === 'cono' || shape === 'linea' ? 'dos' : shape === 'cae' || shape === 'onda' || shape === 'nube' ? 'cielo' : 'lanza';
  const effects = spells.map(s => { const d = C.spells[s.id], area = FIX[s.id] !== undefined ? FIX[s.id] : d.area_of_effect, plain = E.plan({damage: d.damage?.[0]?.type, area: s.heal ? null : area?.type, size: area ? area.type === 'cube' ? area.size / 2 : area.size : 20, attack: !!s.hit, heal: !!s.heal, self: d.range === 'Self'}), look = {...plain, ...LOOK[s.id]}; return Object.freeze({id: s.id, name: s.name, ...look, gesture: gesture(s.id, look.shape, d.range === 'Touch')}); });
  D.learn(Object.fromEntries(spells.map(s => [s.id, s])));
  // Dominios, juramentos y demás: sus conjuros llegan con el nivel que dice el arquetipo.
  D.grant((sub, level) => { const s = Sub.catalog[sub]; return [...(s?.bonusSpells || []), ...(s?.expandedSpells || [])].filter(v => v.level <= level).map(v => SAME[v.id] || v.id); });

  // ---- criaturas: la hoja del bestiario, en la forma que entiende el duelo
  const NAMES = {Bite: 'Mordisco', Claw: 'Garra', Claws: 'Garras', Dagger: 'Daga', Shortsword: 'Espada corta', Longsword: 'Espada larga', Greatsword: 'Mandoble', Scimitar: 'Cimitarra', Spear: 'Lanza', Javelin: 'Jabalina', Club: 'Garrote', Greatclub: 'Clava', Mace: 'Maza', Greataxe: 'Gran hacha', Battleaxe: 'Hacha', Slam: 'Golpetazo', Fist: 'Puño', Gore: 'Cornada', Hooves: 'Cascos', Tail: 'Coletazo', Sting: 'Aguijón', Longbow: 'Arco largo', Shortbow: 'Arco corto', 'Light Crossbow': 'Ballesta ligera', 'Heavy Crossbow': 'Ballesta pesada', Sling: 'Honda', Rock: 'Piedra', Warhammer: 'Martillo', Maul: 'Mazo', Morningstar: 'Lucero del alba', Quarterstaff: 'Bastón', Tentacle: 'Tentáculo', Beak: 'Pico', Talons: 'Espolones'};
  const SHOT = {Longbow: [150, 600], Shortbow: [80, 320], 'Light Crossbow': [80, 320], 'Heavy Crossbow': [100, 400], Sling: [30, 120], Rock: [60, 240], Javelin: [30, 120]};
  const made = new Map();
  function creature(id) {
    if (made.has(id)) return made.get(id); const m = Object.hasOwn(C.monsters, id) ? C.monsters[id] : null; if (!m) return null;
    const attacks = (m.actions || []).filter(a => Number.isFinite(a.attack_bonus) && a.damage?.length && !a.usage).map((a, i) => { const [d, ...more] = a.damage.map(v => ({...parse(String(v.dice || '').replace(/\+(\d+)/, ' + $1')), type: v.type})), shot = SHOT[a.originalName], extra = more.reduce((n, v) => n + floor(v.n * (v.die + 1) / 2) + v.plus, 0), multi = m.actions.find(x => x.originalName === 'Multiattack')?.actions?.find(x => x.action_name === a.originalName);
      return Object.freeze({id: a.id || 'ataque-' + i, name: NAMES[a.originalName] || 'Ataque', bonus: a.attack_bonus, count: d.n, die: d.die, mod: d.plus + extra, type: TYPE[d.type] || 'contundente', reach: shot ? shot[0] : 5, ...(shot && {ranged: true, far: shot[1]}), ...(multi && {times: +multi.count || 1})}); });
    if (!attacks.length) attacks.push(Object.freeze({id: 'golpe', name: 'Golpe', bonus: 2, count: 1, die: 4, mod: 0, type: 'contundente', reach: 5}));
    // El primero es el que usa la mayoría de las veces: el de varios golpes, si tiene.
    attacks.sort((a, b) => !!a.ranged - !!b.ranged || (b.times || 1) - (a.times || 1));
    const resist = (m.resistances || []).map(v => TYPE[v]).filter(Boolean), out = Object.freeze({hp: m.hp, ac: m.armorClass, ...m.abilities, cr: m.cr, xp: m.xp, speed: parseInt(m.speed?.walk, 10) || 30, attacks: Object.freeze(attacks), ...(resist.length && {resist})});
    made.set(id, out); return out;
  }
  D.lookup(creature);
  return {spells, effects, creature, parse, gesture, SAME};
});
