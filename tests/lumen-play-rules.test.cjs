// Run against a disposable Firestore emulator, never production.
const {test}=require('node:test'),fs=require('node:fs');
const assert=require('node:assert/strict');
test('Reglas reales: sólo el DM publica; invitado inscrito lee la versión actual; expulsado y externo no acceden',{
 skip:!process.env.FIRESTORE_EMULATOR_HOST,timeout:90000
},async()=>{
 const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
 const sdk=require('firebase/firestore');
 const env=await initializeTestEnvironment({projectId:'demo-lumen-play',firestore:{rules:fs.readFileSync('firestore.rules','utf8')}});
 const cid='a'.repeat(20),roomId='A'.repeat(32),rid='11111111-1111-4111-a111-111111111111';
 const path=(db,...p)=>sdk.doc(db,'campaigns',cid,...p),dm=env.authenticatedContext('dm').firestore(),guest=env.authenticatedContext('guest').firestore();
 const outsider=env.authenticatedContext('outsider').firestore(),removed=env.authenticatedContext('removed').firestore(),anonymous=env.unauthenticatedContext().firestore();
 try{
  await env.withSecurityRulesDisabled(async c=>{
   const db=c.firestore();
   await sdk.setDoc(path(db),{ownerId:'dm',ruleset:'legacy',status:'active'});
   for(const who of ['guest','removed']){
    await sdk.setDoc(path(db,'members',who),{userId:who,status:who==='removed'?'removed':'active'});
    await sdk.setDoc(path(db,'lobbyParticipants',who),{userId:who,roomId,state:'joined'});
   }
  });
  const chunk=path(dm,'worldReleases',rid,'chunks','0');
  await assertSucceeds(sdk.setDoc(chunk,{data:'e30='}));
  await assertFails(sdk.setDoc(chunk,{data:'AAAA'})); // Staged chunks cannot be overwritten either.
  await assertFails(sdk.setDoc(path(guest,'worldReleases',rid,'chunks','1'),{data:'e30='}));
  await assertFails(sdk.setDoc(path(dm,'worldReleases',rid,'chunks','256'),{data:'e30='}));
  await assertFails(sdk.setDoc(path(dm,'worldReleases',rid,'chunks','1'),{data:'A'.repeat(262145)}));
  const manifest={formatVersion:1,ownerUid:'dm',cartridgeId:rid,revision:1,mapId:rid,mapName:'Mapa',chunkCount:1,byteLength:2,sha256:'a'.repeat(64),createdAt:sdk.serverTimestamp()};
  const batch=sdk.writeBatch(dm);
  batch.set(path(dm,'lobby','current'),{hostId:'dm',roomId,status:'waiting',openedAt:sdk.serverTimestamp(),updatedAt:sdk.serverTimestamp()});
  batch.set(path(dm,'worldReleases',rid),manifest);
  batch.set(path(dm,'playSession','current'),{releaseId:rid,roomId,status:'open',updatedAt:sdk.serverTimestamp()});
  await assertSucceeds(batch.commit());
  await assertSucceeds(sdk.getDocFromServer(path(guest,'worldReleases',rid)));
  await assertSucceeds(sdk.getDocFromServer(path(guest,'worldReleases',rid,'chunks','0')));
  for(const db of [outsider,removed,anonymous]){
   await assertFails(sdk.getDocFromServer(path(db,'worldReleases',rid)));
   await assertFails(sdk.getDocFromServer(path(db,'worldReleases',rid,'chunks','0')));
  }
  await assertFails(sdk.updateDoc(path(guest,'playSession','current'),{releaseId:crypto.randomUUID(),updatedAt:sdk.serverTimestamp()}));
  await assertFails(sdk.updateDoc(path(dm,'worldReleases',rid),{revision:2}));
  await assertFails(sdk.setDoc(path(dm,'worldReleases',rid,'chunks','1'),{data:'e30='}));
  await assertFails(sdk.getDocs(sdk.collection(guest,'campaigns',cid,'worldReleases')));
  const next=crypto.randomUUID();
  await assertSucceeds(sdk.setDoc(path(dm,'worldReleases',next,'chunks','0'),{data:'e30='}));
  await assertSucceeds(sdk.setDoc(path(dm,'worldReleases',next),manifest));
  await assertFails(sdk.getDocFromServer(path(guest,'worldReleases',next,'chunks','0')));
  await assertSucceeds(sdk.updateDoc(path(dm,'lobby','current'),{status:'closed',updatedAt:sdk.serverTimestamp()}));
  await assertFails(sdk.getDocFromServer(path(guest,'worldReleases',rid,'chunks','0')));
  await assertSucceeds(sdk.getDocFromServer(path(dm,'worldReleases',rid,'chunks','0')));
 }finally{await env.cleanup();}
});
test('Protocolo real en Firestore: DM e invitado reciben el mapa de 7 MiB idéntico y la expulsión cierra la sesión',{
 skip:!process.env.FIRESTORE_EMULATOR_HOST,timeout:90000
},async()=>{
 const {initializeTestEnvironment}=require('@firebase/rules-unit-testing'),sdk=require('firebase/firestore');
 const {playStore}=await import('../portal/play-session.js'),cartridges=await import('../portal/cartridge.js');
 const env=await initializeTestEnvironment({projectId:'demo-lumen-play',firestore:{rules:fs.readFileSync('firestore.rules','utf8')}});
 const cid='b'.repeat(20),dm=env.authenticatedContext('dm').firestore(),guest=env.authenticatedContext('guest').firestore();
 const context={uid:'dm',ownerUid:'dm',campaignId:cid,rulesetId:'legacy',status:'active'};
 const project=require('./helpers/lumen-large-map.cjs')(true),validate=p=>assert.equal(p.schema,'forest-horror-map-v1');
 let stop=()=>{};
 try{
  await env.withSecurityRulesDisabled(async c=>sdk.setDoc(sdk.doc(c.firestore(),'campaigns',cid),{ownerId:'dm',ruleset:'legacy',status:'active',name:'Prueba'}));
  const doc=cartridges.changeMap(cartridges.createCartridge(context),context,validate,{name:'120 × 120',project,expectedRevision:1});
  const dmStore=playStore(sdk,dm,()=> 'dm');
  await dmStore.publish(doc.cartridge,context,doc.mapId,validate);
  const host=await dmStore.load(cid,validate);
  assert.ok(host.manifest.chunkCount>8);
  await env.withSecurityRulesDisabled(async c=>{
   const db=c.firestore();
   await sdk.setDoc(sdk.doc(db,'campaigns',cid,'members','guest'),{userId:'guest',role:'member',status:'active',joinedAt:sdk.Timestamp.now(),inviteCode:'test',removedAt:null});
   await sdk.setDoc(sdk.doc(db,'campaigns',cid,'lobbyParticipants','guest'),{userId:'guest',state:'joined',roomId:host.session.roomId});
  });
  const guestStore=playStore(sdk,guest,()=> 'guest'),player=await guestStore.load(cid,validate);
  assert.deepEqual(player.payload.project,project);assert.deepEqual(player.payload,host.payload);
  const invalid=new Promise(resolve=>{stop=guestStore.watch(cid,player.context,player.session,resolve);});
  await sdk.updateDoc(sdk.doc(dm,'campaigns',cid,'members','guest'),{status:'removed',removedAt:sdk.serverTimestamp()});
  let timer;try{await Promise.race([invalid,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('watch timeout')),5000);})]);}finally{clearTimeout(timer);}
  await assert.rejects(()=>guestStore.load(cid,validate),/PLAY_ACCESS|permission/i);
 }finally{stop();await env.cleanup();}
});

