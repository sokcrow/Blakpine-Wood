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
