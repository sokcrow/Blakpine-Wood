'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const dir='../juego/rules/dnd/',R=require(dir+'fh-dnd-rules.js'),A=require(dir+'fh-dnd-races.js'),K=require(dir+'fh-dnd-starting-equipment.js'),M=require(dir+'fh-dnd-creator-model.js'),P=require(dir+'fh-dnd-progression.js'),S=require(dir+'fh-dnd-sheet.js'),Sub=require(dir+'fh-dnd-subclasses.js'),D=require(dir+'fh-dnd-content-2014.js'),T=require(dir+'fh-dnd-rules-strings.js');
function input(klass,l,subclassId=null){const b={...M.initial({ancestryRules:'2014',backgroundRules:'2014',startingEquipment:true}),name:'Progresión',classId:klass,speciesId:'human',backgroundId:'sailor',raceChoices:{abilities:[],languages:['elvish'],skills:[],tools:[]},progression:P.initial()};b.progression.level=l;b.progression.subclassId=subclassId||Sub.options(klass,l)[0]?.id||'';b.progression.choices.tools=P.toolSlots(klass).map((ids,i)=>ids.find(id=>id!=='tinkers'&&ids.indexOf(id)>=i));b.progression.choices.style='defense';b.skills=R.classes[klass].skills.filter(id=>!['athletics','perception'].includes(id)).slice(0,R.classes[klass].skillCount);b.expertise=klass==='rogue'?b.skills.slice(0,2):[];
 const race=A.resolve(b);const scores={...b.abilities};for(const [id,n]of Object.entries(race.bonuses))scores[id]+=n;
 for(const n of P.asiLevels(klass,l)){const ids=R.abilities.filter(id=>scores[id]<20);b.progression.advancements[n]={kind:'asi',abilities:[]};for(let i=0;i<2;i++){const id=R.abilities.find(id=>scores[id]<20);b.progression.advancements[n].abilities.push(id);scores[id]++;}}
 const count=klass==='rogue'&&l>=6?2:klass==='bard'?l>=10?4:l>=3?2:0:0;b.progression.choices.expertise=[...new Set(['athletics','perception',...b.skills])].filter(id=>!b.expertise.includes(id)).slice(0,count);
 const magic=P.magic(klass,l,scores,P.subclass(b));if(magic){const list=P.spells(klass,magic.maxLevel,P.subclass(b)),c=b.progression.choices;c.cantrips=list.filter(s=>!s.level).slice(0,magic.cantrips).map(s=>s.id);c.spells=list.filter(s=>s.level).slice(0,magic.known).map(s=>s.id);
 if(magic.third){if(klass==='rogue')c.cantrips=['mage-hand',...c.cantrips.filter(id=>id!=='mage-hand')].slice(0,magic.cantrips);const schools=klass==='fighter'?['abjuration','evocation']:['enchantment','illusion'];c.spells=list.filter(s=>s.level>0&&schools.includes(s.school)).slice(0,magic.known).map(s=>s.id);}
 if(klass==='sorcerer')c.metamagic=require(dir+'fh-dnd-feats.js').metamagic.slice(0,l<3?0:2+(l>=10?1:0)+(l>=17?1:0));
 if(klass==='warlock'){c.pact=l>=3?'blade':'';c.invocations=P.invocations(l,c).slice(0,P.row(klass,l).specific.invocations_known||0);for(const n of [6,7,8,9])if(l>=2*n-1)c.arcanum[n]=P.spells('warlock',n).find(s=>s.level===n).id;}
 if(klass==='bard'){const tiers=[...(P.subclass(b)?.id==='lore'&&l>=6?[6,6]:[]),...[10,14,18].filter(n=>l>=n).flatMap(n=>[n,n])];c.secrets=[];for(const n of tiers){const max=P.magic(klass,n,scores,P.subclass(b)).maxLevel;c.secrets.push(Object.values(D.spells).find(s=>s.level<=max&&!c.secrets.includes(s.id)).id);}c.spells=c.spells.slice(0,magic.known-2*[10,14,18].filter(n=>l>=n).length);}

 if(magic.book){c.spellbook=P.spells(klass,1).filter(s=>s.level===1).slice(0,6).map(s=>s.id);for(let at=2;at<=l;at++){const max=P.magic(klass,at,scores,P.subclass(b)).maxLevel;c.spellbook.push(...P.spells(klass,max).filter(s=>s.level>0&&!c.spellbook.includes(s.id)).slice(0,2).map(s=>s.id));}c.prepared=c.spellbook.slice(0,magic.prepared);}else c.prepared=list.filter(s=>s.level).slice(0,magic.prepared).map(s=>s.id);}
 const context={race,training:M.equipment(b).armor};b.equipmentChoices=K.defaults(klass,'sailor',context);const bg=M.background(b,{validate:true,race}),kit=K.resolve(b,bg,context);b.armorId=K.ownedArmor(kit.inventory)[0]||'none';b.weaponId=K.ownedWeapons(kit.inventory)[0]||(klass==='monk'?'unarmed':'quarterstaff');b.shield=K.hasShield(kit.inventory)&&!M.weapons[b.weaponId]?.twoHanded;b.defenseMode='armor';return b;}
