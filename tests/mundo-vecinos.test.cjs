'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), R = '../juego/mundo/';
const L = require(R + 'fh-mundo-lugar.js'), V = require(R + 'fh-mundo-villa.js'), O = require(R + 'fh-mundo-odhar.js'), N = require(R + 'fh-mundo-vecinos.js'), T = require(R + 'fh-mundo-rutina.js'), H = require(R + 'fh-mundo-hogar.js'), B = require(R + 'fh-mundo-bienes.js'), M = require(R + 'fh-mundo-paso.js'), Vida = require(R + 'fh-mundo-vida.js');
const place = L.place(V), beds = (pl) => { const b = {}; for (const s of pl.seats) if (s.kind === 'acuesta' && s.house) b[s.house.id] = (b[s.house.id] || 0) + 1; return pl.homes.map(o => ({id: o.id, beds: b[o.id] || 0})); }, make = () => N.create(V, beds(place)), list = make();

test('las casas vacías se llenan, una cama por persona, y siempre la misma gente', () => { assert.deepEqual(make().map(p => [p.id, p.name, p.day, p.soul]), list.map(p => [p.id, p.name, p.day, p.soul])); const at = new Set(list.map(p => p.home + p.bed)); assert.equal(at.size, list.length); for (const h of beds(place)) assert.ok(list.filter(p => p.home === h.id).length <= h.beds, h.id); for (const map of [V, O]) {
    const homes = beds(L.place(map)), extra = N.create(map, homes);
    assert.ok(extra.length > 0);
    for (const h of homes) {
      const added = extra.filter(p => p.home === h.id);
      if (map.shops[h.id] || ['cuartel', 'salon', 'templo', 'capilla'].includes(h.id)) { assert.equal(added.length, 0); continue; }
      const residents = [...map.people, ...added].filter(p => p.home === h.id);
      assert.deepEqual(residents.map(p => p.bed ?? 0).sort((a,b) => a-b), Array.from({length:h.beds}, (_,i) => i), h.id);
    }
  }
});
test('nadie repite nombre, y cada casa es de una raza', () => { const n = [...V.people, ...list].map(p => p.name.split(/[ ,]/)[0]); assert.equal(new Set(n).size, n.length); const by = {}; for (const p of list) { assert.ok(p.soul && p.nature && p.oficio, p.id); assert.equal(by[p.home] ??= p.race, p.race); } assert.ok(new Set(list.map(p => p.job)).size >= 5); });
test('su día está en el mapa y los oficios de afuera no se amontonan', () => { for (const p of list) for (const e of p.day) assert.ok(e.where === 'casa' || place.houses.some(h => h.id === e.where) || place.spots[e.where] || place.seats.some(s => s.group === e.where) || e.act === 'compra', `${p.id}: ${e.act} ${e.where}`); for (const j of N.JOBS.filter(j => j.cupo && j.cupo < 3)) assert.ok(list.filter(p => p.job === j.id).length <= j.cupo, j.id); });
test('todos los vecinos cercanos pueden tener cuerpo y los lejanos lo sueltan', () => {
  const crowd = list.slice(0, 18).map(p => ({...p, home: list[0].home}));
  const [x,z] = place.houses.find(h => h.id === crowd[0].home).center, me = [x,0,z], on = [];
  assert.equal(N.pick(crowd, on, [1e4,0,0], 120, place).next, null);
  for (let i = 0; i < crowd.length; i++) {
    const {next} = N.pick(crowd, on, me, 120, place);
    assert.ok(next && !on.includes(next));
    next.w = {pos: [...me]};
    on.push(next);
  }
  assert.equal(N.pick(crowd, on, me, 120, place).next, null);
  on[1].w.pos[0] += 90;
  assert.deepEqual(N.pick(crowd, on, me, 120, place).gone, [on[1]]);
});
test('los que no ves también compran con su dinero y notan un robo', () => { const homes = place.homes.map(o => ({id: o.id, bocas: 2, sola: true})), hogar = H.create({homes}), market = T.market(V.shops), bienes = B.create({people: [...V.people, ...list], hogar, rnd: () => .99}), p = list[0], had = {}; for (const q of list) had[q.id] = bienes.all[q.id].bolsa; const seen = []; bienes.noticed = q => seen.push(q.id); bienes.takeChest(p.id, 5); const live = N.absent({list, on: () => [], people: V.people, market, hogar, bienes, place, rnd: () => .3}); for (let m = 0; m <= 1440 * 3; m += 5) live(m); assert.ok(market.sales > 12, String(market.sales)); assert.ok(list.some(q => bienes.all[q.id].bolsa < had[q.id])); assert.ok(Object.values(bienes.all).every(o => o.bolsa >= 0)); assert.deepEqual([...new Set(seen)], [p.id]); });
test('con cuerpo viven su día: sin caídas, sin baños, y duermen en su cama', () => {
  const some = N.JOBS.map(j => list.find(p => p.job === j.id)).filter(Boolean).map(p => ({...p})), market = T.market(V.shops), streets = T.streets(V.streets), bad = []; let min = 360, s = 77; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; for (const q of place.seats) q.by = q.hold = null;
  for (const p of some) { p.w = M.walker(place.space, M.traits({str: 10, dex: 10, height: 1.72, bound: place.bound}), {at: [0, 0, 0], tell: e => { if (e.kind === 'caida' && e.dice || e.kind === 'nada') bad.push(p.id + e.kind); }}); p.mind = Vida.mind(p, place, {crew: some, market, streets, rnd}); }
  const go = to => { for (const p of some) p.mind.settle(min % 1440); for (; min < to; min += 1 / 15) for (const p of some) for (let k = 0; k < 2; k++) p.w.step(1 / 30, p.mind.step(1 / 30, {me: {pos: [0, 0, -300], speed: 0}, seen: false, minutes: min % 1440, fall: 0, think: 50})); }; go(500); min = 1020; go(1090); assert.deepEqual(bad, []); min = 1440 + 120; for (const p of some) p.mind.settle(120); assert.ok(some.every(p => p.mind.asleep && p.w.rest.seat.house.id === p.home)); });

