'use strict';
const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2]||'http://127.0.0.1:8920/juego/dnd-workbench.html';
const file=(id,magic=false)=>id+(magic?'-magical':'')+'.png';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox',...(url.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const mobile of [true,false]){
   const page=await browser.newPage(mobile?{...devices['Pixel 7'],ignoreHTTPSErrors:true}:{viewport:{width:1280,height:720},ignoreHTTPSErrors:true});
   page.setDefaultTimeout(10000);
   await page.goto(url,{waitUntil:'domcontentloaded'});
   await page.locator('#encounter summary').filter({hasText:/^Bestiario · 334/}).click();
   const search=page.locator('#encounter input[type=search]');
   for(const [creature,lineLabel,icons,qualifier,hint] of [
    ['Elemental de aire',/^Resistencias:/,['lightning.png','thunder.png',...['bludgeoning','piercing','slashing'].map(id=>file(id))],null,/solo se aplica frente a ataques no mágicos/],
    ['Diablo espinoso',/^Resistencias:/,['cold.png',...['bludgeoning','piercing','slashing'].map(id=>file(id))],/sin plata/,/solo se aplica frente a ataques no mágicos/],
    ['Gólem de carne',/^Inmunidades:/,['lightning.png','poison.png',...['bludgeoning','piercing','slashing'].map(id=>file(id))],/sin adamantina/,/solo se aplica frente a ataques no mágicos/],
    ['Árbol despertado',/^Resistencias:/,['bludgeoning.png','bludgeoning-magical.png','piercing.png','piercing-magical.png'],null,/sea mágico o no/],
    ['Rakshasa',/^Vulnerabilidades:/,['piercing-magical.png'],/criaturas buenas/,/solo se aplica frente a armas mágicas/]
   ]){
    await search.fill(creature);
    const summary=page.locator('.dnd-bestiary-results>details>summary').filter({hasText:creature}).first();
    await summary.click();
    const line=summary.locator('..').locator(':scope>p').filter({hasText:lineLabel});
    const tag=line.getByRole('button',{name:/^(Contundente|Perforante)$/,exact:true}).first();
    await tag.scrollIntoViewIfNeeded();
    const actual=await line.locator('img').evaluateAll(images=>images.map(i=>i.src.split('/').pop()));
    assert.deepEqual(actual.sort(),icons.sort(),creature);
    const visible=await line.innerText();
    assert.doesNotMatch(visible,/(?:no )?mágic[oa]s?/i);
    if(qualifier)assert.match(visible,qualifier);
    if(mobile)await tag.tap();else {await page.keyboard.press('Tab');await tag.focus();}
    assert.match(await line.getByRole('tooltip').innerText(),hint);
   }
   console.log(mobile?'Android emulado:':'Escritorio:', 'gris, azul, ambos y excepciones de defensas');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
