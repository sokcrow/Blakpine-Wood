// Simulación headless: partidas completas con acciones legales aleatorias.
const path = require('path');
const root = path.join(__dirname, '..', 'js');
['config','board','cards','players','intruders','combat','events','missions','game'].forEach(f => require(path.join(root, f + '.js')));
const DN = globalThis.DN;
const assert = require('assert');

let seedR = 12345;
function rnd() { seedR = (seedR * 1103515245 + 12345) & 0x7fffffff; return seedR / 0x7fffffff; }

const stats = { games: 0, rounds: 0, winners: 0, survivors: 0, causes: {}, actions: 0, ends: {} };
const chars = DN.Players.CHARACTER_ORDER;
const N = Number(process.env.GAMES || 400);
for (let gI = 0; gI < N; gI++) {
  const n = 1 + (gI % 5);
  const G = DN.Game.create({ seed: gI * 7919 + 1, players: chars.slice(0, n).map(c => ({ char: c })) });
  let guard = 0;
  while (!G.s.ended && guard++ < 5000) {
    // todos los pendientes de misión eligen
    if (G.s.missionPending) {
      const p = G.s.players.find(q => !q.mission && q.status !== 'dead');
      assert(p, 'misión pendiente sin jugador');
      const r = G.act(p.id, { type: 'chooseMission', idx: rnd() < 0.5 ? 0 : 1 });
      assert(r.ok, r.error);
      continue;
    }
    const tp = G.turnPlayer();
    assert(tp && tp.status === 'active' && !G.s.passed[tp.id], 'turno inválido');
    const legal = G.legalFor(tp);
    assert(legal.length, 'sin acciones legales');
    // sesgo: menos pasar para alargar
    let opts = legal.filter(a => a.type !== 'pass');
    if (!opts.length || rnd() < 0.08) opts = legal;
    const a = opts[Math.floor(rnd() * opts.length)];
    const before = JSON.stringify(G.s).length;
    const r = G.act(tp.id, a);
    assert(r.ok, 'acción rechazada: ' + r.error + ' ' + JSON.stringify(a));
    stats.actions++;
    // la vista debe ser serializable y no filtrar la mano ajena
    if (stats.actions % 50 === 0) {
      G.s.players.forEach(p => {
        const v = G.viewFor(p.id);
        const txt = JSON.stringify(v);
        assert(!('hand' in v.players[0]), 'mano pública');
        assert(txt.indexOf('"engines":[') === -1 || v.reveal, 'motores filtrados');
        void before;
      });
      // restaurar desde JSON
      const G2 = DN.Game.restore(JSON.parse(JSON.stringify(G.s)));
      assert.strictEqual(JSON.stringify(G2.s), JSON.stringify(G.s));
    }
  }
  assert(G.s.ended, 'partida sin terminar (seed ' + gI + ')');
  stats.games++; stats.rounds += G.s.round;
  G.s.results.forEach(r => { if (r.win) stats.winners++; if (r.survived) stats.survivors++; else stats.causes[r.cause] = (stats.causes[r.cause] || 0) + 1; });
  const why = G.s.ship.destroyed ? (G.s.ship.destroyCause || 'destruida') : 'salto';
  stats.ends[why] = (stats.ends[why] || 0) + 1;
}
console.log('Partidas:', stats.games, 'rondas medias:', (stats.rounds / stats.games).toFixed(1), 'acciones:', stats.actions);
console.log('Ganadores:', stats.winners, 'supervivientes:', stats.survivors);
console.log('Finales:', stats.ends);
console.log('Causas de muerte:', stats.causes);
console.log('OK');
