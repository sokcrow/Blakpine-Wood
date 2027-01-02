/* Lumen · mundo sin cuadrícula — las razas: qué cambia en el cuerpo y en la hoja de cada pueblo.
 * Las del reglamento salen del catálogo de la mesa (rules/dnd/fh-dnd-races.js): aquí no se repiten sus números.
 * Los pueblos propios de este mundo (PEOPLES) van aquí, con sus rasgos escritos para el mundo.
 * live: ventajas que el mundo ya aplica solo. table: las que por ahora resuelve la mesa (combate, salvaciones, magia). */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('../rules/dnd/fh-dnd-races.js') : root.FHDndRaces, node ? require('../rules/dnd/fh-dnd-race-strings.js') : root.FH_DND_RACE_TEXT, node ? require('./fh-mundo-equipo.js') : root.FHMundoEquipo));
  if (node) module.exports = api;
  root.FHMundoRazas = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (R, T, E) {
  'use strict';
  const FT = .3048, {max, min, floor} = Math, own = (o, k) => o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null, mod = v => floor(((v ?? 10) - 10) / 2), HOUR = 60, EVER = 1e6;
  const freeze = v => { if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
  const PEOPLES = freeze({
    aasimar: {name: 'Aasimar', note: 'Gente elegida por una divinidad; se le nota en los ojos', bonuses: {cha: 2, wis: 1}, darkvisionFt: 60, resistances: ['radiant', 'necrotic'], table: ['Manos sanadoras: una curación por descanso largo.', 'Conoce el truco Luz.']},
    goliath: {name: 'Goliat', sturdy: true, note: 'Altos y tallados como la piedra de sus montañas', bonuses: {str: 2, con: 1}, skills: ['athletics'], resistances: ['cold'], table: ['Aguante de piedra: con la reacción reduce un golpe en 1d12 + CON.', 'Carga y empuja como alguien Grande.']},
    orc: {name: 'Orco', note: 'Grandes, de colmillos y espalda ancha', bonuses: {str: 2, con: 1}, darkvisionFt: 60, sturdy: true, table: ['Agresivo: como acción adicional avanza hacia un enemigo que vea.', 'Competente en Intimidación.']},
    lanae: {name: 'Lanae', note: 'Pueblo de montaña, de lana y cuernos; nadie pasa de metro y medio', bonuses: {con: 2, wis: 1}, climbFt: 30, resistances: ['cold'], table: ['Calmar emociones una vez por descanso largo.', 'Cuernos: 1d6 contundente.', 'La magia no puede dormirlos.']},
    moonfae: {name: 'Moonfae', note: 'Gente de la luna, con orejas y patas de liebre', bonuses: {dex: 2, cha: 1}, darkvisionFt: 60, keen: true, table: ['Conoce el truco Taumaturgia.', 'Puede tomar forma de conejo.']},
    elnae: {name: 'Elnae', note: 'Casi humanos, con alas y patas de ave', bonuses: {dex: 2, wis: 1}, darkvisionFt: 60, flyFt: 50, table: ['Magia de la naturaleza: Druidismo, y Enredar desde el nivel 3.']},
    undae: {name: 'Undae', note: 'Gente de río: aletas por orejas y membranas entre los dedos', bonuses: {wis: 2, con: 1}, darkvisionFt: 60, swimFt: 30, gills: true, resistances: ['poison'], table: ['Se regenera en combate si no lo hieren con fuego ni ácido.']},
    fairy: {name: 'Hada', note: 'Pequeña gente de luz, con alas que se ven a través', bonuses: {dex: 1, cha: 1}, darkvisionFt: 60, flyFt: 30, table: ['Según su ala: magia de fuego, flores, hielo o luz.']},
    aarakocra: {name: 'Aarakocra', note: 'Gente ave: cabeza, plumaje y garras de rapaz o de paloma', bonuses: {dex: 2, wis: 1}, flyFt: 50, table: ['Garras: 1d6 cortante.']},
    kenku: {name: 'Kenku', note: 'Cuervos sin alas, chaparros y callados', bonuses: {dex: 2, wis: 1}, skills: ['stealth', 'acrobatics'], table: ['Imita voces y sonidos.', 'Falsifica escritura y artesanía con ventaja.']},
    goblin: {name: 'Goblin', note: 'Chicos, rápidos y de orejas largas', bonuses: {dex: 2, con: 1}, size: 'small', darkvisionFt: 60, table: ['Huida ágil: retirarse o esconderse como acción adicional.', 'Pega más fuerte a quien es más grande.']},
    kobold: {name: 'Kobold', note: 'Parientes menudos de los dracónidos', bonuses: {dex: 2, int: 1}, size: 'small', darkvisionFt: 60, tools: true, table: ['Táctica de manada: ventaja si un aliado está junto al blanco.']},
    lizardfolk: {name: 'Lizalin', note: 'Gente del pantano, de hocico ancho y espalda fuerte', bonuses: {con: 2, wis: 1}, holdMinutes: 30, armorBonus: 1, table: ['Mordida: 1d6 perforante.', 'Hace armas sencillas con lo que encuentra.']}
  });
  const ALIAS = freeze({lizalin: 'lizardfolk', hada: 'fairy', aviano: 'aarakocra', goliat: 'goliath', celestial: 'aasimar'});
  /* Rasgos del catálogo que el mundo sabe usar: minutos sin respirar, planear y suerte. */
  const TRAIT = freeze({'hold-breath': {holdMinutes: HOUR}, 'deathless-air': {holdMinutes: EVER}, 'deathless-nature': {holdMinutes: EVER}, 'hadozee-glide-errata': {glide: true}, lucky: {lucky: true}});
  const SEA = new Set(['sea-elf']);

  // La raza de un héroe, sin reventar si la ficha guardada trae algo que ya no existe.
  function raw(h = {}) {
    const id = own(ALIAS, h.speciesId) || h.speciesId || 'human', mine = own(PEOPLES, id); if (mine) return {id, mine: true, size: 'medium', speedFt: 30, ...mine};
    const base = own(R.catalog, id); if (!base) return {id: 'human', name: 'Humano', speedFt: 30, size: 'medium', bonuses: {}, table: []};
    let o = null; for (const sub of [h.subraceId, Object.keys(base.variants || {})[0], undefined]) { try { o = R.options(id, sub || '', {}); break; } catch { /* se prueba con la siguiente */ } }
    const all = {speedFt: 30, size: 'medium', bonuses: {}, ...base, ...(o || {})}, extra = Object.assign({}, ...(all.traits || []).map(t => own(TRAIT, t) || {}));
    return {...all, id, ...extra, gills: SEA.has(h.subraceId), sub: o?.subraceId || '', name: T?.races?.[id] || id};
  }
  const NAMES = {athletics: 'Atletismo', acrobatics: 'Acrobacias', stealth: 'Sigilo', perception: 'Percepción', persuasion: 'Persuasión'}, HURT = {fire: 'fuego', cold: 'frío', poison: 'veneno', acid: 'ácido', lightning: 'relámpago', radiant: 'radiante', necrotic: 'necrótico', psychic: 'psíquico', thunder: 'trueno'};
  // Lo que su raza le da. h: {speciesId, subraceId, ancestry, armorId, con…}
  /* El hada puede hacerse diminuta, y es la única. */
  const TINY = 'Diminuta: Fuerza 4 menos, Destreza 2 más, ventaja en Sigilo', tiny = h => !!h?.tiny && raw(h).id === 'fairy';
  const shrink = s => ({...s, str: max(1, s.str - 4), dex: min(20, s.dex + 2)});
  function gifts(h = {}) {
    const r = raw(h), kind = E.ARMOR[h.armorId]?.[0] || 'ninguna', burdened = kind === 'media' || kind === 'pesada', dragon = own(R.dragonAncestries, h.ancestry), nat = r.naturalArmor || null, skills = {}; for (const k of r.skills || []) if (NAMES[k]) skills[k] = 1; if (r.keen) skills.perception = 1;
    const g = {id: r.id, sub: r.sub || '', name: r.name, size: r.size || 'medium', speed: r.speedFt || 30, climb: r.climbFt || 0, swim: r.swimFt || 0, gills: !!r.gills, hold: r.holdMinutes || 0, wing: r.flyFt || 0, sturdy: !!r.sturdy, sail: !!r.glide, fly: r.flyFt && !burdened ? r.flyFt : 0, glide: !!r.glide && !burdened, darkvision: (r.darkvisionFt || 0) * FT, sightFt: r.darkvisionFt || 0, natural: nat ? {base: nat.base, dex: !!nat.dex, always: !!nat.always} : null, armorBonus: r.armorBonus || 0, lucky: !!r.lucky, tools: !!r.tools, skills, bonuses: {...(r.bonuses || {})}, resist: [...new Set([...(r.resistances || []), ...(r.id === 'dragonborn' && dragon ? [dragon[0]] : [])])]};
    const live = [`Velocidad ${g.speed} pies`]; if (g.sightFt) live.push(`Ve a oscuras hasta ${g.sightFt} pies, en grises`); if (g.climb) live.push(`Trepa a ${g.climb} pies por turno sin perder paso`); if (g.swim) live.push(`Nada a ${g.swim} pies por turno`); if (g.gills) live.push('Respira bajo el agua'); else if (g.hold >= EVER) live.push('No necesita respirar'); else if (g.hold) live.push(`Aguanta la respiración ${g.hold >= HOUR ? 'una hora' : g.hold + ' minutos'}`);
    if (r.flyFt) live.push(g.fly ? `Vuela a ${g.fly} pies por turno: mantén el botón en el aire para subir` : 'Con armadura media o pesada no puede volar'); if (r.glide) live.push(g.glide ? 'Planea: cae despacio y sin hacerse daño' : 'Con armadura media o pesada no planea');
    if (tiny(h)) live.push(TINY); if (g.sturdy) live.push('Complexión poderosa: carga el doble'); if (g.natural) live.push(`Armadura natural: CA ${g.natural.base}${g.natural.dex ? ' + DES' : ''}`); if (g.armorBonus) live.push(`Piel dura: +${g.armorBonus} a la CA`); if (g.lucky) live.push('Suerte: repite el dado cuando sale 1'); for (const k in skills) live.push(`Competente en ${NAMES[k]}`); if (g.size === 'small') live.push('Cuerpo menudo: cabe por pasos angostos');
    const table = [...(r.table || [])]; if (g.resist.length) table.unshift(`Resiste ${g.resist.map(k => HURT[k] || k).join(' y ')}: la mitad del daño.`); if (!r.mine) for (const t of r.traits || []) { const v = T?.traits?.[t]; if (v && !['darkvision', 'hold-breath', 'deathless-air', 'tortle-armor', 'lucky', 'variant-human'].includes(t)) table.push(v[0] + '.'); }
    return {...g, live, table: [...new Set(table)]};
  }
  // CA sin armadura propia de la clase: también es parte de lo que lleva (o no lleva) puesto.
  const guard = h => h.classId === 'barbarian' ? {base: 10 + max(0, mod(h.con)), dex: true} : h.classId === 'monk' ? {base: 10 + max(0, mod(h.wis)), dex: true, bare: true} : null;
  /* La hoja lista para el mundo: a lo que el héroe trae se le suma su raza. Lo que venía escrito a mano en la ficha manda y se guarda aparte (base),
   * para que ponerse o quitarse la armadura, o volver a cargar, no lo sume dos veces. */
  const KEEP = ['speed', 'climb', 'swim', 'darkvision', 'athletics', 'acrobatics', 'stealth', 'perception', 'tools'];
  function fit(h) {
    const base = h.base && typeof h.base === 'object' ? h.base : Object.fromEntries(KEEP.filter(k => h[k] !== undefined && h[k] !== null).map(k => [k, h[k]])), g = gifts(h), out = {...h, base};
    out.speed = (base.speed ?? g.speed) - (h.torpe ? 10 : 0); out.climb = base.climb ?? g.climb; const fx = E.suit(h.armorId, h.piezas).fx; if (fx.climb) out.climb = max(out.climb, out.speed); for (const k of ['float', 'stroke', 'rise', 'unsling']) out[k] = !!fx[k]; out.swim = base.swim ?? g.swim; out.darkvision = base.darkvision ?? g.darkvision; for (const k of ['athletics', 'acrobatics', 'stealth', 'perception']) out[k] = max(base[k] || 0, g.skills[k] || 0); out.tools = base.tools || (g.tools ? 1 : 0); out.sly = tiny(h);
    const n = [g.natural, guard(h)].filter(Boolean).sort((a, b) => b.base - a.base)[0] || null;
    return Object.assign(out, {hold: g.hold, gills: g.gills, fly: g.wing, glide: g.sail, lucky: g.lucky, natural: n, armorBonus: g.armorBonus});
  }
  // Con armadura media o pesada puesta las alas no abren. level: cuánta trae puesta ahora (la que se quitó no estorba).
  const clipped = (h, level = 'todo') => level !== 'nada' && /media|pesada/.test(E.ARMOR[h.armorId]?.[0] || '');
  // Las razas que se pueden escoger: las que tienen cuerpo propio en el Motor de personajes.
  const TABLE = ['human', 'half-elf', 'elf', 'dwarf', 'halfling', 'gnome', 'half-orc', 'tiefling', 'dragonborn', 'astral-elf', 'gith', 'dhampir', 'reborn', 'hexblood'], SAY = {human: 'De todos los tonos y tamaños', reborn: 'Volvieron de la muerte y apenas recuerdan', hexblood: 'Tocados por una saga: piel y ojos que no son de este mundo', 'half-elf': 'Entre dos mundos, con orejas apenas en punta', elf: 'Esbeltos, de orejas alzadas', dwarf: 'Bajos, anchos y barbados', halfling: 'Gente en miniatura, de orejas rectas', gnome: 'Menudos, de piel gris o azulada', 'half-orc': 'Fuertes; los colmillos son opcionales', tiefling: 'Cuernos, cola y pieles de color', dragonborn: 'Hocico, escamas y garras; no usan casco ni calzado', 'astral-elf': 'Elfos de luz de estrella', gith: 'Altos y secos, de piel amarilla', dhampir: 'Entre vivos y vampiros: trepan paredes'};
  const list = () => [...TABLE.filter(id => own(R.catalog, id)).map(id => ({id, name: T?.races?.[id] || id, note: SAY[id] || '', subs: id === 'human' ? [{id: '', name: 'Humano de siempre'}, {id: 'variant-human', name: 'Variante, con una dote'}] : Object.keys(R.catalog[id].variants || {}).map(s => ({id: s, name: T?.variants?.[s] || s})), dragons: id === 'dragonborn' ? Object.keys(R.dragonAncestries).map(s => ({id: s, name: T?.dragonNames?.[s] || s})) : null})), ...Object.entries(PEOPLES).map(([id, p]) => ({id, name: p.name, note: p.note, subs: [], dragons: null}))];
  // Características con los aumentos de su raza; las que se eligen a mano van a lo que más usa la clase.
  function scores(base, h, order) {
    const r = raw(h), out = {...base}; for (const [k, v] of Object.entries(r.bonuses || {})) out[k] = min(20, out[k] + v); const free = r.flexibleAbilities ? [2, 1] : Array(r.abilityChoices || 0).fill(1); let i = 0; for (const n of free) { while (!r.flexibleAbilities && r.bonuses?.[order[i]]) i++; if (order[i]) out[order[i]] = min(20, out[order[i]] + n); i++; } return out;
  }
  const darkvision = h => gifts(h).darkvision;
  const size = h => raw(h).size === 'small' ? 'small' : 'medium';
  return {TINY, tiny, shrink, size, PEOPLES, clipped, gifts, fit, list, scores, darkvision, FT};
});
