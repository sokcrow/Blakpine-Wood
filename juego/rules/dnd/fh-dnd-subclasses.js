/* Identidad, nivel de acceso y beneficios estructurados de especializaciones 2014. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndSubclasses=api;})(globalThis,function(){
 const tiers={artificer:[3,5,9,15],barbarian:[3,6,10,14],bard:[3,6,14],cleric:[1,2,6,8,17],druid:[2,6,10,14],fighter:[3,7,10,15,18],monk:[3,6,11,17],paladin:[3,7,15,20],ranger:[3,7,11,15],rogue:[3,9,13,17],sorcerer:[1,6,14,18],warlock:[1,6,10,14],wizard:[2,6,10,14]};
 const catalog={};
 const add=(classId,source,rows)=>{for(const row of rows.split(';')){const [id,page]=row.split('|');catalog[id]={id,classId,source,pdfPage:Number(page)||null,minLevel:tiers[classId][0],tiers:tiers[classId]};}};
 add('artificer','tasha','alchemist|16;armorer|17;artillerist|19;battle-smith|20');
 add('barbarian','phb-2014','berserker|;totem-warrior|');
 add('barbarian','xanathar','ancestral-guardian|;storm-herald|;zealot|');
 add('barbarian','tasha','beast|26;wild-magic-barbarian|27');
 add('bard','phb-2014','lore|;valor|');
 add('bard','xanathar','glamour|;swords|;whispers|');
 add('bard','tasha','creation|30;eloquence|31');
 add('cleric','phb-2014','knowledge|;life|;light-domain|;nature-domain|;tempest|;trickery|;war-domain|');
 add('cleric','xanathar','forge|;grave|');
 add('cleric','tasha','peace|38;twilight|39;order|41');
 add('druid','phb-2014','land|;moon|');
 add('druid','xanathar','dreams|;shepherd|');
 add('druid','tasha','spores|43;stars|45;wildfire|46');
 add('fighter','phb-2014','champion|;battle-master|;eldritch-knight|');
 add('fighter','xanathar','arcane-archer|;cavalier|;samurai|');
 add('fighter','tasha','rune-knight|55;psi-warrior|57');
 add('monk','phb-2014','open-hand|;shadow-monk|;four-elements|');
 add('monk','xanathar','drunken-master|;kensei|;sun-soul|');
 add('monk','tasha','mercy|70;astral-self|71');
 add('paladin','phb-2014','devotion|;ancients|;vengeance|');
 add('paladin','xanathar','conquest|;redemption|');
 add('paladin','tasha','glory|74;watchers|75');
 add('ranger','phb-2014','hunter|;beast-master|');
 add('ranger','xanathar','gloom-stalker|;horizon-walker|;monster-slayer|');
 add('ranger','tasha','fey-wanderer|50;swarmkeeper|51');
 add('rogue','phb-2014','thief|;assassin|;arcane-trickster|');
 add('rogue','xanathar','inquisitive|;mastermind|;scout|;swashbuckler|');
 add('rogue','tasha','phantom|77;soulknife|78');
 add('sorcerer','phb-2014','draconic|;wild-magic-sorcerer|');
 add('sorcerer','xanathar','divine-soul|;shadow-magic|;storm-sorcery|');
 add('sorcerer','tasha','clockwork-soul|62;aberrant-mind|63');
 add('warlock','phb-2014','archfey|;fiend|;great-old-one|');
 add('warlock','xanathar','celestial|;hexblade|');
 add('warlock','tasha','genie|34;fathomless|36');
 add('wizard','phb-2014','abjuration|;conjuration|;divination|;enchantment|;evocation|;illusion|;necromancy|;transmutation|');
 add('wizard','xanathar','war-magic|');
 add('wizard','tasha','bladesinging|66;scribes|67');
 const armor={life:['heavy'],'nature-domain':['heavy'],tempest:['heavy'], 'war-domain':['heavy'],forge:['heavy'],twilight:['heavy'],order:['heavy'],hexblade:['medium','shield'],armorer:['heavy']};
 for(const [id,list]of Object.entries(armor))catalog[id].armor=list;
 for(const id of ['tempest','war-domain','twilight','hexblade'])catalog[id].martial=true;
 catalog.draconic.hpPerLevel=1;catalog.draconic.naturalArmor={base:13,dex:true};
 const domainSpells={life:[['bless','cure-wounds'],['lesser-restoration','spiritual-weapon'],['beacon-of-hope','revivify'],['death-ward','guardian-of-faith'],['mass-cure-wounds','raise-dead']],light:[['burning-hands','faerie-fire'],['flaming-sphere','scorching-ray'],['daylight','fireball'],['guardian-of-faith','wall-of-fire'],['flame-strike','scrying']],tempest:[['fog-cloud','thunderwave'],['gust-of-wind','shatter'],['call-lightning','sleet-storm'],['control-water','ice-storm'],['destructive-wave','insect-plague']],trickery:[['charm-person','disguise-self'],['mirror-image','pass-without-trace'],['blink','dispel-magic'],['dimension-door','polymorph'],['dominate-person','modify-memory']],knowledge:[['command','identify'],['augury','suggestion'],['nondetection','speak-with-dead'],['arcane-eye','confusion'],['legend-lore','scrying']]};
 for(const [id,spells]of Object.entries(domainSpells)){const key=id==='light'?'light-domain':id;catalog[key].bonusSpells=spells.flatMap((ids,i)=>ids.map(spell=>({id:spell,level:1+i*2,spellLevel:i+1})));}

 const preparedLists={
 'war-domain':[['divine-favor','shield-of-faith'],['magic-weapon','spiritual-weapon'],['crusaders-mantle','spirit-guardians'],['freedom-of-movement','stoneskin'],['flame-strike','hold-monster']],
 'nature-domain':[['animal-friendship','speak-with-animals'],['barkskin','spike-growth'],['plant-growth','wind-wall'],['dominate-beast','grasping-vine'],['insect-plague','tree-stride']],
 forge:[['identify','searing-smite'],['heat-metal','magic-weapon'],['elemental-weapon','protection-from-energy'],['fabricate','wall-of-fire'],['animate-objects','creation']],
 grave:[['bane','false-life'],['gentle-repose','ray-of-enfeeblement'],['revivify','vampiric-touch'],['blight','death-ward'],['antilife-shell','raise-dead']],
 order:[['command','heroism'],['hold-person','zone-of-truth'],['mass-healing-word','slow'],['compulsion','locate-creature'],['commune','dominate-person']],
 peace:[['heroism','sanctuary'],['aid','warding-bond'],['beacon-of-hope','sending'],['aura-of-purity','resilient-sphere'],['greater-restoration','telepathic-bond']],
 twilight:[['faerie-fire','sleep'],['moonbeam','see-invisibility'],['aura-of-vitality','tiny-hut'],['aura-of-life','greater-invisibility'],['circle-of-power','mislead']],
 'clockwork-soul':[['alarm','protection-from-evil-and-good'],['aid','lesser-restoration'],['dispel-magic','protection-from-energy'],['freedom-of-movement','summon-construct'],['greater-restoration','wall-of-force']],
 'aberrant-mind':[['arms-of-hadar','dissonant-whispers'],['calm-emotions','detect-thoughts'],['hunger-of-hadar','sending'],['black-tentacles','summon-aberration'],['telekinesis','telepathic-bond']],
 alchemist:[['healing-word','ray-of-sickness'],['flaming-sphere','acid-arrow'],['gaseous-form','mass-healing-word'],['blight','death-ward'],['cloudkill','raise-dead']],
 armorer:[['magic-missile','thunderwave'],['mirror-image','shatter'],['hypnotic-pattern','lightning-bolt'],['fire-shield','greater-invisibility'],['passwall','wall-of-force']],
 artillerist:[['shield','thunderwave'],['scorching-ray','shatter'],['fireball','wind-wall'],['ice-storm','wall-of-fire'],['cone-of-cold','wall-of-force']],
 'battle-smith':[['heroism','shield'],['branding-smite','warding-bond'],['aura-of-vitality','conjure-barrage'],['aura-of-purity','fire-shield'],['banishing-smite','mass-cure-wounds']],
 'gloom-stalker':[['disguise-self'],['rope-trick'],['fear'],['greater-invisibility'],['seeming']],
 'horizon-walker':[['protection-from-evil-and-good'],['misty-step'],['haste'],['banishment'],['teleportation-circle']],
 'monster-slayer':[['protection-from-evil-and-good'],['zone-of-truth'],['magic-circle'],['banishment'],['hold-monster']],
 'fey-wanderer':[['charm-person'],['misty-step'],['dispel-magic'],['dimension-door'],['mislead']],
 swarmkeeper:[['faerie-fire'],['web'],['gaseous-form'],['arcane-eye'],['insect-plague']]
 };
 for(const [id,rows]of Object.entries(preparedLists)){const half=['artificer','ranger'].includes(catalog[id].classId);const at=half?[3,5,9,13,17]:[1,3,5,7,9];catalog[id].bonusSpells=rows.flatMap((ids,i)=>ids.map(spell=>({id:spell,level:at[i],spellLevel:i+1})));}
 const expandedLists={fiend:[['burning-hands','command'],['blindness-deafness','scorching-ray'],['fireball','stinking-cloud'],['fire-shield','wall-of-fire'],['flame-strike','hallow']],archfey:[['faerie-fire','sleep'],['calm-emotions','phantasmal-force'],['blink','plant-growth'],['dominate-beast','greater-invisibility'],['dominate-person','seeming']],'great-old-one':[['dissonant-whispers','hideous-laughter'],['detect-thoughts','phantasmal-force'],['clairvoyance','sending'],['dominate-beast','black-tentacles'],['dominate-person','telekinesis']],celestial:[['cure-wounds','guiding-bolt'],['flaming-sphere','lesser-restoration'],['daylight','revivify'],['guardian-of-faith','wall-of-fire'],['flame-strike','greater-restoration']],hexblade:[['shield','wrathful-smite'],['blur','branding-smite'],['blink','elemental-weapon'],['phantasmal-killer','staggering-smite'],['banishing-smite','cone-of-cold']],fathomless:[['create-or-destroy-water','thunderwave'],['gust-of-wind','silence'],['lightning-bolt','sleet-storm'],['control-water','summon-elemental'],['arcane-hand','cone-of-cold']]};
 for(const [id,rows]of Object.entries(expandedLists))catalog[id].expandedSpells=rows.flatMap((ids,i)=>ids.map(spell=>({id:spell,level:1+2*i,spellLevel:i+1})));
 for(const item of Object.values(catalog))Object.freeze(item);Object.freeze(catalog);
 function options(classId,level=20){return Object.values(catalog).filter(s=>s.classId===classId&&s.minLevel<=level);}
 return Object.freeze({catalog,tiers,options});
});
