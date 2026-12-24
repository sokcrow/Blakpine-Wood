'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const R='../juego/mundo/',Red=require(R+'fh-mundo-red'),W=require('../juego/assets/fh-weather-core'),V=require(R+'fh-mundo-villa'),O=require(R+'fh-mundo-odhar'),A=require(R+'fh-mundo-abasto'),C=require(R+'fh-mundo-cosas'),P=require(R+'fh-mundo-partida');
const maps={villa:V,odhar:O},origin={year:1492,month:11,day:3,minutes:570};
function storage(){const data=new Map();return {data,get length(){return data.size},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};}
function clock(n){const s={clock:{...origin}};for(let left=n;left>0;left-=Math.min(left,1440))W.advanceClock(s,Math.min(1440,left));return s.clock;}
const go=(st,current='odhar',c=origin)=>Red.open({storage:st,maps,current,clock:c});
test('barco, descarga y carreta usan las existencias de las tiendas reales; no hay entrega durante la descarga',()=>{
 const st=storage();let w=go(st),v=w.market('villa').shops.tienda,o=w.market('odhar').shops.almacen;
 w.tick(clock(30));a.equal(v.stock.raciones,12);a.equal(w.view().shipments[0].status,'en_camino');
 w.tick(clock(210));a.equal(v.stock.raciones,12);a.equal(w.view().shipments[0].status,'descargando');
 w=go(st,'villa');v=w.market('villa').shops.tienda;o=w.market('odhar').shops.almacen;a.deepEqual(w.clock(),clock(210));
 w.tick(clock(240));a.equal(v.stock.raciones,24);a.equal(o.stock.raciones,20);
 w.tick(clock(285));a.equal(v.stock.raciones,16);a.equal(o.stock.raciones,20);
 w.tick(clock(525));a.equal(o.stock.raciones,20);a.equal(w.view().shipments[0].status,'descargando');
 w=go(st,'odhar');w.tick(clock(555));a.equal(w.market('odhar').shops.almacen.stock.raciones,28);
 w=go(st,'odhar');w.tick(clock(555));a.equal(w.market('odhar').shops.almacen.stock.raciones,28);
 w.tick(clock(600));a.equal(w.market('odhar').shops.almacen.stock.raciones,28);
 a.equal(w.snapshot().state.stock.costa.raciones,168);
});
test('compra y venta afectan la reserva del transporte; medianoche no resurte los bienes de abasto por arte de magia',()=>{
 const st=storage(),w=go(st,'villa'),m=w.market('villa');w.tick(clock(240));a.equal(m.shops.tienda.stock.raciones,24);
 for(let i=0;i<17;i++){m.purse+=50;a.equal(m.buy('tienda','raciones').ok,true);}
 w.save(clock(240));w.tick(clock(285));a.equal(m.shops.tienda.stock.raciones,6); // reserva de seguridad
 a.equal(w.snapshot().state.shipments['carreta.1'].cargo.raciones,1);
 m.dawn(1);m.dawn(2);a.equal(m.shops.tienda.stock.raciones,6);
 m.shops.tienda.stock.antorcha=0;m.dawn(3);a.equal(m.shops.tienda.stock.antorcha,V.shops.tienda.goods.antorcha);
});
test('partida compartida: viajar o reabrir conserva reloj, bolsa, dinero, ambas tiendas y cartucho',()=>{
 const st=storage();let w=go(st,'villa'),m=w.market('villa');m.bag.raciones=3;m.purse=1234;
 w.tick(clock(240));a.equal(w.journey('odhar'),240);w.save(clock(240));
 w=go(st,'odhar');a.deepEqual(w.clock(),clock(240));a.equal(w.market('odhar').purse,1234);a.equal(w.market('odhar').bag.raciones,3);
 w.tick(clock(555));w.save(clock(555));const packed=P.pack(st),restore=storage();a.ok(P.read(JSON.stringify(packed)).ok);a.ok(P.load(restore,packed.data));
 w=go(restore,'villa');a.equal(w.market('villa').shops.tienda.stock.raciones,16);a.equal(w.market('odhar').shops.almacen.stock.raciones,28);a.equal(w.market('villa').bag.raciones,3);
 w.tick(clock(240));w.tick(clock(555));a.equal(w.market('odhar').shops.almacen.stock.raciones,28);
});
test('avanzar de golpe produce los mismos hitos y no duplica carga; paquete de barco/carretas visible solo durante descarga',()=>{
 const one=go(storage()),many=go(storage());one.tick(clock(555));for(const n of [30,210,240,285,525,555])many.tick(clock(n));a.deepEqual(one.view().stock,many.view().stock);a.deepEqual(one.snapshot().state.shipments,many.snapshot().state.shipments);
 const loaded=C.things.carreta_abasto({x:0,z:0}),empty=C.things.carreta_abasto({x:0,z:0,loaded:false});a.equal(loaded.length-empty.length,C.wagonCargo().length);
});
test('no se acredita una carga detenida por bandidos ni se pierde el estado al reabrir',()=>{
 const st=storage();let w=go(st);let s=w.snapshot(); // forzar encuentro determinista mediante la ruta, en fixture no en producción
 s.state.links['camino-villa-odhar'].risk=100;s.state.links['camino-villa-odhar'].guards=0;st.setItem(Red.KEY,JSON.stringify(s));w=go(st);
 w.tick(clock(555));a.equal(w.snapshot().state.shipments['carreta.1'].status,'emboscada');a.equal(w.market('odhar').shops.almacen.stock.raciones,20);
 w=go(st);w.tick(clock(600));a.equal(w.market('odhar').shops.almacen.stock.raciones,20);
});
test('un almacenamiento fallido no afirma guardar; el registro corrupto no se reemplaza',()=>{
 const st=storage(),w=go(st);st.setItem=()=>{throw Error('quota')};a.equal(w.tick(clock(30)).saved,false);a.equal(w.save(clock(30)),false);
 const bad=storage();bad.setItem(Red.KEY,'{');a.throws(()=>go(bad),/RED_GUARDADO_DANADO/);a.equal(bad.getItem(Red.KEY),'{');
});
test('el navegador carga los tres módulos de los que depende la red antes de inicializarla',()=>{
 const html=require('fs').readFileSync(require('path').resolve(__dirname,'../juego/mundo/index.html'),'utf8');
 const red=html.indexOf('src="fh-mundo-red.js');
 a.ok(red>=0);
 for(const dep of ['fh-mundo-abasto.js','fh-mundo-rutina.js','fh-weather-core.js']){const at=html.indexOf(dep);a.ok(at>=0&&at<red,dep);}
 a.ok(red<html.indexOf('src="fh-mundo-juego.js'));
});
