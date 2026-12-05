'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const dir='../juego/rules/dnd/',F=require(dir+'fh-dnd-feats'),E=require(dir+'fh-dnd-expanded-feats'),A=require(dir+'fh-dnd-races'),R=require(dir+'fh-dnd-rules'),B=require(dir+'fh-dnd-combat'),S=require(dir+'fh-dnd-sheet'),C=require(dir+'fh-dnd-capacities'),M=require(dir+'fh-dnd-spell-actions'),D=require(dir+'fh-dnd-content-2014'),Best=require(dir+'fh-dnd-bestiary'),Save=require(dir+'fh-dnd-save-adapter'),T=require(dir+'fh-dnd-feat-strings');
const copy=x=>JSON.parse(JSON.stringify(x)),scores={str:14,dex:16,con:14,int:14,wis:14,cha:14};
function context(id){const d=E.catalog[id];return {race:A.options(id==='svirfneblin-magic'?'gnome':id==='revenant-blade'?'elf':'human',id==='svirfneblin-magic'?'deep':id==='revenant-blade'?'wood':''),classId:['cartomancer','rune-shaper','initiate-of-high-sorcery'].includes(id)?'wizard':'fighter',level:8,scores:{...scores},campaign:d.campaign||'',backgroundId:'sailor',priorFeats:[]};}
function resolve(id,overrides={}){
 const d=E.catalog[id],ctx=context(id),choices={...(d.abilities?{ability:d.abilities[0]}:{}),...(d.castingAbility?{castingAbility:'int'}:{}),...overrides};
 if(d.prior){const c=d.moon?{moon:d.moon}:d.strike?{strike:d.strike}:d.plane?{plane:d.plane}:{};ctx.priorFeats.push(resolve(d.prior,c));}
 if(id==='aberrant-dragonmark')Object.assign(choices,{cantrip:'fire-bolt',spell:'magic-missile'},overrides);
 if(id==='strixhaven-initiate')Object.assign(choices,{college:'prismari',cantrips:['fire-bolt','prestidigitation'],spell:'magic-missile'},overrides);
 if(id==='initiate-of-high-sorcery'){choices.moon??='nuitari';choices.cantrip='fire-bolt';choices.spells=E.moons[choices.moon].slice(0,2);}
 if(id==='scion-of-the-outer-planes')choices.plane??='good';
 if(id==='strike-of-the-giants'){choices.strike??='fire';choices.saveAbility='str';}
 if(id==='divinely-favored')Object.assign(choices,{alignment:'good',cantrip:'sacred-flame',spell:'cure-wounds'},overrides);
 if(id.startsWith('adept-of-the-'))choices.spell??=E.spellOptions(id,choices,D.spells).spells[0];
 if(id==='rune-shaper')choices.runes??=['fire'];
 const out=F.resolve({id,choices},ctx);return out;
}
function state(...ids){const feats=ids.map(x=>typeof x==='string'?resolve(x):x),p=S.createCharacter({name:'Dotes',classId:'fighter',level:8,abilities:scores,hp:100,armorClass:15,speedFt:30,hitDice:{sides:10,total:8,available:8},attacks:[{id:'longsword',name:'Espada larga',ability:'str',damageCount:1,damageDie:8,damageType:'slashing',rangeFt:5,proficient:true}],features:{feats,race:A.options('human'),creation:{input:{armorId:'none',shield:false}},class:{extraAttack:2}},inventory:{version:1,items:[{id:'longsword',quantity:1,sources:['dm']}],coins:{gp:100,sp:0,cp:0,ep:0,pp:0}},spellcasting:{ability:'int',dc:13,attackBonus:5,slots:{1:4,2:3,3:2,4:1},recovery:'long-rest',spells:[],concentration:null}});
 const s=B.initialState(p);s.actors.enemy=Best.instantiate('ogre');s.actors.enemy.hp=s.actors.enemy.maxHp=100;s.actors.enemy.mapParticipant={version:1,position:{floor:0,x:1.524,z:0},relation:'hostile',instanceId:'enemy'};
 s.actors.ally=Best.instantiate('orc');s.actors.ally.mapParticipant={version:1,position:{floor:0,x:1.524,z:1.524},relation:'ally',instanceId:'ally'};
 s.creatureTurns={version:1,order:['player','enemy','ally'],at:0,round:1,active:true};return s;
}
function environment(s,opts={}){return {now:10,random:()=>0,position:id=>id==='player'?{floor:0,x:0,z:0}:s.actors[id]?.mapParticipant.position,canSee:()=>true,canSeePoint:()=>true,canOccupy:()=>true,canTraverse:()=>true,choose:()=>false,...opts};}
const hit={hit:true,critical:false,damage:5,damageType:'slashing'};
for(const id of Object.keys(E.catalog))test('Catálogo: '+id+' valida sus elecciones y tiene texto español',()=>{
 const out=resolve(id);assert.equal(out.id,id);assert.ok(T.names[id]);assert.ok(T.copy[id]);assert.ok(out.spells.every(s=>D.spells[s.id]));
 if(E.catalog[id].minLevel)assert.equal(F.eligible(id,{...context(id),level:1}),false);
 if(E.catalog[id].prior)assert.equal(F.eligible(id,context(id)),false);
});
test('105 entradas únicas; no se ofrecen cadenas futuras ni campañas ajenas',()=>{
 assert.equal(Object.keys(F.catalog).length,105);assert.equal(Object.keys(E.catalog).length,33);
 assert.equal(F.eligible('scion-of-the-outer-planes',{...context('scion-of-the-outer-planes'),campaign:''}),false);
 assert.equal(F.eligible('initiate-of-high-sorcery',{...context('initiate-of-high-sorcery'),classId:'fighter'}),false);
 assert.equal(F.eligible('squire-of-solamnia',{...context('squire-of-solamnia'),classId:'wizard'}),false);
 for(const id of ['rune-shaper','cartomancer'])assert.equal(F.eligible(id,{...context(id),classId:'warlock'}),false);
 assert.equal(F.eligible('aberrant-dragonmark',{...context('aberrant-dragonmark'),dragonmark:true}),false);
});
test('Los seis golpes solo habilitan su mejora correspondiente',()=>{
 for(const [child,d]of Object.entries(E.catalog).filter(([,d])=>d.strike))for(const strike of E.strikes){const ctx=context(child);ctx.priorFeats=[resolve('strike-of-the-giants',{strike})];assert.equal(F.eligible(child,ctx),strike===d.strike);}
});
test('Lunas y planos mantienen sus cadenas, sin sustituir aptitud por el atributo aumentado',()=>{
 const f=resolve('agent-of-order',{ability:'str'});assert.equal(f.castingAbility,'int');
 const ctx=context('adept-of-the-white-robes');ctx.priorFeats=[resolve('initiate-of-high-sorcery',{moon:'nuitari'})];assert.equal(F.eligible('adept-of-the-white-robes',ctx),false);
 assert.throws(()=>resolve('gift-of-the-metallic-dragon',{castingAbility:'str'}),/DND_FEAT_CHOICES/);
});
test('Infusión tiene un uso por descanso largo y añade daño solo al arma tocada',()=>{
 let s=state('gift-of-the-chromatic-dragon'),env=environment(s);s=E.run(s,'gift-of-the-chromatic-dragon',{weaponId:'longsword',type:'fire',now:10},env);
 assert.equal(E.balance(s.player,'gift-of-the-chromatic-dragon','infusion'),0);assert.deepEqual(s.creatureTurns.bonusActionsUsed,['player']);
 const before=s.actors.enemy.hp,events=E.onHit(s,'enemy',hit,{weapon:s.player.attacks[0],now:10,env:environment(s),random:()=>0});assert.equal(events[0].damage,1);assert.equal(s.actors.enemy.hp,before-1);
 assert.throws(()=>E.run(s,'gift-of-the-chromatic-dragon',{weaponId:'longsword',type:'cold',now:10},environment(s)),/DND_/);
 const p=C.recover(s.player,'short-rest');assert.equal(E.balance(p,'gift-of-the-chromatic-dragon','infusion'),0);assert.equal(E.balance(C.recover(p,'long-rest'),'gift-of-the-chromatic-dragon','infusion'),1);
 E.expire(s,{now:11});assert.equal(s.player.expandedFeats.infusion,undefined);
});
test('Resistencia reactiva no se acumula con resistencia previa y no supera inmunidad',()=>{
 const s=state('gift-of-the-chromatic-dragon');s.player.resistances=['fire'];
 const r=B.resolveTurnDamage(s,'player',[{type:'fire',amount:11}],{now:10,expandedEnv:environment(s,{choose:()=>true})});assert.equal(r.damage,5);assert.equal(s.creatureTurns.reactionsUsed.length,1);assert.equal(E.balance(s.player,'gift-of-the-chromatic-dragon','resistance'),2);
 const z=state('gift-of-the-chromatic-dragon');z.player.immunities=['fire'];assert.equal(B.resolveTurnDamage(z,'player',[{type:'fire',amount:11}],{now:10,expandedEnv:environment(z,{choose:()=>false})}).damage,0);
});
test('Alas protegen un impacto propio o aliado a 5 ft, pero nunca un crítico',()=>{
 const s=state('gift-of-the-metallic-dragon'),env=environment(s,{choose:()=>true});assert.equal(E.wings(s,'player',14,2,{now:10},env).hit,false);assert.equal(E.balance(s.player,'gift-of-the-metallic-dragon'),2);
 const z=state('gift-of-the-metallic-dragon');assert.equal(E.wings(z,'player',20,2,{now:10},environment(z,{choose:()=>true})).hit,true);
 const q=state('gift-of-the-metallic-dragon');q.actors.ally.mapParticipant.position.x=30;assert.equal(E.wings(q,'ally',14,2,{now:10},environment(q,{choose:()=>true})),null);
});
test('Represalia de gema aplica mitad sin empujar al salvar y empuje legal al fallar',()=>{
 const s=state('gift-of-the-gem-dragon');const events=E.retaliate(s,'player',{hit:true,damage:4},{sourceId:'enemy',now:10},environment(s,{choose:()=>true}));assert.equal(events[0].damage,2);assert.equal(events[0].moved,10);
 const z=state('gift-of-the-gem-dragon');const res=E.retaliate(z,'player',{hit:true,damage:4},{sourceId:'enemy',now:10},environment(z,{choose:()=>true,random:()=>.99}));assert.equal(res[0].save.success,true);assert.equal(res[0].damage,8);assert.equal(res[0].moved,0);
});
test('Rechazar una reacción no consume usos ni la reacción compartida',()=>{
 const s=state('gift-of-the-gem-dragon','gift-of-the-metallic-dragon');assert.deepEqual(E.retaliate(s,'player',{hit:true,damage:4},{sourceId:'enemy',now:10},environment(s)),[]);assert.equal(E.balance(s.player,'gift-of-the-gem-dragon'),3);assert.equal(s.creatureTurns.reactionsUsed,undefined);
});
test('Protección blanca gasta el espacio seleccionado; Heredero comparte la misma reacción',()=>{
 const s=state('adept-of-the-white-robes','righteous-heritor');const before=C.balances(s.player).find(r=>r.key==='class:slot:2').remaining;
 const r=B.resolveTurnDamage(s,'player',[{type:'fire',amount:20}],{now:10,expandedEnv:environment(s,{choose:id=>id==='adept-of-the-white-robes'?'class:slot:2':false})});assert.equal(r.damage,16);assert.equal(C.balances(s.player).find(r=>r.key==='class:slot:2').remaining,before-1);assert.equal(E.balance(s.player,'righteous-heritor'),3);
});
test('Escudero obtiene ventaja y añade un d8; no puede activar dos veces en el turno',()=>{
 let s=state('squire-of-solamnia');s=E.prepare(s,'squire-of-solamnia',{now:10});assert.equal(B.attackRollFlags(s.player,s.actors.enemy).advantage,true);
 const events=E.onHit(s,'enemy',hit,{weapon:s.player.attacks[0],now:10,env:environment(s),random:()=>0});assert.equal(events[0].damage,1);assert.equal(E.balance(s.player,'squire-of-solamnia'),2);assert.throws(()=>E.prepare(s,'squire-of-solamnia',{now:10}),/DND_FEAT_UNAVAILABLE/);
});
for(const strike of E.strikes)test('Golpe de gigante: '+strike+' aplica daño, salvación, usos y duración',()=>{
 let s=state(resolve('strike-of-the-giants',{strike}));s=E.prepare(s,'strike-of-the-giants',{now:10});const events=E.onHit(s,'enemy',hit,{weapon:s.player.attacks[0],now:10,env:environment(s),random:()=>0});assert.equal(events.length,1);assert.equal(events[0].damage,1);assert.equal(E.balance(s.player,'strike-of-the-giants'),2);assert.equal(E.once(s,'strike-of-the-giants',10),false);
 if(strike==='frost'){assert.equal(B.movementSpeed(s.actors.enemy),0);s.creatureTurns.round++;E.expire(s,{phase:'start',id:'player',now:10});assert.equal(B.movementSpeed(s.actors.enemy),40);}
 if(strike==='hill')assert.ok(s.actors.enemy.conditions.includes('prone'));
 if(strike==='stone')assert.equal(events[0].moved,10);
});
test('Un arco no dispara Golpe de los gigantes; una jabalina arrojada sí',()=>{
 let s=state('strike-of-the-giants');s=E.prepare(s,'strike-of-the-giants',{now:10});const bow={...s.player.attacks[0],id:'longbow',ranged:true,rangeFt:150};assert.deepEqual(E.onHit(s,'enemy',hit,{weapon:bow,now:10,env:environment(s),random:()=>0}),[]);assert.equal(E.balance(s.player,'strike-of-the-giants'),3);
 assert.equal(E.onHit(s,'enemy',{...hit,thrown:true},{weapon:{...bow,id:'javelin'},now:10,env:environment(s),random:()=>0}).length,1);
});
test('Ignición sustituye un ataque, respeta Extra Ataque, y no deja repetir en el turno',()=>{
 let s=state('ember-of-the-fire-giant');const before=copy(s);s=E.run(s,'ember-of-the-fire-giant',{targets:['enemy'],now:10},environment(s));assert.equal(s.creatureTurns.martialAttacks,1);assert.equal(s.player.features.class.extraAttack,2);assert.ok(s.actors.enemy.conditions.includes('blinded'));assert.equal(s.actors.enemy.hp,96);assert.deepEqual(before.actors.enemy.hp,100);assert.throws(()=>E.run(s,'ember-of-the-fire-giant',{targets:['enemy'],now:10},environment(s)),/DND_/);
});
test('Piedra es ataque de conjuro con derribo y consume acción adicional incluso al fallar',()=>{
 let s=state('keenness-of-the-stone-giant');s=E.run(s,'keenness-of-the-stone-giant',{targetId:'enemy',rock:true,now:10},environment(s,{random:()=>.99}));assert.equal(s.lastExpandedFeat.events[0].hit,true);assert.equal(s.creatureTurns.bonusActionsUsed.length,1);assert.equal(E.balance(s.player,'keenness-of-the-stone-giant'),2);
 const z=state('keenness-of-the-stone-giant');assert.throws(()=>E.run(z,'keenness-of-the-stone-giant',{targetId:'enemy',rock:false,now:10},environment(z)),/DND_/);
});
test('Aura de tormenta expira al turno propio y concede ambas resistencias y desventaja',()=>{
 let s=state('soul-of-the-storm-giant');s=E.run(s,'soul-of-the-storm-giant',{now:10},environment(s));assert.equal(B.mitigateDamage(s.player,11,'thunder'),5);assert.equal(B.attackRollFlags(s.actors.enemy,s.player).disadvantage,true);
 s.creatureTurns.round++;E.startTurn(s,'player',environment(s));assert.equal(B.mitigateDamage(s.player,11,'thunder'),11);
});
test('Escarcha exige impacto con daño, una reacción y distancia real',()=>{
 const s=state('fury-of-the-frost-giant');assert.deepEqual(E.retaliate(s,'player',{hit:true,damage:0},{sourceId:'enemy',now:10},environment(s,{choose:()=>true})),[]);
 const r=E.retaliate(s,'player',{hit:true,damage:2},{sourceId:'enemy',now:10},environment(s,{choose:()=>true}));assert.equal(r[0].damage,4);assert.equal(B.movementSpeed(s.actors.enemy),0);
});
test('Escape nuboso solo resiste el ataque aceptado y conserva un destino legal',()=>{
 const s=state('guile-of-the-cloud-giant'),to={floor:0,x:4,z:0},env=environment(s,{choose:()=>true,destination:()=>to});const r=B.resolveTurnDamage(s,'player',[{type:'slashing',amount:11}],{attack:true,sourceId:'enemy',now:10,expandedEnv:env});assert.equal(r.damage,5);assert.deepEqual(s.player.expandedFeats.pendingPosition,to);assert.equal(E.balance(s.player,'guile-of-the-cloud-giant'),2);
});
test('Rosa respeta alcance, percepción del discurso y PG temporales sin suma',()=>{
 let s=state('knight-of-the-rose');s.player.temporaryHp=20;s=E.run(s,'knight-of-the-rose',{targetId:'player',hears:true,now:10},environment(s));assert.equal(s.player.temporaryHp,20);assert.equal(E.balance(s.player,'knight-of-the-rose'),2);
 const z=state('knight-of-the-rose');assert.throws(()=>E.run(z,'knight-of-the-rose',{targetId:'player',hears:false,now:10},environment(z)),/DND_/);
});
test('Corona gasta acción adicional propia y reacción del aliado, un solo ataque con d8',()=>{
 const s=state('knight-of-the-crown');const n=E.run(s,'knight-of-the-crown',{allyId:'ally',targetId:'enemy',actionId:'action-0',hears:true,now:10},environment(s,{random:()=>.99}));assert.ok(n.creatureTurns.reactionsUsed.includes('ally'));assert.ok(n.creatureTurns.bonusActionsUsed.includes('player'));assert.equal(n.lastExpandedFeat.events[0].hit,true);assert.ok(n.actors.enemy.hp<100);
});
test('Caballero de la Espada distingue miedo de la penalización de un único ataque',()=>{
 let s=state('knight-of-the-sword');s=E.prepare(s,'knight-of-the-sword',{now:10});const r=E.onHit(s,'enemy',hit,{weapon:s.player.attacks[0],now:10,env:environment(s),random:()=>0});assert.equal(r[0].save.success,false);assert.ok(s.actors.enemy.conditions.includes('frightened'));
});
test('Estómago de hierro exige comer y gastar DG en ese descanso; no cura dos veces',()=>{
 let s=state('vigor-of-the-hill-giant');delete s.creatureTurns;s.player.hp=70;assert.throws(()=>E.shortMeal(s,{food:true}),/DND_FEAT_REST/);s.player.expandedFeats={shortRest:{spent:true,used:false}};s=E.shortMeal(s,{food:true});assert.equal(s.player.hp,75);assert.throws(()=>E.shortMeal(s,{food:true}),/DND_FEAT_REST/);
});
test('Agente inmoviliza hasta el inicio propio, no modifica CD con la subida de FUE',()=>{
 let s=state(resolve('agent-of-order',{ability:'str'}));s=E.prepare(s,'agent-of-order',{now:10});const r=E.onHit(s,'enemy',hit,{now:10,env:environment(s),random:()=>0});assert.equal(r[0].damage,1);assert.ok(s.actors.enemy.conditions.includes('restrained'));s.creatureTurns.round++;E.startTurn(s,'player',environment(s));assert.ok(!s.actors.enemy.conditions.includes('restrained'));
});
test('Descendiente funesto cura solo el daño necrótico realmente infligido',()=>{
 let s=state('baleful-scion');s.player.hp=70;s.actors.enemy.resistances=['necrotic'];s=E.prepare(s,'baleful-scion',{now:10});const r=E.onHit(s,'enemy',hit,{now:10,env:environment(s),random:()=>0});assert.equal(r[0].damage,2);assert.equal(s.player.hp,72);
});
test('Marca aberrante respeta paridad, gasto de DG y ausencia de objetivos',()=>{
 const s=state('aberrant-dragonmark');E.markSurge(s,{now:10,random:()=>.1,env:environment(s)});assert.equal(s.player.hitDice.available,7);assert.equal(s.player.temporaryHp,2);
 const z=state('aberrant-dragonmark');delete z.actors.enemy;delete z.actors.ally;E.markSurge(z,{now:10,random:()=>0,env:environment(z)});assert.equal(z.player.hp,99);assert.equal(z.lastExpandedFeat.events[0].targetId,'player');
});
test('Runas se inscriben al descansar, sin materiales gratis al gastar espacios',()=>{
 let s=state('rune-shaper');delete s.creatureTurns;assert.throws(()=>E.run(s,'rune-shaper',{objects:true,now:10},environment(s)),/DND_FEAT_REST/);s.player=C.recover(s.player,'long-rest');s=E.run(s,'rune-shaper',{objects:true,now:10},environment(s));const grant=M.grants(s.player).find(g=>g.rune==='fire');assert.equal(grant.freeIgnoreMaterial,true);assert.equal(grant.ignoreMaterial,undefined);assert.equal(grant.resourceKey,'feat:rune-shaper:fire');
});
test('Cartomante exige descanso, baraja, lista de clase y nivel de espacio; la carta caduca',()=>{
 let s=state('cartomancer');delete s.creatureTurns;s.player.classId='wizard';s.player=C.recover(s.player,'long-rest');assert.throws(()=>E.run(s,'cartomancer',{cards:false,spellId:'fireball',now:10},environment(s)),/DND_FEAT_REST/);s=E.run(s,'cartomancer',{cards:true,spellId:'fireball',now:10},environment(s));assert.equal(M.grants(s.player).find(g=>g.card).id,'fireball');assert.throws(()=>E.run(s,'cartomancer',{cards:true,spellId:'fireball',now:10},environment(s)),/DND_FEAT_REST/);E.expire(s,{now:490});assert.equal(M.grants(s.player).find(g=>g.card),undefined);
});
test('Planar: adaptación no se cambia fuera del descanso y fallar un portal bloquea hasta descansar',()=>{
 let s=state('planar-wanderer');delete s.creatureTurns;s.player=C.recover(s.player,'long-rest');s=E.run(s,'planar-wanderer',{mode:'adaptation',type:'cold',now:10},environment(s));assert.equal(B.mitigateDamage(s.player,11,'cold'),5);assert.throws(()=>E.run(s,'planar-wanderer',{mode:'adaptation',type:'fire',now:10},environment(s)),/DND_FEAT_REST/);
 s=E.registerPortal(s,{name:'Arco',position:{floor:0,x:1,z:0},confirmed:true},environment(s));const portalId=s.expandedScene.portals[0].id;s=E.run(s,'planar-wanderer',{mode:'open',portalId,now:10},environment(s));assert.equal(s.player.hp,97);assert.throws(()=>E.run(s,'planar-wanderer',{mode:'open',portalId,now:10},environment(s)),/DND_FEAT_TARGET/);s.player=C.recover(s.player,'long-rest');assert.equal(s.player.expandedFeats.failedPortals,undefined);
});
test('Caos: disparo natural, exclusión mientras dure y teletransporte descuenta movimiento',()=>{
 const s=state('cohort-of-chaos'),env=environment(s,{random:()=>.5});assert.equal(E.chaos(s,'player',1,'attack',env),3);assert.equal(E.chaos(s,'player',20,'save',env),null);const n=E.chaosTeleport(s,{floor:0,x:3.048,z:0},environment(s));assert.equal(n.creatureTurns.tacticalMovement.feet,10);assert.throws(()=>E.chaosTeleport(n,{floor:0,x:4,z:0},environment(n)),/DND_/);
});
test('Balance mágico afecta ataques y pruebas, nunca salvaciones y nunca gasta al rechazar',()=>{
 const s=state('adept-of-the-red-robes'),p=s.player,r={dice:[4],roll:4};assert.equal(B.ownFortune(p,r,{choose:()=>false,kind:'prueba'}).roll,4);assert.equal(B.ownFortune(p,r,{choose:()=>true,kind:'salvación'}).roll,4);assert.equal(B.ownFortune(p,r,{choose:()=>true,kind:'prueba'}).roll,10);assert.equal(E.balance(p,'adept-of-the-red-robes'),2);
});
test('Ritual de mascota consume 10 PO, usa su bloque real y no puede atacar libremente',()=>{
 let s=state('strixhaven-mascot');delete s.creatureTurns;s=E.summon(s,{position:{floor:0,x:1,z:1},components:true},environment(s));assert.equal(s.player.inventory.coins.gp,90);assert.equal(s.actors['dnd-mascot'].maxHp,18);assert.equal(s.actors['dnd-mascot'].expandedMascot.college,'prismari');assert.equal(s.actors['dnd-mascot'].actions.length,2);assert.ok(B.validState(s));assert.equal(s.player.expandedFeats.mascotId,'dnd-mascot');
});
test('Cambiar posiciones con mascota usa acción, un uso diario o espacio de nivel 2+',()=>{
 let s=state('strixhaven-mascot');delete s.creatureTurns;s=E.summon(s,{position:{floor:0,x:1,z:1},components:true},environment(s));s.creatureTurns={version:1,order:['player','enemy','dnd-mascot'],at:0,round:1,active:true};const n=E.run(s,'strixhaven-mascot',{mode:'swap',now:10},environment(s));assert.equal(E.balance(n.player,'strixhaven-mascot','swap'),0);assert.deepEqual(n.actors['dnd-mascot'].mapParticipant.position,{floor:0,x:0,z:0});assert.equal(n.creatureTurns.actionsUsed.length,1);assert.throws(()=>E.run(n,'strixhaven-mascot',{mode:'swap',slot:'class:slot:1',now:10},environment(n)),/DND_/);
});
test('Guardar y reabrir conserva recursos, infusión y elecciones sin reponer gastos',()=>{
 let s=state('gift-of-the-chromatic-dragon','rune-shaper');s=E.run(s,'gift-of-the-chromatic-dragon',{weaponId:'longsword',type:'fire',now:10},environment(s));const character=copy(s.player);delete character.expandedFeats;delete character.features.capacityUses;const n=Save.migrate(copy(s),character);assert.equal(E.balance(n.player,'gift-of-the-chromatic-dragon','infusion'),0);assert.equal(n.player.expandedFeats.infusion.type,'fire');assert.equal(n.creatureTurns.bonusActionsUsed.length,1);assert.ok(B.validState(n));
});
test('Escudero no concede ventaja a ataques de conjuro y no afecta a quien no tiene dote',()=>{
 let s=state('squire-of-solamnia');s=E.prepare(s,'squire-of-solamnia',{now:10});assert.equal(B.attackRollFlags(s.player,s.actors.enemy,{spellAttack:true}).advantage,false);assert.equal(B.attackRollFlags(state().player,s.actors.enemy).advantage,false);
});
test('Una inmunidad completa no gasta Resistencia reactiva aunque el jugador aceptaría',()=>{
 const s=state('gift-of-the-chromatic-dragon');s.player.immunities=['fire'];B.resolveTurnDamage(s,'player',[{type:'fire',amount:20}],{now:10,expandedEnv:environment(s,{choose:()=>true})});assert.equal(E.balance(s.player,'gift-of-the-chromatic-dragon','resistance'),3);assert.equal(s.creatureTurns.reactionsUsed,undefined);
});
test('Cartomante lanza con acción adicional, consume espacio y carta, y conserva la regla de conjuros por turno',()=>{
 let s=state('cartomancer');s.player.classId='wizard';s.player.expandedFeats={card:{spellId:'fireball',expires:490}};
 const next=M.cast(s,{id:'card-cast',revision:s.revision,actorId:'player',origin:'feat:cartomancer:card',spellId:'fireball',slotLevel:3,now:10,targets:['enemy'],components:{verbal:true,somatic:true,material:true},targetConfirmed:true},{random:()=>0,expandedEnv:environment(s)});
 assert.equal(next.lastSpell.castingTime,'1 bonus action');assert.equal(next.player.expandedFeats.card,undefined);assert.equal(C.balances(next.player).find(b=>b.key==='class:slot:3').used,1);assert.ok(next.creatureTurns.bonusActionsUsed.includes('player'));assert.equal(next.creatureTurns.actionsUsed,undefined);
 assert.throws(()=>M.cast(next,{id:'card-again',revision:next.revision,actorId:'player',origin:'feat:cartomancer:card',spellId:'fireball',slotLevel:3,now:10,targets:['enemy'],components:{verbal:true,somatic:true,material:true},targetConfirmed:true},{random:()=>0}),/DND_SPELL_UNKNOWN/);
});
test('Alas y Escarcha se ejecutan también en el ataque real de una criatura del mapa',()=>{
 const s=state('gift-of-the-metallic-dragon');s.creatureTurns.at=1;s.actors.enemy.attackBonus=0;s.actors.enemy.actions[0].attack_bonus=2;
 const n=Best.strike(s,{id:'wing-real',revision:s.revision,actorId:'enemy',targetId:'player',actionId:'action-0',context:{distanceFt:5,targetSeesAttacker:true}},{confirmed:true,random:()=>.65,expandedEnv:environment(s,{choose:()=>true})});assert.equal(n.lastEncounterAction.hit,false);assert.equal(E.balance(n.player,'gift-of-the-metallic-dragon'),2);assert.equal(n.player.hp,100);
});
test('El d4 de Consejo del pasado solo se utiliza una vez y dentro de sus diez minutos',()=>{
 const s=state('strixhaven-mascot');s.player.mascotCounsel={expires:20};const r={total:9,modifier:2,dc:10};assert.equal(E.counsel(s.player,r,{now:10,choose:()=>true,random:()=>0}).total,10);assert.equal(s.player.mascotCounsel,undefined);assert.equal(E.counsel(s.player,r,{now:10,choose:()=>true}),r);
});
test('Visión en la oscuridad, resistencias y destreza de Hoja del ancestro usan datos de la ficha',()=>{
 const s=state('revenant-blade');s.player.attacks[0]={...s.player.attacks[0],id:'doubleBladedScimitar',name:'Cimitarra de doble hoja',twoHanded:true,damageCount:2,damageDie:4};s.player.inventory.items=[{id:'doubleBladedScimitar',quantity:1,sources:['dm']}];s.player.activeAttackId='doubleBladedScimitar';assert.equal(S.attack(s.player).ability,'dex');assert.equal(S.effectiveArmorClass(s.player),16);s.player.activeAttackId='longsword';s.player.attacks.push({id:'longsword',name:'Espada',ability:'str',damageCount:1,damageDie:8,damageType:'slashing',rangeFt:5});assert.equal(S.effectiveArmorClass(s.player),15);
});

