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
  async function openGame(){
   await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
   await page.evaluate(map=>{
    const p=FHDndSheet.createPilot();p.name='Lingüista de la mesa';p.abilities.int=16;p.features.feats=[{id:'linguist'}];
    const registry=FHDndCharacterManager.registry(localStorage);if(!registry.list().some(entry=>entry.name===p.name))registry.upsert({name:p.name,character:p});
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
   return frame;
  }
  let frame=await openGame();
  let panel=frame.locator('.dnd-linguist');
  const click=async element=>{if(mobile)await element.tap();else await element.click();};
  const secret='Mañana nos vemos en el puente 7.';
  await click(panel.locator('summary').first());
  await panel.getByLabel('Mensaje original').fill(secret);
  await click(panel.getByRole('button',{name:'Crear cifrado',exact:true}));
  await click(panel.getByText('Cifrado 1',{exact:true}));
  const code=panel.getByLabel('Texto cifrado para compartir');
  const encoded=await code.inputValue();assert.notEqual(encoded,secret.toUpperCase());
  const body=frame.locator('body'),roll=value=>body.evaluate((_,v)=>{window.testRolls=[v];},value);
  assert.doesNotMatch(await panel.textContent(),/Mañana nos vemos/);
  await click(panel.getByText('Resolver descifrado en la mesa',{exact:true}));
  await roll(0);await click(panel.getByRole('button',{name:'Tirar prueba de Inteligencia',exact:true}));
  assert.match(await panel.innerText(),/No se descifra/);assert.doesNotMatch(await panel.textContent(),/Mañana nos vemos/);
  await roll(.85);await click(panel.getByRole('button',{name:'Tirar prueba de Inteligencia',exact:true}));
  assert.match(await panel.innerText(),/INT: 18 → 18.*Mensaje descifrado: Mañana nos vemos/);
  await click(panel.getByText('Resolver descifrado en la mesa',{exact:true}));
  await click(panel.getByText('Ver original y CD (autor)',{exact:true}));
  assert.match(await panel.innerText(),/CD 18.*Mañana nos vemos/);
  frame=await openGame();panel=frame.locator('.dnd-linguist');
  await click(panel.locator('summary').first());await click(panel.getByText('Cifrado 1',{exact:true}));
  assert.equal(await panel.getByLabel('Texto cifrado para compartir').inputValue(),encoded);
  assert.doesNotMatch(await panel.textContent(),/Mañana nos vemos/);
  console.log((mobile?'Móvil horizontal emulado':'Escritorio')+': Lingüista crea y vuelve a abrir un cifrado; falla no revela; empate sí.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
