'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['sharpshooter','spell-sniper'].filter(x=>!process.argv[3]||x===process.argv[3])){
   const prompts=[];let answers=[];
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   page.setDefaultTimeout(17000);
   page.on('dialog',async d=>{
    prompts.push(d.message());const a=answers.shift();
    if(typeof a==="string"||a===true)await d.accept(typeof a==="string"?a:undefined);else await d.dismiss();
   });
   await page.route('**/*',r=>{
    const url=r.request().url();
    if(url.startsWith(base)||url.startsWith('data:'))return r.continue();
    if(url.includes('/three')&&url.endsWith('.js'))return r.fulfill({path:path.resolve(__dirname,'../juego/assets/vendor/three.min.js'),contentType:'application/javascript'});
    return r.abort();
   });
   await page.addInitScript(mobile=>{
    localStorage.setItem('fh_editor_help_seen_v2','1');
    const random=Math.random;Math.random=()=>window.testSceneDice?.length?window.testSceneDice.shift():random();
    if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
   },mobile);
   await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
   const caster=id==='spell-sniper',b=input(caster?'wizard':'fighter',4);b.name='Prueba de '+id;
   if(!caster){b.equipmentMode=undefined;b.weaponId='dart';b.shield=false;b.armorId='chain';}
   b.progression.advancements[4]={kind:'feat',feat:{id,choices:caster?{magicClass:'druid',cantrip:'thorn-whip'}:{}}};
   const setup=await page.evaluate(({b,map,id})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    if(id==='spell-sniper'&&!p.features.feats.find(f=>f.id===id)?.spells.some(s=>s.id==='thorn-whip'&&s.ability==='wis'))throw Error('No obtuvo el truco de druida');
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    const floor=map.floors[0],spawn=floor.items.find(x=>x.type==='spawn');
    floor.items=[{...floor.items.find(x=>x.type==='room'),x:1,y:1,w:29,h:23,blocksViewOutside:false},{...spawn,x:3,y:12}];
    map.initialGameState.clock={year:2026,month:6,day:1,minutes:720};
    importProject(map);
    return {magic:FH_DND_BESTIARY_TEXT.spell,cast:FH_DND_BESTIARY_TEXT.cast,
     components:FH_DND_BESTIARY_TEXT.components,confirm:FH_DND_BESTIARY_TEXT.confirm};
   },{b,map,id});
   const click=el=>mobile?el.tap():el.click();
   const modes=page.locator('#fhModesBtn');if(!await modes.isVisible())await click(page.locator('#subbar > .fh-overflow-toggle'));
   await click(modes);await click(page.locator('#fhModesDndLocal'));
   const start=page.locator('#play3dLandscapeStart');if(await start.isVisible())await click(start);
   const dialog=page.locator('#fh-dnd-guided-creator');
   await click(dialog.locator('.dnd-saved-characters > summary'));
   await click(dialog.getByRole('button',{name:'Jugar con esta ficha',exact:true}));
   await dialog.waitFor({state:'detached'});
   await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});
   let frame=page.frameLocator('#play3dFrame');
   const menu=async()=>{
    const status=frame.getByRole('tab',{name:'Estado',exact:true});
    if(!await status.isVisible())await click(frame.locator('#fhMenuToggle'));
    if((await status.getAttribute('aria-selected'))!=='true')await click(status);
   };
   const open=async(panel)=>{if((await panel.getAttribute('open'))===null)await click(panel.locator('summary').first());};
   await menu();
   const body=frame.locator('body');
   const rolls=values=>body.evaluate((_,v)=>{window.testSceneDice=v;},values);
   const button=name=>frame.getByRole('button',{name,exact:true});
   const waitRound=frame.getByRole('button',{name:/Cerrar ronda/});
   const panel=frame.locator('.dnd-map-participants');
   const place=async(species,relation,choices,feet)=>{
    await open(panel);
    await panel.getByLabel('Criatura de D&D',{exact:true}).selectOption(species);
    await panel.getByLabel('Relación de la criatura',{exact:true}).selectOption(relation);
    await click(panel.getByRole('button',{name:'Colocar criatura en el mapa'}));
    const picker=frame.getByRole('dialog',{name:'Colocar criatura del mapa'});
    for(const dir of choices){
     await click(picker.getByRole('button',{name:feet+' ft '+dir+' en el plano',exact:true}));
     if(!await picker.count())break;
    }
    await picker.waitFor({state:'detached'});await menu();await open(panel);
   };
   await place('ogre','neutral',['derecha'],caster?30:25);
   const action=frame.locator('.dnd-action-panel'),target=action.locator('select').nth(1);
   const cover=action.getByLabel('Cobertura del blanco frente a ti · DM',{exact:true});
   await target.selectOption('map-creature-1');
   const attack=action.getByRole('button',{name:'Atacar (F)'});
   if(!caster){
    assert.equal(await action.locator('select').first().inputValue(),'dart');
    await cover.selectOption('three-quarters');
    const power=action.getByRole('checkbox',{name:/Tirador de primera/});
    await power.check();
    await body.evaluate(()=>{window.hitMessages=[];new MutationObserver(records=>{
     for(const r of records)for(const n of r.addedNodes)if(n.classList?.contains('dnd-target-float'))window.hitMessages.push(n.textContent.trim());
    }).observe(document.body,{childList:true});});
    await rolls([.65,0]);await click(attack);
    assert.deepEqual(await body.evaluate(()=>window.hitMessages),['14']);
    assert.ok(!await power.isChecked());
    await cover.selectOption('full');
    assert.ok(await attack.isDisabled());
   }else{
    const magic=frame.locator('.dnd-encounter details').filter({has:frame.getByText(setup.magic,{exact:true})});
    const cast=async(id,values)=>{
     await open(magic);
     await magic.locator('select').nth(0).selectOption(id);
     await magic.locator('select').nth(1).selectOption('map-creature-1');
     await magic.getByLabel(setup.components,{exact:true}).check();
     await magic.getByLabel(setup.confirm,{exact:true}).check();
     await rolls(values);
     await click(magic.getByRole('button',{name:setup.cast,exact:true}));
    };
    await click(button('Rondas'));await click(waitRound);
    await click(panel.getByRole('button',{name:'Alejar criatura del turno',exact:true}));
    assert.match(await panel.getByRole('status').innerText(),/Criatura: 59\/59 PG/);
    await click(button('Exploración'));
    const status=frame.locator('.dnd-encounter');
    await cast('feat:spell-sniper|thorn-whip',[.90,.8]);
    await status.getByText('Total tras defensas: 5',{exact:true}).waitFor();
    await cover.selectOption('three-quarters');
    await cast('class|fire-bolt',[.45,0]);
    await status.getByText('Total tras defensas: 1',{exact:true}).waitFor();
    await cover.selectOption('full');
    await cast('class|fire-bolt',[.99,.99,.99]);
    await status.getByText('Total tras defensas: 1',{exact:true}).waitFor();
    assert.deepEqual(await body.evaluate(()=>window.testSceneDice),[.99,.99,.99],'la cobertura total detiene el lanzamiento antes de tirar');
   }
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': '+id+' verificado en partida real');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
