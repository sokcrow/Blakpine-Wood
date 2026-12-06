/* SRD 5.2.1: catálogo y cálculos puros, compartidos por creador, ficha y enemigos. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndRules=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
 const integer=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 const fail=code=>{throw Error(code);};
 const own=(map,id)=>Object.hasOwn(map,id)?map[id]:null;
 const abilities=['str','dex','con','int','wis','cha'];
 function d20Success({roll,modifier,dc,attack=false,strictArmorClass=false}){
  if(!integer(roll,1,20)||!integer(modifier,-100,100)||!integer(dc,1,100))fail('DND_D20_INVALID');
  return attack?(roll===20||roll!==1&&(strictArmorClass?roll+modifier>dc:roll+modifier>=dc)):roll+modifier>=dc;
 }
 function d20Chance({modifier,dc,attack=false,strictArmorClass=false,advantage=false,disadvantage=false}){
  let wins=0,total=0;
  for(let first=1;first<=20;first++)for(let second=1;second<=(advantage!==disadvantage?20:1);second++){
   const roll=advantage===disadvantage?first:advantage?Math.max(first,second):Math.min(first,second);
   if(d20Success({roll,modifier,dc,attack,strictArmorClass}))wins++;total++;
  }return wins*100/total;
 }
 function modifier(n){if(!integer(n,1,30))fail('DND_ABILITY_INVALID');return Math.floor((n-10)/2);}
 function proficiency(level){if(!integer(level,1,20))fail('DND_LEVEL_INVALID');return 2+Math.floor((level-1)/4);}
 function proficiencyFor({level,challengeRating,mode='trained'}={}){
  const base=challengeRating===undefined?proficiency(level):
   (integer(challengeRating,0,30)||[.125,.25,.5].includes(challengeRating))?
    2+Math.floor((Math.max(1,challengeRating)-1)/4):fail('DND_CR_INVALID');
  const factors={none:0,trained:1,expertise:2,half:.5};
  if(!Object.hasOwn(factors,mode))fail('DND_PROFICIENCY_MODE_INVALID');return Math.floor(base*factors[mode]);
 }
 const skillIds=['acrobatics','animalHandling','arcana','athletics','deception','history','insight','intimidation','investigation','medicine','nature','perception','performance','persuasion','religion','sleightOfHand','stealth','survival'];
 const cls=(hitDie,saves,skills,count,armor,primary)=>({hitDie,saves:saves.split(' '),skills:skills==='all'?skillIds:skills.split(' '),skillCount:count,armor:armor?armor.split(' '):[],primary:primary.split(' ')});
 const classes=freeze({
  artificer:cls(8,'con int','arcana history investigation medicine nature perception sleightOfHand',2,'light medium shield','int'),
  barbarian:cls(12,'str con','animalHandling athletics intimidation nature perception survival',2,'light medium shield','str'),
  bard:cls(8,'dex cha','all',3,'light','cha'),
  cleric:cls(8,'wis cha','history insight medicine persuasion religion',2,'light medium shield','wis'),
  druid:cls(8,'int wis','animalHandling arcana insight medicine nature perception religion survival',2,'light medium shield','wis'),
  fighter:cls(10,'str con','acrobatics animalHandling athletics history insight intimidation persuasion perception survival',2,'light medium heavy shield','str dex'),
  monk:cls(8,'str dex','acrobatics athletics history insight religion stealth',2,'','dex wis'),
  paladin:cls(10,'wis cha','athletics insight intimidation medicine persuasion religion',2,'light medium heavy shield','str cha'),
  ranger:cls(10,'str dex','animalHandling athletics insight investigation nature perception stealth survival',3,'light medium shield','dex wis'),
  rogue:cls(8,'dex int','acrobatics athletics deception insight intimidation investigation perception persuasion sleightOfHand stealth',4,'light','dex'),
  sorcerer:cls(6,'con cha','arcana deception insight intimidation persuasion religion',2,'','cha'),
  warlock:cls(8,'wis cha','arcana deception history intimidation investigation nature religion',2,'light','cha'),
  wizard:cls(6,'int wis','arcana history insight investigation medicine nature religion',2,'','int')
 });
 const species=freeze({dragonborn:{speed:30},dwarf:{speed:30,hpPerLevel:1},elf:{speed:30},gnome:{speed:30},goliath:{speed:35},halfling:{speed:30},human:{speed:30},orc:{speed:30},tiefling:{speed:30}});
 const backgrounds=freeze({
  acolyte:{abilities:['int','wis','cha'],skills:['insight','religion'],feat:'magic-initiate-cleric',tool:'calligrapher'},
  criminal:{abilities:['dex','con','int'],skills:['sleightOfHand','stealth'],feat:'alert',tool:'thieves'},
  sage:{abilities:['con','int','wis'],skills:['arcana','history'],feat:'magic-initiate-wizard',tool:'calligrapher'},
  soldier:{abilities:['str','dex','con'],skills:['athletics','intimidation'],feat:'savage-attacker',tool:'gaming-set'}
 });
 const armor=freeze({
  none:{type:'none',base:10,dexCap:null},padded:{type:'light',stealthDisadvantage:true,base:11,dexCap:null},leather:{type:'light',base:11,dexCap:null},'studded-leather':{type:'light',base:12,dexCap:null},
  hide:{type:'medium',base:12,dexCap:2},'chain-shirt':{type:'medium',base:13,dexCap:2},'scale-mail':{type:'medium',stealthDisadvantage:true,base:14,dexCap:2},breastplate:{type:'medium',base:14,dexCap:2},'half-plate':{type:'medium',stealthDisadvantage:true,base:15,dexCap:2},
  ring:{type:'heavy',stealthDisadvantage:true,base:14,dexCap:0},chain:{type:'heavy',stealthDisadvantage:true,base:16,dexCap:0,strength:13},splint:{type:'heavy',stealthDisadvantage:true,base:17,dexCap:0,strength:15},plate:{type:'heavy',stealthDisadvantage:true,base:18,dexCap:0,strength:15}
 });
 function armorClass({mode='armor',armorId='none',dexterity=10,constitution=10,wisdom=10,shield=false,base=10,bonus=0}={}){
  const dex=modifier(dexterity);if(typeof shield!=='boolean'||!integer(bonus,-30,30))fail('DND_AC_INVALID');
  if(['barbarian','monk','mage-armor'].includes(mode)&&armorId!=='none')fail('DND_AC_FORMULA_CONFLICT');
  let ac,parts;
  if(mode==='armor'){
   const item=own(armor,armorId);if(!item)fail('DND_ARMOR_UNKNOWN');
   const contribution=item.dexCap===null?dex:item.type==='heavy'?0:Math.min(dex,item.dexCap);
   ac=item.base+contribution;parts=[item.base,contribution];
  }else if(mode==='barbarian'){ac=10+dex+modifier(constitution);parts=[10,dex,modifier(constitution)];}
  else if(mode==='monk'){if(shield)fail('DND_MONK_SHIELD');ac=10+dex+modifier(wisdom);parts=[10,dex,modifier(wisdom)];}
  else if(mode==='mage-armor'){ac=13+dex;parts=[13,dex];}
  else if(mode==='natural'){if(!integer(base,1,100))fail('DND_AC_INVALID');ac=base;parts=[base];}
  else fail('DND_AC_MODE_INVALID');
  return {value:ac+(shield?2:0)+bonus,mode,armorId,parts:[...parts,shield?2:0,bonus]};
 }
 function hpAttemptValue(entry,sides){
  if(!integer(sides,2,100)||!entry||!Array.isArray(entry.rolls)||!integer(entry.rolls.length,1,3)||!entry.rolls.every(n=>integer(n,1,sides))||!integer(entry.selected,0,entry.rolls.length-1)||entry.rolls.length===3&&entry.selected!==2)fail('DND_HP_ROLLS_INVALID');
  return entry.rolls[entry.selected];
 }
 function rollHpAttempt(sides,entry={rolls:[],selected:null},random=Math.random){
  if(!integer(sides,2,100)||typeof random!=='function')fail('DND_HP_ROLLS_INVALID');
  if(entry.rolls.length)hpAttemptValue(entry,sides);
  if(entry.rolls.length>=3)fail('DND_HP_ROLLS_INVALID');
  const n=random();if(typeof n!=='number'||!Number.isFinite(n)||n<0||n>=1)fail('DND_RANDOM_INVALID');
  const rolls=[...entry.rolls,1+Math.floor(n*sides)];
  return {rolls,selected:rolls.length===3?2:entry.selected??0};
 }
 function chooseHpAttempt(sides,entry,index){
  hpAttemptValue(entry,sides);
  const next={rolls:[...entry.rolls],selected:index};hpAttemptValue(next,sides);return next;
 }
 function playerHitDice({classId,level,constitution,method='fixed',rolls=[],attempts=null,extraPerLevel=0}={}){
  const klass=own(classes,classId);if(!klass)fail('DND_CLASS_UNKNOWN');if(!integer(level,1,20)||!integer(extraPerLevel,0,20))fail('DND_HIT_DICE_INVALID');
  const con=modifier(constitution),sides=klass.hitDie;
  if(!['fixed','rolled'].includes(method)||method==='rolled'&&(!Array.isArray(rolls)||rolls.length!==level-1||!rolls.every(n=>integer(n,1,sides))))fail('DND_HP_ROLLS_INVALID');
  if(attempts!=null){
   if(method!=='rolled'||typeof attempts!=='object'||Array.isArray(attempts))fail('DND_HP_ROLLS_INVALID');
   for(const [key,entry] of Object.entries(attempts)){const i=Number(key);if(String(i)!==key||!integer(i,0,level-2)||hpAttemptValue(entry,sides)!==rolls[i])fail('DND_HP_ROLLS_INVALID');}
  }
  const gains=Array.from({length:level},(_,i)=>Math.max(1,(i===0?sides:method==='fixed'?sides/2+1:rolls[i-1])+con)+extraPerLevel);
  return {sides,total:level,available:level,hp:gains.reduce((a,b)=>a+b,0),gains};
 }
 const monsterDice=freeze({tiny:4,small:6,medium:8,large:10,huge:12,gargantuan:20});
 function monsterHitDice({size,count,constitution,method='average',rolls=[]}={}){
  const sides=own(monsterDice,size);if(!sides||!integer(count,1,1000))fail('DND_MONSTER_HIT_DICE_INVALID');const con=modifier(constitution);
  if(!['average','rolled'].includes(method)||method==='rolled'&&(!Array.isArray(rolls)||rolls.length!==count||!rolls.every(n=>integer(n,1,sides))))fail('DND_HP_ROLLS_INVALID');
  const diceTotal=method==='average'?Math.floor(count*(sides+1)/2):rolls.reduce((a,b)=>a+b,0);
  return {size,count,sides,constitutionBonus:count*con,hp:Math.max(1,diceTotal+count*con),method};
 }
 const pointCosts=freeze({8:0,9:1,10:2,11:3,12:4,13:5,14:7,15:9});
 function abilityBudget(scores,method='standard-array'){
  if(!scores||!abilities.every(k=>integer(scores[k],8,15)))fail('DND_BASE_ABILITIES_INVALID');
  const values=abilities.map(k=>scores[k]);
  if(method==='standard-array'){if(values.sort((a,b)=>a-b).join(',')!=='8,10,12,13,14,15')fail('DND_STANDARD_ARRAY_INVALID');return {spent:27,remaining:0};}
  if(method!=='point-buy')fail('DND_ABILITY_METHOD_INVALID');
  const spent=values.reduce((sum,n)=>sum+pointCosts[n],0);if(spent>27)fail('DND_POINT_BUY_OVER_BUDGET');return {spent,remaining:27-spent};
 }
 const terms=freeze({
  'hit-dice':{aliases:['HD','DG','Hit Die','Hit Dice','dado de golpe','dados de golpe'],variants:['player-class','monster-size']},
  proficiency:{aliases:['PB','BC','Proficiency','Proficiency Bonus','competencia','bonificación por competencia','bonificador de competencia','pericia','expertise','media competencia'],variants:['none','trained','expertise','half']},
  'armor-class':{aliases:['AC','CA','Armor Class','clase de armadura'],variants:['armor','barbarian','monk','mage-armor','natural']},
  'ability-score':{aliases:['ability score','puntuación'],variants:['standard-array','point-buy']},
  modifier:{aliases:['modifier','modificador'],variants:[]},hp:{aliases:['HP','PG','hit points','puntos de golpe'],variants:['fixed','rolled']}
 });
 const normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 function term(alias){const key=normalize(alias);return Object.entries(terms).map(([id,value])=>({id,...value})).find(t=>normalize(t.id)===key||t.aliases.some(a=>normalize(a)===key))||null;}
 return freeze({version:'srd-5.2.1',abilities,skillIds,classes,species,backgrounds,armor,monsterDice,terms,term,modifier,proficiency,proficiencyFor,armorClass,playerHitDice,rollHpAttempt,chooseHpAttempt,hpAttemptValue,monsterHitDice,abilityBudget,d20Success,d20Chance});
});
