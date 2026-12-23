/* Lumen — «Jugar D&D»: una sola pantalla para elegir aventura, héroe y empezar.
 * No calcula reglas ni guarda partidas: usa los generadores de mapas, el registro de fichas
 * y el lanzador del editor (FHEditorPlay).
 */
(function(root){
 'use strict';
 const LAST='lumen_play_last_v1',PREFS='lumen_play_prefs_v1';
 const MAPS=[
  {id:'dungeon',icon:'🏰',name:'Mazmorra',copy:'Salas, puertas y enemigos a tu nivel, con jefe al final.'},
  {id:'witness',icon:'👁️',name:'El testigo',copy:'Historia viva: alguien vio muertos en el bosque y nadie le cree. Tú decides a quién ayudar.'},
  {id:'ambush',icon:'🌲',name:'Emboscada',copy:'Combate rápido en un camino del bosque.'},
  {id:'tavern',icon:'🍺',name:'Taberna',copy:'Gente con quien hablar y una misión para empezar.'},
  {id:'village',icon:'🏘️',name:'Aldea',copy:'Casas, tiendas, guardias y vecinos con su rutina.'},
  {id:'field',icon:'🧗',name:'Campo de pruebas',copy:'El mapa nuevo, sin cuadrícula: corre, escala, salta y escóndete con tu héroe.'},
  {id:'editor',icon:'🗺️',name:'Mi mapa',copy:'El que tienes abierto en el editor.'}
 ];
 const read=(key,storage)=>{try{return JSON.parse(storage.getItem(key)||'null');}catch{return null;}};
 const write=(key,value,storage)=>{try{storage.setItem(key,JSON.stringify(value));}catch{/* Sin almacenamiento se juega igual. */}};

 /* Receta -> mapa. Guardar la receta y no el mapa: la misma semilla lo vuelve a construir igual. */
 function buildMap(recipe,deps=root){
  const A=deps.FHAdventureMaps,V=deps.FHVillageGen,o=recipe||{};
  if(o.kind==='village')return V.generate({seed:o.seed,houses:o.houses||5,water:o.water});
  if(o.kind==='dungeon'||o.kind==='ambush'||o.kind==='tavern'||o.kind==='witness')return A[o.kind]({seed:o.seed,theme:o.theme,rooms:o.rooms,level:o.level,players:o.players});
  throw Error('PLAY_MAP_UNKNOWN');
 }
 const api={MAPS,buildMap};
 if(typeof module==='object'&&module.exports){module.exports=api;return;}
 const doc=root.document;if(!doc)return;
 const storage=(()=>{try{return root.localStorage;}catch{return null;}})()||{getItem:()=>null,setItem(){}};
 let overlay=null,launched=false,returnFocus=null;
 const newSeed=()=>Math.random().toString(36).slice(2,8);
 const prefs={map:'dungeon',theme:'',level:1,players:1,hero:null,...(read(PREFS,storage)||{})};
 const registry=()=>root.FHDndCharacterManager.registry(storage);
 const classNames=()=>root.FH_DND_CHARACTER_TEXT?.classes||{};

 const el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 function icon(classId){const i=el('img','lumen-class');i.alt='';i.width=i.height=40;i.loading='lazy';i.decoding='async';i.src=new URL('./juego/assets/dnd-icons/classes/'+classId+'.png',doc.baseURI).href;i.onerror=()=>i.replaceWith(el('span','lumen-class','⚔️'));return i;}
 function tile({pressed,onpick,label},...children){const b=el('button','lumen-tile');b.type='button';b.setAttribute('aria-pressed',String(!!pressed));if(label)b.setAttribute('aria-label',label);b.append(...children);b.onclick=onpick;return b;}
 function select(label,options,value,change){const wrap=el('label','lumen-field'),s=el('select');wrap.append(el('span','',label),s);for(const [id,name] of options){const o=el('option','',name);o.value=String(id);s.append(o);}s.value=String(value);s.onchange=()=>change(s.value);return wrap;}

 function heroes(){let list=[];try{list=registry().list();}catch{}return list.reverse();}
 // Un héroe rápido no se guarda hasta jugar: elegirlo y arrepentirse no llena la lista.
 function selectedHero(){
  const list=heroes();
  if(prefs.hero?.id){const p=list.find(h=>h.id===prefs.hero.id);if(p)return {kind:'saved',profile:p,name:p.name,classId:p.sheet.classId,level:p.sheet.level};}
  if(prefs.hero?.quick&&root.FHDndQuickHeroes?.heroes[prefs.hero.quick])return {kind:'quick',classId:prefs.hero.quick,name:root.FHDndQuickHeroes.heroes[prefs.hero.quick].name,level:prefs.level};
  if(list[0])return {kind:'saved',profile:list[0],name:list[0].name,classId:list[0].sheet.classId,level:list[0].sheet.level};
  return {kind:'quick',classId:'fighter',name:root.FHDndQuickHeroes.heroes.fighter.name,level:prefs.level};
 }
 function ensureHero(hero){
  const R=registry();
  if(hero.kind==='saved')return R.select(hero.profile.id);
  const character=root.FHDndQuickHeroes.create(hero.classId,{level:hero.level,text:root.FH_DND_RULES_TEXT||{}});
  const made=R.upsert({name:character.name,character});prefs.hero={id:made.id};return made;
 }

 function close(){if(!overlay)return;overlay.remove();overlay=null;doc.body.classList.remove('lumen-hub-open');doc.removeEventListener('keydown',onKey,true);returnFocus?.focus?.();}
 function onKey(e){if(!overlay||doc.getElementById('fh-dnd-guided-creator'))return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}}
 function fail(error){console.error('[Lumen jugar]',error);const n=overlay?.querySelector('.lumen-error');if(n){n.textContent='No se pudo empezar: '+(error?.message||'error desconocido')+'. Prueba con otro mapa o héroe.';n.hidden=false;n.scrollIntoView({block:'nearest'});}}

 // El campo usa el motor nuevo: se abre aparte, con el cuerpo y los números de tu héroe.
 function fieldHero(profile){
  const c=profile.sheet,made=c.features?.creation?.input||{},has=(k,list)=>(list||[]).includes(k),rank=k=>has(k,c.expertise)?2:has(k,c.skillProficiencies)?1:0,held=c.attacks?.find(a=>a.id===c.activeAttackId);
  return {name:profile.name,seed:profile.name,classId:c.classId,speciesId:c.speciesId||made.speciesId||'human',armorId:made.armorId||'none',weaponId:held&&!held.natural&&held.id!=='unarmed'?held.id:'',shield:made.shield===true,str:c.abilities?.str||10,dex:c.abilities?.dex||10,prof:2+Math.floor(((c.level||1)-1)/4),athletics:rank('athletics'),acrobatics:rank('acrobatics'),stealth:rank('stealth'),cha:c.abilities?.cha||10,persuasion:rank('persuasion'),speed:c.speedFt||30,climb:c.features?.race?.climbFt||0,tools:c.classId==='rogue'?1:0};
 }
 function start(recipe,hero){
  try{
   if(recipe.kind==='field'){write(PREFS,prefs,storage);storage.setItem('lumen.campo.heroe',JSON.stringify(fieldHero(ensureHero(hero))));root.location.href=new URL('./juego/mundo/index.html',doc.baseURI).href;return;}
   const profile=ensureHero(hero),last={recipe,heroId:profile.id,heroName:profile.name,title:'',at:Date.now()};
   write(PREFS,prefs,storage);
   if(recipe.kind==='editor'){last.title=root.FHEditorPlay.currentTitle();last.mapId=root.FHEditorPlay.currentId();}
   else{const map=buildMap(recipe);last.title=map.title;}
   launched=true;
   const ok=recipe.kind==='editor'?root.FHEditorPlay.playCurrent():root.FHEditorPlay.playMap(buildMap(recipe));
   if(!ok){launched=false;return;}
   write(LAST,last,storage);close();
  }catch(error){launched=false;fail(error);}
 }
 function play(){
  const hero=selectedHero(),recipe=prefs.map==='editor'?{kind:'editor'}:{kind:prefs.map,seed:newSeed(),level:hero.level,players:prefs.players,...(prefs.map==='dungeon'||prefs.map==='ambush'?{theme:prefs.theme||undefined}:{})};
  start(recipe,hero);
 }
 function resumable(){
  const last=read(LAST,storage);if(!last?.recipe)return null;
  const profile=heroes().find(h=>h.id===last.heroId);if(!profile)return null;
  if(last.recipe.kind==='editor'&&last.mapId!==root.FHEditorPlay?.currentId?.())return null;
  return {last,hero:{kind:'saved',profile,name:profile.name,classId:profile.sheet.classId,level:profile.sheet.level}};
 }

 function render(){
  if(!overlay)return;
  const keep=overlay.scrollTop,panel=el('div','lumen-hub-panel');
  const head=el('header','lumen-hub-head'),title=el('h2','','Jugar D&D');title.id='lumenHubTitle';title.tabIndex=-1;
  const toEditor=el('button','lumen-ghost','Hacer mi mapa');toEditor.type='button';toEditor.onclick=()=>{close();root.FHEasyEditor?.welcome();};head.append(title,toEditor);panel.append(head);

  const again=resumable();
  if(again){const b=el('button','lumen-resume');b.type='button';const t=el('span','lumen-resume-text');t.append(el('strong','','Continuar: '+(again.last.title||'última partida')),el('small','',again.hero.name+' · nivel '+again.hero.level));b.append(icon(again.hero.classId),t,el('span','lumen-go','▶'));b.onclick=()=>start(again.last.recipe,again.hero);panel.append(b);}

  const where=el('section');where.append(el('h3','','1. ¿Dónde?'));const maps=el('div','lumen-grid');
  for(const m of MAPS){
   if(m.id==='editor'&&!root.FHEditorPlay?.hasCurrent?.())continue;
   const text=el('span','lumen-tile-text');text.append(el('strong','',m.id==='editor'?'Mi mapa: '+root.FHEditorPlay.currentTitle():m.name),el('small','',m.copy));
   maps.append(tile({pressed:prefs.map===m.id,onpick:()=>{prefs.map=m.id;render();}},el('span','lumen-emoji',m.icon),text));
  }
  where.append(maps);
  if(prefs.map==='editor'&&!root.FHEditorPlay?.hasCurrent?.())prefs.map='dungeon';
  const fields=el('div','lumen-fields');
  if(prefs.map==='dungeon'||prefs.map==='ambush'){
   fields.append(select('Enemigos',[['','Al azar'],...Object.entries(root.FHAdventureMaps.THEMES).map(([id,t])=>[id,{goblins:'Goblins',undead:'Muertos vivientes',cult:'Cultistas',beasts:'Bestias',bandits:'Bandidos'}[id]||t.name])],prefs.theme,v=>{prefs.theme=v;}));
   fields.append(select('Dificultad para',Array.from({length:8},(_,i)=>[i+1,i?i+1+' jugadores':'1 jugador']),prefs.players,v=>{prefs.players=Number(v);}));
  }
  if(fields.children.length)where.append(fields);
  panel.append(where);

  const who=el('section');who.append(el('h3','','2. ¿Quién?'));
  const hero=selectedHero(),saved=heroes(),names=classNames();
  if(saved.length){
   who.append(el('h4','','Tus héroes'));const g=el('div','lumen-grid lumen-heroes');
   for(const p of saved.slice(0,prefs.allHeroes?99:4)){const t=el('span','lumen-tile-text');t.append(el('strong','',p.name),el('small','',(names[p.sheet.classId]||p.sheet.classId)+' · nivel '+p.sheet.level+' · '+p.sheet.hp+'/'+p.sheet.maxHp+' PG'));
    g.append(tile({pressed:hero.kind==='saved'&&hero.profile.id===p.id,onpick:()=>{prefs.hero={id:p.id};render();}},icon(p.sheet.classId),t));}
   who.append(g);
   if(saved.length>4&&!prefs.allHeroes){const more=el('button','lumen-ghost','Ver los '+saved.length);more.type='button';more.onclick=()=>{prefs.allHeroes=true;render();};who.append(more);}
  }
  who.append(el('h4','',saved.length?'O un héroe listo':'Héroes listos'));
  const quick=el('div','lumen-grid lumen-quick');
  for(const id of root.FHDndQuickHeroes?.classes||[])quick.append(tile({pressed:hero.kind==='quick'&&hero.classId===id,label:(names[id]||id)+', '+root.FHDndQuickHeroes.heroes[id].name,onpick:()=>{prefs.hero={quick:id};render();}},icon(id),el('strong','',names[id]||id)));
  who.append(quick);
  const tools=el('div','lumen-fields');
  tools.append(select('Nivel',Array.from({length:20},(_,i)=>[i+1,'Nivel '+(i+1)]),prefs.level,v=>{prefs.level=Number(v);render();}));
  const custom=el('button','lumen-ghost','Crear o editar paso a paso');custom.type='button';
  custom.onclick=async()=>{try{const made=await root.FHDndCharacterManager.ensureCharacter();if(made)prefs.hero={id:made.id};}catch(e){fail(e);}render();};
  tools.append(custom);who.append(tools);panel.append(who);

  const error=el('p','lumen-error');error.hidden=true;error.setAttribute('role','alert');panel.append(error);
  const foot=el('footer','lumen-hub-foot'),sum=el('p','',(MAPS.find(m=>m.id===prefs.map)?.name||'')+' · '+hero.name+', '+(names[hero.classId]||'').toLowerCase()+' nivel '+hero.level),go=el('button','lumen-play','▶ Jugar');
  go.type='button';go.id='lumenPlay';go.onclick=()=>{go.disabled=true;go.textContent='Abriendo…';root.setTimeout(()=>{play();if(overlay){go.disabled=false;go.textContent='▶ Jugar';}},30);};
  foot.append(sum,go);
  overlay.replaceChildren(panel,foot);overlay.scrollTop=keep;
 }
 function open({map}={}){
  if(!root.FHEditorPlay||!root.FHDndQuickHeroes||!root.FHAdventureMaps||!root.FHDndCharacterManager?.registry){root.toast?.('D&D todavía está cargando. Intenta de nuevo en un momento.');return;}
  if(map)prefs.map=map;
  if(overlay){render();return;}
  returnFocus=doc.activeElement;overlay=el('div');overlay.id='lumenHub';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','lumenHubTitle');
  doc.body.append(overlay);doc.body.classList.add('lumen-hub-open');doc.addEventListener('keydown',onKey,true);render();overlay.scrollTop=0;doc.getElementById('lumenHubTitle')?.focus({preventScroll:true});
 }
 // El héroe elegido aquí vale para toda la partida, también si se gira el teléfono y se recarga la vista 3D.
 function profile(){return launched?root.FHDndCharacterManager.current():null;}
 function closed(){if(!launched)return;launched=false;open();}
 root.FHPlayHub=Object.freeze({...api,open,close,profile,closed});
 function install(){
  const anchor=doc.getElementById('testBtn');
  if(anchor&&!doc.getElementById('lumenHubBtn')){const b=el('button','','▶ Jugar D&D');b.type='button';b.id='lumenHubBtn';b.title='Elige aventura y héroe y empieza a jugar';b.onclick=()=>open();anchor.before(b);}
  if(new URLSearchParams(root.location.search).get('jugar')==='1')open();
 }
 if(new URLSearchParams(root.location.search).get('lumenCartridge')!=='1'){if(doc.readyState==='complete')install();else root.addEventListener('load',install);}
})(typeof window!=='undefined'?window:globalThis);
