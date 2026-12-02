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
 const nonmagicalWeapons='bludgeoning, piercing, and slashing from nonmagical weapons';
 const allPhysical=['bludgeoning','piercing','slashing'];
 const defenseGroups=new Map([
  [nonmagicalWeapons,[allPhysical,'normal','']],
  ['bludgeoning, piercing, and slashing from nonmagical attacks (from stoneskin)',[allPhysical,'normal',' (Piel pétrea)']],
  [nonmagicalWeapons+" that aren't silvered",[allPhysical,'normal',' de armas sin plata']],
  [nonmagicalWeapons+" that aren't adamantine",[allPhysical,'normal',' de armas sin adamantina']],
  ["piercing and slashing from nonmagical weapons that aren't adamantine",[['piercing','slashing'],'normal',' de armas sin adamantina']],
  ['piercing from magic weapons wielded by good creatures',[['piercing'],'magical',' de armas empuñadas por criaturas buenas']]
 ]);
 const defenseHelp={
  normal:'Esta defensa solo se aplica frente a ataques no mágicos.',
  magical:'Esta defensa solo se aplica frente a armas mágicas.',
  both:'Esta defensa se aplica al daño de este tipo, sea mágico o no.'
 };
 const active=new WeakMap();let tipId=0;
 const inlineControl='appearance:none;display:inline-block;vertical-align:baseline;min-height:0;min-width:0;margin:0;padding:0;border:0;border-radius:0;color:inherit;background:none;font:inherit;cursor:pointer;text-align:inherit;white-space:nowrap';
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
 function label(doc,id,fallback,{interactive=true,magical=false,defense=null}={}){
  const span=doc.createElement('span');span.className='dnd-damage-label';
  span.style.cssText='display:inline;white-space:nowrap';
  const entry=own(id),button=interactive&&entry?doc.createElement('button'):null,content=button||span;
  const variants=defense==='both'?[false,true]:[defense==='magical'||magical];
  for(const variant of variants){
   const symbol=icon(doc,id,22,{magical:variant});
   if(symbol)content.append(symbol,doc.createTextNode(' '));
  }
  const text=doc.createElement('span');text.textContent=name(id,fallback);content.append(text);
  if(!button)return span;
  button.type='button';button.className='dnd-damage-toggle';
  underline(text);
  return hint(doc,span,button,entry[0]+': '+entry[1]+(defense?' '+defenseHelp[defense]:''));
 }
 function underline(node){node.style.cssText+=';text-decoration:underline;text-underline-offset:.16em';}
 function hint(doc,span,button,description){
  const tip=doc.createElement('span');tip.id='dnd-ui-tip-'+(++tipId);tip.hidden=true;
  tip.setAttribute('role','tooltip');tip.textContent=description;
  const topLayer=typeof tip.showPopover==='function';
  if(topLayer)tip.setAttribute('popover','manual');
  tip.style.cssText='position:fixed;inset:auto;z-index:10000;margin:0;width:max-content;max-width:min(24rem,calc(100vw - 16px));box-sizing:border-box;padding:.4em .65em;border:1px solid #aca17b;border-radius:.35em;background:#221f17;color:#fff5dd;font-size:.82em;line-height:1.35;white-space:normal;overflow-wrap:anywhere';
  button.style.cssText=inlineControl;
  button.setAttribute('aria-describedby',tip.id);button.setAttribute('aria-expanded','false');
  const win=doc.defaultView;let pinned=false,hovered=false;
  const place=()=>{
   if(!button.isConnected){close();return;}
   const r=button.getBoundingClientRect(),width=doc.documentElement.clientWidth,height=win.innerHeight;
   if(!r.width||r.bottom<=0||r.top>=height){close();return;}
   const scrollBox=button.closest('.dnd-bestiary-results');
   if(scrollBox){const clip=scrollBox.getBoundingClientRect();if(r.bottom<=clip.top||r.top>=clip.bottom){close();return;}}
   const top=r.bottom+4+tip.offsetHeight<=height-8?r.bottom+4:r.top-tip.offsetHeight-4;
   tip.style.left=Math.max(8,Math.min(r.left,width-tip.offsetWidth-8))+'px';
   tip.style.top=Math.max(8,top)+'px';
  };
  const close=()=>{
   pinned=hovered=false;
   if(topLayer&&!tip.hidden)tip.hidePopover();
   tip.hidden=true;button.setAttribute('aria-expanded','false');
   win.removeEventListener('scroll',place,true);win.removeEventListener('resize',place);
   if(active.get(doc)===close)active.delete(doc);
  };
  const show=()=>{
   const prior=active.get(doc);if(prior!==close)prior?.();
   if(!button.isConnected)return;
   active.set(doc,close);
   if(tip.hidden){
    tip.hidden=false;if(topLayer)tip.showPopover();
    win.addEventListener('scroll',place,true);win.addEventListener('resize',place);
   }
   button.setAttribute('aria-expanded','true');place();
  };
  button.addEventListener('click',()=>{if(pinned){close();return;}pinned=true;show();});
  button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))show();});
  button.addEventListener('blur',()=>{if(!hovered)close();});
  button.addEventListener('keydown',event=>{if(event.key==='Escape'&&!tip.hidden){event.stopPropagation();close();}});
  button.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse'){hovered=true;show();}});
  button.addEventListener('pointerleave',event=>{if(event.pointerType==='mouse'){hovered=false;if(!pinned&&!button.matches(':focus-visible'))close();}});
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
 function appendDefenses(host,ids,names={}){
  const doc=host.ownerDocument;
  for(const [index,id] of ids.entries()){
   if(index)host.append(doc.createTextNode('; '));
   const group=defenseGroups.get(id);
   if(!group){host.append(label(doc,id,names[id],{defense:physical.has(id)?'both':null}));continue;}
   const [types,defense,qualifier]=group;
   for(const [i,type] of types.entries()){
    if(i)host.append(doc.createTextNode(i===types.length-1?' y ':', '));
    host.append(label(doc,type,names[type],{defense}));
   }
   if(qualifier)host.append(doc.createTextNode(qualifier));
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
  const key=doc.createElement('p');key.textContent='En daño físico: gris para ataques no mágicos, azul para armas mágicas. En una defensa, ambos iconos indican que aplica al tipo de daño sin importar su origen mágico.';details.append(key);
  for(const [id,[title,description]] of Object.entries(catalog)){
   const item=doc.createElement('details'),summary=doc.createElement('summary');summary.append(label(doc,id,undefined,{interactive:false}));item.append(summary);
   const text=doc.createElement('p');text.textContent=description;item.append(text);
   for(const magical of physical.has(id)?[false,true]:[false]){const url=original(id,magical);if(!url)continue;const link=doc.createElement('a');link.href=url;link.target='_blank';link.rel='noopener';link.textContent=magical?'Ver icono de arma mágica':'Ver icono original';const line=doc.createElement('p');line.append(link);item.append(line);}
   details.append(item);
  }
  return details;
 }
 const api=Object.freeze({catalog,name,icon,label,appendTypes,appendDefenses,selected,guide,original,hint,underline});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FHDndDamageUI=api;
})(globalThis);