test('13 clases por 20 niveles crean fichas válidas con progresión y selección de magia',()=>{assert.equal(Object.keys(R.classes).length,13);let count=0;for(const klass of Object.keys(R.classes))for(let l=1;l<=20;l++){let p;try{p=M.create(input(klass,l),T).character;}catch(e){throw Error(klass+' '+l+': '+e.message);}assert.ok(S.valid(p));assert.equal(p.level,l);assert.equal(p.hitDice.total,l);assert.equal(P.row(klass,l).level,l);count++;}assert.equal(count,260);});
test('artífice: herramientas, kit propio, armadura y magia con INT desde nivel 1',()=>{const p=M.create(input('artificer',1),T).character;assert.ok(p.tools.includes('thieves'));assert.ok(p.tools.includes('tinkers'));assert.equal(p.spellcasting.ability,'int');assert.equal(p.spellcasting.slots[1],2);assert.equal(p.spellcasting.spells.filter(s=>!s.spellLevel).length,2);assert.ok(p.inventory.items.some(i=>i.id==='thieves-kit'));assert.equal(p.hitDice.sides,8);});
test('monje usa 1d4 de artes marciales 2014, sube a 1d10 y gana todas las salvaciones en 14',()=>{let b=input('monk',1);b.armorId='none';b.weaponId='unarmed';let p=M.create(b,T).character;assert.equal(p.attacks.find(a=>a.id==='unarmed').damageDie,4);b=input('monk',20);b.armorId='none';b.weaponId='unarmed';p=M.create(b,T).character;assert.equal(p.attacks.find(a=>a.id==='unarmed').damageDie,10);assert.equal(p.saveProficiencies.length,6);assert.equal(p.speedFt,60);});
test('mejoras: guerrero recibe 7, pícaro 6, otras clases 5; no se supera 20',()=>{assert.deepEqual(P.asiLevels('fighter',20),[4,6,8,12,14,16,19]);assert.equal(P.asiLevels('rogue',20).length,6);assert.equal(P.asiLevels('wizard',20).length,5);const b=input('fighter',4);b.progression.advancements[4]={kind:'asi',abilities:['str','str']};b.abilities.str=19;b.method='custom';b.customNote='Acordado';assert.throws(()=>M.create(b,T),/DND_PROGRESSION_ASI/);});
test('subclase respeta clase y nivel de entrada, incluida la armadura de dominio',()=>{const b=input('cleric',1);b.progression.subclassId='life';assert.ok(M.equipment(b).armor.includes('heavy'));b.progression.subclassId='champion';assert.throws(()=>M.create(b,T),/DND_SUBCLASS_REQUIRED/);const f=input('fighter',1);f.progression.subclassId='champion';assert.throws(()=>M.create(f,T),/DND_SUBCLASS_REQUIRED/);});
test('subir de nivel conserva gasto de inventario, PG perdidos y DG gastados',()=>{const first=input('fighter',1),p=M.create(first,T).character;p.hp-=3;p.inventory.coins.gp=2;p.inventory.items=p.inventory.items.filter(i=>i.id!=='torch');p.hitDice.available=0;const next=input('fighter',2);next.progression.choices.style='defense';const out=P.advance(p,next,T);assert.equal(out.hp,out.maxHp-3);assert.equal(out.inventory.coins.gp,2);assert.ok(!out.inventory.items.some(i=>i.id==='torch'));assert.equal(out.hitDice.available,1);assert.equal(p.level,1);});
test('magia: no hay duplicados, conjuros fuera de lista ni más nivel que el permitido',()=>{let b=input('wizard',1);b.progression.choices.cantrips=['fire-bolt','fire-bolt','mage-hand'];assert.throws(()=>M.create(b,T),/DND_CLASS_SPELLS/);b=input('wizard',1);b.progression.choices.spellbook[0]='wish';assert.throws(()=>M.create(b,T),/DND_CLASS_SPELLS/);b=input('warlock',5);const p=M.create(b,T).character;assert.deepEqual(p.spellcasting.slots,{'3':2});assert.equal(p.spellcasting.recovery,'short-or-long-rest');});
test('101 especializaciones crean fichas de nivel 20; tercio de lanzador valida sus escuelas',()=>{for(const sub of Object.values(Sub.catalog)){const b=input(sub.classId,20,sub.id);let p;try{p=M.create(b,T).character;}catch(e){throw Error(sub.id+': '+e.message);}assert.ok(S.valid(p));assert.equal(p.features.class.subclassId,sub.id);}const b=input('fighter',3,'eldritch-knight');b.progression.choices.spells=['charm-person','sleep','hideous-laughter'];assert.throws(()=>M.create(b,T),/DND_CLASS_SPELLS/);});
test('opcionales Tasha: no se apilan sustituciones; habilidades, pericia, idiomas, velocidad y usos',()=>{const b=input('ranger',10);b.progression.choices.optionalFeatures=['deft-explorer','favored-foe','primal-awareness','natures-veil'];b.progression.choices.optionalExpertise=b.skills[0];b.progression.choices.optionalLanguages=['abyssal','celestial'];const p=M.create(b,T).character;assert.ok(p.expertise.includes(b.skills[0]));assert.equal(p.speedFt,35);assert.deepEqual(p.features.class.movement,{climb:35,swim:35});assert.ok(!p.features.class.features.some(id=>id.startsWith('favored-enemy')));const C=require(dir+'fh-dnd-capacities.js');assert.equal(C.balances(p).find(r=>r.id==='favored-foe').max,4);assert.equal(C.balances(p).filter(r=>r.id.startsWith('primal-awareness-')).length,3);b.progression.choices.optionalFeatures=['steady-aim'];assert.throws(()=>M.create(b,T),/DND_CLASS_SPELLS/);});
module.exports={input};

