import {projectEncounter} from './dnd-encounter.js';
import {P} from './play-strings.js';

export async function mountGameRoom({element,store,campaignId,isCurrent=()=>true}) {
  let alive=true,invalidated=false,stopWatch=()=>{},stopEncounter=()=>{},stopGrapple=()=>{},api=null;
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
    stopWatch();stopWatch=()=>{};stopEncounter();stopEncounter=()=>{};stopGrapple();stopGrapple=()=>{};shared.hidden=true;visible.textContent='';share.disabled=true;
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
    stopWatch();stopEncounter();stopGrapple();api?.stop();frame.remove();element.classList.remove('lumen-playing');window.removeEventListener('offline',offline);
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
        let action=null,board=null,working=false,actionsKnown=false;
        const actionPanel=document.createElement('section'),actionStatus=document.createElement('p');
        actionStatus.setAttribute('role','status');
        const target=document.createElement('select');target.setAttribute('aria-label','Criatura para la solicitud de agarre');
        const send=document.createElement('button'),resolve=document.createElement('button'),decline=document.createElement('button');
        send.textContent='Solicitar agarre de Taberna';resolve.textContent='Confirmar agarre resuelto';decline.textContent='Cerrar sin aplicar';
        const actionsEnabled=Boolean(store.watchGrapple&&store.submitGrapple&&store.resolveGrapple);
        const capture=()=>{try{return projectEncounter(frame.contentDocument?.getElementById('play3dFrame')?.contentWindow?.ForestHorrorGame?.gameState?.dnd);}catch{return null;}};
        const syncButton=()=>{
          share.disabled=!known||pending||frame.hidden;
          if(!actionsEnabled)return;
          const pendingAction=action?.status==='pending';
          const previous=target.value;
          target.replaceChildren();
          for(const c of board?.state.creatures||[]){
            if(c.hp<=0||c.grappled)continue;
            const opt=document.createElement('option');opt.value=c.id;opt.textContent=c.kind+' · '+c.id;target.append(opt);
          }
          if(Array.from(target.options).some(x=>x.value===previous))target.value=previous;
          send.disabled=!known||!actionsKnown||pendingAction||working||board?.state.turn!=='player'||!target.value;
          resolve.disabled=!pendingAction||working||frame.hidden||action?.baseRevision!==board?.revision;
          decline.disabled=!pendingAction||working;
          actionStatus.textContent=pendingAction?(dm?'Solicitud de agarre: '+action.targetId+'. Resuélvela usando el motor y luego confirma aquí.':
            action.uid===loaded.context.uid?'Solicitud enviada al DM.':'El DM tiene otra solicitud pendiente.'):
            action?.status==='applied'?'El DM confirmó el agarre; el resultado está en el encuentro.':
            action?.status==='not-applied'?'El DM cerró la solicitud sin aplicar un agarre.':'Sin solicitudes pendientes.';
        };
        if(actionsEnabled){
          const error=document.createElement('p');error.setAttribute('role','status');
          actionPanel.append(actionStatus,...(dm?[resolve,decline]:[target,send]),error);
          shared.append(actionPanel);
          stopGrapple=store.watchGrapple(campaignId,loaded.context,loaded.session,value=>{
            if(!current()||invalidated)return;action=value;actionsKnown=true;syncButton();
          },()=>close(P.closed));
          const runAction=async(fn)=>{
            if(working||!current()||invalidated)return;
            working=true;error.textContent='';syncButton();
            try{await fn();}catch(e){if(current()&&!invalidated)error.textContent=e.message==='DND_ACTION_RESULT'?
              'El motor debe mostrar agarrada a la criatura solicitada antes de confirmar.':
              'No se aplicó: revisa la versión del encuentro y si la sala sigue abierta.';}
            finally{working=false;if(current()&&!invalidated)syncButton();}
          };
          send.onclick=()=>{if(!dm&&!send.disabled){const id=target.value,rev=board.revision;
            return runAction(()=>store.submitGrapple(campaignId,loaded.context,loaded.session,rev,id));}};
          resolve.onclick=()=>{if(dm&&!resolve.disabled){const state=capture(),id=action.requestId;
            if(!state){error.textContent='Abre el mapa y resuelve primero el agarre en el motor.';return;}
            if(!window.confirm('¿Compartir el resultado del agarre con la sala de ensayo?'))return;
            return runAction(()=>store.resolveGrapple(campaignId,loaded.context,loaded.session,id,state));}};
          decline.onclick=()=>{if(dm&&!decline.disabled){const id=action.requestId;
            return runAction(()=>store.resolveGrapple(campaignId,loaded.context,loaded.session,id));}};
        }
        stopEncounter=store.watchEncounter(campaignId,loaded.context,loaded.session,result=>{
          if(!current()||invalidated)return;
          known=true;board=result;revision=Math.max(revision,result?.revision??0);syncButton();
          if(!result)return;
          const {state}=result;
          const ft=n=>Math.round(n/.3048*10)/10;
          const turns=state.round?'Ronda '+state.round+' · '+(state.turn==='player'?'PJ de prueba':state.turn??'turno no compartido'):'Exploración';
          visible.textContent=[turns,...state.creatures.map(c=>c.kind+' · '+c.id+' · '+c.hp+'/'+c.maxHp+' PG · piso '+(c.floor+1)+
            ' · '+ft(c.x)+', '+ft(c.z)+' ft'+(c.grappled?' · Agarrado':'')+(c.restrained?' · Apresado':''))].join('\n');
        },()=>close(P.closed));
        share.onclick=async()=>{
          if(!dm||!current()||invalidated||share.disabled)return;
          const state=capture();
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
