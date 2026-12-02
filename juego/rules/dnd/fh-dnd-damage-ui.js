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
  poison:['Veneno','Sustancias tóxicas. El daño no implica por sí solo la condición Envenenado.'],
  piercing:['Perforante','Una punta penetra o perfora, como un pico, una flecha o una lanza.'],
  slashing:['Cortante','Un filo o una garra corta el objetivo.'],
  bludgeoning:['Contundente','Un golpe de impacto, como el de un martillo o una caída.']
 });
 const physical=new Set(['piercing','slashing','bludgeoning']);
 const active=new WeakMap();let tipId=0;
 const own=id=>Object.hasOwn(catalog,id)?catalog[id]:null;
 const script=root.document?.currentScript?.src;
 const original=(id,magical=false)=>own(id)&&script?new URL('../../assets/dnd-icons/damage/'+id+(physical.has(id)&&magical===true?'-magical':'')+'.png',script).href:null;
 const name=(id,fallback)=>own(id)?.[0]||fallback||id;
 function icon(doc,id,size=22,{magical=false}={}){
  const url=original(id,magical);if(!url)return null;
  const img=doc.createElement('img');img.className='dnd-damage-icon';img.src=url;img.alt='';
  img.width=size;img.height=size;img.loading='lazy';img.decoding='async';
  img.style.cssText='display:inline-block;object-fit:contain;vertical-align:middle;flex:none';
  img.addEventListener('error',()=>{img.hidden=true;img.style.display='none';},{once:true});return img;
 }
 function label(doc,id,fallback,{interactive=true,magical=false}={}){
  const span=doc.createElement('span');span.className='dnd-damage-label';
  span.style.cssText='display:inline-flex;align-items:center;flex-wrap:wrap;gap:.3em;vertical-align:middle;max-width:100%';
  const entry=own(id),button=interactive&&entry?doc.createElement('button'):null,content=button||span;
  const symbol=icon(doc,id,22,{magical});if(symbol)content.append(symbol);
  const text=doc.createElement('span');text.textContent=name(id,fallback);content.append(text);
  if(!button)return span;
  button.type='button';button.className='dnd-damage-toggle';
  button.style.cssText='display:inline-flex;align-items:center;gap:.3em;min-height:36px;padding:.16em .4em;border:1px solid currentColor;border-radius:.35em;color:inherit;background:transparent;font:inherit;cursor:pointer;text-align:left';
  return hint(doc,span,button,entry[0]+(physical.has(id)?(magical===true?' mágico':' no mágico'):'')+': '+entry[1]);
 }
 function hint(doc,span,button,description){
  const tip=doc.createElement('span');tip.id='dnd-ui-tip-'+(++tipId);tip.hidden=true;
  tip.setAttribute('role','tooltip');tip.textContent=description;
  tip.style.cssText='flex-basis:100%;max-width:24rem;box-sizing:border-box;padding:.4em .65em;border:1px solid #aca17b;border-radius:.35em;background:#221f17;color:#fff5dd;font-size:.82em;line-height:1.35;overflow-wrap:anywhere';
  button.setAttribute('aria-describedby',tip.id);button.setAttribute('aria-expanded','false');
  let pinned=false,hovered=false;
  const close=()=>{pinned=hovered=false;tip.hidden=true;button.setAttribute('aria-expanded','false');if(active.get(doc)===close)active.delete(doc);};
  const show=()=>{const prior=active.get(doc);if(prior!==close)prior?.();active.set(doc,close);tip.hidden=false;button.setAttribute('aria-expanded','true');};
  button.addEventListener('click',()=>{if(pinned){close();return;}pinned=true;show();});
  button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))show();});
  button.addEventListener('blur',()=>{if(!hovered)close();});
  button.addEventListener('keydown',event=>{if(event.key==='Escape'&&!tip.hidden){event.stopPropagation();close();}});
  span.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse'){hovered=true;show();}});
  span.addEventListener('pointerleave',event=>{if(event.pointerType==='mouse'){hovered=false;if(!pinned&&!button.matches(':focus-visible'))close();}});
  span.append(button,tip);return span;
 }
 function appendTypes(host,ids,names={}){
  const doc=host.ownerDocument,seen=new Set();let first=true;
  for(const item of ids){
   const id=typeof item==='string'?item:item?.type;if(!id)continue;
   const magical=physical.has(id)&&item?.magical===true,key=id+'|'+magical;
   if(seen.has(key))continue;seen.add(key);
   if(!first)host.append(doc.createTextNode(', '));
   first=false;host.append(label(doc,id,names[id],{magical}));
  }
  return host;
 }
 function selected(select,types=id=>[id],names={}){
  const doc=select.ownerDocument,wrap=doc.createElement('span');
  const refresh=()=>{const list=types(select.value).filter(Boolean);wrap.hidden=!list.length;wrap.replaceChildren();appendTypes(wrap,list,names);};
  refresh();select.addEventListener('change',refresh);
  // No anidar un segundo control interactivo dentro de la etiqueta del selector.
  (select.closest('label')||select).after(wrap);wrap.refresh=refresh;return wrap;
 }
 function guide(doc){
  const details=doc.createElement('details');details.className='dnd-damage-guide';
  const heading=doc.createElement('summary');heading.textContent='Guía visual de tipos de daño';details.append(heading);
  for(const [id,[title,description]] of Object.entries(catalog)){
   const item=doc.createElement('details'),summary=doc.createElement('summary');summary.append(label(doc,id,undefined,{interactive:false}));item.append(summary);
   const text=doc.createElement('p');text.textContent=description;item.append(text);
   for(const magical of physical.has(id)?[false,true]:[false]){const url=original(id,magical);if(!url)continue;const link=doc.createElement('a');link.href=url;link.target='_blank';link.rel='noopener';const suffix=physical.has(id)?(magical?' mágico':' no mágico'):'';link.textContent='Ver imagen original: '+title+suffix;const line=doc.createElement('p');line.append(link);item.append(line);}
   details.append(item);
  }
  return details;
 }
 const api=Object.freeze({catalog,name,icon,label,appendTypes,selected,guide,original,hint});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FHDndDamageUI=api;
})(globalThis);
