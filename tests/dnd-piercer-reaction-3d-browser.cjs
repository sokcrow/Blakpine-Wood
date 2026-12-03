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
  const prompts=[];let acceptPiercer=false;
  page.on('dialog',async d=>{prompts.push(d.message());await (d.message().includes('Usar Perforador')&&!acceptPiercer?d.dismiss():d.accept());});
  await page.addInitScript(mobile=>{
   localStorage.setItem('fh_editor_help_seen_v2','1');const random=Math.random;
   if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
   Math.random=()=>window.testRolls?.length?window.testRolls.shift():random();
  },mobile);
  await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
  await page.evaluate(map=>{
   const p=FHDndSheet.createPilot();p.name='Guerrera Perforadora';p.abilities.str=10;
   p.activeAttackId='javelin';p.features.feats=[{id:'piercer'}];
   FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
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
  const side=frame.locator('.dnd-opportunity-practice');
  await side.locator('summary').click();
  const button=name=>side.getByRole('button',{name,exact:true});
  const click=async name=>{if(mobile)await button(name).tap();else await button(name).click();};
  const status=side.getByRole('status'),body=frame.locator('body');
  const rolls=values=>body.evaluate((_,values)=>{window.testRolls=values;},values);
  const begin='Iniciar práctica de oportunidades',finish='Finalizar práctica',walk='Alejar criatura 5 ft';
  await click(begin);
  await rolls([.7,.5]);await click(walk);
  assert.match(prompts[0],/ataque de oportunidad/);
  assert.match(prompts[1],/Usar Perforador.*4/);
  assert.match(await status.innerText(),/3\/7 PG.*impacto, 4 PG/);
  await click(finish);await click(begin);
  acceptPiercer=true;
  await rolls([.7,.5,0]);await click(walk);
  assert.match(prompts[3],/Usar Perforador.*4/);
  assert.match(await status.innerText(),/6\/7 PG.*impacto, 1 PG/);
  assert.equal(await body.evaluate(()=>FHDndCombatSession.canReact('player')),false);
  console.log((mobile?'Móvil horizontal emulado':'Escritorio')+': Perforador en ataque de oportunidad ofrece repetir 4; al aceptar aplica el nuevo 1.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
