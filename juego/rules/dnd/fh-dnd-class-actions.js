/* Rasgos de clase que se usan en la mesa (5e 2014): Furia, Ataque furtivo, Segundo aliento, Oleada
 * de acción, Imponer las manos, Castigo divino, ki, Acción astuta, Expulsar muertos vivientes y
 * recuperación arcana; además de las salvaciones de muerte. Funciones puras: reciben el estado
 * D&D y devuelven otro; el motor lo guarda. Los usos salen del mismo libro de capacidades. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./fh-dnd-combat.js') : root.FHDndCombat, node ? require('./fh-dnd-capacities.js') : root.FHDndCapacities);
  if (node) module.exports = api; else root.FHDndClassActions = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (combat, capacities) {
  'use strict';
  const copy = v => JSON.parse(JSON.stringify(v)), fail = code => { throw Error(code); };
  const mod = (p, id) => Math.floor((p.abilities[id] - 10) / 2), prof = p => Math.ceil(p.level / 4) + 1;
  const has = (p, id) => p.features?.class?.features?.includes(id) === true, spec = p => p.features?.class?.specific || {};
  const balance = (p, id) => { try { return capacities.balances(p).find(b => b.key === 'class:' + id) || null; } catch { return null; } };
  const mine = s => !s.creatureTurns || s.creatureTurns.active && s.creatureTurns.order[s.creatureTurns.at] === 'player';
  const able = p => p.hp > 0 && !p.conditions?.some(c => ['incapacitated', 'paralyzed', 'stunned', 'unconscious', 'petrified'].includes(c));
  const actionFree = s => !s.creatureTurns || mine(s) && !s.creatureTurns.actionsUsed?.includes('player') && !s.creatureTurns.surprised?.includes('player');
  const bonusFree = s => !s.creatureTurns || combat.bonusActionAvailable(s, 'player');
  const mark = (s, key) => { const t = s.creatureTurns; if (t) t[key] = [...new Set([...(t[key] || []), 'player'])]; };
  const raging = (p, now) => !!p?.raging && (!Number.isFinite(now) || now < p.raging.until);
  const d = (sides, random) => combat.rollDie(sides, random);

  // Lista para la barra de acciones. Cada fila dice qué cuesta y si ahora se puede.
  function list(state, {now} = {}) {
    const p = state.player, fight = !!state.creatureTurns, rows = [];
    if (!p || p.classId === 'unassigned') return rows;
    const add = (id, label, help, cost, extra = {}) => {
      const b = extra.resource ? balance(p, extra.resource) : null;
      if (extra.resource && !b) return;
      const free = cost === 'bonus' ? bonusFree(state) : cost === 'action' ? actionFree(state) : mine(state);
      const why = !able(p) ? 'No puedes actuar' : !mine(state) ? 'No es tu turno' : b && b.remaining < (extra.price || 1) ? 'Sin usos: descansa' :
        !free ? (cost === 'bonus' ? 'Acción adicional gastada' : 'Acción gastada') : extra.block || '';
      rows.push({id, label, help, cost, ...(b ? {remaining: b.remaining, max: b.max} : {}), ...(extra.on !== undefined ? {on: extra.on} : {}), ...(extra.target ? {target: extra.target} : {}), enabled: !why, why});
    };
    if (p.classId === 'barbarian') {
      add('rage', raging(p, now) ? 'Terminar furia' : 'Furia', '+' + (spec(p).rage_damage_bonus || 2) + ' al daño con Fuerza cuerpo a cuerpo y mitad de daño contundente, cortante y perforante durante 1 minuto.',
        raging(p, now) ? 'free' : 'bonus', raging(p, now) ? {on: true} : {resource: 'rage', on: false, block: p.features?.creation?.input?.armorId && /plate|chainMail|splint|ringMail/i.test(p.features.creation.input.armorId) ? 'No con armadura pesada' : ''});
      if (has(p, 'reckless-attack') && fight) add('reckless', 'Ataque temerario', 'Ventaja en tus ataques de Fuerza este turno; te atacan con ventaja hasta tu próximo turno.', 'free', {on: !!p.reckless, block: p.reckless ? 'Ya activo' : ''});
    }
    if (p.classId === 'fighter') {
      add('second-wind', 'Segundo aliento', 'Recuperas 1d10 + ' + p.level + ' PG.', 'bonus', {resource: 'second-wind', block: p.hp >= p.maxHp ? 'Estás al máximo' : ''});
      if (fight) add('action-surge', 'Oleada de acción', 'Una acción más este turno.', 'free', {resource: 'action-surge', block: actionFree(state) ? 'Usa primero tu acción' : ''});
    }
    if (p.classId === 'paladin') {
      add('lay-on-hands', 'Imponer las manos', 'Curas PG de tu reserva a ti o a un aliado que toques.', 'action', {resource: 'lay-on-hands', target: 'heal'});
      if (has(p, 'divine-smite')) add('smite', 'Castigo divino', 'Tu próximo impacto cuerpo a cuerpo gasta un espacio: 2d8 radiante, +1d8 por nivel del espacio y +1d8 contra muertos vivientes e infernales.', 'free', {on: !!p.smiteArmed, block: p.smiteArmed || slots(p).length ? '' : 'Sin espacios'});
    }
    if (has(p, 'cunning-action') && fight) {
      add('cunning-dash', 'Correr (astuta)', 'Acción astuta: duplicas tu movimiento.', 'bonus');
      add('cunning-disengage', 'Destrabarse (astuta)', 'Acción astuta: moverte no provoca ataques.', 'bonus');
      add('cunning-hide', 'Esconderse (astuta)', 'Acción astuta: tirada de Sigilo.', 'bonus');
    }
    if (p.classId === 'monk') {
      if (fight) add('martial-arts', 'Golpe sin armas', 'Artes marciales: un golpe sin armas tras atacar.', 'bonus', {target: 'enemy', block: state.creatureTurns?.playerAttacked ? '' : 'Ataca primero'});
      if (fight && has(p, 'flurry-of-blows')) add('flurry', 'Ráfaga de golpes', 'Dos golpes sin armas tras atacar.', 'bonus', {resource: 'ki', target: 'enemy', block: state.creatureTurns?.playerAttacked ? '' : 'Ataca primero'});
      if (fight && has(p, 'patient-defense')) add('patient-defense', 'Defensa paciente', 'Esquivas como acción adicional.', 'bonus', {resource: 'ki'});
      if (fight && has(p, 'step-of-the-wind')) add('step-of-the-wind', 'Paso del viento', 'Te destrabas y duplicas tu movimiento.', 'bonus', {resource: 'ki'});
    }
    if (p.classId === 'cleric' && has(p, 'channel-divinity-turn-undead')) add('turn-undead', 'Expulsar muertos vivientes', 'Los muertos vivientes a 30 pies que fallen Sabiduría huyen de ti.', 'action', {resource: 'channel-divinity'});
    if (p.classId === 'druid' && p.level >= 2) {
      const on = p.warlockEffects?.polymorph?.kind === 'wild', moon = p.features?.class?.subclassId === 'moon';
      if (on) add('unshape', 'Volver a tu forma', 'Recuperas tu cuerpo y tus PG.', 'bonus', {on: true}); else if (!p.warlockEffects?.polymorph) add('wild-shape', 'Forma salvaje', 'Te vuelves una bestia ' + Math.floor(p.level / 2) + ' h: sus PG te protegen y conservas tu mente.', moon ? 'bonus' : 'action', {target: 'form', ...(p.level < 20 ? {resource: 'wild-shape'} : {})});
    }
    if (p.classId === 'wizard' && !fight) add('arcane-recovery', 'Recuperación arcana', 'Recuperas espacios de conjuro hasta la mitad de tu nivel. Una vez al día.', 'free', {resource: 'arcane-recovery', block: spent(p).length ? '' : 'No gastaste espacios'});
    return rows;
  }
  function slots(p) {
    try { return capacities.balances(p).filter(b => /^class:slot:\d$/.test(b.key) && b.remaining > 0).map(b => ({level: Number(b.key.slice(-1)), key: b.key, remaining: b.remaining})); } catch { return []; }
  }
  const spent = p => { try { return capacities.balances(p).filter(b => /^class:slot:[1-5]$/.test(b.key) && b.used > 0); } catch { return []; } };
  function heal(actor, amount) { const before = actor.hp; actor.hp = Math.min(actor.maxHp, actor.hp + amount); return actor.hp - before; }
  function pay(next, id, amount = 1) { next.player.features = capacities.spend(next.player, 'class:' + id, amount).features; }

  // Un golpe suelto contra una criatura (artes marciales y ráfaga).
  function fist(next, targetId, random) {
    const p = next.player, target = next.actors[targetId], ability = mod(p, 'dex') >= mod(p, 'str') ? 'dex' : 'str';
    const flags = combat.attackRollFlags(p, target, {}), dice = [d(20, random)];
    if (flags.advantage !== flags.disadvantage) dice.push(d(20, random));
    const roll = dice.length === 1 ? dice[0] : flags.advantage ? Math.max(...dice) : Math.min(...dice);
    const total = roll + mod(p, ability) + prof(p), critical = roll === 20, hit = critical || roll !== 1 && total >= combat.armorClass(target);
    let damage = 0;
    if (hit) {
      const r = combat.resolveDamage(target, [{type: 'bludgeoning', amount: Math.max(0, combat.rollDamage(1, spec(p).martial_arts?.dice_value || 4, mod(p, ability), {random, critical}))}], {sourceActor: p, magical: p.level >= 6, random});
      combat.copyDamageResult(target, r); damage = r.damage;
    }
    return {roll, total, hit, critical, damage};
  }

  function use(state, id, {random = Math.random, now = 0, targetId = null, amount = null, form = null, distance = () => Infinity} = {}) {
    const row = list(state, {now}).find(r => r.id === id);
    if (!row) fail('DND_CLASS_ACTION'); if (!row.enabled) fail(row.why || 'DND_CLASS_ACTION');
    const next = copy(state), p = next.player, t = next.creatureTurns; let text = row.label + '.', events = [];
    if (row.cost === 'bonus') mark(next, 'bonusActionsUsed'); else if (row.cost === 'action') mark(next, 'actionsUsed');
    if (id === 'rage') {
      if (raging(p, now)) { delete p.raging; text = 'Tu furia termina.'; }
      else { pay(next, 'rage'); p.raging = {until: now + 1, bonus: spec(p).rage_damage_bonus || 2}; if (p.spellcasting?.concentration) p.spellcasting.concentration = null; text = '¡Entras en furia! +' + p.raging.bonus + ' al daño y resistes golpes.'; }
    } else if (id === 'reckless') { p.reckless = {round: t.round}; text = 'Atacas con temeridad: ventaja para ti… y para ellos.'; }
    else if (id === 'second-wind') { pay(next, 'second-wind'); const n = heal(p, d(10, random) + p.level); text = 'Segundo aliento: recuperas ' + n + ' PG.'; }
    else if (id === 'action-surge') {
      pay(next, 'action-surge'); t.actionsUsed = (t.actionsUsed || []).filter(k => k !== 'player');
      for (const k of ['playerAttacked', 'martialAttacks', 'weaponAttackCount', 'loadingShots']) delete t[k];
      text = 'Oleada de acción: tienes otra acción.';
    } else if (id === 'lay-on-hands') {
      const target = !targetId || targetId === 'player' ? p : next.actors[targetId];
      if (!target || target !== p && distance(targetId) > 5 + 1e-6) fail('Tienes que tocar a ese aliado.');
      if (['undead', 'construct'].includes(target.creatureType)) fail('No funciona con muertos vivientes ni autómatas.');
      const missing = target.maxHp - target.hp; if (missing <= 0) fail('No le faltan PG.');
      const n = Math.min(missing, row.remaining, Number.isSafeInteger(amount) && amount > 0 ? amount : missing);
      pay(next, 'lay-on-hands', n); target.hp += n; text = 'Imponer las manos: +' + n + ' PG. Quedan ' + (row.remaining - n) + '.';
    } else if (id === 'wild-shape' || id === 'unshape') {
      const F = typeof module === 'object' && module.exports ? require('./fh-dnd-forms.js') : globalThis.FHDndForms; if (id === 'unshape') return {state: F.drop(next, 'player'), text: '', events};
      if (row.max) pay(next, 'wild-shape'); return {state: F.take(next, 'player', {form, kind: 'wild', expires: now + Math.floor(p.level / 2) * 60}), text: '', events};
    } else if (id === 'smite') {
      if (p.smiteArmed) { delete p.smiteArmed; text = 'Guardas el castigo divino.'; }
      else { const s = slots(p), pick = s.find(x => x.level === amount) || s[0]; p.smiteArmed = pick.level; text = 'Castigo divino listo (espacio de nivel ' + pick.level + ').'; }
    } else if (id === 'cunning-dash' || id === 'step-of-the-wind') { if (id !== 'cunning-dash') { pay(next, 'ki'); t.playerDisengaged = true; } t.dashAction = true; text = 'Tu movimiento se duplica este turno' + (id === 'cunning-dash' ? '.' : ' y no provocas ataques.'); }
    else if (id === 'cunning-disengage') { t.playerDisengaged = true; text = 'Moverte no provoca ataques este turno.'; }
    else if (id === 'cunning-hide') text = '';
    else if (id === 'patient-defense') { pay(next, 'ki'); p.dodging = true; text = 'Esquivas hasta tu próximo turno.'; }
    else if (id === 'martial-arts' || id === 'flurry') {
      if (!next.actors[targetId]?.hp || distance(targetId) > 5 + 1e-6) fail('Elige un enemigo a 5 pies.');
      if (id === 'flurry') pay(next, 'ki');
      const lines = [];
      for (let i = 0; i < (id === 'flurry' ? 2 : 1); i++) { if (!next.actors[targetId].hp) break; const r = fist(next, targetId, random); events.push({targetId, ...r}); lines.push(r.hit ? (r.critical ? '¡crítico! ' : '') + r.damage + ' PG' : 'falla (' + r.total + ')'); }
      text = row.label + ': ' + lines.join(' · ') + '.';
    } else if (id === 'turn-undead') {
      pay(next, 'channel-divinity'); const dc = 8 + prof(p) + mod(p, 'wis'), names = [];
      for (const [k, a] of Object.entries(next.actors)) {
        if (a.creatureType !== 'undead' || a.hp <= 0 || distance(k) > 30 + 1e-6) continue;
        const save = combat.savingThrow(a, 'wis', dc, {random}); events.push({targetId: k, saved: save.success});
        if (!save.success) { a.conditions = [...new Set([...(a.conditions || []), 'frightened'])]; a.turned = {until: now + 1}; if (a.held?.ghost) a.expelled = true; names.push(k); }
      }
      text = events.length ? 'Expulsas a ' + names.length + ' de ' + events.length + ' muertos vivientes (CD ' + dc + ').' : 'No hay muertos vivientes a 30 pies.';
      if (!events.length) fail(text);
    } else if (id === 'arcane-recovery') {
      let left = Math.ceil(p.level / 2); const uses = {...(p.features.capacityUses || {})}, back = [];
      for (const b of spent(p).sort((a, c) => c.key.localeCompare(a.key))) { const level = Number(b.key.slice(-1)); while (uses[b.key] > 0 && level <= left) { uses[b.key]--; left -= level; back.push(level); } }
      if (!back.length) fail('No alcanza para recuperar un espacio.');
      p.features = {...p.features, capacityUses: uses}; pay(next, 'arcane-recovery'); text = 'Recuperas espacios de nivel ' + back.join(', ') + '.';
    }
    next.revision++; next.actionSequence++;
    return {state: next, text, events};
  }

  // Daño añadido al impactar con un arma. Modifica `state` (lo llama el motor dentro de su propia acción).
  function onHit(state, targetId, {critical = false, weapon = null, flags = {}, allyAdjacent = false, now, random = Math.random} = {}) {
    const p = state.player, target = state.actors[targetId], t = state.creatureTurns, out = [];
    if (!target?.hp || !weapon) return out;
    const ranged = weapon.ranged === true || Number.isFinite(weapon.longRangeFt) || weapon.rangeFt > 10;
    const deal = (label, type, amount, magical = false) => {
      const r = combat.resolveDamage(target, [{type, amount}], {sourceActor: p, magical, random}); combat.copyDamageResult(target, r); out.push({label, type, damage: r.damage});
    };
    const strength = weapon.ability === 'str' && !(weapon.finesse && p.abilities.dex > p.abilities.str);
    if (raging(p, now) && !ranged && strength) deal('Furia', weapon.damageType, p.raging.bonus);
    const sneak = spec(p).sneak_attack?.dice_count;
    if (sneak && target.hp > 0 && (weapon.finesse || ranged) && !(t && t.sneakUsed === t.round) && !(flags.disadvantage && !flags.advantage) && !(flags.advantage && flags.disadvantage && !allyAdjacent) && (flags.advantage || allyAdjacent)) {
      if (t) t.sneakUsed = t.round;
      deal('Ataque furtivo', weapon.damageType, combat.rollDamage(sneak, 6, 0, {random, critical}));
    }
    if (p.smiteArmed && !ranged && target.hp > 0) {
      const slot = slots(p).find(s => s.level === p.smiteArmed) || slots(p)[0]; delete p.smiteArmed;
      if (slot) {
        p.features = capacities.spend(p, slot.key).features;
        const count = Math.min(5, slot.level + 1) + (['undead', 'fiend'].includes(target.creatureType) ? 1 : 0);
        deal('Castigo divino', 'radiant', combat.rollDamage(count, 8, 0, {random, critical}), true);
      }
    }
    const buffs = globalThis.FHDndBuffs; if (buffs) for (const e of buffs.hitDice(state, targetId, {weapon})) if (target.hp > 0) deal(e.label, e.type, combat.rollDamage(e.count, e.sides, 0, {random, critical}), true);
    return out;
  }
  // Fin de efectos por tiempo o al empezar tu turno. Devuelve textos; modifica `state`.
  function expire(state, now) {
    const out = [], p = state.player;
    if (p.raging && (now >= p.raging.until || p.hp <= 0)) { delete p.raging; out.push('Tu furia termina.'); }
    for (const a of Object.values(state.actors)) if (a.turned && now >= a.turned.until) { delete a.turned; a.conditions = (a.conditions || []).filter(c => c !== 'frightened'); }
    return out;
  }

  /* ---------- a 0 puntos de golpe ---------- */
  const life = p => p.hp > 0 ? 'alive' : p.deathSaves.failures >= 3 ? 'dead' : p.stable || p.deathSaves.successes >= 3 ? 'stable' : 'dying';
  function deathSave(state, {random = Math.random} = {}) {
    if (life(state.player) !== 'dying') fail('DND_DEATH_SAVE');
    const next = copy(state), p = next.player, roll = d(20, random), saves = p.deathSaves; let text;
    if (roll === 20) { p.hp = 1; p.deathSaves = {successes: 0, failures: 0}; text = '¡20 natural! Vuelves en ti con 1 PG.'; }
    else {
      if (roll >= 10) saves.successes = Math.min(3, saves.successes + 1); else saves.failures = Math.min(3, saves.failures + (roll === 1 ? 2 : 1));
      text = 'Salvación de muerte: ' + roll + (roll >= 10 ? ', éxito' : roll === 1 ? ', dos fallos' : ', fallo') + ' (' + saves.successes + ' éxitos, ' + saves.failures + ' fallos).';
      if (saves.successes >= 3) { p.stable = true; text += ' Quedas estable.'; } else if (saves.failures >= 3) text += ' Tu personaje muere.';
    }
    next.revision++; next.actionSequence++;
    return {state: next, roll, text, life: life(p)};
  }
  // Vuelve a estar en pie (curación, despertar tras horas de reposo o decisión del DM).
  function wake(state, hp = 1) {
    const next = copy(state), p = next.player; p.hp = Math.max(1, Math.min(p.maxHp, Math.max(p.hp, hp)));
    p.deathSaves = {successes: 0, failures: 0}; delete p.stable; p.conditions = (p.conditions || []).filter(c => !['unconscious', 'prone'].includes(c));
    next.revision++; return next;
  }
  return Object.freeze({list, use, onHit, expire, raging, slots, life, deathSave, wake});
});
