/* Moon System: núcleo independiente para un duelo local de entrenamiento. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FHMoonDuel = api;
})(globalThis, function () {
  'use strict';

  const MAX_EXCHANGES = 99;
  const number = (x, min, max) => Number.isSafeInteger(x) && x >= min && x <= max;
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  const headsChance = sp => 50 + clamp(sp, -45, 45);
  const actorValid = a => a && number(a.maxHp, 1, 10000) && number(a.hp, 0, a.maxHp) &&
    number(a.sp, -45, 45) && number(a.offenseLevel, 1, 100) && number(a.defenseLevel, 1, 100);
  function actionValid(action) {
    return action && (action.kind === 'wait' || (
      (action.kind === 'attack' || action.kind === 'guard') &&
      number(action.basePower, 0, 100) && Array.isArray(action.coins) &&
      number(action.coins.length, 1, 5) && [...action.coins].every(v => number(v, -100, 100))
    ));
  }
  function preview(action) {
    if (!actionValid(action)) throw new TypeError('Acción Moon inválida.');
    if (action.kind === 'wait') return null;
    return action.coins.reduce(({min, max}, value) => ({
      min: min + Math.min(0, value), max: max + Math.max(0, value)
    }), {min: action.basePower, max: action.basePower});
  }
  function rollPower(basePower, coins, sp, rng) {
    let power = basePower;
    const chance = headsChance(sp);
    const flips = coins.map(({index, value}) => {
      const sample = rng();
      if (!(typeof sample === 'number' && sample >= 0 && sample < 1)) throw new RangeError('Tirada Moon inválida.');
      const heads = sample * 100 < chance;
      if (heads) power += value;
      return {index, heads, value, power};
    });
    return {power, flips};
  }

  // Admite exactamente dos participantes. El mapa aporta permiso espacial; el núcleo no consulta el DOM.
  function resolveRound({actors, actions, canReach, rng = Math.random} = {}) {
    if (!Array.isArray(actors) || actors.length !== 2 || ![...actors].every(actorValid) ||
        !Array.isArray(actions) || actions.length !== 2 || ![...actions].every(actionValid) ||
        typeof canReach !== 'function' || typeof rng !== 'function') throw new TypeError('Duelo Moon inválido.');
    const next = actors.map(actor => ({...actor}));
    const events = [];
    if (next.some(actor => actor.hp === 0)) return {actors: next, events, outcome: 'finished'};
    const attacks = actions.map((action, i) => {
      if (action.kind !== 'attack') return false;
      if (canReach(i, 1-i) === true) return true;
      events.push({kind: 'blocked', actor: i});
      return false;
    });
    const coins = actions.map(action => (action.kind === 'wait' ? [] :
      action.coins.map((value, index) => ({index, value}))));
    const guard = [0, 0];
    actions.forEach((action, i) => {
      if (action.kind !== 'guard') return;
      const result = rollPower(action.basePower, coins[i], next[i].sp, rng);
      guard[i] = Math.max(0, result.power);
      events.push({kind: 'guard', actor: i, shield: guard[i], flips: result.flips});
    });

    function hit(i, exchanges) {
      const j = 1-i;
      let power = actions[i].basePower;
      const levelDiff = next[i].offenseLevel - next[j].defenseLevel;
      const levelMod = levelDiff / (Math.abs(levelDiff) + 25);
      const clashMod = exchanges ? 0.03 + 0.03 * exchanges : 0;
      for (const coin of coins[i]) {
        if (!next[j].hp) break;
        const flip = rollPower(power, [coin], next[i].sp, rng).flips[0];
        power = flip.power;
        const damage = Math.max(0, Math.floor(flip.power * (1 + levelMod + clashMod)));
        const absorbed = Math.min(damage, guard[j]);
        guard[j] -= absorbed;
        const hpLoss = Math.min(next[j].hp, damage - absorbed);
        next[j].hp -= hpLoss;
        events.push({kind: 'hit', actor: i, target: j, ...flip, damage, absorbed, hpLoss, hp: next[j].hp});
      }
    }

    let outcome = 'no-attack';
    if (attacks.every(Boolean)) {
      outcome = 'tie';
      for (let exchange = 1; exchange <= MAX_EXCHANGES; exchange++) {
        const rolls = actions.map((action, i) => rollPower(action.basePower, coins[i], next[i].sp, rng));
        const levelDiff = next[0].offenseLevel - next[1].offenseLevel;
        const bonus = Math.floor(Math.abs(levelDiff) / 3);
        const powers = [rolls[0].power + (levelDiff > 0 ? bonus : 0), rolls[1].power + (levelDiff < 0 ? bonus : 0)];
        const loser = powers[0] === powers[1] ? null : powers[0] < powers[1] ? 0 : 1;
        const lost = loser === null ? null : coins[loser].shift().index;
        events.push({kind: 'clash', exchange, powers, rolls, loser, lost});
        if (loser !== null && coins[loser].length === 0) {
          const winner = 1-loser;
          const sp = next[winner].sp;
          next[winner].sp = clamp(sp + 10 + exchange, -45, 45);
          events.push({kind: 'win', actor: winner, spGain: next[winner].sp - sp});
          hit(winner, exchange);
          outcome = 'clash';
          break;
        }
      }
    } else if (attacks.some(Boolean)) {
      outcome = 'unopposed';
      hit(attacks[0] ? 0 : 1, 0);
    }
    return {actors: next, events, outcome};
  }

  return Object.freeze({MAX_EXCHANGES, headsChance, preview, resolveRound});
});
