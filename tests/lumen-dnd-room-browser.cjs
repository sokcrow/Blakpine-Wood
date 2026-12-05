'use strict';
// Browser isolation test for the room bridge. The Firestore protocol has a separate emulator test.
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const {input}=require('./dnd-progression.test.cjs');
const base=new URL(process.argv[2]||'http://127.0.0.1:8965/').href;
const releaseId='11111111-1111-4111-a111-111111111111';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,
  args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  for(const [uid,mobile]of [['dm',false],['player',true]]){
   const viewport=mobile?{width:844,height:390}:{width:1280,height:720};
   const ctx=await browser.newContext({viewport,hasTouch:mobile});
   const page=await ctx.newPage();
   try{
    await page.route('**/*',r=>{
     const url=r.request().url();
     if(url===base+'portal/__dnd_room_test')return r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="./portal.css"><main id="room" class="game-room"></main>'});
     if(url.startsWith(base)||url.startsWith('data:'))return r.continue();
     if(url.includes('/three')&&url.endsWith('.js'))return r.fulfill({path:path.resolve(__dirname,'../juego/assets/vendor/three.min.js'),contentType:'application/javascript'});
     return r.abort();
    });
    await page.addInitScript(mobile=>{
     localStorage.setItem('fh_editor_help_seen_v2','1');
     if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('Fullscreen not supported in the touch emulator'));
    },mobile);
    const press=el=>mobile?el.tap():el.click();
    await page.goto(base+'portal/__dnd_room_test');
    await page.evaluate(async({map,uid,releaseId})=>{
     const {mountGameRoom}=await import('./game-room.js');
     const loaded={context:{rulesetId:'dnd',uid},session:{roomId:'A'.repeat(32),releaseId},
      payload:{mapName:'D&D simultáneo: mapa únicamente',revision:1,project:map}};
     await mountGameRoom({element:document.querySelector('#room'),campaignId:'a'.repeat(20),
      store:{load:async(_cid,validate)=>{validate(map);return loaded;},watch:(_cid,_ctx,_s,close)=>{window.closeFixtureRoom=close;return ()=>{};}}});
    },{map,uid,releaseId});
    const play=page.getByRole('button',{name:'Entrar al mapa',exact:true}),shell=page.frameLocator('#room > iframe');
    await play.waitFor();
    await page.waitForFunction(()=>document.querySelector('#room button')?.disabled===false);
    const f=page.frames().find(f=>f.url().includes('lumenPlayer=1'));assert.ok(f);
    const b=input('fighter',4);b.name='Prueba '+uid;
    await f.evaluate(b=>{
     const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
     FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    },b);
    await press(play);
    const landscape=shell.locator('#play3dLandscapeStart');
    if(await landscape.isVisible())await press(landscape);
    const creator=shell.locator('#fh-dnd-guided-creator');
    await press(creator.locator('.dnd-saved-characters > summary'));
    await press(creator.getByRole('button',{name:'Jugar con esta ficha',exact:true}));
    await f.waitForFunction(()=>preview3DRunning||preview3DDiagnosticFailed,null,{timeout:55000});
    assert.equal(await f.evaluate(()=>preview3DRunning),true);
    const local=await f.evaluate(()=>({id:previewSaveSession?.identity,role:previewSaveSession?.role}));
    assert.equal(local.id.rulesetId,'dnd');
    assert.equal(local.id.mapId,map.createdAt);assert.equal(local.id.saveId,'sala-'+releaseId);
    await page.evaluate(()=>window.closeFixtureRoom());
    assert.equal(await page.locator('#room > iframe').isHidden(),true);
    console.log(uid+' entra en D&D 3D con la versión del mapa; cierre observado, '+viewport.width+'×'+viewport.height);
   }finally{await ctx.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
