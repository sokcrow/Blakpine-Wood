/* Creature traits, SRD 5.1: pure decisions and state. No map geometry or actor AI. */
(function(root,factory){const n=typeof module==='object'&&module.exports,api=factory(n?require('./fh-dnd-creature-trait-data.js'):root.FHDndCreatureTraitData);if(n)module.exports=api;else root.FHDndCreatureTraits=api;})(globalThis,function(D){
 'use strict';const freeze=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};freeze(D);
 const copy=v=>JSON.parse(JSON.stringify(v)),own=(m,k)=>Object.hasOwn(m,k)?m[k]:null,fail=()=>{throw Error('DND_TRAIT_INVALID');};
 const automatic=new Set(['magic-resistance','limited-magic-immunity','legendary-resistance','evasion','regeneration','relentless','undead-fortitude','acid-absorption','fire-absorption','lightning-absorption','magic-weapons','angelic-weapons','hellish-weapons','swarm','pack-tactics','blood-frenzy','sunlight-sensitivity','sunlight-weakness']);
 const embedded=new Set(['brute','heated-weapons']);
 function entries(actor){return own(D,typeof actor==='string'?actor:actor?.bestiaryId)||[];}
 function get(actor,id){return entries(actor).find(t=>t.id===id)||null;}
 function actionKind(actor,id){const action=actor?.spellSpirit&&actor.actions?.find(a=>a.id===id);if(Number.isFinite(action?.spiritRangeFt))return action.spiritRangeFt>5?'ranged':'melee';return own(own(D.actionKinds,actor?.bestiaryId)||{},id)||'other';}
 function status(id){return automatic.has(id)?'supported':embedded.has(id)?'included':'manual';}
 function valid(actor){const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;if(E&&!E.valid(actor?.spellEffects))return false;const web=actor?.webRestraint;
  if(web!==undefined&&(!web||typeof web!=='object'||Array.isArray(web)||typeof web.sourceId!=='string'||!web.sourceId||web.sourceId.length>80))return false;
  if(actor?.webSpent!==undefined&&(actor.bestiaryId!=='giant-spider'||typeof actor.webSpent!=='boolean'))return false;
  const d=actor?.abolethDisease;if(d!==undefined&&(!d||d.version!==1||!Number.isFinite(d.elapsedSeconds)||d.elapsedSeconds<0||d.elapsedSeconds>31536000||!Number.isFinite(d.drySeconds)||d.drySeconds<0||d.drySeconds>=600||typeof d.active!=='boolean'||d.active!==(d.elapsedSeconds>=60)))return false;const env=actor?.creatureEnvironment;if(env!==undefined&&(!env||typeof env.underwater!=='boolean'))return false;const e=actor?.mucousCloud;if(e!==undefined&&(!e||typeof e!=='object'||Array.isArray(e)||e.version!==1||e.breathing!=='water-only'||!Number.isFinite(e.remainingSeconds)||e.remainingSeconds<=0||e.remainingSeconds>14400))return false;
  const s=actor?.creatureTraitState;if(s===undefined)return true;if(!s||typeof s!=='object'||Array.isArray(s)||s.version!==1||!s.used||typeof s.used!=='object'||Array.isArray(s.used)||!Array.isArray(s.regenerationBlocked)||s.regenerationBlocked.length>4||!s.regenerationBlocked.every(t=>['acid','fire','radiant','holy-water'].includes(t))||typeof s.dead!=='boolean')return false;
  return Object.entries(s.used).every(([id,n])=>{const t=get(actor,id),max=id==='relentless'?1:t?.usage?.type==='per day'?t.usage.times:null;return Number.isSafeInteger(n)&&n>=0&&Number.isSafeInteger(max)&&n<=max;});
 }
 const damageIds=new Set(['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder']);
 function validTypeRanges(a){if(a.byType===undefined)return true;const r=a.byType;return Array.isArray(r)&&r.length>0&&r.length<=26&&r.every(v=>v&&damageIds.has(v.type)&&typeof v.magical==='boolean'&&Number.isSafeInteger(v.min)&&Number.isSafeInteger(v.max)&&v.min>=0&&v.max>=v.min&&v.max<=100000)&&new Set(r.map(v=>v.type+'|'+v.magical)).size===r.length&&r.reduce((n,v)=>n+v.min,0)===a.min&&r.reduce((n,v)=>n+v.max,0)===a.max;}
 function validTurnResources(turns){
  return ['actionsUsed','reactionsUsed','piercerUsed'].every(k=>turns[k]===undefined||
   Array.isArray(turns[k])&&turns[k].length<=turns.order.length&&new Set(turns[k]).size===turns[k].length&&turns[k].every(id=>turns.order.includes(id)));
 }
 function validEncounter(state){const book=state.bestiary;if(book!==undefined&&(!book||typeof book!=='object'||Array.isArray(book)||typeof book.carried!=='boolean'||!book.entries||typeof book.entries!=='object'||Array.isArray(book.entries)||Object.keys(book.entries).length>1000||Object.entries(book.entries).some(([key,e])=>key.startsWith('species-')&&(!e||typeof e.notes!=='string'||e.notes.length>4000||typeof e.monsterId!=='string'||!e.attacks||typeof e.attacks!=='object'||Array.isArray(e.attacks)||Object.values(e.attacks).some(a=>!a||!Number.isSafeInteger(a.min)||!Number.isSafeInteger(a.max)||a.min<0||a.max<a.min||a.max>100000||!validTypeRanges(a))))))return false;if(!valid(state.player)||!Object.values(state.actors).every(valid))return false;const t=state.creatureTurns;if(t===undefined)return true;return !!t&&t.version===1&&Array.isArray(t.order)&&validTurnResources(t)&&t.order.length>0&&t.order.length<=501&&new Set(t.order).size===t.order.length&&t.order.every(id=>id==='player'?state.player.classId!=='unassigned':Object.hasOwn(state.actors,id))&&Number.isSafeInteger(t.at)&&t.at>=0&&t.at<t.order.length&&Number.isSafeInteger(t.round)&&t.round>=1&&typeof t.active==='boolean';}
 function runtime(actor){if(!valid(actor))fail();return actor.creatureTraitState||(actor.creatureTraitState={version:1,used:{},regenerationBlocked:[],dead:false});}
 function remaining(actor,id){const t=get(actor,id);if(!t)return 0;return (id==='relentless'?1:t.usage?.type==='per day'?t.usage.times:0)-(actor.creatureTraitState?.used?.[id]||0);}
 function use(actor,id){if(remaining(actor,id)<=0)throw Error('DND_TRAIT_EMPTY');runtime(actor).used[id]=(runtime(actor).used[id]||0)+1;}
 function diseaseImmune(actor){return actor?.classId==='paladin'&&actor.level>=3||actor?.classId==='monk'&&actor.level>=10;}
 function mayHeal(actor){if(actor.simulacrum)return false;if(actor.spellEffects?.some(e=>e.kind==='no-healing')||Object.values(actor.warlockEffects||{}).some(e=>e.noHealing))return false;return !(actor.abolethDisease?.active&&!actor.creatureEnvironment?.underwater)&&!get(actor,'swarm')&&!actor.creatureTraitState?.dead;}
 function acceptsSpell(actor,level,accept=false){const t=get(actor,'limited-magic-immunity');return !t||level>t.rule.spellLevel||accept===true;}
 function magicAttack(actor){return ['magic-weapons','angelic-weapons','hellish-weapons'].some(id=>get(actor,id));}
 function saveFlags(actor,{magical=false,sunlight=false}={}){return {advantage:magical&&!!(get(actor,'magic-resistance')||get(actor,'limited-magic-immunity')||Object.values(actor?.warlockEffects||{}).some(e=>e.magicalSaveAdvantage)),disadvantage:sunlight&&!!get(actor,'sunlight-weakness')};}
 function saveDamage(actor,{ability,halfOnSuccess,success,magical=false}){if(magical&&success&&halfOnSuccess&&Object.values(actor?.warlockEffects||{}).some(e=>e.magicalSaveNoHalfDamage))return 0;return get(actor,'evasion')&&ability==='dex'&&halfOnSuccess?(success?0:.5):success?(halfOnSuccess ? .5 : 0):1;}
 function attackFlags(actor,target,{melee=false,allyWithin5ft=false,sunlight=false}={}){return {advantage:!!(get(actor,'pack-tactics')&&allyWithin5ft||get(actor,'blood-frenzy')&&melee&&target.hp<target.maxHp),disadvantage:sunlight&&!!(get(actor,'sunlight-sensitivity')||get(actor,'sunlight-weakness'))};}
 function absorption(actor,type){return entries(actor).some(t=>t.id.endsWith('-absorption')&&t.rule.type===type);}
 function afterDamage(actor,before,{amount,types=[],critical=false,holyWater=false},roll){
  if(!Number.isSafeInteger(amount)||amount<0)fail();const regen=get(actor,'regeneration');
  if(regen&&amount>0){const blockers=types.filter(t=>regen.rule.blockedBy.includes(t));if(holyWater&&regen.rule.blockedBy.includes('holy-water'))blockers.push('holy-water');if(blockers.length){const s=runtime(actor);s.regenerationBlocked=[...new Set([...s.regenerationBlocked,...blockers])];}}
  let survival=null;if(before.hp>0&&actor.hp===0&&amount>0){
   const relentless=get(actor,'relentless');if(relentless&&amount<=relentless.rule.threshold&&remaining(actor,'relentless')>0){use(actor,'relentless');actor.hp=1;survival={id:'relentless',success:true};}
   else if(get(actor,'undead-fortitude')&&!critical&&!types.includes('radiant')){const die=roll(20),bonus=actor.saveBonuses?.con??Math.floor((actor.abilities.con-10)/2),dc=5+amount,success=die+bonus>=dc;if(success)actor.hp=1;survival={id:'undead-fortitude',die,bonus,dc,success};}
  }return survival;
 }
 function beginTurn(actor,environment={}){
  const next=copy(actor),t=get(next,'regeneration'),events=[];if(!t)return {actor:next,events};const s=runtime(next),rule=t.rule;
  const blocked=s.regenerationBlocked.length>0||rule.environment.some(k=>environment[k]===true),before=next.hp;
  if(!s.dead&&!blocked&&next.hp>=rule.minimumHp&&mayHeal(next))next.hp=Math.min(next.maxHp,next.hp+rule.hp);
  if(rule.diesAtZeroWithoutRegeneration&&next.hp===0)s.dead=true;
  events.push({id:'regeneration',healing:next.hp-before,blocked,dead:s.dead});s.regenerationBlocked=[];return {actor:next,events};
 }
 function recover(actor,kind){if(!['short-rest','long-rest','new-day'].includes(kind))fail();const next=copy(actor);if(!next.creatureTraitState)return next;const s=runtime(next);for(const id of Object.keys(s.used)){const t=get(next,id);if(t?.usage?.type==='recharge after rest'&&(kind==='short-rest'||kind==='long-rest')||t?.usage?.type==='per day'&&kind==='new-day')s.used[id]=0;}return next;}
 return Object.freeze({entries,get,actionKind,status,valid,validEncounter,remaining,use,diseaseImmune,mayHeal,acceptsSpell,magicAttack,saveFlags,saveDamage,attackFlags,absorption,afterDamage,beginTurn,recover});
});
