/* Libro de usos por capacidad. No simula el efecto del conjuro ni modifica el mapa. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndCapacities=api;})(globalThis,function(){
 'use strict';const copy=v=>JSON.parse(JSON.stringify(v)),fail=code=>{throw Error(code);};
 function definitions(character){
  const f=character.features||{},out=[];
  const add=(key,id,entry)=>{if(Number.isSafeInteger(entry?.uses)&&entry.uses>0&&['long-rest','short-or-long-rest','initiative-or-rest'].includes(entry.recovery))out.push({key,id,max:entry.uses,recovery:entry.recovery,source:entry.source||null});};
  for(const [origin,spells]of [['race',f.race?.spells],['background',f.background?.spells],...(f.feats||[]).map(feat=>['feat:'+feat.id,feat.spells])])for(const spell of spells||[])add(origin+':'+spell.id,spell.id,spell);
  if(f.race?.breath)add('race:breath','breath-weapon',f.race.breath);
  if(f.race?.feyStep)add('race:fey-step','fey-step',f.race.feyStep);
  if(f.race?.traits?.includes('raven-queen-blessing'))add('race:raven-queen-blessing','raven-queen-blessing',{uses:1,recovery:'long-rest'});
  for(const feat of f.feats||[])if(feat.resource)add('feat:'+feat.id,feat.id,feat.resource);
  return out;
 }
 function balances(character){
  const saved=character.features?.capacityUses||{};
  return definitions(character).map(d=>{const used=Object.hasOwn(saved,d.key)?saved[d.key]:0;if(!Number.isSafeInteger(used)||used<0||used>d.max)fail('DND_CAPACITY_INVALID');return {...d,used,remaining:d.max-used};});
 }
 function spend(character,key){
  const balance=balances(character).find(d=>d.key===key);if(!balance)fail('DND_CAPACITY_INVALID');if(!balance.remaining)fail('DND_CAPACITY_EMPTY');
  const next=copy(character);next.features.capacityUses={...(next.features.capacityUses||{}),[key]:balance.used+1};return next;
 }
 function recover(character,kind){
  if(!['short-rest','long-rest','initiative'].includes(kind))fail('DND_CAPACITY_INVALID');
  const next=copy(character),used={...(next.features?.capacityUses||{})};
  for(const d of balances(character))if(kind==='long-rest'||kind==='short-rest'&&d.recovery!=='long-rest'||kind==='initiative'&&d.recovery==='initiative-or-rest')used[d.key]=0;
  next.features={...next.features,capacityUses:used};return next;
 }
 return Object.freeze({definitions,balances,spend,recover});
});
