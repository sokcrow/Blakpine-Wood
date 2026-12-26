'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const R='../juego/rules/dnd/',T=require(R+'fh-dnd-table.js'),A=require(R+'fh-dnd-class-actions.js'),K=require(R+'fh-dnd-creature-tactics.js');
const Q=require(R+'fh-dnd-quick-heroes.js'),C=require(R+'fh-dnd-combat.js'),B=require(R+'fh-dnd-bestiary.js'),D=require(R+'fh-dnd-content-2014.js'),P=require(R+'fh-dnd-participants.js');

const texts=require(R+'fh-dnd-bestiary-action-strings.js');
const dice=(...faces)=>{let i=0;return ()=>{const [n,s]=faces[Math.min(i++,faces.length-1)];return (n-.5)/s;};};
const world={canOccupy:()=>true};
const at=(x,z=0)=>({floor:0,x:x*.3048,z:z*.3048});
function scene(cls,level,foes){
 let s=C.initialState(Q.create(cls,{level}));
 for(const [id,species,ft,relation='hostile'] of foes)s=P.place(s,{id,species,relation,position:at(ft)},world);
 return s;
}
function fight(s,ids){return P.start(s,'t:start',{only:ids,rollInitiative:true,random:()=>.5});}
function toPlayer(s){let n=s,i=0;while(n.creatureTurns.order[n.creatureTurns.at]!=='player')for(const phase of ['end','start'])n=B.turn(n,{phase,id:'t:'+(++i),revision:n.revision},{externalClock:true,random:()=>.5});return n;}