test('un censo de 1500 vecinos conserva pobladores, pero no crea 1500 cuerpos al recorrer el mapa', () => {
  const crowd = Array.from({length:1500},(_,i)=>({id:'p'+i,at:[(i%50)*4,Math.floor(i/50)*4],watch:i%37===0,shop:i%61===0?'tienda':null})), on=[];
  for (const me of [[0,0,0],[60,0,60],[150,0,95],[0,0,0]]) {
    for(let j=0;j<30;j++) {
      const {gone,next}=N.pick(crowd,on,me,480,place,14);
      for(const p of gone){on.splice(on.indexOf(p),1);delete p.w;}
      if(next){ assert.ok(!on.includes(next));assert.ok(Math.hypot(next.at[0]-me[0],next.at[1]-me[2])<N.IN);next.w={pos:[next.at[0],0,next.at[1]]};on.push(next);}
      assert.ok(on.length<=14);
    }
    assert.ok(on.length>0);
    assert.ok(on.every(p=>Math.hypot(p.w.pos[0]-me[0],p.w.pos[2]-me[2])<=N.OUT));
  }
  assert.equal(crowd.length,1500);assert.equal(new Set(crowd.map(p=>p.id)).size,1500);
});
test('al llenarse el presupuesto cambia a un servicio próximo sin quitar a quien está hablando o persiguiendo',()=>{
 const a={id:'a',at:[34,0],w:{pos:[34,0,0]}}, b={id:'b',at:[38,0],w:{pos:[38,0,0]}}, g={id:'guard',watch:true,at:[15,0]};
 const r=N.pick([a,b,g],[a,b],[0,0,0],480,place,2,p=>p===b);
 assert.equal(r.next,g);assert.deepEqual(r.gone,[a]);
 assert.equal(N.pick([a,b,g],[a,b],[0,0,0],480,place,2,()=>true).next,null);
});

