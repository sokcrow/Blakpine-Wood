/* Blakpine Wood — conjuros que mandan sobre otra criatura (5e 2014). Exclusivo del modo D&D.
 *
 * Dominar bestia, persona y monstruo; Confusión; Destierro; Ralentizar; Lanzar maldición; y los dones parecidos de los
 * monstruos (Esclavizar, Hechizar, Encanto feérico, Canción tentadora). Cada efecto vive en la pieza que ya usaba el
 * brujo, actor.warlockEffects[clave] = {owner, actionId, dc, expires, concentrating, kind…}: así caduca, se guarda y cae
 * con la concentración de quien lo lanzó sin código aparte.
 *
 * kind: thrall cambia de bando (side/was) · exile sale del mapa (held.exile) · daze actúa al azar · slow · curse ·
 *       friend no puede dañar a quien lo hechizó · lure camina hacia la canción · urge sigue una sugestión (rest baja las
 *       armas, go se va) · march camina hacia donde le ordenan · crown golpea al que tenga al lado · dance baila sin parar ·
 *       gaze mirada penetrante (sleep, panic, sick) · grasp telequinesis (away, near, up) · orb encerrado en una esfera
 *       (held.orb) · oath juramento de Geas: no te ataca y, si lo hace, le duele una vez al día. */
