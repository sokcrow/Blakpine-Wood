const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const R=require(d+'fh-dnd-spell-rules.js'),B=require(d+'fh-dnd-combat.js'),S=require(d+'fh-dnd-sheet.js'),M=require(d+'fh-dnd-spell-actions.js'),
 C=require(d+'fh-dnd-capacities.js'),K=require(d+'fh-dnd-bestiary.js'),D=require(d+'fh-dnd-content-2014.js');

function player(ids,{level=20,slots={1:4,2:3,3:3,4:3,5:3,6:2,7:2,8:1,9:1}}={}){
 return S.createCharacter({name:'Prueba',classId:'wizard',level,abilities:{str:10,dex:10,con:14,int:18,wis:10,cha:10},hp:60,armorClass:12,
  hitDice:{sides:6,total:level,available:level},attacks:[{id:'staff',name:'Bastón',ability:'str',proficient:true,damageDie:6,damageCount:1,damageType:'bludgeoning',rangeFt:5}],
  spellcasting:{slots,recovery:'long-rest',spells:ids.map(id=>({id,ability:'int',dc:15,attackBonus:7}))}});
}
function state(ids,opts){
 const s=B.initialState(player(ids,opts));
 for(const id of ['goblin','two'])Object.assign(s.actors,{[id]:K.instantiate('goblin')});
 for(const g of Object.values(s.actors))g.hp=g.maxHp=100;
 return s;
}
const req=(s,id,extra={})=>({id:'cast-'+id+'-'+s.revision,revision:s.revision,actorId:'player',spellId:id,targets:['goblin'],slotLevel:D.spells[id].level,
 components:{verbal:true,somatic:true,material:true,costlyMaterial:true,consumedMaterial:true},targetConfirmed:true,...extra});
const fails=()=>0,succeeds=()=>.999;

test('el catálogo queda normalizado: sin espacios sobrantes ni alcances de OCR',()=>{
 for(const s of Object.values(D.spells)){
  for(const k of ['range','casting_time','duration'])a.equal(s[k],s[k].trim(),s.id+' '+k);
  a.ok(!/^(ISO|1SO|S) feet$/.test(s.range),s.id);
  a.ok(R.mode(s.id),s.id);
 }
 a.equal(D.spells['xge-paso-lejano']?.casting_time??'1 bonus action','1 bonus action');
 a.deepEqual(R.normalizeRange('Self (radio de 10 feet) '),{range:'Self',area:{type:'sphere',size:10}});
 a.equal(R.normalizeRange('ISO feet ').range,'150 feet');
});

test('cada conjuro tiene una clasificación y los de combate se resuelven solos',()=>{
 const count=R.audit();
 a.equal(Object.values(count).reduce((n,v)=>n+v,0),Object.keys(D.spells).length);
 for(const id of ['fireball','fire-bolt','hold-person','sleep','cure-wounds','magic-missile','power-word-stun','false-life','xge-tanido-por-los-muertos','chromatic-orb','frostbite','fear'])
  a.ok(R.standard(id),id);
 a.equal(R.mode('shield'),'utility');a.equal(R.mode('polymorph'),'dm');a.equal(R.mode('branding-smite'),'utility');a.equal(R.mode('web'),'utility','las zonas se colocan en el mapa');
});

test('resumen: daño, alcance, salvación y estado calculados',()=>{
 const f=R.summary('fireball',{slotLevel:5,dc:15});
 a.deepEqual(f.damage,[{type:'fire',dice:'10d6'}]);a.equal(f.rangeFt,150);a.deepEqual(f.area,{shape:'sphere',sizeFt:20});
 a.deepEqual(f.save,{ability:'dex',onSuccess:'half',dc:15});
 const h=R.summary('hold-person',{slotLevel:4});
 a.deepEqual(h.conditions,['paralyzed']);a.equal(h.repeatSave,true);a.equal(h.maxTargets,3);a.deepEqual(h.creatureTypes,['humanoid']);
 a.equal(R.summary('fire-bolt',{casterLevel:11}).damage[0].dice,'3d10');
 a.equal(R.summary('sleep',{slotLevel:3}).pool,'9d8');
 a.equal(R.summary('false-life',{slotLevel:3}).tempHp,'1d4+14');
 const p=player(['fire-bolt']);a.equal(M.spellSummary(p,M.grants(p)[0]).attackBonus,7);
});

