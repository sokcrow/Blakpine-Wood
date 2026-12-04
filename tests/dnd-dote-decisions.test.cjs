'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const S=require(d+'fh-dnd-sheet'),B=require(d+'fh-dnd-combat'),K=require(d+'fh-dnd-bestiary'),M=require(d+'fh-dnd-spell-actions'),C=require(d+'fh-dnd-capacities');
const die=(...seq)=>{let i=0;return ()=>{a.ok(i<seq.length,'no sobran tiradas');return seq[i++];};};
function pc(id){
 const p=S.createPilot();p.hp=p.maxHp=60;
 p.features.feats=[{id,...(id==='second-chance'?{resource:{uses:1,recovery:'initiative-or-rest'}}:{})}];
 return p;
}
const ctx={scene:'impersonation',dc:12};
test('Actor: sólo usa ventaja en Engaño o Interpretación al suplantar',()=>{
 const p=pc('actor');
 for(const id of ['deception','performance']){
  const r=S.testD20(p,'skill',id,{...ctx,dice:[1,19]});a.equal(r.roll,19);
  a.throws(()=>S.testD20(p,'skill',id,{...ctx,dice:[19]}),/DND_PHYSICAL_DICE_INVALID/);
  a.equal(S.testD20(p,'skill',id,{...ctx,disadvantage:true,dice:[8]}).roll,8);
 }
 a.deepEqual(S.testD20(p,'skill','persuasion',{...ctx,dice:[10]}).dice,[10]);
 a.deepEqual(S.testD20(p,'skill','performance',{dc:12,dice:[1]}).dice,[1]);
 a.deepEqual(S.testD20(S.createPilot(),'skill','deception',{...ctx,dice:[15]}).dice,[15]);
});
test('Puntería élfica: tres dados en ataque con ventaja y DES/INT/SAB/CAR, nunca sin ventaja o con FUE',()=>{
 const p=pc('elven-accuracy'),target={conditions:['restrained']};
 for(const ability of ['dex','int','wis','cha'])a.equal(B.rollAttack(p,target,{ability,random:die(0,.3,.99)}).roll,20);
 a.equal(B.rollAttack(p,target,{ability:'str',random:die(0,.3)}).dice.length,2);
 a.equal(B.rollAttack(p,target,{ability:'dex',disadvantage:true,random:die(0)}).dice.length,1);
 a.equal(B.rollAttack(p,{}, {ability:'dex',random:die(0)}).dice.length,1);
 a.equal(B.savingThrow(p,'dex',12,{advantage:true,random:die(.2,.3)}).dice.length,2);
});
test('Puntería élfica se aplica a la tirada de ataque de un conjuro con ventaja',()=>{
 const p=pc('elven-accuracy');p.spellcasting={spells:[{id:'fire-bolt',ability:'int',dc:13,attackBonus:6}]};
 const s=K.add(B.initialState(p),'goblin','g');
 s.actors.g.conditions=['restrained'];s.actors.g.hp=s.actors.g.maxHp=60;
 const result=M.cast(s,{id:'fire',revision:s.revision,actorId:'player',targetConfirmed:true,spellId:'fire-bolt',targets:['g'],components:{verbal:true,somatic:true}},{random:die(0,.1,.99,0)});
 a.equal(result.lastSpell.events[0].roll,20);a.equal(result.lastSpell.events[0].damage,11);
});
const start=(s,actorId)=>K.turn(s,{id:'s'+s.revision,revision:s.revision,actorId,phase:'start'});
const end=(s,actorId)=>K.turn(s,{id:'e'+s.revision,revision:s.revision,actorId,phase:'end'});
const initial=()=>K.add(B.initialState(pc('second-chance')),'goblin','a');
const request=(s,{sees=true}={})=>({id:'h'+s.revision,revision:s.revision,actorId:'a',targetId:'player',actionId:'action-0',context:{targetSeesAttacker:sees}});
const remaining=s=>C.balances(s.player).find(b=>b.key==='feat:second-chance').remaining;
test('Segunda oportunidad se ofrece al impacto visible y gasta uso y reacción sólo si se acepta',()=>{
 const s=start(initial(),'a');
 let prompts=0;const chooseReaction=event=>{prompts++;a.equal(event.id,'second-chance');return true;};
 const hit=K.strike(s,request(s),{confirmed:true,random:die(.99,0),chooseReaction});
 a.equal(prompts,1);a.equal(hit.lastEncounterAction.hit,false);a.equal(hit.player.hp,60);
 a.deepEqual(hit.lastEncounterAction.reaction,{id:'second-chance',originalRoll:20});
 a.equal(remaining(hit),0);a.equal(remaining(s),1);a.equal(K.canReact(hit,'player'),false);
 const next=start(end(hit,'a'),'player');a.equal(K.canReact(next,'player'),true);
 a.equal(remaining(next),0,'el turno no devuelve el uso especial');
 const resumed=end(next,'player'),fresh=start(K.endEncounter(resumed,{id:'end',revision:resumed.revision}),'a');
 a.equal(remaining(fresh),1);
});
test('Segunda oportunidad no se ofrece tras fallo, sin línea de visión ni con reacción ya gastada',()=>{
 const s=start(initial(),'a'),fail=()=>a.fail('no se debe ofrecer');
 for(const [state,opts,random]of [[s,{},die(0)],[s,{sees:false},die(.99,0)],[K.spendReaction(s,{id:'spent',revision:s.revision,actorId:'player'}),{},die(.99,0)]]){
  const n=K.strike(state,request(state,opts),{confirmed:true,random,chooseReaction:fail});
  a.equal(remaining(n),1);a.equal(n.lastEncounterAction.reaction,undefined);
 }
 const n=K.strike(s,request(s),{confirmed:true,random:die(.99,0),chooseReaction:()=>false});
 a.equal(n.lastEncounterAction.hit,true);a.equal(K.canReact(n,'player'),true);a.equal(remaining(n),1);
});

