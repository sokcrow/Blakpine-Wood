'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {MAX_EXCHANGES, headsChance, preview, resolveRound} = require('../juego/rules/moon-system/fh-moon-duel.js');
const unit = (overrides = {}) => ({hp: 30, maxHp: 30, sp: 0, offenseLevel: 10, defenseLevel: 10, ...overrides});
const attack = (basePower, coins) => ({kind: 'attack', basePower, coins});
const wait = {kind: 'wait'};
const sameOptions = {canReach: () => true, rng: () => 0.9};
const run = (actions, actors = [unit(), unit()], options = {}) => resolveRound({actions, actors, ...sameOptions, ...options});
const of = (r, type) => r.events.filter(e => e.kind === type);

test('SP define la cara, no una probabilidad de acierto; la previsión admite valores firmados', () => {
  assert.deepEqual([-45, 0, 45].map(headsChance), [5, 50, 95]);
  assert.deepEqual(preview(attack(5, [2, -3, 3])), {min: 2, max: 10});
  const r = run([attack(5, [2]), wait], [unit({sp: 45}), unit()], {rng: () => 0.949});
  assert.equal(of(r, 'hit')[0].hpLoss, 7);
  assert.equal(of(run([attack(5, [2]), wait]), 'hit')[0].hpLoss, 5);
});

test('el choque descarta una moneda y el ataque ganador vuelve a tirar', () => {
  const values = [0, 0.9, 0, 0.9, 0, 0.9, 0.9, 0.9, 0, 0.9, 0.9, 0.9, 0];
  const r = run([attack(4, [3, 2]), attack(5, [2, 2])], [unit(), unit()], {rng: () => values.shift()});
  assert.equal(r.outcome, 'clash');
  assert.deepEqual(of(r, 'clash').map(e => [e.loser, e.lost]), [[null, null], [1, 0], [1, 1]]);
  assert.deepEqual(of(r, 'hit').map(e => e.power), [4, 6]);
  assert.equal(r.actors[0].sp, 13);
});

test('empate sostenido termina sin daño; el nivel ofensivo sí puede romper la igualdad', () => {
  const actions = [attack(4, [1]), attack(4, [1])];
  const tied = run(actions);
  assert.equal(tied.outcome, 'tie');
  assert.equal(of(tied, 'clash').length, MAX_EXCHANGES);
  assert.equal(of(tied, 'hit').length, 0);
  const edged = run(actions, [unit({offenseLevel: 13}), unit()]);
  assert.deepEqual(of(edged, 'clash')[0].powers, [5, 4]);
  assert.equal(edged.outcome, 'clash');
});

test('el nivel defensivo reduce el daño de cada impacto', () => {
  const r = run([attack(10, [1, 1]), wait], [unit(), unit({defenseLevel: 15})]);
  assert.equal(r.outcome, 'unopposed');
  assert.deepEqual(of(r, 'hit').map(e => [e.damage, e.hpLoss]), [[8, 8], [8, 8]]);
  assert.equal(r.actors[1].hp, 14);
});

test('el permiso espacial se consulta antes de consumir monedas y no altera otras acciones', () => {
  const r = run([attack(4, [2]), attack(4, [2])], [unit(), unit()], {
    canReach: i => i === 1
  });
  assert.deepEqual(r.events.map(e => e.kind), ['blocked', 'hit']);
  assert.equal(r.actors[1].hp, 30);
});

test('no modifica las entradas y deja de tirar al caer el objetivo', () => {
  const actors = [Object.freeze(unit()), Object.freeze(unit({hp: 2}))];
  const actions = [Object.freeze(attack(6, Object.freeze([1, 1]))), wait];
  let rolls = 0;
  const result = run(actions, actors, {rng: () => {rolls++; return 0.9;}});
  assert.equal(actors[1].hp, 2);
  assert.equal(result.actors[1].hp, 0);
  assert.equal(rolls, 1);
  assert.equal(run(actions, result.actors).outcome, 'finished');
  assert.throws(() => run(actions, actors, {rng: () => 1}), /Tirada Moon inválida/);
});

test('SP queda entre -45 y +45, y el HUD puede mostrar la ganancia efectiva', () => {
  const r = run([attack(10,[1]), attack(1,[1])],[unit({sp:44}),unit({sp:-45})]);
  assert.equal(r.actors[0].sp,45);
  assert.equal(r.actors[1].sp,-45);
  assert.equal(of(r,'win')[0].spGain,1);
  assert.throws(()=>run([wait,wait],[unit({sp:46}),unit()]),/Duelo Moon inválido/);
});

