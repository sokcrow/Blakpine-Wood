'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const mobile of [false,true]){
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   await page.route('**/*',r=>{
    const u=r.request().url();if(u.startsWith(base)||u.startsWith('data:'))return r.continue();
    if(u.includes('/three')&&u.endsWith('.js'))return r.fulfill({path:path.resolve(__dirname,'../juego/assets/vendor/three.min.js'),contentType:'application/javascript'});
    return r.abort();
   });
   page.setDefaultTimeout(15000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   let accept=false,prompts=0;
   page.on('dialog',async dialog=>{if(dialog.message().includes('Fortaleza enana'))prompts++;await dialog[accept?'accept':'dismiss']();});
   await page.addInitScript(mobile=>{
    if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
    localStorage.setItem('fh_editor_help_seen_v2','1');
    const random=Math.random;
    Math.random=()=>window.dodgeTestDice?.length?window.dodgeTestDice.shift():random();
   },mobile);
   await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
   await page.evaluate(map=>{
    const p=FHDndSheet.createPilot();p.name='Prueba de Fortaleza enana';p.hp=20;p.maxHp=60;p.level=3;p.abilities.con=16;
    p.hitDice={sides:10,total:3,available:2};p.speciesId='dwarf';p.features.feats=[{id:'dwarven-fortitude'}];
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    importProject(map);
   },map);
   const modes=page.locator('#fhModesBtn');
   if(!await modes.isVisible())await page.locator('#subbar > .fh-overflow-toggle').click();
   await modes.click();await page.locator('#fhModesDndLocal').click();
   const gate=page.locator('#play3dLandscapeStart');
   if(await gate.isVisible())await gate.click();
   const dialog=page.locator('#fh-dnd-guided-creator');
   await dialog.locator('.dnd-saved-characters > summary').click();
   await dialog.getByRole('button',{name:'Jugar con esta ficha',exact:true}).click();
   await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});
   const frame=page.frameLocator('#play3dFrame'),body=frame.locator('body');
   await body.evaluate(()=>FHPlayerMenu.openSection('status'));
   const dodge=frame.getByRole('button',{name:'Esquivar',exact:true});
   assert.equal(await dodge.count(),0);
   await frame.getByRole('button',{name:'Rondas',exact:true}).click();
   if(mobile)await dodge.tap();else await dodge.click();
   assert.equal(prompts,1);assert.equal(await dodge.isDisabled(),true);
   assert.equal(await frame.getByText('PG 20/60',{exact:true}).isVisible(),true);
   assert.equal(await frame.getByText('Esquivando hasta tu próximo turno',{exact:true}).isVisible(),true);
   await frame.getByRole('button',{name:/Cerrar ronda/}).click();
   assert.equal(await dodge.isDisabled(),false);
   assert.equal(await frame.getByText('Esquivando hasta tu próximo turno',{exact:true}).isVisible(),false);
   accept=true;
   await body.evaluate(()=>{window.dodgeTestDice=[.2];});
   if(mobile)await dodge.tap();else await dodge.click();
   assert.equal(prompts,2);
   assert.equal(await frame.getByText('PG 26/60',{exact:true}).isVisible(),true);
   await frame.getByRole('button',{name:'Exploración',exact:true}).click();
   assert.equal(await dodge.count(),0);
   const rests=frame.locator('.dnd-sheet-details').filter({has:frame.locator('summary').getByText('Descansos',{exact:true})});
   await rests.locator('summary').click();
   await rests.getByRole('button',{name:'Confirmar descanso corto'}).click();
   assert.match(await rests.innerText(),/1 \/ 3 dados de golpe/);
   assert.deepEqual(errors,[]);
   console.log((mobile?'Móvil emulado horizontal':'Escritorio')+': Esquivar gasta la acción; Fortaleza enana conserva el dado al rechazar y cura 6 PG al aceptar.');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