test('subir no reescribe origen, kit, mejoras anteriores, libro ni estilo sin versatilidad',()=>{const b=input('fighter',4),p=M.create(b,T).character;let next=JSON.parse(JSON.stringify(b));next.progression.level=5;next.progression.choices.style='dueling';assert.throws(()=>P.advance(p,next,T),/DND_CLASS_CHOICES/);next=JSON.parse(JSON.stringify(b));next.progression.level=5;next.raceChoices.languages=['goblin'];assert.throws(()=>P.advance(p,next,T),/DND_PROGRESSION_INVALID/);next=JSON.parse(JSON.stringify(b));next.progression.level=5;next.progression.advancements[4].abilities=['cha','cha'];assert.throws(()=>P.advance(p,next,T),/DND_PROGRESSION_ASI/);});
test('dotes de mejora: Maestro en armaduras intermedias, Resistente y dote mágica del caballero arcano',()=>{let b=input('fighter',4);b.progression.advancements[4]={kind:'feat',feat:{id:'medium-armor-master',choices:{}}};b.abilities={str:13,dex:15,con:14,int:12,wis:10,cha:8};b.equipmentMode=undefined;b.armorId='half-plate';b.shield=false;b.defenseMode='armor';b.weaponId='longsword';const p=M.create(b,T).character;assert.equal(p.armorClass,19);b=input('fighter',4,'eldritch-knight');b.progression.advancements[4]={kind:'feat',feat:{id:'war-caster',choices:{}}};assert.ok(M.create(b,T).character.features.feats.some(f=>f.id==='war-caster'));});
test('la progresión recalcula el ataque y la CD de un conjuro de trasfondo',()=>{
 const b=input('fighter',5),p=M.create(b,T).character,base=structuredClone(p.features.progression.base);
 base.features.background.spells=[{id:'sacred-flame',ability:'wis',dc:10,attackBonus:2}];
 const grant=P.apply(base,b,T).features.background.spells[0];
 assert.equal(grant.attackBonus,R.modifier(p.abilities.wis)+3);assert.equal(grant.dc,8+grant.attackBonus);
});

test('armaduras de dote en mejoras: equipo final válido sin conceder la competencia al origen',()=>{
 const b=input('wizard',4);b.progression.advancements[4]={kind:'feat',feat:{id:'lightly-armored',choices:{ability:'dex'}}};
 b.equipmentMode=undefined;b.shield=false;b.armorId='leather';b.weaponId='dagger';
 assert.ok(M.equipment(b).armor.includes('light'));
 const p=M.create(b,T).character;
 assert.equal(p.armorClass,11+R.modifier(p.abilities.dex));
 assert.ok(p.features.race.armor.includes('light'));
 assert.ok(!p.features.progression.base.features.race.armor.includes('light'));
 const premature=structuredClone(b);premature.progression.level=3;
 assert.ok(!M.equipment(premature).armor.includes('light'));
 assert.throws(()=>M.create(premature,T),/DND_ARMOR_TRAINING|DND_PROGRESSION_ASI/);
});

test('armadura media y pesada de mejoras requieren su entrenamiento en niveles anteriores',()=>{
 const b=input('wizard',12);b.equipmentMode=undefined;b.shield=true;b.armorId='chain';b.weaponId='dagger';
 b.progression.advancements={
  4:{kind:'feat',feat:{id:'lightly-armored',choices:{ability:'dex'}}},
  8:{kind:'feat',feat:{id:'moderately-armored',choices:{ability:'dex'}}},
  12:{kind:'feat',feat:{id:'heavily-armored',choices:{ability:'str'}}}
 };
 let p;
 assert.deepEqual(P.equipmentGrants(b,A.options(b.speciesId,b.subraceId,b.raceChoices),7).armor,['light']);
 assert.doesNotThrow(()=>{p=M.create(b,T).character;});
 assert.equal(p.armorClass,R.armor.chain.base+2);
 assert.deepEqual(p.features.feats.map(f=>[f.id,f.gainedAt]),[['lightly-armored',4],['moderately-armored',8],['heavily-armored',12]]);
 const backwards=structuredClone(b);
 [backwards.progression.advancements[4],backwards.progression.advancements[12]]=[backwards.progression.advancements[12],backwards.progression.advancements[4]];
 backwards.armorId='none';backwards.shield=false;
 assert.ok(!M.equipment(backwards).armor.includes('heavy'));
 assert.throws(()=>M.create(backwards,T),/DND_FEAT_PREREQUISITE/);
});

