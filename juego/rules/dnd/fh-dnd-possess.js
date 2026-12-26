/* Blakpine Wood — posesión del fantasma (5e 2014). Exclusivo del modo D&D.
 *
 * El fantasma entra en un humanoide: ghost.held = {by: víctima, inside, ghost} y nadie lo alcanza salvo quien expulsa
 * muertos vivientes. La víctima guarda possessed = {by, was: bando de antes, put: si se le puso «incapacitado»}.
 * Una criatura poseída cambia de bando y la juega la IA solo con sus golpes; el cuerpo del personaje actúa solo en su
 * turno. Sale cuando el cuerpo cae, cuando lo expulsan o cuando acaba el combate. */
(function (root, factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; root.FHDndPossess = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const FT = .3048, DAY = 1440, copy = v => JSON.parse(JSON.stringify(v)), WARDS = ['protection-from-evil-and-good', 'dispel-evil-and-good'], STUCK = ['unconscious', 'paralyzed', 'petrified', 'stunned'];
  const cache = new Map();
  /* La acción del bestiario: CD, alcance y recarga; null si esa criatura no posee a nadie. */
  function rule(actor, texts) {
    const species = actor?.bestiaryId; if (!species) return null; if (cache.has(species)) return cache.get(species);
    const a = (actor.actions || []).find(x => x.originalName === 'Possession'), [title = '', body = ''] = a && texts?.[species]?.actions?.[a.id] || [], dc = +/Carisma con CD (\d+)/i.exec(body)?.[1] || 0;
    const out = a && dc ? Object.freeze({id: a.id, use: a.id, label: title.replace(/\s*\([^)]*\)/g, '') || 'Poseer', dc, reach: 5, usage: {kind: 'recharge', min: +/recarga (\d)/i.exec(title)?.[1] || 6}}) : null; cache.set(species, out); return out;
  }
  const guarded = a => WARDS.some(id => a?.buffs?.[id]) || a?.features?.class?.subclassId === 'devotion' && a.level >= 15;
  // Por qué no puede entrar en alguien; '' si puede.
  function refuses(a, ghostId, now) {
    if (!(a?.hp > 0)) return 'ya cayó'; if (a.possessed) return 'ya tiene un espíritu dentro'; if (a.held?.inside) return 'está fuera de su alcance';
    if (a.warlockEffects?.polymorph || (a.creatureType || 'humanoid') !== 'humanoid') return 'no es humanoide'; if (a.ghostProof?.[ghostId] > now) return 'ya se resistió a este fantasma'; return guarded(a) ? 'está protegido' : '';
  }
  // Entra o sale. Modifican el estado recibido.
  function enter(state, ghostId, hostId, name) {
    const me = hostId === 'player', host = me ? state.player : state.actors[hostId], ghost = state.actors[ghostId], put = me && !host.conditions?.includes('incapacitated');
    ghost.held = {by: hostId, dc: 0, restrained: false, inside: true, ghost: true, gap: 0, conditions: []}; host.possessed = {by: ghostId, name, was: me ? null : host.mapParticipant.relation, put};
    if (put) host.conditions = [...(host.conditions || []), 'incapacitated']; if (host.spellcasting) host.spellcasting.concentration = null; delete host.dodging;
    if (!me) { host.mapParticipant.relation = ghost.mapParticipant.relation; const calm = ['frightened', 'charmed']; host.conditions = (host.conditions || []).filter(c => !calm.includes(c)); if (host.lingering) host.lingering = host.lingering.filter(e => !calm.includes(e.condition)); } return state;
  }
  function leave(state, hostId, now) {
    const host = hostId === 'player' ? state.player : state.actors[hostId], p = host?.possessed; if (!p) return null; delete host.possessed;
    if (p.put) host.conditions = (host.conditions || []).filter(c => c !== 'incapacitated'); if (p.was) { if (!(host.hp > 0) && p.was === 'ally') host.spared = true; host.mapParticipant.relation = p.was; }
    host.ghostProof = {...host.ghostProof, [p.by]: now + DAY}; const ghost = state.actors[p.by]; if (ghost?.held?.ghost) { delete ghost.held; delete ghost.expelled; } return p.by;
  }

  /* ---------- en la partida ---------- */
  function create({read, commit, combat, player, who, label, random, now, notice, free, move, texts, choices = {}, distance, spill, swings, path, inFight = () => !!read().creatureTurns}) {
    const get = (s, id) => id === 'player' ? s.player : s.actors[id], at = id => id === 'player' ? player() : who(id)?.mapParticipant?.position, me = id => id === 'player';
    const change = f => { const n = copy(read()), r = f(n); n.revision++; commit(n); return r; }, hosts = (s = read()) => [['player', s.player], ...Object.entries(s.actors)].filter(([, a]) => a?.possessed).map(([id]) => id);
    const save = (a, dc, advantage = false) => combat.savingThrow(a, 'cha', dc, {random, magical: true, advantage, ...(a === read().player && choices.chooseLuck ? {chooseLuck: choices.chooseLuck} : {})}), sum = s => (s.roll || 0) + (s.bonus || 0) + ' contra CD ';
    /* A quién le conviene entrar: {targetId, value} o null. `views` son los enemigos del fantasma a la vista. */
    function prey(id, views, {punch = 0} = {}) {
      const r = rule(who(id), texts()); if (!r) return null; const s = read(), t = now(); let best = null;
      for (const v of views) {
        const a = get(s, v.id); if (v.visible === false || refuses(a, id, t)) continue; const others = views.some(x => x.id !== v.id && x.hp > 0), bonus = v.saves?.cha ?? 0, fails = Math.max(.05, Math.min(.95, (r.dc - 1 - bonus) / 20));
        const value = fails * ((v.punch || 7) * 2.5 + (others ? 12 : 0)) - v.distanceFt * .02; if (value > punch && (!best || value > best.value)) best = {targetId: v.id, value, rule: r};
      } return best;
    }
    /* Lo intenta sobre alguien a 5 pies. Quien llama ya comprobó su acción. Devuelve el texto. */
    function attempt(id, targetId, {free: gift = false} = {}) {
      const g = who(id), r = rule(g, texts()), t = get(read(), targetId); if (!r) throw Error('Esa criatura no posee a nadie.'); const no = refuses(t, id, now()); if (no) throw Error((me(targetId) ? 'Tu personaje ' : label(targetId) + ' ') + no + '.');
      const dc = r.dc, s = gift ? {success: false} : save(t, dc), names = label(id), victim = label(targetId);
      change(n => {
        if (!gift) { const a = n.actors[id]; a.kitSpent = {...a.kitSpent, [r.use]: r.usage.min}; if (n.creatureTurns) n.creatureTurns.actionsUsed = [...new Set([...(n.creatureTurns.actionsUsed || []), id])]; }
        if (s.success) { const a = get(n, targetId); a.ghostProof = {...a.ghostProof, [id]: now() + DAY}; } else enter(n, id, targetId, names);
      });
      if (s.success) return me(targetId) ? 'intenta entrar en tu cuerpo y lo rechazas (' + sum(s) + dc + ')' : 'intenta entrar en ' + label(targetId) + ', que se resiste (' + sum(s) + dc + ')';
      const p = at(targetId); if (p) move(id, {floor: p.floor, x: p.x, z: p.z}); return me(targetId) ? '¡entra en tu cuerpo y toma el control!' : '¡entra en el cuerpo de ' + victim + ' y toma el control!';
    }
    const WHY = {down: 'El cuerpo cae', turn: 'La fe lo expulsa', save: 'Lo echas de tu cuerpo', dispel: 'El conjuro rompe la posesión', dm: 'El espíritu se retira', end: ''};
    function free1(hostId, why = 'dm') {
      const s = read(), by = get(s, hostId)?.possessed?.by; if (!by) return ''; const ghost = s.actors[by]?.hp > 0; change(n => { leave(n, hostId, now()); }); if (ghost) { const p = at(hostId); if (p) move(by, {floor: p.floor, x: p.x, z: p.z}); spill(hostId, by, false); }
      const text = (WHY[why] ? WHY[why] + '.' + (ghost ? ' ' + label(by) + ' vuelve a verse.' : '') : ''); return text;
    }
    // Saca al que ya no puede seguir dentro y mantiene al fantasma pegado a su víctima.
    function sweep() {
      const s = read(), out = [], fight = inFight();
      for (const id of hosts(s)) {
        const h = get(s, id), g = s.actors[h.possessed.by], why = !(h.hp > 0) ? 'down' : g?.expelled ? 'turn' : !fight ? 'end' : !(g?.hp > 0) || g.held?.by !== id ? 'end' : '';
        if (!why) { const p = at(id), q = at(h.possessed.by); if (p && q && (p.floor !== q.floor || Math.hypot(p.x - q.x, p.z - q.z) > .05)) move(h.possessed.by, {floor: p.floor, x: p.x, z: p.z}); continue; }
        const text = free1(id, why); out.push(id); if (text && fight) notice(text + (id !== 'player' && h.possessed.was === 'ally' && why === 'down' ? ' ' + label(id) + ' queda inconsciente, no muere.' : ''), 3400);
      }
      for (const [id, a] of Object.entries(read().actors)) if (a.held?.ghost && !a.held.exile && !a.held.jar && !get(read(), a.held.by)?.possessed) change(n => { delete n.actors[id].held; delete n.actors[id].expelled; });
      // Acabada la pelea, el aliado al que tumbaste para liberarlo vuelve en sí.
      if (!fight) { const back = Object.entries(read().actors).filter(([, a]) => a.spared).map(([id]) => id); if (back.length) { change(n => { for (const id of back) { delete n.actors[id].spared; if (!(n.actors[id].hp > 0)) n.actors[id].hp = 1; } }); notice(back.map(label).join(', ') + (back.length > 1 ? ' vuelven en sí con 1 PG.' : ' vuelve en sí con 1 PG.'), 3200); } }
      return out;
    }
    const busy = () => { const s = read(); return !!s.player.possessed || Object.values(s.actors).some(a => a.possessed || a.held?.ghost && !a.held.exile && !a.held.jar || a.spared); };
    /* Mueve el cuerpo del personaje contra los que no son de `side` (o contra `only`) y golpea. Devuelve lo que hizo. */
    function puppet(side, only = null, self = false) {
      const s = read(), lines = [], limp = s.player.conditions?.some(c => STUCK.includes(c)), arm = limp ? null : swings()[0];
      const near = Object.entries(s.actors).filter(([id, a]) => a.hp > 0 && !a.held?.inside && a.mapParticipant && a.mapParticipant.position.floor === player().floor && (only ? id === only : side === 'hostile' ? a.mapParticipant.relation === 'ally' : a.mapParticipant.relation === 'hostile')).map(([id]) => ({id, d: distance(player(), at(id))})).sort((a, b) => a.d - b.d);
      if (arm) {
        const reach = arm.reach || 5; let hitWho = null; if (near.length) { const t = near[0]; if (t.d > reach) { walk(at(t.id), reach); if (distance(player(), at(t.id)) > reach + 1e-6) lines.push('camina hacia ' + label(t.id)); } if (distance(player(), at(t.id)) <= reach + 1e-6) hitWho = t.id; } else if (self) hitWho = 'player';
        if (hitWho) lines.push(swing(arm, hitWho));
      }
      return lines;
    }
    /* El turno del personaje poseído: su cuerpo busca a los suyos y los golpea; al acabar puede repetir la salvación. */
    function body() {
      const s = read(), p = s.player, g = p.possessed && s.actors[p.possessed.by]; if (!g || !(p.hp > 0)) return null; const name = p.possessed.name, lines = puppet(g.mapParticipant.relation, null, true);
      let out = ''; const now1 = read().player; if (now1.hp > 0 && now1.possessed) { const r = rule(g, texts()), v = save(now1, r?.dc || 13, now1.possessed.tries > 0); if (v.success) out = 'Resistes (' + sum(v) + (r?.dc || 13) + '). ' + free1('player', 'save'); else { change(n => { n.player.possessed.tries = (n.player.possessed.tries || 0) + 1; }); lines.push('sigues sin control (' + sum(v) + (r?.dc || 13) + ')'); } } else if (now1.hp <= 0) out = free1('player', 'down');
      const text = (lines.length ? name + ' mueve tu cuerpo: ' + lines.join(', ') + '.' : '') + (out ? ' ' + out : ''); if (text) notice(text.trim(), 4200); return {text: text.trim(), freed: !read().player.possessed};
    }
    function walk(to, reach) {
      let left = Math.max(0, combat.movementSpeed(read().player)) * FT; const stop = Math.max(2.6, reach - .5) * FT, from = player(), way = path?.(from, to) || [to];
      for (const w of way) while (left > .02) { const p = player(), d = Math.hypot(w.x - p.x, w.z - p.z), gap = Math.hypot(to.x - p.x, to.z - p.z); if (gap <= stop || d < .05) break; const k = Math.min(.5, left, d, Math.max(.05, gap - stop)) / d, q = {floor: p.floor, x: p.x + (w.x - p.x) * k, z: p.z + (w.z - p.z) * k}; if (!free('player', q)) return; move('player', q); left -= k * d; }
    }
    // Un solo golpe con el arma en mano, sin competencias ni rasgos: 1d20 + característica contra la CA.
    function swing(arm, targetId) {
      const t = get(read(), targetId), die = combat.rollDie(20, random), total = die + arm.bonus, ac = combat.armorClass(t), crit = die === 20, hit = crit || die !== 1 && total >= ac, who1 = me(targetId) ? 'te hieres' : 'golpea a ' + label(targetId); if (!hit) return me(targetId) ? 'intenta herirte y falla' : 'ataca a ' + label(targetId) + ' y falla';
      const m = /^(\d+)d(\d+)(?:([+-])(\d+))?$/.exec(arm.dice) || [0, 1, 4], amount = Math.max(1, combat.rollDamage(+m[1], +m[2], m[4] ? (m[3] === '-' ? -1 : 1) * +m[4] : 0, {random, critical: crit}));
      const dealt = change(n => { const a = get(n, targetId), d = combat.resolveTurnDamage(n, targetId, [{type: arm.type, amount}], {random, chooseEndurance: choices.chooseEndurance, ...(me(targetId) ? {chooseLuck: choices.chooseLuck, chooseTomb: choices.chooseTomb} : {}), now: now()}); combat.copyDamageResult(a, d); return d.damage; });
      return who1 + ' (' + dealt + ' PG' + (crit ? ', crítico' : '') + ')';
    }
    // Disipar el bien y el mal: con la acción, toca a alguien poseído a 5 pies y termina el conjuro.
    const reachable = () => hosts().filter(id => id !== 'player' && distance(player(), at(id)) <= 5 + 1e-6)[0] || null;
    function dispel() {
      const id = reachable(); if (!id || !read().player.buffs?.['dispel-evil-and-good']) throw Error('Acércate a quien está poseído.');
      change(n => { delete n.player.buffs['dispel-evil-and-good']; if (n.player.spellcasting?.concentration?.spellId === 'dispel-evil-and-good') n.player.spellcasting.concentration = null; if (n.creatureTurns) n.creatureTurns.actionsUsed = [...new Set([...(n.creatureTurns.actionsUsed || []), 'player'])]; }); return free1(id, 'dispel');
    }
    return Object.freeze({rule: id => rule(who(id), texts()), puppet, walk, prey, attempt, release: free1, sweep, busy, body, dispel, reachable, hosts: () => hosts(), refuses: (id, ghostId) => refuses(get(read(), id), ghostId, now())});
  }
  return Object.freeze({WARDS, rule, refuses, enter, leave, guarded, create});
});