function duelist({id='rapier',proficient=true,natural=false,level=5,secondChance=false}={}){
 const p=pc('defensive-duelist');p.level=level;
 p.attacks.push({id,name:'Arma de prueba',ability:'dex',finesse:true,damageCount:1,damageDie:6,damageType:'piercing',rangeFt:5,proficient,natural});
 p.activeAttackId=id;
 if(secondChance)p.features.feats.push(pc('second-chance').features.feats[0]);
 return p;
}
const duelReady=p=>start(K.add(B.initialState(p),'goblin','a'),'a');
function strikeDuel(s,{actionId='action-0',roll=.65,chooseReaction=()=>true,context={}}={}){
 return K.strike(s,{...request(s),actionId,context:{...request(s).context,...context}},
  {confirmed:true,random:die(roll,0,0),chooseReaction});
}
test('Duelista defensivo usa competencia para evitar un impacto cuerpo a cuerpo sin modificar la CA',()=>{
 const s=duelReady(duelist());let prompts=0;
 const n=strikeDuel(s,{chooseReaction:event=>{prompts++;a.equal(event.id,'defensive-duelist');a.equal(event.acBonus,3);return true;}});
 a.equal(prompts,1);a.equal(n.lastEncounterAction.hit,false);
 a.deepEqual(n.lastEncounterAction.reaction,{id:'defensive-duelist',acBonus:3});
 a.equal(n.player.armorClass,s.player.armorClass);a.equal(n.player.hp,60);
 a.equal(K.canReact(n,'player'),false);a.equal(K.canReact(start(end(n,'a'),'player'),'player'),true);
});
test('Duelista defensivo no ofrece reacción en fallos, ataques a distancia, sin arma apta o si ya se gastó',()=>{
 const s=duelReady(duelist()),fail=()=>a.fail('no se debe ofrecer');
 for(const [state,opts]of [[s,{actionId:'action-1',context:{melee:true}}],[s,{roll:0}],
  [duelReady(duelist({proficient:false})),{}],[duelReady(duelist({id:'quarterstaff'})),{}],
  [duelReady(duelist({id:'natural-test',natural:true})),{}],
  [K.spendReaction(s,{id:'spent-duel',revision:s.revision,actorId:'player'}),{}]]){
  a.equal(strikeDuel(state,{...opts,chooseReaction:fail}).lastEncounterAction.reaction,undefined);
 }
 const n=strikeDuel(s,{chooseReaction:()=>false});a.equal(n.lastEncounterAction.hit,true);a.equal(K.canReact(n,'player'),true);
 const crit=strikeDuel(s,{roll:.99});a.equal(crit.lastEncounterAction.hit,true);a.equal(crit.lastEncounterAction.critical,true);
});
test('Elegir entre Duelista defensivo y Segunda oportunidad no encadena reacciones',()=>{
 const s=duelReady(duelist({secondChance:true})),seen=[];
 const n=strikeDuel(s,{chooseReaction:e=>{seen.push(e.id);return e.id==='second-chance';}});
 a.deepEqual(seen,['defensive-duelist','second-chance']);a.equal(n.lastEncounterAction.reaction.id,'second-chance');a.equal(remaining(n),0);
 const d=strikeDuel(s);a.equal(d.lastEncounterAction.reaction.id,'defensive-duelist');a.equal(remaining(d),1);
});

