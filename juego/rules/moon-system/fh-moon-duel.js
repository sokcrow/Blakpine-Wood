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
      number(a.staggerRaiseHp ?? 0,0,20000) && number(crossed,0,thresholds.length) && number(active,0,1) && (!active || crossed > 0);
  }
  const actorValid = a => a && number(a.maxHp, 1, 10000) && number(a.hp, 0, a.maxHp) &&
    number(a.sp, SP_MIN, SP_MAX) && number(a.offenseLevel, 1, 100) &&
    number(a.defenseLevel, 1, 100) && staggerValid(a) &&
    validDamagePct(a.damageDealtPct ?? 0) && validDamagePct(a.damageTakenPct ?? 0) &&
    validTable(a.physicalResistances) && validTable(a.affinityResistances);
  const isBasicDefense = action => action.kind === 'guard' || action.kind === 'evade';
  const isClashableDefense = action => ['clashable-counter','clashable-guard'].includes(action.kind);
  const clashLevel = (actor,action) => action.kind === 'clashable-guard' ?
    actor.defenseLevel : actor.offenseLevel;
  const defenseBonus = (defender,attacker) =>
    Math.max(0, Math.floor((defender.defenseLevel - attacker.offenseLevel)/3));
  function actionValid(action) {
    if (!action) return false;
    if (action.kind === 'wait') return true;
    const guard = action.kind === 'clashable-guard';
    const basic = isBasicDefense(action);
    if (!(basic || isClashableDefense(action) || ['attack','counter'].includes(action.kind)) ||
        (action.damageType !== undefined && !damageKey(action.damageType)) ||
        (action.affinity !== undefined && !damageKey(action.affinity)) ||
        !number(action.basePower,0,100) || !Array.isArray(action.coins) ||
        !number(action.coins.length,1,(basic || guard) ? 1 : 5) ||
        ![...action.coins].every(v=>number(v,-100,100))) return false;
    const red = action.unbreakable;
    if (guard) return red === undefined || (Array.isArray(red) && red.length === 1 && red[0] === 0);
    return red === undefined || ((action.kind === 'attack' || action.kind === 'clashable-counter') &&
      Array.isArray(red) && red.length <= action.coins.length &&
      new Set(red).size === red.length &&
      [...red].every(i=>number(i,0,action.coins.length-1)));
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
      action.coins.map((value, index) => ({index,value,unbreakable:action.kind === 'clashable-guard' || action.unbreakable?.includes(index) === true}))));
    const cracked = [[],[]], shield = [0,0];
    const evadeActive = usedActions.map(action=>action.kind === 'evade');
    function fightBack(i,kind,sequence=coins[i]) {
      const j=1-i;
      if (!next[i].hp || next[i].staggerRounds || !next[j].hp) return;
      if (canReach(i,j) !== true) {
        events.push({kind:'blocked',actor:i});
        return;
      }
      events.push({kind,actor:i,target:j});
      hit(i,0,sequence);
    }
    function basicGuard(attacker,defender) {
      const action=usedActions[defender];
      if (action.kind !== 'guard') return;
      const bonus=defenseBonus(next[defender],next[attacker]);
      const roll=rollPower(action.basePower,coins[defender],next[defender].sp,rng);
      shield[defender]=Math.max(0,roll.power+bonus);
      events.push({kind:'shield',actor:defender,amount:shield[defender],bonus,flips:roll.flips});
    }
    function checkStagger(i, fromRaise=false) {
      const target=next[i], thresholds=target.staggerThresholds??[];
      const crossed=target.staggerCrossed??0;
      const effective=pct=>target.maxHp*pct+100*(target.staggerRaiseHp??0);
      let index=crossed;
      while(index<thresholds.length) {
        const holds=fromRaise ? target.hp*100>=effective(thresholds[index]) : target.hp*100>effective(thresholds[index]);
        if(holds)break;
        index++;
      }
      if(index===crossed)return;
      target.staggerCrossed=index;
      target.staggerRounds=1;
      freshStagger[i]=true;
      const reached=thresholds.slice(crossed,index);
      events.push({kind:'stagger',actor:i,thresholds:reached,level:index,rounds:1,
        ...(target.staggerRaiseHp ? {thresholdsHp:reached.map(pct=>effective(pct)/100)} : {})});
    }
    function raiseStaggerThresholds(actor,target,amount) {
      const other=next[target], crossed=other.staggerCrossed??0;
      if(amount<=0 || crossed>=(other.staggerThresholds?.length??0))return;
      // Los porcentajes base no cambian: la Guardia desplaza los umbrales pendientes en HP.
      other.staggerRaiseHp=Math.min(20000,(other.staggerRaiseHp??0)+amount);
      events.push({kind:'stagger-raise',actor,target,amount});
      checkStagger(target,true);
    }
    function hit(i, exchanges, sequence=coins[i], powerReduction=0) {
      const j = 1-i;
      let power = usedActions[i].basePower;
      for (const coin of sequence) {
        if (!next[j].hp) break;
        const flip = rollPower(power, [coin], next[i].sp, rng).flips[0];
        power = flip.power;
        const target = next[j], technique = usedActions[i];
        if (evadeActive[j]) {
          const bonus=defenseBonus(target,next[i]);
          const evasion=rollPower(usedActions[j].basePower,coins[j],target.sp,rng);
          const evadePower=Math.max(0,evasion.power+bonus);
          const avoided=evadePower >= Math.max(0,flip.power);
          events.push({kind:'evade',actor:j,target:i,index:coin.index,attackPower:flip.power,
            evadePower,bonus,avoided,flips:evasion.flips});
          if (avoided) continue; // Sin impacto: no hay mínimo ni evento de golpe.
          evadeActive[j]=false;
        }
        // Aplica una sola reducción por impacto, sin alterar la suma de monedas.
        const finalPower=flip.power-powerReduction;
        const breakdown=explainCoinDamage(finalPower,next[i].offenseLevel,target.defenseLevel,exchanges,{
          physicalRes:resistanceFor(target.physicalResistances,technique.damageType),
          affinityRes:resistanceFor(target.affinityResistances,technique.affinity),
          staggerLevel:target.staggerRounds ? target.staggerCrossed : 0,
          damageDealtPct:next[i].damageDealtPct ?? 0,
          damageTakenPct:target.damageTakenPct ?? 0
        });
        // El mínimo pertenece al impacto confirmado, no a la tirada ni al cálculo bruto.
        const damage = Math.max(MIN_HIT_DAMAGE, breakdown.damage);
        const shieldLoss = Math.min(shield[j],damage);
        shield[j] -= shieldLoss;
        const hpLoss = Math.min(target.hp, damage-shieldLoss);
        next[j].hp -= hpLoss;
        events.push({kind: 'hit', actor: i, target: j, ...flip, power:finalPower,
          ...(powerReduction ? {rawPower:flip.power,powerReduction} : {}),
          breakdown, damage, shieldLoss, shield:shield[j], hpLoss, hp: next[j].hp, cracked:coin.cracked===true});
        if(hpLoss && target.hp)checkStagger(j);
      }
    }

    let outcome = 'no-attack';
    const intercept = usedActions.findIndex((action,i)=>isClashableDefense(action) && attacks[1-i]);
    const intercepts = intercept !== -1 && canReach(intercept,1-intercept) === true;
    if (attacks.every(Boolean) || intercepts) {
      if (intercepts) events.push({kind:usedActions[intercept].kind==='clashable-guard' ? 'guard-clash' : 'counter-clash',actor:intercept,target:1-intercept});
      outcome = 'tie';
      for (let exchange = 1; exchange <= MAX_EXCHANGES; exchange++) {
        const rolls = usedActions.map((action, i) => rollPower(action.basePower, coins[i], next[i].sp, rng));
        const bonuses = clashBonus(clashLevel(next[0],usedActions[0]),clashLevel(next[1],usedActions[1]));
        const powers = rolls.map((roll,i)=>roll.power+bonuses[i]);
        const loser = powers[0] === powers[1] ? null : powers[0] < powers[1] ? 0 : 1;
        const discarded = loser === null ? null : coins[loser].shift();
        const isCracked = discarded?.unbreakable === true;
        if (isCracked) cracked[loser].push({...discarded,value: discarded.value<0 ? -1 : 1,cracked:true});
        events.push({kind: 'clash', exchange, powers, rolls, loser,
          lost:discarded?.index ?? null, ...(isCracked ? {cracked:true} : {})});
        if (loser !== null && coins[loser].length === 0) {
          const winner = 1-loser;
          const sp = next[winner].sp;
          next[winner].sp = limitSP(sp + 10 + exchange);
          events.push({kind: 'win', actor: winner, spGain: next[winner].sp - sp,
            ...(usedActions[winner].kind==='clashable-guard' ? {guard:true} : {})});
          if (usedActions[winner].kind === 'clashable-guard') {
            raiseStaggerThresholds(winner,loser,powers[winner]);
          } else if (usedActions[loser].kind === 'clashable-guard') {
            // La moneda agrietada vuelve a tirar antes del ataque, sin el bono DF/OF del choque.
            const roll=rollPower(usedActions[loser].basePower,cracked[loser],next[loser].sp,rng);
            const reduction=Math.max(0,roll.power);
            events.push({kind:'guard-reroll',actor:loser,target:winner,reduction,flips:roll.flips});
            hit(winner,exchange,coins[winner],reduction);
          } else {
            hit(winner,exchange);
          }
          if (usedActions[loser].kind !== 'clashable-guard' && cracked[loser].length) {
            fightBack(loser,'cracked-response',cracked[loser]);
          }
          outcome = 'clash';
          break;
        }
      }
    } else if (attacks.some(Boolean)) {
      outcome = 'unopposed';
      const attacker = attacks[0] ? 0 : 1, defender = 1-attacker;
      basicGuard(attacker,defender);
      hit(attacker, 0);
      if (usedActions[defender].kind === 'counter') fightBack(defender,'counter');
    }
    shield.forEach((amount,actor)=>{
      if (amount) events.push({kind:'shield-expired',actor,amount});
    });
    next.forEach((actor,i)=>{
      if(!pending[i]||freshStagger[i])return;
      actor.staggerRounds=0;
      if(actor.hp)events.push({kind:'stagger-recover',actor:i});
    });
    return {actors: next, events, outcome};
  }

  return Object.freeze({MAX_EXCHANGES, MIN_HIT_DAMAGE, SP_MIN, SP_MAX, headsChance, clashBonus, coinDamage, explainCoinDamage, preview, resolveRound});
});
