'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['great-weapon-master','elven-accuracy'].filter(x=>!process.argv[3]||x===process.argv[3])){
   const prompts=[];let answers=[];
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   page.setDefaultTimeout(17000);
   page.on('dialog',async d=>{
    prompts.push(d.message());const a=answers.shift();
    if(typeof a==="string")await d.accept(a);else await d.dismiss();
   });
   await page.route('**/*',r=>{
    const url=r.request().url();
    if(url.startsWith(base)||url.startsWith('data:'))return r.continue();
    if(url.includes('/three')&&url.endsWith('.js'))return r.fulfill({path:path.resolve(__dirname,'../juego/assets/vendor/three.min.js'),contentType:'application/javascript'});
    return r.abort();
   });
   await page.addInitScript(mobile=>{
    localStorage.setItem('fh_editor_help_seen_v2','1');
    const random=Math.random;Math.random=()=>window.testSceneDice?.length?window.testSceneDice.shift():random();
    if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
   },mobile);
   await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
   const elf=id==='elven-accuracy',b=input('fighter',elf?6:3);
   if(elf){
    b.speciesId='elf';b.subraceId='high';b.raceChoices.languages=['dwarvish'];b.raceChoices.cantrip='minor-illusion';b.raceSkillReplacements=['arcana'];
    b.progression.advancements[4]={kind:'feat',feat:{id:'grappler',choices:{}}};
    b.progression.advancements[6]={kind:'feat',feat:{id:'elven-accuracy',choices:{ability:'dex'}}};
   }
   b.equipmentMode=undefined;b.armorId='chain';b.shield=false;b.weaponId=elf?'rapier':'greatsword';
   b.name='Prueba de '+id;
   const setup=await page.evaluate(({b,map,id})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    if(id==='elven-accuracy'&&p.abilities.dex!==17)throw Error('Precisión élfica no sumó DES: '+p.abilities.dex);
    importProject(map);
    const t=FH_DND_CONTENT_TEXT,f=FH_DND_FEAT_TEXT;
    return {str:p.abilities.str,dex:p.abilities.dex,
     ability:f.ability,levelUp:t.levelUp,prefix:t.level+' 4 · ',advancement:t.advancement,feat:t.feat};
   },{b,map,id});
   const click=el=>mobile?el.tap():el.click();
   const modes=page.locator('#fhModesBtn');if(!await modes.isVisible())await click(page.locator('#subbar > .fh-overflow-toggle'));
   await click(modes);await click(page.locator('#fhModesDndLocal'));
   const start=page.locator('#play3dLandscapeStart');if(await start.isVisible())await click(start);
   const dialog=page.locator('#fh-dnd-guided-creator'),next=dialog.locator('.dnd-creator-primary');
   await click(dialog.locator('.dnd-saved-characters > summary'));
   if(elf)await click(dialog.getByRole('button',{name:'Jugar con esta ficha',exact:true}));
   else{
   await click(dialog.getByRole('button',{name:setup.levelUp,exact:true}));
   for(let i=0;i<3;i++)await click(next);
   const choose=(label,value)=>dialog.getByLabel(setup.prefix+label,{exact:true}).selectOption(value);
   await choose(setup.advancement,'feat');await choose(setup.feat,id);
   await click(next);
   await click(next);
   assert.equal(await dialog.locator('.dnd-creator-panel').getAttribute('data-step'),'5',await dialog.getByRole('alert').innerText());
   await click(next);await dialog.getByRole('button',{name:'Guardar personaje',exact:true}).waitFor();
   await click(next);
   }
   await dialog.waitFor({state:'detached'});
   await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});
   let frame=page.frameLocator('#play3dFrame');
   const menu=async()=>{
    const status=frame.getByRole('tab',{name:'Estado',exact:true});
    if(!await status.isVisible())await click(frame.locator('#fhMenuToggle'));
    if((await status.getAttribute('aria-selected'))!=='true')await click(status);
   };
   const open=async(panel)=>{if((await panel.getAttribute('open'))===null)await click(panel.locator('summary').first());};
   await menu();
   const body=frame.locator('body');
   const rolls=values=>body.evaluate((_,v)=>{window.testSceneDice=v;},values);
   const button=name=>frame.getByRole('button',{name,exact:true});
   const waitRound=frame.getByRole('button',{name:/Cerrar ronda/});
   const panel=frame.locator('.dnd-map-participants');
   const place=async(species,relation,choices)=>{
    await open(panel);
    await panel.getByLabel('Criatura de D&D',{exact:true}).selectOption(species);
    await panel.getByLabel('Relación de la criatura',{exact:true}).selectOption(relation);
    await click(panel.getByRole('button',{name:'Colocar criatura en el mapa'}));
    const picker=frame.getByRole('dialog',{name:'Colocar criatura del mapa'});
    for(const dir of choices){
     await click(picker.getByRole('button',{name:'5 ft '+dir+' en el plano',exact:true}));
     if(!await picker.count())break;
    }
    await picker.waitFor({state:'detached'});await menu();await open(panel);
   };
   await place(elf?'ogre':'goblin','hostile',['arriba']);
   if(!elf)await place('ogre','hostile',['izquierda','derecha']);
   const action=frame.locator('.dnd-action-panel');
   const target=action.locator('select').nth(1);
   const weapons=action.locator('select').first();
   assert.match(await target.locator('option[value="map-creature-1"]').innerText(),/Hostil/);
   await target.selectOption('map-creature-1');
   await click(button('Rondas'));
   const attack=action.getByRole('button',{name:'Atacar (F)'});
   await body.evaluate(()=>{window.hitMessages=[];new MutationObserver(records=>{
    for(const r of records)for(const n of r.addedNodes)if(n.classList?.contains('dnd-target-float'))window.hitMessages.push(n.textContent.trim());
   }).observe(document.body,{childList:true});});
   const hits=()=>body.evaluate(()=>window.hitMessages);
   if(!elf){
    const bonus=frame.getByRole('button',{name:'Atacar de nuevo (acción adicional)',exact:true});
    const power=action.locator('input[type="checkbox"]').first();
    assert.equal(await weapons.inputValue(),'greatsword');
    assert.ok(!await bonus.isVisible());
    await power.check();await rolls([.85,0,0]);await click(attack);
    assert.equal(await target.locator('option[value="map-creature-1"]').count(),0,'el goblin cayó a 0 PG');
    await target.selectOption('map-creature-2');assert.ok(await bonus.isEnabled());
    await rolls([.85,0,0]);await click(bonus);assert.ok(!await bonus.isVisible());
    assert.deepEqual((await hits()).slice(-1),['5']);
    await click(waitRound);await click(waitRound);
    await power.check();await rolls([.99,0,0]);await click(attack);
    assert.equal((await hits()).at(-1),'27','máximo 12 + 2 de dados extra + 3 de FUE + 10 una sola vez');
    assert.ok(await bonus.isEnabled());
    await rolls([.99,0,0]);await click(bonus);assert.ok(!await bonus.isVisible(),'el crítico de acción adicional no se encadena');
   }else{
    assert.equal(await weapons.inputValue(),'rapier');
    await panel.getByLabel('El DM confirma una mano libre').check();
    await panel.getByLabel('Defensa de la criatura').selectOption('acrobatics');
    await rolls([.92,.05]);await click(panel.getByRole('button',{name:'Agarrar criatura',exact:true}));
    assert.match(await panel.getByRole('status').innerText(),/La criatura queda Agarrada/);
    await click(waitRound);await click(waitRound);
    answers=['2'];await rolls([.05,.85,0,0]);await click(attack);
    assert.match(prompts[0],/Precisión élfica.*\n1 · 2\n2 · 18/);
    assert.equal((await hits()).filter(v=>/^\d+$/.test(v)).length,0,'repetir el 18 lo descarta y falla');
    await click(waitRound);await click(waitRound);
    answers=[null];await rolls([.05,.85,0]);await click(attack);
    assert.equal((await hits()).filter(v=>/^\d+$/.test(v)).at(-1),'4','cancelar conserva el 18');
    await click(waitRound);await click(waitRound);
    answers=['1'];await rolls([.05,.10,.85,0]);await click(attack);
    assert.equal((await hits()).filter(v=>/^\d+$/.test(v)).at(-1),'4','una repetición rescata la tirada');
    assert.equal(prompts.length,3);
   }
   assert.equal(answers.length,0);
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': '+id+' verificado contra criaturas reales');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
