'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const traits=require('../juego/rules/dnd/fh-dnd-creature-trait-data.js');
const catalog=require('../juego/rules/dnd/fh-dnd-content-2014.js');
const names=require('../juego/rules/dnd/fh-dnd-content-strings.js').spellNames;
const {effects:descriptions,forCreature}=require('../juego/rules/dnd/fh-dnd-creature-spell-reference.js');
test('La consulta de las criaturas cubre todos sus conjuros SRD sin entradas inventadas',()=>{
 const spellLists=Object.values(traits).flatMap(rows=>rows.flatMap(t=>t.spellcasting?[t.spellcasting]:[]));
 assert.ok(spellLists.length>=36);
 const ids=[...new Set(spellLists.flatMap(row=>row.spells.map(s=>s.id)))].sort();
 assert.deepEqual(Object.keys(descriptions).sort(),ids);
 for(const id of ids){assert.ok(catalog.spells[id],id);assert.ok(names[id],id);assert.ok(descriptions[id].length>40,id);}
 assert.match(descriptions.fireball,/Destreza.*8d6 de fuego/);
 assert.match(descriptions['cure-wounds'],/1d8.*recupera|recupera 1d8/);
 assert.match(descriptions['faerie-fire'],/ventaja/);
});

test('Cada conjuro tiene nivel, tiempo, disponibilidad y resolución legibles sin DOM',()=>{
 const timing=new Set(['action','bonus','reaction','casting']);
 const all=Object.entries(traits).filter(([,list])=>Array.isArray(list)).flatMap(([creature,records])=>{
  const rows=forCreature(creature);
  assert.equal(rows.length,records.flatMap(t=>t.spellcasting?.spells||[]).length);
  return rows;
 });
 assert.equal(all.length,313);
 for(const row of all){
  assert.equal(row.level,catalog.spells[row.id].level,row.id);
  assert.ok(timing.has(row.timing.kind)&&row.timing.amount>0,row.id);
  assert.ok(['at-will','per-day','slots'].includes(row.usage.type),row.id);
  assert.notEqual(row.resolution.kind,'unknown',row.id);
  assert.ok(Object.isFrozen(row)&&Object.isFrozen(row.resolution),row.id);
 }
 const pick=(creature,spell)=>forCreature(creature).find(row=>row.id===spell);
 assert.deepEqual(pick('acolyte','sacred-flame').resolution,{kind:'save',save:{ability:'dex',dc:12,trigger:'initial'}});
 assert.deepEqual(pick('acolyte','cure-wounds').resolution,{kind:'healing',dice:'1d8',modifier:2});
 assert.equal(pick('acolyte','cure-wounds').usage.count,3);
 assert.equal(pick('acolyte','sanctuary').timing.kind,'bonus');
 assert.equal(pick('acolyte','sanctuary').resolution.save.trigger,'incoming-attack');
 assert.equal(pick('mage','fire-bolt').resolution.attack.bonus,6);
 assert.deepEqual(pick('mage','counterspell').resolution.check,{ability:'int',modifier:3,dcBase:10,dcVariable:'target-spell-level',trigger:'above-slot-level'});
 assert.equal(pick('mage','counterspell').timing.kind,'reaction');
 assert.equal(pick('mage','fireball').resolution.save.dc,14);
 assert.equal(pick('mage','magic-missile').resolution.kind,'automatic-damage');
 assert.equal(pick('drow','faerie-fire').resolution.save.dc,11);
 assert.equal(pick('drow','faerie-fire').usage.times,1);
 assert.equal(pick('drider','dancing-lights').level,0,'es truco según el catálogo');
 assert.equal(pick('drider','dancing-lights').usage.type,'at-will');
 assert.deepEqual(pick('deva','raise-dead').timing,{kind:'casting',amount:1,unit:'hour'});
 assert.equal(pick('deva','raise-dead').resolution.kind,'revival');
 assert.equal(pick('cloud-giant','telekinesis').resolution.kind,'contest');
 assert.equal(pick('cloud-giant','telekinesis').resolution.check.opposedAbility,'str');
 assert.equal(pick('priest','spirit-guardians').resolution.save.ability,'wis');
 assert.equal(pick('glabrezu','power-word-stun').resolution.hpMaximum,150);
 assert.deepEqual(forCreature('not-a-creature'),[]);
});
