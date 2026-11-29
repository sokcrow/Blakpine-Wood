/* Banco visual del duelo: acciones de muestra, geometría de la arena y HUD. */
(() => {
  'use strict';
  const core = window.FHMoonDuel;
  const byId = id => document.getElementById(id);
  const names = ['Vos', 'Blanco'];
  const actions = Object.freeze({
    cut: {kind: 'attack', basePower: 4, coins: [2, 2]},
    heavy: {kind: 'attack', basePower: 7, coins: [3]},
    guard: {kind: 'guard', basePower: 4, coins: [3]},
    wait: {kind: 'wait'}
  });
  const initial = [
    {hp: 40, maxHp: 40, sp: 0, offenseLevel: 12, defenseLevel: 10},
    {hp: 36, maxHp: 36, sp: 0, offenseLevel: 9, defenseLevel: 11}
  ];
  const outcomes = {clash: 'Choque resuelto.', tie: 'Choque empatado. Sin daño.',
    unopposed: 'Ataque sin oposición.', 'no-attack': 'Sin ataques en alcance.'};
  let actors, round, target;
  const positions = {near: 2, far: 6};
  const reach = 3;
  const canReach = () => positions[target] <= reach;
  const pick = id => actions[byId(id).value];
  const line = ({hp, maxHp, sp, offenseLevel, defenseLevel}) =>
    `HP ${hp}/${maxHp} · SP ${sp} · OF ${offenseLevel} · DF ${defenseLevel}`;
  const sides = flips => flips.map(f => f.heads ? 'cara' : 'cruz').join(', ');
  function render() {
    byId('player-stats').textContent = line(actors[0]);
    byId('target-stats').textContent = line(actors[1]);
    for (const id of Object.keys(positions)) byId(id).setAttribute('aria-pressed', String(id === target));
    const action = pick('player-action');
    const other = pick('target-action');
    const power = core.preview(action);
    const ended = actors.some(a => a.hp === 0);
    const bothAttack = action.kind === 'attack' && other.kind === 'attack';
    byId('forecast').textContent = ended ? 'Duelo terminado. Reiniciá para volver a probar.' :
      [`${positions[target]} m · ${canReach() ? 'En alcance' : 'Fuera de alcance'}`,
       power ? `Poder base con monedas: ${power.min}–${power.max} · Cara ${core.headsChance(actors[0].sp)}%` : 'No se tiran monedas',
       bothAttack && canReach() ? 'Habrá choque' : null].filter(Boolean).join(' · ');
    byId('resolve').disabled = ended || (action.kind === 'attack' && !canReach());
  }
  function describe(e) {
    switch (e.kind) {
      case 'blocked': return `${names[e.actor]}: ataque fuera de alcance.`;
      case 'guard': return `${names[e.actor]}: guardia ${e.shield} (${sides(e.flips)}).`;
      case 'clash': return `Choque ${e.exchange}: ${e.powers.join(' a ')} (${e.rolls.map(r => sides(r.flips)).join(' / ')}). ${e.loser === null ? 'Empate.' : names[e.loser] + ' pierde la moneda ' + (e.lost + 1) + '.'}`;
      case 'win': return `${names[e.actor]} gana el choque (+${e.spGain} SP) y vuelve a tirar para atacar.`;
      case 'hit': return `${names[e.actor]}, moneda ${e.index + 1} (${e.heads ? 'cara' : 'cruz'}): poder ${e.power}, daño ${e.damage}${e.absorbed ? ', guardia absorbe ' + e.absorbed : ''}. ${names[e.target]} pierde ${e.hpLoss} HP.`;
      default: return '';
    }
  }
  function reset() {
    actors = initial.map(a => ({...a}));
    target = 'near';
    round = 1;
    byId('result').textContent = 'Elegí una técnica para empezar.';
    byId('log').replaceChildren();
    byId('log-box').hidden = true;
    byId('log-box').open = false;
    render();
  }
  for (const id of Object.keys(positions)) byId(id).addEventListener('click', () => {target = id; render();});
  for (const id of ['player-action', 'target-action']) byId(id).addEventListener('change', render);
  byId('reset').addEventListener('click', reset);
  byId('resolve').addEventListener('click', () => {
    const result = core.resolveRound({actors, actions: [pick('player-action'), pick('target-action')], canReach});
    actors = result.actors;
    byId('result').textContent = `Ronda ${round++}. ${outcomes[result.outcome]}`;
    byId('log').replaceChildren(...result.events.map(e => {
      const item = document.createElement('li');
      item.textContent = describe(e);
      return item;
    }));
    byId('log-box').hidden = !result.events.length;
    render();
  });
  reset();
})();