test('OF y DF mueven el daño por moneda, el bono de OF/OF sube solo en múltiplos de 3', () => {
  const {clashBonus,coinDamage}=require('../juego/rules/moon-system/fh-moon-duel.js');
  assert.deepEqual([2,3,5,6].map(d=>clashBonus(10+d,10)),[[0,0],[1,0],[1,0],[2,0]]);
  assert.deepEqual(clashBonus(10,16),[0,2]);
  assert.deepEqual([5,10,15].map(of=>coinDamage(30,of,10)),[25,30,35]);
});

test('Stagger cancela el ataque de la próxima ronda y luego se recupera', () => {
  const initial=[unit(),unit({staggerThresholds:Object.freeze([70,40])})];
  const dropped=run([attack(9,[1]),wait],initial);
  assert.deepEqual(of(dropped,'stagger').map(e=>e.thresholds),[[70]]);
  assert.equal(dropped.actors[1].hp,21);
  assert.equal(initial[1].staggerCrossed,undefined);
  const skipped=run([wait,attack(8,[9])],dropped.actors,{rng:()=>assert.fail('No debe tirar')});
  assert.equal(of(skipped,'stagger-skip')[0].actor,1);
  assert.equal(of(skipped,'stagger-recover')[0].actor,1);
  assert.equal(skipped.actors[1].staggerRounds,0);
  assert.equal(skipped.actors[1].staggerCrossed,1);
  assert.equal(run([wait,attack(8,[9])],skipped.actors).outcome,'unopposed');
});

test('cruzar dos umbrales cuenta ambos; cruzar otro mientras está aturdido renueva una ronda', () => {
  const actors=[unit(),unit({staggerThresholds:[80,60,40]})];
  const first=run([attack(13,[1]),wait],actors);
  assert.deepEqual(of(first,'stagger')[0].thresholds,[80,60]);
  const next=run([attack(5,[1]),wait],first.actors);
  assert.deepEqual(of(next,'stagger')[0].thresholds,[40]);
  assert.equal(next.actors[1].staggerRounds,1);
  assert.equal(of(next,'stagger-recover').length,0);
  const recover=run([attack(1,[1]),wait],next.actors);
  assert.equal(of(recover,'stagger').length,0);
  assert.equal(recover.actors[1].staggerRounds,0);
});

test('un impacto letal no genera Stagger', () => {
  const actors=[unit(),unit({staggerThresholds:[99]})];
  assert.equal(of(run([attack(40,[1]),wait],actors),'stagger').length,0);
  assert.throws(()=>run([wait,wait],[unit(),unit({staggerThresholds:[40,70]})]),/Duelo Moon inválido/);
});

test('el registro distingue poder, OF/DF, choque, redondeo y pérdida efectiva de HP', () => {
  const r=run([attack(30,[1]),wait],[unit({offenseLevel:15}),unit()]);
  const [hit]=of(r,'hit');
  assert.equal(hit.power,30);
  assert.deepEqual(hit.breakdown,{delta:5,level:1/6,clash:0,physical:0,affinity:0,staggerLevel:0,staticMultiplier:1+1/6,damageDealtPct:0,damageTakenPct:0,dynamicMultiplier:1,beforeRounding:35,damage:35});
  assert.deepEqual([hit.damage,hit.hpLoss,hit.hp],[35,30,0]);
  const clash=run([attack(20,[1]),attack(5,[1])]);
  assert.equal(of(clash,'hit')[0].breakdown.clash,0.03);
  assert.equal(of(clash,'hit')[0].damage,20);
});

test('un intercambio da +3% sin bono inicial y 2 da +6%', () => {
  const {coinDamage} = require('../juego/rules/moon-system/fh-moon-duel.js');
  assert.deepEqual([0,1,2].map(count=>coinDamage(100,10,10,count)),[100,103,106]);
});

test('los porcentajes se suman antes de multiplicar', () => {
  const result=run([attack(30,[1]),wait],
    [unit({offenseLevel:15,damageDealtPct:50}),unit({damageTakenPct:-30})]);
  const [hit]=of(result,'hit');
  assert.equal(hit.breakdown.dynamicMultiplier,1.2);
  assert.equal(hit.breakdown.damageDealtPct,50);
  assert.equal(hit.breakdown.damageTakenPct,-30);
  assert.deepEqual([hit.damage,hit.hpLoss],[42,30]);
  const none=run([attack(30,[1]),wait],
    [unit({damageDealtPct:-80}),unit({damageTakenPct:-100})]);
  assert.equal(of(none,'hit')[0].damage,1);
  assert.throws(()=>run([wait,wait],[unit({damageTakenPct:NaN}),unit()]),/Duelo Moon inválido/);
});

