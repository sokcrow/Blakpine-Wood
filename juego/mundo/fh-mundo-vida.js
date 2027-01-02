/* Lumen · mundo sin cuadrícula — qué quiere cada quien y con cuánta urgencia.
 * La rutina, volver a casa de noche o con lluvia, ir a ver un ruido, perseguir a quien se esconde. Decide a dónde; el cómo lo resuelve fh-mundo-ruta con su hoja:
 * con calma se camina y se abren puertas; con necesidad (perseguir, huir) también se saltan bardas, se entra por la ventana y se escala, si se puede. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(...(typeof module === 'object' && module.exports ? [require('./fh-mundo-ruta.js'), require('./fh-mundo-rutina.js'), require('./fh-mundo-mente.js'), require('./fh-mundo-ojos.js'), require('./fh-mundo-oficios.js')] : [root.FHMundoRuta, root.FHMundoRutina, root.FHMundoMente, root.FHMundoOjos, root.FHMundoOficios])));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoVida = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Ruta, Rutina, Mente, Ojos, O) {
  'use strict';
  const {hypot, abs, atan2, PI} = Math;
  // Las hojas del SRD 5.1 (CC-BY-4.0), solo lo que toca al movimiento. Las de una prueba se comparan con el bestiario completo.
  const SHEETS = Object.freeze({
    commoner: {str: 10, dex: 10}, guard: {str: 13, dex: 12}, skeleton: {str: 10, dex: 14}, bandit: {str: 11, dex: 12}, thug: {str: 15, dex: 11}, scout: {str: 11, dex: 14, stealth: 2}, spy: {str: 10, dex: 15, stealth: 1, tools: 1}, noble: {str: 11, dex: 12}, veteran: {str: 16, dex: 13, athletics: 1}, 'bandit-captain': {str: 15, dex: 16, athletics: 1}, zombie: {str: 13, dex: 6, speed: 20}, ghoul: {str: 13, dex: 15}
  });
  const sheet = p => ({...(SHEETS[p.beingId] || {}), ...(p.sheet || {})}), NOTICE = 9, NIGHT = 1152 + 25, DAWN = 342 + 15;
  const turn = (a, b) => (((b - a) % (2 * PI)) + 3 * PI) % (2 * PI) - PI;

  // Quienes tienen el mismo cuerpo y las mismas habilidades comparten el mapa: lo que uno descubre les sirve a todos.
  function shared(place, who) { const all = place.maps ||= new Map(), h = Math.ceil(who.height * 10) / 10, k = [h, who.high, who.athletics, who.acrobatics, who.walk, who.tools].join('|'); if (!all.has(k)) all.set(k, Ruta.map(place.space, {...who, height: h})); return all.get(k); }

  /* El día de alguien: lleva a su cuerpo a donde le toca y hace lo que toca. crew: toda la gente (para relevarse y no quitarse el lugar). */
  function worker(p, place, m, pilot, {crew, market, streets, say, hogar = null, bienes = null, rnd = Math.random}) {
    // Lo que carga: comida para su casa (morral) y la cubeta, que sale de una casa y tiene que volver a ella.
    const hogar_ = hogar; let spent = null, rest_ = null, bucket = null; const pack = p.pack ||= [], mine = p.home, drop = () => { if (bucket) { if (!job?.care) hogar?.leave(bucket); bucket = null; } w.hollow = false; };
    const now_ = () => p.minute || 0;
    const w = p.w, late = Math.round(Rutina.slack(p.id) * (p.watch ? 1 : Math.min(1.5, p.nature?.late ?? 1))), flat = (a, b) => hypot(a[0] - b[0], a[2] - b[2]), floorY = (x, z, from) => place.space.floorAt(x, z, from ?? 1e9).y, rot = (Rutina.slack(p.id + '·') + 12) / 24; let job = null, override = null, own = null, asked = null, clock = p.routineClock ?? null; const need = p.needs ||= Mente.needs(p);
    const houseOf = id => place.houses.find(h => h.id === (id === 'casa' ? p.home : id)) || null, other = f => (crew || []).some(q => q !== p && f(q));
    // Desde dónde se sienta uno: el sitio libre más cómodo junto al asiento.
    function beside(seat) {
      if (seat.near) return seat.near; const list = []; for (let i = 0; i < 16; i++) for (const r of seat.kind === 'acuesta' ? [.82, 1.02] : [.5, .66, .85]) { const a = i / 16 * 2 * PI, x = seat.at[0] + Math.sin(a) * r, z = seat.at[1] + Math.cos(a) * r, y = floorY(x, z, seat.y + .6); if (abs(y - seat.y) > .2 || m.stand(x, y, z) !== 1) continue; const wall = place.space.ray([seat.at[0], seat.y + 1.1, seat.at[1]], [Math.sin(a), 0, Math.cos(a)], r, {want: q => !q.ghost}); if (wall) continue; list.push({p: [x, y, z], k: r + (seat.kind === 'sienta' ? .25 * Math.cos(a - seat.yaw) : 0)}); } return seat.near = list.sort((a, b) => a.k - b.k).filter((v, i, l) => !l.slice(0, i).some(u => flat(u.p, v.p) < .35)).map(v => v.p).filter((v, i, l) => l.length < 2 || roomy(v)).slice(0, 4);
    }
    // Un hueco entre la cama y la pared no sirve: tiene que poderse salir de ahí andando.
    function roomy(p0) { const seen = new Set([m.key(...p0)]), open = [p0]; while (open.length && seen.size < 40) for (const e of m.near(open.shift())) { if (!['anda', 'escalera', 'puerta'].includes(e.kind)) continue; const k = m.key(...e.to); if (!seen.has(k)) { seen.add(k); open.push(e.to); } } return seen.size >= 40; }
    const isFree = s => (!s.by || s.by === w) && (!s.hold || s.hold === p);
    // Su cuarto, si duerme en uno: a los de los demás no entra ni se sienta ahí.
    const propio = () => { const h = houseOf(p.home); return h?.rooms?.length ? place.seats.filter(s => s.kind === 'acuesta' && s.house === h)[p.bed || 0]?.room || null : null; }, ajeno = r => !!r && r !== propio();
    function seatIn(where, kind) { const h = houseOf(where), l = place.seats.filter(s => s.kind === kind && (h ? s.house === h : s.group === where) && (kind === 'acuesta' || !ajeno(s.room))); if (kind === 'acuesta') { const b = l[p.bed || 0]; return b && isFree(b) ? b : l.find(s => isFree(s) && !ajeno(s.room)) || null; } const ok = l.filter(s => isFree(s) && beside(s).length); if (!ok.length) return null; // con otros cerca, pero no encima
      const busy = s => l.filter(q => q !== s && (q.by || q.hold) && hypot(q.at[0] - s.at[0], q.at[1] - s.at[1]) < 1.7).length; return ok.map((s, i) => ({s, k: (kind === 'sienta' && where !== 'casa' ? busy(s) * .6 : 0) + ((i * 7 + rot * 24) % 11) / 11})).sort((a, b) => b.k - a.k)[0].s; }
    function spotOf(name) { const S = place.spots, list = [name, name + '.2', name + '.3'].map(k => S[k] && {...S[k], name: k}).filter(Boolean); return list.find(s => !other(q => q.mind?.duty?.spot === s.name && !(q.mind.duty.leaving))) || list[0] || null; }
    const selling = q => q.mind ? q.mind.selling : q.day?.length && Rutina.at(q.day, (clock ?? 0) + Rutina.slack(q.id)).sells;
    const shopsOpen = () => Object.values(market?.shops || {}).filter(s => s.id !== p.shop && s.id !== 'posada' && (crew || []).some(q => q.shop === s.id && selling(q)));
    function clear() { O.release(w); drop(); if (job?.seat && job.seat.hold === p) job.seat.hold = null; if (w.mode === 'rest') w.rise(); w.work = w.tool = null; job = null; pilot.stop(); }
    const safeBuy = place.spec?.fogNpcSafe === true;
    function freeFront(at) {
      return !other(q => {
        const reserved = q.mind?.day?.job?.at;
        return (q.w?.pos && flat(q.w.pos, at) < 1) || (reserved && flat(reserved, at) < 1);
      });
    }
    const shopGap = .035;
    function canBuyHere(f, at, radius) {
      if (!f) return false;
      const [x, y, z] = at, dx = f.at[0] - x, dz = f.at[1] - z, d = hypot(dx, dz);
      if (d > radius || abs(y - f.y) > .32 || m.stand(x, y, z) !== 1) return false;
      if (abs(floorY(x, z, f.y + .32) - y) > .09) return false;
      return !d || !place.space.ray?.([x, y + 1.1, z], [dx / d, 0, dz / d], d, {want: q => !q.ghost});
    }
    function atCounter(gap) {
      return w.mode === 'ground' && gap <= shopGap && abs(w.pos[1] - job.at[1]) < .32 &&
        canBuyHere(place.spots[job.shop.front], w.pos, 1.15) && freeFront(w.pos);
    }
    function shopTarget(shop) {
      const f = place.spots[shop.front];
      if (!safeBuy) {
        const side = (rot - .5) * 1.1;
        return {shop, at: [f.at[0] + Math.cos(f.yaw) * side, f.y, f.at[1] - Math.sin(f.yaw) * side], yaw: f.yaw};
      }
      if (!f) return null;
      // El propio destino reserva el turno hasta que clear() suelte el trabajo.
      for (const side of [0, -1.05, 1.05, -.525, .525]) {
        const x = f.at[0] + Math.cos(f.yaw) * side, z = f.at[1] - Math.sin(f.yaw) * side;
        const at = [x, floorY(x, z, f.y + .32), z];
        if (freeFront(at) && canBuyHere(f, at, 1.05 + 1e-9)) return {shop, at, yaw: f.yaw};
      }
      return null;
    }
    function target(e) {
      const def = Rutina.ACTS[e.act]; if (def.rest) { const seat = seatIn(e.where, def.rest) || (def.rest === 'sienta' ? seatIn('casa', 'sienta') || seatIn('posada', 'sienta') : null); if (seat) { seat.hold = p; const n = beside(seat), at = n[0] || [seat.at[0], seat.y, seat.at[1]]; return {seat, at, yaw: seat.yaw, tries: n}; } }
      if (def.away) { const q = Rutina.promenade(place.spec).exits.slice().sort((a, b) => hypot(a[0] - w.pos[0], a[1] - w.pos[2]) - hypot(b[0] - w.pos[0], b[1] - w.pos[2]))[0]; return q ? {at: [q[0], floorY(q[0], q[1], 2.2), q[1]], yaw: w.yaw} : {at: [...w.pos], yaw: w.yaw}; }
      if (def.stroll) return amble();
      if (e.act === 'ronda' || e.act === 'corre') {
        const path = (place.spec.rounds || {})[e.where];
        if (!Array.isArray(path) || !path.length || !Array.from(path).every(q=>Array.isArray(q)&&Number.isFinite(q[0])&&Number.isFinite(q[1])&&(q[2]==null||Number.isFinite(q[2])))) return {at:[...w.pos],yaw:w.yaw,waiting:true};
        let k = 0;
        path.forEach((q, i) => { if (hypot(q[0] - w.pos[0], q[1] - w.pos[2]) < hypot(path[k][0] - w.pos[0], path[k][1] - w.pos[2])) k = i; });
        return {path, leg: k};
      }
      if (e.act === 'compra') {
        const all = shopsOpen().filter(s => Object.keys(s.stock).some(g => s.stock[g] > 0 && Rutina.GOODS[g].cost <= 30)), s = all[floor_(rnd() * all.length)];
        const counter = s && shopTarget(s);
        if (counter) return counter;
        const seat = seatIn('plaza', 'sienta');
        if (seat) { seat.hold = p; const n = beside(seat); return {seat, at: n[0] || [seat.at[0], seat.y, seat.at[1]], yaw: seat.yaw, tries: n}; }
        if (safeBuy) return {at: [...w.pos], yaw: w.yaw, waiting: true};
      }
      if (def.care) { const g = place.granja, s = g && place.spots[g.watch(p.id)] || spotOf(e.where); return {care: {}, at: s ? [s.at[0], s.y, s.at[1]] : [...w.pos], yaw: s ? s.yaw : w.yaw}; }
      if (e.act === 'acarrea') { const id = e.where === 'casa' ? mine : e.where, s = place.spots[id + '.agua']; if (s) return {haul: {id, stage: 'toma', trips: 0}, at: [s.at[0], s.y, s.at[1]], yaw: s.yaw}; }
      if (e.act === 'toma') { const s = place.spots[mine + '.agua']; if (s) return {spot: mine + '.agua', at: [s.at[0], s.y, s.at[1]], yaw: s.yaw}; }
      const s = spotOf(e.where); if (s) return {spot: s.name, at: [s.at[0], s.y, s.at[1]], yaw: s.yaw + (e.act === 'misa' ? Math.PI : 0)}; const h = houseOf(e.where) || houseOf('casa'), n = h && nestOf(h, place, m); return n ? {at: n, yaw: w.yaw} : {at: [...w.pos], yaw: w.yaw};
    }
    /* Andar por la calle: de esquina en esquina, sin repetir la última, con un rato de pausa en cada una. La primera es donde ya se le contaba sin cuerpo. */
    let corner = null; function amble() {
      const all = Rutina.promenade(place.spec).busy, first = !corner && Rutina.wander(place.spec, p.id, now_() || clock || 0), near = all.filter(q => q !== corner && hypot(q[0] - w.pos[0], q[1] - w.pos[2]) > 8 && hypot(q[0] - w.pos[0], q[1] - w.pos[2]) < 48), l = near.length ? near : all, q = first || l[Math.floor(rnd() * l.length)]; if (!q) return {at: [...w.pos], yaw: w.yaw}; corner = q;
      for (let i = 0; i < 8; i++) { const a = rnd() * 2 * PI, r = 2.6 * Math.sqrt(rnd()), x = q[0] + Math.sin(a) * r, z = q[1] + Math.cos(a) * r, y = floorY(x, z, 2.2); if (m.stand(x, y, z) === 1 && abs(y - floorY(q[0], q[1], 2.2)) < .5) return {at: [x, y, z], yaw: a, stay: p.chore ? 14 + rnd() * 16 : 2 + rnd() * 7}; }
      return {at: [q[0], floorY(q[0], q[1], 2.2), q[1]], yaw: w.yaw, stay: 1};
    }
    const floor_ = v => Math.floor(v), brisk = e => e.act === 'corre';
    function begin(e) { clear(); job = {e, def: Rutina.ACTS[e.act], t: 0, state: 'va', tries: 0, wait: 0, there: false, ...target(e)}; if (!job.path) route(); }
    function route() { job.legs = p.hands === false ? [] : streets ? streets.way([w.pos[0], w.pos[2]], [job.at[0], job.at[2]]).map(q => { const s = (rot - .5) * 1.8, x = q[0] + s, z = q[1] + s * .7, y = floorY(x, z, 2.2); return m.stand(x, y, z) === 1 ? [x, y, z] : [q[0], floorY(q[0], q[1], 2.2), q[1]]; }) : []; job.leg = 0; job.sent = false; }
    /* Acarrear agua: toma la cubeta vacía junto a la tinaja, va al pozo o a la fuente que le quede más cerca, la llena, vuelve cargado y la vacía. Repite mientras haga falta. */
    function move(name, stage) { const s = place.spots[name], H = job.haul; H.stage = stage; H.t = 0; job.at = [s.at[0], s.y, s.at[1]]; job.yaw = s.yaw; job.state = 'va'; job.there = false; job.tries = 0; w.work = null; route(); }
    function well(id) { const s = place.spots[id + '.agua'], far = k => hypot(place.spots[k].at[0] - s.at[0], place.spots[k].at[1] - s.at[1]) + (other(q => q.mind?.day?.job?.haul?.well === k) ? 14 : 0); return (place.spec.wells || []).filter(k => place.spots[k]).sort((a, b) => far(a) - far(b))[0]; }
    /* Cuidar animales: pregunta a la granja qué hace más falta y lo hace paso por paso. Cuando todo está en orden, los mira desde la cerca. */
    function caring(dt) {
      const K = job.care, G = place.granja, to = name => { const s = place.spots[name]; job.at = [s.at[0], s.y, s.at[1]]; job.yaw = s.yaw; job.state = 'va'; job.there = false; job.tries = 0; w.work = null; route(); }; if (!G) { w.work = null; return; }
      const step = () => { const s = K.task.steps[K.i]; K.t = 0; K.hit = false; K.tool = s.tool || null; if (flat(w.pos, [place.spots[s.at].at[0], 0, place.spots[s.at].at[1]]) > .5) { w.tool = K.tool; to(s.at); } else job.yaw = place.spots[s.at].yaw; };
      if (!K.task) { w.work = null; w.tool = K.tool = null; if ((K.rest = (K.rest ?? .5) - dt) > 0) return; K.rest = 2 + rot * 3; const t = G.next(p.id, w.pos); if (!t) { const s = place.spots[G.watch(p.id)]; if (s && flat(w.pos, [s.at[0], 0, s.at[1]]) > 1.2) to(G.watch(p.id)); return; } K.task = t; K.i = 0; if (t.haul) { job.haul = {id: t.haul.id, stage: 'toma', trips: 0, store: t.haul.store}; move(t.haul.id + '.agua', 'toma'); } else step(); return; }
      const s = K.task.steps[K.i]; K.t += dt; w.tool = s.tool || null; w.work = s.work || null; if (!K.hit && K.t > s.T * .6) { K.hit = true; if (s.call) say(['¡Vamos, a casa!', '¡Ea, ea, adentro!', '¡Arriba, que ya oscurece!'][floor_(rnd() * 3)], 'voz'); s.do?.(); } if (K.t < s.T) return; w.work = null; if (++K.i < K.task.steps.length) return step(); G.free(p.id); K.task = null; K.rest = .4; w.tool = K.tool = null;
    }
    function hauling(dt) {
      const H = job.haul, hogar = H.store || hogar_; H.t = (H.t || 0) + dt; w.tool = bucket && H.stage !== 'llena' ? 'cubeta' : null;
      if (H.stage === 'toma') { w.work = null; if (H.t < .7) return; if (hogar && hogar.enough(H.id)) return done(); H.well = well(H.id); if (!H.well) return done(); if (!bucket) { bucket = H.id; hogar?.take(H.id); } w.hollow = true; w.tool = 'cubeta'; return move(H.well, 'llena'); }
      if (H.stage === 'llena') { const dip = /^fuente/.test(H.well); w.work = dip ? 'hunde' : 'saca'; w.tool = dip ? 'cubeta' : null; const Z = place.pozos, s = place.spots[H.well], hole = !dip && Z?.near(s.at[0], s.at[1]);
        // En el pozo se espera turno; luego baja la cubeta con la soga, la sube llena y la vacía en la suya.
        if (hole) { if (H.asked && !H.asked.busy && !H.asked.done) H.asked = null; if (!H.asked && !(H.asked = Z.begin(hole, w, {own: true}))) { w.work = null; return H.t > 45 ? done() : undefined; } if (!H.asked.done) return; w.work = null; H.asked = null; }
        else if (H.t < (dip ? O.MOVES.hunde.T : 7.5)) return; w.hollow = false; w.tool = 'cubeta'; return move(H.id + '.agua', 'vacia'); }
      w.work = 'vacia'; w.tool = 'cubeta'; const T = O.MOVES.vacia.T; if (!H.fed && H.t > T * .55) { H.fed = true; hogar?.pour(H.id); need.sed = Math.max(0, need.sed - .4); } if (H.t < T) return; w.work = null; w.hollow = true; H.fed = false; H.trips++; if (H.last) return done(); if (H.trips < 4 && !(hogar && hogar.enough(H.id)) && (hogar || H.trips < 1)) { H.stage = 'toma'; H.t = 0; return; } done();
    }
    // Terminó antes de la hora: deja la cubeta y descansa en su casa hasta lo que sigue.
    function done() { if (job.care) { place.granja?.free(p.id); job.haul = null; job.care.task = null; job.care.rest = .5; bucket = null; w.work = w.tool = null; return; } if (own && job.e === own) own = null; else spent = job.e; drop(); w.work = w.tool = null; }
    // Llegó a su casa con las compras: las guarda en la despensa.
    // Cada rato que pasa en su casa mira lo que tiene; de eso se acuerda cuando sale a comprar.
    let glance = 0; function checkHome(dt) { if (!bienes || !mine || (glance -= dt) > 0) return; glance = 6; if (w.mode === 'rest' && job?.e.act === 'duerme' && w.rest.k >= 1 || place.within(w.pos[0], w.pos[2], w.pos[1] + .5)?.id !== mine) return; const list = bienes.look(p, now_()); if (list.length) bienes.noticed?.(p, list); }
    function unpack() { if (!hogar || !pack.length || !mine || place.within(w.pos[0], w.pos[2], w.pos[1] + .5)?.id !== mine) return; p.reach = {good: pack[0], h: .54, put: true}; for (const g of pack.splice(0)) hogar.store(mine, g, now_()); p.bag = 0; }
    const go = (q, o = {}) => pilot.go([q[0], q[2], q[1]], {pace: p.stride || .78 + rot * .12, most: 24000, ...o});
    // De camino: por las calles, sin detenerse en cada esquina, y al final hasta el sitio exacto.
      // .45: la cuadrícula va cada medio metro y junto a una mesa el punto más cercano puede quedar a .36. Con menos, buscaba por todo el pueblo sin llegar.
    function travel(dt, now) {
      const last = job.leg >= job.legs.length, q = last ? job.at : job.legs[job.leg], hurry = !!job.hurry; if (!job.sent) { job.sent = true; go(q, {near: last ? .45 : 1, run: hurry}); }
      if (!last && flat(w.pos, q) < 2.6 && abs(w.pos[1] - q[1]) < 1.2) { job.leg++; job.sent = false; return pilot.drive(dt, now.think); }
      const buying = last && safeBuy && job.shop;
      const precise = last && (job.haul || job.care || buying || place.spec.tasks?.[job.spot]?.length || job.spot && job.def.work);
      const gap = flat(w.pos, q);
      const smith = last && place.spec.tasks?.[job.spot]?.[job.chore?.i]?.[1] === 'forja';
      // El margen de la cuadrícula rodea el tocón. El último tramo usa las colisiones del cuerpo.
      const closeSmith = smith && gap < .57 && abs(w.pos[1] - q[1]) < .15;
      const aligned = gap <= (buying ? shopGap : .09);
      // Completar el último paso con el caminante y sus colisiones, sin saltar al destino.
      if (precise && w.mode === 'ground' && gap < .78 && (smith ? gap > .03 : !aligned) &&
          (job.align || 0) < 1.4 && (closeSmith || m.straight(w.pos, q))) {
        job.align = (job.align || 0) + dt;
        const pace = Math.min(.5, gap * 1.6) / gap;
        return {x: (q[0] - w.pos[0]) * pace, z: (q[2] - w.pos[2]) * pace};
      }
      if ((precise && aligned && abs(w.pos[1] - q[1]) < .32 && w.mode === 'ground') || ['llego', 'cerca', 'fallo'].includes(pilot.state)) { if (!last) { job.leg++; job.sent = false; return {}; } job.align = 0;
        const chore = place.spec.tasks?.[job.spot]?.[job.chore?.i]?.[1];
        const tolerance = chore === 'forja' ? .10 : job.errand || chore === 'limpia' || chore === 'amasa' ? .12 : precise ? .25 : .75;
        if (buying ? atCounter(gap) : gap < tolerance && abs(w.pos[1] - q[1]) < (precise ? .32 : .6)) { pilot.stop(); job.state = 'hace'; job.there = true; job.t = 0; return {}; } job.tries++; pilot.stop();
        if (job.tries >= 2 && job.chore && place.spec.tasks?.[job.spot]?.length > 1) {
          // Si el paso está ocupado, probar la siguiente tarea en vez de repetir la misma ruta.
          const list = place.spec.tasks[job.spot];
          job.chore.i = (job.chore.i + 1) % list.length; job.chore.t = 0;
          const next = place.spots[list[job.chore.i][0]];
          if (next) { job.at = station(next, list[job.chore.i][1]); job.yaw = next.yaw; job.tries = 0; w.work = w.tool = null; }
        }
        job.wait = job.tries > 3 ? 6 : 1; if (job.tries_ = job.tries, job.seat && job.tries < 4 && beside(job.seat)[job.tries]) job.at = beside(job.seat)[job.tries]; route(); if (job.tries > 8) { job.tries = 0; job.lost = true; } return {}; }
      return pilot.drive(dt, now.think);
    }
    /* Un oficio son varias cosas seguidas, no una sola pose: la panadera acomoda el estante, la monja enciende velas. place.spec.tasks[sitio] = [[sitio, trabajo, segundos], …] */
    const tables = new WeakMap();
    function station(s, work) {
      const at = [s.at[0], s.y, s.at[1]];
      if (work === 'forja') {
        const target = O.site(place, at, s.yaw, 'yunque', w.height)?.at;
        if (target) {
          const gap = O.anvilGap(w.height);
          return [target[0] - Math.sin(s.yaw)*gap, s.y, target[2] - Math.cos(s.yaw)*gap];
        }
      }
      if (work !== 'limpia' && work !== 'amasa') return at;
      if (tables.has(s)) return tables.get(s);
      const dx = Math.sin(s.yaw), dz = Math.cos(s.yaw);
      // Buscar el borde real, sin tomar los productos de encima como parte de la mesa.
      for (let d = .24; d <= .80; d += .025) {
        const top = place.space.floorAt(at[0] + dx*d, at[2] + dz*d, s.y + 1.12);
        if (top.y < s.y + .66 || top.n[1] < .95) continue;
        const step = Math.max(0, d - Math.min(.32, .25 * w.height));
        const q = [at[0] + dx*step, s.y, at[2] + dz*step];
        if (m.straight(at, q)) { at[0] = q[0]; at[2] = q[2]; }
        break;
      }
      tables.set(s, at); return at;
    }
    // Quien atiende la posada sale de la barra a servir, rellenar y recoger (fh-mundo-vajilla). false: que siga con lo suyo.
    function serving(dt) {
      const E = place.service?.errand(p, (x, y, z) => m.stand(x, y, z) === 1) || null; if (!E) { job.errand = null; return false; } const fresh = job.errand !== E.stage; job.errand = E.stage; job.tray = E.tool; job.at = E.at; job.yaw = E.yaw;
      if (flat(w.pos, E.at) > .16) { if (w.take) return true; pilot.stop(); job.state = 'va'; job.there = false; job.sent = false; job.legs = []; job.leg = job.tries = 0; job.align = 0; w.work = null; w.tool = E.tool; return true; }
      w.tool = E.tool; if (abs(turn(w.yaw, E.yaw)) > .25 || w.speed > .3) { w.work = null; return true; } place.service.work(p, dt); w.work = E.work_ || null; return true;
    }
    function chores(dt) {
      if (job.e.act === 'misa' || job.e.act === 'reza') {
        w.tool = null;
        w.work = 'reza';
        if (job.e.act === 'misa') {
          const elapsed = clock - Rutina.MISA.inicio;
          const parte = Rutina.MISA.partes.filter(([min]) => min <= elapsed).at(-1);
          if (parte && job.parte !== parte[0]) {
            job.parte = parte[0];
            say(parte[1], 'voz');
          }
          if (parte && parte[0] !== 18) w.work = 'bendice';
        }
        return;
      }
      if (serving(dt)) return;
      const list = place.spec.tasks?.[job.spot];
      if (!list?.length) { w.work = job.def.work || null; w.tool = O.toolOf(w.work); return; }
      const c = job.chore ||= {i: floor_(rot * list.length), t: 0};
      let [name, work, secs] = list[c.i % list.length];
      // El arado camina: quien lo guía va con él hasta que se cansa o se acaba el campo.
      const plow = work === 'ara' ? place.arado : null; job.push = null;
      if (plow) { if (plow.who === w) { c.t += dt; if (plow.field.done || c.t > secs * (.8 + rot * .5) && !plow.turning) { plow.quit(w); w.work = null; c.i = (c.i + 1) % list.length; c.t = 0; } else { w.work = 'ara'; job.at = [...w.pos]; job.yaw = null; job.push = plow; } return; } if (plow.field.done || plow.who) { c.i = (c.i + 1) % list.length; c.t = 0; [name, work, secs] = list[c.i]; } }
      if (w.bench?.stand && c.t >= (O.MOVES[work]?.once ? O.MOVES[work].T : secs * (.8 + rot * .5))) {
        w.work = w.tool = null; w.bench.down = true; return;
      }
      if (c.t >= (O.MOVES[work]?.once ? O.MOVES[work].T : secs * (.8 + rot * .5))) {
        c.i = (c.i + 1) % list.length; c.t = 0; [name, work] = list[c.i];
      }
      // También la primera tarea aleatoria necesita su propio sitio y orientación.
      const s = place.spots[name];
      if (s) {
        job.at = station(s, work); job.yaw = s.yaw;
        const tolerance = work === 'forja' ? .10 : work === 'limpia' || work === 'amasa' ? .12 : .26;
        if (flat(w.pos, job.at) > tolerance || abs(w.pos[1] - s.y) > .32) {
          pilot.stop(); job.state = 'va'; job.there = false; job.sent = false;
          job.legs = []; job.leg = job.tries = 0; w.work = null; w.tool = haul(); return;
        }
        if (abs(turn(w.yaw, s.yaw)) > .25 || w.speed > .3) { w.work = null; return; }
      }
      if (w.bench && (w.bench.work !== work || w.bench.down)) { w.work = null; return; }
      w.work = work; w.tool = O.toolOf(work); if (work === 'ara' && place.arado) { c.t = 0; place.arado.begin(w); return; }
      if (O.fit(w, place, work) === false) {
        w.work = w.tool = null; job.wait = 1;
        c.i = (c.i + 1) % list.length; c.t = 0; return;
      }
      if (!w.bench || w.bench.k >= 1) c.t += dt;
    }
    // Lo que lleva encima de camino: solo lo que se usa afuera, y adentro de una casa no estorba con el mango.
    function haul() { if (job?.care && !job.haul) return job.care.tool || null; if (job?.e.act === 'misa' || job?.e.act === 'reza') return null; if (job?.errand) return job.tray; if (job?.def.stroll || job?.def.away) return p.carry && !indoors() ? p.carry : null; if (job?.haul) return bucket && job.haul.stage !== 'toma' ? 'cubeta' : null; const list = place.spec.tasks?.[job?.spot]; if (!list) return O.MOVES[job?.def?.work]?.bring && job.spot && !indoors() ? O.toolOf(job.def.work) : null; job.chore ||= {i: floor_(rot * list.length), t: 0}; const work = list[job.chore.i % list.length][1]; return O.MOVES[work]?.bring && !indoors() ? O.toolOf(work) : null; }
    const indoors = () => !!place.within(w.pos[0], w.pos[2], w.pos[1] + .5);
    // Un rato suyo: si algo le aprieta (hambre, sueño, ganas de platicar), cambia de plan. Lo decide su cabeza con lo que el Director le sopla.
    const scene = now => ({storm: !!now.storm, inn: (crew || []).some(q => q.shop === 'posada' && selling(q)), market: shopsOpen().length > 0, danger: !!now.danger, night: now.minutes > 1290 || now.minutes < 300, food: hogar ? hogar.food(mine) > 0 : undefined, water: !!hogar && hogar.level(mine) > .03, crowd: place.seats.filter(s => s.house?.id === 'posada' && s.kind === 'sienta' && (s.by || s.hold)).length > 7});
    function wish(e, now) {
      if (own && (own.base !== e || own.need && need[own.need] < .2)) own = null; if (!Rutina.ACTS[e.act].free || p.watch && !p.day) { own = null; return e; }
      // La tinaja está por acabarse y tiene un rato: va por agua.
      if (!own && hogar?.dry(mine) && !now.storm && !now.danger && now.minutes > 330 && now.minutes < 1260 && place.spots[mine + '.agua']) own = {at: e.at, act: 'acarrea', where: 'casa', base: e, need: null, hints: ['En casa ya casi no hay agua.'], ...Rutina.ACTS.acarrea};
      if (own?.haul) return own; if (asked === null || ((now.minutes - asked) % 1440 + 1440) % 1440 >= 8) { asked = now.minutes; const v = Mente.choose(p, need, scene(now)); if (v && (v.act !== e.act || v.where !== e.where) && (!own || own.act !== v.act)) own = {at: e.at, act: v.act, where: v.where, base: e, need: v.need, hints: v.hints, ...Rutina.ACTS[v.act]}; else if (!v && own) own = null; }
      return own || e;
    }
    // La ronda pasa por los fuegos: con frío, el guardia se arrima a cada uno un momento antes de seguir.
    const stops = new Map(), hearthBy = q => (place.hearths || []).filter(h => h.hands && !h.house && hypot(h.p[0] - q[0], h.p[2] - q[1]) < 4).sort((a, b) => hypot(a.p[0] - q[0], a.p[2] - q[1]) - hypot(b.p[0] - q[0], b.p[2] - q[1]))[0];
    function detour(now, q) {
      if (!now.cold || now.danger || now.scared || stops.get(q) > now.minutes) return false; const f = hearthBy(q); if (!f) return false; stops.set(q, now.minutes + 20);
      const dx = w.pos[0] - f.p[0], dz = w.pos[2] - f.p[2], k = (f.hands - .6) / (hypot(dx, dz) || 1), x = f.p[0] + dx * k, z = f.p[2] + dz * k; job.near = f; go([x, floorY(x, z, 2.2), z], {need: false, pace: .66, near: .3}); return true;
    }
    const me = {
      needs: need, get own() { return own; }, get away() { return !!job?.def.away && job.there; }, // ya llegó a la orilla: se puede ir en cuanto nadie lo vea
      get does2() { return job?.e.act; },
      get job() { return job; }, get selling() { return (!!job?.there || !!job?.errand) && !!job.def.sells; }, get asleep() { return !!job && job.e.act === 'duerme' && w.mode === 'rest' && w.rest.k >= 1; }, get does() { return !job ? 'espera' : job.state === 'va' && !job.path ? 'va de camino' : job.def.name; }, clear,
      // Lo interrumpieron (persiguió, huyó, fue a ver un ruido): retoma desde donde haya quedado.
      resume() { if (job) { job.state = 'va'; job.there = false; job.wait = 0; w.work = null; if (!job.path) route(); else job.sent = false; } },
      // Actualiza la rutina y las necesidades. Con relocate en false, camina desde donde está.
      settle(minutes, relocate = true) { override = own = null; if (clock !== null) { let left = ((minutes - clock) % 1440 + 1440) % 1440, t = clock; while (left > 0) { const go = Math.min(30, left); Mente.live(need, Rutina.agenda(p, t, late).act, go, p.nature?.pace); t += go; left -= go; } } clock = p.routineClock = minutes; const e = Rutina.agenda(p, minutes, late); if (!relocate) return begin(e); clear(); if (w.mode === 'rest') w.put([...w.rest.from]); job = {e, def: Rutina.ACTS[e.act], t: 0, state: 'va', tries: 0, wait: 0, there: false, legs: [], leg: 0, ...target(e)}; if (job.path) { const q = job.path[(job.leg = floor_(rnd() * job.path.length))]; w.put([q[0], floorY(q[0], q[1], q[2] ?? 1.5), q[1]], w.yaw); job.leg = (job.leg + 1) % job.path.length; return; } w.put([job.at[0], job.at[1], job.at[2]], job.yaw); job.state = 'hace'; job.there = true; if (job.seat) { w.sit(job.seat); w.rest.k = w.rest.a = 1; w.rest.b = job.seat.kind === 'acuesta' ? 1 : 0; w.pos = [job.seat.at[0], job.seat.y, job.seat.at[1]]; w.yaw = job.seat.yaw; } },
      step(dt, now) {
        if (now.day !== undefined) p.minute = now.day; p.routineClock = now.minutes; checkHome(dt); if (job?.e.act === 'toma' && job.there && !job.sip) { job.sip = true; hogar?.drink(mine); }
        let e = Rutina.agenda(p, now.minutes, late); // con lluvia fuerte, lo de afuera espera; los guardias no
        const exposed = a => a && (Rutina.ACTS[a.act].open || a.act === 'vende' && a.where.startsWith('puesto.'));
        if (now.storm && (exposed(e) || exposed(own))) {
          e = override ||= p.stray ? {act: 'fuera', where: 'casa'} : {act: 'descansa', where: houseOf('casa') ? 'casa' : houseOf('refugio') ? 'refugio' : 'posada'};
        } else override = null;
        if (clock !== null) { const gone = ((now.minutes - clock) % 1440 + 1440) % 1440; if (gone < 60) Mente.live(need, job?.there && !job.bare && !job.haul ? job.e.act : '', gone, p.nature?.pace); } clock = now.minutes; if (now.scared) need.calma = Math.min(1, need.calma + dt * .3); if (!override && e !== p.misa && e.act !== 'reza') { if (e === spent) e = rest_?.of === e ? rest_ : rest_ = {of: e, at: e.at, act: 'descansa', where: 'casa', ...Rutina.ACTS.descansa}; else spent = null; e = wish(e, now); } p.minute = now.day ?? now.minutes; unpack();
        if (bucket && job?.haul && !now.scared) { job.haul.last = e !== job.e; e = job.e; } // con la cubeta en la mano, primero termina el viaje
        if (!job) begin(e); else if (e !== job.e) {
          // La guardia no se abandona: se espera al relevo, hasta hora y media.
          const over = job.def.duty && job.e.act !== 'corre' && p.watch; if (over && Rutina.ACTS[e.act].duty !== true) { job.due ??= e.at; const gone = ((now.minutes + late - job.due) % 1440 + 1440) % 1440, relief = (crew || []).find(q => q !== p && q.watch && q.mind?.duty && q.mind.duty.act === job.e.act && q.mind.duty.where === job.e.where && !q.mind.duty.leaving && (job.path ? q.mind.duty.on : flat(q.w.pos, w.pos) < 2.8)); job.leaving = true; if (relief) { say(relief.name.split(',')[0] + ', te toca. Sin novedad.', 'voz'); relief.mind.greet?.(); begin(e); } else if (gone > 90) begin(e); } else begin(e);
        }
        if (w.mode === 'rest' && !(job.seat && w.rest.seat === job.seat)) { w.rise(); return {}; } if (job.wait > 0) { job.wait -= dt; return {}; } job.t += dt;
        if (job.waiting) { w.work = null; if (job.t > 50) begin(job.e); return {}; }
        if (safeBuy && job.shop && !job.paid) {
          const ready = job.state === 'hace';
          if (job.lost || ready && !atCounter(flat(w.pos, job.at))) {
            begin(job.e);
            return {};
          }
        }
        if (job.path) {
          if (job.near && !now.talking) { const d = hypot(job.near.p[0] - w.pos[0], job.near.p[2] - w.pos[2]); if (d > job.near.hands - .35 && (pilot.busy || pilot.state === 'espera')) return pilot.drive(dt, now.think); pilot.stop(); if (d < job.near.hands) job.wait = 9; job.near = null; job.leg = (job.leg + 1) % job.path.length; return {}; }
          if (now.talking) return {}; if (pilot.busy || pilot.state === 'espera') { const q = job.path[job.leg]; if (job.e.act === 'ronda' && flat(w.pos, [q[0], 0, q[1]]) < 1.6 && !q[3]) { if (detour(now, q)) return pilot.drive(dt, now.think); job.leg = (job.leg + 1) % job.path.length; } else return pilot.drive(dt, now.think); } else if (pilot.state !== 'quieto') { if (pilot.state === 'llego' || ++job.tries > 2) { job.leg = (job.leg + 1) % job.path.length; job.tries = 0; } pilot.stop(); job.wait = brisk(job.e) ? .5 : .3; return {}; }
          const q = job.path[job.leg]; job.there = true; go([q[0], floorY(q[0], q[1], q[2] ?? 2.2), q[1]], {need: brisk(job.e), run: brisk(job.e), pace: .66, near: 1}); return pilot.drive(dt, now.think);
        }
        if (w.bench?.stage || w.bench?.down) return {};
        if (job.state === 'va') { if (now.talking) return {}; if (w.mode === 'rest') { w.rise(); return {}; } if ((job.look = (job.look || 0) - dt) <= 0) { job.look = .5; w.tool = haul(); } return travel(dt, now); }
        if (job.seat) { if (hogar && job.e.act === 'come' && !job.fed && w.mode === 'rest' && place.within(w.pos[0], w.pos[2], w.pos[1] + .5)?.id === mine) { job.fed = true; const g = hogar.eat(mine), wet = hogar.drink(mine, 2); job.dish = g; if (!g) { job.bare = true; say('No quedó nada de comer. Voy a ver al mercado.', 'voz'); } else if (!wet) say('Ni una gota en la tinaja.', 'voz'); } if (w.mode === 'ground') { if (!w.sit(job.seat)) { job.tries++; job.seat = null; begin(job.e); } return {}; } if (w.rest) { w.rest.act = job.def.act || null; w.rest.beat = rot; } if (job.e.act === 'compra' && job.t > 50) begin(job.e); return {}; }
        if (flat(w.pos, job.at) > .9) { me.resume(); return {}; } const yaw = now.talking ? null : job.yaw; if (yaw !== null && abs(turn(w.yaw, yaw)) > .04 && !(p.turned > 0)) w.yaw += turn(w.yaw, yaw) * Math.min(1, dt * 4);
        if (now.talking || w.mode !== 'ground') w.work = null; else if (job.def.away) { w.work = null; w.tool = haul(); } else if (job.def.stroll) { w.tool = haul(); w.work = w.tool && p.chore && job.t > .6 ? p.chore : null; if (job.t > (job.stay || 4)) begin(job.e); } else if (job.haul) hauling(dt); else if (job.care) caring(dt); else if (!job.shop) chores(dt); if (job.state === 'va') return {}; if (job.push && w.work === 'ara') { const m = now.me?.pos; return job.push.drive(w, dt, 1, q => !m || hypot(q.x - m[0], q.z - m[2]) > 1.5); }
        if (job.shop) { w.work = job.t > 1.2 && !job.paid ? 'charla' : null; if (job.paid) { if ((job.paid -= dt) <= 0) begin(job.e); } else if (job.t > 4 + rot * 3) { const open = (crew || []).some(q => q.shop === job.shop.id && selling(q)), got = open && pack.length < 4 && market.visit(job.shop.id, rnd, hogar ? (bienes?.wants(p) || hogar.wants(mine)).filter(g => !pack.includes(g)) : null, bienes ? bienes.purse(p) : Infinity); if (got) bienes?.pay(p, got.cost); if (got) say(`Me llevo ${got.name.toLowerCase()}. ${Rutina.coins(got.cost)}.`, 'voz'); p.bag = (p.bag || 0) + (got ? 1 : 0); if (got && hogar) pack.push(got.good); if (got) { p.reach = {good: got.good, h: .56}; job.paid = 1.5; } else begin(job.e); } }
        return {};
      }
    }; return me;
  }
  // Piso libre dentro de una casa, lejos de la puerta y no encima de la mesa.
  function nestOf(home, place, m) { if (home.nest) return home.nest; let best = null, top = -1; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const x = home.center[0] + i * .5, z = home.center[1] + j * .5, y = place.space.floorAt(x, z, home.y + 1.6).y; if (place.within(x, z, home.y + .5) !== home || abs(y - home.y) > .25 || m.stand(x, y, z) !== 1) continue; const s = Math.min(3, ...place.space.doors.filter(d => d.house === home).map(d => hypot(x - d.center[0], z - d.center[2]))) - hypot(i, j) * .1; if (s > top) { top = s; best = [x, y, z]; } } return home.nest = best || [home.center[0], home.y, home.center[1]]; }

  /* p.w es su cuerpo. now(): {me, seen, bare, sneak, minutes, fall, cold} — lo que pasa alrededor en este momento. say(texto, tono): lo que dice en voz alta. */
  function mind(p, place, {say = () => {}, crew = null, market = null, streets = null, hogar = null, bienes = null, rnd} = {}) {
    const w = p.w, who = w.who, home = p.home === undefined ? null : typeof p.home === 'string' ? place.houses.find(h => h.id === p.home) || null : place.houses[p.home], keys = d => !!home && d.house === home && (!d.room || d.room === bedRoom);
    const bedRoom = home && place.seats.filter(s => s.house === home && s.kind === 'acuesta')[p.bed || 0]?.room;
    w.keys = keys;
    const m = p.day ? shared(place, who) : Ruta.map(place.space, who), pilot = Ruta.pilot(w, m, {hands: p.hands !== false, keys, tidy: true}), start = [w.pos[0], w.pos[2]], yaw = p.yaw || 0; let want = 'rutina', leg = 0, wait = 0, wet = 0, dry = 9, lost = 0, calm = 0, close = 0, ripe = 0, asked = 0, place0 = null, told = false, look = 0, base = 0, stood = 0, mate = null;
    // Dónde se queda en su casa: piso libre, lejos de la puerta, no encima de la mesa.
    const nest = home && nestOf(home, place, m);
    const go = (x, z, o = {}) => pilot.go([x, z, o.y ?? place.space.floorAt(x, z, o.from ?? 1e9).y], o), far = q => hypot(q[0] - w.pos[0], q[2] - w.pos[2]);
    const set = s => { if (want === s) return; want = s; pilot.stop(); wait = look = ripe = 0; place0 = null; if (s === 'rutina') day?.resume(); }, inside = () => !!home && place.within(w.pos[0], w.pos[2], w.pos[1] + .5) === home;
    const day = p.day ? worker(p, place, m, pilot, {crew, market, streets, say, hogar, bienes, rnd}) : null;
    let order = null; const me = {pilot, map: m, day, get selling() { return !!day?.selling && want === 'rutina'; }, get asleep() { return !!day?.asleep; }, get does() { return want !== 'rutina' ? want : day ? day.does : 'espera'; }, settle: (n, relocate) => { if (want === 'rutina') day?.settle(n, relocate); }, greet() { say('Descansa. Yo me quedo.', 'voz'); },
      get duty() { const j = day?.job; return j ? {act: j.e.act, where: j.e.where, spot: j.spot, on: j.there, leaving: j.leaving} : null; }, get want() { return want; }, get chasing() { return want === 'persigue' || want === 'busca'; }};
    // Oyó algo fuerte: si está de guardia, va a ver.
    me.hear = e => { if (!p.watch || day?.asleep && e.r < 13 || me.chasing || e.r < NOTICE || far(e.at) < 1.3) return; set('curiosea'); place0 = [...e.at]; wait = .9; told = false; };
    // Va con alguien a decirle algo y regresa a lo suyo. done(true) cuando ya están frente a frente.
    me.meet = (q, done) => { if (want !== 'rutina' && want !== 'platica' || !q.w) return false; if (far(q.w.pos) < 2.6 || w.mode === 'rest') { done(far(q.w.pos) < 5); return true; } set('platica'); mate = {q, done, t: 0}; return true; }; me.part = () => { if (want === 'platica') set('rutina'); };
    /* Lo que recuerda de quien se le perdió: dónde, hacia dónde iba y hasta cuándo. Con eso busca, le avisa a otro guardia o lo deja. */
    let age = 0, spots = [], spot = 0, peeked = 0, grudge = 0; const int = Mente.wits(p).int; me.recall = null; Object.defineProperty(me, 'memory', {get: () => me.recall && Ojos.left(me.recall, age) > 0 ? {left: Ojos.left(me.recall, age), ago: age - me.recall.t, at: me.recall.at} : null});
    const puerta = () => me.duty?.act === 'guardia';
    me.tell = m => { if (!p.watch || me.chasing || day?.asleep || want === 'huye') return false; me.recall = {...m, t: age, until: age + Ojos.span(int), int}; if (puerta()) { p.heed = {at: [m.at[0], m.at[1] + 1.5, m.at[2]], t: 3}; return true; } set('curiosea'); place0 = [...m.at]; wait = .6; return true; };
    me.scare = from => { order = null; if (p.watch) { alarm(from); return; } if (home) { p.back = 0; set('huye'); wait = .25; } };
    function alarm(at) { if (want !== 'persigue') { set('persigue'); say('¡Alto ahí!', 'bad'); } place0 = [...at]; lost = calm = 0; ripe = 0; }
    const scan = dt => { if (!look) base = w.yaw; look += dt; w.yaw += turn(w.yaw, base + Math.sin(look * 1.1) * 1.25) * Math.min(1, dt * 2.5); };

    // Devuelve los controles de este paso; null: que haga lo que ya hacía (platicar, mirar).
    // Lo que alguien más le pide ahora (la alarma del pueblo): ir a un punto, y quedarse ahí si stay. Manda sobre su rutina hasta release().
    me.send = (at, o = {}) => { if (!order) { pilot.stop(); set('orden'); w.work = w.tool = null; } const moved = !order || hypot(at[0] - order.at[0], at[2] - order.at[2]) > 1.2; order = {...o, at: moved ? [...at] : order.at, fresh: moved || order?.fresh, wait: order?.wait || 0}; };
    me.release = () => { if (!order) return; order = null; set('rutina'); };
    Object.defineProperty(me, 'ordered', {get: () => !!order});
    function obey(dt) {
      if (w.mode === 'rest') { w.rise(); return {}; } const d = far(order.at); order.wait -= dt;
      if (d <= (order.near || 1) + .25) { pilot.stop(); if (order.stay) return order.crouch ? {crouch: true} : {}; return {}; }
      if ((order.fresh || !pilot.busy && pilot.state !== 'espera') && order.wait <= 0) { order.fresh = false; order.wait = pilot.state === 'fallo' || pilot.state === 'cerca' ? 2 : .6; go(order.at[0], order.at[2], {y: place.space.floorAt(order.at[0], order.at[2], order.at[1] + .6).y, need: !!order.run, run: !!order.run, near: order.near || 1}); }
      return pilot.drive(dt);
    }
    me.step = (dt, now) => {
      if (order) { age += dt; return obey(dt); }
      const night = now.minutes >= NIGHT || now.minutes < DAWN, foe = now.me; if ((now.rain ?? now.fall) > .04) { wet += dt; dry = 0; } else { dry += dt; if (dry > 5) wet = 0; }
      age += dt; if (me.recall && Ojos.left(me.recall, age) <= 0 && !me.chasing) me.recall = null; if (p.watch && now.seen && (now.sneak || now.bare || me.chasing)) { me.recall = Ojos.recall(p, foe, age, int); peeked += dt; } else if (peeked > 0) { if (!now.seen && !me.chasing && want === 'rutina' && peeked > .12 && me.recall) { const m = me.recall; if (puerta() || !Mente.prudent(p, 'sale', {loud: true}).ok) p.heed = {at: [m.at[0], m.at[1] + 1.5, m.at[2]], t: 2.5}; else { set('curiosea'); place0 = [...m.at]; wait = .5; } } peeked = 0; }
      if (p.watch) {
        // Lo que lo mueve: quien anda a escondidas, o con el arma desnuda sin guardarla.
        if (!me.chasing && now.seen && (now.sneak || now.bare)) ripe += dt; else ripe = Math.max(0, ripe - dt * .5); if (!me.chasing && ripe > (now.sneak ? .4 : 2.2) * (age < grudge ? .4 : 1)) alarm(foe.pos);
      } else if (home && !day && p.beingId !== 'guard' && want !== 'huye') { const shelter = night || wet > 1.2; if (shelter && want !== 'casa') set('casa'); else if (!shelter && want === 'casa' && dry > 5) set('rutina'); }

      if (w.mode === 'rest' && want !== 'rutina') { w.rise(); return {}; } if (want !== 'rutina' && want !== 'platica') w.work = w.tool = null;
      if (want === 'persigue') {
        const d = far(foe.pos), level = abs(foe.pos[1] - w.pos[1]) < 1; if (now.seen) { lost = 0; place0 = [...foe.pos]; } else lost += dt; if (now.seen && !now.bare && !now.sneak && d < 7) calm += dt; else calm = 0;
        if (calm > 1.6) { say('Así está mejor. Circula.', 'good'); set('rutina'); wait = 1.5; return {}; } if (lost > 2.5 && (!pilot.busy || lost > 14)) { set('busca'); say('¿Dónde te metiste?'); const m = me.recall || Ojos.recall(p, {pos: place0}, age, int); me.recall = m; spots = Ojos.trail(m).slice(1); spot = 0; if (int >= 8) for (const q of crew || []) if (q !== p && q.watch && q.w && far(q.w.pos) < 14 && q.mind?.tell?.(m)) { say('¡Por allá se fue!', 'voz'); break; } return {}; }
        if (now.seen && d < 1.9 && level && w.mode === 'ground') { pilot.stop(); close += dt; if (close > .3 && !told) { told = true; say(now.wanted ? 'Quieto. Las manos donde las vea.' : now.bare ? 'Guarda esa arma. No lo repito.' : 'De pie, y a la vista.', 'bad'); } w.yaw += turn(w.yaw, atan2(foe.pos[0] - w.pos[0], foe.pos[2] - w.pos[2])) * Math.min(1, dt * 7); return {}; } close = 0; if (d > 4) told = false;
        asked -= dt; const g = pilot.goal, target = place0, moved = !g || hypot(g[0] - target[0], g[2] - target[2]) > (d > 8 ? 2 : .9) || abs(g[1] - target[1]) > 1; if ((moved || !pilot.busy && pilot.state !== 'espera' && d > 2) && asked <= 0) { asked = pilot.state === 'cerca' || pilot.state === 'fallo' ? 2 : .5; go(target[0], target[2], {y: place.space.floorAt(target[0], target[2], target[1] + .4).y, need: true, run: d > 5 || foe.speed > 1.8, near: 1}); }
        // Hasta aquí llega: no tiene cómo subir. Se queda vigilando.
        if (pilot.state === 'cerca' || pilot.state === 'fallo') { stood += dt; w.yaw += turn(w.yaw, atan2(foe.pos[0] - w.pos[0], foe.pos[2] - w.pos[2])) * Math.min(1, dt * 5); if (stood > .8 && stood - dt <= .8) say(foe.pos[1] - w.pos[1] > 1 ? '¡Baja de ahí!' : '¡Sal de ahí!', 'bad'); } else if (stood) stood = Math.max(0, stood - dt * .3); return pilot.drive(dt);
      }
      if (want === 'platica') { const q = mate?.q.w; if (!q) { set('rutina'); return {}; } mate.t += dt; if (far(q.pos) < 1.9 && abs(q.pos[1] - w.pos[1]) < 1.2) { pilot.stop(); w.yaw += turn(w.yaw, atan2(q.pos[0] - w.pos[0], q.pos[2] - w.pos[2])) * Math.min(1, dt * 5); w.work = 'charla'; if (mate.done) { const f = mate.done; mate.done = null; f(true); } if (mate.t > 40) set('rutina'); return {}; } if (mate.done && mate.t > 25 || !mate.done && far(q.pos) > 4 || pilot.state === 'fallo') { const f = mate.done; mate.done = null; set('rutina'); f?.(false); return {}; } if (!pilot.busy && pilot.state !== 'espera') { pilot.stop(); go(q.pos[0], q.pos[2], {y: q.pos[1], near: 1.5, pace: .8}); } return pilot.drive(dt, now.think); }
      // Busca mientras se acuerda: mira ahí mismo, luego hacia donde iba, luego a los lados. Quien es listo prueba más lugares.
      if (want === 'busca') {
        lost += dt; if (now.seen && (now.sneak || now.bare)) { alarm(foe.pos); return {}; } if (pilot.busy || pilot.state === 'espera') return pilot.drive(dt); wait += dt; scan(dt); const kept = Ojos.left(me.recall, age);
        if (kept <= 0 || lost > 48 || spot >= spots.length && wait > 4) { say(kept > 0 ? 'Se me fue. Pero no se me olvida.' : 'Habrá sido el viento.'); grudge = age + kept; set('rutina'); look = 0; return {}; }
        if (wait > 2.4 && spot < spots.length) { const q = spots[spot++], y = place.space.floorAt(q[0], q[1], me.recall.at[1] + 1.5).y; wait = 0; look = 0; pilot.stop(); if (abs(y - me.recall.at[1]) < 2.5) go(q[0], q[1], {y, near: 1.2, run: false}); } return {};
      }
      if (want === 'curiosea') { if (wait > 0) { wait -= dt; if (wait <= 0) go(place0[0], place0[2], {y: place.space.floorAt(place0[0], place0[2], place0[1] + .4).y, near: 1.3}); return {}; } if (pilot.busy || pilot.state === 'espera') return pilot.drive(dt); scan(dt); if (look > 4.5) { look = 0; set('rutina'); } return {}; }
      if (want === 'casa' || want === 'huye') {
        if (wait > 0) { wait -= dt; return {}; } if (pilot.state === 'quieto' && !(inside() && far(nest) < .8)) go(nest[0], nest[2], {y: nest[1], need: want === 'huye', run: want === 'huye' || now.fall > .12 && !inside()}); else if (pilot.state === 'fallo' || pilot.state === 'cerca') { pilot.stop(); wait = 6; }
        if (pilot.state === 'llego' && want === 'huye') { stood += dt; if (stood > 18) { stood = 0; set('rutina'); } return {}; } return pilot.busy || pilot.state === 'espera' ? pilot.drive(dt) : {};
      }
      // Acudir al cuartel sin sustituir la agenda de forma permanente.
      if (p.reportTo && !now.talking && !day?.asleep && !now.danger) {
        if (w.mode === 'rest') { w.rise(); return {}; }
        if (want !== 'denuncia') {
          set('denuncia');
          go(p.reportTo[0], p.reportTo[2], {y:p.reportTo[1], near:1.35});
          wait = 55;
        }
        if ((wait -= dt) > 0 && pilot.state !== 'fallo') return pilot.drive(dt);
        p.reportTo = null;
        p.reportRetry = (now.day ?? 0) + 60;
      }
      if (want === 'denuncia') set('rutina');
      // Un ladrón en lo suyo (fh-mundo-ratero dice a dónde).
      if (p.heist && !now.talking && !day?.asleep) { const q = p.heist; if (w.mode === 'rest') { w.rise(); return {}; } if (want !== 'hurta') { set('hurta'); w.work = w.tool = null; } const g = pilot.goal; asked -= dt; if (q !== p.heist_ && (!g || far(q.at) > q.near) && (asked <= 0 || q.run) && (!g || hypot(g[0] - q.at[0], g[2] - q.at[2]) > .5)) { p.heist_ = q; asked = .5; go(q.at[0], q.at[2], {y: place.space.floorAt(q.at[0], q.at[2], q.at[1] + .6).y, near: q.near, run: !!q.run}); } return pilot.drive(dt); }
      if (want === 'hurta') { p.heist_ = null; set('rutina'); }
      if (day) { if (wait > 0) { wait -= dt; return {}; } now.storm = !p.watch && p.beingId !== 'guard' && wet > .8; return day.step(dt, now); }
      if (now.talking) { return w.mode === 'ground' ? {} : pilot.drive(dt); } if (wait > 0) { wait -= dt; return {}; }
      if (p.path) {
        if (pilot.busy || pilot.state === 'espera') return pilot.drive(dt); if (pilot.state === 'llego' || pilot.state === 'cerca' || pilot.state === 'fallo') { pilot.stop(); leg = (leg + 1) % p.path.length; wait = p.path[leg].pause ?? (p.brisk ? .5 : 1.6); return {}; }
        const t = p.path[leg]; go(t[0], t[1], {y: t[2] === undefined ? undefined : place.space.floorAt(t[0], t[1], t[2]).y, need: !!p.brisk, run: !!p.brisk, pace: .62}); return pilot.drive(dt);
      }
      // Quien no tiene ronda regresa a su sitio.
      if (pilot.busy || pilot.state === 'espera') return pilot.drive(dt); if (hypot(w.pos[0] - start[0], w.pos[2] - start[1]) > .6) { if (pilot.state === 'cerca' || pilot.state === 'fallo') { wait = 5; pilot.stop(); return {}; } go(...start, {pace: .7}); return pilot.drive(dt); } if (pilot.state !== 'quieto') { pilot.stop(); } if (abs(turn(w.yaw, yaw)) > .1 && !(p.turned > 0)) w.yaw += turn(w.yaw, yaw) * Math.min(1, dt * 3); return {};
    }; return me;
  }
  return {SHEETS, sheet, mind, nestOf};
});
