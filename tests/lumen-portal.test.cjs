'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=path.resolve(__dirname,'..');

test('Los códigos son 192 bits hexadecimales e impredecibles con Web Crypto',async()=>{
 const model=await import('../portal/campaign-model.js');
 const samples=new Set();
 for(let i=0;i<128;i++){
  const code=model.makeInvitationCode();
  assert.match(code,/^[A-F0-9]{48}$/);
  samples.add(code);
 }
 assert.equal(samples.size,128);
});
test('El generador rechaza RNG ausente o inseguro',async()=>{
 const model=await import('../portal/campaign-model.js');
 assert.throws(()=>model.makeInvitationCode({}),/INVITE_CRYPTO_REQUIRED/);
});
test('Normalización de códigos no altera longitud ni permite espacios',async()=>{
 const model=await import('../portal/campaign-model.js');
 const example='abcdef'.repeat(8);
 assert.equal(model.cleanInvitationCode(' '+example+' '),example.toUpperCase());
 for(const v of ['', 'ABC', 'g'.repeat(48), '0'.repeat(47), '0'.repeat(49)]){
  assert.throws(()=>model.cleanInvitationCode(v),/INVITATION_INVALID/);
 }
});
test('Creación permite Legacy y prototipo DnD, nunca Moon',async()=>{
 const model=await import('../portal/campaign-model.js');
 assert.equal(model.availableRuleset('legacy'),'legacy');
 assert.equal(model.availableRuleset('dnd'),'dnd');
 assert.throws(()=>model.availableRuleset('moon-system'),/RULESET_NOT_AVAILABLE/);
});
test('Los nombres de campaña se validan antes de enviarse',async()=>{
 const model=await import('../portal/campaign-model.js');
 assert.equal(model.campaignName('  Una campaña  '),'Una campaña');
 assert.throws(()=>model.campaignName('   '),/CAMPAIGN_NAME_INVALID/);
 assert.throws(()=>model.campaignName('a'.repeat(81)),/CAMPAIGN_NAME_INVALID/);
});
test('FireStore se configura para rechazar todo por defecto',()=>{
 const rules=fs.readFileSync(path.join(base,'firestore.rules'),'utf8');
 assert.match(rules,/rules_version\s*=\s*'2'/);
 assert.match(rules,/match \/\{document=\*\*\} \{ allow read, write: if false; \}/);
 assert.match(rules,/allow delete: if false;/);
 assert.match(rules,/getAfter\(campaignPath\(cid\)\)/);
 assert.match(rules,/resource\.data\.status == 'active'/);
 assert.match(rules,/request\.resource\.data\.status == 'removed'/);
 assert.match(rules,/invitationValid\(request\.resource\.data\.inviteCode, cid\)/);
});
test('Editor intacto en la raíz con vía explícita de entrada',()=>{
 const entry=fs.readFileSync(path.join(base,'portal/entry.js'),'utf8');
 assert.match(entry,/editor/);
 const editor=fs.readFileSync(path.join(base,'index.html'),'utf8');
 assert.match(editor,/\.\/portal\/entry\.js/);
 const legacyEntry=fs.readFileSync(path.join(base,'juego/index.html'),'utf8');
 assert.match(legacyEntry,/searchParams\.set\('editor', '1'\)/);
});

test('Logo oficial de LUMEN está dentro del portal',()=>{
 const logo=fs.readFileSync(path.join(base,'portal/assets/lumen-logo.webp'));
 assert.ok(logo.length>1000);
 assert.equal(logo.toString('ascii',0,4),'RIFF');
 assert.equal(logo.toString('ascii',8,12),'WEBP');
});


test('El índice de membresías declarado en GitHub es de campo único y ámbito de grupo',()=>{
 const config=JSON.parse(fs.readFileSync(path.join(base,'firestore.indexes.json'),'utf8'));
 assert.deepEqual(config.indexes,[]);
 assert.deepEqual(config.fieldOverrides.find(f=>f.collectionGroup==='members'),{
  collectionGroup:'members',
  fieldPath:'userId',
  indexes:[{order:'ASCENDING',queryScope:'COLLECTION_GROUP'}]
 });
 assert.deepEqual(config.fieldOverrides.find(f=>f.collectionGroup==='chunks'),{
  collectionGroup:'chunks',fieldPath:'data',indexes:[]
 });
});

