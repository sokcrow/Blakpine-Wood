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
 function label(doc,id,fallback,{interactive=true,magical=false,defense=null,visibleText}={}){
  const span=doc.createElement('span');span.className='dnd-damage-label';
  span.style.cssText='display:inline;white-space:nowrap';
  const entry=own(id),button=interactive&&entry?doc.createElement('button'):null,content=button||span;
  const variants=defense==='both'?[false,true]:[defense==='magical'||magical];
  for(const variant of variants){
   const symbol=icon(doc,id,22,{magical:variant});
   if(symbol){
    content.append(symbol);
    if(visibleText!==undefined)symbol.style.marginInlineEnd='.22em';else content.append(doc.createTextNode(' '));
   }
  }
  const text=doc.createElement('span');text.textContent=visibleText??name(id,fallback);content.append(text);
  if(!button)return span;
  button.type='button';button.className='dnd-damage-toggle';
  underline(text);
  return hint(doc,span,button,entry[0]+': '+entry[1]+(defense?' '+defenseHelp[defense]:''));
 }
 function underline(node){node.style.cssText+=';text-decoration:underline;text-underline-offset:.16em';}
 function hint(doc,span,button,description){
  const tip=doc.createElement('span');tip.id='dnd-ui-tip-'+(++tipId);tip.hidden=true;
  tip.setAttribute('role','tooltip');
  if(typeof description==='function')description(tip);else tip.textContent=description;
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
   if(item?.dice&&Number.isInteger(item.min)&&Number.isInteger(item.max))host.append(doc.createTextNode(' '),rangeLabel(doc,item.min===item.max?String(item.min):item.min+'–'+item.max,item.dice));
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
 // La ficha conserva el texto fuente; solo convierte términos de reglas en ayudas de lectura.
 const statuses=[
  ['charmed','hechizad[oa]s?','No puede atacar ni perjudicar al hechizador, que tiene ventaja en las pruebas sociales contra la criatura.'],
  ['frightened','asustad[oa]s?','Tiene desventaja en ataques y pruebas mientras vea la fuente del miedo y no puede acercarse a ella voluntariamente.'],
  ['restrained','apresad[oa]s?','Su velocidad es 0. Sus ataques y salvaciones de Destreza tienen desventaja; los ataques contra ella tienen ventaja.'],
  ['grappled','agarrad[oa]s?','Su velocidad es 0. El agarre termina si quien lo mantiene queda incapacitado o si el objetivo sale de su alcance.'],
  ['deafened','ensordecid[oa]s?','No puede oír y falla automáticamente las pruebas que requieren audición.'],
  ['blinded','(?:cegad[oa]|cieg[oa])s?','No puede ver y falla las pruebas que requieren visión. Sus ataques tienen desventaja y los ataques contra ella tienen ventaja.'],
  ['poisoned','envenenad[oa]s?','Tiene desventaja en tiradas de ataque y pruebas de característica.'],
  ['paralyzed','paralizad[oa]s?','Está incapacitada, no puede moverse ni hablar y falla las salvaciones de Fuerza y Destreza. Los ataques contra ella tienen ventaja y los impactos desde 1,5 m son críticos.'],
  ['stunned','aturdid[oa]s?','Está incapacitada y no puede moverse. Falla las salvaciones de Fuerza y Destreza y los ataques contra ella tienen ventaja.'],
  ['petrified','petrificad[oa]s?','Se transforma en materia sólida. No actúa ni se mueve, falla salvaciones de Fuerza y Destreza y normalmente resiste todo daño.'],
  ['incapacitated','incapacitad[oa]s?','No puede realizar acciones ni reacciones.'],
  ['unconscious','inconscientes?','Está incapacitada, cae derribada, suelta lo que sostiene y no percibe su entorno. Falla salvaciones de Fuerza y Destreza; los impactos desde 1,5 m son críticos.'],
  ['invisible','invisibles?','No se puede ver sin magia o un sentido especial. Sus ataques tienen ventaja y los ataques contra ella tienen desventaja.'],
  ['prone','derribad[oa]s?','Se mueve arrastrándose hasta levantarse. Tiene desventaja en sus ataques. Contra ella, atacar desde 1,5 m da ventaja; desde más lejos, desventaja.'],
  ['exhaustion','agotamiento','Los niveles de agotamiento se acumulan y añaden penalizaciones progresivas.']
 ];
 const damageWords=new Map([...Object.entries(catalog).map(([id,[title]])=>[title.toLowerCase(),id]),['relámpago','lightning']]);
 const conditionWords=statuses.map(([id,word,help])=>[id,new RegExp('^(?:'+word+')$','iu'),help]);
 const hpWords='(?:puntos? de golpe|PG)(?: temporales?)?';
 const wordStart='(?<![\\p{L}\\p{N}_])',wordEnd='(?![\\p{L}\\p{N}_])';
 const typeWords='(?:'+[...damageWords.keys()].join('|')+')'+wordEnd;
 const damagePhrase='(?:daños?|\\d+d\\d+(?:[+−-]\\d+)?|\\d+–\\d+)\\s+(?:de\\s+)?'+typeWords+'(?:(?:\\s*,\\s*|\\s+(?:y|o|u|e)\\s+)(?:de\\s+)?'+typeWords+')*';
 const referenceTerms=new RegExp(wordStart+'(?:(?<damage>'+damagePhrase+')|(?<hp>'+hpWords+')|(?<status>'+statuses.map(entry=>entry[1]).join('|')+'))'+wordEnd,'giu');
 const damageToken=new RegExp(wordStart+typeWords,'giu');
 const damageDice='\\d+d\\d+(?:\\s*[+−-]\\s*\\d+)?';
 const averageOrDice='(?:\\d+\\s*\\(('+damageDice+')\\)|('+damageDice+')(\\s*\\+\\s*(?:el\\s+)?modificador de lanzamiento)?|(\\d+))';
 const effectNumbers=new RegExp(wordStart+averageOrDice+wordEnd,'giu');
 const followingDamage=new RegExp('^\\s+(?:de\\s+)?(?:daños?'+wordEnd+'|'+typeWords+')','iu');
 const followingHp=/^\s+(?:de\s+)?PG(?![\p{L}\p{N}_])/iu;
 const reduceMax=/PG máximos\s+(?:se\s+)?reduc\p{L}*\s+en\s*$/iu;
 const damageDelta=/daño[^.!?]{0,65}(?:aument|increment|reduc)\p{L}*\s+en\s*$/iu;
 const recover=/\b(?:recuper\p{L}*|restaur\p{L}*|san(?:a|an|e|en|ará|arán))\s+(?:(?:mágicamente|inmediatamente|hasta|al menos)\s+)*$/iu;
 const rollBonusBefore=/\b(?:suma[n]?|añade[n]?)\s*$/iu;
 const rollBonusAfter=/^\s+a\s+(?:sus|las?)\s+(?:tiradas? de (?:ataque|salvación)|ataques? y salvaciones)/iu;
 function referenceUnits(copy){
  return String(copy??'').replace(/(\d+(?:[,.]\d+)?(?:\s*(?:–|a|o|y|×|x|por|\/)\s*\d+(?:[,.]\d+)?)*)\s*(?:metros?|m)(?![\p{L}\p{N}_])(?:\s+(cuadrados?|cúbicos?))?/giu,(whole,dimensions,unit)=>{
   const exponent=/^cuadrad/i.test(unit||'')?2:/^cúbic/i.test(unit||'')?3:1;
   const numbers=dimensions.replace(/\d+(?:[,.]\d+)?/g,number=>{
    const feet=Number((Number(number.replace(',','.'))*(10/3)**exponent).toFixed(2));
    return String(feet).replace('.',',');
   });
   return numbers+' ft'+(exponent===2?'²':exponent===3?'³':'');
  });
 }
 function referenceDamagePresentation(copy,calculate=root.FHDndBestiary?.damageRange,{spellModifier}={}){
  const source=referenceUnits(copy).replace(/\bpuntos? de golpe\b/giu,'PG').replace(/(modificador de lanzamiento) de (?=PG\b)/giu,'$1 '),ranges=[];let shift=0;
  if(!calculate)return {text:source,ranges};
  const text=source.replace(effectNumbers,(matched,withAverage,diceOnly,withModifier,fixed,offset)=>{
   const after=source.slice(offset+matched.length),before=source.slice(Math.max(0,offset-100),offset);
   const hp=followingHp.test(after)||reduceMax.test(before);
   const delta=damageDelta.test(before);
   const bonus=!hp&&!delta&&!fixed&&rollBonusBefore.test(before)&&rollBonusAfter.test(after);
   const mode=bonus?'bonus':hp?(recover.test(before)?'heal':'loss'):delta&&/herida/iu.test(before)?'loss':'damage';
   if((!hp&&!delta&&!bonus&&!followingDamage.test(after))||(fixed&&mode!=='heal')||(withModifier&&!Number.isInteger(spellModifier)))return matched;
   const dice=(withAverage||diceOnly||fixed).replace(/−/g,'-').replace(/\s/g,'')+(withModifier&&spellModifier?(spellModifier>0?'+':'')+spellModifier:'');
   try{
    const {min,max}=calculate([{dice}]);
    const text=min===max?String(min):min+'–'+max;
    if(min!==max||mode==='heal')ranges.push({start:offset+shift,end:offset+shift+text.length,text,dice:[dice],mode});
    shift+=text.length-matched.length;
    return text;
   }catch{return matched;}
  });
  return {text,ranges};
 }
 function referenceDamageRanges(copy,calculate,options){return referenceDamagePresentation(copy,calculate,options).text;}
 function rangeLabel(doc,text,dice,{interactive=true,mode='damage'}={}){
  const rolled=dice?.some(d=>String(d).includes('d'));
  if(!rolled&&mode!=='heal')return doc.createTextNode(text);
  const wrap=doc.createElement('span');wrap.className=mode==='heal'?'dnd-healing-range':mode==='bonus'?'dnd-roll-bonus-range':'dnd-damage-roll-range';wrap.style.whiteSpace='nowrap';
  if(mode==='heal')wrap.style.color='#91e1a8';
  if(!interactive||!rolled){wrap.textContent=text;return wrap;}
  const control=doc.createElement('button'),term=doc.createElement('span');
  control.type='button';term.textContent=text;underline(term);control.append(term);
  const kind=mode==='heal'?'de curación':mode==='loss'?'de pérdida de PG':mode==='bonus'?'de bonificación':'de daño';
  return hint(doc,wrap,control,'Tirada '+kind+': '+(mode==='heal'?dice.map(item=>item.replace(/([+-])/g,' $1 ')):dice).join(' + ')+'.'+(mode==='damage'?' Rango antes de defensas.':''));
 }
 function referenceSegments(copy){
  copy=String(copy??'');
  const parts=[];let start=0;
  const plain=text=>{if(text)parts.push({text});};
  for(const match of copy.matchAll(referenceTerms)){
   plain(copy.slice(start,match.index));
   if(match.groups.damage){
    let at=0;
    for(const token of match[0].matchAll(damageToken)){
     plain(match[0].slice(at,token.index));
     parts.push({text:token[0],kind:'damage',id:damageWords.get(token[0].toLowerCase())});
     at=token.index+token[0].length;
    }
    plain(match[0].slice(at));
   }else if(match.groups.hp){
    const temporary=/ temporales?$/iu.test(match[0]);
    parts.push({text:match[0],kind:'hp',id:'hp',...(temporary?{help:'Los PG temporales absorben daño antes que los PG actuales y no se suman entre sí.'}:{})});
   }
   else{
    const [id,,help]=conditionWords.find(([,re])=>re.test(match[0]));
    parts.push({text:match[0],kind:'status',id,help});
   }
   start=match.index+match[0].length;
  }
  plain(copy.slice(start));
  return parts;
 }
 function appendReference(host,copy,{interactive=true,magical=false,spellModifier}={}){
  const doc=host.ownerDocument;
  const {text,ranges}=referenceDamagePresentation(copy,undefined,{spellModifier});let offset=0,index=0;
  for(const part of referenceSegments(text)){
   const end=offset+part.text.length;
   if(!part.kind){
    let cursor=offset;
    while(index<ranges.length&&ranges[index].end<=end){
     const range=ranges[index++];if(range.start<cursor)continue;
     host.append(doc.createTextNode(text.slice(cursor,range.start)),rangeLabel(doc,range.text,range.dice,{interactive,mode:range.mode}));cursor=range.end;
    }
    host.append(doc.createTextNode(text.slice(cursor,end)));offset=end;continue;
   }
   offset=end;
   if(part.kind==='damage'){
    host.append(label(doc,part.id,undefined,{interactive,magical,visibleText:part.text}));
    continue;
   }
   const wrap=doc.createElement('span');
   wrap.dataset.ruleTerm=part.id;
   if(part.kind==='hp')wrap.style.whiteSpace='nowrap';
   const control=interactive?doc.createElement('button'):wrap;
   if(interactive)control.type='button';
   if(part.kind==='hp'&&script){
    const image=doc.createElement('img');
    image.src=new URL('../../assets/dnd-icons/hp.png',script).href;
    image.width=22;image.height=22;image.alt='';image.loading='lazy';image.decoding='async';
    image.style.cssText='object-fit:contain;vertical-align:middle;margin-inline-end:.22em';
    image.addEventListener('error',()=>{image.hidden=true;},{once:true});
    control.append(image);
   }
   const term=doc.createElement('span');term.textContent=part.text;control.append(term);
   if(interactive){underline(term);hint(doc,wrap,control,referenceUnits(part.help||'Puntos de golpe (PG): indican cuánto daño puede soportar una criatura antes de llegar a 0.'));}
   host.append(wrap);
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
 const api=Object.freeze({catalog,name,icon,label,appendTypes,appendDefenses,appendReference,referenceSegments,referenceDamageRanges,referenceUnits,rangeLabel,selected,guide,original,hint,underline});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FHDndDamageUI=api;
})(globalThis);
