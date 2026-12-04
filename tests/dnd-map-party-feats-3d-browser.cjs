'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['chef','inspiring-leader'].filter(x=>!process.argv[3]||x===process.argv[3])){
   const prompts=[];let answers=[];
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   page.setDefaultTimeout(17000);
   page.on('dialog',async d=>{
    prompts.push(d.message());const a=answers.shift();
    if(typeof a==="string"||a===true)await d.accept(typeof a==="string"?a:undefined);else await d.dismiss();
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
   const b=input('fighter',3),chef=id==='chef';
   if(!chef)[b.abilities.cha,b.abilities.dex]=[b.abilities.dex,b.abilities.cha];
   b.equipmentMode=undefined;b.armorId='chain';b.shield=false;b.weaponId='greatsword';
   b.name='Prueba de '+id;
   const setup=await page.evaluate(({b,map,id})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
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
   await click(dialog.getByRole('button',{name:setup.levelUp,exact:true}));
   for(let i=0;i<3;i++)await click(next);
   const choose=(label,value)=>dialog.getByLabel(setup.prefix+label,{exact:true}).selectOption(value);
   await choose(setup.advancement,'feat');await choose(setup.feat,id);
   if(chef)await choose(setup.ability,'con');
   await click(next);
   await click(next);
   assert.equal(await dialog.locator('.dnd-creator-panel').getAttribute('data-step'),'5',await dialog.getByRole('alert').innerText());
   await click(next);await dialog.getByRole('button',{name:'Guardar personaje',exact:true}).waitFor();
   await click(next);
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
   await place('ogre',chef?'hostile':'ally',['arriba']);
   const section=frame.locator('.dnd-party-feats');
   await open(section);
   const chooseOne=name=>section.getByRole('checkbox',{name,exact:true});
   const self=chooseOne('Tu personaje'),other=section.getByRole('checkbox',{name:/Aliada.*map-creature-1/});
   const output=section.getByRole('status');
   const doFeat=name=>click(section.getByRole('button',{name,exact:true}));
   const rests=frame.locator('.dnd-sheet-details').filter({has:frame.locator('summary').getByText('Descansos',{exact:true})});
   await self.check();
   if(chef){
    await click(button('Rondas'));
    await click(waitRound);
    await panel.getByLabel('Ataque de la criatura del turno').selectOption('action-0');
    await panel.getByLabel('Blanco del ataque de criatura').selectOption('player');
    await rolls([.85,.9,.9]);await click(panel.getByRole('button',{name:'Ejecutar ataque de criatura'}));
    assert.match(await panel.getByRole('status').innerText(),/Impacto: 20 PG/);
    await click(button('Exploración'));await open(rests);
    await click(rests.getByRole('button',{name:'Confirmar descanso corto'}));
    await section.getByRole('checkbox',{name:/ingredientes y útiles/}).check();
    await section.getByRole('checkbox',{name:/comieron y gastaron/}).check();
    await doFeat('Servir comida del descanso corto');assert.match(await output.innerText(),/No se aplicó/);
    await rolls([0]);await click(rests.getByRole('button',{name:/Gastar un dado de golpe/}));
    await rolls([.99]);await doFeat('Servir comida del descanso corto');
    assert.match(await output.innerText(),/8 PG recuperados \(dado: 8\)/);
    assert.ok(await section.getByRole('button',{name:'Servir comida del descanso corto'}).isDisabled());
    await doFeat('Preparar bocados (1 h)');assert.match(await output.innerText(),/2 bocados preparados/);
    await click(button('Rondas'));
    await doFeat('Comer un bocado (acción adicional)');assert.match(await output.innerText(),/recibe 2 PG temporales/);
    await doFeat('Comer un bocado (acción adicional)');assert.match(await output.innerText(),/No se aplicó/);
    await click(waitRound);await click(waitRound);
    answers=[null];await doFeat('Comer un bocado (acción adicional)');
    assert.match(await output.innerText(),/No se comió.*No se gastó/);
    assert.match(await section.innerText(),/Bocados disponibles: 1/);
    answers=['2'];await doFeat('Comer un bocado (acción adicional)');
    assert.match(await output.innerText(),/come y conserva 2 PG temporales/);
    assert.match(await section.innerText(),/Bocados disponibles: 0/);
    assert.match(prompts.at(-1),/Comer y reemplazar[\s\S]*Comer y conservar/);
    await click(button('Exploración'));
    await doFeat('Preparar bocados (1 h)');
    await click(frame.getByRole('button',{name:/Avanzar 8 h|Esperar 480 min/}));
    assert.match(await section.innerText(),/Bocados disponibles: 0/);
   }else{
    await other.check();
    const confirmation=section.getByRole('checkbox',{name:/amistosos, quieren escuchar/});
    await doFeat('Dar discurso de 10 min');assert.match(await output.innerText(),/No se aplicó/);
    await confirmation.check();
    await doFeat('Dar discurso de 10 min');assert.match(await output.innerText(),/Tu personaje recibe 6 PG temporales.*Aliada.*recibe 6 PG temporales/);
    await doFeat('Dar discurso de 10 min');assert.match(await output.innerText(),/No se aplicó/);
    await open(rests);await click(rests.getByRole('button',{name:'Confirmar descanso corto'}));
    await doFeat('Dar discurso de 10 min');assert.match(await output.innerText(),/No se aplicó/);
    await self.uncheck();await doFeat('Confirmar descanso corto de criaturas');
    assert.match(await output.innerText(),/pueden volver/);
    await self.check();answers=[false,true];await doFeat('Dar discurso de 10 min');
    assert.match(await output.innerText(),/Tu personaje conserva 6 PG temporales.*Aliada.*recibe 6 PG temporales/);
    assert.match(prompts.at(-2),/Tu personaje tiene 6 PG temporales/);
    await other.uncheck();answers=[true];await doFeat('Dar discurso de 10 min');
    assert.match(await output.innerText(),/Tu personaje recibe 6 PG temporales/);
    await doFeat('Dar discurso de 10 min');assert.match(await output.innerText(),/No se aplicó/);
   }
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': '+id+' verificado en partida real');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
