/* Eirden libre: reloj y abasto compartidos por los asentamientos de la partida.
 * El registro de transporte y las existencias gestionadas se guardan en un solo valor:
 * no se puede guardar una entrega sin su mercancía o revivir un envío al volver al pueblo.
 * El puerto es una escena jugable; sus tiempos y el nombre son provisionales, no lore canónico.
 */
(function(root,factory){
  'use strict';
  const node=typeof module==='object'&&module.exports;
  const api=Object.freeze(factory(node?require('./fh-mundo-abasto.js'):root.FHMundoAbasto,node?require('./fh-mundo-rutina.js'):root.FHMundoRutina,node?require('../assets/fh-weather-core.js'):root.FHWeatherCore));
  if(node)module.exports=api;
  root.FHMundoRed=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(A,T,W){
  'use strict';
  const KEY='lumen.eirden.abasto.v2', GOODS=['raciones','sal','aceite'], SHOPS={puerto:'almacen',villa:'tienda',odhar:'almacen'}, NAMES={costa:'Mar abierto',puerto:'Puerto costero',villa:'Vado del Sauce',odhar:'Beinn Odhar'};
  const ROADS=[{id:'mar-puerto',kind:'barco',from:'costa',to:'puerto',minutes:180,unloadMinutes:30,risk:0,guards:0,capacity:26},{id:'camino-puerto-villa',kind:'carreta',from:'puerto',to:'villa',minutes:120,unloadMinutes:30,risk:16,guards:2,capacity:26},{id:'camino-villa-odhar',kind:'carreta',from:'villa',to:'odhar',minutes:240,unloadMinutes:30,risk:32,guards:2,capacity:18}];
  const SHIP={raciones:12,sal:8,aceite:6}, CART={raciones:8,sal:6,aceite:4}, RESERVE={raciones:6,sal:3,aceite:2};
  const copy=v=>JSON.parse(JSON.stringify(v)), qty=x=>Number.isSafeInteger(x)&&x>=0?x:0, minute=c=>Math.floor(W.absoluteMinute(c)-W.absoluteMinute({year:1000,month:1,day:1,minutes:0}));
  const read=(storage,key)=>{const v=storage.getItem(key);return v===null||v===''?null:JSON.parse(v);};
  function open({storage,maps,current,clock,seed='eirden-abasto-v2'}){
    if(!SHOPS[current]||Object.entries(SHOPS).some(([id,shop])=>!maps?.[id]?.shops?.[shop]))throw Error('RED_MAPAS');
    let saved;
    try{saved=read(storage,KEY);}catch{throw Error('RED_GUARDADO_DANADO');}
    if(saved&&(!saved.state||saved.v!==2||saved.state.v!==1||!saved.markets||!saved.clock||!Number.isSafeInteger(saved.nextShip)||!Array.isArray(saved.carts)))throw Error('RED_GUARDADO_DANADO');
    const legacy=id=>{try{return read(storage,`lumen.${id}.mercado`);}catch{return null;}};
    const market={};
    for(const id of Object.keys(SHOPS)){
      market[id]=T.market(maps[id].shops,{saved:saved?.markets[id]||legacy(id),supplyManaged:{[SHOPS[id]]:GOODS}});
    }
    // Al migrar se conservan las tiendas de cada lugar y la bolsa del asentamiento en que estaba el PJ.
    // Nunca se suman las bolsas de dos guardados antiguos.
    if(saved?.traveler){market[current].purse=qty(saved.traveler.purse);market[current].bag={...saved.traveler.bag};}
    let date=copy(saved?.clock||clock);
    const stocks=()=>Object.fromEntries(Object.keys(SHOPS).map(id=>[id,Object.fromEntries(GOODS.map(g=>[g,qty(market[id].shops[SHOPS[id]].stock[g])]))]));
    let state=saved?.state||A.create({seed,minute:minute(date),places:[{id:'costa',stock:{raciones:180,sal:120,aceite:90}},...Object.entries(stocks()).map(([id,stock])=>({id,stock}))],roads:ROADS});
    // Migración de la previsualización anterior: una carga ya despachada conserva
    // su destino y no vuelve al almacén. Los siguientes barcos usan la nueva costa.
    if(!state.stock.puerto){state.stock.puerto=stocks().puerto;for(const r of ROADS)state.links[r.id]={...(state.links[r.id]||r)};}
    let nextShip=saved?.nextShip??state.minute+30,carts=saved?.carts?.map(x=>({...x,road:x.road||'camino-villa-odhar'}))||[],shipNo=qty(saved?.shipNo),cartNo=qty(saved?.cartNo),lastEvents=Array.isArray(saved?.lastEvents)?saved.lastEvents.slice(-12):[];
    // El mercado vivo es la entrada de compras y ventas; el libro de abasto mueve solo estas mercancías.
    function collect(){for(const [id,stock] of Object.entries(stocks()))state.stock[id]=stock;}
    function mirror(){for(const id of Object.keys(SHOPS))for(const g of GOODS)market[id].shops[SHOPS[id]].stock[g]=qty(state.stock[id][g]);}
    function snapshot(){return {v:2,clock:copy(date),state:copy(state),nextShip,carts:copy(carts),shipNo,cartNo,lastEvents:copy(lastEvents),markets:Object.fromEntries(Object.entries(market).map(([id,m])=>[id,copy(m.save())])),traveler:{purse:market[current].purse,bag:{...market[current].bag}}};}
    function save(c=date){date=copy(c);collect();try{storage.setItem(KEY,JSON.stringify(snapshot()));return true;}catch{return false;}}
    function add(event){lastEvents.push({...event,minute:state.minute});lastEvents=lastEvents.slice(-12);}
    const cargoOf=(s,want,keep={})=>Object.fromEntries(GOODS.map(g=>[g,Math.min(want[g],Math.max(0,qty(s[g])-qty(keep[g])))]).filter(([,n])=>n>0));
    function cargoFrom(node,want,keep={}){return cargoOf(state.stock[node],want,keep);}
    function send(road,id,cargo){if(!Object.keys(cargo).length)return false;state=A.dispatch(state,{id,road,cargo,expected:state.rev}).state;add({kind:'salida',id,road,cargo});return true;}
    function advanceAt(at){
      if(at===state.minute)return;
      const r=A.advance(state,{minute:at,expected:state.rev});state=r.state;
      for(const e of r.result){
        const t=state.shipments[e.id];add({...e,cargo:t.cargo});
        if(e.kind==='entrega'&&t.to==='puerto')carts.push({at:at+45,ship:t.id,road:'camino-puerto-villa'});
        if(e.kind==='entrega'&&t.to==='villa')carts.push({at:at+45,ship:t.id,road:'camino-villa-odhar'});
      }
    }
    function nextTransit(){return Math.min(Infinity,...Object.values(state.shipments).filter(t=>t.status==='en_camino'||t.status==='descargando').map(t=>t.status==='descargando'?t.unloadAt:t.incident?t.at:t.arrive));}
    // Se recorren los hitos cronológicamente hasta el reloj actual incluso al esperar, cambiar de mapa o recargar.
    // Un salto de calendario hacia atrás no hace resucitar la mercancía ni el dinero.
    function tick(c){
      date=copy(c);const to=minute(date);if(!Number.isSafeInteger(to))throw Error('RED_RELOJ');if(to<=state.minute)return {events:[],saved:true};
      collect();const before=lastEvents.length?lastEvents[lastEvents.length-1]:null, events=[];
      let guard=0;
      while(state.minute<to){
        const cartAt=Math.min(Infinity,...carts.map(x=>x.at));
        const at=Math.min(to,Math.max(state.minute,nextShip),Math.max(state.minute,cartAt),Math.max(state.minute,nextTransit()));
        advanceAt(at);
        // Procesar primero llegadas y luego nuevos despachos de la misma hora.
        if(nextShip<=state.minute){const id='mar.'+(++shipNo);send('mar-puerto',id,cargoFrom('costa',SHIP));nextShip=state.minute+1440;}
        const due=carts.filter(x=>x.at<=state.minute);carts=carts.filter(x=>x.at>state.minute);
        for(const x of due){if(x.road==='camino-puerto-villa')send(x.road,'carreta-puerto.'+x.ship,cargoFrom('puerto',SHIP));else send(x.road,'carreta.'+(++cartNo),cargoFrom('villa',CART,RESERVE));}
        if(++guard>10000)throw Error('RED_SALTO_EXCESIVO');
      }
      mirror();
      const start=before?lastEvents.findIndex(x=>x===before)+1:0;
      events.push(...lastEvents.slice(start));
      // Las salidas, entregas y emboscadas se persisten inmediatamente con sus existencias.
      return {events,saved:events.length?save(date):true};
    }
    function view(){
      const t=Object.values(state.shipments).filter(x=>x.status==='en_camino'||x.status==='emboscada'||x.status==='descargando'),stock=stocks();
      return {clock:copy(date),minute:state.minute,shipments:t.map(x=>({...copy(x),eta:Math.max(0,(x.status==='descargando'?x.unloadAt:x.arrive)-state.minute),fromName:NAMES[x.from],toName:NAMES[x.to]})),nextShip:Math.max(0,nextShip-state.minute),nextCart:carts.length?Math.max(0,Math.min(...carts.map(c=>c.at))-state.minute):null,nextDepartures:Object.fromEntries(Object.keys(SHOPS).map(id=>[id,carts.some(c=>state.links[c.road]?.from===id)?Math.max(0,Math.min(...carts.filter(c=>state.links[c.road]?.from===id).map(c=>c.at))-state.minute):null])),nextLoads:Object.fromEntries(Object.keys(SHOPS).map(id=>[id,carts.some(c=>state.links[c.road]?.from===id)?cargoOf(stock[id],id==='puerto'?SHIP:CART,id==='villa'?RESERVE:{}):{}])),lastEvents:copy(lastEvents),stock};
    }
    // Al restaurar, tiendas y libro son parte de la misma instantánea; las existencias de las tiendas mandan.
    collect();
    return {market:id=>market[id],current,clock:()=>copy(date),save,tick,view,snapshot,journey:to=>SHOPS[to]&&to!==current?Math.abs(({puerto:0,villa:120,odhar:360})[to]-({puerto:0,villa:120,odhar:360})[current]):0};
  }
  return {open,KEY,GOODS,SHOPS,NAMES,ROADS};
});