test('Maestro de armas: disponibilidad y bono de competencia específicos al arma elegida, a partir de la mejora',()=>{
 const b=input('wizard',4);b.equipmentMode=undefined;b.shield=false;b.armorId='none';b.weaponId='longsword';
 b.progression.advancements[4]={kind:'feat',feat:{id:'weapon-master',choices:{ability:'dex',weapons:['longsword','longbow','shortbow','shortsword']}}};
 assert.ok(M.weaponAllowed('wizard','longsword',M.equipment(b).race));
 assert.ok(!M.weaponAllowed('wizard','greatsword',M.equipment(b).race));
 const p=M.create(b,T).character;
 assert.deepEqual(p.features.feats[0].weapons,['longsword','longbow','shortbow','shortsword']);
 assert.equal(p.attacks.find(a=>a.id==='longsword').proficient,true);
 assert.equal(p.features.progression.base.attacks.find(a=>a.id==='longsword').proficient,false);
 assert.equal(S.attack(p).attackBonus,R.modifier(p.abilities.str)+R.proficiency(4));
 const missingChoice=structuredClone(b);missingChoice.progression.advancements[4].feat.choices.weapons.pop();
 assert.ok(!M.weaponAllowed('wizard','longsword',M.equipment(missingChoice).race));
 assert.throws(()=>M.create(missingChoice,T),/DND_WEAPON_UNKNOWN|DND_FEAT_CHOICES/);
});

test('Maestro de armas aplica al ataque guardado al avanzar de nivel sin modificar el inventario',()=>{
 const b=input('sorcerer',3);b.equipmentChoices.weapon={option:'simple',picks:['spear']};
 const kit=K.resolve(b,M.background(b,{validate:true,race:A.resolve(b)}),{race:A.resolve(b),training:M.equipment(b).armor});
 assert.ok(K.ownedWeapons(kit.inventory).includes('spear'));
 b.weaponId='spear';const previous=M.create(b,T).character;
 assert.equal(previous.attacks.find(a=>a.id==='spear').proficient,false);
 const next=structuredClone(b);next.progression.level=4;
 next.progression.advancements[4]={kind:'feat',feat:{id:'weapon-master',choices:{ability:'dex',weapons:['spear','longsword','longbow','shortsword']}}};
 next.progression.choices=structuredClone(input('sorcerer',4).progression.choices);
 const q=P.advance(previous,next,T);
 assert.equal(q.attacks.find(a=>a.id==='spear').proficient,true);
 assert.equal(S.attack(q).attackBonus,S.attack(previous).attackBonus+R.proficiency(4));
 assert.deepEqual(q.inventory,previous.inventory);
});

test('Lingüista de nivel 4 concede +1 INT y tres idiomas nuevos; el cifrado usa esa INT final',()=>{
 const b=input('fighter',4);b.progression.advancements[4]={kind:'feat',feat:{id:'linguist',choices:{ability:'int',languages:['draconic','dwarvish','orc']}}};
 const p=M.create(b,T).character;
 assert.equal(p.abilities.int,A.resolve(b).bonuses.int+b.abilities.int+1);
 for(const lang of ['draconic','dwarvish','orc'])assert.ok(p.languages.includes(lang));
 assert.equal(require(dir+'fh-dnd-ciphers.js').compose(p,'Una clave del puerto',()=>.25).dc,p.abilities.int+R.proficiency(4));
});

test('equipo defensivo al subir: exige tenencia y permiso del flujo, sin alterar oro, kit ni PG perdidos',()=>{
 const b=input('wizard',3),p=M.create(b,T).character,next=input('wizard',4);
 next.progression.advancements[4]={kind:'feat',feat:{id:'lightly-armored',choices:{ability:'dex'}}};
 next.armorId='leather';next.backgroundChoices.toolReplacements=[];p.hp-=3;p.inventory.coins.gp=2;
 assert.throws(()=>P.advance(p,next,T),/DND_PROGRESSION_INVALID/);
 assert.throws(()=>P.advance(p,next,T,{allowDefenseChange:true}),/DND_KIT_NOT_OWNED/);
 p.inventory.items.push({id:'leather',quantity:1,sources:[]});
 assert.throws(()=>M.create(next,T),/DND_KIT_NOT_OWNED/);
 assert.doesNotThrow(()=>M.create(next,T,{ownedDefense:p.inventory}));
 const result=P.advance(p,next,T,{allowDefenseChange:true});
 assert.equal(result.armorClass,14);
 assert.equal(result.hp,result.maxHp-3);
 assert.deepEqual(result.inventory,p.inventory);
 assert.deepEqual(result.features.creation.input.equipmentChoices,p.features.creation.input.equipmentChoices);
 const noShield={...next,shield:true};
 assert.throws(()=>P.advance(p,noShield,T,{allowDefenseChange:true}),/DND_KIT_NOT_OWNED/);
 p.inventory.items.push({id:'shield',quantity:1,sources:[]});
 assert.throws(()=>P.advance(p,noShield,T,{allowDefenseChange:true}),/DND_ARMOR_TRAINING/);
});

