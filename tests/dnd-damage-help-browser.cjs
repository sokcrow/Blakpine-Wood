const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const url=process.argv[2]||'http://127.0.0.1:8000/juego/dnd-workbench.html';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(url.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
 for(const mobile of [true,false]){
  const page=await b.newPage(mobile?{...devices['Pixel 7'],ignoreHTTPSErrors:true}:{viewport:{width:1280,height:720},ignoreHTTPSErrors:true});page.setDefaultTimeout(12000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.locator('#encounter details > summary').filter({hasText:/Bestiario.*334/}).first().click();
  const input=page.locator('#encounter input[type=search]');
  await input.fill('Águila gigante');
  const card=page.locator('.dnd-bestiary-results > details').filter({hasText:'Águila gigante'}).first();
  await card.locator(':scope > summary').click();
  for(const [attack,range,type,id] of [['Pico','4–9','Perforante','piercing'],['Zarpas','5–15','Cortante','slashing']]){
   const row=card.locator('p').filter({has:page.getByRole('button',{name:attack,exact:true})}).first();
   const tag=row.getByRole('button',{name:type,exact:true});await tag.scrollIntoViewIfNeeded();
   assert.match(await row.innerText(),new RegExp('^'+attack+' · '+range+' ·'));
   const roll=row.getByRole('button',{name:range,exact:true});
   if(mobile)await roll.tap();else {await page.keyboard.press('Tab');await roll.focus();}
   assert.match(await roll.locator('..').getByRole('tooltip').innerText(),attack==='Pico'?/1d6\+3/:/2d6\+3/);
   if(mobile)await roll.tap();else await page.keyboard.press('Escape');
   const before=await row.evaluate(el=>el.offsetHeight);
   assert.deepEqual(await tag.evaluate(el=>[getComputedStyle(el).borderTopWidth,getComputedStyle(el).backgroundColor,getComputedStyle(el.lastElementChild).textDecorationLine]),['0px','rgba(0, 0, 0, 0)','underline']);
   if(mobile)await tag.tap();else {await page.keyboard.press("Tab");await tag.focus();}
   assert.equal(await tag.getAttribute('aria-expanded'),'true');
   const tip=row.getByRole('tooltip');assert.match(await tip.innerText(),new RegExp('^'+type+':'));
   assert.equal(await row.evaluate(el=>el.offsetHeight),before);
   const ico=tag.locator('img');await page.waitForFunction(el=>el.complete&&el.naturalWidth===1254,await ico.elementHandle());
   assert.match(await ico.getAttribute('src'),new RegExp('/'+id+'\\.png$'));
   if(mobile)await tag.tap();else await page.keyboard.press('Escape');
   assert.equal(await tag.getAttribute('aria-expanded'),'false');
  }
  await input.fill('Deva');
  const deva=page.locator('.dnd-bestiary-results > details').filter({hasText:'Deva'}).first();
  await deva.locator(':scope > summary').click();
  const magical=deva.locator('.dnd-damage-range-component').getByRole('button',{name:'Contundente',exact:true}).first();
  if(mobile)await magical.tap();else {await page.keyboard.press("Tab");await magical.focus();}
  const ico=magical.locator('img');await page.waitForFunction(el=>el.complete&&el.naturalWidth===1254,await ico.elementHandle());
  assert.match(await ico.getAttribute('src'),/\/bludgeoning-magical\.png$/);
  assert.match(await magical.locator('..').getByRole('tooltip').innerText(),/^Contundente:/);
  assert.deepEqual(await page.evaluate(()=>{
   const target={conditionalDefenses:{resistances:['slashing from nonmagical attacks']}};
   return [false,true].map(magical=>FHDndCombat.mitigateDamage(target,10,'slashing',{magical}))
    .concat(FHDndCombat.mitigateDamage({resistances:['slashing']},10,'slashing',{magical:true}));
  }),[5,10,5]);
  assert.deepEqual(errors,[]);
  console.log(mobile?'Pixel 7 emulado, toque':'Escritorio, foco y Escape','Pico, Zarpas y Deva OK');
  await page.close();
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
