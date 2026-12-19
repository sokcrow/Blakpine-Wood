/* Deriva Negra — bolsa de intrusos, ataques, resistencia y movimiento.
 * Funciones que operan sobre la instancia de partida `G` (ver game.js). */
(function (g) {
  'use strict';
  const DN = g.DN = g.DN || {};

  const TYPES = {
    larva: { name: 'Larva', small: true },
    adult: { name: 'Acechador', small: false },
    queen: { name: 'Matriarca', small: false }
  };
  const TOKEN_NAMES = { blank: 'Vacía', larva: 'Larva', adult: 'Acechador', queen: 'Matriarca' };

  // Cartas de ataque por tipo
  const ATTACKS = {
    larva: [
      { name: 'Escupitajo', contam: 1 },
      { name: 'Se aferra', contam: 1, slime: true },
      { name: 'Mordisquea', light: 1 }
    ],
    adult: [
      { name: 'Zarpazo', light: 1, contam: 1 },
      { name: 'Mordisco', serious: 1 },
      { name: 'Desgarro', light: 2 },
      { name: 'Embestida', light: 1, slime: true },
      { name: 'Aguijón', serious: 1, contam: 1 },
      { name: 'Rugido', contam: 1 }
    ],
    queen: [
      { name: 'Coletazo', serious: 1, contam: 1 },
      { name: 'Fauces', serious: 2 },
      { name: 'Garras', light: 2, contam: 1 },
      { name: 'Ovipositor', serious: 1, contam: 2 }
    ]
  };

  function makeBag(cfg, playerCount, rng) {
    const b = [];
    const pick = function (arr) { return arr[Math.floor(rng() * arr.length)]; };
    for (let i = 0; i < cfg.bag.blank; i++) b.push({ type: 'blank', surprise: 0 });
    for (let i = 0; i < cfg.bag.larva; i++) b.push({ type: 'larva', surprise: pick(cfg.surprise.larva) });
    const adults = cfg.bag.adult + cfg.bag.adultPerPlayer * playerCount;
    for (let i = 0; i < adults; i++) b.push({ type: 'adult', surprise: pick(cfg.surprise.adult) });
    for (let i = 0; i < cfg.bag.queen; i++) b.push({ type: 'queen', surprise: pick(cfg.surprise.queen) });
    return b;
  }

  function addToBag(G, type) {
    const cfg = G.cfg;
    const list = cfg.surprise[type] || [0];
    G.s.bag.push({ type: type, surprise: list[Math.floor(G.rand() * list.length)] });
  }

  function drawToken(G) {
    const s = G.s;
    if (s.bag.length === 0) { addToBag(G, 'adult'); addToBag(G, 'adult'); G.log('La bolsa de intrusos estaba vacía: se añaden dos acechadores.'); }
    const i = Math.floor(G.rand() * s.bag.length);
    return s.bag.splice(i, 1)[0];
  }

  function spawn(G, type, slot, surprise) {
    const it = { id: G.newId('i'), type: type, room: slot, wounds: 0, surprise: surprise || 0 };
    G.s.intruders.push(it);
    G.fx('spawn', { monster: type, room: slot });
    return it;
  }

  function intrudersIn(G, slot) { return G.s.intruders.filter(function (i) { return i.room === slot; }); }

  // Ataque de un intruso contra un jugador
  function attack(G, it, p, reason) {
    const deck = ATTACKS[it.type];
    const card = deck[Math.floor(G.rand() * deck.length)];
    G.log((reason ? reason + ' ' : '') + TYPES[it.type].name + ' ataca a ' + G.pname(p) + ': ' + card.name + '.', { kind: 'danger' });
    G.fx('attack', { room: p.room, player: p.id, name: card.name });
    if (card.slime && !p.slime) { p.slime = true; G.log(G.pname(p) + ' queda cubierto de baba.'); }
    for (let c = 0; c < (card.contam || 0); c++) G.giveContamination(p);
    for (let l = 0; l < (card.light || 0); l++) { if (p.status !== 'active') break; G.woundLight(p, TYPES[it.type].name); }
    for (let sr = 0; sr < (card.serious || 0); sr++) { if (p.status !== 'active') break; G.woundSerious(p, TYPES[it.type].name); }
  }

  // Daño a un intruso. Devuelve 'killed', 'fled' o 'alive'
  function damage(G, it, amount, byPlayer) {
    const cfg = G.cfg;
    if (it.type === 'larva') { kill(G, it, byPlayer); return 'killed'; }
    it.wounds += amount;
    if (!G.s.resistDeck.length) G.s.resistDeck = DN.Cards.shuffle(cfg.resistance.slice(), G.rand);
    const card = G.s.resistDeck.pop();
    if (card === 'retirada') {
      const exits = DN.Board.corridorsOf(it.room).filter(function (c) { return G.s.doors[c.id] !== 'closed'; });
      if (exits.length) {
        const c = exits[Math.floor(G.rand() * exits.length)];
        const to = DN.Board.other(c, it.room);
        G.log(TYPES[it.type].name + ' herido (' + it.wounds + ') se retira hacia ' + G.roomName(to) + '.');
        it.room = to;
        G.fx('resist', { room: it.room, text: 'Retirada' });
        return 'fled';
      }
      G.log(TYPES[it.type].name + ' intenta huir, pero no tiene salida.');
      return 'alive';
    }
    const need = card + (it.type === 'queen' ? cfg.queenResistBonus : 0);
    G.fx('resist', { room: it.room, text: 'Resistencia ' + need });
    if (it.wounds >= need) { kill(G, it, byPlayer); return 'killed'; }
    G.log(TYPES[it.type].name + ' resiste (' + it.wounds + ' heridas, resistencia ' + need + ').');
    return 'alive';
  }

  function kill(G, it, byPlayer) {
    G.s.intruders = G.s.intruders.filter(function (x) { return x.id !== it.id; });
    G.log('¡' + TYPES[it.type].name + ' abatido!', { kind: 'good' });
    G.fx('kill', { room: it.room, monster: it.type });
    if (byPlayer) {
      byPlayer.kills = byPlayer.kills || { larva: 0, adult: 0, queen: 0 };
      byPlayer.kills[it.type]++;
    }
    if (it.type === 'queen') G.s.ship.queenKilled = true;
  }

  // Intenta mover un intruso por un pasillo. Puertas cerradas se destruyen.
  function moveThrough(G, it, corridor) {
    const st = G.s.doors[corridor.id];
    if (st === 'closed') {
      G.s.doors[corridor.id] = 'broken';
      G.log(TYPES[it.type].name + ' destroza la puerta del pasillo ' + corridor.num + ' en ' + G.roomName(it.room) + '.', { kind: 'danger' });
      G.fx('door', { corridor: corridor.id });
      return false;
    }
    it.room = DN.Board.other(corridor, it.room);
    return true;
  }

  DN.Intruders = {
    TYPES: TYPES, TOKEN_NAMES: TOKEN_NAMES, ATTACKS: ATTACKS,
    makeBag: makeBag, addToBag: addToBag, drawToken: drawToken, spawn: spawn, intrudersIn: intrudersIn,
    attack: attack, damage: damage, kill: kill, moveThrough: moveThrough
  };
})(typeof window !== 'undefined' ? window : globalThis);
