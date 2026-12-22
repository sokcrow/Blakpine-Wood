/* Blakpine Wood — conjuros que mandan sobre otra criatura (5e 2014). Exclusivo del modo D&D.
 *
 * Dominar bestia, persona y monstruo; Confusión; Destierro; Ralentizar; Lanzar maldición; y los dones parecidos de los
 * monstruos (Esclavizar, Hechizar, Encanto feérico, Canción tentadora). Cada efecto vive en la pieza que ya usaba el
 * brujo, actor.warlockEffects[clave] = {owner, actionId, dc, expires, concentrating, kind…}: así caduca, se guarda y cae
 * con la concentración de quien lo lanzó sin código aparte.
 *
 * kind: thrall cambia de bando (side/was) · exile sale del mapa (held.exile) · daze actúa al azar · slow · curse ·
 *       friend no puede dañar a quien lo hechizó · lure camina hacia la canción. */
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
    'bestow-curse': {kind: 'curse', ability: 'wis', range: 5, from: 3, minutes: {3: 1, 4: 10, 5: 480, 7: DAY, 9: EVER}, free: 5}
  });
  /* Dones de monstruo: la CD sale del texto de su acción. */
  const GIFTS = Object.freeze({
    aboleth: {kind: 'thrall', name: 'Enslave', range: 30, minutes: EVER}, 'succubus-incubus': {kind: 'thrall', name: 'Charm', range: 30, only: ['humanoid'], minutes: DAY, single: true, proof: true},
    'stone-golem': {kind: 'slow', name: 'Slow', range: 10, area: 10, minutes: 1, most: 24}, dryad: {kind: 'friend', name: 'Fey Charm', range: 30, only: ['humanoid', 'beast'], minutes: DAY, single: true, proof: true},
    'vampire-vampire': {kind: 'friend', name: 'Charm', range: 30, only: ['humanoid'], minutes: DAY, proof: true}, 'vampire-bat': {kind: 'friend', name: 'Charm', range: 30, only: ['humanoid'], minutes: DAY, proof: true},
    harpy: {kind: 'lure', name: 'Luring Song', range: 300, area: 300, only: ['humanoid', 'giant'], minutes: EVER, most: 64, proof: true, song: true}
  });
  const KEY = {thrall: 'gift-thrall', friend: 'gift-friend', lure: 'gift-lure', slow: 'slow'}, MIND = ['thrall', 'friend', 'lure'], OUTSIDER = ['celestial', 'elemental', 'fey', 'fiend'], WARY = ['aberration', 'celestial', 'elemental', 'fey', 'fiend', 'undead'];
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
  const elven = a => !!a?.features?.race?.traits?.includes('fey-ancestry') || !!root.FHDndCreatureTraits?.get?.(a, 'fey-ancestry');
  /* Por qué no puede caer en este efecto; '' si puede. */
  function refuses(state, r, id, by, now = 0) {
    const a = get(state, id), o = get(state, by); if (!(a?.hp > 0)) return 'ya cayó'; if (a.held?.inside) return away(a) ? 'está en otro plano' : 'está fuera de alcance'; if (r.only && !r.only.includes(typeOf(a))) return 'no es ' + r.only.map(t => TYPE[t] || t).join(' ni ');
    if (a.possessed && ['thrall', 'exile'].includes(r.kind)) return 'ya tiene un espíritu dentro'; if (r.proof && a.charmProof?.[by] > now) return 'ya se resistió hace poco';
    if (MIND.includes(r.kind)) {
      if (a.conditionImmunities?.includes('charmed') || a.raging && a.features?.class?.subclassId === 'berserker' && a.level >= 6) return 'no se deja hechizar';
      if (['protection-from-evil-and-good', 'dispel-evil-and-good'].some(k => a.buffs?.[k]) && WARY.includes(typeOf(o))) return 'está bajo protección'; if (r.kind === 'thrall' && of(a, 'thrall')?.side === (by === 'dm' ? null : sideOf(state, by))) return 'ya obedece'; if (r.kind !== 'thrall' && effects(a).some(([, e]) => e.kind === r.kind)) return 'ya cayó en el encanto';
    } return '';
  }
  const actions = () => root.FHDndSpellActions || (typeof require === 'function' ? require('./fh-dnd-spell-actions.js') : null);
  /* Pone el efecto en una criatura; modifica el estado recibido. */
  function put(state, r, key, id, e) {
    const me = id === 'player', a = get(state, id), S = actions(), add = c => { if (!a.conditions?.includes(c) && !(a.conditionImmunities || []).includes(c)) { a.conditions = [...(a.conditions || []), c]; mark.put.push(c); } };
    S.removeWarlockEffect(a, key); if (r.kind === 'thrall') for (const [k, x] of effects(a)) if (['thrall', 'friend'].includes(x.kind)) S.removeWarlockEffect(a, k);
    const mark = {owner: e.by, actionId: e.actionId || 'free', save: r.ability, dc: e.dc, level: e.level || 0, expires: e.expires, concentrating: !!e.held, kind: r.kind, by: e.name, seen: a.hp + (a.temporaryHp || 0), put: [], ...(r.song ? {song: true} : e.tied ? {tied: true} : {}), ...(r.proof ? {proof: true} : {}), ...(e.mode ? {mode: e.mode, ability: 'str'} : {})};
    if (MIND.includes(r.kind)) add('charmed'); if (r.kind === 'lure' || me && ['thrall', 'exile'].includes(r.kind)) add('incapacitated'); if ((r.kind === 'lure' || r.kind === 'exile' || me && r.kind === 'thrall') && a.spellcasting) a.spellcasting.concentration = null;
    if (r.kind === 'thrall') { mark.side = e.side; if (!me) { mark.was = a.mapParticipant.relation; a.mapParticipant.relation = e.side; } }
    if (r.kind === 'exile') { if (a.held?.conditions) a.conditions = (a.conditions || []).filter(c => !a.held.conditions.includes(c)); a.held = {by: 'exile', dc: 0, restrained: false, inside: true, ghost: true, exile: true, gap: 0, conditions: []}; }
    if (r.kind !== 'curse') delete a.dodging; a.warlockEffects = {...a.warlockEffects, [key]: mark}; return state;
  }

  /* ---------- en la partida ---------- */
  function create({read, commit, combat, player, who, label, random, now, notice, free, move, texts, choices = {}, distance, loosen, puppet, stroll, inFight = () => !!read().creatureTurns}) {
    const place = id => id === 'player' ? player() : who(id)?.mapParticipant?.position, me = id => id === 'player', all = (s = read()) => [['player', s.player], ...Object.entries(s.actors)], change = f => { const n = copy(read()), r = f(n); n.revision++; commit(n); return r; };
    const sum = v => v.automatic ? 'falla' : (v.roll || 0) + (v.bonus || 0) + ' contra CD ' + v.dc, title = by => by === 'player' ? read().player.name || 'tu personaje' : by === 'dm' ? 'una voluntad ajena' : label(by), motion = id => { const m = read().creatureTurns?.warlockMotion; return m?.id === id ? m : null; };
    // Pelear contra quien lo hechiza le da ventaja; un combate que apenas empieza, y sin heridas, todavía no cuenta.
    const roused = (a, r) => r.kind === 'thrall' && !!read().creatureTurns && (read().creatureTurns.round > 1 || a.hp < a.maxHp);
    const save = (n, id, r, dc) => { const a = get(n, id); return combat.savingThrow(a, r.ability, dc, {random, magical: true, advantage: !!r.eager || roused(a, r) || (r.mind || MIND.includes(r.kind)) && elven(a), stakes: {spellId: r.key, condition: r.kind === 'curse' || r.kind === 'slow' ? 'poisoned' : 'incapacitated'}, ...(me(id) && choices.chooseLuck ? {chooseLuck: choices.chooseLuck} : {})}); };
    const falls = (r, id, by) => { const n = label(id), o = by === 'player' ? 'ti' : title(by), mine = by === 'player' ? 'tu' : 'la'; return me(id) ? {thrall: 'tu cuerpo obedece a ' + o, exile: 'te envía a otro plano', daze: 'la confusión te nubla la mente', slow: 'el tiempo se te vuelve lento', curse: 'te cae una maldición', friend: 'ves en ' + o + ' a una amistad y no puedes hacerle daño', lure: 'la canción te arrastra'}[r.kind]
      : {thrall: by === 'player' ? n + ' te obedece' : n + ' obedece a ' + o, exile: n + ' desaparece del mundo', daze: n + ' cae en la confusión', slow: n + ' se mueve con lentitud', curse: n + ' carga con ' + mine + ' maldición', friend: by === 'player' ? n + ' te ve como una amistad' : n + ' ve en ' + o + ' a una amistad', lure: n + ' camina hacia la canción'}[r.kind]; };
    /* Lanza el efecto sobre varios. Quien llama ya pagó acción y espacio. Devuelve {text, hit, missed}. */
    function cast({by, spell = null, rule = null, targets, level = 0, dc, actionId = null, mode = null, sure = false, side = null}) {
      const r = rule || {...SPELLS[spell], key: spell}, key = r.key, t = now(), long = spell ? minutes(spell, level) : r.minutes, held = !!spell && by !== 'dm' && holds(spell, level), hit = [], missed = [], bits = [], name = title(by);
      change(n => {
        const o = get(n, by), mySide = side || (by === 'dm' ? null : sideOf(n, by));
        for (const id of targets) {
          const no = refuses(n, r, id, by, t); if (no) { missed.push(id); bits.push(me(id) ? 'a ti no te afecta' : label(id) + ' ' + no); continue; } const v = sure ? {success: false} : save(n, id, r, dc), text = sure ? '' : ' (' + sum(v) + (v.legendaryUsed ? ', resistencia legendaria' : '') + ')';
          if (v.success) { missed.push(id); if (r.proof) get(n, id).charmProof = {...get(n, id).charmProof, [by]: t + DAY}; bits.push((me(id) ? 'te resistes' : label(id) + ' se resiste') + text); continue; }
          bits.push(falls(r, id, by) + text); put(n, r, key, id, {by, name, actionId, dc, level, held, tied: !spell && r.minutes > 1, mode, side: mySide || (sideOf(n, id) === 'hostile' ? 'ally' : 'hostile'), expires: t + long}); hit.push(id);
        }
        // Lo que se sostiene con concentración queda atado a sus víctimas; si nadie cayó, no hay nada que sostener.
        if (held && o) o.spellcasting = {...o.spellcasting, concentration: hit.length ? {...(o.spellcasting?.concentration?.actionId === actionId ? o.spellcasting.concentration : {spellId: spell, duration: 'Up to ' + long + ' minutes'}), actionId, targets: [...hit], expires: t + long, remainingSeconds: long * 60, control: true} : null}; else if (spell && by === 'player' && o?.spellcasting?.concentration?.actionId === actionId && actionId) o.spellcasting.concentration = null;
      });
      if (r.kind === 'exile') for (const id of hit) loosen?.(id); remember(); return {text: bits.join('; '), hit, missed};
    }
    const seen = new Map(); function remember() { seen.clear(); for (const [id, a] of all()) for (const [k, e] of effects(a)) if (e.kind) seen.set(id + '|' + k, {id, kind: e.kind, by: e.owner, name: e.by}); }
    const lift = (n, id, key) => { const a = get(n, id), e = a?.warlockEffects?.[key]; if (!e) return; if (e.proof) a.charmProof = {...a.charmProof, [e.owner]: now() + DAY}; actions().removeWarlockEffect(a, key); };
    const ENDS = {thrall: id => me(id) ? 'Recuperas el mando de tu cuerpo.' : label(id) + ' recupera su voluntad.', friend: (id, x) => me(id) ? 'Se rompe el encanto: ya puedes atacar a ' + x.name + '.' : label(id) + ' ya no confía en ' + x.name + '.', lure: id => me(id) ? 'Dejas de oír la canción.' : label(id) + ' deja de oír la canción.', slow: id => me(id) ? 'Vuelves a moverte a tu ritmo.' : label(id) + ' recupera su ritmo.', daze: id => me(id) ? 'Se te aclara la mente.' : label(id) + ' recupera la cordura.', curse: id => me(id) ? 'La maldición se levanta.' : label(id) + ' se libra de la maldición.'};
    // Un sitio libre lo más cerca posible de donde estaba.
    function spot(id) { const p = place(id); if (!p) return null; const open = q => !!free(id, q); if (open(p)) return null; for (const r of [1.2, 1.8, 2.6, 3.6, 5]) for (let k = 0; k < 12; k++) { const q = {floor: p.floor, x: p.x + Math.cos(k * Math.PI / 6) * r, z: p.z + Math.sin(k * Math.PI / 6) * r}; if (open(q)) return q; } return null; }
    /* Repite salvaciones por el daño recibido, trae de vuelta a los desterrados y suelta lo que ya nadie sostiene. */
    function sweep() {
      const s0 = read();
      for (const [id, a] of all(s0)) for (const [key, e] of effects(a)) {
        if (!MIND.includes(e.kind) || !(a.hp > 0)) continue; const total = a.hp + (a.temporaryHp || 0); if (total === e.seen) continue;
        change(n => { const x = get(n, id), y = x.warlockEffects?.[key]; if (!y) return; y.seen = total; if (total > e.seen) return; const v = save(n, id, {kind: 'hurt', key, ability: 'wis', mind: true}, e.dc); if (v.success) lift(n, id, key); else if (inFight()) notice((me(id) ? 'El golpe no basta para despertarte (' : label(id) + ' sigue bajo el influjo (') + sum(v) + ').', 2200); });
      }
      // Con todos los tuyos caídos, el enemigo que te sacó del mundo deja de sostenerte allí.
      const s = read(), ex = of(s.player, 'exile'); if (ex && !['player', 'dm'].includes(ex.owner) && !Object.values(s.actors).some(a => a.hp > 0 && a.mapParticipant?.relation === 'ally' && !away(a))) change(n => lift(n, 'player', 'banishment'));
      for (const [id, a] of all()) if (away(a) && !of(a, 'exile') && !a.held.gone) {
        change(n => { delete get(n, id).held; }); if (!(a.hp > 0)) continue; const to = spot(id); if (to) move(id, to); notice(me(id) ? 'Vuelves al mundo, donde estabas.' : label(id) + ' vuelve al mundo.', 3000);
      }
      for (const [, o] of all()) { const c = o.spellcasting?.concentration; if (c?.control && !all().some(([, a]) => effects(a).some(([, e]) => e.actionId === c.actionId))) { change(n => { for (const [, x] of all(n)) if (x.spellcasting?.concentration?.actionId === c.actionId) x.spellcasting.concentration = null; }); break; } }
      const live = new Set(all().flatMap(([id, a]) => effects(a).map(([k]) => id + '|' + k))); for (const [k, x] of seen) if (!live.has(k) && get(read(), x.id)?.hp > 0 && ENDS[x.kind]) notice(ENDS[x.kind](x.id, x), 2800); remember();
    }
    const busy = () => seen.size > 0 || all().some(([, a]) => away(a) || effects(a).some(([, e]) => e.kind));
    /* Fin del turno: quien oye la canción, y el personaje dominado, repiten la salvación; el personaje, con ventaja desde la segunda. */
    function end(id) {
      const a = get(read(), id); if (!(a?.hp > 0)) return; for (const [key, e] of effects(a)) if (e.kind === 'lure' || e.kind === 'thrall' && me(id)) change(n => { const v = save(n, id, {kind: 'end', key, ability: 'wis', mind: true, eager: e.tries > 0}, e.dc), x = get(n, id).warlockEffects[key]; if (v.success) lift(n, id, key); else if (me(id)) x.tries = (x.tries || 0) + 1; if (!v.success && me(id)) notice((e.kind === 'lure' ? 'La canción te sigue llamando (' : 'Tu cuerpo sigue sin obedecerte (') + sum(v) + ').', 2400); });
    }
    /* ¿Pierde el mando de su turno? '' | 'exile' | 'thrall' | 'lure' | 'daze' */
    function lost(id = 'player') { const a = get(read(), id); if (!(a?.hp > 0)) return ''; if (away(a)) return 'exile'; if (me(id) && of(a, 'thrall')) return 'thrall'; if (of(a, 'lure')) return 'lure'; const m = motion(id); return m && m.kind !== 'normal' ? 'daze' : ''; }
    // Camina sin rumbo en la dirección del d8.
    function wander(id, direction) { const a = get(read(), id), step = .5; let left = Math.max(0, combat.movementSpeed(a)) * FT, walked = 0; const w = (direction - 1) * Math.PI / 4; for (let i = 0; i < 60 && left > .05; i++) { const p = place(id), k = Math.min(step, left), q = {floor: p.floor, x: p.x + Math.cos(w) * k, z: p.z + Math.sin(w) * k}; if (!free(id, q)) break; move(id, q); left -= k; walked += k; } return Math.round(walked / FT / 5) * 5; }
    const mates = () => Object.values(read().actors).some(a => a.hp > 0 && a.mapParticipant?.relation === 'ally' && !away(a));
    /* El turno del personaje cuando no manda en su cuerpo. */
    function body() {
      const p = read().player, how = lost(), lines = []; if (!how || how === 'exile') return null; const limp = p.conditions?.some(c => ['unconscious', 'paralyzed', 'petrified', 'stunned'].includes(c)), e = of(p, how === 'daze' ? 'none' : how), m = motion('player');
      if (how === 'thrall') { if (limp || !mates()) lines.push(e.by + ' te ordena quedarte quieto'); else lines.push(e.by + ' mueve tu cuerpo: ' + (puppet(e.side).join(', ') || 'no encuentra a quién atacar')); }
      else if (how === 'lure') { if (!limp && stroll?.('player', e.owner)) lines.push('caminas hacia la canción'); else lines.push('escuchas la canción sin poder hacer nada'); }
      else if (m.kind === 'random-move') { const ft = wander('player', m.direction); lines.push(ft ? 'la confusión te lleva ' + ft + ' pies sin rumbo' : 'en plena confusión, chocas con algo y no avanzas'); } else if (m.kind === 'random-melee' && m.targetId) lines.push('en plena confusión, ' + (puppet(null, m.targetId).map(t => 'tu cuerpo ' + t).join(', ') || 'golpeas al aire')); else lines.push('la confusión te deja sin hacer nada');
      const text = lines.join(', '), out = text[0].toUpperCase() + text.slice(1) + '.'; notice(out, 3800); return {text: out};
    }
    // Se acabó la pelea: los enemigos sueltan a los tuyos. Lo que tú sostienes sigue hasta que caduque.
    function calm() { const s = read(); if (!all(s).some(([id, a]) => effects(a).some(([, e]) => e.kind && e.owner !== 'player' && (me(id) || a.mapParticipant?.relation !== 'neutral')))) return; change(n => { for (const [id, a] of all(n)) for (const [k, e] of effects(a)) if (e.kind && e.owner !== 'player') actions().removeWarlockEffect(get(n, id), k); }); for (const [id, a] of all()) if (away(a) && !of(a, 'exile') && !a.held.gone) change(n => { delete get(n, id).held; }); remember(); }
    const list = kind => all().filter(([, a]) => of(a, kind)).map(([id]) => id), thralls = () => Object.entries(read().actors).filter(([, a]) => a.hp > 0 && of(a, 'thrall')?.was === 'hostile').map(([id]) => id);
    // Los enemigos que te obedecen cuando ya no queda nadie más: se rinden y dejan de pelear.
    function settle() { const ids = thralls(); if (!ids.length) return ids; change(n => { for (const id of ids) { lift(n, id, effects(n.actors[id]).find(([, e]) => e.kind === 'thrall')[0]); n.actors[id].mapParticipant.relation = 'neutral'; } }); remember(); return ids; }
    const departed = () => Object.entries(read().actors).filter(([, a]) => a.held?.gone).map(([id]) => id), banished = () => Object.entries(read().actors).filter(([, a]) => away(a) && a.hp > 0 && a.mapParticipant?.relation === 'hostile').map(([id]) => id);
    // Sin más enemigos a la vista, deja pasar lo que queda del destierro.
    function pass() { change(n => { for (const a of Object.values(n.actors)) { const e = of(a, 'exile'); if (e) e.expires = now(); } }); sweep(); }
    /* Disipar magia o Quitar maldición. Devuelve el texto. */
    const undoable = (id, spell) => effects(get(read(), id)).filter(([k, e]) => casts(k) && e.kind && e.kind !== 'exile' && !e.tied && (spell !== 'remove-curse' || e.kind === 'curse')).map(([k]) => k);
    function undo(id, spell, level, bonus) { const out = []; for (const k of undoable(id, spell)) { const e = get(read(), id).warlockEffects[k], lv = Math.max(e.level || 0, SPELLS[k].from), roll = spell === 'remove-curse' || lv <= level ? null : combat.rollDie(20, random) + bonus, ok = roll === null || roll >= 10 + lv; if (ok) change(n => lift(n, id, k)); out.push(ok ? 'se deshace' + (roll === null ? '' : ' (' + roll + ' contra CD ' + (10 + lv) + ')') : 'no cede (' + roll + ' contra CD ' + (10 + lv) + ')'); } return out.join(', '); }
    function clear(id) { change(n => { for (const [k, e] of effects(get(n, id))) if (e.kind) lift(n, id, k); }); sweep(); }
    /* ---------- cuánto le conviene a la IA ---------- */
    function plays(id, rows, {me: self, foes, friends = [], punch, speed = 0}) {
      const s = read(), out = [], gap = f => distance(self, f), live = foes.filter(f => f.hp > 0 && f.visible !== false), here = place(id);
      for (const row of rows) {
        const r = row.rule, dc = row.dc, ok = f => !refuses(s, r, f.id, id, now()), fail = f => { const p = Math.max(.05, Math.min(.95, (dc - 1 - (f.saves?.[r.ability] || 0)) / 20)); return roused(get(s, f.id), r) || MIND.includes(r.kind) && elven(get(s, f.id)) ? p * p : p; }, push = (value, f, hits, approach = null) => out.push({value: value - (row.cost || 0) * 1.1, row, targetId: f.id, hits, approach}), hit = f => punch(f.id), crowd = live.length > 1;
        if (r.single && all(s).some(([, a]) => effects(a).some(([, e]) => e.owner === id && e.kind === r.kind))) continue; const near = live.filter(f => gap(f) <= row.range + (r.kind === 'curse' || row.range <= 10 ? speed : 0) && ok(f)); if (!near.length) continue; const pick = score => { const best = near.map(f => ({f, v: score(f)})).sort((a, b) => b.v - a.v)[0]; push(best.v, best.f, [best.f.id], gap(best.f) > row.range ? Math.max(3, row.range - 1) : null); };
        if (r.kind === 'thrall') pick(f => fail(f) * (hit(f) * 2.5 + (crowd ? 12 : 2)) * (f.id === 'player' && !crowd ? .6 : 1));
        else if (r.kind === 'exile') { if (crowd) pick(f => fail(f) * (hit(f) * 3 + Math.min(80, f.hp) * .15)); }
        else if (r.kind === 'curse') pick(f => fail(f) * (hit(f) * 1.4 + 3)); else if (r.kind === 'friend') pick(f => fail(f) * (hit(f) * 1.3 + 5));
        else if (r.kind === 'lure') { const v = near.reduce((n, f) => n + fail(f) * (hit(f) * 2 + 5), 0); push(v, near[0], near.map(f => f.id)); }
        else for (const aim of near) {
          const size = row.radius * FT + .3, center = row.self ? here : aim, inside = f => Math.hypot(f.x - center.x, f.z - center.z) <= size, worth = r.kind === 'daze' ? 1.9 : 1.1, caught = near.filter(inside).slice(0, r.most || 64); if (!caught.length || r.kind === 'daze' && inside(here)) continue;
          const harm = r.kind === 'daze' ? friends.filter(f => f.hp > 0 && inside(f)).reduce((n, f) => n + fail(f) * hit(f) * 2.4, 0) : 0; push(caught.reduce((n, f) => n + (get(s, f.id).warlockEffects?.[r.key] ? 0 : fail(f) * (hit(f) * worth + 2)), 0) - harm, aim, caught.map(f => f.id).concat(r.kind === 'daze' ? friends.filter(f => f.hp > 0 && inside(f)).map(f => f.id) : []), row.self && gap(aim) > row.range ? Math.max(3, row.range - 2) : null);
        }
      } return out.filter(p => p.value > 2);
    }
    const charmed = (id, foe) => { const e = of(get(read(), id), 'friend'); return !!e && e.owner === foe; };
    return Object.freeze({cast, sweep, busy, end, lost, body, wander, calm, list, thralls, settle, departed, banished, pass, undo, undoable, clear, plays, charmed, motion, gift: id => gift(who(id), texts()), refuses: (key, id, by) => refuses(read(), SPELLS[key], id, by, now()), effects: id => effects(get(read(), id)).filter(([, e]) => e.kind)});
  }
  return Object.freeze({SPELLS, GIFTS, CURSES, OUTSIDER, KEYS: Object.freeze([...Object.keys(SPELLS), ...Object.values(KEY)]), casts, minutes, holds, many, radius, gift, effects, of, away, refuses, put, create});
});
