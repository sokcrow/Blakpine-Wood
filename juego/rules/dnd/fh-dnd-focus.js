/* Trusted in-process DM routing. No network transport or browser-message authority. */
(function(root,factory){const node=typeof module==='object'&&module.exports;const api=factory(node?require('./fh-dnd-sheet.js'):root.FHDndSheet);if(node)module.exports=api;else root.FHDndFocus=api;})(typeof globalThis!=='undefined'?globalThis:this,function(S){
 'use strict';
 function create(){
  const peers=new Map(),pending=new Map();let sequence=0,closed=false;
  const publicResult=(requestId,characterId,success)=>Object.freeze({requestId,characterId,success});
  function register(characterId,{receive,observe=()=>{}}={}){
   if(closed||typeof characterId!=='string'||!characterId||peers.has(characterId)||typeof receive!=='function'||typeof observe!=='function')throw Error('DND_FOCUS_PEER_INVALID');
   const peer={receive,observe};peers.set(characterId,peer);
   return ()=>{if(peers.get(characterId)!==peer)return;peers.delete(characterId);pending.delete(characterId);};
  }
  function request({players,choices,dc,knownDifficulty=true,advantage=false,disadvantage=false}={}){
   if(closed||!Array.isArray(players)||!players.length||new Set(players).size!==players.length||players.some(id=>!peers.has(id)||pending.has(id))||
    !Array.isArray(choices)||!choices.length||choices.length>18||new Set(choices).size!==choices.length||choices.some(id=>!Object.hasOwn(S.SKILLS,id))||!Number.isSafeInteger(dc)||dc<1||dc>100)throw Error('DND_FOCUS_REQUEST_INVALID');
   const requestId='focus:'+(++sequence),accepted=[];
   for(const characterId of players){
    const token={requestId};pending.set(characterId,token);
    const settle=success=>{
     if(closed||pending.get(characterId)!==token)return false;
     pending.delete(characterId);
     if(typeof success==='boolean'){
      const event=publicResult(requestId,characterId,success);
      for(const peer of peers.values())try{peer.observe(event);}catch(error){console.error('[DnD focus]',error);}
     }
     return true;
    };
    let ok=false;
    try{ok=peers.get(characterId).receive(Object.freeze({requestId,choices:Object.freeze([...choices]),dc,knownDifficulty:knownDifficulty===true,advantage:advantage===true,disadvantage:disadvantage===true}),settle)===true;}catch{}
    if(ok)accepted.push(characterId);else settle(null);
   }
   return Object.freeze({requestId,accepted:Object.freeze(accepted)});
  }
  return Object.freeze({register,request,players:()=>Object.freeze([...peers.keys()]),close(){closed=true;pending.clear();peers.clear();}});
 }
 return Object.freeze({create});
});
