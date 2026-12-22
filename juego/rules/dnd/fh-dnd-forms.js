/* Blakpine Wood — transformaciones (5e 2014): Forma salvaje, Polimorfar, Cambiar de forma y cambiaformas.
 *
 * Todas usan la misma pieza que ya tenía el brujo (warlockEffects.polymorph): la criatura toma las características de
 * la forma, sus PG hacen de escudo y al llegar a 0 vuelve a ser quien era, con el daño que sobró.
 * kind: wild (conserva mente y habilidades) · polymorph (lo pierde todo) · shape (Cambiar de forma) · dm (lo decide el DM)
 * · jar (Recipiente mágico, fh-dnd-jar.js: el cuerpo de otro con tu mente). */
(function (root, factory) { const node = typeof module === 'object' && module.exports, api = factory(node ? require('./fh-dnd-content-2014.js') : root.FHDndContent2014, () => node ? require('./fh-dnd-spell-actions.js') : root.FHDndSpellActions, () => node ? require('./fh-dnd-bestiary.js') : root.FHDndBestiary); if (node) module.exports = api; root.FHDndForms = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function (D, actions, bestiary) {
  'use strict';
  const copy = v => JSON.parse(JSON.stringify(v)), KEY = 'polymorph', MIND = ['int', 'wis', 'cha'], FOREVER = 1e12;
  const pace = m => Math.max(0, ...['walk', 'fly'].map(k => parseInt(m.speed?.[k]) || 0));
  const fights = m => m.actions?.some(a => Number.isFinite(a.attack_bonus) && a.damage?.some(d => /^\d+d\d+/.test(d.dice || '')));
  const row = m => ({id: m.id, cr: m.cr, hp: m.hp, ac: m.armorClass, speed: pace(m), size: m.size, type: m.type, fights: !!fights(m)});
  const SPELLS = Object.freeze({polymorph: 'polymorph', 'true-polymorph': 'polymorph', shapechange: 'shape'});
  // Qué puede ser un druida según su nivel; el círculo de la Luna llega más lejos.
  const wildCr = (level, moon) => moon ? Math.max(1, Math.floor(level / 3)) : level >= 8 ? 1 : level >= 4 ? .5 : .25;
  function options(kind, {level = 1, cr = null, moon = false} = {}) {
    const max = kind === 'wild' ? wildCr(level, moon) : cr ?? level;
    return Object.values(D.monsters).filter(m => m.cr <= max && (kind === 'dm' || pace(m) >= 20) && !/^swarm|^were|^vampire/.test(m.id) && (kind === 'dm' || (kind === 'shape' || kind === 'true-polymorph' ? !['construct', 'undead'].includes(m.type) : m.type === 'beast')) && (kind !== 'wild' && kind !== 'shape' || fights(m)) && (kind !== 'wild' || level >= 8 || !m.speed?.fly && (level >= 4 || !m.speed?.swim))).map(row).sort((a, b) => b.cr - a.cr || b.hp - a.hp || a.id.localeCompare(b.id));
  }
  const now = actor => actor?.warlockEffects?.[KEY] || null, target = (s, id) => id === 'player' ? s.player : s.actors[id];
  /* Devuelve un estado nuevo con la criatura transformada. */
  function take(state, id, {form, kind = 'polymorph', owner = 'player', actionId = null, expires = FOREVER, concentrating = false}) {
    const m = D.monsters[form]; if (!m) throw Error('Esa forma no existe.'); let next = copy(state), a = target(next, id); if (!(a?.hp > 0)) throw Error('Tiene que estar en pie.');
    if (now(a)) { next = drop(next, id); a = target(next, id); }
    const effect = {owner, actionId, save: null, expires, concentrating, kind}, old = copy(a); actions().takeForm(a, form, effect); if (Object.hasOwn(a, 'speedFt') || a.speedFt !== undefined) a.speedFt = pace(m);
    if (kind === 'wild' || kind === 'shape' || kind === 'jar') { for (const k of MIND) a.abilities[k] = kind === 'shape' ? Math.max(old.abilities[k], a.abilities[k]) : old.abilities[k]; for (const k of ['saveProficiencies', 'skillProficiencies', 'expertise']) if (old[k] !== undefined) a[k] = copy(old[k]); }
    if (id === 'player' && a.features?.class) { const multi = m.actions.find(x => x.originalName === 'Multiattack'), hits = multi ? Math.max(1, ...[(multi.actions || []).reduce((n, x) => n + (Number(x.count) || 1), 0)]) : 1; effect.extra = a.features.class.extraAttack ?? null; a.features.class.extraAttack = kind === 'wild' ? Math.max(hits, effect.extra || 1) : hits; }
    a.sizeNow = m.size; if (a.held) { const sizes = ['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan']; if (sizes.indexOf(m.size) >= 4) globalThis.FHDndGrab?.release(a); } delete a.grapple; a.temporaryHp = a.temporaryHp || 0;
    a.warlockEffects = {...a.warlockEffects, [KEY]: effect}; const c = target(next, owner)?.spellcasting?.concentration; if (concentrating && c?.actionId === actionId) c.targets = [...new Set([...(c.targets || []), id])];
    next.revision++; return next;
  }
  function drop(state, id) { const next = copy(state), a = target(next, id), e = now(a); if (!e) return next; actions().revertForm(a, e); delete a.warlockEffects[KEY]; const c = e.concentrating && target(next, e.owner)?.spellcasting; if (c?.concentration?.actionId === e.actionId) c.concentration = null; next.revision++; return next; }
  // Los cambiaformas de verdad no caen en Polimorfar.
  const immune = actor => /^were|^vampire|doppelganger|succubus|mimic/.test(actor?.bestiaryId || '');
  const hybrid = species => { const m = /^(were\w+)-human$/.exec(species || ''), id = m && m[1] + '-hybrid'; return id && D.monsters[id] ? id : null; };
  /* Cambiar de aspecto sin perder PG: el licántropo que pasa a híbrido. */
  function morph(state, id, species) { const next = copy(state), a = next.actors[id], b = bestiary().instantiate(species); for (const k of ['armorClass', 'speedFt', 'actions', 'bestiaryId', 'abilities', 'saveBonuses', 'immunities', 'conditionalDefenses', 'resistances']) if (b[k] !== undefined) a[k] = copy(b[k]); next.revision++; return next; }
  return Object.freeze({KEY, SPELLS, FOREVER, options, wildCr, take, drop, now, immune, hybrid, morph, row: id => D.monsters[id] ? row(D.monsters[id]) : null});
});
