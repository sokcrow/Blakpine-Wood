const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat.js'),S=require(d+'fh-dnd-sheet.js'),F=require(d+'fh-dnd-movement-feats.js');
function state(speedFt=30){
 const p=S.createCharacter({name:'Exploradora',classId:'ranger',level:3,abilities:{str:12,dex:16,con:12,int:10,wis:14,cha:8},hp:24,armorClass:14,speedFt,
  hitDice:{sides:10,total:3,available:3},attacks:[{id:'bow',name:'Arco',ability:'dex',proficient:true,damageDie:8,damageCount:1,damageType:'piercing',rangeFt:150}]});
 return B.initialState(p);
}
const at={floor:0,x:1,z:1};
test('30 ft es el 100 % y la velocidad escala proporcionalmente',()=>{
 a.equal(F.BASE_FT,30);
 a.equal(F.explorationScale(state(30),at),1);
 a.equal(F.explorationScale(state(25),at),25/30);
 a.equal(F.explorationScale(state(35),at),35/30);
 const s=state(30);s.player.longstride={expires:60};a.equal(F.explorationScale(s,at),40/30);
});
test('terreno difícil, arrastrarse y trepar dividen el avance; Libertad de movimiento ignora el difícil',()=>{
 let s=F.changeGround(state(30),at,true);a.equal(F.explorationScale(s,at),.5);
 a.equal(F.explorationScale(s,{floor:0,x:4,z:4}),1);
 s.player.conditions=['prone'];a.equal(F.explorationScale(s,at),1/3);
 s=F.changeGround(state(30),at,true,'climbGround');a.equal(F.explorationScale(s,at),.5);
});
test('agarrado, restringido o agotamiento 5 detienen; agotamiento 2 reduce a la mitad',()=>{
 let s=state(30);s.player.conditions=['grappled'];a.equal(F.explorationScale(s,at),0);
 s=state(30);s.player.exhaustion=2;a.equal(F.explorationScale(s,at),.5);
 s.player.exhaustion=5;a.equal(F.explorationScale(s,at),0);
});
test('en Rondas el terreno se cobra con el presupuesto de pies, no dos veces',()=>{
 const s=F.changeGround(state(30),at,true);s.creatureTurns={version:1,order:['player'],at:0,round:1,active:true};
 a.equal(F.explorationScale(s,at),1);
});
