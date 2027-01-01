/* Lumen · jugar juntos: lo que viaja entre teléfonos, cómo se suaviza el paso y qué pasa cuando la red falla. */
const test = require('node:test'), assert = require('node:assert/strict'), J = require('../juego/mundo/fh-mundo-juntos.js');
const body = more => ({pos: [1.234, 0, -5.678], yaw: .5, mode: 'ground', speed: 1.4, crouch: 0, prone: 0, slim: 0, draw: 0, lift: 0, rest: null, ...more});
// Una sala de mentira con la forma de la real y el reloj en la mano.
function hall() {
  let t = 0; const all = new Map(), timers = [];
  function enter(id) {
    const p = {id, on: {ficha: [], pide: []}, peers: [], conn: [], presence: {}, linked: true, deny: false}; all.set(id, p); const view = q => ({peer: q.id, sameTab: q === p, isMe: true, kind: 'viewer', presence: q.presence});
    p.seen = new Map([...all.values()].map(q => [q.id, view(q)])); p.fire = c => { for (const f of p.peers) f({peers: [...p.seen.values()], joined: [], left: [], updated: [], ...c}); };
    for (const q of all.values()) if (q !== p) { const v = {...view(p), sameTab: false}; q.seen.set(id, v); q.fire({joined: [v]}); }
    p.room = {connected: () => p.linked, peers: () => [...p.seen.values()], on: (k, f) => { p.on[k].push(f); return () => {}; }, onConnection: f => { p.conn.push(f); return () => {}; },
      onPeers: f => { p.peers.push(f); f({peers: [...p.seen.values()], joined: [...p.seen.values()], left: [], updated: []}); return () => {}; },
      emit: (topic, data) => { if (p.deny) return Promise.reject({code: 'not_permitted'}); assert.ok(JSON.stringify(data).length <= 4096); if (!p.lose) for (const q of all.values()) if (q !== p) for (const f of q.on[topic]) f({...view(p), sameTab: false, topic, data: JSON.parse(JSON.stringify(data))}); return Promise.resolve(); },
      presence: patch => { p.presence = {...p.presence, ...patch}; for (const k in p.presence) if (p.presence[k] === null) delete p.presence[k]; assert.ok(JSON.stringify(p.presence).length <= 4096); for (const q of all.values()) if (q !== p) { const v = {...view(p), sameTab: false}; q.seen.set(id, v); q.fire({updated: [v]}); } return Promise.resolve(); }};
    p.leave = () => { all.delete(id); for (const q of all.values()) { const v = q.seen.get(id); q.seen.delete(id); q.fire({left: [v]}); } }; return p;
  }
  return {enter, clock: {now: () => t, stamp: () => t, set: f => { timers.push(f); return f; }, clear: f => timers.splice(timers.indexOf(f), 1)}, pass(ms) { for (const end = t + ms; t < end;) { t += 50; if (t % 700 === 0) for (const f of [...timers]) f(); } }};
}

