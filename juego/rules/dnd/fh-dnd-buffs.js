/* Conjuros de apoyo que la mesa aplica sola (5e 2014): CA, bendiciones, marcas, daño añadido,
 * luz, velocidad e invocaciones. El lanzamiento (espacio, acción, concentración) sigue en
 * FHDndSpellActions; aquí vive el efecto y su final. Funciones puras salvo las que dicen lo contrario. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(root));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHDndBuffs = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const copy = v => JSON.parse(JSON.stringify(v)), has = (a, id) => Object.hasOwn(a?.buffs || {}, id);
  const die = (n, random) => 1 + Math.floor(random() * n);
  // t: hasta cuántos blancos (función del nivel del espacio); min: duración en minutos.
  const BUFFS = {
    'mage-armor': {text: 'CA 13 + Destreza por 8 horas, sin armadura', min: 480},
    'shield-of-faith': {text: '+2 a la CA', min: 10},
    barkskin: {text: 'CA de al menos 16', min: 60},
    haste: {text: '+2 a la CA, doble velocidad y un ataque más por turno', min: 1},
    bless: {text: '+1d4 a tus ataques y salvaciones', min: 1, many: level => 2 + Math.max(1, level)},
    bane: {text: 'Salva Carisma o resta 1d4 a ataques y salvaciones', min: 1, many: level => 2 + Math.max(1, level), foe: true, save: 'cha'},
    'protection-from-evil-and-good': {text: 'Demonios, espíritus y muertos vivientes te atacan con desventaja y no te poseen', min: 10},
    'dispel-evil-and-good': {text: 'Demonios, espíritus y muertos vivientes te atacan con desventaja; puedes sacar a uno de un cuerpo', min: 1, self: true},
    guidance: {text: '+1d4 a tu próxima prueba', min: 1},
    heroism: {text: 'PG temporales al empezar cada turno', min: 1},
    'death-ward': {text: 'La próxima vez que caigas, quedas en 1 PG', min: 480},
    light: {text: 'Das luz a 40 pies durante 1 hora', min: 60, self: true},
    'dancing-lights': {text: 'Luces que alumbran a 40 pies', min: 1, self: true},
    daylight: {text: 'Luz brillante a 60 pies durante 1 hora', min: 60, self: true},
    'comprehend-languages': {text: 'Entiendes cualquier idioma durante 1 hora', min: 60, self: true},
    tongues: {text: 'Entiendes y te entienden en cualquier idioma durante 1 hora', min: 60},
    'divine-favor': {text: 'Tus armas hacen +1d4 radiante', min: 1, self: true},
    'hunters-mark': {text: '+1d6 cada vez que le pegues con un arma', min: 60, foe: true},
    hex: {text: '+1d6 necrótico cada vez que le pegues', min: 60, foe: true},
    'branding-smite': {text: 'Tu próximo impacto: +2d6 radiante', min: 1, self: true, next: [2, 6, 'radiant']},
    'searing-smite': {text: 'Tu próximo impacto: +1d6 fuego', min: 1, self: true, next: [1, 6, 'fire']},
    'thunderous-smite': {text: 'Tu próximo impacto: +2d6 trueno', min: 1, self: true, next: [2, 6, 'thunder']},
    'wrathful-smite': {text: 'Tu próximo impacto: +1d6 psíquico', min: 1, self: true, next: [1, 6, 'psychic']},
    'blinding-smite': {text: 'Tu próximo impacto: +3d8 radiante', min: 1, self: true, next: [3, 8, 'radiant']},
    'staggering-smite': {text: 'Tu próximo impacto: +4d6 psíquico', min: 1, self: true, next: [4, 6, 'psychic']},
    'banishing-smite': {text: 'Tu próximo impacto: +5d10 fuerza', min: 1, self: true, next: [5, 10, 'force']}
  };
  // Invocaciones: criaturas aliadas que juega la IA. Con varias opciones, elige quien lanza.
  const SUMMONS = {
    'conjure-animals': {min: 60, options: () => [['wolf', 8], ['black-bear', 4], ['dire-wolf', 2], ['giant-constrictor-snake', 1]]},
    'conjure-woodland-beings': {min: 60, options: () => [['satyr', 2], ['dryad', 2]]},
    'conjure-minor-elementals': {min: 60, options: () => [['magmin', 4], ['dust-mephit', 4], ['azer', 1]]},
    'conjure-elemental': {min: 60, options: () => [['fire-elemental', 1], ['earth-elemental', 1], ['water-elemental', 1], ['air-elemental', 1]]},
    'conjure-celestial': {min: 60, options: () => [['couatl', 1], ['pegasus', 1]]},
    'animate-dead': {min: 1440, options: level => [['skeleton', 1 + 2 * Math.max(0, level - 3)], ['zombie', 1 + 2 * Math.max(0, level - 3)]]},
    'create-undead': {min: 1440, options: level => [['ghoul', Math.max(3, level - 3)]]}
  };
  const supports = id => Object.hasOwn(BUFFS, id) || Object.hasOwn(SUMMONS, id);
  const info = id => BUFFS[id] || null;
  const describe = id => BUFFS[id]?.text || (SUMMONS[id] ? 'Llama criaturas que pelean de tu lado' : '');
  const summonOptions = (id, level) => SUMMONS[id]?.options(level) || null;
  const targets = (id, level) => { const b = BUFFS[id]; return !b ? 1 : typeof b.many === 'function' ? b.many(level) : 1; };

  /* Tras un lanzamiento ya pagado: pone el efecto. `save(target, ability)` tira la salvación. */
  function apply(state, {id, targets: ids = ['player'], level = 0, now = 0, save = () => ({success: false})}) {
    const b = BUFFS[id]; if (!b) return {state, text: ''};
    const next = copy(state), p = next.player, conc = p.spellcasting?.concentration, actionId = conc?.spellId === id ? conc.actionId : null, hit = [], missed = [];
    for (const key of b.self ? ['player'] : ids) {
      const a = key === 'player' ? p : next.actors[key]; if (!a) continue;
      if (b.save && save(a, b.save).success) { missed.push(key); continue; }
      a.buffs = {...(a.buffs || {}), [id]: {owner: 'player', until: now + b.min, ...(actionId ? {actionId} : {}), level}}; hit.push(key);
    }
    next.revision++; return {state: next, hit, missed};
  }
  function armor(actor, total) {
    const b = actor?.buffs; if (!b) return total;
    const outfit = actor.features?.creation?.input, bare = !outfit?.armorId || outfit.armorId === 'none';
    if (b['mage-armor'] && bare) total = Math.max(total, 13 + Math.floor((actor.abilities.dex - 10) / 2) + (outfit?.shield ? 2 : 0));
    if (b.barkskin) total = Math.max(total, 16);
    return total + (b['shield-of-faith'] ? 2 : 0) + (b.haste ? 2 : 0) + (b.shield ? 5 : 0);
  }
  // Positivo resta (perdición); negativo suma (bendición): así lo espera el combate.
  const penalty = (actor, roll) => (has(actor, 'bane') ? roll(4) : 0) - (has(actor, 'bless') ? roll(4) : 0);
  const speed = (actor, feet) => has(actor, 'haste') ? feet * 2 : feet;
  const lightFt = actor => has(actor, 'daylight') ? 60 : has(actor, 'light') || has(actor, 'dancing-lights') ? 40 : 0;

  /* Dados añadidos al impactar. Gasta los golpes marcados. Modifica `state` (dentro del ataque del motor). */
  function hitDice(state, targetId, {weapon = null} = {}) {
    const p = state.player, target = state.actors[targetId], out = []; if (!target) return out;
    if (has(target, 'hunters-mark')) out.push({label: 'Marca del cazador', count: 1, sides: 6, type: weapon?.damageType || 'slashing'});
    if (has(target, 'hex')) out.push({label: 'Maleficio', count: 1, sides: 6, type: 'necrotic'});
    if (has(p, 'divine-favor')) out.push({label: 'Favor divino', count: 1, sides: 4, type: 'radiant'});
    for (const id of Object.keys(p.buffs || {})) {
      const n = BUFFS[id]?.next; if (!n) continue;
      const level = p.buffs[id].level || 1, base = {'branding-smite': 2}[id] || 1;
      out.push({label: 'Castigo', count: (n[0] + (id === 'branding-smite' || id === 'searing-smite' ? Math.max(0, level - base) : 0)), sides: n[1], type: n[2]});
      if (p.spellcasting?.concentration?.spellId === id) p.spellcasting.concentration = null; delete p.buffs[id];
    }
    if (p.buffs && !Object.keys(p.buffs).length) delete p.buffs;
    return out;
  }

  /* Reloj: quita lo vencido, lo que perdió la concentración y salva de la muerte. Devuelve null si nada cambia. */
  function expire(state, now) {
    let next = null; const lines = [], edit = () => next || (next = copy(state)), held = state.player.spellcasting?.concentration;
    const gone = e => e.actionId && held?.actionId !== e.actionId || Number.isFinite(e.until) && now >= e.until - 1e-6;
    for (const [key, a] of [['player', state.player], ...Object.entries(state.actors)]) {
      if (a.buffs?.['death-ward'] && a.hp === 0) { const t = key === 'player' ? edit().player : edit().actors[key]; t.hp = 1; delete t.buffs['death-ward']; t.conditions = (t.conditions || []).filter(c => c !== 'unconscious'); delete t.deathSaves; lines.push({key, id: 'death-ward', saved: true}); }
      for (const [id, e] of Object.entries(a.buffs || {})) if (id !== 'shield' && gone(e)) {
        const t = key === 'player' ? edit().player : edit().actors[key]; if (!t.buffs?.[id]) continue; delete t.buffs[id];
        const c = next.player.spellcasting?.concentration; if (e.actionId && c?.actionId === e.actionId) next.player.spellcasting.concentration = null;
        lines.push({key, id});
      }
    }
    const away = Object.entries(state.actors).filter(([, a]) => a.summon && gone(a.summon)).map(([id]) => id);
    if (next) { for (const a of [next.player, ...Object.values(next.actors)]) if (a.buffs && !Object.keys(a.buffs).length) delete a.buffs; next.revision++; }
    return next || away.length ? {state: next || state, lines, away} : null;
  }
  // Al empezar el turno propio termina Escudo y Heroísmo da PG temporales. Modifica `state`.
  function startTurn(state, id) {
    const a = id === 'player' ? state.player : state.actors[id]; if (!a?.buffs) return;
    if (a.buffs.shield) { delete a.buffs.shield; if (!Object.keys(a.buffs).length) delete a.buffs; }
    if (a.buffs?.heroism && a.hp > 0) { const p = state.player, k = {bard: 'cha', paladin: 'cha', artificer: 'int'}[p.classId] || p.spellcasting?.ability || 'cha'; a.temporaryHp = Math.max(a.temporaryHp || 0, Math.max(1, Math.floor(((p.abilities[k] ?? 10) - 10) / 2))); }
  }
  /* Escudo como reacción: qué espacio gastaría el héroe, o null. */
  function shieldSlot(player, balances) {
    const knows = player?.spellcasting?.spells?.some(s => s.id === 'shield' && s.prepared !== false); if (!knows || player.hp <= 0 || player.warlockEffects?.polymorph || has(player, 'shield')) return null;
    return balances.filter(b => /^class:(slot:\d|pact)/.test(b.key) && b.remaining > 0).sort((a, b) => a.key.localeCompare(b.key))[0]?.key || null;
  }
  return {supports, info, describe, summonOptions, targets, apply, armor, penalty, speed, lightFt, hitDice, expire, startTurn, shieldSlot, die, summonMinutes: id => SUMMONS[id]?.min || 0};
});
