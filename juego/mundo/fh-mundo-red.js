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
  const KEY='lumen.eirden.abasto.v2', GOODS=['raciones','sal','aceite'], SHOPS={puerto:'almacen',villa:'almacen',odhar:'almacen'}, NAMES={costa:'Mar abierto',puerto:'Puerto costero',villa:'Vado del Sauce',odhar:'Beinn Odhar'};
  const ROADS=[{id:'mar-puerto',kind:'barco',from:'costa',to:'puerto',minutes:180,unloadMinutes:30,risk:0,guards:0,capacity:26},{id:'camino-puerto-villa',kind:'carreta',from:'puerto',to:'villa',minutes:120,unloadMinutes:30,risk:16,guards:2,capacity:26},{id:'camino-villa-odhar',kind:'carreta',from:'villa',to:'odhar',minutes:240,unloadMinutes:30,risk:32,guards:2,capacity:18}];
  const SHIP={raciones:12,sal:8,aceite:6}, CART={raciones:8,sal:6,aceite:4}, RESERVE={raciones:6,sal:3,aceite:2};
  const ESCORT_ROAD='camino-puerto-villa', ESCORT_PAY=50, ESCORT_MIN=.45, ESCORT_END=.80;
  const copy=v=>JSON.parse(JSON.stringify(v)), qty=x=>Number.isSafeInteger(x)&&x>=0?x:0, minute=c=>Math.floor(W.absoluteMinute(c)-W.absoluteMinute({year:1000,month:1,day:1,minutes:0}));
  const dawnFrom=W.absoluteMinute({year:1000,month:1,day:1,minutes:0})-300;
  const read=(storage,key)=>{const v=storage.getItem(key);return v===null||v===''?null:JSON.parse(v);};
  function open({storage,maps,current,clock,seed='eirden-abasto-v2'}){
    if(!SHOPS[current]||Object.entries(SHOPS).some(([id,shop])=>!maps?.[id]?.shops?.[shop]))throw Error('RED_MAPAS');
    let saved;
    try{saved=read(storage,KEY);}catch{throw Error('RED_GUARDADO_DANADO');}
    if(saved&&(!saved.state||saved.v!==2||saved.state.v!==1||!saved.markets||!saved.clock||!Number.isSafeInteger(saved.nextShip)||!Array.isArray(saved.carts)))throw Error('RED_GUARDADO_DANADO');
    const legacy=id=>{try{return read(storage,`lumen.${id}.mercado`);}catch{return null;}};
    const market={};
    for(const id of Object.keys(SHOPS)){
      market[id]=T.market(maps[id].shops,{saved:saved?.markets[id]||legacy(id),supplyManaged:{[SHOPS[id]]:GOODS},settlement:'pueblo',regional:true});
    }
    // Al migrar se conservan las tiendas de cada lugar y la bolsa del asentamiento en que estaba el PJ.
    // Nunca se suman las bolsas de dos guardados antiguos.
    if(saved?.traveler){market[current].purse=qty(saved.traveler.purse);market[current].bag={...saved.traveler.bag};}
    let date=copy(saved?.clock||clock);
    let contracts=copy(saved?.contracts||{}), sight=null;
    if(!contracts||Array.isArray(contracts)||typeof contracts!=='object')throw Error('RED_GUARDADO_DANADO');
    const stocks=()=>Object.fromEntries(Object.keys(SHOPS).map(id=>[id,Object.fromEntries(GOODS.map(g=>[g,qty(market[id].shops[SHOPS[id]].stock[g])]))]));
    let state=saved?.state||A.create({seed,minute:minute(date),places:[{id:'costa',stock:{raciones:180,sal:120,aceite:90}},...Object.entries(stocks()).map(([id,stock])=>({id,stock}))],roads:ROADS});
    // Las entregas previas abastecían la tienda. Al introducir el almacén, deja
    // esas existencias allí y empieza la red con la reserva inicial del almacén.
    if(saved&&!saved.markets?.villa?.shops?.almacen)state.stock.villa=stocks().villa;
    // Migración de la previsualización anterior: una carga ya despachada conserva
    // su destino y no vuelve al almacén. Los siguientes barcos usan la nueva costa.
    if(!state.stock.puerto){state.stock.puerto=stocks().puerto;for(const r of ROADS)state.links[r.id]={...(state.links[r.id]||r)};}
    let nextShip=saved?.nextShip??state.minute+30,carts=saved?.carts?.map(x=>({...x,road:x.road||'camino-villa-odhar'}))||[],shipNo=qty(saved?.shipNo),cartNo=qty(saved?.cartNo),lastEvents=Array.isArray(saved?.lastEvents)?saved.lastEvents.slice(-12):[];
    // El mercado vivo es la entrada de compras y ventas; el libro de abasto mueve solo estas mercancías.
    function collect(){for(const [id,stock] of Object.entries(stocks()))state.stock[id]=stock;}
    function mirror(){for(const id of Object.keys(SHOPS))for(const g of GOODS)market[id].shops[SHOPS[id]].stock[g]=qty(state.stock[id][g]);}
    function snapshot(){return {v:2,clock:copy(date),state:copy(state),nextShip,carts:copy(carts),shipNo,cartNo,lastEvents:copy(lastEvents),contracts:copy(contracts),markets:Object.fromEntries(Object.entries(market).map(([id,m])=>[id,copy(m.save())])),traveler:{purse:market[current].purse,bag:{...market[current].bag}}};}
    function save(c=date){date=copy(c);collect();try{storage.setItem(KEY,JSON.stringify(snapshot()));return true;}catch{return false;}}
    function add(event){lastEvents.push({...event,minute:state.minute});lastEvents=lastEvents.slice(-12);}
    const cargoOf=(s,want,keep={})=>Object.fromEntries(GOODS.map(g=>[g,Math.min(want[g],Math.max(0,qty(s[g])-qty(keep[g])))]).filter(([,n])=>n>0));
    function cargoFrom(node,want,keep={}){return cargoOf(state.stock[node],want,keep);}
    function send(road,id,cargo){
      const c=contracts[id];if(!Object.keys(cargo).length){if(c?.status==='reservada'){market[c.from].shops[SHOPS[c.from]].coins+=c.pay;c.status='cancelada';add({kind:'escolta_cancelada',id,place:c.from,cargo:{}});}return false;}
      state=A.dispatch(state,{id,road,cargo,expected:state.rev}).state;if(c?.status==='reservada'){c.status='escolta';c.k=0;c.credit=0;sight=null;}add({kind:'salida',id,road,cargo});return true;
    }
    const economyDay=at=>{
      const day=Math.floor((at+dawnFrom)/1440);
      let changed=false;
      for(const m of Object.values(market))if(m.economyDay(day))changed=true;
      return changed;
    };
    function advanceAt(at){
      if(at===state.minute)return;
      const r=A.advance(state,{minute:at,expected:state.rev});state=r.state;
      for(const e of r.result){
        const t=state.shipments[e.id];add({...e,cargo:t.cargo});
        if(e.kind==='entrega'&&t.kind==='carreta')market[t.to]?.caravan();
        if(e.kind==='entrega'&&t.to==='puerto')carts.push({at:at+45,ship:t.id,road:'camino-puerto-villa'});
        if(e.kind==='entrega'&&t.to==='villa')carts.push({at:at+45,ship:t.id,road:'camino-villa-odhar'});
      }
    }
    function nextTransit(){return Math.min(Infinity,...Object.values(state.shipments).filter(t=>t.status==='en_camino'||t.status==='descargando').map(t=>t.status==='descargando'?t.unloadAt:t.incident?t.at:t.arrive));}
    // Se recorren los hitos cronológicamente hasta el reloj actual incluso al esperar, cambiar de mapa o recargar.
    // Un salto de calendario hacia atrás no hace resucitar la mercancía ni el dinero.
    function tick(c){
      date=copy(c);const to=minute(date);if(!Number.isSafeInteger(to))throw Error('RED_RELOJ');
      let changed=economyDay(state.minute);
      if(to<=state.minute)return {events:[],saved:changed?save(date):true};
      // El carro espera a su escolta durante las paradas y el campamento.
      for (const c of Object.values(contracts)) {
        const t = state.shipments[c.id];
        if (c.status !== 'viaje' || !c.march || t?.status !== 'en_camino') continue;
        const delay = to - state.minute;
        t.depart += delay;
        t.arrive += delay;
        t.unloadAt += delay;
        t.at += delay;
      }
      collect();const before=lastEvents.length?lastEvents[lastEvents.length-1]:null, events=[];
      let guard=0;
      while(state.minute<to){
        const cartAt=Math.min(Infinity,...carts.map(x=>x.at));
        const at=Math.min(to,Math.max(state.minute,nextShip),Math.max(state.minute,cartAt),Math.max(state.minute,nextTransit()));
        if(economyDay(at))changed=true;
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
      return {events,saved:events.length||changed?save(date):true};
    }
    function view(){
      const t=Object.values(state.shipments).filter(x=>x.status==='en_camino'||x.status==='emboscada'||x.status==='descargando'),stock=stocks();
      return {clock:copy(date),minute:state.minute,shipments:t.map(x=>({...copy(x),eta:Math.max(0,(x.status==='descargando'?x.unloadAt:x.arrive)-state.minute),fromName:NAMES[x.from],toName:NAMES[x.to]})),nextShip:Math.max(0,nextShip-state.minute),nextCart:carts.length?Math.max(0,Math.min(...carts.map(c=>c.at))-state.minute):null,nextDepartures:Object.fromEntries(Object.keys(SHOPS).map(id=>[id,carts.some(c=>state.links[c.road]?.from===id)?Math.max(0,Math.min(...carts.filter(c=>state.links[c.road]?.from===id).map(c=>c.at))-state.minute):null])),nextLoads:Object.fromEntries(Object.keys(SHOPS).map(id=>[id,carts.some(c=>state.links[c.road]?.from===id)?cargoOf(stock[id],id==='puerto'?SHIP:CART,id==='villa'?RESERVE:{}):{}])),lastEvents:copy(lastEvents),stock};
    }
    // Contrato físico del modo libre. La ruta se habilita por etapas: la primera
    // no tiene emboscadas; las demás requieren el futuro encuentro de carretera.
    const activeContract=player=>Object.values(contracts).find(c=>c.player===player&&['reservada','escolta','viaje','destino'].includes(c.status));
    const validPlayer=p=>typeof p==='string'&&p.trim().length>0&&p.length<=120;
    const trip=id=>state.shipments[id];
    const queued=id=>carts.find(c=>c.road===ESCORT_ROAD&&'carreta-puerto.'+c.ship===id);
    const offer=id=>{
      if(contracts[id]||current!=='puerto')return null;
      const t=trip(id);if(t&&t.road===ESCORT_ROAD&&t.status==='en_camino'&&state.minute<t.depart+12)return {id,from:t.from,to:t.to,pay:ESCORT_PAY,pending:false,depart:t.depart};
      const q=queued(id);if(q&&q.at>=state.minute&&Object.keys(cargoOf(stocks().puerto,SHIP)).length)return {id,from:'puerto',to:'villa',pay:ESCORT_PAY,pending:true,depart:q.at};
      return null;
    };
    const observation=(id,o,arrival=false)=>o&&o.id===id+(arrival?'-entrada':'-salida')&&o.near===true&&Number.isFinite(o.k)&&o.k>=0&&o.k<=1;
    function escortAccept({id,player,observed}){
      const t=offer(id),present=t?.pending?observed?.id==='puerto-local'&&observed.near===true:observation(id,observed)&&observed.k<=.20;if(!t||!validPlayer(player)||activeContract(player)||!present)return {ok:false,why:'Acércate a la caravana al salir del puerto.'};
      const purse=market[current].shops[SHOPS[current]], before=purse.coins;if(before<t.pay)return {ok:false,why:'El comerciante no puede pagar esta escolta.'};
      const c={id,player,from:t.from,to:t.to,pay:t.pay,status:t.pending?'reservada':'escolta',credit:0,k:t.pending?0:observed.k,accepted:state.minute,depart:t.depart};
      contracts[id]=c;purse.coins-=c.pay; if(!save()){delete contracts[id];purse.coins=before;return {ok:false,why:'No se pudo guardar el contrato.'};}
      sight=t.pending?null:{id,k:observed.k};return {ok:true,contract:copy(c)};
    }
    function escortObserve({id,player,observed,walking}){
      const c=contracts[id],t=trip(id);
      if(!c||c.player!==player||c.status!=='escolta'||c.from!==current||!t||t.status!=='en_camino'||!observation(id,observed)){sight=null;return false;}
      const prev=sight,high=c.k;sight={id,k:observed.k};c.k=Math.max(c.k,observed.k);
      // Solo avance continuo observado con el PJ en movimiento: saltos de reloj,
      // teletransportes, recargas y pausas no suman metros ficticios.
      const dk=prev?.id===id?observed.k-Math.max(prev.k,high):0;if(walking!==true||!(dk>0&&dk<=.04))return false;
      const before=c.credit;c.credit=Math.min(1,c.credit+dk);
      if(Math.floor(before*20)!==Math.floor(c.credit*20)){if(!save()){c.credit=before;return false;}return true;}return false;
    }
    function escortReady({id,player,atExit}){
      const c=contracts[id],t=trip(id);return !!(c&&c.player===player&&c.status==='escolta'&&c.from===current&&t?.status==='en_camino'&&state.minute<t.arrive&&c.credit>=ESCORT_MIN&&c.k>=ESCORT_END&&atExit===true);
    }
    function escortBeginTravel({id,player,atExit}){
      if(!escortReady({id,player,atExit}))return {ok:false,why:'Acompaña el carro hasta la salida del camino.'};
      const c=contracts[id],t=trip(id);
      // La vía local carece de arista de atlas. La carreta recorre 4 km por hora.
      const km = maps[current].caravanKm?.[t.to] ?? state.links[t.road].minutes / 15;
      const total = Math.round(km * 1000);
      if (!Number.isSafeInteger(total) || total <= 0) return {ok:false,why:'Distancia de caravana inválida.'};
      c.status='viaje';
      c.left=state.minute;
      c.march={meters:0,total,dayMeters:0};
      if(!save()){
        c.status='escolta';
        delete c.left;
        delete c.march;
        return {ok:false,why:'No se pudo guardar el viaje.'};
      }
      return escortResume({id,player});
    }
    function escortResume({id,player}){
      const c=contracts[id],t=trip(id);
      if(c?.player!==player || c.status!=='viaje' || c.from!==current || !t) return {ok:false};
      if (!c.march) {
        const km = maps[current].caravanKm?.[t.to] ?? state.links[t.road].minutes / 15;
        c.march = {meters:0,total:Math.round(km * 1000),dayMeters:0};
        if (!save()) { delete c.march; return {ok:false,why:'No se pudo recuperar la ruta.'}; }
      }
      return {ok:true,to:t.to,minutes:Math.max(0,t.arrive-state.minute),march:copy(c.march)};
    }
    function escortMarch({id,player,meters,rested=false,clock}){
      const c=contracts[id],m=c?.march;
      if(!m || c.status!=='viaje' || c.player!==player || c.from!==current ||
          !Number.isFinite(meters) || meters<m.meters || meters>m.total || meters-m.meters>1 || m.dayMeters+meters-m.meters>32000.00001 ||
          (rested && meters!==m.meters))
        return {ok:false,why:'Posición de la caravana inválida.'};
      const previous={...m};
      m.dayMeters=rested ? 0 : m.dayMeters+meters-m.meters;
      m.meters=meters;
      if(clock && !save(clock)){
        Object.assign(m,previous);
        return {ok:false,why:'No se pudo guardar la marcha.'};
      }
      return {ok:true};
    }
    function escortEndTravel({id,player}){
      const c=contracts[id],t=trip(id);if(!c||c.player!==player||c.status!=='viaje'||c.from!==current)return {ok:false,why:'No existe un viaje de escolta.'};
      if(c.march && c.march.meters<c.march.total)return {ok:false,why:'La caravana aún está en marcha.'};
      const previousState = state, previousEvents = lastEvents.slice();
      if(c.march && t?.status==='en_camino'){
        state = copy(state);
        const wagon=trip(id);
        wagon.arrive=state.minute;
        wagon.unloadAt=state.minute+state.links[t.road].unloadMinutes;
        const arrival=A.advance(state,{minute:state.minute,expected:state.rev});
        state=arrival.state;
        for(const event of arrival.result)add({...event,cargo:t.cargo});
      }
      if(!['descargando','entregado'].includes(trip(id)?.status))return {ok:false,why:'La carga no ha llegado.'};
      c.status='destino';c.arrival=state.minute;if(!save()){state=previousState;lastEvents=previousEvents;c.status='viaje';delete c.arrival;return {ok:false,why:'No se pudo guardar la llegada.'};}
      return {ok:true,to:c.to};
    }
    function escortClaim({id,player,nearDepot}){
      const c=contracts[id],t=trip(id);if(!c||c.player!==player||c.to!==current||c.status!=='destino'||t?.status!=='entregado'||nearDepot!==true)return {ok:false,why:'Llega con la escolta y verifica la descarga en el almacén de destino.'};
      const m=market[current],before=m.purse;if(!Number.isSafeInteger(before+c.pay))return {ok:false,why:'Bolsa inválida.'};
      m.purse+=c.pay;c.status='pagada';c.paidAt=state.minute;
      if(!save()){m.purse=before;c.status='destino';delete c.paidAt;return {ok:false,why:'No se pudo guardar el cobro.'};}
      return {ok:true,pay:c.pay};
    }
    function escortAbandon({id,player}){
      const c=contracts[id];if(!c||c.player!==player||!['reservada','escolta','viaje','destino'].includes(c.status))return {ok:false};
      const source=market[c.from].shops[SHOPS[c.from]],before=source.coins,old=c.status;source.coins+=c.pay;c.status='abandonada';
      if(!save()){source.coins=before;c.status=old;return {ok:false};}sight=null;return {ok:true};
    }
    function escortView(player){return {active:copy(activeContract(player)||null),offers:[...Object.values(state.shipments).map(t=>t.id),...carts.filter(c=>c.road===ESCORT_ROAD).map(c=>'carreta-puerto.'+c.ship)].map(offer).filter(Boolean),done:Object.values(contracts).filter(c=>c.player===player&&c.status==='pagada').length,minimum:ESCORT_MIN,end:ESCORT_END};}
    // Al restaurar, tiendas y libro son parte de la misma instantánea; las existencias de las tiendas mandan.
    collect();
    return {market:id=>market[id],current,escortActive:player=>copy(activeContract(player)||null),escortView,escortAccept,escortObserve,escortReady,escortBeginTravel,escortResume,escortMarch,escortEndTravel,escortClaim,escortAbandon,escortBreak:()=>{sight=null;},clock:()=>copy(date),save,tick,view,snapshot,journey:to=>SHOPS[to]&&to!==current?Math.abs(({puerto:0,villa:120,odhar:360})[to]-({puerto:0,villa:120,odhar:360})[current]):0};
  }
  // Fuera de la red (una villa generada) la bolsa y el reloj del viajero siguen siendo los mismos: se leen y se dejan en el mismo registro.
  function traveler(storage){try{const v=read(storage,KEY);return v?.v===2&&v.traveler&&v.clock?{purse:qty(v.traveler.purse),bag:{...v.traveler.bag},clock:copy(v.clock)}:null;}catch{return null;}}
  function carry(storage,{purse,bag,clock}){try{const v=read(storage,KEY);if(v?.v!==2||!v.traveler)return false;v.traveler={purse:qty(purse),bag:{...bag}};if(minute(clock)>minute(v.clock))v.clock=copy(clock);storage.setItem(KEY,JSON.stringify(v));return true;}catch{return false;}}
  // Adaptador de la campaña abierta. La red regional original conserva su propio reloj.
  function openWorld(options) {
    const ready = options.engine.ready?.();
    return ready ? ready.then(() => startWorld(options)) : startWorld(options);
  }

  function startWorld({engine, travel, map, catalogs, saved, clock, market, startNodeId, persist, hex}) {
    const world = map.world;
    let state = saved ? engine.importWorldState(saved.state, map, catalogs) : engine.createWorldState(map, catalogs);
    let at = saved?.nodeId ?? startNodeId;
    if (!map.nodeById.has(at)) at = world.nodes[0]?.id;
    if (!at) throw new Error('El mapa necesita al menos un asentamiento.');
    let date = copy(saved?.clock ?? clock), walking = false;
    let traveler = copy(saved?.traveler ?? market);
    const today = c => Math.floor(W.absoluteMinute(c) / 1440);
    let observedDay = today(date);
    let hexJourney = null, receipt = null;
    const record = (next, node, nextClock, journey = hexJourney) => ({
      worldId: world.meta.id, mode: world.meta.mode,
      ...(world.meta.mode === 'generate' && {world}),
      nodeId: node, clock: nextClock, traveler,
      ...(journey && {hexJourney: journey}),
      state: engine.exportWorldState(next)
    });
    let warned = false;
    function saveRecord(value) {
      try {
        const result = persist(hex ? structuredClone(value) : value);
        if (hex ? result === true : result) { warned = false; return true; }
        if (!warned) console.warn('[Lumen viaje] Guardado local no disponible; la campaña sigue en memoria.', {worldId: world.meta.id, nodeId: value.nodeId});
      } catch (error) { if (!warned) console.warn('[Lumen viaje] Guardado local', error); }
      warned = true;
      return false;
    }
    // Proveedor local de confianza. routeById devuelve el DTO de Viaje con
    // fromNodeId/toNodeId opcionales. nodePosition devuelve {x,z} en metros.
    function check(condition, field) {
      if (!condition) throw new Error('Viaje hexagonal inválido: ' + field);
    }
    function binding(provider) {
      const calibrated = 'calibrationId' in Object(provider);
      const calibrationId = calibrated ? provider.calibrationId : undefined;
      if (calibrated) check(typeof calibrationId === 'string' && calibrationId.trim(), 'calibrationId');
      return {calibrated, calibrationId, calibration: calibrated ? {calibrationId} : {}};
    }
    let {calibrated, calibrationId, calibration} = binding(hex);
    const samePoint = (a, b) => Number.isFinite(a?.x) && Number.isFinite(a.z) && a.x === b?.x && a.z === b.z;
    const anchored = journey => journey?.progress?.status === 'arrived' && journey.toNodeId !== null;
    const away = () => hexJourney?.progress && !anchored(hexJourney);
    function nodePoint(id, provider = hex) {
      check(typeof id === 'string' && map.nodeById.has(id), 'nodeId');
      const point = provider.nodePosition(id);
      check(Number.isFinite(point?.x) && Number.isFinite(point.z), 'nodePosition');
      return {x: point.x, z: point.z};
    }
    function routeFor(id) {
      check(typeof id === 'string' && id.trim(), 'routeId');
      const route = structuredClone(hex.routeById(id));
      check(route?.id === id, 'routeId');
      check(Object.hasOwn(route,"calibrationId") === calibrated && (!calibrated || route.calibrationId === calibrationId), "calibrationId");
      if (route.fromNodeId != null) check(samePoint(nodePoint(route.fromNodeId), route.polyline[0]), 'origen');
      if (route.toNodeId != null) check(samePoint(nodePoint(route.toNodeId), route.polyline.at(-1)), 'destino');
      return route;
    }
    // Sólo DTO planos con los campos del comando. El orden de las claves no
    // forma parte de la identidad de un reintento.
    function fields(value, keys) {
      check(value && typeof value === 'object' && !Array.isArray(value) &&
        Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k)), 'campos');
    }
    function requestFor(kind, input) {
      const payload = kind === 'begin' ? 'routeId' : 'action';
      fields(input, ['operationId', 'expectedRevision', payload]);
      const {operationId, expectedRevision} = input;
      check(typeof operationId === 'string' && operationId.trim() &&
        Number.isSafeInteger(expectedRevision) && expectedRevision >= 0 && expectedRevision < Number.MAX_SAFE_INTEGER, 'operación');
      const request = {operationId, expectedRevision};
      if (kind === 'begin') {
        check(typeof input.routeId === 'string' && input.routeId.trim(), 'routeId');
        return {...request, routeId: input.routeId};
      }
      const action = input.action, type = action?.type;
      check(['move', 'camp', 'rest', 'resolve'].includes(type), 'action');
      const keys = type === 'move' ? ['type', 'minutes', 'pace', 'terrainFactor', 'mountFactor']
        : type === 'resolve' ? ['type', 'checkpointId'] : ['type', 'minutes'];
      fields(action, keys);
      if (type === 'resolve') check(typeof action.checkpointId === 'string', 'checkpointId');
      else check(Number.isFinite(action.minutes) && action.minutes >= 0 && action.minutes <= 1440, 'minutes');
      if (type === 'move') check(typeof action.pace === 'string' &&
        Number.isFinite(action.terrainFactor) && Number.isFinite(action.mountFactor), 'move');
      return {...request, action: Object.fromEntries(keys.map(key => [key, action[key]]))};
    }
    function hexSnapshot() {
      if (hexJourney?.progress) return structuredClone(hexJourney);
      return {version: 1, ...calibration, revision: hexJourney?.revision ?? 0, position: nodePoint(at), progress: null};
    }
    function runHex(route, request, previous) {
      if (!request.action) {
        check(previous === null, 'inicio');
        return travel.advanceHexTravel(route, travel.startHexTravel(route), {type: 'rest', minutes: 0});
      }
      check(previous && previous.status !== 'arrived', 'viaje inactivo');
      return travel.advanceHexTravel(route, previous, request.action);
    }
    function requireTerrain(condition, field) {
      if (!condition) throw new RangeError('Viaje hexagonal inválido: ' + field);
    }
    function cloneCost(value, segmentRoute) {
      function exact(value, keys) {
        requireTerrain(value && typeof value === 'object' && !Array.isArray(value) &&
          Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key)), 'campos de coste');
      }
      exact(value, ['policyId', 'lengthMeters', 'segments', 'effectiveMeters']);
      const {policyId, lengthMeters, segments, effectiveMeters} = value;
      requireTerrain(Array.isArray(segments), 'segments');
      const copies = [];
      for (let i = 0; i < segments.length; i++) {
        requireTerrain(Object.hasOwn(segments, i), 'segments');
        const segment = segments[i];
        exact(segment, ['lengthMeters', 'coefficient', 'effectiveMeters']);
        copies.push(Object.freeze({lengthMeters: segment.lengthMeters, coefficient: segment.coefficient,
          effectiveMeters: segment.effectiveMeters}));
      }
      const cost = Object.freeze({policyId, lengthMeters, segments: Object.freeze(copies), effectiveMeters});
      travel.advanceHexTravel(segmentRoute, travel.startHexTravel(segmentRoute), {type: 'rest', minutes: 0}, cost);
      return cost;
    }
    function readHexTerrainEnvelope(data, route, offroadRoutes, travel) {
      requireTerrain(data?.version === 1 || data?.version === 2, 'version');
      const weighted = data.version === 2;
      requireTerrain(Object.hasOwn(data, 'terrainCost') === weighted &&
        Object.hasOwn(data, 'offroadTerrainCosts') === weighted, 'terrainCost');
      requireTerrain(Array.isArray(offroadRoutes) && Array.isArray(data.offroad) &&
        data.offroad.length === offroadRoutes.length, 'offroad');
      const history = weighted ? data.offroadTerrainCosts : undefined;
      requireTerrain(!weighted || (Array.isArray(history) && history.length === offroadRoutes.length), 'offroadTerrainCosts');
      const cost = weighted ? cloneCost(data.terrainCost, route) : undefined;
      const offroadCosts = [];
      for (let i = 0; i < offroadRoutes.length; i++) {
        requireTerrain(Object.hasOwn(offroadRoutes, i) && Object.hasOwn(data.offroad, i) &&
          (!weighted || Object.hasOwn(history, i)), 'offroad');
        const arrival = data.offroad[i];
        requireTerrain(arrival?.status === 'arrived', 'llegada');
        const saved = weighted ? history[i] : null;
        const priorCost = saved === null ? undefined : cloneCost(saved, offroadRoutes[i]);
        travel.advanceHexTravel(offroadRoutes[i], arrival, {type: 'rest', minutes: 0}, priorCost);
        offroadCosts.push(saved === null ? null : priorCost);
      }
      travel.advanceHexTravel(route, data.progress, {type: 'rest', minutes: 0}, cost);
      return Object.freeze({cost, offroadCosts: Object.freeze(offroadCosts)});
    }
    function replayHexTerrain(route, request, previous, cost, travel) {
      if (!request || typeof request !== 'object') throw new RangeError('Solicitud de viaje inválida');
      if (!Object.hasOwn(request, 'action')) {
        if (previous !== null || request.routeId !== route?.id) throw new RangeError('Inicio inválido');
        return travel.advanceHexTravel(route, travel.startHexTravel(route), {type: 'rest', minutes: 0}, cost);
      }
      if (!previous || previous.status === 'arrived' || Object.hasOwn(request, 'routeId')) {
        throw new RangeError('Viaje inactivo o solicitud inválida');
      }
      return travel.advanceHexTravel(route, previous, request.action, cost);
    }
    function makeReceipt(request, revision, nodeId, outcome) {
      return {operationId: request.operationId, revision, nodeId, ...outcome};
    }
    // El índice de cada operación es su expectedRevision. Nunca se recorta el historial.
    function verifyHistory(ids, revision) {
      check(Array.isArray(ids) && ids.length === revision, 'historial');
      const seen = new Set();
      for (const id of ids) {
        check(typeof id === 'string' && id.trim() && !seen.has(id), 'operationId');
        seen.add(id);
      }
    }
    function checkStart(route, point, nodeId) {
      check(samePoint(point, route.polyline[0]) &&
        (route.fromNodeId == null || route.fromNodeId === nodeId), 'salida');
    }
    function verifyOrigin(data, route) {
      const {anchorNodeId, offroad, revision} = data;
      check(Array.isArray(offroad) && (anchored(data) ? data.toNodeId : anchorNodeId) === at, 'ancla');
      const routes = offroad.map(arrival => routeFor(arrival.routeId));
      const terrain = readHexTerrainEnvelope(data, route, routes, travel);
      let point = nodePoint(anchorNodeId);
      let nodeId = anchorNodeId;
      let minimum = data.lastRequest.action ? 2 : 1;
      for (const [i, arrival] of offroad.entries()) {
        const segment = routes[i];
        checkStart(segment, point, nodeId);
        check(segment.toNodeId == null && arrival.status === 'arrived', 'llegada fuera de camino');
        const verified = travel.advanceHexTravel(segment, arrival, {type: 'rest', minutes: 0}, terrain.offroadCosts[i] ?? undefined);
        fields(arrival, Object.keys(verified.progress));
        point = verified.position;
        nodeId = null;
        // Inicio, al menos un avance y un resolve por cada parada.
        minimum += 2 + 2 * arrival.resolvedCount;
      }
      check(minimum <= revision, 'revision');
      checkStart(route, point, nodeId);
      return terrain;
    }
    function restoreHex(data) {
      check(hex && saved.worldId === world.meta.id && saved.mode === world.meta.mode &&
        saved.nodeId === at && map.nodeById.has(at) && Number.isFinite(W.absoluteMinute(saved.clock)), 'mundo');
      check((data?.version === 1 || data?.version === 2) && Number.isSafeInteger(data.revision) && data.revision > 0, 'revision');
      check(Object.hasOwn(data, 'calibrationId') === calibrated &&
        (!calibrated || data.calibrationId === calibrationId), 'calibrationId');
      const keys = ['version', ...Object.keys(calibration), 'revision', 'operationIds'];
      verifyHistory(data.operationIds, data.revision);
      if (!Object.hasOwn(data, 'progress')) {
        check(data.version === 1, 'version');
        fields(data, keys);
        return data;
      }
      const weighted = data.version === 2;
      fields(data, [...keys, ...(weighted ? ['terrainCost', 'offroadTerrainCosts'] : []), 'anchorNodeId', 'offroad',
        'fromNodeId', 'toNodeId', 'progress', 'position', 'lastRequest', 'previous']);
      const {progress, position, lastRequest, previous, revision} = data;
      const request = requestFor(Object.hasOwn(lastRequest, 'action') ? 'action' : 'begin', lastRequest);
      check(request.expectedRevision === revision - 1, 'expectedRevision');
      check(request.operationId === data.operationIds.at(-1), 'operationId');
      const route = routeFor(progress.routeId);
      check((route.fromNodeId ?? null) === data.fromNodeId && (route.toNodeId ?? null) === data.toNodeId, 'identidad');
      const {cost, offroadCosts} = verifyOrigin(data, route);
      // Viaje verifica firma, checkpoints y coordenadas. Reproducir el último
      // comando reconstruye su recibo sin ejecutar el reloj ni la simulación.
      const verified = travel.advanceHexTravel(route, progress, {type: 'rest', minutes: 0}, cost);
      fields(position, ['x', 'z']);
      fields(progress, Object.keys(verified.progress));
      check(samePoint(verified.position, position), 'posición');
      if (previous) fields(previous, Object.keys(verified.progress));
      else check(request.routeId === route.id, 'inicio');
      const outcome = weighted ? replayHexTerrain(route, request, previous, cost, travel) : runHex(route, request, previous);
      check(Object.keys(verified.progress).every(key => outcome.progress[key] === progress[key]), 'progreso');
      if (weighted) {
        data.terrainCost = cost;
        data.offroadTerrainCosts = offroadCosts;
      }
      data.lastRequest = request;
      receipt = makeReceipt(request, revision, at, outcome);
      return data;
    }
    if (saved && Object.hasOwn(saved, 'hexJourney')) hexJourney = restoreHex(structuredClone(saved.hexJourney));

    function transactHex(kind, input) {
      if (walking) throw new Error('Ya hay un viaje en curso.');
      walking = true;
      try {
        const request = requestFor(kind, structuredClone(input));
        const revision = hexJourney?.revision ?? 0;
        if (request.operationId === hexJourney?.lastRequest?.operationId) {
          check(JSON.stringify(request) === JSON.stringify(hexJourney.lastRequest), 'operationId');
          return structuredClone(receipt);
        }
        const operationIds = hexJourney?.operationIds ?? [];
        check(!operationIds.includes(request.operationId) && revision < 0xffffffff, 'operationId');
        check(request.expectedRevision === revision, 'expectedRevision');
        const begin = kind === 'begin';
        const previous = hexJourney?.progress;
        if (begin) check(!previous || previous.status === 'arrived', 'viaje activo');
        else check(previous, 'sin ruta');
        const route = routeFor(begin ? request.routeId : previous.routeId);
        if (begin) {
          checkStart(route, hexSnapshot().position, away() ? null : at);
        } else {
          check((route.fromNodeId ?? null) === hexJourney.fromNodeId &&
            (route.toNodeId ?? null) === hexJourney.toNodeId, 'identidad');
        }
        // Una llegada a nodo inicia una nueva cadena al salir de él. Fuera de
        // camino conservamos cada llegada completa para verificarla con Viaje.
        const chained = away();
        let weighted = hexJourney?.version === 2;
        let terrainCost = hexJourney?.terrainCost;
        if (begin && (!chained || weighted)) {
          const provider = hex.terrainCost;
          if (!chained) weighted = typeof provider === 'function';
          if (weighted) {
            check(typeof provider === 'function', 'terrainCost');
            terrainCost = cloneCost(provider.call(hex, route.id), route);
          }
        }
        const prior = begin ? null : structuredClone(previous);
        const outcome = weighted ? replayHexTerrain(route, request, prior, terrainCost, travel) : runHex(route, request, prior);
        const candidate = {version: weighted ? 2 : 1, ...calibration, revision: revision + 1, operationIds: [...operationIds, request.operationId],
          anchorNodeId: chained ? hexJourney.anchorNodeId : at,
          offroad: !begin ? hexJourney.offroad : chained ? [...hexJourney.offroad, previous] : [],
          ...(weighted && {terrainCost, offroadTerrainCosts: !begin ? hexJourney.offroadTerrainCosts
            : chained ? [...hexJourney.offroadTerrainCosts, hexJourney.terrainCost] : []}),
          fromNodeId: route.fromNodeId ?? null,
          toNodeId: route.toNodeId ?? null, progress: outcome.progress, position: outcome.position,
          lastRequest: request, previous: prior};
        const destination = anchored(candidate) ? candidate.toNodeId : at;
        const nextClock = {clock: copy(date)};
        W.advanceClock(nextClock, outcome.consumedMinutes);
        const day = today(nextClock.clock);
        let next = structuredClone(state);
        if (day > observedDay) next = engine.advanceDay(next, map);
        const value = record(next, destination, nextClock.clock, candidate);
        const result = makeReceipt(request, candidate.revision, destination, outcome);
        if (!saveRecord(value)) throw new Error('No se pudo guardar el viaje hexagonal.');
        state = next;
        at = destination;
        date = nextClock.clock;
        observedDay = day;
        hexJourney = candidate;
        receipt = result;
        return structuredClone(result);
      } finally { walking = false; }
    }
    const save = () => {
      if (walking) return false;
      if (!hex) return saveRecord(record(state, at, date));
      walking = true;
      try { return saveRecord(record(state, at, date)); }
      finally { walking = false; }
    };
    function localSync(node, currentClock, bag, advance = true) {
      if (walking || away() || node !== at) return false;
      if (bag) traveler = {purse: bag.purse, bag: {...bag.bag}};
      if (!advance) return true;
      const day = today(currentClock);
      if (W.absoluteMinute(currentClock) >= W.absoluteMinute(date)) date = copy(currentClock);
      const changed = day > observedDay;
      while (observedDay < day) {
        state = engine.advanceDay(state, map);
        observedDay++;
      }
      return changed;
    }
    function router() {
      return travel.createRouter(map, {canTraverse(a, b) {
        if (!a.factionId || !b.factionId || a.factionId === b.factionId) return true;
        return (state.relations[JSON.stringify([a.factionId, b.factionId].sort())]?.standing ?? 0) > -70;
      }});
    }
    async function prepareJourney(to, suspended = () => false, onDay = () => {}) {
      if (walking || away()) throw new Error('Ya hay un viaje en curso.');
      if (!map.nodeById.has(at)) throw new Error('No se encontró el nodo de salida: ' + at);
      if (!map.nodeById.has(to)) throw new Error('No se encontró el destino: ' + to);
      if (to === at) throw new Error('Ya estás en el destino. Usa Entrar al asentamiento.');
      const routes = router(), route = routes.findRoute(at, to);
      if (!route?.legs.length) throw new Error('No hay una ruta accesible entre ' + map.nodeById.get(at).name + ' y ' + map.nodeById.get(to).name + '.');
      walking = true;
      let days = 0, phase = 'iniciar itinerario';
      function interrupted(cause) {
        console.error('[Lumen viaje]', {worldId: world.meta.id, from: at, to, days, phase}, cause);
        return new Error('Viaje interrumpido al ' + phase + ': ' + (cause.message || String(cause)), {cause});
      }
      try {
        let next = structuredClone(state), progress = travel.startTravel(route);
        const nextClock = {clock: copy(date)};
        const events = [];
        let stranded = at;
        while (progress.status !== 'llegada' && progress.status !== 'perdida') {
          if (suspended()) throw new Error('Se cerró el escenario que inició el viaje.');
          if (days >= 730) throw new Error('El itinerario superó el máximo de 730 jornadas.');
          phase = 'resolver tramo ' + route.legs[progress.legIndex]?.edgeId;
          const outcome = travel.advanceTravelDay(route, progress, {
            cityDays: routes.closestCityDays,
            danger(leg) {
              const a = map.nodeById.get(leg.from), b = map.nodeById.get(leg.to);
              const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
              return world.dangerZones.reduce((risk, zone) => {
                const g = zone.geometry;
                const inside = g.type === 'ellipse' && g.rx > 0 && g.ry > 0
                  ? ((x - g.x) / g.rx) ** 2 + ((y - g.y) / g.ry) ** 2 <= 1
                  : Math.hypot(x - g.x, y - g.y) <= 2;
                return inside ? Math.max(risk, next.dangerZones[zone.id] || 0) : risk;
              }, 0);
            }
          });
          if (outcome.progress.at) stranded = outcome.progress.at;
          else if (outcome.progress.status === 'perdida') stranded = route.legs[outcome.progress.legIndex].from;
          progress = outcome.progress;
          events.push(...outcome.events);
          phase = 'simular la jornada ' + (days + 1);
          next = engine.advanceDay(next, map);
          phase = 'avanzar el reloj';
          W.advanceClock(nextClock, 1440);
          days++;
          onDay(days);
          if (days % 2 === 0) await new Promise(resolve => setTimeout(resolve, 0));
        }
        if (suspended()) throw new Error('El viaje se interrumpió.');
        const arrived = progress.status === 'llegada';
        const destination = arrived ? to : stranded;
        const arrivalDay = today(nextClock.clock);
        const passenger = copy(traveler);
        const session = Object.freeze({
          map, catalogs, nodeId: destination,
          get state() { return structuredClone(next); },
          clock: () => copy(nextClock.clock), traveler: () => copy(passenger)
        });
        let pending = true, result;
        function discard() {
          if (!pending) return false;
          pending = false;
          walking = false;
          return true;
        }
        function commit({requireSaved = false} = {}) {
          if (result) return result;
          if (!pending) throw new Error('El viaje ya se descartó.');
          pending = false;
          try {
            phase = 'registrar la llegada';
            // Un traslado clásico retira la ruta y conserva las operaciones confirmadas.
            const idle = hexJourney && {version: 1, ...calibration, revision: hexJourney.revision, operationIds: hexJourney.operationIds};
            const value = record(next, destination, nextClock.clock, idle);
            const mustSave = requireSaved === true;
            if (mustSave && !saveRecord(value)) throw new Error('No se pudo guardar el viaje.');
            state = next;
            at = destination;
            hexJourney = idle;
            receipt = null;
            date = nextClock.clock;
            observedDay = arrivalDay;
            result = {days, events, saved: mustSave || saveRecord(value), arrived};
            return result;
          } catch (cause) {
            throw interrupted(cause);
          } finally { walking = false; }
        }
        return {session, arrived, events, days, commit, discard};
      } catch (cause) {
        walking = false;
        throw interrupted(cause);
      }
    }
    async function journey(to, suspended, onDay) {
      const prepared = await prepareJourney(to, suspended, onDay);
      return prepared.commit();
    }
    function orders(id) {
      const node = map.nodeById.get(id), local = state.nodes[id];
      const template = catalogs.settlements.settlements.find(item => item.id === (node.settlementId ?? id));
      const economy = globalThis.FHMundoEconomia;
      return Object.entries(economy.supplies).flatMap(([key, good]) => {
        const list = template?.urgentOrders?.[key]?.filter(order => Object.hasOwn(T.GOODS, order.good));
        const variants = list?.length ? list : [{good, quantity: 3, reward: Math.max(6, T.GOODS[good].cost * 3),
          description: 'Se necesitan provisiones de ' + economy.names[key].toLowerCase() + '.'}];
        return variants.map((order, i) => ({...order, id: 'urgente.' + key + '.' + i, urgent: local.stock[key] < 30}));
      });
    }
    const hexApi = Object.freeze({hexSnapshot, beginHexJourney: input => transactHex('begin', input),
      applyHexAction: input => transactHex('action', input)});
    function enableHex(provider) {
      check(!walking && !hexJourney && !hex, 'sesión ocupada o ya habilitada');
      walking = true;
      try {
        check(provider && Object.hasOwn(provider, 'calibrationId'), 'calibrationId');
        const next = binding(provider);
        check(next.calibrated && typeof provider.routeById === 'function' &&
          typeof provider.nodePosition === 'function', 'proveedor');
        nodePoint(at, provider);
        ({calibrated, calibrationId, calibration} = next);
        hex = provider;
        return hexApi;
      } finally { walking = false; }
    }
    return {map, catalogs, router, save, journey, prepareJourney, localSync, orders, enableHex,
      ...(hex && hexApi),
      get state() { return state; }, get nodeId() { return at; }, get busy() { return walking; },
      clock: () => copy(date), traveler: () => copy(traveler)};
  }
  return {open,openWorld,traveler,carry,KEY,GOODS,SHOPS,NAMES,ROADS};
});
