'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  const mobile=!!process.env.DND_TEST_MOBILE;
  const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
  await page.route('**/*',r=>{
   const u=r.request().url();if(u.startsWith(base)||u.startsWith('data:'))return r.continue();
   if(u.includes('/three')&&u.endsWith('.js'))return r.fulfill({path:path.resolve(__dirname,'../juego/assets/vendor/three.min.js'),contentType:'application/javascript'});
   return r.abort();
  });
  const prompts=[];let policy=[];
  page.on('dialog',async d=>{prompts.push(d.message());await (policy.shift()?d.accept():d.dismiss());});
  await page.addInitScript(mobile=>{
   localStorage.setItem('fh_editor_help_seen_v2','1');const random=Math.random;
   if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
   Math.random=()=>window.testRolls?.length?window.testRolls.shift():random();
  },mobile);
  await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
  await page.evaluate(map=>{
   const p=FHDndSheet.createPilot();p.name='Guerrera salvaje';p.features.feats=[{id:'savage-attacker'},{id:'great-weapon-master'}];
   p.activeAttackId='greatsword';
   FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
   const floor=map.floors[0],marker=floor.items.find(i=>i.id==='dummy_dnd'),spawn=floor.items.find(i=>i.type==='spawn');
   marker.x=spawn.x+.6;marker.y=spawn.y;marker.blocksMovement=false;
   importProject(map);
  },map);
  const modes=page.locator('#fhModesBtn');if(!await modes.isVisible())await page.locator('#subbar > .fh-overflow-toggle').click();
  await modes.click();await page.locator('#fhModesDndLocal').click();
  const gate=page.locator('#play3dLandscapeStart');if(await gate.isVisible())await gate.click();
  const dialog=page.locator('#fh-dnd-guided-creator');await dialog.locator('.dnd-saved-characters > summary').click();await dialog.getByRole('button',{name:'Jugar con esta ficha',exact:true}).click();
  await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});
  const frame=page.frameLocator('#play3dFrame');
  await frame.locator('#fhMenuToggle').click();
  await frame.getByRole('tab',{name:'Estado',exact:true}).click();
  const attack=frame.getByRole('button',{name:'Atacar (F)',exact:true});
  await frame.locator('.dnd-action-panel select').nth(1).selectOption('dummy_dnd');
  const bonus=frame.getByRole('button',{name:'Atacar de nuevo (acción adicional)',exact:true});
  const clock=frame.locator('.fh-dnd-clock');
  const body=frame.locator('body');
  const rolls=values=>body.evaluate((_,values)=>{window.testRolls=values;},values);
  const click=async element=>{if(mobile)await element.tap();else await element.click();};
  await body.evaluate(()=>{window.testDamage=[];new MutationObserver(records=>{
   for(const record of records)for(const el of record.addedNodes)
    if(el.classList?.contains('dnd-target-float'))window.testDamage.push(el.textContent.trim());
  }).observe(document.body,{childList:true});});
  await click(clock.getByRole('button',{name:'Rondas',exact:true}));
  const next=()=>click(clock.getByRole('button',{name:'Cerrar ronda (+6 s)',exact:true}));
  policy=[true,false];
  await rolls([.99,.6,.7,0,0]);await click(attack);
  assert.match(prompts[0],/dados de arma suman 9/);
  assert.match(prompts[1],/original 9.*nueva tirada 2/);
  assert.equal(await bonus.isEnabled(),true);
  await rolls([.99,0,0]);await click(bonus);
  assert.equal(prompts.length,2,'el segundo ataque del turno no vuelve a ofrecer la dote');
  await next();
  policy=[true,true];await rolls([.75,0,0,.99,.99]);await click(attack);
  assert.match(prompts[3],/original 2.*nueva tirada 12/);
  await next();
  policy=[false,true,true];await rolls([.99,0,0]);await click(attack);
  await rolls([.75,0,0,.99,.99]);await click(bonus);
  assert.equal(prompts.length,7,'rechazar la primera pregunta conserva el uso para el segundo ataque');
  assert.deepEqual(await body.evaluate(()=>window.testDamage),['24','17','15','17','15']);
  console.log((mobile?'Móvil horizontal emulado':'Escritorio')+': Atacante salvaje permite elegir el grupo original o el nuevo; una repetición por turno.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
