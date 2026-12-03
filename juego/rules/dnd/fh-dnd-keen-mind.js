/* Mente aguda 2014: reloj ficticio, norte acordado en mapa y recuerdos de la mesa. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndKeenMind=api;
})(globalThis,function(){
 'use strict';
 const has=p=>p?.features?.feats?.some(f=>f.id==='keen-mind')===true;
 const vectors=Object.freeze({up:[0,-1],right:[1,0],down:[0,1],left:[-1,0]});
 const directions=['al frente','al frente a la derecha','a la derecha','atrás a la derecha','atrás','atrás a la izquierda','a la izquierda','al frente a la izquierda'];
 const minuteOfDay=c=>c.hour*60+c.minute+c.second/60;
 const day=1440;
 function timeUntil(clock,cycle){
  if(!clock||![clock.hour,clock.minute,clock.second,cycle?.sunrise,cycle?.sunset].every(Number.isFinite))return null;
  const wait=target=>Math.ceil(((target-minuteOfDay(clock)+day)%day||day)-1e-8);
  return {sunrise:wait(cycle.sunrise),sunset:wait(cycle.sunset)};
 }
 function northInView(direction,yaw){
  if(!Object.hasOwn(vectors,direction)||!Number.isFinite(yaw))return null;
  const [x,z]=vectors[direction];
  const angle=Math.atan2(x*Math.cos(yaw)-z*Math.sin(yaw),-x*Math.sin(yaw)-z*Math.cos(yaw));
  const eighth=Math.round(angle/(Math.PI/4));
  return {text:directions[(eighth+8)%8],degrees:angle*180/Math.PI};
 }
 function utcDate(year,month,day,hour=0,minute=0,second=0){
  const d=new Date(0);d.setUTCFullYear(year,month-1,day);d.setUTCHours(hour,minute,second,0);return d;
 }
 function validClock(c){
  return c&&[c.year,c.month,c.day,c.hour,c.minute,c.second].every(Number.isSafeInteger)&&
   c.year>=1&&c.year<=9999&&c.month>=1&&c.month<=12&&c.day>=1&&c.day<=utcDate(c.year,c.month+1,0).getUTCDate()&&
   c.hour>=0&&c.hour<24&&c.minute>=0&&c.minute<60&&c.second>=0&&c.second<60;
 }
 const date=c=>utcDate(c.year,c.month,c.day,c.hour,c.minute,c.second).getTime();
 function inLastMonth(now,then){
  if(!validClock(now)||!validClock(then))return false;
  const y=now.year-(now.month===1?1:0),m=now.month===1?12:now.month-1;
  const d=Math.min(now.day,utcDate(y,m+1,0).getUTCDate());
  return date(then)>=utcDate(y,m,d,now.hour,now.minute,now.second).getTime()&&date(then)<=date(now);
 }
 function mount({document:doc,host,readActor,readClock,readYaw,cycle,scope}){
  if(!has(readActor())||!doc.defaultView)return null;
  const key='fh_dnd_keen_mind_v1:'+JSON.stringify(scope);
  const validRecord=r=>r&&['vi','oí'].includes(r.kind)&&typeof r.text==='string'&&r.text.length<=400&&validClock(r.at);
  let data={north:null,memories:[]},storage=null;
  try{
   storage=doc.defaultView.localStorage;const raw=JSON.parse(storage.getItem(key)||'null');
   if(raw&&Array.isArray(raw.memories))data={north:Object.hasOwn(vectors,raw.north)?raw.north:null,memories:raw.memories.filter(validRecord)};
  }catch{}
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  const field=(label,n)=>{n.setAttribute('aria-label',label);const wrap=el('label');wrap.className='dnd-field';wrap.append(el('span',label),n);return wrap;};
  const option=(sel,id,text)=>{const n=el('option',text);n.value=id;sel.append(n);};
  const button=(text,run)=>{const n=el('button',text);n.type='button';n.onclick=run;return n;};
  const p=el('details');p.className='dnd-sheet-details dnd-keen-mind';
  const res=el('p');res.setAttribute('role','status');
  function commit(next){
   try{if(!storage)throw Error();storage.setItem(key,JSON.stringify(next));data=next;return true;}
   catch{res.textContent='El navegador no pudo guardar el cambio.';return false;}
  }
  const north=el('select');
  for(const [id,text]of [['','Sin referencia'],['up','Borde superior del plano'],['right','Borde derecho del plano'],['down','Borde inferior del plano'],['left','Borde izquierdo del plano']])option(north,id,text);
  north.value=data.north||'';
  const compass=el('output'),solar=el('output');
  const kind=el('select');option(kind,'vi','Lo vi');option(kind,'oí','Lo oí');
  const memory=el('textarea');memory.maxLength=400;memory.rows=3;
  const list=el('ul');
  function updateMemories(){
   const now=readClock(),fresh=data.memories.filter(r=>inLastMonth(now,r.at));list.replaceChildren();
   if(!fresh.length)list.append(el('li','Sin recuerdos registrados para el último mes.'));
   for(const r of fresh)list.append(el('li',r.at.day+'/'+r.at.month+'/'+r.at.year+' · Lo '+r.kind+': '+r.text));
  }
  function put(node,text){if(node.textContent!==text)node.textContent=text;}
  function update(){
   if(!p.open)return;
   const loc=northInView(data.north,readYaw()),until=timeUntil(readClock(),cycle());
   put(compass,loc?'Norte '+loc.text:'El DM aún no ha indicado el norte del plano.');
   const duration=n=>Math.floor(n/60)+' h '+n%60+' min';
   put(solar,until?'Próximo amanecer: '+duration(until.sunrise)+' · Próximo ocaso: '+duration(until.sunset):'No hay un ciclo solar disponible en este mapa.');
  }
  p.addEventListener('toggle',()=>{if(p.open){update();updateMemories();}});
  p.append(el('summary','Mente aguda'),
   el('p','Referencia de norte: el DM indica qué borde del plano apunta al norte. La indicación se actualiza al girar la vista.'),
   field('Norte del plano según el DM',north),button('Guardar referencia de norte',()=>{
    if(commit({...data,north:north.value||null})){res.textContent='Referencia actualizada.';update();}
   }),el('p','Orientación respecto de tu vista:'),compass,el('p','Según el reloj de partida:'),solar,
   el('p','Registra algo que ves u oyes en la escena. Recupera los apuntes del último mes del calendario del juego; lo que no se anotó lo puede aclarar el DM.'),
   field('Origen del recuerdo',kind),field('Detalle que viste u oíste',memory),
   button('Registrar recuerdo',()=>{
    const r={kind:kind.value,text:memory.value.trim(),at:readClock()};
    if(!r.text||!validRecord(r)){res.textContent='Escribe un detalle cuando el reloj de partida esté disponible.';return;}
    if(commit({...data,memories:[...data.memories,r]})){memory.value='';res.textContent='Recuerdo registrado.';updateMemories();}
   }),button('Consultar recuerdos',updateMemories),list,res);
  host.append(p);
  return {update};
 }
 return Object.freeze({timeUntil,northInView,inLastMonth,mount});
});
