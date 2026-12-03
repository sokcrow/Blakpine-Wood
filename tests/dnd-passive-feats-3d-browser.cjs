'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const {input}=require('./dnd-progression.test.cjs');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  const mobile=!!process.env.DND_TEST_MOBILE;
  for(const id of process.argv.slice(3).length ? process.argv.slice(3) : ['tough','resilient','skill-expert']){
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   await page.route('**/*',r=>{
    const u=r.request().url();if(u.startsWith(base)||u.startsWith('data:'))return r.continue();
    if(u.includes('/three')&&u.endsWith('.js'))return r.fulfill({path:path.resolve(__dirname,'../juego/assets/vendor/three.min.js'),contentType:'application/javascript'});
    return r.abort();
   });
   page.setDefaultTimeout(15000);
   await page.addInitScript(mobile=>{
    localStorage.setItem('fh_editor_help_seen_v2','1');const random=Math.random;
    if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
    Math.random=()=>window.testRolls?.length?window.testRolls.shift():random();
   },mobile);
   await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
   const b=input('fighter',4);
   const choices=id==='resilient'?{ability:'wis'}:id==='skill-expert'?{ability:'wis',skill:'medicine',expertise:'medicine'}:{};
   const control=structuredClone(b);
   control.progression.advancements[4]={kind:'asi',abilities:['cha','cha']};
   b.progression.advancements[4]={kind:'feat',feat:{id,choices}};
   const next=structuredClone(b),controlNext=structuredClone(control);
   next.progression.level=controlNext.progression.level=5;
   const vitals=await page.evaluate(({b,control,next,controlNext,id,map})=>{
    const model=FHDndCreatorModel,text=FH_DND_CHARACTER_TEXT;
    const p=model.create(b,text).character,n=model.create(control,text).character;
    const out={baseHp:n.maxHp,featHp:p.maxHp,controlWis:n.abilities.wis,featWis:p.abilities.wis};
    let selected=p;
    if(id==='tough'){
     p.hp-=3;
     selected=FHDndProgression.advance(p,next,text);
     out.nextBaseHp=model.create(controlNext,text).character.maxHp;
     out.nextFeatHp=selected.maxHp;
     out.nextHp=selected.hp;
    }
    selected.name='Prueba de '+id;
    FHDndCharacterManager.registry(localStorage).upsert({name:selected.name,character:selected});
    importProject(map);
    return out;
   },{b,control,next,controlNext,id,map});
   const modes=page.locator('#fhModesBtn');if(!await modes.isVisible())await page.locator('#subbar > .fh-overflow-toggle').click();
   await modes.click();await page.locator('#fhModesDndLocal').click();
   const start=page.locator('#play3dLandscapeStart');if(await start.isVisible())await start.click();
   const creator=page.locator('#fh-dnd-guided-creator');await creator.locator('.dnd-saved-characters > summary').click();await creator.getByRole('button',{name:'Jugar con esta ficha',exact:true}).click();
   await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});
   const frame=page.frameLocator('#play3dFrame');
   const click=async el=>{if(mobile)await el.tap();else await el.click();};
   await click(frame.locator('#fhMenuToggle'));
   await click(frame.getByRole('tab',{name:'Estado',exact:true}));
   const tests=frame.locator('.dnd-test-panel');
   if(id==='tough'){
    assert.equal(vitals.featHp-vitals.baseHp,8);
    assert.equal(vitals.nextFeatHp-vitals.nextBaseHp,10);
    assert.equal(vitals.nextFeatHp-vitals.nextHp,3);
    assert.equal(await frame.locator('.dnd-sheet-vitals .dnd-stat-value').first().innerText(),vitals.nextHp+'/'+vitals.nextFeatHp);
    await click(frame.getByText('Descansos',{exact:true}));
    await click(frame.getByRole('button',{name:'Confirmar descanso largo'}));
    assert.equal(await frame.locator('.dnd-sheet-vitals .dnd-stat-value').first().innerText(),vitals.nextFeatHp+'/'+vitals.nextFeatHp);
    console.log(id,vitals);
   }else{
    assert.equal(vitals.featWis,vitals.controlWis+1);
    const stat=frame.locator('.dnd-ability-card').filter({hasText:'SAB'});
    assert.match(await stat.innerText(),new RegExp('Puntuación '+vitals.featWis));
    await click(tests.locator('summary'));
    const modifier=Math.floor((vitals.featWis-10)/2);
    const modal=frame.getByRole('dialog',{name:'Tirada D20'});
    if(id==='resilient'){
     await tests.getByLabel('Seleccionar salvación').selectOption('wis');
     const expected=10+modifier+2;
     await tests.getByLabel('Dificultad (CD)').fill(String(expected));
     for(const [random,die,outcome] of [[.46,10,'ÉXITO'],[.41,9,'FALLO']]){
      await frame.locator('body').evaluate((_,r)=>{window.testRolls=[r];},random);
      await click(tests.getByRole('button',{name:'Lanzar salvación'}));
      const result=frame.locator('.dnd-roll-result');
      const total=die+modifier+2;
      await result.getByText(new RegExp(outcome)).waitFor();
      assert.equal(await result.locator('.dnd-roll-result-die').innerText(),String(total));
     }
    }else{
     await tests.getByLabel('Seleccionar habilidad').selectOption('medicine');
     await click(tests.getByRole('button',{name:'Probar habilidad'}));
     assert.match(await modal.innerText(),new RegExp('D20 \\+'+(modifier+4)));
     await modal.locator('.dnd-roll-formula').evaluate(formula=>{
      // El resultado se cierra solo después de mostrarse; conservar su texto para la aserción.
      const result=new MutationObserver(()=>{
       if(formula.textContent.includes(' = ')){window.featSkillFormula=formula.textContent;result.disconnect();}
      });
      result.observe(formula,{childList:true,subtree:true,characterData:true});
     });
     await click(modal.getByRole('button',{name:'Tirar D20'}));
     const iframe=await (await page.locator('#play3dFrame').elementHandle()).contentFrame();
     const formula=await iframe.waitForFunction(()=>window.featSkillFormula,null,{timeout:22000});
     assert.match(await formula.jsonValue(),new RegExp('Medicina · \\d+ \\+'+(modifier+4)+' = '));
    }
    console.log(id,vitals,'modificador de SAB',modifier);
   }
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': verificado '+id);
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