test('El campo de caos hiere al comenzar y al entrar una sola vez por turno',()=>{
 const s=state('cohort-of-chaos');s.player.expandedFeats={chaos:{face:2,untilRound:2}};
 const env=environment(s),outside={floor:0,x:3.048,z:0},inside={floor:0,x:1.524,z:0};
 E.startTurn(s,'player',env);assert.equal(s.player.hp,99);
 E.onMove(s,'enemy',outside,inside,env);assert.equal(s.actors.enemy.hp,99);
 E.onMove(s,'enemy',outside,inside,env);assert.equal(s.actors.enemy.hp,99);
 s.creatureTurns.at=1;E.onMove(s,'enemy',outside,inside,env);assert.equal(s.actors.enemy.hp,98);
 E.startTurn(s,'enemy',env);assert.equal(s.actors.enemy.hp,97);
 delete s.creatureTurns;s.player.expandedFeats.chaos.expires=10;E.expire(s,{now:10});assert.equal(s.player.expandedFeats.chaos,undefined);
});
test('La reacción de nube evita los siguientes golpes si se sale del alcance del multiataque',()=>{
 const s=state('guile-of-the-cloud-giant');s.creatureTurns.at=1;
 const marker=s.actors.enemy.mapParticipant;s.actors.enemy=Best.instantiate('troll');s.actors.enemy.mapParticipant=marker;
 const env=environment(s,{choose:()=>true,destination:()=>({floor:0,x:-6.096,z:0})});
 env.forState=n=>({...env,position:id=>id==='player'?(n.player.expandedFeats?.pendingPosition||{floor:0,x:0,z:0}):n.actors[id]?.mapParticipant.position});
 const n=Best.strike(s,{id:'cloud-multi',revision:s.revision,actorId:'enemy',targetId:'player',actionId:'action-0',context:{distanceFt:5,targetSeesAttacker:true}},{confirmed:true,random:()=>.8,expandedEnv:env,now:10});
 assert.equal(n.lastEncounterAction.attacks.length,1);assert.equal(E.balance(n.player,'guile-of-the-cloud-giant'),2);assert.ok(n.player.hp<100);assert.deepEqual(n.player.expandedFeats.pendingPosition,{floor:0,x:-6.096,z:0});
});
test('La muerte de la mascota aplica su estallido por el mismo flujo de daño',()=>{
 let s=state('strixhaven-mascot');delete s.creatureTurns;s=E.summon(s,{position:{floor:0,x:1,z:0},components:true},environment(s));
 const r=B.resolveTurnDamage(s,'dnd-mascot',[{type:'force',amount:100}],{now:10,expandedEnv:environment(s)});B.copyDamageResult(s.actors['dnd-mascot'],r);
 assert.equal(s.actors['dnd-mascot'].hp,0);assert.ok(s.player.conditions.includes('blinded'));assert.equal(s.actors['dnd-mascot'].expandedMascot.deathBurst,true);
});
test('El trasfondo de tallador de runas no sustituye Lanzamiento de conjuros para Cartomante',()=>{
 assert.equal(F.eligible('cartomancer',{...context('cartomancer'),classId:'fighter',backgroundId:'rune-carver'}),false);
 assert.equal(F.eligible('rune-shaper',{...context('rune-shaper'),classId:'fighter',backgroundId:'rune-carver'}),true);
});

