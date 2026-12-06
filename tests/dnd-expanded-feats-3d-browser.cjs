'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['gift-of-the-chromatic-dragon','ember-of-the-fire-giant'].filter(x=>!process.argv[3]||process.argv[3]==='all'||x===process.argv[3])){
   const prompts=[],errors=[];let answers=[];
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   page.setDefaultTimeout(20000);page.on('pageerror',e=>{errors.push(e.message);console.error('Browser error:',e.message);});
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
   const b=input('fighter',3),fire=id==='ember-of-the-fire-giant';
   b.armorId='chain';b.shield=false;b.weaponId='greatsword';b.equipmentChoices.weapons={option:'two-martial',picks:['greatsword','longsword']};
   if(fire){b.subraceId='variant-human';b.raceChoices.abilities=['str','dex'];b.raceChoices.skills=['stealth'];b.featSelections=[{id:'strike-of-the-giants',choices:{strike:'fire',saveAbility:'str'}}];}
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
   if(fire)await choose(setup.ability,'str');
   await click(next);
   await click(next);
   assert.equal(await dialog.locator('.dnd-creator-panel').getAttribute('data-step'),'5',await dialog.getByRole('alert').innerText());
   await click(next);await dialog.getByRole('button',{name:'Guardar personaje',exact:true}).waitFor();
   await click(next);
   await dialog.waitFor({state:'detached'});
   try{await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});}catch(error){console.error('Page errors:',errors);console.error(await page.locator('#play3dFrame').count());for(const f of page.frames())console.error((await f.locator('body').innerText().catch(()=>'' )).slice(-1400));throw error;}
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
   await place('ogre','hostile',['arriba']);
   const section=frame.locator('[data-feat="'+id+'"]');
   await open(section);
   assert.equal(await section.count(),1);
   await click(button('Rondas'));
   if(!fire){
    await section.getByLabel('Arma',{exact:true}).selectOption('greatsword');
    await section.getByLabel('Tipo de daño',{exact:true}).selectOption('fire');
    await click(section.getByRole('button',{name:'Infundir arma',exact:true}));
    assert.match(await section.getByRole('status').innerText(),/Aplicado/);
    assert.match(await section.innerText(),/0\/1/);
    const action=frame.locator('.dnd-action-panel');await action.locator('select').nth(1).selectOption('map-creature-1');
    await body.evaluate(()=>{window.hitMessages=[];new MutationObserver(records=>{for(const r of records)for(const node of r.addedNodes)if(node.classList?.contains('dnd-target-float'))window.hitMessages.push(node.textContent.trim());}).observe(document.body,{childList:true});});
    await rolls([.85,.1,.1,.1]);await click(action.getByRole('button',{name:'Atacar (F)',exact:true}));
    assert.deepEqual(await body.evaluate(()=>window.hitMessages),[String(3+Math.floor((setup.str-10)/2))]);
   }else{
    await section.getByRole('checkbox',{name:'Ogro',exact:true}).check();
    await rolls([0,0]);await click(section.getByRole('button',{name:'Ignición abrasadora',exact:true}));
    assert.match(await section.getByRole('status').innerText(),/PG de daño/);
    assert.match(await section.getByRole('status').innerText(),/Salvación fallida/);
    const action=frame.locator('.dnd-action-panel');assert.equal(await action.getByRole('button',{name:'Atacar (F)',exact:true}).isEnabled(),false);
    assert.match(await section.innerText(),/1\/2/);
   }
   assert.ok(!errors.some(x=>/expanded|ReferenceError|TypeError/i.test(x)),errors.join('\n'));
   console.log((mobile?'Móvil emulado':'Escritorio')+': '+id+' elegido al subir y ejecutado en mapa 3D');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
