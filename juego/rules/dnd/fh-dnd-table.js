/* La mesa de D&D en pantalla: vida, turno, blanco y botones grandes, sin abrir menús.
 * No decide reglas: cada botón llama a la misma función del motor que ya usaba la ficha.
 * `E` es el puente que entrega fh-dnd-engine.js. */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FHDndTable = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const NOTICE_FT = 60, GROUP_FT = 30, NAME_FT = 30, AUTO_KEY = 'lumen_dnd_auto_combat_v1', LEVEL_KEY = 'lumen_dnd_auto_level_v1';
  const CONDITIONS = {blinded: 'Cegado', charmed: 'Hechizado', deafened: 'Ensordecido', frightened: 'Asustado', grappled: 'Agarrado', incapacitated: 'Incapacitado', invisible: 'Invisible', paralyzed: 'Paralizado', petrified: 'Petrificado', poisoned: 'Envenenado', prone: 'Derribado', restrained: 'Apresado', stunned: 'Aturdido', unconscious: 'Inconsciente'};
  const ABILITY = {str: 'Fuerza', dex: 'Destreza', con: 'Constitución', int: 'Inteligencia', wis: 'Sabiduría', cha: 'Carisma'};
  const woundText = (hp, max) => { const r = hp / Math.max(1, max); return hp <= 0 ? 'Caído' : r >= 1 ? 'Ileso' : r > .5 ? 'Herido' : r > .25 ? 'Malherido' : 'A punto de caer'; };
  const signed = n => (n >= 0 ? '+' : '−') + Math.abs(n);
  const feet = n => Math.round(n) + ' pies';

  /* ---------- quién entra al combate ---------- */
  // Hostiles que notan al personaje y sus compañeros cercanos; los aliados próximos también pelean.
  function engaged({actors, player, sees, distance, hidden = []}) {
    const near = (a, b, ft) => distance(a.position, b.position) <= ft;
    const hostile = actors.filter(a => a.hp > 0 && a.relation === 'hostile');
    const alert = hostile.filter(a => a.awake && !hidden.includes(a.id) && distance(a.position, player) <= NOTICE_FT && sees(a.position, player));
    if (!alert.length) return {alert: [], order: []};
    const order = new Set(alert.map(a => a.id));
    for (let grew = true; grew;) {
      grew = false;
      for (const a of hostile) if (!order.has(a.id) && hostile.some(b => order.has(b.id) && near(a, b, GROUP_FT) && sees(a.position, b.position))) { order.add(a.id); grew = true; }
    }
    for (const a of actors) if (a.hp > 0 && a.relation === 'ally' && distance(a.position, player) <= NOTICE_FT) order.add(a.id);
    return {alert: alert.map(a => a.id), order: [...order]};
  }
  // XP de lo derrotado (tabla del SRD por criatura).
  const experience = (ids, xpOf) => ids.reduce((n, id) => n + (xpOf(id) || 0), 0);

  function create(E) {
    const doc = E.document, win = doc.defaultView, state = E.state;
    const {combat, bestiary, sheet, capacities, participants} = E;
    const kit = root.FHDndClassActions, buffs = root.FHDndBuffs, magic = root.FHDndSpellActions, data = root.FHDndContent2014, XP = root.FHDndExperience, deeds = XP?.ledger();
    let closed = false, talking = null, talkAt = 0, pickedWas = null, pickedAt = 0, picked = null, dialog = null, dialogKind = '', log = [], lastTick = 0, downAt = 0, sent = 0, lull = {hp: -1, round: 0}, lostKey = '', lostAt = 0, victoryAt = 0, engagedIds = new Set(), escaped = [], key = '', mode = '';
    const el = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
    const button = (cls, label, run) => { const b = el('button', cls, label); b.type = 'button'; b.addEventListener('click', e => { e.stopPropagation(); act(run); }); return b; };
    const say = (text, ms = 2600) => { if (text) E.notice(text, ms); };
    function act(run) { try { run(); } catch (error) { const m = String(error?.message || ''); say(/^(DND_|SAVE_)/.test(m) || !m ? 'Ahora no se puede.' : m, 2400); } update(true); }

    /* ---------- lectura ---------- */
    const turns = () => state.creatureTurns, turnId = () => turns()?.active ? turns().order[turns().at] : null;
    const mine = () => turnId() === 'player', me = () => state.player;
    const ruled = () => E.control?.lost() || '', SWAY = {exile: ['🌀', 'Estás en otro plano', () => 'Vuelves al acabar'], thrall: ['🧠', 'Tu cuerpo no te obedece', () => (Control.of(me(), 'thrall')?.by || 'Alguien') + ' da las órdenes'], lure: ['🎵', 'La canción te llama', () => 'Repites la salvación al acabar'], daze: ['💫', 'Estás en plena confusión', () => { const m = E.control.motion('player'); return 'Sacas ' + m.roll + ': ' + ({'random-move': 'caminas sin rumbo', 'random-melee': 'golpeas a quien esté cerca', none: 'no haces nada'}[m.kind] || ''); }], urge: ['🕊', 'Una voz te convenció', () => Control.of(me(), 'urge')?.mode === 'go' ? 'Te vas de aquí' : 'Bajas las armas'], panic: ['😱', 'Huyes con pánico', () => 'Repites la salvación al acabar']};
    const lostTurn = () => { if (me().hp > 0 && me().possessed) return 'poseído'; if (ruled()) return 'sin control'; const c = me().hp > 0 && (me().conditions || []).find(x => ['paralyzed', 'stunned', 'unconscious', 'incapacitated', 'petrified'].includes(x)); return c ? CONDITIONS[c] || c : ''; };
    const position = id => id === 'player' ? E.player() : E.mapActor(id)?.mapParticipant?.position;
    const distance = id => { const a = E.player(), b = position(id); return a && b ? (d => E.walls?.tall() ? E.walls.stretch(d, 'player', id) : d)(participants.distance(a, b)) : Infinity; };
    const relation = id => id === 'player' ? 'player' : E.mapActor(id)?.mapParticipant?.relation;
    // label: lo que lee el jugador (nombre solo si se lo dijeron). real: para el panel del DM. someone: para empezar una frase.
    const label = id => id === 'player' ? me().name || 'Tú' : E.label(E.mapActor(id)), real = id => id === 'player' ? me().name || 'Tú' : (E.trueLabel || E.label)(E.mapActor(id));
    const Npc = root.FHDndNpc, beasts = () => root.FH_DND_BESTIARY_TEXT?.names, someone = id => id === 'player' ? me().name || 'Tú' : Npc?.someone?.(E.mapActor(id), beasts()) || label(id), stranger = id => Npc?.met ? !Npc.met(E.mapActor(id)) : false;
    const clear = (a, b) => { try { return E.practiceMap?.canSee?.(a, b) === true; } catch { return false; } };
    function visible() {
      return E.mapIds().filter(id => { const a = E.mapActor(id); return a?.hp > 0 && !a.held?.ghost && (E.perceives(a) || turns()?.order?.includes(id) && distance(id) <= 10); })
        .map(id => ({id, label: label(id), relation: relation(id), distance: distance(id)})).sort((a, b) => a.distance - b.distance);
    }
    function weapons() {
      const p = me(); let rows = [];
      try { rows = sheet.overview(p).attacks; } catch { return []; }
      return rows.filter(a => (a.id !== 'dragon-claws' || sheet.dragonClawsExtended(p)) && E.arms?.usablePrimary(p, a.id) !== false)
        .map(a => ({id: a.id, name: root.FH_DND_TEXT?.weaponNames?.[a.id] || a.weaponName || a.id, bonus: a.attackBonus, dice: a.range?.dice || '', reach: a.longRangeFt || a.rangeFt || 5, range: a.rangeFt || 5, active: a.id === p.activeAttackId}));
    }
    const reaches = (id, w) => !!id && E.canTarget(id, E.player(), w.reach);
    const autoOn = () => { try { return win.localStorage.getItem(AUTO_KEY) !== '0'; } catch { return true; } };
    const conditionsOf = a => (a?.conditions || []).map(c => CONDITIONS[c] || c);

    /* ---------- caminar tocando ---------- */
    const tokens = root.FHDndTokens; let route = null, goal = null, placing = null, glance = null; const Walls = root.FHDndWalls, Forms = root.FHDndForms;
    const stop = text => { route = null; goal = null; if (text) say(text, 2200); };
    const moveLeft = () => { if (!turns()) return Infinity; if (!mine()) return 0; try { return Math.max(0, E.motion.budget(state).left); } catch { return 0; } };
    function plan(to) {
      const W = root.FHDndLifeWorld, L = root.FHDndLife, p = E.player(); if (!W?.walkable || !L?.path || !p || !to || to.floor !== p.floor) return null;
      const free = (x, z) => W.walkable(p.floor, x, z) && !(E.blocks || E.occupied)?.(p.floor, x, z), search = all => L.path(p, to, (x, z) => free(x, z) && !E.walls?.near(p.floor, x, z, all, 'player'), {cell: .762, maxNodes: 7000})?.slice(1), points = E.walls?.any() && search(true) || search(false); if (!points?.length) return null;
      let feet = 0, last = p; for (const q of points) { feet += Math.hypot(q.x - last.x, q.z - last.z) / .3048; last = q; }
      return {points, feet, floor: p.floor};
    }
    // Hasta quedar a tiro de una criatura: en línea recta si se puede; si no, rodeando.
    function planTo(id, ft) {
      const p = E.player(), t = position(id); if (!p || !t || t.floor !== p.floor) return null;
      const spot = from => { const dx = from.x - t.x, dz = from.z - t.z, d = Math.hypot(dx, dz) || 1, r = Math.min(d, Math.max(.72, (Math.min(ft, 60) - .5) * .3048)); return {floor: p.floor, x: t.x + dx / d * r, z: t.z + dz / d * r}; };
      const open = (a, b) => { if (!clear(a, b) || E.walls?.any() && E.walls.risk(a, b) > 0) return false; const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .2); for (let i = 1; i <= n; i++) if ((E.blocks || E.occupied)?.(p.floor, a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) return false; return true; };
      const direct = spot(p); if (open(p, direct)) return {points: [direct], feet: Math.hypot(direct.x - p.x, direct.z - p.z) / .3048, floor: p.floor};
      const found = plan(t); if (!found) return null;
      const last = found.points.at(-1), end = spot({...last, floor: p.floor}); if (open({...last, floor: p.floor}, end)) found.points.push(end); return found;
    }
    // Ir a gatas cuesta el doble y golpear desde el suelo da desventaja: si le alcanza, el héroe se levanta solo antes de caminar o atacar.
    const canStand = () => { if (!me().conditions?.includes('prone') || !turns() || !mine() || me().hp <= 0) return false; try { E.motion.stand(state); return true; } catch { return false; } };
    const rise = () => { if (canStand()) standUp(); };
    function walkTo(found, {done, then, short} = {}) { rise(); route = {...found, done, then, short, seenAt: Date.now(), x: null, z: null, doors: 0}; goal = null; closeDialog(); }
    // El motor pregunta en cada cuadro hacia dónde ir; mover la palanca cancela la ruta.
    function steer(at, manual) {
      if (manual) { if (route || goal) stop(); return null; }
      if (!route || closed || dialog || root.FHPlayerMenu?.isOpen?.()) return null;
      const r = route, arrive = ok => { route = null; if (ok) act(() => r.then?.()); else if (r.short) act(r.short); return null; };
      if (me().hp <= 0 || turns() && !mine()) return arrive(false);
      if (r.done?.()) return arrive(true);
      if (turns() && moveLeft() <= .4) return arrive(false);
      while (r.points.length && Math.hypot(r.points[0].x - at.x, r.points[0].z - at.z) < (r.points.length > 1 ? .16 : .07)) r.points.shift();
      const q = r.points[0]; if (!q) return arrive(!r.done);
      const t = Date.now(); if (r.x === null || Math.hypot(at.x - r.x, at.z - r.z) > .06) { r.x = at.x; r.z = at.z; r.seenAt = t; r.still = 0; }
      else if (++r.still > 12 && t - r.seenAt > 450) { r.seenAt = t; r.still = 0; if (++r.doors > 3 || !root.FHDndLifeWorld?.openDoorNear?.(r.floor, at.x, at.z, true)) { stop('Algo te cierra el paso.'); return null; } }
      const dx = q.x - at.x, dz = q.z - at.z, d = Math.hypot(dx, dz) || 1, k = r.points.length > 1 ? 1 : Math.min(1, Math.max(.25, d / .3));
      return {x: dx / d * k, z: dz / d * k};
    }
    const farFeet = id => Math.ceil(distance(id) - .01) + ' pies';
    const near = (id, ft) => distance(id) <= ft && clear(E.player(), position(id));
    function goNear(id, ft, then) {
      if (near(id, ft)) return then(); if (route?.id === id) return; const found = planTo(id, ft); if (!found) throw Error('No hay camino libre hasta ' + label(id) + '.');
      walkTo(found, {done: () => near(id, ft), then, short: () => { if (E.mapActor(id)?.hp > 0) say('Te quedas a ' + farFeet(id) + ' de ' + label(id) + '.', 2400); }}); route.id = id;
    }
    function tapGround(x, y) {
      const to = E.pick?.(x, y), p = E.player(); if (!to || !p || me().hp <= 0) return;
      if (placing) { aimAt({floor: p.floor, x: to.x, z: to.z}); return; }
      if (turns() && !mine()) return; if (participants.distance(p, to) > 90) return;
      const found = plan(to); if (!found) { goal = null; return say('No hay camino libre hasta ahí.', 1800); }
      const end = found.points.at(-1), spot = {floor: p.floor, x: end.x, z: end.z};
      // En combate el paso cuesta movimiento: primero se muestra y se confirma.
      if (turns()) goal = {...spot, found, far: found.feet > moveLeft() + .5}; else { walkTo(found); ping(x, y); }
    }

    /* ---------- combate automático ---------- */
    function roster() {
      return E.mapIds().filter(id => !E.mapActor(id).held?.exile).map(id => { const a = E.mapActor(id); return {id, hp: a.hp, relation: a.mapParticipant.relation, position: a.mapParticipant.position, awake: bestiary.canAct(a)}; });
    }
    function look() {
      const p = E.player();
      if (!p || p.inactive || p.sleeping || p.inElevator || combat.invisible(me())) return {alert: [], order: []};
      return engaged({actors: roster().filter(a => a.position.floor === p.floor), player: p, sees: clear, distance: participants.distance, hidden: [...me().hiddenFrom?.ids || [], ...sparedIds()]});
    }
    // Quien te dejó por muerto no vuelve a la carga mientras no lo ataques o pase media hora.
    const sparedIds = () => { const s = me().sparedBy; return s && E.readMinute() < s.until && !s.ids.some(id => !(E.mapActor(id)?.hp >= s.hp?.[id])) ? s.ids : []; };
    function leftForDead(foes) {
      const ids = foes.filter(id => E.mapActor(id)?.hp > 0); endFight(); me().sparedBy = {ids, hp: Object.fromEntries(ids.map(id => [id, E.mapActor(id).hp])), until: E.readMinute() + 150}; state.revision++; try { E.save(); } catch {}
      if (kit.life(me()) === 'dead') { say('Tu personaje ha muerto y el combate termina. El DM puede revivirlo.', 5200); banner('Has caído'); return; }
      say('Creen que has muerto y se olvidan de ti.', 4200); banner('Te dejan por muerto');
    }
    function startFight(group, {surprised = [], text} = {}) {
      stop();
      const order = group.filter(id => E.mapActor(id)?.hp > 0); if (!order.length || turns()) return false;
      closeDialog(); root.FHPlayerMenu?.close?.(false);
      engagedIds = new Set(order); victoryAt = 0;
      deeds?.clear(); deeds?.join('player');
      E.startMapEncounter(true, {only: order, surprised});
      const foes = order.filter(id => relation(id) === 'hostile').length;
      say((text || '¡Combate!') + ' ' + foes + (foes === 1 ? ' enemigo.' : ' enemigos.') + (mine() ? ' Empiezas tú.' : ''), 2800);
      banner(surprised.length ? '¡Los sorprendes!' : '¡Combate!');
      if (!picked || relation(picked) !== 'hostile') picked = visible().find(v => v.relation === 'hostile')?.id || null;
      return true;
    }
    // Refuerzos: quien nota la pelea tira iniciativa y se suma.
    function join(ids) {
      const add = ids.filter(id => !turns().order.includes(id) && E.mapActor(id)?.hp > 0); if (!add.length) return;
      const next = JSON.parse(JSON.stringify(state)), t = next.creatureTurns;
      for (const id of add) {
        const a = next.actors[id], roll = combat.rollDie(20, E.random), modifier = Math.floor((a.abilities.dex - 10) / 2), total = roll + modifier;
        let at = t.order.length;
        if (t.initiative) { const k = t.initiative.findIndex(r => r.total < total); if (k >= 0) at = k; t.initiative.splice(at, 0, {id, roll, modifier, alert: 0, total}); }
        t.order.splice(at, 0, id); if (at <= t.at) t.at++; engagedIds.add(id);
      }
      next.revision++; E.commitCreature(next); say('Se suma al combate: ' + add.map(label).join(', ') + '.', 2400);
    }
    function endFight(text) {
      const t = turns(); if (!t) return;
      if (t.active) E.creatureTurn({actorId: t.order[t.at], phase: 'end'}, {advanceClock: false});
      E.commitCreature(bestiary.endEncounter(state, {id: E.nextId('end-encounter'), revision: state.revision}));
      const next = JSON.parse(JSON.stringify(state)); delete next.player.reckless; delete next.player.smiteArmed;
      for (const a of [next.player, ...Object.values(next.actors)]) if (a.lingering) { a.conditions = (a.conditions || []).filter(c => !a.lingering.some(e => e.condition === c)); delete a.lingering; }
      next.revision++; E.commitCreature(next); E.control?.calm(); E.time?.setMode('exploration'); engagedIds.clear(); escaped.length = 0; sent = 0; victoryAt = 0; if (text) say(text, 3600);
    }
    const names = ids => { const n = ids.map(label); return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' y ' + n.at(-1); };
    function checkFight(now) {
      if (closed) return;
      const t = turns();
      // Quien era de otro plano y cumplió su destierro ya no vuelve: cuenta como vencido.
      for (const id of E.control?.departed() || []) { if (id === turnId()) continue; const name = label(id); if (t) { escaped.push(worthOf(id)); sent++; } E.commitCreature(bestiary.remove(state, id)); engagedIds.delete(id); if (picked === id) picked = null; say(name + ' queda en su propio plano y no vuelve.', 3200); return; }
      if (!t) {
        if (me().hp > 0 && autoOn() && !dialog && !root.FHPlayerMenu?.isOpen?.() && !root.FHLiveText?.isDialogOpen?.()) { const group = look(); if (group.alert.length) startFight(group.order, {text: someone(group.alert[0]) + ' te vio.'}); }
        return;
      }
      if (!escaped.length && !t.order.some(id => E.mapActor(id))) return;
      // Quien huye y ya está lejos, o fuera de la vista, deja el combate: nadie persigue para siempre.
      for (const id of E.fleeing?.() || []) {
        const far = distance(id); if (id === turnId() || !(E.mapActor(id)?.hp > 0) || E.mapActor(id).held?.aloft || E.mapActor(id).held?.pit || !(far >= 80 || far >= 40 && !clear(E.player(), position(id)) || far >= 25 && combat.invisible(E.mapActor(id)))) continue;
        const name = label(id), left = bestiary.remove(state, id); escaped.push(worthOf(id)); E.fleeing().delete(id); engagedIds.delete(id); if (picked === id) picked = null;
        E.commitCreature(left); say(name + ' huye del combate.', 2400); return;
      }
      let alive = t.order.filter(id => relation(id) === 'hostile' && E.mapActor(id)?.hp > 0); const talked = E.control?.yielded(alive) ? alive : []; if (talked.length) alive = [];
      if (!alive.length && (escaped.length || talked.length || E.control?.thralls().length || [...engagedIds, ...t.order].some(id => relation(id) === 'hostile'))) {
        if (!victoryAt) { victoryAt = now; return; }
        if (now - victoryAt < 1300) return;
        // Los enemigos que te obedecen, sin nadie más a quien seguir, se rinden.
        const fallen = t.order.filter(id => relation(id) === 'hostile' && !talked.includes(id)), peace = talked.length ? E.control.quit(talked) : {stay: [], left: []}, tame = [...(E.control?.settle() || []), ...peace.stay, ...peace.left], xp = experience([...fallen, ...tame], worthOf) + escaped.reduce((a, b) => a + b, 0), gone = escaped.length - sent, away = sent, share = shareOut(xp);
        endFight([fallen.length ? 'Venciste a ' + fallen.length + (fallen.length === 1 ? ' enemigo' : ' enemigos') : '', gone ? 'hiciste huir a ' + gone : '', away ? 'desterraste a ' + away : '', tame.length > peace.left.length ? 'se te rindió ' + names(tame.filter(id => !peace.left.includes(id))) : '', peace.left.length ? 'convenciste de irse a ' + names(peace.left) : ''].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase()) + (share.mine ? ' y ganaste ' + share.mine + ' PX' + (share.heads > 1 ? ' (' + xp + ' entre ' + share.heads + ')' : '') + '.' : '.'));
        for (const id of peace.left) E.commitCreature(bestiary.remove(state, id)); if (peace.left.includes(picked)) picked = null;
        banner('¡Victoria!'); E.story?.deed('hero', 'player', 1.5); gainXp(share.mine); return;
      }
      victoryAt = 0;
      // Con el héroe en el suelo y nadie más haciendo daño, la pelea se apaga sola.
      const down = ['stable', 'dead'].includes(kit.life(me())), pulse = down && alive.length ? t.order.reduce((n, id) => n + (E.mapActor(id)?.hp || 0), 0) : -1; if (pulse !== lull.hp) lull = {hp: pulse, round: t.round}; if (pulse >= 0 && t.round - lull.round >= 2) { lull = {hp: -1, round: 0}; leftForDead(alive); return; }
      if (down && alive.length && !t.order.some(id => id !== 'player' && relation(id) === 'ally' && E.mapActor(id)?.hp > 0)) { if (!downAt) downAt = now; else if (now - downAt > 2500) { downAt = 0; leftForDead(alive); } return; }
      downAt = 0;
      if (me().hp > 0 && autoOn()) { const group = look(); if (group.alert.length) join(group.order.filter(id => relation(id) === 'hostile')); }
    }

    /* ---------- experiencia y nivel ---------- */
    const worthOf = id => { const m = data?.monsters?.[E.mapActor(id)?.bestiaryId]; return XP ? XP.worth(m) : m?.xp || 0; };
    // Se divide entre los personajes jugadores que participaron; hoy la mesa local lleva uno.
    function shareOut(xp) {
      if (!XP || !deeds) return {mine: xp, heads: 1};
      if (turns()?.actionsUsed?.includes('player')) deeds.act('player');
      const ids = XP.participants(deeds.view(), ['player', ...(E.party?.() || [])]), parts = XP.split(xp, ids.length ? ids : ['player']); return {mine: parts.player || 0, heads: Math.max(1, ids.length)};
    }
    const autoLevel = () => { try { return win.localStorage.getItem(LEVEL_KEY) !== '0'; } catch { return true; } };
    function gainXp(amount, why = '') {
      if (!(amount > 0)) return;
      if (!XP) { state.experience = (state.experience || 0) + amount; state.revision++; try { E.save(); } catch {} return; }
      const p = me(); p.experience = XP.total(p) + Math.floor(amount); state.revision++;
      keepHero(); try { E.save(); } catch {} if (why) say(why + ' +' + Math.floor(amount) + ' PX.', 3200);
      if (autoLevel()) raise();
    }
    function raise() {
      if (!XP || turns() || !XP.progress(me()).ready || Forms?.now(me())) return false;
      let r; try { r = XP.levelUp(me(), {text: root.FH_DND_RULES_TEXT || {}, random: E.random}); }
      catch (error) { console.warn('[Subida de nivel]', error); say('Ya puedes subir de nivel: hazlo en «Crear o editar» al volver a Lumen.', 4200); return false; }
      if (!r.levels.length) return false;
      const old = me(); for (const k of ['raging', 'buffs', 'hiddenFrom', 'warlockEffects', 'longstride', 'reactionUntil', 'chainFamiliarId', 'talismanWearer']) if (old[k] !== undefined && r.character[k] === undefined) r.character[k] = old[k];
      const next = JSON.parse(JSON.stringify(state)); next.player = r.character; next.revision++; E.commitCreature(next); keepHero(r.levels);
      banner('¡Nivel ' + me().level + '!'); showLevel(r.levels); return true;
    }
    // La ficha guardada recibe los mismos PX y niveles, sin heridas ni efectos de esta partida.
    function keepHero(levels = []) {
      try {
        const KEY = 'fh_dnd_characters_v1', rows = JSON.parse(win.localStorage.getItem(KEY) || '[]'), row = Array.isArray(rows) && rows.find(r => r?.id === E.heroId); if (!row?.sheet) return;
        for (const l of levels) row.sheet = root.FHDndProgression.advance(row.sheet, l.input, root.FH_DND_RULES_TEXT || {});
        row.sheet.hp = row.sheet.maxHp; row.sheet.experience = XP.total(me()); win.localStorage.setItem(KEY, JSON.stringify(rows));
      } catch (error) { console.warn('[Ficha guardada]', error); }
    }
    function showLevel(levels) {
      const body = sheetOf('level', 'Nivel ' + me().level), spellNames = root.FH_DND_CONTENT_TEXT?.spellNames || {}, subs = root.FH_DND_SUBCLASS_TEXT || {};
      body.append(el('p', 'tb-speech', me().name + ' sube a nivel ' + me().level + '.'));
      const list = el('ul', 'tb-gains'), add = (glyph, text) => { const li = el('li'); li.append(typeof glyph === 'string' ? el('span', 'tb-glyph', glyph) : glyph, el('span', '', text)); list.append(li); };
      const hp = levels.reduce((n, l) => n + l.hp, 0); if (hp) add(pic('hp', '❤'), '+' + hp + ' PG máximos: ahora ' + me().maxHp + '.');
      for (const l of levels) {
        if (l.proficiency) add('🎯', 'Tu bono de competencia sube.');
        for (const a of new Set(l.abilities)) add(pic(a, '💪'), ABILITY[a] + ' +' + l.abilities.filter(x => x === a).length + '.');
        if (l.subclass) add('🌟', 'Especialidad: ' + (subs[l.subclass] || l.subclass) + '.');
        const gained = [...new Set(l.features.map(f => root.FH_DND_LEVEL_TEXT?.feature(f)).filter(Boolean))]; if (gained.length) add('✨', gained.join(', ') + '.');
        if (l.spells.length) add('📖', 'Aprendes ' + l.spells.map(s => spellNames[s] || s).join(', ') + '.');
      }
      body.append(list, el('p', 'tb-note', 'Lumen eligió por ti lo recomendado para tu clase.'), button('tb-main', 'Seguir jugando', closeDialog));
    }

    /* ---------- iconos propios ---------- */
    const snake = id => String(id).replace(/[A-Z]/g, c => '_' + c.toLowerCase());
    function pic(id, fallback = '★') {
      const img = el('img', 'tb-pic'); img.alt = ''; img.decoding = 'async'; img.src = new URL('./juego/assets/dnd-icons/' + (sheet.SKILLS?.[id] ? 'skills/' + snake(id) : id === 'con' ? 'constitution' : id) + '.png', doc.baseURI).href;
      img.onerror = () => img.replaceWith(el('span', 'tb-glyph', fallback)); return img;
    }

    /* ---------- acciones ---------- */
    function ensureFight(id) {
      if (turns() || relation(id) !== 'hostile') return true;
      const hidden = me().hiddenFrom?.ids || [], p = E.player();
      const group = engaged({actors: roster().filter(a => a.position.floor === p.floor), player: p, sees: (a, b) => clear(a, b), distance: participants.distance}).order;
      const order = group.includes(id) ? group : [id, ...group];
      const surprised = order.filter(k => hidden.includes(k));
      startFight(order, {surprised, text: surprised.length ? 'Atacas por sorpresa.' : 'Empieza el combate.'});
      return false;
    }
    // Un conjuro lo deja fuera del alcance de tu arma por más que camines.
    function outOfHand(id, w) {
      if (id && (state.player.held?.orb || E.mapActor(id)?.held?.orb)) return state.player.held?.orb ? 'Estás en la esfera: nada sale de ella.' : label(id) + ' está en la esfera: nada le llega.';
      if (!E.walls?.tall() || !id || !w || reaches(id, w)) return ''; const me = E.walls.height('player'), it = E.walls.height(id), way = ': solo llegas con flechas o conjuros.';
      if (me !== it && (w.reach || 5) < Math.abs(me - it)) return me > 0 ? 'Estás en el aire' + way : me < 0 ? 'Estás en una grieta' + way : label(id) + (it > 0 ? ' está en el aire' : ' cayó en una grieta') + way;
      const p = E.player(), q = position(id), list = state.walls || []; if (list.some(x => Walls.SPELLS[x.spell]?.cage && x.floor === p.floor && Walls.sideOf(x, p) !== Walls.sideOf(x, q))) return 'La jaula los separa' + way;
      return list.some(x => x.owner === 'player' && Walls.SPELLS[x.spell]?.wards && Walls.edge(x, q) > 0) && !['undead', 'construct'].includes(E.mapActor(id)?.creatureType) ? 'Tu caparazón se rompería al acercarte' + way : '';
    }
    function attack(weaponId) {
      const id = picked; if (!id || !(E.mapActor(id)?.hp > 0)) throw Error('Toca a quién quieres atacar.');
      if (relation(id) !== 'hostile' && !win.confirm('¿Atacar a ' + label(id) + '? No es tu enemigo.')) return;
      if (E.control?.effects(id).some(([, e]) => e.kind === 'thrall' && e.side === 'ally')) E.control.clear(id);
      if (relation(id) !== 'hostile') { E.story?.deed('attack', id, -2.5); const n = JSON.parse(JSON.stringify(state)); n.actors[id].mapParticipant.relation = 'hostile'; n.revision++; E.commitCreature(n); }
      if (!ensureFight(id) && !mine()) return;
      const w = weapons().find(x => x.id === (weaponId || me().activeAttackId)); if (!w) return;
      if (w.id !== me().activeAttackId) { me().activeAttackId = w.id; state.revision++; E.save(); }
      if (!E.canPlayerWeapon()) throw Error(mine() ? 'Ya usaste tu acción.' : 'Espera tu turno.');
      if (!reaches(id, w)) {
        if (route?.id === id) return; const held = outOfHand(id, w); if (held) throw Error(held);
        const found = planTo(id, w.reach); if (!found) throw Error('No hay camino libre hasta ' + label(id) + '.');
        if (moveLeft() < 1) throw Error(label(id) + ' está a ' + feet(distance(id)) + ' y ya no te queda movimiento.');
        walkTo(found, {done: () => reaches(id, w), then: () => attack(w.id), short: () => { if (E.mapActor(id)?.hp > 0) say('No alcanzas a ' + label(id) + ' este turno: quedas a ' + farFeet(id) + '. Puedes correr hacia él o esquivar en «Más».', 3600); }}); route.id = id; return;
      }
      rise(); deeds?.act('player'); E.selectTarget(id); const hit = E.playerAttack(id); if (hit && typeof hit.hit === 'boolean') recordAttack(id, w, hit);
      if (!(E.mapActor(id)?.hp > 0)) { say(label(id) + ' cae.', 1800); picked = visible().find(v => v.relation === 'hostile')?.id || null; }
    }
    function recordAttack(id, w, r) {
      const total = r.total ?? (Number.isFinite(r.roll) ? r.roll + (r.attackBonus ?? r.bonus ?? w.bonus) : null);
      record((r.critical ? '¡Crítico! ' : '') + 'Atacas a ' + label(id) + (total === null ? '' : ' (' + total + ')') + ': ' + (r.hit ? 'impacto, ' + (r.damage || 0) + ' PG.' : 'fallo.'));
    }
    function endTurn() { stop(); if (!mine()) throw Error('No es tu turno.'); closeDialog(); E.finishClockRound(); }
    function dash() { E.commitCreature(E.motion.dash(state)); say('Corres: el doble de movimiento este turno.'); }
    function disengage() {
      if (!bestiary.ownActionAvailable(state, 'player')) throw Error('Ya usaste tu acción.');
      const n = JSON.parse(JSON.stringify(state)); n.creatureTurns.actionsUsed = [...(n.creatureTurns.actionsUsed || []), 'player']; n.creatureTurns.playerDisengaged = true; n.revision++; E.commitCreature(n); say('Te destrabas: moverte no provoca ataques.');
    }
    function dodge() {
      if (!bestiary.ownActionAvailable(state, 'player')) throw Error('Ya usaste tu acción.');
      E.commitCreature(bestiary.dodge(state, {actorId: 'player', id: E.nextId('dodge'), revision: state.revision}, {random: E.random})); say('Esquivas hasta tu próximo turno.');
    }
    const standUp = () => { const r = E.motion.stand(state); E.commitCreature(r.state); say('Te levantas (gastas ' + feet(r.cost) + ').'); };
    // Sigilo: hace falta que nadie hostil te esté viendo; luego puedes recorrer hasta 15 pies a la vista.
    function hide(cost) {
      const p = E.player(), foes = roster().filter(a => a.hp > 0 && a.relation === 'hostile' && a.position.floor === p.floor && participants.distance(a.position, p) <= 120);
      if (foes.some(a => a.awake && clear(a.position, p) && participants.distance(a.position, p) <= NOTICE_FT)) throw Error('Te están viendo. Ponte detrás de una esquina, puerta o mueble.');
      if (cost === 'action' && !bestiary.ownActionAvailable(state, 'player')) throw Error('Ya usaste tu acción.');
      const roll = E.rollTest('skill', 'stealth', 1, {focus: true}); if (!roll) return;
      const fooled = foes.filter(a => { const c = E.mapActor(a.id), m = data?.monsters?.[c.bestiaryId]; return roll.total > (Number(m?.senses?.passive_perception) || 10 + Math.floor((c.abilities.wis - 10) / 2)); }).map(a => a.id);
      const n = JSON.parse(JSON.stringify(state));
      if (fooled.length) n.player.hiddenFrom = {ids: fooled.slice(0, 64), score: roll.total, sneak: true}; else delete n.player.hiddenFrom;
      if (cost === 'action' && n.creatureTurns) n.creatureTurns.actionsUsed = [...(n.creatureTurns.actionsUsed || []), 'player'];
      n.revision++; E.commitCreature(n);
      say('Sigilo ' + roll.total + (foes.length ? fooled.length ? ': no te oyen ' + (fooled.length === foes.length ? 'los enemigos cercanos.' : fooled.length + ' de ' + foes.length + '.') : ': te oyeron.' : ': avanzas en silencio.'), 3000);
    }
    function useClass(row, extra = {}) {
      const r = kit.use(state, row.id, {random: E.random, now: E.readMinute(), distance, ...extra});
      deeds?.act('player'); E.commitCreature(r.state); if (row.id === 'cunning-hide') hide('bonus'); if (r.text) say(r.text, 3000);
      if (picked && !(E.mapActor(picked)?.hp > 0)) picked = null;
    }
    function rest(kind) {
      if (turns()) throw Error('Termina el combate antes de descansar.');
      if (!E.restEligible()) throw Error('Ahora no puedes descansar.');
      if (roster().some(a => a.hp > 0 && a.relation === 'hostile' && a.awake && participants.distance(a.position, E.player()) <= NOTICE_FT && clear(a.position, E.player()))) throw Error('Hay enemigos cerca.');
      if (kind === 'long-rest') E.unform?.('player'); let next = capacities.recover(me(), kind); delete next.inspiredByLeader; delete next.healerTreated;
      if (kind === 'long-rest') { next = combat.longRestVitals(next); next.deathSaves = {successes: 0, failures: 0}; E.time?.wait(480); E.commitRest(next, {expireHexblade: true}); say('Descanso largo: 8 horas. PG y usos completos.', 3200); }
      else { E.time?.wait(60); E.commitRest(next, {opening: true, expireHexblade: true}); say('Descanso corto: 1 hora. Puedes gastar dados de golpe.', 3200); }
    }
    function hitDie() {
      const {player, healed, roll} = combat.spendHitDie(me(), {random: E.random}); E.commitRest(player, {opening: true, spent: true}); say('Dado de golpe: sacas ' + roll + ' y recuperas ' + healed + ' PG.');
    }
    function deathSave() {
      const r = kit.deathSave(state, {random: E.random}); E.commitCreature(r.state); say(r.text, 4200);
      if (r.life !== 'alive' && mine()) win.setTimeout(() => { try { if (!closed && mine() && me().hp <= 0) E.finishClockRound(); } catch {} }, 1200);
    }
    function recover(text) { if (turns()) endFight(); E.commitCreature(kit.wake(state, 1)); say(text, 3400); }

    /* ---------- esqueleto ---------- */
    const box = el('section', 'fh-table'); box.setAttribute('aria-label', 'Mesa de D&D');
    const hero = button('tb-hero', '', () => openSheet()), heroIcon = el('span', 'tb-hero-icon'), heroText = el('span', 'tb-hero-text'), heroName = el('strong'), heroBar = el('span', 'tb-bar'), heroFill = el('i'), heroHp = el('b'), heroMeta = el('small'), heroXpBar = el('span', 'tb-xp'), heroXp = el('i');
    heroXpBar.append(heroXp);
    heroBar.append(heroFill, heroHp); heroText.append(heroName, heroBar, heroXpBar, heroMeta); hero.append(heroIcon, heroText); hero.setAttribute('aria-label', 'Abrir ficha');
    const order = el('ol', 'tb-order'), quick = el('div', 'tb-quick'), target = el('div', 'tb-target'), bar = el('div', 'tb-bar-actions'), status = el('p', 'tb-status'), journal = el('div', 'tb-log'), big = el('div', 'tb-banner');
    status.setAttribute('role', 'status'); journal.setAttribute('aria-live', 'polite'); big.setAttribute('aria-hidden', 'true');
    const book = button('tb-round tb-book', '📖', () => tale?.openJournal()); book.setAttribute('aria-label', 'Diario'); book.hidden = true;
    quick.append(button('tb-round', '🎲', openDice), book, button('tb-round tb-dm', 'DM', openDm));
    quick.children[0].setAttribute('aria-label', 'Tirar dados'); quick.lastChild.setAttribute('aria-label', 'Herramientas del DM');
    const dock = el('div', 'tb-dock'), floats = el('div', 'tb-floats'), tags = new Map(), go = el('button', 'tb-go'); go.type = 'button'; go.hidden = true;
    go.addEventListener('click', e => { e.stopPropagation(); act(() => { if (goal) walkTo(goal.found); }); });
    dock.append(target, status, bar);
    function ping(x, y) { const n = el('i', 'tb-ping'); n.style.left = x + 'px'; n.style.top = y + 'px'; floats.append(n); setTimeout(() => n.remove(), 700); }
    // Nombre y vida sobre cada ficha; si un enemigo queda fuera de la pantalla, una flecha dice por dónde está.
    let shown = [];
    function paintFloats() {
      const W = win.innerWidth, H = win.innerHeight, p = E.player(), yaw = E.yaw?.() || 0; if (!p) return;
      for (const [id, tag] of tags) if (!shown.some(v => v.id === id)) { tag.node.remove(); tags.delete(id); }
      const from = gaze() || p, stacked = [];
      // En pantalla ancha el panel de abajo a la derecha tapa esa esquina: las flechas se quedan por encima.
      let corner = null; const wide = !(W <= 640 && H > W), panel = () => corner ||= [target, status, bar].reduce((c, n) => { const r = n.hidden ? null : n.getBoundingClientRect?.(); return r?.height ? {left: Math.min(c.left, r.left), top: Math.min(c.top, r.top)} : c; }, {left: W, top: H});
      for (const v of shown) {
        let tag = tags.get(v.id); const a = E.mapActor(v.id); if (!a) continue;
        if (!tag) {
          const node = button('tb-tag-float', '', () => tapCreature(v.id)); tag = {node, name: el('b'), bar: el('span', 'tb-tag-hp'), fill: el('i'), arrow: el('em', '', '➤'), far: el('small')};
          tag.bar.append(tag.fill); node.append(tag.arrow, tag.name, tag.bar, tag.far); floats.append(node); tags.set(v.id, tag);
        }
        const at = a.mapParticipant.position, head = E.participantMap?.readHead?.(v.id), foe = v.relation === 'hostile', near = foe || turns() || picked === v.id || v.distance <= NAME_FT, inside = near && head && head.x > 20 && head.x < W - 20 && head.y > 20 && head.y < H - 40;
        tag.node.className = 'tb-tag-float rel-' + v.relation + (picked === v.id ? ' picked' : '') + (turnId() === v.id ? ' now' : '') + (inside ? '' : ' out');
        tag.name.textContent = v.label; tag.fill.style.width = Math.max(4, Math.round(a.hp / a.maxHp * 4) * 25) + '%'; tag.bar.hidden = !foe && a.hp >= a.maxHp || !inside;
        if (inside) { tag.node.hidden = false; tag.node.style.transform = 'translate(' + Math.round(head.x) + 'px,' + Math.round(head.y) + 'px) translate(-50%,-100%)'; continue; }
        tag.node.hidden = !foe; if (!foe) continue;
        const dx = at.x - from.x, dz = at.z - from.z, right = dx * Math.cos(yaw) - dz * Math.sin(yaw), up = -dx * Math.sin(yaw) - dz * Math.cos(yaw), n = Math.hypot(right, up) || 1;
        const x = Math.max(80, Math.min(W - 80, W / 2 + right / n * (W / 2 - 80))); let y = Math.max(W <= 640 && H > W ? target.hidden ? 170 : 290 : 110, Math.min(H - (W <= 640 && H > W ? 350 : 150), H / 2 - up / n * (H / 2 - 110)));
        if (wide && x + 80 > panel().left) y = Math.min(y, Math.max(110, panel().top - 22));
        // Dos flechas en el mismo sitio se apilan en vez de taparse.
        for (let k = 0; k < 8 && stacked.some(q => Math.abs(q.x - x) < 150 && Math.abs(q.y - y) < 32); k++) y -= 34; stacked.push({x, y});
        tag.arrow.style.transform = 'rotate(' + Math.atan2(-up, right) + 'rad)'; tag.far.textContent = feet(v.distance); tag.node.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%,-50%)';
      }
      const spot = goal && turns() && mine() ? E.project?.(goal) : null; go.hidden = !spot; if (!goal || !turns() || !mine()) goal = null;
      if (spot) { go.textContent = goal.far ? 'Ir hasta donde alcance' : 'Ir aquí · ' + Math.round(goal.found.feet) + ' pies'; go.style.transform = 'translate(' + Math.round(spot.x) + 'px,' + Math.round(spot.y) + 'px) translate(-50%,-100%)'; }
    }
    const rollFor = (skill, dc, then) => { if (E.requestTest('skill', skill, dc, {knownDifficulty: false, onResult: r => { if (r) win.setTimeout(() => { if (!closed) act(() => then(r)); }, 900); }}) === null) throw Error('Ahora no se pueden tirar dados.'); };
    const tale = root.FHDndStoryUi?.mount({root, doc, win, E, stage: E.story, el, button: (cls, text, run) => button(cls, text, run), pic, sheetOf, closeDialog, say, banner: text => banner(text), label, someone, stranger, goNear, chips: (...a) => chips(...a), gainXp, me, roll: rollFor, layer: floats, dialog: () => dialog, closed: () => closed, record: (text, spoken, extra) => record(text, spoken, extra), social: {note: (...a) => tongueNote(...a), offer: (...a) => offerMagic(...a), ask: (...a) => askName(...a)},
      goTo(p, ft, then) { const at = E.player(), far = () => participants.distance(E.player(), p); if (!at || far() <= ft) return then(); const found = plan(p); if (!found) throw Error('No hay camino hasta ahí.'); walkTo(found, {done: () => far() <= ft, then}); }}) || null;
    box.append(floats, go, hero, order, quick, journal, dock, big); doc.body.append(box); doc.body.classList.add('fh-table-on');
    let bannerTimer = 0;
    function banner(text) { big.textContent = text; big.classList.remove('on'); void big.offsetWidth; big.classList.add('on'); clearTimeout(bannerTimer); bannerTimer = setTimeout(() => big.classList.remove('on'), 1500); }
    function openSheet() { root.FHPlayerMenu?.openSection?.('status'); }

    /* ---------- hojas ---------- */
    function closeDialog() { dialog?.remove(); dialog = null; dialogKind = ''; }
    function sheetOf(kind, title) {
      closeDialog(); dialogKind = kind;
      const wrap = el('div', 'tb-shade'), panel = el('section', 'tb-sheet'), head = el('header'), body = el('div', 'tb-body'), close = button('tb-close', '✕', closeDialog);
      close.setAttribute('aria-label', 'Cerrar'); panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', title);
      head.append(el('h2', '', title), close); panel.append(head, body); wrap.append(panel);
      wrap.addEventListener('pointerdown', e => { if (e.target === wrap) closeDialog(); }); wrap.addEventListener('keydown', e => { if (e.key === 'Escape') closeDialog(); e.stopPropagation(); });
      doc.body.append(wrap); dialog = wrap; close.focus?.({preventScroll: true}); return body;
    }
    const chips = (rows, value, pick) => { const n = el('div', 'tb-chips'); for (const r of rows) { const b = button('tb-chip', r.label, () => pick(r)); b.setAttribute('aria-pressed', String(Array.isArray(value) ? value.includes(r.id) : r.id === value)); b.disabled = r.disabled === true; n.append(b); } return n; };

    function openDice() {
      const body = sheetOf('dice', 'Tirar dados'), groups = [['Habilidades', Object.keys(sheet.SKILLS).map(id => ['skill', id])], ['Salvaciones', sheet.ABILITIES.map(id => ['save', id])]];
      const free = el('div', 'tb-row'); for (const sides of [4, 6, 8, 10, 12, 20, 100]) free.append(button('tb-die', 'd' + sides, () => { const n = combat.rollDie(sides, E.random); say('d' + sides + ': ' + n, 2600); banner(String(n)); }));
      body.append(free);
      for (const [title, rows] of groups) {
        const grid = el('div', 'tb-grid');
        for (const [kind, id] of rows) {
          let bonus = 0; try { bonus = sheet.bonus(me(), kind, id, {}); } catch {}
          const b = button('tb-item', '', () => { closeDialog(); E.requestTest(kind, id, 12, {knownDifficulty: false}); });
          b.classList.add('with-pic'); b.append(pic(id, '🎲'), el('strong', '', kind === 'save' ? ABILITY[id] : root.FH_DND_TEXT?.skillName?.(id) || id), el('small', '', signed(bonus))); grid.append(b);
        }
        body.append(el('h3', '', title), grid);
      }
    }
    // Conjuros: lista por nivel, luego blanco y nivel en una sola pantalla.
    function spells() {
      const seen = new Set(), names = root.FH_DND_CONTENT_TEXT?.spellNames || {};
      if (!magic) return [];
      const nulled = E.walls?.any() && E.walls.nulled(E.player()), hushed = E.walls?.any() && E.walls.mute(E.player());
      return magic.grants(me()).filter(g => !magic.sceneSpell?.(g.id, g.origin) && data?.spells?.[g.id] && !seen.has(g.id) && seen.add(g.id)).map(g => {
        const s = data.spells[g.id], sum = magic.spellSummary(me(), g);
        const free = magic.initiate?.(g) || g.uses, open = s.level === 0 ? [] : (kit?.slots(me()) || []).filter(x => x.level >= s.level);
        const bonus = /bonus/i.test(s.casting_time), reaction = /reaction/i.test(s.casting_time), long = !bonus && !reaction && !/^1 action/i.test(s.casting_time);
        const t = turns(), why = me().hp <= 0 ? 'No puedes actuar' : s.level && !open.length && !free ? 'Sin espacios' : t && long ? 'Tarda demasiado para el combate' : t && !reaction && !mine() ? 'No es tu turno' :
          t && !bonus && !reaction && !bestiary.ownActionAvailable(state, 'player') ? 'Acción gastada' : t && bonus && !combat.bonusActionAvailable(state, 'player') ? 'Acción adicional gastada' : '';
        if (g.id === 'shield' && !why) return {grant: g, id: g.id, name: names[g.id] || g.id, level: s.level, sum, open, bonus, reaction, long, why: 'Se ofrece sola cuando te pegan'};
        return {grant: g, id: g.id, name: names[g.id] || g.id, level: s.level, sum, open, bonus, reaction, long, why: why || (nulled ? 'Estás en un campo antimagia' : '') || (hushed && (s.components || []).includes('V') ? 'Hay silencio: no sale la voz' : '')};
      }).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'es'));
    }
    const HEX_LINE = {thrall: 'Un enemigo pelea de tu lado', exile: 'Saca a alguien del mundo 1 minuto', daze: 'Los de un área actúan al azar', slow: 'Hasta seis enemigos van a la mitad', curse: 'Una maldición a tu elección', urge: 'Le pides que baje las armas o se vaya', march: 'Caminan hacia donde les ordenes', crown: 'Ataca a los suyos si los tiene al lado', dance: 'Baila sin poder parar', gaze: 'Duermes, asustas o enfermas a uno por turno', grasp: 'Empujas, atraes o alzas a uno por turno', orb: 'Encierra a alguien: nada entra ni sale', oath: 'Le das una orden que cumple 30 días'};
    const effect = s => { const x = s.sum; if (root.FHDndCataclysm?.SPELLS[s.id]) return root.FHDndSpellHelp?.brief(s.id) || ''; if (E.control && root.FHDndControl.casts(s.id)) return HEX_LINE[root.FHDndControl.SPELLS[s.id].kind]; if (buffs?.supports(s.id)) return buffs.describe(s.id); if (!x) return root.FHDndSpellHelp?.brief(s.id) || ''; if ((!x.damage?.length || x.damage.some(d => !d.type)) && !x.heal && !x.tempHp && root.FHDndSpellHelp?.brief(s.id)) return root.FHDndSpellHelp.brief(s.id); const kind = t => (root.FH_DND_TARGET_TEXT?.types?.[t] || t).toLowerCase(); return [x.damage?.length ? x.damage.map(d => d.dice.replace(/\s/g, '').replace('MOD', 'mod') + ' ' + kind(d.type)).join(' + ') : '', x.heal ? 'cura ' + x.heal.replace(/\s/g, '').replace('MOD', 'mod') : '', x.tempHp ? x.tempHp + ' PG temporales' : '', x.save ? 'salva ' + ABILITY[x.save.ability] : '', x.conditions?.length ? x.conditions.map(c => CONDITIONS[c] || c).join(', ') : ''].filter(Boolean).join(' · ') || root.FHDndSpellHelp?.brief(s.id) || (x.automatic ? 'Efecto automático' : 'Lo resuelve el DM'); };
    function openSpells() {
      const rows = spells(), body = sheetOf('spells', 'Conjuros'), slots = kit?.slots(me()) || [];
      body.append(el('p', 'tb-note', slots.length ? 'Espacios: ' + slots.map(s => 'nivel ' + s.level + ' × ' + s.remaining).join(' · ') : 'Sin espacios de conjuro.'));
      if (!rows.length) body.append(el('p', '', 'Tu personaje no tiene conjuros.'));
      for (const level of [...new Set(rows.map(r => r.level))]) {
        const grid = el('div', 'tb-grid');
        for (const s of rows.filter(r => r.level === level)) {
          const b = button('tb-item' + (s.why ? ' off' : ''), '', () => s.id === 'misty-step' ? misty(s) : s.id === 'magic-jar' && E.jar ? openJar(s) : Walls?.casts(s.id) && E.walls ? openWall(s) : Forms?.SPELLS[s.id] ? openShape(s) : E.control && (Control.casts(s.id) || undoes(s)) ? openHex(s) : openCast(s)); b.append(el('strong', '', s.name), el('small', '', s.why || effect(s)));
          if (s.bonus || s.reaction) b.append(el('em', 'tb-tag', s.bonus ? 'Adicional' : 'Reacción')); grid.append(b);
        }
        body.append(el('h3', '', level ? 'Nivel ' + level : 'Trucos'), grid);
      }
    }
    function misty(s) {
      if (s.why) throw Error(s.why); const slot = s.open[0]; if (!slot) throw Error('Sin espacios de nivel 2 o más.');
      closeDialog(); E.mistyStep(slot.key || 'class:slot:' + slot.level);
    }
    // Lo que el conjuro hace después de pagado: ventajas, marcas e invocaciones.
    function afterCast(id, ids, level, pick = 0) {
      if (Walls?.SPELLS[id]?.weapon && E.walls) { const aim = position(ids.find(x => x !== 'player')) || E.player(); E.walls.raise({spell: id, owner: 'player', level: Math.max(level || 0, 2), dc: me().spellcasting?.dc || 13, ...Walls.shape(id, aim)}); return; }
      if (id === 'prismatic-spray' && E.walls) { say('Rociada prismática: ' + (E.walls.spray({ids: ids.filter(x => x !== 'player'), dc: me().spellcasting?.dc || 13}) || 'no alcanza a nadie') + '.', 6500); return; }
      if (!buffs?.supports(id)) return; const now = E.readMinute(), names = root.FH_DND_CONTENT_TEXT?.spellNames || {};
      if (buffs.info(id)) {
        const r = buffs.apply(state, {id, targets: ids, level, now, save: (a, ability) => combat.savingThrow(a, ability, me().spellcasting?.dc || 10, {random: E.random, magical: true, stakes: {spellId: id}})});
        E.commitCreature(r.state); const who = list => list.map(label).join(', ');
        say((names[id] || id) + (r.hit.length ? ': ' + who(r.hit) + '. ' + buffs.describe(id) + '.' : '') + (r.missed.length ? ' Se resisten: ' + who(r.missed) + '.' : ''), 3600); return;
      }
      const [species, count] = buffs.summonOptions(id, level)[pick] || buffs.summonOptions(id, level)[0], made = summon(species, count, {spellId: id, until: now + buffs.summonMinutes(id)});
      say(made.length ? (made.length > 1 ? 'Llegan ' + made.length + ' aliados: ' : 'Llega un aliado: ') + label(made[0]) + '.' : 'No hay sitio libre para invocar.', 3200);
      if (made.length && turns()) join(made);
    }
    function summon(species, count, tag) {
      const p = E.player(), W = root.FHDndLifeWorld, made = [], spots = [], conc = me().spellcasting?.concentration;
      for (const r of [1.6, 2.6, 3.6, 5]) for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 + r, at = {floor: p.floor, x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r}; if (W?.walkable?.(at.floor, at.x, at.z) !== false && !E.occupied?.(at.floor, at.x, at.z) && clear(p, at)) spots.push(at); }
      let next = JSON.parse(JSON.stringify(state)); const t = next.creatureTurns; delete next.creatureTurns;
      for (const at of spots) {
        if (made.length >= count) break; const id = E.nextId('summon').replace(/[^\w-]/g, '-');
        try { next = participants.place(next, {id, species, relation: 'ally', position: at}, {canOccupy: () => true}); } catch { continue; }
        next.actors[id].summon = {owner: 'player', ...tag, ...(conc?.spellId === tag.spellId ? {actionId: conc.actionId} : {})}; made.push(id);
      }
      if (t) next.creatureTurns = t; next.revision = state.revision + 1; if (made.length) E.commitCreature(next); return made;
    }
    function fade(now) {
      const r = buffs?.expire(state, now); if (!r) return; const names = root.FH_DND_CONTENT_TEXT?.spellNames || {};
      if (r.state !== state) E.commitCreature(r.state);
      const ends = [...new Set(r.lines.filter(l => !l.saved).map(l => names[l.id] || l.id))]; if (ends.length) say('Termina: ' + ends.join(', ') + '.', 2200);
      for (const l of r.lines) if (l.saved) say(label(l.key) + ' debía caer, pero Guarda contra la muerte lo deja en 1 PG.', 3200);
      let left = 0; for (const id of r.away) if (id !== turnId() && E.mapActor(id)) { E.commitCreature(bestiary.remove(state, id)); engagedIds.delete(id); if (picked === id) picked = null; left++; } if (left) say(left > 1 ? 'Tus aliados invocados se desvanecen.' : 'Tu aliado invocado se desvanece.', 2400);
    }
    // ¿Cae en el mismo cono que sale de ti hacia el primero? Un cono de 5e abre unos 53°.
    const inCone = (first, id) => { const p = E.player(), a = position(first), b = position(id), turn = Math.atan2(b.z - p.z, b.x - p.x) - Math.atan2(a.z - p.z, a.x - p.x); return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) <= .47; };
    function openCast(s, chosen = {}) {
      const body = sheetOf('cast', s.name), spell = data.spells[s.id], level = chosen.level ?? s.open[0]?.level ?? s.level;
      const sum = magic.spellSummary(me(), s.grant, Math.max(s.level, level || 0)) || {}, aid = buffs?.info(s.id), calls = buffs?.summonOptions(s.id, level), max = aid ? buffs.targets(s.id, level) : sum.area ? 24 : Math.max(1, sum.maxTargets || 1), self = spell.range === 'Self';
      const range = self ? sum.area?.sizeFt || 0 : Number.isFinite(sum.rangeFt) ? sum.rangeFt : spell.range === 'Touch' ? 5 : 120;
      const all = visible().filter(v => v.distance <= range + (self ? 0 : 1e-6)), safe = E.warded && E.walls?.any() ? all.filter(v => E.warded('player', v.id, s.id)) : [], near = safe.length ? all.filter(v => !safe.includes(v)) : all, spray = s.id === 'prismatic-spray', hurts = spray || (aid || calls) ? spray || !!aid?.foe : (!self || sum.area) && (sum.damage?.length || sum.attack || sum.save && spell.range !== 'Touch'), pick = chosen.pick || 0;
      let ids = chosen.ids;
      if (!ids) {
        const first = hurts ? near.find(v => v.id === picked) || near.find(v => v.relation === 'hostile') : null; ids = first ? [first.id] : hurts ? [] : ['player'];
        if (aid && max > 1) for (const v of near) if (ids.length < max && !ids.includes(v.id) && (aid.foe ? v.relation === 'hostile' : v.relation === 'ally')) ids.push(v.id);
        // El cono se gira lo justo para alcanzar a más enemigos sin soltar al elegido.
        const foes = near.filter(v => v.relation === 'hostile'), axis = first && sum.area?.shape === 'cone' ? foes.filter(c => inCone(c.id, first.id)).map(c => [c.id, foes.filter(v => inCone(c.id, v.id)).length]).reduce((a, b) => b[1] > a[1] ? b : a)[0] : null;
        if (first && sum.area) for (const v of near) if (v.id !== first.id && v.relation === 'hostile' && (self ? sum.area.shape !== 'cone' || inCone(axis, v.id) : participants.distance(position(first.id), position(v.id)) <= sum.area.sizeFt)) ids.push(v.id);
      }
      const short = root.FHDndSpellHelp?.brief(s.id) === effect(s) ? '' : effect(s) + ' · '; body.append(el('p', 'tb-note', short + (short ? 'alcance ' : 'Alcance ') + (self ? 'personal' : range <= 5 ? 'toque' : range + ' pies') + (sum.area ? ' · área de ' + sum.area.sizeFt + ' pies' : '') + (sum.concentration ? ' · concentración' : '')));
      if (s.level && s.open.length) body.append(el('h3', '', 'Espacio'), chips(s.open.map(o => ({id: o.level, label: 'Nivel ' + o.level + ' (' + o.remaining + ')'})), level, r => openCast(s, {level: r.id, ids, pick})));
      if (calls) body.append(el('h3', '', '¿Qué llamas?'), chips(calls.map(([sp, n], i) => ({id: i, label: (n > 1 ? n + ' × ' : '') + (root.FH_DND_BESTIARY_TEXT?.names?.[sp] || sp)})), pick, r => openCast(s, {level, ids, pick: r.id})));
      const options = [{id: 'player', label: 'Tú'}, ...near.map(v => ({id: v.id, label: v.label + ' · ' + feet(v.distance)}))];
      const about = !aid && !calls && (root.FHDndSpellHelp?.full(s.id) || root.FHDndCreatureSpellReference?.effects?.[s.id]); if (about) body.append(el('p', 'tb-note', about));
      if (!calls && !aid?.self) body.append(el('h3', '', max > 1 ? 'Blancos (hasta ' + (sum.area ? 'todos en el área' : max) + ')' : 'Blanco'), chips(options, ids, r => {
        const next = max === 1 ? [r.id] : ids.includes(r.id) ? ids.filter(x => x !== r.id) : [...ids, r.id].slice(-max); openCast(s, {level, ids: next, pick});
      }));
      const chase = hurts && !near.some(v => v.relation === 'hostile') && (visible().find(v => v.id === picked && v.relation === 'hostile') || visible().find(v => v.relation === 'hostile'));
      if (safe.length) body.append(el('p', 'tb-note', safe.slice(0, 4).map(v => v.label + ' ' + E.warded('player', v.id, s.id)).join('. ') + '.'));
      if (hurts && !near.length) body.append(el('p', 'tb-note', chase ? chase.label + ' está a ' + feet(chase.distance) + '; este conjuro llega a ' + range + '.' : 'No hay criaturas a la vista dentro del alcance.'));
      if (!sum.automatic && !aid && !calls && !spray) body.append(el('p', 'tb-note', 'El DM aplica el efecto; aquí se gasta el espacio.'));
      const go = button('tb-main', s.why || 'Lanzar ' + s.name, () => {
        const target = ids.find(id => relation(id) === 'hostile'); if (hurts && ids.some(id => E.control?.charmed('player', id))) throw Error('Estás bajo su encanto: no puedes hacerle daño.'); if (hurts && target && !ensureFight(target) && !mine()) { closeDialog(); return; }
        const cast = E.castSpell({origin: s.grant.origin, id: s.id, targets: aid || calls ? ids.slice(0, 1) : ids, level, concentration: sum.concentration, stowed: true});
        if (cast) { deeds?.act('player'); closeDialog(); afterCast(s.id, ids, level, pick); if (picked && !(E.mapActor(picked)?.hp > 0)) picked = null; }
      });
      go.disabled = !!s.why || !ids.length; if (chase && !ids.length && !s.why && moveLeft() >= 1) body.append(button('tb-main', 'Acercarme a ' + chase.label, () => { closeDialog(); picked = chase.id; goNear(chase.id, Math.max(4.8, range), () => openCast(s)); })); else body.append(go);
      body.append( button('tb-second', 'Otros conjuros', openSpells));
    }
    /* ---------- dominar, confundir, desterrar… ---------- */
    const Control = root.FHDndControl, HEX = {thrall: 'Pelea de tu lado mientras te concentres. Cada vez que reciba daño repite la salvación.', exile: 'Desaparece hasta 1 minuto. Si es de otro plano y aguantas el minuto entero, no vuelve.', daze: 'En cada turno un d10 decide: camina sin rumbo, no hace nada o golpea a quien tenga cerca.', slow: 'La mitad de velocidad, −2 a la CA y un solo ataque por turno, sin reacciones.', curse: 'Elige qué le hace la maldición.',
      urge: 'Si te entiende, te hace caso hasta que alguien lo hiera. Si ya está peleando o herido, salva con ventaja.', march: 'En su turno puede golpear y luego gasta todo su paso hacia donde le ordenes. Cada rumbo nuevo cuesta tu acción adicional, y al acabar de caminar repite la salvación.', crown: 'En su turno ataca al compañero que tenga al lado. Desde tu turno siguiente, mantenerla te cuesta la acción.', dance: 'Cae sin salvación: no avanza, ataca y esquiva con desventaja, y a él lo golpean con ventaja. Con su acción intenta parar.', gaze: 'Elige qué le hace tu mirada. En tus turnos siguientes puedes mirar a otro con tu acción.', grasp: 'Tu mente contra su Fuerza. Si ganas, lo mueves 30 pies y queda sujeto hasta el final de tu turno siguiente. Cada turno puedes repetirlo con tu acción.', orb: 'Nada entra ni sale: quien está dentro no recibe daño ni puede hacerlo. Si es de los tuyos, entra sin tirada.', oath: 'Obedece tu orden y no te ataca. Si la rompe, sufre 5d10 de daño psíquico una vez al día.'}, ASK = {urge: 'Qué le pides', march: 'Rumbo de esta ronda', gaze: 'Tu mirada', grasp: 'Hacia dónde'}, LONELY = ['urge', 'march', 'crown', 'dance', 'gaze'], AGAIN = {eyebite: ['👁', 'Mirar a otro', 'Mirar'], telekinesis: ['🤚', 'Mover con la mente', 'Mover']};
    const undoes = s => ['dispel-magic', 'remove-curse'].includes(s.id) && !!E.control && ['player', ...visible().map(v => v.id)].some(id => E.control.undoable(id, s.id).length);
    function openHex(s, chosen = {}) {
      const undo = !Control.casts(s.id), R = undo ? {kind: 'undo', range: s.id === 'remove-curse' ? 5 : 120, from: 3} : Control.SPELLS[s.id], level = chosen.level ?? s.open[0]?.level ?? s.level, size = undo ? 0 : Control.radius(s.id, level), most = undo ? 1 : Control.many(s.id, level), body = sheetOf('cast', s.name), long = undo ? 0 : Control.minutes(s.id, level);
      const ways = Control.MODES[R.kind], again = !!chosen.again, way = ways ? chosen.mode || ways[0][0] : null, why = id => undo ? E.control.undoable(id, s.id).length ? '' : 'nada que deshacer' : LONELY.includes(R.kind) && relation(id) !== 'hostile' || R.kind === 'grasp' && relation(id) === 'neutral' ? 'no es tu enemigo' : R.kind === 'oath' && relation(id) === 'hostile' ? 'no te va a escuchar un minuto entero' : E.control.refuses(s.id, id, 'player', way), near = visible().filter(v => v.distance <= R.range + 1e-6), foes = near.filter(v => v.relation === 'hostile'), able = undo ? [{id: 'player', label: 'Tú', distance: 0}, ...near].filter(v => !why(v.id)) : [...(R.kind === 'orb' ? [{id: 'player', label: 'Tú', distance: 0, relation: 'player'}] : []), ...near].filter(v => !why(v.id));
      body.append(el('p', 'tb-note', undo ? s.id === 'remove-curse' ? 'Levanta la maldición de quien toques.' : 'Deshace los conjuros de control. Los de nivel ' + Math.max(3, level) + ' o menos caen solos; para los demás tiras contra 10 + su nivel.' : HEX[R.kind] + (R.kind === 'dance' || R.contest ? ' Alcance ' : ' Salva ' + ABILITY[R.ability] + ' · alcance ') + (R.range <= 5 ? 'toque' : R.range + ' pies') + ' · dura ' + (long >= 1e8 ? 'hasta deshacerla' : long >= 1440 ? long / 1440 + ' días' : long >= 60 ? long / 60 + ' h' : long + ' min') + (Control.holds(s.id, level) ? ' · concentración' : '') + '.'));
      if (s.level && s.open.length) body.append(el('h3', '', 'Espacio'), chips(s.open.map(o => ({id: o.level, label: 'Nivel ' + o.level + ' (' + o.remaining + ')'})), level, r => openHex(s, {...chosen, level: r.id})));
      // El área se corre lo justo para alcanzar a más enemigos y dejarte fuera a ti y a los tuyos.
      const spread = c => { const on = q => participants.distance(c, q) <= size + 1; return s.id === 'slow' ? near.filter(v => v.relation === 'hostile' && on(position(v.id))).slice(0, most) : [...near.filter(v => on(position(v.id))), ...(on(E.player()) ? [{id: 'player', label: 'tú', relation: 'player'}] : [])]; }, value = list => list.reduce((n, v) => n + (v.relation === 'hostile' ? 1 : -1.5), 0);
      const around = id => { const c = position(id); let best = spread(c); for (const k of [.45, .9]) for (let i = 0; i < 8; i++) { const list = spread({floor: c.floor, x: c.x + Math.cos(i * Math.PI / 4) * size * k * .3048, z: c.z + Math.sin(i * Math.PI / 4) * size * k * .3048}); if (list.some(v => v.id === id) && value(list) > value(best)) best = list; } return best; }, worth = id => value(around(id));
      const first = able.find(v => v.id === picked) || able.find(v => undo || R.kind === 'oath' ? true : v.relation === 'hostile'); let ids = (chosen.ids || (size && !undo ? [...foes].filter(v => !why(v.id)).sort((a, b) => worth(b.id) - worth(a.id)).slice(0, 1).map(v => v.id) : first ? [first.id, ...(most > 1 ? foes.filter(v => v.id !== first.id && !why(v.id)).map(v => v.id) : [])].slice(0, most).reverse() : [])).filter(id => able.some(v => v.id === id)).slice(-most), aim = ids[0];
      body.append(el('h3', '', size ? 'Centro del conjuro' : most > 1 ? most > 20 ? 'Blancos' : 'Blancos (hasta ' + most + ')' : 'Blanco'), able.length ? chips(able.map(v => ({id: v.id, label: v.label + (v.distance ? ' · ' + feet(v.distance) : '')})), size ? aim : ids, r => openHex(s, {...chosen, level, ids: most > 1 && !size ? ids.includes(r.id) ? ids.filter(x => x !== r.id) : [...ids, r.id].slice(-most) : [r.id]})) : el('p', 'tb-note', undo ? 'Nadie al alcance tiene un conjuro así.' : 'Nadie a tu alcance puede caer en este conjuro.'));
      if (R.kind === 'urge' && !foes.length) body.append(el('p', 'tb-note', 'Con la gente que no pelea, Sugestión se usa al hablar con ella.'));
      const barred = undo ? [] : foes.filter(v => why(v.id)); if (barred.length) body.append(el('p', 'tb-note', barred.slice(0, 4).map(v => v.label + ' ' + why(v.id)).join('. ') + '.'));
      const caught = size && aim ? around(aim) : ids.map(id => ({id})); if (size && aim) body.append(el('p', 'tb-note' + (caught.some(v => v.relation !== 'hostile') ? ' warn' : ''), 'Alcanza a ' + caught.map(v => v.label).join(', ') + '.'));
      const mode = chosen.mode || 'lost-action'; if (R.kind === 'curse') body.append(el('h3', '', 'La maldición'), chips(Control.CURSES.map(([id, label]) => ({id, label})), mode, r => openHex(s, {...chosen, level, ids, mode: r.id})));
      if (ways) body.append(el('h3', '', ASK[R.kind]), chips(ways.map(([id, label]) => ({id, label})), way, r => openHex(s, {...chosen, level, ids, mode: r.id})), ...(ways.find(w => w[0] === way)[2] ? [el('p', 'tb-note', ways.find(w => w[0] === way)[2] + '.')] : []));
      const go = button('tb-main', s.why || (again ? AGAIN[s.id][2] : '') || (/^Lanzar /.test(s.name) ? s.name : 'Lanzar ' + s.name), () => {
        const foe = ids.find(id => relation(id) === 'hostile'); if (!undo && foe && !ensureFight(foe) && !mine()) { closeDialog(); return; } if (ids.some(id => E.control.charmed('player', id))) throw Error('Estás bajo su encanto: no puedes hacerle daño.');
        const dc = me().spellcasting?.dc || 13; if (again) spendMine('actionsUsed'); else if (!E.castSpell({origin: s.grant.origin, id: s.id, targets: ['player'], level, concentration: !!data.spells[s.id].concentration, stowed: true, agreed: true})) throw Error('No se pudo lanzar.');
        closeDialog(); deeds?.act('player'); if (undo) { const mod = dc - 8 - (Math.ceil(me().level / 4) + 1); say(s.name + ': ' + E.control.undo(ids[0], s.id, level, mod) + '.', 3600); E.control.sweep(); return; }
        const c = me().spellcasting?.concentration, r = E.control.cast({by: 'player', spell: s.id, targets: caught.map(v => v.id), level, dc, actionId: c?.spellId === s.id ? c.actionId : null, mode: R.kind === 'curse' ? mode : way, again}), turned = R.kind === 'march' && r.hit.length && (!turns() || combat.bonusActionAvailable(state, 'player')) ? E.control.steer(way) : ''; say(s.name + ': ' + r.text + (turned ? '. ' + turned : '') + '.', 4200); if (picked && (relation(picked) !== 'hostile' || E.control.spared(picked))) picked = visible().find(v => v.relation === 'hostile' && !E.control.spared(v.id))?.id || null;
      });
      go.disabled = !!s.why || !caught.length; const far = !undo && !able.length && visible().find(v => v.relation === 'hostile' && v.distance > R.range && !why(v.id)); if (far && !s.why && moveLeft() >= 1) body.append(button('tb-main', 'Acercarme a ' + far.label, () => { closeDialog(); picked = far.id; goNear(far.id, Math.max(4.8, R.range), () => openHex(s)); })); else body.append(go);
      if (!again) body.append(button('tb-second', 'Otros conjuros', openSpells));
    }
    const spendMine = what => { if (!turns()) return; const n = JSON.parse(JSON.stringify(state)); n.creatureTurns[what] = [...new Set([...(n.creatureTurns[what] || []), 'player'])]; n.revision++; E.commitCreature(n); };
    // Recipiente mágico: primero la joya, después el cuerpo.
    function openJar(s) {
      const body = sheetOf('cast', s.name), level = s.open[0]?.level ?? s.level; body.append(el('p', 'tb-note', 'Preparas la joya con calma, fuera de combate. Después, con una acción, tu alma intenta ocupar a un humanoide a ' + E.jar.RANGE + ' pies: salva Carisma. Usas su cuerpo con tu mente y tus conjuros, y el tuyo espera donde lo dejes.'), el('p', 'tb-note', 'Si ese cuerpo muere, tú salvas Carisma para volver. Si fallas, o si tu cuerpo quedó a más de ' + E.jar.RANGE + ' pies, caes a 0 PG.'));
      const ready = E.jar.has(), go = button('tb-main', ready ? 'La joya ya está lista' : s.why || 'Preparar la joya', () => { if (!E.castSpell({origin: s.grant.origin, id: s.id, targets: ['player'], level, concentration: false, stowed: true, agreed: true})) throw Error('No se pudo lanzar.'); E.jar.prepare(me().spellcasting?.dc || 13); closeDialog(); say('La joya está lista. Ya puedes ocupar un cuerpo.', 3600); }); go.disabled = ready || !!s.why; body.append(go, button('tb-second', 'Otros conjuros', openSpells));
    }
    function openHost() {
      const body = sheetOf('cast', 'Ocupar un cuerpo'), near = visible().filter(v => v.distance <= E.jar.RANGE), able = near.filter(v => !E.jar.refuses(v.id)), barred = near.filter(v => E.jar.refuses(v.id)); body.append(el('p', 'tb-note', 'Salva Carisma contra CD ' + me().jar.dc + '. Si te rechaza, no puedes volver a intentarlo con esa persona en 24 horas.')); const grid = el('div', 'tb-grid');
      for (const v of able) { const a = E.mapActor(v.id), b = button('tb-item', '', () => { if (relation(v.id) !== 'ally' && !turns() && relation(v.id) === 'hostile' && !ensureFight(v.id) && !mine()) { closeDialog(); return; } const r = E.jar.enter(v.id); if (turns()) spendMine('actionsUsed'); deeds?.act('player'); closeDialog(); say(r.text + '.', 4200); picked = null; }); b.append(el('strong', '', v.label), el('small', '', feet(v.distance) + ' · ' + a.hp + ' PG · CA ' + a.armorClass)); grid.append(b); }
      body.append(able.length ? grid : el('p', 'tb-note', 'No hay a la vista ningún humanoide que puedas ocupar.')); if (barred.length) body.append(el('p', 'tb-note', barred.slice(0, 4).map(v => v.label + ' ' + E.jar.refuses(v.id)).join('. ') + '.'));
    }
    // Compulsión: un rumbo nuevo para todos los que caminan.
    function openCourse() { const body = sheetOf('cast', 'Dar rumbo'); body.append(el('p', 'tb-note', 'Los que siguen bajo tu compulsión gastarán todo su paso en esa dirección. Usa tu acción adicional.')); const grid = el('div', 'tb-grid'); for (const [id, text, hint] of Control.MODES.march) { const b = button('tb-item', '', () => { closeDialog(); say(E.control.steer(id) + '.', 3200); }); b.append(el('strong', '', text), el('span', '', hint)); grid.append(b); } body.append(grid); }
    // Lo que sostiene el personaje y puede volver a usar en este turno.
    function heldRows() {
      if (!E.control || !Control) return []; const out = [], act = bestiary.ownActionAvailable(state, 'player') ? '' : 'Ya usaste tu acción.', c = me().spellcasting?.concentration, crown = E.control.crown();
      if (crown?.due && !act) out.push(big3('main', '👑', 'Mantener la corona', 'o se cae al acabar', () => { say(E.control.keepCrown() + '.', 2600); deeds?.act('player'); })); if (combat.bonusActionAvailable(state, 'player') && E.control.mineOf('march').length) out.push(big3('', '🧭', 'Dar rumbo', 'acción adicional', openCourse));
      const more = AGAIN[c?.spellId]; if (more && !act && visible().some(v => v.relation === 'hostile' && v.distance <= Control.SPELLS[c.spellId].range && Control.MODES[Control.SPELLS[c.spellId].kind].some(([way]) => !E.control.refuses(c.spellId, v.id, 'player', way)))) out.push(big3('', more[0], more[1], '', () => { const from = Control.SPELLS[c.spellId].from; openHex({id: c.spellId, name: root.FH_DND_CONTENT_TEXT?.spellNames?.[c.spellId] || more[1], level: from, open: [], why: ''}, {again: true, level: from}); }));
      if (Control.of(me(), 'dance') && !act) out.push(big3('main', '🕺', 'Dejar de bailar', 'Salva Sabiduría', () => { const v = E.control.stand('player'); say(v.ok ? 'Logras dejar de bailar (' + v.text + ').' : 'No puedes parar (' + v.text + ').', 2800); })); return out;
    }
    const hexTags = id => (E.control?.effects(id) || []).map(([, e]) => ({daze: '💫 Confusión', slow: '🐌 Lentitud', curse: '☠ Maldición', exile: '🌀 En otro plano', lure: '🎵 Oye la canción', urge: e.mode === 'go' ? '🕊 Se va' : '🕊 Bajó las armas', march: '🧭 Compulsión', crown: '👑 Corona de locura', dance: '🕺 Baila', gaze: {sleep: '💤 Dormido por tu mirada', panic: '😱 Pánico', sick: '🤢 Enfermo'}[e.mode], grasp: '🤚 ' + (e.mode === 'up' ? 'Alzado' : 'Sujeto') + ' por telequinesis', orb: '🔮 En una esfera', oath: '📜 ' + (e.owner === 'player' ? 'Cumple tu orden' : 'Cumple una orden'), friend: '💗 Encanto de ' + e.by, thrall: '🧠 ' + (e.owner === 'player' ? 'Te obedece' : 'Obedece a ' + e.by)}[e.kind]));
    // El DM pone o quita estos efectos sin tiradas.
    function hexButton(id) { const on = E.control?.effects(id).length, b = button('tb-mini', on ? '🧠↩' : '🧠', () => { if (on) { E.control.clear(id); say(real(id) + ' queda libre de conjuros.', 2400); openDm('Escena'); } else dmHex(id); }); b.setAttribute('aria-label', on ? 'Quitar efectos mentales' : 'Dominar, confundir o desterrar'); return b; }
    function dmHex(id) {
      const body = sheetOf('form', '¿Qué le pasa a ' + real(id) + '?'); dialog.classList.add('tb-dm-shade'); const rows = [['dominate-monster', 'Cambia de bando'], ['confusion', 'Actúa al azar'], ['banishment', 'Desaparece'], ['slow', 'Va más lento'], ['bestow-curse', 'Puede perder su acción'], ['suggestion', 'Baja las armas', 'rest'], ['irresistible-dance', 'Baila sin parar'], ['resilient-sphere', 'Nada entra ni sale']];
      body.append(el('p', 'tb-note', 'Sin tirada. Dura 1 minuto o hasta que lo quites.')); const grid = el('div', 'tb-grid'); for (const [k, text, how] of rows) { const b = button('tb-item', '', () => { const r = E.control.cast({by: 'dm', rule: {...Control.SPELLS[k], key: k, minutes: 1}, targets: [id], dc: 15, mode: how || (k === 'bestow-curse' ? 'lost-action' : null), sure: true}); say(r.text[0].toUpperCase() + r.text.slice(1) + '.', 3200); openDm('Escena'); }); b.append(el('strong', '', root.FH_DND_CONTENT_TEXT?.spellNames?.[k] || k), el('small', '', text)); grid.append(b); } body.append(grid);
    }
    /* ---------- transformaciones ---------- */
    let shaped = new Map();
    function watchForms() {
      if (!Forms) return; const seen = new Map(); for (const [id, a] of [['player', me()], ...E.mapIds().map(id => [id, E.mapActor(id)])]) { const f = Forms.now(a); if (f) seen.set(id, f.beast); }
      for (const id of shaped.keys()) if (!seen.has(id) && (id === 'player' || E.mapActor(id))) { if (id !== 'player' || !E.jar?.has()) say(id === 'player' ? 'Vuelves a ser tú.' : label(id) + ' recupera su forma.', 2600); if (id === 'player' && !turns() && autoLevel()) raise(); } shaped = seen;
    }
    const beastName = id => root.FH_DND_BESTIARY_TEXT?.names?.[id] || id, CRS = {.125: '1/8', .25: '1/4', .5: '1/2'};
    // Elegir una forma: las más fuertes primero, o las más inofensivas si es para un enemigo.
    function formGrid(rows, pick) {
      const box = el('div'), find = el('input'), grid = el('div', 'tb-grid'), more = el('p', 'tb-note'); find.type = 'search'; find.placeholder = 'Buscar una forma'; find.setAttribute('aria-label', 'Buscar una forma');
      const plain = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), paint = () => { const q = plain(find.value.trim()), list = rows.filter(r => !q || plain(beastName(r.id)).includes(q)); grid.replaceChildren(...list.slice(0, 18).map(r => { const b = button('tb-item', '', () => pick(r)); b.append(el('strong', '', (tokens?.glyph(r.id, r.type) || '') + ' ' + beastName(r.id)), el('small', '', r.hp + ' PG · CA ' + r.ac + ' · ' + r.speed + ' pies · VD ' + (CRS[r.cr] || r.cr))); return b; })); more.textContent = list.length > 18 ? 'Y ' + (list.length - 18) + ' más: escribe para buscarlas.' : list.length ? '' : 'Ninguna con ese nombre.'; };
      find.addEventListener('input', paint); paint(); box.append(find, grid, more); return box;
    }
    const become = (id, form, who = '') => say((id === 'player' ? 'Te conviertes en ' : who + ' se convierte en ') + beastName(form).toLowerCase() + '.', 3200);
    function openWild(row) { const body = sheetOf('form', 'Forma salvaje'), p = me(); body.append(el('p', 'tb-note', 'Los PG de la bestia te protegen: al llegar a 0 vuelves a ser tú. Mientras tanto no lanzas conjuros.'), formGrid(Forms.options('wild', {level: p.level, moon: p.features?.class?.subclassId === 'moon'}), r => { closeDialog(); useClass(row, {form: r.id}); become('player', r.id); })); }
    function openShape(s, chosen = {}) {
      const self = s.id === 'shapechange', level = chosen.level ?? s.open[0]?.level ?? s.level, range = 60, near = self ? [] : visible().filter(v => v.distance <= range), id = self ? 'player' : chosen.id || (near.find(v => v.id === picked) || {id: 'player'}).id, a = id === 'player' ? me() : E.mapActor(id), foe = relation(id) === 'hostile';
      const body = sheetOf('form', s.name); body.append(el('p', 'tb-note', (root.FHDndSpellHelp?.brief(s.id) || s.name) + '. Los PG de la forma protegen a quien se transforma.')); if (s.why) body.append(el('p', 'tb-note', s.why + '.'));
      if (s.open.length > 1) body.append(el('h3', '', 'Espacio'), chips(s.open.map(o => ({id: o.level, label: 'Nivel ' + o.level + ' (' + o.remaining + ')'})), level, r => openShape(s, {...chosen, level: r.id})));
      if (!self) body.append(el('h3', '', '¿A quién?'), chips([{id: 'player', label: 'Tú'}, ...near.map(v => ({id: v.id, label: v.label + ' · ' + feet(v.distance)}))], id, r => openShape(s, {level, id: r.id})));
      const cr = id === 'player' ? me().level : data.monsters[a.bestiaryId]?.cr ?? 0, rows = Forms.options(s.id === 'true-polymorph' ? 'true-polymorph' : Forms.SPELLS[s.id], {cr}); if (foe) rows.reverse();
      body.append(el('h3', '', foe ? 'En qué lo conviertes (salva Sabiduría)' : '¿En qué?'), formGrid(rows, r => { if (s.why) throw Error(s.why); castShape(s, {id, level, form: r.id, foe}); }), button('tb-second', 'Otros conjuros', openSpells));
    }
    function castShape(s, {id, level, form, foe}) {
      if (foe && !ensureFight(id) && !mine()) { closeDialog(); return; } const dc = me().spellcasting?.dc || 13;
      if (!E.castSpell({origin: s.grant.origin, id: s.id, targets: [id], level, concentration: true, stowed: true, agreed: true})) throw Error('No se pudo lanzar.'); closeDialog(); deeds?.act('player'); const who = label(id), c = me().spellcasting?.concentration, a = id === 'player' ? null : E.mapActor(id);
      let why = a && Forms.immune(a) ? 'cambia de forma por naturaleza y no le afecta' : ''; if (!why && foe) { const n = JSON.parse(JSON.stringify(state)), save = combat.savingThrow(n.actors[id], 'wis', dc, {random: E.random, magical: true, stakes: {spellId: s.id, condition: 'incapacitated'}}); n.revision++; E.commitCreature(n); if (save.success) why = 'resiste (' + ((save.roll || 0) + (save.bonus || 0)) + ' contra CD ' + dc + ')'; }
      if (why) { const n = JSON.parse(JSON.stringify(state)); if (n.player.spellcasting) n.player.spellcasting.concentration = null; n.revision++; E.commitCreature(n); say(s.name + ': ' + label(id) + ' ' + why + '.', 3400); return; }
      E.transform(id, {form, kind: Forms.SPELLS[s.id], owner: 'player', actionId: c?.actionId || null, expires: E.readMinute() + 60, concentrating: !!c}); become(id, form, who);
    }
    // El DM transforma a quien quiera, sin tiradas, y lo devuelve a su forma.
    function dmShape(id) { const body = sheetOf('form', 'Transformar a ' + real(id)); dialog.classList.add('tb-dm-shade'); body.append(el('p', 'tb-note', 'Sin tiradas ni concentración: dura hasta que lo deshagas o llegue a 0 PG.'), formGrid(Forms.options('dm', {cr: 30}), r => { const who = label(id); E.transform(id, {form: r.id, kind: 'dm', owner: id}); become(id, r.id, who); openDm('Escena'); })); }
    // Donde tocas va el conjuro; la ráfaga sale de ti, así que solo gira.
    const aimAt = q => { if (Walls.SPELLS[placing.s.id].beam) { const p = E.player(); placing.at = {...p}; placing.angle = Math.atan2(q.z - p.z, q.x - p.x); } else placing.at = q; };
    /* ---------- muros mágicos: se ven sobre el mapa antes de gastar nada ---------- */
    const wallForm = p => p.bolt ? {floor: p.at.floor, c: {x: p.at.x, z: p.at.z}, r: p.bolt.feet * .3048} : Walls.shape(p.s.id, p.at, {angle: p.angle, feet: p.feet, ring: p.ring, level: Math.max(p.level || 0, p.s.level || 0)});
    const wallView = () => { if (!placing) return null; const f = wallForm(placing); return {spell: placing.s.id, bolt: !!placing.bolt, level: placing.level, side: placing.side, ...f, preview: true, bad: !!wallWhy(placing)}; };
    const reachOf = s => { const m = /^(\d+)/.exec(data.spells[s.id].range); return m ? +m[1] : 60; };
    function wallWhy(p) { const at = E.player(), info = Walls.SPELLS[p.s.id]; if (info.beam) return p.zone && !(state.walls || []).some(x => x.id === p.zone) ? 'Ese conjuro ya no está.' : ''; if (atOnce(info)) return ''; if (info.prism) { const form = {spell: p.s.id, ...wallForm(p)}; if (['player', ...visible().map(v => v.id)].some(id => Walls.inside(form, position(id), .1))) return 'Hay alguien en medio.'; } if (p.zone) { const w = (state.walls || []).find(x => x.id === p.zone), far = w ? Math.hypot(p.at.x - w.c.x, p.at.z - w.c.z) / .3048 : Infinity, max = p.bolt ? Walls.SPELLS[p.s.id].r : Walls.SPELLS[p.s.id].move.feet; return !w ? 'Ese conjuro ya no está.' : far > max + 1e-6 ? p.bolt ? 'Fuera de la nube.' : 'Solo se mueve ' + max + ' pies.' : ''; } return participants.distance(at, p.at) > reachOf(p.s) + 1e-6 ? 'Está a más de ' + reachOf(p.s) + ' pies.' : !clear(at, p.at) ? 'No ves ese punto.' : ''; }
    const atOnce = info => info.aura || info.here; // sale de ti: no hay nada que colocar
    function openWall(s, level = s.open[0]?.level ?? s.level) {
      const info = Walls.SPELLS[s.id], body = sheetOf('cast', s.name); body.append(el('p', 'tb-note', info.how + (atOnce(info) || info.beam ? '' : ' Alcance ' + reachOf(s) + ' pies.') + (data.spells[s.id].concentration ? ' Pide concentración.' : ''))); const near = info.wards ? visible().filter(v => v.distance <= info.r && !['undead', 'construct'].includes(E.mapActor(v.id).creatureType)) : []; if (near.length) body.append(el('p', 'tb-note', 'Ya está' + (near.length > 1 ? 'n' : '') + ' dentro: ' + near.map(v => v.label).join(', ') + '. El caparazón no los saca.'));
      if (s.open.length) body.append(el('h3', '', 'Espacio'), chips(s.open.map(o => ({id: o.level, label: 'Nivel ' + o.level + ' (' + o.remaining + ')'})), level, r => openWall(s, r.id)));
      const go = button('tb-main', s.why || (atOnce(info) ? 'Lanzar ' + s.name : info.beam ? 'Apuntar' : 'Colocar en el mapa'), () => { if (!atOnce(info)) return placeWall(s, level); closeDialog(); placing = {s, level, at: {...E.player()}, side: 1}; raiseWall(); }); go.disabled = !!s.why; body.append(go, button('tb-second', 'Otros conjuros', openSpells));
    }
    function placeWall(s, level) {
      closeDialog(); route = null; goal = null; const info = Walls.SPELLS[s.id], p = E.player(), foe = visible().find(v => v.id === picked && v.relation === 'hostile') || visible().find(v => v.relation === 'hostile'), t = foe && position(foe.id), yaw = Number(E.yaw?.()) || 0;
      if (info.beam) { placing = {s, level, at: {...p}, angle: t ? Math.atan2(t.z - p.z, t.x - p.x) : -yaw - Math.PI / 2, side: 1}; say('Toca el mapa para girar el viento.', 3600); return; }
      if (info.cage) { const r = info.ring * .3048, d = t ? Math.hypot(t.x - p.x, t.z - p.z) : 0, k = d > 1.1 ? Math.max(d, r + .8) / d : 1, at = t && participants.distance(p, t) <= reachOf(s) ? {x: p.x + (t.x - p.x) * k, z: p.z + (t.z - p.z) * k} : {x: p.x - Math.sin(yaw) * 6, z: p.z - Math.cos(yaw) * 6}; placing = {s, level, ring: true, at: {floor: p.floor, x: at.x, z: at.z}, side: 1}; say('Toca a quién quieres encerrar.', 3600); return; }
      if (info.zone) { const near = t && participants.distance(p, t) <= reachOf(s) ? t : null, foes = visible().filter(v => v.relation === 'hostile').map(v => position(v.id));
        // Propone el sitio que alcanza a más enemigos sin tocarte.
        const best = near && [0, .5, .9, .97, 1.15].flatMap(k => k ? [0, 1, 2, 3, 4, 5, 6, 7].map(i => [k, i]) : [[0, 0]]).map(([k, i]) => { const form = Walls.shape(s.id, near, {level}), r = info.bolt ? info.bolt.feet * .3048 : form.h || form.r, a = Math.atan2(near.z - p.z, near.x - p.x) + i * Math.PI / 4, at = {floor: p.floor, x: near.x + Math.cos(a) * r * k, z: near.z + Math.sin(a) * r * k}, z = {spell: s.id, ...form, c: {x: at.x, z: at.z}}, on = q => info.bolt ? Math.hypot(q.x - at.x, q.z - at.z) <= info.bolt.feet * .3048 : Walls.inside(z, q); return {at, score: participants.distance(p, at) > reachOf(s) || !clear(p, at) ? -99 : foes.filter(on).length + (on(near) ? .5 : -2) - (on(p) ? 3 : 0) - k * .1}; }).sort((a, b) => b.score - a.score)[0];
        const at = best && best.score > -90 ? best.at : near || {x: p.x - Math.sin(yaw) * 5, z: p.z - Math.cos(yaw) * 5}; placing = {s, level, at: {floor: p.floor, x: at.x, z: at.z}, side: 1}; say('Toca el mapa para elegir dónde.', 3600); return; }
      const at = t ? info.solid || info.prism ? {x: (p.x + t.x) / 2, z: (p.z + t.z) / 2} : {x: t.x, z: t.z} : {x: p.x - Math.sin(yaw) * 3, z: p.z - Math.cos(yaw) * 3};
      placing = {s, level, ring: false, feet: Math.min(30, info.len), at: {floor: p.floor, ...at}, angle: Math.atan2(at.z - p.z, at.x - p.x) + Math.PI / 2, side: 1}; placing.side = -Walls.sideOf(wallForm(placing), p);
      // El prismático no cabe donde hay alguien: si los tienes encima, lo propone a tu espalda para que lo cruces y no te sigan.
      if (info.prism && wallWhy(placing)) { const c = Math.cos(placing.angle - Math.PI / 2), z = Math.sin(placing.angle - Math.PI / 2); search: for (const d of [-1.4, 1.4, -2.6, 2.6, -4, 4, 6, 9]) for (const a of [0, .4, -.4]) { const was = [placing.at, placing.angle]; placing.at = {floor: p.floor, x: p.x + c * d, z: p.z + z * d}; placing.angle += a; if (!wallWhy(placing)) break search; [placing.at, placing.angle] = was; } }
      say('Toca el mapa para mover el muro.', 3600);
    }
    // Mover una zona propia o pedirle otro rayo.
    function aimZone(w) { const info = Walls.SPELLS[w.spell], foe = visible().find(v => v.id === picked && v.relation === 'hostile') || visible().find(v => v.relation === 'hostile'), t = foe && position(foe.id); route = null; goal = null; placing = {s: {id: w.spell, name: info.name}, zone: w.id, level: w.level, bolt: info.bolt || null, at: info.beam ? {...E.player()} : {floor: w.floor, x: t?.x ?? w.c.x, z: t?.z ?? w.c.z}, side: 1, ...(info.beam ? {angle: t ? Math.atan2(t.z - w.c.z, t.x - w.c.x) : w.dir} : {})}; say(info.bolt ? 'Toca dónde cae el rayo.' : info.beam ? 'Toca hacia dónde sopla.' : 'Toca adónde lo mueves.', 3000); }
    // Mientras colocas algo, la cámara va adonde lo pones; al soltarlo se queda un momento.
    const gaze = () => { if (placing) { const p = E.player(), dx = placing.at.x - p.x, dz = placing.at.z - p.z, d = Math.hypot(dx, dz), k = Walls.SPELLS[placing.s.id].r > 30 && !placing.bolt && d > 15 ? 15 / d : 1, at = {floor: p.floor, x: p.x + dx * k, z: p.z + dz * k}; glance = {at, until: Date.now() + 1400}; return at; } return glance && Date.now() < glance.until ? glance.at : null; };
    function raiseWall() {
      if (placing.zone) { const p = placing, why = wallWhy(p); if (why) throw Error(why); const text = E.zoneAct(p.zone, {to: Walls.SPELLS[p.s.id].beam ? {floor: p.at.floor, x: p.at.x + Math.cos(p.angle), z: p.at.z + Math.sin(p.angle)} : p.at}); placing = null; deeds?.act('player'); say(text, 3600); if (picked && !(E.mapActor(picked)?.hp > 0)) picked = null; return; }
      const p = placing, s = p.s, zone = !!Walls.SPELLS[s.id].zone, why = spells().find(x => x.id === s.id)?.why || wallWhy(p); if (why) throw Error(why); const foe = visible().find(v => v.relation === 'hostile'); if (foe && !ensureFight(foe.id) && !mine()) { placing = null; return; }
      const form = wallForm(p); if (!E.castSpell({origin: s.grant.origin, id: s.id, targets: ['player'], level: p.level, concentration: !zone || !!data.spells[s.id].concentration, stowed: true, agreed: true})) throw Error('No se pudo lanzar.');
      placing = null; deeds?.act('player'); const c = me().spellcasting?.concentration, r = E.walls.raise({spell: s.id, owner: 'player', level: Math.max(p.level || 0, s.level), dc: me().spellcasting?.dc || 13, side: p.side, actionId: c?.spellId === s.id ? c.actionId : null, ...(zone ? {tier: me().level >= 17 ? 4 : me().level >= 11 ? 3 : me().level >= 5 ? 2 : 1} : {}), ...form});
      if (zone) { const hit = Walls.SPELLS[s.id].bolt && r?.wall ? E.walls.bolt(r.wall.id, p.at) : r; say(s.name + (hit?.text ? ': ' + hit.text : ' en el mapa') + '.', 3600); if (picked && !(E.mapActor(picked)?.hp > 0)) picked = null; return; }
      say(s.name + ' en pie' + (r?.rows.length ? ': ' + r.rows.map(x => label(x.id) + ' ' + x.damage + ' PG' + (x.saved ? ' (salva)' : '')).join(', ') : '') + '.', 3600); if (picked && !(E.mapActor(picked)?.hp > 0)) picked = null;
    }
    function placingBar() {
      if (Walls.SPELLS[placing.s.id].zone) {
        const p = placing, info = Walls.SPELLS[p.s.id], form = {spell: p.s.id, ...wallForm(p)}, spot = q => p.bolt || info.bolt ? Math.hypot(q.x - p.at.x, q.z - p.at.z) <= info.bolt.feet * .3048 + .35 : Walls.hot(form, q), under = visible().filter(v => spot(position(v.id)) && (!info.foes || v.relation === 'hostile')), why = wallWhy(p), harm = (info.make || info.touch || info.tread || info.bolt) && !info.beam;
        bar.replaceChildren(big3('main', p.bolt || info.bolt ? '⚡' : info.beam ? '💨' : p.zone ? '➤' : '✨', p.bolt ? 'Lanzar rayo' : p.zone ? info.beam ? 'Girar' : 'Mover aquí' : 'Lanzar', why || (under.length ? 'Alcanza a ' + under.length : 'Nadie dentro') + (harm && !info.foes && spot(E.player()) ? ' ¡y a ti!' : ''), raiseWall, why), big3('end', '✕', 'Cancelar', '', () => { placing = null; })); return;
      }
      const p = placing, info = Walls.SPELLS[p.s.id], form = {spell: p.s.id, side: p.side, ...wallForm(p)}, under = visible().filter(v => info.make || info.touch ? Walls.inside(form, position(v.id), .5) : false), why = wallWhy(p), sizes = [10, 20, 30, 40, 60, 100].filter(n => n <= info.len);
      const trapped = info.cage ? visible().filter(v => Walls.sideOf(form, position(v.id)) > 0) : [], rows = [big3('main', '🧱', info.cage ? 'Encerrar' : 'Levantar', why || (info.cage ? (trapped.length ? 'a ' + trapped.map(v => v.label).join(', ') : 'Nadie dentro') + (Walls.sideOf(form, E.player()) > 0 ? ' ¡y a ti!' : '') : info.prism ? 'Tú y los tuyos lo cruzan' : (under.length ? 'Alcanza a ' + under.length : 'No daña a nadie') + ((info.make || info.touch) && Walls.inside(form, E.player(), .5) ? ' ¡y a ti!' : info.side && Walls.hot(form, E.player()) ? ' · ¡te quema!' : '')), raiseWall, why)];
      if (!p.ring && !info.cage) rows.push(big3('', '↻', 'Girar', '', () => { p.angle += Math.PI / 8; }), big3('', '↔', p.feet + ' pies', 'largo', () => { p.feet = sizes[(sizes.indexOf(p.feet) + 1) % sizes.length]; }));
      if (info.ring && !info.cage) rows.push(big3('', p.ring ? '╱' : '◯', p.ring ? 'Línea' : 'Anillo', p.ring ? '' : info.ring * 2 + ' pies', () => { p.ring = !p.ring; p.side = p.ring ? 1 : -Walls.sideOf(wallForm(p), E.player()); }));
      if (info.side) rows.push(big3('', '🔥', 'Lado', p.ring ? p.side > 0 ? 'quema dentro' : 'quema fuera' : p.side === Walls.sideOf(form, E.player()) ? 'quema hacia ti' : 'quema al otro lado', () => { p.side *= -1; }));
      rows.push(big3('end', '✕', 'Cancelar', '', () => { placing = null; })); bar.replaceChildren(...rows);
    }
    function openMore() {
      const body = sheetOf('more', 'Más acciones'), grid = el('div', 'tb-grid'), fight = !!turns();
      const item = (title, help, run, off) => { const b = button('tb-item' + (off ? ' off' : ''), '', () => { if (off) throw Error(off); closeDialog(); run(); }); b.append(el('strong', '', title), el('small', '', off || help)); grid.append(b); };
      if (fight) {
        const spent = bestiary.ownActionAvailable(state, 'player') ? '' : 'Acción gastada';
        item('Correr', 'Duplica tu movimiento.', dash, spent); item('Esquivar', 'Te atacan con desventaja.', dodge, spent); item('Destrabarse', 'Moverte no provoca ataques.', disengage, spent); item('Esconderse', 'Sigilo contra su percepción.', () => hide('action'), spent);
      } else {
        item('Descanso corto', '1 hora: dados de golpe y algunos usos.', () => rest('short-rest')); item('Descanso largo', '8 horas: todo como nuevo.', () => rest('long-rest'));
        item('Gastar dado de golpe', me().hitDice.available + ' de ' + me().hitDice.total + ' (d' + me().hitDice.sides + ')', hitDie, !E.hitDieWindow() ? 'Primero haz un descanso corto' : me().hp >= me().maxHp ? 'Estás al máximo' : !me().hitDice.available ? 'No quedan' : '');
      }
      if (root.FHDndActorsRuntime) item('Aspecto', 'Cambia cómo se ve tu personaje.', openLooks);
      if (win.matchMedia?.('(pointer:fine)').matches) item('Teclado', 'Todos los atajos para jugar en PC.', openKeys);
      const hold = me().spellcasting?.concentration, held = hold && (root.FH_DND_CONTENT_TEXT?.spellNames?.[hold.spellId] || hold.spellId); if (hold) item('Dejar de concentrarte', 'Termina ' + held + '. No gasta nada.', () => { const n = JSON.parse(JSON.stringify(state)); n.player.spellcasting.concentration = null; n.revision++; E.commitCreature(n); say('Dejas de concentrarte en ' + held + '.', 2400); });
      if (me().conditions?.includes('prone')) item('Levantarse', 'Gasta la mitad de tu velocidad.', standUp);
      for (const row of kit?.list(state, {now: E.readMinute()}) || []) item(row.label + (row.max ? ' (' + row.remaining + '/' + row.max + ')' : ''), row.help, () => classTap(row), row.enabled ? '' : row.why);
      item('Más opciones de la ficha', 'Dotes, agarres, objetos y reglas.', openSheet);
      if (fight) item('Terminar combate', 'Si huyen o hacen las paces.', () => { if (win.confirm('¿Terminar el combate?')) endFight('Fin del combate.'); });
      body.append(grid);
    }
    // El aspecto sale al azar, pero creíble; se puede sortear otro o traer uno hecho en el Motor de personajes.
    function openLooks() {
      const R = root.FHDndActorsRuntime, name = me().name || '', body = sheetOf('looks', 'Aspecto de ' + (name || 'tu personaje')), row = el('div', 'tb-row tb-looks'), top = el('div', 'tb-speech'), box = el('textarea', 'tb-ficha'), why = el('p', 'tb-note', ''), on = R.enabled(); box.rows = 4; box.placeholder = 'Pega aquí la ficha'; box.setAttribute('aria-label', 'Ficha del Motor de personajes');
      row.append(button('tb-chip', '🎲 Otro al azar', () => { why.textContent = R.again(name) ? 'Listo, se está vistiendo. Si no te gusta, sortea otro.' : 'Este navegador no dejó guardarlo.'; }), button('tb-chip', on ? 'Volver a las fichas' : 'Usar personajes 3D', () => { R.enable(!on); closeDialog(); }));
      let drawn = ''; const mirror = () => { if (!body.isConnected) return; const src = R.portrait('player'); if (src && src !== drawn) { drawn = src; top.querySelector('.tb-face')?.remove(); const pic = root.FHDndActors.portrait(doc, 'player'); if (pic) top.prepend(pic); } setTimeout(mirror, 400); };
      top.append(el('p', 'tb-note', 'La ropa sigue tu clase, tu armadura y tu arma. La cara, el pelo y los colores son al azar.')); body.append(top, row, el('p', 'tb-note', '¿Ya lo hiciste en tu Motor de personajes? Ahí, en Exportar, copia la ficha y pégala aquí.'), box, button('tb-chip', 'Usar esta ficha', () => { const r = R.paste(name, box.value); why.textContent = r.ok ? 'Listo, ahora te ves así.' : r.why; }), why); mirror();
    }
    function classTap(row) {
      if (row.target === 'form') return openWild(row); if (row.target === 'enemy') { if (!picked) throw Error('Toca a un enemigo.'); return useClass(row, {targetId: picked}); }
      if (row.target === 'heal') {
        const list = [{id: 'player', label: 'Tú · ' + me().hp + '/' + me().maxHp}, ...visible().filter(v => v.relation !== 'hostile' && v.distance <= 5).map(v => ({id: v.id, label: v.label}))];
        const body = sheetOf('heal', row.label); body.append(el('p', 'tb-note', 'Reserva: ' + row.remaining + ' PG.'), chips(list, '', r => { closeDialog(); useClass(row, {targetId: r.id}); })); return;
      }
      useClass(row);
    }
    function talkTo(id) { if (turns()) throw Error('Ahora están peleando.'); goNear(id, 8, () => openTalk(id)); }
    // A quién atiende el jugador ahora mismo: esa persona se queda quieta y lo mira.
    function attention(now) {
      if (picked !== pickedWas) { pickedWas = picked; pickedAt = now; } if (turns()) return null;
      if (dialogKind === 'talk' || doc.querySelector?.('.dnd-roll-overlay')) talkAt = now; if (talking && now - talkAt < 2500) return talking; talking = null;
      const id = route?.id || (now - pickedAt < 9000 ? picked : null); return id && E.mapActor(id) && relation(id) !== 'hostile' && distance(id) <= 60 ? id : null;
    }
    /* ---------- idiomas y conjuros en la charla ---------- */
    const Tongues = root.FHDndTongues, linkTo = id => Tongues?.link(me(), E.mapActor(id)) || {hear: true, speak: true}, charmed = id => !!E.mapActor(id)?.conditions?.includes('charmed'), swayed = new Set();
    function tongueNote(body, id) {
      const l = linkTo(id), list = Tongues?.speaks(E.mapActor(id)) || []; if (l.mute || !list.length) return; const names = Tongues.join(list.map(Tongues.name));
      if (l.via) body.append(el('p', 'tb-note', 'Habla ' + names + (l.speak ? '. Don de lenguas: se entienden.' : '. Comprender idiomas: lo entiendes, pero no puedes contestarle.')));
      else if (!l.hear) body.append(el('p', 'tb-note', 'Habla ' + names + ' y no lo entiendes. Prueba con señas, con Comprender idiomas o Don de lenguas, o busca a alguien que traduzca.')); else if (l.language !== 'common') body.append(el('p', 'tb-note', 'Hablan en ' + Tongues.name(l.language) + '.'));
    }
    // [cuándo se ofrece, qué hace, salvación, a quién apunta]
    const SOCIAL = {
      'comprehend-languages': {when: l => !l.hear && !l.mute, help: 'Entender lo que dice, 1 hora', self: true}, tongues: {when: l => !l.speak && !l.mute, help: 'Entenderse los dos, 1 hora', self: true},
      'charm-person': {when: (l, a, id) => a.creatureType === 'humanoid' && !charmed(id), help: 'Te tratará como a una amistad, 1 hora'}, suggestion: {when: l => l.speak, help: 'Hará lo próximo razonable que pidas', save: 'wis'}, 'calm-emotions': {when: () => true, help: 'Quitarle el miedo o el enojo'},
      'zone-of-truth': {when: l => l.hear, help: 'Aquí nadie podrá mentir', save: 'cha'}, 'detect-thoughts': {when: l => !l.mute, help: 'Leer lo que piensa', save: 'wis', self: true},
      geas: {when: (l, a, id) => l.speak && !!E.control && !obeys(id) && !E.control.refuses('geas', id, 'player'), help: 'Cumplirá lo que le ordenes 30 días', oath: true}
    };
    function offerMagic(body, id, done, again) {
      if (turns()) return; const l = linkTo(id), a = E.mapActor(id), rows = spells().filter(s => SOCIAL[s.id] && SOCIAL[s.id].when(l, a, id)); if (!rows.length) return; const grid = el('div', 'tb-grid');
      for (const s of rows) { const b = button('tb-item with-pic' + (s.why ? ' off' : ''), '', () => { if (s.why) throw Error(s.why); castSocial(id, s, done, again); }); b.append(el('span', 'tb-glyph', '✨'), el('strong', '', s.name), el('small', '', s.why || SOCIAL[s.id].help + (s.level ? ' · gasta nivel ' + (s.open[0]?.level ?? s.level) : ''))); grid.append(b); }
      body.append(el('h3', '', 'Con magia'), grid);
    }
    const obeys = id => E.control?.sworn(id)?.owner === 'player';
    function castSocial(id, s, done, again) {
      const rule = SOCIAL[s.id], ids = rule.self || rule.oath ? ['player'] : [id], level = s.open[0]?.level ?? s.level, sum = magic.spellSummary(me(), s.grant, Math.max(s.level, level || 0)) || {};
      if (!E.castSpell({origin: s.grant.origin, id: s.id, targets: ids, level, concentration: sum.concentration ?? data.spells[s.id]?.concentration, stowed: true, agreed: true})) return;
      if (buffs?.supports(s.id)) { afterCast(s.id, ids, level); return again(); }
      const took = rule.oath ? E.control.cast({by: 'player', spell: s.id, targets: [id], level, dc: me().spellcasting?.dc || 13}).hit.length > 0 : s.id === 'charm-person' ? charmed(id) : !rule.save || !combat.savingThrow(E.mapActor(id), rule.save, me().spellcasting?.dc || 10, {random: E.random, magical: true, stakes: {spellId: s.id}}).success; done(s.id, took);
    }
    // La primera vez solo se ve a «Guardia» o «Aldeana»: el nombre se pregunta, y hace falta un idioma en común.
    function askName(id, again) {
      if (!stranger(id) || !(E.mapActor(id)?.hp > 0)) return null; const b = button('tb-item with-pic', '', () => {
        const a = E.mapActor(id), l = linkTo(id), said = Npc.introduce(a); if (Tongues && (!l.hear || !l.speak)) { say('No se entienden: no logras saber cómo se llama.', 3600); return; }
        E.meet(id); talking = id; talkAt = Date.now(); again(said);
      }); b.append(el('span', 'tb-glyph', '👋'), el('strong', '', '¿Cómo te llamas?'), el('small', '', 'Todavía no sabes su nombre')); return b;
    }
    function openTalk(id, said = '') {
      talking = id; talkAt = Date.now();
      if (tale?.talk(id, null, said)) return;
      const a = E.mapActor(id), seen = root.FHDndNpc?.publicView?.(a), npc = said && seen ? {...seen, greeting: said} : seen, l = linkTo(id), body = sheetOf('talk', label(id)), first = el('p', 'tb-speech');
      if (npc?.greeting) { const h = Tongues?.hear(me(), a, npc.greeting) || {text: npc.greeting}; first.append(h.tongue ? Tongues.draw(doc, h.text, h.tongue) : '«' + h.text + '»'); } else first.textContent = relation(id) === 'hostile' ? 'Te mira con mala cara.' : 'Te mira y espera a que hables.';
      const face = root.FHDndActors?.portrait(doc, id); if (face) first.prepend(face); body.append(first); tongueNote(body, id); const grid = el('div', 'tb-grid'), dc = 12 - (charmed(id) ? 5 : 0), ask = askName(id, words => openTalk(id, words)); if (ask) grid.append(ask);
      const verbs = l.speak || !Tongues ? [['persuasion', 'Persuadir', 'Pedir algo de buena manera'], ['deception', 'Engañar', 'Contar una mentira'], ['intimidation', 'Intimidar', 'Amenazar'], ['insight', 'Leer intenciones', '¿Dice la verdad?'], ['performance', 'Actuar', 'Contar una historia o cantar']] : [['performance', 'Hablar con señas', 'Entender lo básico sin palabras'], ['insight', 'Leer intenciones', 'Su cara también dice cosas'], ['intimidation', 'Intimidar', 'Un gesto basta']];
      for (const [skill, title, help] of verbs) {
        const b = button('tb-item', '', () => { closeDialog(); if ((swayed.delete(id) || obeys(id)) && skill !== 'insight') { say(label(id) + ' hace lo que le pides sin discutir.', 3600); return; } if (title === 'Hablar con señas') return rollFor(skill, dc, r => { const words = r.success && npc?.greeting ? Tongues.gist(npc.greeting) : []; say(!r.success ? 'Mueves las manos, pero no se entienden.' : words.length ? 'Por señas entiendes algunas palabras: ' + words.join(', ') + '.' : 'Por señas se entienden en lo básico.', 7000); }); E.requestTest('skill', skill, dc, {knownDifficulty: false}); }); b.classList.add('with-pic'); b.append(pic(skill, '💬'), el('strong', '', title), el('small', '', help)); grid.append(b);
      }
      body.append(grid);
      offerMagic(body, id, (kind, took) => {
        const who = label(id); if (kind === 'suggestion' && took) swayed.add(id);
        say({'charm-person': took ? who + ' te trata como a una vieja amistad durante 1 hora.' : who + ' parpadea y sigue igual.', geas: took ? who + ' queda atado a tu orden durante 30 días. Lo que le pidas, lo hará.' : who + ' resiste, y se da cuenta.', suggestion: took ? who + ' te escucha con la mirada perdida. Pídele algo razonable.' : who + ' resiste, y se da cuenta.', 'calm-emotions': who + ' respira hondo y se calma.', 'zone-of-truth': took ? who + ' no puede mentirte durante 10 minutos.' : 'Sabes que ' + who + ' resistió: aún puede mentir.', 'detect-thoughts': took ? 'Entras en la mente de ' + who + ': el DM te cuenta qué piensa.' : 'Solo captas lo que ' + who + ' piensa por encima, y se da cuenta.'}[kind], 5200); openTalk(id);
      }, () => openTalk(id));
    }
    // El DM decide qué habla cada quien, también a media partida.
    function tongueDesk() {
      if (!Tongues) return null; const people = E.mapIds().filter(id => E.mapActor(id)?.hp > 0 && (Tongues.speaks(E.mapActor(id)).length || E.mapActor(id).creatureType === 'humanoid')); if (!people.length) return null;
      const box = el('div', 'tb-field'), pickOne = el('select'), holder = el('div'); pickOne.setAttribute('aria-label', 'Persona'); for (const id of people) { const o = el('option', '', real(id)); o.value = id; pickOne.append(o); } if (people.includes(picked)) pickOne.value = picked;
      const paint = () => { const id = pickOne.value, list = Tongues.speaks(E.mapActor(id)); holder.replaceChildren(chips(['common', ...Tongues.CHOICES].map(k => ({id: k, label: Tongues.name(k)})), list, r => {
        const next = list.includes(r.id) ? list.filter(k => k !== r.id) : [...list, r.id]; if (!next.length) throw Error('Tiene que hablar al menos un idioma.'); const n = JSON.parse(JSON.stringify(state)), a = n.actors[id]; a.npc = {version: 1, name: real(id), sourceItem: id, ...(a.npc || {}), languages: next}; n.revision++; E.commitCreature(n); paint();
      })); }; pickOne.addEventListener('change', paint); paint(); box.append(el('h3', '', 'Idiomas de cada quien'), pickOne, holder, el('small', '', 'Si tu personaje no lo habla, verá runas.')); return box;
    }

    /* ---------- DM ---------- */
    const drawer = {};
    function adopt() {
      const pull = (tab, selectors) => { for (const s of selectors) for (const n of E.sidebar()?.querySelectorAll?.(s) || []) { (drawer[tab] = drawer[tab] || []).push(n); n.remove(); if ('open' in n) n.open = true; } };
      pull('Mundo', ['.dnd-map-weather', '.dnd-map-vigia', '.fh-dnd-clock', '.dnd-expedition']); pull('Criaturas', ['.dnd-map-life', '.dnd-map-participants']); pull('Reglas', ['.dnd-tactical-movement', '.dnd-grapple', '.dnd-forced-sleep', '.dnd-opportunity-practice', '.dnd-glossary']);
    }
    function openDm(tab = 'Escena') {
      if (typeof tab !== 'string') tab = 'Escena';
      const body = sheetOf('dm', 'DM'); dialog.classList.add('tb-dm-shade');
      body.append(chips(['Escena', ...(tale ? ['Historia'] : []), 'Criaturas', 'Mundo', 'Reglas'].map(id => ({id, label: id})), tab, r => openDm(r.id)));
      if (tab === 'Historia' && tale) { tale.dm(body, () => openDm('Historia')); return; }
      if (tab !== 'Escena') { const holder = el('div', 'fh-dnd-status tb-adopted'); if (tab === 'Criaturas') { holder.append(spawner()); const tongue = tongueDesk(); if (tongue) holder.append(tongue); } for (const n of drawer[tab] || []) holder.append(n); body.append(holder); return; }
      const auto = el('label', 'tb-switch'), check = el('input'); check.type = 'checkbox'; check.checked = autoOn(); check.addEventListener('change', () => { try { win.localStorage.setItem(AUTO_KEY, check.checked ? '1' : '0'); } catch {} });
      auto.append(check, el('span', '', 'Combate automático: empieza cuando un enemigo te ve'));
      const ai = el('label', 'tb-switch'), aiCheck = el('input'); aiCheck.type = 'checkbox'; aiCheck.checked = E.aiEnabled(); aiCheck.addEventListener('change', () => E.setAiEnabled(aiCheck.checked)); ai.append(aiCheck, el('span', '', 'Turnos automáticos: las criaturas juegan por su cuenta'));
      const grow = el('label', 'tb-switch'), growCheck = el('input'); growCheck.type = 'checkbox'; growCheck.checked = autoLevel(); growCheck.addEventListener('change', () => { try { win.localStorage.setItem(LEVEL_KEY, growCheck.checked ? '1' : '0'); } catch {} if (growCheck.checked) { closeDialog(); act(raise); } }); grow.append(growCheck, el('span', '', 'Nivel automático: sube al juntar los PX'));
      body.append(auto, ai, grow);
      const xp = XP?.progress(me()); if (xp) { const line = el('div', 'tb-row tb-xp-row'); line.append(el('span', 'tb-note', me().name + ': ' + xp.xp + (xp.to === null ? ' PX' : ' de ' + xp.to + ' PX'))); for (const n of [50, 200, 1000]) line.append(button('tb-mini tb-wide', '+' + n, () => { if (turns()) throw Error('Termina el combate primero.'); closeDialog(); gainXp(n, 'El DM te premia:'); })); body.append(line); }
      const rows = E.mapIds().map(id => ({id, a: E.mapActor(id)})).sort((x, y) => (y.a.hp > 0) - (x.a.hp > 0) || distance(x.id) - distance(y.id));
      body.append(el('h3', '', 'En el mapa (' + rows.length + ')')); if (!rows.length) body.append(el('p', 'tb-note', 'No hay criaturas. Añádelas en «Criaturas».'));
      for (const {id, a} of rows) {
        const line = el('div', 'tb-line'), info = el('span', 'tb-line-text'); info.append(el('strong', '', real(id)), el('small', '', a.hp + '/' + a.maxHp + ' PG · CA ' + combat.armorClass(a) + ' · ' + (Number.isFinite(distance(id)) ? feet(distance(id)) : 'otro piso') + (a.conditions?.length ? ' · ' + conditionsOf(a).join(', ') : '')));
        const change = amount => { const n = JSON.parse(JSON.stringify(state)), t = n.actors[id]; t.hp = Math.max(0, Math.min(t.maxHp, t.hp + amount)); n.revision++; E.commitCreature(n); openDm('Escena'); };
        const side = el('select'); side.setAttribute('aria-label', 'Relación'); for (const [v, t] of Object.entries(participants.relations)) { const o = el('option', '', t); o.value = v; side.append(o); } side.value = a.mapParticipant.relation;
        side.addEventListener('change', () => act(() => { const n = JSON.parse(JSON.stringify(state)); n.actors[id].mapParticipant.relation = side.value; n.revision++; E.commitCreature(n); }));
        const minus = button('tb-mini', '−5', () => change(-5)), plus = button('tb-mini', '+5', () => change(5)), gone = button('tb-mini', '✕', () => { if (turns()?.order.includes(id)) throw Error('Termina el combate para quitarla.'); if (!win.confirm('¿Quitar a ' + real(id) + ' del mapa?')) return; E.commitCreature(bestiary.remove(state, id)); openDm('Escena'); });
        if (Forms) line.classList.add('has-form');
        minus.setAttribute('aria-label', 'Quitar 5 PG'); plus.setAttribute('aria-label', 'Dar 5 PG'); gone.setAttribute('aria-label', 'Quitar del mapa'); line.append(info, side, minus, plus, ...(ghostButton(id)), ...(Forms && a.hp > 0 ? [shapeButton(id)] : []), ...(E.control && a.hp > 0 && !a.possessed && !a.held?.ghost || a.held?.exile ? [hexButton(id)] : []), gone); body.append(line);
        const L = a.hp > 0 ? legend(id) : null; if (L) body.append(legendDesk(id, L));
      }
      const whispers = E.directorLog?.() || []; if (whispers.length) {
        const box = el('details', 'tb-whispers'), list = el('ul'); box.append(el('summary', '', 'Lo que el Director les sopla (' + whispers.length + ')'));
        for (const h of whispers.slice(0, 10)) list.append(el('li', '', 'R' + h.round + ' · ' + h.to + ' (INT ' + h.int + '): ' + h.text)); box.append(list, el('p', 'tb-note', 'Solo tú lo ves. Entre más INT, más pistas y más claras.')); body.append(box);
      }
      const row = el('div', 'tb-row');
      row.append(button('tb-second', turns() ? 'Terminar combate' : 'Empezar combate con los que están cerca', () => { if (turns()) { endFight('Fin del combate.'); openDm('Escena'); return; } const ids = visible().filter(v => v.relation !== 'neutral').map(v => v.id); if (!ids.length) throw Error('No hay nadie a la vista.'); startFight(ids); }),
        button('tb-second', 'Curar al personaje', () => { E.commitCreature(kit.wake(state, me().maxHp)); say('Personaje curado.'); openDm('Escena'); }), ...(Forms ? [button('tb-second', Forms.now(me()) ? 'Devolver al personaje a su forma' : 'Transformar al personaje', () => { if (Forms.now(me())) { E.unform('player'); openDm('Escena'); } else dmShape('player'); })] : []), ...(E.control ? [button('tb-second', E.control.effects('player').length ? 'Librar al personaje de conjuros' : 'Hechizar al personaje', () => { if (E.control.effects('player').length) { E.control.clear('player'); openDm('Escena'); } else dmHex('player'); })] : []));
      body.append(row);
    }
    // El fantasma: el DM lo mete en alguien sin tirada, o lo saca.
    function ghostButton(id) {
      const a = E.mapActor(id), out = !!a?.possessed || a?.held?.ghost && !a.held.exile && !a.held.jar; if (!E.possess || !(a?.hp > 0) || !out && (!turns() || !E.possess.rule(id))) return [];
      const b = button('tb-mini', out ? '👻↩' : '👻', () => { if (out) { say(E.possess.release(a.possessed ? id : a.held.by, 'dm'), 2600); openDm('Escena'); } else dmPossess(id); }); b.setAttribute('aria-label', out ? 'Sacar al fantasma' : 'Poseer a alguien'); return [b];
    }
    function dmPossess(id) {
      const body = sheetOf('form', real(id) + ': ¿en quién entra?'), list = ['player', ...visible().map(v => v.id)].filter(k => k !== id && !E.possess.refuses(k, id)); dialog.classList.add('tb-dm-shade');
      body.append(el('p', 'tb-note', 'Sin tirada. Controla ese cuerpo hasta que caiga, lo expulsen o lo saques tú.'), list.length ? chips(list.map(k => ({id: k, label: k === 'player' ? 'El personaje' : real(k)})), '', r => { const who = label(id); say(who + ': ' + E.possess.attempt(id, r.id, {free: true}), 3400); openDm('Escena'); }) : el('p', 'tb-note', 'No hay a la vista ningún humanoide que pueda poseer.'));
    }
    function shapeButton(id) { const on = Forms.now(id === 'player' ? me() : E.mapActor(id)), b = button('tb-mini', on ? '↩' : '🐾', () => { if (on) { E.unform(id); openDm('Escena'); } else dmShape(id); }); b.setAttribute('aria-label', on ? 'Volver a su forma' : 'Transformar'); return b; }
    // Lo legendario de un jefe: puntos, resistencia y cada opción a mano, para cuando el DM quiera decidir él.
    const openLegends = new Set();
    function legendDesk(id, L) {
      const box = el('details', 'tb-legend'), why = E.legend.blocked(id), kinds = {strike: 'Ataque', use: 'Efecto con salvación', move: 'Movimiento', blink: 'Teletransporte', heal: 'Curación', spell: 'Conjuro', detect: 'Percepción', dm: 'La cuentas tú'};
      box.open = openLegends.has(id); box.addEventListener('toggle', () => box.open ? openLegends.add(id) : openLegends.delete(id));
      box.append(el('summary', '', [L.max ? 'Acciones legendarias ' + '★'.repeat(L.left) + '☆'.repeat(L.max - L.left) : '', L.resistMax ? 'Resistencia legendaria ' + L.resistLeft + ' de ' + L.resistMax : ''].filter(Boolean).join(' · ')));
      if (L.rows.length) {
        box.append(el('p', 'tb-note', (E.aiEnabled() ? 'Las usa sola al acabar el turno de otro. También puedes elegir tú. ' : 'Elige al acabar el turno de otro. ') + why));
        for (const r of L.rows) { const b = button('tb-second', '', () => { const done = E.legend.use(id, r.id); closeDialog(); if (r.kind === 'dm') say(label(id) + ', ' + r.label.toLowerCase() + ': ' + r.text, 9000); return done; }); b.append(el('strong', '', r.label), el('small', '', '★'.repeat(r.cost) + ' · ' + kinds[r.kind])); b.title = r.text; b.disabled = !!why || r.cost > L.left; box.append(b); }
      }
      return box;
    }
    function spawner() {
      const wrap = el('div', 'tb-spawn'), search = el('input'), list = el('div', 'tb-grid'); let side = 'hostile'; search.type = 'search'; search.placeholder = 'Buscar criatura (goblin, lobo, guardia…)'; search.setAttribute('aria-label', 'Buscar criatura');
      const names = root.FH_DND_BESTIARY_TEXT?.names || {}, sides = el('div');
      const paintSide = () => sides.replaceChildren(chips(Object.entries(participants.relations).map(([id, l]) => ({id, label: l})), side, r => { side = r.id; paintSide(); }));
      const paint = () => { list.replaceChildren(...bestiary.search({query: search.value}, names).slice(0, 12).map(m => { const b = button('tb-item', '', () => { if (turns()) throw Error('Termina el combate para añadir criaturas.'); closeDialog(); E.placeMapCreature(m.id, side, {set textContent(t) { say(t); }}); }); b.append(el('strong', '', names[m.id] || m.id), el('small', '', 'Desafío ' + ({.125: '1/8', .25: '1/4', .5: '1/2'}[m.cr] || m.cr) + ' · ' + m.hp + ' PG')); return b; })); };
      search.addEventListener('input', paint); paintSide(); paint(); wrap.append(el('h3', '', 'Añadir criatura'), sides, search, list); return wrap;
    }

    /* ---------- dibujo ---------- */
    const face = () => { const f = Forms?.now(me())?.beast; return f ? el('span', 'tb-glyph', tokens?.glyph(f, data?.monsters?.[f]?.type) || '🐾') : root.FHDndActors?.portrait(doc, 'player') || icon(me().classId); };
    const icon = classId => { const img = el('img'); img.alt = ''; img.src = new URL('./juego/assets/dnd-icons/classes/' + classId + '.png', doc.baseURI).href; img.onerror = () => { img.replaceWith(el('span', '', '⚔')); }; return img; };
    function big3(cls, glyph, text, sub, run, off) { const b = button('tb-act ' + cls + (off ? ' off' : ''), '', () => { if (off) throw Error(off); run(); }); b.append(typeof glyph === 'string' ? el('span', 'tb-glyph', glyph) : glyph, el('strong', '', text)); if (sub) b.append(el('small', '', sub)); return b; }
    function paintBar() {
      if (placing && (me().hp <= 0 || turns() && !mine())) placing = null; if (placing) return placingBar();
      const p = me(), fight = !!turns(), rows = [], v = visible(), grip = fight && p.held && !p.held.aloft && !p.held.pit && !p.held.orb && E.grab ? p.held : null; if (grip?.inside && E.mapActor(grip.by)?.hp > 0) picked = grip.by;
      // Al empezar tu turno, o al volver a una pelea guardada, ya hay un enemigo elegido.
      const turnKey = fight && mine() ? turns().round + ':' + turns().at : ''; if (turnKey && turnKey !== aimTurn) { aimTurn = turnKey; if (!picked) picked = v.filter(x => x.relation === 'hostile').sort((a, b) => a.distance - b.distance)[0]?.id || null; }
      if (p.hp <= 0 && kit) {
        const l = kit.life(p), saves = p.deathSaves;
        if (l === 'dying') rows.push(big3('main', '💀', 'Salvación de muerte', saves.successes + ' éxitos · ' + saves.failures + ' fallos', deathSave, fight && !mine() ? 'Espera tu turno.' : ''));
        if (l === 'stable') rows.push(big3('main', '🌅', 'Despertar', 'Pasan unas horas', () => { E.time?.wait(120); recover('Despiertas con 1 PG.'); }, fight ? 'Sigue el combate.' : ''));
        if (l === 'dead') rows.push(big3('main', '✨', 'Revivir (DM)', 'Con 1 PG, donde caíste', () => recover('El DM te devuelve a la vida con 1 PG.')));
        if (fight && mine() && l !== 'dying') rows.push(big3('end', '⏭', 'Terminar turno', '', endTurn));
        rows.push(big3('', '🕊', 'Fin del combate', 'Decide el DM', () => { if (win.confirm('¿El DM termina el combate?')) endFight('Fin del combate.'); }, fight ? '' : 'No hay combate.')); bar.replaceChildren(...rows); return;
      }
      const lost = fight && lostTurn();
      if (lost && !p.possessed && ruled()) { const w = SWAY[ruled()]; rows.push(big3('main', w[0], w[1], w[2](), endTurn, mine() ? '' : 'Espera tu turno.')); bar.replaceChildren(...rows); return; }
      if (lost && p.possessed) { rows.push(big3('main', '👻', 'Tu cuerpo no te obedece', p.possessed.name + ' lo controla', endTurn, mine() ? '' : 'Espera tu turno.')); bar.replaceChildren(...rows); return; }
      if (lost) { rows.push(big3('main', '💫', 'Pierdes el turno', 'Estás ' + lost.toLowerCase(), endTurn, mine() ? '' : 'Espera tu turno.')); bar.replaceChildren(...rows); return; }
      const held = fight && !(combat.movementSpeed(p) > 0), jig = held && !!Control?.of(p, 'dance');
      if (fight && mine()) rows.push(...heldRows());
      const w = weapons(), active = w.find(x => x.active) || w[0], foe = picked && E.mapActor(picked)?.hp > 0 ? picked : null, waiting = fight && !mine();
      // Con un vecino elegido, lo primero es hablarle; atacar queda en su tarjeta.
      const calm = !fight && foe && relation(foe) !== 'hostile'; if (calm) rows.push(big3('main talk', pic('persuasion', '💬'), distance(foe) <= 10 ? 'Hablar' : 'Ir a hablar', label(foe), () => talkTo(foe)));
      else if (fight || v.some(x => x.relation === 'hostile') || foe) {
        const best = foe && active && !reaches(foe, active) ? w.find(x => reaches(foe, x)) || active : active;
        const away = foe && best && !reaches(foe, best);
        const spent = fight && !E.canPlayerWeapon(), still = fight && moveLeft() < 1, arm = best ? best.name + ' ' + signed(best.bonus) : '';
        if (away && !waiting && p.held?.aloft) rows.push(big3('main off', '🎈', 'En el aire', 'no puedes moverte', () => { throw Error('Flotas a ' + p.held.aloft + ' pies: usa flechas, conjuros o deja de concentrarte.'); }));
        else if (away && !waiting && p.held?.pit) rows.push(big3('main off', '🕳', 'En la grieta', 'trepas cada turno', () => { throw Error('Trepas solo al empezar cada turno: te faltan ' + p.held.pit + ' pies.'); }));
        else if (away && !waiting && grip) rows.push(big3('main off', '⛓', 'No llegas', (grip.zone ? grip.label || 'La zona' : label(grip.by)) + ' te sujeta', () => { throw Error('Záfate o ataca a quien tengas a tu alcance.'); }));
        else if (away && !waiting && held) rows.push(big3('main off', jig ? '🕺' : '⛓', jig ? 'No llegas' : 'No puedes moverte', jig ? 'Bailas sin parar' : 'Lo intentas al acabar', () => { throw Error(jig ? 'Deja de bailar o ataca a quien tengas a tu alcance.' : 'Al terminar tu turno intentas soltarte con una salvación.'); }));
        else if (away && !waiting && still && !spent && !outOfHand(foe, best) && bestiary.ownActionAvailable(state, 'player')) rows.push(big3('main', '🏃', 'Correr', 'para alcanzarlo', () => { dash(); goNear(foe, best.range > 10 ? Math.min(30, best.range) : best.reach, () => {}); }));
        else if (away && !waiting && spent && !still && !outOfHand(foe, best)) rows.push(big3('main', '👣', 'Acercarme', label(foe), () => goNear(foe, best.range > 10 ? Math.min(30, best.range) : best.reach, () => {})));
        else rows.push(big3('main', away ? '👣' : '⚔', away ? 'Ir y atacar' : 'Atacar', arm, () => attack(best?.id), waiting ? 'Espera tu turno.' : !foe ? 'Toca a un enemigo.' : E.control?.charmed('player', foe) ? 'Estás bajo su encanto: no puedes hacerle daño.' : spent ? 'Ya usaste tu acción.' : outOfHand(foe, best) || (away && still ? label(foe) + ' está a ' + feet(distance(foe)) + ' y ya no te queda movimiento.' : '')));
      }
      if (fight && !waiting && !turns().order.some(id => relation(id) === 'hostile' && E.mapActor(id)?.hp > 0 && !E.mapActor(id).held?.exile)) { const out = E.control?.banished() || []; if (out.length) rows.push(big3('main', '⏳', 'Dejar pasar el minuto', out.map(label).join(', ') + (out.every(id => Control.OUTSIDER.includes(E.mapActor(id).creatureType)) ? ': no volverá' : ': volverá'), () => E.control.pass())); }
      if (grip && !waiting) { const t = E.gripInfo(); rows.push(big3('', '⛓', grip.inside ? 'Salir' : 'Zafarte', t.text, () => E.breakFree(), t.why)); }
      if (p.buffs?.['dispel-evil-and-good'] && !waiting) { const id = E.possess?.reachable(); if (id) rows.push(big3('', '✝', 'Sacar al espíritu', 'de ' + label(id).replace(' (posesión)', ''), () => say(E.possess.dispel(), 3200), fight && !bestiary.ownActionAvailable(state, 'player') ? 'Ya usaste tu acción.' : '')); }
      if (E.walls?.any() && !waiting) for (const z of E.walls.owned('player')) {
        const info = Walls.SPELLS[z.spell], way = info.bolt || info.move || info.weapon; if (!way) continue; const off = !fight ? '' : way.cost === 'bonus' ? combat.bonusActionAvailable(state, 'player') ? '' : 'Ya usaste tu acción adicional.' : bestiary.ownActionAvailable(state, 'player') ? '' : 'Ya usaste tu acción.';
        rows.push(info.weapon ? big3('', '🗡', 'Arma espiritual', foe ? 'a ' + label(foe) : '', () => { const text = E.zoneAct(z.id, {targetId: foe}); deeds?.act('player'); say(text, 3200); if (!(E.mapActor(foe)?.hp > 0)) picked = null; }, off || (foe ? '' : 'Toca a un enemigo.')) : big3('', info.bolt ? '⚡' : info.beam ? '💨' : '➤', info.bolt ? 'Otro rayo' : info.beam ? 'Girar' : 'Mover', info.bolt ? 'de la nube' : info.name.toLowerCase(), () => aimZone(z), off));
      }
      const brick = fight && !waiting && E.walls?.any() ? E.walls.nearest(E.player(), 5) : null; if (brick) rows.push(big3('', '🧱', 'Romper muro', active ? active.name : '', () => say(E.hitWall(brick, active?.id), 3000), E.canPlayerWeapon() && bestiary.ownActionAvailable(state, 'player') ? '' : 'Ya usaste tu acción.'));
      if (E.jar?.has() && !waiting) { const busy = fight && !bestiary.ownActionAvailable(state, 'player') ? 'Ya usaste tu acción.' : ''; if (E.jar.busy()) rows.push(big3('', '💎', 'Volver a tu cuerpo', Number.isFinite(E.jar.far()) ? 'está a ' + feet(E.jar.far()) : 'en otro nivel', () => { const text = E.jar.leave(); if (fight) spendMine('actionsUsed'); say(text, 3600); }, busy)); else if (E.jar.ready()) rows.push(big3('', '💎', 'Ocupar un cuerpo', 'desde la joya', openHost, busy)); }
      if (p.spellcasting || magic?.grants(p).length) rows.push(big3('', '✨', 'Conjuros', (kit?.slots(p) || []).map(s => s.remaining).join('·') || 'trucos', openSpells, waiting ? 'Espera tu turno.' : Forms?.now(p) && !p.jar?.host ? 'Transformado no lanzas conjuros.' : ''));
      const use = doc.getElementById('use'), useText = use?.textContent?.trim();
      if (use && useText && useText !== 'Usar' && !waiting) rows.push(big3('', /puerta|llave/i.test(useText) ? '🚪' : '✋', useText, '', () => use.click()));
      const folk = v.find(x => x.relation !== 'hostile' && x.distance <= 10); if (folk && !fight && !calm) rows.push(big3('', pic('persuasion', '💬'), 'Hablar', folk.label, () => openTalk(folk.id)));
      const extra = (kit?.list(state, {now: E.readMinute()}) || []).filter(r => r.enabled || r.on).slice(0, fight ? 2 : 1); if (!waiting) for (const r of extra) rows.push(big3(r.on ? 'on' : '', {rage: '🔥', 'second-wind': '❤', 'action-surge': '⚡', 'lay-on-hands': '🤲', smite: '☀', flurry: '👊', 'martial-arts': '👊', 'turn-undead': '☀'}[r.id] || '★', r.label, r.max ? r.remaining + '/' + r.max : '', () => classTap(r)));
      if (!fight) rows.push(big3('', pic('perception', '👁'), 'Percibir', '', () => E.requestTest('skill', 'perception', 12, {knownDifficulty: false})), big3(p.hiddenFrom?.sneak ? 'on' : '', pic('stealth', '🤫'), 'Sigilo', p.hiddenFrom?.sneak ? 'oculto' : '', () => hide()));
      if (fight && !waiting && canStand()) rows.push(big3('', '🧍', 'Levantarte', 'del suelo', standUp));
      if (!waiting) rows.push(big3('', '⋯', 'Más', fight ? '' : 'descansar', openMore));
      if (fight) rows.push(big3('end', '⏭', mine() ? 'Terminar turno' : 'Turno de ' + (turnId() ? label(turnId()) : '…'), '', endTurn, mine() ? '' : 'Está jugando ' + (turnId() ? label(turnId()) : 'otro') + '.'));
      bar.replaceChildren(...rows);
    }
    let haunt = null, foeWas = null, aimTurn = '';
    function paintTarget() {
      if (picked && relation(picked) === 'ally' && Control?.of(E.mapActor(picked), 'thrall') && foeWas === picked) picked = visible().find(v => v.relation === 'hostile')?.id || null; foeWas = picked && relation(picked) === 'hostile' ? picked : null;
      if (E.mapActor(picked)?.held?.ghost) picked = E.mapActor(picked).held.exile || E.mapActor(picked).held.by === 'player' ? null : E.mapActor(picked).held.by;
      // Al quedar libre el aliado que tenías marcado, la mira pasa al fantasma.
      if (haunt && picked === haunt.id && !E.mapActor(picked)?.possessed) picked = E.mapActor(haunt.by)?.hp > 0 ? haunt.by : null; haunt = E.mapActor(picked)?.possessed ? {id: picked, by: E.mapActor(picked).possessed.by} : null;
      const id = picked, a = id && E.mapActor(id); target.hidden = !(a?.hp > 0) || me().hp <= 0; if (target.hidden) { target.replaceChildren(); return; }
      const head = el('div', 'tb-target-head'), info = el('span', 'tb-line-text'), close = button('tb-mini', '✕', () => { picked = null; }); close.setAttribute('aria-label', 'Quitar selección');
      info.append(el('strong', '', label(id)), el('small', '', woundText(a.hp, a.maxHp) + ' · ' + feet(distance(id)) + (Control?.of(a, 'thrall')?.was === 'ally' ? ' · hiérelo o túmbalo: no muere' : '') + (a.possessed?.was === 'ally' ? ' · túmbalo' + (kit?.list(state, {now: E.readMinute()}).some(r => r.id === 'turn-undead' && r.remaining) ? ' o expúlsalo' : '') + ': no muere' : '') + hexTags(id).map(x => ' · ' + x).join('') + (a.conditions?.length ? ' · ' + conditionsOf(a).join(', ') : ''))); head.classList.add('rel-' + relation(id)); head.append(info, close);
      const bar2 = el('span', 'tb-bar'), fill = el('i'); bar2.classList.add('rel-' + relation(id)); fill.style.width = Math.max(4, Math.round(a.hp / a.maxHp * 4) * 25) + '%'; bar2.append(fill);
      const row = el('div', 'tb-row'), arms = weapons(); if (relation(id) === 'hostile' && arms.length > 1) for (const w of arms.slice(0, 6)) { const b = button('tb-chip', w.name + ' · ' + w.dice, () => attack(w.id)); b.disabled = !!turns() && (!mine() || !E.canPlayerWeapon() || !reaches(id, w) && (moveLeft() < 1 || !!outOfHand(id, w))); row.append(b); }
      if (relation(id) !== 'hostile') row.append(button('tb-chip', '⚔ Atacar', () => { if (!turns() && !win.confirm('¿Atacar a ' + label(id) + '? No es tu enemigo.')) return; attack(); }));
      target.replaceChildren(head, bar2, ...(row.children.length ? [row] : []));
    }
    const legend = id => { try { return E.legend?.info(id) || null; } catch { return null; } }; let starSeen = E.legend?.last()?.seq || 0;
    function paintOrder() {
      const t = turns(); order.hidden = !t; if (!t) { order.replaceChildren(); return; }
      order.replaceChildren(el('li', 'tb-round-no', 'R' + t.round), ...t.order.filter(id => id === 'player' || E.mapActor(id)?.hp > 0 && !E.mapActor(id).held?.ghost).map(id => {
        const li = el('li', 'rel-' + relation(id) + (id === turnId() ? ' now' : '')), b = button('', id === 'player' ? '' : tokens?.glyph(E.mapActor(id)?.bestiaryId, data?.monsters?.[E.mapActor(id)?.bestiaryId]?.type) || label(id).slice(0, 2), () => { if (id !== 'player') { if (placing && visible().some(v => v.id === id)) tapCreature(id); else picked = id; } }); b.title = label(id); b.setAttribute('aria-label', label(id) + (id === turnId() ? ', su turno' : '')); const pic = id === 'player' ? face() : root.FHDndActors?.portrait(doc, id); if (pic) b.replaceChildren(pic); li.append(b);
        const L = id === 'player' ? null : legend(id); if (L?.max) { const s = el('span', 'tb-stars', '★'.repeat(L.left) + '☆'.repeat(L.max - L.left)); s.setAttribute('aria-label', L.left + ' de ' + L.max + ' puntos legendarios'); li.append(s); } return li;
      }));
    }
    function paintHero() {
      const p = me(), r = Math.max(0, p.hp / p.maxHp); heroName.textContent = p.name || 'Personaje'; heroFill.style.width = r * 100 + '%'; heroFill.className = r > .5 ? '' : r > .25 ? 'mid' : 'low';
      heroHp.textContent = p.hp + '/' + p.maxHp + (p.temporaryHp ? ' +' + p.temporaryHp : '');
      const c = p.spellcasting?.concentration, tags = [p.possessed ? '👻 ' + p.possessed.name + ' en tu cuerpo' : '', ...hexTags('player'), p.held?.aloft ? '🎈 En el aire, a ' + p.held.aloft + ' pies' : p.held?.pit ? '🕳 En una grieta, a ' + p.held.pit + ' pies' : p.held?.exile || p.held?.orb ? '' : p.held?.inside ? 'Dentro de ' + label(p.held.by) : '', ...conditionsOf(p), p.raging ? 'Furia' : '', p.hiddenFrom ? 'Oculto' : '', p.dodging && turns() ? 'Esquivando' : '', ...Object.keys(p.buffs || {}).filter(k => k !== c?.spellId).map(k => root.FH_DND_CONTENT_TEXT?.spellNames?.[k] || k), c ? '◎ ' + (root.FH_DND_CONTENT_TEXT?.spellNames?.[c.spellId] || c.spellId) : ''].filter(Boolean);
      let ac = p.armorClass; try { ac = sheet.overview(p).armorClass; } catch {} const xp = XP?.progress(p); heroXp.style.width = Math.round((xp?.ratio || 0) * 100) + '%'; hero.title = xp ? xp.to === null ? xp.xp + ' PX · nivel máximo' : xp.xp + ' / ' + xp.to + ' PX' : ''; heroMeta.textContent = 'CA ' + ac + ' · Nv ' + p.level + (xp?.ready ? ' ⬆' : '') + (tags.length ? ' · ' + tags.join(', ') : '');
      const look = (Forms?.now(p)?.beast || p.classId) + '|' + (root.FHDndActorsRuntime?.portrait('player') || '').length + (root.FHDndActorsRuntime?.looks() || 0); if (heroIcon.dataset.id !== look) { heroIcon.dataset.id = look; heroIcon.replaceChildren(face()); }
    }
    function paintStatus() {
      const t = turns(); status.hidden = !t || me().hp <= 0; if (status.hidden) return;
      if (!mine()) { status.replaceChildren(el('span', '', 'Turno de ' + (turnId() ? label(turnId()) : '…'))); return; }
      const dot = (on, text) => el('span', 'tb-dot' + (on ? ' on' : ''), text); let left = 0; try { left = E.motion.budget(state).left; } catch {}
      status.replaceChildren(el('strong', '', 'Tu turno'), dot(bestiary.ownActionAvailable(state, 'player') || E.canPlayerWeapon(), 'Acción'), dot(combat.bonusActionAvailable(state, 'player'), 'Adicional'), dot(left >= 1, 'Mueves ' + Math.floor(left + 1e-6) + ' pies'));
    }
    function update(force) {
      if (closed) return;
      const menu = root.FHPlayerMenu?.isOpen?.() === true; box.classList.toggle('tb-away', menu); if (menu && !force) return;
      if (picked && !E.mapActor(picked)) picked = null;
      const v = visible(), use = doc.getElementById('use')?.textContent || '';
      let left = 0; try { left = turns() ? Math.floor(E.motion.budget(state).left) : 0; } catch {}
      const close = x => x.relation === 'hostile' || turns() || x.id === picked ? Math.round(x.distance / 5) : x.distance <= 10 ? 1 : 9, next = [state.revision, root.FHDndActorsRuntime?.looks() || 0, picked, turnId(), use, left, v.map(x => x.id + ':' + close(x)).join()].join('|'); if (!force && (next === key || pressing && Date.now() - pressing < 1500)) return; key = next;
      const now = turnId(); if (now !== mode) { if (now === 'player' && mode !== 'player' && me().hp > 0) banner('Tu turno'); mode = now; }
      const star = E.legend?.last(); if (star && star.seq !== starSeen) { starSeen = star.seq; if (Date.now() - star.at < 2000) banner('★ ' + star.label); }
      shown = v; book.hidden = !tale?.active(); book.classList.toggle('new', !!tale?.unread()); paintHero(); paintOrder(); paintTarget(); paintStatus(); paintBar();
    }
    function tick(now = Date.now()) {
      if (closed) return; if (!box.classList.contains('tb-away')) { paintFloats(); try { tale?.paint(); } catch (error) { if (!tick.tale) { tick.tale = 1; console.warn('[Historia]', error); } } } if (now - lastTick < 220) return; lastTick = now; E.story?.attend?.(attention(now));
      try { const lines = kit?.expire(state, E.readMinute()) || []; if (lines.length) { state.revision++; E.save(); say(lines.join(' ')); } fade(E.readMinute()); watchForms(); checkFight(now);
        // Quien no puede actuar pierde el turno sin tener que pulsar nada.
        const lost = mine() && lostTurn() ? turns().round + ':' + turnId() : ''; if (lost && lost === lostKey && now - lostAt > 2400) { lostKey = ''; E.finishClockRound(); } else if (lost !== lostKey) { lostKey = lost; lostAt = now; if (lost && !me().possessed && !ruled()) say('Estás ' + lostTurn().toLowerCase() + ': pierdes el turno.', 2200); } } catch (error) { if (!tick.warned) { tick.warned = 1; console.warn('[Mesa D&D]', error); } }
      update();
    }
    // Tocar una criatura en el mapa la selecciona.
    function tapCreature(id) { if (placing) { const q = position(id); if (q) aimAt({floor: q.floor, x: q.x, z: q.z}); picked = id; update(true); return; } picked = id; goal = null; E.selectTarget(id); if (distance(id) > 25) glance = {at: position(id), until: Date.now() + 1600}; if (relation(id) !== 'hostile' && !turns() && distance(id) <= 10) openTalk(id); }
    let down = null; const view = doc.getElementById('view');
    const onDown = e => { down = {x: e.clientX, y: e.clientY, at: Date.now()}; };
    const onUp = e => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 14 || Date.now() - down.at > 600) return; down = null; let best = null;
      for (const v of visible()) { const head = E.participantMap?.readHead?.(v.id); if (!head) continue; const d = Math.hypot((head.x - e.clientX) * 1.2, (head.y + 26 - e.clientY) * .8); if (d < 58 && (!best || d < best.d)) best = {id: v.id, d}; }
      act(() => best && (!placing || best.d < 26) ? tapCreature(best.id) : tapGround(e.clientX, e.clientY));
    };
    /* ---------- teclado (PC) ---------- */
    const KEYS = [['WASD o flechas', 'Moverte'], ['Arrastrar', 'Girar la cámara'], ['Rueda', 'Acercar o alejar'], ['Clic', 'Caminar, elegir a alguien o hablar'], ['Enter', 'Acción principal'], ['1 a 9', 'Los botones de abajo, o las opciones de un menú'], ['Tab', 'Cambiar de enemigo'], ['F', 'Atacar'], ['C', 'Conjuros'], ['X', 'Terminar turno'], ['E', 'Abrir puertas y usar cosas'], ['R', 'Tirar dados'], ['B', 'Diario'], ['M', 'Panel del DM'], ['Esc', 'Cerrar']];
    function openKeys() { const body = sheetOf('keys', 'Teclado'), dl = el('dl', 'tb-keys'); for (const [k, t] of KEYS) dl.append(el('dt', '', k), el('dd', '', t)); body.append(dl); }
    const onKeys = e => {
      if (closed || e.repeat || e.ctrlKey || e.metaKey || e.altKey || box.classList.contains('tb-away') || /^(input|textarea|select)$/i.test(e.target?.tagName || '') || e.target?.isContentEditable || root.FHPlayerMenu?.isOpen?.() || root.FHLiveText?.isDialogOpen?.()) return;
      const k = e.key.toLowerCase(), eat = () => { e.preventDefault(); e.stopPropagation(); doc.body.classList.add('tb-keyboard'); };
      if (dialog) {
        if (k === 'escape') { eat(); closeDialog(); return; } if (!/^[1-9]$/.test(k)) return;
        const items = [...dialog.querySelectorAll('.tb-body button')].filter(b => !b.disabled && b.offsetParent !== null); if (items[k - 1]) { eat(); items[k - 1].click(); } return;
      }
      if (k === 'escape' && placing) { eat(); placing = null; update(true); return; }
      const press = i => { const b = bar.children[i]; if (b) { eat(); b.click(); } };
      if (/^[1-9]$/.test(k)) press(k - 1); else if (k === 'enter' && !/^button$/i.test(doc.activeElement?.tagName || '')) press(0);
      else if (k === 'tab') { const foes = visible().filter(v => v.relation === 'hostile').sort((a, b) => a.distance - b.distance); if (!foes.length) return; eat(); const i = foes.findIndex(v => v.id === picked); picked = foes[(i + 1) % foes.length].id; E.selectTarget(picked); update(true); }
      else if (k === 'x' && turns()) { eat(); act(endTurn); } else if (k === 'c' && (me().spellcasting || magic?.grants(me()).length)) { eat(); act(openSpells); }
      else if (k === 'r') { eat(); openDice(); } else if (k === 'b' && tale) { eat(); act(tale.openJournal); } else if (k === 'm') { eat(); openDm(); } else if (k === '?') { eat(); openKeys(); }
    };
    doc.addEventListener('keydown', onKeys, true);
    // Mientras el dedo o el ratón está sobre un botón, los botones no se redibujan: si no, el toque se pierde.
    let pressing = 0; const hold = () => { pressing = Date.now(); }, free = () => { win.setTimeout(() => { pressing = 0; }, 80); };
    box.addEventListener('pointerdown', hold); doc.addEventListener('pointerup', free, true); doc.addEventListener('pointercancel', free, true);
    view?.addEventListener('pointerdown', onDown); view?.addEventListener('pointerup', onUp);
    function record(text, spoken = '', extra = null) {
      const line = String(text || '').trim(); if (!line || log.at(-1) === line || /: efecto registrado \(/.test(line)) return; log.push(line); if (log.length > 40) log.shift();
      const p = el('p', '', line); p.dataset.spoken = spoken; if (extra) p.append(' ', extra); journal.append(p); while (journal.children.length > 4) journal.firstChild.remove(); setTimeout(() => p.classList.add('old'), 6000);
    }
    adopt(); update(true);
    return Object.freeze({placing: wallView, gaze, update, tick, steer, record, tale, gainXp, raise, startFight, endFight, attack, hide, rest, openDm, openSpells, openMore, openDice, select: id => { picked = id; update(true); }, view: () => ({picked, turn: turnId(), visible: visible(), dialog: dialogKind, log: [...log]}),
      close() { closed = true; doc.removeEventListener('keydown', onKeys, true); doc.removeEventListener('pointerup', free, true); doc.removeEventListener('pointercancel', free, true); tale?.close(); closeDialog(); view?.removeEventListener('pointerdown', onDown); view?.removeEventListener('pointerup', onUp); clearTimeout(bannerTimer); box.remove(); doc.body.classList.remove('fh-table-on'); }});
  }
  return Object.freeze({create, engaged, experience, woundText, NOTICE_FT, GROUP_FT});
});
