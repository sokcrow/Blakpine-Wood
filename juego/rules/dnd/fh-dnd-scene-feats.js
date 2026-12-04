/* D&D 2014: decisiones explícitas de mesa para Observador y Actor. */
(function(root,factory){
 const node=typeof module==='object'&&module.exports;
 const api=factory(node?require('./fh-dnd-sheet.js'):root.FHDndSheet);
 if(node)module.exports=api;else root.FHDndSceneFeats=api;
})(globalThis,function(S){
 'use strict';
 const has=(actor,id)=>actor?.features?.feats?.some(f=>f.id===id)===true;
 const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
 const validStudy=s=>s&&['voice','sound'].includes(s.kind)&&typeof s.name==='string'&&s.name.length>=1&&s.name.length<=100;
 const key='fh_dnd_actor_studies_v1';
 function lipRead(actor,{visible,language}={}){
  if(!has(actor,'observant'))return 'no-feat';
  if(visible!==true||actor.conditions?.includes('blinded')||actor.conditions?.includes('unconscious'))return 'not-visible';
  if(!language||!Array.isArray(actor.languages)||!actor.languages.includes(language))return 'unknown-language';
  return 'understood';
 }
 function study(actor,{kind,name,seconds,heard}={}){
  const record={kind,name:typeof name==='string'?name.trim():''};
  if(!has(actor,'actor')||heard!==true||!int(seconds,60,Number.MAX_SAFE_INTEGER)||!validStudy(record))throw Error('DND_ACTOR_STUDY');
  return record;
 }
 function contest(actor,record,{insight,impersonating=false,fortune,random=Math.random}={}){
  if(!has(actor,'actor')||!validStudy(record)||!int(insight,-30,30))throw Error('DND_ACTOR_CONTEST');
  const options=S.testFlags(actor,'skill','deception',{scene:impersonating?'impersonation':null});
  const r=S.rollD20({...options,random}),deception=fortune?.(r,options,'prueba')||r,listener=S.rollD20({random});
  const bonus=S.bonus(actor,'skill','deception'),first=deception.roll+bonus,second=listener.roll+insight;
  return {deception:{...deception,bonus,total:first},insight:{...listener,bonus:insight,total:second},outcome:first===second?'tie':first>second?'convinced':'detected'};
 }
 function vault(storage,authorId){
  // Registros privados del personaje en este navegador; no incluyen audio.
  const all=()=>{
   try{const data=JSON.parse(storage.getItem(key)||'[]');return Array.isArray(data)?data.filter(r=>typeof r?.authorId==='string'&&validStudy(r)):[];}
   catch{return [];}
  };
  const list=()=>all().filter(entry=>entry.authorId===authorId);
  return {list,add(record){
   if(!validStudy(record)||!authorId)throw Error('DND_ACTOR_STUDY');
   const data=all(),own=data.filter(r=>r.authorId===authorId);
   if(own.some(r=>r.kind===record.kind&&r.name===record.name))return;
   try{storage.setItem(key,JSON.stringify([...data,{...record,authorId}]));}catch{throw Error('DND_ACTOR_STORAGE');}
  }};
 }
 function mount({document:doc,host,readActor,authorId,fortune,random=Math.random}){
  const actor=readActor();
  if(!has(actor,'actor')&&!has(actor,'observant'))return;
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  const field=(label,input)=>{
   input.setAttribute('aria-label',label);
   const wrap=el('label');wrap.className='dnd-field';wrap.append(el('span',label),input);return wrap;
  };
  const select=(entries)=>{const n=el('select');for(const [id,text]of entries){const o=el('option',text);o.value=id;n.append(o);}return n;};
  const number=(min,max,value)=>{const n=el('input');n.type='number';n.min=String(min);n.max=String(max);n.value=value;return n;};
  const checkbox=()=>{const n=el('input');n.type='checkbox';return n;};
  const button=(text,run)=>{const n=el('button',text);n.type='button';n.onclick=run;return n;};
  const status=()=>{const n=el('p');n.className='dnd-target-info';n.setAttribute('role','status');return n;};
  const panel=(name,css)=>{const n=el('details');n.className='dnd-sheet-details '+css;n.append(el('summary',name));host.append(n);return n;};
  if(has(actor,'observant')){
   const p=panel('Observador · Leer labios','dnd-lip-read'),visible=checkbox(),res=status();
   const rt=globalThis.FH_DND_RACE_TEXT;
   const ids=[...new Set([...Object.keys(rt?.languageNames||{}),...(Array.isArray(actor.languages)?actor.languages:[])])];
   const lang=select([['','Idioma desconocido'],...ids.map(id=>[id,rt?.languageNames?.[id]||id])]);
   const passive=el('p','');
   const update=()=>{
    const stats=S.overview(readActor());
    passive.textContent='Percepción pasiva '+stats.passivePerception+' · Investigación pasiva '+stats.passiveInvestigation;
   };
   update();p.addEventListener('toggle',()=>{if(p.open)update();});
   visible.onchange=lang.onchange=()=>res.textContent='';
   p.append(passive,el('p','El DM confirma si ves la boca de la criatura mientras habla y decide en qué idioma lo hace. No requiere tirada.'),
    field('Veo la boca mientras habla',visible),field('Idioma que está hablando',lang),
    button('Leer labios',()=>{
     const result=lipRead(readActor(),{visible:visible.checked,language:lang.value});
     res.textContent={understood:'Puedes leer los labios. El DM te dice lo que está diciendo.', 'not-visible':'No ves su boca mientras habla.', 'unknown-language':'No entiendes el idioma que habla.', 'no-feat':'Tu ficha no tiene Observador.'}[result];
    }),res);
  }
  if(has(actor,'actor')){
   const p=panel('Actor · Imitar voz o sonido','dnd-mimicry'),res=status(),note=status();
   let data;try{data=vault(doc.defaultView.localStorage,authorId);data.list();}catch{
    const records=[];data={list:()=>records,add:record=>records.push(record)};
   }
   const kind=select([['voice','Voz de una persona'],['sound','Sonido de una criatura']]);
   const name=el('input');name.type='text';name.maxLength=100;
   const seconds=number(0,Number.MAX_SAFE_INTEGER,''),heard=checkbox();
   const chosen=select([['','Selecciona una imitación estudiada']]),imitation=el('div');
   const insight=number(-30,30,''),impersonating=checkbox();
   const roll=button('Enfrentar Engaño y Perspicacia',()=>{
    const record=chosen.value===''?null:data.list()[Number(chosen.value)];
    const value=insight.value===''?NaN:Number(insight.value);
    try{
     const r=contest(readActor(),record,{insight:value,impersonating:impersonating.checked,fortune,random});
     const formula=x=>x.dice.join('/')+(x.dice.length>1?' → '+x.roll:'')+(x.bonus<0?' − ':' + ')+Math.abs(x.bonus)+' = '+x.total;
     res.textContent='Engaño: '+formula(r.deception)+' · Perspicacia: '+formula(r.insight)+'. '+{
      tie:'Empate: el oyente no cambia de parecer.',convinced:'La imitación no se delata.',detected:'El oyente detecta la imitación.'
     }[r.outcome];
    }catch{res.textContent='Elige una imitación y escribe el modificador de Perspicacia del oyente.';}
   });
   const refresh=()=>{
    while(chosen.options.length>1)chosen.remove(1);
    data.list().forEach((r,index)=>{
     const o=el('option',(r.kind==='voice'?'Voz: ':'Sonido: ')+r.name);o.value=String(index);chosen.append(o);
    });
    imitation.hidden=chosen.value==='';
   };
   refresh();chosen.onchange=()=>{imitation.hidden=chosen.value==='';res.textContent='';};
   const register=button('Registrar imitación',()=>{
    try{
     const record=study(readActor(),{kind:kind.value,name:name.value,seconds:Number(seconds.value),heard:heard.checked});
     data.add(record);refresh();
     chosen.value=String(data.list().findIndex(r=>r.kind===record.kind&&r.name===record.name));
     imitation.hidden=false;name.value='';seconds.value='';heard.checked=false;
     note.textContent='Imitación registrada.';res.textContent='';
    }catch(e){
     note.textContent=e.message==='DND_ACTOR_STORAGE'?'El navegador no pudo guardar la imitación.':'El DM debe confirmar que escuchaste la voz o el sonido durante al menos 60 segundos, y debes ponerle un nombre.';
    }
   });
   imitation.append(el('p','Si el oyente intenta descubrir la imitación, el DM indica su modificador total de Perspicacia. Marca suplantación solo si estás intentando pasar por otra persona.'),
    field('Me hago pasar por otra persona',impersonating),field('Modificador de Perspicacia del oyente',insight),roll,res);
   p.append(el('p','Registra una voz o un sonido ficticio que ya escuchaste en la escena. No se graba audio ni se adelanta el reloj.'),
    field('Tipo de imitación',kind),field('Nombre de la voz o sonido',name),field('Segundos escuchados',seconds),
    field('El DM confirma que lo escuché',heard),register,note,field('Imitación estudiada',chosen),imitation);
  }
 }
 return Object.freeze({lipRead,study,contest,mount});
});
