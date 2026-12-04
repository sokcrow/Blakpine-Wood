'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat'),M=require(d+'fh-dnd-movement-feats'),P=require(d+'fh-dnd-participants'),F=require(d+'fh-dnd-creator-model'),R=require(d+'fh-dnd-rules-strings'),S=require(d+'fh-dnd-sheet'),Save=require(d+'fh-dnd-save-adapter');
const {input}=require('./dnd-progression.test.cjs');
const at=x=>({floor:0,x:x*.3048,z:.7}),ok=()=>true;
function make(withFeat=true){
 const b=input('fighter',8,'champion');b.equipmentMode=undefined;b.weaponId='longbow';b.shield=false;b.armorId='chain';
 if(withFeat){
  b.progression.advancements[4]={kind:'feat',feat:{id:'athlete',choices:{ability:'str'}}};
  b.progression.advancements[8]={kind:'feat',feat:{id:'skulker',choices:{}}};
 }
 const s=B.initialState(F.create(b,R).character);
 const t=P.place(s,{id:'ogre',species:'ogre',relation:'hostile',position:at(30)},{canOccupy:ok});
 return P.start(t,'initial',{rollInitiative:false});
}
test('Atleta gasta 5 ft para levantarse; trepar cuesta sólo distancia, sin quitar terreno difícil',()=>{
 const normal=make(false),f=make();
 normal.player.conditions=['prone'];f.player.conditions=['prone'];
 a.equal(M.stand(normal).cost,15);a.equal(M.stand(f).cost,5);
 const n=M.changeGround(M.stand(normal).state,at(0),true,'climbGround'),m=M.changeGround(M.stand(f).state,at(0),true,'climbGround');
 M.record(n,at(0),at(5));M.record(m,at(0),at(5));
 a.equal(M.budget(n).used,25);a.equal(M.budget(m).used,10);
 a.equal(m.creatureTurns.tacticalMovement.run,0);
 const rough=M.changeGround(m,at(0),true);M.record(rough,at(0),at(5));a.equal(M.budget(rough).used,20);
});
test('Atleta usa una carrera medida de 5 ft y paga su salto; sin dote necesita 10 ft',()=>{
 const f=make(),normal=make(false);normal.difficultGround=[{floor:0,x:55,z:55}];
 M.record(f,at(0),at(5));M.record(normal,at(0),at(5));
 const req={from:at(5),kind:'long',dx:1,dz:0,feet:11,clear:ok,occupy:ok,confirmed:true};
 const run=M.jump(f,req);a.equal(run.running,true);a.equal(M.budget(run.state).used,16);
 a.throws(()=>M.jump(normal,req),/parado/);
 a.throws(()=>M.jump(f,{...req,occupy:()=>false}),/ocupado/);
 a.throws(()=>M.jump(f,{...req,dx:0,dz:1}),/parado/);
 const high=M.jump(f,{...req,kind:'high',feet:4});a.equal(high.running,true);a.deepEqual(high.to,at(5));
 a.equal(M.budget(high.state).used,9);
});
test('Merodeador conserva posición al fallar a distancia, no en impacto o fallo cuerpo a cuerpo',()=>{
 const s=make();s.player.hiddenFrom={ids:['ogre'],score:15};
 a.equal(B.attackRollFlags(s.player,s.actors.ogre).advantage,true);
 B.reveal(s.player,{ranged:true,hit:false,targetId:'ogre'});a.equal(B.hiddenFrom(s.player,'ogre'),true);
 a.equal(B.hiddenFrom(Save.migrate(s,s.player).player,'ogre'),true);
 B.reveal(s.player,{ranged:true,hit:true});a.equal(B.hiddenFrom(s.player,'ogre'),false);
 s.player.hiddenFrom={ids:['ogre'],score:15};B.reveal(s.player,{ranged:true,hit:false,targetId:'another'});a.equal(B.hiddenFrom(s.player,'ogre'),false);
 s.player.hiddenFrom={ids:['ogre'],score:15};B.reveal(s.player,{hit:false});a.equal(B.hiddenFrom(s.player,'ogre'),false);
});
test('La luz tenue no penaliza Percepción visual de Merodeador; niebla ligera sí',()=>{
 const m=make().player,n=make(false).player;
 a.equal(S.testFlags(m,'skill','perception',{visualLight:'dim'}).disadvantage,false);
 a.equal(S.testFlags(n,'skill','perception',{visualLight:'dim'}).disadvantage,true);
 a.equal(S.testFlags(m,'skill','perception',{visualLight:'light-obscure'}).disadvantage,true);
 a.equal(S.testFlags(n,'skill','medicine',{visualLight:'dim'}).disadvantage,false);
});