function armorProfile(id,feat){
 const p=pc(feat);p.features.creation={input:{armorId:id}};
 return p;
}
test('Maestro de armaduras medias suprime sólo el Sigilo de la armadura media que lo causa',()=>{
 for(const id of ['scale-mail','half-plate']){
  const noise=armorProfile(id,'tough'),master=armorProfile(id,'medium-armor-master');
  a.equal(S.testD20(noise,'skill','stealth',{dc:12,dice:[7,18]}).roll,7);
  a.equal(S.testD20(master,'skill','stealth',{dc:12,dice:[18]}).roll,18);
  a.equal(S.testD20(master,'skill','stealth',{dc:12,dice:[7,18],disadvantage:true}).roll,7);
  a.equal(S.testD20(noise,'skill','stealth',{dc:12,dice:[18],advantage:true}).roll,18);
  a.equal(S.testD20(noise,'skill','deception',{dc:12,dice:[18]}).roll,18);
 }
 for(const id of ['padded','chain','plate'])a.equal(S.testFlags(armorProfile(id,'medium-armor-master'),'skill','stealth').disadvantage,true);
 for(const id of ['breastplate','chain-shirt','none'])a.equal(S.testFlags(armorProfile(id,'tough'),'skill','stealth').disadvantage,false);
});
test('Maestro de armaduras pesadas distingue un golpe real de caída y aplica reducción antes de resistencia',()=>{
 const p=armorProfile('chain','heavy-armor-master'),s=duelReady(p);
 const strike=opts=>K.strike(s,{...request(s),...opts},{confirmed:true,random:die(.7,.4)});
 a.equal(strike().lastEncounterAction.damage,2); // cimitarra: 1d6 (3) + 2, menos 3
 a.equal(strike({weaponProperties:{magical:true}}).lastEncounterAction.damage,5);
 const fall=K.adjust(s,'player',9,false,{type:'bludgeoning'});
 a.equal(fall.player.hp,p.hp-9);
 p.resistances=['bludgeoning'];const packet=[{type:'bludgeoning',amount:8}];
 a.equal(B.resolveDamage(p,packet,{attack:true}).damage,2);
 a.equal(B.resolveDamage(p,packet,{attack:true,magical:true}).damage,4);
 a.equal(B.resolveDamage(p,packet,{attack:true,spell:true}).damage,4);
 a.equal(B.resolveDamage(p,[{...packet[0],magical:true}],{attack:true}).damage,4);
 a.equal(B.resolveDamage({...p,features:{...p.features,creation:{input:{armorId:'half-plate'}}}},packet,{attack:true}).damage,4);
});

test('Duro corrige la curación del dado+CON sin cambiar el dado ni curar sobre el máximo',()=>{
 const p=pc('durable');p.hp=20;p.abilities.con=16;p.hitDice={sides:10,total:3,available:2};
 let n=B.spendHitDie(p,{random:die(0)});a.equal(n.roll,1);a.equal(n.minimum,6);a.equal(n.healed,6);
 a.equal(n.player.hitDice.available,1);a.equal(p.hitDice.available,2);
 a.equal(B.spendHitDie({...p,features:{}},{random:die(0)}).healed,4);
 a.equal(B.spendHitDie(p,{random:die(.99)}).healed,13);
 a.equal(B.spendHitDie({...p,abilities:{...p.abilities,con:8}},{random:die(0)}).healed,2);
 a.equal(B.spendHitDie({...p,hp:59},{random:die(0)}).healed,1);
 a.throws(()=>B.spendHitDie({...p,hitDice:{...p.hitDice,available:0}},{random:die()}),/DND_HIT_DIE_UNAVAILABLE/);
});
test('los dados gastados persisten al reabrir; un descanso largo devuelve la mitad hacia abajo',()=>{
 const p=pc('durable');p.level=5;p.hitDice={sides:10,total:5,available:1};p.hp=17;
 const s=B.initialState(p);
 const save=require(d+'fh-dnd-save-adapter');
 const roster={...p,hitDice:{...p.hitDice,available:5}};
 a.equal(save.migrate(s,roster).player.hitDice.available,1);
 a.equal(save.migrate(s,{...roster,level:6,hitDice:{sides:10,total:6,available:6}}).player.hitDice.available,2);
 const n=B.longRestVitals(p);a.equal(n.hitDice.available,3);a.equal(n.hp,p.maxHp);
 a.equal(B.longRestVitals({...p,hitDice:{sides:10,total:1,available:0}}).hitDice.available,1);
 a.throws(()=>B.longRestVitals({...p,hp:0}),/DND_REST_UNAVAILABLE/);
});