test('sólo entra al combate quien nota al personaje y su grupo cercano',()=>{
 const row=(id,ft,relation='hostile',awake=true)=>({id,hp:5,relation,awake,position:at(ft)});
 const base={player:at(0),sees:()=>true,distance:P.distance};
 const r=T.engaged({...base,actors:[row('a',30),row('b',80),row('lejos',200),row('vecino',20,'neutral'),row('amigo',10,'ally')],sees:(p,q)=>Math.abs(p.x-q.x)<16.5});
 assert.deepEqual(r.alert,['a']);assert.deepEqual(r.order.sort(),['a','amigo']);
 const g=T.engaged({...base,actors:[row('a',50),row('b',75),row('c',100)]});
 assert.deepEqual(g.order,['a','b','c'],'el grupo se encadena de 30 en 30 pies');
 assert.deepEqual(T.engaged({...base,actors:[row('a',30)],hidden:['a']}).order,[]);
 assert.deepEqual(T.engaged({...base,actors:[row('a',30,'hostile',false)]}).order,[]);
});
test('la iniciativa admite sólo a los participantes elegidos',()=>{
 const s=scene('fighter',1,[['g1','goblin',30],['g2','goblin',90],['v','commoner',10,'neutral']]);
 assert.deepEqual(fight(s,['g1']).creatureTurns.order.sort(),['g1','player']);
 assert.equal(P.start(s,'t',{rollInitiative:true}).creatureTurns.order.length,4);
});
test('furia: gasta un uso, resiste golpes y suma daño; termina a los 60 segundos',()=>{
 let s=toPlayer(fight(scene('barbarian',5,[['o','ogre',5]]),['o']));
 const r=A.use(s,'rage',{now:10});s=r.state;
 assert.ok(A.raging(s.player,10));assert.ok(s.creatureTurns.bonusActionsUsed.includes('player'));
 assert.equal(C.mitigateDamage(s.player,11,'slashing'),5);assert.equal(C.mitigateDamage(s.player,11,'fire'),11);
 const hp=s.actors.o.hp,out=A.onHit(s,'o',{weapon:s.player.attacks.find(a=>a.id==='greataxe'),now:10});
 assert.deepEqual(out.map(x=>x.label),['Furia']);assert.equal(hp-s.actors.o.hp,2);
 A.expire(s,11);assert.equal(s.player.raging,undefined);assert.ok(C.validState(s));
});
test('ataque furtivo: con ventaja o aliado junto al blanco, una vez por turno',()=>{
 const s=toPlayer(fight(scene('rogue',5,[['o','ogre',5]]),['o'])),w=s.player.attacks.find(a=>a.id==='rapier'),random=()=>.5;
 assert.equal(A.onHit(s,'o',{weapon:w,flags:{},random}).length,0);
 assert.equal(A.onHit(s,'o',{weapon:w,flags:{advantage:true},random})[0].label,'Ataque furtivo');
 assert.equal(A.onHit(s,'o',{weapon:w,flags:{advantage:true},random}).length,0,'ya se usó este turno');
 s.creatureTurns.round++;assert.equal(A.onHit(s,'o',{weapon:w,allyAdjacent:true,random}).length,1);
 s.creatureTurns.round++;assert.equal(A.onHit(s,'o',{weapon:w,allyAdjacent:true,flags:{disadvantage:true},random}).length,0);
});
test('segundo aliento, oleada, imponer las manos y castigo divino gastan su recurso',()=>{
 let s=toPlayer(fight(scene('fighter',5,[['o','ogre',5]]),['o']));s.player.hp=10;
 s=A.use(s,'second-wind',{random:()=>.5}).state;assert.equal(s.player.hp,10+6+5);
 assert.throws(()=>A.use(s,'action-surge'),/Usa primero/);
 s.creatureTurns.actionsUsed=['player'];s.creatureTurns.playerAttacked=true;s.creatureTurns.martialAttacks=2;
 s=A.use(s,'action-surge').state;assert.ok(B.ownActionAvailable(s,'player'));assert.equal(s.creatureTurns.martialAttacks,undefined);
 let p=toPlayer(fight(scene('paladin',5,[['z','zombie',5]]),['z']));p.player.hp=20;const max=p.player.maxHp;
 const slots=A.slots(p.player)[0].remaining;p=A.use(p,'smite').state;const before=p.actors.z.hp;
 const out=A.onHit(p,'z',{weapon:p.player.attacks[0],random:()=>.01});assert.equal(out[0].label,'Castigo divino');
 assert.equal(before-p.actors.z.hp,3,'2d8 y 1d8 contra muertos vivientes');assert.equal(A.slots(p.player)[0].remaining,slots-1);
 p=A.use(p,'lay-on-hands').state;assert.equal(p.player.hp,Math.min(max,45));
});
test('ki, acción astuta, expulsar muertos vivientes y recuperación arcana',()=>{
 let m=toPlayer(fight(scene('monk',5,[['o','ogre',5]]),['o']));
 assert.throws(()=>A.use(m,'flurry',{targetId:'o',distance:()=>5}),/Ataca primero/);
 m.creatureTurns.playerAttacked=true;const r=A.use(m,'flurry',{targetId:'o',distance:()=>5,random:()=>.8});
 assert.equal(r.events.length,2);assert.equal(A.list(r.state).find(x=>x.id==='flurry').remaining,4);
 let g=toPlayer(fight(scene('rogue',2,[['o','ogre',5]]),['o']));g=A.use(g,'cunning-dash').state;
 assert.equal(g.creatureTurns.dashAction,true);assert.ok(B.ownActionAvailable(g,'player'),'conserva la acción');
 let c=toPlayer(fight(scene('cleric',2,[['z','zombie',20],['o','ogre',24]]),['z','o']));
 c=A.use(c,'turn-undead',{random:()=>.01,distance:()=>20,now:5}).state;
 assert.ok(c.actors.z.conditions.includes('frightened'));assert.ok(!c.actors.o.conditions.includes('frightened'));
 A.expire(c,6);assert.ok(!c.actors.z.conditions.includes('frightened'));
 const w=scene('wizard',5,[]);w.player.features.capacityUses={...w.player.features.capacityUses,'class:slot:2':1,'class:slot:1':2};
 const back=A.use(w,'arcane-recovery').state;assert.equal(back.player.features.capacityUses['class:slot:2'],0);assert.equal(back.player.features.capacityUses['class:slot:1'],1);
});
test('a 0 PG: éxitos, fallos, 1 y 20 naturales, estable y muerte',()=>{
 const s=scene('fighter',1,[]);s.player.hp=0;assert.equal(A.life(s.player),'dying');
 let r=A.deathSave(s,{random:dice([1,20])});assert.equal(r.state.player.deathSaves.failures,2);
 r=A.deathSave(r.state,{random:dice([9,20])});assert.equal(r.life,'dead');assert.throws(()=>A.deathSave(r.state));
 let ok=s;for(let i=0;i<3;i++)ok=A.deathSave(ok,{random:dice([10,20])}).state;assert.equal(A.life(ok.player),'stable');
 assert.equal(A.wake(ok).player.hp,1);assert.equal(A.deathSave(s,{random:dice([20,20])}).state.player.hp,1);
 assert.ok(C.validState(A.wake(ok)));
});
test('las criaturas usan arco, jabalina y ataque múltiple; los efectos salen del texto',()=>{
 const s=id=>K.strikes((()=>{const a=B.instantiate(id),c=K.complete(a,texts);if(c)a.actions=c;return a;})(),texts);
 assert.ok(s('goblin').some(x=>x.ranged&&x.reach===80&&x.longFt===320));
 assert.ok(s('orc').some(x=>x.ranged&&x.reach===30));assert.equal(s('wolf').length,1);
 assert.equal(s('brown-bear')[0].parts,2);assert.ok(s('guard').length,'el guardia puede pelear');
 assert.equal(s('bandit-captain').find(x=>x.parts>1)?.parts,3);
 const rider=(id,n)=>K.rider(B.instantiate(id),'action-'+n,texts);
 assert.deepEqual(rider('wolf',0),{ability:'str',dc:11,condition:'prone'});
 assert.equal(rider('giant-spider',0).dice,'2d8');assert.equal(rider('goblin',0),null);
 const idle=Object.keys(D.monsters).filter(id=>!s(id).length);
 assert.ok(idle.length<=7,'sin ataques automáticos: '+idle.join());
});
test('la mesa se instala en el motor con sus archivos y estilos',()=>{
 const hook=fs.readFileSync(path.join(__dirname,'../juego/core/fh-multimode-save-hook.js'),'utf8');
 for(const f of ['fh-dnd-creature-tactics.js','fh-dnd-class-actions.js','fh-dnd-table.js','fh-dnd-table.css'])assert.ok(hook.includes(f)&&fs.existsSync(path.join(__dirname,R,f)),f);
 assert.match(hook,/FHDndCombatSession\?\.tableTick/);
});

