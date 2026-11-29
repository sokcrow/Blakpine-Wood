/* Moon System: núcleo independiente para un duelo local de entrenamiento. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FHMoonDuel = api;
})(globalThis, function () {
  'use strict';

  const MAX_EXCHANGES = 99;
  const MIN_HIT_DAMAGE = 1;
  const SP_MIN = -45, SP_MAX = 45;
  const number = (x, min, max) => Number.isSafeInteger(x) && x >= min && x <= max;
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  const limitSP = sp => clamp(sp, SP_MIN, SP_MAX);
  const headsChance = sp => 50 + limitSP(sp);
  function clashBonus(offenseA, offenseB) {
    const delta = offenseA - offenseB, bonus = Math.floor(Math.abs(delta) / 3);
    return [delta > 0 ? bonus : 0, delta < 0 ? bonus : 0];
  }
  const damageKey = x => typeof x === 'string' && /^[a-z][a-z0-9-]{0,31}$/.test(x);
  const coefficient = x => Number.isFinite(x) && x >= 0 && x <= 3;
  const validTable = table => table == null ||
    (typeof table === 'object' && !Array.isArray(table) &&
     Object.entries(table).every(([key,value]) => damageKey(key) && coefficient(value)));
  const resistanceFor = (table,key) => key && table && Object.hasOwn(table,key) ? table[key] : 1;
  const validDamagePct = x => number(x,-100,1000);
  const resistanceTerm = x => x < 1 ? (x - 1) / 2 : x - 1;
  // El Stagger sustituye el término físico, no multiplica el daño final.
  function explainCoinDamage(power, offense, defense, exchanges = 0,
      {physicalRes=1, affinityRes=1, staggerLevel=0, damageDealtPct=0, damageTakenPct=0} = {}) {
    if (!coefficient(physicalRes) || !coefficient(affinityRes) || !number(staggerLevel,0,3))
      throw new TypeError('Resistencia Moon inválida.');
    if (!number(exchanges,0,MAX_EXCHANGES) || !validDamagePct(damageDealtPct) || !validDamagePct(damageTakenPct))
      throw new TypeError('Modificador de daño Moon inválido.');
    const delta = offense - defense;
    const level = delta / (Math.abs(delta) + 25);
    const clash = 0.03 * exchanges;
    const physical = staggerLevel ? 0.5 + 0.5 * staggerLevel : resistanceTerm(physicalRes);
    const affinity = resistanceTerm(affinityRes);
    const staticMultiplier = Math.max(0,1 + level + clash + physical + affinity);
    // Causado y recibido son aportes a un solo bloque dinámico, no dos multiplicadores.
    const dynamicPct = Math.max(0,100 + damageDealtPct + damageTakenPct);
    const baseDamage = Math.max(0,power) * staticMultiplier;
    const beforeRounding = dynamicPct === 100 ? baseDamage : (baseDamage * dynamicPct) / 100;
    return {delta, level, clash, physical, affinity, staggerLevel, staticMultiplier,
      damageDealtPct, damageTakenPct, dynamicMultiplier:dynamicPct/100,
      beforeRounding, damage:Math.floor(beforeRounding)};
  }
  function coinDamage(power, offense, defense, exchanges = 0, resistances) {
    return explainCoinDamage(power,offense,defense,exchanges,resistances).damage;
  }
  function staggerValid(a) {
    const thresholds = a.staggerThresholds ?? [];
    const crossed = a.staggerCrossed ?? 0;
    const active = a.staggerRounds ?? 0;
    return Array.isArray(thresholds) && thresholds.length <= 3 &&
      [...thresholds].every((pct,i) => number(pct,1,99) && (i === 0 || pct < thresholds[i-1])) &&
      number(crossed,0,thresholds.length) && number(active,0,1) && (!active || crossed > 0);
  }
  const actorValid = a => a && number(a.maxHp, 1, 10000) && number(a.hp, 0, a.maxHp) &&
    number(a.sp, SP_MIN, SP_MAX) && number(a.offenseLevel, 1, 100) &&
    number(a.defenseLevel, 1, 100) && staggerValid(a) &&
    validDamagePct(a.damageDealtPct ?? 0) && validDamagePct(a.damageTakenPct ?? 0) &&
    validTable(a.physicalResistances) && validTable(a.affinityResistances);
  function actionValid(action) {
    return action && (action.kind === 'wait' || (
      (action.kind === 'attack' || action.kind === 'counter') &&
      (action.damageType === undefined || damageKey(action.damageType)) &&
      (action.affinity === undefined || damageKey(action.affinity)) &&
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
    const pending = next.map(actor => actor.staggerRounds === 1);
    const freshStagger = [false,false];
    const usedActions = actions.map((action,i) => {
      if (!pending[i]) return action;
      events.push({kind:'stagger-skip',actor:i});
      return {kind:'wait'};
    });
    const attacks = usedActions.map((action, i) => {
      if (action.kind !== 'attack') return false;
      if (canReach(i, 1-i) === true) return true;
      events.push({kind: 'blocked', actor: i});
      return false;
    });
    const coins = usedActions.map(action => (action.kind === 'wait' ? [] :
      action.coins.map((value, index) => ({index, value}))));
    function hit(i, exchanges) {
      const j = 1-i;
      let power = usedActions[i].basePower;
      for (const coin of coins[i]) {
        if (!next[j].hp) break;
        const flip = rollPower(power, [coin], next[i].sp, rng).flips[0];
        power = flip.power;
        const target = next[j], technique = usedActions[i];
        const breakdown=explainCoinDamage(flip.power,next[i].offenseLevel,target.defenseLevel,exchanges,{
          physicalRes:resistanceFor(target.physicalResistances,technique.damageType),
          affinityRes:resistanceFor(target.affinityResistances,technique.affinity),
          staggerLevel:target.staggerRounds ? target.staggerCrossed : 0,
          damageDealtPct:next[i].damageDealtPct ?? 0,
          damageTakenPct:target.damageTakenPct ?? 0
        });
        // El mínimo pertenece al impacto confirmado, no a la tirada ni al cálculo bruto.
        const damage = Math.max(MIN_HIT_DAMAGE, breakdown.damage);
        const hpLoss = Math.min(target.hp, damage);
        next[j].hp -= hpLoss;
        events.push({kind: 'hit', actor: i, target: j, ...flip, breakdown, damage, hpLoss, hp: next[j].hp});
        if(!target.hp)continue;
        const thresholds=target.staggerThresholds??[];
        const crossed=target.staggerCrossed??0;
        let index=crossed;
        while(index<thresholds.length&&target.hp*100<=target.maxHp*thresholds[index])index++;
        if(index>crossed){
          target.staggerCrossed=index;
          target.staggerRounds=1;
          freshStagger[j]=true;
          events.push({kind:'stagger',actor:j,thresholds:thresholds.slice(crossed,index),level:index,rounds:1});
        }
      }
    }

    let outcome = 'no-attack';
    if (attacks.every(Boolean)) {
      outcome = 'tie';
      for (let exchange = 1; exchange <= MAX_EXCHANGES; exchange++) {
        const rolls = usedActions.map((action, i) => rollPower(action.basePower, coins[i], next[i].sp, rng));
        const bonuses = clashBonus(next[0].offenseLevel,next[1].offenseLevel);
        const powers = rolls.map((roll,i)=>roll.power+bonuses[i]);
        const loser = powers[0] === powers[1] ? null : powers[0] < powers[1] ? 0 : 1;
        const lost = loser === null ? null : coins[loser].shift().index;
        events.push({kind: 'clash', exchange, powers, rolls, loser, lost});
        if (loser !== null && coins[loser].length === 0) {
          const winner = 1-loser;
          const sp = next[winner].sp;
          next[winner].sp = limitSP(sp + 10 + exchange);
          events.push({kind: 'win', actor: winner, spGain: next[winner].sp - sp});
          hit(winner, exchange);
          outcome = 'clash';
          break;
        }
      }
    } else if (attacks.some(Boolean)) {
      outcome = 'unopposed';
      const attacker = attacks[0] ? 0 : 1, defender = 1-attacker;
      hit(attacker, 0);
      // Counter básico: una respuesta al acabar la técnica entrante.
      // No es un choque ni dispara otra evaluación de Counter.
      if (usedActions[defender].kind === 'counter') {
        if (next[defender].hp && !next[defender].staggerRounds && next[attacker].hp) {
          if (canReach(defender,attacker) === true) {
            events.push({kind:'counter',actor:defender,target:attacker});
            hit(defender,0);
          } else {
            events.push({kind:'blocked',actor:defender});
          }
        }
      }
    }
    next.forEach((actor,i)=>{
      if(!pending[i]||freshStagger[i])return;
      actor.staggerRounds=0;
      if(actor.hp)events.push({kind:'stagger-recover',actor:i});
    });
    return {actors: next, events, outcome};
  }

  return Object.freeze({MAX_EXCHANGES, MIN_HIT_DAMAGE, SP_MIN, SP_MAX, headsChance, clashBonus, coinDamage, explainCoinDamage, preview, resolveRound});
});