const dodgeFixture=(feat='dwarven-fortitude')=>{
 const p=pc(feat);p.hp=20;p.abilities.con=16;
 return start(end(start(K.add(B.initialState(p),'goblin','a'),'a'),'a'),'player');
};
const takeDodge=(s,options={})=>K.dodge(s,{actorId:'player',id:'dodge'+s.revision,revision:s.revision},options);
test('Fortaleza enana: confirmar cura y gasta un dado; rechazar gasta solo la acción',()=>{
 const s=dodgeFixture(),accepted=takeDodge(s,{chooseHitDie:()=>true,random:die(.2)});
 a.deepEqual(accepted.lastDodge,{actorId:'player',active:true,hitDie:{roll:3,mod:3,minimum:1,healed:6}});
 a.equal(accepted.player.hp,26);a.equal(accepted.player.hitDice.available,0);a.equal(K.ownActionAvailable(accepted,'player'),false);
 a.throws(()=>takeDodge(accepted,{random:die()}),/DND_DODGE_UNAVAILABLE/);
 const declined=takeDodge(s,{chooseHitDie:()=>false,random:die()});
 a.equal(declined.player.hitDice.available,1);a.equal(declined.player.hp,20);a.equal(declined.lastDodge.hitDie,null);
 a.equal(K.ownActionAvailable(declined,'player'),false);
 const ordinary=takeDodge(dodgeFixture('tough'),{chooseHitDie:()=>a.fail('no ofrecer')});
 a.equal(ordinary.player.dodging,true);a.equal(ordinary.player.hitDice.available,1);
});
test('Esquivar da DES con ventaja, ataques visibles en desventaja, y termina al próximo turno propio',()=>{
 const dodged=takeDodge(dodgeFixture());
 a.equal(S.testD20(dodged.player,'save','dex',{dc:12,dice:[1,15]}).roll,15);
 a.equal(B.savingThrow(dodged.player,'dex',12,{random:die(0,.7)}).roll,15);
 a.equal(S.testD20(dodged.player,'save','con',{dc:12,dice:[12]}).roll,12);
 const between=start(end(dodged,'player'),'a');
 const seen=K.strike(between,request(between),{confirmed:true,random:die(.65,0)});
 a.equal(seen.lastEncounterAction.hit,false);a.deepEqual(seen.lastEncounterAction.dice,[14,1]);
 const unseen=K.strike(between,request(between,{sees:false}),{confirmed:true,random:die(.65,0)});
 a.equal(unseen.lastEncounterAction.hit,true);a.deepEqual(unseen.lastEncounterAction.dice,[14]);
 a.equal(B.attackRollFlags(between.actors.a,{...between.player,conditions:['blinded']},{targetSeesAttacker:true}).disadvantage,false);
 const next=start(end(seen,'a'),'player');a.equal(next.player.dodging,undefined);
 a.equal(S.testFlags({...dodged.player,webRestraint:{sourceId:'a'}},'save','dex').advantage,false);
 a.equal(S.testFlags({...dodged.player,conditions:['incapacitated']},'save','dex').advantage,false);
});

function opportunities(ids=[],weapon='flail'){
 const p=pc(ids[0]||'tough');p.abilities.str=10;p.features.feats=ids.map(id=>({id}));
 if(weapon!=='flail')p.attacks.push({...p.attacks[0],id:weapon,rangeFt:10});
 p.activeAttackId=weapon;p.attacks.find(a=>a.id===weapon).damageDie=2;
 return start(K.practiceCreature(B.initialState(p),'opportunity-goblin',{floor:0,x:1.2192,z:0}),'opportunity-goblin');
}
function moveOpportunity(s,feet,{movement='walk',disengage=false,canSee=()=>true,canTraverse=()=>true,choose=()=>true,choosePiercer,random=die(.7,0)}={}){
 return K.movePracticeCreature(s,{actorId:'opportunity-goblin',to:{floor:0,x:feet*.3048,z:0},movement,disengage,revision:s.revision,id:'m'+s.revision},{origin:{floor:0,x:0,z:0},canTraverse,canSee,choose,choosePiercer,random});
}
test('salir andando ofrece reacción; empujón, teleportación, pérdida de vista y Destrabarse no',()=>{
 const s=opportunities(),reject=()=>a.fail('no debe ofrecer');
 const fired=moveOpportunity(s,9);a.deepEqual(fired.lastOpportunity.attack,{kind:'exit',roll:15,hit:true,damage:1,stopped:false,sentinel:false});
 a.equal(fired.lastOpportunity.hp,6);a.equal(K.canReact(fired,'player'),false);
 for(const opts of [{movement:'forced'},{movement:'teleport'},{canSee:()=>false},{disengage:true}])a.equal(moveOpportunity(s,9,{...opts,choose:reject,random:die()}).lastOpportunity.attack,null);
 a.throws(()=>moveOpportunity(s,9,{canTraverse:()=>false,choose:reject}),/DND_OPPORTUNITY_UNAVAILABLE/);
 const declined=moveOpportunity(s,9,{choose:()=>false,random:die()});a.equal(K.canReact(declined,'player'),true);
 const later=start(end(fired,'opportunity-goblin'),'player');a.equal(K.canReact(later,'player'),true);
});
test('Centinela conserva oportunidad tras Destrabarse y solo detiene al impactar',()=>{
 const s=opportunities(['sentinel']),n=moveOpportunity(s,9,{disengage:true});
 a.equal(n.lastOpportunity.position.x,5*.3048);a.equal(n.lastOpportunity.attack.sentinel,true);
 a.throws(()=>moveOpportunity(n,9),/DND_OPPORTUNITY_UNAVAILABLE/);
 const miss=moveOpportunity(s,9,{disengage:true,random:die(0)});a.equal(miss.lastOpportunity.position.x,9*.3048);
 a.equal(miss.lastOpportunity.attack.sentinel,false);a.equal(K.canReact(miss,'player'),false);
});
test('Maestro de armas de asta ofrece entrada con guja; arma incompatible, salida no cruzada y Destrabarse no ofrecen',()=>{
 const s=opportunities(['polearm-master'],'glaive'),no=()=>a.fail('no debe ofrecer');
 const nine=moveOpportunity(s,9,{choose:no}),fourteen=moveOpportunity(nine,14,{movement:'forced',choose:no});
 a.equal(moveOpportunity(fourteen,9).lastOpportunity.attack.kind,'entry');
 const d=opportunities(['polearm-master','sentinel'],'glaive'),m=moveOpportunity(moveOpportunity(d,9,{choose:no}),14,{movement:'forced',choose:no});
 a.equal(moveOpportunity(m,9,{disengage:true,choose:no}).lastOpportunity.attack,null);
 const f=opportunities(['polearm-master']);const outside=moveOpportunity(f,9,{movement:'forced',choose:no});
 a.equal(moveOpportunity(outside,4,{choose:no}).lastOpportunity.attack,null);
});

