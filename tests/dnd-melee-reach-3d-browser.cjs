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
  await page.addInitScript(mobile=>{
   localStorage.setItem('fh_editor_help_seen_v2','1');const random=Math.random;
   if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
   Math.random=()=>window.testRolls?.length?window.testRolls.shift():random();
  },mobile);
  await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
  await page.evaluate(map=>{
   const p=FHDndSheet.createPilot();p.name='Guerrera de alcance';p.attacks.push({...p.attacks[0],id:'glaive',name:'Guja',rangeFt:10,damageDie:10,damageType:'slashing',heavy:true});p.features.feats=[{id:'great-weapon-master'}];
   FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
   const floor=map.floors[0],marker=floor.items.find(i=>i.id==='dummy_dnd'),spawn=floor.items.find(i=>i.type==='spawn');
   marker.x=spawn.x+1.5;marker.y=spawn.y;marker.blocksMovement=false;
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
  const weapons=frame.locator('.dnd-action-panel select').nth(0);
  assert.equal(await attack.isDisabled(),true);
  assert.match(await frame.locator('.dnd-target-info').innerText(),/Fuera de alcance \(5 ft\)/);
  // Tanto el botón como el atajo respetan el alcance, sin consumir dados.
  const body=frame.locator('body');
  await body.evaluate(()=>{window.testRolls=[.70,.75];});
  await body.press('f');
  assert.equal(await body.evaluate(()=>window.testRolls.length),2);
  const power=frame.getByLabel(/Maestro de armas a dos manos/);
  assert.equal(await power.isVisible(),false);
  await body.evaluate(()=>{window.testDamage=[];new MutationObserver(records=>{
   for(const record of records)for(const el of record.addedNodes)
    if(el.classList?.contains('dnd-target-float'))window.testDamage.push(el.textContent.trim());
  }).observe(document.body,{childList:true});});
  await weapons.selectOption('glaive');
  assert.equal(await power.isVisible(),true);
  assert.equal(await attack.isEnabled(),true);
  if(mobile)await attack.tap();else await attack.click();
  assert.equal(await body.evaluate(()=>window.testRolls.length),0);
  const hit=async values=>{
   await body.evaluate((_,values)=>{window.testRolls=values;},values);
   if(mobile)await attack.tap();else await attack.click();
  };
  await power.check();await hit([.45,.75]);
  assert.equal(await power.isChecked(),false);
  await power.check();await hit([.70,.75]);
  assert.deepEqual(await body.evaluate(()=>window.testDamage),['11','Fallo','21']);
  await weapons.selectOption('flail');
  assert.equal(await attack.isDisabled(),true);
  await weapons.selectOption('javelin');
  assert.equal(await attack.isDisabled(),true,'no habilitar alcance de proyectiles aquí');
  console.log((mobile?'Móvil horizontal emulado':'Escritorio')+': el mismo blanco está fuera del alcance del mayal, pero la guja lo alcanza; el ataque potente cambia la tirada, añade 10 solo si impacta y se desmarca.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
