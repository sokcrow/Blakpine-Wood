/* FHLockEditor: sección «Cerradura» del inspector del editor de mapas.
 * Vale para todo lo que se cierra (FHDndLocks): puertas, cofres, armarios y cajones.
 * Las puertas ya muestran su casilla de cerradura, su llave y sus CD en el bloque de puerta;
 * aquí se añade el tipo de cierre y el candado. Los muebles reciben la sección completa.
 */
(function(root){
 'use strict';
 const DOORS=new Set(['door','peephole_door']);
 function section(fields,title,hint){
  const box=document.createElement('section');
  box.className='fh-lock-editor';box.setAttribute('role','group');box.setAttribute('aria-label',title);
  box.style.cssText='grid-column:1/-1;border:1px solid #806d4b;border-radius:6px;background:#1d242b;padding:10px;display:grid;grid-template-columns:1fr 1fr;gap:8px';
  const head=document.createElement('strong');head.textContent=title;head.style.gridColumn='1/-1';
  box.append(head);
  if(hint){const p=document.createElement('div');p.className='tip';p.style.gridColumn='1/-1';p.style.margin='0';p.textContent=hint;box.append(p);}
  fields.append(box);return box;
 }
 function field(box,label,input,full=false){
  const holder=document.createElement('label');holder.textContent=label;if(full)holder.style.gridColumn='1/-1';
  if(input.type==='checkbox'){holder.classList.add('ck');holder.prepend(input);}else holder.append(input);
  box.append(holder);return holder;
 }
 const number=(value,on)=>{const i=document.createElement('input');i.type='number';i.min=1;i.max=40;i.step=1;i.value=value??'';i.placeholder='—';i.onchange=()=>on(i.value);return i;};
 const text=(value,on)=>{const i=document.createElement('input');i.type='text';i.value=value||'';i.autocomplete='off';i.onchange=()=>on(i.value.trim());return i;};
 const check=(value,on)=>{const i=document.createElement('input');i.type='checkbox';i.checked=!!value;i.onchange=()=>on(i.checked);return i;};
 const dcValue=v=>{const n=Number(v);return v!==''&&Number.isInteger(n)&&n>=1&&n<=40?n:undefined;};

 function inspector(it,fields,{set=root.setItemField,refresh=root.openInspector}={}){
  const L=root.FHDndLocks;if(!L||!it)return false;
  const auto=L.profileId({...it,lockProfile:undefined}),current=L.profileId(it);
  if(!current)return false;
  const prof=L.PROFILES[current],door=DOORS.has(it.type);
  const apply=(key,value)=>{set(it.id,key,value);refresh?.();};
  const box=section(fields,'Cerradura · '+prof.label,
   prof.note||(prof.methods.length?'Sin la llave se abre con '+prof.methods.map(m=>({pick:'herramientas de ladrón (DES)',force:'fuerza (FUE)',lift:'fuerza para levantarla (FUE)'})[m]).join(' o ')+'. Sin CD, sólo con llave.':'Sólo se abre con su llave.'));
  // Tipo de cierre: deducido del modelo, o especializado por el DM (p. ej. una reja gigante = rastrillo).
  const kind=document.createElement('select');
  const options=[['','Automático · '+(L.PROFILES[auto]?.label||'—')],...Object.entries(L.PROFILES)
   .filter(([id])=>door?id.startsWith('door-')||id==='portcullis':!id.startsWith('door-')&&id!=='portcullis').map(([id,p])=>[id,p.label])];
  for(const [v,t] of options){const o=document.createElement('option');o.value=v;o.textContent=t;kind.append(o);}
  kind.value=it.lockProfile||'';kind.onchange=()=>apply('lockProfile',kind.value);
  field(box,'Tipo de cierre',kind,true);
  if(!door){
   field(box,'Cerrado con llave',check(it.locked,v=>apply('locked',v)),true);
   if(it.locked)field(box,'ID de llave (opcional)',text(it.keyId,v=>apply('keyId',v)),true);
  }
  // Las puertas marcan «Cerradura» y su llave en el bloque de puerta; las CD van aquí según el tipo.
  if(it.locked||door){
   if(prof.methods.includes('pick'))field(box,'CD abrir (DES, herramientas de ladrón)',number(it.lockDC,v=>apply('lockDC',v)));
   if(prof.methods.some(m=>m!=='pick'))field(box,prof.methods.includes('lift')?'CD levantar (FUE, Atletismo)':'CD forzar (FUE, Atletismo)',number(it.breakDC,v=>apply('breakDC',v)));
  }
  if(prof.hasp){
   const pad=it.padlock;
   field(box,'Candado en la argolla',check(!!pad,v=>apply('padlock',v?{name:'Candado',keyId:'',pickDC:12}:null)),true);
   if(pad){
    const update=(key,value)=>{const next={...pad};if(value===undefined||value==='')delete next[key];else next[key]=value;apply('padlock',next);};
    field(box,'Nombre',text(pad.name,v=>update('name',v||'Candado')));
    field(box,'ID de llave del candado',text(pad.keyId,v=>update('keyId',v)));
    field(box,'CD abrir candado (DES)',number(pad.pickDC,v=>update('pickDC',dcValue(v))));
    field(box,'CD romper candado (FUE)',number(pad.breakDC,v=>update('breakDC',dcValue(v))));
   }
  }
  return true;
 }
 root.FHLockEditor=Object.freeze({inspector});
})(typeof window!=='undefined'?window:globalThis);
