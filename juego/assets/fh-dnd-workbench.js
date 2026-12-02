/* DM's local encounter notebook; campaign authorizations live in Firestore. */
(function(root){'use strict';const T=root.FH_DND_BESTIARY_TEXT;document.title=T.workbench;document.querySelector('h1').textContent=T.workbench;document.getElementById('openCreator').textContent=T.chooseCharacter;const key='fh-dnd-dm-encounter-v1',out=document.getElementById('result');let state=null,unmount=()=>{};
 try{const saved=JSON.parse(localStorage.getItem(key));if(root.FHDndCombat.validState(saved))state=saved;}catch{}
 if(!state)state=root.FHDndCombat.initialState();
 function mount(){unmount();if(!state)return;unmount=root.FHDndEncounterUI.mount({host:document.getElementById('encounter'),read:()=>state,write:next=>{localStorage.setItem(key,JSON.stringify(next));state=next;},notice:text=>out.textContent=text,dm:true});}
 document.getElementById('openCreator').onclick=async()=>{const p=await root.FHDndCharacterManager.ensureCharacter();if(!p)return;if(state.creatureTurns&&!state.creatureTurns.order.includes('player'))state.creatureTurns.order.push('player');state={...state,player:JSON.parse(JSON.stringify(p.sheet)),revision:state.revision+1};localStorage.setItem(key,JSON.stringify(state));mount();};mount();
})(globalThis);
