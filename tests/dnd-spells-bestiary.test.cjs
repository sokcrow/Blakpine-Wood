const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/',B=require(d+'fh-dnd-combat.js'),S=require(d+'fh-dnd-sheet.js'),M=require(d+'fh-dnd-spell-actions.js'),C=require(d+'fh-dnd-capacities.js'),K=require(d+'fh-dnd-bestiary.js'),D=require(d+'fh-dnd-content-2014.js'),T=require(d+'fh-dnd-bestiary-strings.js');
function player(){return S.createCharacter({name:'Prueba',classId:'wizard',level:5,abilities:{str:10,dex:10,con:14,int:16,wis:10,cha:10},hp:20,armorClass:12,hitDice:{sides:6,total:5,available:5},attacks:[{id:'staff',name:'Bastón',ability:'str',proficient:true,damageDie:6,damageCount:1,damageType:'bludgeoning',rangeFt:5}],spellcasting:{slots:{1:4,2:3,3:2},recovery:'long-rest',spells:['fire-bolt','cure-wounds','fireball','hold-person','magic-missile','healing-word'].map(id=>({id,ability:'int',dc:14,attackBonus:6}))}});}
function state(){const s=B.initialState(player());s.actors.goblin=K.instantiate('goblin');s.actors.goblin.hp=s.actors.goblin.maxHp=100;return s;}
function req(s,id,extra={}){return {id:'one',revision:s.revision,actorId:'player',spellId:id,targets:['goblin'],slotLevel:D.spells[id].level,components:{verbal:true,somatic:true,material:true},targetConfirmed:true,...extra};}
test('486 conjuros, 334 criaturas: metadatos, traducciones, búsquedas y ejemplares válidos independientes',()=>{a.equal(Object.keys(D.spells).length,486);a.equal(Object.keys(D.monsters).length,334);for(const m of Object.values(D.monsters)){const first=K.instantiate(m.id),second=K.instantiate(m.id);a.ok(B.validCombatant(first),m.id);a.ok(T.names[m.id]);first.hp=0;a.equal(second.hp,m.hp);}a.ok(K.search({query:'dragon negro',maxCr:10},T.names).every(m=>m.id.includes('black-dragon')));a.ok(K.search({type:'undead'},T.names).every(m=>m.type==='undead'));a.throws(()=>K.instantiate('__proto__'));});
test('ataque mágico: empate con CA falla, crítico escala dados, no gasta espacios en trucos',()=>{let s=state();s.actors.goblin.armorClass=15;let n=M.cast(s,req(s,'fire-bolt'),{random:()=>.4});a.equal(n.lastSpell.events[0].hit,false);a.equal(n.actors.goblin.hp,100);n=M.cast(s,req(s,'fire-bolt'),{random:()=>.999});a.equal(n.lastSpell.events[0].critical,true);a.equal(n.actors.goblin.hp,60);a.deepEqual(n.player.features.capacityUses,undefined);a.equal(s.actors.goblin.hp,100);});
test('salvación, resistencia, HP temporal y área: mismo daño base por objetivo; consume una vez',()=>{let s=state();s.actors.two=K.instantiate('goblin');s.actors.two.hp=s.actors.two.maxHp=100;s.actors.goblin.temporaryHp=5;s.actors.goblin.resistances=['fire'];const n=M.cast(s,req(s,'fireball',{targets:['goblin','two']}),{random:()=>0});a.equal(n.actors.goblin.hp,100);a.equal(n.actors.goblin.temporaryHp,1);a.equal(n.actors.two.hp,92);a.equal(C.balances(n.player).find(b=>b.key==='class:slot:3').remaining,1);a.throws(()=>M.cast(n,req(s,'fireball')),/STALE/);});
test('curación y sobrelanzamiento; no excede máximo ni cambia la entrada',()=>{const s=state();s.player.hp=1;const n=M.cast(s,req(s,'cure-wounds',{targets:['player'],slotLevel:2}),{random:()=>.999});a.equal(n.player.hp,20);a.equal(s.player.hp,1);a.equal(C.balances(n.player).find(b=>b.key==='class:slot:2').remaining,2);});
test('componentes, conjuro desconocido, recurso agotado y objetivo no confirmado: transacción rechazada sin gasto',()=>{const s=state(),before=JSON.stringify(s);for(const patch of [{components:{}},{spellId:'wish'},{slotLevel:9},{targets:['unknown']},{targetConfirmed:false}])a.throws(()=>M.cast(s,req(s,'fireball',patch)));a.equal(JSON.stringify(s),before);});
test('control automático y modo manual explícito; concentración rota por daño y cancelación sin gasto',()=>{const s=state(),before=JSON.stringify(s);a.throws(()=>M.cast(s,req(s,'hold-person',{now:1,targetConfirmed:false})),/TARGET/);a.equal(JSON.stringify(s),before);a.throws(()=>M.cast(s,req(s,'hold-person',{now:1,manual:true,outcomes:[{targetId:'goblin',conditions:['paralyzed']}]})),/MANUAL/);let n=M.cast(s,req(s,'hold-person',{now:1}),{random:()=>0});a.equal(n.player.spellcasting.concentration.spellId,'hold-person');a.ok(n.actors.goblin.conditions.includes('paralyzed'));const manual=M.cast(s,req(s,'hold-person',{now:1,manual:true,outcomes:[{targetId:'goblin',conditions:['paralyzed']}]}),{dm:true});a.ok(manual.actors.goblin.conditions.includes('paralyzed'));n=M.cast(n,req(n,'fire-bolt',{id:'two',now:1.01,targets:['player']}),{random:()=>.999});a.equal(n.player.hp,0);a.equal(n.player.spellcasting.concentration,null);});
test('pacto: subir el nivel de espacio no restaura usos; conservar concentración al guardar y subir',()=>{const old=player();old.spellcasting.recovery='short-or-long-rest';old.spellcasting.slots={1:2};old.features.capacityUses={'class:slot:1':2};old.spellcasting.concentration={spellId:'hex'};const next=player();next.spellcasting.recovery='short-or-long-rest';next.spellcasting.slots={2:2};const carried=C.carry(old,next);a.equal(C.balances(carried).find(b=>b.key==='class:slot:2').remaining,0);a.equal(carried.spellcasting.concentration.spellId,'hex');a.equal(C.balances(C.recover(carried,'short-rest')).find(b=>b.key==='class:slot:2').remaining,2);});
test('defensas condicionadas y armaduras: magia/plata/adamantina respetan la excepción, daño de conjuros y reducción de 3',()=>{const t=K.instantiate('werewolf-hybrid');a.equal(B.mitigateDamage(t,10,'slashing'),0);a.equal(B.mitigateDamage(t,10,'slashing',{silvered:true}),10);a.equal(B.mitigateDamage(t,10,'slashing',{magical:true}),10);const p=player();p.features={creation:{input:{armorId:'plate'}},feats:[{id:'heavy-armor-master'}]};a.equal(B.mitigateDamage(p,10,'slashing'),10);a.equal(B.mitigateDamage(p,10,'slashing',{attack:true}),7);a.equal(B.mitigateDamage(p,10,'slashing',{attack:true,magical:true}),10);const r=K.instantiate('rakshasa');a.equal(B.mitigateDamage(r,10,'slashing'),0);});
test('criatura del encuentro: ataque real con empate fallido, crítico y protección frente a repetición',()=>{const s=state();s.player.armorClass=15;const r={id:'a',revision:s.revision,actorId:'goblin',actionId:'action-0',targetId:'player'};let n=K.strike(s,r,{confirmed:true,random:()=>.5});a.equal(n.lastEncounterAction.hit,false);a.equal(n.player.hp,20);n=K.strike(s,r,{confirmed:true,random:()=>.999});a.equal(n.lastEncounterAction.critical,true);a.equal(n.player.hp,6);a.throws(()=>K.strike(n,r,{confirmed:true}));a.equal(s.player.hp,20);});

