/* Blakpine Wood — lleva la historia viva (FHDndStory) al mapa. Exclusivo del modo D&D.
 * Aquí no se decide nada: mueve a quien quiere hablar hasta la otra persona, reparte las frases
 * en el tiempo, coloca las pistas y convierte los giros en criaturas, combate o recompensas. */
(function (root, factory) { const node = typeof module === 'object' && module.exports, api = factory(node ? require('./fh-dnd-story.js') : root.FHDndStory); if (node) module.exports = api; root.FHDndStoryStage = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function (Story) {
  'use strict';
  const KEY = 'lumen_dnd_story_v1', NAMES = ['Nerea', 'Bruno', 'Olalla', 'Fermín', 'Jimena', 'Lope', 'Ximena', 'Beltrán', 'Aldara', 'Gonzalo', 'Mencía', 'Tristán'];
  const TALK = 2.3, HEAR = 14, BEAT = 4500, WAIT = 22000;
  // Rival y muertos que lo acompañan, según el nivel del personaje.
  const FOES = [[2, 'acolyte', ['zombie', 'zombie']], [4, 'cult-fanatic', ['skeleton', 'zombie']], [7, 'cult-fanatic', ['ghoul', 'skeleton', 'skeleton']], [10, 'cult-fanatic', ['wight', 'ghoul', 'ghoul']], [14, 'mage', ['wight', 'wight']], [20, 'archmage', ['wight', 'wight', 'ghast']]];
  const muster = level => FOES.find(r => level <= r[0]) || FOES.at(-1);

  /* env: {state, actorIds, actor, player, minute, random, canSee, canStand, occupied, commit, place, save, label, turns, storage, places, asleep, saveBonus} */
  function create(env) {
    const S = () => env.state.story, mapStory = env.mapStory || (() => null);
    let nextAt = 0, planAt = 0, busyUntil = 0, queue = [], bubbles = [], scene = null, invited = null, listener = () => {}, dialogOpen = () => false, chased = 0, attending = null, struck = 0, fault = '';
    const on = () => { try { return env.storage?.getItem(KEY) !== '0'; } catch { return true; } };
    const setOn = v => { try { env.storage?.setItem(KEY, v ? '1' : '0'); } catch { /* sigue en memoria */ } };
    const at = id => id === 'player' ? env.player() : env.actor(id)?.mapParticipant?.position || null;
    const far = (a, b) => a && b && a.floor === b.floor ? Math.hypot(a.x - b.x, a.z - b.z) : Infinity;
    const folk = () => env.actorIds().filter(id => { const a = env.actor(id); return a?.hp > 0 && a.creatureType === 'humanoid' && a.mapParticipant.relation !== 'hostile'; });
    const touch = () => { env.state.revision++; try { env.save(); } catch { /* se reintenta con el siguiente guardado */ } };

    /* ---------- empezar ---------- */
    function begin({truth = null, forced = false} = {}) {
      if (env.turns()) return 'Termina el combate primero.'; const ids = folk(); if (ids.length < 4) return 'Hacen falta al menos 4 personas en el mapa.';
      const hint = id => env.actor(id).life?.story, sorted = ids.sort((a, b) => (hint(b) ? 1 : 0) - (hint(a) ? 1 : 0) || far(at(a), env.player()) - far(at(b), env.player())).slice(0, 9), taken = new Set(ids.map(id => env.actor(id).npc?.name).filter(Boolean)), free = NAMES.filter(n => !taken.has(n)); let changed = false;
      const next = JSON.parse(JSON.stringify(env.state));
      for (const id of sorted) { const a = next.actors[id]; if (!a.npc?.name) { a.npc = {version: 1, name: free.shift() || 'Vecino', sourceItem: id}; changed = true; } if (!a.life || a.life.enabled === false || !a.life.role) { a.life = {...(a.life || {}), role: a.bestiaryId === 'guard' ? 'guard' : 'villager'}; delete a.life.enabled; changed = true; } }
      const info = mapStory() || {}, cast = sorted.map(id => ({id, name: next.actors[id].npc.name, role: next.actors[id].life.story || null, guard: next.actors[id].bestiaryId === 'guard'}));
      const story = Story.create(cast, {minute: env.minute(), place: info.place || 'el bosque', random: env.random, truth}); if (!story) return 'No se pudo repartir la historia.';
      story.hero = calling(); Story.setSpots(story, (info.spots?.length ? info.spots : scatter()).map(p => ({floor: at(sorted[0]).floor, ...settle(p)}))); const mid = info.hub || sorted.reduce((n, id) => ({x: n.x + at(id).x / sorted.length, z: n.z + at(id).z / sorted.length}), {x: 0, z: 0}); story.hub = {floor: at(sorted[0]).floor, x: mid.x, z: mid.z}; if (forced) story.forced = true;
      next.story = story; next.revision++; env.commit(next); nextAt = 0; return null;
    }
    // Un sitio pisable cerca del punto pedido.
    function settle(p) { const floor = p.floor ?? env.player()?.floor ?? 0; for (let r = 0; r <= 5; r++) for (let k = 0; k < Math.max(1, r * 6); k++) { const a = k / Math.max(1, r * 6) * Math.PI * 2, q = {floor, x: p.x + Math.cos(a) * r * .7, z: p.z + Math.sin(a) * r * .7}; if (env.canStand(q)) return q; } return {floor, x: p.x, z: p.z}; }
    // Sin lugares marcados en el mapa, las pistas quedan a las afueras de donde vive la gente.
    function scatter() {
      const ids = folk(), c = ids.reduce((n, id) => ({x: n.x + at(id).x / ids.length, z: n.z + at(id).z / ids.length}), {x: 0, z: 0}), floor = at(ids[0])?.floor ?? 0, out = [];
      for (let k = 0; k < 60 && out.length < 4; k++) { const a = env.random() * Math.PI * 2, d = 16 + env.random() * 16, p = {floor, x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d}; if (env.canStand(p) && out.every(q => far(p, q) > 6)) out.push(p); }
      while (out.length < 4) out.push({floor, x: c.x + (out.length - 2) * 2, z: c.z + 3}); return out;
    }
    // Como lo llamaría la gente: sin apellido, salvo que el nombre empiece por un título.
    const calling = () => { const full = String(env.state.player?.name || 'forastero').trim(), [first] = full.split(' '); return /^(sir|hermana|hermano|maestra|maestro|señor|señora|dama|lord|lady|don|doña|el|la)$/i.test(first) ? full : first; };
    const wanted = () => on() && !S() && env.state.populated && folk().length >= 4 && (folk().some(id => env.actor(id).life?.story) || mapStory());

    /* ---------- escena ---------- */
    function world() {
      const p = env.player(), w = S();
      return {minute: env.minute(), hero: calling(), npcs: Object.keys(w.minds).map(id => ({id, a: env.actor(id)})).filter(r => r.a?.hp > 0).map(({id, a}) => ({id, x: a.mapParticipant.position.x, z: a.mapParticipant.position.z, floor: a.mapParticipant.position.floor, asleep: env.asleep(id)})),
        player: p && !p.inactive ? {x: p.x, z: p.z, floor: p.floor, near: far(p, at(w.witness)) < 16, busy: dialogOpen()} : null};
    }
    const hears = id => { const p = env.player(), q = at(id); if (!p || !q) return false; const d = far(p, q); return d < 6 || d < HEAR && env.canSee(p, q); };
    function perform(out, now) {
      let t = now; const heard = out.lines.some(l => hears(l.id));
      for (const l of out.lines) { const ms = 1700 + l.text.length * 42; queue.push({at: t, until: t + ms + 900, ...l, heard: hears(l.id)}); t += ms; }
      busyUntil = t + 600; if (out.who) scene = {ids: [out.who, out.targetId].filter(Boolean), until: busyUntil};
      if (heard && out.lines.length) for (const l of out.lines.slice(0, 1)) { const s = S(); s.overheard = [{who: s.minds[l.id]?.name || '', text: l.text, minute: s.minute}, ...(s.overheard || [])].slice(0, 12); }
      for (const n of out.notes) listener({type: 'note', text: n}); effects(out.effects, now); touch();
    }
    function effects(list, now = env.now()) {
      for (const e of list || []) {
        if (e.type === 'reveal') { for (const p of S().spots) if (e.spot === 'all' || p.id === e.spot) p.seen = true; listener({type: 'note', text: e.spot === 'all' ? 'Tienes marcados los sitios.' : 'Hay algo nuevo que revisar en ' + S().place + '.'}); }
        else if (e.type === 'attack' || e.type === 'ambush') strike(e.villain, e.victim || null, now);
        else if (e.type === 'approach') { invited = {id: e.id, until: now + 45000}; listener({type: 'approach', id: e.id}); }
        else listener(e);
        if (e.type === 'ending') epilogue(e.ending);
      }
    }
    // El asalto tiene que ocurrir: si el mapa no lo deja nacer ahora (cargando, sin sitio), se reintenta.
    function strike(villain, victim, now) {
      struck = now; try { onslaught(villain, victim); fault = ''; } catch (error) { fault = String(error?.message || error).slice(0, 160); console.warn('[Historia] El asalto espera:', error); }
    }
    function overdue(now) {
      const s = S(); if (s.phase !== 'silence' || !s.unmasked || s.showdown || s.ending || s.plan || env.turns() || now - struck < 4000) return;
      const v = env.actor(s.villain); if (v?.hp > 0 && v.mapParticipant.relation !== 'hostile') strike(s.villain, env.actor(s.witness)?.hp > 0 ? s.witness : null, now);
    }
    /* El culpable deja de fingir: aparece su verdadera ficha y se alzan los muertos. */
    function onslaught(villain, victim) {
      const s = S(), old = env.actor(villain); if (!old || !(old.hp > 0)) return; const [, species, dead] = muster(env.state.player?.level || 1), center = victim ? at(victim) : old.mapParticipant.position, here = old.mapParticipant.position;
      let next = JSON.parse(JSON.stringify(env.state)); const keep = next.actors[villain]; delete next.actors[villain];
      const spot = c => { for (let r = 2; r <= 7; r++) for (let k = 0; k < 10; k++) { const a = (k + r * .37) / 10 * Math.PI * 2, p = {floor: c.floor, x: c.x + Math.cos(a) * r * .9, z: c.z + Math.sin(a) * r * .9}; if (env.canStand(p) && !Object.values(next.actors).some(b => b.hp > 0 && b.mapParticipant && far(b.mapParticipant.position, p) < .95) && far(p, env.player()) > 1.6) return p; } return null; };
      const stand = victim && far(here, center) > 9 ? spot(center) || here : here;
      // Si hay gente pegada, da un paso atrás hasta donde quepa.
      let risen = false; for (const p of [stand, spot(here), spot(center)]) if (!risen && p) try { next = env.place(next, {id: villain, species, relation: 'hostile', position: p}); risen = true; } catch { /* ocupado: prueba el siguiente */ }
      if (!risen) { next.actors[villain] = keep; next.actors[villain].mapParticipant.relation = 'hostile'; }
      next.story.showdown = victim ? 'ambush' : 'plaza'; chased = env.now(); next.actors[villain].npc = keep.npc; next.actors[villain].storyVillain = true;
      dead.forEach((sp, i) => { const p = spot(center); if (!p) return; const id = 'historia-' + (s.beat || 1) + '-' + (i + 1); if (Object.hasOwn(next.actors, id)) return; try { next = env.place(next, {id, species: sp, relation: 'hostile', position: p}); } catch { /* sin sitio libre */ } });
      for (const id of [victim, s.leader]) if (id && id !== villain && next.actors[id]?.hp > 0) next.actors[id].mapParticipant.relation = 'ally';
      // El miedo le da aguante: así hay tiempo de llegar a salvarle.
      if (victim && next.actors[victim]?.hp > 0) next.actors[victim].temporaryHp = Math.max(next.actors[victim].temporaryHp || 0, 8 + 4 * (env.state.player?.level || 1));
      next.revision++; env.commit(next); listener({type: 'danger', text: victim ? '¡' + (s.minds[victim]?.name || 'Alguien') + ' pide auxilio!' : '¡' + (s.minds[villain]?.name || '') + ' levanta a sus muertos!', at: center});
    }
    function epilogue(ending) {
      const s = S(), next = JSON.parse(JSON.stringify(env.state)); let changed = false;
      for (const [id, a] of Object.entries(next.actors)) if (s.minds[id] && a.mapParticipant?.relation === 'ally' && id !== s.villain) { a.mapParticipant.relation = 'neutral'; changed = true; }
      if (ending === 'fled' && next.actors[s.villain] || ending === 'silenced' && next.actors[s.witness]?.hp > 0 && s.truth !== 'evil' || ending === 'pact' && next.actors[s.witness]?.hp > 0) { const id = ending === 'fled' ? s.villain : s.witness; delete next.actors[id]; next.story.minds[id].gone = true; changed = true; }
      if (ending !== 'vindicated') for (const id of Object.keys(next.actors)) if (id.startsWith('historia-') && next.actors[id].hp > 0) { if (ending === 'redeemed') { next.actors[id].mapParticipant.relation = 'neutral'; next.actors[id].npc = {version: 1, name: 'Ayudante callado', sourceItem: id}; next.actors[id].life = {role: 'villager'}; } else delete next.actors[id]; changed = true; }
      if (changed) { next.revision++; env.commit(next); }
    }

    /* ---------- cada momento ---------- */
    function tick(now = env.now()) {
      bubbles = bubbles.filter(b => b.until > now); while (queue.length && queue[0].at <= now) { const l = queue.shift(); bubbles = bubbles.filter(b => b.id !== l.id); if (l.heard || hears(l.id)) { bubbles.push(l); listener({type: 'line', id: l.id, text: l.text}); } }
      if (scene && scene.until < now) scene = null; if (invited && invited.until < now) invited = null;
      if (!S()) { if (env.turns() || !wanted()) return; if (nextAt && now < nextAt) return; nextAt = now + 5000; begin(); return; }
      watch(now); if (on()) overdue(now); if (!on() || env.turns() || busyUntil > now) return; const s = S();
      if (!s.plan) {
        if (now < nextAt) return; if (Object.values(s.minds).some(m => m.gone) && !s.ending && folk().length < 3) return;
        const plan = Story.think(s, world(), {random: env.random}); planAt = now; if (!plan) { nextAt = now + BEAT; return; }
        if (plan.action === 'silence' || plan.action === 'assembly') planAt = now - WAIT + 6000; return;
      }
      if (s.plan.who === attending) { s.plan = null; nextAt = now + 2500; return; }
      const p = s.plan, a = at(p.who); if (!a || !(env.actor(p.who)?.hp > 0) || p.targetId && !at(p.targetId)) { s.plan = null; nextAt = now + 1500; return; }
      if (p.targetId === 'player' && dialogOpen()) { s.plan = null; nextAt = now + 4000; return; }
      const goal = p.targetId ? at(p.targetId) : target(p), d = goal ? far(a, goal) : 0;
      if (d <= (p.targetId ? TALK : 1.6) || now - planAt > WAIT) {
        // Si no llegó a tiempo, lo deja para otra vez; los giros importantes ocurren igual.
        if (d > 7 && !['silence', 'assembly', 'leave', 'seek'].includes(p.action)) { s.plan = null; nextAt = now + 1500; return; }
        const out = Story.act(s, world(), {random: env.random}); perform(out, now); nextAt = busyUntil + (s.ending ? BEAT * 3 : BEAT) * (.6 + env.random() * .8);
      }
    }
    const target = p => S().spots.find(x => x.id === p.spot) || S().spots[0] || null;
    // Caídas, huidas y auxilios sin atender.
    function watch(now) {
      const s = S(); if (s.ending) return;
      // Mientras pelean nadie da la historia por terminada: el jugador todavía puede cambiarla.
      if (env.turns()) { chased = now; return; }
      if (s.showdown && env.actor(s.witness) && !(env.actor(s.witness).hp > 0)) s.lost = true;
      for (const id of [s.villain, s.witness, s.leader]) { const m = s.minds[id], a = env.actor(id); if (m.gone || a?.hp > 0) continue; const ran = id === s.villain && !a && s.unmasked; const out = ran ? Story.finish(s, 'fled') : Story.fallen(s, id); perform(out, now); if (s.ending) return; }
      // Nadie llegó a tiempo, o el personaje cayó: el mundo no espera.
      if (!s.showdown) return; chased = chased || now;
      if (now - chased > 75000) { chased = 0; const w = env.actor(s.witness); if (s.showdown === 'ambush' && w?.hp > 0) { const n = JSON.parse(JSON.stringify(env.state)); n.actors[s.witness].hp = 0; n.revision++; env.commit(n); } else perform(Story.finish(s, 'fled'), now); }
    }
    // Para el paseo de la vida diaria: a dónde va cada quien por la historia. null = sigue su rutina.
    function direct(id) {
      if (attending === id) return {stay: true, face: 'player'}; // El jugador le está hablando: no se va a media frase.
      const s = S(); if (!s || !on()) return null;
      if (s.showdown && !s.ending && s.minds[id]) { const v = at(s.villain), q = at(id), d = far(v, q); if (d < 14) { const k = 8 / (d || 1); return {x: q.x + (q.x - v.x) * k, z: q.z + (q.z - v.z) * k, floor: q.floor}; } return null; }
      if (scene?.ids.includes(id)) return {stay: true, face: scene.ids.find(k => k !== id)};
      if (invited?.id === id) { const p = env.player(); return far(at(id), p) > 3 ? {x: p.x, z: p.z, floor: p.floor} : {stay: true, face: 'player'}; }
      const p = s.plan; if (!p) return gather(s, id);
      if (p.who === id) { const g = p.targetId ? at(p.targetId) : target(p); return g ? {x: g.x, z: g.z, floor: g.floor} : {stay: true}; }
      if (p.targetId === id && far(at(p.who), at(id)) < 9) return {stay: true, face: p.who}; return gather(s, id);
    }
    // Entre charla y charla, la gente vuelve hacia la plaza: ahí se entera uno de las cosas.
    function gather(s, id) {
      if (!s.hub || !s.minds[id] || env.asleep(id)) return null; const q = at(id), d = far(q, s.hub); if (d < 6 || d === Infinity) return null;
      const a = [...id].reduce((n, c) => n * 31 + c.charCodeAt(0) >>> 0, 7) % 628 / 100, r = 2.6 + (a * 10 % 2); return {floor: s.hub.floor, x: s.hub.x + Math.cos(a) * r, z: s.hub.z + Math.sin(a) * r};
    }

    /* ---------- el jugador ---------- */
    const inCast = id => !!S()?.minds[id] && !S().minds[id].gone;
    function choose(id, verb, result = {}) { const s = S(); if (!s) return null; if (s.plan && (s.plan.who === id || s.plan.targetId === id)) s.plan = null; if (invited?.id === id) invited = null; const out = Story.choose(s, id, verb, {random: env.random, ...result}), now = env.now(); queue = queue.filter(l => l.id !== id); effects(out.effects, now); touch(); nextAt = Math.max(nextAt, now + 5000); return out; }
    function investigate(spotId, result) { const s = S(), out = Story.investigate(s, spotId, result); effects(out.effects); touch(); return out; }
    // Lo que alguien ve hacer al personaje se vuelve chisme.
    function deed(kind, targetId, weight) {
      const s = S(); if (!s) return; const p = env.player(), seen = Object.keys(s.minds).filter(id => id !== targetId && env.actor(id)?.hp > 0 && far(at(id), p) < 20 && env.canSee(at(id), p)); if (kind === 'attack' && inCast(targetId)) seen.push(targetId);
      Story.deed(s, {kind, on: env.label(targetId) || 'alguien', witnesses: seen, weight}); touch();
    }
    // Pistas a la vista: a 30 pies se notan solas.
    function markers() { const s = S(), p = env.player(); if (!s || !p) return []; const out = []; for (const q of s.spots) { if (q.found) continue; const d = far(p, q); if (!q.seen && d < 8 && env.canSee(p, q)) q.seen = true; if (q.seen && d < 45) out.push({...q, distance: d / .3048, info: Story.spotInfo(q.kind)}); } return out; }
    return Object.freeze({KEY, on, setOn, begin, tick, direct, inCast, choose, investigate, deed, markers, story: S, options: id => S() ? Story.options(S(), id) : [], difficulty: (id, verb) => Story.difficulty(S(), id, verb), greeting: id => S() ? Story.greeting(S(), id, env.random) : null, view: () => S() ? Story.view(S()) : null, dmView: () => S() ? Story.dmView(S()) : null,
      drop() { delete env.state.story; queue = []; bubbles = []; scene = null; invited = null; touch(); }, bubbles: () => bubbles, invited: () => invited?.id || null, fault: () => fault, attend(id) { attending = id || null; }, listen(fn) { listener = fn || (() => {}); }, whileDialog(fn) { dialogOpen = fn; }, canStart: () => folk().length >= 4});
  }
  return Object.freeze({create, muster});
});