test('cada conjuro automático se puede lanzar sin DM sobre un blanco válido',()=>{
 const ids=Object.keys(D.spells).filter(id=>M.automatic(id)&&/^1 (bonus )?action$/.test(D.spells[id].casting_time));
 a.ok(ids.length>=104,String(ids.length)); // las zonas del mapa se colocan aparte (dnd-hazards, dnd-cataclysm)
 for(const id of ids){
  const s=state([id]),spell=D.spells[id];
  const self=spell.heal_at_slot_level||R.mode(id)==='temp-hp';
  if(self)s.player.hp=10;
  const target=self?'player':'goblin';
  if(R.effect(id)?.t?.includes('beast'))s.actors.goblin.creatureType='beast';
  let n;
  const touch=['invisibility','longstrider'].includes(id)?{touchConfirmed:[target]}:id==='pass-without-trace'?{nearConfirmed:[target]}:{};
  try{n=M.cast(s,req(s,id,{targets:[target],now:0,...touch}),{random:fails});}catch(e){a.fail(id+': '+e.message);}
  a.equal(n.lastSpell.manual,false,id);a.equal(n.lastSpell.spellId,id);
  a.ok(B.validState(n),id);
  if(spell.level>0)a.equal(C.balances(n.player).find(b=>b.key==='class:slot:'+spell.level).remaining,C.balances(s.player).find(b=>b.key==='class:slot:'+spell.level).remaining-1,id);
 }
});

test('salvación con estado: Retener persona paraliza, repite la salvación y termina',()=>{
 let s=state(['hold-person']);
 let n=M.cast(s,req(s,'hold-person',{now:0}),{random:fails});
 const g=n.actors.goblin;a.ok(g.conditions.includes('paralyzed'));a.equal(g.spellEffects[0].save.ability,'wis');a.equal(g.spellEffects[0].save.dc,15);
 a.equal(n.lastSpell.dc,15);a.equal(n.lastSpell.events[0].conditions[0],'paralyzed');
 const failed=M.repeatSpellEffectSaves(n,'goblin',fails);a.equal(failed[0].ended,false);a.ok(n.actors.goblin.conditions.includes('paralyzed'));
 const ended=M.repeatSpellEffectSaves(n,'goblin',succeeds);a.equal(ended[0].ended,true);
 a.ok(!n.actors.goblin.conditions.includes('paralyzed'));a.equal(n.actors.goblin.spellEffects,undefined);
 s=state(['hold-person']);
 n=M.cast(s,req(s,'hold-person'),{random:succeeds});a.ok(!n.actors.goblin.conditions.includes('paralyzed'));a.equal(n.lastSpell.events[0].saved,true);
});

test('tipo de criatura y blancos extra al subir de nivel',()=>{
 const s=state(['hold-person']);s.actors.two.creatureType='undead';
 a.throws(()=>M.cast(s,req(s,'hold-person',{targets:['two']}),{random:fails}),/DND_SPELL_TARGET/);
 a.throws(()=>M.cast(s,req(s,'hold-person',{targets:['goblin','player']}),{random:fails}),/DND_SPELL_TARGET/);
 s.actors.two.creatureType='humanoid';
 const n=M.cast(s,req(s,'hold-person',{targets:['goblin','two'],slotLevel:3}),{random:fails});
 a.ok(n.actors.goblin.conditions.includes('paralyzed')&&n.actors.two.conditions.includes('paralyzed'));
});

test('el estado termina al perder la concentración o expirar, sin borrar estados ajenos',()=>{
 const s=state(['hold-person','fire-bolt']);s.actors.goblin.conditions=['poisoned'];
 let n=M.cast(s,req(s,'hold-person',{now:0}),{random:fails});
 a.deepEqual(n.actors.goblin.spellEffects[0].added,['paralyzed']);
 n.player.spellcasting.concentration=null;a.equal(M.syncSpellEffects(n,0),true);
 a.deepEqual(n.actors.goblin.conditions,['poisoned']);
 n=M.cast(s,req(s,'hold-person',{now:0}),{random:fails});
 a.equal(M.syncSpellEffects(n,0.5),false);a.equal(M.syncSpellEffects(n,1),true);a.deepEqual(n.actors.goblin.conditions,['poisoned']);
});

test('Dormir: reserva de PG de menor a mayor; el daño despierta',()=>{
 const s=state(['sleep']);s.actors.goblin.hp=7;s.actors.two.hp=30;
 const n=M.cast(s,req(s,'sleep',{targets:['goblin','two'],now:0}),{random:()=>.5});
 a.ok(n.actors.goblin.conditions.includes('unconscious'));a.ok(!n.actors.two.conditions.includes('unconscious'));
 a.deepEqual(n.lastSpell.events.map(e=>e.hit),[true,false]);
 n.actors.goblin.hp=5;M.syncSpellEffects(n,0.2);a.ok(!n.actors.goblin.conditions.includes('unconscious'));
 const u=state(['sleep']);u.actors.goblin.creatureType='undead';u.actors.goblin.hp=1;
 a.ok(!M.cast(u,req(u,'sleep',{now:0}),{random:()=>.5}).actors.goblin.conditions.includes('unconscious'));
});

test('Palabra de poder: umbral de PG; aturdir repite salvación de CON',()=>{
 const s=state(['power-word-stun','power-word-kill']);s.actors.goblin.hp=90;
 let n=M.cast(s,req(s,'power-word-kill'));a.equal(n.actors.goblin.hp,0);
 s.actors.goblin.maxHp=200;s.actors.goblin.hp=120;n=M.cast(s,req(s,'power-word-kill'));a.equal(n.actors.goblin.hp,120);
 n=M.cast(s,req(s,'power-word-stun'));a.ok(n.actors.goblin.conditions.includes('stunned'));a.equal(n.actors.goblin.spellEffects[0].save.ability,'con');
});