// ---- la calle llena
const G = require(R + 'fh-mundo-gentio.js');
test('entra gente que no vive en las casas dibujadas: siempre la misma, sin repetir nombre y con su día en el mapa', () => {
  for (const map of [V, O]) {
    const pl = L.place(map), casa = N.create(map, beds(pl)), otros = [...map.people, ...casa], gente = N.crowd(map, otros), first = p => p.name.split(/[ ,]/)[0];
    assert.ok(gente.length >= 60, `${map.id}: ${gente.length}`); assert.deepEqual(N.crowd(map, otros).map(p => [p.id, p.name, p.day]), gente.map(p => [p.id, p.name, p.day]));
    assert.equal(new Set([...otros, ...gente].map(first)).size, otros.length + gente.length);
    for (const p of gente) { assert.ok(p.soul && p.stray && !p.home); for (const e of p.day) assert.ok(e.stroll || e.away || e.act === 'compra' || pl.houses.some(h => h.id === e.where) || pl.seats.some(s => s.group === e.where), `${p.id}: ${e.act} ${e.where}`); }
    const fuera = h => gente.filter(p => N.whereabouts(p, h * 60, pl).at).length; assert.ok(fuera(12) > gente.length * .8); assert.equal(fuera(3), 0);
  }
});
test('nadie se pasea por donde hay una emboscada', () => { const e = O.encounters[0]; for (const q of T.promenade(O).points) assert.ok(Math.hypot(q[0] - e.at[0], q[1] - e.at[1]) >= e.r + 14); assert.ok(T.promenade(O).exits.length > 0); });
test('quien está dentro de una casa espera a que te acerques; quien anda en la calle, no', () => {
  const casa = place.houses.find(h => h.id === list[0].home).center, en = {id: 'en', home: list[0].home, day: T.day(['0:00 come casa'])}, calle = {id: 'calle', at: [casa[0] + 34, casa[1]]};
  assert.equal(N.pick([en], [], [casa[0] + 34, 0, casa[1]], 600, place).next, null); assert.equal(N.pick([en, calle], [], [casa[0] + 10, 0, casa[1]], 600, place).next.id, 'en'); assert.equal(N.pick([calle], [], [casa[0], 0, casa[1]], 600, place).next, calle);
});
test('pasean de un lado a otro con su cuerpo y de noche se van', () => {
  const some = N.crowd(V, [...V.people, ...list]).slice(0, 6).map(p => ({...p})), streets = T.streets(V.streets), market = T.market(V.shops); let min = 660, s = 31; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, trip = new Map();
  for (const p of some) { p.w = M.walker(place.space, M.traits({str: 10, dex: 10, height: 1.72, bound: place.bound}), {at: [0, 0, 0]}); p.mind = Vida.mind(p, place, {crew: some, market, streets, rnd}); p.mind.settle(min); }
  const go = n => { for (let i = 0; i < n * 30; i++) { min += 1 / 300; for (const p of some) { const a = [...p.w.pos]; p.w.step(1 / 30, p.mind.step(1 / 30, {me: {pos: [0, 0, -300], speed: 0}, seen: false, minutes: min % 1440, fall: 0, think: 50})); trip.set(p.id, (trip.get(p.id) || 0) + Math.hypot(p.w.pos[0] - a[0], p.w.pos[2] - a[2])); } } };
  go(60); assert.ok([...trip.values()].filter(d => d > 20).length >= 5, JSON.stringify([...trip])); min = 1435; go(90); assert.ok(some.filter(p => p.mind.day.away).length >= 5); assert.ok(N.pick([], some, [0, 0, 0], 1435, place).gone.length >= 5);
});
test('el aforo no tiene tope: solo frena si el aparato va lento, y nunca baja de lo que ya cabía', () => {
  const a = G.aforo(14), run = (fps, secs, n) => { for (let i = 0; i < fps * secs; i++) a.step(1 / fps, n); };
  run(20, 7, 90); assert.equal(a.room(90), Infinity); run(60, 5, 90); assert.equal(a.room(90), Infinity); run(33, 2, 90); assert.equal(a.room(90), 90); run(33, 6, 90); assert.equal(a.ahorro, 2); assert.equal(a.room(90), 90);
  run(20, 6, 90); assert.ok(a.room(90) < 90); run(20, 400, 14); assert.equal(a.room(14), 14); run(60, 30, 14); assert.ok(a.room(14) > 14);
});
test('la figura de lejos es la misma persona con menos caras', () => {
  const n = 24, position = [], normal = [], bones = [], index = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const a = j / n * 2 * Math.PI; position.push(Math.sin(a) * .2, i / n, Math.cos(a) * .2); normal.push(Math.sin(a), 0, Math.cos(a)); bones.push(0, 0, 0, 0); if (i < n && j < n) { const k = i * (n + 1) + j; index.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); } }
  const v = position.length / 3, src = {position: Float32Array.from(position), normal: Float32Array.from(normal), bones: Uint8Array.from(bones), weights: Uint8Array.from({length: v * 4}, (_, i) => i % 4 ? 0 : 255), index: Uint16Array.from(index), rgb: new Float32Array(v * 3).fill(.5), ink: new Float32Array(v * 4).fill(1)}, out = G.cluster(src, .12, [0]);
  assert.ok(out.index.length < index.length / 4 && out.index.length > 60); const ys = [...out.position].filter((_, i) => i % 3 === 1); assert.ok(Math.min(...ys) < .08 && Math.max(...ys) > .92); assert.ok(Math.max(...out.index) < out.position.length / 3); assert.ok(out.rgb.every(c => Math.abs(c - .5) < 1e-6));
});
test('si alguien del grupito pierde su cuerpo mientras caminan a contarse algo, la plática sigue y el juego no se traba', () => {
  const Rumor = require(R + 'fh-mundo-rumor.js'), names = ['una', 'torvin', 'iona', 'isla', 'dorn'], people = O.people.filter(p => names.includes(p.id)).map((p, i) => ({...p, w: {pos: [i * .8, 0, 0], mode: 'ground'}})); let pending = null, met = 0;
  for (const p of people) p.mind = {asleep: false, chasing: false, want: 'rutina', duty: null, day: {job: null, needs: {hambre: 0, sueno: 0, trato: 0, fe: 0, calma: 0}}, part() {}, meet(q, done) { pending = done; return true; }};
  let s = 5; const random = () => (s = s * 16807 % 2147483647) / 2147483647, r = Rumor.create({people, guiones: O.guiones, news: O.news, random}), world = {minute: 700, me: {pos: [2, 0, 3]}, danger: false, armed: false, storm: false, night: false, temp: 12, near: () => 9};
  for (let i = 0; i < 40000 && met < 3; i++) { world.minute += 1 / 60; r.step(.2, world); if (pending) { const lost = people.find(p => !r.pair?.includes(p) && p.w), w = lost?.w, f = pending; pending = null; if (lost) lost.w = null; f(true); if (lost) lost.w = w; met++; } }
  assert.ok(met > 0, 'nadie se acercó a platicar');
});
test('con poca memoria el aforo deja cupo; con bastante, o sin saberlo, no', () => {
  assert.equal(G.aforo(14, 8).room(90), Infinity); assert.equal(G.aforo(14).room(90), Infinity); assert.equal(G.aforo(14, 4).room(20), 88); assert.equal(G.aforo(14, .5).room(20), 14);
});