test('Reglas reales: DM e invitado D&D cargan la misma versión y conservan su reglamento',{
 skip:!process.env.FIRESTORE_EMULATOR_HOST,timeout:90000
},async()=>{
 const {initializeTestEnvironment,assertFails}=require('@firebase/rules-unit-testing'),sdk=require('firebase/firestore');
 const {playStore}=await import('../portal/play-session.js'),cartridges=await import('../portal/cartridge.js');
 const env=await initializeTestEnvironment({projectId:'demo-lumen-play',firestore:{rules:fs.readFileSync('firestore.rules','utf8')}});
 const cid='d'.repeat(20),dm=env.authenticatedContext('dm').firestore(),guest=env.authenticatedContext('guest').firestore();
 const outsider=env.authenticatedContext('outsider').firestore(),context={uid:'dm',ownerUid:'dm',campaignId:cid,rulesetId:'dnd',status:'active'};
 const project=JSON.parse(fs.readFileSync('forest-horror/maps/DEMO_DnD_Iluminacion.json')),validate=p=>assert.equal(p.schema,'forest-horror-map-v1');
 let stop=()=>{};
 try{
  const ref=(db,...p)=>sdk.doc(db,'campaigns',cid,...p);
  await env.withSecurityRulesDisabled(async c=>sdk.setDoc(ref(c.firestore()),{ownerId:'dm',ruleset:'dnd',status:'active',name:'Prueba D&D'}));
  const d=cartridges.changeMap(cartridges.createCartridge(context),context,validate,{name:'Mapa D&D',project,expectedRevision:1});
  const dmStore=playStore(sdk,dm,()=> 'dm'),guestStore=playStore(sdk,guest,()=> 'guest');
  const release=await dmStore.publish(d.cartridge,context,d.mapId,validate),host=await dmStore.load(cid,validate);
  await assert.rejects(()=>guestStore.load(cid,validate),/PLAY_ACCESS|permission/i);
  await assertFails(sdk.getDocFromServer(ref(outsider,'worldReleases',release)));
  await env.withSecurityRulesDisabled(async c=>{
   const db=c.firestore();
   await sdk.setDoc(ref(db,'members','guest'),{userId:'guest',status:'active'});
   await sdk.setDoc(ref(db,'lobbyParticipants','guest'),{userId:'guest',state:'joined',roomId:host.session.roomId});
  });
  const pc=await guestStore.load(cid,validate);
  assert.equal(pc.context.rulesetId,'dnd');assert.equal(pc.manifest.rulesetId,'dnd');
  assert.deepEqual(pc.payload,host.payload);assert.deepEqual(pc.payload.project,project);
  await assertFails(sdk.updateDoc(ref(guest,'playSession','current'),{releaseId:crypto.randomUUID(),updatedAt:sdk.serverTimestamp()}));
  const invalid=new Promise(resolve=>{stop=guestStore.watch(cid,pc.context,pc.session,resolve);});
  await sdk.updateDoc(ref(dm,'lobby','current'),{status:'closed',updatedAt:sdk.serverTimestamp()});
  let timer;try{await Promise.race([invalid,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('watch timeout')),5000);})]);}finally{clearTimeout(timer);}
  await assert.rejects(()=>guestStore.load(cid,validate),/PLAY_ACCESS|PLAY_CLOSED|permission/i);
 }finally{stop();await env.cleanup();}
});

