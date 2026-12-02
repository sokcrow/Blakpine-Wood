'use strict';
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const url=process.argv[2]||'http://127.0.0.1:8911/juego/dnd-workbench.html';
const exe=process.env.LUMEN_CHROMIUM_PATH||undefined;
(async()=>{
 const browser=await chromium.launch({executablePath:exe,args:['--no-sandbox','--disable-dev-shm-usage',...(url.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const [w,h,mobile] of [[390,844,true],[844,390,true],[1280,720,false]]){
   const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?2:1,ignoreHTTPSErrors:true});page.setDefaultTimeout(13000);
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.goto(url,{waitUntil:'domcontentloaded'});
   await page.locator('#encounter details > summary').filter({hasText:/Bestiario.*334/}).first().click();
   await page.locator('#encounter input[type=search]').fill('araña gigante');
   const card=page.locator('.dnd-bestiary-results > details').filter({hasText:/Araña gigante/}).first();
   await card.locator(':scope > summary').click();
   const attrs=card.locator('[data-stats="abilities"]');
   await attrs.scrollIntoViewIfNeeded();
   assert.equal(await attrs.locator('img').count(),6);
   const attr=Object.entries({str:['Fuerza','14'],dex:['Destreza','16'],con:['Constitución','12'],int:['Inteligencia','2'],wis:['Sabiduría','11'],cha:['Carisma','4']});
   for(const [id,[label,value]] of attr){
    const chip=attrs.locator('[data-stat="'+id+'"]'),image=chip.locator('img');
    await page.waitForFunction(el=>el.complete&&el.naturalWidth>0,await image.elementHandle());
    assert.match(await image.getAttribute('src'),new RegExp('/dnd-icons/'+id+'\\.png$'));
    assert.equal(await chip.locator('strong').innerText(),value);
    assert.equal(await chip.locator('button').getAttribute('aria-label'),label+': '+value);
   }
   const hit=attrs.getByRole('button',{name:'Fuerza: 14'});
   if(mobile)await hit.tap();else{await page.keyboard.press('Tab');await hit.focus();}
   const tip=attrs.getByRole('tooltip');assert.equal(await tip.innerText(),'Fuerza: 14');
   const bounds=await card.evaluate(el=>({left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,scroll:el.scrollWidth,client:el.clientWidth}));assert.ok(bounds.left>=0&&bounds.right<=w+1&&bounds.scroll<=bounds.client+1);
   if(mobile)await hit.tap();else await page.keyboard.press('Escape');
   assert.equal(await hit.getAttribute('aria-expanded'),'false');
   for(const [id,name,value] of [['ac','Clase de armadura','14'],['hp','Puntos de golpe','26']]){
    const vital=card.getByRole('button',{name:name+': '+value});
    const image=vital.locator('img');await image.scrollIntoViewIfNeeded();
    await page.waitForFunction(el=>el.complete&&el.naturalWidth===256,await image.elementHandle());
    assert.match(await image.getAttribute('src'),new RegExp('/dnd-icons/'+id+'\\.png$'));
    assert.equal(await vital.locator('strong').innerText(),value);
    if(mobile)await vital.tap();else{await page.keyboard.press('Tab');await vital.focus();}
    assert.equal(await vital.locator('..').getByRole('tooltip').innerText(),name+': '+value);
    if(mobile)await vital.tap();else await page.keyboard.press('Escape');
   }
   assert.equal(await card.getByText('Bestia',{exact:true}).count(),1);assert.deepEqual(errors,[]);
   console.log(w+'×'+h+': Araña gigante, ocho PNG originales, ayuda y números');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
