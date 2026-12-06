import {projectEncounter,DIRECTIONS,validStep} from './dnd-encounter.js';
import {P} from './play-strings.js';

export async function mountGameRoom({element,store,campaignId,isCurrent=()=>true}) {
  let alive=true,invalidated=false,stopWatch=()=>{},stopEncounter=()=>{},stopGrapple=()=>{},stopPilot=()=>{},api=null;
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
  let refreshShare=()=>{},clearVisual=()=>{};
  element.replaceChildren(heading,status,details,enter,help,frame,shared);
  const current=()=>alive&&isCurrent()&&element.isConnected;
  function close(text){
    invalidated=true;
    stopWatch();stopWatch=()=>{};stopEncounter();stopEncounter=()=>{};stopGrapple();stopGrapple=()=>{};stopPilot();stopPilot=()=>{};shared.hidden=true;visible.textContent='';share.disabled=true;
    clearVisual();api?.stop();frame.hidden=true;element.classList.remove('lumen-playing');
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
    stopWatch();stopEncounter();stopGrapple();stopPilot();clearVisual();api?.stop();frame.remove();element.classList.remove('lumen-playing');window.removeEventListener('offline',offline);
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
        const pilotEnabled=Boolean(store.bindPilot&&store.watchPilot&&store.submitStep&&store.resolveStep);
        let pilot=null,movedStep=null;
        // A local step can precede acknowledgement by Firestore. Keep its receipt
        // across reloads of this tab, for this DM and this release only.
        const receiptKey=JSON.stringify(['dnd-step',campaignId,loaded.session.roomId,loaded.session.releaseId,loaded.context.uid]);
        const loadStep=()=>{try{return movedStep??JSON.parse(sessionStorage.getItem(receiptKey));}catch{return movedStep;}};
        const saveStep=value=>{
          movedStep=value;
          try{if(value)sessionStorage.setItem(receiptKey,JSON.stringify(value));
            else sessionStorage.removeItem(receiptKey);}catch{/* storage may be disabled */}
        };
        const bind=document.createElement('button'),step=document.createElement('button'),direction=document.createElement('select');
        bind.textContent='Vincular ficha abierta al último solicitante';step.textContent='Pedir paso de hasta 5 ft';
        direction.setAttribute('aria-label','Dirección del paso');
        for(const value of Object.keys(DIRECTIONS)){const o=document.createElement('option');o.value=value;o.textContent=value;direction.append(o);}
        const gameFrame=()=>frame.contentDocument?.getElementById('play3dFrame');
        const game=()=>gameFrame()?.contentWindow;
        const engine=()=>game()?.FHDndCombatSession;
        // Rendering is a guest-side overlay, not a combat action or a local-save write.
        let visual=null,visualKey='',visualTimer=null,visualFrame=null;
        const clearMarker=()=>{clearTimeout(visualTimer);visualTimer=null;visual?.clear();visual=null;visualKey='';};
        clearVisual=()=>{clearMarker();visualFrame?.removeEventListener('load',refreshVisual);visualFrame=null;};
        const refreshVisual=()=>{
          if(dm||!pilotEnabled||frame.hidden||!current()||invalidated){clearVisual();return;}
          const nested=gameFrame();
          if(visualFrame!==nested){
            visualFrame?.removeEventListener('load',refreshVisual);
            visualFrame=nested;nested?.addEventListener('load',refreshVisual);
          }
          const point=pilot?.uid===loaded.context.uid?board?.state.pilotPosition:null;
          if(!point){clearMarker();return;}
          const active=nested?.contentWindow?.FHDndRoomPilotVisual;
          if(!active){
            if(nested?.hasAttribute('srcdoc')&&visualTimer===null)visualTimer=setTimeout(()=>{visualTimer=null;refreshVisual();},200);
            return;
          }
          const k=JSON.stringify(point);
          if(visual===active&&k===visualKey)return;
          if(visual!==active)clearMarker();
          visual=active;visualKey=k;visual.render(point);
        };
        const capture=()=>{try{return projectEncounter(game()?.ForestHorrorGame?.gameState?.dnd,engine()?.tacticalPoint?.()??null);}catch{return null;}};
        const key=async session=>{
          const id=session?.getStatus()?.characterId;
          if(typeof id!=='string'||!id)throw Error('DND_ACTION_RESULT');
          const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(loaded.session.roomId+':'+loaded.session.releaseId+':'+id));
          return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
        };
        const syncButton=()=>{
          const receipt=dm&&action?.kind==='step'&&action.status==='pending'&&loadStep()?.id===action.requestId;
          share.disabled=!known||pending||frame.hidden||Boolean(receipt);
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
          decline.disabled=!pendingAction||working||Boolean(receipt);
          if(pilotEnabled){
            bind.disabled=frame.hidden||!action||pendingAction||working;
            step.disabled=pilot?.uid!==loaded.context.uid||pendingAction||working||!board?.state.pilotPosition||board?.state.turn!=='player';
          }
          resolve.textContent=action?.kind==='step'?'Ejecutar paso en el motor':'Confirmar agarre resuelto';
          actionStatus.textContent=pendingAction?(dm?(action.kind==='step'?'Paso solicitado: '+action.targetId+'.':'Solicitud de agarre: '+action.targetId+'. Resuélvela usando el motor y luego confirma aquí.'):
            action.uid===loaded.context.uid?'Solicitud enviada al DM.':'El DM tiene otra solicitud pendiente.'):
            action?.status==='applied'?(action.kind==='step'?'Paso aplicado; consulta la posición del PJ.':'El DM confirmó el agarre; el resultado está en el encuentro.'):
            action?.status==='not-applied'?'El DM cerró la solicitud sin aplicar el efecto.':'Sin solicitudes pendientes.';
        };
        if(actionsEnabled){
          const error=document.createElement('p');error.setAttribute('role','status');
          actionPanel.append(actionStatus,...(dm?[resolve,decline]:[target,send]),error);
          shared.append(actionPanel);
          if(pilotEnabled){
            actionPanel.append(...(dm?[bind]:[direction,step]));
            stopPilot=store.watchPilot(campaignId,loaded.context,loaded.session,value=>{
              if(!current()||invalidated)return;pilot=value;syncButton();refreshVisual();
            },()=>close(P.closed));
          }
          stopGrapple=store.watchGrapple(campaignId,loaded.context,loaded.session,value=>{
            if(!current()||invalidated)return;action=value;actionsKnown=true;syncButton();
          },()=>close(P.closed));
          const runAction=async(fn)=>{
            if(working||!current()||invalidated)return;
            working=true;error.textContent='';syncButton();
            try{await fn();}catch(e){if(current()&&!invalidated)error.textContent=e.message==='DND_ACTION_RESULT'?
              'El resultado del motor no coincide con la solicitud.':
              'No se aplicó: revisa la versión del encuentro y si la sala sigue abierta.';}
            finally{working=false;if(current()&&!invalidated)syncButton();}
          };
          send.onclick=()=>{if(!dm&&!send.disabled){const id=target.value,rev=board.revision;
            return runAction(()=>store.submitGrapple(campaignId,loaded.context,loaded.session,rev,id));}};
          bind.onclick=()=>{if(dm&&!bind.disabled&&window.confirm('¿Vincular la ficha del PJ abierto al último jugador que solicitó una acción?')){
            return runAction(async()=>store.bindPilot(campaignId,loaded.context,loaded.session,await key(engine())));}};
          step.onclick=()=>{if(!dm&&!step.disabled){const rev=board.revision,d=direction.value;
            return runAction(()=>store.submitStep(campaignId,loaded.context,loaded.session,rev,d));}};
          resolve.onclick=()=>{if(dm&&!resolve.disabled){const state=capture(),id=action.requestId;
            if(action.kind==='step'){
              if(!window.confirm('¿Ejecutar este paso con la ficha vinculada?'))return;
              const request=action,expected=board;
              return runAction(async()=>{
                const session=engine(),sheetKey=await key(session);
                if(!current()||invalidated||pilot?.key!==sheetKey||pilot.uid!==request.uid||engine()!==session||
                   action?.requestId!==id||board?.revision!==expected.revision)throw Error('DND_ENCOUNTER_STALE');
                let receipt=loadStep();
                const snapshot=capture();
                const same=(left,right)=>JSON.stringify(left)===JSON.stringify(right);
                if(receipt?.id===id){
                  if(receipt.revision!==expected.revision||receipt.key!==sheetKey||
                     !same(snapshot,receipt.state))throw Error('DND_ENCOUNTER_STALE');
                }else{
                  // Do not execute against a newer local turn or another position.
                  if(!same(snapshot,expected.state))throw Error('DND_ENCOUNTER_STALE');
                  session.walkTactical(request.targetId);
                  receipt={id,revision:expected.revision,key:sheetKey,state:capture()};
                  saveStep(receipt);
                }
                if(!validStep(expected.state,receipt.state,request.targetId))throw Error('DND_ACTION_RESULT');
                await store.resolveStep(campaignId,loaded.context,loaded.session,id,sheetKey,receipt.state);
                saveStep(null);
              });
            }
            if(!state){error.textContent='Abre el mapa y resuelve primero el agarre en el motor.';return;}
            if(!window.confirm('¿Compartir el resultado del agarre con la sala de ensayo?'))return;
            return runAction(()=>store.resolveGrapple(campaignId,loaded.context,loaded.session,id,state));}};
          decline.onclick=()=>{if(dm&&!decline.disabled){const id=action.requestId;
            return runAction(()=>store.resolveGrapple(campaignId,loaded.context,loaded.session,id));}};
        }
        stopEncounter=store.watchEncounter(campaignId,loaded.context,loaded.session,result=>{
          if(!current()||invalidated)return;
          if(result&&result.revision<revision)return;
          known=true;board=result;revision=Math.max(revision,result?.revision??0);syncButton();refreshVisual();
          if(!result){visible.textContent='Esperando el primer estado del DM.';return;}
          const {state}=result;
          const ft=n=>Math.round(n/.3048*10)/10;
          const turns=state.round?'Ronda '+state.round+' · '+(state.turn==='player'?'PJ de prueba':state.turn??'turno no compartido'):'Exploración';
          visible.textContent=[turns,...(state.pilotPosition?['PJ · piso '+(state.pilotPosition.floor+1)+' · '+ft(state.pilotPosition.x)+', '+ft(state.pilotPosition.z)+' ft']:[]),...state.creatures.map(c=>c.kind+' · '+c.id+' · '+c.hp+'/'+c.maxHp+' PG · piso '+(c.floor+1)+
            ' · '+ft(c.x)+', '+ft(c.z)+' ft'+(c.grappled?' · Agarrado':'')+(c.restrained?' · Apresado':''))].join('\n');
        },()=>close(P.closed));
        share.onclick=async()=>{
          if(!dm||!current()||invalidated||share.disabled)return;
          const state=capture();
          if(!state){shareStatus.textContent='Abre una partida D&D y deja que el mapa termine de cargar.';return;}
          if(!window.confirm('¿Compartir posición del PJ y posición, PG y condiciones de todas las criaturas del mapa de ensayo con la sala?'))return;
          pending=true;syncButton();
          try{
            const rev=await store.publishEncounter(campaignId,loaded.context,loaded.session,revision,state);
            if(current()&&!invalidated){revision=Math.max(revision,rev);shareStatus.textContent='Estado compartido.';}
          }catch(e){if(current()&&!invalidated)shareStatus.textContent=e.message==='DND_ENCOUNTER_STALE'?
            'Esta copia ya no es la más reciente. No se reemplazó el estado compartido.':'No se pudo compartir el estado.';}
          finally{pending=false;syncButton();}
        };
        refreshShare=()=>{syncButton();refreshVisual();};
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
