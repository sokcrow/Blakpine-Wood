// La mesa vive en el aparato de quien dirige: libro, hilo y mesa, sin red ni Firebase.
'use strict';
const {test} = require('node:test'), assert = require('node:assert/strict'), wait = ms => new Promise(r => setTimeout(r, ms));
const box = (m = new Map()) => ({getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), map: m});
async function until(f, ms = 2000) { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw Error('no llegó: ' + f); await wait(5); } }
async function setup({door = true} = {}) {
  const L = await import('../portal/libro.js'), V = await import('../portal/mesa-viva.js'), H = await import('../portal/hilo.js'), store = box(), book = L.openBook('dm', {store}), id = book.create({name: 'La mina', ruleset: 'dnd'}); if (!door) book.edit(id, g => { g.door = false; });
  let opts = null; const reviewed = [], news = [], host = V.hostTable({book, id, me: {uid: 'dm', name: 'Oscar'}, news: n => news.push(n), line: o => { opts = o; queueMicrotask(() => o.state('puesta')); return {renew() {}, review: u => reviewed.push(u), drop() {}, close: async () => {}}; }}); host.start();
  // Un jugador que se conecta por un hilo de mentira; raw deja mandar cualquier cosa, como haría alguien con mala intención.
  const join = (uid, name, more = {}) => { const [a, b] = H.pair(), say = opts.gate(uid, name); if (say !== 'pasa') return {say}; let table; const w = H.thread(b, {most: 64e6, rate: 1e6, burst: 1e6}); opts.arrive(uid, name, H.thread(a)); table = V.guestTable({number: book.game(id).number, name, line: o => { queueMicrotask(() => { o.arrive(w, {host: 'dm', open: true}); o.state('dentro'); }); return {close() {}, lost() { o.state('cortada'); }, again() {}}; }, ...more}); table.start(); return {say, table, raw: b, a, close: () => a.close()}; };
  return {L, V, H, store, book, id, host, join, news, reviewed, get opts() { return opts; }, end: async () => { await host.close(); }};
}
test('El libro guarda solo en el aparato, por cuenta, y descarta lo que no tiene forma de partida', async () => {
  const {openBook} = await import('../portal/libro.js'), store = box(), b = openBook('dm', {store}), id = b.create({name: '  La mina ', ruleset: 'dnd'}); assert.match(id, /^[A-Za-z0-9]{20}$/); assert.equal(b.game(id).name, 'La mina'); assert.equal(openBook('otra', {store}).games().length, 0);
  assert.throws(() => b.create({name: '', ruleset: 'dnd'}), /CAMPAIGN_NAME/); assert.throws(() => b.create({name: 'x', ruleset: 'moon-system'}), /RULESET/);
  const key = [...store.map.keys()].find(k => k.startsWith('lumen-libro.dm')), raw = JSON.parse(store.map.get(key)); raw.games.malo = {id: 'malo', name: 'x'}; raw.games[id].people = {'ana!!': {name: 'x'}, ana: {name: '<img src=x>\u202eAna', hero: {name: 'B'.repeat(9000)}}}; store.map.set(key, JSON.stringify(raw)); const g = b.game(id); assert.equal(b.games().length, 1); assert.deepEqual(Object.keys(g.people), ['ana']); assert.equal(g.people.ana.name, 'img src=xAna'); assert.equal(g.people.ana.hero, null);
  store.map.set(key, '{roto'); assert.equal(b.games().length, 0);
});
test('La partida viaja en un archivo a otro aparato, y un archivo dañado no toca nada', async () => {
  const {openBook} = await import('../portal/libro.js'), one = openBook('dm', {store: box()}), id = one.create({name: 'La mina', ruleset: 'dnd'}); one.edit(id, g => { g.people.ana = {name: 'Ana', hero: {name: 'Edda'}, at: 1}; g.table = {open: true, map: 'villa'}; }); one.keepSheet(id, {id: '11111111-1111-4111-a111-111111111111', ownerUid: 'ana', name: 'Edda', sheetJson: '{}', status: 'approved'});
  const two = openBook('dm', {store: box()}), file = one.file(id, {'lumen.mundo.villa': '{}', 'otra.cosa': 'x'}), r = two.open(file); assert.equal(r.id, id); assert.deepEqual(r.world, {'lumen.mundo.villa': '{}'}); assert.equal(two.game(id).people.ana.hero.name, 'Edda'); assert.equal(two.game(id).table.open, false); assert.equal(two.sheets(id).length, 1);
  for (const bad of ['', '{', '{}', JSON.stringify({kind: 'lumen-partida-completa', v: 1, game: {id: 'x'}}), file.replace('"v":1', '"v":9')]) assert.throws(() => two.open(bad), /FILE_/); two.rename(id, 'Otra'); two.open(file).undo(); assert.equal(two.game(id).name, 'Otra');
});
test('Entrar: con la puerta abierta se entra; cerrada, se toca y decide quien dirige', async () => {
  const s = await setup({door: false}), {host} = s; assert.equal(s.join('ana', 'Ana').say, 'espera'); assert.deepEqual(host.asking.map(a => a.name), ['Ana']); host.let('ana', true); assert.deepEqual(s.reviewed, ['ana']); const a = s.join('ana', 'Ana'); assert.equal(a.say, 'pasa'); await until(() => a.table.data?.people.length === 2); assert.equal(host.asking.length, 0);
  assert.equal(s.join('beto', 'Beto').say, 'espera'); host.let('beto', false); assert.equal(s.join('beto', 'Beto').say, 'no'); host.door(true); assert.equal(s.join('caro', 'Caro').say, 'pasa'); await s.end();
});
test('Nadie se pone el nombre de quien dirige, ni se hace pasar por otro', async () => {
  const s = await setup(), ana = s.join('ana', 'oscar'), beto = s.join('beto', 'Beto'); await until(() => beto.table.data?.people.length === 3); assert.deepEqual(s.host.people().map(p => p.name), ['Oscar', 'oscar 2', 'Beto']); assert.equal(s.opts.gate('dm', 'x'), 'no');
  s.host.light({map: 'odhar'}); await until(() => ana.table.data.table && beto.table.data.table); const ra = ana.table.room(), rb = beto.table.room(), rh = s.host.room(), heard = []; rb.on('golpe', m => heard.push(m)); await until(() => rb.peers().length === 3 && ra.peers().length === 3 && rh.peers().length === 3);
  // Un mensaje con origen inventado llega con el origen verdadero.
  ana.raw.send(JSON.stringify({t: 'k', k: 'golpe', d: {n: 7}, de: rh.id})); await until(() => heard.length); assert.equal(heard[0].peer, ra.id); assert.equal(heard[0].data.n, 7);
  ana.raw.send(JSON.stringify({t: 'mesa', v: {name: 'Hack'}})); ana.raw.send(JSON.stringify({t: 'fuera'})); ana.raw.send(JSON.stringify({t: 'nombre', name: 'OSCAR'})); await wait(60); assert.equal(s.host.people()[1].name, 'OSCAR 2'); assert.equal(beto.table.data.name, 'La mina'); await s.end();
});
test('En el mapa: pasos, avisos, salida y regreso llegan a todos por quien dirige', async () => {
  const s = await setup(), a = s.join('ana', 'Ana'); s.host.light({map: 'villa'}); const rh = s.host.room(); await rh.presence({b: 1}); await until(() => a.table.data?.table?.map === 'villa'); const ra = a.table.room(); await ra.presence({e: [1], f: 2}); await until(() => rh.peers().length === 2 && ra.peers().length === 2);
  assert.deepEqual(ra.peers()[1].presence, {b: 1}); assert.deepEqual(rh.peers()[1].presence, {e: [1], f: 2}); await ra.presence({f: null}); await until(() => !('f' in rh.peers()[1].presence)); const got = []; rh.on('ficha', m => got.push(m.data)); await ra.emit('ficha', 5); await until(() => got.length); ra.close(); await until(() => rh.peers().length === 1); assert.equal(a.table.state, 'dentro');
  const rb = a.table.room(); await until(() => rb.connected() && rh.peers().length === 2); s.host.dim(); await until(() => !rb.connected() && rh.peers().length === 1); await s.end();
});
test('Sacar: se corta, no vuelve ni con otro nombre, y se puede deshacer', async () => {
  const s = await setup(), a = s.join('ana', 'Ana'); await until(() => a.table.data?.people.length === 2); const door = s.host.remove('ana'); assert.equal(door, true); await until(() => a.table.state === 'no'); assert.equal(s.join('ana', 'Ana').say, 'no'); assert.equal(s.join('ana2', 'Ana de nuevo').say, 'espera'); s.host.restore('ana', door); assert.equal(s.join('ana', 'Ana').say, 'pasa'); await s.end();
});
test('Aguanta lo que no debería llegar: basura, avalancha, pedazos falsos, fichas gigantes y demasiada gente', async () => {
  const s = await setup(), a = s.join('ana', 'Ana'); await until(() => a.table.data?.people.length === 2); const raw = v => a.raw.send(typeof v === 'string' ? v : JSON.stringify(v));
  for (const v of ['no es json', '[]', 'null', '7', {t: 5}, {t: 'soy', hero: {name: 'x', y: 'z'.repeat(9000)}}, {t: 'soy', hero: 'x'}, {t: 'p', p: {a: 1}}, {t: 'mapa', p: {a: 1}}, {t: 'hoja'}, {t: 'hoja', r: {id: 'x'}}, {c: 1, i: 3, n: 4, s: 'x'}, {c: 1, i: 0, n: 1e9, s: 'x'}, {c: 1, i: 0, n: -1, s: 'x'}, {t: '__proto__'}]) raw(v); raw('x'.repeat(30000));
  await wait(40); assert.equal(s.host.people()[1].hero, null); assert.equal(s.host.count, 1); assert.equal({}.a, undefined); for (let i = 0; i < 1000; i++) raw({t: 'nombre', name: 'N' + i}); await until(() => s.host.count === 0);
  for (let i = 0; i < 12; i++) assert.equal(s.join('p' + i, 'P' + i).say, 'pasa'); assert.equal(s.join('p99', 'P99').say, 'llena'); await s.end();
});
test('Hojas: cada quien ve y propone las suyas; quien dirige las revisa y puede pausar a alguien', async () => {
  const s = await setup(), a = s.join('ana', 'Ana'), b = s.join('beto', 'Beto'), id = '11111111-1111-4111-a111-111111111111', big = JSON.stringify({x: 'y'.repeat(200000)}); let n = 0; a.table.sheets.on(() => n++); b.table.sheets.on(() => {}); await until(() => n);
  a.table.sheets.save({id, name: 'Edda', sheetJson: big, status: 'approved', ownerUid: 'dm'}); await until(() => a.table.sheets.list().length); const r = s.book.sheets(s.id)[0]; assert.equal(r.status, 'pending'); assert.equal(r.ownerUid, 'ana'); assert.equal(r.sheetJson, big); assert.equal(b.table.sheets.list().length, 0);
  b.table.sheets.save({id, name: 'Robada', sheetJson: '{}'}); await wait(40); assert.equal(s.book.sheets(s.id)[0].name, 'Edda'); s.host.sheets.save({...r, status: 'approved'}); await until(() => a.table.sheets.list()[0].status === 'approved'); a.table.sheets.save({id, name: 'Cambiada', sheetJson: '{}'}); await wait(40); assert.equal(s.book.sheets(s.id)[0].name, 'Edda');
  s.host.sheets.mute('ana', true); await until(() => !a.table.sheets.can()); a.table.sheets.save({id: id.replace('1111', '2222'), name: 'Otra', sheetJson: '{}'}); await wait(40); assert.equal(s.book.sheets(s.id).length, 1); await s.end();
});
test('Cambiar el número: quien está en la mesa se entera y el de antes se suelta', async () => {
  const L = await setup(), was = L.book.game(L.id).number, news = [], a = L.join('ana', 'Ana', {news: n => news.push(n)}); await until(() => a.table.data?.people.length === 2); const n = await L.host.number(); assert.notEqual(n, was); assert.deepEqual(news.filter(v => v.type === 'mudanza'), [{type: 'mudanza', number: n}]); assert.equal(L.book.game(L.id).number, n); await L.end();
});
test('Un aparato que dirige y manda basura no ensucia el de quien juega', async () => {
  const s = await setup(), a = s.join('ana', 'Ana'); await until(() => a.table.data?.people.length === 2); for (const v of [{id: '../../x', name: 'x'}, {id: s.id, name: ''}, null, {id: s.id, name: '<b>x</b>', ruleset: 'x', table: {open: true, map: 'marte'}, people: [{uid: 'x y'}, {uid: 'ok', name: '\u202ehola', hero: 7}]}]) a.a.send(JSON.stringify({t: 'mesa', v})); await until(() => a.table.data.name === 'bx/b'); assert.equal(a.table.data.table, null); assert.deepEqual(a.table.data.people, [{uid: 'ok', name: 'hola', dm: false, here: false, hero: null}]); await s.end();
});
test('La misma persona en dos pestañas: se queda la última y la otra avisa, sin pelearse', async () => {
  const s = await setup(), one = s.join('ana', 'Ana'); await until(() => one.table.state === 'dentro' && one.table.data?.people.length === 2); const two = s.join('ana', 'Ana'); await until(() => one.table.state === 'otra-pestana' && two.table.data?.people.length === 2); await wait(450); assert.equal(s.host.count, 1); assert.equal(two.table.state, 'dentro'); await s.end();
});
test('Pedir de más no hace trabajar de más al aparato de quien dirige', async () => {
  const s = await setup(), a = s.join('ana', 'Ana'); await until(() => a.table.data?.people.length === 2); let n = 0; const send = a.a.send; a.a.send = d => { if (/"t":"hojas"/.test(d)) n++; send(d); }; for (let i = 0; i < 300; i++) a.raw.send('{"t":"hojas"}'); await wait(80); assert.ok(n <= 60, String(n)); assert.equal(s.host.count, 1); await s.end();
});
test('Quien dirige sale a otra app: a quien está se le avisa, y se quita al volver', async () => {
  const s = await setup(), a = s.join('ana', 'Ana'); await until(() => a.table.data?.people.length === 2); assert.equal(a.table.away, false); s.host.away(true); await until(() => a.table.away); const b = s.join('beto', 'Beto'); await until(() => b.table.away); s.host.away(false); await until(() => !a.table.away && !b.table.away); await s.end();
});
