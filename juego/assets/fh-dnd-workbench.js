/* DM's local encounter notebook; campaign authorizations live in Firestore. */
(function(root){'use strict';const key='fh-dnd-dm-encounter-v1',out=document.getElementById('result');let state=null,unmount=()=>{};
 try{const saved=JSON.parse(localStorage.getItem(key));if(root.FHDndCombat.validState(saved))state=saved;}catch{}
 function mount(){unmount();if(!state)return;unmount=root.FHDndEncounterUI.mount({host:document.getElementById('encounter'),read:()=>state,write:next=>{localStorage.setItem(key,JSON.stringify(next));state=next;},notice:text=>out.textContent=text,dm:true});}
 document.getElementById('openCreator').onclick=async()=>{const p=await root.FHDndCharacterManager.ensureCharacter();if(!p)return;state=root.FHDndCombat.initialState(p.sheet);localStorage.setItem(key,JSON.stringify(state));mount();};mount();
})(globalThis);
