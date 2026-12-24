'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),A=require('../juego/mundo/fh-mundo-abasto.js');
function start(risk=0,guards=2){return A.create({seed:'qa',places:[{id:'costa',stock:{raciones:100}},{id:'villa',stock:{raciones:10}},{id:'fuerte',stock:{raciones:0}}],roads:[{id:'mar',kind:'barco',from:'costa',to:'villa',minutes:180,risk:0,guards:0,capacity:70},{id:'camino',kind:'carreta',from:'villa',to:'fuerte',minutes:60,risk,guards,capacity:12}]});}
test('barco descarga una sola vez; después se reserva la carga de carreta',()=>{
 let s=start(),r=A.dispatch(s,{id:'b1',road:'mar',cargo:{raciones:50}});s=r.state;
 a.equal(s.stock.costa.raciones,50);a.equal(s.stock.villa.raciones,10);a.throws(()=>A.dispatch(s,{id:'b1',road:'mar',cargo:{raciones:1}}),/ENVIO/);
 s=A.advance(s,{minute:180}).state;a.equal(s.stock.villa.raciones,60);s=A.advance(s,{minute:180}).state;a.equal(s.stock.villa.raciones,60);
 s=A.dispatch(s,{id:'c1',road:'camino',cargo:{raciones:10},reward:150}).state;s=A.hire(s,{id:'c1',player:'pj1'}).state;
 a.equal(s.stock.villa.raciones,50);a.throws(()=>A.hire(s,{id:'c1',player:'pj2'}),/CONTRATO/);
 s=A.advance(s,{minute:240}).state;a.equal(s.stock.fuerte.raciones,10);a.equal(s.wallets.pj1,150);
 s=A.advance(JSON.parse(JSON.stringify(s)),{minute:300}).state;a.equal(s.wallets.pj1,150);a.equal(s.stock.fuerte.raciones,10);
});
test('una emboscada no se convierte en entrega al adelantar el reloj; se resuelve con resultado del motor',()=>{
 let s=start(100,0);s=A.dispatch(s,{id:'c1',road:'camino',cargo:{raciones:10},reward:80}).state;s=A.hire(s,{id:'c1',player:'pj1'}).state;
 s=A.advance(s,{minute:90}).state;a.equal(s.shipments.c1.status,'emboscada');a.equal(s.stock.fuerte.raciones,0);a.equal(s.wallets.pj1,undefined);
 a.equal(A.local(s,'camino')[0].progress,.5);a.equal(A.local(s,'mar').length,0);
 s=A.resolve(s,{id:'c1',won:true}).state;a.equal(s.shipments.c1.status,'entregado');a.equal(s.wallets.pj1,80);a.equal(s.stock.fuerte.raciones,10);a.throws(()=>A.resolve(s,{id:'c1',won:true}),/ENCUENTRO/);
});
test('si los bandidos ganan se pierde la carga, no se paga el contrato, no se recrea al cargar',()=>{
 let s=start(100,0);s=A.dispatch(s,{id:'c1',road:'camino',cargo:{raciones:10},reward:80}).state;s=A.hire(s,{id:'c1',player:'pj1'}).state;s=A.advance(s,{minute:90}).state;s=A.resolve(s,{id:'c1',won:false}).state;
 s=A.advance(JSON.parse(JSON.stringify(s)),{minute:180}).state;a.equal(s.shipments.c1.status,'perdido');a.equal(s.stock.fuerte.raciones,0);a.equal(s.wallets.pj1,undefined);
});
test('carga inválida, revisión antigua y retroceso no mutan el estado; no aparecen vehículos en otras zonas',()=>{
 let s=start(),before=JSON.stringify(s);a.throws(()=>A.dispatch(s,{id:'x',road:'camino',cargo:{raciones:11}}),/CARGA/);a.equal(JSON.stringify(s),before);
 s=A.dispatch(s,{id:'c',road:'camino',cargo:{raciones:2}}).state;a.throws(()=>A.advance(s,{minute:20,expected:0}),/REVISION/);
 s=A.advance(s,{minute:15}).state;a.equal(A.local(s,'camino').length,1);a.equal(A.local(s,'costa').length,0);a.throws(()=>A.advance(s,{minute:2}),/RELOJ/);
});
