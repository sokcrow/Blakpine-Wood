/* Deriva Negra — interfaz HTML (paneles, mano, modales) y sonido.
 * Solo trabaja con vistas; envía las acciones al controlador (main.js). */
(function (g) {
  'use strict';
  const DN = g.DN = g.DN || {};
  const B = DN.Board, C = DN.Cards, P = DN.Players;
  const $ = function (id) { return document.getElementById(id); };
  const esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  // ---------- Sonido sintetizado (sin archivos) ----------
  const Sound = {
    enabled: true, ctx: null,
    ensure: function () {
      if (!this.ctx && (g.AudioContext || g.webkitAudioContext)) { try { this.ctx = new (g.AudioContext || g.webkitAudioContext)(); } catch (e) { this.ctx = null; } }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    tone: function (f, dur, type, vol, slide) {
      const a = this.ensure(); if (!a) return;
      const o = a.createOscillator(), gn = a.createGain();
      o.type = type || 'sine'; o.frequency.value = f;
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), a.currentTime + dur);
      gn.gain.value = vol || 0.08; gn.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
      o.connect(gn); gn.connect(a.destination); o.start(); o.stop(a.currentTime + dur);
    },
    noise: function (dur, vol) {
      const a = this.ensure(); if (!a) return;
      const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
      const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const s = a.createBufferSource(), gn = a.createGain(); gn.gain.value = vol || 0.15;
      s.buffer = buf; s.connect(gn); gn.connect(a.destination); s.start();
    },
    play: function (name) {
      if (!this.enabled) return;
      const custom = DN.ASSETS.audio && DN.ASSETS.audio[name];
      if (custom) { try { new Audio(custom).play(); } catch (e) { /* sin audio */ } return; }
      switch (name) {
        case 'click': this.tone(660, 0.05, 'square', 0.03); break;
        case 'move': this.tone(220, 0.12, 'triangle', 0.06, 1.6); break;
        case 'dice': for (let i = 0; i < 5; i++) setTimeout(this.tone.bind(this, 300 + Math.random() * 500, 0.04, 'square', 0.03), i * 60); break;
        case 'noise': this.tone(140, 0.4, 'sawtooth', 0.05, 0.6); break;
        case 'spawn': this.tone(90, 0.7, 'sawtooth', 0.09, 0.4); this.noise(0.4, 0.08); break;
        case 'attack': this.noise(0.25, 0.2); this.tone(110, 0.3, 'square', 0.06, 0.5); break;
        case 'shot': this.noise(0.12, 0.25); break;
        case 'kill': this.tone(500, 0.3, 'triangle', 0.08, 0.3); break;
        case 'death': this.tone(300, 1.2, 'sine', 0.1, 0.25); break;
        case 'alarm': this.tone(880, 0.25, 'square', 0.05); setTimeout(this.tone.bind(this, 660, 0.25, 'square', 0.05), 280); break;
        case 'turn': this.tone(523, 0.1, 'sine', 0.06); setTimeout(this.tone.bind(this, 784, 0.15, 'sine', 0.06), 110); break;
        case 'explosion': this.noise(1.5, 0.35); this.tone(60, 1.5, 'sawtooth', 0.12, 0.3); break;
        case 'door': this.tone(180, 0.18, 'square', 0.05, 0.7); break;
        default: break;
      }
    }
  };

  // ---------- Retratos para HTML ----------
  const portraitCache = {};
  function portrait(group, key) {
    const id = group + ':' + key;
    if (portraitCache[id]) return portraitCache[id];
    const path = DN.ASSETS[group] && DN.ASSETS[group][key];
    portraitCache[id] = path || '';
    return portraitCache[id];
  }
  function fallbackSrc(group, key) {
    const cv = DN.SpriteGen.render(group, key, 128, 128);
    return cv ? cv.toDataURL() : '';
  }
  function img(group, key, cls, title) {
    return '<img class="' + (cls || '') + '" alt="" title="' + esc(title || '') + '" src="' + esc(portrait(group, key)) + '" data-fb-group="' + group + '" data-fb-key="' + key + '">';
  }
  // Si un PNG no existe, usar el dibujo procedural
  document.addEventListener('error', function (e) {
    const t = e.target;
    if (t && t.tagName === 'IMG' && t.dataset.fbGroup && !t.dataset.fbDone) { t.dataset.fbDone = '1'; t.src = fallbackSrc(t.dataset.fbGroup, t.dataset.fbKey); }
  }, true);

  const STATUS = { active: 'activo', dead: 'muerto', escaped: 'escapó', hibernating: 'hiberna' };

  const UI = {
    ctl: null, renderer: null, view: null,
    selectedRoom: null, selectedCards: [], lastFx: null, lastViewer: null,
    esc: esc, img: img, Sound: Sound,

    init: function (ctl) {
      this.ctl = ctl;
      const self = this;
      this.renderer = new DN.Renderer($('board'));
      $('board').addEventListener('click', function (e) {
        const room = self.renderer.roomAt(e.clientX, e.clientY);
        if (room) { self.selectedRoom = room; self.renderer.selected = room; Sound.play('click'); self.renderRight(); }
      });
      $('tb-log').onclick = function () { $('left').classList.toggle('collapsed'); if (g.innerWidth <= 980) $('left').scrollIntoView({ behavior: 'smooth' }); };
      $('tb-help').onclick = function () { self.modal('<div class="howto">' + UI.howtoHTML() + '</div><div class="row buttons"><button id="m-close">Cerrar</button></div>'); $('m-close').onclick = function () { self.closeModal(); }; };
      $('tb-menu').onclick = function () {
        self.modal('<h2>¿Salir al menú?</h2><p class="muted">La partida queda guardada en este dispositivo' + (ctl.mode === 'guest' ? ' del Host' : '') + '.</p><div class="row buttons">' + (ctl.mode === 'host' ? '<button class="secondary" id="m-inv">Invitar o reconectar</button>' : '') + '<button class="secondary" id="m-no">Seguir jugando</button><button class="danger" id="m-yes">Salir</button></div>');
        if ($('m-inv')) $('m-inv').onclick = function () { ctl.inviteModal(); };
        $('m-no').onclick = function () { self.closeModal(); };
        $('m-yes').onclick = function () { self.closeModal(); ctl.quit(); };
      };
    },

    show: function (name) {
      document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('active', s.id === 'screen-' + name); });
      if (name === 'game' && this.renderer) setTimeout(this.renderer.resize.bind(this.renderer), 30);
    },

    toast: function (text) {
      const d = document.createElement('div'); d.textContent = text;
      $('toast').appendChild(d); setTimeout(function () { d.remove(); }, 3500);
      while ($('toast').children.length > 3) $('toast').firstChild.remove();
    },
    modal: function (html) { this.missionModalOpen = false; $('modal-box').innerHTML = html; $('modal').classList.remove('hidden'); },
    closeModal: function () { this.missionModalOpen = false; $('modal').classList.add('hidden'); $('modal-box').innerHTML = ''; },

    curtain: function (player, text, onShow) {
      $('curtain-portrait').innerHTML = img('characters', player.char);
      $('curtain-title').textContent = 'Turno de ' + player.name;
      $('curtain-text').textContent = text || 'Pasa el dispositivo. Que nadie más mire la pantalla.';
      $('curtain').classList.remove('hidden');
      $('curtain-btn').onclick = function () { $('curtain').classList.add('hidden'); onShow(); };
    },
    hideCurtain: function () { $('curtain').classList.add('hidden'); },

    // ---------- Render principal ----------
    render: function (view, opts) {
      opts = opts || {};
      const prev = this.view;
      this.view = view;
      if (!prev || prev.me !== view.me) { this.selectedCards = []; }
      const me = this.mePlayer();
      if (!this.selectedRoom || (prev && me && prev.me === view.me && prevRoom(prev, view.me) === this.selectedRoom && me.room !== this.selectedRoom)) {
        this.selectedRoom = me ? me.room : 'hib';
      }
      if (!prev || prev.me !== view.me) this.selectedRoom = me ? me.room : this.selectedRoom;
      const hand = view.private ? view.private.hand.map(function (c) { return c.id; }) : [];
      this.selectedCards = this.selectedCards.filter(function (id) { return hand.indexOf(id) !== -1; });

      this.renderer.setView(view);
      this.renderer.selected = this.selectedRoom;
      this.renderer.highlight = this.moveTargets();
      this.renderTop(); this.renderPlayers(); this.renderLog(); this.renderRight(); this.renderHand(); this.renderInventory();
      this.handleFx(view);
      if (opts.quiet) return;
      if (view.ended) this.showResults();
      else if (view.private && view.missionPending && view.needMission.indexOf(view.me) !== -1) this.showMissionChoice();
      else if (this.missionModalOpen) { this.closeModal(); this.missionModalOpen = false; }
    },
    mePlayer: function () { const v = this.view; return v && v.players.find(function (p) { return p.id === v.me; }); },
    legal: function () { return this.view && this.view.private ? this.view.private.legal : []; },
    moveTargets: function () {
      return this.legal().filter(function (a) { return a.type === 'move'; }).map(function (a) { return a.to; });
    },

    handleFx: function (v) {
      const r = this.renderer, self = this;
      if (this.lastFx === null) { this.lastFx = v.fx.length ? v.fx[v.fx.length - 1].n : 0; return; }
      const fresh = v.fx.filter(function (f) { return f.n > self.lastFx; });
      if (fresh.length) this.lastFx = fresh[fresh.length - 1].n;
      let delay = 0;
      fresh.forEach(function (f) {
        setTimeout(function () { self.playFx(f); }, delay / (r.speed || 1));
        if (f.type === 'dice') delay += 550;
      });
    },
    playFx: function (f) {
      const r = this.renderer, v = this.view;
      switch (f.type) {
        case 'dice': r.showDice(f.die, f.face); Sound.play('dice'); break;
        case 'noise': Sound.play('noise'); break;
        case 'spawn': r.float(f.room, '¡' + (DN.Intruders.TYPES[f.monster] || { name: 'Intruso' }).name + '!', '#ff6b6b'); r.flash(f.room, '#ff0000'); r.doShake(0.6); Sound.play('spawn'); break;
        case 'attack': r.float(f.room, f.name, '#ff9b9b'); r.flash(f.room, '#ff0000'); r.doShake(0.4); Sound.play('attack'); break;
        case 'shot': Sound.play('shot'); break;
        case 'kill': r.float(f.room, '¡Abatido!', '#8dffbd'); Sound.play('kill'); break;
        case 'resist': r.float(f.room, f.text, '#ffd38a'); break;
        case 'wound': r.flash(f.room, '#ff7a00'); break;
        case 'death': Sound.play('death'); r.flash(f.room, '#000'); break;
        case 'move': Sound.play('move'); break;
        case 'door': Sound.play('door'); break;
        case 'fire': r.float(f.room, '¡Fuego!', '#ffa31a'); break;
        case 'malf': r.float(f.room, '¡Avería!', '#ffe06b'); break;
        case 'explore': r.flash(f.room, '#4fb3ff'); break;
        case 'event': { const e = DN.Events.get(f.id); this.toast('Evento: ' + e.name + ' (pasillo ' + f.num + ')'); break; }
        case 'turn': if (v && f.player === v.me && !v.ended && v.players.length > 1) { Sound.play('turn'); this.toast('Tu turno'); } break;
        case 'explosion': r.doShake(2); Sound.play('explosion'); break;
        case 'escape': r.float(f.room, '¡Despegue!', '#4fb3ff'); break;
        case 'clock': if (v && v.ship.selfDestruct !== null) Sound.play('alarm'); break;
        default: break;
      }
    },

    renderTop: function () {
      const v = this.view;
      let html = '';
      for (let i = v.cfg.clockRounds; i >= 1; i--) {
        const blue = i <= v.cfg.hibernationLastRounds;
        html += '<i class="' + (blue ? 'blue ' : '') + (i <= v.clock ? 'on' : '') + '" title="' + i + '"></i>';
      }
      $('tb-clock').innerHTML = html;
      $('tb-clock').title = v.clock + ' rondas restantes' + (v.hibZone ? ' · zona azul: hibernación disponible' : '');
      $('tb-round').textContent = v.round;
      const tp = v.players.find(function (p) { return p.id === v.turn; });
      let turn = v.ended ? 'Partida terminada' : (v.missionPending ? 'Elección de misiones…' : (tp ? tp.name + ' · ' + v.actionsLeft + ' acción(es)' : '—'));
      if (!v.ended && !v.missionPending && tp && tp.id === v.me) turn = 'TÚ · ' + v.actionsLeft + ' acción(es)';
      $('tb-turn').textContent = turn;
      const sd = v.ship.selfDestruct;
      $('tb-sd').textContent = sd === null ? 'inactiva' : sd + ' rondas';
      $('tb-sd-wrap').classList.toggle('hot', sd !== null);
      $('tb-markers').textContent = '🔥 ' + v.ship.fireCount + '/' + v.cfg.maxFire + ' · ⚡ ' + v.ship.malfCount + '/' + v.cfg.maxMalfunction;
      $('tb-event').textContent = v.lastEvent ? v.lastEvent.name + ' (' + v.lastEvent.num + ')' : '—';
      $('tb-event').title = v.lastEvent ? v.lastEvent.text : '';
    },

    renderPlayers: function () {
      const v = this.view;
      $('players').innerHTML = v.players.map(function (p) {
        const st = v.ended ? STATUS[p.status] : (p.status === 'active' && p.passed ? 'pasó' : STATUS[p.status]);
        const light = new Array(p.light + 1).join('<span class="w-light" title="Herida leve"></span>');
        const ser = p.serious.map(function (s) { return '<span class="w-serious" title="' + esc(P.PART_EFFECTS[s]) + '">' + P.PART_NAMES[s] + '</span>'; }).join('');
        return '<div class="pcard ' + (p.id === v.turn && !v.ended ? 'turn ' : '') + (p.status === 'dead' ? 'dead' : '') + '">' +
          img('characters', p.char) +
          '<div><div class="nm">' + esc(p.name) + (p.id === v.me ? ' <span class="muted">(tú)</span>' : '') + '</div>' +
          '<div class="rl">' + esc(p.role) + ' · ' + esc(v.rooms[p.room].type ? B.ROOM_TYPES[v.rooms[p.room].type].name : 'sala desconocida') + '</div>' +
          '<div class="wounds">' + (light || '') + ser + (p.slime ? ' <span title="Baba: más vulnerable a la sorpresa">🟢 baba</span>' : '') + (!light && !ser && !p.slime ? '<span class="muted">sin heridas</span>' : '') + '</div>' +
          '<div class="pstats">🂠 ' + p.handCount + ' · 🔫 ' + p.ammo + '/' + p.ammoMax + ' · 🎒 ' + p.items.length + (p.missionChosen ? ' · misión ✓' : '') + '</div>' +
          (p.deathCause ? '<div class="pstats lose">' + esc(p.deathCause) + '</div>' : '') +
          '</div><span class="st ' + (p.passed && p.status === 'active' ? 'passed' : p.status) + '">' + st + '</span></div>';
      }).join('');
    },

    renderLog: function () {
      const v = this.view, el = $('log');
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 30;
      el.innerHTML = v.log.map(function (l) { return '<p class="' + (l.kind || '') + (l.to ? ' private' : '') + '">' + esc(l.text) + '</p>'; }).join('');
      if (atBottom) el.scrollTop = el.scrollHeight;
    },

    renderRight: function () {
      const v = this.view; if (!v) return;
      const k = this.selectedRoom, r = v.rooms[k], self = this;
      this.renderer.selected = k;
      const def = r.type ? B.ROOM_TYPES[r.type] : null;
      let h = '<h3>' + esc(def ? def.name : 'Sala sin explorar') + '</h3>';
      h += '<p class="desc">' + esc(def ? def.desc : 'Su contenido se revelará cuando alguien entre.') + '</p>';
      const mk = [];
      if (r.fire) mk.push('<span class="mk fire">🔥 Fuego</span>');
      if (r.malf) mk.push('<span class="mk malf">⚡ Avería (sala inutilizable)</span>');
      if (r.items) mk.push('<span class="mk">📦 ' + r.items + ' objeto(s)</span>');
      if (r.corpse) mk.push('<span class="mk">☠ Cadáver sin registrar</span>');
      if (r.type === 'nido' && r.explored) mk.push('<span class="mk">🥚 ' + v.ship.eggs + ' huevos</span>');
      if (r.type === 'evacA' || r.type === 'evacB') mk.push('<span class="mk">' + (v.ship.podsUnlocked ? '🔓' : '🔒') + ' ' + v.ship.pods[k] + ' plazas</span>');
      if (r.type === 'hibernacion') mk.push('<span class="mk">' + (v.hibZone ? '❄ Hibernación disponible' : '❄ Disponible en la zona azul') + '</span>');
      if (r.type === 'comunicaciones' && v.ship.signalSent) mk.push('<span class="mk">📡 Señal enviada</span>');
      if (mk.length) h += '<div class="markers">' + mk.join('') + '</div>';
      const occ = v.players.filter(function (p) { return p.room === k && p.status !== 'escaped'; }).map(function (p) { return img('characters', p.char, '', p.name + ' (' + STATUS[p.status] + ')'); })
        .concat(v.intruders.filter(function (i) { return i.room === k; }).map(function (i) { return img('monsters', i.type, '', DN.Intruders.TYPES[i.type].name + (i.wounds ? ' · ' + i.wounds + ' heridas' : '')); }));
      if (occ.length) h += '<div class="occupants">' + occ.join('') + '</div>';
      h += '<div class="corrs">' + B.corridorsOf(k).map(function (c) {
        const o = B.other(c, k), st = v.doors[c.id];
        return '<div><span class="num">' + c.num + '</span> → ' + esc(v.rooms[o].type ? B.ROOM_TYPES[v.rooms[o].type].name : 'desconocida') +
          (st === 'closed' ? ' · <b>puerta cerrada</b>' : st === 'broken' ? ' · puerta destruida' : '') + (v.noise[c.id] ? ' <span class="noise-dot" title="Ruido"></span>' : '') + '</div>';
      }).join('') + '</div>';
      // movimiento directo a la sala seleccionada
      const moveHere = this.legal().filter(function (a) { return (a.type === 'move' || (a.type === 'card' && (a.special === 'sigilo' || a.special === 'esquivar'))) && a.to === k; });
      if (moveHere.length) {
        h += '<div style="margin-top:8px">' + moveHere.map(function (a, i) {
          return '<button class="mv" data-i="' + i + '" style="width:100%;margin-top:4px">' + (a.type === 'move' ? 'Moverse aquí' : 'Jugar «' + esc(a.label) + '» hacia aquí') + '<span class="cost">' + costTxt(a) + '</span></button>';
        }).join('') + '</div>';
      }
      $('room-panel').innerHTML = h;
      $('room-panel').querySelectorAll('button.mv').forEach(function (b) { b.onclick = function () { self.doAction(moveHere[Number(b.dataset.i)]); }; });
      this.renderActions();
    },

    renderActions: function () {
      const v = this.view, self = this;
      const el = $('actions');
      if (!v.private) { el.innerHTML = '<p class="waiting">Observando la partida.</p>'; return; }
      const me = this.mePlayer();
      if (v.ended) { el.innerHTML = '<button id="a-res" style="width:100%">Ver resultados</button>'; $('a-res').onclick = function () { self.showResults(true); }; return; }
      if (v.missionPending) {
        el.innerHTML = v.needMission.indexOf(v.me) !== -1 ? '<button id="a-mis" style="width:100%">Elegir misión</button>' : '<p class="waiting">Esperando a que todos elijan su misión…</p>';
        if ($('a-mis')) $('a-mis').onclick = function () { self.showMissionChoice(true); };
        return;
      }
      if (me.status !== 'active') { el.innerHTML = '<p class="waiting">' + (me.status === 'dead' ? 'Has muerto. Observa cómo termina todo.' : me.status === 'escaped' ? 'Has escapado. Tu destino se decidirá al final.' : 'Duermes en tu cápsula. Tu destino se decidirá al final.') + '</p>'; return; }
      if (v.turn !== v.me) {
        const tp = v.players.find(function (p) { return p.id === v.turn; });
        el.innerHTML = '<p class="waiting">Esperando a ' + esc(tp ? tp.name : '…') + '…' + (me.passed ? '<br>Ya has pasado esta ronda.' : '') + '</p>';
        return;
      }
      const legal = this.legal();
      const sections = [
        ['Combate', function (a) { return a.type === 'shoot' || a.type === 'melee' || (a.type === 'card' && a.special === 'certero') || (a.type === 'item' && a.item === 'bengala'); }],
        ['Movimiento', function (a) { return a.type === 'move' || (a.type === 'card' && (a.special === 'sigilo' || a.special === 'esquivar')); }],
        ['Sala', function (a) { return a.type === 'room' || a.type === 'search' || a.type === 'extinguish' || a.type === 'repair'; }],
        ['Puertas', function (a) { return a.type === 'door' || (a.type === 'card' && a.special === 'remoto'); }],
        ['Objetos', function (a) { return a.type === 'item' && a.item !== 'bengala'; }],
        ['Cartas especiales', function (a) { return a.type === 'card' && ['certero', 'sigilo', 'esquivar', 'remoto'].indexOf(a.special) === -1; }],
        ['Turno', function (a) { return a.type === 'endTurn' || a.type === 'pass'; }]
      ];
      let h = '<div class="paynote">Acciones restantes: <b>' + v.actionsLeft + '</b>. ' +
        (this.selectedCards.length ? 'Pagarás primero con las <b>' + this.selectedCards.length + '</b> carta(s) marcadas.' : 'Toca cartas de tu mano para elegir con cuáles pagar; si no, se usan las básicas.') + '</div>';
      const buttons = [];
      sections.forEach(function (sec) {
        const list = legal.filter(sec[1]);
        if (!list.length) return;
        h += '<h4>' + sec[0] + '</h4>';
        const groups = {};
        const order = [];
        list.forEach(function (a) {
          const key = a.group || ('_' + order.length);
          if (!groups[key]) { groups[key] = []; order.push(key); }
          groups[key].push(a);
        });
        order.forEach(function (key) {
          const arr = groups[key];
          const id = buttons.length; buttons.push(arr);
          const cls = arr[0].type === 'pass' ? 'secondary' : (arr[0].type === 'room' && arr[0].op === 'autodestruccion') || arr[0].op === 'motor-sabotear' ? 'danger' : '';
          if (arr.length > 1 || arr[0].opt) {
            h += '<div class="act"><button class="' + cls + '" data-b="' + id + '">' + esc(arr[0].label) + '<span class="cost">' + costTxt(arr[0]) + '</span></button><select data-s="' + id + '">' +
              arr.map(function (a, i) { return '<option value="' + i + '">' + esc(a.opt || a.label) + '</option>'; }).join('') + '</select></div>';
          } else {
            h += '<div class="act"><button class="' + cls + '" data-b="' + id + '">' + esc(arr[0].label) + '<span class="cost">' + costTxt(arr[0]) + '</span></button></div>';
          }
        });
      });
      el.innerHTML = h;
      el.querySelectorAll('button[data-b]').forEach(function (b) {
        b.onclick = function () {
          const arr = buttons[Number(b.dataset.b)];
          const sel = el.querySelector('select[data-s="' + b.dataset.b + '"]');
          self.doAction(arr[sel ? Number(sel.value) : 0]);
        };
      });
    },

    doAction: function (a) {
      if (!a) return;
      const self = this;
      const go = function () {
        const act = Object.assign({}, a, { pay: self.selectedCards.slice() });
        self.selectedCards = [];
        Sound.play('click');
        self.ctl.act(act);
      };
      if (a.type === 'pass') {
        this.modal('<h2>¿Pasar?</h2><p class="muted">No podrás hacer más acciones hasta la próxima ronda.</p><div class="row buttons"><button class="secondary" id="m-no">Cancelar</button><button id="m-yes">Pasar</button></div>');
        $('m-no').onclick = function () { self.closeModal(); };
        $('m-yes').onclick = function () { self.closeModal(); go(); };
        return;
      }
      if (a.type === 'room' && (a.op === 'autodestruccion' || a.op === 'cirugia' || a.op === 'escapar' || a.op === 'hibernar')) {
        const txt = { autodestruccion: a.label + '. Todos los que sigan a bordo cuando llegue a cero morirán.', cirugia: 'La cirugía causa 1 herida leve y termina tu ronda.', escapar: 'Abandonarás la nave y dejarás de participar.', hibernar: 'Dormirás hasta el final. Tu destino dependerá de los motores y las coordenadas.' }[a.op];
        this.modal('<h2>' + esc(a.label) + '</h2><p class="muted">' + esc(txt) + '</p><div class="row buttons"><button class="secondary" id="m-no">Cancelar</button><button class="danger" id="m-yes">Confirmar</button></div>');
        $('m-no').onclick = function () { self.closeModal(); };
        $('m-yes').onclick = function () { self.closeModal(); go(); };
        return;
      }
      go();
    },

    renderHand: function () {
      const v = this.view, self = this;
      const pv = v.private;
      if (!pv) { $('hand').innerHTML = ''; $('hand-info').textContent = ''; return; }
      $('hand-info').textContent = pv.hand.length + '/' + pv.handSize + ' · mazo ' + pv.deckCount + ' · descarte ' + pv.discardCount + (pv.contamTotal ? ' · ☣ ' + pv.contamTotal + ' contaminación' : '');
      $('hand').innerHTML = pv.hand.length ? pv.hand.map(function (c) {
        const sel = self.selectedCards.indexOf(c.id) !== -1;
        if (c.kind === 'contam') return '<div class="card contam" title="No sirve para pagar. Analízala para saber si está infectada."><div class="cn">☣ Contaminación</div><div class="ct">¿Infectada? Solo un escáner lo sabe.</div><div class="ck">bloquea</div></div>';
        const sp = c.special ? C.SPECIALS[c.special] : null;
        return '<div class="card ' + (sp ? 'special ' : '') + (sel ? 'sel' : '') + '" data-id="' + c.id + '"><div class="cn">' + esc(c.name) + '</div>' +
          '<div class="ct">' + (sp ? esc(sp.text) + (sp.extra ? ' (+' + sp.extra + ' carta)' : '') : 'Carta de acción.') + '</div><div class="ck">' + (sp ? 'especial' : 'básica') + '</div></div>';
      }).join('') : '<p class="muted">Sin cartas en la mano.</p>';
      $('hand').querySelectorAll('.card[data-id]').forEach(function (el) {
        el.onclick = function () {
          const id = el.dataset.id, i = self.selectedCards.indexOf(id);
          if (i === -1) self.selectedCards.push(id); else self.selectedCards.splice(i, 1);
          Sound.play('click');
          self.renderHand(); self.renderActions();
        };
      });
    },

    renderInventory: function () {
      const v = this.view, self = this;
      const me = this.mePlayer(), pv = v.private;
      if (!me || !pv) { $('inventory').innerHTML = '<span class="muted">Sin tripulante.</span>'; return; }
      let ammo = '';
      for (let i = 0; i < me.ammoMax; i++) ammo += '<i class="' + (i < me.ammo ? '' : 'empty') + '"></i>';
      let h = '<div class="weapon">🔫 ' + esc(me.weapon) + ' · ' + me.ammo + '/' + me.ammoMax + '</div><div class="ammo">' + ammo + '</div>';
      h += '<div class="items">' + (me.items.length ? me.items.map(function (k) { return '<span class="item" title="' + esc(C.ITEMS[k].text) + '">' + esc(C.ITEMS[k].name) + '</span>'; }).join('') : '<span class="muted">Inventario vacío</span>') + '</div>';
      if (pv.larva) h += '<div class="lose">🐛 Llevas una larva dentro. Ve a Cirugía.</div>';
      const kn = pv.knowledge, know = [];
      Object.keys(kn.engines).forEach(function (i) { know.push('Motor ' + (Number(i) + 1) + ': ' + (kn.engines[i].ok ? 'funciona' : 'averiado') + ' (r' + kn.engines[i].round + ')'); });
      if (kn.coords) know.push('Rumbo: ' + v.coordNames[kn.coords.value] + ' (r' + kn.coords.round + ')');
      if (know.length) h += '<div class="know">🔒 ' + esc(know.join(' · ')) + '</div>';
      const m = pv.mission;
      h += '<div class="mission-mini" id="inv-mission">🎯 ' + (m ? '<b>' + esc(m.name) + '</b> — ' + esc(m.text) : 'Misiones por elegir: ' + pv.missionOptions.map(function (o) { return '<b>' + esc(o.name) + '</b>'; }).join(' / ')) + '</div>';
      $('inventory').innerHTML = h;
      $('inv-mission').onclick = function () { self.showMissionInfo(); };
    },

    showMissionInfo: function () {
      const pv = this.view.private, self = this;
      const card = function (m) { return '<div class="mission"><div class="set">' + (m.set === 'empresa' ? 'Misión de la empresa' : 'Misión personal') + '</div><div class="mn">' + esc(m.name) + '</div><div>' + esc(m.text) + '</div></div>'; };
      this.modal('<h2>Tu misión secreta</h2>' + (pv.mission ? '<div class="missions" style="grid-template-columns:1fr">' + card(pv.mission) + '</div>' :
        '<p class="muted">Elegirás una de estas dos en el primer encuentro con un intruso:</p><div class="missions">' + pv.missionOptions.map(card).join('') + '</div>') +
        '<p class="small muted">Para ganar debes cumplir tu misión y sobrevivir (en una cápsula de escape o hibernando cuando la nave salte).</p><div class="row buttons"><button id="m-close">Cerrar</button></div>');
      $('m-close').onclick = function () { self.closeModal(); };
    },

    showMissionChoice: function (force) {
      if (this.missionModalOpen && !force) return;
      const pv = this.view.private, self = this;
      this.modal('<h2>Primer encuentro</h2><p class="muted">Elige en secreto tu misión definitiva. La otra se destruye sin revelarse.</p><div class="missions">' +
        pv.missionOptions.map(function (m, i) { return '<div class="mission" data-i="' + i + '"><div class="set">' + (m.set === 'empresa' ? 'Misión de la empresa' : 'Misión personal') + '</div><div class="mn">' + esc(m.name) + '</div><div>' + esc(m.text) + '</div></div>'; }).join('') + '</div>');
      this.missionModalOpen = true;
      document.querySelectorAll('#modal .mission').forEach(function (el) {
        el.onclick = function () { self.closeModal(); self.ctl.act({ type: 'chooseMission', idx: Number(el.dataset.i) }); };
      });
    },

    showResults: function (force) {
      const v = this.view, self = this;
      if (this.resultsShown && !force) return;
      this.resultsShown = true;
      const rv = v.reveal || {};
      const rows = (v.results || []).map(function (r) {
        return '<tr><td>' + img('characters', r.char) + ' <b>' + esc(r.name) + '</b></td><td><b>' + esc(r.mission.name) + '</b><br><span class="muted small">' + esc(r.mission.text) + '</span></td>' +
          '<td>' + (r.done ? '<span class="win">✔ Cumplida</span>' : '<span class="lose">✘ Fallida</span>') + '</td>' +
          '<td>' + (r.survived ? '<span class="win">Sobrevive</span><br><span class="small muted">' + esc(r.how || '') + '</span>' : '<span class="lose">Muere</span><br><span class="small muted">' + esc(r.cause || '') + '</span>') + '</td>' +
          '<td>' + (r.win ? '<span class="win">🏆 GANA</span>' : '<span class="lose">Pierde</span>') + '</td></tr>';
      }).join('');
      const eng = (rv.engines || []).map(function (ok, i) { return 'Motor ' + (i + 1) + ': ' + (ok ? 'funciona' : 'averiado'); }).join(' · ');
      this.modal('<h2>Fin de la partida</h2><p class="muted">' + esc(rv.destroyCause ? 'La nave fue destruida: ' + rv.destroyCause + '.' : 'La nave completó el salto.') + '<br>' + esc(eng) + ' · Rumbo: ' + esc(v.coordNames[rv.coords] || '?') +
        ' · Señal: ' + (v.ship.signalSent ? 'enviada' : 'no enviada') + ' · Huevos restantes: ' + v.ship.eggs + '</p>' +
        '<table class="results"><thead><tr><th>Tripulante</th><th>Misión</th><th></th><th>Destino</th><th>Resultado</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<div class="row buttons"><button class="secondary" id="m-board">Ver el tablero</button><button id="m-menu">Volver al menú</button></div>');
      $('m-board').onclick = function () { self.closeModal(); };
      $('m-menu').onclick = function () { self.closeModal(); self.ctl.quit(true); };
    },

    howtoHTML: function () {
      return '<h2>Cómo jugar a Deriva Negra</h2>' +
        '<p>Despiertas de la hibernación en una nave dañada e infestada. Cada tripulante recibe dos misiones secretas y, en el <b>primer encuentro</b> con un intruso, elige una. <b>Para ganar hay que cumplir la misión y sobrevivir.</b> Pueden ganar varios, uno o ninguno.</p>' +
        '<h3>Ronda</h3><ol><li>Todos roban hasta tener 5 cartas.</li><li>Por turnos, cada jugador hace hasta <b>2 acciones</b> y cede el turno. Se repite hasta que todos hayan <b>pasado</b>.</li><li>Fase de la nave: avanza el reloj y la autodestrucción, atacan los intrusos, quema el fuego, se roba un evento (mueve a los intrusos por el pasillo indicado) y se extrae una ficha de la bolsa.</li></ol>' +
        '<h3>Acciones (se pagan descartando cartas)</h3><ul><li>Moverse: 1 · Usar la sala: 2 (inspeccionar: 1) · Disparar: 1 + 1 bala · Cuerpo a cuerpo: 1 (te contamina y, si fallas, herida grave) · Buscar: 1 · Puerta: 1 · Apagar fuego: 1 · Reparar avería: 2 · Objetos: 0.</li><li>Las cartas especiales de tu tripulante se juegan como acción.</li><li>Las cartas de contaminación ocupan la mano y no sirven para pagar.</li></ul>' +
        '<h3>Ruido</h3><p>Al entrar en una sala sin nadie se tira el dado de ruido: un número marca ruido en ese pasillo; si ya lo tenía, aparece un intruso. «Peligro» atrae a los intrusos vecinos. «Silencio» no hace nada. Si un intruso aparece y tienes menos cartas en la mano que su número de sorpresa, te ataca al instante.</p>' +
        '<h3>Intrusos</h3><p>Larvas, Acechadores y la Matriarca. No tienen barra de vida: al herirlos se roba una carta de resistencia; mueren si sus heridas igualan o superan ese valor. Huir de una sala con intrusos provoca sus ataques.</p>' +
        '<h3>Heridas e infección</h3><p>Tres leves forman una grave. Con tres graves, la siguiente herida mata. Las graves tienen penalización según la parte del cuerpo. Analiza tu contaminación (Laboratorio o escáner): una carta infectada te implanta una larva; una segunda infección con larva te mata. Cirugía la extrae.</p>' +
        '<h3>Cómo sobrevivir</h3><ul><li><b>Cápsulas de escape</b> (Evacuación A/B): se desbloquean con la primera muerte o con la autodestrucción.</li><li><b>Hibernación</b>: disponible en la zona azul del reloj. Solo sobrevives si al saltar funcionan al menos 2 de 3 motores y el rumbo es la Tierra.</li><li>Quien siga despierto en la nave cuando el reloj llegue a cero muere en el salto. La autodestrucción mata a todos los que sigan a bordo.</li><li>Al final, los supervivientes con contaminación infectada pueden morir.</li></ul>' +
        '<h3>Traición</h3><p>No se puede atacar a otro tripulante, pero sí cerrar puertas, sabotear motores, cambiar el rumbo, activar la autodestrucción, huir solo… y mentir.</p>' +
        '<h3>Modos</h3><ul><li><b>Local</b>: un dispositivo; aparece una cortina entre jugadores para ocultar la información privada.</li><li><b>P2P</b>: el Host crea una invitación por jugador; cada invitado pega el código y devuelve una respuesta. Todo se ejecuta en el navegador del Host.</li></ul>';
    }
  };

  function prevRoom(v, id) { const p = v.players.find(function (x) { return x.id === id; }); return p ? p.room : null; }
  function costTxt(a) { if (a.type === 'card') return 'esta carta' + (a.cost ? ' +' + a.cost : ''); return a.cost ? '🂠×' + a.cost : 'gratis'; }

  DN.UI = UI;
})(typeof window !== 'undefined' ? window : globalThis);
