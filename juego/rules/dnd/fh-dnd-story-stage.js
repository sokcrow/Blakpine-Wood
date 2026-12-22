/* Blakpine Wood — lleva las historias vivas (FHDndStory) al mapa. Exclusivo del modo D&D.
 * Aquí no se decide la trama: mueve a quien quiere hablar hasta la otra persona, reparte las frases
 * en el tiempo, coloca las pistas y convierte los giros en criaturas, combate o recompensas.
 *
 * Puede llevar varias historias a la vez (state.stories). El Director reparte el escenario:
 *  - habla una historia cada vez, y le toca antes a la que lleva más tiempo callada;
 *  - una persona ocupada en una historia no aparece en otra al mismo tiempo;
 *  - si una historia está en su momento fuerte, las demás no estallan hasta que termine. */
(function (root, factory) { const node = typeof module === 'object' && module.exports, api = factory(node ? require('./fh-dnd-story.js') : root.FHDndStory, node ? require('./fh-dnd-story-script.js') : root.FHDndStoryScript); if (node) module.exports = api; root.FHDndStoryStage = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function (Story, Script) {
  'use strict';
  const KEY = 'lumen_dnd_story_v1', NAMES = ['Nerea', 'Bruno', 'Olalla', 'Fermín', 'Jimena', 'Lope', 'Ximena', 'Beltrán', 'Aldara', 'Gonzalo', 'Mencía', 'Tristán'];
  const TALK = 2.3, HEAR = 14, BEAT = 4500, WAIT = 22000;
  const REST = 45000; // Respiro entre un desenlace y el siguiente.
  const muster = level => Script.muster('undead', level);

  /* env: {state, actorIds, actor, player, minute, random, canSee, canStand, occupied, commit, place, save, label, turns, storage, places, asleep, saveBonus} */
  function create(env) {
    // Las partidas de antes guardaban una sola historia.
    const all = () => { const st = env.state; if (st.story) { st.stories = [{...st.story, sid: st.story.sid || 'h1'}, ...(st.stories || [])]; delete st.story; } return st.stories || []; };
    const mapStory = env.mapStory || (() => null), byId = sid => all().find(s => s.sid === sid) || null;
    // Lo pasajero de cada historia no se guarda en la partida.
    const runs = new Map(), run = s => { let r = runs.get(s.sid); if (!r) runs.set(s.sid, r = {nextAt: 0, planAt: 0, busyUntil: 0, scene: null, chased: 0, struck: 0, fault: '', spokeAt: 0}); return r; };
    let queue = [], bubbles = [], invited = null, listener = () => {}, dialogOpen = () => false, attending = null, beginAt = 0, restUntil = 0, focus = null;
    const tense = s => !s.ending && (!!s.showdown || s.phase === 'climax' || s.phase === 'silence' && !s.showdown && s.unmasked || !!s.judge), live = () => all().filter(s => !s.paused && !s.waiting);
    const on = () => { try { return env.storage?.getItem(KEY) !== '0'; } catch { return true; } };
    const setOn = v => { try { env.storage?.setItem(KEY, v ? '1' : '0'); } catch { /* sigue en memoria */ } };
    const at = id => id === 'player' ? env.player() : env.actor(id)?.mapParticipant?.position || null;
    const far = (a, b) => a && b && a.floor === b.floor ? Math.hypot(a.x - b.x, a.z - b.z) : Infinity;
    const folk = () => env.actorIds().filter(id => { const a = env.actor(id); return a?.hp > 0 && a.creatureType === 'humanoid' && a.mapParticipant.relation !== 'hostile'; });
    const touch = () => { env.state.revision++; try { env.save(); } catch { /* se reintenta con el siguiente guardado */ } };

    /* ---------- empezar ---------- */
    const LIVE = 4;
    function begin({truth = null, forced = false, guion = null} = {}) {
      if (env.turns()) return 'Termina el combate primero.'; const need = guion ? 3 : 4, ids = folk(); if (ids.length < need) return 'Hacen falta al menos ' + need + ' personas en el mapa.';
      const g = guion ? Script.normalize(guion) : null, wrong = g && Script.problems(g)[0]; if (wrong) return wrong.text; if (all().filter(s => !s.ending).length >= LIVE) return 'El Director ya lleva ' + LIVE + ' historias. Termina o borra una.';
      if (g) for (const k of ['witness', 'villain', 'leader']) if (g[k] && !ids.includes(g[k])) return 'Una de las personas elegidas ya no está en el mapa.';
      // Quien da la voz habla otro idioma: si el DM no eligió a nadie, llega alguien de fuera.
      const foreign = g && env.speaks && Script.TONGUED(g); let base = JSON.parse(JSON.stringify(env.state));
      if (foreign && !g.witness) {
        const c = ids.reduce((n, id) => ({x: n.x + at(id).x / ids.length, z: n.z + at(id).z / ids.length}), {x: 0, z: 0}), p = freeSpot(base, {floor: at(ids[0]).floor, ...c}, 2, 9); if (!p) return 'No hay sitio en el mapa para quien llega de fuera.';
        const id = 'llegada-' + (all().length + 1) + '-' + (env.state.revision || 0); try { base = env.place(base, {id, species: 'commoner', relation: 'neutral', position: p}); } catch { return 'No hay sitio en el mapa para quien llega de fuera.'; }
        base.actors[id].npc = {version: 1, name: env.nameFor(foreign, ids.map(k => env.label(k))), sourceItem: id, languages: [foreign]}; base.actors[id].life = {role: 'villager'}; g.witness = id; ids.push(id);
      } else if (foreign) { const a = base.actors[g.witness]; a.npc = {version: 1, name: a.npc?.name || env.nameFor(foreign), sourceItem: g.witness, ...(a.npc || {}), languages: [foreign]}; }
      const who = id => base.actors[id], spotOfActor = id => who(id).mapParticipant.position;
      const starring = new Set(all().filter(s => !s.ending).flatMap(s => [s.witness, s.villain]));
      // Quien no comparte idioma con casi nadie solo entra en la historia si el DM lo elige.
      const tongues = Object.fromEntries(ids.map(id => [id, env.speaks?.(who(id)) || []])), stranger = id => tongues[id].length > 0 && ids.filter(k => k !== id && (!tongues[k].length || tongues[k].some(l => tongues[id].includes(l)))).length < ids.length / 3;
      const hint = id => who(id).life?.story, chosen = id => g && [g.witness, g.villain, g.leader].includes(id) ? 1 : 0, sorted = ids.filter(id => chosen(id) || !stranger(id)).sort((a, b) => chosen(b) - chosen(a) || (hint(b) ? 1 : 0) - (hint(a) ? 1 : 0) || far(spotOfActor(a), env.player()) - far(spotOfActor(b), env.player())).slice(0, 9), taken = new Set(ids.map(id => who(id).npc?.name).filter(Boolean)), free = NAMES.filter(n => !taken.has(n)); let changed = false;
      const next = base;
      for (const id of sorted) { const a = next.actors[id]; if (!a.npc?.name) { a.npc = {version: 1, name: free.shift() || 'Vecino', sourceItem: id}; changed = true; } if (!a.life || a.life.enabled === false || !a.life.role) { a.life = {...(a.life || {}), role: a.bestiaryId === 'guard' ? 'guard' : 'villager'}; delete a.life.enabled; changed = true; } }
      const info = mapStory() || {}, cast = sorted.map(id => ({id, name: next.actors[id].npc.name, role: next.actors[id].life.story || null, guard: next.actors[id].bestiaryId === 'guard', busy: starring.has(id)}));
      const story = Story.create(cast, {minute: env.minute(), place: info.place || 'el bosque', random: env.random, truth, guion: g}); if (!story) return 'No se pudo repartir la historia.';
      const n = 1 + Math.max(0, ...all().map(s => Number(String(s.sid).slice(1)) || 0)); story.sid = 'h' + n; const me = env.player();
      story.hero = calling(); Story.setSpots(story, (g ? g.spot === 'here' && me ? around(me) : scatter() : info.spots?.length ? info.spots : scatter()).map(p => ({floor: spotOfActor(sorted[0]).floor, ...settle(p)}))); const mid = info.hub || sorted.reduce((n, id) => ({x: n.x + spotOfActor(id).x / sorted.length, z: n.z + spotOfActor(id).z / sorted.length}), {x: 0, z: 0}); const level = spotOfActor(sorted[0]).floor, square = info.hub ? null : (env.places?.() || []).filter(p => p.kind === 'social' && !p.owner && p.floor === level && Math.hypot(p.x - mid.x, p.z - mid.z) < 40).sort((a, b) => Math.hypot(a.x - mid.x, a.z - mid.z) - Math.hypot(b.x - mid.x, b.z - mid.z))[0], center = square || mid; story.hub = {floor: level, x: center.x, z: center.z}; if (forced) story.forced = true;
      if (g?.starts === 'night' && !night()) story.waiting = 'night'; if (g?.starts === 'after') { const prev = all().find(s => !s.ending); if (prev) { story.waiting = 'after'; story.after = prev.sid; } }
      next.stories = [...(next.stories || []), story]; next.storyAuto = false; next.revision++; env.commit(next); return null;
    }
    const night = () => { const h = env.minute() % 1440 / 60; return h >= 20 || h < 5; };
    // Las que esperan su momento.
    function wake() { for (const s of all()) { if (!s.waiting) continue; const prev = s.after && byId(s.after); if (s.waiting === 'night' ? night() : !prev || prev.ending) { delete s.waiting; s.startedAt = env.minute(); touch(); } } }
    const around = p => [0, 1, 2, 3].map(k => { const a = k / 4 * Math.PI * 2 + env.random(), d = 2.5 + env.random() * 3; return {floor: p.floor, x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d}; });
    // Un sitio pisable cerca del punto pedido.
    function settle(p) { const floor = p.floor ?? env.player()?.floor ?? 0; for (let r = 0; r <= 5; r++) for (let k = 0; k < Math.max(1, r * 6); k++) { const a = k / Math.max(1, r * 6) * Math.PI * 2, q = {floor, x: p.x + Math.cos(a) * r * .7, z: p.z + Math.sin(a) * r * .7}; if (env.canStand(q)) return q; } return {floor, x: p.x, z: p.z}; }
    // Sin lugares marcados en el mapa, las pistas quedan a las afueras de donde vive la gente.
    function scatter() {
      const ids = folk(), c = ids.reduce((n, id) => ({x: n.x + at(id).x / ids.length, z: n.z + at(id).z / ids.length}), {x: 0, z: 0}), floor = at(ids[0])?.floor ?? 0, out = [];
      for (let k = 0; k < 60 && out.length < 4; k++) { const a = env.random() * Math.PI * 2, d = 16 + env.random() * 16, p = {floor, x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d}; if (env.canStand(p) && out.every(q => far(p, q) > 6) && all().every(s => s.ending || s.spots.every(q => q.found || far(p, q) > 4))) out.push(p); }
      while (out.length < 4) out.push({floor, x: c.x + (out.length - 2) * 2, z: c.z + 3}); return out;
    }
    // Como lo llamaría la gente: sin apellido, salvo que el nombre empiece por un título.
    const calling = () => { const full = String(env.state.player?.name || 'forastero').trim(), [first] = full.split(' '); return /^(sir|hermana|hermano|maestra|maestro|señor|señora|dama|lord|lady|don|doña|el|la)$/i.test(first) ? full : first; };
    const wanted = () => on() && !all().length && env.state.storyAuto !== false && env.state.populated && folk().length >= 4 && (folk().some(id => env.actor(id).life?.story) || mapStory());

    /* ---------- escena ---------- */
    // Quién está metido ahora mismo en otra historia.
    const engaged = (id, but) => all().some(s => s !== but && (s.plan && (s.plan.who === id || s.plan.targetId === id) || run(s).scene?.ids.includes(id)));
    // Qué idiomas habla cada quien, y a quién no entiende (o no puede contestar) el personaje.
    function listen(w) { const ids = Object.keys(w.minds), deaf = [], mute = []; for (const id of ids) { const a = env.actor(id); if (!a || !env.speaks) continue; w.minds[id].tongues = env.speaks(a); const l = env.link(a); if (!l.hear) deaf.push(id); if (!l.speak) mute.push(id); } w.deaf = deaf; w.mute = mute; return ids; }
    // Lo que percibe el personaje: el texto, o letras inventadas para dibujar en runas.
    const sense = (id, text) => { const a = env.actor(id); return a && env.hear ? env.hear(a, text) : {text, tongue: null}; };
    function world(w) {
      const p = env.player(), rest = env.now() < restUntil;
      return {hold: rest || all().some(s => s !== w && tense(s)), minute: env.minute(), hero: calling(), npcs: listen(w).map(id => id).map(id => ({id, a: env.actor(id)})).filter(r => r.a?.hp > 0 && r.a.mapParticipant.relation !== 'hostile' && !engaged(r.id, w)).map(({id, a}) => ({id, x: a.mapParticipant.position.x, z: a.mapParticipant.position.z, floor: a.mapParticipant.position.floor, asleep: env.asleep(id)})),
        player: p && !p.inactive ? {x: p.x, z: p.z, floor: p.floor, near: far(p, at(w.witness)) < 16, busy: dialogOpen()} : null};
    }
    const hears = id => { const p = env.player(), q = at(id); if (!p || !q) return false; const d = far(p, q); return d < 6 || d < HEAR && env.canSee(p, q); };
    function perform(s, out, now) {
      const r = run(s); r.spokeAt = now; let t = now; const heard = out.lines.some(l => hears(l.id));
      for (const l of out.lines) { const ms = 1700 + l.text.length * 42; queue.push({at: t, until: t + ms + 900, ...l, heard: hears(l.id)}); t += ms; }
      r.busyUntil = t + 600; if (out.who) r.scene = {ids: [out.who, out.targetId].filter(Boolean), until: r.busyUntil}; if (heard) focus = {sid: s.sid, until: r.busyUntil};
      if (heard && out.lines.length) for (const l of out.lines.slice(0, 1)) { s.overheard = [{who: s.minds[l.id]?.name || '', ...sense(l.id, l.text), minute: s.minute}, ...(s.overheard || [])].slice(0, 12); }
      for (const n of out.notes) listener({type: 'note', text: n}); effects(s, out.effects, now, out.lines); touch();
    }
    function effects(s, list, now = env.now(), lines = []) {
      for (const e of list || []) {
        if (e.type === 'reveal') { for (const p of s.spots) if (e.spot === 'all' || p.id === e.spot) p.seen = true; listener({type: 'note', text: e.spot === 'all' ? 'Tienes marcados los sitios.' : 'Hay algo nuevo que revisar en ' + s.place + '.'}); }
        else if (e.type === 'attack' || e.type === 'ambush') strike(s, e.villain, e.victim || null, now); else if (e.type === 'raid') storm(s, e.ready, now);
        else if (e.type === 'approach') { invited = {id: e.id, sid: s.sid, until: now + 45000, text: lines.find(l => l.id === e.id)?.text || ''}; listener({type: 'approach', id: e.id}); }
        else listener(e);
        if (e.type === 'ending') { restUntil = now + REST; epilogue(s, e.ending); }
      }
    }
    // El asalto tiene que ocurrir: si el mapa no lo deja nacer ahora (cargando, sin sitio), se reintenta.
    function strike(s, villain, victim, now) {
      const r = run(s); r.struck = now; try { onslaught(s, villain, victim); r.fault = ''; } catch (error) { r.fault = String(error?.message || error).slice(0, 160); console.warn('[Historia] El asalto espera:', error); }
    }
    function overdue(s, now) {
      if (s.showdown || s.ending || s.plan || env.turns() || now - run(s).struck < 4000) return; if (s.kind === 'threat' && s.phase === 'climax') { storm(s, !!s.ready, now); return; } if (s.rebel) { strike(s, s.rebel, null, now); return; }
      if (s.phase !== 'silence' || !s.unmasked) return;
      const v = env.actor(s.villain); if (v?.hp > 0 && v.mapParticipant.relation !== 'hostile') strike(s, s.villain, env.actor(s.witness)?.hp > 0 ? s.witness : null, now);
    }
    const freeSpot = (next, c, from = 2, to = 7) => { for (let r = from; r <= to; r++) for (let k = 0; k < 10; k++) { const a = (k + r * .37) / 10 * Math.PI * 2, p = {floor: c.floor, x: c.x + Math.cos(a) * r * .9, z: c.z + Math.sin(a) * r * .9}; if (env.canStand(p) && !Object.values(next.actors).some(b => b.hp > 0 && b.mapParticipant && far(b.mapParticipant.position, p) < .95) && far(p, env.player()) > 1.6) return p; } return null; };
    const rise = (s, next, species, spotFor) => { species.forEach((sp, i) => { const p = spotFor(i); if (!p) return; const id = 'historia-' + s.sid + '-' + (s.beat || 1) + '-' + (i + 1); if (Object.hasOwn(next.actors, id)) return; try { next = env.place(next, {id, species: sp, relation: 'hostile', position: p}); (next.stories.find(x => x.sid === s.sid).raiders ??= []).push(id); } catch { /* sin sitio libre */ } }); return next; };
    /* Lo que se anunciaba llega desde donde lo vieron, hacia la gente. */
    function storm(s, ready, now) {
      const r = run(s); r.struck = now;
      try {
        let next = JSON.parse(JSON.stringify(env.state)); const hub = s.hub || env.player(), from = s.spots[0] || hub, d = far(hub, from) || 1, k = Math.min(1, 13 / d), edge = Number.isFinite(d) ? {floor: hub.floor, x: hub.x + (from.x - hub.x) * k, z: hub.z + (from.z - hub.z) * k} : hub;
        next = rise(s, next, Script.raiders(s.guion.foes, env.state.player?.level || 1), () => freeSpot(next, edge, 1, 8) || freeSpot(next, hub, 5, 9)); const mine = next.stories.find(x => x.sid === s.sid); if (!mine.raiders?.length) throw Error('no hay sitio libre en el mapa');
        // Con el pueblo avisado pelean quienes creyeron; sin aviso, solo quien manda.
        const brave = ready ? Object.keys(s.minds).filter(id => id === s.leader || env.actor(id)?.bestiaryId === 'guard' || s.minds[id].belief >= 40).slice(0, 4) : [s.leader];
        for (const id of brave) if (next.actors[id]?.hp > 0) { next.actors[id].mapParticipant.relation = 'ally'; next.actors[id].temporaryHp = Math.max(next.actors[id].temporaryHp || 0, 4 + 3 * (env.state.player?.level || 1)); }
        mine.showdown = 'raid'; r.chased = now; r.fault = ''; next.revision++; env.commit(next); listener({type: 'danger', text: '¡Vienen ' + Script.slots(s.guion).g + '!', at: edge});
      } catch (error) { r.fault = String(error?.message || error).slice(0, 160); console.warn('[Historia] La amenaza espera:', error); }
    }
    /* El culpable deja de fingir: aparece su verdadera ficha y se alzan los muertos. */
    function onslaught(s, villain, victim) {
      const old = env.actor(villain); if (!old || !(old.hp > 0)) return; const [, species, dead] = Script.muster(s.guion?.foes || 'undead', env.state.player?.level || 1), center = victim ? at(victim) : old.mapParticipant.position, here = old.mapParticipant.position;
      let next = JSON.parse(JSON.stringify(env.state)); const keep = next.actors[villain]; delete next.actors[villain];
      const spot = c => freeSpot(next, c);
      const stand = victim && far(here, center) > 9 ? spot(center) || here : here;
      // Si hay gente pegada, da un paso atrás hasta donde quepa.
      let risen = false; for (const p of [stand, spot(here), spot(center)]) if (!risen && p) try { next = env.place(next, {id: villain, species, relation: 'hostile', position: p}); risen = true; } catch { /* ocupado: prueba el siguiente */ }
      if (!risen) { next.actors[villain] = keep; next.actors[villain].mapParticipant.relation = 'hostile'; }
      const mine = next.stories.find(x => x.sid === s.sid); mine.showdown = victim ? 'ambush' : 'plaza'; run(s).chased = env.now(); next.actors[villain].npc = keep.npc; next.actors[villain].storyVillain = true;
      next = rise(s, next, dead, () => spot(center));
      for (const id of [victim, s.leader, s.kind === 'dispute' ? (villain === s.witness ? s.villain : s.witness) : null]) if (id && id !== villain && next.actors[id]?.hp > 0) next.actors[id].mapParticipant.relation = 'ally';
      // El miedo le da aguante: así hay tiempo de llegar a salvarle.
      if (victim && next.actors[victim]?.hp > 0) next.actors[victim].temporaryHp = Math.max(next.actors[victim].temporaryHp || 0, 8 + 4 * (env.state.player?.level || 1));
      next.revision++; env.commit(next); listener({type: 'danger', text: victim ? '¡' + (s.minds[victim]?.name || 'Alguien') + ' pide auxilio!' : '¡' + (s.minds[villain]?.name || '') + (s.guion ? ' va a pelear!' : ' levanta a sus muertos!'), at: center});
    }
    function epilogue(s, ending) {
      const next = JSON.parse(JSON.stringify(env.state)); let changed = false;
      for (const [id, a] of Object.entries(next.actors)) if (s.minds[id] && a.mapParticipant?.relation === 'ally' && !all().some(x => x !== s && x.showdown && !x.ending && x.minds[id])) { a.mapParticipant.relation = 'neutral'; changed = true; }
      if (ending === 'fled' && next.actors[s.villain] || ending === 'silenced' && next.actors[s.witness]?.hp > 0 && !s.showdown || ending === 'pact' && next.actors[s.witness]?.hp > 0) { const id = ending === 'fled' ? s.villain : s.witness; delete next.actors[id]; for (const x of next.stories) if (x.minds[id]) x.minds[id].gone = true; changed = true; }
      if (ending !== 'vindicated') for (const id of Object.keys(next.actors)) if ((s.raiders || []).includes(id) && next.actors[id].hp > 0) { if (ending === 'redeemed' && !s.guion) { next.actors[id].mapParticipant.relation = 'neutral'; next.actors[id].npc = {version: 1, name: 'Ayudante callado', sourceItem: id}; next.actors[id].life = {role: 'villager'}; } else delete next.actors[id]; changed = true; }
      if (changed) { next.revision++; env.commit(next); }
    }

    /* ---------- cada momento ---------- */
    function tick(now = env.now()) {
      bubbles = bubbles.filter(b => b.until > now); while (queue.length && queue[0].at <= now) { const l = queue.shift(); if (!at(l.id)) continue; bubbles = bubbles.filter(b => b.id !== l.id); if (l.heard || hears(l.id)) { bubbles.push(l); listener({type: 'line', id: l.id, ...sense(l.id, l.text)}); } }
      if (invited && invited.until < now) invited = null; if (focus && focus.until < now) focus = null;
      if (!all().length) { if (env.turns() || !wanted() || now < beginAt) return; beginAt = now + 5000; begin(); return; }
      wake(); const list = live(); for (const s of list) { for (const n of Story.wearOff(s)) { listener({type: 'note', text: n + ' se da cuenta de que lo que sentía por ti era un hechizo.'}); touch(); } const r = run(s); if (r.scene && r.scene.until < now) r.scene = null; watch(s, now); if (on()) overdue(s, now); }
      if (!on() || env.turns()) return;
      // Primero la que lleva más tiempo callada; las que ya terminaron solo rellenan silencios.
      for (const s of list.slice().sort((a, b) => !!a.ending - !!b.ending || run(a).spokeAt - run(b).spokeAt)) if (advance(s, now, list)) break;
    }
    // Da un paso a una historia. Devuelve true si ocupó el escenario.
    function advance(s, now, list) {
      const r = run(s); if (r.busyUntil > now) return false; const pace = Math.max(.6, 1 - (list.filter(x => !x.ending).length - 1) * .15);
      if (!s.plan) {
        if (now < r.nextAt) return false; if (s.ending && list.some(x => !x.ending) && now - s.quietSince > 60000) return false; if (Object.values(s.minds).some(m => m.gone) && !s.ending && folk().length < 3) return false;
        // Sus protagonistas están ocupados en otra: un momento.
        if (!s.ending && [s.witness, s.villain, s.leader].some(id => engaged(id, s))) return false;
        const plan = Story.think(s, world(s), {random: env.random}); r.planAt = now; if (!plan) { r.nextAt = now + BEAT; return false; }
        if (['silence', 'assembly', 'ruling', 'ready', 'raid'].includes(plan.action)) r.planAt = now - WAIT + 6000; return false;
      }
      const drop = wait => { s.plan = null; r.nextAt = now + wait; return false; };
      if (s.plan.who === attending) return drop(2500);
      const p = s.plan, a = at(p.who); if (!a || !(env.actor(p.who)?.hp > 0) || p.targetId && !at(p.targetId)) return drop(1500);
      if (p.targetId === 'player' && (dialogOpen() || invited && invited.id !== p.who)) return drop(4000);
      const goal = p.targetId ? at(p.targetId) : p.action === 'raid' ? a : target(s, p), d = goal ? far(a, goal) : 0; if (!(d <= (p.targetId ? TALK : 1.6) || now - r.planAt > WAIT)) return false;
      // Si se oye a otra historia, esta espera a que terminen de hablar.
      if (focus && focus.sid !== s.sid && (hears(p.who) || p.targetId && hears(p.targetId))) return false;
      // Si no llegó a tiempo, lo deja para otra vez; los giros importantes ocurren igual.
      if (d > 7 && !['silence', 'assembly', 'leave', 'seek', 'ruling', 'ready', 'raid'].includes(p.action)) return drop(1500);
      const out = Story.act(s, world(s), {random: env.random}); perform(s, out, now); r.nextAt = r.busyUntil + (s.ending ? BEAT * 3 : BEAT * pace) * (.6 + env.random() * .8); return true;
    }
    const target = (s, p) => s.spots.find(x => x.id === p.spot) || s.spots[0] || null;
    // Caídas, huidas y auxilios sin atender.
    function watch(s, now) {
      const r = run(s); if (s.ending) { s.quietSince ??= now; return; }
      // Mientras pelean nadie da la historia por terminada: el jugador todavía puede cambiarla.
      if (env.turns()) { r.chased = now; return; }
      if (s.showdown === 'raid') { if ((s.raiders || []).every(id => !(env.actor(id)?.hp > 0))) { perform(s, Story.repelled(s), now); return; } }
      else if (s.showdown && env.actor(s.witness) && !(env.actor(s.witness).hp > 0)) s.lost = true;
      for (const id of [s.rebel || s.villain, s.villain, s.witness, s.leader]) { const m = s.minds[id], a = env.actor(id); if (!m || m.gone || a?.hp > 0) continue; const ran = id === s.villain && !a && s.unmasked && (s.kind || 'secret') === 'secret'; const out = ran ? Story.finish(s, 'fled') : Story.fallen(s, id); perform(s, out, now); if (s.ending) return; }
      // Nadie llegó a tiempo, o el personaje cayó: el mundo no espera.
      if (!s.showdown) return; r.chased = r.chased || now;
      if (now - r.chased > 75000) { r.chased = 0; const w = env.actor(s.witness); if (s.showdown === 'ambush' && w?.hp > 0) { const n = JSON.parse(JSON.stringify(env.state)); n.actors[s.witness].hp = 0; n.revision++; env.commit(n); } else perform(s, Story.lapse(s), now); }
    }
    // Para el paseo de la vida diaria: a dónde va cada quien por la historia. null = sigue su rutina.
    function direct(id) {
      if (attending === id) return {stay: true, face: 'player'}; // El jugador le está hablando: no se va a media frase.
      if (!on()) return null; const list = live().filter(s => s.minds[id] && !s.minds[id].gone); if (!list.length) return null;
      const hot = list.find(s => s.showdown && !s.ending); if (hot) { const foe = hot.showdown === 'raid' ? (hot.raiders || []).map(at).filter(Boolean).sort((a, b) => far(a, at(id)) - far(b, at(id)))[0] : at(hot.rebel || hot.villain), q = at(id), d = far(foe, q); if (d < 14) { const k = 8 / (d || 1); return {x: q.x + (q.x - foe.x) * k, z: q.z + (q.z - foe.z) * k, floor: q.floor}; } return null; }
      for (const s of list) { const c = run(s).scene; if (c?.ids.includes(id)) return {stay: true, face: c.ids.find(k => k !== id)}; }
      if (invited?.id === id) { const p = env.player(); return far(at(id), p) > 3 ? {x: p.x, z: p.z, floor: p.floor} : {stay: true, face: 'player'}; }
      for (const s of list) { const p = s.plan; if (p?.who === id) { const g = p.targetId ? at(p.targetId) : target(s, p); return g ? {x: g.x, z: g.z, floor: g.floor} : {stay: true}; } if (p?.targetId === id && far(at(p.who), at(id)) < 9) return {stay: true, face: p.who}; }
      return gather(list[0], id);
    }
    // En su rato libre, la gente va hacia la plaza: ahí se entera uno de las cosas. `soft`: no interrumpe trabajo, comida ni sueño.
    // Cada quien tiene su lugar en un corro alrededor de la plaza; solo se mueve si está lejos o encimado con otro.
    function gather(s, id) {
      if (!s.hub || env.asleep(id)) return null; const q = at(id), d = far(q, s.hub); if (d === Infinity) return null;
      const r = run(s), go = r.going ||= {}, look = {x: s.hub.x, z: s.hub.z}, rest = {stay: true, soft: true, look};
      const near = Object.keys(s.minds).some(k => k !== id && !s.minds[k].gone && far(at(k), q) < 1.15); if (d < 6 && !near && !go[id]) return rest;
      const spot = seat(s, id); if (!spot || far(spot, q) < .85) { delete go[id]; return rest; }
      go[id] = true; return {soft: true, floor: s.hub.floor, x: spot.x, z: spot.z};
    }
    // Lugar fijo en el corro: repartidos por igual, a la vista del centro y donde se pueda estar de pie.
    function seat(s, id) {
      const seats = run(s).seats ||= {}; if (id in seats) return seats[id];
      const ids = Object.keys(s.minds).sort(), n = Math.max(5, ids.length), i = Math.max(0, ids.indexOf(id)), free = p => !Object.values(seats).some(k => k && far(k, p) < 1.25);
      for (const r of [2.6, 3.3, 4, 1.9]) for (let k = 0; k < n; k++) { const a = (i + k) / n * Math.PI * 2 + (r > 3 ? Math.PI / n : 0), p = {floor: s.hub.floor, x: s.hub.x + Math.cos(a) * r, z: s.hub.z + Math.sin(a) * r}; if (free(p) && env.canStand(p) && env.canSee(s.hub, p)) return seats[id] = p; }
      return seats[id] = null;
    }

    /* ---------- el jugador ---------- */
    const known = s => Story.view(s).known, inCast = id => live().some(s => s.minds[id] && !s.minds[id].gone);
    // De qué se puede hablar con alguien: lo que el jugador ya conoce, más lo que esa persona traiga.
    function topics(id) {
      const list = live().filter(s => s.minds[id] && !s.minds[id].gone), open = list.filter(s => !s.ending), pool = open.length ? open : list.slice(-1), star = s => s.witness === id || s.villain === id ? 2 : s.minds[id].heard ? 1 : 0;
      const news = pool.filter(s => !known(s)).sort((a, b) => star(b) - star(a))[0], lead = invited?.id === id && pool.find(s => s.sid === invited.sid) || pool.find(s => star(s) === 2) || news || pool.slice().sort((a, b) => run(b).spokeAt - run(a).spokeAt)[0];
      return pool.filter(s => known(s) || s === lead || s === news).map(s => ({sid: s.sid, label: known(s) || s.ending ? Story.view(s).topic : pool.length > 1 || s.deaf?.includes(id) ? '¿Algo nuevo?' : Story.view(s).topic, known: known(s), lead: s === lead})).sort((a, b) => b.lead - a.lead);
    }
    const pickStory = (id, sid) => byId(sid) || byId(topics(id)[0]?.sid);
    function choose(id, verb, result = {}, sid = null) { const s = pickStory(id, sid); if (!s) return null; listen(s); for (const x of all()) if (x.plan && (x.plan.who === id || x.plan.targetId === id)) x.plan = null; if (invited?.id === id) invited = null; const out = Story.choose(s, id, verb, {random: env.random, ...result}), now = env.now(), r = run(s); queue = queue.filter(l => l.id !== id); effects(s, out.effects, now); touch(); r.nextAt = Math.max(r.nextAt, now + 5000); return out; }
    // Un conjuro lanzado sobre alguien con quien se habla: cuenta en todas sus historias, pero se cuenta una.
    function magic(id, kind, success, sid = null) { const s = pickStory(id, sid); if (!s) return null; const out = Story.magic(s, id, kind, {success, random: env.random}); effects(s, out.effects); touch(); return out; }
    const spotOf = key => { const [sid, id] = String(key).split('/'); return id ? [byId(sid), id] : [all().find(s => s.spots.some(p => p.id === key && !p.found)) || all()[0], key]; };
    function investigate(key, result) { const [s, id] = spotOf(key), out = Story.investigate(s, id, result); effects(s, out.effects); touch(); return out; }
    // Lo que alguien ve hacer al personaje se vuelve chisme.
    function deed(kind, targetId, weight) {
      const p = env.player(); for (const s of live()) { if (s.ending) continue; const seen = Object.keys(s.minds).filter(id => id !== targetId && env.actor(id)?.hp > 0 && far(at(id), p) < 20 && env.canSee(at(id), p)); if (kind === 'attack' && s.minds[targetId] && !s.minds[targetId].gone) seen.push(targetId); Story.deed(s, {kind, on: env.label(targetId) || 'alguien', witnesses: seen, weight}); } if (all().length) touch();
    }
    // Pistas a la vista: a 30 pies se notan solas.
    function markers() { const p = env.player(), out = []; if (!p) return out; for (const s of live()) { if (s.ending) continue; for (const q of s.spots) { if (q.found) continue; const d = far(p, q); if (!q.seen && d < 8 && env.canSee(p, q)) q.seen = true; if (q.seen && d < 45) out.push({...q, id: s.sid + '/' + q.id, sid: s.sid, distance: d / .3048, info: Story.spotInfo(q.kind, s)}); } } return out; }
    const overheard = () => all().flatMap(s => s.overheard || []).sort((a, b) => b.minute - a.minute);
    const state = s => s.ending ? 'end' : s.waiting ? 'waiting' : s.paused ? 'paused' : 'live';
    return Object.freeze({KEY, on, setOn, begin, tick, direct, inCast, choose, magic, heard: sense, compelled: (id, sid) => { const m = pickStory(id, sid)?.minds[id]; return !!(m?.compelled || m?.geas); }, investigate, deed, markers, topics, overheard, stories: all, story: (sid = null) => sid ? byId(sid) : all().find(s => !s.ending) || all()[0] || null,
      options: (id, sid) => { const s = pickStory(id, sid); if (!s) return []; listen(s); return Story.options(s, id); }, difficulty: (id, verb, sid) => Story.difficulty(pickStory(id, sid), id, verb), greeting: (id, sid) => { const s = pickStory(id, sid); return !s ? null : invited?.text && invited.id === id && invited.sid === s.sid ? invited.text : Story.greeting(s, id, env.random); },
      views: () => all().filter(s => !s.waiting).map(s => ({sid: s.sid, ...Story.view(s)})), dmViews: () => all().map(s => ({sid: s.sid, state: state(s), waiting: s.waiting || null, fault: run(s).fault, guion: s.guion || null, ...Story.dmView(s)})),
      twist: (sid, text, favor) => { const s = byId(sid); if (!s || !Story.twist(s, text, favor, env.random)) return false; touch(); return true; }, pause(sid, v) { const s = byId(sid); if (!s) return; s.paused = !!v; s.plan = null; touch(); }, start(sid) { const s = byId(sid); if (!s) return; delete s.waiting; touch(); },
      drop(sid = null) { const gone = sid ? [sid] : all().map(s => s.sid); env.state.stories = all().filter(s => !gone.includes(s.sid)); env.state.storyAuto = false; for (const k of gone) runs.delete(k); queue = []; bubbles = []; invited = null; focus = null; touch(); },
      people: () => folk().map(id => ({id, name: env.label(id)})), bubbles: () => bubbles.map(b => ({...b, raw: undefined, ...sense(b.id, b.text)})), invited: () => invited?.id || null, attend(id) { attending = id || null; }, listen(fn) { listener = fn || (() => {}); }, whileDialog(fn) { dialogOpen = fn; }, canStart: (n = 4) => folk().length >= n});
  }
  return Object.freeze({create, muster});
});
