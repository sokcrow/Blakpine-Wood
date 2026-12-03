'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720},ignoreHTTPSErrors:true});
  await page.route('**/*',r=>{
   const u=r.request().url();if(u.startsWith(base)||u.startsWith('data:'))return r.continue();
   if(u.includes('/three')&&u.endsWith('.js'))return r.fulfill({path:path.resolve(__dirname,'../juego/assets/vendor/three.min.js'),contentType:'application/javascript'});
   return r.abort();
  });
  let dialogs=0;
  page.on('dialog',async d=>{assert.match(d.message(),/Usar Perforador/);dialogs++;await d.accept();});
  await page.addInitScript(()=>{
   localStorage.setItem('fh_editor_help_seen_v2','1');const random=Math.random;
   Math.random=()=>window.testRolls?.length?window.testRolls.shift():random();
  });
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
  const dialog=page.locator('#fh-dnd-guided-creator');await dialog.locator('.dnd-saved-characters > summary').click();await dialog.getByRole('button',{name:'Jugar con esta ficha',exact:true}).click();
  await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});
  const result=await page.frameLocator('#play3dFrame').locator('body').evaluate(()=>{
   const s=FHDndCombatSession;s.creatureTurn({actorId:'player',phase:'start'});
   window.testRolls=[.99,.5,.125,0]; // 20; extra crítico 5, Perforador 2, reemplazo 1.
   const hit=s.attack('dummy_dnd');
   const repeated=s.attack('dummy_dnd'); // No se puede gastar otra acción en el turno.
   return {mode:s.getStatus().rulesetId,hit,repeat:repeated,rollsLeft:window.testRolls.length};
  });
  assert.equal(result.mode,'dnd');
  assert.equal(result.hit?.critical,true);
  assert.deepEqual(result.hit.damageRolls,[8,5,1]);
  assert.equal(result.hit.damage,17);assert.equal(result.hit.piercerRerolled,true);
  assert.equal(result.repeat,null);assert.equal(result.rollsLeft,0);assert.equal(dialogs,1);
  console.log('WebGL D&D: crítico 8 + 5 + nuevo 1 + 3 = 17; la tirada nueva se conserva aunque empeore.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
