'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
const cases=[
 {level:4,feat:'lightly-armored',ability:'dex',armor:'Cuero',armorId:'leather',ac:14,str:16,shield:false},
 {level:8,feat:'moderately-armored',ability:'str',armor:'Coraza',armorId:'breastplate',ac:18,str:17,shield:true},
 {level:12,feat:'heavily-armored',ability:'str',armor:'Cota de malla',armorId:'chain',ac:18,str:18,shield:true}
];
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const spec of cases.filter(x=>!process.argv[3]||x.feat===process.argv[3])){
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
   },mobile);
   await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
   const b=input('wizard',spec.level);
   b.name='Mago, nivel '+spec.level;
   delete b.equipmentMode; // Equipo acordado con el DM; no cambia el kit inicial de mago.
   Object.assign(b,{armorId:'none',shield:false,weaponId:'dagger'});
   for(const x of cases.filter(x=>x.level<=spec.level)){
    b.progression.advancements[x.level]={kind:'feat',feat:{id:x.feat,choices:{ability:x.ability}}};
   }
   const prior=input('wizard',spec.level-1);
   prior.name=b.name;
   for(const x of cases.filter(x=>x.level<spec.level))prior.progression.advancements[x.level]=structuredClone(b.progression.advancements[x.level]);
   const checks=await page.evaluate(({b,prior,spec,map})=>{
    const mdl=FHDndCreatorModel,text=FH_DND_RULES_TEXT,reg=FHDndCharacterManager.registry(localStorage);
    const control=structuredClone(b);
    control.progression.advancements[spec.level]={kind:'asi',abilities:['cha','cha']};
    const equipped={...control,armorId:spec.armorId,shield:false};
    const invalid=input=>{try{mdl.create(input,text);return null;}catch(e){return e.message;}};
    const beforeWithArmor=invalid(equipped);
    const beforeWithShield=invalid({...control,shield:true});
    const withoutPrereq=spec.level===4?null:structuredClone(b);
    if(withoutPrereq)withoutPrereq.progression.advancements[spec.level-4]={kind:'asi',abilities:['cha','cha']};
    const character=mdl.create(b,text).character;
    const previous=mdl.create(prior,text).character;
    reg.upsert({name:previous.name,character:previous});
    importProject(map);
    const t=FH_DND_CONTENT_TEXT,f=FH_DND_FEAT_TEXT;
    return {labels:{levelUp:t.levelUp,prefix:t.level+' '+spec.level+' · ',advancement:t.advancement,feat:t.feat,
     ability:f.ability,spellbook:t.spellbook,prepared:t.prepared,cantrips:t.classCantrips},
     beforeWithArmor,beforeWithShield,withoutPrereq:withoutPrereq?invalid(withoutPrereq):null,
     previous:mdl.create(control,text).character.abilities, current:character.abilities};
   },{b,prior,spec,map});
   assert.equal(checks.beforeWithArmor,'DND_ARMOR_TRAINING');
   if(spec.level<12)assert.equal(checks.beforeWithShield,'DND_ARMOR_TRAINING');
   if(spec.level===8)assert.equal(checks.withoutPrereq,'DND_FEAT_PREREQUISITE');
   if(spec.level===12)assert.equal(checks.withoutPrereq,'DND_FEAT_PREREQUISITE');
   assert.equal(checks.current[spec.ability],checks.previous[spec.ability]+1);
   const click=el=>mobile?el.tap():el.click();
   const dialog=page.locator('#fh-dnd-guided-creator'),next=dialog.locator('.dnd-creator-primary');
   const modes=page.locator('#fhModesBtn');if(!await modes.isVisible())await click(page.locator('#subbar > .fh-overflow-toggle'));
   await click(modes);await click(page.locator('#fhModesDndLocal'));
   const start=page.locator('#play3dLandscapeStart');if(await start.isVisible())await click(start);
   await click(dialog.locator('.dnd-saved-characters > summary'));
   await click(dialog.getByRole('button',{name:checks.labels.levelUp,exact:true}));
   for(let i=0;i<3;i++)await click(next);
   const L=checks.labels;
   await dialog.getByLabel(L.prefix+L.advancement,{exact:true}).selectOption('feat');
   await dialog.getByLabel(L.prefix+L.feat,{exact:true}).selectOption(spec.feat);
   await dialog.getByLabel(L.prefix+L.ability,{exact:true}).selectOption(spec.ability);
   await click(next);
   for(const legend of [L.cantrips,L.spellbook,L.prepared]){
    const list=dialog.getByRole('group').filter({has:page.locator('legend').filter({hasText:new RegExp('^'+legend+' · ')})});
    if(!await list.count())continue;
    for(let j=0;j<30;j++){
     const c=list.locator('input[type=checkbox]:not(:checked):enabled').first();
     if(!await c.count())break;
     await click(c);
    }
   }
   await click(next);
   assert.equal(await dialog.locator('.dnd-creator-panel').getAttribute('data-step'),'5',await dialog.getByRole('alert').innerText());
   const armor=dialog.getByRole('group',{name:'Armadura',exact:true});
   assert.equal(await armor.getByRole('button',{name:spec.armor,exact:true}).count(),0);
   await click(dialog.getByRole('checkbox',{name:'El DM confirmó la entrega de armadura o escudo'}));
   await click(armor.getByRole('button',{name:spec.armor,exact:true}));
   assert.equal(await armor.getByRole('button',{name:spec.armor,exact:true}).getAttribute('aria-pressed'),'true');
   const shield=dialog.getByRole('checkbox',{name:'Escudo (+2 CA)',exact:true});
   assert.equal(await shield.count(),spec.shield?1:0);
   if(spec.shield)await click(shield);
   const nextTier=cases.find(x=>x.level===spec.level+4);
   if(nextTier)assert.equal(await armor.getByRole('button',{name:nextTier.armor,exact:true}).count(),0);
   await click(next);
   await dialog.getByRole('button',{name:'Guardar personaje',exact:true}).waitFor();
   await click(next);
   await dialog.waitFor({state:'detached'});
   const gear=await page.evaluate(()=>{
    const p=FHDndCharacterManager.registry(localStorage).current().sheet;
    const input=p.features.creation.input;
    return [input.armorId,input.shield,p.armorClass,p.inventory.items.find(i=>i.id===input.armorId)?.quantity,p.inventory.items.find(i=>i.id==='shield')?.quantity||0];
   });
   assert.deepEqual(gear,[spec.armorId,spec.shield,spec.ac,1,spec.shield?1:0]);
   await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});
   const frame=page.frameLocator('#play3dFrame');
   await click(frame.locator('#fhMenuToggle'));await click(frame.getByRole('tab',{name:'Estado',exact:true}));
   const card=frame.locator('.dnd-sheet-vitals .dnd-stat-card').filter({has:frame.getByText('CA',{exact:true})});
   assert.equal(await card.locator('.dnd-stat-value').innerText(),String(spec.ac));
   for(const [ab,value] of [['FUE',spec.str],['DES',16]]){
    const attr=frame.locator('.dnd-ability-card').filter({has:frame.getByText(ab,{exact:true})});
    assert.equal(await attr.locator('.dnd-stat-detail').innerText(),'Puntuación '+value);
   }
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': '+spec.feat+' · '+spec.armor+(spec.shield?' + escudo':'')+' · CA '+spec.ac);
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
