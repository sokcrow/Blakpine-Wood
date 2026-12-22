/* Blakpine Wood — NPC de D&D (fase 1): ficha de persona sobre una criatura del bestiario.
 * Exclusivo de DnD (REGLAS_MODO_DND §8): solo usa especies del bestiario D&D.
 *
 * En el editor, cualquier objeto puede llevar item.dndNpc: el NPC aparece junto a ese objeto
 * al cargar el mapa en una partida D&D (por ejemplo, el tendero junto al mostrador).
 *   item.dndNpc = {version:1, bestiaryId, relation, name, color?, greeting?, dmNote?, role?}
 * En la partida, la criatura lleva actor.npc = {version:1, name, color?, greeting?, dmNote?, sourceItem}
 * y, si se eligió un rol de vida, actor.life = {role, tag}.
 *
 * Qué ve cada quien (hoy DM y jugador comparten pantalla; la separación llega en la fase 3):
 *  - publicView(): nombre, color y frase. Nunca la nota del DM.
 *  - dmView():     todo, incluida la nota del DM.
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
        for (const k of ['color', 'greeting', 'dmNote', 'languages']) if (spot.npc[k]) actor.npc[k] = spot.npc[k];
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
  return Object.freeze({ID_PREFIX, RELATIONS, ROLES, normalize, spots, freeSpotNear, placeAll, label, publicView, dmView, tagOf});
});
