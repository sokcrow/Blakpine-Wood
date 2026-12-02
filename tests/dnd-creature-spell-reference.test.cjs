'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const traits=require('../juego/rules/dnd/fh-dnd-creature-trait-data.js');
const catalog=require('../juego/rules/dnd/fh-dnd-content-2014.js');
const names=require('../juego/rules/dnd/fh-dnd-content-strings.js').spellNames;
const descriptions=require('../juego/rules/dnd/fh-dnd-creature-spell-reference.js');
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