test('Hábil y Prodigio aplican herramientas sin añadir objetos y rechazan repetir competencias existentes',()=>{
 const b=input('fighter',4);
 b.progression.advancements[4]={kind:'feat',feat:{id:'prodigy',choices:{skill:'medicine',expertise:'athletics',tool:'cooks',language:'draconic'}}};
 const p=M.create(b,T).character;
 assert.equal(S.bonus(p,'skill','medicine'),2);
 assert.equal(S.bonus(p,'skill','athletics'),R.modifier(p.abilities.str)+4);
 assert.ok(p.languages.includes('draconic'));
 assert.equal(p.inventory.items.some(i=>i.id==='cooks'),false);
 assert.equal(S.bonus(p,'tool','cooks',{ability:'int'}),3);
 assert.equal(S.bonus(p,'tool','cooks',{ability:'str'}),5);
 assert.equal(S.bonus(p,'tool','smiths',{ability:'int'}),1);
 const dice=[9];
 assert.equal(S.testD20(p,'tool','cooks',{ability:'int',dc:12,dice}).success,true);
 assert.equal(S.testD20(p,'tool','smiths',{ability:'int',dc:12,dice}).success,false);
 assert.throws(()=>S.bonus(p,'tool','cooks'),/DND_TEST_INVALID/);
 const other=input('fighter',4);
 other.progression.advancements[4]={kind:'feat',feat:{id:'skilled',choices:{proficiencies:['tool:smiths','skill:medicine','tool:carpenters']}}};
 const q=M.create(other,T).character;
 assert.deepEqual(q.features.feats[0].tools,['smiths','carpenters']);
 assert.deepEqual(q.features.feats[0].skills,['medicine']);
 const rogue=input('rogue',4);rogue.progression.advancements[4]={kind:'feat',feat:{id:'skilled',choices:{proficiencies:['tool:thieves','skill:medicine','tool:carpenters']}}};
 assert.throws(()=>M.create(rogue,T),/DND_FEAT_CHOICES/);
});

test('Piel dracónica: la fórmula 13 + DES no se suma a una armadura y conserva el escudo',()=>{
 const b=input('fighter',4);b.speciesId='dragonborn';b.raceChoices.languages=[];b.raceChoices.ancestry='red';
 b.progression.advancements[4]={kind:'feat',feat:{id:'dragon-hide',choices:{ability:'str'}}};
 b.armorId='none';b.shield=false;
 const p=M.create(b,T).character,neutral=13+R.modifier(p.abilities.dex);
 assert.equal(p.armorClass,neutral);
 assert.equal(p.attacks.find(a=>a.id==='dragon-claws').damageDie,4);
 b.shield=true;assert.equal(M.create(b,T).character.armorClass,neutral+2);
 b.armorId='chain';assert.equal(M.create(b,T).character.armorClass,19);
});

test('Iniciado en combate consulta competencia marcial real en su nivel, no mera posesión',()=>{
 const F=require(dir+'fh-dnd-feats.js'),add=(b,n,id,choices)=>b.progression.advancements[n]={kind:'feat',feat:{id,choices}};
 for(const [klass,sub,n] of [['warlock','hexblade',4],['cleric','war-domain',4],['druid','land',4],['artificer','battle-smith',4]]){
  const b=input(klass,n,sub);add(b,n,'fighting-initiate',{style:'archery'});
  assert.ok(F.eligible('fighting-initiate',P.previewFeatContext(b,A.resolve(b),n)));
  assert.ok(M.create(b,T).character.features.feats.some(f=>f.style==='archery'),sub);
 }
 const b=input('warlock',4,'fiend');
 add(b,4,'fighting-initiate',{style:'archery'});
 assert.throws(()=>M.create(b,T),/DND_FEAT_PREREQUISITE/);
 assert.equal(F.eligible('fighting-initiate',{classId:'wizard',race:{weapons:['handaxe']}}),false);
 for(const [weapons,qualifies] of [[['dagger','handaxe','spear','club'],false],[['dagger','handaxe','spear','longsword'],true]]){
  const c=input('wizard',8);add(c,4,'weapon-master',{ability:'str',weapons});add(c,8,'fighting-initiate',{style:'archery'});
  if(qualifies)assert.ok(M.create(c,T).character.features.feats.some(f=>f.id==='fighting-initiate'));
  else assert.throws(()=>M.create(c,T),/DND_FEAT_PREREQUISITE/);
 }
});

