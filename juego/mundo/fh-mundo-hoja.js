/* La hoja del personaje dentro del juego: lo que se gasta, sus conjuros, dotes y rasgos, cada uno con una línea.
 * También el permiso del director para subir de nivel. */
(function(root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, get = (file, name) => node ? require(file) : root[name];
  const api = factory(root, {C: get('./fh-mundo-creador.js', 'FHMundoCreador'), F: get('./fh-mundo-ficha.js', 'FHMundoFicha'), Z: get('./fh-mundo-razas.js', 'FHMundoRazas'), D: get('./fh-mundo-duelo.js', 'FHMundoDuelo'), H: get('./fh-mundo-hoja-textos.js', 'FH_MUNDO_HOJA_TEXT'),
    Cap: get('../rules/dnd/fh-dnd-capacities.js', 'FHDndCapacities'), LT: get('../rules/dnd/fh-dnd-level-strings.js', 'FH_DND_LEVEL_TEXT'), RT: get('../rules/dnd/fh-dnd-race-strings.js', 'FH_DND_RACE_TEXT'), BT: get('../rules/dnd/fh-dnd-background-strings.js', 'FH_DND_BACKGROUND_TEXT')});
  if (node) module.exports = api; else root.FHMundoHoja = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function(root, deps) {
  'use strict';
  const {C, F, Z, D, H, Cap, LT, RT, BT} = deps, {max, min} = Math;
  /* Lo que el combate del mundo ya lleva por su cuenta. */
  const WORLD = {'second-wind': 'aliento', 'action-surge': 'impetu', rage: 'furia'};

  /* Un dato por navegador y por personaje. */
  function box(key) {
    const memory = new Map();
    const all = () => { try { const v = JSON.parse(root.localStorage.getItem(key)); if (v && typeof v === 'object') return v; } catch { /* sin almacén */ } return Object.fromEntries(memory); };
    return {get: name => all()[name], set(name, v) { const a = all(); if (v === undefined) delete a[name]; else a[name] = v; memory.clear(); for (const [k, x] of Object.entries(a)) memory.set(k, x); try { root.localStorage.setItem(key, JSON.stringify(a)); } catch { /* dura lo que la partida */ } }};
  }
  const marks = box('lumen.usos'), permits = box('lumen.permiso');
  const used = (name, key) => marks.get(name)?.[key]?.n || 0;
  function use(name, key, delta, most, recovery = 'long-rest') {
    const all = {...(marks.get(name) || {})}, n = max(0, min(most, (all[key]?.n || 0) + delta)); if (n) all[key] = {n, r: recovery}; else delete all[key];
    marks.set(name, Object.keys(all).length ? all : undefined); return n;
  }
  /* Descanso largo: vuelve todo. Corto: lo que no pide el largo. */
  function rest(name, long) {
    const left = long ? {} : Object.fromEntries(Object.entries(marks.get(name) || {}).filter(([, v]) => v.r === 'long-rest')); marks.set(name, Object.keys(left).length ? left : undefined);
  }

  /* El permiso: el director lo publica como un hecho de la mesa y quien juega lo apunta. */
  /* El hecho lleva la llave del jugador además del nombre: con ocho en la mesa puede haber dos con el mismo personaje. */
  const factKey = (name, who = '') => `sube.${who}.${name}`.slice(0, 40);
  const permitted = (name, facts, who) => max(Number(permits.get(name)) || 0, Number(facts?.get(factKey(name, who))?.v) || 0);
  const permit = (name, level) => { if (level > (Number(permits.get(name)) || 0)) permits.set(name, level); };
  const forget = name => permits.set(name, undefined);

  const trait = (id, classId) => { const short = String(id).replace(new RegExp('^' + classId + '-'), ''), base = /spellcasting/.test(id) ? 'spellcasting' : /^flexible-casting/.test(id) ? 'flexible-casting' : short.replace(/-(\d.*|d\d+|cr-.*)$/, ''); const kin = /^destroy-undead/.test(short) ? 'destroy-undead-cr' : /^wild-shape-cr/.test(short) ? 'wild-shape-cr' : /^aura-improvements/.test(short) ? 'aura' : ''; const key = [kin, id, short, base, String(id).replace(/-(\d.*|d\d+|cr-.*)$/, '')].find(k => LT.names[k]); return key ? {id: key, name: LT.names[key], info: H.traits[key] || ''} : null; };
  function useName(id) {
    if (H.uses[id]) return {name: H.uses[id][0], info: H.traits[H.uses[id][1]] || H.uses[id][2] || ''};
    if (id.startsWith('arcanum-')) return {name: `Arcano de nivel ${id.slice(8)}`, info: H.traits['mystic-arcanum']};
    const spell = F.spellInfo(id); if (spell) return {name: F.spellName(id), info: spell.text || spell.head};
    return {name: F.featName(id) || id, info: F.featInfo(id)};
  }

  /* Los datos de la hoja. A quien viene hecho con el juego se le leen solo su clase y su raza. */
  function data(h) {
    const made = !!h?.making, level = D.levelOf(h), draft = made ? {...h.making, level: h.making.level || 1} : {...C.reopen(h), level};
    const who = C.ficha(C.tidy(draft)).character; if (!who) return null;
    const character = {...who, abilities: Object.fromEntries(Object.keys(who.abilities).map(k => [k, h[k] ?? who.abilities[k]]))}, f = character.features, classId = h.classId, people = Z.PEOPLES[h.speciesId];
    const clase = []; const seen = new Set();
    if (made && f.class.subclassId) clase.push({name: F.subName(f.class.subclassId), info: 'Tu especialización. Lo que da en juego lo lleva la mesa.'});
    for (const id of f.class.features || []) { if (/ability-score|-\d+-improvement/.test(id)) continue; const t = trait(id, classId); if (t && !seen.has(t.name)) { seen.add(t.name); clase.push(t); } }
    const gifts = Z.gifts(h), raza = [...(gifts.live || []).map(line => ({name: line.split(':')[0], info: line.includes(':') ? line.slice(line.indexOf(':') + 1).trim() : 'Ya funciona en el mundo.'}))];
    if (people) raza.push(...(gifts.table || []).map(line => ({name: line.split(':')[0], info: line.includes(':') ? line.slice(line.indexOf(':') + 1).trim() : 'Lo resuelve la mesa.'})));
    else for (const id of f.race.traits || []) { const t = RT.traits[id]; if (t) raza.push({name: t[0], info: t[1]}); }
    const dotes = made ? (f.feats || []).map(x => ({name: F.featName(x.id), info: F.featInfo(x.id)})) : [];
    const back = made ? BT.features[f.background.feature] : null, fondo = back ? [{name: back[0], info: back[1]}] : [];
    const known = new Map(), learn = (list, tag) => { for (const s of list || []) { if (s.minLevel > level || known.has(s.id)) continue; const i = F.spellInfo(s.id); if (i) known.set(s.id, {id: s.id, name: F.spellName(s.id), level: s.spellLevel || 0, head: i.head, info: i.text, tag}); } };
    if (made) { learn(character.spellcasting?.spells, ''); learn(f.background.spells, 'de su trasfondo'); for (const x of f.feats || []) learn(x.spells, 'de una dote'); }
    if (!people) learn(f.race.spells, 'de su raza');
    const spells = [...known.values()].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'es'));
    const uses = Cap.definitions(character).filter(d => !d.key.startsWith('class:slot:') && !(people && d.key.startsWith('race:'))).map(d => ({...d, ...useName(d.id), world: WORLD[d.id] || null}));
    const slots = Object.fromEntries(Object.entries(character.spellcasting?.slots || {}).filter(([, n]) => n > 0).map(([l, n]) => [l, n]));
    return {made, level, slots, recovery: character.spellcasting?.recovery || 'long-rest', uses, spells, clase, raza, dotes, fondo};
  }

  /* Lo que se ve. life: la vida del mundo (espacios y usos que gasta el combate). open: qué pliegues siguen abiertos. */
  function nodes({el, h, life, open = new Set(['usos'])}) {
    const sheet = data(h); if (!sheet) return [el('p', 'm-help', 'No se pudo leer su hoja.')];
    const fold = (id, title, ...inside) => { const d = el('details', 'm-fold'); d.open = open.has(id); d.ontoggle = () => { d.open ? open.add(id) : open.delete(id); }; d.append(el('summary', '', title), ...inside); return d; };
    const list = items => { const u = el('ul', 'm-saber'); for (const t of items) { const li = el('li'); li.append(el('strong', '', t.name)); if (t.head) li.append(el('small', '', t.tag ? `${t.head} · ${t.tag}` : t.head)); if (t.info) li.append(el('span', '', t.info)); u.append(li); } return u; };
    const counter = (name, left, most, note, change) => {
      const row = el('div', 'm-uso'), who = el('span'), n = el('b', '', `${left} de ${most}`); who.append(el('strong', '', name), el('small', '', note)); row.append(who, n);
      if (change) for (const [text, delta, label] of [['−', 1, `Gastar ${name}`], ['+', -1, `Devolver ${name}`]]) { const b = el('button', '', text); b.type = 'button'; b.setAttribute('aria-label', label); b.onclick = () => { const now = most - change(delta); n.textContent = `${now} de ${most}`; }; row.append(b); }
      return row;
    };
    const spend = [], world = life.sheet.slots, levels = new Set([...Object.keys(sheet.slots).map(Number), ...world.map((n, i) => n ? i + 1 : 0).filter(Boolean)]);
    for (const l of [...levels].sort((a, b) => a - b)) {
      if (world[l - 1]) spend.push(counter(`Espacios de nivel ${l}`, life.slots[l - 1], world[l - 1], 'los gasta el combate', null));
      else { const most = sheet.slots[l], key = 'slot:' + l; spend.push(counter(`Espacios de nivel ${l}`, most - used(h.name, key), most, 'márcalos aquí', d => use(h.name, key, d, most, sheet.recovery))); }
    }
    for (const u of sheet.uses) {
      const again = u.recovery === 'long-rest' ? 'vuelve con descanso largo' : 'vuelve con descanso corto';
      if (u.world) { const most = D.POWERS[u.world].uses; spend.push(counter(u.name, life.left(u.world), most, 'lo gasta el combate', null)); }
      else spend.push(counter(u.name, u.max - used(h.name, u.key), u.max, again, d => use(h.name, u.key, d, u.max, u.recovery)));
    }
    const out = [];
    if (spend.length) out.push(fold('usos', 'Para gastar', ...spend));
    if (sheet.spells.length) { const levelsOf = [...new Set(sheet.spells.map(s => s.level))]; out.push(fold('conjuros', `Conjuros que sabe (${sheet.spells.length})`, ...levelsOf.flatMap(l => [el('h3', '', l ? `Nivel ${l}` : 'Trucos'), list(sheet.spells.filter(s => s.level === l))]))); }
    for (const [id, title, items] of [['clase', 'De su clase', sheet.clase], ['raza', 'De su raza', sheet.raza], ['dotes', 'Dotes', sheet.dotes], ['fondo', 'De su trasfondo', sheet.fondo]]) if (items.length) out.push(fold(id, `${title} (${items.length})`, list(items)));
    if (!sheet.made) out.push(el('p', 'm-help', 'Viene hecho con el juego: sus conjuros y dotes los eliges al crear uno propio.'));
    return out;
  }

  return Object.freeze({data, nodes, used, use, rest, factKey, permitted, permit, forget});
});
