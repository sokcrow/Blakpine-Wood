'use strict';
const {chromium,devices}=require('playwright'),assert=require('node:assert/strict');
const url=process.argv[2]||'http://127.0.0.1:8917/juego/dnd-workbench.html';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,
  args:['--no-sandbox',...(url.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const mobile of [true,false]){
   const p=await browser.newPage(mobile?{...devices['Pixel 7'],ignoreHTTPSErrors:true}:{viewport:{width:1280,height:720},ignoreHTTPSErrors:true});
   p.setDefaultTimeout(12000);
   const errors=[];p.on('pageerror',error=>errors.push(error.message));
   await p.goto(url,{waitUntil:'domcontentloaded'});
   const openBook=()=>p.locator('#encounter summary').filter({hasText:/^Bestiario/}).click();
   await openBook();
   const search=p.getByRole('searchbox',{name:'Buscar criatura'});
   async function open(name){
    await search.fill(name);
    const card=p.locator('.dnd-bestiary-results > details').filter({hasText:new RegExp('^'+name,'i')}).first();
    await card.locator(':scope > summary').click();
    const details=card.locator('details').filter({has:p.getByText(/^Rasgos de criatura/)}).first();
    await details.locator(':scope > summary').click();
    return {card,details};
   }
   const spellButton=(host,timing,id)=>host.locator('[data-timing="'+timing+'"] [data-spell="'+id+'"] > .dnd-creature-spell-toggle');
   async function openSpell(card,timing,id,assertion){
    const btn=spellButton(card,timing,id);
    assert.equal(await btn.locator('span').evaluate(el=>getComputedStyle(el).textDecorationLine),'underline');
    if(mobile)await btn.tap();else{await btn.focus();await p.keyboard.press('Enter');}
    const detail=card.locator('[data-timing="'+timing+'"] .dnd-creature-spell-detail:visible');
    await assertion(detail);
    if(mobile)await btn.tap();else await p.keyboard.press('Escape');
    assert.equal(await btn.getAttribute('aria-expanded'),'false');
   }
   const shows=(re)=>async detail=>assert.match(await detail.innerText(),re);
   for(const [name,n,usage,timing,id,effect] of [
    ['acólito',6,/Nivel 1 \(3 espacios\)/,'action','sacred-flame',/Destreza CD 12/],
    ['mago',16,/Nivel 5 \(1 espacio\)/,'action','fireball',/Destreza CD 14.*8–48 de fuego/i],
    ['drow',3,/1 vez al día/,'action','faerie-fire',/Destreza CD 11.*ventaja/i]
   ]){
    const {card,details}=await open(name),list=card.locator('.dnd-creature-spells');
    assert.equal(await details.locator('[data-spell]').count(),0,'no se duplica la lista en Rasgos');
    assert.equal(await card.locator('[data-spell]').count(),n);
    const visibleRows=card.locator('.dnd-creature-spell-level > ul > li[data-spell]');
    assert.equal(await visibleRows.count(),n);
    assert.equal(await visibleRows.filter({has:p.locator('.dnd-creature-spell-resolution')}).count(),n);
    assert.match((await list.allInnerTexts()).join(' '),usage);
    const checkRow=spellButton(card,timing,id).locator('..');
    assert.match(await checkRow.locator('.dnd-creature-spell-resolution').innerText(),/Salvación de Destreza CD (11|12|14)/);
    if(name==='mago'){
     assert.match(await details.innerText(),/Lanzador de nivel 9.*Inteligencia \(\+3\).*CD 14.*\+6 al ataque/);
     assert.equal(await spellButton(card,'action','fire-bolt').locator('..').getAttribute('data-resolution'),'attack');
     assert.match(await spellButton(card,'action','fire-bolt').locator('..').innerText(),/Ataque de conjuro \+6/);
     assert.match(await spellButton(card,'action','magic-missile').locator('..').innerText(),/sin tirada de ataque/);
     assert.equal(await card.locator('[data-timing="reaction"] [data-level="3"] [data-spell="counterspell"]').count(),1);
     assert.equal(await card.locator('[data-timing="bonus"] [data-level="2"] [data-spell="misty-step"]').count(),1);
     await openSpell(card,'action','fire-bolt',shows(/Ataque de conjuro: \+6/));
     await openSpell(card,'bonus','misty-step',shows(/30 ft/));
     await openSpell(card,'reaction','counterspell',async detail=>{
      assert.match(await detail.innerText(),/prueba con la característica de lanzamiento/);
      assert.doesNotMatch(await detail.innerText(),/CD 14/);
      assert.match(await detail.innerText(),/CD es 10 \+ el nivel/);
     });
     await openSpell(card,'reaction','shield',shows(/\+5 a CA/));
    }
    if(name==='acólito'){
     assert.match(await spellButton(card,'action','cure-wounds').locator('..').innerText(),/Curación/);
     assert.match(await spellButton(card,'action','thaumaturgy').locator('..').innerText(),/Sin ataque ni salvación/);
     await openSpell(card,'action','cure-wounds',async detail=>{
      const heal=detail.locator('.dnd-healing-range');
      assert.match(await detail.innerText(),/recupera 3–10 PG/i);
      assert.equal(await heal.evaluate(el=>getComputedStyle(el).color),'rgb(145, 225, 168)');
      const dice=heal.getByRole('button',{name:'3–10'});
      if(mobile)await dice.tap();else{await dice.focus();await p.keyboard.press('Enter');}
      assert.match(await heal.getByRole('tooltip').innerText(),/1d8 \+ 2/);
      if(mobile)await dice.tap();else await p.keyboard.press('Escape');
     });
     await openSpell(card,'action','bless',async detail=>{
      assert.match(await detail.innerText(),/suman 1–4 a sus tiradas de ataque y de salvación/);
      assert.doesNotMatch(await detail.innerText(),/1d4/);
      const dice=detail.getByRole('button',{name:'1–4'});
      if(mobile)await dice.tap();else{await dice.focus();await p.keyboard.press('Enter');}
      assert.equal(await detail.getByRole('tooltip').innerText(),'Tirada de bonificación: 1d4.');
      if(mobile)await dice.tap();else await p.keyboard.press('Escape');
     });
     await openSpell(card,'bonus','sanctuary',shows(/Sabiduría CD 12/));
    }
    await openSpell(card,timing,id,shows(effect));
   }
   let {card,details}=await open('deva');
   const longer=card.locator('[data-timing="casting"] .dnd-creature-spells');
   assert.match(await longer.innerText(),/1 minuto.*1 hora|1 hora.*1 minuto/s);
   await openSpell(card,'casting','raise-dead',shows(/1 PG/));
   ({card}=await open('gigante de las nubes'));
   await openSpell(card,'action','telekinesis',async detail=>{
    assert.match(await detail.innerText(),/se enfrenta la característica de lanzamiento a la Fuerza/);
    assert.doesNotMatch(await detail.innerText(),/CD \d+/);
   });
   ({details}=await open('basilisco'));
   const trait=details.locator('section').filter({hasText:/Mirada Petrificadora/i});
   const full=trait.locator('p').filter({hasText:/reflejo/});assert.equal(await full.isVisible(),false);
   await trait.getByRole('button',{name:'Ver detalle'}).click();assert.equal(await full.isVisible(),true);
   assert.match(await full.innerText(),/Constitución con CD 12.*apresada.*apart(ar|e) la mirada/s);
   ({card}=await open('acólito'));
   await card.getByRole('button',{name:'Añadir al encuentro'}).click();
   const actor=p.locator('#encounter article').filter({hasText:/Acólito/}).first();
   await actor.getByText('Referencia de acciones',{exact:true}).click();
   await openSpell(actor,'action','cure-wounds',shows(/3–10 PG/));
   assert.deepEqual(errors,[]);console.log((mobile?'Móvil emulado':'Escritorio')+': acciones, adicionales, reacciones, tiempo largo, CD y ataque concretos, curación y rasgo completo.');
   await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
