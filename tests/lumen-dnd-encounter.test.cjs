'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const B=require('../juego/rules/dnd/fh-dnd-combat'),S=require('../juego/rules/dnd/fh-dnd-sheet');
const M=require('../juego/rules/dnd/fh-dnd-participants');

test('El resultado real de Taberna se proyecta sin ficha, relaciones ni notas; el reenvío es idempotente',async()=>{
 const {projectEncounter,nextEncounter,decodeEncounter}=await import('../portal/dnd-encounter.js');
 const p=S.createPilot();p.features.feats=[{id:'tavern-brawler'}];p.abilities.str=16;
 const here={floor:0,x:3,z:3};
 const first=M.start(M.place(B.initialState(p),{id:'enemy',species:'goblin',relation:'neutral',position:{...here,z:4.524}},{canOccupy:()=>true}),'start');
 const base=nextEncounter(null,0,projectEncounter(first));
 first.creatureTurns.tavernTarget='enemy';
 first.bestiary={entries:{private:{notes:'no debe copiarse'}}};
 const dice=[.9,.15];
 const after=M.attempt(first,{targetId:'enemy',position:here,mode:'bonus',freeHand:true,opponentSkill:'athletics',random:()=>dice.shift()});
 const shared=projectEncounter(after);assert.equal(shared.creatures[0].grappled,true);
 assert.equal(shared.creatures[0].hp,7);
 const row=nextEncounter(base,1,shared);assert.equal(row.revision,2);
 assert.deepEqual(decodeEncounter(row),{revision:2,state:shared});
 assert.equal(nextEncounter(row,1,shared),null);
 assert.throws(()=>nextEncounter(row,2,projectEncounter(first)),/DND_ENCOUNTER_STALE/);
 assert.throws(()=>nextEncounter(row,1,{...shared,engineRevision:shared.engineRevision+1}),/DND_ENCOUNTER_STALE/);
 assert.doesNotMatch(row.snapshot,/notes|relation|features|inventory|abilities|bestiary/);
 assert.equal(decodeEncounter({...row,engineRevision:100}),null);
});
