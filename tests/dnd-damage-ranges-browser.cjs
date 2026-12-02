const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const url=process.argv[2]||'http://127.0.0.1:8904/juego/dnd-workbench.html';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(url.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  const p=await b.newPage({...devices['Pixel 7'],ignoreHTTPSErrors:true});p.setDefaultTimeout(13000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await p.locator('#encounter details > summary').filter({hasText:/Bestiario.*334/}).first().tap();
  await p.locator('#encounter input[type=search]').fill('ankheg');
  const card=p.locator('.dnd-bestiary-results > details').filter({hasText:/ankheg/i}).first();await card.locator(':scope > summary').tap();
  const bite=card.locator('p').filter({hasText:/^Mordisco.*Total 6–21/});await bite.waitFor();
  const range=(await bite.innerText()).replace(/\s+/g,' ');assert.match(range,/Cortante 5–15.*Ácido 1–6/);console.log('RANGO:',range);
  await p.evaluate(()=>{
   const B=FHDndCombat,K=FHDndBestiary;
   const s=K.add(B.initialState(FHDndSheet.createPilot()),'ankheg','insect');s.player.hp=s.player.maxHp=40;s.player.resistances=['acid'];
   const id=s.actors.insect.actions.find(a=>a.originalName==='Bite').id;
   const dice=[.7,.4,.4,.7];let i=0;
   const player=K.strike(s,{id:'bite',revision:s.revision,actorId:'insect',actionId:id,targetId:'player'},{confirmed:true,random:()=>dice[i++]??.8});
   for(const [id,dm,state] of [['test-dm',true,player],['test-player',false,player],['test-private',false,{...player,lastEncounterAction:{...player.lastEncounterAction,targetId:'otro',attacks:player.lastEncounterAction.attacks.map(hit=>({...hit,targetId:'otro'}))}}]]){
    const host=document.createElement('div');host.id=id;document.body.append(host);
    FHDndEncounterUI.mount({host,read:()=>state,write(){},dm});
   }
  });
  for(const id of ['test-dm','test-player']){
   const text=(await p.locator('#'+id+' .dnd-damage-result').innerText()).replace(/\s+/g,' ');
   assert.match(text,/Cortante · 9 tirado → 9 tras defensas/);
   assert.match(text,/Ácido · 5 tirado → 2 tras defensas/);assert.match(text,/Total tras defensas: 11/);
  }
  assert.equal(await p.locator('#test-private .dnd-damage-result').count(),0);
  assert.deepEqual(errors,[]);
  console.log('DM y jugador: 9 cortante, 5 ácido → 2, total 11; otros blancos no se exponen');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
