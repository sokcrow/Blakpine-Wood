'use strict';
const {chromium,devices}=require('playwright'),assert=require('node:assert/strict');
const url=process.argv[2]||'http://127.0.0.1:8917/juego/character-creator.html';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,
  args:['--no-sandbox',...(url.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const mobile of [true,false]){
   const page=await browser.newPage(mobile?{...devices['Pixel 7'],ignoreHTTPSErrors:true}:{viewport:{width:1280,height:720},ignoreHTTPSErrors:true});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(url,{waitUntil:'domcontentloaded'});
   const out=await page.evaluate(()=>{
    const B=FHDndCombat,S=FHDndSheet,p=S.createPilot();
    p.features.feats=[{id:'war-caster'}];p.spellcasting={concentration:{spellId:'bless',targets:['player']}};
    let i=0;const damage=B.resolveDamage(p,[{type:'fire',amount:3}],{random:()=>[0,.95][i++]});
    const p2=B.combatant({hp:40,resistances:['poison']});
    const sourceActor={features:{feats:[{id:'poisoner'}]}},packet={type:'poison',amount:7,rolledDice:true};
    return {kept:damage.target.spellcasting.concentration.spellId,rolls:i,
     resisted:B.resolveDamage(p2,[packet]).damage,poisoner:B.resolveDamage(p2,[packet],{sourceActor}).damage,
     immune:B.resolveDamage({...p2,immunities:['poison']},[packet],{sourceActor}).damage,
     copy:FH_DND_FEAT_TEXT.copy['war-caster']};
   });
   assert.equal(out.kept,'bless');assert.equal(out.rolls,2);
   assert.deepEqual([out.resisted,out.poisoner,out.immune],[3,7,0]);
   assert.match(out.copy,/Ventaja automática.*recibir daño/);
   assert.deepEqual(errors,[]);
   console.log((mobile?'Móvil emulado':'Escritorio')+': concentración y resistencia de veneno con los módulos del sitio.');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