(function (root, factory) { const api = factory(root); if (typeof module === 'object' && module.exports) module.exports = api; root.FHDndControl = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const FT = .3048, DAY = 1440, EVER = 1e9, copy = v => JSON.parse(JSON.stringify(v)), get = (s, id) => id === 'player' ? s.player : s.actors[id];
  const SPELLS = Object.freeze({
    'dominate-beast': {kind: 'thrall', ability: 'wis', range: 60, from: 4, only: ['beast'], minutes: {4: 1, 5: 10, 6: 60, 7: 480}},
    'dominate-person': {kind: 'thrall', ability: 'wis', range: 60, from: 5, only: ['humanoid'], minutes: {5: 1, 6: 10, 7: 60, 8: 480}},
    'dominate-monster': {kind: 'thrall', ability: 'wis', range: 60, from: 8, minutes: {8: 60, 9: 480}},
    confusion: {kind: 'daze', ability: 'wis', range: 90, from: 4, area: 10, grow: 5, minutes: {4: 1}},
    banishment: {kind: 'exile', ability: 'cha', range: 60, from: 4, more: 1, minutes: {4: 1}},
    slow: {kind: 'slow', ability: 'wis', range: 120, from: 3, area: 20, most: 6, minutes: {3: 1}},
    'bestow-curse': {kind: 'curse', ability: 'wis', range: 5, from: 3, minutes: {3: 1, 4: 10, 5: 480, 7: DAY, 9: EVER}, free: 5},
    suggestion: {kind: 'urge', ability: 'wis', range: 30, from: 2, speech: true, minutes: {2: 480}},
    'mass-suggestion': {kind: 'urge', ability: 'wis', range: 60, from: 6, most: 12, speech: true, minutes: {6: DAY, 7: 10 * DAY, 8: 30 * DAY, 9: 366 * DAY}, free: 6},
    compulsion: {kind: 'march', ability: 'wis', range: 30, from: 4, most: 64, minutes: {4: 1}},
    'crown-of-madness': {kind: 'crown', ability: 'wis', range: 120, from: 2, only: ['humanoid'], minutes: {2: 1}},
    'irresistible-dance': {kind: 'dance', ability: 'wis', range: 30, from: 6, minutes: {6: 1}},
    eyebite: {kind: 'gaze', ability: 'wis', range: 60, from: 6, minutes: {6: 1}},
    telekinesis: {kind: 'grasp', ability: 'str', range: 60, from: 5, contest: true, minutes: {5: 10}},
    'resilient-sphere': {kind: 'orb', ability: 'dex', range: 30, from: 4, minutes: {4: 1}},
    geas: {kind: 'oath', ability: 'wis', range: 60, from: 5, speech: true, minutes: {5: 30 * DAY, 7: 366 * DAY, 9: EVER}, free: 5}
  });
  /* Lo que se elige al lanzarlos: [modo, nombre, qué hace]. */
  const MODES = Object.freeze({urge: [['rest', 'Baja las armas', 'Espera sin pelear'], ['go', 'Vete de aquí', 'Deja la pelea']], march: [['away', 'Lejos de ti', 'Se apartan'], ['near', 'Hacia ti', 'Se acercan'], ['left', 'A tu izquierda', 'Según los miras'], ['right', 'A tu derecha', 'Según los miras']], gaze: [['sleep', 'Dormir', 'Hasta que lo hieran o lo despierten'], ['panic', 'Asustar', 'Huye de ti'], ['sick', 'Enfermar', 'Ataca con desventaja']], grasp: [['away', 'Empujar lejos', 'Lo alejas de ti hasta 30 pies'], ['near', 'Atraer', 'Hasta 30 pies, sin pasar de tu lado'], ['up', 'Alzar', 'Queda en el aire a 30 pies y cae al soltarlo']]});
  /* Dones de monstruo: la CD sale del texto de su acción. */
  const GIFTS = Object.freeze({
    aboleth: {kind: 'thrall', name: 'Enslave', range: 30, minutes: EVER}, 'succubus-incubus': {kind: 'thrall', name: 'Charm', range: 30, only: ['humanoid'], minutes: DAY, single: true, proof: true},
    'stone-golem': {kind: 'slow', name: 'Slow', range: 10, area: 10, minutes: 1, most: 24}, dryad: {kind: 'friend', name: 'Fey Charm', range: 30, only: ['humanoid', 'beast'], minutes: DAY, single: true, proof: true},
    'vampire-vampire': {kind: 'friend', name: 'Charm', range: 30, only: ['humanoid'], minutes: DAY, proof: true}, 'vampire-bat': {kind: 'friend', name: 'Charm', range: 30, only: ['humanoid'], minutes: DAY, proof: true},
    harpy: {kind: 'lure', name: 'Luring Song', range: 300, area: 300, only: ['humanoid', 'giant'], minutes: EVER, most: 64, proof: true, song: true}
  });
  const KEY = {thrall: 'gift-thrall', friend: 'gift-friend', lure: 'gift-lure', slow: 'slow'}, MIND = ['thrall', 'friend', 'lure'], CHARM = [...MIND, 'crown', 'oath'], NOCHARM = [...CHARM, 'urge', 'march', 'dance'], LONE = ['urge', 'march', 'crown', 'dance', 'orb', 'oath'], HELD = ['eyebite', 'telekinesis'], LIFT = 30, SIZES = ['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan'], OUTSIDER = ['celestial', 'elemental', 'fey', 'fiend'], WARY = ['aberration', 'celestial', 'elemental', 'fey', 'fiend', 'undead'];
  const TYPE = {humanoid: 'humanoide', beast: 'bestia', giant: 'gigante'}, CURSES = Object.freeze([['lost-action', 'Puede perder su acción'], ['attacks', 'Te ataca con desventaja'], ['damage', '+1d8 necrótico con tus golpes'], ['ability', 'Desventaja en Fuerza']]);
  const casts = id => Object.hasOwn(SPELLS, id), at = (table, level) => { const k = Object.keys(table).map(Number).filter(n => n <= level); return table[k.length ? Math.max(...k) : Math.min(...Object.keys(table).map(Number))]; };
  const minutes = (id, level) => at(SPELLS[id].minutes, Math.max(level || 0, SPELLS[id].from)), holds = (id, level) => !(SPELLS[id].free <= level), many = (id, level) => SPELLS[id].most || (SPELLS[id].more ? Math.max(1, level - SPELLS[id].from + 1) : SPELLS[id].area ? 64 : 1), radius = (id, level) => (SPELLS[id].area || 0) + (SPELLS[id].grow || 0) * Math.max(0, level - SPELLS[id].from);
  const cache = new Map();
  function gift(actor, texts) {
    const species = actor?.bestiaryId, g = GIFTS[species]; if (!g) return null; if (cache.has(species)) return cache.get(species);
    const a = (actor.actions || []).find(x => x.originalName === g.name), [title = '', body = ''] = a && texts?.[species]?.actions?.[a.id] || [], dc = +/CD (\d+)/.exec(body)?.[1] || 0, day = /(\d+)\/día/i.exec(title), again = /recarga (\d)/i.exec(title);
    const out = a && dc ? Object.freeze({...g, key: KEY[g.kind], use: a.id, label: title.replace(/\s*\([^)]*\)/g, ''), dc, ability: 'wis', usage: day ? {kind: 'day', max: +day[1]} : again ? {kind: 'recharge', min: +again[1]} : null}) : null; cache.set(species, out); return out;
  }
  const effects = a => Object.entries(a?.warlockEffects || {}), of = (a, kind) => effects(a).find(([, e]) => e.kind === kind)?.[1] || null, away = a => !!a?.held?.exile;
  const typeOf = a => a?.warlockEffects?.polymorph?.beast && a.classId ? 'beast' : a?.creatureType || 'humanoid', sideOf = (s, id) => id === 'player' ? 'ally' : s.actors[id]?.mapParticipant?.relation || 'neutral';
  const bulk = a => Math.max(0, SIZES.indexOf(String(a?.sizeNow || (root.FHDndContent2014 || (typeof require === 'function' ? require('./fh-dnd-content-2014.js') : null))?.monsters?.[a?.bestiaryId]?.size || 'medium').toLowerCase()));
  const elven = a => !!a?.features?.race?.traits?.includes('fey-ancestry') || !!root.FHDndCreatureTraits?.get?.(a, 'fey-ancestry');
  const frail = e => e.kind === 'urge' || e.kind === 'gaze' && e.mode === 'sleep'; // se rompe con cualquier daño
  // ¿Le llega el sentido de la orden? El personaje, con sus idiomas; las criaturas, con los suyos.
  function grasps(state, id, by) { const T = root.FHDndTongues || (typeof require === 'function' ? require('./fh-dnd-tongues.js') : null); if (!T || by === 'dm') return true; if (id === 'player') return T.link(state.player, get(state, by)).hear; if (by === 'player') return T.link(state.player, get(state, id)).speak; return T.speaks(get(state, id)).some(l => T.speaks(get(state, by)).includes(l)); }
  /* Por qué no puede caer en este efecto; '' si puede. */
  function refuses(state, r, id, by, now = 0) {
    const a = get(state, id), o = get(state, by); if (!(a?.hp > 0)) return 'ya cayó'; if (a.held?.inside) return away(a) ? 'está en otro plano' : 'está fuera de alcance'; if (r.only && !r.only.includes(typeOf(a))) return 'no es ' + r.only.map(t => TYPE[t] || t).join(' ni ');
    if (a.possessed && ['thrall', 'exile'].includes(r.kind)) return 'ya tiene un espíritu dentro'; if (r.proof && a.charmProof?.[by] > now) return 'ya se resistió hace poco';
    if (LONE.includes(r.kind) && of(a, r.kind)) return r.kind === 'orb' ? 'ya está en una esfera' : 'ya cayó en ese conjuro';
    if (r.kind === 'orb' && bulk(a) > 3) return 'no cabe en la esfera'; if (r.kind === 'grasp' && bulk(a) > 4) return 'pesa demasiado';
    if (['urge', 'march', 'oath'].includes(r.kind)) { if (a.conditions?.includes('deafened')) return 'no puede oírte'; if (a.conditions?.includes('unconscious')) return 'está inconsciente'; if (r.speech && !grasps(state, id, by)) return 'no entiende tu idioma'; }
    if (r.kind === 'gaze') { if (o?.spellcasting?.concentration?.gazed?.includes(id)) return 'ya resistió tu mirada'; if (of(a, 'gaze')) return 'ya cayó bajo tu mirada'; const block = {sleep: 'unconscious', panic: 'frightened'}[r.mode]; if (r.mode === 'sleep' && elven(a) || block && a.conditionImmunities?.includes(block)) return r.mode === 'sleep' ? 'no duerme por magia' : 'no conoce el miedo'; }
    if (NOCHARM.includes(r.kind)) {
      if (a.conditionImmunities?.includes('charmed') || a.raging && a.features?.class?.subclassId === 'berserker' && a.level >= 6) return 'no se deja hechizar';
      if (['protection-from-evil-and-good', 'dispel-evil-and-good'].some(k => a.buffs?.[k]) && WARY.includes(typeOf(o))) return 'está bajo protección'; if (r.kind === 'thrall' && of(a, 'thrall')?.side === (by === 'dm' ? null : sideOf(state, by))) return 'ya obedece'; if (['friend', 'lure'].includes(r.kind) && of(a, r.kind)) return 'ya cayó en el encanto';
    } return '';
  }
  const actions = () => root.FHDndSpellActions || (typeof require === 'function' ? require('./fh-dnd-spell-actions.js') : null);
  /* Pone el efecto en una criatura; modifica el estado recibido. */
  function put(state, r, key, id, e) {
    const me = id === 'player', a = get(state, id), S = actions(), add = c => { if (!a.conditions?.includes(c) && !(a.conditionImmunities || []).includes(c)) { a.conditions = [...(a.conditions || []), c]; mark.put.push(c); } };
    S.removeWarlockEffect(a, key); if (r.kind === 'thrall') for (const [k, x] of effects(a)) if (['thrall', 'friend'].includes(x.kind)) S.removeWarlockEffect(a, k);
    const mark = {owner: e.by, actionId: e.actionId || 'free', save: r.ability, dc: e.dc, level: e.level || 0, expires: e.expires, concentrating: !!e.held, kind: r.kind, by: e.name, seen: a.hp + (a.temporaryHp || 0), put: [], ...(r.song ? {song: true} : e.tied ? {tied: true} : {}), ...(r.proof ? {proof: true} : {}), ...(e.mode ? {mode: e.mode, ...(r.kind === 'curse' ? {ability: 'str'} : {})} : {}), ...(['crown', 'grasp'].includes(r.kind) ? {fresh: true} : {})};
    if (CHARM.includes(r.kind)) add('charmed'); if (r.kind === 'gaze' && e.mode !== 'sick') add(e.mode === 'sleep' ? 'unconscious' : 'frightened'); if (r.kind === 'lure' || me && ['thrall', 'exile'].includes(r.kind)) add('incapacitated'); if ((r.kind === 'lure' || r.kind === 'exile' || me && r.kind === 'thrall') && a.spellcasting) a.spellcasting.concentration = null;
    if (r.kind === 'thrall') { mark.side = e.side; if (!me) { mark.was = a.mapParticipant.relation; a.mapParticipant.relation = e.side; } }
    if (r.kind === 'exile') { if (a.held?.conditions) a.conditions = (a.conditions || []).filter(c => !a.held.conditions.includes(c)); a.held = {by: 'exile', dc: 0, restrained: false, inside: true, ghost: true, exile: true, gap: 0, conditions: []}; }
    if (r.kind === 'grasp') { add('restrained'); if (a.held?.by === 'mind' && e.mode !== 'up') delete a.held; if (e.mode === 'up' && !a.held) a.held = {by: 'mind', aloft: LIFT, label: 'la telequinesis', dc: 0, restrained: false, inside: false, gap: 0, conditions: []}; }
    if (r.kind === 'orb') { if (a.held?.conditions) a.conditions = (a.conditions || []).filter(c => !a.held.conditions.includes(c)); a.held = {by: 'orb-' + id, dc: 0, restrained: false, inside: true, orb: true, gap: 0, conditions: []}; }
    if (r.kind !== 'curse') delete a.dodging; a.warlockEffects = {...a.warlockEffects, [key]: mark}; return state;
  }

  /* ---------- en la partida ---------- */
  function create({read, commit, combat, player, who, label, random, now, notice, free, move, texts, choices = {}, distance, loosen, puppet, stroll, shove = null, ward = () => '', nulled = () => false, inFight = () => !!read().creatureTurns}) {
    const place = id => id === 'player' ? player() : who(id)?.mapParticipant?.position, me = id => id === 'player', all = (s = read()) => [['player', s.player], ...Object.entries(s.actors)], change = f => { const n = copy(read()), r = f(n); n.revision++; commit(n); return r; };
    const sum = v => v.versus ? (v.roll + v.bonus) + ' contra ' + v.versus : v.automatic ? 'falla' : (v.roll || 0) + (v.bonus || 0) + ' contra CD ' + v.dc, title = by => by === 'player' ? read().player.name || 'tu personaje' : by === 'dm' ? 'una voluntad ajena' : label(by), motion = id => { const m = read().creatureTurns?.warlockMotion; return m?.id === id ? m : null; };
    // Pelear contra quien lo hechiza le da ventaja; un combate que apenas empieza, y sin heridas, todavía no cuenta.
    const roused = (a, r) => ['thrall', 'urge'].includes(r.kind) && !!read().creatureTurns && (read().creatureTurns.round > 1 || a.hp < a.maxHp);
    const save = (n, id, r, dc) => { const a = get(n, id); return combat.savingThrow(a, r.ability, dc, {random, magical: true, advantage: !!r.eager || roused(a, r) || (r.mind || CHARM.includes(r.kind)) && elven(a), stakes: {spellId: r.key, condition: r.kind === 'curse' || r.kind === 'slow' ? 'poisoned' : 'incapacitated'}, ...(me(id) && choices.chooseLuck ? {chooseLuck: choices.chooseLuck} : {})}); };
    // Telequinesis: tu característica de conjuros contra su Fuerza. Si empatan, no se mueve.
    const mod = (a, k) => Math.floor(((a?.abilities?.[k] ?? 10) - 10) / 2), wits = a => a?.classId && a.spellcasting?.ability ? mod(a, a.spellcasting.ability) : Math.max(...['int', 'wis', 'cha'].map(k => mod(a, k)));
    function contest(n, id, by) { const a = get(n, id), mine = combat.rollDie(20, random) + wits(get(n, by)), die = a.raging ? Math.max(combat.rollDie(20, random), combat.rollDie(20, random)) : combat.rollDie(20, random), bonus = mod(a, 'str'); return {success: die + bonus >= mine, roll: die, bonus, versus: mine}; }
    const falls = (r, id, by) => { const n = label(id), o = by === 'player' ? 'ti' : title(by), mine = by === 'player' ? 'tu' : 'la'; return me(id) ? {thrall: 'tu cuerpo obedece a ' + o, exile: 'te envía a otro plano', daze: 'la confusión te nubla la mente', slow: 'el tiempo se te vuelve lento', curse: 'te cae una maldición', friend: 'ves en ' + o + ' a una amistad y no puedes hacerle daño', lure: 'la canción te arrastra', urge: r.mode === 'go' ? 'te convence de irte de aquí' : 'te convence de bajar las armas', march: 'tus pies ya no son tuyos', crown: 'una corona de locura te ciega', dance: 'tus pies se ponen a bailar solos', gaze: {sleep: 'caes en un sueño profundo', panic: 'su mirada te llena de pánico', sick: 'su mirada te enferma'}[r.mode], grasp: {away: 'una fuerza invisible te lanza lejos', near: 'una fuerza invisible te arrastra', up: 'una fuerza invisible te alza por los aires'}[r.mode], orb: 'quedas dentro de una esfera que nada atraviesa', oath: 'quedas atado a un juramento'}[r.kind]
      : {thrall: by === 'player' ? n + ' te obedece' : n + ' obedece a ' + o, exile: n + ' desaparece del mundo', daze: n + ' cae en la confusión', slow: n + ' se mueve con lentitud', curse: n + ' carga con ' + mine + ' maldición', friend: by === 'player' ? n + ' te ve como una amistad' : n + ' ve en ' + o + ' a una amistad', lure: n + ' camina hacia la canción', urge: n + (r.mode === 'go' ? ' decide marcharse' : ' baja las armas'), march: n + ' ya no manda en sus pies', crown: n + ' lleva la corona de la locura', dance: n + ' se pone a bailar sin parar', gaze: n + {sleep: ' se duerme', panic: ' huye con pánico', sick: ' enferma'}[r.mode], grasp: n + {away: ' sale despedido', near: ' es arrastrado', up: ' queda suspendido en el aire'}[r.mode], orb: n + ' queda dentro de la esfera', oath: n + ' queda atado a tu orden'}[r.kind]; };
    /* Lanza el efecto sobre varios. Quien llama ya pagó acción y espacio. Devuelve {text, hit, missed}. */
    function cast({by, spell = null, rule = null, targets, level = 0, dc, actionId = null, mode = null, sure = false, side = null, again = false}) {
      const r = {...(rule || {...SPELLS[spell], key: spell}), ...(mode ? {mode} : {})}, key = r.key, t = now(), firm = [], moved = {}, long = spell ? minutes(spell, level) : r.minutes, held = !!spell && by !== 'dm' && holds(spell, level), hit = [], missed = [], bits = [], name = title(by);
      change(n => {
        const o = get(n, by), mySide = side || (by === 'dm' ? null : sideOf(n, by)), was = o?.spellcasting?.concentration, until = again && was ? was.expires : t + long;
        for (const id of targets) {
          const no = refuses(n, r, id, by, t) || (spell ? ward(by, id, spell) : ''); if (no) { missed.push(id); bits.push(me(id) ? 'a ti no te afecta' : label(id) + ' ' + no); continue; } const plain = sure || r.kind === 'dance' || ['grasp', 'orb'].includes(r.kind) && by !== 'dm' && sideOf(n, id) === sideOf(n, by), v = plain ? {success: false} : r.contest ? contest(n, id, by) : save(n, id, r, dc), text = plain ? '' : ' (' + sum(v) + (v.legendaryUsed ? ', resistencia legendaria' : '') + ')';
          if (v.success) { missed.push(id); firm.push(id); if (r.proof) get(n, id).charmProof = {...get(n, id).charmProof, [by]: t + DAY}; bits.push((me(id) ? 'te resistes' : label(id) + ' se resiste') + text); continue; }
          moved[id] = bits.length; bits.push(falls(r, id, by) + text); put(n, r, key, id, {by, name, actionId, dc, level, held, tied: !spell && r.minutes > 1, mode, side: mySide || (sideOf(n, id) === 'hostile' ? 'ally' : 'hostile'), expires: r.kind === 'grasp' && !inFight() ? t + .2 : until}); hit.push(id);
        }
        // Lo que se sostiene con concentración queda atado a sus víctimas; si nadie cayó, no hay nada que sostener.
        const eye = r.kind === 'gaze' || r.kind === 'grasp';
        if (held && o) o.spellcasting = {...o.spellcasting, concentration: hit.length || eye ? {...(was?.actionId === actionId ? was : {spellId: spell, duration: 'Up to ' + long + ' minutes'}), actionId, targets: [...new Set([...(again ? was?.targets || [] : []), ...hit])], expires: until, remainingSeconds: Math.max(6, Math.round((until - t) * 60)), control: true, ...(r.kind === 'gaze' ? {gazed: [...(again && was?.gazed || []), ...firm]} : {})} : null}; else if (spell && by === 'player' && o?.spellcasting?.concentration?.actionId === actionId && actionId) o.spellcasting.concentration = null;
      });
      if (r.kind === 'exile' || r.kind === 'orb') for (const id of hit) loosen?.(id);
      if (r.kind === 'grasp' && mode !== 'up') for (const id of hit) { const a = place(by), b = place(id); if (!a || !b || !shove) continue; const far = distance(a, b), out = Math.atan2(b.z - a.z, b.x - a.x), feet = shove(id, mode === 'near' ? out + Math.PI : out, mode === 'near' ? Math.min(LIFT, Math.max(0, far - 5)) : LIFT); if (feet) bits[moved[id]] += ' ' + Math.round(feet) + ' pies'; }
      remember(); return {text: bits.join('; '), hit, missed};
    }
    const seen = new Map(); function remember() { seen.clear(); for (const [id, a] of all()) for (const [k, e] of effects(a)) if (e.kind) seen.set(id + '|' + k, {id, kind: e.kind, by: e.owner, name: e.by, mode: e.mode}); }
    const lift = (n, id, key) => { const a = get(n, id), e = a?.warlockEffects?.[key]; if (!e) return; if (e.proof) a.charmProof = {...a.charmProof, [e.owner]: now() + DAY}; actions().removeWarlockEffect(a, key); };
    const ENDS = {thrall: id => me(id) ? 'Recuperas el mando de tu cuerpo.' : label(id) + ' recupera su voluntad.', friend: (id, x) => me(id) ? 'Se rompe el encanto: ya puedes atacar a ' + x.name + '.' : label(id) + ' ya no confía en ' + x.name + '.', lure: id => me(id) ? 'Dejas de oír la canción.' : label(id) + ' deja de oír la canción.', slow: id => me(id) ? 'Vuelves a moverte a tu ritmo.' : label(id) + ' recupera su ritmo.', daze: id => me(id) ? 'Se te aclara la mente.' : label(id) + ' recupera la cordura.', curse: id => me(id) ? 'La maldición se levanta.' : label(id) + ' se libra de la maldición.',
      urge: (id, x) => me(id) ? 'Sacudes la cabeza: eso no era lo que querías.' : label(id) + ' deja de hacer' + (x.by === 'player' ? 'te' : 'le') + ' caso' + (x.by === 'player' ? '.' : ' a ' + x.name + '.'), march: id => me(id) ? 'Vuelves a mandar en tus pies.' : label(id) + ' vuelve a mandar en sus pies.', crown: id => me(id) ? 'Se te cae la corona.' : label(id) + ' se libra de la corona.', dance: id => me(id) ? 'Dejas de bailar.' : label(id) + ' deja de bailar.', gaze: (id, x) => me(id) ? 'Te recuperas de la mirada.' : label(id) + (x.mode === 'sleep' ? ' despierta.' : ' se recupera de la mirada.'),
      grasp: id => me(id) ? 'La fuerza invisible te suelta.' : label(id) + ' queda libre de la telequinesis.', orb: id => me(id) ? 'La esfera se deshace a tu alrededor.' : 'La esfera se deshace y ' + label(id) + ' queda libre.', oath: id => label(id) + ' queda libre de su juramento.'};
    // Un sitio libre lo más cerca posible de donde estaba.
    function spot(id) { const p = place(id); if (!p) return null; const open = q => !!free(id, q); if (open(p)) return null; for (const r of [1.2, 1.8, 2.6, 3.6, 5]) for (let k = 0; k < 12; k++) { const q = {floor: p.floor, x: p.x + Math.cos(k * Math.PI / 6) * r, z: p.z + Math.sin(k * Math.PI / 6) * r}; if (open(q)) return q; } return null; }
    /* Repite salvaciones por el daño recibido, trae de vuelta a los desterrados y suelta lo que ya nadie sostiene. */
    function sweep() {
      const s0 = read();
      for (const [id, a] of all(s0)) for (const [key, e] of effects(a)) {
        if (!MIND.includes(e.kind) && !frail(e) || !(a.hp > 0)) continue; const total = a.hp + (a.temporaryHp || 0); if (total === e.seen) continue;
        change(n => { const x = get(n, id), y = x.warlockEffects?.[key]; if (!y) return; y.seen = total; if (total > e.seen) return; if (frail(e)) return lift(n, id, key); const v = save(n, id, {kind: 'hurt', key, ability: 'wis', mind: true}, e.dc); if (v.success) lift(n, id, key); else if (inFight()) notice((me(id) ? 'El golpe no basta para despertarte (' : label(id) + ' sigue bajo el influjo (') + sum(v) + ').', 2200); });
      }
      // Fuera de combate nadie sigue sujeto por la mente: se suelta al momento.
      if (!inFight() && all().some(([, a]) => of(a, 'grasp')?.expires > now() + .2)) change(n => { for (const [, a] of all(n)) { const e = of(a, 'grasp'); if (e) e.expires = now() + .1; } });
      // Con todos los tuyos caídos, el enemigo que te sacó del mundo deja de sostenerte allí.
      const s = read(), ex = of(s.player, 'exile'); if (ex && !['player', 'dm'].includes(ex.owner) && !Object.values(s.actors).some(a => a.hp > 0 && a.mapParticipant?.relation === 'ally' && !away(a))) change(n => lift(n, 'player', 'banishment'));
      for (const [id, a] of all()) if (a.held?.orb && !of(a, 'orb')) change(n => { delete get(n, id).held; });
      for (const [id, a] of all()) if (away(a) && !of(a, 'exile') && !a.held.gone) {
        change(n => { delete get(n, id).held; }); if (!(a.hp > 0)) continue; const to = spot(id); if (to) move(id, to); notice(me(id) ? 'Vuelves al mundo, donde estabas.' : label(id) + ' vuelve al mundo.', 3000);
      }
      for (const [, o] of all()) { const c = o.spellcasting?.concentration; if (c?.control && !HELD.includes(c.spellId) && !all().some(([, a]) => effects(a).some(([, e]) => e.actionId === c.actionId))) { change(n => { for (const [, x] of all(n)) if (x.spellcasting?.concentration?.actionId === c.actionId) x.spellcasting.concentration = null; }); break; } }
      const live = new Set(all().flatMap(([id, a]) => effects(a).map(([k]) => id + '|' + k))); for (const [k, x] of seen) if (!live.has(k) && get(read(), x.id)?.hp > 0 && ENDS[x.kind]) notice(ENDS[x.kind](x.id, x), 2800); remember();
    }
    const busy = () => seen.size > 0 || all().some(([, a]) => away(a) || effects(a).some(([, e]) => e.kind));
    /* Fin del turno: quien oye la canción, lleva la corona, enferma o acaba de caminar a la fuerza repite la salvación. También el personaje dominado o convencido, con ventaja desde la segunda. */
    const STILL = {lure: 'La canción te sigue llamando (', thrall: 'Tu cuerpo sigue sin obedecerte (', urge: 'Te sigue pareciendo buena idea (', gaze: 'La mirada te sigue pesando (', crown: 'La corona sigue en tu cabeza (', march: 'Tus pies siguen sin obedecerte ('};
    const tries = (id, e) => ['lure', 'crown'].includes(e.kind) || e.kind === 'march' && e.moved || e.kind === 'gaze' && (e.mode === 'sick' || me(id)) || me(id) && ['thrall', 'urge'].includes(e.kind);
    function end(id) {
      const a = get(read(), id); if (a?.hp > 0) for (const [key, e] of effects(a)) if (tries(id, e)) change(n => { const v = save(n, id, {kind: 'end', key, ability: 'wis', mind: CHARM.includes(e.kind), eager: ['thrall', 'urge'].includes(e.kind) && e.tries > 0}, e.dc), x = get(n, id).warlockEffects[key]; if (v.success) lift(n, id, key); else { if (me(id)) x.tries = (x.tries || 0) + 1; delete x.moved; } if (!v.success && me(id)) notice(STILL[e.kind] + sum(v) + ').', 2400); });
      // La corona pide la acción de quien la puso en cada turno siguiente; si no, se cae.
      for (const [k, x] of all()) for (const [key, e] of effects(x)) if (['crown', 'grasp'].includes(e.kind) && e.owner === id) change(n => { const y = get(n, k).warlockEffects[key]; if (y.fresh || y.kept) { delete y.fresh; delete y.kept; } else lift(n, k, key); });
    }
    // A quién golpea quien lleva la corona: primero a un enemigo de quien la puso, el más herido de los que tiene al lado.
    function beside(id) { const e = of(get(read(), id), 'crown'), here = place(id), s = read(); if (!e || !here) return null; const side = sideOf(s, e.owner); return all(s).filter(([k, a]) => k !== id && k !== e.owner && a.hp > 0 && !a.held?.inside && place(k) && distance(here, place(k)) <= 5.5).map(([k, a]) => ({k, foe: sideOf(s, k) !== side && !me(k), hp: a.hp})).filter(x => x.foe).sort((x, y) => x.hp - y.hp)[0]?.k || null; }
    /* ¿Pierde el mando de su turno? '' | 'exile' | 'thrall' | 'lure' | 'urge' | 'panic' | 'march' | 'crown' | 'daze' */
    function lost(id = 'player') { const a = get(read(), id); if (!(a?.hp > 0)) return ''; if (away(a)) return 'exile'; if (!me(id) && a.held?.orb) return 'orb'; if (nulled(id)) return ''; if (me(id) && of(a, 'thrall')) return 'thrall'; if (of(a, 'lure')) return 'lure'; if (of(a, 'urge')) return 'urge'; const g = of(a, 'gaze'); if (g?.mode === 'panic') return 'panic'; if (!me(id)) { if (of(a, 'march')?.pending) return 'march'; if (of(a, 'crown') && beside(id)) return 'crown'; } const m = motion(id); return m && m.kind !== 'normal' ? 'daze' : ''; }
    // Camina sin rumbo en la dirección del d8.
    function wander(id, direction) { const a = get(read(), id), step = .5; let left = Math.max(0, combat.movementSpeed(a)) * FT, walked = 0; const w = (direction - 1) * Math.PI / 4; for (let i = 0; i < 60 && left > .05; i++) { const p = place(id), k = Math.min(step, left), q = {floor: p.floor, x: p.x + Math.cos(w) * k, z: p.z + Math.sin(w) * k}; if (!free(id, q)) break; move(id, q); left -= k; walked += k; } return Math.round(walked / FT / 5) * 5; }
    // El personaje se aleja de quien le habló, por donde haya sitio.
    function run(by) { const o = place(by), p = read().player, step = .75; let left = Math.max(0, combat.movementSpeed(p)) * FT, walked = 0; for (let i = 0; i < 40 && left > .05; i++) { const at0 = place('player'), k = Math.min(step, left), far = q => o ? Math.hypot(q.x - o.x, q.z - o.z) : 0; let best = null; for (let j = 0; j < 16; j++) { const q = {floor: at0.floor, x: at0.x + Math.cos(j * Math.PI / 8) * k, z: at0.z + Math.sin(j * Math.PI / 8) * k}; if (far(q) > far(at0) + k * .3 && (!best || far(q) > far(best)) && free('player', q)) best = q; } if (!best) break; move('player', best); left -= k; walked += k; } return Math.round(walked / FT / 5) * 5; }
    const mates = () => Object.values(read().actors).some(a => a.hp > 0 && a.mapParticipant?.relation === 'ally' && !away(a));
    /* El turno del personaje cuando no manda en su cuerpo. */
    function body() {
      const p = read().player, how = lost(), lines = []; if (!how || how === 'exile') return null; const limp = p.conditions?.some(c => ['unconscious', 'paralyzed', 'petrified', 'stunned'].includes(c)), e = of(p, how === 'daze' ? 'none' : how), m = motion('player');
      if (how === 'thrall') { if (limp || !mates()) lines.push(e.by + ' te ordena quedarte quieto'); else lines.push(e.by + ' mueve tu cuerpo: ' + (puppet(e.side).join(', ') || 'no encuentra a quién atacar')); }
      else if (how === 'urge' && e.mode !== 'go') lines.push('bajas las armas y esperas');
      else if (how === 'urge' || how === 'panic') { const ft = limp ? 0 : run(of(p, how === 'urge' ? 'urge' : 'gaze').owner); lines.push((how === 'urge' ? 'te vas de aquí' : 'huyes con pánico') + (ft ? ' (' + ft + ' pies)' : ', pero no hay por dónde')); }
      else if (how === 'lure') { if (!limp && stroll?.('player', e.owner)) lines.push('caminas hacia la canción'); else lines.push('escuchas la canción sin poder hacer nada'); }
      else if (m.kind === 'random-move') { const ft = wander('player', m.direction); lines.push(ft ? 'la confusión te lleva ' + ft + ' pies sin rumbo' : 'en plena confusión, chocas con algo y no avanzas'); } else if (m.kind === 'random-melee' && m.targetId) lines.push('en plena confusión, ' + (puppet(null, m.targetId).map(t => 'tu cuerpo ' + t).join(', ') || 'golpeas al aire')); else lines.push('la confusión te deja sin hacer nada');
      const text = lines.join(', '), out = text[0].toUpperCase() + text.slice(1) + '.'; notice(out, 3800); return {text: out};
    }
    // Se acabó la pelea: los enemigos sueltan a los tuyos. Lo que tú sostienes sigue hasta que caduque.
    function calm() { const s = read(); if (!all(s).some(([id, a]) => effects(a).some(([, e]) => e.kind && e.owner !== 'player' && (me(id) || a.mapParticipant?.relation !== 'neutral')))) return; change(n => { for (const [id, a] of all(n)) for (const [k, e] of effects(a)) if (e.kind && e.owner !== 'player') actions().removeWarlockEffect(get(n, id), k); }); for (const [id, a] of all()) if (away(a) && !of(a, 'exile') && !a.held.gone) change(n => { delete get(n, id).held; }); remember(); }
    const list = kind => all().filter(([, a]) => of(a, kind)).map(([id]) => id), thralls = () => Object.entries(read().actors).filter(([, a]) => a.hp > 0 && of(a, 'thrall')?.was === 'hostile').map(([id]) => id);
    // Los enemigos que te obedecen cuando ya no queda nadie más: se rinden y dejan de pelear.
    function settle() { const ids = thralls(); if (!ids.length) return ids; change(n => { for (const id of ids) { lift(n, id, effects(n.actors[id]).find(([, e]) => e.kind === 'thrall')[0]); n.actors[id].mapParticipant.relation = 'neutral'; } }); remember(); return ids; }
    // Los que te hicieron caso: cuando ya no queda nadie más peleando, los de «baja las armas» se rinden y los de «vete» se van.
    const yielded = ids => ids.length > 0 && ids.every(id => { const e = of(who(id), 'urge'); return !!e && ['player', 'dm'].includes(e.owner); });
    function quit(ids) { const out = {stay: [], left: []}; for (const id of ids) out[of(who(id), 'urge')?.mode === 'go' ? 'left' : 'stay'].push(id); change(n => { for (const id of ids) { lift(n, id, effects(n.actors[id]).find(([, e]) => e.kind === 'urge')[0]); n.actors[id].mapParticipant.relation = 'neutral'; } }); remember(); return out; }
    // A quien ya no pelea, o duerme, se le deja en paz mientras haya otros.
    const spared = id => effects(get(read(), id)).some(([, e]) => frail(e));
    /* ---------- lo que hace quien lanzó el conjuro en sus turnos siguientes ---------- */
    const mineOf = (kind, by = 'player') => all().filter(([, a]) => effects(a).some(([, e]) => e.kind === kind && e.owner === by)).map(([id]) => id), spend = (n, id, what) => { const t = n.creatureTurns; if (t) t[what] = [...new Set([...(t[what] || []), id])]; };
    // Compulsión: rumbo de esta ronda, visto desde quien lanza hacia ellos. Cuesta la acción adicional.
    function steer(way, by = 'player') {
      const ids = mineOf('march', by), o = place(by), pts = ids.map(place).filter(Boolean); if (!ids.length || !o) return ''; const c = pts.reduce((m, p) => ({x: m.x + p.x / pts.length, z: m.z + p.z / pts.length}), {x: 0, z: 0}), out = Math.atan2(c.z - o.z, c.x - o.x), heading = out + {away: 0, near: Math.PI, left: -Math.PI / 2, right: Math.PI / 2}[way];
      change(n => { spend(n, by, 'bonusActionsUsed'); for (const id of ids) { const e = of(get(n, id), 'march'); e.heading = Math.round(heading * 1e4) / 1e4; e.pending = true; delete e.moved; } }); return ids.map(label).join(', ') + (ids.length > 1 ? ' caminarán ' : ' caminará ') + {away: 'lejos de ti', near: 'hacia ti', left: 'a tu izquierda', right: 'a tu derecha'}[way];
    }
    function marched(id) { change(n => { const e = of(get(n, id), 'march'); if (e) { e.pending = false; e.moved = true; } }); }
    const crown = (by = 'player') => { const id = mineOf('crown', by)[0], e = id && of(get(read(), id), 'crown'); return e ? {id, due: !e.fresh && !e.kept} : null; };
    function keepCrown(by = 'player') { const c = crown(by); if (!c) return ''; change(n => { spend(n, by, 'actionsUsed'); of(get(n, c.id), 'crown').kept = true; }); return 'Mantienes la corona sobre ' + label(c.id); }
    // Con su acción, quien baila intenta parar.
    function stand(id) { let v = null; change(n => { spend(n, id, 'actionsUsed'); const e = of(get(n, id), 'dance'); if (!e) return; v = save(n, id, {kind: 'end', key: 'irresistible-dance', ability: 'wis', mind: true}, e.dc); if (v.success) lift(n, id, 'irresistible-dance'); }); return v ? {ok: v.success, text: sum(v)} : null; }
    function wake(id) { change(n => { for (const [k, e] of effects(get(n, id))) if (e.kind === 'gaze' && e.mode === 'sleep') lift(n, id, k); }); }
    const departed = () => Object.entries(read().actors).filter(([, a]) => a.held?.gone).map(([id]) => id), banished = () => Object.entries(read().actors).filter(([, a]) => away(a) && a.hp > 0 && a.mapParticipant?.relation === 'hostile').map(([id]) => id);
    // Sin más enemigos a la vista, deja pasar lo que queda del destierro.
    function pass() { change(n => { for (const a of Object.values(n.actors)) { const e = of(a, 'exile'); if (e) e.expires = now(); } }); sweep(); }
    /* Disipar magia o Quitar maldición. Devuelve el texto. */
    const undoable = (id, spell) => effects(get(read(), id)).filter(([k, e]) => casts(k) && e.kind && e.kind !== 'exile' && !e.tied && (spell !== 'remove-curse' || e.kind === 'curse' || e.kind === 'oath')).map(([k]) => k);
    function undo(id, spell, level, bonus) { const out = []; for (const k of undoable(id, spell)) { const e = get(read(), id).warlockEffects[k], lv = Math.max(e.level || 0, SPELLS[k].from), roll = spell === 'remove-curse' || lv <= level ? null : combat.rollDie(20, random) + bonus, ok = roll === null || roll >= 10 + lv; if (ok) change(n => lift(n, id, k)); out.push(ok ? 'se deshace' + (roll === null ? '' : ' (' + roll + ' contra CD ' + (10 + lv) + ')') : 'no cede (' + roll + ' contra CD ' + (10 + lv) + ')'); } return out.join(', '); }
    function clear(id) { change(n => { for (const [k, e] of effects(get(n, id))) if (e.kind) lift(n, id, k); }); sweep(); }
    /* ---------- cuánto le conviene a la IA ---------- */
    function plays(id, rows, {me: self, foes, friends = [], punch, speed = 0}) {
      const s = read(), out = [], gap = f => distance(self, f), live = foes.filter(f => f.hp > 0 && f.visible !== false), here = place(id);
      for (const row of rows) {
        const r = row.rule, dc = row.dc, ok = f => !refuses(s, r, f.id, id, now()), fail = f => { const p = Math.max(.05, Math.min(.95, (dc - 1 - (f.saves?.[r.ability] || 0)) / 20)); return roused(get(s, f.id), r) || CHARM.includes(r.kind) && elven(get(s, f.id)) ? p * p : p; }, push = (value, f, hits, approach = null) => out.push({value: value - (row.cost || 0) * 1.1, row, targetId: f.id, hits, approach}), hit = f => punch(f.id), crowd = live.length > 1;
        if (r.kind === 'orb' || r.kind === 'oath') continue; if (r.single && all(s).some(([, a]) => effects(a).some(([, e]) => e.owner === id && e.kind === r.kind))) continue; const near = live.filter(f => gap(f) <= row.range + (r.kind === 'curse' || row.range <= 10 ? speed : 0) && ok(f)); if (!near.length) continue; const pick = score => { const best = near.map(f => ({f, v: score(f)})).sort((a, b) => b.v - a.v)[0]; push(best.v, best.f, [best.f.id], gap(best.f) > row.range ? Math.max(3, row.range - 1) : null); };
        if (r.kind === 'urge') { const from = out.length; pick(f => fail(f) * (crowd ? hit(f) * 2 + 8 : hit(f) * .8)); for (const p of out.slice(from)) p.mode = crowd ? 'rest' : 'go'; }
        else if (r.kind === 'thrall') pick(f => fail(f) * (hit(f) * 2.5 + (crowd ? 12 : 2)) * (f.id === 'player' && !crowd ? .6 : 1));
        else if (r.kind === 'exile') { if (crowd) pick(f => fail(f) * (hit(f) * 3 + Math.min(80, f.hp) * .15)); }
        else if (r.kind === 'grasp') { const melee = !!self.strikes?.some(x => !x.ranged), from = out.length, able = f => !of(get(s, f.id), 'grasp') && !get(s, f.id).held; if (near.some(able)) pick(f => !able(f) ? -9 : Math.max(.1, Math.min(.9, .5 + (wits(who(id)) - mod(get(s, f.id), 'str')) / 20)) * (hit(f) * 1.1 + 12)); for (const p of out.slice(from)) p.mode = melee && gap(live.find(f => f.id === p.targetId)) > 10 ? 'near' : 'up'; }
        else if (r.kind === 'curse') pick(f => fail(f) * (hit(f) * 1.4 + 3)); else if (r.kind === 'friend') pick(f => fail(f) * (hit(f) * 1.3 + 5));
        else if (r.kind === 'lure') { const v = near.reduce((n, f) => n + fail(f) * (hit(f) * 2 + 5), 0); push(v, near[0], near.map(f => f.id)); }
        else for (const aim of near) {
          const size = row.radius * FT + .3, center = row.self ? here : aim, inside = f => Math.hypot(f.x - center.x, f.z - center.z) <= size, worth = r.kind === 'daze' ? 1.9 : 1.1, caught = near.filter(inside).slice(0, r.most || 64); if (!caught.length || r.kind === 'daze' && inside(here)) continue;
          const harm = r.kind === 'daze' ? friends.filter(f => f.hp > 0 && inside(f)).reduce((n, f) => n + fail(f) * hit(f) * 2.4, 0) : 0; push(caught.reduce((n, f) => n + (get(s, f.id).warlockEffects?.[r.key] ? 0 : fail(f) * (hit(f) * worth + 2)), 0) - harm, aim, caught.map(f => f.id).concat(r.kind === 'daze' ? friends.filter(f => f.hp > 0 && inside(f)).map(f => f.id) : []), row.self && gap(aim) > row.range ? Math.max(3, row.range - 2) : null);
        }
      } return out.filter(p => p.value > 2);
    }
    // El juramento de Geas: quien se siente fuerte lo rompe y paga 5d10 una vez al día; los demás no te tocan.
    const sworn = id => { const e = of(get(read(), id), 'oath'); return e && !(e.struck > now() - DAY) ? e : null; };
    function defy(id) { const e = sworn(id), a = get(read(), id), key = e && effects(a).find(([, x]) => x.kind === 'oath')[0]; if (!e || sideOf(read(), id) === sideOf(read(), e.owner) || a.hp <= 35) return ''; let hurt = 0; change(n => { const b = get(n, id), d = combat.resolveTurnDamage(n, id, [{type: 'psychic', amount: combat.rollDamage(5, 10, 0, {random})}], {magical: true, spell: true, random, now: now()}); combat.copyDamageResult(b, d); hurt = d.damage; if (b.warlockEffects?.[key]) b.warlockEffects[key].struck = now(); }); return 'rompe su juramento y le duele (' + hurt + ' PG)'; }
    const charmed = (id, foe) => { const a = get(read(), id), e = of(a, 'friend'); return !!e && e.owner === foe || sworn(id)?.owner === foe; };
    return Object.freeze({defy, sworn, cast, sweep, busy, end, lost, body, wander, calm, list, thralls, settle, departed, banished, pass, undo, undoable, clear, plays, charmed, motion, yielded, quit, spared, steer, marched, crown, keepCrown, stand, wake, beside, mineOf, gift: id => gift(who(id), texts()), refuses: (key, id, by, mode) => refuses(read(), {...SPELLS[key], ...(mode ? {mode} : {})}, id, by, now()) || (by === 'dm' ? '' : ward(by, id, key)), effects: id => effects(get(read(), id)).filter(([, e]) => e.kind)});
  }
  return Object.freeze({SPELLS, GIFTS, CURSES, MODES, OUTSIDER, KEYS: Object.freeze([...Object.keys(SPELLS), ...Object.values(KEY)]), casts, minutes, holds, many, radius, gift, effects, of, away, refuses, put, create});
});
