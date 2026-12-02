/* Presentación de daño. No consulta ni modifica el estado de combate. */
(function(root){
 'use strict';
 const catalog=Object.freeze({
  acid:['Ácido','Sustancias corrosivas que queman o disuelven.'],
  cold:['Frío','Temperaturas extremas, escarcha o hielo.'],
  psychic:['Psíquico','Un efecto que hiere o abruma la mente.'],
  necrotic:['Necrótico','Energía que marchita o drena la vitalidad.'],
  fire:['Fuego','Llamas y calor intenso.'],
  radiant:['Radiante','Luz o energía resplandeciente que hiere al objetivo.'],
  force:['Fuerza','Energía mágica pura; no es daño contundente ni el atributo Fuerza.'],
  lightning:['Rayo','Descargas eléctricas.'],
  thunder:['Trueno','Una onda de sonido o presión intensa; no es electricidad.'],
  poison:['Veneno','Sustancias tóxicas. El daño no implica por sí solo la condición Envenenado.']
 });
 const own=id=>Object.hasOwn(catalog,id)?catalog[id]:null;
 const script=root.document?.currentScript?.src;
 const original=id=>own(id)&&script?new URL('../../assets/dnd-icons/damage/'+id+'.png',script).href:null;
 const name=(id,fallback)=>own(id)?.[0]||fallback||id;
 function icon(doc,id,size=22){
  const url=original(id);if(!url)return null;
  const img=doc.createElement('img');img.className='dnd-damage-icon';img.src=url;img.alt='';
  img.width=size;img.height=size;img.loading='lazy';img.decoding='async';
  img.style.cssText='display:inline-block;object-fit:contain;vertical-align:middle;flex:none';
  img.addEventListener('error',()=>{img.hidden=true;img.style.display='none';},{once:true});return img;
 }
 function label(doc,id,fallback){
  const span=doc.createElement('span');span.className='dnd-damage-label';
  span.style.cssText='display:inline-flex;align-items:center;gap:.3em;vertical-align:middle;max-width:100%';
  const symbol=icon(doc,id);if(symbol)span.append(symbol);
  const text=doc.createElement('span');text.textContent=name(id,fallback);span.append(text);
  if(own(id))span.title=own(id)[1];return span;
 }
 function appendTypes(host,ids,names={}){
  const doc=host.ownerDocument;let first=true;
  for(const id of new Set(ids.filter(Boolean))){
   if(!first)host.append(doc.createTextNode(', '));
   first=false;host.append(label(doc,id,names[id]));
  }
  return host;
 }
 function selected(select,types=id=>[id],names={}){
  const doc=select.ownerDocument,wrap=doc.createElement('span');
  const refresh=()=>{const list=types(select.value).filter(Boolean);wrap.hidden=!list.length;wrap.replaceChildren();appendTypes(wrap,list,names);};
  refresh();select.addEventListener('change',refresh);
  select.parentElement?.append(wrap);return wrap;
 }
 function guide(doc){
  const details=doc.createElement('details');details.className='dnd-damage-guide';
  const heading=doc.createElement('summary');heading.textContent='Guía visual de tipos de daño';details.append(heading);
  for(const [id,[title,description]] of Object.entries(catalog)){
   const item=doc.createElement('details'),summary=doc.createElement('summary');summary.append(label(doc,id));item.append(summary);
   const text=doc.createElement('p');text.textContent=description;item.append(text);
   const url=original(id);if(url){const link=doc.createElement('a');link.href=url;link.target='_blank';link.rel='noopener';link.textContent='Ver imagen original: '+title;item.append(link);}
   details.append(item);
  }
  return details;
 }
 const api=Object.freeze({catalog,name,icon,label,appendTypes,selected,guide,original});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FHDndDamageUI=api;
})(globalThis);
