/* Local exploration mode: native terrain + player-owned current-position
 * capability. No world travel, discovery, campaign clock or saved state writes. */
(function(root){'use strict';
const keysMap=Object.freeze({KeyW:'u',ArrowUp:'u',KeyS:'d',ArrowDown:'d',KeyA:'l',ArrowLeft:'l',KeyD:'r',ArrowRight:'r'});
// Per-avatar GPU skin matrices are shifted before Float32 upload. World pose,
// collision, camera, terrain and other actors remain in their original frame.
function localSkin(body,THREE){
 const meshes=[];body.group.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o);});if(!meshes.length||meshes.some(m=>m.bindMode!=='attached'))throw Error('native_skin_binding');
 const origin=new THREE.Vector3(),shift=new THREE.Matrix4(),tmp=new THREE.Matrix4(),identity=new THREE.Matrix4(),skeletons=new Set(meshes.map(m=>m.skeleton));
 for(const m of meshes){const base=m.updateMatrixWorld;m.updateMatrixWorld=function(force){base.call(this,force);this.bindMatrixInverse.multiply(shift);};}
 for(const skeleton of skeletons){skeleton.update=function(){for(let i=0;i<this.bones.length;i++){tmp.multiplyMatrices(this.bones[i]?.matrixWorld??identity,this.boneInverses[i]);tmp.elements[12]-=origin.x;tmp.elements[13]-=origin.y;tmp.elements[14]-=origin.z;tmp.toArray(this.boneMatrices,i*16);}if(this.boneTexture)this.boneTexture.needsUpdate=true;};}
 function set(p){origin.set(...p);shift.makeTranslation(origin.x,origin.y,origin.z);}
 // Compare uploaded local float skinning to the original double world reference
 // on actual vertices, not a substitute mannequin. No quantization of physics.
 function proof(){const m=meshes[0],g=m.geometry,s=m.skeleton,pos=g.attributes.position,idx=g.attributes.skinIndex,wgt=g.attributes.skinWeight,n=Math.min(64,pos.count),worldInv=m.matrixWorld.clone().invert(),b0=new THREE.Vector3(),ref=new THREE.Vector3(),got=new THREE.Vector3(),old=new THREE.Vector3(),v=new THREE.Vector3(),mat=new THREE.Matrix4(),floatMat=new THREE.Matrix4(),originalFloat=new Float32Array(16);let max=0,oldMax=0,matMax=0;
  for(let k=0;k<n;k++){const i=Math.floor(k*pos.count/n),ids=[idx.getX(i),idx.getY(i),idx.getZ(i),idx.getW(i)],ws=[wgt.getX(i),wgt.getY(i),wgt.getZ(i),wgt.getW(i)],sum=ws.reduce((a,b)=>a+b,0);if(!(sum>0))continue;b0.fromBufferAttribute(pos,i).applyMatrix4(m.bindMatrix);ref.set(0,0,0);got.set(0,0,0);old.set(0,0,0);
   for(let j=0;j<4;j++){if(!ws[j])continue;const id=ids[j],weight=ws[j]/sum;mat.multiplyMatrices(s.bones[id].matrixWorld,s.boneInverses[id]);ref.addScaledVector(v.copy(b0).applyMatrix4(mat),weight);mat.toArray(originalFloat);floatMat.fromArray(originalFloat);old.addScaledVector(v.copy(b0).applyMatrix4(floatMat),weight);floatMat.fromArray(s.boneMatrices,id*16);got.addScaledVector(v.copy(b0).applyMatrix4(floatMat),weight);matMax=Math.max(matMax,Math.abs(floatMat.elements[12]),Math.abs(floatMat.elements[13]),Math.abs(floatMat.elements[14]));}
   ref.applyMatrix4(worldInv);got.applyMatrix4(m.bindMatrixInverse);old.applyMatrix4(worldInv);max=Math.max(max,ref.distanceTo(got));oldMax=Math.max(oldMax,ref.distanceTo(old));
  }return {sampledVertices:n,localFloatError:max,unshiftedFloatError:oldMax,boneTranslationMax:matMax,skinnedMeshes:meshes.length};}
 return {set,proof};
}
function mount({result,authorize,bodyData,who,swimFt,yaw,air,container,coveredPanel,signal,onExit}={}){
 if(!root.FHMundoHexLocalExploration?.isPlayerCandidate(result)||!result?.ok||result.previewOnly||!Array.isArray(result.spawn)||!result.checkCurrent()||typeof authorize!=='function'||authorize(result)!==true||!bodyData||!who||(result.waterPilot&&(!Number.isFinite(swimFt)||swimFt<0||!Number.isFinite(who.walk)||who.walk<=0||!Number.isFinite(who.swim)||who.swim<=0))||!container||!coveredPanel||signal?.aborted||!root.FHMundoVista||!root.FHDndActors||!root.FHMundoCuerpo||!root.FHMundoHexLocalExploration.claimPlayerCandidate(result))throw Error('native_local_mount_authority');
 const doc=container.ownerDocument,THREE=root.THREE,A=root.FHDndActors,C=root.FHMundoCuerpo,w=result.window,abort=new AbortController(),opt={signal:abort.signal},keys=new Set(),touch={x:0,z:0},fingers=new Map(),{hypot,sin,cos}=Math;
 const panel=doc.createElement('section'),cv=doc.createElement('canvas'),header=doc.createElement('header'),info=doc.createElement('span'),back=doc.createElement('button');
 panel.style.cssText='position:absolute;inset:0;z-index:10001;background:#111;display:flex;flex-direction:column;color:white';header.style.cssText='display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:#19282b;font:14px system-ui';cv.style.cssText='flex:1;min-height:0;width:100%;height:100%;touch-action:none;display:block';info.textContent='Exploración de prueba · cargando terreno';info.setAttribute('role','status');back.textContent='Volver al mapa';back.type='button';header.append(info,back);panel.append(header,cv);
 let view,body,limbs,actor,skin,skinProof=null,frame=0,closed=false,ready=false,pending=null,prior=0,stick=null,drag=null,steps=0,commits=0,initial=null,workTimer=0,wetSeen=false,wetShrunk=false,waterGl=0;
 function clear(){keys.clear();touch.x=touch.z=0;stick=drag=null;fingers.clear();}
 function close(reason='return'){
   if(closed)return;closed=true;ready=false;abort.abort();root.cancelAnimationFrame(frame);root.clearTimeout(workTimer);clear();
   try{w.cancelPreparedWindow();view?.cancelNativeOwnerRender?.();}catch{}
   try{limbs?.detach?.();body?.dispose?.();view?.dispose?.();}finally{panel.remove();coveredPanel.style.display='';onExit?.({reason,current:result.checkCurrent(),steps,commits});}
 }
 function bad(error){console.warn('[Lumen HEX local] Exploración detenida:',error.message);close('native_error');}
 function check(){if(!result.checkCurrent()||authorize(result)!==true)throw Error('stale_local_session');}
 function input(){const has=k=>[...keys].some(code=>keysMap[code]===k),a=view.cam.yaw;let x=touch.x+(has('r')?1:0)-(has('l')?1:0),z=touch.z+(has('d')?1:0)-(has('u')?1:0),n=hypot(x,z);if(n>1){x/=n;z/=n;}return {x:x*cos(a)+z*sin(a),z:z*cos(a)-x*sin(a),run:false,act:keys.has('Space')};}
 function pose(dt){const p=[actor.pos[0],actor.pos[1]-actor.lift,actor.pos[2]],pick=A.choose({speed:actor.speed,armed:false});if(!body.play(pick.clip))body.play('Reposo');skin.set(p);body.group.position.set(...p);body.group.rotation.y=actor.yaw;limbs.set(actor,p,actor.yaw,dt);body.step(dt,pick.rate);body.group.updateMatrixWorld(true);}
 const centers=new Map(result.ownerCenters),adj=(a,b)=>hypot(centers.get(a)[0]-centers.get(b)[0],centers.get(a)[1]-centers.get(b)[1])===128;
 function contiguous(ids){const reached=new Set([ids[0]]);for(let i=0;i<ids.length;i++)for(const a of ids)if([...reached].some(b=>adj(a,b)))reached.add(a);return reached.size===ids.length;}
 const dry=()=>!w.waterMode||actor.mode==='ground'&&w.getWaterInfo(actor.pos[0],actor.pos[2]).type==='none';
 function plan(m){if(!dry())return;const ids=w.snapshot().activeOwnerIds,p=actor.pos,d=hypot(m.x,m.z);if(!d||pending)return;let target=null;for(const t of [24,18,12,6,2]){const q=w.ownerAt(p[0]+m.x/d*t,p[2]+m.z/d*t);if(q&&!ids.includes(q)&&ids.some(i=>adj(i,q))){target=q;break;}}if(!target)return;
   const current=w.ownerAt(p[0],p[2]);let next=[...ids,target];if(next.length>3){const drop=ids.filter(i=>i!==current&&[-.8,0,.8].every(x=>[-.8,0,.8].every(z=>w.ownerAt(p[0]+x,p[2]+z)!==i))).sort((a,b)=>hypot(centers.get(b)[0]-p[0],centers.get(b)[1]-p[2])-hypot(centers.get(a)[0]-p[0],centers.get(a)[1]-p[2])).find(i=>contiguous(next.filter(j=>j!==i)));if(!drop)return;next=next.filter(i=>i!==drop);}if(!contiguous(next))return;
   pending={native:w.beginPrepareWindow(next),render:false};
 }
 function stage(){if(!pending)return;if(!dry()){w.cancelPreparedWindow();view.cancelNativeOwnerRender();pending=null;return;}if(!pending.native.ready){pending.native=w.prepareWindowSlice();return;}if(!pending.render){pending.render=view.beginNativeOwnerRender();if(!pending.render)throw Error('native_visual_prepare');return;}if(!pending.render.ready){pending.render=view.prepareNativeOwnerRenderSlice({maxWork:8});return;}check();if(actor.mode!=='ground')return;w.commitPreparedWindow(pending.native.permit);if(!view.syncNativeOwnerWindow())throw Error('native_visual_commit');commits++;pending=null;}
 function scheduleStage(){if(!pending||workTimer||closed)return;workTimer=root.setTimeout(()=>{workTimer=0;if(closed)return;try{stage();}catch(e){bad(e);}},0);}
 function wetShrink(){if(!w.waterMode||!wetSeen||wetShrunk||!dry()||pending)return;const ids=w.snapshot().activeOwnerIds;if(ids.length!==3){wetShrunk=true;return;}const pos=actor.pos,current=w.ownerAt(pos[0],pos[2]),safe=id=>[-.8,0,.8].every(x=>[-.8,0,.8].every(z=>w.ownerAt(pos[0]+x,pos[2]+z)!==id));const drop=ids.filter(id=>id!==current&&safe(id)).sort((a,b)=>hypot(centers.get(b)[0]-pos[0],centers.get(b)[1]-pos[2])-hypot(centers.get(a)[0]-pos[0],centers.get(a)[1]-pos[2])).find(id=>contiguous(ids.filter(i=>i!==id)));if(drop){pending={native:w.beginPrepareWindow(ids.filter(i=>i!==drop)),render:false};wetShrunk=true;}}
 function brake(m){const p=actor.pos,d=hypot(m.x,m.z),safe=(x,z)=>[-.45,0,.45].every(dx=>[-.45,0,.45].every(dz=>w.inside(x+dx,z+dz)));
   if(d&&!safe(p[0]+m.x/d*1.2,p[2]+m.z/d*1.2)){m.x=m.z=0;}const v=hypot(actor.vel[0],actor.vel[2]);if(v&&!safe(p[0]+actor.vel[0]/v*1.2,p[2]+actor.vel[2]/v*1.2)&&actor.mode==='ground'){actor.vel[0]=actor.vel[2]=0;}
 }
 function tick(now){if(closed)return;try{check();const dt=prior?Math.min(.05,Math.max(.001,(now-prior)/1000)):1/60;prior=now;if(ready){const m=input();if(w.waterMode&&!dry())wetSeen=true;wetShrink();plan(m);brake(m);actor.step(dt,m);if(!w.inside(actor.pos[0],actor.pos[2]))throw Error('native_owner_escape');steps++;pose(dt);}scheduleStage();view.cam.far=4;view.frame({now,dt,me:actor,height:body.height,playerFixedCamera:true,air});if(!ready&&!pending&&++initial.draws>=2){skinProof=skin.proof();if(skinProof.localFloatError>.001)throw Error('native_skin_precision');ready=true;info.textContent=result.waterPilot?'Río de prueba · nivel/profundidad estimados · sin puente · sin avance del reloj':result.surfaceMaterialUnavailable?result.sourceCategoryName+' · relieve de prueba · material y vegetación no disponibles · reloj en pausa':result.categoricalTerrainOnly?'Relieve de prueba · vegetación no disponible · sin avance del reloj':'Exploración de prueba · WASD / táctil · sin avance del reloj';panel.dataset.nativeReady='true';}
 // Only public diagnostics of the current, already visible local experimental actor.
 if(ready&&steps%30===0){skinProof=skin.proof();if(skinProof.localFloatError>.001)throw Error('native_skin_precision');}
 if(w.waterMode&&(steps%30===0||!ready))waterGl=Math.max(waterGl,view.renderer.getContext().getError());
 panel.dataset.nativeActor=JSON.stringify({position:actor.pos,mode:actor.mode,active:w.snapshot().activeOwnerIds.length,commits,cameraM:view.cam.now??null,steps,skin:skinProof,...(w.waterMode?{water:{type:w.getWaterInfo(actor.pos[0],actor.pos[2]).type,wet:actor.wet,walkMps:actor.who.walk,swimMps:actor.who.swim,swimFt,selfSpeedMps:actor.speed,flowMps:Math.hypot(...w.flow(actor.pos[0],actor.pos[2])),visible:view.units.filter(u=>u.nativeOwnerWater&&u.node?.geometry&&u.on).length,gl:waterGl}}:{})});
 frame=root.requestAnimationFrame(tick);}catch(e){bad(e);}}
 try{
 check();container.append(panel);coveredPanel.style.display='none';view=root.FHMundoVista.create({THREE,canvas:cv,nativeOwnerWindow:w,fogCone:true,fogConeStable:true});view.cam.far=4;if(result.waterPilot)view.cam.yaw=Math.atan2(-result.waterDirection[0],-result.waterDirection[1]);
 body=view.person(A.body(THREE,bodyData));skin=localSkin(body,THREE);body.fade(1);body.play('Reposo');
 // Local exploration follows the requested D&D rule: absent an actual swim
 // speed on the fitted character/equipment sheet, movement is exactly half.
 const localWho=Object.freeze({...who,bound:0,...(result.waterPilot&&swimFt===0?{swim:who.walk/2}:{})});
 actor=w.createActor(localWho,{at:[...result.spawn],yaw:Number.isFinite(yaw)?yaw:0});
 limbs=C.create(body,w.space,{height:body.height,seed:'local-exploration-player'});pose(0);initial={draws:0};view.size();if(result.waterPilot&&result.waterPrefetch.length>2)pending={native:w.beginPrepareWindow([...result.waterPrefetch]),render:false};
 back.addEventListener('click',()=>close('return'),opt);signal?.addEventListener('abort',()=>close('cancelled'),{once:true,signal:abort.signal});
 root.addEventListener('keydown',e=>{if(!ready||!keysMap[e.code]&&e.code!=='Space')return;if(e.target?.closest?.('input,select,textarea,button,summary'))return;keys.add(e.code);e.preventDefault();e.stopPropagation();},opt);
 root.addEventListener('keyup',e=>keys.delete(e.code),opt);root.addEventListener('blur',clear,opt);
 cv.addEventListener('pointerdown',e=>{if(!ready)return;fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});cv.setPointerCapture?.(e.pointerId);if(e.pointerType!=='mouse'&&e.offsetX<cv.clientWidth*.45&&!stick)stick={id:e.pointerId,x:e.clientX,y:e.clientY};else if(!drag)drag=e.pointerId;},opt);
 cv.addEventListener('pointermove',e=>{const f=fingers.get(e.pointerId);if(!f)return;const dx=e.clientX-f.x,dy=e.clientY-f.y;f.x=e.clientX;f.y=e.clientY;if(stick?.id===e.pointerId){const x=e.clientX-stick.x,z=e.clientY-stick.y,l=hypot(x,z),k=Math.min(1,l/58);touch.x=l>8?x/l*k:0;touch.z=l>8?z/l*k:0;}else if(drag===e.pointerId){view.cam.yaw-=dx*.0062;view.cam.pitch=Math.max(-.25,Math.min(1.1,view.cam.pitch+dy*.005));}},opt);
 const lift=e=>{fingers.delete(e.pointerId);if(stick?.id===e.pointerId){touch.x=touch.z=0;stick=null;}if(drag===e.pointerId)drag=null;};for(const ev of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(ev,lift,opt);root.addEventListener('resize',()=>view.size(),opt);
 frame=root.requestAnimationFrame(tick);return Object.freeze({close});
 }catch(e){close('mount_failed');throw e;}
}
root.FHMundoHexLocalPlay=Object.freeze({mount});
})(globalThis);