test('Crítico bajo de Rayo de fuego: maximiza ambos dados base y tira dos dados extra',()=>{
 const s=state();let calls=0;
 const n=M.cast(s,req(s,'fire-bolt'),{random:()=>calls++===0?.999:0});
 a.equal(calls,3);
 a.equal(n.lastSpell.events[0].critical,true);
 a.equal(n.lastSpell.events[0].damage,22); // 20 + 1 + 1
 a.equal(n.actors.goblin.hp,78);
 a.equal(M.dice('1d8+MOD',3,()=>0,true),12);
 a.equal(M.dice('1d8+MOD',3,()=>0,false),4);
});
test('Crítico mixto del ankheg: rango base máximo por tipo, resistencia después y hacia abajo',()=>{
 const s=state();
 s.actors.ankheg=K.instantiate('ankheg');
 s.actors.goblin.resistances=['acid'];
 const bite=s.actors.ankheg.actions.find(a=>a.originalName==='Bite');
 const request={id:'crit',revision:s.revision,actorId:'ankheg',targetId:'goblin',actionId:bite.id};
 let calls=0;
 const n=K.strike(s,request,{confirmed:true,random:()=>calls++===0?.999:0});
 const event=n.lastEncounterAction;
 a.equal(event.critical,true);
 a.equal(calls,4);
 a.deepEqual(event.damageBreakdown.map(p=>[p.type,p.rolled,p.applied]),[['slashing',17,17],['acid',7,3]]);
 a.equal(event.damage,20);
 a.equal(n.actors.goblin.hp,80);
});
