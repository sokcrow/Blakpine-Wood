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
  const prompts=[];let direction='3';
  page.on('dialog',async d=>{prompts.push(d.message());await (direction?d.accept(direction):d.dismiss());});
  await page.addInitScript(mobile=>{
   localStorage.setItem('fh_editor_help_seen_v2','1');const random=Math.random;
   if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
   Math.random=()=>window.testRolls?.length?window.testRolls.shift():random();
  },mobile);
  await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
  await page.evaluate(map=>{
   const p=FHDndSheet.createPilot();p.name='Guerrera Trituradora';p.abilities.str=p.abilities.dex=8;
   p.features.feats=[{id:'crusher'}];
   p.attacks.push({...p.attacks[0],id:'mace',name:'Maza',damageDie:6,damageType:'bludgeoning',rangeFt:5});p.activeAttackId='mace';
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
  const body=frame.locator('body');
  const rolls=values=>body.evaluate((_,values)=>{window.testRolls=values;},values);
  const click=async element=>{if(mobile)await element.tap();else await element.click();};
  await body.evaluate(()=>{window.testDamage=[];new MutationObserver(records=>{
   for(const record of records)for(const el of record.addedNodes)
    if(el.classList?.contains('dnd-target-float'))window.testDamage.push(el.textContent.trim());
  }).observe(document.body,{childList:true});});
  const side=frame.locator('.dnd-opportunity-practice');
  await click(side.locator('summary'));
  const control=name=>side.getByRole('button',{name,exact:true});
  const turns='Pasar turno de práctica',start='Iniciar práctica de oportunidades',end='Finalizar práctica';
  const status=side.getByRole('status'),targets=frame.locator('.dnd-action-panel select').nth(1);
  await click(control(start));await targets.selectOption('opportunity-goblin');await click(control(turns));
  await rolls([.9,.34]);await click(attack);
  assert.match(prompts[0],/Triturador.*5 ft/);
  assert.match(prompts[0],/3 · Este/);
  assert.match(await status.innerText(),/5\/7 PG/);
  assert.match(await frame.locator('.dnd-action-panel').innerText(),/Fuera de alcance/);
  await click(control(end));
  await click(control(start));await targets.selectOption('opportunity-goblin');await click(control(turns));
  direction=null;await rolls([.99,0]);await click(attack);
  assert.match(await status.innerText(),/1\/7 PG.*Ventaja al atacarla/);
  assert.doesNotMatch(await frame.locator('.dnd-action-panel').innerText(),/Fuera de alcance/);
  await click(control(turns));assert.match(await status.innerText(),/Ventaja al atacarla/);
  await click(control(turns));assert.doesNotMatch(await status.innerText(),/Ventaja al atacarla/);
  await click(control(end));
  console.log((mobile?'Móvil horizontal emulado':'Escritorio')+': Triturador desplaza 5 ft y da ventaja contra el blanco tras crítico aunque no se mueva.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
