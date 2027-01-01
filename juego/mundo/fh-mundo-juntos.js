/* Lumen · jugar juntos — varios teléfonos en el mismo mapa.
 * Cada quien mueve solo a su personaje y manda solo lo suyo: dónde está y qué hace, y nada si no cambió. El mapa no viaja; todos lo traen.
 * No sabe por dónde viajan los mensajes: recibe una «sala» con emit, on, presence, peers, onPeers, connected y onConnection.
 * Hoy la sala es la de una página privada; una conexión directa entre teléfonos cabe aquí si ofrece esas mismas funciones. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoJuntos = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {round, min, max, abs, hypot, sin, cos, atan2, PI} = Math, lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => max(a, min(b, v));
  // Un lugar viaja como número: los escritos a mano por su sitio en la lista, y las villas generadas por su receta, de 100 en adelante.
  const Aldea = () => typeof module === 'object' && module.exports ? require('./fh-mundo-aldea.js') : globalThis.FHMundoAldea, placeNo = tag => { const k = MAPS.indexOf(tag), c = k < 0 ? Aldea()?.code(tag) ?? -1 : -1; return k >= 0 ? k : c >= 0 ? c + 100 : 0; }, placeId = n => MAPS[n] || (n >= 100 && Aldea()?.decode(n - 100)) || null;
  const MODES = ['ground', 'air', 'climb', 'hang', 'ladder', 'swim', 'script', 'door', 'rest', 'mounted'], MAPS = ['odhar', 'villa', 'puerto', 'campo'], SKIES = ['auto', 'clear', 'cloudy', 'rain', 'storm', 'snow', 'fog'];
  // BEAT: cada cuánto se manda si algo cambió. ALIVE: aviso de que se sigue aquí. DELAY: cuánto se dibuja tarde para que el paso salga parejo. En ms.
  const AIRS = ['paso', 'trote', 'galope'];
  const BEAT = 100, ALIVE = 2500, DELAY = 160, QUIET = 7000, LOST = 25000, JUMP = 6, FAR = 1e6;
  const bytes = o => new TextEncoder().encode(JSON.stringify(o)).length;
  const turn = d => (((d % (2 * PI)) + 3 * PI) % (2 * PI)) - PI;

  // ---- lo que viaja: una lista de enteros. Metros en centímetros, giros en centésimas de radián.
  function pack(me, {tag = 'odhar', lamp = false, time = 0, horse = -1} = {}) {
    const r = me.rest, out = [round(time), placeNo(tag), round(me.pos[0] * 100), round((me.pos[1] - (me.lift || 0)) * 100), round(me.pos[2] * 100), round(turn(me.yaw) * 100), max(0, MODES.indexOf(me.mode)), round((me.speed || 0) * 10), round((me.crouch || 0) * 10), round((me.prone || 0) * 10), round((me.slim || 0) * 10), round((me.draw || 0) * 10), lamp ? 1 : 0];
    if (r) out.push(r.seat.kind === 'acuesta' ? 1 : 0, r.seat.floor ? 1 : 0, round((r.seat.h || 0) * 100), round((r.k || 0) * 10), round((r.b || 0) * 10));
    // A caballo viaja también el caballo: cuál es, dónde pisa, hacia dónde mira y a qué aire va.
    const h = me.mode === 'mounted' && horse >= 0 && me.mount; if (h) out.push(horse, round(h.center[0] * 100), round(h.horseY * 100), round(h.center[1] * 100), round(turn(h.yaw) * 100), round(h.blend * 10), max(0, AIRS.indexOf(h.gait)) + (h.reversing ? 4 : 0) + (h.side < 0 ? 8 : 0));
    return out;
  }
  // Lo que llega viene de otro aparato: si no tiene la forma esperada, se ignora entero.
  function unpack(a) {
    if (!Array.isArray(a) || ![13, 18, 20].includes(a.length) || !a.every(v => Number.isFinite(v) && abs(v) < (1e11)) || abs(a[2]) > FAR || abs(a[3]) > FAR || abs(a[4]) > FAR || !MODES[a[6]] || !placeId(a[1])) return null;
    const u = v => clamp(v / 10, 0, 1), s = {t: a[0], map: placeId(a[1]), pos: [a[2] / 100, a[3] / 100, a[4] / 100], yaw: turn(a[5] / 100), mode: MODES[a[6]], speed: clamp(a[7] / 10, 0, 30), crouch: u(a[8]), prone: u(a[9]), slim: u(a[10]), draw: u(a[11]), lamp: !!a[12]};
    if (s.mode === 'rest') { if (a.length !== 18) return null; s.rest = {seat: {kind: a[13] ? 'acuesta' : 'sienta', floor: !!a[14], h: clamp(a[15] / 100, 0, 3)}, k: u(a[16]), b: u(a[17])}; }
    if (s.mode === 'mounted' && a.length === 20) { if (a[13] < 0 || a[13] % 1 || !AIRS[a[19] & 3] || [14, 15, 16].some(i => abs(a[i]) > FAR)) return null; s.ride = {n: a[13], pos: [a[14] / 100, a[15] / 100, a[16] / 100], yaw: turn(a[17] / 100), k: u(a[18]), gait: AIRS[a[19] & 3], back: !!(a[19] & 4), side: a[19] & 8 ? -1 : 1}; }
    return s;
  }
  // La ficha: solo lo que hace falta para dibujar y nombrar a alguien. Va una vez, no en cada paso.
  const WORDS = ['name', 'classId', 'speciesId', 'subraceId', 'ancestry', 'body', 'armorId', 'weaponId', 'style', 'seed', 'nativa', 'piezas'], NUMBERS = ['str', 'dex', 'con', 'int', 'wis', 'cha', 'prof', 'speed', 'again', 'tint', 'level'], MOST = 3600, FACTS = 24, SAYS = 320;
  function ficha(h, MOST_ = MOST) {
    const o = {}; for (const k of WORDS) if (typeof h?.[k] === 'string' && h[k]) o[k] = h[k].slice(0, 48); for (const k of NUMBERS) if (Number.isFinite(h?.[k])) o[k] = clamp(h[k], -1e9, 1e9); for (const k of ['fem', 'plain', 'suelto', 'shield', 'atras', 'sincasco']) if (typeof h?.[k] === 'boolean') o[k] = h[k]; if (typeof h?.shield === 'string') o.shield = h.shield.slice(0, 48);
    o.name = (o.name || 'Alguien').replace(/[\u0000-\u001f\u007f]/g, ''); if (typeof h?.seed === 'number') o.seed = h.seed;
    for (const k of ['wearing', 'look', 'outfit']) if (h?.[k] && typeof h[k] === 'object') { if (bytes(h[k]) + bytes(o) < MOST_) o[k] = JSON.parse(JSON.stringify(h[k])); }
    if (Array.isArray(h?.prendas) && h.prendas.length) o.prendas = h.prendas.filter(p => typeof p === 'string').slice(0, 9).map(p => p.slice(0, 24));
    return o;
  }
  // Quien va solo a mirar lleva su ficha en cada paso: más delgada, para que quepa junto con lo demás.
  const THIN = 1500;
  const mark = o => { let n = 2166136261; for (const c of JSON.stringify(o)) n = Math.imul(n ^ c.codePointAt(0), 16777619); return (n >>> 0).toString(36); };

  /* El camino de alguien: guarda sus últimos avisos y dice dónde iba hace un instante. Los relojes de dos teléfonos no coinciden:
   * se toma como cero el aviso que menos tardó en llegar, y se espera un poco más si la red anda a saltos. */
  function track() {
    const list = []; let zero = Infinity, late = 0, heard = -1e9;
    return {
      get heard() { return heard; }, get late() { return late; }, get last() { return list[list.length - 1] || null; },
      push(s, now) {
        const top = list[list.length - 1]; if (top && s.t <= top.t) { if (s.t < top.t - 5000) { list.length = 0; zero = Infinity; late = 0; } else { heard = now; return false; } }
        const lag = now - s.t; zero = min(zero + 2, lag); late = max(late * .95, lag - zero); heard = now;
        // Quieto no manda nada: al volver a andar, el paso empieza ahora y no desde que se detuvo.
        if (top && s.t - top.t > BEAT * 3) list.push({...top, t: s.t - BEAT}); list.push(s); if (list.length > 24) list.splice(0, list.length - 24); return true;
      },
      at(now) {
        if (!list.length) return null; const t = now - zero - clamp(DELAY, late + BEAT * .6, 600), n = list.length; if (t >= list[n - 1].t) return {...list[n - 1], rise: 0, held: t - list[n - 1].t};
        let i = n - 1; while (i > 0 && list[i - 1].t > t) i--; if (!i) return {...list[0], rise: 0, held: 0}; const a = list[i - 1], b = list[i], d = [0, 1, 2].map(j => b.pos[j] - a.pos[j]);
        if (a.map !== b.map || hypot(...d) > JUMP) return {...b, rise: 0, held: 0}; const k = (t - a.t) / (b.t - a.t), m = n => lerp(a[n], b[n], k);
        return {...(k < .5 && a.mode !== b.mode ? a : b), t, pos: a.pos.map((v, j) => v + d[j] * k), yaw: turn(a.yaw + turn(b.yaw - a.yaw) * k), speed: m('speed'), ...(a.ride && b.ride && a.ride.n === b.ride.n && {ride: {...b.ride, pos: a.ride.pos.map((v, j) => lerp(v, b.ride.pos[j], k)), yaw: turn(a.ride.yaw + turn(b.ride.yaw - a.ride.yaw) * k), k: lerp(a.ride.k, b.ride.k, k)}}), crouch: m('crouch'), prone: m('prone'), slim: m('slim'), draw: m('draw'), rise: d[1] / ((b.t - a.t) / 1000), held: 0};
      }
    };
  }
  // Pasa ese instante al cuerpo que lo representa aquí. Nadie calcula su física: ya la calculó su teléfono.
  // horse: el caballo de este mapa que trae, si se pudo tomar; seat: dónde va la silla.
  function follow(w, s, space, dt, horse = null, seat = null) {
    const f = [sin(s.yaw), 0, cos(s.yaw)], floor = space.floorAt(s.pos[0], s.pos[2], s.pos[1] + .35), high = s.pos[1] - floor.y; let mode = s.mode;
    if (mode === 'script' || mode === 'door' || mode === 'mounted' && !horse) mode = high > .3 ? 'air' : 'ground';
    if (mode === 'ladder') { let best = null, k = 1.6; for (const l of space.ladders || []) { const d = hypot(l.at[0] - s.pos[0], l.at[1] - s.pos[2]); if (d < k && s.pos[1] > l.y0 - 1 && s.pos[1] < l.y1 + 1) { best = l; k = d; } } if (best) w.ladder = best; else mode = 'climb'; }
    w.pos = [...s.pos]; w.yaw = s.yaw; w.lift = 0; w.mode = mode; w.speed = s.speed; w.floor = floor; w.vel = [f[0] * s.speed, mode === 'air' ? s.rise : 0, f[2] * s.speed]; w.crouch = s.crouch; w.prone = s.prone; w.lying = s.prone > .5; w.slim = s.slim; w.draw = w.armed ? s.draw : 0; w.drawn = w.draw > .5; w.script = null; w.task = null;
    w.rest = mode === 'rest' ? {...s.rest, a: undefined} : null; if (mode === 'climb' || mode === 'hang' || mode === 'ladder') { w.wall = {n: [-f[0], 0, -f[2]]}; w.move = [0, s.rise]; w.armful = w.height * .3; w.beat = (w.beat || 0) + abs(s.rise) * dt / w.armful; }
    if (mode === 'mounted') { const r = s.ride; w.drawn = false; w.draw = 0; w.floor = {y: horse.y, n: [0, 1, 0], s: null}; w.mount = {blend: r.k, seatY: r.pos[1] + seat.y, seatZ: seat.z, horseScale: seat.scale, horseY: r.pos[1], center: [horse.x, horse.z], yaw: horse.yaw, gait: r.gait, speed: s.speed, reversing: r.back, phase: 'montado', side: r.side, saddle: seat.saddle, rise: seat.rise}; } else delete w.mount;
    return w;
  }

  /* La partida en común. room: por dónde viajan los mensajes. Un compañero es {id, ficha, mark, track, state, paused}. */
  function session(room, {now = () => performance.now(), stamp = () => Date.now(), set = (f, t) => setInterval(f, t), clear = t => clearInterval(t)} = {}) {
    const born = stamp(), start = now(), mates = new Map(), stats = {sent: 0, bytes: 0, heard: 0, since: now()}, offs = []; let self = null, mine = null, mineMark = '', state = null, key = '', at = -1e9, air = null, paused = false, dead = false, linked = !!room.connected?.(), hung = null, change = () => {}, asked = new Map(), told = -1e9, owed = false, mute = false, want = '', closed = false;
    const mate = id => { let m = mates.get(id); if (!m) mates.set(id, m = {id, ficha: null, mark: '', want: '', track: track(), paused: false, born: Infinity, air: null, seen: now()}); return m; };
    /* Lo que alguien cambió en el mundo y ya quedó así: una puerta, un encuentro resuelto. Gana lo último que se hizo, y el orden lo da una cuenta que todos llevan, no el reloj.
     * Cada quien manda lo suyo hasta que quien entró primero lo repite; él manda todo, para quien llegue después. */
    const mineKey = 'j' + born.toString(36), facts = new Map(); let herdSent = null; let vitalSent = '', tally = 0, factSent = '', factAt = -1e9, war = null, talk = null;
    const newer = (n, by, f) => !f || n > f.n || n === f.n && by < f.by;
    // Lo que le contesta un vecino a alguien: quién es, cómo le dice y qué dijo. Si no tiene esa forma, se ignora.
    const heardSay = g => Array.isArray(g) && g.length === 3 && g.every(v => typeof v === 'string') && g[0].length <= 60 && g[1].length <= 60 && g[2] && g[2].length <= SAYS ? {id: g[0], who: g[1], text: g[2]} : null; let spoke = null;
    function hearFacts(m, list) { m.facts = new Map(); if (!Array.isArray(list)) return; for (const f of list.slice(0, FACTS)) { if (!Array.isArray(f) || typeof f[0] !== 'string' || f[0].length > 40 || !Number.isSafeInteger(f[2]) || f[2] < 1 || typeof f[3] !== 'string' || JSON.stringify(f[1])?.length > 60) continue; const [k, v, n, by] = f; m.facts.set(k, n); tally = max(tally, n); if (newer(n, by, facts.get(k))) facts.set(k, {v, n, by}); } }
    function shareFacts() {
      if (dead || now() - factAt < BEAT - 4) return; let h = null; for (const m of mates.values()) if (before(m) && !gone(m) && (!h || older(m, h) < 0)) h = m;
      const list = [...facts].filter(([k, f]) => !h || f.by === mineKey && !(h.facts?.get(k) >= f.n)).sort((a, b) => b[1].n - a[1].n).slice(0, FACTS).map(([k, f]) => [k, f.v, f.n, f.by]), text = JSON.stringify(list); if (text === factSent || !list.length && !factSent) return; factSent = list.length ? text : ''; factAt = now(); push({f: list.length ? list : null});
    }
    const count = o => { stats.sent++; stats.bytes += bytes(o); };
    // La sala no acepta más de 4096 bytes por aparato y, si se pasa, pierde el aviso entero. Antes se suelta lo que se vuelve a mandar solo o se puede recortar.
    const ROOM = 4096, CUTS = [['g', () => null], ['D', d => d.x?.length ? {...d, x: d.x.slice(-1)} : d], ['f', f => f.slice(0, 12)], ['F', () => null], ['B', () => null]];
    const push = patch => {
      const merge = () => { const o = {...hung, ...patch}; for (const k in o) if (o[k] === null) delete o[k]; return o; }; let next = merge();
      for (const [k, cut] of CUTS) { if (bytes(next) <= ROOM) break; if (next[k]) { patch = {...patch, [k]: cut(next[k])}; next = merge(); } }
      hung = next; count(hung); return room.presence(patch).catch(error => { if (/revoked|not_granted|capability/.test(error?.code || '')) fail(error.code); }); };
    const fail = code => { if (dead) return; dead = code || true; linked = false; change(); };
    // La ficha se avisa a quien va llegando. Si la página no deja mandar avisos, va junto con el paso.
    function tell() { owed = false; if (!mine || dead) return; if (now() - told < 400) { owed = true; return; } told = now(); if (mute) return; const o = {m: mineMark, h: mine}; count(o); Promise.resolve(room.emit('ficha', o)).catch(error => { if (error?.code === 'not_permitted') { mute = true; push({F: ficha(mine, THIN)}); } }); }
    function learn(m, data, id) { const h = data && typeof data === 'object' ? ficha(data) : null; if (!h || typeof id !== 'string' || m.mark === id) return; m.ficha = h; m.mark = id; change(); }
    function hear(p) {
      const v = p.presence || {}, m = mate(p.peer), was = m.paused, knew = m.want; if (typeof v.m === 'string') m.want = v.m.slice(0, 12); m.paused = !!v.z; if (m.rawFacts !== v.f) { m.rawFacts = v.f; hearFacts(m, v.f); } m.vital = Array.isArray(v.h) && v.h.length === 4 && v.h.every(Number.isFinite) ? v.h : null; m.war = v.D && typeof v.D === 'object' ? v.D : null; m.bag = v.B && typeof v.B === 'object' ? v.B : null; m.talk = typeof v.y === 'string' ? v.y : null; m.herd = Array.isArray(v.g) ? v.g : null; if (m.rawSaid !== v.g) { m.rawSaid = v.g; m.said = heardSay(v.g); } if (Array.isArray(v.q) && v.q.includes(self) && m.last !== p) tell(); if (Number.isFinite(v.b)) m.born = v.b; if (Array.isArray(v.c) && Number.isFinite(v.c[0])) m.air = {minute: v.c[0], kind: SKIES[v.c[1]] || 'auto'};
      if (v.F && m.mark !== m.want) learn(m, v.F, m.want); const s = unpack(v.e); if (s) { stats.heard++; if (m.track.push(s, now())) m.seen = now(); else if (!m.track.last) m.seen = now(); } if (was !== m.paused || knew !== m.want) change();
    }
    offs.push(room.onPeers(({peers, joined, left}) => {
      const own = peers.find(p => p.sameTab); if (own) self = own.peer; let fresh = false; for (const p of joined) if (!p.sameTab && p.kind !== 'agent') { fresh = true; mate(p.peer); } for (const p of peers) if (!p.sameTab && p.kind !== 'agent') { const m = mate(p.peer); if (m.last !== p) { hear(p); m.last = p; } }
      for (const p of left) if (mates.delete(p.peer)) { asked.delete(p.peer); change(); } if (fresh) { change(); tell(); }
    }, e => fail(e?.code)));
    offs.push(room.on('ficha', m => { if (m.sameTab || m.kind === 'agent') return; stats.heard++; learn(mate(m.peer), m.data?.h, m.data?.m); }, e => fail(e?.code)));
    offs.push(room.on('pide', m => { if (!m.sameTab && m.data?.a === self) tell(); }, e => fail(e?.code)));
    if (room.onConnection) offs.push(room.onConnection(v => { linked = v; change(); }, e => fail(e?.code)));
    // Los avisos se pueden perder: si falta la ficha de alguien, se le pide otra vez.
    const timer = set(() => {
      if (dead) return; if (owed) tell(); const t = now(), miss = [...mates.values()].filter(m => m.want && m.want !== m.mark); for (const m of miss) if (!mute && t - (asked.get(m.id) ?? -1e9) > 2000) { asked.set(m.id, t); const o = {a: m.id}; count(o); Promise.resolve(room.emit('pide', o)).catch(error => { if (error?.code === 'not_permitted') mute = true; }); }
      // Quien entró solo a mirar no puede mandar avisos: lo que le falta lo pide en su propio paso.
      if (mute) { const k = miss.map(m => m.id).slice(0, 8).join(); if (k !== want || k && t - told > 2000) { want = k; told = t; push({q: k ? k.split(',') : null}); } }
      shareFacts(); if (state && t - at > ALIVE) send(true);
    }, 700);
    function send(force = false) {
      const t = now(); if (!state || dead || !force && t - at < BEAT - 4) return false; const k = state.slice(1).join() + '|' + (air ? air.join() : ''); if (!force && k === key) return false;
      const e = [round(t - start), ...state.slice(1)]; at = t; key = k; push({e, ...(air && {c: air})}); return true;
    }
    // El orden en que abrieron la página, igual para todos: de ahí salen los lugares, los nombres repetidos y quién lleva el clima.
    const before = m => m.born < born || m.born === born && m.id < self, older = (a, b) => a.born - b.born || (a.id < b.id ? -1 : 1);
    const gone = m => !m.paused && now() - max(m.track.heard, m.seen) > LOST; push({b: born});
    return {
      before, get rank() { let n = 0; for (const m of mates.values()) if (before(m)) n++; return n; }, get players() { return [...mates.values()].filter(m => m.want && !gone(m)); },
      // Dos con el mismo personaje: el primero conserva el nombre y los demás llevan número. Sin m, el propio.
      label(m = null) { const h = m ? m.ficha : mine; if (!h) return 'Alguien'; let n = 1; for (const o of mates.values()) if (o !== m && o.ficha?.name === h.name && (m ? older(o, m) < 0 : before(o))) n++; if (m && mine?.name === h.name && !before(m)) n++; return n > 1 ? `${h.name} ${n}` : h.name; },
      get id() { return self; }, get linked() { return linked && !dead; }, get dead() { return dead; }, get stats() { return stats; }, get born() { return born; }, mates,
      set onchange(f) { change = f || (() => {}); },
      // Quien entró primero lleva el clima. La hora es la del que va más adelante: el reloj de nadie regresa.
      get host() { return [...mates.values()].filter(m => before(m) && !gone(m)).sort(older)[0] || null; },
      get key() { return mineKey; }, keyOf: m => 'j' + (m.born === Infinity ? 0 : m.born).toString(36), facts,
      fact(k, v) { facts.set(k, {v, n: ++tally, by: mineKey}); shareFacts(); },
      // Cómo anda el cuerpo (PG, máximo, CA y si trae arma), la pelea que lleva este aparato y con quién habla antes de pelear.
      vital(v) { const s = v.join(); if (s === vitalSent || dead) return; vitalSent = s; push({h: v}); }, war(s) { if (s === null && !war) return; war = s; if (s?.x && bytes({...hung, D: s}) > 3800) s = {...s, x: s.x.slice(-2)}; push({D: s}); }, get fighting() { return !!war; }, say(g) { const s = g ? g.map((v, i) => String(v).slice(0, i === 2 ? SAYS : 60)) : null, k = s?.join('|') || null; if (k === spoke || dead) return; spoke = k; push({g: s}); }, talk(id) { if (id === talk) return; talk = id; push({y: id}); },
      wear(h) { const o = ficha(h), id = mark(o); if (id === mineMark) return; mine = o; mineMark = id; told = -1e9; push({m: id, ...(mute && {F: ficha(mine, THIN)})}); tell(); },
      move(me, more) { state = pack(me, more); shareFacts(); return send(); },
      // Los animales de la granja: los mueve quien entró primero a este lugar y los demás ven lo mismo.
      herd(v) { const s = v && JSON.stringify(v); if (s === herdSent || dead) return; herdSent = s; push({g: v}); },
      sky(minute, kind) { air = [Math.floor(minute), max(0, SKIES.indexOf(kind))]; },
      // Lo de las mochilas (fh-mundo-ajena): la propia en el suelo, lo que se pide y lo que se contesta.
      bag(v) { if (!dead) push({B: v}); },
      pause(v) { if (paused === !!v || dead) return; paused = !!v; push({z: paused ? 1 : null}); if (!paused) send(true); },
      status(m) { return m.paused ? 'pausa' : now() - max(m.track.heard, m.seen) > QUIET ? 'mudo' : m.track.last ? 'aqui' : 'llega'; },
      gone,
      close() { if (closed) return; closed = true; clear(timer); for (const f of offs) f?.(); mates.clear(); }
    };
  }
  /* La sala puede tardar en abrir, o no abrir nunca. Mientras, se juega: lo propio se guarda y se manda al llegar.
   * wait: una promesa con la sala, o con null si esta página no puede tenerla. */
  function later(wait) {
    let room = null, over = false, mine = {}; const queue = [], bad = [], gone = {code: 'not_granted', message: 'Sin sala'};
    const hook = (name, args) => { let off = null, dead = false; const onError = args[args.length - 1]; if (over) queueMicrotask(() => onError?.(gone)); else if (room) off = room[name](...args); else { queue.push(() => { if (!dead) off = room[name](...args); }); bad.push(() => { if (!dead) onError?.(gone); }); } return () => { dead = true; off?.(); }; };
    Promise.resolve(wait).catch(() => null).then(r => { if (!r) { over = true; for (const f of bad) f(); return; } room = r; for (const f of queue) f(); if (Object.keys(mine).length) Promise.resolve(room.presence(mine)).catch(() => {}); });
    return {connected: () => !!room?.connected(), peers: () => room ? room.peers() : [], on: (...a) => hook('on', a), onPeers: (...a) => hook('onPeers', a), onConnection: (...a) => hook('onConnection', a),
      emit: (k, d) => room ? room.emit(k, d) : over ? Promise.reject(gone) : Promise.resolve(), presence(patch) { if (room) return room.presence(patch); if (over) return Promise.reject(gone); for (const k in patch) if (patch[k] === null) delete mine[k]; else mine[k] = patch[k]; return Promise.resolve(); }};
  }
  let current = null; return {placeNo, placeId, BEAT, ALIVE, DELAY, QUIET, LOST, MAPS, MODES, SKIES, pack, unpack, ficha, mark, track, follow, session, later, open(room, more) { current?.close(); return current = session(room, more); }, get session_() { return current; }};
});
