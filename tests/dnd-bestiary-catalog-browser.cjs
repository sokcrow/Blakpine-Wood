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
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>{
    const key='fh-dnd-dm-encounter-v1';
    localStorage.setItem(key,'guardado anterior');
    window.encounterStorageAccess=[];
    for(const method of ['getItem','setItem','removeItem','clear']){
     const original=Storage.prototype[method];
     Storage.prototype[method]=function(...args){
      if(args[0]===key||method==='clear')window.encounterStorageAccess.push(method);
      return Reflect.apply(original,this,args);
     };
    }
   });
   await p.goto(url,{waitUntil:'domcontentloaded'});
   await p.getByRole('heading',{name:'Bestiario D&D'}).waitFor();
   const book=p.locator('#bestiario'),search=book.getByRole('searchbox',{name:'Buscar criatura'});
   await search.waitFor();
   assert.equal(await book.locator('.dnd-bestiary-results>details').count(),334);
   await search.fill('araña gigante');
   const card=book.locator('.dnd-bestiary-results>details').first();
   await card.locator(':scope > summary').click();
   await card.getByRole('button',{name:'Telaraña',exact:true}).click();
   assert.match(await card.locator('.dnd-bestiary-action-description:visible').innerText(),/CD 12/);
   assert.match(await card.innerText(),/33 % de probabilidad de recargar/);
   assert.equal(await book.locator('input[type=checkbox],textarea,#encounter,.dnd-encounter,.dnd-creature-turns,.dnd-damage-result,article').count(),0);
   for(const name of ['Añadir al encuentro','Elegir personaje','Iniciar turno','Lanzar','Atacar','Ajustar PG'])
    assert.equal(await p.getByRole('button',{name,exact:true}).count(),0,name);
   assert.doesNotMatch(await book.innerText(),/En esta versión, el ataque automático|Usos restantes|Encuentro del DM/i);
   await search.fill('acólito');
   await card.locator(':scope > summary').click();
   const spell=card.getByRole('button',{name:'Bendecir',exact:true});
   await spell.click();
   assert.match(await card.locator('.dnd-creature-spell-detail:visible').innerText(),/1–4 a sus tiradas de ataque y de salvación/);
   const base=await p.evaluate(()=>({
    spells:FHDndCreatureSpellReference.forCreature('acolyte').map(({id,timing,resolution})=>({id,timing:timing.kind,resolution})),
    battleLoaded:!!(window.FHDndCombat||window.FHDndEncounterUI||window.FHDndSpellActions),
    encounterStorageAccess:window.encounterStorageAccess.slice(),
    stored:localStorage.getItem('fh-dnd-dm-encounter-v1')
   }));
   assert.equal(base.spells.find(s=>s.id==='sacred-flame').resolution.save.dc,12);
   assert.equal(base.spells.find(s=>s.id==='sanctuary').timing,'bonus');
   assert.equal(base.battleLoaded,false);
   assert.deepEqual(base.encounterStorageAccess,[]);
   assert.equal(base.stored,'guardado anterior');
   assert.deepEqual(errors,[]);
   console.log(mobile?'Móvil emulado':'Escritorio','334 fichas, referencia legible, sin controles ni acceso a encuentros guardados.');
   await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
