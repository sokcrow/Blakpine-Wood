'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const base='../juego/rules/dnd/',M=require(base+'fh-dnd-spell-actions.js'),B=require(base+'fh-dnd-combat.js'),S=require(base+'fh-dnd-sheet.js'),K=require(base+'fh-dnd-bestiary.js'),D=require(base+'fh-dnd-content-2014.js'),P=require(base+'fh-dnd-spell-profile.js'),E=require(base+'fh-dnd-spell-effects.js'),A=require(base+'fh-dnd-save-adapter.js');
const spells=['aura-of-life','aura-of-purity','circle-of-power','crusaders-mantle','friends','fire-shield','xge-arma-sagrada','xge-dragon-ilusorio','sanctuary','magic-missile','fire-bolt','mass-heal'];
function setup(){
 const s=B.initialState(S.createCharacter({name:'Prueba',classId:'wizard',level:17,abilities:{str:10,dex:10,con:14,int:16,wis:10,cha:10},hp:80,armorClass:12,hitDice:{sides:6,total:17,available:17},attacks:[{id:'staff',name:'Bastón',ability:'str',proficient:true,damageDie:6,damageCount:1,damageType:'bludgeoning',rangeFt:5}],spellcasting:{slots:{1:4,2:3,3:3,4:3,5:2,6:1,7:1,8:1,9:1},recovery:'long-rest',spells:spells.map(id=>({id,ability:'int',dc:17,attackBonus:9}))}}));
 for(const [id,x,relation]of [['ally',1,'ally'],['far',12,'ally'],['foe',3,'hostile'],['other',4,'hostile']]){
  s.actors[id]=K.instantiate('ogre');s.actors[id].hp=s.actors[id].maxHp=100;s.actors[id].mapParticipant={version:1,instanceId:id,relation,position:{x,z:0,floor:0}};
 }
 return s;
}
function world(extra={}){return {point:p=>p?{x:p.x,y:p.floor*4+(p.y||0),z:p.z}:null,playerPosition:()=>({x:0,z:0,floor:0}),canSee:()=>true,canAffect:()=>true,canOccupy:()=>true,cover:()=> 'none',...extra};}
function cast(s,id,extra={},options={}){return M.cast(s,{id:'cast-'+s.revision,revision:s.revision,actorId:'player',spellId:id,slotLevel:D.spells[id].level,targets:['player'],targetConfirmed:true,now:1,components:{verbal:true,somatic:true,material:true,costlyMaterial:true,consumedMaterial:true},...extra},{world:world(),random:()=>0,...options});}
function dragon(s=setup()){return cast(s,'xge-dragon-ilusorio',{effectChoice:'fire',spatial:{point:{x:1,z:0,floor:0}}});}
function follow(s,extra={},options={}){return M.dragonAction(s,{id:'follow-'+s.revision,revision:s.revision,actorId:'player',now:1,...extra},{world:world(),random:()=>0,...options});}
test('auras siguen entradas, salidas, aliados, pisos, obstáculos y al lanzador',()=>{
 let origin={x:0,z:0,floor:0};const w=world({playerPosition:()=>origin});
 const s=cast(setup(),'aura-of-purity',{}, {world:w});a.ok(E.resistance(s.actors.ally,'poison'));a.equal(E.resistance(s.actors.foe,'poison'),false);a.equal(E.resistance(s.actors.far,'poison'),false);
 s.actors.ally.mapParticipant.position.x=11;s.actors.far.mapParticipant.position.x=2;M.syncAuras(s,w,1);a.equal(E.resistance(s.actors.ally,'poison'),false);a.ok(E.resistance(s.actors.far,'poison'));
 origin={x:20,z:0,floor:0};M.syncAuras(s,w,1);a.equal(E.resistance(s.actors.far,'poison'),false);a.ok(E.resistance(s.actors.ally,'poison'));
 s.actors.ally.mapParticipant.position.floor=1;M.syncAuras(s,w,1);a.equal(E.resistance(s.actors.ally,'poison'),false);
 origin={x:0,z:0,floor:0};M.syncAuras(s,world({canAffect:()=>false}),1);a.equal(E.resistance(s.actors.far,'poison'),false);
 s.player.spellcasting.concentration=null;M.syncAuras(s,w,1);a.equal(E.resistance(s.player,'poison'),false);a.equal(M.syncAuras(s,w,1),false);
});
test('aura de vida recupera 1 PG sólo al inicio y respeta bloqueo de curación y muerte',()=>{
 const s=cast(setup(),'aura-of-life');s.actors.ally.hp=0;a.equal(M.tickStatusDamage(s,'ally','end').length,0);M.tickStatusDamage(s,'ally','start');a.equal(s.actors.ally.hp,1);
 s.actors.ally.hp=0;E.apply(s,'ally',{kind:'no-healing',spellId:'chill-touch',owner:'player',actionId:'no-heal',now:1});M.tickStatusDamage(s,'ally','start');a.equal(s.actors.ally.hp,0);
 s.actors.far.mapParticipant.position.x=1;s.actors.far.hp=0;M.syncAuras(s,world(),1);a.ok(s.actors.far.warlockEffects['aura-of-life']);M.tickStatusDamage(s,'far','start');a.equal(s.actors.far.hp,1);
});
test('manto del cruzado concede y retira daño de arma al cruzar el radio',()=>{
 const s=cast(setup(),'crusaders-mantle');a.equal(M.attackRiders(s,'ally','foe',{weapon:true,now:1,random:()=>0}).packets[0].amount,1);
 s.actors.ally.mapParticipant.position.x=12;M.syncAuras(s,world(),1);a.equal(M.attackRiders(s,'ally','foe',{weapon:true,now:1,random:()=>0}).packets.length,0);
});
test('Amigos limita la ventaja de Carisma al elegido y provoca hostilidad al finalizar',()=>{
 const s=cast(setup(),'friends',{targets:['ally']});a.ok(S.testFlags(s.player,'skill','persuasion',{subjectId:'ally'}).advantage);a.equal(S.testFlags(s.player,'skill','persuasion',{subjectId:'other'}).advantage,false);a.equal(S.testFlags(s.player,'save','cha',{subjectId:'ally'}).advantage,false);
 M.syncWarlockEffects(s,2);a.equal(s.actors.ally.mapParticipant.relation,'hostile');a.deepEqual(s.actors.ally.socialHostility,{owner:'player',spellId:'friends'});a.equal(S.testFlags(s.player,'skill','persuasion',{subjectId:'ally'}).advantage,false);
 a.throws(()=>cast(setup(),'friends',{targets:['foe']}),/DND_SPELL_TARGET/);
 const ended=cast(setup(),'friends',{targets:['ally']});ended.player.spellcasting.concentration=null;M.syncWarlockEffects(ended,1);a.equal(ended.actors.ally.mapParticipant.relation,'hostile');
});
test('luces siguen al portador y desaparecen por duración o concentración',()=>{
 const s=cast(setup(),'fire-shield',{effectChoice:'cold'});const first=M.spellLights(s,world(),1);a.equal(first.length,1);a.equal(first[0].brightFt,10);a.equal(first[0].dimFt,10);
 a.equal(M.spellLights(s,world({playerPosition:()=>({floor:1,x:9,z:3})}),1)[0].point.x,9);a.equal(M.spellLights(s,world(),11).length,0);
 const holy=cast(setup(),'xge-arma-sagrada',{targets:['player']});a.equal(M.spellLights(holy,world(),1)[0].brightFt,30);holy.player.spellcasting.concentration=null;a.equal(M.spellLights(holy,world(),1).length,0);
});
test('Santuario redirige proyectiles a un blanco válido sin pagar otro espacio',()=>{
 const s=cast(setup(),'sanctuary',{targets:['foe']});let choices=0;
 const n=cast(s,'magic-missile',{targets:['foe'],now:1.01,projectileAllocation:[{targetId:'foe',count:3}]},{chooseSanctuary:({candidates})=>{choices++;a.ok(candidates.includes('other'));return 'other';}});
 a.equal(choices,3);a.equal(n.actors.foe.hp,100);a.equal(n.actors.other.hp,94);a.equal(n.player.features.capacityUses['class:slot:1'],2);a.equal(s.actors.other.hp,100);
 const blocked=cast(s,'magic-missile',{targets:['foe'],now:1.01});a.equal(blocked.actors.foe.hp,100);a.ok(blocked.lastSpell.events.every(e=>e.blocked));
});
test('Santuario rechaza redirecciones ajenas o bloqueadas y no protege contra áreas',()=>{
 const actor=setup().player,target=setup().actors.foe;target.warlockEffects={sanctuary:{sanctuaryWard:true,dc:100}};
 a.equal(B.sanctuaryTarget(actor,'foe',{targetAt:id=>id==='foe'?target:actor,candidates:['other'],choose:()=> 'missing',random:()=>0}),null);
 const s=cast(setup(),'sanctuary',{targets:['foe']});s.actors.other.mapParticipant.position.x=100;const n=cast(s,'magic-missile',{targets:['foe']},{chooseSanctuary:()=> 'other'});a.equal(n.actors.foe.hp,100);a.equal(n.actors.other.hp,100);
});
test('perfil de aliento comparte dados y límites; la creación sólo causa miedo a enemigos visibles',()=>{
 const s=dragon();a.deepEqual(P.followup(s.player,'xge-dragon-ilusorio').damageTotal,{min:7,max:42});a.equal(s.actors.foe.hp,100);a.ok(s.actors.foe.conditions.includes('frightened'));a.equal(s.actors.ally.conditions.includes('frightened'),false);
 const far=setup();far.actors.far.mapParticipant.relation='hostile';far.actors.far.mapParticipant.position.x=30;const distant=dragon(far);a.ok(distant.actors.far.conditions.includes('frightened'));
 a.equal(distant.player.spellcasting.concentration.dragon.type,'fire');a.equal(far.player.spellcasting.concentration,undefined);
});
test('aliento: cono, daño compartido, salvación de Inteligencia, sin espacio adicional ni daño fuera',()=>{
 const s=dragon();s.actors.other.mapParticipant.position.z=9;
 const n=follow(s,{direction:{x:10,z:0,floor:0}});a.equal(n.actors.foe.hp,93);a.equal(n.actors.other.hp,100);a.equal(n.player.features.capacityUses['class:slot:8'],1);a.equal(n.player.spellcasting.concentration.actionId,s.player.spellcasting.concentration.actionId);
 const saved=follow(s,{direction:{x:10,z:0,floor:0}},{random:()=>.999});a.equal(saved.actors.foe.hp,79);a.ok(saved.lastSpell.events.find(e=>e.targetId==='foe').saved);
 a.throws(()=>follow(n,{direction:{x:10,z:0,floor:0}}),/DND_BONUS_ACTION/);a.equal(s.actors.foe.hp,100);
});
test('dragón respeta concentración, caducidad, movimiento máximo, ocupación y acciones adicionales',()=>{
 const s=dragon();a.throws(()=>follow(s,{destination:{x:30,z:0,floor:0}}),/DND_SPELL_SPATIAL/);a.throws(()=>follow(s,{destination:{x:2,z:0,floor:0}},{world:world({canAffect:()=>false})}),/DND_SPELL_SPATIAL/);a.throws(()=>follow(s,{now:2}),/DND_SPELL_FOLLOWUP/);
 s.creatureTurns={version:1,order:['player','foe'],at:0,round:1,active:true};const n=follow(s,{destination:{x:2,z:0,floor:0}});a.deepEqual(n.creatureTurns.bonusActionsUsed,['player']);a.throws(()=>follow(n,{now:1.1}),/DND_BONUS_ACTION/);s.player.spellcasting.concentration=null;a.throws(()=>follow(s),/DND_SPELL_FOLLOWUP/);
});
test('miedo del dragón sólo permite repetir salvación al perder la línea de visión',()=>{
 const s=dragon();M.syncAuras(s,world(),1);a.equal(M.repeatWarlockSave(s,'foe',()=>.999).length,0);M.syncAuras(s,world({canSee:()=>false}),1);a.ok(M.repeatWarlockSave(s,'foe',()=>.999)[0].ended);a.equal(s.actors.foe.conditions.includes('frightened'),false);
});
test('examinar la ilusión gasta una acción y concede ventaja contra el aliento',()=>{
 const s=dragon();s.creatureTurns={version:1,order:['foe','player'],at:0,round:1,active:true};const n=follow(s,{actorId:'foe',owner:'player',examine:true},{random:()=>.999});a.deepEqual(n.creatureTurns.actionsUsed,['foe']);a.ok(n.player.spellcasting.concentration.dragon.disbelieved.includes('foe'));a.throws(()=>follow(n,{actorId:'foe',owner:'player',examine:true}),/DND_SPELL_UNAVAILABLE/);
});
test('guardado reconstruye concentración, auras, luz, Santuario y hostilidad pendiente',()=>{
 for(const [id,options]of [['aura-of-purity',{}],['fire-shield',{effectChoice:'cold'}],['sanctuary',{}],['friends',{targets:['ally']}],['xge-dragon-ilusorio',{effectChoice:'fire',spatial:{point:{x:1,z:0,floor:0}}}]]){
  const s=cast(setup(),id,options),loaded=A.migrate(JSON.parse(JSON.stringify(s)),setup().player);a.ok(B.validState(loaded),id);a.deepEqual(loaded.player.spellcasting.concentration,s.player.spellcasting.concentration,id);a.deepEqual(loaded.player.warlockEffects,s.player.warlockEffects,id);
 }
 const s=dragon();s.player.spellcasting.concentration.dragon.type='unknown';a.equal(B.validState(s),false);
});
test('Curación en masa permite repartir PG explícitamente y cancelar sin consumir espacio',()=>{
 const s=setup();s.actors.ally.hp=1;s.actors.far.hp=1;
 const n=cast(s,'mass-heal',{targets:['ally','far'],healingAllocation:[10,90]});a.equal(n.actors.ally.hp,11);a.equal(n.actors.far.hp,91);a.equal(n.player.features.capacityUses['class:slot:9'],1);
 const before=JSON.stringify(s);a.throws(()=>cast(s,'mass-heal',{targets:['ally','far']},{chooseHealingAllocation:()=>null}),/DND_SPELL_CANCELLED/);a.equal(JSON.stringify(s),before);
 a.throws(()=>cast(s,'mass-heal',{targets:['ally','far'],healingAllocation:[10,100]}),/DND_SPELL_ALLOCATION/);
 a.throws(()=>E.allocateHealing([{hp:1,maxHp:1000},{hp:1,maxHp:1000}],700,[400,400]),/DND_SPELL_ALLOCATION/);
});
test('aura de pureza mejora salvaciones contra condiciones y no todas las salvaciones',()=>{
 const s=cast(setup(),'aura-of-purity');let rolls=0;B.savingThrow(s.actors.ally,'wis',17,{conditions:['charmed'],random:()=>{rolls++;return 0;}});a.equal(rolls,2);rolls=0;B.savingThrow(s.actors.ally,'wis',17,{conditions:[],random:()=>{rolls++;return 0;}});a.equal(rolls,1);
});
test('Santuario redirige el golpe de una criatura y conserva el estado original',()=>{
 const s=cast(setup(),'sanctuary',{targets:['player']});const action=s.actors.foe.actions.find(x=>Number.isFinite(x.attack_bonus)&&x.damage?.length&&!x.usage);
 const n=K.strike(s,{id:'redirect-creature',revision:s.revision,actorId:'foe',targetId:'player',actionId:action.id,context:{melee:true,distanceFt:5}},{confirmed:true,random:()=>.6,chooseSanctuary:()=> 'ally',sanctuaryCandidates:()=>[{id:'ally',context:{melee:true,distanceFt:5}}]});
 a.equal(n.player.hp,s.player.hp);a.ok(n.actors.ally.hp<100);a.equal(n.lastEncounterAction.targetId,'ally');a.equal(s.actors.ally.hp,100);
});
test('los estados redirigidos conservan su vínculo de concentración',()=>{
 const s=cast(setup(),'sanctuary',{targets:['foe']});s.player.spellcasting.spells.push({id:'hold-monster',ability:'int',dc:17,attackBonus:9});
 const n=cast(s,'hold-monster',{targets:['foe']},{chooseSanctuary:()=> 'other'});a.ok(n.actors.other.conditions.includes('paralyzed'));a.ok(n.player.spellcasting.concentration.targets.includes('other'));a.equal(n.actors.foe.conditions.includes('paralyzed'),false);
});
test('disipar Amigos termina la ventaja y conserva la hostilidad',()=>{
 const s=cast(setup(),'friends',{targets:['ally']});E.removeStatus(s.actors.ally,'friends');M.syncWarlockEffects(s,1);a.equal(s.player.spellcasting.concentration,null);a.equal(s.actors.ally.mapParticipant.relation,'hostile');
});
