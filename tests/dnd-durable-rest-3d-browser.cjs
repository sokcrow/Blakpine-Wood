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
   await page.addInitScript(mobile=>{
    if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
    localStorage.setItem('fh_editor_help_seen_v2','1');
    const random=Math.random;
    Math.random=()=>window.armorTestDice?.length?window.armorTestDice.shift():random();
   },mobile);
   await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
   await page.evaluate(map=>{
    const p=FHDndSheet.createPilot();p.name='Prueba de Duro';p.hp=20;p.maxHp=60;p.level=3;p.abilities.con=16;
    p.hitDice={sides:10,total:3,available:2};p.features.feats=[{id:'durable'}];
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
   const rests=frame.locator('.dnd-sheet-details').filter({has:frame.locator('summary').getByText('Descansos',{exact:true})});
   await rests.locator('summary').click();
   const spend=rests.getByRole('button',{name:'Gastar un dado de golpe (d10)',exact:true});
   assert.equal(await spend.count(),0);
   await rests.getByRole('button',{name:'Confirmar descanso corto'}).click();
   await body.evaluate(()=>{window.armorTestDice=[0];});
   if(mobile)await spend.tap();else await spend.click();
   assert.match(await rests.innerText(),/1 \/ 3 dados de golpe/);
   assert.equal(await frame.getByText('PG 26/60',{exact:true}).isVisible(),true);
   await rests.getByRole('button',{name:'Cerrar recuperación'}).click();
   assert.equal(await spend.count(),0);
   await rests.getByRole('button',{name:'Confirmar descanso largo'}).click();
   assert.equal(await frame.getByText('PG 60/60',{exact:true}).isVisible(),true);
   await rests.getByRole('button',{name:'Confirmar descanso corto'}).click();
   assert.match(await rests.innerText(),/2 \/ 3 dados de golpe/);
   assert.equal(await spend.isDisabled(),true);
   await frame.getByRole('button',{name:'Rondas',exact:true}).click();
   assert.equal(await rests.getByRole('button',{name:'Confirmar descanso corto'}).isDisabled(),true);
   assert.equal(await spend.count(),0);
   assert.deepEqual(errors,[]);
   console.log((mobile?'Móvil emulado horizontal':'Escritorio')+': Duro recupera 6 PG con un 1 (CON +3), gasta un solo dado y conserva el saldo de descanso largo.');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
