/* Blakpine Wood — el Director (la Vigía) susurra: pistas a otras IA, nunca órdenes.
 * Exclusivo del modo D&D. Al estilo de Alien: Isolation, ve toda la mesa pero solo sopla
 * observaciones; cada criatura decide con su GOAP. Cuanta más INT tiene quien escucha,
 * más pistas entiende y más precisas son. Puro: no toca estado, página ni dados del juego.
 *
 * advise({self, foes, friends, facts, mood}, {random}) -> [{kind, text, targetId?, ...}]
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHDndDirector = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const ABILITY = {str: 'fuerza', dex: 'reflejos', con: 'aguante', int: 'ingenio', wis: 'voluntad', cha: 'carácter'};
  // Cuántas observaciones caben en esa cabeza por turno.
  const capacity = int => int <= 3 ? 0 : int <= 11 ? 1 : int <= 15 ? 2 : int <= 19 ? 3 : 4;
  const clarity = int => int <= 3 ? 0 : int <= 7 ? .55 : int <= 11 ? .8 : int <= 15 ? .92 : 1;
  const ratio = t => t.hp / Math.max(1, t.maxHp);

  function advise(scene, {random = Math.random} = {}) {
    const {self, foes = [], friends = [], facts = {}, mood = {}} = scene, int = self?.int ?? 10; let room = capacity(int); if (!self || !(self.hp > 0) || self.mindless && int < 6) return [];
    // Si la mesa ya sufre, el Director calla un poco a los hostiles y sopla más a los aliados.
    if (mood.pressure >= 80 && self.relation === 'hostile' && room > 1) room--;
    if (mood.pressure >= 60 && self.relation === 'ally') room++;
    if (!room) return [];
    const live = foes.filter(f => f.hp > 0 && f.visible !== false), name = t => t.name || 'el rival', out = [];
    const add = (minInt, weight, hint) => { if (int >= minInt) out.push({weight, ...hint}); };
    const hurt = live.slice().sort((a, b) => ratio(a) - ratio(b))[0];
    if (hurt && ratio(hurt) <= .5) add(4, 6 + (1 - ratio(hurt)) * 4, {kind: 'finish', targetId: hurt.id, text: int >= 8 ? name(hurt) + ' está al límite: un golpe más y cae.' : 'Huele a sangre: ' + name(hurt) + ' cojea.'});
    const caster = live.find(f => f.concentrating); if (caster) add(9, 9, {kind: 'break', targetId: caster.id, text: name(caster) + ' mantiene un conjuro: si le pegas, puede perderlo.'});
    const down = friends.filter(f => f.hp <= 0).length, total = friends.length + 1;
    if (ratio(self) <= .4 && (down >= total / 2 || live.length > friends.filter(f => f.hp > 0).length + 1)) add(7, 8, {kind: 'retreat', text: 'Van perdiendo. Aléjate o te toca a ti.'});
    if (live.length >= 2 && live.some(a => live.some(b => a !== b && a.floor === b.floor && Math.hypot(a.x - b.x, a.z - b.z) < 4.6))) add(8, self.hasArea ? 7 : 2, {kind: 'cluster', text: 'Están juntos: algo que barra la zona los alcanza a todos.'});
    if (self.hasStrong && facts.round <= 2) add(8, 5, {kind: 'open', text: 'Abre con lo más fuerte: todavía no saben de qué eres capaz.'});
    const focused = live.map(t => ({t, n: friends.filter(f => f.hp > 0 && facts.lastTarget?.[f.id] === t.id).length})).sort((a, b) => b.n - a.n)[0];
    if (focused?.n) add(8, 4 + focused.n, {kind: 'focus', targetId: focused.t.id, text: 'Los tuyos van por ' + name(focused.t) + ': súmate y caerá antes.'});
    for (const t of live) if (t.saves) {
      const weak = Object.entries(t.saves).filter(([k]) => ['str', 'dex', 'con', 'wis'].includes(k)).sort((a, b) => a[1] - b[1])[0];
      if (weak && weak[1] <= 0) add(13, 5, {kind: 'weakness', targetId: t.id, ability: weak[0], text: 'Lo flojo de ' + name(t) + ' es su ' + ABILITY[weak[0]] + '.'});
      if (t.resistances?.length || t.immunities?.length) add(12, 5.5, {kind: 'defenses', targetId: t.id, text: 'Hay daños que a ' + name(t) + ' casi no le duelen: cambia de arma.'});
      if (Number.isFinite(t.ac) && t.ac >= 18 && self.hasSave) add(12, 4.5, {kind: 'armor', targetId: t.id, text: 'La armadura de ' + name(t) + ' para casi todo: oblígale a salvar.'});
    }
    const soft = live.filter(t => Number.isFinite(t.ac) && t.ac <= 12).sort((a, b) => a.hp - b.hp)[0]; if (soft && live.length > 1) add(10, 4, {kind: 'soft', targetId: soft.id, text: name(soft) + ' casi no lleva protección.'});
    const seen = new Set();
    return out.sort((a, b) => b.weight - a.weight || a.kind.localeCompare(b.kind)).filter(h => !seen.has(h.kind) && seen.add(h.kind)).slice(0, room)
      // Una mente corta a veces entiende mal, o no hace caso.
      .filter(() => random() < clarity(int)).map(({weight, ...h}) => h);
  }
  /* Lo que las pistas cambian en la decisión: preferencia por un blanco, retirada, saber qué resiste. */
  function digest(hints = []) {
    const bias = {}; const d = {bias, retreat: false, areaBoost: 1, saveBoost: 1, ability: null, knowsDefenses: false, open: false};
    for (const h of hints) {
      if (h.targetId && ['finish', 'break', 'focus', 'soft'].includes(h.kind)) bias[h.targetId] = (bias[h.targetId] || 0) + ({finish: 3, break: 4, focus: 2, soft: 1.5})[h.kind];
      if (h.kind === 'retreat') d.retreat = true; if (h.kind === 'cluster') d.areaBoost = 1.35; if (h.kind === 'armor') d.saveBoost = 1.3;
      if (h.kind === 'weakness') d.ability = h.ability; if (h.kind === 'defenses') d.knowsDefenses = true; if (h.kind === 'open') d.open = true;
    }
    return d;
  }
  return Object.freeze({advise, digest, capacity, clarity});
});
