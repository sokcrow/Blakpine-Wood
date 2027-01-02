/* Lumen · mundo sin cuadrícula — crear a tu personaje.
 * El Motor de personajes (juego/personajes) hace el cuerpo; el mundo lo mueve. Aquí solo se decide quién es:
 * raza, cuerpo, cara, pelo, ropa, clase y kit. Lo que se le ve puesto —armadura, arma, escudo— sale del kit de su clase, nunca de un menú suelto.
 * El candado del Motor revisa la ficha antes de dibujarla: aunque se edite lo guardado a mano, no pasa ropa de otra época ni medidas raras. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, get = (file, name) => node ? require(file) : root[name];
  const api = Object.freeze(factory(root, {K: get('../rules/dnd/fh-dnd-starting-equipment.js', 'FHDndStartingEquipment'), KT: get('../rules/dnd/fh-dnd-starting-equipment-strings.js', 'FH_DND_KIT_TEXT'), R: get('../rules/dnd/fh-dnd-rules.js', 'FHDndRules'), RT: get('../rules/dnd/fh-dnd-rules-strings.js', 'FH_DND_RULES_TEXT'), B: get('../rules/dnd/fh-dnd-backgrounds.js', 'FHDndBackgrounds'), BT: get('../rules/dnd/fh-dnd-background-strings.js', 'FH_DND_BACKGROUND_TEXT'), Z: get('./fh-mundo-razas.js', 'FHMundoRazas'), F: get('./fh-mundo-ficha.js', 'FHMundoFicha'), LT: get('../rules/dnd/fh-dnd-level-strings.js', 'FH_DND_LEVEL_TEXT'), E: get('./fh-mundo-equipo.js', 'FHMundoEquipo'), DA: get('./fh-mundo-dados.js', 'FHMundoDados')}));
  if (node) module.exports = api;
  root.FHMundoCreador = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root, deps) {
  'use strict';
  const {K, KT, R, RT, B, BT, Z, F, LT, E, DA} = deps;
  const {max, min, floor, PI} = Math, own = (o, k) => o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null, mod = v => floor((v - 10) / 2), copy = v => JSON.parse(JSON.stringify(v));
  const ABILITY = {str: 'Fuerza', dex: 'Destreza', con: 'Constitución', int: 'Inteligencia', wis: 'Sabiduría', cha: 'Carisma'}, SET = [15, 14, 13, 12, 10, 8];
  const SKILL = {acrobatics: 'Acrobacias', animalHandling: 'Trato con animales', arcana: 'Conocimiento arcano', athletics: 'Atletismo', deception: 'Engaño', history: 'Historia', insight: 'Perspicacia', intimidation: 'Intimidación', investigation: 'Investigación', medicine: 'Medicina', nature: 'Naturaleza', perception: 'Percepción', performance: 'Interpretación', persuasion: 'Persuasión', religion: 'Religión', sleightOfHand: 'Juego de manos', stealth: 'Sigilo', survival: 'Supervivencia'};
  // En qué orden pone cada clase sus mejores números, y qué suele saber hacer.
  const CLASS = {
    fighter: ['str con dex wis cha int', 'soldier', 'perception athletics'], barbarian: ['str con dex wis cha int', 'outlander', 'perception intimidation'], paladin: ['str cha con wis dex int', 'noble', 'insight religion'], ranger: ['dex wis con str int cha', 'outlander', 'perception stealth nature'],
    rogue: ['dex con wis cha int str', 'criminal', 'perception acrobatics investigation sleightOfHand'], monk: ['dex wis con str int cha', 'hermit', 'acrobatics stealth'], cleric: ['wis con str dex cha int', 'acolyte', 'medicine persuasion'], druid: ['wis con dex int str cha', 'hermit', 'nature perception'], bard: ['cha dex con wis int str', 'entertainer', 'persuasion perception insight'],
    sorcerer: ['cha con dex wis int str', 'charlatan', 'arcana insight'], warlock: ['cha con dex wis int str', 'charlatan', 'arcana intimidation'], wizard: ['int con dex wis cha str', 'sage', 'investigation insight'], artificer: ['int con dex wis cha str', 'guild-artisan', 'arcana investigation']
  }, order = id => (CLASS[id] || CLASS.fighter)[0].split(' '), BACK = Object.keys(B.all);
  // El reglamento y el Motor nombran distinto dos armaduras.
  const MAIL = {chain: 'chain-mail', ring: 'ring-mail'}, wears = id => MAIL[id] || id, name = id => own(KT.names, id) || own(RT.weaponNames, id) || own(E.ARMOR, wears(id))?.[2] || String(id).replace(/-/g, ' ');

  // ---- el kit: lo que la clase y el trasfondo dan de verdad
  const TASTE = {battleaxe: 'longsword', club: 'mace'}, usual = d => { const c = K.defaults(d.classId, d.backgroundId); for (const s of Object.values(c)) s.picks = s.picks.map(id => TASTE[id] || id); return c; };
  function kit(d) {
    const choices = d.choices || usual(d), out = K.resolve({ancestryRules: '2014', backgroundRules: '2014', classId: d.classId, backgroundId: d.backgroundId, equipmentChoices: choices}, B.all[d.backgroundId]), inv = out.inventory;
    return {choices, items: inv.items, coins: inv.coins, weapons: K.ownedWeapons(inv), armors: K.ownedArmor(inv).map(wears), shield: K.hasShield(inv)};
  }
  const two = id => !!K.weapons[id]?.twoHanded, grip = id => two(id) ? 'a dos manos' : K.weapons[id]?.range > 5 ? 'a distancia' : 'a una mano';
  // Lo que lleva encima tiene que estar en su kit; si cambió el kit, toma lo mejor de lo que hay.
  function equip(d) {
    const k = kit(d), best = [...k.armors].sort((a, b) => E.ARMOR[b][1] - E.ARMOR[a][1])[0] || 'none', main = k.weapons.filter(w => K.weapons[w].range <= 5 && (!k.shield || !two(w))).sort((a, b) => K.weapons[b].die - K.weapons[a].die)[0] || k.weapons[0] || null;
    const out = {...d, choices: k.choices}; if (out.armorId === undefined || out.armorId !== 'none' && !k.armors.includes(out.armorId)) out.armorId = best; if (out.weaponId === undefined || out.weaponId !== null && !k.weapons.includes(out.weaponId)) out.weaponId = main;
    if (out.shield === undefined) out.shield = true; out.shield = !!(out.shield && k.shield && !(out.weaponId && two(out.weaponId))); return {draft: out, kit: k};
  }
  // Habilidades: las del trasfondo van puestas; de la clase, las que alcanza a escoger.
  function skills(d) {
    const c = R.classes[d.classId], given = B.all[d.backgroundId].skills || [], race = Object.keys(Z.gifts(d).skills), list = c.skills.filter(s => !given.includes(s) && !race.includes(s)), want = (d.skills || CLASS[d.classId][2].split(' ')).filter((s, i, a) => list.includes(s) && a.indexOf(s) === i).slice(0, c.skillCount);
    if (!d.skills) for (const s of list) if (want.length < c.skillCount && !want.includes(s)) want.push(s); return {given, race, list, picked: want, count: c.skillCount};
  }
  const start = () => ({name: '', speciesId: 'human', subraceId: '', ancestry: '', body: 'masc', classId: 'fighter', again: 0, look: null, wearing: {id: 'trabajo', shirt: E.SHIRTS.Lino, pants: E.PANTS.Tierra}, plain: false, style: '', tint: null, outfit: null, level: 1, pick: {}});
  /* Gente ya hecha: se escoge, se le pone nombre y a jugar. Cambiarle algo es opcional. [nombre, raza, linaje o ascendencia, cuerpo, clase, conjunto, paleta, frase] */
  const MADE = [['Ailén', 'human', '', 'fem', 'fighter', 'guardia', 14, 'Capitana de una villa que ya no existe'], ['Bastián', 'human', '', 'masc', 'paladin', 'sobrevesta', 13, 'Hizo un voto y no ha dormido bien desde entonces'], ['Yoruel', 'elf', 'high', 'masc', 'wizard', '', 17, 'Estudia estrellas que nadie más ve'], ['Nimue', 'elf', 'wood', 'fem', 'ranger', 'esclavina', 2, 'Conoce cada vereda del bosque'],
    ['Brumilda', 'dwarf', 'hill', 'fem', 'cleric', 'faldon', 25, 'Cura con una mano y golpea con la otra'], ['Tordek', 'dwarf', 'mountain', 'masc', 'artificer', 'oficio_vendas', 9, 'Si está roto, lo arregla; si no, lo mejora'], ['Pip', 'halfling', 'lightfoot', 'masc', 'rogue', 'coleto', 5, 'Nadie lo ve entrar, todos lo oyen comer'], ['Wilda', 'gnome', 'rock', 'fem', 'bard', 'partida', 15, 'Sabe trescientas canciones y ninguna es corta'],
    ['Grosha', 'half-orc', '', 'fem', 'barbarian', 'arena', 8, 'Ganó veinte combates y perdió la cuenta'], ['Damaris', 'tiefling', 'asmodeus', 'fem', 'warlock', 'medio_manto', 20, 'Firmó sin leer la letra chica'], ['Veshkar', 'dragonborn', 'bronze', 'masc', 'fighter', 'hombrera', 10, 'El último de su nido'], ['Sereth', 'aasimar', '', 'masc', 'sorcerer', 'sobretunica', 24, 'La luz le sale de las manos sin pedir permiso'],
    ['Korvo', 'kenku', '', 'masc', 'rogue', 'viaje', 11, 'Repite lo que oye y cobra por ello'], ['Aruna', 'aarakocra', '', 'fem', 'monk', '', 7, 'Bajó de la montaña a ver el suelo'], ['Tagar', 'goliath', '', 'masc', 'barbarian', 'pieles', 28, 'Viene de donde no se derrite la nieve'], ['Maren', 'undae', '', 'fem', 'druid', '', 6, 'Extraña el mar cada noche']];
  const made = ([name, speciesId, sub, body, classId, style, tint]) => tidy({name, speciesId, subraceId: sub, ancestry: sub, body, classId, style, tint, seed: 'hecho-' + name});
  /* Una ficha del Motor de personajes, por ejemplo la que arma a partir de una imagen. Trae cómo es y qué viste; clase, kit y números se escogen aquí.
   * Nada de lo pegado se dibuja sin pasar por el candado del taller. */
  const KIN = {humano: 'human', elfo: 'elf', enano: 'dwarf', mediano: 'halfling', gnomo: 'gnome', orco: 'orc', semiorco: 'half-orc', tiefling: 'tiefling', draconido: 'dragonborn', celestial: 'aasimar', goliat: 'goliath', lanae: 'lanae', moonfae: 'moonfae', elnae: 'elnae', undae: 'undae', hada: 'fairy', aviano: 'aarakocra', kenku: 'kenku', goblin: 'goblin', kobold: 'kobold', lizalin: 'lizardfolk'}, WORN = ['top', 'vest', 'waist', 'bottom', 'dress', 'over', 'outer', 'legwear', 'shoes', 'armor', 'accessories'];
  function sheet(text, d = start()) {
    if (String(text).length > 40000) throw Error('Esa ficha es demasiado larga.'); const raw = String(text), a = raw.indexOf('{'), b = raw.lastIndexOf('}'); let s; try { s = JSON.parse(raw.slice(a, b + 1)); } catch { throw Error('Eso no es una ficha completa. Cópiala entera, desde la primera llave hasta la última.'); }
    if (!s || !s.body || typeof s.body !== 'object') throw Error('A esa ficha le falta el cuerpo. Cópiala entera desde el Motor de personajes.'); const type = typeof s.race === 'string' ? s.race : s.race?.type, id = own(KIN, type) || 'human', kin = d.speciesId === id || type === 'humano' && /^(half-elf|gith|dhampir)$/.test(d.speciesId) ? d.speciesId : id;
    return tidy({...d, name: String(s.name || d.name || ''), speciesId: kin, body: /delgada|curvy|reloj|esbelta|atleta$|voluptuosa/.test(s.body.build) ? 'fem' : 'masc', look: look({race: {type: 'humano'}, ...s}), outfit: Object.fromEntries(WORN.filter(k => s[k] && typeof s[k] === 'object').map(k => [k, copy(s[k])])), style: '', plain: false, seed: 'imagen-' + String(s.name || 'nueva')});
  }
  const races = Z.list(), raceOf = id => races.find(r => r.id === id) || races[0];
  // Deja el borrador siempre legal: raza, subraza y ascendencia que existan, clase y trasfondo del reglamento.
  function tidy(v) {
    const d = {...start(), ...copy(v || {})}, r = raceOf(d.speciesId); d.speciesId = r.id; if (!r.subs.some(s => s.id === d.subraceId)) d.subraceId = r.subs[0]?.id || ''; d.ancestry = r.dragons ? r.dragons.some(s => s.id === d.ancestry) ? d.ancestry : r.dragons[0].id : '';
    if (!own(CLASS, d.classId)) d.classId = 'fighter'; if (!BACK.includes(d.backgroundId)) d.backgroundId = CLASS[d.classId][1]; d.name = String(d.name || '').replace(/\s+/g, ' ').trim().slice(0, 40); d.body = d.body === 'fem' ? 'fem' : 'masc'; d.wearing = E.clothes(d.wearing, d.name); d.style = typeof d.style === 'string' ? d.style : ''; d.tint = Number.isInteger(d.tint) ? d.tint : null; if (d.outfit) d.style = ''; if (d.style || d.outfit) d.plain = false;
    d.level = max(1, min(20, floor(Number(d.level)) || 1)); d.pick = d.pick && typeof d.pick === 'object' && !Array.isArray(d.pick) ? d.pick : {};
    if (d.tiny !== true || r.id !== 'fairy') delete d.tiny;
    if (d.method !== 'dice') { delete d.method; delete d.dice; } else d.dice = DA.clean(d.dice);
    const n = d.points; if (d.method === 'dice') d.points = DA.points(d.dice); else if (!n || Object.keys(ABILITY).some(k => !Number.isInteger(n[k])) || Object.values(n).sort((a, b) => b - a).join() !== SET.join()) d.points = Object.fromEntries(order(d.classId).map((k, i) => [k, SET[i]]));
    try { return equip(d).draft; } catch { delete d.choices; delete d.armorId; delete d.weaponId; return equip(d).draft; }
  }
  // Su ficha del reglamento en el nivel que se escogió: qué le toca decidir y cómo queda.
  const ficha = d => F.build(d, {order: order(d.classId), peoples: Z.PEOPLES[d.speciesId] || null, classSkills: skills(d).picked});
  /* Borrador → héroe del mundo. El héroe guarda el borrador (making), con todo lo escogido, para volver a abrirlo o subirlo de nivel. */
  function hero(v, made = null) {
    const d = tidy(v), k = kit(d), f = made?.skills ? made : ficha(d), num = d.tiny ? Z.shrink(f.scores) : f.scores, known = Object.fromEntries(f.skills.map(id => [id, f.expertise.includes(id) ? 2 : 1])), tools = !!f.character?.tools.includes('thieves') || d.classId === 'rogue' || d.classId === 'artificer';
    return Z.fit({name: d.name || 'Sin nombre', job: RT.classes[d.classId], seed: d.seed || d.name || 'Sin nombre', again: d.again, classId: d.classId, speciesId: d.speciesId, subraceId: d.subraceId, ancestry: d.ancestry, ...(d.tiny && {tiny: true}), body: d.body, look: d.look, wearing: d.wearing, plain: d.plain, style: d.style, tint: d.tint, outfit: d.outfit, armorId: d.armorId, weaponId: d.weaponId, shield: d.shield, ...num, level: f.level, prof: R.proficiency(f.level), ...(f.subclassId && {subclassId: f.subclassId}), ...(f.feats.length && {feats: f.feats}), ...known, ...(tools && {tools: 1}), items: k.items, coins: k.coins, making: {...d, pick: f.pick, look: undefined, outfit: undefined}});
  }
  /* Subir de nivel dentro del juego. No se vuelve a armar al héroe: se le suma lo que cambió entre un nivel y el otro,
   * así conserva lo que trae, lo que se puso, sus números cambiados a mano y su aspecto. */
  const canLevel = h => !!(h && h.making && own(CLASS, h.classId) && (h.making.level || 1) < 20);
  function levelPlan(h, picks = {}) {
    const old = tidy(h.making), was = ficha(old), d = {...old, level: old.level + 1, pick: picks}, now = F.build(d, {order: order(d.classId), peoples: Z.PEOPLES[d.speciesId] || null, classSkills: skills(d).picked, locked: was.pick});
    return {from: old.level, level: d.level, draft: d, was, now};
  }
  function levelUp(h, picks = {}, hpRoll = null) {
    if (!canLevel(h)) return h;
    const {draft: d, was, now} = levelPlan(h, picks); if (!now.character) throw Error(now.error);
    const out = {...h, level: d.level, prof: R.proficiency(d.level), ...(now.subclassId && {subclassId: now.subclassId}), ...(now.feats.length && {feats: now.feats}), making: {...h.making, level: d.level, pick: now.pick}}, base = {...h.base};
    for (const k of Object.keys(ABILITY)) { const up = now.scores[k] - was.scores[k]; if (up) out[k] = (h[k] ?? was.scores[k]) + up; }
    const put = (k, v) => { out[k] = v; if (h.base) base[k] = v; };
    for (const k of now.skills) if (!was.skills.includes(k)) put(k, max(h[k] || 0, now.expertise.includes(k) ? 2 : 1));
    for (const k of now.expertise) if (!was.expertise.includes(k)) put(k, 2);
    if (now.character.tools.includes('thieves') && !h.tools) put('tools', 1);
    if (h.base) out.base = base;
    if (hpRoll) out.making.hp = {classId: h.classId, rolls: {...(h.making.hp?.classId === h.classId ? h.making.hp.rolls : {}), [d.level]: hpRoll}};
    return Z.fit(out);
  }
  // Volver a abrir a alguien ya creado. Los que vienen hechos con el juego se toman como punto de partida.
  const reopen = h => tidy({...(h.making || {speciesId: h.speciesId, classId: h.classId, name: h.name, body: /a$/i.test(h.name) ? 'fem' : 'masc', seed: h.seed || h.name}), look: h.look || null, outfit: h.outfit || null});

  const WORD = {ninguno: 'Sin nada', ninguna: 'Sin nada', punta_corazon: 'De corazón', aguila_calva: 'Águila calva', aguila: 'Águila', ciguena: 'Cigüeña', bajo_ojos: 'Bajo los ojos', pecas_luz: 'Pecas de luz', pomulo: 'Pómulo', dragon: 'De dragón', puas: 'Púas', esceptico: 'Escéptico', atletico: 'Atlético', clasica: 'Clásica', libelula: 'Libélula', petalos: 'Pétalos', '': 'Sin marca'}, word = v => WORD[v] ?? (t => t[0].toUpperCase() + t.slice(1))(String(v).replace(/_/g, ' '));
  const FEATURE = {horns: 'Cuernos', hornColor: 'Color de cuernos', crest: 'Cresta', tail: 'Cola', tusks: 'Colmillos', beard: 'Barba', nose: 'Nariz', bird: 'Ave', fae: 'Magia', faeWing: 'Alas', lineage: 'Linaje', sign: 'Marca de nacimiento', ear: 'Orejas'};
  const TABS = [['listos', 'Listos'], ['raza', 'Raza'], ['clase', 'Clase'], ['nivel', 'Nivel'], ['conjuros', 'Conjuros'], ['numeros', 'Números'], ['cuerpo', 'Cuerpo'], ['cara', 'Cara'], ['pelo', 'Pelo'], ['ropa', 'Ropa']];
  const WHAT = ['race', 'skin', 'body', 'face', 'hair', 'glasses'], look = spec => Object.fromEntries(WHAT.filter(k => spec?.[k] !== undefined).map(k => [k, copy(spec[k])]));

  /* Una elección doblada. el: el que arma elementos; unfolded: cuáles están abiertas; decide: guardar lo escogido. */
  function folder({el, unfolded, decide}) {
    const button = (text, go, cls = '', on) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = go; if (on !== undefined) b.setAttribute('aria-pressed', String(!!on)); return b; };
    return function fold(g) {
      const box = el('details', 'm-fold'), head = el('summary'), names = g.value.map(id => g.options.find(o => o.id === id)?.name).filter(Boolean), short = g.count > 1 && g.picked.length < g.count;
      const fresh = g.kept ? g.value.filter(id => !g.kept.includes(id)).map(id => g.options.find(o => o.id === id)?.name).filter(Boolean) : null;
      head.append(el('strong', '', g.title), el('span', '', fresh && !short ? (fresh.length ? 'Nuevo: ' + fresh.join(', ') : 'Sin cambios') : short ? `${g.picked.length} de ${g.count}: lo que falte se llena solo` : g.repeat ? (g.value[0] === g.value[1] ? '+2 ' + names[0] : names.map(n => '+1 ' + n).join(', ')) : names.join(', ') || 'Nada que escoger')); box.append(head); box.open = unfolded.has(g.key);
      const fill = () => {
        if (box.dataset.full) return; box.dataset.full = '1'; if (g.note) box.append(el('p', 'm-help', g.note));
        if (g.repeat) { for (let i = 0; i < g.count; i++) { const chips = el('div', 'm-pick m-slim'); for (const o of g.options) { const b = button('', () => { const next = [...g.value]; next[i] = o.id; decide({[g.key]: next}); }, '', g.value[i] === o.id); b.append(el('strong', '', o.name), el('small', '', o.head)); chips.append(b); } box.append(el('h3', '', i ? 'Segundo punto' : 'Primer punto'), chips); } return; }
        if (g.count > 1) box.append(el('p', 'm-help', `Llevas ${g.picked.length} de ${g.count}. Toca uno puesto para quitarlo.`));
        const levels = [...new Set(g.options.map(o => o.level))].sort((a, b) => a - b), tap = id => { if (g.count === 1) { unfolded.delete(g.key); decide({[g.key]: id}); return; } const on = g.picked.includes(id), fixed = v => g.kept?.includes(v) && !g.swap, out = g.picked.find(v => !fixed(v)); if (on && fixed(id)) return;
          if (g.swap) { // de lo que ya sabía solo sale uno; lo nuevo se reemplaza sin tocar lo demás
            if (on && g.kept.includes(id) && g.kept.filter(v => !g.picked.includes(v)).length >= g.swap) return; const drop = !on && g.picked.length >= g.count ? [...g.picked].reverse().find(v => !g.kept.includes(v)) : null; if (!on && g.picked.length >= g.count && !drop) return; decide({[g.key]: on ? g.picked.filter(v => v !== id) : [...g.picked.filter(v => v !== drop), id]}); return; }
          decide({[g.key]: on ? g.picked.filter(v => v !== id) : [...(g.picked.length >= g.count ? g.picked.filter(v => v !== out) : g.picked), id]}); };
        for (const level of levels) {
          const chips = el('div', 'm-pick'); for (const o of g.options.filter(x => x.level === level)) { const b = button('', () => tap(o.id), '', g.picked.includes(o.id)); b.append(el('strong', '', o.name)); if (o.head && levels.length === 1) b.append(el('small', 'm-tag', o.head)); if (o.info) b.append(el('small', '', o.info)); chips.append(b); }
          if (level !== undefined && levels.length > 1) box.append(el('h3', '', level ? 'Nivel ' + level : 'Trucos')); box.append(chips);
        }
      };
      if (box.open) fill(); box.ontoggle = () => { if (box.open) { unfolded.add(g.key); fill(); } else unfolded.delete(g.key); };
      return box;
    };
  }

  // Los rasgos de clase que aparecen con este nivel, con su nombre. Los que no tienen nombre en español no se listan.
  const traitName = (id, classId) => { const base = id.replace(new RegExp('^' + classId + '-'), '').replace(/-(\d.*|d\d+|cr-.*)$/, ''); return LT?.names?.[id] || LT?.names?.[base] || ''; };
  function gains(plan, classId) {
    const had = new Set(plan.was.character?.features.class.features || []), names = (plan.now.character?.features.class.features || []).filter(id => !had.has(id) && !/ability-score|-\d+-improvement/.test(id)).map(id => traitName(id, classId)).filter(Boolean);
    return [...new Set(names)];
  }
  const slotText = s => Object.entries(s || {}).map(([l, n]) => `${n} de nivel ${l}`).join(', ');

  /* El panel de subir de nivel: qué se gana y solo lo que ese nivel pide escoger. Todo viene ya puesto; basta un toque.
   * hp(héroe): los puntos de golpe que el mundo le da. done(héroe nuevo). cancel(). */
  function openLevel({el, drawer, hero: h, hp, done, cancel}) {
    let picks = {}, closed = false; const unfolded = new Set(), body = el('div', 'm-make'), status = el('p', 'm-help'); status.setAttribute('role', 'status');
    const button = (text, go, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = go; return b; };
    const fold = folder({el, unfolded, decide: v => { picks = {...picks, ...v}; paint(); }});
    let next = h, plan = null, rolling = false;
    // El dado de vida: lo tirado queda apuntado aunque se cierre sin subir.
    const level = (h.making.level || 1) + 1, sides = R.classes[h.classId].hitDie, key = `pg:${h.seed || h.name}:${h.name}:${h.classId}:${level}`, kept = h.making.hp?.classId === h.classId ? h.making.hp.rolls?.[level] : null;
    let roll = kept >= 1 && kept <= sides ? {n: DA.MAX, dice: [kept]} : (r => DA.isRoll(r, 1, sides) ? r : null)(DA.box.get(key)), go = null;
    function dice() {
      rolling = true; drawer.classList.add('m-rolling'); status.textContent = '';
      body.replaceChildren(DA.table({doc: drawer.ownerDocument, title: `Puntos de golpe de nivel ${level}`, sides, count: 1, bonus: R.modifier(next.con ?? 10), why: 'de Constitución', least: 1, unit: 'PG que ganas', roll, rolled: r => { roll = r; DA.box.set(key, r); }, done: () => { rolling = false; drawer.classList.remove('m-rolling'); paint(); drawer.scrollTop = 0; }}));
      drawer.scrollTop = 0;
    }
    function paint() {
      if (rolling) return; const top = drawer.scrollTop; plan = levelPlan(h, picks); status.textContent = plan.now.error ? F.errorText(plan.now.error) : ''; if (!plan.now.error) next = levelUp(h, picks, roll?.dice[0]);
      if (go) go.disabled = !roll;
      const list = el('ul', 'm-can'), add = t => list.append(el('li', '', t)), was = hp(h), is = hp(next), news = gains(plan, h.classId), magic = plan.now.magic;
      add(roll ? `Puntos de golpe: ${was} → ${is} (sacaste ${roll.dice[0]} en el d${sides})` : `Puntos de golpe: ${was} + lo que saques en tu d${sides}`); if (next.prof !== (h.prof || 2)) add(`Bono de competencia: +${next.prof}`);
      if (magic && slotText(magic.slots) !== slotText(plan.was.magic?.slots)) add(`Espacios de conjuro: ${slotText(magic.slots)}`);
      if (news.length) add(`Rasgos nuevos: ${news.join(', ')}`);
      const asks = plan.now.groups.filter(g => g.key !== 'prepared' && g.key !== 'runesNow'), may = plan.now.groups.filter(g => g.key === 'prepared' || g.key === 'runesNow');
      const hpRow = el('div', 'm-row'); hpRow.append(button(!roll ? `Tirar mi d${sides} de vida` : roll.n < DA.MAX ? 'Ver mi dado o tirar otra vez' : 'Ver mi dado', dice, roll ? '' : 'main'));
      const out = [el('h3', '', 'Lo que ganas'), list, hpRow];
      if (asks.length) out.push(el('h3', '', 'Lo que escoges'), el('p', 'm-help', 'Ya viene algo puesto; abre lo que quieras cambiar.'), ...asks.map(fold));
      if (may.length) out.push(el('h3', '', 'También puedes cambiar'), ...may.map(fold));
      body.replaceChildren(...out); drawer.scrollTop = top;
    }
    const shut = () => { closed = true; drawer.hidden = true; drawer.className = 'm-panel'; watch.disconnect(); }, back = () => { if (closed) return; shut(); cancel(); };
    const watch = new root.MutationObserver(() => { if (drawer.hidden) back(); }), head = el('header'), x = button('✕', back), foot = el('div', 'm-row m-foot'), title = `Subir a nivel ${(h.making.level || 1) + 1}`; x.setAttribute('aria-label', 'Cerrar sin subir'); head.append(el('h2', '', title), x);
    foot.append(button('Todavía no', back)); go = button(title, () => { if (closed || plan.now.error || !roll) return; shut(); DA.box.set(key, null); done(next); }, 'main'); go.disabled = !roll; foot.append(go);
    drawer.className = 'm-panel m-low-panel m-maker'; drawer.setAttribute('aria-label', title); drawer.replaceChildren(head, el('p', 'm-help', `${h.name}, ${RT.classes[h.classId].toLowerCase()}. Lo que escojas al subir queda fijo.`), status, body, foot); drawer.hidden = false; paint(); drawer.scrollTop = 0; watch.observe(drawer, {attributes: true, attributeFilter: ['hidden']}); return {close: back};
  }

  /* h: preview(héroe) → ficha dibujada, guide(perfil) → qué ofrece el Motor para esa raza, done(héroe), cancel(), aim(cerca). */
  function open({el, drawer, h, from = null}) {
    let d = h.start ? tidy(h.start) : from ? reopen(from) : made(MADE[floor(Math.random() * MADE.length)]), tab = from || h.start ? 'raza' : 'listos', pasted = '', guide = null, busy = false, again = false, closed = false, wait = 0; const unfolded = new Set(), body = el('div', 'm-make'), tabs = el('div', 'm-pick m-slim m-steps'), status = el('p', 'm-help'); status.setAttribute('role', 'status');
    const button = (text, go, cls = '', on) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = go; if (on !== undefined) b.setAttribute('aria-pressed', String(!!on)); return b; };
    // Dibujar tarda un poco: si se toca mucho seguido, solo se hace el último.
    const later = (ms = 140) => { root.clearTimeout(wait); wait = root.setTimeout(draw, ms); };
    async function draw() {
      if (closed) return; if (busy) { again = true; return; } busy = true; status.textContent = 'Dibujando…'; const asked = d; let fail = false;
      try { const v = hero(d), [spec, g] = await Promise.all([h.preview({...v, draft: true}), h.guide(v)]); if (closed) return; const first = !guide || guide.key !== asked.speciesId + asked.subraceId; guide = {...g, key: asked.speciesId + asked.subraceId}; if (spec && !d.look && d === asked) { d = {...d, look: look(spec)}; paint(); } else if (first) paint(); }
      catch (error) { fail = true; console.error('[Lumen creador]', error); }
      busy = false; if (closed) return; status.textContent = fail ? 'No se pudo dibujar ese cambio. Prueba con otro.' : ''; if (again) { again = false; draw(); }
    }
    /* Dados de característica: tres por cada una. Lo de un personaje ya guardado con dados no se vuelve a tirar. */
    const diceKey = from ? 'pj:' + from.name : 'nuevo', prior = from?.making || h.start, sealed = prior?.method === 'dice', pool = () => sealed ? DA.clean(prior.dice) : DA.clean(DA.box.get(diceKey)), tied = () => sealed || Object.values(pool()).some(DA.locked);
    const bound = () => tied() ? {method: 'dice', dice: pool()} : {};
    let rolling = null;
    const most = v => v.level > (h.most || 20) ? {...v, level: h.most} : v;
    const set = (v, ms) => { d = tidy(most({...d, ...v, ...bound()})); paint(); later(ms); }, fresh = v => set({...v, look: null}), part = (k, v, ms) => { if (!d.look) return; d = {...d, look: {...d.look, [k]: v !== null && typeof v === 'object' ? {...d.look[k], ...v} : v}}; paint(); later(ms); };
    const row = (title, list, now, go, cls = 'm-pick m-slim') => { const box = el('div', cls); box.setAttribute('role', 'group'); box.setAttribute('aria-label', title); box.append(...list.map(([id, text, info]) => { const b = button('', () => go(id), '', id === now); b.append(el('strong', '', text)); if (info) { b.title = info; } return b; })); return [el('h3', '', title), box]; };
    const dyes = (title, list, now, go) => { const box = el('div', 'm-dyes'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', title); [...new Set([...(now && !list.includes(now) ? [now] : []), ...list])].forEach((c, i) => { const b = button('', () => go(c), 'm-dye', c === now); b.style.setProperty('--tono', c); b.setAttribute('aria-label', `${title} ${i + 1}`); box.append(b); }); return [el('h3', '', title), box]; };
    const slide = (title, value, a, b, step, tell, go) => { const l = el('label', '', title), v = el('b', '', tell(value)), i = el('input'); i.type = 'range'; i.min = a; i.max = b; i.step = step; i.value = value; i.oninput = () => { v.textContent = tell(Number(i.value)); go(Number(i.value)); }; l.append(v, i); return l; }, quiet = (k, v) => { if (!d.look) return; d = {...d, look: {...d.look, [k]: {...d.look[k], ...v}}}; later(260); };
    /* Cada elección del reglamento va doblada: se lee qué lleva puesto y se abre solo la que se quiere cambiar. */
    const decide = v => { d = tidy({...d, pick: {...d.pick, ...v}}); status.textContent = ''; paint(); };
    const fold = folder({el, unfolded, decide});
    const folds = (f, pick) => f.groups.filter(pick).map(fold), ofBack = g => g.key.startsWith('bg'), ofRace = g => g.tab === 'origen' && !ofBack(g);
    const facts = list => { const u = el('ul', 'm-can'); for (const t of list) u.append(el('li', '', t)); return u; };

    const choose = v => { d = v; field.value = d.name; status.textContent = ''; paint(); later(0); };
    // Al azar, pero que se pueda jugar: raza, clase y un conjunto de los del ajuar.
    const chance = () => { const pick = a => a[floor(Math.random() * a.length)], r = pick(races), s = pick([...(guide?.styles || []).map(v => v.id), '', '']); choose(tidy({name: field.value, speciesId: r.id, subraceId: r.subs.length ? pick(r.subs).id : '', ancestry: r.dragons ? pick(r.dragons).id : '', body: pick(['fem', 'masc']), classId: pick(Object.keys(CLASS)), style: s, tint: guide?.tints ? floor(Math.random() * guide.tints.length) : null, seed: 'azar-' + Math.random().toString(36).slice(2, 9), level: d.level})); };
    const PAGE = {
      listos() {
        const cards = el('div', 'm-pick m-made'); cards.setAttribute('role', 'group'); cards.setAttribute('aria-label', 'Personajes listos');
        for (const m of MADE) { const b = button('', () => choose(tidy({...made(m), level: d.level})), '', d.seed === 'hecho-' + m[0]); b.append(el('strong', '', m[0]), el('small', '', `${raceOf(m[1]).name}, ${RT.classes[m[4]].toLowerCase()}`)); b.title = m[7]; cards.append(b); }
        const now = MADE.find(m => d.seed === 'hecho-' + m[0]), lot = el('div', 'm-row'); const l = el('label', 'm-paste', 'Ficha de tu personaje'), t = el('textarea'), go = el('div', 'm-row'); t.rows = 3; t.value = pasted; t.spellcheck = false; t.placeholder = 'Pega aquí la ficha copiada'; t.oninput = () => { pasted = t.value; }; l.append(t); lot.append(button('Sorpréndeme', chance), button('Desde una imagen', () => { l.scrollIntoView({block: 'center'}); t.focus({preventScroll: true}); }));
        go.append(button('Usar esta ficha', () => { try { choose(sheet(pasted, d)); status.textContent = ''; } catch (error) { status.textContent = error.message; drawer.scrollTop = 0; } }));
        return [el('p', 'm-help', now ? now[7] + '.' : 'Escoge uno y juega. Si quieres, en las otras pestañas le cambias lo que gustes.'), lot, cards, el('h3', '', 'Desde una imagen'), el('p', 'm-help', 'En la app Motor de personajes sube tu imagen, copia la ficha que te arma y pégala aquí. Su cara, su cuerpo y su ropa pasan al juego; la armadura y las armas las pone su clase.'), l, go];
      },
      raza() {
        const r = raceOf(d.speciesId), f = ficha(d), g = Z.gifts({...d, con: f.scores.con}), out = [...row('Raza', races.map(x => [x.id, x.name, x.note]), d.speciesId, id => fresh({speciesId: id, subraceId: '', ancestry: '', pick: {}})), el('p', 'm-help', r.note + '.')];
        if (r.id === 'fairy') { out.push(...row('Tamaño', [['', 'Normal'], ['si', 'Diminuta']], d.tiny ? 'si' : '', id => fresh({tiny: !!id}))); if (d.tiny) out.push(el('p', 'm-help', Z.TINY + '.')); }
        if (r.subs.length) out.push(...row('Linaje', r.subs.map(s => [s.id, s.name]), d.subraceId, id => fresh({subraceId: id, pick: {}}))); if (r.dragons) out.push(...row('Ascendencia', r.dragons.map(s => [s.id, s.name]), d.ancestry, id => fresh({ancestry: id})));
        const own = folds(f, ofRace); if (own.length) out.push(el('h3', '', 'Lo que su gente le deja escoger'), ...own);
        out.push(el('h3', '', 'Lo que ya funciona en el mundo'), facts(g.live)); if (g.table.length) out.push(el('h3', '', 'Lo que se resuelve en la mesa'), facts(g.table)); return out;
      },
      cuerpo() {
        const out = row('Cuerpo', [['fem', 'De mujer'], ['masc', 'De hombre']], d.body, id => fresh({body: id})), L = d.look; if (!L || !guide) return out; const [a, b] = guide.tall, y = L.body.height || (a + b) / 2;
        out.push(...row('Complexión', guide.builds[d.body].map(v => [v, word(v)]), L.body.build, v => part('body', {build: v, mix: v, mixAmount: 0}))); const f = el('div', 'm-fields'); f.append(slide('Estatura', y, a, b, .01, v => { const n = Math.round(v / .0254); return `${v.toFixed(2)} m · ${floor(n / 12)}′${n % 12}″`; }, v => quiet('body', {height: v})), slide('Hombros', L.body.shoulders ?? 1, .9, 1.12, .01, v => Math.round(v * 100) + ' %', v => quiet('body', {shoulders: v})), slide('Cadera', L.body.hips ?? 1, .9, 1.12, .01, v => Math.round(v * 100) + ' %', v => quiet('body', {hips: v}))); out.push(f);
        if (guide.skins.length) out.push(...dyes('Piel', guide.skins, L.skin, c => part('skin', c))); for (const [k, list] of Object.entries(guide.traits)) if (!['beard', 'nose', 'sign'].includes(k)) out.push(...row(FEATURE[k] || word(k), list.map(v => [v, word(v)]), L.race[k] ?? list[0], v => part('race', {[k]: v}))); return out;
      },
      cara() {
        const L = d.look; if (!L || !guide) return []; const out = [...row('Ojos', guide.eyes.map(v => [v, word(v)]), L.face.eyes, v => part('face', {eyes: v})), ...dyes('Color de ojos', guide.irises, L.face.eyeColor, c => part('face', {eyeColor: c, eyeColor2: undefined})), ...row('Cejas', guide.brows.map(v => [v, word(v)]), L.face.brows, v => part('face', {brows: v}))];
        if (!guide.muzzle) { out.push(...row('Boca', guide.mouths.map(v => [v, word(v)]), L.face.mouth, v => part('face', {mouth: v})), ...row('Barbilla', guide.chins.map(v => [v, word(v)]), L.body.chin, v => part('body', {chin: v}))); }
        for (const k of ['nose', 'sign', ...(d.body === 'masc' ? ['beard'] : [])]) if (guide.traits[k]) out.push(...row(FEATURE[k], guide.traits[k].map(v => [v, word(v)]), L.race[k] ?? guide.traits[k][0], v => part('race', {[k]: v}))); out.push(...row('Señas', [['', 'Sin marca'], ['lunar', 'Lunar'], ['cicatriz', 'Cicatriz']], L.face.mark || '', v => part('face', {mark: v}))); return out;
      },
      pelo() {
        const L = d.look; if (!L || !guide) return []; if (guide.bald) return [el('p', 'm-help', 'A esta gente no le crece pelo.')]; const same = c => Object.entries(c.cut).every(([k, v]) => ['wave', 'length', 'seed'].includes(k) || L.hair[k] === v);
        return [...row('Corte', [...guide.cuts.map(c => [c.name, c.name]), ...(d.body === 'masc' ? [['calvo', 'Rapado']] : [])], L.hair.back === 'calvo' ? 'calvo' : guide.cuts.find(same)?.name, n => part('hair', n === 'calvo' ? {back: 'calvo', fringe: 'ninguno', sides: 'ninguna', tied: 'nada'} : {...guide.cuts.find(c => c.name === n).cut, ahoge: 0})), ...dyes('Color de pelo', guide.hairs, L.hair.color, c => part('hair', {color: c}))];
      },
      ropa() {
        const v = d.wearing, wear = o => set({wearing: {...v, ...o}});
        const sets = [...(d.outfit ? [['imagen', 'La de su imagen']] : []), ['', d.armorId === 'none' ? 'Lo de su clase' : 'Ropa sencilla'], ...(guide?.styles || []).map(s => [s.id, s.name])], tints = guide?.tints || [], dress = [...row('Conjunto', sets, d.outfit ? 'imagen' : d.style, id => id === 'imagen' || set({style: id, outfit: null}))];
        if (!d.outfit && (d.style || d.armorId === 'none' && !d.plain) && tints.length) { const box = el('div', 'm-dyes'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Colores'); tints.forEach((t, i) => { const b = button('', () => set({tint: i}), 'm-dye m-trio', i === d.tint); t.forEach((c, j) => b.style.setProperty('--t' + j, c)); b.setAttribute('aria-label', 'Colores ' + (i + 1)); box.append(b); }); dress.push(el('h3', '', 'Colores'), box); }
        if (d.outfit || d.style) return [el('p', 'm-help', d.armorId === 'none' ? 'Es lo que lleva puesto.' : 'Se combina con su armadura: una parte va debajo y otra encima.'), ...dress];
        return [...dress, el('p', 'm-help', d.armorId === 'none' ? 'Sin armadura puede llevar el atuendo de su oficio o su propia ropa.' : 'La lleva debajo de la armadura; es lo que se le ve al quitársela.'), ...(d.armorId === 'none' ? row('Qué lleva puesto', [['oficio', 'Atuendo de su clase'], ['propia', 'Su propia ropa']], d.plain ? 'propia' : 'oficio', id => set({plain: id === 'propia'})) : []), ...row('Prenda', E.CLOTHES.map(c => [c.id, c.name, c.info]), v.id, id => wear({id})), ...tones('Camisa', E.SHIRTS, v.shirt, c => wear({shirt: c})), ...tones('Pantalón o falda', E.PANTS, v.pants, c => wear({pants: c}))];
      },
      clase() {
        const k = kit(d), out = [...row('Clase', Object.keys(CLASS).map(id => [id, RT.classes[id]]), d.classId, id => set({classId: id, pick: {}, backgroundId: CLASS[id][1], choices: undefined, armorId: undefined, weaponId: undefined, shield: undefined, skills: undefined, points: undefined, plain: false, look: d.look, style: '', tint: null})), ...row('Trasfondo', BACK.map(id => [id, BT.names[id] || id]), d.backgroundId, id => set({backgroundId: id, choices: undefined}))], f = ficha(d); out.push(...folds(f, g => g.tab === 'clase' || ofBack(g)));
        for (const s of K.slots(d.classId, d.backgroundId)) { const c = d.choices[s.id], pick = (o, picks) => set({choices: {...d.choices, [s.id]: {option: o.id, picks}}, ...(/armor/.test(s.id) && {armorId: undefined}), ...(/weapon/.test(s.id) && {weaponId: undefined}), ...(/shield|weapons/.test(s.id) && {shield: undefined})}); const list = s.options.filter(o => K.available(o, d.classId)); if (list.length > 1) out.push(...row(KT.slots[s.id] || s.id, list.map(o => [o.id, name(o.id)]), c?.option, id => { const o = s.options.find(x => x.id === id); pick(o, o.group ? Array(o.count).fill(K.groups[o.group][0]) : []); })); const o = s.options.find(x => x.id === c?.option); if (o?.group) c.picks.forEach((now, i) => out.push(chooser(list.length > 1 || i ? 'Cuál' : KT.slots[s.id] || s.id, K.groups[o.group], now, v => pick(o, c.picks.map((p, j) => j === i ? v : p))))); }
        out.push(...row('Armadura puesta', [...k.armors, 'none'].filter((v, i, a) => a.indexOf(v) === i).map(id => [id, id === 'none' ? 'Ninguna' : name(id)]), d.armorId, id => set({armorId: id})), ...row('En la mano', [...k.weapons.map(id => [id, `${name(id)}, ${grip(id)}`]), [null, 'Nada']], d.weaponId, id => set({weaponId: id}))); if (k.shield) out.push(...row('Escudo', [[true, 'Puesto'], [false, 'Guardado']], d.shield, v => set({shield: v}))); if (k.shield && d.weaponId && two(d.weaponId)) out.push(el('p', 'm-help', 'Su arma ocupa las dos manos: el escudo va guardado.'));
        const co = k.coins; out.push(el('h3', '', 'Todo lo que trae'), el('p', 'm-help', k.items.map(i => name(i.id) + (i.quantity > 1 ? ' ×' + i.quantity : '')).join(', ') + `. ${co.gp || 0} piezas de oro.`)); return out;
      },
      nivel() {
        const f = ficha(d), top = h.most || 20, at = n => { if (n === d.level || n > top) return; d = tidy({...d, level: n}); status.textContent = ''; paint(); };
        const step = el('div', 'm-level'), less = button('−', () => at(d.level - 1)), more = button('+', () => at(d.level + 1)); less.disabled = d.level <= 1; more.disabled = d.level >= top; less.setAttribute('aria-label', 'Bajar un nivel'); more.setAttribute('aria-label', 'Subir un nivel'); step.append(less, el('strong', '', 'Nivel ' + d.level), more);
        const jump = el('div', 'm-pick m-jump'); jump.setAttribute('role', 'group'); jump.setAttribute('aria-label', 'Niveles de un toque'); for (const n of [1, 3, 5, 10, 20]) { const b = button(String(n), () => at(n), '', n === d.level); b.disabled = n > top; jump.append(b); }
        const out = [step, jump, el('p', 'm-help', `Bono de competencia +${R.proficiency(f.level)}.` + (f.subclassId ? '' : ` La especialización llega en el nivel ${f.subclassAt}.`))];
        if (top < 20 && h.levelNote) out.push(el('p', 'm-help', h.levelNote));
        const own = folds(f, g => g.tab === 'nivel'); if (own.length) out.push(...own); if (f.tiers?.length) out.push(el('p', 'm-help', 'Si no escoges, cada mejora sube lo que más usa su clase.'));
        if (f.error) out.push(el('p', 'm-help', F.errorText(f.error))); return out;
      },
      conjuros() {
        const f = ficha(d), m = f.magic, out = [];
        if (!m) out.push(el('p', 'm-help', f.groups.some(g => g.tab === 'conjuros') ? '' : `En el nivel ${d.level}, su clase no lanza conjuros propios.`));
        else out.push(el('p', 'm-help', 'Espacios: ' + Object.entries(m.slots).map(([l, n]) => `${n} de nivel ${l}`).join(', ') + '. Ya vienen escogidos; abre una lista para cambiarlos.'));
        out.push(...folds(f, g => g.tab === 'conjuros')); if (f.bonusSpells?.length) out.push(el('h3', '', 'Siempre listos por su especialización'), el('p', 'm-help', f.bonusSpells.map(F.spellName).join(', ') + '.'));
        if (m) out.push(el('p', 'm-help', 'Lo escogido queda en su ficha. En combate, el mundo todavía usa su propio libro corto de conjuros.')); return out;
      },
      numeros() {
        const f = ficha(d), v = hero(d, f), s = skills(d), dice = d.method === 'dice', box = el('div', 'm-nums');
        const how = el('div', 'm-row'); how.setAttribute('role', 'group'); how.setAttribute('aria-label', 'Cómo salen sus números');
        const fixed = button('Números fijos', () => set({method: 'fixed'}, 600), '', !dice); fixed.disabled = tied(); how.append(fixed, button('Tirar los dados', () => set({method: 'dice', dice: pool()}, 600), '', dice));
        if (dice) for (const k of Object.keys(ABILITY)) {
          const r = d.dice[k], line = el('div', 'm-score'), m = mod(v[k]), name = el('span', '', ABILITY[k]), val = el('b', '', r ? `${v[k]} (${m < 0 ? '−' + -m : '+' + m})` : '—');
          const act = button(!r ? 'Tirar' : sealed || DA.locked(r) ? 'Fija' : `Repetir (${DA.MAX - r.n})`, () => roll(k)); act.disabled = sealed && !r; act.setAttribute('aria-label', `${ABILITY[k]}: ${act.textContent}`); line.append(name, val, act); box.append(line);
        }
        else for (const k of Object.keys(ABILITY)) { const l = el('label', '', ABILITY[k]), i = el('select'); for (const n of SET) { const o = el('option', '', String(n)); o.value = n; o.selected = n === d.points[k]; i.append(o); } const m = mod(v[k]); i.onchange = () => { const to = Number(i.value), other = Object.keys(d.points).find(x => d.points[x] === to); set({points: {...d.points, [other]: d.points[k], [k]: to}}, 600); }; l.append(i, el('b', '', `${v[k]} (${m < 0 ? '−' + -m : '+' + m})`)); box.append(l); }
        const chips = el('div', 'm-row'); for (const id of s.list) { const on = s.picked.includes(id), b = button(SKILL[id], () => set({skills: on ? s.picked.filter(x => x !== id) : [...s.picked, id].slice(-s.count)}, 600), '', on); chips.append(b); }
        return [how, el('p', 'm-help', !dice ? 'Repartes 15, 14, 13, 12, 10 y 8. Al escoger un número, se cambia con el que lo tenía. Lo que ves a la derecha ya trae lo de su raza y sus mejoras.' : sealed ? 'Sus dados ya quedaron: estos son sus números.' : '4d6 sin el más bajo. Tres tiradas; la tercera queda fija.'), box, el('h3', '', `Habilidades de su clase: ${s.picked.length} de ${s.count}`), chips, el('p', 'm-help', `Por su trasfondo${s.race.length ? ' y su raza' : ''} ya sabe ${f.skills.filter(x => !s.picked.includes(x)).map(x => SKILL[x] + (f.expertise.includes(x) ? ' (pericia)' : '')).join(', ')}.`)];
      }
    };
    function roll(k) {
      const v = hero(d), bonus = d.dice[k] ? v[k] - d.points[k] : hero({...d, dice: {...d.dice, [k]: {n: 1, dice: [4, 4, 4, 4]}}})[k] - 12;
      rolling = k; drawer.classList.add('m-rolling'); status.textContent = '';
      body.replaceChildren(DA.table({doc: drawer.ownerDocument, title: ABILITY[k], sides: 6, count: 4, bonus, why: d.level >= 4 ? 'por su raza y mejoras' : 'por su raza', roll: pool()[k] || null,
        rolled: r => { const p = {...pool(), [k]: r}; DA.box.set(diceKey, p); set({method: 'dice', dice: p}, 600); },
        done: () => { rolling = null; drawer.classList.remove('m-rolling'); paint(); }}));
      drawer.scrollTop = 0;
    }
    const tones = (title, list, now, go) => { const [t, box] = dyes(title, Object.values(list), now, go), names = Object.keys(list); [...box.children].forEach(b => { const c = b.style.getPropertyValue('--tono'), n = names.find(k => list[k] === c); if (n) { b.setAttribute('aria-label', n); b.title = n; } }); return [t, box]; };
    const chooser = (title, list, now, go) => { const l = el('label', 'm-which', title), i = el('select'); for (const id of list) { const o = el('option', '', name(id)); o.value = id; o.selected = id === now; i.append(o); } i.onchange = () => go(i.value); l.append(i); return l; };

    const who = el('label', 'm-which', 'Nombre'), field = el('input'); field.type = 'text'; field.maxLength = 40; field.autocomplete = 'off'; field.value = d.name; field.placeholder = 'Cómo se llama'; field.oninput = () => { d = {...d, name: field.value, seed: d.seed || 'nuevo-' + d.again}; status.textContent = ''; }; who.append(field);
    function paint() {
      if (rolling) return; const top = drawer.scrollTop, focus = drawer.contains(root.document.activeElement) ? root.document.activeElement.textContent : null, slides = [...body.querySelectorAll('.m-slim,.m-dyes')].map(b => [b.getAttribute('aria-label'), b.scrollLeft]);
      tabs.replaceChildren(...TABS.map(([id, t]) => button(t, () => { tab = id; drawer.scrollTop = 0; h.aim(/cara|pelo/.test(id)); paint(); }, '', id === tab))); const page = PAGE[tab](); body.replaceChildren(...(page.length ? page : [el('p', 'm-help', 'Un momento, se está dibujando.')])); drawer.scrollTop = top;
      for (const [k, x] of slides) { const b = [...body.querySelectorAll('.m-slim,.m-dyes')].find(v => v.getAttribute('aria-label') === k); if (b) b.scrollLeft = x; } if (focus) { const b = [...drawer.querySelectorAll('button')].find(v => v.textContent === focus); b?.focus({preventScroll: true}); }
      if (!slides.length) for (const b of body.querySelectorAll('.m-slim [aria-pressed=true]')) { const p = b.parentNode; p.scrollLeft = max(0, b.offsetLeft - p.clientWidth / 2); }
    }
    const shut = () => { closed = true; root.clearTimeout(wait); drawer.hidden = true; drawer.className = 'm-panel'; watch.disconnect(); }, back = () => { if (closed) return; shut(); h.cancel(); };
    const watch = new root.MutationObserver(() => { if (drawer.hidden) back(); }), head = el('header'), x = button('✕', back), foot = el('div', 'm-row m-foot'); x.setAttribute('aria-label', 'Cerrar sin guardar'); head.append(el('h2', '', h.title || (from ? 'Cambiar a ' + from.name : 'Crear personaje')), x);
    foot.append(button('Otro aspecto', () => { d = {...d, again: d.again + 1}; fresh({}); }), button(h.label || (from ? 'Guardar' : 'Listo, a jugar'), () => { d = tidy({...d, name: field.value}); if (!d.name) { status.textContent = 'Ponle nombre para guardarlo.'; field.focus(); drawer.scrollTop = 0; return; } const missing = d.method === 'dice' ? Object.keys(ABILITY).filter(k => !d.dice[k]) : []; if (missing.length) { tab = 'numeros'; rolling = null; drawer.classList.remove('m-rolling'); paint(); status.textContent = `Falta tirar ${missing.map(k => ABILITY[k]).join(', ')}.`; drawer.scrollTop = 0; return; } const taken = !from || from.name !== d.name ? h.taken?.(d.name) : false; if (taken) { status.textContent = 'Ya hay alguien con ese nombre. Escoge otro.'; field.focus(); drawer.scrollTop = 0; return; } const v = hero(d); shut(); if (d.method === 'dice' && !sealed) DA.box.set(diceKey, null); h.done(v, from); }, 'main'));
    drawer.className = 'm-panel m-low-panel m-maker'; drawer.setAttribute('aria-label', 'Crear personaje'); drawer.replaceChildren(head, who, status, tabs, body, foot); drawer.hidden = false; drawer.scrollTop = 0; watch.observe(drawer, {attributes: true, attributeFilter: ['hidden']}); d = tidy(most({...d, ...bound()})); h.aim(false); paint(); draw(); return {close: back};
  }
  return {open, hero, ficha, canLevel, levelPlan, levelUp, openLevel, tidy, made: () => MADE.map(made), sheet, kit, equip, skills, start, reopen, look, races, CLASS, SKILL, SET, name};
});