test('Una dote mágica anterior habilita los tres requisitos 2014, pero no se autojustifica ni retroactúa',()=>{
 const F=require(dir+'fh-dnd-feats.js'),add=(b,n,id,choices)=>b.progression.advancements[n]={kind:'feat',feat:{id,choices}};
 const innate={magicClass:'wizard',cantrips:['fire-bolt','mage-hand'],spell:'shield'};
 const gated=[['war-caster',{}],['spell-sniper',{magicClass:'wizard',cantrip:'fire-bolt'}],['elemental-adept',{element:'fire'}]];
 for(const [id,choices] of gated){
  const b=input('fighter',6,'champion');add(b,4,'magic-initiate',innate);add(b,6,id,choices);
  assert.ok(F.eligible(id,P.previewFeatContext(b,A.resolve(b),6)),id);
  assert.ok(M.create(b,T).character.features.feats.some(f=>f.id===id),id);
  const invalid=structuredClone(b);invalid.progression.advancements[4].feat.choices.spell='wish';
  assert.equal(F.eligible(id,P.previewFeatContext(invalid,A.resolve(invalid),6)),false);
  add(b,4,id,choices);add(b,6,'magic-initiate',innate);
  assert.throws(()=>M.create(b,T),/DND_FEAT_PREREQUISITE/);
 }
 const b=input('fighter',6,'champion');add(b,4,'magic-initiate',innate);
 const ctx=P.previewFeatContext(b,A.resolve(b),6);
 for(const id of ['eldritch-adept','metamagic-adept'])assert.equal(F.eligible(id,ctx),false);
 const c=input('fighter',6,'champion');add(c,4,'telepathic',{ability:'int'});add(c,6,'war-caster',{});
 assert.ok(M.create(c,T).character.features.feats.some(f=>f.id==='war-caster'));
 const d=input('fighter',6,'champion');add(d,4,'ritual-caster',{magicClass:'wizard',rituals:['detect-magic','find-familiar']});add(d,6,'war-caster',{});
 assert.ok(M.create(d,T).character.features.feats.some(f=>f.id==='war-caster'));
});

test('Iniciado en combate de nivel 1 sustituye su estilo sólo en mejoras nuevas y conserva el historial',()=>{
 const C=require(dir+'fh-dnd-capacities.js'),key='feat:fighting-initiate';
 const b=input('fighter',1);
 b.speciesId='custom-lineage';b.raceChoices={abilities:[],languages:['elvish'],skills:[],tools:[],size:'small',plusTwo:'str',variableTrait:'darkvision'};
 b.featSelections=[{id:'fighting-initiate',choices:{style:'superior-technique',maneuver:'trip-attack'}}];
 const initial=M.create(b,T).character,spent=C.spend(initial,key),style=p=>p.features.feats.find(f=>f.id==='fighting-initiate');
 const next=structuredClone(b);next.progression.level=4;next.progression.subclassId='champion';next.progression.advancements[4]={kind:'asi',abilities:['dex','dex']};
 next.progression.choices.initialFightingStyles={4:{style:'dueling'}};
 const out=P.advance(spent,next,T);
 assert.equal(style(out).style,'dueling');assert.equal(style(out).resource,undefined);assert.equal(style(out).maneuver,undefined);
 assert.ok(!C.balances(out).some(x=>x.key===key));assert.ok(out.features.class.styles.includes('dueling'));
 assert.ok(!out.features.class.styles.includes('superior-technique'));
 assert.equal(style(M.create(out.features.creation.input,T).character).style,'dueling');
 assert.equal(style(initial).style,'superior-technique');assert.equal(out.features.creation.input.featSelections[0].choices.style,'superior-technique');
 const bad=structuredClone(next);bad.progression.choices.initialFightingStyles={3:{style:'dueling'}};
 assert.throws(()=>P.advance(spent,bad,T),/DND_FEAT_CHOICES/);
 bad.progression.choices.initialFightingStyles={4:{style:'defense'}};
 assert.throws(()=>P.advance(spent,bad,T),/DND_CLASS_CHOICES/);
 bad.progression.choices.initialFightingStyles={4:{style:'superior-technique',maneuver:'parry'}};
 assert.throws(()=>P.advance(spent,bad,T),/DND_FEAT_CHOICES/);
 const later=structuredClone(next);later.progression.level=5;
 later.progression.choices.initialFightingStyles[4]={style:'archery'};
 assert.throws(()=>P.advance(out,later,T),/DND_FEAT_CHOICES/);
 later.progression.choices.initialFightingStyles[4]={style:'dueling'};
 assert.equal(style(P.advance(out,later,T)).style,'dueling');
 later.progression.level=6;later.progression.advancements[6]={kind:'asi',abilities:['con','con']};
 later.progression.choices.initialFightingStyles[6]={style:'superior-technique',maneuver:'parry'};
 const back=P.advance(out,later,T);
 assert.equal(style(back).style,'superior-technique');assert.equal(style(back).maneuver,'parry');
 assert.equal(C.balances(back).find(x=>x.key===key).remaining,1);
 const none=input('fighter',4,'champion');none.progression.choices.initialFightingStyles={4:{style:'dueling'}};
 assert.throws(()=>M.create(none,T),/DND_FEAT_CHOICES/);
});

