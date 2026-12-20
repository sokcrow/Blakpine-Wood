'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['sentinel','polearm-master'].filter(x=>!process.argv[3]||x===process.argv[3])){
   const prompts=[];let answers=[];
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   page.setDefaultTimeout(17000);
   page.on('dialog',async d=>{
    prompts.push(d.message());const a=answers.shift();
    if(a===true)await d.accept();else await d.dismiss();
   });
   await page.route('**/*',r=>{
    const url=r.request().url();
    if(url.startsWith(base)||url.startsWith('data:'))return r.continue();
    if(url.includes('/three')&&url.endsWith('.js'))return r.fulfill({path:path.resolve(__dirname,'../juego/assets/vendor/three.min.js'),contentType:'application/javascript'});
    return r.abort();
   });
   // El DM juega a mano a las criaturas en este test: IA de combate apagada.
   await page.addInitScript(()=>{try{localStorage.setItem('fh_dnd_creature_ai_v1','0');}catch{}});
   await page.addInitScript(mobile=>{
    localStorage.setItem('fh_editor_help_seen_v2','1');
    const random=Math.random;Math.random=()=>window.testSceneDice?.length?window.testSceneDice.shift():random();
    if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
   },mobile);
   await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
   const b=input('fighter',3);
   b.equipmentMode=undefined;b.armorId='chain';b.shield=false;b.weaponId=id==='sentinel'?'flail':'spear';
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
   await place('ogre','hostile',['arriba']);
   if(id==='sentinel')await place('ogre','ally',['izquierda','derecha']);
   const action=frame.locator('.dnd-action-panel');
   const target=action.locator('select').nth(1);
   const weapons=action.locator('select').first();
   assert.match(await target.locator('option[value="map-creature-1"]').innerText(),/Hostil/);
   await target.selectOption('map-creature-1');
   await click(button('Rondas'));
   const attack=action.getByRole('button',{name:'Atacar (F)'});
   const result=panel.getByRole('status'),
    near=panel.getByRole('button',{name:'Acercar criatura del turno',exact:true}),
    away=panel.getByRole('button',{name:'Alejar criatura del turno',exact:true}),
    disengage=panel.getByRole('button',{name:'Destrabarse y alejar criatura del turno',exact:true});
   if(id==='sentinel'){
    assert.equal(await weapons.inputValue(),'flail');
    await click(waitRound);answers=[true];await rolls([.85,0]);await click(disengage);
    assert.match(prompts[0],/Centinela.*sale.*ataque de oportunidad/);
    assert.match(await result.innerText(),/se destrabó.*55\/59 PG.*Reacción: impacto/);
    assert.match(await panel.innerText(),/Velocidad: 0 ft/);
    assert.ok(await away.isDisabled());
    await click(waitRound);await click(near);
    await click(waitRound);await click(waitRound);await click(near);
    const strikes=panel.getByLabel('Ataque de la criatura del turno',{exact:true}),
     targets=panel.getByLabel('Blanco del ataque de criatura',{exact:true}),
     strike=panel.getByRole('button',{name:'Ejecutar ataque de criatura'});
    await strikes.selectOption('action-0');await targets.selectOption('map-creature-2');
    assert.ok(await strike.isEnabled());
    answers=[true];await rolls([.85,0,0,.85,0]);await click(strike);
    assert.match(prompts[1],/Centinela.*atacó a otro blanco/);
    assert.match(await result.innerText(),/Impacto: 6 PG.*Centinela: impacto de 4 PG/);
    assert.ok(await away.isEnabled(),'la represalia no detiene movimiento');
   }else{
    assert.equal(await weapons.inputValue(),'spear');
    const bonus=frame.getByRole('button',{name:'Golpear con el extremo del arma (acción adicional)',exact:true});
    assert.ok(!await bonus.isVisible()||await bonus.isDisabled());
    await body.evaluate(()=>{window.hitMessages=[];new MutationObserver(records=>{
     for(const r of records)for(const node of r.addedNodes)if(node.classList?.contains('dnd-target-float'))window.hitMessages.push(node.textContent.trim());
    }).observe(document.body,{childList:true});});
    await rolls([.85,0]);await click(attack);assert.ok(await bonus.isEnabled());
    await rolls([.85,0]);await click(bonus);assert.ok(await bonus.isDisabled());
    assert.deepEqual(await body.evaluate(()=>window.hitMessages),['4','4']);
    await click(waitRound);
    answers=[false];await click(away);assert.match(prompts[0],/sale de tu alcance/);
    answers=[true];await rolls([.85,0]);await click(near);assert.match(prompts[1],/Maestro de armas de asta.*entra/);
    assert.match(await result.innerText(),/47\/59 PG.*Reacción: impacto, 4 PG/);
   }
   assert.equal(answers.length,0);
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': '+id+' verificado en una criatura del mapa');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
