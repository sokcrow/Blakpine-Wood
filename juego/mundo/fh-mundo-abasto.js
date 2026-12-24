/* Eirden: logística de mundo libre. Red y existencias pertenecen al anfitrión.
 * Sin reloj de pared ni Math.random: el reloj de juego y la semilla son las entradas.
 * Un embarque reserva sus bienes al salir; solo los suma al destino en la llegada.
 * No mueve cuerpos ni decide combates: esos efectos corresponden al motor de partida.
 */
(function(root,factory){
  'use strict';
  const api=Object.freeze(factory());
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.FHMundoAbasto=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const clone=v=>JSON.parse(JSON.stringify(v)), n=v=>Number.isSafeInteger(v)&&v>=0,
    ident=v=>typeof v==='string'&&/^[a-zA-Z0-9_.:-]{1,90}$/.test(v)&&!['__proto__','constructor','prototype'].includes(v);
  const fail=code=>{throw Error('ABASTO_'+code);};
  function create({places,roads,seed='eirden',minute=0}){
    if(!Array.isArray(places)||!Array.isArray(roads)||!n(minute))fail('MAPA');
    const stock={},links={};
    for(const p of places){
      if(!ident(p.id)||stock[p.id])fail('LUGAR');
      stock[p.id]={};for(const [good,qty] of Object.entries(p.stock||{})){if(!ident(good)||!n(qty))fail('EXISTENCIAS');stock[p.id][good]=qty;}
    }
    for(const r of roads){
      if(!ident(r.id)||links[r.id]||!stock[r.from]||!stock[r.to]||r.from===r.to||!['carreta','barco'].includes(r.kind)||!n(r.minutes)||!r.minutes||(r.unloadMinutes!==undefined&&!n(r.unloadMinutes))||!n(r.risk)||r.risk>100||!n(r.guards)||!n(r.capacity)||!r.capacity)fail('RUTA');
      links[r.id]={...r};
    }
    return {v:1,seed:String(seed),minute,stock,links,shipments:{},wallets:{},rev:0};
  }
  // Todas las mutaciones usan el valor anterior; se rechaza el comando inválido sin tocarlo.
  function change(state,expected,doIt){
    if(!state||state.v!==1||expected!==state.rev)fail('REVISION');
    const next=clone(state),result=doIt(next);next.rev++;
    return {state:next,result};
  }
  const roll=(seed,id)=>{let h=2166136261;for(const c of seed+'|'+id)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)%100;};
  function dispatch(state,{id,road,cargo,reward=0,expected=state.rev}){
    return change(state,expected,s=>{
      let r=s.links[road];if(!ident(id)||s.shipments[id]||!r||!n(reward)||!cargo||Array.isArray(cargo)||typeof cargo!=='object')fail('ENVIO');
      const rows=Object.entries(cargo);if(!rows.length||rows.some(([g,q])=>!ident(g)||!n(q)||!q||q>(s.stock[r.from][g]||0))||rows.reduce((a,[,q])=>a+q,0)>r.capacity)fail('CARGA');
      for(const [g,q] of rows)s.stock[r.from][g]-=q;
      // Mayor riesgo en ruta solitaria; la escolta del NPC reduce el riesgo, no lo anula.
      const danger=Math.max(0,r.risk-r.guards*8),incident=roll(s.seed,id)<danger;
      const trip={id,road,kind:r.kind,from:r.from,to:r.to,depart:s.minute,arrive:s.minute+r.minutes,unloadAt:s.minute+r.minutes+(r.unloadMinutes||0),at:s.minute+Math.ceil(r.minutes/2),cargo:{...cargo},status:'en_camino',incident,escort:null,reward,paid:false};
      s.shipments[id]=trip;return clone(trip);
    });
  }
  function hire(state,{id,player,expected=state.rev}){
    return change(state,expected,s=>{const t=s.shipments[id];if(!ident(player)||!t||t.status!=='en_camino'||t.escort||s.minute>=t.at)fail('CONTRATO');t.escort=player;return clone(t);});
  }
  function deliver(s,t){
    for(const [g,q] of Object.entries(t.cargo))s.stock[t.to][g]=(s.stock[t.to][g]||0)+q;
    t.status='entregado';
    if(t.escort&&!t.paid){s.wallets[t.escort]=(s.wallets[t.escort]||0)+t.reward;t.paid=true;}
  }
  function advance(state,{minute,expected=state.rev}){
    return change(state,expected,s=>{
      if(!n(minute)||minute<s.minute)fail('RELOJ');
      s.minute=minute;const events=[];
      for(const t of Object.values(s.shipments)){
        if(t.status==='en_camino'){
          if(t.incident&&minute>=t.at){t.status='emboscada';events.push({id:t.id,kind:'emboscada',place:t.road});continue;}
          if(minute>=t.arrive){
            if((t.unloadAt??t.arrive)>t.arrive){t.status='descargando';events.push({id:t.id,kind:'descarga',place:t.to});}
            else {deliver(s,t);events.push({id:t.id,kind:'entrega',place:t.to});continue;}
          }
        }
        if(t.status==='descargando'&&minute>=(t.unloadAt??t.arrive)){deliver(s,t);events.push({id:t.id,kind:'entrega',place:t.to});}
      }
      return events;
    });
  }
  function resolve(state,{id,won,expected=state.rev}){
    return change(state,expected,s=>{
      const t=s.shipments[id];if(!t||t.status!=='emboscada'||typeof won!=='boolean')fail('ENCUENTRO');
      if(!won){t.status='perdido';return clone(t);}
      t.incident=false;t.status='en_camino';if(s.minute>=t.arrive){const duration=Math.max(0,(t.unloadAt??t.arrive)-t.arrive);if(!duration)deliver(s,t);else{t.arrive=s.minute;t.unloadAt=s.minute+duration;t.status='descargando';}}return clone(t);
    });
  }
  // Devuelve solo los vehículos de esta zona; nunca da cuerpo al censo de otros lugares.
  function local(state,zone){
    return Object.values(state.shipments).filter(t=>t.status==='en_camino'||t.status==='emboscada'||t.status==='descargando').filter(t=>t.status==='descargando'?zone===t.to:zone===t.road||zone===t.from&&state.minute===t.depart&&t.status==='en_camino').map(t=>({id:t.id,kind:t.kind,guards:state.links[t.road].guards,progress:Math.max(0,Math.min(1,(Math.min(state.minute,t.status==='emboscada'?t.at:Infinity)-t.depart)/(t.arrive-t.depart))),status:t.status,escort:t.escort}));
  }
  return {create,dispatch,hire,advance,resolve,local};
});