function polearmTurn(weapon='glaive'){
 const p=pc('polearm-master');p.hp=40;
 p.attacks.push({...p.attacks[0],id:weapon,damageDie:10,damageType:'slashing',rangeFt:weapon==='glaive'||weapon==='pike'?10:5});
 p.activeAttackId=weapon;
 return start(B.initialState(p),'player');
}
test('golpe de arma de asta: requiere Atacar con la misma arma en turno propio y consume otra ranura',()=>{
 const s=polearmTurn(),mode={attackMode:'polearm-butt',state:s};
 a.equal(B.canPolearmFollowup(s.player,s),false);
 a.throws(()=>B.attackProfile(s.player,mode),/DND_BONUS_ACTION_UNAVAILABLE/);
 s.creatureTurns.actionsUsed=['player'];s.creatureTurns.polearmPrimary='glaive';
 const profile=B.attackProfile(s.player,mode);
 a.deepEqual([profile.attackBonus,profile.damageCount,profile.damageDie,profile.damageType,profile.damageBonus],[5,1,4,'bludgeoning',3]);
 const target=K.instantiate('goblin'),intent={rulesetId:'dnd',action:'attack',actionId:'butt',attackMode:'polearm-butt',actor:{kind:'player',id:'p'},target:{kind:'creature',id:'a'},dice:{hit:20,damage:[4],criticalDamage:[1]}};
 target.hp=target.maxHp=20;a.equal(B.evaluate(intent,{actor:s.player,target},s).damage,8);
 a.equal(K.canReact(s,'player'),true);
 s.player.activeAttackId='flail';a.equal(B.canPolearmFollowup(s.player,s),false);
 s.player.activeAttackId='glaive';s.creatureTurns.bonusActionsUsed=['player'];
 a.throws(()=>B.evaluate(intent,{actor:s.player,target},s),/DND_BONUS_ACTION_UNAVAILABLE/);
 const n=start(end(s,'player'),'player');
 a.equal(B.bonusActionAvailable(n,'player'),true);a.equal(B.canPolearmFollowup(n.player,n),false);
 for(const id of ['glaive','halberd','quarterstaff','spear'])a.equal(B.polearmBonusWeapon(polearmTurn(id).player),id);
 a.equal(B.polearmBonusWeapon(polearmTurn('pike').player),null);
});
test('un conjuro de acción adicional y el extremo del arma comparten la misma ranura',()=>{
 const s=polearmTurn();s.creatureTurns.actionsUsed=['player'];s.creatureTurns.polearmPrimary='glaive';
 s.player.spellcasting={ability:'wis',slots:{1:2},spells:[{id:'healing-word',ability:'wis',dc:12}]};
 const req={id:'heal',revision:s.revision,actorId:'player',spellId:'healing-word',targets:['player'],targetConfirmed:true,components:{verbal:true}};
 const n=M.cast(s,req,{random:die(.5)});
 a.equal(B.canPolearmFollowup(n.player,n),false);a.equal(K.canReact(n,'player'),true);
 s.creatureTurns.bonusActionsUsed=['player'];
 a.throws(()=>M.cast(s,req,{random:die()}),/DND_BONUS_ACTION_UNAVAILABLE/);
});
test('Maestro de armas a dos manos: solo un impacto crítico o una derrota con arma cuerpo a cuerpo durante el turno propio',()=>{
 const s=polearmTurn();s.player.features.feats.push({id:'great-weapon-master'});
 const critical={hit:true,critical:true},defeat={hit:true,defeated:true},p=s.player;
 for(const result of [critical,defeat])a.equal(B.grantsGreatWeaponFollowup(p,s,result),true);
 for(const result of [{hit:true},{hit:false,critical:true}])a.equal(B.grantsGreatWeaponFollowup(p,s,result),false);
 for(const id of ['flail','javelin','unarmed']){
  p.activeAttackId=id;
  a.equal(B.grantsGreatWeaponFollowup(p,s,critical),id==='flail');
 }
 p.activeAttackId='glaive';s.creatureTurns.active=false;
 a.equal(B.grantsGreatWeaponFollowup(p,s,critical),false);
});
test('Maestro de armas a dos manos: golpe adicional normal o potente, bloqueado por acción adicional gastada, conjuros o fin de turno',()=>{
 const s=polearmTurn();s.player.features.feats.push({id:'great-weapon-master'});
 const p=s.player,w=p.attacks.find(w=>w.id==='glaive');w.heavy=true;
 const normal={attackMode:'great-weapon-bonus',state:s},power={attackMode:'great-weapon-bonus-power',state:s};
 a.throws(()=>B.attackProfile(p,normal),/DND_BONUS_ACTION_UNAVAILABLE/);
 s.creatureTurns.greatWeaponFollowup=true;
 a.equal(B.attackProfile(p,normal).damageDie,10);
 a.equal(B.attackProfile(p,power).damageBonus,B.attackProfile(p,normal).damageBonus+10);
 a.equal(B.attackProfile(p,power).attackBonus,B.attackProfile(p,normal).attackBonus-5);
 p.activeAttackId='flail';a.equal(B.attackProfile(p,normal).damageDie,8);
 a.throws(()=>B.attackProfile(p,power),/DND_ATTACK_MODE_UNAVAILABLE/);
 p.conditions=['incapacitated'];a.equal(B.canGreatWeaponFollowup(p,s),false);p.conditions=[];
 p.spellcasting={ability:'wis',slots:{1:2},spells:[{id:'healing-word',ability:'wis',dc:12}]};
 const n=M.cast(s,{id:'heal-over-bonus',revision:s.revision,actorId:'player',spellId:'healing-word',targets:['player'],targetConfirmed:true,components:{verbal:true}},{random:die(.5)});
 a.equal(B.canGreatWeaponFollowup(n.player,n),false);a.equal(K.canReact(n,'player'),true);
 const next=start(end(s,'player'),'player');
 a.equal(next.creatureTurns.greatWeaponFollowup,undefined);
 a.equal(B.canGreatWeaponFollowup(next.player,next),false);
});
test('Perforador ofrece repetir un dado en ataque de oportunidad que impacta, no al fallar',()=>{
 const s=opportunities(['piercer']);const w=s.player.attacks.find(a=>a.id===s.player.activeAttackId);
 w.damageType='piercing';w.damageDie=6;
 const accepted=moveOpportunity(s,9,{random:die(.7,.5,0),choosePiercer:({value})=>{a.equal(value,4);return true;}});
 a.equal(accepted.lastOpportunity.attack.damage,1);
 a.equal(accepted.lastOpportunity.attack.piercerRerolled,true);
 a.deepEqual(accepted.creatureTurns.piercerUsed,['player']);
 const rejected=moveOpportunity(s,9,{random:die(.7,.5),choosePiercer:()=>false});
 a.equal(rejected.lastOpportunity.attack.damage,4);a.equal(rejected.creatureTurns.piercerUsed,undefined);
 const no=()=>a.fail('no repetir');moveOpportunity(s,9,{random:die(0),choosePiercer:no});
 w.damageType='bludgeoning';moveOpportunity(s,9,{random:die(.7,.5),choosePiercer:no});
 w.damageType='piercing';s.creatureTurns.piercerUsed=['player'];moveOpportunity(s,9,{random:die(.7,.5),choosePiercer:no});
 delete s.creatureTurns.piercerUsed;s.actors['opportunity-goblin'].hp=s.actors['opportunity-goblin'].maxHp=20;
 const crit=moveOpportunity(s,9,{random:die(.99,.5,.25,0),choosePiercer:({rolled})=>{a.deepEqual(rolled,[4,2]);return true;}});
 a.equal(crit.lastOpportunity.attack.damage,11); // 6 fijo, 4 del crítico, dado de la dote repetido a 1.
});

