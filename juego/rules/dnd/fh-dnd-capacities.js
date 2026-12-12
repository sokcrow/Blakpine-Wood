/* Libro de usos por capacidad. No simula el efecto del conjuro ni modifica el mapa. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndCapacities=api;})(globalThis,function(){
 'use strict';const copy=v=>JSON.parse(JSON.stringify(v)),fail=code=>{throw Error(code);};
 function definitions(character){
  const f=character.features||{},out=[];
  const add=(key,id,entry)=>{if(Number.isSafeInteger(entry?.uses)&&entry.uses>0&&['long-rest','short-or-long-rest','initiative-or-rest'].includes(entry.recovery))out.push({key,id,max:entry.uses,recovery:entry.recovery,source:entry.source||null});};
  for(const [origin,spells]of [['race',f.race?.spells],['background',f.background?.spells],...(f.feats||[]).map(feat=>['feat:'+feat.id,feat.spells])])for(const spell of spells||[])add(origin+':'+spell.id,spell.id,spell);
  if(f.race?.traits?.includes('relentless-endurance'))add('race:relentless-endurance','relentless-endurance',{uses:1,recovery:'long-rest'});
  for(const r of [f.race?.racialResource,f.race?.levelResource])if(r&&character.level>=(r.minLevel||1))add('race:'+r.id,r.id,{...r,uses:r.uses==='proficiency'?2+Math.floor((character.level-1)/4):r.uses});
  if(f.race?.breath)add('race:breath','breath-weapon',f.race.breath);
  if(f.race?.feyStep)add('race:fey-step','fey-step',f.race.feyStep);
  if(f.race?.traits?.includes('raven-queen-blessing'))add('race:raven-queen-blessing','raven-queen-blessing',{uses:1,recovery:'long-rest'});
  if(f.background?.featResource){const r=f.background.featResource;add('background:'+r.id,r.id,{...r,uses:r.uses==='proficiency'?2+Math.floor((character.level-1)/4):r.uses});}
  for(const feat of f.feats||[])if(feat.resource)add('feat:'+feat.id,feat.id,feat.resource);
  if(character.classId==='warlock'&&character.level>=5&&f.class?.choices?.invocations?.includes('sign-of-ill-omen'))add('invocation:sign-of-ill-omen','bestow-curse',{uses:1,recovery:'long-rest'});
  if(character.classId==='warlock'&&character.level>=5)for(const id of ['cloak-of-flies','tomb-of-levistus'])
   if(f.feats?.some(feat=>feat.invocation===id)||f.class?.choices?.invocations?.includes(id))add('invocation:'+id,id,{uses:1,recovery:'short-or-long-rest'});
  if(character.classId==='warlock'&&character.level>=7&&(f.feats?.some(x=>x.invocation==='ghostly-gaze')||f.class?.choices?.invocations?.includes('ghostly-gaze')))
   add('invocation:ghostly-gaze','ghostly-gaze',{uses:1,recovery:'short-or-long-rest'});
  if(character.classId==='warlock'&&character.level>=5&&[...(f.feats||[]).map(x=>x.invocation),...(f.class?.choices?.invocations||[])].includes('undying-servitude'))
   add('invocation:undying-servitude','undying-servitude',{uses:1,recovery:'long-rest'});
  if(character.classId==='warlock'&&character.level>=9&&f.class?.choices?.pact==='tome'&&
   (f.feats?.some(x=>x.invocation==='gift-of-the-protectors')||f.class?.choices?.invocations?.includes('gift-of-the-protectors')))
   add('invocation:gift-of-the-protectors','gift-of-the-protectors',{uses:1,recovery:'long-rest'});
  if(character.classId==='warlock'&&character.level>=3&&f.class?.choices?.pact==='talisman'){
   const pb=Math.ceil(character.level/4)+1;
   add('class:talisman-checks','talisman-checks',{uses:pb,recovery:'long-rest'});
   if(character.level>=12&&(f.feats?.some(x=>x.invocation==='bond-of-the-talisman')||f.class?.choices?.invocations?.includes('bond-of-the-talisman')))
    add('invocation:bond-of-the-talisman','bond-of-the-talisman',{uses:pb,recovery:'long-rest'});
   if(character.level>=7&&(f.feats?.some(x=>x.invocation==='protection-of-the-talisman')||f.class?.choices?.invocations?.includes('protection-of-the-talisman')))
    add('invocation:protection-of-the-talisman','protection-of-the-talisman',{uses:pb,recovery:'long-rest'});
  }
  const cls=f.class,l=character.level,mod=id=>Math.floor((character.abilities[id]-10)/2),resource=(id,uses,recovery='long-rest')=>add('class:'+id,id,{uses,recovery});
  for(const [n,uses]of Object.entries(character.spellcasting?.slots||{}))add('class:slot:'+n,'spell-slot-'+n,{uses,recovery:character.spellcasting.recovery||'long-rest'});
  if(cls){const sp=cls.specific||{},optional=cls.choices?.optionalFeatures||[];
   if(optional.includes('favored-foe'))resource('favored-foe',2+Math.floor((l-1)/4));
   if(optional.includes('natures-veil'))resource('natures-veil',2+Math.floor((l-1)/4));
   if(optional.includes('deft-explorer')&&l>=10)resource('tireless',2+Math.floor((l-1)/4));
   if(optional.includes('harness-divine-power-cleric'))resource('harness-divine-power',l>=18?3:l>=6?2:1);
   if(optional.includes('harness-divine-power-paladin'))resource('harness-divine-power',l>=15?3:l>=7?2:1);
   if(optional.includes('primal-awareness'))for(const [at,id]of [[3,'speak-with-animals'],[5,'beast-sense'],[9,'speak-with-plants'],[13,'locate-creature'],[17,'commune-with-nature']])if(l>=at)resource('primal-awareness-'+id,1);

   if(cls.classId==='barbarian'&&l<20)resource('rage',sp.rage_count);
   if(cls.classId==='bard')resource('bardic-inspiration',Math.max(1,mod('cha')),l>=5?'short-or-long-rest':'long-rest');
   if(cls.classId==='cleric'&&l>=2)resource('channel-divinity',sp.channel_divinity_charges,'short-or-long-rest');
   if(cls.classId==='druid'&&l>=2&&l<20)resource('wild-shape',2,'short-or-long-rest');
   if(cls.classId==='fighter'){resource('second-wind',1,'short-or-long-rest');if(l>=2)resource('action-surge',sp.action_surges,'short-or-long-rest');if(l>=9)resource('indomitable',sp.indomitable_uses);}
   if(cls.classId==='monk'&&l>=2)resource('ki',sp.ki_points,'short-or-long-rest');
   if(cls.classId==='paladin'){resource('lay-on-hands',5*l);resource('divine-sense',Math.max(1,1+mod('cha')));if(l>=3)resource('channel-divinity',1,'short-or-long-rest');}
   if(cls.classId==='sorcerer'&&l>=2)resource('sorcery-points',sp.sorcery_points);
   if(cls.classId==='wizard')resource('arcane-recovery',1);
   if(cls.classId==='artificer'&&l>=7)resource('flash-of-genius',Math.max(1,mod('int')));
   if(cls.classId==='warlock'&&cls.subclassId==='hexblade')resource('hexblade-curse',1,'short-or-long-rest');
   if(cls.subclassId==='celestial')resource('healing-light',l+1);
   if(cls.subclassId==='peace')resource('emboldening-bond',2+Math.floor((l-1)/4));
   if(cls.subclassId==='wild-magic-sorcerer')resource('tides-of-chaos',1);
   if(cls.subclassId==='bladesinging')resource('bladesong',2+Math.floor((l-1)/4));
   if(cls.subclassId==='glory'&&l>=15)resource('glorious-defense',Math.max(1,mod('cha')));
   for(const [n,id]of Object.entries(cls.choices?.arcanum||{}))if(id)resource('arcanum-'+n,1);
  }
  return out;
 }
 function balances(character){
  const saved=character.features?.capacityUses||{};
  return definitions(character).map(d=>{const used=Object.hasOwn(saved,d.key)?saved[d.key]:0;if(!Number.isSafeInteger(used)||used<0||used>d.max)fail('DND_CAPACITY_INVALID');return {...d,used,remaining:d.max-used};});
 }
 function spend(character,key,amount=1){
  const balance=balances(character).find(d=>d.key===key);if(!balance)fail('DND_CAPACITY_INVALID');if(!Number.isSafeInteger(amount)||amount<1)fail('DND_CAPACITY_INVALID');if(balance.remaining<amount)fail('DND_CAPACITY_EMPTY');
  const next=copy(character);next.features.capacityUses={...(next.features.capacityUses||{}),[key]:balance.used+amount};return next;
 }
 function carry(previous,next){const out=copy(next),used={},old=previous.features?.capacityUses||{},pact=previous.spellcasting?.recovery==='short-or-long-rest'&&next.spellcasting?.recovery==='short-or-long-rest';const pactUsed=pact?Object.entries(old).filter(([k])=>k.startsWith('class:slot:')).reduce((n,[,v])=>n+v,0):0;for(const d of definitions(next))used[d.key]=Math.min(d.max,pact&&d.key.startsWith('class:slot:')?pactUsed:old[d.key]||0);out.features={...out.features,capacityUses:used};
  if(previous.features?.defenseEnchantments)out.features.defenseEnchantments=copy(previous.features.defenseEnchantments);
  const concentration=previous.spellcasting?.concentration;
  const localMind=concentration?.origin==='feat:telepathic';
  const veil=concentration?.spellId==='invisibility'&&Number.isFinite(concentration.expires);
  const trace=concentration?.spellId==='pass-without-trace'&&Number.isFinite(concentration.expires);
  const granted=[out.features?.race?.spells,out.features?.background?.spells,...(out.features?.feats||[]).map(f=>f.spells)].some(spells=>spells?.some(s=>s.id===concentration?.spellId));
  if(concentration&&(localMind?out.features.feats?.some(f=>f.id==='telepathic'):out.spellcasting||granted||veil&&out.features.feats?.some(f=>f.id==='shadow-touched')||trace&&out.features.feats?.some(f=>f.id==='wood-elf-magic')))
   out.spellcasting={...out.spellcasting,concentration:copy(concentration)};return out;}
 function recover(character,kind){
  if(!['short-rest','long-rest','initiative'].includes(kind))fail('DND_CAPACITY_INVALID');
  if(kind==='long-rest'&&character.nightmareRest)return copy(character);
  const next=copy(character),used={...(next.features?.capacityUses||{})};
  for(const d of balances(character))if(!(character.simulacrum&&d.key.startsWith('class:slot:'))&&(kind==='long-rest'||kind==='short-rest'&&d.recovery!=='long-rest'||kind==='initiative'&&d.recovery==='initiative-or-rest'))used[d.key]=0;
  next.features={...next.features,capacityUses:used};
  if(kind==='long-rest')delete next.invocationTargets;
  if(kind!=='initiative'){delete next.bladesong;delete next.agileParry;delete next.defensiveFlourish;delete next.arcaneDeflection;delete next.warlockShroud;delete next.fadeAway;delete next.phlegethos;delete next.bountifulLock;delete next.reactionUntil;}
  if(kind!=='initiative'&&(next.spellcasting?.concentration?.origin==='feat:telepathic'||next.spellcasting?.concentration?.spellId==='invisibility'))next.spellcasting.concentration=null;
  if(kind!=='initiative'){
   delete next.spellVeil;delete next.longstride;
   if(next.spellcasting?.concentration?.spellId==='pass-without-trace')next.spellcasting.concentration=null;
  }
  return next;
 }
 const telepathicThoughtsKey='feat:telepathic:detect-thoughts';
 return Object.freeze({telepathicThoughtsKey,definitions,balances,spend,recover,carry});
});
