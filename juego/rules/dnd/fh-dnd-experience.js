/* PX y subida de nivel de D&D. Exclusivo del modo D&D.
 * - Cada criatura vale los PX de su valor de desafío (tabla del SRD 5.1).
 * - Sólo cobran los personajes que participaron: atacar, lanzar, curar, recibir un golpe o estar en la iniciativa
 *   a la vista del combate. El total se divide a partes iguales entre ellos.
 * - Los PX viven en la ficha (character.experience), así que pasan de una aventura a otra.
 */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./fh-dnd-progression.js') : root.FHDndProgression, node ? require('./fh-dnd-quick-heroes.js') : root.FHDndQuickHeroes);
  if (node) module.exports = api; else root.FHDndExperience = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (progression, quick) {
  'use strict';
  const LEVELS = Object.freeze([0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000]);
  const BY_CR = Object.freeze({0: 10, 0.125: 25, 0.25: 50, 0.5: 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800, 6: 2300, 7: 2900, 8: 3900, 9: 5000, 10: 5900, 11: 7200, 12: 8400, 13: 10000, 14: 11500, 15: 13000, 16: 15000, 17: 18000, 18: 20000, 19: 22000, 20: 25000, 21: 33000, 22: 41000, 23: 50000, 24: 62000, 25: 75000, 26: 90000, 27: 105000, 28: 120000, 29: 135000, 30: 155000});
  const whole = v => Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
  const worth = monster => whole(monster?.xp ?? BY_CR[monster?.cr] ?? 0);
  const levelFor = xp => { let l = 1; while (l < 20 && whole(xp) >= LEVELS[l]) l++; return l; };
  // Una ficha creada a nivel alto empieza en el mínimo de ese nivel.
  const total = character => Math.max(LEVELS[Math.max(1, Math.min(20, character?.level || 1)) - 1], whole(character?.experience));
  function progress(character) {
    const xp = total(character), level = Math.max(1, Math.min(20, character?.level || 1)), from = LEVELS[level - 1], to = level >= 20 ? null : LEVELS[level];
    return {xp, level, from, to, left: to === null ? 0 : Math.max(0, to - xp), ratio: to === null ? 1 : Math.max(0, Math.min(1, (xp - from) / (to - from))), ready: levelFor(xp) > level};
  }

  /* Libro de participación de un combate: {id: {acts, hurt}}. */
  function ledger() {
    const rows = new Map(), row = id => rows.get(id) || rows.set(id, {acts: 0, hurt: 0}).get(id);
    return {join: id => { row(id); }, act: id => { row(id).acts++; }, hurt: id => { row(id).hurt++; }, has: id => rows.has(id), clear: () => rows.clear(),
      view: () => Object.fromEntries([...rows].map(([id, r]) => [id, {...r}]))};
  }
  // Quien sólo miró desde lejos no cobra, salvo que nadie haya hecho nada (huyeron todos): entonces cobran los presentes.
  function participants(view, ids) {
    const present = ids.filter(id => view[id]), active = present.filter(id => view[id].acts > 0 || view[id].hurt > 0);
    return active.length ? active : present;
  }
  // Reparto entero: lo que sobra de la división va de a uno a los primeros.
  function split(xp, ids) {
    const n = ids.length, sum = whole(xp); if (!n) return {};
    const each = Math.floor(sum / n); let rest = sum - each * n;
    return Object.fromEntries(ids.map(id => [id, each + (rest-- > 0 ? 1 : 0)]));
  }

  /* Sube un personaje hasta el nivel que ya le corresponde. Devuelve {character, levels:[{level, hp, notes}]}. */
  function levelUp(character, {text = {}, random = Math.random, to = levelFor(total(character))} = {}) {
    let now = character; const levels = [];
    while (now.level < Math.min(20, to)) {
      const target = now.level + 1, before = now, input = quick.grow(now, target, {random});
      const next = progression.advance(now, input, text); next.experience = total(before);
      const old = before.features?.progression?.config || {}, fresh = input.progression, spells = c => new Set([...(c?.cantrips || []), ...(c?.spells || []), ...(c?.spellbook || [])]);
      const known = spells(old.choices), asi = progression.asiLevels(next.classId, target).includes(target) ? fresh.advancements[target] : null;
      levels.push({level: target, input, hp: next.maxHp - before.maxHp, proficiency: Math.ceil(target / 4) + 1 > Math.ceil(before.level / 4) + 1,
        subclass: !old.subclassId && fresh.subclassId ? fresh.subclassId : null, abilities: asi?.kind === 'asi' ? [...asi.abilities] : [],
        features: (progression.row(next.classId, target).features || []).filter(id => !/ability-score-improvement/.test(id)), spells: [...spells(fresh.choices)].filter(id => !known.has(id))});
      now = next;
    }
    return {character: now, levels};
  }
  return Object.freeze({LEVELS, BY_CR, worth, levelFor, total, progress, ledger, participants, split, levelUp});
});
