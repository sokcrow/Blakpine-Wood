'use strict';
const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2]||'http://127.0.0.1:8928/juego/dnd-workbench.html';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox',...(url.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const mobile of [true,false]){
   const p=await b.newPage(mobile?{...devices['Pixel 7'],ignoreHTTPSErrors:true}:{viewport:{width:1280,height:720},ignoreHTTPSErrors:true});
   p.setDefaultTimeout(12000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(url,{waitUntil:'domcontentloaded'});
   await p.locator('#encounter summary').filter({hasText:/^Bestiario/}).click();
   const search=p.getByRole('searchbox',{name:'Buscar criatura'});
   async function creature(name){
    await search.fill(name);
    const card=p.locator('.dnd-bestiary-results > details').filter({hasText:new RegExp('^'+name,'i')}).first();
    await card.locator(':scope > summary').click();return card;
   }
   async function show(btn){if(mobile)await btn.tap();else{await p.keyboard.press('Tab');await btn.focus();}}
   async function close(btn){if(mobile)await btn.tap();else await p.keyboard.press('Escape');}
   async function img(scope,file){
    const pic=scope.locator('img').first();assert.match(await pic.getAttribute('src'),new RegExp(file+'$'));
    await p.waitForFunction(i=>i.complete&&i.naturalWidth>0,await pic.elementHandle());
   }
   const aboleth=await creature('aboleth');
   await aboleth.getByRole('button',{name:/Drenaje psíquico/}).click();
   const drain=aboleth.locator('.dnd-bestiary-action-description:visible');
   await img(drain.getByRole('button',{name:'psíquico',exact:true}),'/damage/psychic.png');
   const heart=drain.getByRole('button',{name:'PG',exact:true});await heart.scrollIntoViewIfNeeded();
   await img(heart,'/dnd-icons/hp.png');
   assert.match(await drain.innerText(),/3–18 de daño psíquico.*El aboleth recupera/);
   assert.doesNotMatch(await drain.innerText(),/10 \(3d6\)|10 de daño/);
   assert.equal(await drain.getByRole('button',{name:'3–18',exact:true}).count(),1);
   assert.equal(await drain.getByRole('button',{name:/^(3|18)$/}).count(),0);
   const range=drain.getByRole('button',{name:'3–18',exact:true});
   assert.equal(await range.locator('span').evaluate(el=>getComputedStyle(el).textDecorationLine),'underline');
   await show(range);assert.match(await drain.getByRole('tooltip').innerText(),/3d6/);
   assert.doesNotMatch(await drain.getByRole('tooltip').innerText(),/promedio|\b10\b/);await close(range);
   await show(heart);assert.match(await drain.getByRole('tooltip').innerText(),/Puntos de golpe/);await close(heart);
   const charm=drain.getByRole('button',{name:'hechizada',exact:true});
   await show(charm);assert.match(await drain.getByRole('tooltip').innerText(),/hechizador/);await close(charm);
   assert.equal(await drain.locator('p').first().evaluate(el=>getComputedStyle(el).display),'block');
   const ankheg=await creature('ankheg');
   await ankheg.getByRole('button',{name:'Mordisco',exact:true}).click();
   const bite=await ankheg.locator('.dnd-bestiary-action-description:visible').innerText();
   assert.match(bite,/5–15 de daño cortante.*1–6 de daño (?:de )?ácido/);
   const devil=await creature('Diablo barbado');
   await devil.getByRole('button',{name:'Guja',exact:true}).click();
   const wound=devil.locator('.dnd-bestiary-action-description:visible');
   const woundText=await wound.innerText();
   assert.match(woundText,/alcance 10 ft.*perderá 1–10 PG/s);
   assert.doesNotMatch(woundText,/alcance 3 m|5 \(1d10\)|puntos de golpe/i);
   const loss=wound.getByRole('button',{name:'1–10',exact:true}).first();
   await show(loss);assert.match(await wound.getByRole('tooltip').innerText(),/pérdida de PG: 1d10/i);await close(loss);
   const mage=await creature('mago');
   const fireball=mage.getByRole('button',{name:'Bola de fuego',exact:true});await fireball.click();
   const spell=mage.locator('.dnd-creature-spell-detail:visible');await img(spell,'/damage/fire.png');
   const fireRange=spell.getByRole('button',{name:'8–48',exact:true});
   await show(fireRange);assert.match(await spell.getByRole('tooltip').innerText(),/8d6/);await close(fireRange);
   assert.match(await spell.innerText(),/8–48 de fuego/);
   await fireball.click();
   const acolyte=await creature('acólito');
   const cure=acolyte.getByRole('button',{name:'Curar heridas',exact:true});await cure.click();
   const heal=acolyte.locator('.dnd-creature-spell-detail:visible');
   await img(heal,'/dnd-icons/hp.png');
   assert.match(await heal.innerText(),/recupera 3–10 PG/);
   const green=heal.getByRole('button',{name:'3–10',exact:true});
   assert.equal(await green.evaluate(node=>getComputedStyle(node).color),'rgb(145, 225, 168)');
   await show(green);assert.match(await heal.getByRole('tooltip').innerText(),/curación: 1d8 \+ 2/i);
   await close(green);
   assert.deepEqual(errors,[]);
   console.log(mobile?'Pixel 7 emulado:':'Escritorio:', 'Drenaje psíquico (PG + Psíquico + Hechizada), Bola de fuego y Curar heridas.');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