test('lo que viaja ocupa poco y regresa igual', () => {
  const a = J.pack(body({crouch: .8, draw: 1}), {tag: 'odhar', lamp: true}), s = J.unpack(JSON.parse(JSON.stringify(a)));
  assert.ok(JSON.stringify(a).length < 80); assert.deepEqual(s.pos, [1.23, 0, -5.68]); assert.equal(s.map, 'odhar'); assert.equal(s.mode, 'ground'); assert.equal(s.crouch, .8); assert.equal(s.lamp, true);
  const r = J.unpack(J.pack(body({mode: 'rest', rest: {k: 1, b: .5, seat: {kind: 'sienta', floor: true, h: .1}}}), {tag: 'villa'})); assert.deepEqual(r.rest, {seat: {kind: 'sienta', floor: true, h: .1}, k: 1, b: .5});
});
test('un aviso torcido se ignora entero', () => {
  const ok = J.pack(body(), {}); for (const bad of [null, 'x', [], ok.slice(1), [...ok, 1], ok.map(String), ok.with(6, 99), ok.with(1, -1), ok.with(2, NaN), ok.with(2, 1e9), ok.with(6, J.MODES.indexOf('rest'))]) assert.equal(J.unpack(bad), null);
});
test('la ficha solo lleva lo que se usa para dibujar', () => {
  const f = J.ficha({name: 'Edda\n<b>', classId: 'wizard', hp: 9, base: {}, str: 8, look: {a: 1}, outfit: {x: 'y'.repeat(9000)}, __proto__: {mal: 1}}); assert.deepEqual(f, {name: 'Edda<b>', classId: 'wizard', str: 8, look: {a: 1}}); assert.equal(J.ficha(null).name, 'Alguien');
});
test('el paso sale parejo aunque la red ande a saltos', () => {
  const k = J.track(); let worst = 0, last = null; const lag = [40, 160, 60, 190, 50, 120, 90, 180]; const mail = Array.from({length: 40}, (_, i) => ({at: i * 100 + 5000 + lag[i % 8], s: J.unpack(J.pack(body({pos: [i * .14, 0, 0]}), {}).with(0, i * 100))})).sort((a, b) => a.at - b.at);
  for (let t = 5000; t < 8900; t += 33) { while (mail[0]?.at <= t) k.push(mail.shift().s, t); const s = k.at(t); if (s && last && t > 5900) worst = Math.max(worst, Math.abs(s.pos[0] - last.pos[0]) / .033); last = s; } assert.ok(worst < 3.2, 'velocidad vista ' + worst); assert.ok(last.pos[0] > 4.2);
});
test('quien estaba quieto arranca sin deslizarse desde antes', () => {
  const k = J.track(), at = (x, t) => J.unpack(J.pack(body({pos: [x, 0, 0]}), {}).with(0, t)); k.push(at(0, 0), 1000); k.push(at(.14, 5000), 6000); assert.equal(k.at(6000).pos[0], 0); assert.ok(k.at(6110).pos[0] > 0); assert.ok(Math.abs(k.at(6300).pos[0] - .14) < 1e-9);
});
test('quieto no manda nada, salvo un aviso de que sigue ahí', () => {
  const h = hall(), a = h.enter('a'), s = J.session(a.room, h.clock); s.wear({name: 'Bruna'}); s.move(body(), {}); const n = s.stats.sent; for (let i = 0; i < 40; i++) { h.pass(50); s.move(body(), {}); } assert.equal(s.stats.sent, n); h.pass(1400); assert.equal(s.stats.sent, n + 1); s.close();
});
test('dos teléfonos se conocen, se ven y se despiden', () => {
  const h = hall(), a = h.enter('a'), A = J.session(a.room, h.clock); A.wear({name: 'Bruna'}); h.pass(700); const b = h.enter('b'), B = J.session(b.room, h.clock); B.wear({name: 'Edda'}); h.pass(700); A.move(body(), {}); B.move(body({pos: [9, 0, 9]}), {});
  assert.equal(B.mates.get('a').ficha.name, 'Bruna'); assert.equal(A.mates.get('b').ficha.name, 'Edda'); assert.deepEqual(A.mates.get('b').track.at(h.clock.now()).pos, [9, 0, 9]); assert.equal(B.host.id, 'a'); assert.equal(A.host, null);
  B.pause(true); assert.equal(A.status(A.mates.get('b')), 'pausa'); B.pause(false); assert.equal(A.status(A.mates.get('b')), 'aqui'); b.leave(); assert.equal(A.mates.size, 0); A.close(); B.close();
});
test('si se pierde la ficha, se vuelve a pedir', () => {
  const h = hall(), a = h.enter('a'), A = J.session(a.room, h.clock); a.lose = true; const b = h.enter('b'), B = J.session(b.room, h.clock); A.wear({name: 'Bruna'}); h.pass(100); assert.equal(B.mates.get('a').ficha, null); a.lose = false; h.pass(3000); assert.equal(B.mates.get('a').ficha.name, 'Bruna'); A.close(); B.close();
});
test('quien no puede mandar avisos manda su ficha junto con el paso', async () => {
  const h = hall(), a = h.enter('a'), b = h.enter('b'); a.deny = true; const B = J.session(b.room, h.clock), A = J.session(a.room, h.clock); A.wear({name: 'Bruna'}); await new Promise(r => setImmediate(r)); A.move(body(), {}); assert.equal(B.mates.get('a').ficha.name, 'Bruna'); A.close(); B.close();
});
test('sin señal: primero se avisa y luego se quita', () => {
  const h = hall(), a = h.enter('a'), b = h.enter('b'), A = J.session(a.room, h.clock), B = J.session(b.room, h.clock); B.wear({name: 'Edda'}); B.move(body(), {}); B.close(); const m = A.mates.get('b'); assert.equal(A.status(m), 'aqui'); h.pass(J.QUIET + 100); assert.equal(A.status(m), 'mudo'); assert.equal(A.gone(m), false); h.pass(J.LOST); assert.equal(A.gone(m), true); A.close();
});
test('la sala puede abrir tarde, o no abrir', async () => {
  const h = hall(), a = h.enter('a'), b = h.enter('b'), B = J.session(b.room, h.clock); let open; const A = J.session(J.later(new Promise(r => { open = r; })), h.clock); A.wear({name: 'Bruna'}); A.move(body(), {}); assert.equal(A.linked, false); assert.equal(B.mates.get('a').ficha, null);
  B.wear({name: 'Edda'}); open(a.room); await new Promise(r => setImmediate(r)); h.pass(3000); assert.equal(B.mates.get('a').ficha.name, 'Bruna'); assert.equal(A.mates.get('b').ficha.name, 'Edda'); A.close(); B.close();
  const C = J.session(J.later(null), h.clock); await new Promise(r => setImmediate(r)); assert.ok(C.dead); C.wear({name: 'Nim'}); C.move(body(), {}); C.close();
});
test('cinco a la vez: lugares distintos, nombres repetidos con número y todos con la ficha de todos', () => {
  const h = hall(), S = ['a', 'b', 'c', 'd', 'e'].map(id => { const p = h.enter(id); return {p, s: J.session(p.room, h.clock)}; }), names = ['Bruna', 'Nim', 'Bruna', 'Edda', 'Bruna']; S.forEach(({s}, i) => s.wear({name: names[i]})); h.pass(3000); S.forEach(({s}) => s.move(body(), {}));
  assert.deepEqual(S.map(({s}) => s.rank), [0, 1, 2, 3, 4]); for (const {s} of S) { assert.equal(s.players.length, 4); assert.deepEqual([[s.id, s.label()], ...s.players.map(m => [m.id, s.label(m)])].sort().map(v => v[1]), ['Bruna', 'Nim', 'Bruna 2', 'Edda', 'Bruna 3']); }
  assert.equal(S[0].s.host, null); assert.ok(S.slice(1).every(({s}) => s.host.id === 'a')); S[0].p.leave(); assert.ok(S.slice(2).every(({s}) => s.host.id === 'b')); assert.equal(S[2].s.label(), 'Bruna'); for (const {s} of S) s.close();
});
test('quien entra solo a mirar se ve, ve a los demás y puede pedir lo que le falta', async () => {
  const h = hall(), a = h.enter('a'), b = h.enter('b'), v = h.enter('v'); v.deny = true; a.lose = true; const A = J.session(a.room, h.clock), B = J.session(b.room, h.clock), V = J.session(v.room, h.clock); A.wear({name: 'Bruna'}); B.wear({name: 'Nim'}); V.wear({name: 'Edda'}); await new Promise(r => setImmediate(r));
  assert.equal(A.mates.get('v').ficha.name, 'Edda'); assert.equal(V.mates.get('b').ficha.name, 'Nim'); assert.equal(V.mates.get('a').ficha, null); a.lose = false; for (let i = 0; i < 8; i++) { h.pass(700); await new Promise(r => setImmediate(r)); } assert.equal(V.mates.get('a').ficha.name, 'Bruna'); assert.equal(v.presence.q, undefined); A.close(); B.close(); V.close();
});
test('un aparato que se fue sin avisar deja de contar', () => {
  const h = hall(), a = h.enter('a'), b = h.enter('b'), A = J.session(a.room, h.clock), B = J.session(b.room, h.clock); A.wear({name: 'Bruna'}); B.wear({name: 'Nim'}); A.close(); assert.equal(B.players.length, 1); h.pass(J.LOST + 100); assert.equal(B.players.length, 0); assert.equal(B.host, null); B.close();
});
test('a caballo viaja el caballo, y quien no lo tiene ve a su jinete sin él', () => {
  const m = body({mode: 'mounted', pos: [4, 1.2, 9]}); m.mount = {center: [4.1, 9.2], horseY: .1, yaw: 1.2, blend: 1, gait: 'galope', reversing: false, side: -1};
  const a = J.pack(m, {tag: 'puerto', horse: 1}), s = J.unpack(a); assert.equal(a.length, 20); assert.ok(Math.abs(s.ride.yaw - 1.2) < 1e-6); assert.deepEqual({...s.ride, yaw: 1.2}, {n: 1, pos: [4.1, .1, 9.2], yaw: 1.2, k: 1, gait: 'galope', back: false, side: -1});
  assert.equal(J.unpack(a.map((v, i) => i === 13 ? -2 : v)), null); assert.equal(J.unpack(a.map((v, i) => i === 19 ? 3 : v)), null); assert.equal(J.pack(m, {tag: 'puerto'}).length, 13);
  const t = J.track(); t.push({...s, t: 0}, 0); t.push({...s, t: 100, ride: {...s.ride, pos: [5.1, .1, 9.2]}}, 100); const half = t.at(50 + J.DELAY); assert.ok(half.ride.pos[0] > 4.4 && half.ride.pos[0] < 4.8);
  const space = {floorAt: () => ({y: 0, n: [0, 1, 0]})}, w = {height: 1.7}, seat = {y: 1.4, z: -.1, scale: .8}; J.follow(w, s, space, .03, {x: 4.1, y: .1, z: 9.2, yaw: 1.2}, seat); assert.equal(w.mode, 'mounted'); assert.ok(Math.abs(w.mount.seatY - 1.5) < 1e-9); assert.equal(w.mount.gait, 'galope');
  J.follow(w, s, space, .03, null, seat); assert.equal(w.mode, 'air'); assert.equal(w.mount, undefined);
});
test('lo que alguien cambia en el mundo queda para todos, también para quien llega después', () => {
  const h = hall(), a = h.enter('a'), b = h.enter('b'), A = J.session(a.room, h.clock); h.pass(100); const B = J.session(b.room, h.clock); A.wear({name: 'Bruna'}); B.wear({name: 'Nim'}); h.pass(700);
  B.fact('podhar.3', [120, 0]); h.pass(200); assert.deepEqual(A.facts.get('podhar.3').v, [120, 0]); A.fact('podhar.3', [0, 0]); h.pass(1400); assert.deepEqual(B.facts.get('podhar.3').v, [0, 0]); B.fact('podhar.5', [90, 0]); h.pass(1400); B.close(); b.leave();
  h.pass(50); const c = h.enter('c'), C = J.session(c.room, h.clock); h.pass(700); assert.deepEqual(C.facts.get('podhar.3').v, [0, 0]); assert.deepEqual(C.facts.get('podhar.5').v, [90, 0]); assert.equal(A.facts.size, 2); A.close(); C.close();
});
test('un hecho torcido no entra y la cuenta no se rompe', () => {
  const h = hall(), a = h.enter('a'), b = h.enter('b'), A = J.session(a.room, h.clock); b.room.presence({b: 1, m: 'x', f: [['p', [1, 0], NaN, 'j1'], [3, 1, 1, 'j1'], ['ok', 'gana', 4, 'j1'], ['largo', 'x'.repeat(90), 5, 'j1'], null], h: ['x'], D: 5, y: 7});
  assert.deepEqual([...A.facts.keys()], ['ok']); const m = A.mates.get('b'); assert.equal(m.vital, null); assert.equal(m.war, null); assert.equal(m.talk, null); A.fact('ok', 'habla'); assert.equal(A.facts.get('ok').n, 5); A.close();
});
test('lo que te contesta un vecino les llega a los demás, y lo mal hecho se ignora', () => {
  const h = hall(), A = h.enter('a'), a = J.session(A.room, h.clock), b = J.session(h.enter('b').room, h.clock); a.say(['mairi', 'Panadera', 'El pan sale a las seis.']); assert.deepEqual(b.mates.get('a').said, {id: 'mairi', who: 'Panadera', text: 'El pan sale a las seis.'});
  a.say(['m', 'x', 'z'.repeat(900)]); assert.equal(b.mates.get('a').said.text.length, 320); a.say(null); assert.equal(b.mates.get('a').said, null); for (const g of ['hola', ['x', 'y', {}], ['x', 'y', ''], ['x', 'y']]) { A.room.presence({g}); assert.equal(b.mates.get('a').said, null); }
});

