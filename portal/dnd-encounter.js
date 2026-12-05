// Shared playtest projection. Never copy character sheets, inventories, notes or dice logs.
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const id=x=>typeof x==='string'&&/^[a-z0-9-]{1,80}$/i.test(x);
const coord=x=>Number.isFinite(x)&&Math.abs(x)<=100000;
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const actorKeys=['id','kind','floor','x','z','hp','maxHp','grappled','restrained'];
export function validEncounter(o){
 if(!exact(o,['engineRevision','round','turn','creatures'])||!int(o.engineRevision,0,2147483647)||
    !int(o.round,0,100000)||!Array.isArray(o.creatures)||o.creatures.length>24)return false;
 if(!o.creatures.every(c=>exact(c,actorKeys)&&id(c.id)&&c.id!=='player'&&id(c.kind)&&int(c.floor,0,200)&&
    coord(c.x)&&coord(c.z)&&int(c.maxHp,1,10000)&&int(c.hp,0,c.maxHp)&&typeof c.grappled==='boolean'&&typeof c.restrained==='boolean'))return false;
 const ids=new Set(o.creatures.map(c=>c.id));
 return ids.size===o.creatures.length&&(o.round===0?o.turn===null:o.turn===null||o.turn==='player'||ids.has(o.turn));
}

export function projectEncounter(state){
 if(!state||!state.actors)return null;
 const creatures=[];
 for(const [id,a] of Object.entries(state.actors)){
  const p=a?.mapParticipant;
  if(p?.version!==1)continue;
  const {floor,x,z}=p.position||{};
  creatures.push({id,kind:a.bestiaryId,floor,x,z,hp:a.hp,maxHp:a.maxHp,
   grappled:a.heldByPlayer===true||a.conditions?.includes('grappled')===true,
   restrained:a.pinnedByPlayer===true||a.conditions?.includes('restrained')===true});
 }
 creatures.sort((a,b)=>a.id.localeCompare(b.id));
 const t=state.creatureTurns;
 const active=t?.active?t.order[t.at]:null,turn=active==='player'||creatures.some(c=>c.id===active)?active:null;
 const projection={engineRevision:state.revision,round:t?.active?t.round:0,turn,creatures};
 return validEncounter(projection)?projection:null;
}

export function decodeEncounter(doc){
 if(!doc||!int(doc.revision,1,2147483647)||typeof doc.snapshot!=='string'||doc.snapshot.length>8192)return null;
 try{const state=JSON.parse(doc.snapshot);return validEncounter(state)&&state.engineRevision===doc.engineRevision?{revision:doc.revision,state}:null;}catch{return null;}
}

// One publication transaction. A retry of the same result doesn't spend another revision.
export function nextEncounter(current,expectedRevision,state){
 if(!validEncounter(state)||!int(expectedRevision,0,2147483646))throw Error('DND_ENCOUNTER_INVALID');
 const snapshot=JSON.stringify(state);
 if(snapshot.length>8192)throw Error('DND_ENCOUNTER_INVALID');
 if(current){
  if(!decodeEncounter(current))throw Error('DND_ENCOUNTER_INVALID');
  if(current.snapshot===snapshot)return null;
  if(current.revision!==expectedRevision||state.engineRevision<=current.engineRevision)throw Error('DND_ENCOUNTER_STALE');
 }else if(expectedRevision!==0)throw Error('DND_ENCOUNTER_STALE');
 return {revision:expectedRevision+1,engineRevision:state.engineRevision,snapshot};
}
