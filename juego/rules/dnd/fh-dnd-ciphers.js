/* Acertijos de rol de Lingüista. No es cifrado de seguridad ni se comparte el registro privado. */
(function(root,factory){
 const node=typeof module==='object'&&module.exports;
 const api=factory(node?require('./fh-dnd-rules.js'):root.FHDndRules);
 if(node)module.exports=api;else root.FHDndCiphers=api;
})(globalThis,function(R){
 'use strict';
 const key='fh_dnd_ciphers_v1',alphabet='ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789',limit=20;
 const int=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
 const canWrite=actor=>actor?.features?.feats?.some(f=>f.id==='linguist')===true&&int(actor.abilities?.int,1,30)&&int(actor.level,1,20);
 function compose(actor,text,random=Math.random){
  const original=String(text??'').trim();
  if(!canWrite(actor)||!original||original.length>400)throw Error('DND_CIPHER_INVALID');
  const letters=Array.from(alphabet),sub=[...letters];
  for(let i=sub.length-1;i>=1;i--){const j=Math.floor(random()*(i+1));[sub[i],sub[j]]=[sub[j],sub[i]];}
  const encoded=original.toUpperCase().normalize('NFC').replace(/[ÁÉÍÓÚÜ]/g,c=>({Á:'A',É:'E',Í:'I',Ó:'O',Ú:'U',Ü:'U'}[c]))
   .replace(/[A-ZÑ0-9]/g,c=>sub[letters.indexOf(c)]);
  if(encoded===original.toUpperCase()||!/[A-ZÑ0-9]/.test(encoded))throw Error('DND_CIPHER_INVALID');
  return {original,ciphertext:encoded,dc:actor.abilities.int+R.proficiency(actor.level)};
 }
 function solve(record,{method,intelligence,random=Math.random}={}){
  if(!valid(record))throw Error('DND_CIPHER_INVALID');
  if(method==='taught'||method==='magic')return {success:true,original:record.original};
  if(method!=='check'||!int(intelligence,1,30))throw Error('DND_CIPHER_INVALID');
  const die=Math.floor(random()*20)+1,total=die+R.modifier(intelligence),success=total>=record.dc;
  return {success,die,total,...(success?{original:record.original}:{})};
 }
 function valid(v){return v&&typeof v.original==='string'&&v.original.length>0&&v.original.length<=400&&
  typeof v.ciphertext==='string'&&v.ciphertext.length>0&&v.ciphertext.length<=1200&&int(v.dc,3,36);}
 function vault(storage,authorId){
  function all(){
   const raw=JSON.parse(storage.getItem(key)||'[]');
   return Array.isArray(raw)?raw.filter(x=>x&&typeof x.authorId==='string'&&valid(x)):[];
  }
  const list=()=>all().filter(x=>x.authorId===authorId);
  return Object.freeze({list,append(record){
   if(!valid(record)||!authorId)throw Error('DND_CIPHER_INVALID');
   const raw=all();
   if(raw.filter(x=>x.authorId===authorId).length>=limit)throw Error('DND_CIPHER_LIMIT');
   storage.setItem(key,JSON.stringify([...raw,{...record,authorId}]));
  },remove(index){
   if(!int(index,0,limit-1))return;
   let i=-1;storage.setItem(key,JSON.stringify(all().filter(x=>x.authorId!==authorId||++i!==index)));
  }});
 }
 function mount({document:doc,host,actor,authorId,random=Math.random}){
  if(!canWrite(actor)||!doc.defaultView)return;
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  const button=(text,run)=>{const n=el('button',text);n.type='button';n.onclick=run;return n;};
  const label=(text,input)=>{const n=el('label');n.append(el('span',text),input);return n;};
  let data;try{data=vault(doc.defaultView.localStorage,authorId);data.list();}catch{return;}
  const panel=el('details');panel.className='dnd-linguist';
  const draft=el('textarea');draft.maxLength=400;draft.rows=3;
  const list=el('div'),message=el('p');message.setAttribute('role','status');
  function render(){
   list.replaceChildren();
   for(const [index,record] of data.list().entries()){
    const entry=el('details');entry.append(el('summary','Cifrado '+(index+1)));
    const code=el('textarea');code.readOnly=true;code.value=record.ciphertext;code.rows=3;
    const resolve=el('details');resolve.append(el('summary','Resolver descifrado en la mesa'));
    const result=el('p');result.setAttribute('role','status');
    const score=el('input');score.type='number';score.min='1';score.max='30';score.value='10';
    function check(method){
     try{
      const resolution=solve(record,{method,intelligence:Number(score.value),random});
      result.textContent=(method==='check'?'INT: '+resolution.die+' → '+resolution.total+'. ':'')+
       (resolution.success?'Mensaje descifrado: '+resolution.original:'No se descifra.');
     }catch{result.textContent='Indica una puntuación de INT entre 1 y 30.';}
    }
    resolve.append(label('INT de quien descifra',score),button('Tirar prueba de Inteligencia',()=>check('check')),
     button('Confirmar que le enseñaron el código',()=>check('taught')),button('Confirmar magia de descifrado',()=>check('magic')),result);
    resolve.addEventListener('toggle',()=>{if(!resolve.open)result.textContent='';});
    const author=el('details'),secret=el('p');author.append(el('summary','Ver original y CD (autor)'),secret);
    author.addEventListener('toggle',()=>{secret.textContent=author.open?'CD '+record.dc+' · '+record.original:'';});
    entry.append(label('Texto cifrado para compartir',code),button('Seleccionar texto cifrado',()=>{code.focus();code.select();}),resolve,author,
     button('Borrar cifrado',()=>{if(doc.defaultView.confirm('¿Borrar este cifrado de tu registro local?')){data.remove(index);render();}}));
    list.append(entry);
   }
  }
  panel.append(el('summary','Cifrados de Lingüista'),el('p','Comparte únicamente el texto cifrado. El original y la CD se guardan solo en este navegador, no en los cartuchos.'),
   label('Mensaje original',draft),button('Crear cifrado',()=>{
    try{data.append(compose(actor,draft.value,random));draft.value='';message.textContent='Cifrado creado.';render();}
    catch(e){message.textContent=e.message==='DND_CIPHER_LIMIT'?'Registro lleno: borra un cifrado antes de crear otro.':'No se pudo crear el cifrado. Escribe un mensaje de hasta 400 caracteres.';}
   }),message,list);
  render();host.append(panel);
 }
 return Object.freeze({canWrite,compose,solve,vault,mount});
});
