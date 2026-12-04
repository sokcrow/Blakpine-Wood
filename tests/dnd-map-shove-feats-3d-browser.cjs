'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['shield-master','telekinetic'].filter(x=>!process.argv[3]||x===process.argv[3])){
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
   const caster=id==='telekinetic',b=input(caster?'wizard':'fighter',4);b.name='Prueba de '+id;
   if(!caster){b.equipmentMode=undefined;b.weaponId='battleaxe';b.shield=true;b.armorId='chain';}
   if(caster){const c=b.progression.choices;c.cantrips[2]='mage-hand';c.prepared.push(c.spellbook.find(id=>!c.prepared.includes(id)));}
   b.progression.advancements[4]={kind:'feat',feat:{id,choices:caster?{ability:'int'}:{}}};
   const setup=await page.evaluate(({b,map,id})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    if(id==='telekinetic'&&!p.features.feats.find(f=>f.id===id)?.spells.some(s=>s.id==='mage-hand'&&s.ability==='int'&&s.ignoreComponents))throw Error('La mano no figura sin componentes');
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    const floor=map.floors[0],spawn=floor.items.find(x=>x.type==='spawn');
    floor.items=[{...floor.items.find(x=>x.type==='room'),x:1,y:1,w:29,h:23,blocksViewOutside:false},{...spawn,x:3,y:12}];
    if(id==='telekinetic')floor.items.push({type:'door',id:'puerta-mano',a:{x:12,y:12},b:{x:12,y:13},heightFt:7,widthFt:3,locked:false,open:false,doorRole:'interior'});
    if(id==="telekinetic")map.initialGameState.player={floorId:floor.id,x:3*1.524,z:12*1.524};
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
   await place('ogre','neutral',caster?['derecha']:['arriba'],caster?25:5);
   const action=frame.locator('.dnd-action-panel'),target=action.locator('select').nth(1);
   const section=frame.locator('.dnd-shove-feats');
   await open(section);
   const feedback=section.getByRole('status');
   const go=name=>click(section.getByRole('button',{name,exact:true}));
   await section.getByLabel('Blanco del empujón',{exact:true}).selectOption('map-creature-1');
   await target.selectOption('map-creature-1');
   const attack=action.getByRole('button',{name:'Atacar (F)'});
   if(!caster){
    await click(button('Rondas'));
    const push=section.getByRole('button',{name:'Empujar con escudo (acción adicional)',exact:true});
    assert.ok(await push.isDisabled());
    await rolls([.9,0]);await click(attack);
    await rolls([.9,0]);await click(push);
    assert.match(await feedback.innerText(),/se movió 5 ft, sin provocar oportunidad/);
    assert.ok(await push.isDisabled());assert.equal(prompts.length,0);
    assert.match(await action.innerText(),/Fuera de alcance \(5 ft\)/);
    await click(waitRound);
    const only=section.getByRole('checkbox',{name:'El efecto me tiene como único blanco'});
    await only.check();await section.getByRole('checkbox',{name:'Si salvo, recibo la mitad del daño'}).check();
    answers=[true];await rolls([.45]);await go('Resolver salvación con escudo');
    assert.match(await feedback.innerText(),/DES 14 \(incluye \+2.*éxito\. Reacción: 0 PG/);
    assert.match(prompts[0],/no recibir el medio daño/);
    await rolls([.45]);await go('Resolver salvación con escudo');
    assert.match(await feedback.innerText(),/éxito\. 5 PG/);assert.equal(prompts.length,1);
    await only.uncheck();await rolls([.45]);await go('Resolver salvación con escudo');
    assert.match(await feedback.innerText(),/DES 12 contra CD 14: fallo\. 10 PG/);
   }else{
    await click(button('Rondas'));
    await section.getByRole('checkbox',{name:/el blanco elige fallar/i}).check();
    await go('Empujar con Telequinético (acción adicional)');
    assert.match(await feedback.innerText(),/falla voluntariamente.*se movió 5 ft, sin provocar/);
    assert.equal(prompts.length,0);
    await click(button('Exploración'));
    await go('Invocar Mano de mago invisible');
    const picker=frame.getByRole('dialog',{name:'Punto de Mano de mago'});
    await click(picker.getByRole('button',{name:'40 ft derecha en el plano',exact:true}));
    await picker.waitFor({state:'detached'});await menu();await open(section);
    assert.match(await section.locator('.dnd-hand-status').innerText(),/activa e invisible.*60 ft/);
    const door=section.getByLabel('Puerta desbloqueada cerca de la mano',{exact:true});
    await door.selectOption('puerta-mano');
    await go('Abrir o cerrar con Mano de mago');assert.match(await feedback.innerText(),/La mano abrió la puerta/);
    await go('Abrir o cerrar con Mano de mago');assert.match(await feedback.innerText(),/La mano cerró la puerta/);
    await go('Mover Mano de mago');
    await click(picker.getByRole('button',{name:'30 ft derecha en el plano',exact:true}));
    await picker.waitFor({state:'detached'});await menu();await open(section);
    await go('Mover la mano y accionar una puerta');
    await click(picker.getByRole('button',{name:'40 ft derecha en el plano',exact:true}));
    await picker.waitFor({state:'detached'});await menu();await open(section);
    assert.match(await feedback.innerText(),/se desplazó y abrió la puerta/);
    await click(frame.getByRole('button',{name:'Esperar 1 min',exact:true}));
    assert.match(await section.locator('.dnd-hand-status').innerText(),/sin invocar/);
   }
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': '+id+' verificado en partida real');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