test('mínimo de 1 solo en el impacto confirmado, después de defensas y efectos', () => {
  const actors = [unit(),unit({damageTakenPct:-100,staggerThresholds:[99]})];
  const r = run([attack(100,[1,1]),wait],actors);
  assert.deepEqual(of(r,'hit').map(e=>[e.breakdown.damage,e.damage,e.hpLoss]),[[0,1,1],[0,1,1]]);
  assert.deepEqual(r.events.map(e=>e.kind),['hit','stagger','hit']);
  const blocked = run([attack(100,[1,1]),wait],actors,{canReach:()=>false});
  assert.equal(of(blocked,'hit').length,0);
  assert.equal(blocked.actors[1].hp,30);
  assert.equal(of(run([attack(2,[1]),wait],[unit(),unit({damageTakenPct:-75})]),'hit')[0].damage,1);
});

test('Counter espera a que se resuelvan todos los impactos y ataca una sola vez sin clash', () => {
  const counter={kind:'counter',basePower:7,coins:[1,1]};
  let calls=0;
  const r=run([attack(3,[1,1,1]),counter],[unit(),unit()],{rng:()=>{calls++;return 0.9;}});
  assert.deepEqual(r.events.map(e=>[e.kind,e.actor]),
    [['hit',0],['hit',0],['hit',0],['counter',1],['hit',1],['hit',1]]);
  assert.deepEqual(r.actors.map(a=>[a.hp,a.sp]),[[16,0],[21,0]]);
  assert.equal(calls,5);
});

test('Counter no se ejecuta sin ataque válido, al caer o quedar en Stagger, ni contra otro Counter', () => {
  const counter={kind:'counter',basePower:8,coins:[1]};
  assert.equal(run([counter,counter]).events.length,0);
  assert.equal(run([wait,counter]).events.length,0);
  const incoming=attack(5,[1,1]);
  assert.equal(of(run([incoming,counter],[unit(),unit({hp:10})]),'counter').length,0);
  const staggered=run([incoming,counter],[unit(),unit({staggerThresholds:[70]})]);
  assert.equal(of(staggered,'stagger').length,1);
  assert.equal(of(staggered,'counter').length,0);
  const blocked=run([incoming,counter],[unit(),unit()],{canReach:()=>false});
  assert.deepEqual(blocked.events,[{kind:'blocked',actor:0}]);
  const calls=[];
  const noReply=run([incoming,counter],[unit(),unit()],
    {canReach:(i,j)=>{calls.push([i,j]);return i===0;}});
  assert.deepEqual(calls,[[0,1],[1,0]]);
  assert.deepEqual(noReply.events.map(e=>e.kind),['hit','hit','blocked']);
});

test('Guard genera Shield antes de atacar, cubre el mínimo y deja pasar el excedente', () => {
  const guard={kind:'guard',basePower:6,coins:[0]};
  const r=run([attack(4,[0,0]),guard],[unit(),unit({staggerThresholds:[98]})]);
  assert.deepEqual(r.events.map(e=>e.kind),['shield','hit','hit','stagger']);
  assert.deepEqual(of(r,'hit').map(e=>[e.shieldLoss,e.hpLoss,e.shield]),[[4,0,2],[2,2,0]]);
  const small=run([attack(40,[0]),guard],[unit(),unit({damageTakenPct:-100,staggerThresholds:[99]})]);
  assert.deepEqual(small.events.map(e=>e.kind),['shield','hit','shield-expired']);
  assert.equal(of(small,'hit')[0].damage,1);
  assert.equal(small.actors[1].hp,30);
  const after=run([attack(4,[0]),wait],small.actors);
  assert.equal(after.actors[1].hp,29);
});

test('Evade gana empates, evita el evento de impacto y se cancela al primer fallo', () => {
  const evade={kind:'evade',basePower:4,coins:[2]};
  const samples=[0.9,0.9,0.1,0.9,0.9];
  const r=run([attack(4,[3,3,0]),evade],[unit(),unit()],{rng:()=>samples.shift()});
  assert.deepEqual(samples,[]);
  assert.deepEqual(r.events.map(e=>e.kind),['evade','evade','hit','hit']);
  assert.deepEqual(of(r,'evade').map(e=>[e.evadePower,e.attackPower,e.avoided]),[[4,4,true],[4,7,false]]);
  assert.deepEqual(of(r,'hit').map(e=>e.index),[1,2]);
  assert.equal(r.actors[1].hp,16);
  const all=run([attack(0,[0,0]),evade]);
  assert.equal(of(all,'hit').length,0);
  assert.equal(all.actors[1].hp,30);
});

