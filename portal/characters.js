import '../juego/rules/dnd/fh-dnd-rules.js';
import '../juego/rules/dnd/fh-dnd-capacities.js';
import '../juego/rules/dnd/fh-dnd-sheet.js';
import { DC as T } from './character-strings.js';
// Firestore is authoritative; no local permission grants and no email/profile copies.
export async function writeCampaignCharacter({fs,db,ref,existing,uid,ownerUid,name,sheetJson,status,isCurrent}){
 if(!isCurrent())throw Error('DND_ROUTE_CHANGED');
 if(!existing)return fs.setDoc(ref,{version:1,ownerUid,createdBy:uid,name,sheetJson,status,revision:1,createdAt:fs.serverTimestamp(),updatedAt:fs.serverTimestamp()});
 return fs.runTransaction(db,async tx=>{
  const saved=await tx.get(ref);if(!isCurrent()||!saved.exists())throw Error('DND_ROUTE_CHANGED');
  tx.update(ref,{name,sheetJson,status,revision:saved.data().revision+1,updatedAt:fs.serverTimestamp()});
 });
}
export function mountCharacters({host,fs,db,campaignId:cid,uid,dm,members=[],memberNames=new Map(),isCurrent=()=>true}){
 let closed=false,allowed=dm,frame=null,requestId=null,records=[],permissionStops=[];
 const current=()=>!closed&&isCurrent(),el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;},ref=(kind,id)=>fs.doc(db,'campaigns',cid,kind,id),report=()=>{if(current())status.textContent=T.error;};
 const title=el('h2',T.title),status=el('p',T.loading),controls=el('div'),list=el('div'),frames=el('div');host.replaceChildren(title,status,controls,list,frames);
 const button=(label,action)=>{const b=el('button',label);b.type='button';b.onclick=async()=>{if(!current()||b.disabled)return;b.disabled=true;try{await action();}catch{report();}finally{if(current())b.disabled=false;}};return b;};
 const stopFrame=()=>{frame?.remove();frame=null;requestId=null;frames.replaceChildren();};
 function launch(record=null){
  if(!current()||!allowed&&!record)return;stopFrame();requestId=crypto.randomUUID();frame=el('iframe');frame.title=T.create;frame.src='../juego/character-creator.html#'+requestId;frame.style.cssText='width:100%;height:85dvh;border:0;';const f=frame,rid=requestId;frame.onload=()=>{if(current()&&f===frame)f.contentWindow.postMessage({type:'DND_CREATOR_INIT',requestId:rid,record},location.origin);};frames.append(button(T.close,stopFrame),frame);
 }
 function draw(){
  if(!current())return;controls.replaceChildren();list.replaceChildren();status.textContent=allowed?T.scope:T.permission;
  const assign=el('select');assign.setAttribute('aria-label',T.assign);for(const m of dm?[{userId:uid},...members.filter(m=>m.userId!==uid&&m.status==='active')]:[{userId:uid}]){const o=el('option',m.userId===uid?T.self:memberNames.get(m.userId)||m.userId);o.value=m.userId;assign.append(o);}controls.append(assign);
  const create=button(T.create,()=>launch());create.disabled=!allowed;controls.append(create);
  if(dm){const best=el('a',T.bestiary);best.href='../juego/dnd-workbench.html';best.target='_blank';best.rel='noopener';controls.append(best);
   for(const m of members.filter(m=>m.userId!==uid&&m.status==='active')){const line=el('p',memberNames.get(m.userId)||m.userId),permit=el('input');permit.type='checkbox';permit.setAttribute('aria-label',T.grant+' · '+line.textContent);line.append(permit);controls.append(line);permit.onchange=async()=>{permit.disabled=true;try{await fs.setDoc(ref('characterPermissions',m.userId),{userId:m.userId,canCreate:permit.checked,updatedBy:uid,updatedAt:fs.serverTimestamp()});}catch{permit.checked=!permit.checked;report();}finally{permit.disabled=false;}};permissionStops.push(fs.onSnapshot(ref('characterPermissions',m.userId),s=>{if(current())permit.checked=s.exists()&&s.data().canCreate===true;},report));}
  }
  if(!records.length)list.append(el('p',T.empty));
  for(const record of records){let p;try{p=JSON.parse(record.sheetJson);if(!globalThis.FHDndSheet.valid(p))throw Error('DND_SHEET_INVALID');}catch{const bad=el('p',record.name+' · '+T.error);list.append(bad);continue;}const card=el('article');card.className='panel';card.append(el('h3',record.name),el('p',T[record.status]),el('p',T.level+' '+p.level+' · '+T.hp+' '+p.hp+'/'+p.maxHp+' · '+T.ac+' '+p.armorClass));const details=el('details');details.append(el('summary',T.review));const view=el('iframe');view.title=T.review;view.loading='lazy';view.style.cssText='width:100%;height:70dvh;border:0';view.src='../juego/character-creator.html#'+record.id;view.onload=()=>{if(current())view.contentWindow.postMessage({type:'DND_CREATOR_REVIEW',requestId:record.id,record:{id:record.id,name:p.name,sheet:p}},location.origin);};details.append(view);card.append(details);
   if(dm){for(const next of ['approved','rejected'])card.append(button(T[next==='approved'?'approve':'reject'],async()=>{if(next==='approved'&&!window.confirm(T.confirm))return;await fs.runTransaction(db,async tx=>{const r=ref('characters',record.id),s=await tx.get(r);if(!s.exists())throw Error('DND_CHARACTER_MISSING');tx.update(r,{status:next,revision:s.data().revision+1,updatedAt:fs.serverTimestamp()});});}));}else if(record.status!=='approved'&&allowed)card.append(button(T.reopen,()=>launch({id:record.id,name:p.name,sheet:p})));
   list.append(card);
  }
  host.dataset.owner=assign.value;assign.onchange=()=>host.dataset.owner=assign.value;
 }
 const q=dm?fs.collection(db,'campaigns',cid,'characters'):fs.query(fs.collection(db,'campaigns',cid,'characters'),fs.where('ownerUid','==',uid));
 const stop=fs.onSnapshot(q,s=>{if(!current())return;for(const off of permissionStops)off();permissionStops=[];records=s.docs.map(d=>({id:d.id,...d.data()}));draw();},report);
 const stopMember=dm?()=>{}:fs.onSnapshot(ref('members',uid),s=>{if(current()&&(!s.exists()||s.data().status!=='active')){allowed=false;stopFrame();status.textContent=T.revoked;}},()=>{allowed=false;stopFrame();report();});
 const stopPermission=dm?()=>{}:fs.onSnapshot(ref('characterPermissions',uid),s=>{if(!current())return;allowed=s.exists()&&s.data().canCreate===true;if(!allowed)stopFrame();draw();},()=>{allowed=false;stopFrame();report();});
 async function receive(event){
  if(!current()||event.origin!==location.origin||event.source!==frame?.contentWindow||event.data?.type!=='DND_CREATOR_SAVE'||event.data.requestId!==requestId)return;
  if(!allowed){stopFrame();return;}const payload=event.data.record,p=payload?.sheet;if(!globalThis.FHDndSheet.valid(p)||typeof p.name!=='string'||p.name.length>100||!Number.isInteger(p.level)||p.level<1||p.level>20){report();return;}const sheetJson=JSON.stringify(p);if(sheetJson.length>262144){report();return;}
  const existing=!!payload.id&&records.some(r=>r.id===payload.id),id=existing?payload.id:crypto.randomUUID(),r=ref('characters',id),ownerUid=dm?host.dataset.owner||uid:uid,rid=requestId;
  const same=()=>current()&&allowed&&requestId===rid;
  try{await writeCampaignCharacter({fs,db,ref:r,existing,uid,ownerUid,name:p.name,sheetJson,status:dm?'approved':'pending',isCurrent:same});if(same())stopFrame();}catch{if(same())report();}
 }
 window.addEventListener('message',receive);
 return ()=>{closed=true;stop();stopPermission();stopMember();for(const off of permissionStops)off();stopFrame();window.removeEventListener('message',receive);};
}
