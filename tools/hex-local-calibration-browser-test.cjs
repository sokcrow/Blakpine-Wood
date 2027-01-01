'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('node:path');
const Old=require('./local-hex-partition-calibration.cjs');
const NodeLocal=require('../juego/mundo/fh-mundo-hex-local-calibration.js');
const dir=path.resolve(__dirname,'../juego/mundo');
const hex=fs.readFileSync(path.join(dir,'fh-mundo-hex.js'),'utf8'),src=fs.readFileSync(path.join(dir,'fh-mundo-hex-local-calibration.js'),'utf8');
function realm(secure=true,hasCrypto=true){
 const context=vm.createContext({isSecureContext:secure,TextEncoder,crypto:hasCrypto?crypto.webcrypto:undefined});vm.runInContext(hex,context);vm.runInContext(src,context);return context.FHMundoHexLocalCalibration;
}
const canonical=o=>JSON.stringify(o);
const opts={worldId:'synthetic',atlasVersion:'fixture-a',partitionVersion:'local-v1',originMetric:[0,0],orientationRad:0,centerSpacingM:500,authorize:c=>c.proposalOnly===true&&c.physicalCertified===false};
async function exercise(Local){
 const cal=await Local.calibrateAsync(opts);
 assert.ok(Object.isFrozen(cal)&&Object.isFrozen(cal.originMetric));assert.equal(cal.areaHa,21.650635094610965);
 const compare=(a,b)=>assert.equal(canonical(a),canonical(b));
 let centers=0,locates=0,ties=0,rejections=0;
 for(const originMetric of [[0,0],[1e6,-1e6],[1234,-4567],[9990000,9990000]])for(const orientationRad of [0,.37,-.7,2.8]){
  const input={...opts,originMetric,orientationRad},old=Old.calibrate(input),ticket=await Local.calibrateAsync(input);compare(ticket,old);
  for(let q=-4;q<=4;q++)for(let r=-4;r<=4;r++){const v=Local.center(ticket,q,r);compare(v,Old.center(old,q,r));compare(Local.locate(ticket,v),Old.locate(old,v));centers++;}
  const p0=Old.center(old,0,0),p1=Old.center(old,1,0),p2=Old.center(old,0,1),u=[(p1.x-p0.x)/500,(p1.z-p0.z)/500],mid=[(p0.x+p1.x)/2,(p0.z+p1.z)/2],corner=[(p0.x+p1.x+p2.x)/3,(p0.z+p1.z+p2.z)/3];
  for(const [x,z] of [mid,corner,[mid[0]+u[0]*.001,mid[1]+u[1]*.001],[mid[0]-u[0]*.001,mid[1]-u[1]*.001]]){const pt={...p0,x,z};compare(Local.locate(ticket,pt),Old.locate(old,pt));ties++;}
  for(let x=-99;x<=99;x+=9)for(let z=-103;z<=103;z+=19){const pt={...p0,x:p0.x+x*16,z:p0.z+z*16};compare(Local.locate(ticket,pt),Old.locate(old,pt));locates++;}
  const refs=[{id:'gamma',metricPosition:[p1.x,p1.z]},{id:'alpha',metricPosition:[p0.x,p0.z]},{id:'beta',metricPosition:[p0.x+1,p0.z+1]}];compare(Local.groupRefs(ticket,refs,()=>true),Old.groupRefs(old,refs,()=>true));
 }
 async function deny(f){await assert.rejects(async()=>f());rejections++;}
 const p=Local.center(cal,0,0);
 const bad=[undefined,null,'',false,{},NaN,Infinity,-Infinity,-10000000.001,10000000.001,'0'];
 for(const v of bad){
  await deny(()=>Local.calibrateAsync({...opts,originMetric:[v,0]}));
  await deny(()=>Local.calibrateAsync({...opts,originMetric:[0,v]}));
  await deny(()=>Local.locate(cal,{...p,x:v}));
  await deny(()=>Local.locate(cal,{...p,z:v}));
  await deny(()=>Local.center(cal,v,0));
 }
 for(const v of [null,undefined,{},[],[0],[0,0,0],Array(2),[,0],[0,]])await deny(()=>Local.calibrateAsync({...opts,originMetric:v}));
 for(const v of [undefined,null,NaN,Infinity,-Infinity,2*Math.PI+.01,-2*Math.PI-.01,'0',{}])await deny(()=>Local.calibrateAsync({...opts,orientationRad:v}));
 for(const v of [undefined,0,499,501,4828.032,'500',NaN,Infinity])await deny(()=>Local.calibrateAsync({...opts,centerSpacingM:v}));
 for(const k of ['worldId','atlasVersion','partitionVersion','calibrationId'])for(const v of ['',null,undefined,'other',5])await deny(()=>Local.locate(cal,{...p,[k]:v}));
 for(const v of [{...cal},JSON.parse(JSON.stringify(cal)),Object.create(cal),Old.calibrate(opts),null,{},Object.freeze({...cal})]){await deny(()=>Local.center(v,0,0));await deny(()=>Local.locate(v,p));}
 for(const f of [undefined,null,()=>false,()=>1,()=>Promise.resolve(true),()=>({authorized:true})])await deny(()=>Local.calibrateAsync({...opts,authorize:f}));
 const ref={id:'one',metricPosition:[0,0]};
 await deny(()=>Local.groupRefs(cal,[ref,ref],()=>true));await deny(()=>Local.groupRefs(cal,[ref],()=>false));await deny(()=>Local.groupRefs(cal,[{id:'bad',metricPosition:[,0]}],()=>true));await deny(()=>Local.groupRefs(cal,[],undefined));
 return{centers,locates,ties,rejections,calibrationId:cal.calibrationId,areaHa:cal.areaHa,unofficial:cal.proposalOnly&&!cal.physicalCertified};
}
(async()=>{
 const vmLocal=realm(),node=await exercise(NodeLocal),browserVM=await exercise(vmLocal);
 assert.deepEqual(browserVM,node);
 assert.equal(NodeLocal.calibrate(opts).calibrationId,Old.calibrate(opts).calibrationId);
 assert.equal((await vmLocal.calibrate(opts)).calibrationId,node.calibrationId);
 await assert.rejects(()=>realm(false).calibrateAsync(opts),/crypto_unavailable/);await assert.rejects(()=>realm(true,false).calibrateAsync(opts),/crypto_unavailable/);
 const input={...opts,originMetric:[1234,-4567]};const promise=vmLocal.calibrateAsync(input);input.originMetric[0]=0;assert.equal((await promise).calibrationId,Old.calibrate({...opts,originMetric:[1234,-4567]}).calibrationId);
 let chromium=null;
 if(process.argv.includes('--chromium')){
  const {chromium:driver}=require('playwright');
  const browser=await driver.launch({headless:true,channel:process.env.CALIBRATION_CHROME_CHANNEL||'chrome'});
  try{
   const page=await browser.newPage(); await page.route('http://localhost/**',route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Calibration QA</title>'}));
   await page.goto('http://localhost/');
   await page.addScriptTag({content:hex});await page.addScriptTag({content:src});
   const result=await page.evaluate(async()=>{const L=FHMundoHexLocalCalibration,opts={worldId:'synthetic',atlasVersion:'fixture-a',partitionVersion:'local-v1',originMetric:[0,0],orientationRad:0,centerSpacingM:500,authorize:c=>c.proposalOnly===true&&c.physicalCertified===false},c=await L.calibrateAsync(opts),pts=[];for(let q=-5;q<=5;q++)for(let r=-5;r<=5;r++){const p=L.center(c,q,r);pts.push([p,L.locate(c,p)]);}let denies=0;try{L.center({...c},0,0);}catch(e){denies++;}try{await L.calibrateAsync({...opts,authorize:()=>false});}catch(e){denies++;}try{await L.calibrateAsync({...opts,originMetric:[NaN,0]});}catch(e){denies++;}return {secure:isSecureContext,calibration:c,pts,denies};});
   const old=Old.calibrate(opts);assert.equal(canonical(result.calibration),canonical(old));for(const [p,q] of result.pts){assert.equal(canonical(p),canonical(Old.center(old,p.q,p.r)));assert.equal(canonical(q),canonical(Old.locate(old,p)));}assert.equal(result.secure,true);assert.equal(result.denies,3);chromium={secure:true,points:result.pts.length,denies:result.denies};
  }finally{await browser.close();}
 }
 console.log(JSON.stringify({ok:true,node,browserVM,chromium,noOfficialAdoption:true,noGameplayClaim:true}));
})().catch(e=>{console.error(e);process.exitCode=1;});