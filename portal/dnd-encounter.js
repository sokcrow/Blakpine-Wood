// Shared playtest projection. Never copy character sheets, inventories, notes or dice logs.
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const id=x=>typeof x==='string'&&/^[a-z0-9-]{1,80}$/i.test(x);
const coord=x=>Number.isFinite(x)&&Math.abs(x)<=100000;
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const point=p=>exact(p,['floor','x','z'])&&int(p.floor,0,200)&&coord(p.x)&&coord(p.z);
export const DIRECTIONS=Object.freeze({derecha:[1,0],izquierda:[-1,0],arriba:[0,-1],abajo:[0,1]});
export function validStep(before,after,direction){
 if(!Object.hasOwn(DIRECTIONS,direction)||!point(before?.pilotPosition)||!point(after?.pilotPosition)||
    before.turn!=='player'||before.round!==after.round||before.pilotPosition.floor!==after.pilotPosition.floor)return false;
 const [x,z]=DIRECTIONS[direction],dx=after.pilotPosition.x-before.pilotPosition.x,dz=after.pilotPosition.z-before.pilotPosition.z;
 const distance=dx*x+dz*z;
 return distance>1e-7&&distance<=1.524+1e-6&&Math.abs(dx*z-dz*x)<1e-6;
}
const actorKeys=['id','kind','floor','x','z','hp','maxHp','grappled','restrained'];
export function validEncounter(o){
 if(!exact(o,['engineRevision','round','turn','creatures',...(o?.pilotPosition?['pilotPosition']:[])])||!int(o.engineRevision,0,2147483647)||
    (o.pilotPosition&&!point(o.pilotPosition))||!int(o.round,0,100000)||!Array.isArray(o.creatures)||o.creatures.length>24)return false;
 if(!o.creatures.every(c=>exact(c,actorKeys)&&id(c.id)&&c.id!=='player'&&id(c.kind)&&int(c.floor,0,200)&&
    coord(c.x)&&coord(c.z)&&int(c.maxHp,1,10000)&&int(c.hp,0,c.maxHp)&&typeof c.grappled==='boolean'&&typeof c.restrained==='boolean'))return false;
 const ids=new Set(o.creatures.map(c=>c.id));
 return ids.size===o.creatures.length&&(o.round===0?o.turn===null:o.turn===null||o.turn==='player'||ids.has(o.turn));
}

export function projectEncounter(state,position=null){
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
 if(position){const {floor,x,z}=position;projection.pilotPosition={floor,x,z};}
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
