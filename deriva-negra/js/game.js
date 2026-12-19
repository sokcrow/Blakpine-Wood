/* Deriva Negra — motor de reglas.
 * Todo el estado es JSON serializable (s). El Host es el único que ejecuta
 * este motor; los demás reciben vistas filtradas con viewFor(id). */
(function (g) {
  'use strict';
  const DN = g.DN = g.DN || {};
  const B = DN.Board, C = DN.Cards, P = DN.Players, I = DN.Intruders, M = DN.Missions;

  const COORDS = ['tierra', 'estacion', 'vacio'];
  const COORD_NAMES = { tierra: 'Tierra', estacion: 'Estación Kepler-9', vacio: 'Vacío profundo' };
  const TOKENS = ['objetos', 'objetos', 'fuego', 'averia', 'baba', 'vacia', 'vacia', 'vacia', 'objetos'];
  const TOKEN_TEXT = { objetos: 'suministros dispersos', fuego: '¡un incendio!', averia: 'una avería', baba: 'baba extraterrestre', vacia: 'nada a simple vista' };

  function mulberry(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) >>> 0;
      let t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return { v: ((t ^ (t >>> 14)) >>> 0) / 4294967296, seed: seed };
    };
  }

  function Game(state) {
    this.s = state;
    this.cfg = state.cfg;
    this.COORDS = COORDS;
    const self = this;
    this.rand = function () { const r = mulberry(self.s.rng)(); self.s.rng = r.seed; return r.v; };
  }

  // ---------- Creación ----------
  // setup: { players: [{name, char}], seed?, config? }
  Game.create = function (setup) {
    const cfg = DN.buildConfig(setup.config || {});
    const seed = (setup.seed !== undefined ? setup.seed : Math.floor(Math.random() * 4294967295)) >>> 0;
    const s = {
      v: 1, cfg: cfg, rng: seed, seed: seed, idc: 0,
      ended: false, round: 0, clock: cfg.clockRounds, firstPlayer: 0, turn: 0,
      actionsLeft: cfg.actionsPerTurn, actionsTaken: 0, passed: {},
      players: [], rooms: {}, doors: {}, noise: {}, intruders: [], bag: [],
      resistDeck: [], contamDeck: [], itemDeck: [], eventDeck: [], lastEvent: null,
      ship: {}, firstEncounter: false, missionPending: false,
      log: [], logN: 0, fx: [], fxN: 0, results: null
    };
    const G = new Game(s);
    const players = setup.players.slice(0, cfg.maxPlayers);
    if (players.length < cfg.minPlayers) throw new Error('Se necesita al menos un jugador');

    players.forEach(function (pl, i) {
      const ch = P.CHARACTERS[pl.char];
      if (!ch) throw new Error('Personaje desconocido: ' + pl.char);
      const deck = C.shuffle(C.makeDeck(ch, cfg, G.newId.bind(G)), G.rand);
      s.players.push({
        id: 'p' + (i + 1), name: (pl.name || ch.name).slice(0, 24), char: pl.char,
        room: 'hib', status: 'active', deck: deck, hand: [], discard: [],
        ammo: Math.min(cfg.ammoStart, ch.ammoMax), ammoMax: ch.ammoMax, items: [],
        light: 0, serious: [], slime: false, larva: false,
        missionOptions: [], mission: null, knowledge: { engines: {}, coords: null },
        kills: { larva: 0, adult: 0, queen: 0 }, labAnalysis: false,
        escaped: false, hibernated: false, survived: false, deathCause: null
      });
    });

    // Salas
    const randomTypes = C.shuffle(B.RANDOM_TYPES.slice(), G.rand);
    const tokens = C.shuffle(TOKENS.slice(), G.rand);
    let ri = 0;
    B.slotIds.forEach(function (slot) {
      const fixed = B.SLOTS[slot].fixed;
      const r = { type: fixed || randomTypes[ri], explored: !!fixed, token: fixed ? null : tokens[ri], fire: false, malf: false, items: 0, corpse: false, corpseSearched: false };
      if (!fixed) { r.items = G.rand() < 0.5 ? 1 : 0; ri++; }
      if (slot === 'hib') r.corpse = true;
      s.rooms[slot] = r;
    });
    B.CORRIDORS.forEach(function (c) { s.doors[c.id] = 'open'; });

    s.ship = {
      engines: [0, 1, 2].map(function () { return G.rand() < 0.5; }),
      coords: COORDS[Math.floor(G.rand() * COORDS.length)],
      signalSent: false, eggs: cfg.nestEggs, queenKilled: false,
      destroyed: false, destroyCause: null, selfDestruct: null, podsUnlocked: false,
      pods: { evA: cfg.podCount >= 1 ? cfg.podCapacity : 0, evB: cfg.podCount >= 2 ? cfg.podCapacity : 0 }
    };
    // Garantiza al menos un motor averiado para que haya trabajo
    if (s.ship.engines.every(Boolean)) s.ship.engines[Math.floor(G.rand() * 3)] = false;

    s.bag = I.makeBag(cfg, players.length, G.rand);
    s.resistDeck = C.shuffle(cfg.resistance.slice(), G.rand);
    s.contamDeck = C.makeContaminationDeck(cfg, G.rand);
    s.itemDeck = C.makeItemDeck(G.rand);
    s.eventDeck = DN.Events.makeEventDeck(G);
    M.deal(G);

    G.log('Despiertas en Hibernación. Las luces de emergencia parpadean. Junto a las cápsulas hay un cadáver.', { kind: 'story' });
    G.startRound();
    return G;
  };

  Game.restore = function (state) { return new Game(state); };

  const proto = Game.prototype;

  // ---------- Utilidades ----------
  proto.newId = function (prefix) { this.s.idc++; return prefix + this.s.idc.toString(36); };
  proto.log = function (text, opts) {
    const o = opts || {};
    this.s.logN++;
    this.s.log.push({ n: this.s.logN, text: text, to: o.to || null, kind: o.kind || null, round: this.s.round });
    if (this.s.log.length > 250) this.s.log.splice(0, this.s.log.length - 250);
  };
  proto.fx = function (type, data, to) {
    this.s.fxN++;
    const e = Object.assign({ n: this.s.fxN, type: type, to: to || null }, data || {});
    this.s.fx.push(e);
    if (this.s.fx.length > 40) this.s.fx.splice(0, this.s.fx.length - 40);
  };
  proto.player = function (id) { return this.s.players.find(function (p) { return p.id === id; }) || null; };
  proto.pname = function (p) { return p.name; };
  proto.roomName = function (slot) {
    const r = this.s.rooms[slot];
    return r.explored ? B.ROOM_TYPES[r.type].name : 'una sala desconocida';
  };
  proto.activePlayers = function () { return this.s.players.filter(function (p) { return p.status === 'active'; }); };
  proto.turnPlayer = function () { return this.s.players[this.s.turn] || null; };
  proto.allCards = function (p) { return p.hand.concat(p.deck, p.discard); };
  proto.slotOfType = function (type) { const s = this.s; return Object.keys(s.rooms).find(function (k) { return s.rooms[k].type === type; }); };
  proto.workingEngines = function () { return this.s.ship.engines.filter(Boolean).length; };
  proto.shipReachesEarth = function () {
    return !this.s.ship.destroyed && this.workingEngines() >= this.cfg.enginesRequired && this.s.ship.coords === 'tierra';
  };
  proto.hibZone = function () { return this.s.clock <= this.cfg.hibernationLastRounds; };
  proto.countFire = function () { const s = this.s; return Object.keys(s.rooms).filter(function (k) { return s.rooms[k].fire; }).length; };
  proto.countMalf = function () { const s = this.s; return Object.keys(s.rooms).filter(function (k) { return s.rooms[k].malf; }).length; };

  // ---------- Cartas ----------
  proto.drawCard = function (p) {
    if (!p.deck.length) {
      if (!p.discard.length) return false;
      p.deck = C.shuffle(p.discard, this.rand); p.discard = [];
      this.log(G_name(p) + ' baraja su descarte para formar un nuevo mazo.', { to: p.id });
    }
    p.hand.push(p.deck.pop());
    return true;
  };
  function G_name(p) { return p.name; }
  proto.drawUp = function (p) {
    const n = P.handSize(p, this.cfg);
    let guard = 30;
    while (p.hand.length < n && guard-- > 0) { if (!this.drawCard(p)) break; }
  };
  proto.payable = function (p, exclude) {
    return p.hand.filter(function (c) { return c.kind !== 'contam' && c.id !== exclude; });
  };
  // Paga n cartas: primero las elegidas, después básicas, después especiales
  proto.pay = function (p, n, exclude, chosen) {
    const pool = this.payable(p, exclude);
    if (pool.length < n) return false;
    const pick = [];
    (chosen || []).forEach(function (id) {
      if (pick.length >= n) return;
      const c = pool.find(function (x) { return x.id === id; });
      if (c && pick.indexOf(c) === -1) pick.push(c);
    });
    pool.filter(function (c) { return c.kind === 'basic'; }).concat(pool.filter(function (c) { return c.kind === 'special'; })).forEach(function (c) {
      if (pick.length < n && pick.indexOf(c) === -1) pick.push(c);
    });
    const ids = pick.map(function (c) { return c.id; });
    p.hand = p.hand.filter(function (c) { return ids.indexOf(c.id) === -1; });
    p.discard = p.discard.concat(pick);
    return true;
  };
  proto.discardCard = function (p, id) {
    const i = p.hand.findIndex(function (c) { return c.id === id; });
    if (i >= 0) p.discard.push(p.hand.splice(i, 1)[0]);
  };

  // ---------- Contaminación e infección ----------
  proto.giveContamination = function (p) {
    if (!this.s.contamDeck.length) this.s.contamDeck = C.makeContaminationDeck(this.cfg, this.rand);
    const c = this.s.contamDeck.pop();
    p.discard.push({ id: this.newId('x'), kind: 'contam', infected: c.infected, name: 'Contaminación' });
    this.log(p.name + ' recibe una carta de contaminación.', { kind: 'warn' });
  };
  proto.removeContam = function (p, where) {
    const self = this; let clean = 0, infected = 0;
    where.forEach(function (pile) {
      p[pile] = p[pile].filter(function (c) {
        if (c.kind !== 'contam') return true;
        if (c.infected) infected++; else clean++;
        return false;
      });
    });
    return { clean: clean, infected: infected, self: self };
  };
  // Escanea (y retira) las cartas de contaminación de los montones indicados
  proto.scan = function (p, piles, label) {
    const r = this.removeContam(p, piles);
    this.log(label + ': ' + (r.clean + r.infected) + ' cartas de contaminación analizadas, ' + r.clean + ' limpias' + (r.infected ? ', ' + r.infected + ' INFECTADAS.' : '.'), { to: p.id, kind: r.infected ? 'danger' : 'good' });
    this.log(p.name + ' analiza su contaminación.');
    for (let i = 0; i < r.infected; i++) { if (p.status === 'dead') break; this.infect(p); }
    return r;
  };
  proto.infect = function (p) {
    if (p.larva) {
      this.die(p, 'Una larva brotó de su pecho');
      I.spawn(this, 'adult', p.room, 3);
      this.log('¡Un acechador surge del cuerpo de ' + p.name + '!', { kind: 'danger' });
    } else {
      p.larva = true;
      this.log('El escáner detecta una larva creciendo dentro de ti. Busca la sala de Cirugía.', { to: p.id, kind: 'danger' });
    }
  };

  // ---------- Heridas y muerte ----------
  proto.woundLight = function (p, src) {
    if (p.status === 'dead') return;
    if (p.serious.length >= 3) { this.die(p, 'Sucumbió a sus heridas (' + src + ')'); return; }
    p.light++;
    this.fx('wound', { player: p.id, room: p.room });
    if (p.light >= 3) {
      p.light -= 3;
      this.log('Tres heridas leves de ' + p.name + ' se convierten en una grave.');
      this.addSerious(p, src);
    } else this.log(p.name + ' sufre una herida leve.', { kind: 'warn' });
  };
  proto.woundSerious = function (p, src) {
    if (p.status === 'dead') return;
    if (p.serious.length >= 3) { this.die(p, 'Sucumbió a sus heridas (' + src + ')'); return; }
    this.fx('wound', { player: p.id, room: p.room });
    this.addSerious(p, src);
  };
  proto.addSerious = function (p, src) {
    if (p.serious.length >= 3) { this.die(p, 'Sucumbió a sus heridas (' + src + ')'); return; }
    const part = P.BODY_PARTS[Math.floor(this.rand() * P.BODY_PARTS.length)];
    p.serious.push(part);
    this.log(p.name + ' sufre una herida GRAVE (' + P.PART_NAMES[part] + ')' + (this.cfg.woundPenalties ? ': ' + P.PART_EFFECTS[part] + '.' : '.'), { kind: 'danger' });
  };
  proto.die = function (p, cause) {
    if (p.status === 'dead') return;
    p.status = 'dead'; p.deathCause = cause;
    this.log('☠ ' + p.name + ' ha muerto. ' + cause + '.', { kind: 'death' });
    this.fx('death', { player: p.id, room: p.room });
    if (this.s.missionPending && !p.mission) p.mission = p.missionOptions[0];
    if (!this.s.ship.podsUnlocked) {
      this.s.ship.podsUnlocked = true;
      this.log('Protocolo de emergencia: las cápsulas de escape se desbloquean.', { kind: 'story' });
    }
  };

  // ---------- Fuego, averías y explosión ----------
  proto.addFire = function (slot) {
    if (!slot || this.s.ended) return;
    const r = this.s.rooms[slot];
    if (r.fire) return;
    if (this.countFire() >= this.cfg.maxFire) { this.explode('Se necesitaba un noveno marcador de fuego: la nave estalla en llamas'); return; }
    r.fire = true;
    this.log('🔥 Se declara un incendio en ' + this.roomName(slot) + '.', { kind: 'warn' });
    this.fx('fire', { room: slot });
  };
  proto.addMalfunction = function (slot) {
    if (!slot || this.s.ended) return;
    const r = this.s.rooms[slot];
    if (r.malf) return;
    if (this.countMalf() >= this.cfg.maxMalfunction) { this.explode('Se necesitaba un noveno marcador de avería: la nave se desintegra'); return; }
    r.malf = true;
    this.log('⚡ Avería en ' + this.roomName(slot) + '.', { kind: 'warn' });
    this.fx('malf', { room: slot });
  };
  proto.explode = function (cause) {
    const s = this.s;
    if (s.ended) return;
    s.ship.destroyed = true; s.ship.destroyCause = cause;
    this.log('💥 ' + cause + '.', { kind: 'death' });
    this.fx('explosion', {});
    const self = this;
    s.players.forEach(function (p) {
      if (p.status === 'active' || p.status === 'hibernating') self.die(p, 'Murió en la explosión de la nave');
    });
    this.finalResolution();
  };

  // ---------- Exploración, ruido y encuentros ----------
  proto.explore = function (p, slot) {
    const r = this.s.rooms[slot];
    if (r.explored) return;
    r.explored = true;
    this.log(p.name + ' descubre ' + B.ROOM_TYPES[r.type].name + ': ' + TOKEN_TEXT[r.token] + '.');
    this.fx('explore', { room: slot });
    switch (r.token) {
      case 'objetos': r.items += 2; break;
      case 'fuego': this.addFire(slot); break;
      case 'averia': this.addMalfunction(slot); break;
      case 'baba': if (!p.slime) { p.slime = true; this.log(p.name + ' queda cubierto de baba.'); } break;
      default: break;
    }
  };

  proto.noiseRoll = function (p) {
    if (this.s.ended || p.status !== 'active') return;
    const face = DN.Combat.roll(this, this.cfg.noiseDie, 'ruido');
    const room = p.room;
    if (face === 'silencio') { this.log('Ruido de ' + p.name + ': silencio.'); return; }
    if (face === 'peligro') {
      this.log('Ruido de ' + p.name + ': ¡PELIGRO!', { kind: 'danger' });
      const self = this; let moved = 0;
      B.corridorsOf(room).forEach(function (c) {
        const from = B.other(c, room);
        I.intrudersIn(self, from).forEach(function (it) { if (I.moveThrough(self, it, c)) { moved++; self.fx('imove', { id: it.id }); } });
      });
      if (moved) this.log(moved + ' intruso(s) acuden a ' + this.roomName(room) + '.', { kind: 'danger' });
      else {
        B.corridorsOf(room).forEach(function (c) { self.s.noise[c.id] = true; });
        this.log('Se oyen ruidos en todos los pasillos de ' + this.roomName(room) + '.');
      }
      return;
    }
    const num = Number(face);
    const c = B.corridorByNum(room, num);
    if (!c) { this.log('Ruido de ' + p.name + ': ' + num + ' (sin pasillo: el ruido se pierde en los conductos).'); return; }
    if (this.s.noise[c.id]) {
      this.log('Ruido de ' + p.name + ': pasillo ' + num + ', que ya tenía ruido... ¡algo sale de la oscuridad!', { kind: 'danger' });
      this.encounter(p);
    } else {
      this.s.noise[c.id] = true;
      this.log('Ruido de ' + p.name + ': se oye algo en el pasillo ' + num + '.');
      this.fx('noise', { corridor: c.id });
    }
  };

  proto.encounter = function (p) {
    const self = this, s = this.s;
    B.corridorsOf(p.room).forEach(function (c) { delete s.noise[c.id]; });
    const tok = I.drawToken(this);
    this.fx('bag', { token: tok.type, room: p.room });
    if (!s.firstEncounter) {
      s.firstEncounter = true;
      s.missionPending = true;
      this.log('Primer encuentro: cada tripulante debe elegir en secreto su misión definitiva.', { kind: 'story' });
      s.players.forEach(function (q) { if (q.status === 'dead' && !q.mission) q.mission = q.missionOptions[0]; });
    }
    if (tok.type === 'blank') {
      s.bag.push(tok);
      this.log('Encuentro: ... nada. Solo era la ventilación.');
      return;
    }
    const it = I.spawn(this, tok.type, p.room, tok.surprise);
    this.log('¡' + I.TYPES[tok.type].name + ' aparece en ' + this.roomName(p.room) + '! (sorpresa ' + tok.surprise + ')', { kind: 'danger' });
    if (P.surpriseHand(p, this.cfg) < tok.surprise) I.attack(this, it, p, 'Ataque sorpresa:');
    else this.log(p.name + ' reacciona a tiempo.');
    void self;
  };

  // ---------- Turnos ----------
  proto.startRound = function () {
    const s = this.s, self = this;
    s.round++;
    s.passed = {};
    this.log('— Ronda ' + s.round + ' · Reloj ' + s.clock + (this.hibZone() ? ' (zona azul)' : '') + ' —', { kind: 'round' });
    this.activePlayers().forEach(function (p) { self.drawUp(p); });
    s.turn = (s.firstPlayer - 1 + s.players.length) % s.players.length;
    this.nextTurn(true);
  };

  proto.canAct = function (p) {
    return this.legalFor(p, true).some(function (a) { return a.type !== 'pass' && a.type !== 'endTurn'; });
  };

  // Avanza al siguiente jugador que no haya pasado
  proto.nextTurn = function (fromStart) {
    const s = this.s;
    if (s.ended) return;
    if (!this.activePlayers().length) { this.earlyEnd(); return; }
    const n = s.players.length;
    for (let k = 1; k <= n; k++) {
      const idx = (s.turn + k) % n;
      const p = s.players[idx];
      if (p.status !== 'active' || s.passed[p.id]) continue;
      s.turn = idx;
      s.actionsLeft = this.cfg.actionsPerTurn;
      s.actionsTaken = 0;
      if (!this.canAct(p)) {
        s.passed[p.id] = true;
        this.log(p.name + ' no puede hacer nada más y pasa.');
        continue;
      }
      this.fx('turn', { player: p.id });
      return;
    }
    void fromStart;
    this.shipPhase();
  };

  proto.afterAction = function (p) {
    const s = this.s;
    if (s.ended) return;
    s.actionsTaken++;
    s.actionsLeft--;
    if (p.status !== 'active') { s.passed[p.id] = true; this.nextTurn(); return; }
    if (s.passed[p.id]) { this.nextTurn(); return; }
    if (s.actionsLeft <= 0 || !this.canAct(p)) this.nextTurn();
  };

  // ---------- Fase de la nave ----------
  proto.shipPhase = function () {
    const s = this.s, self = this, cfg = this.cfg;
    if (s.ended) return;
    this.log('— Fase de la nave —', { kind: 'round' });
    // 1. Reloj
    s.clock--;
    this.fx('clock', { clock: s.clock });
    if (s.clock === cfg.hibernationLastRounds) this.log('El reloj entra en la zona azul: las cápsulas de hibernación están disponibles.', { kind: 'story' });
    // 2. Autodestrucción
    if (s.ship.selfDestruct !== null) {
      s.ship.selfDestruct--;
      this.log('Autodestrucción: ' + s.ship.selfDestruct + ' rondas.', { kind: 'danger' });
      if (s.ship.selfDestruct <= 0) { this.explode('La secuencia de autodestrucción llega a cero'); return; }
    }
    // 3. Ataques de intrusos
    s.intruders.slice().forEach(function (it) {
      if (s.ended || !s.intruders.find(function (x) { return x.id === it.id; })) return;
      const targets = self.activePlayers().filter(function (p) { return p.room === it.room; });
      if (!targets.length) return;
      targets.sort(function (a, b) { return a.hand.length - b.hand.length; });
      I.attack(self, it, targets[0]);
    });
    if (s.ended) return;
    // 4. Fuego
    Object.keys(s.rooms).forEach(function (k) {
      if (!s.rooms[k].fire || s.ended) return;
      self.activePlayers().filter(function (p) { return p.room === k; }).forEach(function (p) {
        self.log('El fuego quema a ' + p.name + '.', { kind: 'warn' });
        self.woundLight(p, 'Fuego');
      });
      I.intrudersIn(self, k).forEach(function (it) { self.log('El fuego abrasa a ' + I.TYPES[it.type].name + '.'); I.damage(self, it, 1, null); });
    });
    if (s.ended) return;
    // 5. Evento
    if (!s.eventDeck.length) s.eventDeck = DN.Events.makeEventDeck(this);
    const ev = s.eventDeck.pop();
    const def = DN.Events.get(ev.id);
    s.lastEvent = { id: ev.id, num: ev.num, name: def.name, text: def.text, round: s.round };
    this.log('Evento: «' + def.name + '» · pasillo ' + ev.num + '.', { kind: 'event' });
    this.fx('event', { id: ev.id, num: ev.num });
    // 6. Movimiento de intrusos sin presa
    let moved = 0;
    s.intruders.forEach(function (it) {
      const busy = self.activePlayers().some(function (p) { return p.room === it.room; });
      if (busy) return;
      const c = B.corridorByNum(it.room, ev.num);
      if (c && I.moveThrough(self, it, c)) moved++;
    });
    if (moved) this.log(moved + ' intruso(s) se desplazan por los pasillos ' + ev.num + '.');
    // 7. Efecto del evento
    def.run(this);
    if (s.ended) return;
    // 8. Bolsa de intrusos
    this.development();
    if (s.ended) return;
    // 9. Fin
    if (s.clock <= 0) { this.log('El reloj llega a cero: la nave inicia el salto hiperespacial.', { kind: 'story' }); this.finalResolution(); return; }
    if (!this.activePlayers().length) { this.earlyEnd(); return; }
    // 10. Nueva ronda
    s.firstPlayer = (s.firstPlayer + 1) % s.players.length;
    this.startRound();
  };

  proto.development = function () {
    const s = this.s, self = this, r = this.cfg.bagResults;
    const tok = I.drawToken(this);
    const name = I.TOKEN_NAMES[tok.type];
    this.fx('bag', { token: tok.type });
    const res = r[tok.type === 'blank' ? 'blank' : tok.type];
    if (res === 'addAdult') {
      s.bag.push(tok); I.addToBag(this, 'adult');
      this.log('Bolsa de intrusos: ' + name + '. Se añade un acechador.');
    } else if (res === 'evolve') {
      I.addToBag(this, 'adult');
      this.log('Bolsa de intrusos: una larva madura y se convierte en acechador.');
    } else if (res === 'noiseAll') {
      s.bag.push(tok);
      this.log('Bolsa de intrusos: ' + name + '. Todos los tripulantes tiran ruido.', { kind: 'warn' });
      this.activePlayers().forEach(function (p) { if (!s.ended && p.status === 'active') self.noiseRoll(p); });
    } else if (res === 'nestSpawn') {
      const nest = this.slotOfType('nido');
      const busy = this.activePlayers().some(function (p) { return p.room === nest; });
      if (s.rooms[nest].explored && !busy) {
        I.spawn(this, 'queen', nest, tok.surprise);
        this.log('Bolsa de intrusos: la Matriarca emerge en el Nido.', { kind: 'danger' });
      } else {
        s.bag.push(tok);
        this.log('Bolsa de intrusos: algo enorme se mueve. Todos tiran ruido.', { kind: 'warn' });
        this.activePlayers().forEach(function (p) { if (!s.ended && p.status === 'active') self.noiseRoll(p); });
      }
    } else {
      s.bag.push(tok);
      this.log('Bolsa de intrusos: ' + name + '.');
    }
  };

  // Cacería: intrusos sin presa avanzan un paso hacia el jugador activo más cercano
  proto.huntStep = function () {
    const s = this.s, self = this;
    const targets = this.activePlayers().map(function (p) { return p.room; });
    if (!targets.length) return;
    let moved = 0;
    s.intruders.forEach(function (it) {
      if (targets.indexOf(it.room) !== -1) return;
      const r = B.bfs(it.room);
      let best = null;
      targets.forEach(function (t) { if (r.dist[t] !== undefined && (best === null || r.dist[t] < r.dist[best])) best = t; });
      if (!best) return;
      let step = best;
      while (r.prev[step] !== it.room) step = r.prev[step];
      const c = B.corridorBetween(it.room, step);
      if (I.moveThrough(self, it, c)) moved++;
    });
    this.log(moved ? moved + ' intruso(s) avanzan hacia la tripulación.' : 'Los intrusos olfatean, pero no avanzan.');
  };

  proto.earlyEnd = function () {
    if (this.s.ended) return;
    if (this.s.ship.selfDestruct !== null) { this.explode('Sin nadie que la detenga, la autodestrucción llega a cero'); return; }
    this.log('No queda ningún tripulante activo: la nave continúa sola hasta el salto.', { kind: 'story' });
    this.finalResolution();
  };

  // ---------- Final de partida ----------
  proto.finalResolution = function () {
    const s = this.s, self = this, cfg = this.cfg;
    if (s.ended) return;
    s.ended = true;
    s.missionPending = false;
    if (!s.ship.destroyed) {
      // 1. Salto
      s.players.forEach(function (p) { if (p.status === 'active') self.die(p, 'Murió fuera de las cápsulas durante el salto hiperespacial'); });
      // 2. Motores
      if (self.workingEngines() < cfg.enginesRequired) {
        s.ship.destroyed = true; s.ship.destroyCause = 'Los motores fallaron durante el salto';
        self.log('💥 Los motores no soportan el salto: la nave explota.', { kind: 'death' });
        s.players.forEach(function (p) { if (p.status === 'hibernating') self.die(p, 'La nave explotó durante el salto (motores averiados)'); });
      } else if (s.ship.coords !== 'tierra') {
        // 3. Coordenadas
        self.log('La nave sale del salto en ' + COORD_NAMES[s.ship.coords] + '. Nadie vendrá a despertar a los durmientes.', { kind: 'story' });
        s.players.forEach(function (p) { if (p.status === 'hibernating') self.die(p, 'La nave llegó a ' + COORD_NAMES[s.ship.coords] + ' y nunca despertó'); });
      } else {
        self.log('La nave llega a la órbita de la Tierra.', { kind: 'good' });
      }
    }
    // 4. Contaminación
    s.players.forEach(function (p) {
      if (p.status !== 'hibernating' && p.status !== 'escaped') return;
      if (p.larva && cfg.larvaDeathAtEnd) { self.die(p, 'La larva que llevaba dentro eclosionó'); return; }
      const all = self.allCards(p);
      if (all.some(function (c) { return c.kind === 'contam' && c.infected; })) {
        const d = C.shuffle(all.slice(), self.rand).slice(0, 4);
        if (d.some(function (c) { return c.kind === 'contam'; })) { self.die(p, 'La infección lo consumió antes del rescate'); return; }
        self.log(p.name + ' estaba infectado, pero su cuerpo resistió.', { kind: 'good' });
      }
      p.survived = true;
    });
    // 5. Misiones
    s.results = s.players.map(function (p) {
      if (!p.mission) p.mission = p.missionOptions[0];
      const def = M.MISSIONS[p.mission.key];
      const done = !!def.check(self, p, p.mission);
      return {
        id: p.id, name: p.name, char: p.char, survived: p.survived, how: p.escaped ? 'Cápsula de escape' : (p.hibernated ? 'Hibernación' : null),
        cause: p.deathCause, mission: M.describe(self, p.mission), done: done, win: p.survived && done
      };
    });
    s.results.reveal = true;
    const winners = s.results.filter(function (r) { return r.win; });
    this.log(winners.length ? 'Ganan: ' + winners.map(function (r) { return r.name; }).join(', ') + '.' : 'Nadie cumple su misión y sobrevive.', { kind: 'story' });
    this.fx('end', {});
  };

  // ---------- Acciones legales ----------
  proto.legalFor = function (p, ignorePending) {
    const s = this.s, cfg = this.cfg, self = this;
    if (!p || s.ended) return [];
    if (s.missionPending && !ignorePending) {
      if (!p.mission && p.status !== 'dead') return [{ type: 'chooseMission', idx: 0 }, { type: 'chooseMission', idx: 1 }];
      return [];
    }
    if (p.status !== 'active' || this.turnPlayer() !== p || s.passed[p.id]) return [];
    const out = [];
    const room = s.rooms[p.room];
    const here = I.intrudersIn(this, p.room);
    const pay = this.payable(p).length;
    const add = function (a, cost, exclude) {
      a.cost = cost;
      const avail = exclude ? self.payable(p, exclude).length : pay;
      if (avail >= cost) out.push(a);
    };

    // Movimiento
    B.corridorsOf(p.room).forEach(function (c) {
      if (s.doors[c.id] === 'closed') return;
      const to = B.other(c, p.room);
      add({ type: 'move', to: to, label: 'Moverse a ' + self.roomName(to) + ' (pasillo ' + c.num + ')' }, P.moveCost(p, cfg));
    });
    // Combate
    here.forEach(function (it) {
      const nm = I.TYPES[it.type].name + (it.wounds ? ' (' + it.wounds + ' heridas)' : '');
      if (p.ammo > 0) add({ type: 'shoot', target: it.id, group: 'shoot', label: 'Disparar', opt: nm }, P.shootCost(p, cfg));
      add({ type: 'melee', target: it.id, group: 'melee', label: 'Cuerpo a cuerpo', opt: nm }, cfg.costs.melee);
    });
    // Buscar
    if (!here.length && p.items.length < cfg.inventoryMax && ((room.explored && room.items > 0) || (room.corpse && !room.corpseSearched))) {
      add({ type: 'search', label: room.corpse && !room.corpseSearched ? 'Registrar el cadáver' : 'Buscar objetos (' + room.items + ')' }, cfg.costs.search);
    }
    // Puertas
    B.corridorsOf(p.room).forEach(function (c) {
      const st = s.doors[c.id];
      if (st === 'broken') return;
      add({ type: 'door', corridor: c.id, group: 'door', label: 'Puerta', opt: (st === 'open' ? 'Cerrar' : 'Abrir') + ' pasillo ' + c.num + ' → ' + self.roomName(B.other(c, p.room)) }, cfg.costs.door);
    });
    if (room.fire) add({ type: 'extinguish', label: 'Apagar el fuego' }, cfg.costs.extinguish);
    if (room.malf) add({ type: 'repair', label: 'Reparar la avería' }, cfg.costs.repair);
    // Sala
    if (room.explored && !room.malf && !here.length) {
      this.roomOps(p).forEach(function (o) { add(Object.assign({ type: 'room' }, o), o.cost); });
    }
    // Objetos
    const seen = {};
    p.items.forEach(function (key) {
      if (seen[key]) return; seen[key] = true;
      const nm = C.ITEMS[key].name;
      switch (key) {
        case 'botiquin': if (p.light > 0) add({ type: 'item', item: key, label: 'Usar ' + nm }, 0); break;
        case 'municion': if (p.ammo < p.ammoMax) add({ type: 'item', item: key, label: 'Usar ' + nm }, 0); break;
        case 'extintor': if (room.fire) add({ type: 'item', item: key, label: 'Usar ' + nm }, 0); break;
        case 'herramientas': if (room.malf) add({ type: 'item', item: key, label: 'Reparar con ' + nm }, 1); break;
        case 'escaner': if (p.hand.some(function (c) { return c.kind === 'contam'; })) add({ type: 'item', item: key, label: 'Usar ' + nm }, 0); break;
        case 'estimulante': add({ type: 'item', item: key, label: 'Usar ' + nm }, 0); break;
        case 'bengala': here.forEach(function (it) { add({ type: 'item', item: key, target: it.id, group: 'bengala', label: 'Usar ' + nm, opt: I.TYPES[it.type].name }, 0); }); break;
        default: break;
      }
    });
    // Cartas especiales
    p.hand.forEach(function (card) {
      if (card.kind !== 'special') return;
      const sp = C.SPECIALS[card.special];
      const base = { type: 'card', cardId: card.id, special: card.special, group: 'card-' + card.id, label: sp.name };
      const A = function (extra) { add(Object.assign({}, base, extra || {}), sp.extra, card.id); };
      switch (card.special) {
        case 'sigilo':
        case 'esquivar':
          if (card.special === 'esquivar' && !here.length) break;
          B.corridorsOf(p.room).forEach(function (c) {
            if (s.doors[c.id] === 'closed') return;
            const to = B.other(c, p.room);
            A({ to: to, opt: self.roomName(to) });
          });
          break;
        case 'recarga': if (p.ammo < p.ammoMax) A(); break;
        case 'auxilios': if (p.light || p.serious.length) A(); break;
        case 'escaner': if (p.hand.some(function (c) { return c.kind === 'contam'; })) A(); break;
        case 'reparacion': if (room.malf || room.fire) A(); break;
        case 'certero': if (p.ammo > 0) here.forEach(function (it) { A({ target: it.id, opt: I.TYPES[it.type].name }); }); break;
        case 'remoto':
          B.CORRIDORS.forEach(function (c) {
            const st = s.doors[c.id]; if (st === 'broken') return;
            A({ corridor: c.id, opt: (st === 'open' ? 'Cerrar' : 'Abrir') + ' ' + self.roomName(c.a) + ' ↔ ' + self.roomName(c.b) + ' (' + c.num + ')' });
          });
          break;
        case 'inspiracion': A(); break;
        case 'navegacion': A(); break;
        case 'diagnostico': [0, 1, 2].forEach(function (i) { A({ arg: i, opt: 'Motor ' + (i + 1) }); }); break;
        default: break;
      }
    });
    if (s.actionsTaken > 0) out.push({ type: 'endTurn', cost: 0, label: 'Terminar intervención' });
    out.push({ type: 'pass', cost: 0, label: 'Pasar (fin de ronda para ti)' });
    return out;
  };

  proto.roomOps = function (p) {
    const s = this.s, cfg = this.cfg, room = s.rooms[p.room], ops = [];
    const R = cfg.costs.room, IN = cfg.costs.inspect;
    switch (room.type) {
      case 'hibernacion':
        if (this.hibZone()) ops.push({ op: 'hibernar', label: 'Entrar en hibernación', cost: R });
        break;
      case 'cabina':
        ops.push({ op: 'rumbo-ver', label: 'Consultar coordenadas', cost: IN });
        COORDS.forEach(function (c) { ops.push({ op: 'rumbo-fijar', arg: c, group: 'rumbo', label: 'Fijar rumbo', opt: COORD_NAMES[c], cost: R }); });
        break;
      case 'motor1': case 'motor2': case 'motor3': {
        const n = Number(room.type.slice(-1));
        ops.push({ op: 'motor-ver', arg: n - 1, label: 'Inspeccionar motor ' + n, cost: IN });
        ops.push({ op: 'motor-reparar', arg: n - 1, label: 'Reparar motor ' + n, cost: R });
        ops.push({ op: 'motor-sabotear', arg: n - 1, label: 'Sabotear motor ' + n, cost: R });
        break;
      }
      case 'generador':
        ops.push({ op: 'autodestruccion', label: s.ship.selfDestruct === null ? 'Activar autodestrucción' : 'Detener autodestrucción', cost: R });
        break;
      case 'comunicaciones':
        if (!s.ship.signalSent) ops.push({ op: 'senal', label: 'Enviar señal de emergencia', cost: R });
        break;
      case 'almacen':
        if (p.items.length < cfg.inventoryMax) ops.push({ op: 'suministros', label: 'Rebuscar suministros', cost: R });
        break;
      case 'armeria':
        if (p.ammo < p.ammoMax) ops.push({ op: 'recargar', label: 'Recargar el arma', cost: R });
        break;
      case 'urgencias':
        if (p.light || p.serious.length) ops.push({ op: 'curar', label: 'Tratar heridas', cost: R });
        break;
      case 'cirugia':
        ops.push({ op: 'cirugia', label: 'Cirugía (extrae larva, limpia contaminación, 1 herida, pasas)', cost: R });
        break;
      case 'laboratorio':
        ops.push({ op: 'analizar', label: 'Analizar contaminación', cost: R });
        break;
      case 'nido':
        if (s.ship.eggs > 0) ops.push({ op: 'huevo', label: 'Destruir un huevo (' + s.ship.eggs + ')', cost: R });
        break;
      case 'duchas':
        if (p.slime) ops.push({ op: 'ducha', label: 'Ducharse (quita la baba)', cost: R });
        break;
      case 'evacA': case 'evacB': {
        const seats = s.ship.pods[p.room];
        if (s.ship.podsUnlocked && seats > 0) ops.push({ op: 'escapar', label: 'Escapar en la cápsula (' + seats + ' plazas)', cost: R });
        break;
      }
      default: break;
    }
    return ops;
  };

  const MATCH_KEYS = ['type', 'to', 'target', 'corridor', 'op', 'arg', 'cardId', 'item', 'idx'];
  function matches(a, b) { return MATCH_KEYS.every(function (k) { return a[k] === b[k] || (a[k] === undefined && b[k] === undefined); }); }

  // ---------- Ejecución ----------
  // Devuelve { ok, error }
  proto.act = function (pid, action) {
    const s = this.s;
    const p = this.player(pid);
    if (!p) return { ok: false, error: 'Jugador desconocido' };
    if (s.ended) return { ok: false, error: 'La partida ha terminado' };
    const legal = this.legalFor(p);
    const clean = {};
    MATCH_KEYS.forEach(function (k) { if (action[k] !== undefined && action[k] !== null) clean[k] = action[k]; });
    const d = legal.find(function (a) { return matches(a, clean); });
    if (!d) return { ok: false, error: 'Acción no permitida ahora' };
    const chosen = Array.isArray(action.pay) ? action.pay : [];

    if (d.type === 'chooseMission') {
      p.mission = p.missionOptions[d.idx];
      this.log('Has elegido la misión «' + M.MISSIONS[p.mission.key].name + '». La otra se destruye.', { to: p.id });
      this.log(p.name + ' ha elegido su misión.');
      if (s.players.every(function (q) { return q.mission; })) {
        s.missionPending = false;
        this.log('Todas las misiones elegidas. La partida continúa.', { kind: 'story' });
        const tp = this.turnPlayer();
        if (!tp || tp.status !== 'active' || s.passed[tp.id] || !this.canAct(tp)) this.nextTurn();
      }
      return { ok: true };
    }
    if (d.type === 'pass') {
      s.passed[p.id] = true;
      this.log(p.name + ' pasa.');
      this.nextTurn();
      return { ok: true };
    }
    if (d.type === 'endTurn') { this.log(p.name + ' termina su intervención.'); this.nextTurn(); return { ok: true }; }

    const excl = d.type === 'card' ? d.cardId : null;
    if (d.type === 'card') this.discardCard(p, d.cardId);
    if (!this.pay(p, d.cost, excl, chosen)) return { ok: false, error: 'No tienes cartas suficientes' };
    this.execute(p, d);
    this.afterAction(p);
    return { ok: true };
  };

  proto.execute = function (p, d) {
    const s = this.s, self = this, cfg = this.cfg;
    const room = s.rooms[p.room];
    const it = d.target ? s.intruders.find(function (x) { return x.id === d.target; }) : null;
    switch (d.type) {
      case 'move': this.doMove(p, d.to, {}); break;
      case 'shoot': DN.Combat.shoot(this, p, it); break;
      case 'melee': DN.Combat.melee(this, p, it); break;
      case 'search': {
        if (room.corpse && !room.corpseSearched) { room.corpseSearched = true; this.giveItem(p, 'del cadáver'); }
        else { room.items--; this.giveItem(p, ''); }
        break;
      }
      case 'door': {
        const c = B.corridorById(d.corridor);
        s.doors[c.id] = s.doors[c.id] === 'open' ? 'closed' : 'open';
        this.log(p.name + (s.doors[c.id] === 'closed' ? ' cierra' : ' abre') + ' la puerta del pasillo ' + c.num + '.');
        this.fx('door', { corridor: c.id });
        break;
      }
      case 'extinguish': room.fire = false; this.log(p.name + ' apaga el fuego.', { kind: 'good' }); break;
      case 'repair': room.malf = false; this.log(p.name + ' repara la avería.', { kind: 'good' }); break;
      case 'room': this.doRoom(p, d); break;
      case 'item': this.useItem(p, d, it); break;
      case 'card': this.playSpecial(p, d, it); break;
      default: break;
    }
    void self; void cfg;
  };

  proto.giveItem = function (p, from) {
    if (!this.s.itemDeck.length) this.s.itemDeck = C.makeItemDeck(this.rand);
    const k = this.s.itemDeck.pop();
    p.items.push(k);
    this.log(p.name + ' encuentra un objeto' + (from ? ' ' + from : '') + '.');
    this.log('Obtienes: ' + C.ITEMS[k].name + ' — ' + C.ITEMS[k].text, { to: p.id, kind: 'good' });
  };

  proto.doMove = function (p, to, opt) {
    const s = this.s, self = this;
    const from = p.room;
    const here = I.intrudersIn(this, from);
    if (here.length && !opt.noFlee) {
      this.log(p.name + ' intenta huir de ' + this.roomName(from) + '.', { kind: 'warn' });
      here.forEach(function (it) { if (p.status === 'active') I.attack(self, it, p, 'Al huir,'); });
      if (p.status !== 'active') return;
    }
    p.room = to;
    this.log(p.name + ' se mueve a ' + this.roomName(to) + '.');
    this.fx('move', { player: p.id, from: from, to: to });
    this.explore(p, to);
    if (s.ended || p.status !== 'active') return;
    const occupied = I.intrudersIn(this, to).length > 0 ||
      s.players.some(function (q) { return q !== p && q.room === to && (q.status === 'active' || q.status === 'hibernating'); });
    if (!occupied && !opt.noNoise) this.noiseRoll(p);
  };

  proto.doRoom = function (p, d) {
    const s = this.s, cfg = this.cfg, self = this;
    switch (d.op) {
      case 'hibernar':
        p.status = 'hibernating'; p.hibernated = true;
        this.log(p.name + ' se encierra en una cápsula de hibernación.', { kind: 'story' });
        this.fx('hibernate', { player: p.id });
        break;
      case 'rumbo-ver':
        p.knowledge.coords = { value: s.ship.coords, round: s.round };
        this.log('Las coordenadas apuntan a: ' + COORD_NAMES[s.ship.coords] + '.', { to: p.id, kind: 'info' });
        this.log(p.name + ' consulta la consola de navegación.');
        break;
      case 'rumbo-fijar':
        s.ship.coords = d.arg;
        p.knowledge.coords = { value: d.arg, round: s.round };
        this.log('Fijas el rumbo hacia ' + COORD_NAMES[d.arg] + '.', { to: p.id, kind: 'info' });
        this.log(p.name + ' manipula la consola de navegación.');
        break;
      case 'motor-ver':
        p.knowledge.engines[d.arg] = { ok: s.ship.engines[d.arg], round: s.round };
        this.log('El motor ' + (d.arg + 1) + ' ' + (s.ship.engines[d.arg] ? 'FUNCIONA.' : 'está AVERIADO.'), { to: p.id, kind: 'info' });
        this.log(p.name + ' inspecciona el motor ' + (d.arg + 1) + '.');
        break;
      case 'motor-reparar':
      case 'motor-sabotear': {
        const ok = d.op === 'motor-reparar';
        s.ship.engines[d.arg] = ok;
        p.knowledge.engines[d.arg] = { ok: ok, round: s.round };
        this.log((ok ? 'Reparas' : 'Saboteas') + ' el motor ' + (d.arg + 1) + '. Ahora ' + (ok ? 'funciona.' : 'está averiado.'), { to: p.id, kind: 'info' });
        this.log(p.name + ' trabaja en el motor ' + (d.arg + 1) + '.');
        break;
      }
      case 'autodestruccion':
        if (s.ship.selfDestruct === null) {
          s.ship.selfDestruct = cfg.selfDestructRounds;
          this.log('⚠ ' + p.name + ' ACTIVA LA AUTODESTRUCCIÓN: ' + cfg.selfDestructRounds + ' rondas.', { kind: 'danger' });
          if (cfg.unlockPodsOnSelfDestruct && !s.ship.podsUnlocked) { s.ship.podsUnlocked = true; this.log('Las cápsulas de escape se desbloquean.', { kind: 'story' }); }
        } else {
          s.ship.selfDestruct = null;
          this.log(p.name + ' detiene la autodestrucción.', { kind: 'good' });
        }
        break;
      case 'senal':
        s.ship.signalSent = true;
        this.log('📡 ' + p.name + ' envía una señal de emergencia.', { kind: 'good' });
        break;
      case 'suministros':
        this.giveItem(p, 'en el almacén');
        if (p.items.length < cfg.inventoryMax) this.giveItem(p, 'en el almacén');
        break;
      case 'recargar':
        p.ammo = p.ammoMax; this.log(p.name + ' recarga su arma al máximo.'); break;
      case 'curar':
        p.light = 0; if (p.serious.length) p.serious.pop();
        this.log(p.name + ' trata sus heridas en Urgencias.', { kind: 'good' }); break;
      case 'cirugia': {
        const r = this.removeContam(p, ['hand', 'deck', 'discard']);
        const had = p.larva; p.larva = false;
        this.log('Cirugía: ' + (had ? 'te extraen una larva. ' : 'no había larva. ') + (r.clean + r.infected) + ' cartas de contaminación eliminadas.', { to: p.id, kind: 'good' });
        this.log(p.name + ' se somete a una cirugía.');
        this.woundLight(p, 'Cirugía');
        s.passed[p.id] = true;
        break;
      }
      case 'analizar':
        p.labAnalysis = true;
        this.scan(p, ['hand', 'deck', 'discard'], 'Laboratorio');
        break;
      case 'huevo':
        s.ship.eggs--;
        this.log(p.name + ' destruye un huevo. Quedan ' + s.ship.eggs + '.', { kind: s.ship.eggs ? null : 'good' });
        if (!s.ship.eggs) this.log('¡El nido ha sido erradicado!', { kind: 'good' });
        this.noiseRoll(p);
        break;
      case 'ducha':
        p.slime = false; this.log(p.name + ' se quita la baba en las duchas.'); break;
      case 'escapar':
        s.ship.pods[p.room]--;
        p.status = 'escaped'; p.escaped = true;
        this.log('🚀 ' + p.name + ' escapa en una cápsula.', { kind: 'story' });
        this.fx('escape', { player: p.id, room: p.room });
        break;
      default: break;
    }
    void self;
  };

  proto.useItem = function (p, d, it) {
    const room = this.s.rooms[p.room];
    p.items.splice(p.items.indexOf(d.item), 1);
    const nm = C.ITEMS[d.item].name;
    switch (d.item) {
      case 'botiquin': p.light = Math.max(0, p.light - 2); this.log(p.name + ' usa un botiquín.', { kind: 'good' }); break;
      case 'municion': p.ammo = Math.min(p.ammoMax, p.ammo + 4); this.log(p.name + ' recarga con un cargador.'); break;
      case 'extintor': room.fire = false; this.log(p.name + ' apaga el fuego con el extintor.', { kind: 'good' }); break;
      case 'herramientas': room.malf = false; this.log(p.name + ' repara la avería con herramientas.', { kind: 'good' }); break;
      case 'escaner': this.scan(p, ['hand'], nm); break;
      case 'estimulante': this.drawCard(p); this.drawCard(p); this.log(p.name + ' se inyecta un estimulante.'); break;
      case 'bengala': {
        const exits = B.corridorsOf(p.room).filter(function (c) { return this.s.doors[c.id] !== 'closed'; }, this);
        if (it && exits.length) {
          const c = exits[Math.floor(this.rand() * exits.length)];
          it.room = B.other(c, p.room);
          this.log(p.name + ' enciende una bengala: ' + I.TYPES[it.type].name + ' huye a ' + this.roomName(it.room) + '.');
        } else this.log('La bengala no surte efecto.');
        break;
      }
      default: break;
    }
  };

  proto.playSpecial = function (p, d, it) {
    const s = this.s, room = s.rooms[p.room];
    const sp = C.SPECIALS[d.special];
    this.log(p.name + ' juega «' + sp.name + '».');
    switch (d.special) {
      case 'sigilo': this.doMove(p, d.to, { noNoise: true }); break;
      case 'esquivar': this.doMove(p, d.to, { noFlee: true }); break;
      case 'recarga': p.ammo = Math.min(p.ammoMax, p.ammo + 3); break;
      case 'auxilios': if (p.light) p.light--; else p.serious.pop(); break;
      case 'escaner': this.scan(p, ['hand'], sp.name); break;
      case 'reparacion': if (room.malf) room.malf = false; else room.fire = false; break;
      case 'certero': DN.Combat.aimed(this, p, it); break;
      case 'remoto': {
        const c = B.corridorById(d.corridor);
        s.doors[c.id] = s.doors[c.id] === 'open' ? 'closed' : 'open';
        this.log('La puerta entre ' + this.roomName(c.a) + ' y ' + this.roomName(c.b) + (s.doors[c.id] === 'closed' ? ' se cierra.' : ' se abre.'));
        this.fx('door', { corridor: c.id });
        break;
      }
      case 'inspiracion': this.drawCard(p); this.drawCard(p); break;
      case 'navegacion':
        p.knowledge.coords = { value: s.ship.coords, round: s.round };
        this.log('Las coordenadas apuntan a: ' + COORD_NAMES[s.ship.coords] + '.', { to: p.id, kind: 'info' });
        break;
      case 'diagnostico':
        p.knowledge.engines[d.arg] = { ok: s.ship.engines[d.arg], round: s.round };
        this.log('El motor ' + (d.arg + 1) + ' ' + (s.ship.engines[d.arg] ? 'FUNCIONA.' : 'está AVERIADO.'), { to: p.id, kind: 'info' });
        break;
      default: break;
    }
  };

  // ---------- Vistas filtradas ----------
  proto.viewFor = function (pid) {
    const s = this.s, cfg = this.cfg, self = this;
    const me = pid ? this.player(pid) : null;
    const reveal = s.ended;
    const tp = this.turnPlayer();
    const v = {
      me: pid || null, ended: s.ended, round: s.round, clock: s.clock, hibZone: this.hibZone(),
      turn: tp ? tp.id : null, actionsLeft: s.actionsLeft, actionsTaken: s.actionsTaken,
      missionPending: s.missionPending,
      needMission: s.missionPending ? s.players.filter(function (p) { return !p.mission && p.status !== 'dead'; }).map(function (p) { return p.id; }) : [],
      cfg: { clockRounds: cfg.clockRounds, hibernationLastRounds: cfg.hibernationLastRounds, selfDestructRounds: cfg.selfDestructRounds, maxFire: cfg.maxFire, maxMalfunction: cfg.maxMalfunction, actionsPerTurn: cfg.actionsPerTurn, woundPenalties: cfg.woundPenalties },
      players: s.players.map(function (p) {
        const ch = P.CHARACTERS[p.char];
        return {
          id: p.id, name: p.name, char: p.char, role: ch.role, color: ch.color, weapon: ch.weapon,
          room: p.room, status: p.status, light: p.light, serious: p.serious.slice(), slime: p.slime,
          handCount: p.hand.length, deckCount: p.deck.length, discardCount: p.discard.length,
          ammo: p.ammo, ammoMax: p.ammoMax, items: p.items.slice(), passed: !!s.passed[p.id],
          missionChosen: !!p.mission, deathCause: p.deathCause, larva: reveal ? p.larva : undefined
        };
      }),
      rooms: {}, doors: Object.assign({}, s.doors), noise: Object.assign({}, s.noise),
      intruders: s.intruders.map(function (i) { return { id: i.id, type: i.type, room: i.room, wounds: i.wounds }; }),
      bagCount: s.bag.length,
      ship: {
        signalSent: s.ship.signalSent, selfDestruct: s.ship.selfDestruct, podsUnlocked: s.ship.podsUnlocked,
        pods: Object.assign({}, s.ship.pods), fireCount: this.countFire(), malfCount: this.countMalf(),
        eggs: s.ship.eggs, destroyed: s.ship.destroyed, queenKilled: s.ship.queenKilled
      },
      lastEvent: s.lastEvent,
      log: s.log.filter(function (l) { return !l.to || l.to === pid; }).slice(-120),
      fx: s.fx.filter(function (f) { return !f.to || f.to === pid; }),
      coordNames: COORD_NAMES,
      results: s.results ? JSON.parse(JSON.stringify(s.results)) : null,
      reveal: reveal ? { engines: s.ship.engines.slice(), coords: s.ship.coords, destroyCause: s.ship.destroyCause } : null,
      private: null
    };
    Object.keys(s.rooms).forEach(function (k) {
      const r = s.rooms[k];
      const show = r.explored || reveal;
      v.rooms[k] = {
        type: show ? r.type : null, explored: r.explored, fire: r.fire, malf: r.malf,
        items: r.explored ? r.items : null, corpse: r.corpse && !r.corpseSearched, corpseBody: r.corpse
      };
    });
    if (me) {
      v.private = {
        hand: me.hand.map(function (c) { return { id: c.id, kind: c.kind, special: c.special || null, name: c.name }; }),
        deckCount: me.deck.length, discardCount: me.discard.length,
        contamTotal: this.allCards(me).filter(function (c) { return c.kind === 'contam'; }).length,
        larva: me.larva,
        missionOptions: me.missionOptions.map(function (m) { return M.describe(self, m); }),
        mission: M.describe(this, me.mission),
        knowledge: JSON.parse(JSON.stringify(me.knowledge)),
        legal: this.legalFor(me),
        handSize: P.handSize(me, cfg)
      };
    }
    return v;
  };

  DN.Game = Game;
  DN.COORDS = COORDS;
  DN.COORD_NAMES = COORD_NAMES;
})(typeof window !== 'undefined' ? window : globalThis);
