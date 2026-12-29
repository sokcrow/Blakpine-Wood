'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const R='../juego/mundo/',Red=require(R+'fh-mundo-red'),W=require('../juego/assets/fh-weather-core'),V=require(R+'fh-mundo-villa'),O=require(R+'fh-mundo-odhar'),A=require(R+'fh-mundo-abasto'),C=require(R+'fh-mundo-cosas'),P=require(R+'fh-mundo-partida');
const initialRations=V.shops.almacen.goods.raciones;
const maps={villa:V,odhar:O,puerto:require(R+'fh-mundo-puerto')},origin={year:1492,month:11,day:3,minutes:570};
function storage(){const data=new Map();return {data,get length(){return data.size},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};}
function clock(n){const s={clock:{...origin}};for(let left=n;left>0;left-=Math.min(left,1440))W.advanceClock(s,Math.min(1440,left));return s.clock;}
const go=(st,current='odhar',c=origin)=>Red.open({storage:st,maps,current,clock:c});
test('barco descarga en puerto; dos carretas llevan la misma carga a villas sin duplicar',()=>{
 const st=storage();let w=go(st),p=w.market('puerto').shops.almacen,v=w.market('villa').shops.almacen,o=w.market('odhar').shops.almacen;
 w.tick(clock(30));a.equal(p.stock.raciones,0);a.equal(w.view().shipments[0].to,'puerto');
 w.tick(clock(210));a.equal(p.stock.raciones,0);a.equal(w.view().shipments[0].status,'descargando');
 w=go(st,'puerto');p=w.market('puerto').shops.almacen;v=w.market('villa').shops.almacen;o=w.market('odhar').shops.almacen;
 w.tick(clock(240));a.equal(p.stock.raciones,12);a.equal(v.stock.raciones,initialRations);
 w.tick(clock(285));a.equal(p.stock.raciones,0);a.equal(v.stock.raciones,initialRations);
 w.tick(clock(405));a.equal(v.stock.raciones,initialRations);w.tick(clock(435));a.equal(v.stock.raciones,initialRations + 12);
 w.tick(clock(480));a.equal(v.stock.raciones,initialRations + 4);a.equal(o.stock.raciones,20);
 w.tick(clock(720));a.equal(o.stock.raciones,20);w.tick(clock(750));
 a.equal(w.market('odhar').shops.almacen.stock.raciones,28);a.equal(w.snapshot().state.stock.costa.raciones,168);
 w=go(st,'odhar');w.tick(clock(750));a.equal(w.market('odhar').shops.almacen.stock.raciones,28);
});
test('la compra real afecta lo que sale del puerto; no hay reposición mágica al amanecer',()=>{
 const st=storage(),w=go(st,'puerto'),m=w.market('puerto');w.tick(clock(240));a.equal(m.shops.almacen.stock.raciones,12);
 for(let i=0;i<11;i++){m.purse+=50;a.equal(m.buy('almacen','raciones').ok,true);}
 w.save(clock(240));w.tick(clock(285));a.equal(m.shops.almacen.stock.raciones,0);a.equal(w.snapshot().state.shipments['carreta-puerto.mar.1'].cargo.raciones,1);
 m.dawn(1);m.dawn(2);a.equal(m.shops.almacen.stock.raciones,0);
 m.shops.almacen.stock.antorcha=0;m.dawn(3);a.equal(m.shops.almacen.stock.antorcha,maps.puerto.shops.almacen.goods.antorcha);
});
test('viajar y reabrir las tres zonas conserva reloj, bolsa, dinero y cartucho',()=>{
 const st=storage();let w=go(st,'villa'),m=w.market('villa');m.bag.raciones=3;m.purse=1234;
 w.tick(clock(240));a.equal(w.journey('odhar'),240);a.equal(w.journey('puerto'),120);w.save(clock(240));
 w=go(st,'puerto');a.deepEqual(w.clock(),clock(240));a.equal(w.journey('odhar'),360);a.equal(w.market('puerto').purse,1234);a.equal(w.market('puerto').bag.raciones,3);
 w.tick(clock(750));w.save(clock(750));const packed=P.pack(st),restore=storage();a.ok(P.read(JSON.stringify(packed)).ok);a.ok(P.load(restore,packed.data));
 w=go(restore,'villa');a.equal(w.market('villa').shops.almacen.stock.raciones,initialRations + 4);a.equal(w.market('odhar').shops.almacen.stock.raciones,28);a.equal(w.market('villa').bag.raciones,3);
 w.tick(clock(240));w.tick(clock(750));a.equal(w.market('odhar').shops.almacen.stock.raciones,28);
});
test('avanzar de golpe produce los mismos hitos y no duplica carga',()=>{
 const one=go(storage()),many=go(storage());one.tick(clock(750));for(const n of [30,210,240,285,405,435,480,720,750])many.tick(clock(n));a.deepEqual(one.view().stock,many.view().stock);a.deepEqual(one.snapshot().state.shipments,many.snapshot().state.shipments);
 const loaded=C.things.carreta_abasto({x:0,z:0}),empty=C.things.carreta_abasto({x:0,z:0,loaded:false});a.equal(loaded.length-empty.length,C.wagonCargo().length);
});
test('no se acredita una carga detenida por bandidos ni se pierde al reabrir',()=>{
 const st=storage();let w=go(st);let s=w.snapshot();s.state.links['camino-villa-odhar'].risk=100;s.state.links['camino-villa-odhar'].guards=0;st.setItem(Red.KEY,JSON.stringify(s));w=go(st);
 w.tick(clock(750));a.equal(w.snapshot().state.shipments['carreta.1'].status,'emboscada');a.equal(w.market('odhar').shops.almacen.stock.raciones,20);
 w=go(st);w.tick(clock(800));a.equal(w.market('odhar').shops.almacen.stock.raciones,20);
});
test('migración del libro anterior conserva barco ya en viaje y su destino, añade el puerto sin duplicar',()=>{
 const st=storage();let w=go(st),s=w.snapshot();
 delete s.state.stock.puerto;delete s.markets.puerto;delete s.state.links['mar-puerto'];delete s.state.links['camino-puerto-villa'];
 s.state.links.mar={id:'mar',kind:'barco',from:'costa',to:'villa',minutes:180,unloadMinutes:30,risk:0,guards:0,capacity:26};
 s.state=A.dispatch(s.state,{id:'mar.1',road:'mar',cargo:{raciones:12,sal:8,aceite:6}}).state;
 s.nextShip+=1440;s.shipNo=1;st.setItem(Red.KEY,JSON.stringify(s));w=go(st,'puerto');w.tick(clock(210));a.equal(w.market('villa').shops.almacen.stock.raciones,initialRations + 12);a.equal(w.market('puerto').shops.almacen.stock.raciones,0);a.equal(w.snapshot().state.stock.costa.raciones,168);
});
test('puerto nativo: agua, barco sólido, animales, camino, muelle, tiendas y NPC en lugares utilizables',()=>{
 const L=require(R+'fh-mundo-lugar'),port=maps.puerto,place=L.place(port);
 a.equal(port.city,true);a.equal(place.land.water(0,20),-.9);a.equal(place.land.water(...port.spawn),-Infinity);
 const hull=port.things.find(t=>t.id==='nave-mercante');a.ok(C.things.barco_mercante(hull).some(p=>!p.ghost));
 a.ok(port.things.some(t=>t.kind==='caballo'));a.ok(require(R+'fh-mundo-transporte').routes.puerto.out.length>2);a.ok(!port.things.some(t=>t.kind==='carreta_abasto'));
 a.equal(port.people.filter(x=>x.watch).length,2);a.ok(port.spots.descarga&&port.spots['almacen.frente']);
 a.ok(place.land.ground(...port.spawn).y>=-.1);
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
test('la proyección usa el manifiesto del libro en carga, tránsito y descarga; no duplica lo negociado',()=>{
 const Trans=require(R+'fh-mundo-transporte'),st=storage(),w=go(st,'puerto'),m=w.market('puerto');
 w.tick(clock(240));a.deepEqual(w.view().nextLoads.puerto,{raciones:12,sal:8,aceite:6});
 for(let i=0;i<11;i++){m.purse+=50;a.ok(m.buy('almacen','raciones').ok);}
 a.deepEqual(Trans.plan('puerto',w.view()).cargo,{raciones:1,sal:8,aceite:6});
 w.tick(clock(285));a.deepEqual(Trans.plan('puerto',w.view()).cargo,{raciones:1,sal:8,aceite:6});
 a.deepEqual(w.view().nextLoads.puerto,{});
 w.tick(clock(420));const trip=w.view().shipments.find(t=>t.to==='villa');
 a.ok(trip.status==='descargando');const q=Trans.plan('villa',w.view());
 a.deepEqual(q.cargo,Trans.unload(trip,w.view().minute).remaining);a.equal(w.market('villa').shops.almacen.stock.raciones,initialRations);
 w.tick(clock(435));a.equal(w.market('villa').shops.almacen.stock.raciones,initialRations + 1);a.deepEqual(w.view().nextLoads.villa,{raciones:8,sal:6,aceite:4});
});

const escortId='carreta-puerto.mar.1', player='Bruna';
const observed=(k,near=true,id=escortId)=>({id:id+'-salida',k,near});
function prepared(st=storage()){
 const w=go(st,'puerto');w.tick(clock(285));return {st,w};
}
function walkEscort(w,from=0,to=.90){
 for(let k=from;k<=to+.0001;k+=.01)w.escortObserve({id:escortId,player,observed:observed(k),walking:true});
}
function walkRoad(w) {
 const args={id:escortId,player};
 const {march}=w.escortResume(args);
 for(let meters=march.meters+1;meters<=march.total;meters++) {
   const result=w.escortMarch({...args,meters});
   if(!result.ok) a.fail(result.why);
 }
}
test('escolta física: contrato único, marcha, viaje explícito, descarga, pago reservado una vez y persistente',()=>{
 const {st,w}=prepared(), originShop=w.market('puerto').shops.almacen, coins=originShop.coins, money=w.market('puerto').purse;
 a.equal(w.escortView(player).offers[0].id,escortId);
 a.equal(w.escortAccept({id:escortId,player,observed:observed(0,false)}).ok,false);
 a.equal(w.escortAccept({id:escortId,player,observed:observed(.21)}).ok,false);
 a.equal(w.escortAccept({id:escortId,player,observed:observed(0)}).ok,true);a.equal(originShop.coins,coins-50);
 a.equal(w.escortAccept({id:escortId,player:'Nim',observed:observed(0)}).ok,false);
 a.equal(w.escortBeginTravel({id:escortId,player,atExit:true}).ok,false);
 walkEscort(w,0,.48);w.save(clock(285));const reopened=go(st,'puerto');a.ok(reopened.escortActive(player).credit>.40);
 // Igual id / avance, no salto tras recarga.
 walkEscort(reopened,.48,.90);a.ok(reopened.escortReady({id:escortId,player,atExit:true}));
 a.equal(reopened.escortBeginTravel({id:escortId,player,atExit:false}).ok,false);
 const depart=reopened.escortBeginTravel({id:escortId,player,atExit:true});a.equal(depart.ok,true);a.equal(depart.minutes,120);
 a.equal(reopened.escortBeginTravel({id:escortId,player,atExit:true}).ok,false);
 a.equal(depart.march.total,8000);
 a.equal(reopened.escortMarch({id:escortId,player,meters:8000}).ok,false);
 a.ok(reopened.escortMarch({id:escortId,player,meters:1,clock:clock(285)}).ok);
 reopened.tick(clock(405));
 a.equal(reopened.escortEndTravel({id:escortId,player}).ok,false);
 a.equal(reopened.escortResume({id:escortId,player}).march.meters,1);
 walkRoad(reopened);
 a.equal(reopened.escortEndTravel({id:escortId,player}).ok,true);
 let destination=go(st,'villa');a.equal(destination.escortClaim({id:escortId,player,nearDepot:true}).ok,false);
 destination.tick(clock(435));a.equal(destination.market('villa').shops.almacen.stock.raciones,initialRations + 12);
 a.equal(destination.escortClaim({id:escortId,player:'Nim',nearDepot:true}).ok,false);
 a.equal(destination.escortClaim({id:escortId,player,nearDepot:false}).ok,false);
 a.equal(destination.escortClaim({id:escortId,player,nearDepot:true}).ok,true);a.equal(destination.market('villa').purse,money+50);
 a.equal(destination.escortClaim({id:escortId,player,nearDepot:true}).ok,false);
 destination=go(st,'villa');a.equal(destination.market('villa').purse,money+50);a.equal(destination.escortView(player).done,1);
 a.equal(destination.escortClaim({id:escortId,player,nearDepot:true}).ok,false);
});
test('esperar, caminar sin carro, saltar de posición o viajar normalmente no dan paga de escolta',()=>{
 const {st,w}=prepared(),money=w.market('puerto').purse;w.escortAccept({id:escortId,player,observed:observed(0)});
 for(let k=0;k<=.9;k+=.01)w.escortObserve({id:escortId,player,observed:observed(k),walking:false});
 w.escortBreak();walkEscort(w,0,.9);a.ok(w.escortActive(player).credit<.02);a.equal(w.escortReady({id:escortId,player,atExit:true}),false);
 w.tick(clock(435));w.save(clock(435));const dest=go(st,'villa');a.equal(dest.escortClaim({id:escortId,player,nearDepot:true}).ok,false);a.equal(dest.market('villa').purse,money);
 a.ok(dest.escortAbandon({id:escortId,player}).ok);a.equal(dest.escortAbandon({id:escortId,player}).ok,false);
});
test('un fallo de almacenamiento revierte la reserva y el cobro; nunca se confirma dos veces',()=>{
 const {st,w}=prepared(),shop=w.market('puerto').shops.almacen,coins=shop.coins,write=st.setItem;
 st.setItem=()=>{throw Error('quota');};a.equal(w.escortAccept({id:escortId,player,observed:observed(0)}).ok,false);a.equal(shop.coins,coins);a.equal(w.escortActive(player),null);
 st.setItem=write;w.escortAccept({id:escortId,player,observed:observed(0)});walkEscort(w);
 a.ok(w.escortBeginTravel({id:escortId,player,atExit:true}).ok);w.tick(clock(405));walkRoad(w);a.ok(w.escortEndTravel({id:escortId,player}).ok);
 const dest=go(st,'villa');dest.tick(clock(435));const before=dest.market('villa').purse;st.setItem=()=>{throw Error('quota');};
 a.equal(dest.escortClaim({id:escortId,player,nearDepot:true}).ok,false);a.equal(dest.market('villa').purse,before);a.equal(dest.escortActive(player).status,'destino');
 st.setItem=write;a.ok(dest.escortClaim({id:escortId,player,nearDepot:true}).ok);a.equal(dest.market('villa').purse,before+50);
});
test('reserva junto a la carreta cargada antes de salir; la expedición vacía devuelve la paga',()=>{
 const st=storage(),w=go(st,'puerto'),m=w.market('puerto');w.tick(clock(240));
 const q=w.escortView(player).offers[0];a.equal(q.id,escortId);a.equal(q.pending,true);a.equal(q.depart-w.view().minute,45);
 const coins=m.shops.almacen.coins;
 a.equal(w.escortAccept({id:q.id,player,observed:{id:'puerto-local',near:false,k:0}}).ok,false);
 a.ok(w.escortAccept({id:q.id,player,observed:{id:'puerto-local',near:true,k:0}}).ok);
 a.equal(w.escortActive(player).status,'reservada');a.equal(m.shops.almacen.coins,coins-50);
 w.tick(clock(285));a.equal(w.escortActive(player).status,'escolta');a.equal(w.escortActive(player).credit,0);
 const again=go(st,'puerto');a.equal(again.escortActive(player).status,'escolta');
 const empty=go(storage(),'puerto');empty.tick(clock(240));a.ok(empty.escortAccept({id:q.id,player,observed:{id:'puerto-local',near:true,k:0}}).ok);
 const store=empty.market('puerto').shops.almacen,before=store.coins;for(const g of Red.GOODS)store.stock[g]=0;empty.tick(clock(285));
 a.equal(empty.escortActive(player),null);a.equal(empty.snapshot().contracts[q.id].status,'cancelada');a.equal(store.coins,before+50);
});