test('Atacante salvaje valida los dados de arma, preserva el máximo crítico y no repite el dado extra de Perforador',()=>{
 const p=pc('savage-attacker');p.features.feats.push({id:'piercer'});
 const weapon=p.attacks.find(w=>w.id===p.activeAttackId);weapon.damageType='piercing';weapon.damageCount=2;weapon.damageDie=6;
 const s=start(B.initialState(p),'player'),target=K.instantiate('goblin');target.hp=target.maxHp=100;
 const action={rulesetId:'dnd',action:'attack',actionId:'savage',actor:{kind:'player',id:'hero'},target:{kind:'creature',id:'a'},
  dice:{hit:20,damage:[6,6],criticalDamage:[1,2],piercerCritical:5,savage:{rolled:[4,4],useNew:true}}};
 const run=()=>B.evaluate(action,{actor:s.player,target},s);
 a.deepEqual(run().damageRolls,[6,6,4,4,5]);
 action.dice.savage.useNew=false;a.deepEqual(run().damageRolls,[6,6,1,2,5]);a.equal(run().savageUsed,true);
 s.creatureTurns.savageUsed=['player'];a.throws(run,/DND_DICE_OUT_OF_RANGE/);
 const next=start(end(s,'player'),'player');a.equal(B.canRerollSavage(next.player,next,'player'),true);
 next.player.activeAttackId='javelin';a.equal(B.canRerollSavage(next.player,next,'player'),false);
 next.player.activeAttackId='unarmed';a.equal(B.canRerollSavage(next.player,next,'player'),false);
});
test('Atacante salvaje también se gasta en oportunidad, y mantiene la primera tirada si así se elige',()=>{
 const s=opportunities(['savage-attacker']),calls=[];
 const result=K.movePracticeCreature(s,{actorId:'opportunity-goblin',to:{floor:0,x:9*.3048,z:0},movement:'walk',revision:s.revision,id:'savage-oa'},{
  origin:{floor:0,x:0,z:0},choose:()=>true,canTraverse:()=>true,canSee:()=>true,random:die(.7,0,.99),
  chooseSavage:e=>{calls.push(e);return e.phase==='offer';}
 });
 a.deepEqual(calls.map(x=>x.phase),['offer','resolve']);
 a.deepEqual(calls[1].rolled,[2]);a.equal(result.lastOpportunity.attack.damage,1);
 a.deepEqual(result.creatureTurns.savageUsed,['player']);
});

