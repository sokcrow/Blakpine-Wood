'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['savage-attacker','piercer','piercer-spell'].filter(x=>!process.argv[3]||x===process.argv[3])){
   const prompts=[];let answers=[];
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   page.setDefaultTimeout(17000);
   page.on('dialog',async d=>{
    prompts.push(d.message());const a=answers.shift();
    if(a===true||typeof a==='string')await d.accept(typeof a==='string'?a:undefined);else await d.dismiss();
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
   const spellCase=id==='piercer-spell',b=input(spellCase?'druid':'fighter',spellCase?4:3);
   if(spellCase){
    b.progression.choices.cantrips[0]='thorn-whip';
    b.progression.advancements[4]={kind:'feat',feat:{id:'piercer',choices:{ability:'dex'}}};
   }else{b.equipmentMode=undefined;b.armorId='chain';b.shield=false;b.weaponId=id==='piercer'?'rapier':'greatsword';}
   b.name='Prueba de '+id;
   const setup=await page.evaluate(({b,map,id})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    importProject(map);
    const t=FH_DND_CONTENT_TEXT,f=FH_DND_FEAT_TEXT;
    return {str:p.abilities.str,dex:p.abilities.dex,
     magic:FH_DND_BESTIARY_TEXT.spell,cast:FH_DND_BESTIARY_TEXT.cast,components:FH_DND_BESTIARY_TEXT.components,confirm:FH_DND_BESTIARY_TEXT.confirm,ability:f.ability,levelUp:t.levelUp,prefix:t.level+' 4 · ',advancement:t.advancement,feat:t.feat};
   },{b,map,id});
   const click=el=>mobile?el.tap():el.click();
   const modes=page.locator('#fhModesBtn');if(!await modes.isVisible())await click(page.locator('#subbar > .fh-overflow-toggle'));
   await click(modes);await click(page.locator('#fhModesDndLocal'));
   const start=page.locator('#play3dLandscapeStart');if(await start.isVisible())await click(start);
   const dialog=page.locator('#fh-dnd-guided-creator'),next=dialog.locator('.dnd-creator-primary');
   await click(dialog.locator('.dnd-saved-characters > summary'));
   if(spellCase)await click(dialog.getByRole('button',{name:'Jugar con esta ficha',exact:true}));
   else{
   await click(dialog.getByRole('button',{name:setup.levelUp,exact:true}));
   for(let i=0;i<3;i++)await click(next);
   const choose=(label,value)=>dialog.getByLabel(setup.prefix+label,{exact:true}).selectOption(value);
   await choose(setup.advancement,'feat');await choose(setup.feat,id);
   if(id==='piercer')await choose(setup.ability,'str');
   await click(next);
   await click(next);
   assert.equal(await dialog.locator('.dnd-creator-panel').getAttribute('data-step'),'5',await dialog.getByRole('alert').innerText());
   await click(next);await dialog.getByRole('button',{name:'Guardar personaje',exact:true}).waitFor();
   await click(next);
   }
   await dialog.waitFor({state:'detached'});
   if(id==='piercer')assert.equal(await page.evaluate(()=>FHDndCharacterManager.registry(localStorage).list().find(x=>x.name==='Prueba de piercer').sheet.abilities.str),setup.str+1);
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
   await open(panel);
   await panel.getByLabel('Criatura de D&D',{exact:true}).selectOption('ogre');
   await panel.getByLabel('Relación de la criatura',{exact:true}).selectOption('hostile');
   await click(panel.getByRole('button',{name:'Colocar criatura en el mapa'}));
   const picker=frame.getByRole('dialog',{name:'Colocar criatura del mapa'});
   await click(picker.getByRole('button',{name:'5 ft arriba en el plano',exact:true}));
   await picker.waitFor({state:'detached'});
   await menu();await open(panel);
   const action=frame.locator('.dnd-action-panel');
   const target=action.locator('select').nth(1);
   const weapons=action.locator('select').first();
   assert.match(await target.locator('option[value="map-creature-1"]').innerText(),/Hostil/);
   await target.selectOption('map-creature-1');
   await click(button('Rondas'));
   const attack=action.getByRole('button',{name:'Atacar (F)'});
   const away=panel.getByRole('button',{name:'Alejar criatura del turno',exact:true});
   await body.evaluate(()=>{window.hitMessages=[];new MutationObserver(records=>{
    for(const r of records)for(const node of r.addedNodes)if(node.classList?.contains('dnd-target-float'))window.hitMessages.push(node.textContent.trim());
   }).observe(document.body,{childList:true});});
   const hits=()=>body.evaluate(()=>window.hitMessages);
   if(spellCase){
    const magic=frame.locator('.dnd-encounter details').filter({has:frame.getByText(setup.magic,{exact:true})});
    await open(magic);
    await magic.locator('select').nth(0).selectOption('class|thorn-whip');
    await magic.locator('select').nth(1).selectOption('map-creature-1');
    await click(magic.getByLabel(setup.components,{exact:true}));
    await click(magic.getByLabel(setup.confirm,{exact:true}));
    answers=['1'];await rolls([.99,.75,.25,0]);
    await click(magic.getByRole('button',{name:setup.cast,exact:true}));
    assert.match(prompts[0],/1 · 5.*\n2 · 2/);
    await frame.getByText('Total tras defensas: 9',{exact:true}).waitFor();
    assert.ok(await attack.isDisabled());
    console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': Perforador con Látigo de espinas causa 9 PG y gasta la acción');
    await page.close();continue;
   }
   assert.equal(await weapons.inputValue(),id==='piercer'?'rapier':'greatsword');
   assert.ok(await away.isDisabled());
   if(id==='savage-attacker'){
    answers=[true,false];await rolls([.85,.66,.5,0,0]);await click(attack);
    assert.match(prompts[0],/dados de arma suman 8/);
    assert.match(prompts[1],/original 8.*nueva tirada 2/);
    assert.deepEqual(await hits(),[String(8+Math.floor((setup.str-10)/2))]);
    await click(waitRound);
    answers=[true,true,true];await rolls([.84,0,0,.99,.99]);await click(away);
    assert.match(prompts[2],/ataque de oportunidad/);
    assert.match(prompts[4],/original 2.*nueva tirada 12/);
    assert.match(await panel.getByRole('status').innerText(),new RegExp('Reacción: impacto, '+(12+Math.floor((setup.str-10)/2))+' PG'));
   }else{
    const mod=Math.floor((setup.dex-10)/2)>Math.floor((setup.str+1-10)/2)?Math.floor((setup.dex-10)/2):Math.floor((setup.str+1-10)/2);
    answers=['1'];await rolls([.99,.75,.125,0]);await click(attack);
    assert.match(prompts[0],/1 · 7.*\n2 · 2/);
    assert.deepEqual(await hits(),[String(8+1+2+mod)]);
    await click(waitRound);
    answers=[true,true];await rolls([.84,.75,0]);await click(away);
    assert.match(prompts[1],/ataque de oportunidad/);
    assert.match(prompts[2],/volver a tirar el 7/);
    assert.match(await panel.getByRole('status').innerText(),new RegExp('Reacción: impacto, '+(1+mod)+' PG'));
   }
   assert.equal(answers.length,0);
   await click(away);
   assert.doesNotMatch(await panel.getByRole('status').innerText(),/Reacción:/,'no se gasta otra reacción ese paso');
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': '+id+' verificado contra criatura hostil con PG, en ataque y reacción');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
