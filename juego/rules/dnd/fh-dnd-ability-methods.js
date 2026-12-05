/* Generación de características base; los aumentos de origen se aplican después. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./fh-dnd-rules.js'):root.FHDndRules);if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndAbilityMethods=api;})(typeof globalThis!=='undefined'?globalThis:this,function(R){
 'use strict';
 const fail=code=>{throw Error(code);},integer=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 function result(dice){
  if(!Array.isArray(dice)||dice.length!==4||!dice.every(n=>integer(n,1,6)))fail('DND_ABILITY_DICE_INVALID');
  const discardIndex=dice.indexOf(Math.min(...dice));
  return {dice:[...dice],discardIndex,value:dice.reduce((a,b)=>a+b,0)-dice[discardIndex]};
 }
 function rollAttribute(random=Math.random){
  if(typeof random!=='function')fail('DND_RANDOM_INVALID');
  return result(Array.from({length:4},()=>{const n=random();if(typeof n!=='number'||!Number.isFinite(n)||n<0||n>=1)fail('DND_RANDOM_INVALID');return 1+Math.floor(n*6);}));
 }
 function rollAttempt(entry={rolls:[],selected:null},random=Math.random){
  if(entry.rolls.length>=3)fail('DND_ABILITY_ROLLS_LOCKED');
  const rolls=[...entry.rolls,rollAttribute(random)];
  return {rolls,selected:rolls.length===3?2:entry.selected??0};
 }
 function chooseAttempt(entry,index){
  if(entry.rolls.length>=3&&index!==2)fail('DND_ABILITY_ROLLS_LOCKED');
  if(!integer(index,0,entry.rolls.length-1))fail('DND_ABILITY_ASSIGNMENT_INVALID');
  return {rolls:[...entry.rolls],selected:index};
 }
 function validateAttempts(scores,attempts,assignment){
  if(!attempts||typeof attempts!=='object'||Object.keys(attempts).some(k=>!R.abilities.includes(k)))fail('DND_ABILITY_DICE_INVALID');
  const mapping=assignment??Object.fromEntries(R.abilities.map(id=>[id,id]));
  if(!mapping||typeof mapping!=='object'||Object.keys(mapping).length!==6||new Set(R.abilities.map(id=>mapping[id])).size!==6||!R.abilities.every(id=>R.abilities.includes(mapping[id])))fail('DND_ABILITY_ASSIGNMENT_INVALID');
  for(const id of R.abilities){
   const entry=attempts[mapping[id]];
   if(!entry||!Array.isArray(entry.rolls)||!integer(entry.rolls.length,1,3)||!integer(entry.selected,0,entry.rolls.length-1))fail('DND_ABILITY_ROLLS_REQUIRED');
   if(entry.rolls.length===3&&entry.selected!==2)fail('DND_ABILITY_ROLLS_LOCKED');
   for(const row of entry.rolls){const checked=result(row?.dice);if(row.discardIndex!==checked.discardIndex||row.value!==checked.value)fail('DND_ABILITY_DICE_INVALID');}
   if(scores[id]!==entry.rolls[entry.selected].value)fail('DND_ABILITY_ASSIGNMENT_INVALID');
  }
  return {spent:null,remaining:0,attempts};
 }
 function generate(random=Math.random){
  if(typeof random!=='function')fail('DND_RANDOM_INVALID');
  return Array.from({length:6},()=>result(Array.from({length:4},()=>{const n=random();if(typeof n!=='number'||!Number.isFinite(n)||n<0||n>=1)fail('DND_RANDOM_INVALID');return 1+Math.floor(n*6);})))
 }
 function validate(scores,method,options={}){
  if(method==='point-buy'||method==='standard-array')return R.abilityBudget(scores,method);
  if(!scores||!R.abilities.every(k=>integer(scores[k],1,method==='custom'?30:18)))fail('DND_CUSTOM_ABILITIES_INVALID');
  if(method==='custom'){
   if(typeof options.customNote!=='string'||!options.customNote.trim()||options.customNote.trim().length>300)fail('DND_CUSTOM_NOTE_REQUIRED');
   return {spent:null,remaining:0,authority:'dm-agreement',authenticated:false};
  }
  if(method!=='rolled-4d6')fail('DND_ABILITY_METHOD_INVALID');
  if(options.attempts!=null)return validateAttempts(scores,options.attempts,options.assignment);
  const rolls=options.rolls;if(!Array.isArray(rolls)||rolls.length!==6)fail('DND_ABILITY_ROLLS_REQUIRED');
  const totals=rolls.map(row=>{const checked=result(row?.dice);if(row.discardIndex!==checked.discardIndex||row.value!==checked.value)fail('DND_ABILITY_DICE_INVALID');return checked.value;});
  const sorted=a=>a.slice().sort((a,b)=>a-b).join(',');
  if(sorted(R.abilities.map(k=>scores[k]))!==sorted(totals))fail('DND_ABILITY_ASSIGNMENT_INVALID');
  return {spent:null,remaining:0,rolls:rolls.map(row=>result(row.dice))};
 }
 return Object.freeze({generate,result,validate,rollAttempt,chooseAttempt,methods:Object.freeze(['point-buy','rolled-4d6','standard-array','custom'])});
});