test('Rebanador: velocidad opcional, desventaja por crítico independiente y duración hasta el turno propio',()=>{
 let s=opportunities(['slasher']);const id='opportunity-goblin',target=s.actors[id];
 const critical={hit:true,critical:true,damageType:'slashing'};
 B.applySlasher(s,target,{...critical,damageType:'bludgeoning'});
 a.equal(target.slasher,undefined);
 B.applySlasher(s,target,critical);
 a.equal(B.movementSpeed(target),30);a.equal(B.attackRollFlags(target,s.player).disadvantage,true);
 a.equal(B.slasherSlowAvailable(s.player,s,critical),true);
 B.applySlasher(s,target,{...critical,slasherSlow:true});
 a.equal(B.movementSpeed(target),20);a.equal(B.slasherSlowAvailable(s.player,s,critical),false);
 a.equal(B.rollAttack(target,s.player,{random:die(.9,0)}).roll,1);
 a.equal(B.rollAttack(target,s.player,{advantage:true,random:die(.9,0)}).roll,19);
 s=end(s,id);
 const fresh=start(s,'player');
 a.equal(fresh.actors[id].slasher,undefined);a.equal(B.movementSpeed(fresh.actors[id]),30);
 a.equal(B.slasherSlowAvailable(fresh.player,fresh,critical),true);
});
test('Rebanador en oportunidad limita el paso en progreso sin retroceder al goblin',()=>{
 const s=opportunities(['slasher']);const id='opportunity-goblin';
 s.player.attacks[0].damageType='slashing';s.creatureTurns.practiceMovedFt=18;
 const next=K.movePracticeCreature(s,{actorId:id,to:{floor:0,x:9*.3048,z:0},movement:'walk',revision:s.revision,id:'slow-oa'},{
  origin:{floor:0,x:0,z:0},choose:()=>true,chooseSlasher:()=>true,canTraverse:()=>true,canSee:()=>true,random:die(.7,0)
 });
 a.ok(Math.abs(next.lastOpportunity.position.x-6*.3048)<1e-8);
 a.equal(B.movementSpeed(next.actors[id]),20);a.equal(next.creatureTurns.practiceMovedFt,20);
 a.equal(K.canReact(next,'player'),false);
 a.equal(moveOpportunity(next,11,{movement:'forced'}).lastOpportunity.position.x,11*.3048);
});

