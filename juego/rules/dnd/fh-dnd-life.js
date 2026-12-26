/* Blakpine Wood — vida en exploración para criaturas D&D (GOAP de necesidades).
 * Exclusivo de DnD; no comparte nada con la IA de las Sombras.
 * Solo decide: el motor mueve a la criatura por la ruta y avanza su reloj.
 *
 * Roles:
 *  - villager: trabaja en su horario, come, duerme en casa; en su rato libre va a un sitio
 *              concreto (la plaza, el pozo, su casa) y se queda ahí. Nadie camina sin motivo.
 *  - guard:    turnos repartidos entre los guardias del mismo grupo; en turno patrulla
 *              (o vigila su puesto); fuera de turno vive como aldeano (cuartel o casa).
 *  - beast:    deambula buscando comida (herbívora: pasto/cultivo; carnívora: presa o carne)
 *              y descansa en su guarida o en el sitio más tranquilo que conozca.
 *
 * Lugares (places): {id, kind, x, z, floor, group?, owner?, order?, diet?}
 *  kind: home, work, food, field, bed, den, post, patrol, barracks, water
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FHDndLife = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const DAY = 1440;
  const KIND_ES = {home: 'casa', work: 'trabajo', food: 'comida', field: 'cultivo', bed: 'cama', den: 'guarida', post: 'puesto', patrol: 'patrulla', barracks: 'cuartel', water: 'agua', social: 'punto de reunión', spot: 'su sitio'};
  const KINDS = Object.freeze(['home', 'work', 'food', 'field', 'bed', 'den', 'post', 'patrol', 'barracks', 'water', 'social']);
  const ROLES = Object.freeze(['villager', 'guard', 'beast']);
  const HERBIVORES = new Set(['deer', 'elk', 'goat', 'boar', 'draft-horse', 'riding-horse', 'pony', 'mule', 'camel', 'ox', 'cow', 'axe-beak', 'giant-goat', 'giant-elk']);
  const NOCTURNAL = new Set(['wolf', 'dire-wolf', 'bat', 'giant-bat', 'owl', 'giant-owl', 'panther', 'werewolf-wolf']);
  const GUARDS = new Set(['guard', 'veteran', 'knight', 'scout', 'thug']);
  const RATE = Object.freeze({hunger: 100 / (8 * 60), energy: 100 / (16 * 60), eat: 100 / 30, sleep: 100 / (8 * 60)});

  /* ---------- roles ---------- */
  function roleFor(actor) {
    const life = actor?.life || {};
    if (ROLES.includes(life.role)) return life.role;
    if (actor?.creatureType === 'beast') return 'beast';
    if (GUARDS.has(actor?.bestiaryId)) return 'guard';
    if (actor?.creatureType === 'humanoid') return 'villager';
    return null;
  }
  const dietFor = actor => actor?.life?.diet === 'herbivore' || actor?.life?.diet === 'carnivore' ? actor.life.diet : HERBIVORES.has(actor?.bestiaryId) ? 'herbivore' : 'carnivore';
  const nocturnal = actor => actor?.life?.nocturnal === true || NOCTURNAL.has(actor?.bestiaryId);

  /* ---------- horario ---------- */
  const minuteOfDay = m => ((Math.floor(Number(m) || 0) % DAY) + DAY) % DAY;
  const inWindow = (m, from, to) => from <= to ? m >= from && m < to : m >= from || m < to;

  /* Turnos de guardia: reparte el día entre los guardias del mismo grupo.
   * 1 guardia: 06–18 · 2: 06–18 / 18–06 · 3 o más: 06–14 / 14–22 / 22–06 (cíclico). */
  function shifts(count) {
    if (count <= 0) return [];
    if (count <= 2) return [[360, 1080], [1080, 360]].slice(0, Math.max(1, count));
    return [[360, 840], [840, 1320], [1320, 360]];
  }
  function guardShift(index, count) { const list = shifts(count); return list[index % list.length]; }
  function onDuty(index, count, minute) { const s = guardShift(index, count); return !!s && inWindow(minuteOfDay(minute), s[0], s[1]); }

  /* ---------- memoria ---------- */
  function initMemory(actor, seed = 0) {
    const r = mulberry(hash(String(actor?.id || '') + seed));
    const saved = actor?.lifeNeeds || {}, spot = saved.anchor, num = (v, d) => Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : d;
    return {hunger: num(saved.hunger, 60 + Math.floor(r() * 35)), energy: num(saved.energy, 60 + Math.floor(r() * 35)), activity: 'idle', since: 0, waypoint: 0, wanderSeed: Math.floor(r() * 1e9), restSpot: null, last: null, ...(spot && Number.isFinite(spot.x) && Number.isFinite(spot.z) ? {anchor: {x: spot.x, z: spot.z, floor: spot.floor ?? 0}} : {})};
  }
  function decay(memory, minutes, activity) {
    const m = {...memory}, dt = Math.max(0, Math.min(DAY, Number(minutes) || 0));
    if (activity === 'eat') m.hunger = Math.min(100, m.hunger + RATE.eat * dt); else m.hunger = Math.max(0, m.hunger - RATE.hunger * dt);
    if (activity === 'sleep') m.energy = Math.min(100, m.energy + RATE.sleep * dt); else m.energy = Math.max(0, m.energy - RATE.energy * dt * (activity === 'work' || activity === 'patrol' ? 1.25 : 1));
    return m;
  }

  /* ---------- lugares ---------- */
  const dist = (a, b) => a && b ? Math.hypot(a.x - b.x, a.z - b.z) : Infinity;
  function nearest(places, at, filter) {
    let best = null, d = Infinity;
    for (const p of places || []) if (filter(p)) { const k = dist(p, at); if (k < d) { d = k; best = p; } }
    return best;
  }
  const owned = (p, tag) => !p.owner || !tag || p.owner === tag;
  function placeFor(kind, places, at, tag, group) {
    return nearest(places, at, p => p.kind === kind && owned(p, tag) && (!group || !p.group || p.group === group) && (!tag || p.owner === tag)) ||
      nearest(places, at, p => p.kind === kind && owned(p, tag) && (!group || !p.group || p.group === group));
  }

  /* ---------- planificación ---------- */
  function planSteps(state, goal, actions) {
    const P = (typeof globalThis !== 'undefined' && globalThis.FHDndGoap) || (typeof require === 'function' ? require('./fh-dnd-goap.js') : null);
    const found = P?.plan(state, goal, actions);
    return found ? found.steps : null;
  }

  /* Decide la actividad y el destino para este momento.
   * ctx = {actor, memory, minute, at:{x,z,floor}, places, guards:{index,count}, others:[{id,x,z,diet,role,hp}], random} */
  function decide(ctx) {
    const actor = ctx.actor, role = roleFor(actor), mem = ctx.memory || initMemory(actor), minute = minuteOfDay(ctx.minute);
    if (!role) return {role: null, activity: 'idle', target: null, reason: 'Sin rol de vida.'};
    const tag = actor.life?.tag || actor.id, group = actor.life?.group || null, places = (ctx.places || []).filter(p => !ctx.at || p.floor === undefined || p.floor === ctx.at.floor);
    const byId = id => id ? places.find(p => p.id === id) || null : null;
    const home = byId(actor.life?.home) || placeFor('home', places, ctx.at, tag) || placeFor('barracks', places, ctx.at, tag, group);
    const bed = placeFor('bed', places, ctx.at, tag) || home;
    // Lo que se empieza se termina: come hasta quedar satisfecho y duerme hasta descansar, sin ir y venir.
    const eating = mem.activity === 'eat' || mem.last?.goal === 'fed', resting = mem.activity === 'sleep' || mem.last?.goal === 'rested';
    const lunch = role === 'villager' && inWindow(minute, 780, 840) && mem.hunger < 85;
    const hungry = mem.hunger < (eating ? 90 : 35) || lunch, starving = mem.hunger < (eating ? 60 : 15), tired = mem.energy < (resting ? 90 : 20), exhausted = mem.energy < (resting ? 30 : 8);
    const night = inWindow(minute, 1320, 360);

    if (role === 'beast') return beast(ctx, mem, minute, places, hungry, tired, night);

    const duty = role === 'guard' && ctx.guards ? onDuty(ctx.guards.index, ctx.guards.count, minute) : false;
    const workTime = role === 'villager' && inWindow(minute, actor.life?.workFrom ?? 480, actor.life?.workTo ?? 1020);
    const sleepTime = role === 'villager' ? inWindow(minute, 1320, 360) : !duty && (night || tired);
    // Estado del mundo para el planificador.
    const world = {fed: !hungry, rested: !(tired || (sleepTime && !duty)), onShift: !duty, worked: !workTime, atFood: false, atBed: false, atWork: false, atPost: false};
    const food = placeFor('food', places, ctx.at, null) || home;
    const work = byId(actor.life?.work) || placeFor('work', places, ctx.at, tag);
    const actions = [
      {id: 'goFood', pre: {atFood: false}, effects: {atFood: true, atBed: false, atWork: false, atPost: false}, cost: 1 + dist(food, ctx.at) / 30, step: {activity: 'walk', place: food, then: 'eat'}},
      {id: 'eat', pre: {atFood: true, fed: false}, effects: {fed: true}, cost: 1, step: {activity: 'eat', place: food}},
      {id: 'goBed', pre: {atBed: false}, effects: {atBed: true, atFood: false, atWork: false, atPost: false}, cost: 1 + dist(bed, ctx.at) / 30, step: {activity: 'walk', place: bed, then: 'sleep'}},
      {id: 'sleep', pre: {atBed: true, rested: false}, effects: {rested: true}, cost: 1, step: {activity: 'sleep', place: bed}}
    ];
    if (work) actions.push(
      {id: 'goWork', pre: {atWork: false}, effects: {atWork: true, atFood: false, atBed: false, atPost: false}, cost: 1 + dist(work, ctx.at) / 30, step: {activity: 'walk', place: work, then: 'work'}},
      {id: 'work', pre: {atWork: true, worked: false}, effects: {worked: true}, cost: 1, step: {activity: 'work', place: work}});
    if (role === 'guard') {
      const post = patrolTarget(places, group, mem, ctx.at) || byId(actor.life?.post) || placeFor('post', places, ctx.at, tag, group);
      actions.push(
        {id: 'goPost', pre: {atPost: false}, effects: {atPost: true, atFood: false, atBed: false, atWork: false}, cost: 1 + dist(post, ctx.at) / 30, step: {activity: 'walk', place: post, then: 'patrol'}},
        {id: 'patrol', pre: {atPost: true, onShift: false}, effects: {onShift: true}, cost: 1, step: {activity: 'patrol', place: post}});
    }
    // Prioridades: necesidad urgente > deber > necesidad normal > ocio.
    const goals = [];
    if (exhausted) goals.push(['rested', {rested: true}]);
    if (starving) goals.push(['fed', {fed: true}]);
    if (duty) goals.push(['onShift', {onShift: true}]);
    if (workTime && work && !hungry) goals.push(['worked', {worked: true}]);
    if (hungry) goals.push(['fed', {fed: true}]);
    if (sleepTime || tired) goals.push(['rested', {rested: true}]);
    if (workTime && work) goals.push(['worked', {worked: true}]);
    for (const [name, goal] of goals) {
      if (matches(world, goal)) continue;
      const steps = planSteps(world, goal, actions);
      if (steps?.length && steps[0].step.place) return finish(role, steps[0].step, name, ctx, mem);
    }
    return leisure(ctx, mem, minute, places, home, role);
  }

  /* Rato libre: un sitio con sentido según la hora, y ahí se queda hasta el siguiente.
   * ctx.beat cuenta los ratos (unos minutos reales); sin él, cambia cada hora del juego. */
  function leisure(ctx, mem, minute, places, home, role) {
    const at = ctx.at, own = mem.anchor ? {id: 'sitio', kind: 'spot', ...mem.anchor} : null, close = kind => nearest(places, at, p => p.kind === kind && !p.owner && dist(p, own || home || at) <= 45);
    const base = own || home, evening = inWindow(minute, 1020, 1260), indoors = !inWindow(minute, 480, 1260);
    const list = (indoors ? [home || own] : evening ? [close('social'), close('food'), base, close('water')] : [base, close('water'), close('social')]).filter(Boolean);
    if (!list.length) return {role, activity: 'idle', leisure: true, target: null, reason: 'Pasa el rato.'};
    const place = list[(Number.isFinite(ctx.beat) ? ctx.beat : Math.floor(minute / 60) + hash(String(ctx.actor?.id || ''))) % list.length];
    const out = finish(role, {activity: 'walk', place, then: 'idle'}, 'free', ctx, mem); out.leisure = true; return out;
  }
  const matches = (s, g) => Object.entries(g).every(([k, v]) => s[k] === v);

  function patrolTarget(places, group, mem, at) {
    const route = places.filter(p => p.kind === 'patrol' && (!group || !p.group || p.group === group)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.id).localeCompare(String(b.id)));
    if (!route.length) return null;
    return route[(mem.waypoint || 0) % route.length];
  }

  /* En un punto de reunión nadie se para en el centro: cada quien tiene su lugar en el corro (siempre el mismo). */
  function ringSpot(place, ctx) {
    const walk = ctx.walkable, id = String(ctx.actor?.id || ''); if (typeof walk !== 'function' || !id) return null;
    const h = hash(id + '|corro'), radius = 1.7 + (h >>> 8) % 60 / 100;
    for (let k = 0; k < 8; k++) {
      const angle = ((h % 8) + k * 3) % 8 * Math.PI / 4, dx = Math.sin(angle), dz = Math.cos(angle); let clear = true;
      for (let r = 1; clear && r < radius + .29; r += .3) clear = !!walk({x: place.x + dx * Math.min(r, radius), z: place.z + dz * Math.min(r, radius)});
      if (clear) return {x: place.x + dx * radius, z: place.z + dz * radius, floor: place.floor};
    }
    return null;
  }

  function finish(role, step, goal, ctx, mem) {
    const ring = goal === 'free' && (step.place?.kind === 'social' || step.place?.kind === 'water') ? ringSpot(step.place, ctx) : null;
    const place = ring ? {...step.place, ...ring} : step.place, arrived = place && dist(place, ctx.at) <= (ring ? .85 : 2.2);
    const activity = step.activity === 'walk' && arrived ? step.then : step.activity;
    const labels = {walk: 'camina', eat: 'come', sleep: 'duerme', work: 'trabaja', patrol: 'patrulla', idle: 'descansa'};
    const why = {fed: 'tiene hambre', rested: 'está cansado', onShift: 'está de turno', worked: 'es su horario de trabajo', home: 'vuelve a casa', free: 'es su rato libre'}[goal] || goal;
    return {role, activity, goal, target: arrived ? null : place ? {x: place.x, z: place.z, floor: place.floor, placeId: place.id} : null,
      ...(ring && arrived ? {face: {x: step.place.x, z: step.place.z}} : {}), placeId: place?.id || null, reason: (labels[activity] || activity) + (place?.kind ? ' (' + (KIND_ES[place.kind] || place.kind) + ')' : '') + ': ' + why + '.'};
  }

  function beast(ctx, mem, minute, places, hungry, tired, night) {
    const actor = ctx.actor, diet = dietFor(actor), sleepy = nocturnal(actor) ? !night : night;
    if (tired || (sleepy && !hungry)) {
      const den = (actor.life?.home && places.find(p => p.id === actor.life.home)) || placeFor('den', places, ctx.at, actor.life?.tag || null) || quietSpot(ctx, mem);
      if (den && dist(den, ctx.at) > 2.2) return {role: 'beast', activity: 'walk', target: {x: den.x, z: den.z, floor: ctx.at.floor, placeId: den.id || null}, placeId: den.id || null, reason: 'Busca un lugar tranquilo para descansar.'};
      return {role: 'beast', activity: 'sleep', target: null, placeId: den?.id || null, reason: 'Descansa en su guarida.'};
    }
    if (hungry) {
      if (diet === 'carnivore') {
        const prey = (ctx.others || []).filter(o => o.hp > 0 && o.role === 'beast' && o.diet === 'herbivore').sort((a, b) => dist(a, ctx.at) - dist(b, ctx.at))[0];
        if (prey && dist(prey, ctx.at) <= 30) return {role: 'beast', activity: dist(prey, ctx.at) <= 1.6 ? 'eat' : 'hunt', target: dist(prey, ctx.at) <= 1.6 ? null : {x: prey.x, z: prey.z, floor: ctx.at.floor}, preyId: prey.id, reason: 'Caza: tiene hambre.'};
      }
      const food = nearest(places, ctx.at, p => (p.kind === 'food' || p.kind === 'field') && (!p.diet || p.diet === diet) && (diet === 'herbivore' || p.diet === 'carnivore'));
      if (food && dist(food, ctx.at) <= 40) {
        if (dist(food, ctx.at) <= 2.2) return {role: 'beast', activity: 'eat', target: null, placeId: food.id, reason: diet === 'herbivore' ? 'Pasta.' : 'Come.'};
        return {role: 'beast', activity: 'walk', target: {x: food.x, z: food.z, floor: ctx.at.floor, placeId: food.id}, placeId: food.id, reason: 'Va a comer: tiene hambre.'};
      }
      return {role: 'beast', activity: 'forage', target: wanderPoint(ctx.at, ctx.at, 8, mem, ctx.minute), reason: 'Deambula buscando comida.'};
    }
    return {role: 'beast', activity: 'wander', target: wanderPoint(ctx.at, mem.restSpot || ctx.at, 5, mem, ctx.minute), reason: 'Deambula.'};
  }

  /* El sitio más tranquilo: guarida conocida o el punto alejado de otras criaturas. */
  function quietSpot(ctx, mem) {
    if (mem.restSpot) return mem.restSpot;
    const others = ctx.others || [], at = ctx.at;
    const r = mulberry(mem.wanderSeed || 1);
    let best = null, score = -Infinity;
    for (let i = 0; i < 12; i++) {
      const a = r() * Math.PI * 2, d = 3 + r() * 9, p = {x: at.x + Math.cos(a) * d, z: at.z + Math.sin(a) * d, floor: at.floor};
      if (ctx.walkable && !ctx.walkable(p)) continue;
      const near = Math.min(30, ...others.map(o => dist(o, p)));
      if (near > score) { score = near; best = p; }
    }
    return best;
  }

  function wanderPoint(at, center, radius, mem, minute) {
    if (!at) return null;
    const slot = Math.floor((Number(minute) || 0) / 20), r = mulberry((mem.wanderSeed || 1) + slot * 7919);
    const a = r() * Math.PI * 2, d = r() * radius;
    return {x: center.x + Math.cos(a) * d, z: center.z + Math.sin(a) * d, floor: at.floor, wander: true};
  }

  /* ---------- rutas: A* en rejilla sobre una función walkable(x,z) ---------- */
  function path(from, to, walkableRaw, {cell = 1.524, maxNodes = 4000} = {}) {
    if (!from || !to) return null;
    // Cada casilla se consulta al motor una sola vez por búsqueda.
    const memo = new Map();
    const walkable = (x, z) => { const k = x.toFixed(3) + ',' + z.toFixed(3); let v = memo.get(k); if (v === undefined) { v = !!walkableRaw(x, z); memo.set(k, v); } return v; };
    const key = (i, j) => i * 100003 + j, fi = Math.round(from.x / cell), fj = Math.round(from.z / cell);
    let ti = Math.round(to.x / cell), tj = Math.round(to.z / cell);
    // Un lugar suele ser un mueble que ocupa su casilla: se llega a la casilla libre más cercana.
    if (!walkable(to.x, to.z)) {
      let best = null;
      for (let r = 1; r <= 4 && !best; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r || !walkable((ti + di) * cell, (tj + dj) * cell)) continue;
        const d = Math.hypot((ti + di) * cell - from.x, (tj + dj) * cell - from.z);
        if (!best || d < best.d) best = {i: ti + di, j: tj + dj, d};
      }
      if (!best) return null;
      ti = best.i; tj = best.j; to = {x: ti * cell, z: tj * cell};
    }
    const center = (i, j) => ({x: i * cell, z: j * cell});
    const ok = (i, j) => (i === ti && j === tj) || walkable(i * cell, j * cell);
    const h = (i, j) => { const dx = Math.abs(i - ti), dy = Math.abs(j - tj); return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy); };
    // Montículo binario por f: extraer el mejor nodo cuesta O(log n) en lugar de recorrer toda la lista.
    const heap = [];
    const push = n => { heap.push(n); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p].f <= n.f) break; heap[c] = heap[p]; c = p; } heap[c] = n; };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let c = 0; for (;;) { let m = 2 * c + 1; if (m >= heap.length) break; if (m + 1 < heap.length && heap[m + 1].f < heap[m].f) m++; if (heap[m].f >= last.f) break; heap[c] = heap[m]; c = m; } heap[c] = last; } return top; };
    const came = new Map(), gScore = new Map([[key(fi, fj), 0]]), closed = new Set();
    push({i: fi, j: fj, g: 0, f: h(fi, fj)});
    for (let n = 0; heap.length && n < maxNodes;) {
      const cur = pop(), ck = key(cur.i, cur.j);
      if (closed.has(ck)) continue;
      closed.add(ck); n++;
      if (cur.i === ti && cur.j === tj) {
        const out = []; let k = ck, i = cur.i, j = cur.j;
        for (;;) { out.unshift(center(i, j)); const prev = came.get(k); if (!prev) break; [i, j] = prev; k = key(i, j); }
        out[0] = {x: from.x, z: from.z}; out[out.length - 1] = {x: to.x, z: to.z};
        return simplify(out, walkable, cell);
      }
      for (const [di, dj] of NEIGHBOURS) {
        const i = cur.i + di, j = cur.j + dj, k = key(i, j);
        if (closed.has(k) || !ok(i, j)) continue;
        if (di && dj && (!ok(cur.i + di, cur.j) || !ok(cur.i, cur.j + dj))) continue; // sin cortar esquinas
        const g = cur.g + (di && dj ? Math.SQRT2 : 1);
        if (g >= (gScore.get(k) ?? Infinity)) continue;
        gScore.set(k, g); came.set(k, [cur.i, cur.j]);
        push({i, j, g, f: g + h(i, j)});
      }
    }
    return null;
  }
  const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  /* Quita puntos intermedios en línea recta transitable. */
  function simplify(points, walkable, cell) {
    if (points.length <= 2) return points;
    const clear = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (cell / 3)); for (let k = 1; k < n; k++) { const t = k / n; if (!walkable(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false; } return true; };
    const out = [points[0]]; let anchor = 0;
    for (let k = 2; k < points.length; k++) if (!clear(points[anchor], points[k])) { out.push(points[k - 1]); anchor = k - 1; }
    out.push(points[points.length - 1]);
    return out;
  }

  /* Avanza por la ruta `budget` metros. Devuelve {at, route} con lo que queda. */
  function advance(at, route, budget) {
    let pos = {...at}, left = Math.max(0, budget), rest = (route || []).slice();
    while (rest.length && left > 1e-9) {
      const next = rest[0], d = Math.hypot(next.x - pos.x, next.z - pos.z);
      if (d <= left) { pos = {...pos, x: next.x, z: next.z}; left -= d; rest.shift(); }
      else { pos = {...pos, x: pos.x + (next.x - pos.x) * left / d, z: pos.z + (next.z - pos.z) * left / d}; left = 0; }
    }
    return {at: pos, route: rest};
  }

  /* ---------- utilidades deterministas ---------- */
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* Lugares que una criatura reconoce como suyos (para el panel del DM). */
  function belongings(actor, places) {
    const tag = actor?.life?.tag || actor?.id, life = actor?.life || {}, out = [];
    for (const p of places || []) {
      const why = p.id === life.home ? 'home' : p.id === life.work ? 'work' : p.id === life.post ? 'post' : p.owner && p.owner === tag ? 'owner' : life.group && p.group === life.group ? 'group' : null;
      if (why) out.push({id: p.id, kind: p.kind, why});
    }
    return out;
  }
  return Object.freeze({belongings, KINDS, ROLES, RATE, roleFor, dietFor, nocturnal, minuteOfDay, inWindow, shifts, guardShift, onDuty, initMemory, decay, placeFor, decide, path, advance, wanderPoint});
});
