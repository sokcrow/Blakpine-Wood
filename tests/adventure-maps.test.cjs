'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const G=require('../juego/assets/fh-adventure-maps.js'),V=require('../juego/assets/fh-village-gen.js'),B=require('../juego/rules/dnd/fh-dnd-bestiary.js');
const known=new Map(B.search({},{}).map(m=>[m.id,m]));
/* Recorrido por casillas: los muros cortan; las puertas dejan pasar. */
function reachable(m){
 const it=m.floors[0].items,W=m.units.columns,H=m.units.rows,spawn=it.find(i=>i.type==='spawn'),block=new Set();
 for(const w of it.filter(i=>i.type==='wall'||i.type==='red_wall'))for(let k=0;k<Math.hypot(w.b.x-w.a.x,w.b.y-w.a.y);k++)block.add(w.a.x===w.b.x?'v'+w.a.x+','+(Math.min(w.a.y,w.b.y)+k):'h'+(Math.min(w.a.x,w.b.x)+k)+','+w.a.y);
 const seen=new Set(),q=[[Math.floor(spawn.x),Math.floor(spawn.y)]];
 while(q.length){const [x,y]=q.pop(),key=x+','+y;if(x<0||y<0||x>=W||y>=H||seen.has(key))continue;seen.add(key);
  if(!block.has('v'+(x+1)+','+y))q.push([x+1,y]);if(!block.has('v'+x+','+y))q.push([x-1,y]);if(!block.has('h'+x+','+(y+1)))q.push([x,y+1]);if(!block.has('h'+x+','+y))q.push([x,y-1]);}
 return seen;
}
const seeds=Array.from({length:40},(_,i)=>'s'+i);
test('misma semilla, misma aventura; otra semilla, otra fecha de guardado',()=>{
 for(const kind of ['dungeon','tavern','ambush']){assert.deepEqual(G[kind]({seed:'a'}),G[kind]({seed:'a'}));assert.notEqual(G[kind]({seed:'a'}).createdAt,G[kind]({seed:'b'}).createdAt);}
 assert.notEqual(G.dungeon({seed:'a',level:1}).createdAt,G.dungeon({seed:'a',level:5}).createdAt);
 assert.notEqual(V.generate({seed:'a'}).createdAt,V.generate({seed:'b'}).createdAt);
});
test('mazmorra: toda sala y todo enemigo se alcanza desde la entrada y nada sale al exterior',()=>{
 for(const seed of seeds)for(const rooms of [3,6,9]){
  const m=G.dungeon({seed,rooms,level:3,players:4}),seen=reachable(m),salas=m.floors[0].items.filter(i=>i.type==='room');
  assert.equal(salas.length,rooms);assert.ok(!seen.has('0,0'),seed+' abierta al exterior');
  for(const r of salas)assert.ok(seen.has(Math.floor(r.x+r.w/2)+','+Math.floor(r.y+r.h/2)),seed+' '+r.label);
  for(const p of m.dndPopulation)assert.ok(seen.has(Math.floor(p.pos.x)+','+Math.floor(p.pos.y)),seed+' '+p.bestiaryId);
 }
});
test('enemigos del bestiario, acordes al nivel y al grupo, sin pasar de 20',()=>{
 for(const seed of seeds)for(const [level,players] of [[1,1],[1,5],[5,4],[11,6],[20,8]])for(const theme of Object.keys(G.THEMES)){
  const m=G.dungeon({seed,level,players,theme}),pop=m.dndPopulation;assert.ok(pop.length>=1&&pop.length<=20);
  for(const p of pop){const c=known.get(p.bestiaryId);assert.ok(c,p.bestiaryId);assert.ok(c.xp<=Math.max(50,G.budgetFor(level,players)*1.5),theme+' '+level+' '+p.bestiaryId);}
 }
 for(const t of Object.values(G.THEMES))for(const [id,xp] of t.foes)assert.equal(known.get(id)?.xp,xp,id);
});
test('taberna y emboscada: criaturas válidas y dentro del mapa',()=>{
 for(const seed of seeds)for(const m of [G.tavern({seed}),G.ambush({seed,level:2,players:4})]){
  for(const p of m.dndPopulation){assert.ok(known.has(p.bestiaryId));assert.ok(p.pos.x>1&&p.pos.x<m.units.columns-1&&p.pos.y>1&&p.pos.y<m.units.rows-1);}
  assert.ok(m.floors[0].items.some(i=>i.type==='spawn'));
 }
 assert.equal(G.tavern({seed:'x'}).dndPopulation.filter(p=>p.npc?.greeting).length,6);
});

test('la emboscada trae un jefe más fuerte que su escolta y respeta el presupuesto', () => {
  const xp = Object.fromEntries(Object.values(G.THEMES).flatMap(t => t.foes));
  let q = 11; const R = () => (q = q * 16807 % 2147483647) / 2147483647;
  for (const level of [3, 5, 8, 12]) for (const t of ['goblins', 'undead']) {
    const budget = G.budgetFor(level, 4), list = G.squad(G.THEMES[t].foes, budget, R, 6);
    assert.ok(list.length > 1 && xp[list[0]] > xp[list[1]], t + ' ' + level);
    assert.ok(list.reduce((n, id) => n + xp[id], 0) <= budget * 1.1);
  }
});