test('Triturador ofrece espacios a 5 ft libres y del mismo piso, no un blanco más de una talla mayor',()=>{
 const s=opportunities(['crusher']),target=s.actors['opportunity-goblin'];
 const options={origin:{floor:0,x:0,z:0},isOccupied:to=>to.x>2,canTraverse:(_from,to,mode)=>mode==='forced'&&to.z>0};
 const hit={hit:true,damageType:'bludgeoning'},from=target.opportunityPractice.position;
 const list=()=>K.crusherDestinations(s,target,from,hit,options);
 a.deepEqual(list().map(v=>v.id),['5','6']);
 assertScale(list(),from);
 s.player.features.race={size:'tiny'};a.equal(list().length,2);
 target.bestiaryId='ogre';a.equal(list().length,0);
 target.bestiaryId='goblin';s.creatureTurns.crusherUsed=true;a.equal(list().length,0);
 function assertScale(entries,origin){for(const {to} of entries){a.equal(to.floor,origin.floor);a.ok(Math.abs(Math.hypot(to.x-origin.x,to.z-origin.z)-1.524)<1e-8);}}
});
test('Triturador: crítico da ventaja contra el blanco independientemente de moverlo, hasta el turno propio',()=>{
 let s=opportunities(['crusher']);const id='opportunity-goblin',target=s.actors[id];
 K.applyCrusherCritical(s,target,{hit:true,critical:true,damageType:'bludgeoning'});
 a.equal(B.rollAttack(s.player,target,{random:die(0,.9)}).roll,19);
 a.equal(B.attackRollFlags(target,s.player).advantage,false);
 a.equal(B.rollAttack(s.player,target,{random:die(0,.9),disadvantage:true}).roll,1);
 s=start(end(s,id),'player');
 a.equal(s.actors[id].crusherAdvantage,undefined);
});
test('Triturador en oportunidad desplaza desde el punto de reacción y no gasta movimiento voluntario adicional',()=>{
 const s=opportunities(['crusher']),id='opportunity-goblin';
 const make=chooseCrusher=>K.movePracticeCreature(s,{actorId:id,to:{floor:0,x:9*.3048,z:0},movement:'walk',revision:s.revision,id:'push-crusher'},{
  origin:{floor:0,x:0,z:0},choose:()=>true,chooseCrusher,canTraverse:()=>true,canSee:()=>true,random:die(.7,0)
 });
 const result=make(()=> '3');
 a.equal(result.lastOpportunity.attack.crusherMoved,true);
 a.ok(Math.abs(result.lastOpportunity.position.x-10*.3048)<1e-8);
 a.ok(Math.abs(result.creatureTurns.practiceMovedFt-1)<1e-8);
 a.equal(result.creatureTurns.crusherUsed,true);a.equal(K.canReact(result,'player'),false);
 const canceled=make(()=>null);a.equal(canceled.creatureTurns.crusherUsed,undefined);
 a.ok(Math.abs(canceled.lastOpportunity.position.x-9*.3048)<1e-8);
});
test('Precisión élfica: una elección real reemplaza (no conserva) el dado elegido, cancelar no gasta otro D20',()=>{
 const p=pc('elven-accuracy'),target={conditions:['restrained']};
 const chooseElven=dice=>{a.deepEqual(dice,[2,18]);return 1;};
 a.deepEqual(B.rollAttack(p,target,{ability:'dex',random:die(.05,.85,0),chooseElven}),{dice:[2,18,1],roll:2,elvenIndex:1});
 a.deepEqual(B.rollAttack(p,target,{ability:'dex',random:die(.05,.85),chooseElven:()=>null}),{dice:[2,18],roll:18,elvenIndex:null});
 for(const {ability,disadvantage}of [{ability:'str',disadvantage:false},{ability:'dex',disadvantage:true}]){
  B.rollAttack(p,target,{ability,disadvantage,random:die(.05,.85),chooseElven:()=>a.fail('ataque no elegible')});
 }
 p.attacks[0].ability='dex';
 const foe={...B.combatant({hp:60}),conditions:['restrained']},state=B.initialState(p);
 const base={rulesetId:'dnd',action:'attack',actionId:'elf',actor:{kind:'player',id:'hero'},target:{kind:'creature',id:'foe'}};
 const evaluate=dice=>B.evaluate({...base,dice}, {actor:p,target:foe},state);
 const dice={hit:2,hitRolls:[2,18,1],elvenIndex:1,damage:[1],criticalDamage:[]};
 a.equal(evaluate(dice).hit,false);
 a.throws(()=>evaluate({...dice,hit:18}),/DND_DICE_OUT_OF_RANGE/);
 a.equal(evaluate({...dice,hit:18,hitRolls:[2,18],elvenIndex:null}).hit,true);
});
test('Precisión élfica ofrece también la decisión en un ataque de conjuro con ventaja',()=>{
 const p=pc('elven-accuracy');p.spellcasting={spells:[{id:'fire-bolt',ability:'int',dc:13,attackBonus:6}]};
 const s=K.add(B.initialState(p),'goblin','g');
 s.actors.g.conditions=['restrained'];
 const result=M.cast(s,{id:'fire-opt',revision:s.revision,actorId:'player',targetConfirmed:true,spellId:'fire-bolt',targets:['g'],components:{verbal:true,somatic:true}},
  {random:die(.05,.85,0),chooseElven:d=>{a.deepEqual(d,[2,18]);return 1;}});
 a.equal(result.lastSpell.events[0].roll,2);a.equal(result.lastSpell.events[0].damage,0);
});
