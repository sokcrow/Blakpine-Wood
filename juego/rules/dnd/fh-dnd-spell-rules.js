/* Reglas estándar de conjuros (5e 2014 / SRD 5.1 + suplementos del catálogo).
 * Normaliza los metadatos del catálogo (alcance, tiempo de lanzamiento, duración)
 * y completa daño, salvación, ataque, área y estados para que el jugador pueda
 * lanzar el conjuro y el sistema resuelva automáticamente el resto.
 * Cada conjuro queda clasificado en un modo de resolución:
 *   attack     tirada de ataque mágico contra CA
 *   save       salvación contra la CD del lanzador (daño completo/mitad/nada)
 *   auto       daño sin tirada (Proyectil mágico, Nube de dagas)
 *   heal       curación
 *   condition  salvación o fallo → estado (Paralizado, Asustado…)
 *   pool       reserva de PG (Dormir, Rociada de color)
 *   power-word umbral de PG (Palabra de poder)
 *   temp-hp    PG temporales / máximos (Vida falsa, Armadura de Agathys, Ayuda)
 *   utility    efecto de apoyo: se registra, gasta recurso y lleva su duración
 *   dm         efecto que aún necesita al DM (elecciones abiertas)
 */
(function(root,factory){const n=typeof module==='object'&&module.exports;if(n)require('./fh-dnd-extra-spell-data.js');const api=factory(n?require('./fh-dnd-content-2014.js'):root.FHDndContent2014);if(n)module.exports=api;else root.FHDndSpellRules=api;})(globalThis,function(D){
 'use strict';
 const ABILITIES=['str','dex','con','int','wis','cha'];
 const CONDITIONS=['blinded','charmed','deafened','frightened','grappled','incapacitated','invisible','paralyzed','petrified','poisoned','prone','restrained','stunned','unconscious'];
 const DAMAGE=['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder'];
 /* Tabla de reglas. Claves:
  a ataque ('ranged'|'melee'); s salvación; h mitad con éxito; d [[tipo,dados]] al nivel base;
  u dados extra por nivel de espacio superior; c estados al fallar (o al impactar);
  r repite la salvación al final de cada turno del blanco; t tipos de criatura válidos;
  n [blancos base, blancos extra por nivel superior]; range ft|'self'|'touch'; area 'forma:tamaño';
  turn el efecto dura hasta el inicio del siguiente turno del lanzador; rider texto de efecto secundario;
  mode fuerza un modo; hurt dados si el blanco ya está herido; choose tipos elegibles;
  drain fracción del daño que cura al lanzador; noSave ignora la salvación del catálogo para el daño. */
 const R={
  // ── Trucos ──
  'fire-bolt':{rider:'burn-objects'},
  'chill-touch':{rider:'no-healing',turn:true},
  'ray-of-frost':{rider:'slowed-10'},
  'shocking-grasp':{rider:'no-reactions'},
  'acid-splash':{n:[2,0]},
  'vicious-mockery':{rider:'disadvantage-next-attack'},
  'xge-tanido-por-los-muertos':{s:'wis',d:[['necrotic','1d8']],hurt:'1d12',range:60},
  'frostbite':{s:'con',d:[['cold','1d6']],range:60,rider:'disadvantage-next-weapon-attack'},
  'thunderclap':{s:'con',d:[['thunder','1d6']],range:'self',area:'sphere:5'},
  'mind-sliver':{s:'int',d:[['psychic','1d6']],range:60,rider:'minus-d4-next-save'},
  'xge-palabra-de-resplandor':{s:'con',d:[['radiant','1d6']],range:'self',area:'sphere:5'},
  'sword-burst':{s:'dex',d:[['force','1d6']],range:'self',area:'sphere:5'},
  'lightning-lure':{s:'str',d:[['lightning','1d8']],range:15,rider:'pulled-10'},
  'create-bonfire':{s:'dex',d:[['fire','1d8']],range:60,area:'cube:5'},
  'infestation':{s:'con',d:[['poison','1d6']],range:30,rider:'moved-5'},
  'primal-savagery':{a:'melee',d:[['acid','1d10']],range:'touch'},
  'produce-flame':{},
  'xge-descarga-caotica':{a:'ranged',range:120,mode:'dm'},
  // ── Nivel 1 ──
  'chromatic-orb':{a:'ranged',d:[['fire','3d8']],u:'1d8',range:90,choose:['acid','cold','fire','lightning','poison','thunder']},
  'guiding-bolt':{rider:'advantage-next-attack',turn:true},
  'witch-bolt':{},
  'ray-of-sickness':{c:['poisoned'],turn:true,cs:'con'},
  'catapult':{s:'dex',d:[['bludgeoning','3d8']],u:'1d8',range:60},
  'tashas-caustic-brew':{s:'dex',d:[['acid','2d4']],u:'2d4',range:'self',area:'line:30'},
  'xge-temblor-de-tierra':{s:'dex',d:[['bludgeoning','1d6']],u:'1d6',c:['prone'],range:'self',area:'sphere:10'},
  'cause-fear':{s:'wis',c:['frightened'],r:true,n:[1,1],range:60},
  'command':{s:'wis',c:['prone'],n:[1,1],range:60,turn:true},
  'charm-person':{s:'wis',c:['charmed'],t:['humanoid'],n:[1,1],range:30},
  'hideous-laughter':{s:'wis',c:['prone','incapacitated'],r:true,range:30},
  'entangle':{s:'str',c:['restrained'],range:90,area:'cube:20'},
  'faerie-fire':{s:'dex',range:60,area:'cube:20',rider:'outlined'},
  'dissonant-whispers':{},
  'sleep':{mode:'pool',pool:'5d8',u:'2d8',c:['unconscious'],immuneTypes:['undead'],range:90,area:'sphere:20',endOnDamage:true},
  'color-spray':{mode:'pool',pool:'6d10',u:'2d10',c:['blinded'],range:'self',area:'cone:15',turn:true},
  'false-life':{mode:'temp-hp',temp:'1d4+4',u:'5'},
  'armor-of-agathys':{mode:'temp-hp',temp:'5',u:'5'},
  'ensnaring-strike':{mode:'utility'},'hail-of-thorns':{mode:'utility'},'searing-smite':{mode:'utility'},
  'thunderous-smite':{mode:'utility'},'wrathful-smite':{mode:'utility'},'divine-favor':{mode:'utility'},
  'hex':{mode:'utility'},'hunters-mark':{mode:'utility'},
  // ── Nivel 2 ──
  'hold-person':{s:'wis',c:['paralyzed'],r:true,t:['humanoid'],n:[1,1],range:60},
  'blindness-deafness':{s:'con',c:['blinded'],r:true,n:[1,1],range:30},
  'crown-of-madness':{mode:'dm'}, // lo resuelve fh-dnd-control.js
  'web':{s:'dex',c:['restrained'],range:60,area:'cube:20'},
  'xge-clavo-mental':{s:'wis',h:true,d:[['psychic','3d8']],u:'1d8',range:60},
  'xge-nube-de-bolas-de-nieve-de-sn-lloc':{s:'dex',h:true,d:[['cold','3d6']],u:'1d6',range:90,area:'sphere:5'},
  'xge-horno-de-aganazzar':{s:'dex',h:true,d:[['fire','3d8']],u:'1d8',range:'self',area:'line:30'},
  'cloud-of-daggers':{d:[['slashing','4d4']],u:'2d4',range:60,area:'cube:5'},
  'heat-metal':{noSave:true,rider:'heat-metal'},
  'flaming-sphere':{s:'dex',h:true,range:60,area:'sphere:5'},
  'spiritual-weapon':{},
  'aid':{mode:'temp-hp',maxHp:'5',u:'5',n:[3,0]},
  'ray-of-enfeeblement':{mode:'utility'},'enlarge-reduce':{mode:'dm'},'suggestion':{mode:'dm'},
  'branding-smite':{mode:'utility'},'flame-blade':{mode:'utility'},
  // ── Nivel 3 ──
  'fear':{s:'wis',c:['frightened'],r:true,range:'self',area:'cone:30'},
  'hypnotic-pattern':{s:'wis',c:['charmed','incapacitated'],range:120,area:'cube:30'},
  'call-lightning':{s:'dex',h:true},
  'spirit-guardians':{s:'wis',h:true,d:[['radiant','3d8']],u:'1d8',range:'self',area:'sphere:15'},
  'xge-tierra-en-erupcion':{s:'dex',h:true,d:[['bludgeoning','3d12']],u:'1d12',range:120,area:'cube:20'},
  'vampiric-touch':{drain:.5},
  'slow':{mode:'dm'},'bestow-curse':{mode:'dm'},'stinking-cloud':{mode:'dm'},'dimension-door':{mode:'utility'},
  // ── Nivel 4 ──
  'phantasmal-killer':{c:['frightened'],r:true},
  'black-tentacles':{c:['restrained']},
  'xge-esfera-vitriolica':{s:'dex',h:true,d:[['acid','10d4']],u:'2d4',range:150,area:'sphere:20'},
  'dominate-beast':{mode:'dm'}, // lo resuelve fh-dnd-control.js
  'fire-shield':{mode:'utility'},'banishment':{mode:'dm'},'confusion':{mode:'dm'},'polymorph':{mode:'dm'},
  // ── Nivel 5 ──
  'hold-monster':{s:'wis',c:['paralyzed'],r:true,n:[1,1],immuneTypes:['undead'],range:90},
  'dominate-person':{mode:'dm'},
  'xge-estatica-sinaptica':{s:'int',h:true,d:[['psychic','8d6']],range:120,area:'sphere:20'},
  'xge-inmolacion':{s:'dex',h:true,d:[['fire','8d6']],range:90},
  'xge-inundacion-de-energia-negativa':{s:'con',h:true,d:[['necrotic','5d12']],range:60},
  'xge-agotamiento':{s:'dex',h:true,d:[['necrotic','4d8']],u:'1d8',range:60},
  'xge-amanecer':{s:'con',h:true,d:[['radiant','4d10']],range:60,area:'cylinder:30'},
  'xge-golpe-de-viento-acerado':{a:'melee',d:[['force','6d10']],n:[5,0],range:30},
  'destructive-wave':{s:'con',h:true,d:[['thunder','5d6'],['radiant','5d6']],c:['prone'],range:'self',area:'sphere:30'},
  'tashas-mind-whip':{s:'int',h:true,d:[['psychic','3d6']],n:[1,1],range:90},
  'guardian-of-faith':{mode:'utility'},'dream':{mode:'utility'},'control-water':{mode:'utility'},
  // ── Nivel 6+ ──
  'xge-prision-mental':{s:'int',h:false,d:[['psychic','5d10']],range:60},
  'eyebite':{mode:'dm'},'flesh-to-stone':{mode:'dm'},'mass-suggestion':{mode:'dm'},
  'xge-maremoto':{s:'dex',h:true,d:[['bludgeoning','4d8']],c:['prone'],range:120,area:'cube:30'},
  'xge-marchitamiento-horrible-de-abi-dalzim':{s:'con',h:true,d:[['necrotic','12d8']],range:150,area:'cube:30'},
  'power-word-stun':{mode:'power-word',threshold:150,c:['stunned'],repeatSave:'con',range:60},
  'power-word-kill':{mode:'power-word',threshold:100,kill:true,range:60},
  'xge-palabra-de-poder-dolor':{mode:'dm'},
  'xge-grito-psiquico':{s:'int',h:true,d:[['psychic','14d6']],c:['stunned'],r:true,n:[10,0],range:90},
  'prismatic-spray':{mode:'utility'},'feeblemind':{mode:'dm'},'weird':{c:['frightened'],r:true},
  'ice-knife':{mode:'dm'},'xge-cuchillo-de-hielo':{mode:'dm'},'disintegrate':{},
  'irresistible-dance':{mode:'dm'},'reverse-gravity':{mode:'dm'},'plane-shift':{mode:'dm'},'imprisonment':{mode:'dm'},
  'magic-jar':{mode:'utility'},'contagion':{mode:'dm'},'geas':{mode:'utility'},'modify-memory':{mode:'dm'},
  'animal-friendship':{s:'wis',c:['charmed'],t:['beast'],n:[1,1],range:30},
  'dominate-monster':{mode:'dm'},
  'calm-emotions':{mode:'dm'},'compulsion':{mode:'dm'},'enthrall':{mode:'dm'},'divine-word':{mode:'dm'},
  'resilient-sphere':{mode:'utility'},'bane':{mode:'utility'},'grease':{s:'dex',c:['prone'],range:60,area:'cube:10'},
  'gust-of-wind':{mode:'dm'},'light':{mode:'utility'},'hallow':{mode:'utility'},'magic-circle':{mode:'utility'},'scrying':{mode:'utility'},
  'contact-other-plane':{mode:'utility'},'dispel-evil-and-good':{mode:'utility'},'planar-binding':{mode:'utility'},
  'sunbeam':{c:['blinded']},'sunburst':{c:['blinded']},'banishing-smite':{mode:'utility'},'blinding-smite':{mode:'utility'},'staggering-smite':{mode:'utility'}
 };
 /* Reglas secundarias que el motor ya aplica o registra con texto. */
 const RIDERS={
  'no-healing':'No puede recuperar PG hasta el inicio de tu siguiente turno.',
  'slowed-10':'Su velocidad baja 10 ft hasta el inicio de tu siguiente turno.',
  'no-reactions':'No puede usar reacciones hasta el inicio de su siguiente turno.',
  'disadvantage-next-attack':'Desventaja en su siguiente tirada de ataque antes del final de su turno.',
  'disadvantage-next-weapon-attack':'Desventaja en su siguiente ataque con arma antes del final de su turno.',
  'minus-d4-next-save':'Resta 1d4 a su siguiente salvación antes del final de tu siguiente turno.',
  'advantage-next-attack':'La siguiente tirada de ataque contra el blanco tiene ventaja.',
  'pulled-10':'Si falla, es atraído hasta 10 ft hacia ti.',
  'moved-5':'Si falla, se desplaza 5 ft en una dirección aleatoria.',
  'outlined':'Los ataques contra el blanco tienen ventaja y no puede beneficiarse de ser invisible.',
  'heat-metal':'Daño de fuego al lanzar; con CON fallida suelta el objeto o tiene desventaja.',
  'burn-objects':'Prende objetos inflamables no llevados.'
 };
 const clean=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():v;
 /* Normaliza el alcance: corrige OCR del catálogo («ISO feet», «S feet»), español y paréntesis. */
 function normalizeRange(raw){
  let r=clean(raw)||'';
  const ocr={'ISO feet':'150 feet','1SO feet':'150 feet','S feet':'5 feet','Vista':'Sight','1 milla':'1 mile','':'Self'};
  if(Object.hasOwn(ocr,r))return {range:ocr[r],area:null};
  const self=/^Self \((?:l[ií]nea recta de|radio(?: de)?) (\d+) feet\)$/i.exec(r);
  if(self)return {range:'Self',area:{type:/l[ií]nea/i.test(r)?'line':'sphere',size:+self[1]}};
  return {range:r,area:null};
 }
 const rangeText=v=>v==='self'?'Self':v==='touch'?'Touch':v+' feet';
 const areaOf=v=>{const [type,size]=v.split(':');return {type,size:+size};};
 function scaled(base,up,from){
  const out={};
  const b=/^(?:(\d+)d(\d+))?([+-]?\d+)?$/.exec(String(base).replace(/\s/g,'')),u=up?/^(?:(\d+)d(\d+))?([+-]?\d+)?$/.exec(String(up).replace(/\s/g,'')):null;
  if(!b)throw Error('DND_SPELL_RULE_DICE');
  for(let lvl=from;lvl<=9;lvl++){
   const extra=u?lvl-from:0,count=(+(b[1]||0))+extra*(+(u?.[1]||0)),flat=(+(b[3]||0))+extra*(+(u?.[3]||0));
   if(u?.[2]&&b[2]&&u[2]!==b[2])throw Error('DND_SPELL_RULE_DICE');
   const sides=b[2]||u?.[2];
   out[lvl]=(count?count+'d'+sides:'')+(flat?(count&&flat>0?'+':'')+flat:count?'':'0');
  }
  return out;
 }
 const cantripScale=base=>{const m=/^(\d+)d(\d+)$/.exec(base);return {1:base,5:(2*m[1])+'d'+m[2],11:(3*m[1])+'d'+m[2],17:(4*m[1])+'d'+m[2]};};
 function normalizeSpell(s){
  for(const k of ['casting_time','duration','range'])if(typeof s[k]==='string')s[k]=clean(s[k]);
  s.duration=s.duration?.replace(/^Up to l minute$/,'Up to 1 minute').replace(/^Hasta que sea disipado$/,'Until dispelled');
  const {range,area}=normalizeRange(s.range);s.range=range;if(area&&!s.area_of_effect)s.area_of_effect=area;
  const rule=R[s.id];if(!rule)return;
  if(rule.range!==undefined)s.range=rangeText(rule.range);
  if(rule.area&&!s.area_of_effect)s.area_of_effect=areaOf(rule.area);
  if(rule.a&&!s.attack_type)s.attack_type=rule.a;
  if(rule.s&&!s.dc)s.dc={dc_type:{index:rule.s,name:rule.s.toUpperCase()},dc_success:rule.h?'half':'none'};
  if(rule.s&&s.dc&&rule.h!==undefined)s.dc.dc_success=rule.h?'half':'none';
  if(rule.d&&!s.damage?.length)s.damage=rule.d.map(([type,dice],i)=>({type,...(s.level===0?{damage_at_character_level:cantripScale(dice)}:{damage_at_slot_level:scaled(dice,i===0?rule.u:null,s.level)})}));
  if(rule.mode==='pool')delete s.damage;
  // El cubo de 10 pies es para objetos: contra criaturas alcanza a una sola.
  if(s.id==='disintegrate')delete s.area_of_effect;
 }
 for(const s of Object.values(D.spells))normalizeSpell(s);
 const DM_REASONS={choice:'Requiere una elección abierta del DM.'};
 const persistent=new Set(['moonbeam','spirit-guardians','call-lightning','flaming-sphere','cloud-of-daggers','wall-of-fire','wall-of-ice','wall-of-thorns','blade-barrier','insect-plague','incendiary-cloud','cloudkill','storm-of-vengeance','black-tentacles','web','entangle','grease','xge-amanecer','xge-tierra-en-erupcion']);
 // Los muros los levanta y resuelve FHDndWalls: aquí solo se paga el conjuro.
 const WALLS=new Set(['wall-of-fire','wall-of-ice','wall-of-thorns','blade-barrier','wind-wall','wall-of-stone','wall-of-force','prismatic-wall','forcecage']);
 // Lo mismo con las zonas que se quedan en el mapa.
 const ZONES=new Set(['moonbeam','spirit-guardians','flaming-sphere','cloud-of-daggers','insect-plague','incendiary-cloud','cloudkill','black-tentacles','web','entangle','grease','sleet-storm','stinking-cloud','spike-growth','fog-cloud','darkness','silence','create-bonfire','xge-amanecer','xge-tierra-en-erupcion','call-lightning','guardian-of-faith','gust-of-wind','reverse-gravity','storm-of-vengeance','earthquake','antilife-shell','globe-of-invulnerability','antimagic-field']);
 function mode(id){
  const s=D.spells[id],rule=R[id]||{};if(!s)return null;
  if(ZONES.has(id))return 'utility';
  if(rule.mode)return rule.mode;
  if(WALLS.has(id))return 'utility';
  if(s.heal_at_slot_level)return 'heal';
  if(s.damage?.length&&s.damage.every(d=>DAMAGE.includes(d.type))){
   if(s.attack_type)return 'attack';
   if(s.dc&&s.dc.dc_success!=='other'||rule.noSave)return 'save';
   if(s.dc)return 'dm';
   return s.range==='Self'&&!s.area_of_effect?'utility':'auto';
  }
  if(s.damage?.length)return 'dm';
  if(s.dc&&(rule.c||rule.rider))return 'condition';
  if(s.dc)return 'dm';
  return 'utility';
 }
 const standard=id=>['attack','save','auto','heal','condition','pool','power-word','temp-hp'].includes(mode(id));
 function rangeFeet(id){
  const r=D.spells[id]?.range;if(r==='Touch')return 5;if(r==='Self')return 0;
  const m=/^(\d+) (feet|foot|mile|miles)$/i.exec(r||'');return m?(+m[1])*(/mile/i.test(m[2])?5280:1):null;
 }
 function maxTargets(id,level){
  const s=D.spells[id],rule=R[id]||{};if(!s)return 0;
  if(s.area_of_effect)return 50;
  if(rule.n)return rule.n[0]+rule.n[1]*Math.max(0,level-s.level);
  if(id==='mass-healing-word'||id==='mass-cure-wounds'||id==='prayer-of-healing'||id==='mass-heal')return 6;
  return 1;
 }
 const effect=id=>{const r=R[id];return r?Object.freeze({...r}):null;};
 function cantripDice(table,level){const keys=Object.keys(table||{}).map(Number).filter(n=>n<=level);return keys.length?table[Math.max(...keys)]:null;}
 function slotDice(table,level){return cantripDice(table,level);}
 /* Resumen legible para la interfaz: Daño · Alcance · Salvación · Estado. */
 function summary(id,{casterLevel=1,slotLevel=null,dc=null,attackBonus=null}={}){
  const s=D.spells[id];if(!s)return null;const rule=R[id]||{},level=slotLevel??s.level,m=mode(id);
  const damage=(s.damage||[]).map(d=>{const dice=d.damage_at_character_level?cantripDice(d.damage_at_character_level,casterLevel):slotDice(d.damage_at_slot_level,level);return dice?{type:d.type,dice}:null;}).filter(Boolean);
  const heal=m!=='temp-hp'&&s.heal_at_slot_level?slotDice(s.heal_at_slot_level,level):null;
  const tempHp=m==='temp-hp'&&rule.temp?scaled(rule.temp,rule.u,s.level)[level]:null,maxHpBonus=m==='temp-hp'&&rule.maxHp?scaled(rule.maxHp,rule.u,s.level)[level]:null;
  const range=s.range,area=s.area_of_effect?{shape:s.area_of_effect.type,sizeFt:s.area_of_effect.size}:null;
  const save=s.dc&&!rule.noSave?{ability:s.dc.dc_type.index,onSuccess:s.dc.dc_success==='half'?'half':'none',dc}:null;
  const pool=m==='pool'?scaled(rule.pool,rule.u,s.level)[level]:null;
  return Object.freeze({id,mode:m,automatic:standard(id),level,range,rangeFt:rangeFeet(id),area,attack:s.attack_type||null,attackBonus:s.attack_type?attackBonus:null,
   save,damage,heal,pool,tempHp,maxHpBonus,conditions:rule.c?[...rule.c]:[],repeatSave:!!rule.r,concentration:!!s.concentration,duration:s.duration,castingTime:s.casting_time,
   maxTargets:maxTargets(id,level),rider:rule.rider?RIDERS[rule.rider]:null,creatureTypes:rule.t||null,persistent:persistent.has(id),hurt:rule.hurt||null,choose:rule.choose||null});
 }
 function durationMinutes(id){
  const d=D.spells[id]?.duration||'',m=/^(?:Up to )?(\d+) (round|minute|hour|day)s?$/i.exec(d);
  return m?Number(m[1])*({round:.1,minute:1,hour:60,day:1440}[m[2].toLowerCase()]):null;
 }
 function audit(){
  const count={};for(const id of Object.keys(D.spells)){const m=mode(id);count[m]=(count[m]||0)+1;}
  return count;
 }
 return Object.freeze({rules:R,riders:RIDERS,mode,standard,summary,rangeFeet,maxTargets,effect,durationMinutes,scaled,audit,normalizeRange,
  CONDITIONS:Object.freeze([...CONDITIONS]),DAMAGE:Object.freeze([...DAMAGE]),ABILITIES:Object.freeze([...ABILITIES]),DM_REASONS});
});