test('Nombres visibles: validación, Unicode, normalización y entradas rechazadas',async()=>{
 const {cleanDisplayName,visibleDisplayName}=await import('../portal/profile-model.js');
 assert.equal(cleanDisplayName('  Ana  María  '),'Ana María');
 assert.equal(cleanDisplayName('Sok'),'Sok');
 assert.equal(visibleDisplayName(null,'Jugador sin nombre'),'Jugador sin nombre');
 assert.equal(visibleDisplayName(' Otro ','Jugador sin nombre'),'Otro');
 for(const bad of ['','  ','AB','x'.repeat(33),'<script>','Ana\nMaría','Test\u202e']) {
  assert.throws(()=>cleanDisplayName(bad),/DISPLAY_NAME_INVALID/);
 }
});

test('Salas: IDs aleatorios y estados de inscripciones de la versión actual',async()=>{
 const {makeLobbyId,isWaitingLobby,isJoinedParticipant}=await import('../portal/lobby-model.js');
 const ids=new Set(Array.from({length:128},()=>makeLobbyId()));
 assert.equal(ids.size,128);
 for(const id of ids)assert.match(id,/^[A-F0-9]{32}$/);
 assert.throws(()=>makeLobbyId({}),/LOBBY_CRYPTO_REQUIRED/);
 const id=makeLobbyId();
 assert.equal(isWaitingLobby({roomId:id,status:'waiting'}),true);
 assert.equal(isWaitingLobby({roomId:id,status:'closed'}),false);
 assert.equal(isWaitingLobby({roomId:'ABC',status:'waiting'}),false);
 assert.equal(isJoinedParticipant({roomId:id,state:'joined'},id),true);
 assert.equal(isJoinedParticipant({roomId:id,state:'left'},id),false);
 assert.equal(isJoinedParticipant({roomId:makeLobbyId(),state:'joined'},id),false);
});

test('Reglas de sala limitan al DM y a miembros identificados por UID',()=>{
 const rules=fs.readFileSync(path.join(base,'firestore.rules'),'utf8');
 const area=rules.slice(rules.indexOf('match /lobby/{docId}'),rules.indexOf('match /members/{uid}'));
 assert.match(area,/allow create: if docId == 'current' && owner\(cid\)/);
 assert.match(area,/allow update: if docId == 'current' && owner\(cid\)/);
 assert.match(area,/allow list: if false/);
 assert.match(area,/allow create: if account\(\) && uid == request\.auth\.uid/);
 assert.match(area,/get\(lobbyPath\(cid\)\)\.data\.roomId/);
 assert.match(area,/resource\.data\.userId == uid/);
 assert.match(area,/allow delete: if false/g);
 assert.match(rules,/data\.keys\(\)\.hasOnly\(\['userId','roomId','state','updatedAt'\]\)/);
});