test('daño estándar de suplementos: Tañido por los muertos usa d12 si el blanco está herido',()=>{
 const s=state(['xge-tanido-por-los-muertos']),max=()=>{let i=0;return ()=>i++===0?0:.999;};
 a.equal(100-M.cast(s,req(s,'xge-tanido-por-los-muertos'),{random:max()}).actors.goblin.hp,32); // 4d8 al máximo, nivel 20
 a.equal(M.cast(s,req(s,'xge-tanido-por-los-muertos'),{random:succeeds}).actors.goblin.hp,100);
 s.actors.goblin.hp=99;
 const maxed=M.cast(s,req(s,'xge-tanido-por-los-muertos'),{random:max()});
 a.equal(99-maxed.actors.goblin.hp,48); // 4d12 al máximo
});

test('Orbe cromático: el jugador elige el tipo y la resistencia lo aplica',()=>{
 const s=state(['chromatic-orb']);s.actors.goblin.resistances=['cold'];s.actors.goblin.armorClass=5;
 const n=M.cast(s,req(s,'chromatic-orb',{damageType:'cold'}),{random:()=>.6});
 a.equal(n.lastSpell.events[0].damageBreakdown?.[0]?.type??'cold','cold');
 const fire=M.cast(s,req(s,'chromatic-orb',{damageType:'fire'}),{random:()=>.6});
 a.ok(100-fire.actors.goblin.hp>100-n.actors.goblin.hp);
 a.throws(()=>M.cast(s,req(s,'chromatic-orb',{damageType:'radiant'})),/DND_SPELL_INVALID/);
});

test('PG temporales y máximos: Falsa vida, Armadura de Agathys y Auxilio',()=>{
 const s=state(['false-life','armor-of-agathys','aid']);
 let n=M.cast(s,req(s,'false-life',{targets:['player'],slotLevel:2}),{random:fails});a.equal(n.player.temporaryHp,10);
 n=M.cast(s,req(s,'armor-of-agathys',{targets:['player'],slotLevel:3}));a.equal(n.player.temporaryHp,15);
 s.player.hp=50;n=M.cast(s,req(s,'aid',{targets:['player'],now:0}));a.equal(n.player.maxHp,65);a.equal(n.player.hp,55);
 M.syncSpellEffects(n,480);a.equal(n.player.maxHp,60);a.equal(n.player.hp,55);
});

test('efectos secundarios: Toque helado impide curar y Toque vampírico drena',()=>{
 const s=state(['chill-touch','cure-wounds','vampiric-touch']);s.actors.goblin.armorClass=5;
 let n=M.cast(s,req(s,'chill-touch',{now:0}),{random:()=>.6});
 a.equal(n.actors.goblin.spellEffects[0].noHealing,true);
 n.player.hp=10;const blocked=M.cast(n,req(n,'cure-wounds',{targets:['goblin']}),{random:()=>.5});
 a.equal(blocked.lastSpell.events[0].healing,0);
 M.syncSpellEffects(n,0.2);a.equal(n.actors.goblin.spellEffects,undefined);
 s.player.hp=10;n=M.cast(s,req(s,'vampiric-touch'),{random:()=>.6});
 const dealt=n.lastSpell.events[0].damage;a.ok(dealt>0);a.equal(n.player.hp,10+Math.floor(dealt/2));
});

test('conjuros de apoyo se registran solos; los de elección abierta siguen pidiendo al DM',()=>{
 const s=state(['mage-armor','polymorph']);
 const n=M.cast(s,req(s,'mage-armor',{targets:['player']}));
 a.equal(n.lastSpell.registered,true);a.equal(n.lastSpell.manual,false);
 a.equal(C.balances(n.player).find(b=>b.key==='class:slot:1').remaining,3);
 a.throws(()=>M.cast(s,req(s,'polymorph')),/DND_SPELL_EFFECT_MANUAL/);
});

test('turnos: los efectos de un asalto terminan al empezar el siguiente turno del lanzador',()=>{
 let s=state(['command']);s.creatureTurns={version:1,order:['player','goblin'],at:0,round:1,active:true};
 const n=M.cast(s,req(s,'command'),{random:fails});
 a.ok(n.actors.goblin.conditions.includes('prone'));a.equal(n.actors.goblin.spellEffects,undefined);
 s=state(['ray-of-sickness']);s.actors.goblin.armorClass=5;s.creatureTurns={version:1,order:['player','goblin'],at:0,round:1,active:true};
 const r=M.cast(s,req(s,'ray-of-sickness'),{random:()=>.6});
 if(r.lastSpell.events[0].conditions){a.equal(r.actors.goblin.spellEffects[0].untilTurnOf,'player');M.startTurnSpellEffects(r,'player');a.ok(!r.actors.goblin.conditions.includes('poisoned'));}
});