test('La CD planar usa el atributo de lanzamiento del linaje y no el atributo aumentado',()=>{
 const s=state(resolve('agent-of-order',{ability:'str'}));s.player.abilities.str=20;s.player.abilities.int=10;assert.equal(E.dc(s.player,'agent-of-order'),11);
});

test('La invisibilidad de Nube afecta el ataque entrante solo de la víctima',()=>{
 const s=state();s.player.expandedEffects={'cloud-strike':{targetId:'enemy'}};
 assert.equal(B.attackRollFlags(s.actors.enemy,s.player).disadvantage,true);
 assert.equal(B.attackRollFlags(s.actors.ally,s.player).disadvantage,false);
 assert.equal(B.attackRollFlags(s.actors.enemy,s.player,{attackerSeesTarget:true}).disadvantage,false);
});
test('Corona admite ataques de arma a distancia y conserva ambos alcances',()=>{
 const a=Best.instantiate('goblin'),range=E.weaponRange(a,a.actions[1]);assert.equal(range.normal,80);assert.equal(range.long,320);assert.equal(range.melee,0);
});

test('El motor de partida entrega los límites de turno a los efectos nuevos',()=>{
 const Engine=require(dir+'fh-dnd-engine'),s=state('soul-of-the-storm-giant'),gameState={dnd:s};
 s.creatureTurns.at=0;s.creatureTurns.round=2;s.creatureTurns.active=false;
 s.player.expandedEffects={'storm-aura':{owner:'player',until:'start',round:2,expires:10.2}};
 const session=Engine.create({document:{},gameState,identity:{characterId:'self',rulesetId:'dnd'},sessionId:'expanded-turn',readPlayer:()=>({floor:0,x:0,z:0}),readMinute:()=>10,save(){},notice(){},targetPort:{read:()=>null,list:()=>[],canAttack:()=>false,receiveHit(){}}});
 session.creatureTurn({actorId:'player',phase:'start'});assert.equal(gameState.dnd.player.expandedEffects['storm-aura'],undefined);session.close();
});

