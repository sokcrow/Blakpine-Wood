/* Blakpine Wood — GOAP para criaturas D&D (exclusivo del reglamento DnD).
 * No usa ni comparte la IA de las Sombras (Legacy). Solo decide: el motor DnD ejecuta
 * cada paso con sus propias reglas (movimiento, ataques de oportunidad, tiradas, daño).
 *
 * decide(snapshot) -> {goal, targetId, steps:[{do:'approach'|'retreat'|'strike'|'dodge'|'hold', ...}], reason}
 * snapshot = {
 *   self:{id, hp, maxHp, int, relation, speedLeftFt, actionAvailable, frightened?,
 *         strikes:[{id, reach, ranged, average?}]},
 *   targets:[{id, hp, maxHp, distanceFt, visible, reachable?}],   // ya filtrados como enemigos
 *   allies?:number,                                               // aliados vivos cerca (moral)
 *   plays?:[{id, kind, value, targetId, approach, label}],         // su kit: alientos, conjuros, curas… con su utilidad
 *   advice?:{bias:{id:peso}, retreat, areaBoost, saveBoost, ability, open}  // pistas del Director ya digeridas
 * }
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FHDndGoap = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const EPS = 1e-6;

  /* ---------- planificador A* mínimo sobre estados booleanos ---------- */
  const matches = (state, cond) => Object.entries(cond || {}).every(([k, v]) => state[k] === v);
  const key = s => Object.keys(s).sort().map(k => k + ':' + s[k]).join('|');
  function plan(initial, goal, actions, limit = 400) {
    const open = [{state: {...initial}, cost: 0, steps: []}], seen = new Map();
    for (let n = 0; open.length && n < limit; n++) {
      let best = 0;
      for (let i = 1; i < open.length; i++) if (open[i].cost < open[best].cost) best = i;
      const node = open.splice(best, 1)[0], k = key(node.state);
      if ((seen.get(k) ?? Infinity) <= node.cost) continue;
      seen.set(k, node.cost);
      if (matches(node.state, goal)) return {steps: node.steps, cost: node.cost};
      for (const a of actions) {
        if (!matches(node.state, a.pre)) continue;
        const next = {...node.state, ...a.effects}, cost = node.cost + a.cost;
        if ((seen.get(key(next)) ?? Infinity) <= cost) continue;
        open.push({state: next, cost, steps: node.steps.concat(a)});
      }
    }
    return null;
  }

  /* ---------- percepción ---------- */
  const alive = t => t && t.hp > 0;
  function bestStrike(strikes, distanceFt) {
    const usable = (strikes || []).filter(s => Number(s.reach) > 0);
    const inReach = usable.filter(s => distanceFt <= s.reach + EPS);
    // Disparar con el rival encima es con desventaja: cuerpo a cuerpo rinde más aunque el arco pegue un poco mejor.
    const worth = s => (s.average || 0) * (s.ranged && distanceFt <= 5 + EPS ? .6 : 1);
    const pick = list => list.slice().sort((a, b) => worth(b) - worth(a) || (a.ranged ? 1 : 0) - (b.ranged ? 1 : 0))[0] || null;
    return {now: pick(inReach), melee: pick(usable.filter(s => !s.ranged)), ranged: pick(usable.filter(s => s.ranged))};
  }

  /* Elige el blanco: visible, más cercano y más herido. Las criaturas listas (INT ≥ 8) rematan al más débil. */
  function chooseTarget(snapshot) {
    const self = snapshot.self, smart = (self.int ?? 10) >= 8;
    const options = (snapshot.targets || []).filter(t => alive(t) && t.visible !== false && t.reachable !== false);
    if (!options.length) return null;
    // Una pista del Director acerca a ese blanco en la lista, pero no lo hace correr medio mapa.
    const bias = snapshot.advice?.bias || {}, score = t => t.distanceFt / 5 + (smart ? 4 * (t.hp / Math.max(1, t.maxHp || t.hp)) : 0) - (bias[t.id] || 0);
    return options.slice().sort((a, b) => score(a) - score(b) || String(a.id).localeCompare(String(b.id)))[0];
  }

  /* Moral: huye herida (≤ 25 %) si es lista o está sola; una bestia acorralada sigue luchando. */
  function wantsToFlee(snapshot) {
    const s = snapshot.self;
    if (s.mindless === true) return false;
    const ratio = s.hp / Math.max(1, s.maxHp);
    if (s.frightened === true) return true;
    if (snapshot.advice?.retreat && ratio <= .4 && (s.int ?? 10) >= 7) return true;
    if (ratio > .25) return false;
    return (s.int ?? 10) >= 6 || !(snapshot.allies > 0);
  }

  function worldState(snapshot, target) {
    const s = snapshot.self, strikes = bestStrike(s.strikes, target ? target.distanceFt : Infinity);
    return {
      hasTarget: !!target,
      inReach: !!strikes.now,
      canReachMelee: !!strikes.melee,
      hasRanged: !!strikes.ranged,
      canMove: (s.speedLeftFt || 0) > EPS,
      action: s.actionAvailable === true,
      targetHurt: false,
      closer: false,
      safe: false
    };
  }

  function actionsFor(snapshot, target) {
    const s = snapshot.self, d = target ? target.distanceFt : 0, strikes = bestStrike(s.strikes, d);
    const reach = strikes.melee ? strikes.melee.reach : strikes.ranged ? strikes.ranged.reach : 5;
    const gap = Math.max(0, d - reach), canClose = gap <= (s.speedLeftFt || 0) + EPS;
    const list = [];
    if (target) {
      // Acercarse: más caro si no llega este turno (igual se mueve para el siguiente).
      list.push({id: 'approach', pre: {hasTarget: true, inReach: false, canMove: true}, effects: {inReach: canClose, closer: true, canMove: false},
        cost: canClose ? 1 : 3, step: {do: 'approach', targetId: target.id, stopAtFt: reach}});
      if (strikes.ranged && !strikes.now) {
        const rangedGap = Math.max(0, d - strikes.ranged.reach);
        if (rangedGap <= (s.speedLeftFt || 0) + EPS && rangedGap < gap)
          list.push({id: 'approachRange', pre: {hasTarget: true, inReach: false, canMove: true, hasRanged: true}, effects: {inReach: true, closer: true, canMove: false},
            cost: 1, step: {do: 'approach', targetId: target.id, stopAtFt: strikes.ranged.reach}});
      }
      list.push({id: 'strike', pre: {hasTarget: true, inReach: true, action: true}, effects: {targetHurt: true, action: false}, cost: 1,
        step: {do: 'strike', targetId: target.id, strike: true}});
    }
    list.push({id: 'retreat', pre: {canMove: true}, effects: {safe: true, canMove: false, inReach: false}, cost: 2, step: {do: 'retreat', fromId: target?.id || null}});
    list.push({id: 'dodge', pre: {action: true}, effects: {safe: true, action: false}, cost: 2.5, step: {do: 'dodge'}});
    return list;
  }

  /* Utilidad de golpear, en la misma moneda que las jugadas del kit (PG esperados). */
  function strikeValue(snapshot, target) {
    if (!target) return 0;
    const s = bestStrike(snapshot.self.strikes, target.distanceFt), move = snapshot.self.speedLeftFt || 0, soak = snapshot.advice?.knowsDefenses && Number.isFinite(target.soak) ? target.soak : 1;
    const hit = Math.max(.05, Math.min(.95, (21 + (snapshot.self.attackBonus ?? 4) - (target.ac || 13)) / 20)), worth = x => x ? Math.min(target.hp + 2, x.average || 0) * hit * soak + ((x.average || 0) * .8 >= target.hp ? 4 : 0) : 0;
    const melee = s.melee && target.distanceFt - s.melee.reach <= move + EPS ? worth(s.melee) : 0, far = s.ranged && target.distanceFt - s.ranged.reach <= move + EPS ? worth(s.ranged) * (target.distanceFt <= 5 + EPS ? .6 : 1) : 0;
    return Math.max(melee, far);
  }
  /* La mejor jugada del kit, si vale más que golpear. */
  function choosePlay(snapshot, target, flee) {
    if (snapshot.self.actionAvailable !== true) return null;
    const a = snapshot.advice || {};
    const rank = (snapshot.plays || []).filter(p => !flee || ['heal', 'veil', 'blink'].includes(p.kind) || p.value > snapshot.self.hp).map(p => {
      const row = p.row || {}; let v = p.value;
      if (p.hits?.length > 1) v *= a.areaBoost || 1; if (p.kind === 'save') v *= a.saveBoost || 1; if (a.ability && row.ability === a.ability) v *= 1.25;
      if (a.open && (row.usage || row.cost)) v *= 1.3; if (a.bias?.[p.targetId]) v *= 1.1;
      return {...p, value: v};
    }).sort((x, y) => y.value - x.value)[0];
    return rank && rank.value > (flee ? 0 : strikeValue(snapshot, target)) ? rank : null;
  }

  function decide(snapshot) {
    if (!snapshot?.self || !(snapshot.self.hp > 0)) return {goal: 'none', targetId: null, steps: [{do: 'hold'}], reason: 'Sin PG.'};
    const target = chooseTarget(snapshot), flee = wantsToFlee(snapshot);
    const play = choosePlay(snapshot, target, flee);
    if (play) {
      const steps = [...(play.approach ? [{do: 'approach', targetId: play.targetId, stopAtFt: play.approach}] : []), {do: 'use', playId: play.id, targetId: play.targetId}];
      return {goal: play.kind === 'heal' ? 'help' : flee ? 'survive' : 'attack', targetId: play.targetId, steps, play, reason: 'Usa ' + String(play.label || play.id).toLowerCase() + ': le conviene más que golpear.'};
    }
    // Si a mano pega bastante más fuerte y alcanza a llegar, carga en vez de tirar desde lejos.
    if (target && !flee && snapshot.self.actionAvailable === true) {
      const s = bestStrike(snapshot.self.strikes, target.distanceFt), gap = s.melee ? target.distanceFt - s.melee.reach : Infinity;
      if (s.now?.ranged && s.melee && (s.melee.average || 0) > (s.now.average || 0) + 1.5 && gap > 0 && gap <= (snapshot.self.speedLeftFt || 0))
        return {goal: 'attack', targetId: target.id, steps: [{do: 'approach', targetId: target.id, stopAtFt: s.melee.reach}, {do: 'strike', targetId: target.id, strike: true, preferRanged: false}], reason: explain('attack', target, [{do: 'approach'}, {do: 'strike'}])};
    }
    const state = worldState(snapshot, target), actions = actionsFor(snapshot, target);
    const goals = flee ? [['survive', {safe: true}], ['attack', {targetHurt: true}]] : [['attack', {targetHurt: true}], ['position', {closer: true}], ['survive', {safe: true}]];
    for (const [goal, desired] of goals) {
      if (goal !== 'survive' && !target) continue;
      if (goal === 'survive' && !flee && !target) continue;
      const found = plan(state, desired, actions);
      if (!found || !found.steps.length) continue;
      const steps = found.steps.map(a => ({...a.step}));
      // Tras moverse para acercarse sin llegar, no queda nada más que hacer este turno.
      const strike = bestStrike(snapshot.self.strikes, target ? target.distanceFt : Infinity);
      for (const st of steps) if (st.do === 'strike') st.preferRanged = !strike.now?.ranged ? false : true;
      return {goal, targetId: target?.id || null, steps, reason: explain(goal, target, steps, flee)};
    }
    if (target && state.canMove) return {goal: 'position', targetId: target.id, steps: [{do: 'approach', targetId: target.id, stopAtFt: 5}], reason: explain('position', target, [])};
    return {goal: 'none', targetId: target?.id || null, steps: [{do: 'hold'}], reason: target ? 'No puede hacer nada útil este turno.' : 'No ve enemigos.'};
  }

  function explain(goal, target, steps, flee = true) {
    const verbs = {approach: 'se acerca', retreat: 'retrocede', strike: 'ataca', dodge: 'esquiva', hold: 'espera'};
    const list = steps.map(s => verbs[s.do]).filter(Boolean).join(', ');
    const why = goal === 'survive' ? (flee ? 'Herida, busca salvarse' : 'No llega a su blanco, se protege') : goal === 'attack' ? 'Quiere herir a ' + (target?.id === 'player' ? 'tu personaje' : 'su blanco') : 'Se coloca para atacar';
    return why + (list ? ': ' + list + '.' : '.');
  }

  /* Punto de llegada en línea recta para quedar a stopAtFt del blanco (o alejarse). */
  function destination(from, to, {stopAtFt = 5, budgetFt = 30, away = false} = {}) {
    const dx = to.x - from.x, dz = to.z - from.z, len = Math.hypot(dx, dz), ft = .3048;
    if (len < EPS) return null;
    const ux = dx / len, uz = dz / len, budget = Math.max(0, budgetFt) * ft;
    const travel = away ? budget : Math.max(0, Math.min(budget, len - stopAtFt * ft));
    if (travel < EPS) return null;
    const sign = away ? -1 : 1;
    return {floor: from.floor, x: from.x + sign * ux * travel, z: from.z + sign * uz * travel};
  }

  return Object.freeze({plan, chooseTarget, wantsToFlee, worldState, actionsFor, decide, destination, bestStrike, strikeValue, choosePlay});
});
