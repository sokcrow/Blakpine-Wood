/* Enlace operativo Legacy mediante capacidades del runtime de Sombras. */
(function (root, factory) {
  'use strict';
  const api = factory(() => typeof module === 'object' && module.exports
    ? require('../rules/legacy/fh-legacy-combat-bridge.js') : root.FHLegacyCombatBridge);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FHSessionCoordinator = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (getLegacyBridge) {
  'use strict';
  class SessionPreparationError extends Error {
    constructor(code, cause) {
      super(code, cause === undefined ? undefined : { cause });
      this.name = 'SessionPreparationError';
      this.code = code;
    }
  }
  class LegacyBindingError extends Error {
    constructor(code, cause) {
      super(code, cause === undefined ? undefined : { cause });
      this.name = 'LegacyBindingError'; this.code = code;
    }
  }

  function copyDescription(value) {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (Array.isArray(value)) return Object.freeze(value.map(copyDescription));
    if (value && Object.getPrototypeOf(value) === Object.prototype) {
      return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, child]) => [key, copyDescription(child)])));
    }
    throw new TypeError('INVALID_JSON_DESCRIPTION');
  }

  /** Inyectar readSelection, worldLoader.prepare(perfil) y rulesAdapter; ver README. */
  function create({ readSelection, worldLoader, rulesAdapter } = {}) {
    const sessionIds = new Set(), runtimes = new WeakSet();
    /**
     * Puerto de confianza del anfitrión, no una activación a partir de prepare().
     * readContext debe demostrar sesión activa/generación, personaje y revisión
     * desde el cierre real. La capacidad del motor revalida contacto, actor y
     * elegibilidad antes de llamar al attack original, sin await ni otro resolutor.
     * Solo criatura -> jugador. Estructuras conservan un puerto independiente.
     */
    function bindLegacyCombat({ sessionId, playerId, shadowRuntime, readContext } = {}) {
      const error = code => { throw new LegacyBindingError(code); };
      if (typeof sessionId !== 'string' || !sessionId.trim() || typeof playerId !== 'string' ||
          !playerId.trim() || typeof readContext !== 'function') error('LEGACY_BINDING_INVALID');
      if (!shadowRuntime || typeof shadowRuntime.connectCombat !== 'function') error('LEGACY_ENGINE_PORT_UNAVAILABLE');
      if (sessionIds.has(sessionId) || runtimes.has(shadowRuntime)) error('LEGACY_BINDING_ALREADY_USED');
      const api = getLegacyBridge();
      if (typeof api?.create !== 'function') error('LEGACY_BRIDGE_UNAVAILABLE');
      let closed = false, connection;
      const entries = new Map(), pendingActors = new Map();
      function current(revision) {
        if (closed) return false;
        const context = readContext();
        return context?.sessionId === sessionId && context.playerId === playerId &&
          context.rulesetId === 'legacy' && Number.isSafeInteger(context.revision) && context.revision >= 0 &&
          (revision === undefined || context.revision === revision) && Number.isFinite(context.minute);
      }
      if (!current()) error('LEGACY_SESSION_NOT_ACTIVE');
      function authorized(entry) {
        const result = entry.authorize();
        if (result && typeof result.then === 'function') {
          Promise.resolve(result).catch(() => {});
          return false; // la capacidad del motor debe ser síncrona
        }
        return result === true;
      }
      const bridge = api.create({ sessionId, playerId,
        authorize(intent) {
          const entry = entries.get(intent.actionId);
          return current(intent.revision) && entry && !entry.consumed && authorized(entry);
        },
        playerAttack(intent) {
          const entry = entries.get(intent.actionId);
          // Revalidación síncrona después del await interno del puente.
          if (!current(intent.revision) || !entry || entry.consumed || !authorized(entry) || !current(intent.revision)) {
            error('LEGACY_ACTION_REVOKED');
          }
          entry.consumed = true; // antes de execute y cualquier callback reentrante
          const result = entry.execute();
          if (result !== null) {
            if (result && typeof result.then === 'function') Promise.resolve(result).catch(() => {});
            error('LEGACY_CAPABILITY_RESULT_INVALID');
          }
          return null;
        },
        structureAttack() { error('LEGACY_STRUCTURE_PORT_UNAVAILABLE'); }
      });
      function requestAttack(value, operation) {
        try {
          if (closed) error('LEGACY_SESSION_CLOSED');
          const intent = bridge.validateIntent(value);
          if (intent.actor.kind !== 'creature' || intent.target.kind !== 'player') error('LEGACY_PLAYER_PORT_ONLY');
          const signature = JSON.stringify([intent.sessionId, intent.rulesetId, intent.actionId,
            intent.revision, intent.action, intent.actor.kind, intent.actor.id, intent.target.kind, intent.target.id]);
          const previous = entries.get(intent.actionId);
          if (previous) {
            if (previous.signature !== signature || previous.operation !== operation) error('LEGACY_ACTION_CONFLICT');
            return previous.promise;
          }
          if (!operation || typeof operation.authorize !== 'function' || typeof operation.execute !== 'function') {
            error('LEGACY_CAPABILITY_INVALID');
          }
          if (pendingActors.has(intent.actor.id)) error('LEGACY_ACTOR_PENDING');
          const entry = { signature, operation, consumed: false,
            authorize: operation.authorize.bind(operation), execute: operation.execute.bind(operation) };
          entries.set(intent.actionId, entry);
          pendingActors.set(intent.actor.id, intent.actionId);
          entry.promise = bridge.executeOnce(intent);
          // Capturar ambos resultados sin crear una promesa rechazada sin observador.
          const release = () => pendingActors.delete(intent.actor.id);
          entry.promise.then(release, release);
          return entry.promise;
        } catch (cause) { return Promise.reject(cause); }
      }
      // IDs y runtime no se reutilizan tras fallo/cierre: una sesión nueva usa otro runtime.
      sessionIds.add(sessionId); runtimes.add(shadowRuntime);
      try {
        connection = shadowRuntime.connectCombat({ sessionId, playerId, readContext, requestAttack });
        if (typeof connection?.close !== 'function') error('LEGACY_ENGINE_CONNECTION_INVALID');
      } catch (cause) {
        closed = true; bridge.close();
        throw new LegacyBindingError('LEGACY_ENGINE_CONNECTION_FAILED', cause);
      }
      return Object.freeze({
        // Estado de la conexión instalada; no acredita adaptadores multimodo.
        getStatus: () => Object.freeze({ connected: !closed, closed }),
        close() {
          if (closed) return;
          closed = true; bridge.close();
          entries.clear(); pendingActors.clear();
          connection.close();
        }
      });
    }
    /**
     * DnD: una sola autoridad para dados, costes y daño. El propietario del motor
     * autoriza contacto y aplica recursos; este puerto no modifica geometría.
     */
    function bindDndCombat({sessionId,playerId,rulesAdapter,readContext,readWorld,apply,roll}={}){
      const fail=code=>{throw new SessionPreparationError(code);};
      if(typeof sessionId!=='string'||!sessionId.trim()||
       typeof playerId!=='string'||!playerId.trim()||
       rulesAdapter?.id!=='combat.dnd'||rulesAdapter?.rulesetId!=='dnd'||
       rulesAdapter?.contract!=='blakpine-combat-adapter-v1'||
       typeof rulesAdapter.evaluate!=='function'||typeof readContext!=='function'||
       typeof readWorld!=='function'||typeof apply!=='function'||typeof roll!=='function'){
        fail('DND_BINDING_INVALID');
      }
      const actions=new Map();let closed=false;
      function requestAttack(intent,operation){
       if(closed)fail('DND_SESSION_CLOSED');
       let action;
       try{action=copyDescription(intent);}catch{fail('DND_INTENT_INVALID');}
       if(!action||action.sessionId!==sessionId||action.rulesetId!=='dnd'||
        action.action!=='attack'||action.attackMode!==undefined&&!['great-weapon-master','sharpshooter','polearm-butt','great-weapon-bonus','great-weapon-bonus-power','two-weapon','hand-crossbow-bonus','throw-offhand','throw-weapon','orcish-reaction','charger-hit'].includes(action.attackMode)||(action.attackMode!==undefined&&action.attackMode!=='great-weapon-master'&&action.actor?.kind!=='player')||typeof action.actionId!=='string'||!action.actionId.trim()||
        !Number.isSafeInteger(action.revision)||action.revision<0||
        !action.actor||!action.target||
        !['player','creature'].includes(action.actor.kind)||
        !['player','creature','training_dummy'].includes(action.target.kind)||
        (action.target.kind==='training_dummy'&&action.actor.kind!=='player')||
        action.actor.kind===action.target.kind||
        typeof action.actor.id!=='string'||!action.actor.id.trim()||
        typeof action.target.id!=='string'||!action.target.id.trim()||
        (action.actor.kind==='player'?action.actor.id!==playerId:action.target.id!==playerId)||
        !operation||typeof operation.authorize!=='function'||
        typeof operation.execute!=='function')fail('DND_INTENT_INVALID');
       const fingerprint=JSON.stringify([action.sessionId,action.rulesetId,action.actionId,
        action.revision,action.action,action.actor.kind,action.actor.id,
        action.target.kind,action.target.id,action.attackMode]);
       const previous=actions.get(action.actionId);
       if(previous){
        if(previous.fingerprint!==fingerprint)fail('DND_ACTION_CONFLICT');
        if(previous.running)fail('DND_ACTION_PENDING');
        if(previous.error)throw previous.error;
        return previous.result;
       }
       const entry={fingerprint,running:true,error:null,result:null};
       actions.set(action.actionId,entry); // Antes de callbacks o RNG.
       try{
        const before=readContext();
        if(closed||before?.sessionId!==sessionId||before.playerId!==playerId||
         before.rulesetId!=='dnd'||before.revision!==action.revision||
         !Number.isFinite(before.minute)||operation.authorize()!==true){
          fail('DND_NOT_AUTHORIZED');
        }
        const world=copyDescription(readWorld(action));
        const rules=copyDescription(before.state);
        const profile=world?.actor&&typeof rulesAdapter.attackProfile==='function'?
         rulesAdapter.attackProfile(world.actor,{attackMode:action.attackMode,state:rules}):null;
        if(!profile||!Number.isSafeInteger(profile.hitDie)||profile.hitDie!==20||
         !Number.isSafeInteger(profile.damageDie)||profile.damageDie<2||
         !Number.isSafeInteger(profile.damageCount)||profile.damageCount<1||profile.damageCount>20)
         fail('DND_ACTION_UNAVAILABLE');
        // Con 20 natural los dados base van al máximo; sólo se tira el grupo extra.
        const flags=rulesAdapter.attackRollFlags?.(world.actor,world.target,{ability:profile.ability,ranged:profile.ranged===true,attackKind:profile.spellAttack?'spell':'weapon',disadvantage:profile.disadvantage===true||rulesAdapter.waterWeapon?.(world.actor,profile,world.target.attackDistance)?.disadvantage===true})||
         {advantage:false,disadvantage:profile.disadvantage===true};
        const count=rulesAdapter.attackRollCount?.(world.actor,flags,profile.ability)??(flags.advantage!==flags.disadvantage?2:1);
        const initial=rulesAdapter.rollHitDice?.(count,flags.advantage,roll,operation.chooseElven);
        const chosen=initial&&(rulesAdapter.ownFortune?.(world.actor,initial,{advantage:flags.advantage,choose:operation.chooseLuck,
         random:()=>((roll(20)-.5)/20),commit:false})||initial);
        const hitRolls=chosen?.dice??Array.from({length:count},()=>roll(20));
        const hit=chosen?.roll??(hitRolls.length===1?hitRolls[0]:flags.advantage?Math.max(...hitRolls):Math.min(...hitRolls));
        const actorKey=action.actor.kind==='player'?'player':action.actor.id;
        const decoyFace=rulesAdapter.attackDecoy?.(world.actor,world.target,{now:world.now})?roll(20):undefined;
        const decoy=decoyFace!==undefined&&rulesAdapter.attackDecoy(world.actor,world.target,{now:world.now,face:decoyFace});
        const facesCrit=!decoy&&(rulesAdapter.attackCritical?.(world.target,world.actor,actorKey,hit)??(hit===20))&&world.target?.attackCover!=='full'&&!rulesAdapter.waterWeapon?.(world.actor,profile,world.target.attackDistance)?.autoMiss;
        const willUseCritical=facesCrit||!decoy&&rulesAdapter.paralyzedCritical?.(world.target,rulesAdapter.attackHits?.(profile,world.target,hit,world.actor,actorKey));
        const damage=Array.from({length:profile.damageCount},()=>willUseCritical?profile.damageDie:roll(profile.damageDie));
        const criticalDamage=willUseCritical?Array.from({length:profile.damageCount},()=>roll(profile.damageDie)):[];
        const dice={hit,hitRolls,damage,criticalDamage,...(decoyFace!==undefined?{decoy:decoyFace}:{}),...(chosen?.elvenIndex!==undefined?{elvenIndex:chosen.elvenIndex}:{}),...(chosen?.lucky?{lucky:chosen.lucky}:{})};
        if(rulesAdapter.piercerCritical?.(world.actor,profile,willUseCritical))dice.piercerCritical=roll(profile.damageDie);
        const feint=world.actor.martialFeint?.targetId===action.target.id||action.attackMode==='martial-prepared';
        const sources=!feint&&hit!==1&&!facesCrit&&action.actor.kind==='player'?rulesAdapter.superiority?.(world.actor,'precision-attack')||[]:[];
        if(sources.length&&operation.choosePrecision){
         const key=operation.choosePrecision({roll:hit,total:hit+profile.attackBonus,sources});
         if(sources.some(x=>x.key===key))dice.precision={key,face:roll(6)};
        }
        const bane=rulesAdapter.attackPenalty?.(world.actor,roll)||0;
        if(bane)dice.bane=bane;
        const landed=!decoy&&rulesAdapter.attackHits?.({...profile,attackBonus:profile.attackBonus+(dice.precision?.face||0)-bane},world.target,hit,world.actor,actorKey);
        const critical=facesCrit||rulesAdapter.paralyzedCritical?.(world.target,landed);
        if(!!critical!==!!willUseCritical){
         dice.damage=Array.from({length:profile.damageCount},()=>critical?profile.damageDie:roll(profile.damageDie));
         dice.criticalDamage=critical?Array.from({length:profile.damageCount},()=>roll(profile.damageDie)):[];
         if(rulesAdapter.piercerCritical?.(world.actor,profile,critical))dice.piercerCritical=roll(profile.damageDie);
         else delete dice.piercerCritical;
        }
        if(landed&&rulesAdapter.hexDamageFrom?.(world.target,world.actor,actorKey))dice.hexDamage=roll(6);
        if(landed&&rulesAdapter.curseDamageFrom?.(world.target,actorKey))dice.curseDamage=Array.from({length:critical?2:1},()=>roll(8));
        const extraDice=landed?rulesAdapter.weaponSpellDice?.(world.actor,profile)||[]:[];if(extraDice.length)dice.weaponSpells=extraDice.map(d=>Array.from({length:d.count},()=>roll(d.sides)));
        const original=critical?dice.criticalDamage:dice.damage;
        if(landed&&action.actor.kind==='player'&&!rulesAdapter.isBonusWeaponAttack?.(action.attackMode)&&action.attackMode!=='orcish-reaction'&&(action.attackMode!=='martial-prepared'||world.actor.martialPrepared?.id==='lunging-attack')){
         const choices=rulesAdapter.defensiveFlourishDie?.(world.actor,rules)||[];
         const selected=choices.length&&operation.chooseDefensiveFlourish?.({choices});
         const option=choices.find(x=>x.key===selected?.key&&x.sides===selected?.sides);
         if(option)dice.defensiveFlourish={...option,face:roll(option.sides)};
        }
        if(landed&&!feint&&!dice.precision&&action.actor.kind==='player'&&operation.chooseHitManeuver){
         const menu=rulesAdapter.hitManeuvers?.(world.actor,rules,world.target,profile)||[];
         const selected=menu.length&&operation.chooseHitManeuver({menu});
         if(menu.some(k=>k.id===selected?.id&&k.key===selected?.key)&&['str','dex'].includes(selected.ability))
          dice.maneuver={id:selected.id,key:selected.key,ability:selected.ability,face:roll(6),...(critical&&selected.id!=='sweeping-attack'?{criticalFace:roll(6)}:{})};
        }
        if(landed&&rulesAdapter.canRerollSavage?.(world.actor,rules,actorKey)){
         const savage=rulesAdapter.chooseSavageDamage(original,profile.damageDie,operation.chooseSavage,roll);
         if(savage)dice.savage=savage;
        }
        if(landed&&rulesAdapter.weaponReroll?.(profile,world.actor)){
         const picked=dice.savage?.useNew?dice.savage.rolled:original;
         const rerolls=picked.map((face,index)=>face<=2&&operation.chooseWeaponReroll?.({face,index,sides:profile.damageDie})===true?roll(profile.damageDie):null);
         if(rerolls.some(x=>x!==null))dice.weaponRerolls=rerolls;
        }
        if(landed&&rulesAdapter.canOrcFury?.(world.actor,profile)&&operation.chooseOrcFury?.()===true)
         dice.orcFury=roll(profile.damageDie);
        if(typeof operation.choosePiercer==='function'&&landed&&
          rulesAdapter.canRerollPiercer?.(world.actor,profile,rules,actorKey)){
         const rolled=[...(dice.savage?.useNew?dice.savage.rolled:original).map((v,i)=>dice.weaponRerolls?.[i]??v),...(dice.piercerCritical===undefined?[]:[dice.piercerCritical]),...(dice.orcFury===undefined?[]:[dice.orcFury])];
         const index=rulesAdapter.choosePiercerDie(rolled,profile.damageDie,operation.choosePiercer);
         if(index!==null)
          dice.piercerReroll={index,face:roll(profile.damageDie)};
        }
        let proposal=copyDescription(rulesAdapter.evaluate({...action,dice},world,rules));
        if(!proposal||proposal.rulesetId!=='dnd'||proposal.actionId!==action.actionId||
         proposal.actorId!==action.actor.id||proposal.targetId!==action.target.id||
         !Number.isSafeInteger(proposal.damage)||proposal.damage<0||
         typeof proposal.hit!=='boolean'||typeof proposal.critical!=='boolean')fail('DND_RESULT_INVALID');
        if(action.actor.kind==='player'&&action.target.kind==='creature'&&typeof operation.chooseSlasher==='function'&&
           rulesAdapter.slasherSlowAvailable?.(world.actor,rules,proposal)&&operation.chooseSlasher()===true)proposal=Object.freeze({...proposal,slasherSlow:true});
        if(action.actor.kind==='player'&&action.target.kind==='creature'&&typeof operation.chooseCrusher==='function'&&
           rulesAdapter.crusherHit?.(rules,proposal)){
         const direction=operation.chooseCrusher(proposal);
         if(typeof direction==='string'&&/^[1-8]$/.test(direction))proposal=Object.freeze({...proposal,crusherDirection:direction});
        }
        const current=readContext();
        if(closed||current?.sessionId!==sessionId||current.playerId!==playerId||
         current.rulesetId!=='dnd'||current.revision!==action.revision||
         current.minute!==before.minute||operation.authorize()!==true)fail('DND_ACTION_REVOKED');
        // Se reclama la acción en el actor del motor antes de cualquier escritura.
        if(operation.execute()!==null)fail('DND_CAPABILITY_INVALID');
        apply(proposal,action); // Único escritor de recursos DnD, nunca Legacy.
        entry.result=proposal;entry.running=false;
        return proposal;
       }catch(error){entry.error=error;entry.running=false;throw error;}
      }
      return Object.freeze({requestAttack,close(){closed=true;},getStatus:()=>Object.freeze({closed})});
    }
    return Object.freeze({
      bindLegacyCombat,
      bindDndCombat,
      async prepare(selection) {
        // Devolver el control al arranque heredado, sin fabricar otra sesión Legacy.
        if (selection == null) return Object.freeze({ kind: 'legacy' });
        if (typeof readSelection !== 'function') throw new SessionPreparationError('SELECTION_READER_MISSING');
        let mode;
        try { mode = await readSelection(selection); }
        catch (cause) { throw new SessionPreparationError('SELECTION_FAILED', cause); }
        if (mode?.kind !== 'multimode' || !mode.worldProfile || !mode.rulesetManifest) {
          throw new SessionPreparationError('SELECTION_INVALID');
        }
        const manifest = mode.rulesetManifest;
        if (manifest.status !== 'implemented' || !manifest.adapter) {
          throw new SessionPreparationError('RULESET_NOT_IMPLEMENTED');
        }
        if (!rulesAdapter) throw new SessionPreparationError('RULES_ADAPTER_MISSING');
        if (rulesAdapter.id !== manifest.adapter.id ||
            rulesAdapter.contract !== 'blakpine-combat-adapter-v1' ||
            rulesAdapter.contract !== manifest.adapter.contract ||
            rulesAdapter.rulesetId !== manifest.id || typeof rulesAdapter.evaluate !== 'function') {
          throw new SessionPreparationError('RULES_ADAPTER_MISMATCH');
        }
        if (!mode.worldProfile.map) throw new SessionPreparationError('WORLD_MAP_MISSING');
        if (typeof worldLoader?.prepare !== 'function') throw new SessionPreparationError('WORLD_LOADER_MISSING');
        let worldDescription;
        try { worldDescription = await worldLoader.prepare(mode.worldProfile); }
        catch (cause) { throw new SessionPreparationError('WORLD_PREPARATION_FAILED', cause); }
        try {
          if (!worldDescription || Object.getPrototypeOf(worldDescription) !== Object.prototype) {
            throw new TypeError('WORLD_DESCRIPTION_NOT_OBJECT');
          }
          worldDescription = copyDescription(worldDescription);
        } catch (cause) { throw new SessionPreparationError('WORLD_DESCRIPTION_INVALID', cause); }
        return Object.freeze({ kind: 'prepared', mode, worldDescription });
      }
    });
  }

  return Object.freeze({ create, SessionPreparationError, LegacyBindingError });
});