test('Paso brumoso de Emisario termina la invisibilidad de Nube y consume su uso propio',()=>{
 const Fey=require(dir+'fh-dnd-fey-step'),s=state('outlands-envoy');s.player.expandedEffects={'cloud-strike':{targetId:'enemy'}};
 const plan=Fey.prepare(s,{floor:0,x:0,z:0},{floor:0,x:0,z:1.524},{canSee:()=>true,canOccupy:()=>true},'feat:outlands-envoy:misty-step');
 assert.equal(plan.player.expandedEffects['cloud-strike'],undefined);assert.equal(C.balances(plan.player).find(x=>x.key==='feat:outlands-envoy:misty-step').remaining,0);
});

test('Reabrir conserva efectos recibidos y Consejo aunque no poseas ninguna dote nueva',()=>{
 const s=state();s.player.mascotCounsel={expires:20};E.effect(s,'player','mascot-burst',{condition:'blinded',endsMinute:11},'manual',10);
 const character=copy(s.player);delete character.expandedEffects;delete character.mascotCounsel;
 const n=Save.migrate(s,character);assert.equal(n.player.mascotCounsel.expires,20);assert.equal(n.player.expandedEffects['mascot-burst'].endsMinute,11);E.expire(n,{now:11});assert.ok(!n.player.conditions.includes('blinded'));
});