test('Dos clientes D&D: el invitado observa el agarre de Taberna publicado por el DM, reabre y pierde acceso al cerrar',{
 skip:!process.env.FIRESTORE_EMULATOR_HOST,timeout:90000
},async()=>{
 const {initializeTestEnvironment,assertFails}=require('@firebase/rules-unit-testing'),sdk=require('firebase/firestore');
 const {playStore}=await import('../portal/play-session.js'),cartridges=await import('../portal/cartridge.js');
 const {projectEncounter}=await import('../portal/dnd-encounter.js');
 const B=require('../juego/rules/dnd/fh-dnd-combat'),S=require('../juego/rules/dnd/fh-dnd-sheet'),M=require('../juego/rules/dnd/fh-dnd-participants');
 const env=await initializeTestEnvironment({projectId:'demo-lumen-play',firestore:{rules:fs.readFileSync('firestore.rules','utf8')}});
 const cid='x'.repeat(20),owner=env.authenticatedContext('dm').firestore(),invite=env.authenticatedContext('guest').firestore();
 const outsider=env.authenticatedContext('other').firestore(),ref=(db,...p)=>sdk.doc(db,'campaigns',cid,...p);
 const context={uid:'dm',ownerUid:'dm',campaignId:cid,rulesetId:'dnd',status:'active'};
 const project=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json'),validate=p=>assert.equal(p.schema,'forest-horror-map-v1');
 const dm=playStore(sdk,owner,()=> 'dm'),guest=playStore(sdk,invite,()=> 'guest');
 const recv=(context,session,rev)=>{
  let stop=()=>{},timer;
  return new Promise((resolve,reject)=>{
   timer=setTimeout(()=>reject(Error('snapshot timeout '+rev)),8000);
   stop=guest.watchEncounter(cid,context,session,v=>{if(v?.revision===rev)resolve(v);},()=>reject(Error('snapshot denied')));
  }).finally(()=>{clearTimeout(timer);stop();});
 };
 try{
  await env.withSecurityRulesDisabled(async c=>sdk.setDoc(ref(c.firestore()),{ownerId:'dm',ruleset:'dnd',status:'active',name:'Ensayo'}));
  const d=cartridges.changeMap(cartridges.createCartridge(context),context,validate,{name:'Prueba',project,expectedRevision:1});
  await dm.publish(d.cartridge,context,d.mapId,validate);
  const host=await dm.load(cid,validate),s=host.session;
  await env.withSecurityRulesDisabled(async c=>{
   const db=c.firestore();
   await sdk.setDoc(ref(db,'members','guest'),{userId:'guest',status:'active'});
   await sdk.setDoc(ref(db,'lobbyParticipants','guest'),{userId:'guest',state:'joined',roomId:s.roomId});
  });
  const pc=await guest.load(cid,validate),p=S.createPilot();p.features.feats=[{id:'tavern-brawler'}];p.abilities.str=16;
  const position={floor:0,x:3,z:3};
  const before=M.start(M.place(B.initialState(p),{id:'enemy',species:'goblin',relation:'neutral',position:{...position,z:4.524}},{canOccupy:()=>true}),'start');
  const seen1=recv(pc.context,s,1);
  assert.equal(await dm.publishEncounter(cid,host.context,s,0,projectEncounter(before)),1);
  assert.equal((await seen1).state.creatures[0].grappled,false);
  const declined=await guest.submitGrapple(cid,pc.context,s,1,'enemy');
  assert.equal(await dm.resolveGrapple(cid,host.context,s,declined),'not-applied');
  assert.equal((await recv(pc.context,s,1)).state.creatures[0].grappled,false);
  const request=await guest.submitGrapple(cid,pc.context,s,1,'enemy');
  await assert.rejects(()=>guest.submitGrapple(cid,pc.context,s,1,'enemy'),/DND_ACTION_PENDING/);
  await assert.rejects(()=>guest.resolveGrapple(cid,pc.context,s,request),/PLAY_ACCESS/);
  await assert.rejects(()=>dm.resolveGrapple(cid,host.context,s,request,projectEncounter(before)),/DND_ACTION_RESULT/);
  before.creatureTurns.tavernTarget='enemy';
  const dice=[.9,.15],after=M.attempt(before,{targetId:'enemy',position,mode:'bonus',freeHand:true,opponentSkill:'athletics',random:()=>dice.shift()});
  const state=projectEncounter(after,position),seen2=recv(pc.context,s,2);
  assert.equal(await dm.resolveGrapple(cid,host.context,s,request,state),'applied');
  assert.equal(await dm.resolveGrapple(cid,host.context,s,request,state),'applied');
  assert.deepEqual((await seen2).state,state);assert.equal(state.creatures[0].grappled,true);
  assert.equal(await dm.publishEncounter(cid,host.context,s,1,state),2);
  await assert.rejects(()=>dm.publishEncounter(cid,host.context,s,2,projectEncounter(before)),/DND_ENCOUNTER_STALE/);
  const again=await guest.load(cid,validate);assert.deepEqual((await recv(again.context,s,2)).state,state);
  const path=db=>ref(db,'dndEncounter',s.roomId+'_'+s.releaseId);
  const key='a'.repeat(64);
  await assert.rejects(()=>guest.submitStep(cid,pc.context,s,2,'derecha'),/PLAY_ACCESS/);
  await assert.rejects(()=>guest.bindPilot(cid,pc.context,s,key),/PLAY_ACCESS/);
  await dm.bindPilot(cid,host.context,s,key);
  await assert.rejects(()=>guest.submitStep(cid,pc.context,s,1,'derecha'),/DND_ENCOUNTER_STALE/);
  const step=await guest.submitStep(cid,pc.context,s,2,'derecha');
  const moved={...state,engineRevision:state.engineRevision+1,pilotPosition:{...position,x:4.524}};
  await assert.rejects(()=>dm.resolveStep(cid,host.context,s,step,'b'.repeat(64),moved),/DND_ACTION_RESULT/);
  await assert.rejects(()=>dm.resolveStep(cid,host.context,s,step,key,{...moved,pilotPosition:{...position,x:20}}),/DND_ACTION_RESULT/);
  assert.equal(await dm.resolveStep(cid,host.context,s,step,key,moved),'applied');
  assert.equal(await dm.resolveStep(cid,host.context,s,step,key,moved),'applied');
  assert.deepEqual((await recv(pc.context,s,3)).state.pilotPosition,moved.pilotPosition);
  await dm.publishEncounter(cid,host.context,s,3,{...moved,turn:'enemy',engineRevision:moved.engineRevision+1});
  await assert.rejects(()=>guest.submitStep(cid,pc.context,s,4,'derecha'),/DND_ENCOUNTER_STALE/);
  await assertFails(sdk.getDocFromServer(path(outsider)));
  await assertFails(sdk.updateDoc(path(invite),{revision:3,engineRevision:999,updatedAt:sdk.serverTimestamp()}));
  await sdk.updateDoc(ref(owner,'lobby','current'),{status:'closed',updatedAt:sdk.serverTimestamp()});
  await assertFails(sdk.getDocFromServer(path(invite)));await assertFails(sdk.getDocFromServer(path(owner)));
  await assertFails(sdk.getDocFromServer(ref(invite,'dndEncounter',s.roomId+'_'+s.releaseId,'requests','current')));
 }finally{await env.cleanup();}
});
