/* Deriva Negra — controlador: menús, modos de juego, lobby P2P y guardado. */
(function (g) {
  'use strict';
  const DN = g.DN;
  const UI = DN.UI, P = DN.Players;
  const $ = function (id) { return document.getElementById(id); };
  const esc = UI.esc;

  // ---------- Guardado en IndexedDB ----------
  const DB = {
    db: null,
    open: function () {
      const self = this;
      if (this.db) return Promise.resolve(this.db);
      return new Promise(function (res) {
        if (!g.indexedDB) return res(null);
        const rq = g.indexedDB.open('deriva-negra', 1);
        rq.onupgradeneeded = function () { rq.result.createObjectStore('saves'); };
        rq.onsuccess = function () { self.db = rq.result; res(self.db); };
        rq.onerror = function () { res(null); };
      });
    },
    tx: function (mode, fn) {
      return this.open().then(function (db) {
        if (!db) return null;
        return new Promise(function (res) {
          const t = db.transaction('saves', mode); const st = t.objectStore('saves');
          const rq = fn(st); t.oncomplete = function () { res(rq && rq.result); }; t.onerror = function () { res(null); };
        });
      });
    },
    put: function (k, v) { return this.tx('readwrite', function (s) { return s.put(v, k); }); },
    get: function (k) { return this.tx('readonly', function (s) { return s.get(k); }); },
    del: function (k) { return this.tx('readwrite', function (s) { return s.delete(k); }); }
  };

  // ---------- Ajustes ----------
  let user = Object.assign({ sound: true, speed: 1 }, DN.loadUserConfig());
  function applyUser() { UI.Sound.enabled = !!user.sound; if (UI.renderer) UI.renderer.speed = Number(user.speed) || 1; }
  function gameOverrides() {
    const o = {};
    ['clockRounds', 'hibernationLastRounds', 'selfDestructRounds', 'handSize', 'ammoStart', 'woundPenalties'].forEach(function (k) { if (user[k] !== undefined) o[k] = user[k]; });
    return o;
  }

  function charOptions(sel) {
    return P.CHARACTER_ORDER.map(function (k) { const c = P.CHARACTERS[k]; return '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + esc(c.role + ' — ' + c.name) + '</option>'; }).join('');
  }

  // ---------- Controlador ----------
  const App = {
    mode: null, game: null, myId: null, viewer: null, saveKey: null,
    host: null, guest: null, lobby: null, seats: {}, guestState: null,

    act: function (action) {
      if (this.mode === 'guest') { this.guest.send({ t: 'act', action: action }); return; }
      if (!this.game) return;
      const pid = this.mode === 'host' ? this.myId : this.viewer;
      const r = this.game.act(pid, action);
      if (!r.ok) { UI.toast(r.error); return; }
      this.afterChange();
    },
    afterChange: function () {
      this.save();
      if (this.mode === 'host') this.broadcast();
      else this.refreshLocal();
    },
    save: function () {
      if (!this.game || !this.saveKey) return;
      if (this.game.s.ended) { DB.del(this.saveKey); return; }
      const meta = { round: this.game.s.round, players: this.game.s.players.map(function (p) { return p.name; }), date: Date.now() };
      DB.put(this.saveKey, { mode: this.mode, state: this.game.s, meta: meta, lobbyName: this.lobby ? this.lobby.name : null });
    },

    // ----- Local y solitario -----
    startLocal: function (players, solo) {
      this.mode = solo ? 'solo' : 'local';
      this.saveKey = 'local';
      this.game = DN.Game.create({ players: players, config: gameOverrides() });
      this.viewer = null;
      UI.lastFx = null; UI.resultsShown = false;
      UI.show('game');
      this.save();
      this.refreshLocal();
    },
    resumeLocal: function (save) {
      this.mode = save.mode === 'solo' ? 'solo' : 'local';
      this.saveKey = 'local';
      this.game = DN.Game.restore(save.state);
      this.viewer = null;
      UI.lastFx = null; UI.resultsShown = false;
      UI.show('game');
      this.refreshLocal();
    },
    localViewer: function () {
      const s = this.game.s;
      if (s.missionPending) { const p = s.players.find(function (q) { return !q.mission && q.status !== 'dead'; }); if (p) return p.id; }
      const tp = this.game.turnPlayer();
      return tp ? tp.id : s.players[0].id;
    },
    refreshLocal: function () {
      const self = this, G = this.game;
      if (G.s.ended) { UI.hideCurtain(); UI.render(G.viewFor(this.viewer || G.s.players[0].id)); return; }
      const next = this.localViewer();
      if (this.mode === 'solo' || next === this.viewer) { this.viewer = next; UI.render(G.viewFor(next)); return; }
      const first = this.viewer === null;
      const showNext = function () {
        const p = G.player(next);
        UI.curtain({ name: p.name, char: p.char }, G.s.missionPending ? 'Debe elegir su misión secreta. Que nadie más mire.' : null, function () {
          self.viewer = next; UI.render(G.viewFor(next));
        });
      };
      if (first) { showNext(); return; }
      // El jugador anterior ve el resultado de su última acción antes de ceder el dispositivo
      UI.render(G.viewFor(this.viewer), { quiet: true });
      const nextP = G.player(next);
      setTimeout(function () {
        UI.modal('<h2>Fin de tu intervención</h2><p class="muted">Ahora le toca a <b>' + esc(nextP.name) + '</b>. Revisa el registro si lo necesitas y pasa el dispositivo.</p><div class="row buttons"><button id="m-pass">Ocultar y pasar el dispositivo</button></div>');
        $('m-pass').onclick = function () { UI.closeModal(); showNext(); };
      }, 700);
    },

    // ----- Host -----
    openHost: async function () {
      if (!DN.Net.supported) { UI.modal('<h2>Sin WebRTC</h2><p>Este navegador no admite conexiones P2P.</p><div class="row buttons"><button id="m-c">Cerrar</button></div>'); $('m-c').onclick = UI.closeModal.bind(UI); return; }
      const self = this;
      this.mode = 'host-lobby'; this.game = null; this.seats = {}; this.saveKey = 'host';
      this.lobby = { name: $('host-game-name').value, players: [{ slot: 'host', name: user.name || 'Host', char: 'comandante', ready: true, connected: true }] };
      $('host-name').value = user.name || '';
      $('host-char').innerHTML = charOptions('comandante');
      $('invites').innerHTML = '';
      this.resumeSave = null;
      const saved = await DB.get('host');
      $('host-resume-hint').innerHTML = '';
      if (saved && saved.state && !saved.state.ended) {
        $('host-resume-hint').innerHTML = 'Hay una partida P2P guardada (ronda ' + saved.meta.round + ': ' + esc(saved.meta.players.join(', ')) + '). <button class="secondary" id="host-resume">Reanudar</button>';
        $('host-resume').onclick = function () { self.resumeHost(saved); };
      }
      this.host = new DN.Net.HostNet({
        onMessage: function (peer, msg) { self.onHostMessage(peer, msg); },
        onState: function (peer, st) { self.onPeerState(peer, st); }
      });
      this.renderLobby();
      UI.show('host');
    },
    renderLobby: function () {
      const L = this.lobby, self = this;
      const host = L.players[0];
      host.name = ($('host-name').value || 'Host').slice(0, 24); host.char = $('host-char').value || host.char;
      $('lobby-list').innerHTML = L.players.map(function (p) {
        const peer = p.slot !== 'host' && self.host && self.host.peers[p.slot];
        const conn = p.slot === 'host' ? 'Host' : (peer ? peer.state : 'desconectado');
        return '<li>' + UI.img('characters', p.char) + '<div><b>' + esc(p.name) + '</b><br><span class="small muted">' + esc(P.CHARACTERS[p.char].role) + ' · ' + esc(conn) + '</span></div><span class="tag ' + (p.ready ? 'ok' : '') + '">' + (p.ready ? 'listo' : 'no listo') + '</span></li>';
      }).join('');
      const guests = L.players.filter(function (p) { return p.slot !== 'host' && self.host.peers[p.slot] && self.host.peers[p.slot].state === 'conectado'; });
      $('host-start').disabled = !(this.game ? false : guests.every(function (p) { return p.ready; }));
      $('host-start').textContent = guests.length ? 'Iniciar partida (' + (guests.length + 1) + ' jugadores)' : 'Iniciar partida (solo tú)';
      this.lobbyBroadcast();
    },
    lobbyBroadcast: function () {
      const self = this, L = this.lobby;
      if (!this.host) return;
      const pub = { name: L.name, players: L.players.map(function (p) { return { name: p.name, char: p.char, ready: p.ready, host: p.slot === 'host' }; }) };
      L.players.forEach(function (p) { if (p.slot !== 'host') self.host.send(p.slot, { t: 'lobby', lobby: pub }); });
    },
    uniqueChar: function (want, exceptSlot) {
      const used = this.lobby.players.filter(function (p) { return p.slot !== exceptSlot; }).map(function (p) { return p.char; });
      if (used.indexOf(want) === -1 && P.CHARACTERS[want]) return want;
      return P.CHARACTER_ORDER.find(function (k) { return used.indexOf(k) === -1; }) || want;
    },
    inviteModal: function () {
      const self = this;
      UI.modal('<h2>Invitar o reconectar</h2><p class="muted">Los jugadores que se conecten ocupan un asiento libre (por nombre, si coincide).</p><button id="m-inv">Crear invitación</button><div id="invites-modal"></div><div class="row buttons"><button class="secondary" id="m-close">Cerrar</button></div>');
      $('m-inv').onclick = function () { self.createInvite($('invites-modal')); };
      $('m-close').onclick = function () { UI.closeModal(); };
    },
    createInvite: async function (container) {
      const self = this;
      container = container || $('invites');
      if (!this.game && this.lobby.players.length + Object.keys(this.host.peers).filter(function (k) { return !self.lobby.players.some(function (p) { return p.slot === k; }); }).length >= DN.CONFIG.maxPlayers && !this.game) {
        UI.toast('Máximo de 5 jugadores'); return;
      }
      const box = document.createElement('div'); box.className = 'invite';
      box.innerHTML = '<p class="status">Generando código…</p>';
      container.prepend(box);
      try {
        const inv = await this.host.createInvite();
        box.dataset.peer = inv.id;
        box.innerHTML = '<label>1. Código de invitación <textarea rows="3" readonly>' + esc(inv.code) + '</textarea></label>' +
          '<div class="row"><button class="secondary b-copy">Copiar invitación</button></div>' +
          '<label>2. Respuesta del invitado <textarea rows="3" class="ans" placeholder="DN1...."></textarea></label>' +
          '<div class="row"><button class="b-conn">Conectar</button><span class="status st"></span></div>';
        box.querySelector('.b-copy').onclick = function () { copy(inv.code); UI.toast('Invitación copiada'); };
        box.querySelector('.b-conn').onclick = async function () {
          try { await self.host.acceptAnswer(inv.id, box.querySelector('.ans').value); box.querySelector('.st').textContent = 'Conectando…'; }
          catch (e) { box.querySelector('.st').textContent = e.message || 'Código inválido'; }
        };
      } catch (e) { box.innerHTML = '<p class="status">No se pudo crear la invitación: ' + esc(e.message) + '</p>'; }
    },
    onPeerState: function (peer, st) {
      const box = document.querySelector('.invite[data-peer="' + peer + '"] .st');
      if (box) box.textContent = st === 'conectado' ? 'Conectado ✔' : st;
      if (this.game && this.seats[peer] && (st === 'desconectado' || st === 'fallo')) {
        const p = this.game.player(this.seats[peer]);
        UI.toast((p ? p.name : 'Un jugador') + ' se ha desconectado. Crea una invitación nueva para que vuelva.');
        delete this.seats[peer];
      }
      if (this.lobby && !this.game) {
        if (st === 'desconectado' || st === 'fallo') this.lobby.players = this.lobby.players.filter(function (p) { return p.slot !== peer; });
        this.renderLobby();
      }
    },
    onHostMessage: function (peer, msg) {
      const self = this;
      if (msg.t === 'hello') {
        if (this.game) { this.claimSeat(peer, msg); return; }
        if (this.lobby.players.length >= DN.CONFIG.maxPlayers) { this.host.send(peer, { t: 'reject', reason: 'La partida está llena.' }); return; }
        this.lobby.players = this.lobby.players.filter(function (p) { return p.slot !== peer; });
        this.lobby.players.push({ slot: peer, name: String(msg.name || 'Invitado').slice(0, 24), char: this.uniqueChar(msg.char, peer), ready: false });
        this.renderLobby();
      } else if (msg.t === 'update' && !this.game) {
        const p = this.lobby.players.find(function (x) { return x.slot === peer; });
        if (!p) return;
        if (msg.name) p.name = String(msg.name).slice(0, 24);
        if (msg.char) p.char = this.uniqueChar(msg.char, peer);
        if (msg.ready !== undefined) p.ready = !!msg.ready;
        this.renderLobby();
      } else if (msg.t === 'act' && this.game) {
        const pid = this.seats[peer];
        if (!pid) return;
        const r = this.game.act(pid, msg.action || {});
        if (!r.ok) { this.host.send(peer, { t: 'error', error: r.error }); return; }
        this.afterChange();
      }
      void self;
    },
    // Reconexión / reanudación: asigna un asiento libre (por nombre si coincide)
    claimSeat: function (peer, msg) {
      const self = this;
      const taken = Object.keys(this.seats).map(function (k) { return self.seats[k]; }).concat([this.myId]);
      const free = this.game.s.players.filter(function (p) { return taken.indexOf(p.id) === -1; });
      if (!free.length) { this.host.send(peer, { t: 'reject', reason: 'No quedan asientos libres en esta partida.' }); return; }
      const p = free.find(function (x) { return x.name.toLowerCase() === String(msg.name || '').toLowerCase(); }) || free[0];
      this.seats[peer] = p.id;
      this.host.send(peer, { t: 'start', pid: p.id, name: this.lobby.name });
      this.host.send(peer, { t: 'view', view: this.game.viewFor(p.id) });
      UI.toast(p.name + ' se ha unido a la partida.');
    },
    startHost: function () {
      const self = this;
      if (this.game) return;
      const L = this.lobby;
      this.renderLobby();
      const players = L.players.filter(function (p) { return p.slot === 'host' || (self.host.peers[p.slot] && self.host.peers[p.slot].state === 'conectado'); });
      const used = {};
      players.forEach(function (p) { if (used[p.char]) p.char = P.CHARACTER_ORDER.find(function (k) { return !used[k]; }); used[p.char] = true; });
      this.game = DN.Game.create({ players: players.map(function (p) { return { name: p.name, char: p.char }; }), config: gameOverrides() });
      this.seats = {};
      players.forEach(function (p, i) {
        const pid = 'p' + (i + 1);
        if (p.slot === 'host') self.myId = pid; else { self.seats[p.slot] = pid; self.host.send(p.slot, { t: 'start', pid: pid, name: L.name }); }
      });
      user.name = L.players[0].name; DN.saveUserConfig(user);
      this.mode = 'host';
      UI.lastFx = null; UI.resultsShown = false;
      UI.show('game');
      this.afterChange();
    },
    resumeHost: function (saved) {
      this.game = DN.Game.restore(saved.state);
      const hostName = ($('host-name').value || user.name || '').toLowerCase();
      const mine = this.game.s.players.find(function (p) { return p.name.toLowerCase() === hostName; }) || this.game.s.players[0];
      this.myId = mine.id;
      this.lobby.name = saved.lobbyName || this.lobby.name;
      this.mode = 'host';
      UI.lastFx = null; UI.resultsShown = false;
      UI.show('game');
      UI.toast('Partida reanudada. Usa ⏏ → «Invitar o reconectar» para que vuelvan los demás.');
      this.broadcast();
    },
    broadcast: function () {
      const self = this;
      Object.keys(this.seats).forEach(function (peer) { self.host.send(peer, { t: 'view', view: self.game.viewFor(self.seats[peer]) }); });
      UI.render(this.game.viewFor(this.myId));
    },

    // ----- Invitado -----
    openJoin: function () {
      if (!DN.Net.supported) { UI.toast('Este navegador no admite WebRTC'); return; }
      $('join-name').value = user.name || '';
      $('join-char').innerHTML = charOptions(user.char || 'ingeniero');
      $('join-offer').value = ''; $('join-answer').value = '';
      $('join-answer-box').classList.add('hidden'); $('join-lobby').classList.add('hidden');
      $('join-status').textContent = '';
      this.guestReady = false;
      UI.show('join');
    },
    makeAnswer: async function () {
      const self = this;
      user.name = $('join-name').value.trim() || 'Invitado'; user.char = $('join-char').value; DN.saveUserConfig(user);
      if (this.guest) this.guest.close();
      this.mode = 'guest-lobby';
      this.guest = new DN.Net.GuestNet({
        onOpen: function () { $('join-status').textContent = 'Conectado con el Host ✔'; self.guest.send({ t: 'hello', name: user.name, char: user.char }); },
        onClose: function () { $('join-status').textContent = 'Conexión perdida.'; if (self.mode === 'guest') UI.toast('Se perdió la conexión con el Host. Pídele una invitación nueva.'); },
        onMessage: function (m) { self.onGuestMessage(m); }
      });
      $('join-status').textContent = 'Generando respuesta…';
      try {
        const ans = await this.guest.acceptOffer($('join-offer').value);
        $('join-answer').value = ans;
        $('join-answer-box').classList.remove('hidden');
        $('join-status').textContent = 'Envía la respuesta al Host y espera a que conecte.';
      } catch (e) { $('join-status').textContent = e.message || 'Código inválido.'; }
    },
    onGuestMessage: function (m) {
      if (m.t === 'lobby') {
        $('join-lobby').classList.remove('hidden');
        $('join-lobby-title').textContent = 'Sala: ' + m.lobby.name;
        $('join-lobby-list').innerHTML = m.lobby.players.map(function (p) {
          return '<li>' + UI.img('characters', p.char) + '<div><b>' + esc(p.name) + '</b><br><span class="small muted">' + esc(P.CHARACTERS[p.char].role) + (p.host ? ' · Host' : '') + '</span></div><span class="tag ' + (p.ready ? 'ok' : '') + '">' + (p.ready ? 'listo' : 'no listo') + '</span></li>';
        }).join('');
      } else if (m.t === 'start') {
        this.mode = 'guest'; this.myId = m.pid;
        UI.lastFx = null; UI.resultsShown = false;
        UI.show('game');
      } else if (m.t === 'view') {
        if (this.mode !== 'guest') { this.mode = 'guest'; UI.show('game'); }
        UI.render(m.view);
      } else if (m.t === 'error') UI.toast(m.error);
      else if (m.t === 'reject') $('join-status').textContent = m.reason;
    },

    quit: function (finished) {
      if (this.host) { this.host.close(); this.host = null; }
      if (this.guest) { this.guest.close(); this.guest = null; }
      if (finished && this.game && this.game.s.ended && this.saveKey) DB.del(this.saveKey);
      this.mode = null; this.game = null; this.viewer = null; this.seats = {};
      UI.view = null; UI.hideCurtain(); UI.closeModal();
      openMenu();
    }
  };

  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(function () { fallbackCopy(text); });
    else fallbackCopy(text);
  }
  function fallbackCopy(text) {
    const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); } catch (e) { /* sin portapapeles */ } t.remove();
  }

  // ---------- Pantallas ----------
  async function openMenu() {
    UI.show('menu');
    const save = await DB.get('local');
    const b = $('btn-continue');
    if (save && save.state && !save.state.ended) {
      b.classList.remove('hidden');
      b.textContent = 'Continuar partida ' + (save.mode === 'solo' ? 'en solitario' : 'local') + ' (ronda ' + save.meta.round + ')';
      b.onclick = function () { App.resumeLocal(save); };
    } else b.classList.add('hidden');
  }

  function openLocal(solo) {
    $('local-title').textContent = solo ? 'Partida en solitario' : 'Partida local';
    $('local-hint').textContent = solo ? 'Sobrevive tú solo. Las misiones que exigen la muerte de otro jugador quedan excluidas.' : 'Todos juegan en este dispositivo. Una cortina oculta la información privada entre turnos.';
    $('local-count-row').classList.toggle('hidden', solo);
    $('local-count').innerHTML = [2, 3, 4, 5].map(function (n) { return '<option' + (n === 3 ? ' selected' : '') + '>' + n + '</option>'; }).join('');
    const draw = function () {
      const n = solo ? 1 : Number($('local-count').value);
      let h = '';
      for (let i = 0; i < n; i++) {
        const ch = P.CHARACTER_ORDER[i];
        h += '<div class="player-setup"><img class="ps-img" src="' + DN.ASSETS.characters[ch] + '" alt=""><input class="ps-name" maxlength="24" placeholder="Jugador ' + (i + 1) + '" value="' + (i === 0 && user.name ? esc(user.name) : '') + '"><select class="ps-char">' + charOptions(ch) + '</select></div>';
      }
      $('local-players').innerHTML = h;
      $('local-players').querySelectorAll('.ps-char').forEach(function (s) {
        s.onchange = function () { s.parentElement.querySelector('.ps-img').src = DN.ASSETS.characters[s.value]; };
      });
    };
    $('local-count').onchange = draw;
    draw();
    $('local-start').onclick = function () {
      const rows = Array.prototype.slice.call(document.querySelectorAll('#local-players .player-setup'));
      const chars = rows.map(function (r) { return r.querySelector('.ps-char').value; });
      if (new Set(chars).size !== chars.length) { UI.toast('Cada jugador debe elegir un tripulante distinto'); return; }
      const players = rows.map(function (r, i) {
        const ch = chars[i];
        return { name: r.querySelector('.ps-name').value.trim() || P.CHARACTERS[ch].name, char: ch };
      });
      if (players[0] && rows[0].querySelector('.ps-name').value.trim()) { user.name = players[0].name; DN.saveUserConfig(user); }
      App.startLocal(players, solo);
    };
    UI.show('local');
  }

  function openSettings() {
    const c = DN.CONFIG;
    $('set-sound').checked = !!user.sound;
    $('set-speed').value = String(user.speed || 1);
    $('set-clock').value = user.clockRounds || c.clockRounds;
    $('set-hib').value = user.hibernationLastRounds || c.hibernationLastRounds;
    $('set-sd').value = user.selfDestructRounds || c.selfDestructRounds;
    $('set-hand').value = user.handSize || c.handSize;
    $('set-ammo').value = user.ammoStart !== undefined ? user.ammoStart : c.ammoStart;
    $('set-penalties').checked = user.woundPenalties !== undefined ? !!user.woundPenalties : c.woundPenalties;
    UI.show('settings');
  }
  function saveSettings() {
    const num = function (id, min, max) { const v = Math.round(Number($(id).value)); return Math.min(max, Math.max(min, isNaN(v) ? min : v)); };
    user.sound = $('set-sound').checked;
    user.speed = Number($('set-speed').value);
    user.clockRounds = num('set-clock', 6, 25);
    user.hibernationLastRounds = Math.min(user.clockRounds, num('set-hib', 1, 25));
    user.selfDestructRounds = num('set-sd', 2, 10);
    user.handSize = num('set-hand', 3, 8);
    user.ammoStart = num('set-ammo', 0, 10);
    user.woundPenalties = $('set-penalties').checked;
    DN.saveUserConfig(user); applyUser();
    UI.toast('Configuración guardada');
    openMenu();
  }

  // ---------- Arranque ----------
  function boot() {
    UI.init(App);
    applyUser();
    $('howto-content').innerHTML = '<div class="howto">' + UI.howtoHTML() + '</div><div class="row buttons"><button data-go="menu">Volver</button></div>';
    document.addEventListener('click', function (e) {
      const t = e.target.closest('[data-go]');
      if (!t) return;
      UI.Sound.ensure();
      const go = t.dataset.go;
      if (go === 'menu') openMenu();
      else if (go === 'local') openLocal(false);
      else if (go === 'solo') openLocal(true);
      else if (go === 'host') App.openHost();
      else if (go === 'join') App.openJoin();
      else if (go === 'howto') UI.show('howto');
      else if (go === 'settings') openSettings();
    });
    $('set-save').onclick = saveSettings;
    $('set-reset').onclick = function () {
      ['clockRounds', 'hibernationLastRounds', 'selfDestructRounds', 'handSize', 'ammoStart', 'woundPenalties'].forEach(function (k) { delete user[k]; });
      DN.saveUserConfig(user); openSettings();
    };
    $('host-invite').onclick = function () { App.createInvite(); };
    $('host-start').onclick = function () { App.startHost(); };
    $('host-cancel').onclick = function () { App.quit(); };
    $('host-name').oninput = $('host-char').onchange = function () { if (App.lobby) { App.lobby.players[0].char = App.uniqueChar($('host-char').value, 'host'); $('host-char').value = App.lobby.players[0].char; App.renderLobby(); } };
    $('host-game-name').oninput = function () { if (App.lobby) { App.lobby.name = $('host-game-name').value; App.lobbyBroadcast(); } };
    $('join-make').onclick = function () { App.makeAnswer(); };
    $('join-copy').onclick = function () { copy($('join-answer').value); UI.toast('Respuesta copiada'); };
    $('join-cancel').onclick = function () { App.quit(); };
    $('join-ready').onclick = function () {
      App.guestReady = !App.guestReady;
      $('join-ready').textContent = App.guestReady ? 'No estoy listo' : 'Estoy listo';
      if (App.guest) App.guest.send({ t: 'update', ready: App.guestReady, name: $('join-name').value, char: $('join-char').value });
    };
    $('join-char').onchange = $('join-name').onchange = function () { if (App.guest) App.guest.send({ t: 'update', name: $('join-name').value, char: $('join-char').value }); };
    openMenu();
  }

  DN.App = App;
  DN.DB = DB;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window);
