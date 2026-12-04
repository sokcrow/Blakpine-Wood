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
  let dialogs=0;
  page.on('dialog',async d=>{assert.match(d.message(),/Usar Perforador/);dialogs++;await (dialogs===1?d.dismiss():d.accept("2"));});
  await page.addInitScript(mobile=>{
   localStorage.setItem('fh_editor_help_seen_v2','1');const random=Math.random;
   if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
   Math.random=()=>window.testRolls?.length?window.testRolls.shift():random();
  },mobile);
  await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
  await page.evaluate(map=>{
   const p=FHDndSheet.createPilot();p.name='Guerrera Perforadora de prueba';p.attacks[0].damageType='piercing';p.features.feats=[{id:'piercer'}];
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
  const clock=frame.locator('.fh-dnd-clock');
  const rounds=clock.getByRole('button',{name:'Rondas',exact:true});
  const advance=clock.getByRole('button',{name:'Cerrar ronda (+6 s)',exact:true});
  const explore=clock.getByRole('button',{name:'Exploración',exact:true});
  const rolls=values=>frame.locator('body').evaluate((_,values)=>{window.testRolls=values;},values);
  const left=()=>frame.locator('body').evaluate(()=>window.testRolls.length);
  const damage=[];
  await frame.locator('body').evaluate(()=>{window.testDamage=[];new MutationObserver(records=>{
   for(const record of records)for(const el of record.addedNodes)
    if(el.classList?.contains('dnd-target-float'))window.testDamage.push(parseInt(el.textContent,10));
  }).observe(document.body,{childList:true});});
  // Exploración conserva la prueba libre. El 15 impacta y 7 + 3 = 10.
  await rolls([.70,.75]);await attack.click();assert.equal(await left(),0);assert.equal(dialogs,0);
  await rounds.click();
  const timestamp=()=>clock.locator('output').innerText();
  const seconds=label=>{const [h,m,s]=label.split(' · ')[1].split(':').map(Number);return h*3600+m*60+s;};
  const first=await timestamp();
  // Rechazar no altera el crítico: 8 + 5 + 2 + 3 = 18.
  await rolls([.99,.5,.125]);await attack.click();assert.equal(await left(),0);
  assert.equal(await attack.isDisabled(),true);assert.equal(dialogs,1);
  assert.equal(await timestamp(),first);
  await advance.click();assert.equal(await attack.isEnabled(),true);
  assert.equal((seconds(await timestamp())-seconds(first)+86400)%86400,6);
  // Aceptar conserva el nuevo 1: 8 + 5 + 1 + 3 = 17.
  await rolls([.99,.5,.125,0]);await attack.click();assert.equal(await left(),0);assert.equal(dialogs,2);
  assert.equal(await attack.isDisabled(),true);
  damage.push(...await frame.locator('body').evaluate(()=>window.testDamage));
  assert.deepEqual(damage,[10,18,17]);
  if(process.env.DND_TEST_SCREENSHOT)await page.screenshot({path:process.env.DND_TEST_SCREENSHOT});
  const during=await timestamp();await explore.click();
  assert.equal(seconds(await timestamp()),seconds(during));assert.equal(await attack.isEnabled(),true);
  console.log('WebGL D&D: Estado → Rondas y Atacar. Exploración 10, crítico sin repetir 18, con repetición 17; cierre +6 s.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