// La mesa completa: quien dirige y siete jugadores.
const table = (n = 8) => { const h = hall(), S = Array.from({length: n}, (_, i) => { const p = h.enter('p' + i); h.pass(50); return {p, s: J.session(p.room, h.clock)}; }); S.forEach(({s}, i) => s.wear({name: 'Héroe ' + i, level: 1})); h.pass(3000); S.forEach(({s}) => s.move(body(), {})); return {h, S}; };
test('ocho: todos se ven, uno sale, vuelve y queda al final de la fila', () => {
  const {h, S} = table(); for (const {s} of S) assert.equal(s.players.length, 7); S[0].p.leave(); S[0].s.close(); h.pass(700); for (const {s} of S.slice(1)) assert.equal(s.players.length, 6); assert.equal(S[2].s.host.id, 'p1');
  const p = h.enter('otra'), s = J.session(p.room, h.clock); s.wear({name: 'Héroe 0'}); h.pass(3000); assert.equal(s.players.length, 7); assert.equal(s.rank, 7); assert.equal(s.host.id, 'p1'); for (const o of S.slice(1)) o.s.close(); s.close();
});
test('ocho: lo que se suma a un aviso nunca pasa de lo que admite la sala', () => {
  const {S} = table(2), [A, B] = S; for (let i = 0; i < 24; i++) A.s.fact('puerta-larga.' + i, [120, 0]);
  A.s.herd(Array.from({length: 150}, (_, i) => [i, 1000, 2000])); A.s.bag({x: 'ñ'.repeat(200)}); const u = Array.from({length: 18}, (_, i) => ['j' + i, 0, 'Asaltante Skelvargr número ' + i, 30, 30, 15, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -1234, 56, -7890, 314]);
  A.s.war({v: 1, id: 'paso.j1.1', x: Array.from({length: 6}, (_, i) => [i, 'g', 'j1', 'lobo', 0, 18, 15, 1, 9, 0, 0]), u});
  assert.ok(Buffer.byteLength(JSON.stringify(A.p.presence)) <= 4096, Buffer.byteLength(JSON.stringify(A.p.presence))); assert.equal(B.s.mates.get('p0').war.u.length, 18); A.s.close(); B.s.close();
});