// ---- Interfaz del 26 dic 2026 (portal/DESIGN.md). Estas pruebas cuidan decisiones, no el acomodo.
const leer=f=>fs.readFileSync(path.join(base,'portal',f),'utf8');
test('No hay claves privadas y las pantallas no hablan con Firebase por su cuenta',()=>{
 assert.match(leer('config.js'),/projectId: 'rol-serv'/);
 assert.doesNotMatch(leer('config.js'),/serviceAccount|private_key|BEGIN PRIVATE KEY/);
 const app=leer('app.js'),cuentas=leer('cuentas.js');
 assert.doesNotMatch(app,/createUserWithEmail|signInAnonymously|writeBatch|collectionGroup|service_role|firebasejs/);
 assert.match(cuentas,/createUserWithEmailAndPassword/);assert.match(cuentas,/signInAnonymously/);assert.match(cuentas,/linkWithCredential/);
 assert.doesNotMatch(app,/document\.cookie\s*=/);
 // Con dirección de regreso, Firebase rechaza el correo mientras el dominio no esté dado de alta.
 assert.match(cuentas,/sendPasswordResetEmail\(auth, email\)/);
});
test('A Firebase solo se escribe el saludo: ni partidas, ni personajes, ni mapas, ni perfiles',()=>{
 const escribe=/\b(setDoc|updateDoc|addDoc|writeBatch|runTransaction|deleteDoc)\b/,nuevo=['app.js','datos.js','armar.js','cuentas.js','libro.js','mesa-viva.js','linea.js','hilo.js','mapa-publicado.js','characters.js','editor-workspace.js'];
 for(const f of nuevo)assert.doesNotMatch(leer(f),escribe,f);
 const saludo=leer('saludo.js');assert.match(saludo,escribe);assert.deepEqual([...new Set([...saludo.matchAll(/(?:doc|collection)\(db, '(\w+)'/g)].map(m=>m[1]))],['mesas']);assert.doesNotMatch(saludo,/people|hero|sheet|table/);
});
test('Las dos fuentes de datos ofrecen las mismas funciones a las pantallas',async()=>{
 const {openData}=await import('../portal/datos.js'),{localData}=await import('../portal/datos-prueba.js');
 const caja=new Map(),store={getItem:k=>caja.get(k)??null,setItem:(k,v)=>caja.set(k,v),removeItem:k=>caja.delete(k)};
 const real=openData({kind:'firebase',session:{me:null},greet:()=>({}),lines:()=>({}),store}),prueba=localData({store});
 for(const k of Object.keys(real).filter(k=>k!=='kind'))assert.equal(typeof prueba[k],typeof real[k],k);
 for(const k of ['watch','signUp','signIn','guest','rename','reset','signOut'])assert.equal(typeof prueba.session[k],'function',k);
});
test('Número de partida: ocho dígitos parejos, se lee con espacios o dentro del enlace que se comparte',async()=>{
 const n=await import('../portal/number-model.js'),vistos=new Set();
 for(let i=0;i<300;i++){const v=n.makeNumber();assert.match(v,n.NUMBER);vistos.add(v);}
 assert.ok(vistos.size>295);assert.throws(()=>n.makeNumber({}),/NUMBER_CRYPTO_REQUIRED/);
 assert.equal(n.showNumber('48271936'),'4827 1936');assert.equal(n.showNumber('48'),'48');
 for(const v of ['48271936',' 4827 1936 ','4827-1936','https://ejemplo.mx/portal/#entrar/48271936'])assert.equal(n.readNumber(v),'48271936');
 for(const v of ['','4827','482719360','hola 1234 5678','ab'.repeat(24)])assert.throws(()=>n.readNumber(v),/TICKET_INVALID/);
});
test('Los textos hablan como quien juega: sin palabras del sistema ni signos de adorno',async()=>{
 const {S}=await import('../portal/strings.js'),todo=[];
 (function ver(v){if(typeof v==='string')todo.push(v);else if(typeof v==='function')ver([].concat(v('x','y','z')));else for(const k in v)ver(v[k]);})(S);
 assert.ok(todo.length>100);
 for(const t of todo){assert.doesNotMatch(t,/firebase|firestore|índice|cartucho|membres|inscri|\bUID\b|reglamento|sesión 3D/i,t);assert.doesNotMatch(t,/[✧✦◆✥♛♟⚿▶→]|\p{Extended_Pictographic}/u,t);}
 assert.match(S.home.soon,/todavía no se puede jugar/i);
});
test('Identidad: emblema, arte propio, letra incluida y botones que se alcanzan con el pulgar',()=>{
 const css=leer('portal.css'),html=leer('index.html');
 for(const f of ['lumen-hero.webp','mode-dnd.webp','mode-blakpine.webp','mode-moon.webp','lugares/odhar.webp','lugares/villa.webp','lugares/puerto.webp']){assert.ok(css.includes(f),f);assert.equal(fs.readFileSync(path.join(base,'portal/assets',f)).toString('ascii',8,12),'WEBP');}
 for(const f of ['grenze-gotisch-600','alegreya-sans-500','alegreya-sans-800']){assert.ok(css.includes(f+'.woff2'));assert.ok(fs.statSync(path.join(base,'portal/assets/letras',f+'.woff2')).size<40000);}
 assert.match(html,/assets\/lumen-logo\.webp/);assert.doesNotMatch(css.replaceAll('http://www.w3.org/2000/svg',''),/https?:/);
 assert.match(css,/min-height:52px/);assert.match(css,/:focus-visible/);assert.match(css,/prefers-reduced-motion/);assert.doesNotMatch(css,/transition:\s*all/);
});
test('Perfiles de la versión anterior: nadie los lista y cada quien cambia solo el suyo',()=>{
 const rules=fs.readFileSync(path.join(base,'firestore.rules'),'utf8'),profile=rules.slice(rules.indexOf('match /profiles/{uid}'),rules.indexOf('match /{document=**}'));
 assert.match(profile,/allow list: if false;/);assert.match(profile,/request\.auth\.uid == uid/);
});