test('creación consecutiva de humano variante: dote inicial, tiradas definitivas y mejora al nivel cuatro',()=>{
 const b=input('fighter',1);b.subraceId='variant-human';b.raceChoices.abilities=['str','con'];b.raceChoices.skills=['stealth'];b.featSelections=[{id:'tough',choices:{}}];b.progression.hpMethod='rolled';let p=M.create(b,T).character;
 const inventory=structuredClone(p.inventory);assert.ok(p.features.feats.some(f=>f.id==='tough'));assert.equal(p.level,1);
 for(const [level,roll]of [[2,6],[3,8],[4,4],[5,7]]){const n=structuredClone(p.features.creation.input);n.progression.level=level;n.progression.hpRolls.push(roll);if(level===3)n.progression.subclassId='champion';if(level===4)n.progression.advancements[4]={kind:'asi',abilities:['con','con']};const prev=p;p=P.advance(p,n,T);assert.equal(p.level,level);assert.ok(S.valid(p));assert.deepEqual(p.inventory,inventory);assert.deepEqual(p.features.progression.config.hpRolls,n.progression.hpRolls);assert.ok(p.features.feats.some(f=>f.id==='tough'));assert.equal(prev.level,level-1);}
 assert.equal(p.maxHp,R.playerHitDice({classId:'fighter',level:5,constitution:p.abilities.con,method:'rolled',rolls:[6,8,4,7],extraPerLevel:2}).hp);
 const source=require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../juego/assets/fh-dnd-guided-creator.js'),'utf8'),root={};new Function('globalThis',source)(root);const next=root.FHDndGuidedCreator.nextCreationLevel;assert.deepEqual([1,2,3,4,5].map(level=>next({level},5)),[2,3,4,5,null]);
});


test('PG: dos resultados elegibles y tercero obligatorio para cada dado de clase',()=>{
 for(const sides of [6,8,10,12]){
  let a=R.rollHpAttempt(sides,undefined,()=>0);
  a=R.rollHpAttempt(sides,a,()=>0.999);
  assert.equal(R.hpAttemptValue(a,sides),1);
  a=R.chooseHpAttempt(sides,a,1);assert.equal(R.hpAttemptValue(a,sides),sides);
  a=R.rollHpAttempt(sides,a,()=>0.25);assert.equal(a.selected,2);
  assert.throws(()=>R.chooseHpAttempt(sides,a,0),/DND_HP_ROLLS_INVALID/);
  assert.throws(()=>R.rollHpAttempt(sides,a),/DND_HP_ROLLS_INVALID/);
 }
 const opts={classId:'barbarian',level:2,constitution:18,method:'rolled',rolls:[8],attempts:{0:{rolls:[1,8],selected:1}}};
 assert.deepEqual(R.playerHitDice(opts).gains,[16,12]);
 assert.throws(()=>R.playerHitDice({...opts,attempts:{0:{rolls:[1,8,3],selected:1}}}),/DND_HP_ROLLS_INVALID/);
 assert.throws(()=>R.playerHitDice({...opts,rolls:[1]}),/DND_HP_ROLLS_INVALID/);
 assert.equal(R.armorClass({mode:'barbarian',dexterity:16,constitution:18}).value,17);
 assert.equal(R.armorClass({mode:'barbarian',dexterity:16,constitution:18,shield:true}).value,19);
});
test('PG: ascensos bloquean historial anterior y conservan tiradas heredadas',()=>{
 const b=input('barbarian',1);b.progression.hpMethod='rolled';b.progression.hpAttempts={};
 const first=M.create(b,T).character;
 const n=structuredClone(first.features.creation.input);n.progression.level=2;n.progression.hpRolls=[8];n.progression.hpAttempts={0:{rolls:[1,8],selected:1}};
 const second=P.advance(first,n,T);assert.equal(second.features.progression.config.hpRolls[0],8);
 const next=structuredClone(second.features.creation.input);next.progression.level=3;next.progression.subclassId=Sub.options('barbarian',3)[0].id;next.progression.hpRolls.push(7);next.progression.hpAttempts[1]={rolls:[7],selected:0};
 const altered=structuredClone(next);altered.progression.hpAttempts[0].rolls[0]=2;assert.throws(()=>P.advance(second,altered,T),/DND_LEVEL_ROLLS/);
 const missing=structuredClone(next);delete missing.progression.hpAttempts[1];assert.throws(()=>P.advance(second,missing,T),/DND_LEVEL_ROLLS/);
 assert.equal(P.advance(second,next,T).level,3);
});


