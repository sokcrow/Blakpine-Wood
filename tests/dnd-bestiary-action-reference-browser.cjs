'use strict';
const {chromium,devices}=require('playwright'),assert=require('node:assert/strict');
const url=process.argv[2]||'http://127.0.0.1:8911/juego/dnd-workbench.html';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(url.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const mobile of [true,false]){
   const p=await browser.newPage(mobile?{...devices['Pixel 7'],ignoreHTTPSErrors:true}:{viewport:{width:1280,height:720},ignoreHTTPSErrors:true});p.setDefaultTimeout(12000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(url,{waitUntil:'domcontentloaded'});
   await p.locator('#encounter details > summary').filter({hasText:/Bestiario.*334/}).first().click();
   assert.equal(await p.locator('.dnd-bestiary-action-help').count(),0,'no crea información de fichas cerradas');
   const input=p.locator('#encounter input[type=search]');
   async function cardNamed(n){
    await input.fill(n);
    const card=p.locator('.dnd-bestiary-results>details').filter({hasText:new RegExp('^'+n,'i')}).first();
    await card.locator(':scope > summary').click();return card;
   }
   const sphinx=await cardNamed('androesfinge');
   const roar=sphinx.getByRole('button',{name:'Rugido',exact:true});
   if(mobile)await roar.tap();else{await roar.focus();await p.keyboard.press('Enter');}
   assert.equal(await roar.getAttribute('aria-expanded'),'true');
   const panel=sphinx.locator('.dnd-bestiary-action-description:visible');
   const body=await panel.innerText();
   assert.match(body,/3\/día/);assert.match(body,/Primer rugido.*CD 18.*asustadas durante 1 minuto/);
   assert.match(body,/Segundo rugido.*ensordecidas.*paralizada/);
   assert.match(body,/Tercer rugido.*8–80.*derribadas/);
   if(mobile)await roar.tap();else await p.keyboard.press('Space');
   assert.equal(await roar.getAttribute('aria-expanded'),'false');
   const spider=await cardNamed('araña gigante');
   const web=spider.getByRole('button',{name:'Telaraña',exact:true});await web.click();
   assert.match(await spider.locator('.dnd-bestiary-action-description:visible').innerText(),/Recarga 5–6[^]*apresado[^]*Fuerza con CD 12/);
   await spider.getByRole('button',{name:'Añadir al encuentro'}).click();
   const actor=p.locator('#encounter article').filter({hasText:'Araña gigante'}).first();
   await actor.locator('details > summary').filter({hasText:'Referencia de acciones'}).click();
   await actor.getByRole('button',{name:'Telaraña',exact:true}).click();
   assert.match(await actor.locator('.dnd-bestiary-action-description:visible').innerText(),/apresado/);
   assert.deepEqual(errors,[]);
   console.log(mobile?'Pixel 7':'Escritorio', 'Rugido y Telaraña; ayuda del DM sin ejecutar acciones');
   await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
