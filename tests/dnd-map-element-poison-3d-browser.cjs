'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['poisoner','elemental-adept'].filter(x=>!process.argv[3]||x===process.argv[3])){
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
   const poison=id==='poisoner',b=input(poison?'fighter':'wizard',4);
   b.progression.advancements[4]={kind:'feat',feat:{id,choices:poison?{}:{element:'fire'}}};
   b.name='Prueba de '+id;
   const setup=await page.evaluate(({b,map,id})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    if(id==='poisoner'){
     if(!p.tools.includes('poisoners'))throw Error('La dote no concede competencia en útiles de envenenador');
     p.inventory??={version:1,items:[],coins:{pp:0,gp:0,ep:0,sp:0,cp:0}};
     p.inventory.coins={pp:0,gp:50,ep:0,sp:0,cp:0};
    }
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    importProject(map);
    return {magic:FH_DND_BESTIARY_TEXT.spell,cast:FH_DND_BESTIARY_TEXT.cast,
     components:FH_DND_BESTIARY_TEXT.components,confirm:FH_DND_BESTIARY_TEXT.confirm};
   },{b,map,id});
   const click=el=>mobile?el.tap():el.click();
   const modes=page.locator('#fhModesBtn');if(!await modes.isVisible())await click(page.locator('#subbar > .fh-overflow-toggle'));
   await click(modes);await click(page.locator('#fhModesDndLocal'));
   const start=page.locator('#play3dLandscapeStart');if(await start.isVisible())await click(start);
   const dialog=page.locator('#fh-dnd-guided-creator');
   await click(dialog.locator('.dnd-saved-characters > summary'));
   await click(dialog.getByRole('button',{name:'Jugar con esta ficha',exact:true}));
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
   await place(poison?'assassin':'dretch','neutral',['arriba']);
   await place(poison?'dretch':'fire-elemental','neutral',['izquierda','derecha']);
   if(poison){
    const section=frame.locator('.dnd-poisoner');
    await open(section);
    const status=section.getByRole('status'),impact=section.locator('.dnd-poison-impact');
    const craft=section.getByRole('button',{name:'Preparar dosis (1 h y 50 PO)'});
    const coat=section.getByRole('button',{name:'Aplicar una dosis (acción adicional)'});
    await click(craft);assert.match(await status.innerText(),/Confirma los útiles/);
    await section.getByRole('checkbox',{name:/confirma acceso a útiles/}).check();
    await click(craft);assert.match(await status.innerText(),/2 dosis.*50 PO/);
    await click(craft);assert.match(await status.innerText(),/Faltan 50 PO/);
    await click(button('Rondas'));await click(coat);assert.ok(await coat.isDisabled());
    const action=frame.locator('.dnd-action-panel'),target=action.locator('select').nth(1),attack=action.getByRole('button',{name:'Atacar (F)'});
    await target.selectOption('map-creature-1');
    const count=await body.evaluate(()=>FHDndCombatSession?.getStatus?.().connected);
    assert.equal(count,true);
    await rolls([.9,0,0,.99,.99]);await click(attack);
    assert.match(await impact.innerText(),/CD 14: fallo\. 16 PG de veneno\. Envenenada/);
    await click(waitRound);
    assert.match(await panel.innerText(),/Envenenada/);
    await click(waitRound);await click(waitRound);
    await click(coat);await target.selectOption('map-creature-2');
    await rolls([.9,0,0,.99,.99]);await click(attack);
    assert.match(await impact.innerText(),/CD 14: fallo\. 0 PG de veneno\. Inmune al daño/);
    assert.doesNotMatch(await impact.innerText(),/Envenenada/);
    assert.match(await section.innerText(),/Dosis: 0/);
    await click(waitRound);assert.doesNotMatch(await panel.innerText(),/Envenenada/);
   }else{
    const magic=frame.locator('.dnd-encounter details').filter({has:frame.getByText(setup.magic,{exact:true})});
    const cast=async(targetId)=>{
     await open(magic);
     await magic.locator('select').nth(0).selectOption('class|fire-bolt');
     await magic.locator('select').nth(1).selectOption(targetId);
     await magic.getByLabel(setup.components,{exact:true}).check();
     await magic.getByLabel(setup.confirm,{exact:true}).check();
     await rolls([.90,0]);
     await click(magic.getByRole('button',{name:setup.cast,exact:true}));
    };
    await cast('map-creature-1');
    await frame.getByText('Total tras defensas: 2',{exact:true}).waitFor();
    await cast('map-creature-2');
    await frame.getByText('Total tras defensas: 0',{exact:true}).waitFor();
   }
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': '+id+' verificado en partida real');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
