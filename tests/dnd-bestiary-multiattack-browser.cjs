'use strict';
const {chromium,devices}=require('playwright'),assert=require('node:assert/strict');
const norm=text=>text.replace(/\s+/g,' ');
const url=process.argv[2]||'http://127.0.0.1:8911/juego/dnd-workbench.html';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(url.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const mobile of [true,false]){
   const p=await browser.newPage(mobile?{...devices['Pixel 7'],ignoreHTTPSErrors:true}:{viewport:{width:1280,height:720},ignoreHTTPSErrors:true});p.setDefaultTimeout(12000);
   const errs=[];p.on('pageerror',e=>errs.push(e.message));
   await p.goto(url,{waitUntil:'domcontentloaded'});
   const book=()=>p.locator('#encounter details > summary').filter({hasText:/Bestiario.*334/}).first();
   await book().click();
   const input=p.locator('#encounter input[type=search]');
   async function cardNamed(name){
    await input.fill(name);
    const card=p.locator('.dnd-bestiary-results > details').filter({hasText:new RegExp('^'+name,'i')}).first();
    await card.locator(':scope > summary').click();
    return card;
   }
   const aboleth=await cardNamed('aboleth');
   const same=aboleth.locator('.dnd-bestiary-multiattack-hits').first();
   await same.waitFor();
   assert.deepEqual((await same.locator('p').allInnerTexts()).map(norm),['3 × Tentáculo · Contundente 7–17 por impacto']);
   assert.doesNotMatch(await same.innerText(),/21–51|total/i);
   await aboleth.getByRole('button',{name:'Añadir al encuentro'}).click();
   const actor=p.locator('#encounter article').filter({hasText:'Aboleth'}).first();
   const action=actor.getByLabel('Acción',{exact:true});
   await action.selectOption({label:'Multiataque · 3 × Tentáculo'});
   assert.match(norm(await actor.locator('.dnd-bestiary-selected-attack').innerText()),/3 × Tentáculo · Contundente 7–17 por impacto/);
   await actor.locator('details > summary').filter({hasText:'Referencia de acciones'}).click();
   assert.match(await actor.locator('details .dnd-bestiary-multiattack-hits').innerText(),/3 × Tentáculo/);
   await book().click();
   const bear=await cardNamed('oso lechuza');
   const mixed=bear.locator('.dnd-bestiary-multiattack-hits').first();await mixed.waitFor();
   assert.deepEqual((await mixed.locator('p').allInnerTexts()).map(norm),['1 × Pico · Perforante 6–15','1 × Garras · Cortante 7–21']);
   assert.equal(await bear.locator('.dnd-bestiary-action-group').count(),1);
   assert.equal(await bear.getByRole('group',{name:'Acciones',exact:true}).count(),1);
   assert.doesNotMatch(await bear.innerText(),/Acciones adicionales|Reacciones|Acciones legendarias|Conjuros con otros tiempos/);
   const dragon=await cardNamed('dragón rojo adulto');
   const conditional=dragon.locator('.dnd-bestiary-multiattack-hits').first();await conditional.waitFor();
   assert.deepEqual((await conditional.locator('p').allInnerTexts()).map(norm),['1 × Mordisco · Perforante 10–28 + Fuego 2–12','2 × Garra · Cortante 10–20 por impacto']);
   await dragon.getByRole('button',{name:'Multiataque'}).click();
   assert.match(await dragon.locator('.dnd-bestiary-action-description:visible').innerText(),/puede usar su presencia aterradora/i);
   assert.equal(await dragon.getByRole('group',{name:'Acciones legendarias'}).count(),1);
   const goblin=await cardNamed('goblin');
   const bonus=goblin.getByRole('group',{name:'Acciones adicionales'});
   await bonus.getByRole('button',{name:'Huida Veloz'}).click();
   assert.match(await bonus.locator('.dnd-bestiary-action-description:visible').innerText(),/esconderse como acción adicional/i);
   assert.doesNotMatch(await bonus.innerText(),/Solo cuando un rasgo/i);
   const acolyte=await cardNamed('acólito');
   const acolyteBonus=acolyte.getByRole('group',{name:'Acciones adicionales'});
   await acolyteBonus.getByRole('button',{name:'Santuario',exact:true}).waitFor();
   assert.doesNotMatch(await acolyteBonus.innerText(),/Solo cuando un rasgo/i);
   assert.equal(await acolyte.getByRole('group',{name:'Reacciones'}).count(),0);
   const chief=await cardNamed('capitán bandido');
   await chief.getByRole('group',{name:'Reacciones'}).getByRole('button',{name:/parada/i}).waitFor();
   // Render an actual recorded profile and a stale one in the player journal.
   await p.evaluate(()=>{
    let state=FHDndCombat.initialState(FHDndSheet.createPilot());
    state=FHDndBestiary.recordObservation(state,'aboleth',{actionId:'action-0'});
    state=FHDndBestiary.recordObservation(state,'owlbear',{actionId:'action-0'});
    state.bestiary.entries['species-owlbear'].attacks['action-0'].min=0;
    const host=document.createElement('div');host.id='multi-journal';document.body.append(host);
    FHDndEncounterUI.mount({host,read:()=>state,write(){},dm:false});
   });
   await p.locator('#multi-journal .dnd-bestiary-journal > summary').click();
   const diary=p.locator('#multi-journal .dnd-bestiary-journal');
   assert.match(norm(await diary.innerText()),/3 × Tentáculo · Contundente 7–17 por impacto/);
   assert.match(norm(await diary.innerText()),/No hay un desglose por golpe en esta observación/);
   assert.doesNotMatch(await diary.innerText(),/21–51|total/i);
   assert.deepEqual(errs,[]);
   console.log(mobile?'Pixel 7 emulado':'Escritorio','Multiataque por impacto en ficha, encuentro y diario; grupos y referencia condicional OK');
   await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
