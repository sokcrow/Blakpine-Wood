'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const G=require('../juego/rules/dnd/fh-dnd-goap.js');
const wolf={id:'lobo',hp:11,maxHp:11,int:3,speedLeftFt:40,actionAvailable:true,strikes:[{id:'bite',reach:5,ranged:false,average:7}]};
const pc=d=>({id:'player',hp:20,maxHp:20,distanceFt:d,visible:true});
const does=r=>r.steps.map(s=>s.do);

test('adyacente ataca; a 30 ft se acerca y ataca; a 80 ft solo se acerca',()=>{
 assert.deepEqual(does(G.decide({self:wolf,targets:[pc(5)]})),['strike']);
 const mid=G.decide({self:wolf,targets:[pc(30)]});
 assert.deepEqual(does(mid),['approach','strike']);assert.equal(mid.steps[0].stopAtFt,5);
 const far=G.decide({self:wolf,targets:[pc(80)]});
 assert.equal(far.goal,'position');assert.deepEqual(does(far),['approach']);
});
test('arquero ataca a distancia sin acercarse',()=>{
 const archer={...wolf,int:10,strikes:[{id:'bow',reach:80,ranged:true,average:5},{id:'sword',reach:5,average:6}]};
 const r=G.decide({self:archer,targets:[pc(60)]});
 assert.deepEqual(does(r),['strike']);assert.equal(r.steps[0].preferRanged,true);
});
test('moral: una criatura lista y malherida huye; una bestia con manada sigue luchando',()=>{
 assert.equal(G.decide({self:{...wolf,int:10,hp:2},targets:[pc(5)]}).goal,'survive');
 assert.equal(G.decide({self:{...wolf,hp:2},targets:[pc(5)],allies:2}).goal,'attack');
 assert.equal(G.decide({self:{...wolf,hp:2},targets:[pc(5)],allies:0}).goal,'survive');
 assert.equal(G.decide({self:{...wolf,frightened:true},targets:[pc(5)],allies:3}).goal,'survive');
});
test('sin movimiento ni alcance esquiva; sin enemigos visibles espera',()=>{
 assert.deepEqual(does(G.decide({self:{...wolf,speedLeftFt:0},targets:[pc(30)]})),['dodge']);
 assert.deepEqual(does(G.decide({self:wolf,targets:[]})),['hold']);
 assert.deepEqual(does(G.decide({self:wolf,targets:[{...pc(5),visible:false}]})),['hold']);
});
test('blanco: el más cercano; una criatura lista remata al más herido',()=>{
 const t=[{id:'a',hp:20,maxHp:20,distanceFt:10,visible:true},{id:'b',hp:2,maxHp:20,distanceFt:15,visible:true}];
 assert.equal(G.chooseTarget({self:wolf,targets:t}).id,'a');
 assert.equal(G.chooseTarget({self:{...wolf,int:12},targets:t}).id,'b');
});
test('destino en línea recta: se detiene a su alcance o se aleja',()=>{
 const from={floor:0,x:0,z:0},to={floor:0,x:3.048,z:0};
 const near=G.destination(from,to,{stopAtFt:5,budgetFt:30});assert.ok(Math.abs(near.x-1.524)<1e-9);
 const away=G.destination(from,to,{budgetFt:5,away:true});assert.ok(Math.abs(away.x+1.524)<1e-9);
 assert.equal(G.destination(from,{floor:0,x:1.5,z:0},{stopAtFt:5}),null);
});
test('el GOAP DnD no depende de la IA de Sombras y el motor lo carga',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../juego/rules/dnd/fh-dnd-goap.js'),'utf8');
 assert.doesNotMatch(src,/FHShadowAI|FHNPCGOAP|fhHorror|shadowRuntime/);
 const hook=fs.readFileSync(path.join(__dirname,'../juego/core/fh-multimode-save-hook.js'),'utf8');
 assert.match(hook,/rules\/dnd\/fh-dnd-goap\.js/);
 const engine=fs.readFileSync(path.join(__dirname,'../juego/rules/dnd/fh-dnd-engine.js'),'utf8');
 assert.match(engine,/FHDndGoap\.decide/);assert.match(engine,/function moveMapCreatureTo/);
});
test('con el rival encima prefiere el arma cuerpo a cuerpo aunque el arco pegue un poco más',()=>{
 const strikes=[{id:'arco',reach:150,ranged:true,average:6},{id:'espada',reach:5,ranged:false,average:5.5}];
 assert.equal(G.bestStrike(strikes,5).now.id,'espada');
 assert.equal(G.bestStrike(strikes,30).now.id,'arco');
});
