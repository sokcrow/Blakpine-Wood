'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {input}=require('./dnd-progression.test.cjs');
const base=process.argv[2]||'http://127.0.0.1:8954/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox']});
 try{
  for(const [klass,level,sub,canFight] of [['fighter',6,'champion'],['warlock',4,'hexblade',true],['warlock',4,'fiend',false],['cleric',4,'war-domain',true]]){
   const page=await browser.newPage({hasTouch:mobile,viewport:mobile?{width:844,height:390}:{width:1280,height:720}});
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
   const labels=await page.evaluate(b=>{
    localStorage.setItem('fh_editor_help_seen_v2','1');
    const reg=FHDndCharacterManager.registry(localStorage),p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    const saved=reg.upsert({name:p.name,character:p});
    FHDndGuidedCreator.open({library:reg,draft:saved});
    const t=FH_DND_CONTENT_TEXT,f=FH_DND_FEAT_TEXT;
    return {lv:t.level,kind:t.advancement,feat:t.feat,magic:f.magicClass,cantrip:f.cantrip,spell:f.spell};
   },input(klass,level,sub));
   const dialog=page.locator('#fh-dnd-guided-creator'),next=dialog.locator('.dnd-creator-primary');
   const click=el=>mobile?el.tap():el.click();
   for(let i=0;i<3;i++)await click(next);
   assert.equal(await dialog.locator('.dnd-creator-panel').getAttribute('data-step'),'3',await dialog.getByRole('alert').innerText());
   const ctl=(n,label)=>dialog.getByLabel(labels.lv+' '+n+' · '+label,{exact:true});
   if(klass==='fighter'){
    await ctl(6,labels.kind).selectOption('feat');
    const list=()=>ctl(6,labels.feat);
    const gated=['war-caster','spell-sniper','elemental-adept'];
    for(const id of gated)assert.equal(await list().locator('option[value="'+id+'"]').count(),0);
    await ctl(4,labels.kind).selectOption('feat');await ctl(4,labels.feat).selectOption('magic-initiate');
    await ctl(4,labels.magic).selectOption('wizard');await ctl(4,labels.cantrip+' 1').selectOption('fire-bolt');
    await ctl(4,labels.cantrip+' 2').selectOption('mage-hand');
    for(const id of gated)assert.equal(await list().locator('option[value="'+id+'"]').count(),0);
    await ctl(4,labels.spell).selectOption('shield');
    for(const id of gated)assert.equal(await list().locator('option[value="'+id+'"]').count(),1);
    await list().selectOption('war-caster');
    await click(next);await click(next);
    assert.equal(await dialog.locator('.dnd-creator-panel').getAttribute('data-step'),'5',await dialog.getByRole('alert').innerText());
   }else{
    await ctl(4,labels.kind).selectOption('feat');
    const list=ctl(4,labels.feat),id='fighting-initiate';
    assert.equal(Boolean(await list.locator('option[value="'+id+'"]').count()),canFight,sub);
    if(canFight)await list.selectOption(id);
   }
   await page.close();
  }
  console.log('Asistente de ficha: cuatro prerrequisitos verificados con selecciones y controles reales.',mobile?'844×390':'1280×720');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
