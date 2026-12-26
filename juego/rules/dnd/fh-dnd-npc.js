/* Blakpine Wood — NPC de D&D (fase 1): ficha de persona sobre una criatura del bestiario.
 * Exclusivo de DnD (REGLAS_MODO_DND §8): solo usa especies del bestiario D&D.
 *
 * En el editor, cualquier objeto puede llevar item.dndNpc: el NPC aparece junto a ese objeto
 * al cargar el mapa en una partida D&D (por ejemplo, el tendero junto al mostrador).
 *   item.dndNpc = {version:1, bestiaryId, relation, name, color?, greeting?, dmNote?, role?, trade?}
 * En la partida, la criatura lleva actor.npc = {version:1, name, color?, greeting?, dmNote?, sourceItem}
 * y, si se eligió un rol de vida, actor.life = {role, tag}.
 *
 * Qué ve cada quien (hoy DM y jugador comparten pantalla; la separación llega en la fase 3):
 *  - publicView(): nombre, color y frase. Nunca la nota del DM.
 *  - dmView():     todo, incluida la nota del DM.
 *  - describe():   cómo lo ve quien no lo conoce: «Guardia», «Tabernera», «Anciano». El nombre se aprende
 *                  preguntándolo (actor.npc.met) y puede sonar en boca de otros (actor.npc.heard).
 * Solo decide datos y posiciones: colocar, mover y dibujar siguen en el motor existente. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.FHDndNpc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const RELATIONS = ['neutral', 'ally', 'hostile'];
  const ROLES = ['', 'villager', 'guard', 'beast'];
  const ID_PREFIX = 'npc-';
  const AREA = /^(grass|dirt|room|cobblestone|outside|gravel|courtyard|hall|building)$/;
  const text = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  const note = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max);
  const tagOf = name => text(name, 60).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '_').replace(/[^\w.:-]/g, '').slice(0, 60);

  // Datos limpios del NPC; null si falta la especie o el nombre.
  function normalize(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const bestiaryId = text(raw.bestiaryId, 80), name = text(raw.name, 40);
    if (!/^[a-z0-9-]+$/.test(bestiaryId) || !name) return null;
    const out = {version: 1, bestiaryId, relation: RELATIONS.includes(raw.relation) ? raw.relation : 'neutral', name};
    if (/^#[0-9a-f]{6}$/i.test(String(raw.color || ''))) out.color = String(raw.color).toLowerCase();
    const greeting = note(raw.greeting, 280); if (greeting) out.greeting = greeting;
    const dmNote = note(raw.dmNote, 1000); if (dmNote) out.dmNote = dmNote;
    const trade = text(raw.trade, 30); if (trade) out.trade = trade;
    const languages = [...new Set((Array.isArray(raw.languages) ? raw.languages : []).filter(id => /^[a-z-]{2,20}$/.test(String(id))))].slice(0, 8); if (languages.length) out.languages = languages;
    if (ROLES.includes(raw.role) && raw.role) out.role = raw.role;
    return out;
  }

  // Marcadores de NPC de un piso: objetos con item.dndNpc válido, con su punto en metros.
  function spots(items, floor, cell) {
    const size = Number(cell) > 0 ? Number(cell) : 1;
    return (Array.isArray(items) ? items : []).flatMap(it => {
      const npc = normalize(it && it.dndNpc);
      if (!npc || it.id == null) return [];
      const area = AREA.test(String(it.type || ''));
      const x = (Number(it.x) + (area ? (Number(it.w) || 0) / 2 : 0)) * size, z = (Number(it.y) + (area ? (Number(it.h) || 0) / 2 : 0)) * size;
      if (!Number.isFinite(x) || !Number.isFinite(z)) return [];
      return [{id: ID_PREFIX + String(it.id).replace(/[^A-Za-z0-9-]/g, '-').slice(0, 76), itemId: String(it.id), floor, x, z, npc}];
    });
  }

  // Punto libre en espiral alrededor del marcador (el objeto suele ocupar su propia casilla).
  function freeSpotNear(spot, isFree, step = .76) {
    for (let r = 0; r <= 4; r++) {
      const n = Math.max(1, r * 8);
      for (let k = 0; k < n; k++) {
        const a = k / n * Math.PI * 2, p = {floor: spot.floor, x: spot.x + Math.cos(a) * r * step, z: spot.z + Math.sin(a) * r * step};
        if (isFree(p)) return p;
      }
    }
    return null;
  }

  // Coloca los NPC que aún no existen. Los que ya están (vivos o caídos) no se repiten,
  // así un NPC derrotado no reaparece al recargar.
  // deps = {place(state,{id,species,relation,position}) -> state, isFree(point,state) -> bool, limit?}
  function placeAll(state, list, deps) {
    let next = state, placed = 0, skipped = 0;
    const limit = Number.isFinite(deps && deps.limit) ? deps.limit : 24;
    for (const spot of Array.isArray(list) ? list : []) {
      if (next.actors && Object.hasOwn(next.actors, spot.id)) { skipped++; continue; }
      const count = Object.values(next.actors || {}).filter(a => a && a.mapParticipant).length;
      if (count >= limit) { skipped++; continue; }
      const at = freeSpotNear(spot, p => { try { return deps.isFree(p, next) === true; } catch (_) { return false; } });
      if (!at) { skipped++; continue; }
      try {
        const after = deps.place(next, {id: spot.id, species: spot.npc.bestiaryId, relation: spot.npc.relation, position: at});
        const actor = after.actors[spot.id];
        actor.npc = {version: 1, name: spot.npc.name, sourceItem: spot.itemId};
        for (const k of ['color', 'greeting', 'dmNote', 'languages', 'trade']) if (spot.npc[k]) actor.npc[k] = spot.npc[k];
        if (spot.npc.role) actor.life = {...(actor.life || {}), role: spot.npc.role, tag: tagOf(spot.npc.name)};
        next = after; placed++;
      } catch (_) { skipped++; }
    }
    return {state: next, placed, skipped};
  }

  const valid = a => !!(a && a.npc && a.npc.version === 1 && typeof a.npc.name === 'string' && a.npc.name);
  function label(actor, names) {
    if (valid(actor)) return actor.npc.name;
    const id = actor && actor.bestiaryId;
    return (names && names[id]) || id || '';
  }
  /* ---------- cómo lo ve quien no lo conoce ---------- */
  const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const HIS = /^(luca|bautista|borja|garcia|nikita|sasha|noa)$/, HER = /^(carmen|raquel|isabel|abril|sol|luz|flor|beatriz|ines|belen|pilar|mercedes|dolores|nieves|noor|ruth|esther|leonor|merit|astrid)$/;
  const TITLE = /^(senor|senora|guardia|capitan|capitana|sargento|sargenta|dama|lord|lady|don|dona|sir|fray|sor|padre|madre|hermano|hermana|maestro|maestra|viejo|vieja|abuelo|abuela|alcalde|alcaldesa)$/;
  // La misma lectura que usa el aspecto (juego/personajes/azar.js): así «Aldeana» se ve como aldeana. Solo gente inventada del mapa.
  function fem(name) {
    const raw = plain(name), title = /\b(la|dona|sor|lady|dama|madre|abuela|vieja|capitana|hermana|maestra)\b/.test(raw) ? true : /\b(el|don|fray|sir|lord|padre|abuelo|viejo|capitan|hermano|maestro)\b/.test(raw) ? false : null;
    if (title !== null) return title; const w = raw.split(/[^a-z]+/).filter(x => x && !TITLE.test(x))[0] || ''; if (HER.test(w)) return true; if (HIS.test(w)) return false; return /a$/.test(w);
  }
  // Oficios que se notan a simple vista, por el lugar donde trabaja o por cómo lo llaman.
  const TRADES = {smithy: ['Herrero', 'Herrera'], tavern: ['Tabernero', 'Tabernera'], artificer: ['Artífice', 'Artífice'], field: ['Campesino', 'Campesina'], market: ['Mercader', 'Mercader']};
  const KNOWN = /^(tabernero|posadero|herrero|molinero|panadero|carpintero|tendero|cazador|pescador|boticario|pastor|granjero|carnicero|curandero|sacerdote|sacerdotisa|mercader|alcalde|alcaldesa|leñador|minero|sastre|escriba|bardo|cocinero|mozo|criado|mendigo|tabernera|posadera|herrera|molinera|panadera|carpintera|tendera|cazadora|pescadora|boticaria|pastora|granjera|carnicera|curandera|leñadora|minera|cocinera|moza|criada|mendiga)$/i;
  const BY_TITLE = {guardia: 'Guardia', capitan: 'Capitán', capitana: 'Capitana', sargento: 'Sargento', sargenta: 'Sargenta', dama: 'Dama', lord: 'Noble', lady: 'Dama', sir: 'Caballero', fray: 'Fraile', sor: 'Monja', padre: 'Sacerdote', madre: 'Sacerdotisa', viejo: 'Anciano', vieja: 'Anciana', abuelo: 'Anciano', abuela: 'Anciana', alcalde: 'Alcalde', alcaldesa: 'Alcaldesa'};
  const LOOKS = {commoner: ['Aldeano', 'Aldeana'], guard: ['Guardia', 'Guardia'], noble: ['Noble', 'Noble'], thug: ['Matón', 'Matona'], scout: ['Explorador', 'Exploradora'], priest: ['Sacerdote', 'Sacerdotisa'], acolyte: ['Acólito', 'Acólita'], bandit: ['Bandido', 'Bandida'], knight: ['Caballero', 'Caballera'], mage: ['Mago', 'Maga'], druid: ['Druida', 'Druida']};
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  // {text, article}: article es 'un' o 'una' cuando se sabe; vacío si no.
  function describe(actor, names) {
    const id = actor?.bestiaryId, row = LOOKS[id], name = valid(actor) ? actor.npc.name : '', f = name ? fem(name) : false, art = f ? 'una' : 'un', out = text => ({text, article: art});
    if (name) {
      if (actor.npc.trade) return out(cap(actor.npc.trade));
      const first = plain(name).split(' ')[0]; if (BY_TITLE[first] && name.includes(' ')) return out(BY_TITLE[first]);
      const by = name.match(/\s(?:el|la)\s+([a-záéíóúñü]+)$/i); if (by && KNOWN.test(by[1])) return out(cap(by[1].toLowerCase()));
      const tongues = actor.npc.languages; if (Array.isArray(tongues) && tongues.length && !tongues.includes('common')) return out(f ? 'Forastera' : 'Forastero');
    }
    const trade = TRADES[actor?.life?.trade]; if (trade && row === LOOKS.commoner) return {text: trade[f ? 1 : 0], article: name ? art : 'un'};
    if (row) return {text: row[f ? 1 : 0], article: name ? art : 'un'};
    return {text: (names && names[id]) || id || '', article: ''};
  }
  const met = actor => !valid(actor) || actor.npc.met === true;
  // Nombre si ya se lo dijeron; si no, lo que se ve.
  const seenAs = (actor, names) => met(actor) ? label(actor, names) : describe(actor, names).text;
  // Para frases: «Marta te vio», «Un guardia te vio», «Lobo te vio».
  function someone(actor, names) { if (valid(actor) && met(actor)) return actor.npc.name; const d = describe(actor, names); return d.article ? cap(d.article) + ' ' + d.text.toLowerCase() : d.text; }
  const given = name => { const words = String(name || '').split(' '); while (words.length > 1 && TITLE.test(plain(words[0]))) words.shift(); return words.join(' ').replace(/\s+(?:el|la)\s+[a-záéíóúñü]+$/i, '') || name; };
  // Cómo se presenta cuando le preguntas.
  function introduce(actor) { const n = given(actor?.npc?.name), list = ['Me llamo ' + n + '.', n + '. ¿Y tú?', 'Dime ' + n + ', como todos.', 'Soy ' + n + '.']; return list[[...String(n)].reduce((h, c) => h * 31 + c.charCodeAt(0) >>> 0, 7) % list.length]; }
  /* Texto para el jugador (diario, avisos, finales): cambia los nombres que aún no conoce por lo que se ve.
   * people = actores del mapa. Un nombre que ya oyó (npc.heard) puede leerse, aunque no sepa a quién pertenece. */
  function veil(value, people, names) {
    let out = String(value || '');
    for (const a of (people || []).filter(a => valid(a) && !a.npc.met && !a.npc.heard).sort((x, y) => y.npc.name.length - x.npc.name.length)) {
      const d = describe(a, names), who = (d.article === 'una' ? 'la ' : 'el ') + d.text.toLowerCase();
      for (const n of new Set([a.npc.name, given(a.npc.name)])) if (n && n.length > 2) out = out.replace(new RegExp('(?<![\\p{L}])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}])', 'gu'), (all, at, full) => /(^|[.!?¡¿:«]\s*)$/.test(full.slice(0, at)) ? cap(who) : who);
    }
    return out.replace(/(^|[^\p{L}])a el /gu, '$1al ').replace(/(^|[^\p{L}])de el /gu, '$1del ');
  }
  // Nombres que suenan en una frase que el personaje entendió. Devuelve los actores que ahora le suenan.
  const mentions = (value, people) => (people || []).filter(a => valid(a) && !a.npc.met && !a.npc.heard && new RegExp('(?<![\\p{L}])' + given(a.npc.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}])', 'u').test(String(value || '')));

  function publicView(actor) {
    if (!valid(actor)) return null;
    const out = {name: actor.npc.name};
    if (actor.npc.color) out.color = actor.npc.color;
    if (actor.npc.greeting) out.greeting = actor.npc.greeting;
    return out;
  }
  function dmView(actor) {
    if (!valid(actor)) return null;
    return {...publicView(actor), dmNote: actor.npc.dmNote || '', sourceItem: actor.npc.sourceItem || ''};
  }
  return Object.freeze({ID_PREFIX, RELATIONS, ROLES, normalize, spots, freeSpotNear, placeAll, label, publicView, dmView, tagOf, describe, met, seenAs, someone, given, introduce, veil, mentions, fem});
});
