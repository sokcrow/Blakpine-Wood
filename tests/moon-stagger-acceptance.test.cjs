'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {resolveRound, coinDamage} = require('../juego/rules/moon-system/fh-moon-duel.js');

const unit = (patch={}) => ({
  maxHp:100, hp:100, sp:0, offenseLevel:10, defenseLevel:10, ...patch
});
const attack = (power, n=2) => ({kind:'attack', basePower:power, coins:Array(n).fill(1)});
const wait = {kind:'wait'};
const defender = (patch={}) => unit({hp:80, staggerThresholds:[70,45], ...patch});
const resolve = (actors, actions, rng=()=>0.9) => resolveRound({actors, actions, canReach:()=>true, rng});
const hp = result => result.events.filter(e=>e.kind==='hit').map(e=>e.hp);

test('la próxima moneda de la misma técnica lee la nueva vulnerabilidad física', () => {
  const result = resolve([unit(), defender()], [attack(10), wait]);
  assert.deepEqual(hp(result), [70,50]);
  assert.deepEqual(result.events.map(e=>e.kind), ['hit','stagger','hit']);
});
test('el daño absorbido no cruza un umbral de HP', () => {
  const guard = {kind:'guard', basePower:10, coins:[1]};
  const result = resolve([unit(), defender()], [attack(10), guard]);
  assert.deepEqual(hp(result), [80,70]);
  assert.deepEqual(result.events.map(e=>e.kind), ['guard','hit','hit','stagger']);
});
test('un segundo umbral renueva Stagger sin recuperación intermedia', () => {
  const result = resolve([unit(), defender({hp:60, staggerCrossed:1,staggerRounds:1})],
    [attack(20,1), attack(8,1)]);
  assert.deepEqual(result.events.map(e=>e.kind), ['stagger-skip','hit','stagger']);
  assert.equal(result.actors[1].staggerRounds, 1);
  assert.equal(result.actors[1].staggerCrossed, 2);
});

test('tipo físico y afinidad se leen por separado; cero no equivale a un valor ausente', () => {
  const move = { ...attack(20,1), damageType:'corte', affinity:'ira' };
  const target = unit({
    physicalResistances:Object.freeze({corte:0.5,contusion:2}),
    affinityResistances:Object.freeze({ira:1.5,orgullo:0})
  });
  const powers = [move,{...move,damageType:'perforacion'},{...move,affinity:'orgullo'},
    {...move,affinity:'ausente'}].map(action => hp(resolve([unit(), target], [action, wait]))[0]);
  assert.deepEqual(powers,[75,70,95,85]);
  assert.equal(coinDamage(30,15,10,2),36);
  assert.equal(coinDamage(30,15,10,2,{physicalRes:0.5,affinityRes:1.5}),44);
  const zeroPhysical = {...target,physicalResistances:{corte:0},affinityResistances:{}};
  assert.deepEqual(hp(resolve([unit(),zeroPhysical],[move,wait])),[90]);
});

test('los tres niveles de Stagger sustituyen solo lo físico y al recuperarse se restaura', () => {
  const move = {...attack(20,1),damageType:'corte',affinity:'ira'};
  const hits = [1,2,3].map(level => {
    const target = defender({
      hp:195-20*level,maxHp:200,staggerThresholds:[90,80,70],staggerCrossed:level,staggerRounds:1,
      physicalResistances:{corte:0.5},affinityResistances:{ira:1.5}
    });
    const result = resolve([unit(),target],[move,wait]);
    const recovered = resolve(result.actors,[move,wait]);
    assert.equal(result.events.find(e=>e.kind==='hit').breakdown.affinity,0.5);
    if(level===3) assert.equal(recovered.events.find(e=>e.kind==='hit').damage,25);
    return result.events.find(e=>e.kind==='hit').damage;
  });
  assert.deepEqual(hits,[50,60,70]);
});

test('valida entradas y ni el poder ni el multiplicador negativo producen daño positivo', () => {
  const move = {...attack(10,1), damageType:'corte',affinity:'ira'};
  const target = unit({defenseLevel:100,physicalResistances:{corte:0},affinityResistances:{ira:0}});
  assert.deepEqual(hp(resolve([unit(),target],[move,wait])),[100]);
  assert.deepEqual(hp(resolve([unit(),target],[{...move,basePower:0,coins:[-5]},wait],()=>0.1)),[100]);
  for(const value of [-1,Infinity,'0',4]) {
    const bad = unit({physicalResistances:{corte:value}});
    assert.throws(()=>resolve([unit(),bad],[move,wait]),/Duelo Moon inválido/);
  }
  assert.throws(()=>resolve([unit(),unit()],[{...move,affinity:[]},wait]),/Duelo Moon inválido/);
});
