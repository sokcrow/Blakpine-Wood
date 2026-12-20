'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../juego/assets/fh-mechanisms.js');
const door={id:'puerta',type:'door',a:{x:14,y:9},b:{x:14,y:10}};
const A={id:'A',type:'misc',modelId:'placa_presion_medieval',x:6.5,y:12.5,w:.92,h:.92,mechanism:{kind:'plate',targets:['puerta'],flag:'pinchos_off'}};
const B={id:'B',type:'misc',modelId:'placa_presion_medieval',x:9.5,y:6.5,w:.92,h:.92,mechanism:{kind:'plate',targets:['puerta']}};

test('el modelo identifica placa y botón aunque falte la configuración',()=>{
 assert.equal(M.kindOf({modelId:'placa_presion_medieval'}),'plate');
 assert.equal(M.kindOf({modelId:'boton_pared_medieval'}),'button');
 assert.equal(M.kindOf({modelId:'arcon_reforzado_medieval'}),null);
 assert.deepEqual(M.spec({modelId:'boton_pared_medieval',mechanism:{targets:['p','p','../x']}}),{kind:'button',targets:['p'],flag:''});
});
test('dos placas: solo una pisada → cerrada; ambas → abierta; modo cualquiera abre con una',()=>{
 const items=[door,A,B];
 let down=M.pressed(items,[{x:6.5,y:12.4}]);
 assert.deepEqual([...down],['A']);
 assert.equal(M.desired(items,down).doors.get('puerta'),false);
 assert.equal(M.desired(items,down).flags.get('pinchos_off'),true);
 down=M.pressed(items,[{x:6.5,y:12.4},{x:9.3,y:6.7}]);
 assert.equal(M.desired(items,down).doors.get('puerta'),true);
 assert.equal(M.desired([{...door,mechanismMode:'any'},A,B],M.pressed(items,[{x:9.5,y:6.5}])).doors.get('puerta'),true);
});
test('placa atascada cuenta como pisada; la rotación respeta la huella',()=>{
 assert.ok(M.pressed([{...B,stuck:true}],[]).has('B'));
 const long={id:'L',modelId:'placa_presion_medieval',x:5,y:5,w:2,h:.5,rotation:90};
 assert.ok(M.onPlate(long,{x:5,y:5.9}));assert.ok(!M.onPlate(long,{x:5.9,y:5}));
});
test('el runtime solo actúa al cambiar y cierra al soltar',()=>{
 const calls=[];let bodies=[{x:6.5,y:12.5}];
 const rt=M.createRuntime({items:()=>[door,A,{...B,stuck:true}],bodies:()=>bodies,setDoor:(id,o)=>calls.push([id,o]),setFlag:(id,v)=>calls.push([id,v])});
 rt.tick(1000);rt.tick(2000);
 assert.deepEqual(calls,[['puerta',true],['pinchos_off',true]]);
 bodies=[];rt.tick(3000);
 assert.deepEqual(calls.slice(2),[['puerta',false],['pinchos_off',false]]);
});
test('el botón se convierte en interacción «usar» sin pisar la del DM; la placa no bloquea',()=>{
 const button={id:'btn',type:'misc',modelId:'boton_pared_medieval',mechanism:{kind:'button',targets:['puerta'],flag:'f'}};
 const custom={id:'c',type:'misc',modelId:'boton_pared_medieval',interact:{id:'x',verb:'use',effects:[]}};
 const plate={...A,blocksMovement:true};
 const data={floors:[{items:[button,custom,plate]}]};
 assert.equal(M.upgradeMap(data),1);
 assert.equal(button.interact.verb,'use');
 assert.deepEqual(button.interact.effects.slice(0,2),[{type:'toggleDoor',id:'puerta'},{type:'toggleFlag',id:'f'}]);
 assert.equal(custom.interact.id,'x');assert.equal(plate.blocksMovement,false);
});
test('los vínculos del DM muestran placas y botones',()=>{
 const L=require('../juego/assets/fh-dm-links.js');
 const r=L.compute([door,A,B,{id:'trampa',type:'misc',interact:{conditions:[{flag:'pinchos_off',is:false}]}}]);
 assert.deepEqual(r.links.map(l=>[l.kind,l.from,l.to]),[['trigger','A','puerta'],['flag','A','trampa'],['trigger','B','puerta']]);
});
