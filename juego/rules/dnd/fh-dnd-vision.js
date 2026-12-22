/* Forest Horror — D&D 5e senses in the 3D view.
 * Darkvision: in darkness the creature sees as if it were dim light, in shades of grey,
 * up to its range. Dim light inside that range counts as bright light (colour returns).
 * Devil's Sight: sees normally (in colour) in darkness, magical or not, up to its range.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FHDndVision = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const MAX_FT = 300;
  const feet = v => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.min(MAX_FT, Math.round(n)) : 0;
  };
  const blinded = actor => (actor?.conditions || []).some(c => (typeof c === 'string' ? c : c?.id) === 'blinded');

  /* Senses of an actor in feet. */
  function senses(actor) {
    if (!actor || blinded(actor)) return {darkvisionFt: 0, devilsSightFt: 0, blinded: !!actor};
    const s = actor.senses || {}, glow = actor.buffs && globalThis.FHDndBuffs?.lightFt(actor) || 0;
    return {darkvisionFt: feet(s.darkvisionFt), devilsSightFt: Math.max(feet(s.devilsSightFt), glow), blinded: false};
  }

  /* Ranges in world units for the engine (metersPerCell for each 5 ft square). */
  function radii(actor, metersPerCell = 1.524) {
    const s = senses(actor), unit = (Number(metersPerCell) || 1.524) / 5;
    return {dark: s.darkvisionFt * unit, devil: s.devilsSightFt * unit, blinded: s.blinded};
  }

  /* How a point at `distanceFt` in a given light ('bright'|'dim'|'dark') is seen. */
  function perceive(actor, light, distanceFt) {
    const s = senses(actor), d = Number(distanceFt) || 0;
    if (s.blinded) return {visible: false, color: false, light: 'dark'};
    if (s.devilsSightFt && d <= s.devilsSightFt && light !== 'bright') return {visible: true, color: true, light: 'bright'};
    if (light === 'bright') return {visible: true, color: true, light: 'bright'};
    const inside = s.darkvisionFt > 0 && d <= s.darkvisionFt;
    if (light === 'dim') return {visible: true, color: true, light: inside ? 'bright' : 'dim'};
    return inside ? {visible: true, color: false, light: 'dim'} : {visible: false, color: false, light: 'dark'};
  }

  return Object.freeze({senses, radii, perceive});
});
