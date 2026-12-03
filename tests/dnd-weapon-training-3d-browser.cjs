'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const trained of [false,true]){
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   page.setDefaultTimeout(17000);
   await page.route('**/*',r=>{
    const url=r.request().url();
    if(url.startsWith(base)||url.startsWith('data:'))return r.continue();
    if(url.includes('/three')&&url.endsWith('.js'))return r.fulfill({path:path.resolve(__dirname,'../juego/assets/vendor/three.min.js'),contentType:'application/javascript'});
    return r.abort();
   });
   await page.addInitScript(mobile=>{
    localStorage.setItem('fh_editor_help_seen_v2','1');
    if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
    const random=Math.random;
    Math.random=()=>window.testRolls?.length?window.testRolls.shift():random();
   },mobile);
   const b=input('sorcerer',3);
   b.name='Hechicera de la lanza';
   b.weaponId='spear';b.equipmentChoices.weapon={option:'simple',picks:['spear']};
   await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
   const setup=await page.evaluate(({b,map})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    const reg=FHDndCharacterManager.registry(localStorage);
    reg.upsert({name:p.name,character:p});
    const floor=map.floors[0],marker=floor.items.find(i=>i.id==='dummy_dnd'),spawn=floor.items.find(i=>i.type==='spawn');
    marker.x=spawn.x+.6;marker.y=spawn.y;marker.blocksMovement=false;
    importProject(map);
    const t=FH_DND_CONTENT_TEXT,f=FH_DND_FEAT_TEXT;
    return {inventory:p.inventory,bonus:FHDndSheet.attack(p).attackBonus,proficient:p.attacks.find(a=>a.id==='spear').proficient,
      dex:p.abilities.dex,levelUp:t.levelUp,prefix:t.level+' 4 · ',advancement:t.advancement,feat:t.feat,
      attribute:f.ability,weapon:FH_DND_SUPPLEMENT_TEXT.weapon,spells:t.classSpells,cantrips:t.classCantrips};
   },{b,map});
   assert.equal(setup.proficient,false);
   assert.equal(setup.bonus,3);
   const click=el=>mobile?el.tap():el.click();
   const modes=page.locator('#fhModesBtn');if(!await modes.isVisible())await click(page.locator('#subbar > .fh-overflow-toggle'));
   await click(modes);await click(page.locator('#fhModesDndLocal'));
   const start=page.locator('#play3dLandscapeStart');if(await start.isVisible())await click(start);
   const dialog=page.locator('#fh-dnd-guided-creator'),next=dialog.locator('.dnd-creator-primary');
   await click(dialog.locator('.dnd-saved-characters > summary'));
   if(trained){
    await click(dialog.getByRole('button',{name:setup.levelUp,exact:true}));
    for(let i=0;i<3;i++)await click(next);
    await dialog.getByLabel(setup.prefix+setup.advancement,{exact:true}).selectOption('feat');
    await dialog.getByLabel(setup.prefix+setup.feat,{exact:true}).selectOption('weapon-master');
    await dialog.getByLabel(setup.prefix+setup.attribute,{exact:true}).selectOption('dex');
    await click(next);
    const chosen=['spear','longsword','longbow','shortbow'];
    for(let i=0;i<chosen.length;i++){
     const chooser=dialog.getByLabel(setup.prefix+setup.weapon+' '+(i+1),{exact:true});
     if(i)assert.equal(await chooser.locator('option[value="spear"]').count(),0);
     await chooser.selectOption(chosen[i]);
    }
    for(const legend of [setup.cantrips,setup.spells]){
     const list=dialog.getByRole('group').filter({has:page.locator('legend').filter({hasText:new RegExp('^'+legend+' · ')})});
     for(let j=0;j<20;j++){
      const spell=list.locator('input[type=checkbox]:not(:checked):enabled').first();
      if(!await spell.count())break;
      await click(spell);
     }
    }
    await click(next);
    assert.equal(await dialog.locator('.dnd-creator-panel').getAttribute('data-step'),'5',await dialog.getByRole('alert').innerText());
    await click(next);
    await dialog.getByRole('button',{name:'Guardar personaje',exact:true}).waitFor();
    await click(next);
    await dialog.waitFor({state:'detached'});
    const result=await page.evaluate(()=>{
     const p=FHDndCharacterManager.registry(localStorage).current().sheet;
     return {weapons:p.features.feats.find(f=>f.id==='weapon-master')?.weapons,inventory:p.inventory,dex:p.abilities.dex,bonus:FHDndSheet.attack(p).attackBonus};
    });
    assert.deepEqual(result,{weapons:chosen,inventory:setup.inventory,dex:setup.dex+1,bonus:setup.bonus+2});
   }else await click(dialog.getByRole('button',{name:'Jugar con esta ficha',exact:true}));
   await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});
   const frame=page.frameLocator('#play3dFrame');
   await click(frame.locator('#fhMenuToggle'));await click(frame.getByRole('tab',{name:'Estado',exact:true}));
   const action=frame.locator('.dnd-action-panel');
   assert.equal(await action.locator('select').first().inputValue(),'spear');
   await action.locator('select').nth(1).selectOption('dummy_dnd');
   const body=frame.locator('body');
   await body.evaluate(()=>{
    window.testDamage=[];window.testRolls=[.31,0]; // D20=7; hace falta competencia para superar CA 10.
    new MutationObserver(records=>{
     for(const record of records)for(const el of record.addedNodes)
      if(el.classList?.contains('dnd-target-float'))window.testDamage.push(el.textContent.trim());
    }).observe(document.body,{childList:true});
   });
   await click(action.getByRole('button',{name:'Atacar (F)',exact:true}));
   assert.deepEqual(await body.evaluate(()=>window.testDamage),trained?['4']:['Fallo']);
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': lanza con d20=7 '+(trained?'impacta por competencia y hace 4 PG':'falla al empatar CA 10'));
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