test('Las fichas muestran un símbolo propio por criatura y su tamaño', () => {
  const T = require(R + 'fh-dnd-tokens.js');
  assert.equal(T.glyph('goblin', 'humanoid'), '👺');
  assert.equal(T.glyph('triceratops', 'beast'), '🦏');
  assert.equal(T.glyph('ogre-zombie', 'undead'), '🧟');
  assert.equal(T.glyph('bearded-devil', 'fiend'), '😈');
  assert.equal(T.glyph('criatura-casera', 'plant'), '🌿');
  assert.ok(T.scale('Gargantuan') > T.scale('Large') && T.scale('Large') > T.scale('Tiny'));
});

test('pasar el turno no le quita sus criaturas a la IA: siguen jugando cada ronda', () => {
  const engine = fs.readFileSync(path.join(__dirname, R, 'fh-dnd-engine.js'), 'utf8');
  const body = engine.slice(engine.indexOf('function finishClockRound()'), engine.indexOf('// Estas tiradas usan el mismo'));
  assert.match(engine, /if\(!auto\)dmTakesControl\(/);
  for (const call of body.match(/creatureTurn\(\{[^}]*\},\{[^}]*\}/g)) assert.match(call, /auto:true/);
});
test('Las fichas se quitan del mapa con el Three.js que usa el juego', () => {
  const THREE = require('../juego/assets/vendor/three.min.js'), T = require('../juego/rules/dnd/fh-dnd-tokens.js'), fs = require('node:fs'), path = require('node:path');
  const ctx = new Proxy({}, {get: () => () => {}, set: () => true}), doc = {createElement: () => ({getContext: () => ctx, width: 0, height: 0})}, scene = new THREE.Group();
  const a = T.build(THREE, doc, {id: 'x', species: 'commoner', relation: 'neutral', type: 'humanoid', name: 'Nerea'}, {neutral: 0x888888});
  scene.add(a); assert.equal(scene.children.length, 1); T.dispose(a); assert.equal(scene.children.length, 0);
  // Este método no existe en la versión del motor (r128): quitar o cambiar una criatura fallaba en silencio.
  const root = path.join(__dirname, '../juego'), walk = d => fs.readdirSync(d, {withFileTypes: true}).flatMap(e => e.name === 'vendor' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []);
  assert.deepEqual(walk(root).filter(f => /\.removeFromParent\(/.test(fs.readFileSync(f, 'utf8'))), []);
});
test('la gente no hostil no cierra el paso: el camino usa «blocks» y no «occupied»', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../juego/rules/dnd/fh-dnd-engine.js'), 'utf8');
  assert.match(src, /function blocks\(floor,x,z\)[\s\S]{0,420}relation!=='hostile'\)return false/); assert.match(src, /occupied:blocks/);
});
