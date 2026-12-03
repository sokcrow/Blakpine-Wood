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
  const prompts=[];let accept=true;
  page.on('dialog',async d=>{prompts.push(d.message());await (accept?d.accept():d.dismiss());});
  await page.addInitScript(mobile=>{
   localStorage.setItem('fh_editor_help_seen_v2','1');const random=Math.random;
   if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
   Math.random=()=>window.testRolls?.length?window.testRolls.shift():random();
  },mobile);
  await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
  await page.evaluate(map=>{
   const p=FHDndSheet.createPilot();p.name='Guerrera Rebanadora';p.abilities.str=p.abilities.dex=8;
   p.features.feats=[{id:'slasher'}];
   p.attacks.push({...p.attacks[0],id:'scimitar',name:'Cimitarra',damageDie:6,damageType:'slashing',rangeFt:5,finesse:true});p.activeAttackId='scimitar';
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
  assert.match(prompts[0],/Rebanador.*10 ft/);
  assert.match(await status.innerText(),/5\/7 PG.*Velocidad: 20 ft/);
  assert.doesNotMatch(await status.innerText(),/Desventaja en ataques/);
  await click(control(turns));assert.match(await status.innerText(),/Velocidad: 20 ft/);
  await click(control(turns));assert.doesNotMatch(await status.innerText(),/Velocidad: 20 ft/);
  await click(control(end));
  await click(control(start));await targets.selectOption('opportunity-goblin');await click(control(turns));
  accept=false;await rolls([.99,0]);await click(attack);
  assert.match(await status.innerText(),/1\/7 PG.*Desventaja en ataques/);
  assert.doesNotMatch(await status.innerText(),/Velocidad: 20 ft/);
  await click(control(turns));assert.match(await status.innerText(),/Desventaja en ataques/);
  await click(control(turns));assert.doesNotMatch(await status.innerText(),/Desventaja en ataques/);
  await click(control(end));
  console.log((mobile?'Móvil horizontal emulado':'Escritorio')+': Rebanador reduce velocidad opcionalmente y aplica desventaja en crítico hasta el propio turno.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