test('defensas básicas no tiran sin ataque válido y usan ventaja positiva DF/OF', () => {
  for(const kind of ['guard','evade']){
    const defense={kind,basePower:4,coins:[0]};
    const actors=[unit(),unit({defenseLevel:16})];
    assert.deepEqual(run([wait,defense],actors,{rng:()=>assert.fail('sin ataque')}).events,[]);
    const r=run([attack(6,[0]),defense],actors);
    assert.equal(r.events[0].bonus,2);
    assert.equal(r.actors[1].hp,30);
    assert.equal(of(run([attack(6,[0]),defense],actors,{canReach:()=>false}),'hit').length,0);
  }
});

test('Unbreakable se vuelve a tirar después de toda la habilidad ganadora y conserva el signo', () => {
  const red={...attack(2,[9,-5]),unbreakable:[0,1]};
  const samples=[.9,.9,.9,.9,.9,.9,.1,.1];
  const r=run([attack(8,[0]),red],[unit(),unit()],{rng:()=>samples.shift()});
  assert.deepEqual(samples,[]);
  assert.deepEqual(r.events.map(e=>e.kind),['clash','clash','win','hit','cracked-response','hit','hit']);
  assert.deepEqual(of(r,'clash').map(e=>[e.lost,e.cracked]),[[0,true],[1,true]]);
  assert.deepEqual(of(r,'hit').slice(1).map(e=>[e.index,e.heads,e.value,e.power,e.cracked]),
    [[0,true,1,3,true],[1,true,-1,2,true]]);
  for(const defender of [unit({hp:5}),unit({staggerThresholds:[85]})]){
    const interrupted=run([attack(8,[0]),red],[unit(),defender]);
    assert.equal(of(interrupted,'cracked-response').length,0);
  }
});

test('el ganador no recupera una Unbreakable agrietada durante el choque', () => {
  const red={...attack(2,[6,6]),unbreakable:[0,1]};
  const samples=[.9,.9,.9,.1,.9,.1];
  const r=run([red,attack(5,[0])],[unit(),unit()],{rng:()=>samples.shift()});
  assert.deepEqual(samples,[]);
  assert.deepEqual(of(r,'hit').map(e=>[e.index,e.value,e.cracked]),[[1,6,false]]);
  assert.equal(of(r,'cracked-response').length,0);
  assert.throws(()=>preview({...red,unbreakable:[0,0]}),/Acción Moon inválida/);
});

test('Clashable Counter intercepta y solo responde tras perder si tiene una moneda agrietada', () => {
  const counter={kind:'clashable-counter',basePower:5,coins:[0]};
  const won=run([attack(6,[0]),counter],[unit(),unit({offenseLevel:16})]);
  assert.deepEqual(won.events.map(e=>[e.kind,e.actor]),
    [['counter-clash',1],['clash',undefined],['win',1],['hit',1]]);
  const incoming=attack(8,[0]);
  assert.equal(of(run([incoming,counter]),'hit').length,1);
  const lost=run([incoming,{...counter,unbreakable:[0]}]);
  assert.deepEqual(lost.events.map(e=>e.kind),['counter-clash','clash','win','hit','cracked-response','hit']);
  assert.equal(of(lost,'counter').length,0);
  assert.deepEqual(run([wait,counter]).events,[]);
});

const clashGuard=(basePower,coin=8)=>({kind:'clashable-guard',basePower,coins:[coin]});
test('Clashable Guard perdedora relanza antes del ataque; reduce Poder, no daño ni Shield', () => {
  const samples=[.9,.9,.9,.1,.1,.1,.1,.1];
  const actors=[unit({hp:100,maxHp:100}),unit({hp:100,maxHp:100,defenseLevel:16})];
  const r=run([attack(20,[3,3,3]),clashGuard(3)],actors,{rng:()=>samples.shift()});
  assert.deepEqual(samples,[]);
  assert.deepEqual(r.events.map(e=>e.kind),['guard-clash','clash','win','guard-reroll','hit','hit','hit']);
  assert.deepEqual(r.events[1].powers,[20,13]);
  assert.deepEqual(r.events[3].flips,[{index:0,heads:true,value:1,power:4}]);
  assert.deepEqual(of(r,'hit').map(e=>[e.rawPower,e.power,e.damage,e.shieldLoss]),[[23,19,15,0],[26,22,18,0],[29,25,20,0]]);
  assert.equal(r.actors[1].hp,47);
  const later=run([attack(20,[0]),wait],r.actors);
  assert.equal(of(later,'hit')[0].power,20);
});

