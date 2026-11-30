'use strict';
/* Servir el repo por HTTP; MOON_TEST_URL y LUMEN_CHROMIUM_PATH son opcionales. */
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');
const map = require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const url = process.env.MOON_TEST_URL || 'http://127.0.0.1:8000/';
const vendor = path.resolve(__dirname,'../juego/assets/vendor/three.min.js');
const frame = page => page.frameLocator('#play3dFrame');
const action = (page,key) => frame(page).locator('[data-moon="'+key+'"]');
const raf = page => frame(page).locator('body').evaluate(() => new Promise(resolve => {
  const intervals=[]; let last;
  function sample(now){
    if(last!==undefined)intervals.push(now-last);
    last=now;
    if(intervals.length<90)requestAnimationFrame(sample);
    else resolve(Number(intervals.sort((a,b)=>a-b)[Math.ceil(intervals.length*.95)-1].toFixed(1)));
  }
  requestAnimationFrame(sample);
}));
async function route(page){
  await page.route('**/*',r=>{
    const src=r.request().url();
    if(src.startsWith(url)||src.startsWith('data:'))return r.continue();
    if(src.includes('/three')&&src.endsWith('.js'))return r.fulfill({path:vendor,contentType:'application/javascript'});
    return r.abort();
  });
}
async function launch(context,{wall=false}={}){
  const page=await context.newPage();
  await route(page);
  await page.addInitScript(()=>localStorage.setItem("fh_editor_help_seen_v2","1"));
  await page.addInitScript(()=>{
    Math.random=()=>0.1;
    window.addEventListener('message',event=>{
      if(event.source===window.parent&&event.data?.type==='FOREST_PREVIEW_MAP'){
        window.moonTestViewer=event.data.project.__viewerRulesetId;
      }
    });
  });
  await page.goto(url+'index.html?editor=1&moon-duel=1',{waitUntil:'domcontentloaded'});
  await page.evaluate(({input,wall})=>{
    if(wall)input.floors[0].items.push({id:'moon-test-wall',type:'wall',a:{x:5.5,y:4},b:{x:5.5,y:6}});
    importProject(input);
  },{input:structuredClone(map),wall});
  const modes=page.locator('#fhModesBtn');
  if(!await modes.isVisible())await page.locator('#subbar > .fh-overflow-toggle').click();
  await modes.click();
  const button=page.locator('#fhModesMoonPreview');
  await button.click();
  const gate=page.locator('#play3dLandscapeStart');
  if(await gate.isVisible())await gate.click();
  await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});
  assert.ok(await frame(page).locator('#view').evaluate(el=>el.width>0&&el.height>0));
  assert.equal(await frame(page).locator('body').evaluate(()=>window.moonTestViewer),'moon-system');
  // Pixel size 1: el ancho del canvas coincide con su ancho CSS.
  assert.ok(await frame(page).locator('#view').evaluate(el=>Math.abs(el.width-el.clientWidth)<=1));
  return page;
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:[
    '--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    for(const [width,height,hasTouch] of [[1280,720,false],[844,390,true]]){
      const ctx=await browser.newContext({viewport:{width,height},hasTouch});
      const moon=await launch(ctx);
      assert.equal(await frame(moon).locator('body').evaluate(()=>window.FHLegacyCombatSession),null);
      const pane=frame(moon).locator('.fh-moon-hud');
      const hud=await raf(moon);
      await pane.locator(':scope > summary').click();
      assert.equal(await pane.evaluate(el=>el.scrollWidth===el.clientWidth),true);
      await action(moon,'resolve').click();
      assert.match(await action(moon,'result').textContent(),/Choque resuelto/);
      assert.match(await action(moon,'trace').textContent(),/choque \+6%/);
      assert.match(await action(moon,'stats').textContent(),/Blanco: HP 22\/36.*STAGGER/);
      await action(moon,'technique').selectOption('wait');
      await action(moon,'resolve').click();
      assert.match(await action(moon,'trace').textContent(),/no actúa por Stagger/);
      assert.doesNotMatch(await action(moon,'stats').textContent(),/STAGGER/);
      await action(moon,'technique').selectOption('cut');
      await action(moon,'response').selectOption('wait');
      await action(moon,'resolve').click();
      assert.match(await action(moon,'result').textContent(),/Ataque sin oposición/);
      assert.match(await action(moon,'trace').textContent(),/impacto 1/);
      const costs=await pane.evaluate(el=>({resolverMs:+el.dataset.lastResolveMs,spatialMs:+el.dataset.lastSpatialMs}));
      await action(moon,'reset').click();
      await action(moon,'response').selectOption('counter');
      await frame(moon).locator('body').evaluate(()=>{Math.random=()=>0.9;});
      try{
        await action(moon,'resolve').click();
        const trace=await action(moon,'trace').locator('li').allTextContents();
        assert.equal(trace.length,4);
        assert.match(trace[0],/Jugador, impacto 1/);
        assert.match(trace[1],/Jugador, impacto 2/);
        assert.match(trace[2],/Blanco usa Counter al terminar el ataque/);
        assert.match(trace[3],/Blanco, impacto 1/);
        assert.match(await action(moon,'stats').textContent(),/Jugador: HP 37\/40.*Blanco: HP 28\/36/);
      }finally{
        await frame(moon).locator('body').evaluate(()=>{Math.random=()=>0.1;});
      }
      // Encadenar monedas contra el blanco real de la cuadrícula: el primer
      // impacto de la segunda ronda cruza otro umbral, antes del siguiente.
      await action(moon,'reset').click();
      await action(moon,'response').selectOption('wait');
      await action(moon,'resolve').click();
      assert.match(await action(moon,'stats').textContent(),/Blanco: HP 22\/36.*STAGGER/);
      assert.match(await action(moon,'trace').textContent(),/físico -25%.*afinidad \+25%/);
      await action(moon,'resolve').click();
      const hits=await action(moon,'trace').locator('li').filter({hasText:/impacto [12]/}).allTextContents();
      assert.equal(hits.length,2);
      assert.match(hits[0],/físico \+100% por Stagger 1.*afinidad \+25%.*daño 13/);
      assert.match(hits[1],/físico \+150% por Stagger 2.*afinidad \+25%.*daño 22/);
      assert.match(await action(moon,'stats').textContent(),/Blanco: HP 0\/36/);
      if(!hasTouch){
        // Inyectar solo el dato de resistencia al daño, no el resultado:
        // mapa, monedas, HP y registro recorren la ruta normal.
        await frame(moon).locator('body').evaluate(()=>{
          const core=window.FHMoonDuel;
          window.restoreMoonCore=()=>{window.FHMoonDuel=core;delete window.restoreMoonCore;};
          window.FHMoonDuel={...core,resolveRound:input=>core.resolveRound({
            ...input,actors:[input.actors[0],{...input.actors[1],damageTakenPct:-100}]
          })};
        });
        try{
          await action(moon,'reset').click();
          assert.equal(await pane.locator('option[value="guard"]').count(),2);
          await action(moon,'response').selectOption('wait');
          await action(moon,'resolve').click();
          assert.match(await action(moon,'trace').textContent(),/daño 1 \(mínimo\).*pierde 1 HP/);
          assert.match(await action(moon,'stats').textContent(),/Blanco: HP 34\/36/);
        }finally{
          await frame(moon).locator('body').evaluate(()=>window.restoreMoonCore());
        }
      }
      await action(moon,'reset').click();
      await action(moon,'response').selectOption('guard');
      await action(moon,'resolve').click();
      assert.match(await action(moon,'trace').textContent(),/Blanco gana 9 de Shield con Guard/);
      assert.match(await action(moon,'stats').textContent(),/Blanco: HP 31\/36/);
      await action(moon,'reset').click();
      await action(moon,'response').selectOption('evade');
      await action(moon,'resolve').click();
      assert.equal(await action(moon,'trace').locator('li').filter({hasText:'Esquiva, sin impacto'}).count(),2);
      assert.match(await action(moon,'stats').textContent(),/Blanco: HP 36\/36/);
      await action(moon,'reset').click();
      await action(moon,'response').selectOption('red');
      await frame(moon).locator('body').evaluate(()=>{
        const core=window.FHMoonDuel;
        window.restoreMoonRng=()=>{window.FHMoonDuel=core;delete window.restoreMoonRng;};
        window.FHMoonDuel={...core,resolveRound:input=>{
          let n=0;
          return core.resolveRound({...input,rng:()=>++n===10?0.1:0.9});
        }};
      });
      try{
        await action(moon,'resolve').click();
        const trace=await action(moon,'trace').locator('li').allTextContents();
        assert.match(trace[4],/Jugador, impacto 2/);
        assert.match(trace[5],/vuelve a tirar sus monedas agrietadas/);
        assert.match(trace[6],/moneda agrietada.*cara, poder 3/);
        await frame(moon).locator('body').evaluate(()=>window.restoreMoonRng());
        await action(moon,'reset').click();
        await action(moon,'response').selectOption('powerCounter');
        await frame(moon).locator('body').evaluate(()=>{
          const core=window.FHMoonDuel;
          window.restoreMoonRng=()=>{window.FHMoonDuel=core;delete window.restoreMoonRng;};
          window.FHMoonDuel={...core,resolveRound:input=>{
            let n=0;
            return core.resolveRound({...input,rng:()=>[3,5].includes(++n)?0.1:0.9});
          }};
        });
        await action(moon,'resolve').click();
        assert.match(await action(moon,'trace').textContent(),/Blanco intercepta con Clashable Counter/);
        assert.match(await action(moon,'trace').textContent(),/Blanco gana y vuelve a tirar/);
        assert.match(await action(moon,'stats').textContent(),/Blanco: HP 36\/36/);
      }finally{
        await frame(moon).locator('body').evaluate(()=>{window.restoreMoonRng?.();Math.random=()=>0.1;});
        await action(moon,'technique').selectOption('cut');
      }
      await action(moon,'reset').click();
      await action(moon,'response').selectOption('powerGuard');
      await frame(moon).locator('body').evaluate(()=>{
        const core=window.FHMoonDuel;
        window.restoreMoonRng=()=>{window.FHMoonDuel=core;delete window.restoreMoonRng;};
        window.FHMoonDuel={...core,resolveRound:input=>{
          let n=0;
          return core.resolveRound({...input,rng:()=>++n===3&&input.actions[0].basePower===7?0.1:0.9});
        }};
      });
      try{
        await action(moon,'resolve').click();
        const won=await action(moon,'trace').locator('li').allTextContents();
        assert.match(won[0],/Blanco intercepta con Clashable Guard/);
        assert.match(won.at(-1),/sube el umbral de Stagger de Jugador en 5 HP. No inflige daño/);
        assert.ok(won.every(e=>!e.includes('impacto')));
        assert.match(await action(moon,'stats').textContent(),/Jugador: HP 40\/40.*Blanco: HP 36\/36/);
        await action(moon,'reset').click();
        await action(moon,'technique').selectOption('heavy');
        await action(moon,'resolve').click();
        const lost=await action(moon,'trace').locator('li').allTextContents();
        assert.match(lost[3],/vuelve a tirar Clashable Guard \(cara\): reduce el poder enemigo en 6/);
        assert.match(lost[4],/Jugador, impacto 1.*poder 1.*pierde 1 HP/);
        assert.match(await action(moon,'stats').textContent(),/Blanco: HP 35\/36/);
      }finally{
        await frame(moon).locator('body').evaluate(()=>window.restoreMoonRng());
        await action(moon,'technique').selectOption('cut');
      }
      // Restaurar un duelo activo antes de probar alcance y movimiento.
      await action(moon,'reset').click();
      const start=await frame(moon).locator('body').evaluate(()=>FHMoonPractice.readPlayer());
      if(!hasTouch){
        await pane.locator(':scope > summary').click();
        await moon.keyboard.down('a');
        try{
          await frame(moon).locator('body').evaluate(()=>new Promise((resolve,reject)=>{
            const deadline=performance.now()+8000;
            function tick(){
              if(FHMoonPractice.checkTarget('dummy_dnd').reason==='Fuera de alcance')resolve();
              else if(performance.now()>deadline)reject(Error('No se alejó el jugador'));
              else setTimeout(tick,100);
            }
            tick();
          }));
        }finally{await moon.keyboard.up('a');}
        const after=await frame(moon).locator('body').evaluate(()=>FHMoonPractice.readPlayer());
        assert.ok(Math.hypot(after.x-start.x,after.z-start.z)>1);
        await pane.locator(':scope > summary').click();
        await action(moon,'resolve').click();
        assert.match(await action(moon,'result').textContent(),/Fuera de alcance.*No se tiraron monedas/);
      }
      console.log(JSON.stringify({width,height,moonFrameP95Ms:hud,...costs}));
      await moon.close();
      if(!hasTouch){
        const blocked=await launch(ctx,{wall:true});
        await frame(blocked).locator('.fh-moon-hud > summary').click();
        await action(blocked,'resolve').click();
        assert.match(await action(blocked,'result').textContent(),/(Sin visibilidad|Paso bloqueado).*No se tiraron monedas/);
        await blocked.close();
      }
      await ctx.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