test('CA efectiva: conjuros y rasgos pasivos de subclase',()=>{
 const base={armorClass:12,hp:20,level:10,abilities:{dex:14,int:18},features:{creation:{input:{armorId:'none',shield:false}},class:{subclassId:'war-magic'}},spellcasting:{concentration:{spellId:'haste'}}};
 assert.equal(S.effectiveArmorClass(base),14);
 const p=structuredClone(base);p.warlockEffects={'mage-armor':{},'shield-of-faith':{},haste:{},shield:{}};assert.equal(S.effectiveArmorClass(p),26);
 delete p.spellcasting.concentration;assert.equal(S.effectiveArmorClass(p),24);
 const bark={...base,spellcasting:null,warlockEffects:{barkskin:{},'shield-of-faith':{}}};assert.equal(S.effectiveArmorClass(bark),16);
 const forge={...base,armorClass:18,features:{class:{subclassId:'forge'},creation:{input:{armorId:'plate'}}}};assert.equal(S.effectiveArmorClass(forge),19);
});


test('Canto de Espadas: CA y velocidad dependen de equipo válido y estado activo',()=>{
 const b=input('wizard',2,'bladesinging');b.armorId='none';b.shield=false;b.defenseMode='armor';
 const p=M.create(b,T).character,base=S.effectiveArmorClass(p);
 p.bladesong={expires:1};assert.equal(S.effectiveArmorClass(p),base+Math.max(1,R.modifier(p.abilities.int)));
 assert.equal(require(dir+'fh-dnd-combat.js').movementSpeed(p),p.speedFt+10);
 p.features.creation.input.shield=true;assert.equal(S.effectiveArmorClass(p),base);
});


test('CA: Tortle retraído y Floritura defensiva no alteran la CA base',()=>{
 const a={armorClass:17,hp:10,level:3,abilities:{dex:12},features:{race:{traits:['tortle-shell']}}};
 assert.equal(S.effectiveArmorClass({...a,shellDefense:true}),21);
 assert.equal(S.effectiveArmorClass(a),17);
 const b={...a,features:{class:{subclassId:'swords'}},defensiveFlourish:{face:6}};
 assert.equal(S.effectiveArmorClass(b),23);
 assert.equal(require(dir+'fh-dnd-combat.js').movementSpeed({...a,shellDefense:true,speedFt:30}),0);
});


test('Parada ágil: requiere un arma Kensei cuerpo a cuerpo empuñada',()=>{
 const a={armorClass:15,hp:20,level:3,activeAttackId:'unarmed',hands:['shortsword',null],inventory:{items:[{id:'shortsword',quantity:1}]},attacks:[{id:'shortsword',rangeFt:5},{id:'unarmed',natural:true}],features:{class:{subclassId:'kensei',choices:{kenseiWeapons:['shortsword','longbow']}}},agileParry:true};
 assert.equal(S.effectiveArmorClass(a),17);a.hands=[null,null];assert.equal(S.effectiveArmorClass(a),15);
 assert.equal(P.kenseiCount(17),5);assert.ok(P.kenseiOptions(1).includes('longbow'));assert.ok(!P.kenseiOptions(0).includes('greatsword'));
});


test('Encantamientos de CA: propiedad, equipo y bonificación de Defensa Mejorada',()=>{
 const a={classId:'artificer',level:10,armorClass:16,hp:20,inventory:{items:[{id:'scale-mail',quantity:1},{id:'shield',quantity:1}]},features:{class:{choices:{defenseInfusions:['enhanced-defense','repulsion-shield']}},creation:{input:{armorId:'scale-mail',shield:true}}}};
 const b=S.enchantAtRest(a,{'enhanced-defense':'scale-mail','repulsion-shield':'shield'},600);assert.equal(S.effectiveArmorClass(b),19);b.features.creation.input.shield=false;assert.equal(S.effectiveArmorClass(b),18);
 assert.throws(()=>S.enchantAtRest(a,{'enhanced-defense':'shield','repulsion-shield':'shield'},600),/DND_ENCHANTMENT/);
 const f={...a,classId:'cleric',level:1,features:{...a.features,class:{subclassId:'forge'}}};assert.equal(S.effectiveArmorClass(S.enchantAtRest(f,{forge:'scale-mail'},600)),17);
});


test('Escudo Repulsor: cuatro cargas y recuperación de 1d4 al amanecer',()=>{
 const a={classId:'artificer',level:6,armorClass:16,hp:20,inventory:{items:[{id:'shield',quantity:1}]},features:{class:{choices:{defenseInfusions:['repulsion-shield']}},creation:{input:{armorId:'none',shield:true}}}};
 const b=S.enchantAtRest(a,{'repulsion-shield':'shield'},600);
 assert.equal(S.spendRepulsionShield(b),3);assert.equal(S.spendRepulsionShield(b),2);assert.equal(S.rechargeRepulsionShield(b,1000,()=>4),false);
 assert.equal(S.rechargeRepulsionShield(b,1800,()=>1),true);assert.equal(S.activeEnchantment(b,'repulsion-shield').charges,3);
 b.features.creation.input.shield=false;assert.throws(()=>S.spendRepulsionShield(b),/DND_ENCHANTMENT/);
});
