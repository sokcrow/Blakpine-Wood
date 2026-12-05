import {projectEncounter} from './dnd-encounter.js';
import {P} from './play-strings.js';

export async function mountGameRoom({element,store,campaignId,isCurrent=()=>true}) {
  let alive=true,invalidated=false,stopWatch=()=>{},stopEncounter=()=>{},api=null;
  const status=document.createElement('p');status.setAttribute('role','status');status.textContent=P.loading;
  const heading=document.createElement('h1');heading.textContent=P.title;
  const details=document.createElement('p'),help=document.createElement('p');help.textContent=P.limitation;
  const enter=document.createElement('button');enter.textContent=P.enter;enter.disabled=true;
  const frame=document.createElement('iframe');frame.title=P.title;frame.hidden=true;
  frame.setAttribute('allow','fullscreen');frame.src='../index.html?editor=1&lumenCartridge=1&lumenPlayer=1';
  const shared=document.createElement('details');shared.className='dnd-shared-encounter';shared.hidden=true;
  const summary=document.createElement('summary');summary.textContent='Encuentro compartido · prueba';
  const visible=document.createElement('pre'),share=document.createElement('button');
  const shareStatus=document.createElement('p');shareStatus.setAttribute('role','status');
  share.textContent='Compartir estado del encuentro';share.hidden=true;share.disabled=true;
  shared.replaceChildren(summary,visible);
  let refreshShare=()=>{};
  element.replaceChildren(heading,status,details,enter,help,frame,shared);
  const current=()=>alive&&isCurrent()&&element.isConnected;
  function close(text){
    invalidated=true;
    stopWatch();stopWatch=()=>{};stopEncounter();stopEncounter=()=>{};shared.hidden=true;visible.textContent='';share.disabled=true;
    api?.stop();frame.hidden=true;element.classList.remove('lumen-playing');
    enter.disabled=true;status.textContent=text;
  }
  const offline=()=>close(P.closed);window.addEventListener('offline',offline);
  let timer,rejectLoad,downloadTimer,rejectDownload;
  async function load(){
    try{return await Promise.race([store.load(campaignId,p=>api.validate(p)),new Promise((_,reject)=>{
      rejectDownload=reject;downloadTimer=setTimeout(()=>reject(Error('PLAY_TIMEOUT')),45000);
    })]);}finally{clearTimeout(downloadTimer);rejectDownload=null;}
  }
  const dispose=()=>{
    if(!alive)return;alive=false;clearTimeout(timer);clearTimeout(downloadTimer);
    rejectLoad?.(Error('PLAY_CLOSED'));rejectDownload?.(Error('PLAY_CLOSED'));
    stopWatch();stopEncounter();api?.stop();frame.remove();element.classList.remove('lumen-playing');window.removeEventListener('offline',offline);
  };
  // Return cleanup immediately so route/sign-in changes cancel even a slow frame load.
  void (async()=>{
    try{
      api=await new Promise((resolve,reject)=>{
        rejectLoad=reject;timer=setTimeout(()=>reject(Error('EDITOR_UNAVAILABLE')),45000);
        frame.onload=()=>{clearTimeout(timer);const bridge=frame.contentWindow?.LumenEditor;
          if(bridge?.play)resolve(bridge);else reject(Error('EDITOR_UNAVAILABLE'));};
        frame.onerror=()=>{clearTimeout(timer);reject(Error('EDITOR_UNAVAILABLE'));};
      });
      rejectLoad=null;if(!current()||invalidated)return;
      const loaded=await load();
      if(!current()||invalidated)return;
      details.textContent=loaded.payload.mapName+' · '+loaded.payload.revision;
      status.textContent=P.ready;enter.disabled=false;
      if(loaded.context.rulesetId==='dnd')help.textContent=P.dndLimitation;
      stopWatch=store.watch(campaignId,loaded.context,loaded.session,()=>close(P.closed));
      if(loaded.context.rulesetId==='dnd'&&store.watchEncounter){
        shared.hidden=false;let known=false,revision=0,pending=false;
        const dm=loaded.context.uid===loaded.context.ownerUid;
        if(dm){share.hidden=false;shared.append(share,shareStatus);}
        visible.textContent='Esperando el primer estado del DM.';
        const syncButton=()=>{share.disabled=!known||pending||frame.hidden;};
        stopEncounter=store.watchEncounter(campaignId,loaded.context,loaded.session,result=>{
          if(!current()||invalidated)return;
          known=true;revision=Math.max(revision,result?.revision??0);syncButton();
          if(!result)return;
          const {state}=result;
          const ft=n=>Math.round(n/.3048*10)/10;
          const turns=state.round?'Ronda '+state.round+' · '+(state.turn==='player'?'PJ de prueba':state.turn??'turno no compartido'):'Exploración';
          visible.textContent=[turns,...state.creatures.map(c=>c.kind+' · '+c.id+' · '+c.hp+'/'+c.maxHp+' PG · piso '+(c.floor+1)+
            ' · '+ft(c.x)+', '+ft(c.z)+' ft'+(c.grappled?' · Agarrado':'')+(c.restrained?' · Apresado':''))].join('\n');
        },()=>close(P.closed));
        share.onclick=async()=>{
          if(!dm||!current()||invalidated||share.disabled)return;
          let state;
          try{state=projectEncounter(frame.contentDocument?.getElementById('play3dFrame')?.contentWindow?.ForestHorrorGame?.gameState?.dnd);}catch{}
          if(!state){shareStatus.textContent='Abre una partida D&D y deja que el mapa termine de cargar.';return;}
          if(!window.confirm('¿Compartir posición, PG y condiciones de todas las criaturas del mapa de ensayo con la sala?'))return;
          pending=true;syncButton();
          try{
            const rev=await store.publishEncounter(campaignId,loaded.context,loaded.session,revision,state);
            if(current()&&!invalidated){revision=Math.max(revision,rev);shareStatus.textContent='Estado compartido.';}
          }catch(e){if(current()&&!invalidated)shareStatus.textContent=e.message==='DND_ENCOUNTER_STALE'?
            'Esta copia ya no es la más reciente. No se reemplazó el estado compartido.':'No se pudo compartir el estado.';}
          finally{pending=false;syncButton();}
        };
        refreshShare=syncButton;
      }

      enter.onclick=async()=>{
        if(!current()||invalidated||enter.disabled)return;enter.disabled=true;status.textContent=P.loading;
        try{
          // Re-read from the server at the actual entry gesture; no cached authorization.
          const fresh=await load();
          if(!current()||invalidated)return;
          if(fresh.session.releaseId!==loaded.session.releaseId||fresh.session.roomId!==loaded.session.roomId||fresh.context.rulesetId!==loaded.context.rulesetId)throw Error('PLAY_CHANGED');
          api.setRuleset(fresh.context.rulesetId);
          frame.hidden=false;element.classList.add('lumen-playing');
          refreshShare();
          api.play(fresh.payload.project,()=>{
            if(!current()||invalidated)return;
            frame.hidden=true;element.classList.remove('lumen-playing');
            refreshShare();status.textContent=P.returned;enter.disabled=false;
          }, {releaseId:fresh.session.releaseId});
        }catch{if(current())close(P.closed);}
      };
    }catch(error){if(current())close(error.message==='PLAY_CLOSED'?P.waiting:P.error);}
  })();
  return dispose;
}