test('Clashable Guard cambia de cara y mantiene el mínimo si agota el Poder entrante', () => {
  const actors=[unit(),unit({defenseLevel:16})];
  // Se gana contra la cruz de Guardia por 1; en la nueva tirada cara suma 1.
  let samples=[.9,.9,.1,.9];
  const r=run([attack(6,[0]),clashGuard(3)],actors,{rng:()=>samples.shift()});
  assert.equal(of(r,'guard-reroll')[0].reduction,4);
  assert.equal(of(r,'hit')[0].power,2);
  samples=[.1,.1,.9,.9];
  const small=run([attack(3,[20]),clashGuard(6)],actors,{rng:()=>samples.shift()});
  assert.equal(of(small,'guard-reroll')[0].reduction,6);
  assert.deepEqual(of(small,'hit').map(e=>[e.power,e.damage,e.hpLoss]),[[-3,1,1]]);
});

test('Clashable Guard gana sin impacto; el umbral sube en HP y persiste', () => {
  const attacker=Object.freeze(unit({maxHp:200,hp:155,staggerThresholds:Object.freeze([70,40])}));
  const r=run([attack(5,[0]),clashGuard(10)],[attacker,unit()]);
  assert.deepEqual(r.events.map(e=>e.kind),['guard-clash','clash','win','stagger-raise']);
  assert.equal(r.actors[0].hp,155);
  assert.equal(r.actors[0].staggerRaiseHp,10);
  assert.equal(attacker.staggerRaiseHp,undefined);
  const later=run([wait,attack(5,[0])],r.actors);
  assert.equal(later.actors[0].hp,150);
  assert.deepEqual(of(later,'stagger')[0].thresholdsHp,[150]);
});

test('Clashable Guard solo causa Stagger al subir por encima del HP; impide réplica agrietada', () => {
  const incoming={...attack(5,[0]),unbreakable:[0]};
  const actions=[incoming,clashGuard(10)];
  const actor=hp=>unit({hp,maxHp:200,staggerThresholds:[70]});
  const equal=run(actions,[actor(150),unit()]);
  assert.equal(of(equal,'stagger').length,0);
  assert.deepEqual(equal.events.map(e=>e.kind),['guard-clash','clash','win','stagger-raise','cracked-response','hit']);
  const crossed=run(actions,[actor(149),unit()]);
  assert.deepEqual(crossed.events.map(e=>e.kind),['guard-clash','clash','win','stagger-raise','stagger']);
  assert.deepEqual(crossed.actors.map(a=>a.hp),[149,30]);
  assert.equal(crossed.actors[0].staggerRounds,1);
  const spent=run(actions,[{...actor(149),staggerCrossed:1},unit()]);
  assert.equal(of(spent,'stagger-raise').length,0);
  assert.equal(of(spent,'cracked-response').length,1);
});

test('Clashable Guard no tira sin un ataque válido ni fuera del alcance de respuesta', () => {
  const guard=clashGuard(20);
  const rng=()=>assert.fail('no debe tirar');
  assert.deepEqual(run([wait,guard],undefined,{rng}).events,[]);
  assert.deepEqual(run([attack(5,[0]),guard],undefined,{rng,canReach:()=>false}).events,[{kind:'blocked',actor:0}]);
  const oneWay=run([attack(5,[0]),guard],undefined,{canReach:i=>i===0});
  assert.deepEqual(oneWay.events.map(e=>e.kind),['hit']);
  assert.throws(()=>preview({...guard,coins:[1,1]}),/Acción Moon inválida/);
});


test('Clashable Counter usa OF para el choque; Clashable Guard conserva DF', () => {
  const incoming=attack(10,[0]);
  const highOF=unit({offenseLevel:16,defenseLevel:10});
  const highDF=unit({offenseLevel:10,defenseLevel:16});
  const assertClash=(move,actor,powers,winner)=>{
    const result=run([incoming,move],[unit(),actor]);
    assert.deepEqual(of(result,'clash')[0].powers,powers);
    assert.equal(of(result,'win')[0].actor,winner);
    return result;
  };
  const counter={kind:'clashable-counter',basePower:9,coins:[0]};
  const win=assertClash(counter,highOF,[10,11],1);
  assert.equal(of(win,'hit')[0].breakdown.delta,6);
  assertClash(counter,highDF,[10,9],0);
  assertClash(clashGuard(9,0),highOF,[10,9],0);
  assertClash(clashGuard(9,0),highDF,[10,11],1);
});
