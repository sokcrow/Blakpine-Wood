'use strict';
const {chromium,devices}=require('playwright'),assert=require('node:assert/strict');
const url=process.argv[2]||'http://127.0.0.1:8917/tests/fixtures/dnd-target-preview.html';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,
  args:['--no-sandbox',...(url.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const mobile of [true,false]){
   const page=await browser.newPage(mobile?{...devices['Pixel 7'],ignoreHTTPSErrors:true}:{viewport:{width:1280,height:720},ignoreHTTPSErrors:true});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(url,{waitUntil:'domcontentloaded'});
   const critical=page.getByRole('button',{name:'Crítico con extra de 1'});
   const flyout=page.locator('.dnd-target-float');
   if(mobile)await critical.tap();else await critical.click();
   assert.equal((await flyout.last().innerText()).trim(),'12');
   await page.getByRole('button',{name:'Restablecer'}).click();
   await page.getByRole('button',{name:'Atacar con total 16'}).click();
   assert.equal((await flyout.last().innerText()).trim(),'7');
   assert.deepEqual(errors,[]);
   console.log((mobile?'Móvil emulado':'Escritorio')+': crítico 8 + 1 + 3 = 12; normal sin cambios.');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
