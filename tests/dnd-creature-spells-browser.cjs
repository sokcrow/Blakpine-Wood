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
   await p.locator('#encounter summary').filter({hasText:/^Bestiario/}).click();
   const search=p.getByRole('searchbox',{name:'Buscar criatura'});
   async function open(name){
    await search.fill(name);
    const card=p.locator('.dnd-bestiary-results > details').filter({hasText:new RegExp('^'+name,'i')}).first();
    await card.locator(':scope > summary').click();
    const details=card.locator('details').filter({has:p.getByText(/^Rasgos de criatura/)}).first();
    await details.locator(':scope > summary').click();
    return {card,details};
   }
   for(const [name,n,usage,spell,effect] of [
    ['acólito',6,/Nivel 1 \(3 espacios\)/,/^Curar heridas$/i,/recupera 1d8/i],
    ['mago',16,/Nivel 5 \(1 espacio\)/,/^Bola de fuego$/i,/8–48 de fuego/i],
    ['drow',3,/1 vez al día por conjuro/,/^Fuego feérico$/i,/ventaja/i]
   ]){
    const {details}=await open(name);const list=details.locator('.dnd-creature-spells');const btn=list.getByRole('button',{name:spell});
    await btn.waitFor();assert.equal(await list.getByRole('button').count(),n);assert.match(await list.innerText(),usage);
    if(name==='mago')assert.match(await list.innerText(),/Lanzador de nivel 9.*CD 14.*\+6 al ataque/);
    assert.equal(await btn.locator('span').evaluate(el=>getComputedStyle(el).textDecorationLine),'underline');
    if(mobile)await btn.tap();else{await btn.focus();await p.keyboard.press('Enter');}
    assert.match(await details.locator('.dnd-creature-spell-detail').innerText(),effect);
    if(mobile)await btn.tap();else await p.keyboard.press('Escape');
    assert.equal(await btn.getAttribute('aria-expanded'),'false');
   }
   const {details}=await open('basilisco');const trait=details.locator('section').filter({hasText:/Mirada Petrificadora/i});
   const full=trait.locator('p').filter({hasText:/reflejo/});assert.equal(await full.isVisible(),false);
   await trait.getByRole('button',{name:'Ver detalle'}).click();assert.equal(await full.isVisible(),true);
   assert.match(await full.innerText(),/Constitución con CD 12.*apresada.*apart(ar|e) la mirada/s);
   assert.deepEqual(errors,[]);console.log((mobile?'Móvil emulado':'Escritorio')+': 25 conjuros consultables, espacios, usos y mirada petrificadora.');
   await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