// Run the real map environment's occupancy policy, rather than an always-free stub.
function mapEnvironment(s,{terrain=()=>true}={}){
 const fs=require('node:fs'),vm=require('node:vm'),source=fs.readFileSync(require.resolve(dir+'fh-dnd-engine'),'utf8');
 const start=source.indexOf('function expandedEnvironment(snapshot=state){'),end=source.indexOf('function moveExpanded(next){',start);
 const factory=vm.runInNewContext('('+source.slice(start,end).trim()+')',{state:s,player:()=>({floor:0,x:0,z:0}),expanded:E,combat:B,readMinute:()=>10,random:()=>0,readYaw:()=>0,teleportWorld:{canOccupy:terrain,canSee:()=>true}});
 return factory();
}
for(const slot of [false,true])test('Intercambio real excluye ambos ocupantes y consume '+(slot?'un espacio de nivel 2':'un uso y una acción'),()=>{
 let s=state('strixhaven-mascot');delete s.creatureTurns;s=E.summon(s,{position:{floor:0,x:0,z:3.048},components:true},environment(s));
 s.creatureTurns={version:1,order:['player','enemy','dnd-mascot'],at:0,round:1,active:true};
 if(slot)E.spend(s.player,'strixhaven-mascot','swap');
 const env=mapEnvironment(s),to=env.position('dnd-mascot'),from=env.position('player');
 assert.equal(env.canOccupy(to,'player'),false);assert.equal(env.canOccupy(from,'dnd-mascot'),false);
 const n=E.run(s,'strixhaven-mascot',{mode:'swap',slot:slot?'class:slot:2':undefined,now:10},env);
 assert.deepEqual(n.player.expandedFeats.pendingPosition,{...to});assert.deepEqual(n.actors['dnd-mascot'].mapParticipant.position,{...from});
 assert.equal(n.lastExpandedFeat.events.some(e=>e.failedSpace),false);assert.ok(n.creatureTurns.actionsUsed.includes('player'));assert.equal(E.balance(n.player,'strixhaven-mascot','swap'),0);
 assert.equal(C.balances(n.player).find(b=>b.key==='class:slot:2').used,slot?1:0);
});
for(const block of ['terrain','destination','origin'])test('Intercambio conserva el bloqueo real por '+block,()=>{
 let s=state('strixhaven-mascot');delete s.creatureTurns;s=E.summon(s,{position:{floor:0,x:0,z:3.048},components:true},environment(s));
 if(block!=='terrain')s.actors.enemy.mapParticipant.position=block==='origin'?{floor:0,x:.1,z:0}:{floor:0,x:.1,z:3.048};
 const env=mapEnvironment(s,{terrain:to=>block!=='terrain'||to.z!==3.048}),n=E.run(s,'strixhaven-mascot',{mode:'swap',now:10},env);
 assert.equal(n.player.expandedFeats.pendingPosition,undefined);assert.deepEqual(n.actors['dnd-mascot'].mapParticipant.position,s.actors['dnd-mascot'].mapParticipant.position);
 assert.equal(n.lastExpandedFeat.events[0].failedSpace,true);assert.equal(E.balance(n.player,'strixhaven-mascot','swap'),0);
});
