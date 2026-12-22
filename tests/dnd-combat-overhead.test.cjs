'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ui=require('../juego/rules/dnd/fh-dnd-combat-overhead.js');
test('privacidad: solo identidad propia, posición visible y combate activo',()=>{
 const base={ownerId:'self',characterId:'self',active:true,position:{x:20,y:40}};
 assert.ok(ui.visible(base));
 for(const value of [{characterId:'enemy'},{characterId:'ally'},{characterId:null},{ownerId:''},{active:false},{position:null},{position:{x:NaN,y:1}}])assert.ok(!ui.visible({...base,...value}));
});
test('daño: rojo inmediato, blanco y verde con la misma duración total; curación: verde antes del rojo',()=>{
 const old={hp:32,maxHp:40},hurt={hp:22,maxHp:40};
 assert.deepEqual(ui.frame(old,hurt,0,0),{red:55,white:80,green:55});
 assert.equal(ui.frame(old,hurt,0,449).white,80);
 assert.equal(ui.frame(old,hurt,0,1200).white,55);
 const healed=ui.frame(hurt,old,0,450);assert.equal(healed.red,55);assert.equal(healed.green,80);
 assert.deepEqual(ui.frame(hurt,old,0,1200),{red:80,white:80,green:80});
 assert.deepEqual(ui.frame(old,hurt,0,1,true),{red:55,white:55,green:55});
 assert.equal(ui.frame(old,{hp:40,maxHp:80},0,1).red,50);
});
function dom(){
 class Node{constructor(tag){this.tag=tag;this.children=[];this.style={};this.attrs={};this.textContent='';}append(...nodes){this.children.push(...nodes);}setAttribute(k,v){this.attrs[k]=v;}removeAttribute(k){delete this.attrs[k];}remove(){this.removed=true;}}
 const body=new Node('body');return {body,createElement:t=>new Node(t)};
}
function all(n){return [n,...n.children.flatMap(all)];}
test('DOM: datos ajenos nunca se leen, HP temporal superpuesto, AC condicional y cierre',()=>{
 const document=dom();let clock=0;const text={title:'Combate',ac:'CA',summary:c=>c.name,temporaryValue:n=>n+' TEMP'};
 const hud=ui.create({document,ownerId:'self',text,now:()=>clock});
 const character={name:'Eira',hp:32,maxHp:40,temporaryHp:8,armorClass:16};
 const input={characterId:'self',character,position:{x:90,y:80},active:true,showAc:true};
 assert.ok(hud.update(input));const nodes=all(document.body),get=cls=>nodes.find(n=>n.className===cls);
 assert.equal(get('dnd-oh-value').textContent,'8 TEMP');assert.equal(get('dnd-oh-temp'),undefined);assert.equal(get('dnd-oh-blue').style.width,'20%');
 character.temporaryHp=3;clock=100;hud.update(input);assert.equal(character.hp,32);assert.equal(get('dnd-oh-value').textContent,'3 TEMP');
 character.temporaryHp=0;hud.update(input);assert.ok(get('dnd-oh-blue').hidden);
 character.hp=22;clock=200;hud.update(input);assert.equal(get('dnd-oh-white').style.width,'80%');
 clock=2700;hud.update(input);assert.equal(get('dnd-oh-white').style.width,'55%');
 hud.update({...input,showAc:false});assert.ok(get('dnd-oh-shield').hidden);
 const stolen=new Proxy({},{get(){throw Error('leyó estadísticas ajenas');}});
 for(const characterId of ['enemy','ally']){assert.equal(hud.update({...input,characterId,character:stolen}),false);assert.ok(get('dnd-combat-overhead').hidden);assert.ok(nodes.every(n=>!n.textContent.includes('Eira')));}
 hud.close();assert.ok(get('dnd-combat-overhead').removed);assert.equal(hud.update(input),false);
});
test('motor real carga recursos y solo proyecta la cabeza propia',()=>{
 const {html}=require('./helpers/forest-engine.cjs')();
 const {BUILD}=require('../juego/core/fh-multimode-save-hook.js'); const hooked=require('../juego/core/fh-multimode-save-hook.js').patch(html,'https://example.test/');
 assert.ok(hooked.includes('fh-dnd-combat-overhead.js?v='+BUILD));
 assert.ok(fs.readFileSync('tests/fixtures/dnd-combat-overhead-preview.html','utf8').includes('fh-dnd-combat-overhead.js?v=20261130-target-feedback'));
 assert.ok(hooked.includes('fh-dnd-combat-overhead.css?v='+BUILD));
 assert.ok(hooked.includes('hero.localToWorld(new THREE.Vector3(0,HERO_H+.25,0))'));
 const engine=fs.readFileSync('juego/rules/dnd/fh-dnd-engine.js','utf8');assert.ok(engine.includes('characterId:playerId,character:state.player'));assert.ok(engine.includes('overhead?.close()'));
 for(const m of hooked.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))assert.doesNotThrow(()=>new vm.Script(m[1]));
});
function animatedHud(){
 const document=dom(),pending=new Map();let clock=0,sequence=0;
 document.defaultView={requestAnimationFrame:fn=>{const id=++sequence;pending.set(id,fn);return id;},cancelAnimationFrame:id=>pending.delete(id)};
 const hud=ui.create({document,ownerId:'self',text:{title:'Combate',ac:'CA',summary:c=>c.name,temporaryValue:n=>n+' TEMP'},now:()=>clock});
 const character={name:'Eira',hp:32,maxHp:40,temporaryHp:0,armorClass:16},input={characterId:'self',character,position:{x:90,y:80},active:true};
 const get=cls=>all(document.body).find(n=>n.className===cls);
 return {hud,input,character,pending,get,setTime:t=>clock=t,pump(t){clock=t;const callbacks=[...pending.values()];pending.clear();callbacks.forEach(fn=>fn(t));}};
}
test('daño: la blanca termina y se oculta sin recibir más actualizaciones del motor',()=>{
 const h=animatedHud();h.hud.update(h.input);h.character.hp=22;h.hud.update(h.input);
 assert.equal(h.get('dnd-oh-white').style.width,'80%');assert.equal(h.get('dnd-oh-white').hidden,false);assert.equal(h.pending.size,1);
 h.pump(449);assert.equal(h.get('dnd-oh-white').style.width,'80%');
 h.pump(825);assert.equal(h.get('dnd-oh-white').style.width,'67.5%');
 h.pump(1200);assert.equal(h.get('dnd-oh-white').style.width,'55%');assert.equal(h.get('dnd-oh-red').style.width,'55%');assert.equal(h.get('dnd-oh-white').hidden,true);assert.equal(h.pending.size,0);h.hud.close();
});
test('golpes consecutivos no reinician indefinidamente la espera de la blanca',()=>{
 const h=animatedHud();h.hud.update(h.input);h.character.hp=28;h.hud.update(h.input);
 for(const [time,hp] of [[300,24],[600,20],[800,16]]){h.setTime(time);h.character.hp=hp;h.hud.update(h.input);assert.equal(h.pending.size,1);}
 assert.ok(parseFloat(h.get('dnd-oh-white').style.width)<80,'Ya debe estar bajando aunque siga recibiendo daño');
 h.pump(1200);assert.equal(h.get('dnd-oh-white').style.width,'40%');assert.equal(h.get('dnd-oh-white').hidden,true);assert.equal(h.pending.size,0);
 h.setTime(1800);h.character.hp=12;h.hud.update(h.input);assert.equal(h.get('dnd-oh-white').style.width,'40%');assert.equal(h.get('dnd-oh-white').hidden,false);
 h.pump(3000);assert.equal(h.get('dnd-oh-white').style.width,'30%');assert.equal(h.get('dnd-oh-white').hidden,true);h.hud.close();
});
test('curación autónoma conserva verde antes del rojo; ocultar/cerrar cancela la animación',()=>{
 const h=animatedHud();h.hud.update(h.input);h.character.hp=22;h.hud.update(h.input);h.pump(1200);
 h.setTime(1800);h.character.hp=32;h.hud.update(h.input);h.pump(2250);
 assert.equal(h.get('dnd-oh-green').style.width,'80%');assert.equal(h.get('dnd-oh-red').style.width,'55%');assert.equal(h.get('dnd-oh-green').hidden,false);
 h.pump(3000);assert.equal(h.get('dnd-oh-red').style.width,'80%');assert.equal(h.get('dnd-oh-green').hidden,true);assert.equal(h.pending.size,0);
 h.setTime(4000);h.character.hp=22;h.hud.update(h.input);assert.equal(h.pending.size,1);
 h.hud.hide();assert.equal(h.pending.size,0);h.pump(8000);assert.equal(h.get('dnd-combat-overhead').hidden,true);assert.equal(h.get('dnd-oh-white').style.width,'0%');
 h.hud.update(h.input);h.character.hp=12;h.hud.update(h.input);assert.equal(h.pending.size,1);h.hud.close();assert.equal(h.pending.size,0);h.pump(12000);assert.equal(h.get('dnd-combat-overhead').removed,true);
});
test('HP temporal sustituye la cifra y cubre con azul proporcional, incluso por encima del máximo',()=>{
 const h=animatedHud();h.character.temporaryHp=20;h.hud.update(h.input);
 assert.equal(h.get('dnd-oh-blue').style.width,'50%');assert.equal(h.get('dnd-oh-value').textContent,'20 TEMP');assert.equal(h.get('dnd-oh-value').attrs['data-pool'],'temporary');assert.equal(h.get('dnd-oh-red').style.width,'80%');
 h.character.temporaryHp=60;h.hud.update(h.input);h.pump(1200);assert.equal(h.get('dnd-oh-blue').style.width,'100%');assert.equal(h.get('dnd-oh-value').textContent,'60 TEMP');
 h.setTime(2000);h.character.temporaryHp=0;h.hud.update(h.input);assert.equal(h.get('dnd-oh-value').textContent,'32 / 40');assert.equal(h.get('dnd-oh-value').attrs['data-pool'],'hp');h.pump(3200);assert.equal(h.get('dnd-oh-blue').hidden,true);assert.equal(h.get('dnd-oh-temp-trail').hidden,true);h.hud.close();
});
test('pérdida temporal anima su rastro y el sobrante anima HP normal con el mismo ritmo',()=>{
 const h=animatedHud(),combat=require('../juego/rules/dnd/fh-dnd-combat.js');h.character.temporaryHp=8;h.hud.update(h.input);
 Object.assign(h.character,combat.absorbDamage(h.character,5));h.hud.update(h.input);
 assert.equal(h.get('dnd-oh-blue').style.width,'7.5%');assert.equal(h.get('dnd-oh-temp-trail').style.width,'20%');assert.equal(h.get('dnd-oh-value').textContent,'3 TEMP');assert.equal(h.character.hp,32);
 h.pump(1200);assert.equal(h.get('dnd-oh-temp-trail').hidden,true);h.setTime(1500);
 Object.assign(h.character,combat.absorbDamage(h.character,10));h.hud.update(h.input);
 assert.equal(h.character.hp,25);assert.equal(h.character.temporaryHp,0);assert.equal(h.get('dnd-oh-value').textContent,'25 / 40');assert.equal(h.get('dnd-oh-white').style.width,'80%');assert.equal(h.get('dnd-oh-red').style.width,'62.5%');
 h.pump(2700);assert.equal(h.get('dnd-oh-white').hidden,true);assert.equal(h.get('dnd-oh-temp-trail').hidden,true);assert.equal(h.pending.size,0);h.hud.close();
});
test('ganar o perder HP temporal no reinicia la curación ni cura o gasta HP real',()=>{
 const h=animatedHud();h.character.hp=22;h.hud.update(h.input);h.character.hp=32;h.hud.update(h.input);h.pump(450);
 h.setTime(500);h.character.temporaryHp=20;h.hud.update(h.input);assert.ok(parseFloat(h.get('dnd-oh-red').style.width)>55);h.pump(1200);assert.equal(h.get('dnd-oh-red').style.width,'80%');
 h.pump(1700);assert.equal(h.get('dnd-oh-blue').style.width,'50%');assert.equal(h.character.hp,32);assert.equal(h.pending.size,0);h.hud.close();
});
