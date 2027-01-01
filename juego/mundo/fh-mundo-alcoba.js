/* Lumen · mundo sin cuadrícula — cambiarse antes de dormir y recuperar el equipo.
 * Une las reglas de fh-mundo-equipo.js con el mundo: pregunta, gasta el tiempo, cambia el cuerpo y dibuja lo que se dejó.
 * Se cambia pieza por pieza, con su movimiento (fh-mundo-vestir). Si se interrumpe, lo ya puesto o quitado cuenta y cada cosa queda en un solo lugar. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(root, node ? require('./fh-mundo-equipo.js') : root.FHMundoEquipo, node ? require('./fh-mundo-prenda.js') : root.FHMundoPrenda, node ? require('./fh-mundo-vestir.js') : root.FHMundoVestir));
  if (node) module.exports = api;
  root.FHMundoAlcoba = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root, E, P, V) {
  'use strict';
  const {sin, cos, abs, max, min, hypot, atan2, PI} = Math, KEY = 'lumen.equipo', WEAR = 'lumen.ropa';
  const mins = n => n < 1 ? 'un momento' : n === 1 ? '1 minuto' : `${n} minutos`;

  /* Lugares para dejar algo cerca de una cama o de donde se está. stand(x, y, z): ¿cabe alguien de pie ahí? Solo se ofrece lo que se puede ir a recoger. */
  function spots(place, stand, from, {yaw = 0, bed = false} = {}) {
    const S = place.space, out = {}, all = [], doors = place.doors || [], solid = {want: q => !q.ghost}, head = bed ? [from[0] - sin(yaw) * .75, from[2] - cos(yaw) * .75] : [from[0] + sin(yaw) * .3, from[2] + cos(yaw) * .3];
    for (const r of [.75, .95, 1.2, 1.5, 1.9, 2.4]) for (let i = 0; i < 20; i++) { const a = i / 20 * 2 * PI, x = from[0] + sin(a) * r, z = from[2] + cos(a) * r, y = S.floorAt(x, z, from[1] + .6).y; if (abs(y - from[1]) > .3 || stand(x, y, z) !== 1 || doors.some(d => abs(d.center[1] - y) < 2 && hypot(d.center[0] - x, d.center[2] - z) < 1.15) || S.ray([from[0], from[1] + 1.1, from[2]], [sin(a), 0, cos(a)], r, solid) || S.water?.(x, z) > y) continue; all.push({x, y, z, r}); }
    const spot = (c, turn) => ({at: [c.x, c.y, c.z], yaw: turn ?? atan2(from[0] - c.x, from[2] - c.z)}), least = (l, f) => l.reduce((b, c) => !b || f(c) < f(b) ? c : b, null), close = all.filter(c => c.r < 1.6);
    if (close.length) { const h = c => hypot(c.x - head[0], c.z - head[1]), a = least(close, h); out.mano = spot(a); out.piso = spot(least(close, c => c.r - h(c) * .6)); }
    let best = null; for (const c of all) for (let i = 0; i < 8; i++) { const a = yaw + i * PI / 4, w = S.ray([c.x, c.y + .5, c.z], [sin(a), 0, cos(a)], 1.1, solid), v = w && S.ray([c.x, c.y + 1.3, c.z], [sin(a), 0, cos(a)], w.t + .2, solid); if (!v) continue; const k = c.r + w.t * .4; if (!best || k < best.k) best = {k, x: c.x + sin(a) * (w.t - .3), y: c.y, z: c.z + cos(a) * (w.t - .3), yaw: a + PI}; }
    if (best) out.orden = spot(best, best.yaw);
    const house = place.within(from[0], from[2], from[1] + .5); for (const s of place.stores || []) { const k = E.kindOf(s.kind), d = hypot(s.x - from[0], s.z - from[2]); if (!k || d > 5 || abs(s.y - from[1]) > .5 || place.within(s.x, s.z, s.y + .5) !== house || out[k]?.d < d) continue; let ok = false; for (let i = 0; i < 12 && !ok; i++) for (const r of [.7, .95, 1.2]) { const x = s.x + sin(i * PI / 6) * r, z = s.z + cos(i * PI / 6) * r; if (stand(x, S.floorAt(x, z, s.y + .6).y, z) === 1) { ok = true; break; } } if (ok) out[k] = {at: [s.x, s.y, s.z], yaw: s.yaw, d}; }
    if (!out.piso) out.piso = {at: [...from], yaw}; return out;
  }

  /* h: me(), tiempo(), danger(), live(), swap(ficha) → promesa, stand(), card(). */
  function create({view, place, map, tag, el, say, hud, drawer, sky, rail = null, store = root.localStorage, h}) {
    const read = () => { try { const v = JSON.parse(store.getItem(KEY)); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }, write = () => { try { store.setItem(KEY, JSON.stringify({...read(), [who]: gear.save()})); } catch { /* sin almacén se juega igual */ } };
    let gear = null, base = null, who = '', job = null, shown = [], moving = false, turn = 0; const btn = el('button', 'm-lamp m-gear'); btn.type = 'button'; btn.hidden = true; (rail || hud).append(btn);
    /* Los montones son las prendas de verdad: la malla y la textura del cuerpo con todo puesto (kit). Se pide una sola vez, cuando hace falta. */
    const clear = l => { for (const s of l) drop(s); l.length = 0; }, drop = s => { s.gone = true; s.pile?.dispose(); };
    // Cuánto hay libre a cada lado del montón, para que nada se meta en la cama o la pared.
    const room = p => [-1, 1].map(m => { let d = 1; for (const y of [.15, .4]) { const q = place.space.ray([p.at[0], p.at[1] + y, p.at[2]], [m * Math.cos(p.yaw), 0, -m * Math.sin(p.yaw)], 1, {want: s => !s.ghost}); if (q) d = min(d, q.t); } return d; });
    function set(pile, kit, map = null) { pile = {...pile, room: ['soporte', 'baul', 'mesa'].includes(pile.where) ? null : room(pile)}; const s = {at: pile.at, gone: false, pile: null, visible: true}; Promise.resolve(kit).then(D => { if (s.gone || !D) return; const o = s.pile = P.build(h.THREE, D, pile, map); o.group.position.set(...pile.at); o.group.rotation.y = pile.yaw; o.group.visible = false; view.scene.add(o.group); h.veil(o); }).catch(error => console.error('[Lumen] equipo a la vista', error)); return s; }
    const show = s => { if (!s.pile) return; const how = seen(s.at); if (s.pile.group.visible = !!how) h.light(s.pile, s.at, how === 'gris'); };
    let kit = null; const suit = () => kit ||= h.kit(base).catch(error => { kit = null; throw error; });
    const closet = () => { try { const v = JSON.parse(store.getItem(WEAR)); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }, ropa = hero => E.clothes((hero.draft && hero.wearing) || closet()[hero.name] || hero.wearing, hero.name);
    // Alguien recién hecho en el creador: guarda su ropa y empieza con todo su equipo encima.
    const fresh = hero => { try { if (hero.wearing) store.setItem(WEAR, JSON.stringify({...closet(), [hero.name]: hero.wearing})); const v = read(); delete v[hero.name]; store.setItem(KEY, JSON.stringify(v)); } catch { /* sin almacén dura lo que la partida */ } };
    // Lo que va debajo de la armadura; sin armadura y con ropa propia, la prenda completa.
    // Se ve como los muebles: si se está en el mismo cuarto o casa, siempre; de lejos, si los ojos llegan.
    const seen = p => { if (view.above(p)) return false; const m = h.me().pos, H = place.within(p[0], p[2], p[1] + .5); return view.knows(p) || ((H ? place.within(m[0], m[2], m[1] + .5) === H : hypot(p[0] - m[0], p[2] - m[2]) < 6) ? view.sight?.black > .5 ? 'gris' : 'color' : null); };
    const fix = () => { for (const p of E.PARTS) { const a = gear.away[p]; if (!a || a.map !== tag) continue; const f = place.space.floorAt(a.at[0], a.at[2], a.at[1] + .6), out = max(abs(a.at[0]), abs(a.at[2])) > place.bound; if (out || abs(f.y - a.at[1]) > .6) { const [x, z] = map.spawn; gear.move(p, {at: [x + .8, place.space.floorAt(x + .8, z, 9).y, z], where: 'piso', name: 'el inicio'}); } } };
    const draw = () => { clear(shown); for (const p of gear.piles(tag)) shown.push(set(p, suit())); };
    const extras = () => h.extras?.() || [], outfit = (g = gear) => { const s = E.outfit(base, {level: g.level, arms: g.armsOn, up: g.up}, E.garments(ropa({name: who}))); return g.level === 'nada' ? s : root.FHMundoAbrigo.wear(s, extras()); };
    // Quien entra a jugar: spec es su ficha completa. Devuelve la ficha con la que toca dibujarlo.
    function load(hero, spec, data = null) { quit(); trying = null; who = hero.name; base = spec; kit = data ? Promise.resolve(data) : null; gear = E.create({saved: read()[who], armorId: hero.armorId, piezas: hero.piezas ?? null, shield: !!spec.weapon?.shield, armed: !!spec.weapon && (spec.weapon.type !== 'ninguna' || !!spec.weapon.shield), natural: hero.natural, bonus: hero.armorBonus || 0}); fix(); draw(); return gear.full && gear.up && !extras().length && !spec.arnes ? null : outfit(); }
    // Se puso o se quitó una prenda de la mochila: el mismo cuerpo, vestido otra vez.
    async function redress(part = null, off = false) { if (!gear || moving || job || trying) return false; moving = true; const v = part && h.me().mode === 'ground' && !h.danger() ? h.me().vest = V.begin(part, off) : null; if (v) v.wait = true; if (v) await new Promise(go => { const t0 = root.performance?.now?.() ?? 0, look = () => { if (v.over || v.out || v.t >= v.cover * v.T - .001 || (root.performance?.now?.() ?? 1e9) - t0 > 2500) go(); else root.setTimeout(look, 30); }; look(); }); let ok = false; try { ok = await h.swap(outfit()); } catch (error) { console.error('[Lumen] prenda', error); } if (v) { v.wait = false; h.me().vest = v; } moving = false; h.card(); return ok; }
    // El escudo: al brazo o colgado. Suelto, es la misma malla que trae puesta.
    async function sling(up) { if (!gear?.shield || moving || job || trying || gear.up === up) return false; gear.hold(up); write(); return redress(); }
    const loose = () => suit().then(D => P.build(h.THREE, D, {where: 'espalda', parts: ['armas']})), weapon = () => suit().then(D => P.build(h.THREE, D, {where: 'vitrina', parts: ['armas']}));
    const saved = hero => { const v = read()[hero.name]; return !!v && (E.PARTS.some(p => v[p]) || v.escudo === 'atras') || extras().length > 0; };
    const named = p => { const H = place.within(p[0], p[2], p[1] + .5), s = H && (map.shops?.[H.id]?.name || (H.id === 'cuartel' ? 'el cuartel' : H.id === 'templo' ? 'el templo' : 'una casa')); return `${s || 'campo abierto'}, ${map.city ? 'en la ciudad' : 'en el campo de pruebas'}`; };
    const copy = () => E.create({saved: gear.save(), armorId: h.hero().armorId, piezas: h.hero().piezas ?? null, shield: gear.shield, armed: gear.armed, natural: h.hero().natural, bonus: h.hero().armorBonus || 0});

    // ---- gastar el tiempo, pieza por pieza (fh-mundo-vestir)
    /* steps: [{part, off, put}]. part: el movimiento; put: lo que cambia cuando las manos ya tapan la pieza, y dice si se pudo. cut(n): cómo queda si se interrumpe con n pasos hechos.
     * El reloj del mundo corre los minutos; la animación dura poco y se puede saltar. */
    let hurry = false, wasCut = false, lens = null;
    const front = on => { const c = view.cam, m = h.me(); if (!c) return; if (on && !lens) { lens = {yaw: c.yaw, far: c.far, pitch: c.pitch}; c.yaw = m.yaw + .35; c.far = min(c.far, 3.4); c.pitch = .14; } else if (!on && lens) { c.yaw = lens.yaw; c.far = lens.far; c.pitch = lens.pitch; lens = null; } };
    function work(minutes, name, steps, {then = null, end = null, cut = null} = {}) {
      const m = h.me(); wasCut = false; if (minutes && h.danger()) return end?.(false), say('No hay tiempo para eso: hay peligro cerca.', 'bad', {short: 'Peligro cerca'});
      const calm = !hurry && !h.danger() && m.mode === 'ground' && !(m.prone > 0), secs = l => l.reduce((n, s) => n + (V.time(s.part, s.off) || 1.2), 0), total = calm && steps.some(s => V.time(s.part, s.off)) ? secs(steps) : minutes ? hurry ? .5 : min(4, 1.2 + minutes * .28) : 0;
      job = {steps, i: 0, n: 0, clock: 0, secs: total, minutes, at: [...m.pos], then, end, cut, calm, task: null, paid: !minutes, putting: false, vest: null, tail: false};
      if (calm) { m.drawn = false; front(true); } if (minutes && h.live()) { const T = h.tiempo(); T.stop(); job.task = T.begin('viste', minutes); if (job.task) { job.task.name = name; job.task.secs = max(.5, total * .9); } } if (minutes) say(`${name}: ${mins(minutes)}.`); else if (!calm) advance(0);
    }
    const over = () => { const m = h.me(); V.stop(m?.vest); job = null; };
    // Lo hecho, hecho: cierra el trabajo y avisa a quien lo pidió.
    function finish(ok) { const J = job; if (!J) return; over(); if (!J.end && !hurry) front(false); J.end?.(ok); if (ok) J.then?.(); }
    async function place_(J) {
      const s = J.steps[J.i]; J.putting = moving = true; let ok = false; try { ok = s.put ? await s.put() !== false : true; } catch (error) { console.error('[Lumen] armadura', error); } J.putting = moving = false; if (job !== J) return; if (!ok) { say('No pudiste cambiarte. Lo demás sigue como estaba.', 'bad', {short: 'No pudiste cambiarte'}); await undo(J); return finish(false); }
      J.n = J.i + 1; if (J.n >= J.steps.length) { J.tail = true; if (!J.vest) finish(true); } else if (!J.vest) J.i++;
    }
    async function undo(J) { if (!J.cut) return; moving = true; try { await J.cut(J.n, J.i); } catch (error) { console.error('[Lumen] armadura a medias', error); } moving = false; }
    function advance(dt) {
      const J = job, m = h.me(), T = h.tiempo(); J.clock += dt; if (!J.paid) { if (J.task) J.paid = J.task.left <= 1e-6; else { sky.pass(J.minutes * min(dt, J.secs - J.gone_ || J.secs) / J.secs); J.gone_ = min(J.secs, (J.gone_ || 0) + dt); J.paid = J.gone_ >= J.secs - 1e-6; } }
      if (J.putting) { if (J.vest) { m.vest = J.vest; V.step(J.vest, dt, false); } return; } const s = J.steps[J.i], last = J.i === J.steps.length - 1, share = J.task ? 1 - J.task.left / J.task.total : J.secs ? (J.gone_ || 0) / J.secs : 1, due = J.paid || !last && share >= (J.i + .3) / J.steps.length;
      if (J.calm && !J.vest) { J.vest = V.begin(s.part, s.off); if (J.vest) J.vest.k = m.vest?.k || 0; }
      if (J.vest) { const v = m.vest = J.vest; if (!v.done) { if (v.t + dt >= v.cover * v.T && due) { place_(J).then(() => { if (job === J) { v.done = true; } }); } else V.step(v, dt, false); return; } V.step(v, dt); if (v.out) { if (J.tail) return finish(true); J.vest = null; J.i++; } return; }
      if (J.tail) return finish(true); if (due) place_(J);
    }
    function skip() { const J = job; if (!J || J.putting) return; hurry = J.calm && !!J.end; J.calm = false; V.stop(h.me().vest); if (J.vest?.done) J.i = Math.min(J.steps.length - 1, J.i + 1); J.vest = null; J.steps = J.steps.map((s, i) => i < J.steps.length - 1 && !s.keep ? {...s, put: null} : s); if (J.task) J.task.secs = .5 * J.task.total / max(1e-6, J.task.left); else J.secs = min(J.secs, (J.gone_ || 0) + .5); if (J.tail) finish(true); }
    async function quit(word) { const J = job; if (!J || J.putting) return; if (J.tail) return finish(true); const T = h.tiempo(); if (J.task && T?.task() === J.task) T.stop(); wasCut = J.clock > .3; job = null; V.stop(h.me()?.vest); front(false); hurry = false; if (word) say(word, 'ya', {short: 'Sin terminar'}); await undo(J); J.end?.(false); }
    const jump = el('button', 'm-lamp m-gear'); jump.type = 'button'; jump.hidden = true; jump.onclick = skip; (rail || hud).append(jump);
    // ---- las piezas del equipo que se deja y se toma
    const E5 = () => { const H = h.hero(), P = E.pieces(H.armorId, H.piezas ?? null); return ['casco', 'pecho', 'piernas', 'guantes', 'botas'].filter(s => s === 'pecho' ? true : P[s] && P[s] !== 'none'); };
    const half = (on, g = gear) => { const s = E.partes(base, on.length === E5().length ? V.ORDER.slice() : on, {arms: g.armsOn, up: g.up}, E.garments(ropa({name: who}))); return on.includes('pecho') ? root.FHMundoAbrigo.wear(s, extras()) : s; };
    async function settle(next) { const ok = await h.swap(outfit(next)); if (!ok) return false; gear = next; write(); draw(); h.card(); return true; }
    /* list: los grupos ('peto', 'resto', 'armas'); off: quitárselos y dejarlos en loc. La mochila es lo primero en salir y lo último en volver. */
    function change_(list, off, loc, minutes, name, then, sack = null) {
      const all = E5(), had = gear, mine = off ? all.filter(s => s === 'pecho' ? list.includes('peto') : list.includes('resto')) : all.filter(s => s === 'pecho' ? list.includes('peto') : list.includes('resto')), seq = V.order(mine, off), worn0 = all.filter(s => !mine.includes(s) && (s === 'pecho' ? !had.away.peto : !had.away.resto)), steps = [];
      const next = copy(); if (off) next.leave(list, loc); else next.take(list); const settleAll = () => settle(next);
      seq.forEach((s, i) => { const on = off ? [...worn0, ...seq.slice(i + 1)] : [...worn0, ...seq.slice(0, i + 1)], last = i === seq.length - 1; steps.push({part: s, off, put: last ? settleAll : () => h.swap(half(on))}); });
      if (!steps.length && list.length) steps.push({part: null, off, put: settleAll}); if (sack) steps[off ? 'unshift' : 'push']({part: 'mochila', off, put: sack, keep: true}); if (!steps.length) return then?.();
      const before = off && sack ? 1 : 0; work(minutes, name, steps, {then, cut: async (n, i) => {
        const done = seq.slice(0, max(0, n - before)), busy = seq[i - before], g = copy(), m = h.me(), here = {map: tag, where: 'piso', at: [...m.pos], yaw: m.yaw, name: named(m.pos)}, group = s => s === 'pecho' ? 'peto' : 'resto'; if (!seq.length || n - before >= seq.length) return;
        if (off) { const some = [...new Set(done.map(group))]; if (some.length) g.leave(some, here); else return; }
        else { if (done.includes('pecho') && list.includes('peto')) g.take(['peto']); const held = busy && group(busy); if (held && list.includes(held) && g.away[held]) g.move(held, here); }
        await settle(g); } });
    }
    function step(dt) {
      const m = h.me(); if (!m || !gear) return; if (job) { if (!job.putting && (h.danger() && job.minutes || hypot(m.pos[0] - job.at[0], m.pos[2] - job.at[2]) > .4 || !['ground', 'rest'].includes(m.mode))) quit('Dejas de cambiarte. Lo que ya estaba, se queda.'); else if (job.task && !job.paid && job.task.left > 1e-6 && h.tiempo().task() !== job.task) quit('Dejas de cambiarte. Lo que ya estaba, se queda.'); else advance(dt); }
      if (!job && m.vest) { V.step(m.vest, dt, !m.vest.wait); if (m.vest.over) m.vest = null; }
      const n = !job && !moving && !trying && ['ground', 'rest'].includes(m.mode) ? reach() : [], sack = !job && !moving && m.mode === 'ground' && h.sack?.near(), word = job ? 'Dejar de cambiarte' : n.length || sack ? 'Vestirme' : ''; btn.hidden = !word || m.asleep; if (word) root.FHMundoMarco.face(root.document, btn, job ? 'cerrar' : 'armadura', word, '', job ? 'Dejar' : 'Vestirme');
      jump.hidden = !job || !job.calm || job.tail; if (!jump.hidden) root.FHMundoMarco.face(root.document, jump, 'reloj', 'Omitir la animación', '', 'Omitir');
      for (const s of shown) show(s); if (trying && (drawer.hidden || h.danger() || m.mode !== 'ground')) fitted(); if ((turn += dt) > .5) { turn = 0; night(); }
    }
    const reach = () => gear.near(tag, h.me().pos, {hand: h.me().mode === 'rest'});

    // ---- las preguntas
    const sheet = title => { drawer.hidden = false; if (!drawer.classList.contains('m-low-panel')) drawer.className = 'm-panel'; drawer.setAttribute('aria-label', title); const head = el('header'), x = el('button', '', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = () => { drawer.hidden = true; }; head.append(el('h2', '', title), x); return head; };
    const button = (text, go, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = go; return b; };
    /* Antes de acostarse. go() es lo que acuesta de verdad; seat, la cama, si hay. */
    function ask(go, {seat = null} = {}) {
      if (!gear || moving || job || trying) return; const modes = gear.modes(), sack = h.sack?.worn(); if (!modes.length && !sack) return go(); const m = h.me(), from = seat ? [seat.at[0], seat.y, seat.at[1]] : [...m.pos], inside = !!place.within(from[0], from[2], from[1] + .5), at = spots(place, h.stand, from, {yaw: seat ? seat.yaw : m.yaw, bed: !!seat}), dex = h.hero().dex;
      const side = p => { for (const d of [.5, -.5]) { const x = p.at[0] + Math.cos(p.yaw) * d, z = p.at[2] - sin(p.yaw) * d, y = place.space.floorAt(x, z, p.at[1] + .6).y; if (abs(y - p.at[1]) < .2 && h.stand(x, y, z) === 1) return {at: [x, y, z], yaw: p.yaw}; } return {at: [...p.at], yaw: p.yaw}; }, park = p => () => h.sack.leave(side(p)); if (!modes.length) return change_([], true, null, 0, '', go, park(at.mano || at.piso));
      const places = ['soporte', 'baul', 'mesa', 'orden', 'mano', 'piso'].filter(k => at[k]); let mode = !inside && modes.includes('listo') ? 'listo' : modes[0], where = inside ? places[0] : places.includes('mano') ? 'mano' : places[0];
      const capped = !!base.armor?.helmet && base.armor.helmet !== 'ninguno', LABEL = {comodo: ['Cómodo', gear.plain ? 'Solo con tu ropa de abajo' : 'Sin armadura, con tu ropa'], listo: ['Preparado', gear.level === 'media' ? 'Tal como estás: solo el peto' : capped ? 'Sin casco; conservas el peto' : 'Solo conservas el peto'], puesto: gear.plain ? ['Vestido', 'Con tu ropa de viaje'] : ['Con toda la armadura', capped ? 'Casco y todo. Se duerme mal' : 'Sin quitarte nada. Se duerme mal']};
      const how = el('div', 'm-pick'), put = el('div', 'm-pick'), sum = el('ul', 'm-can'), putHead = el('h3', '', '¿Dónde dejas lo que te quitas?'), pick = (box, list, now, tell, set) => box.replaceChildren(...list.map(k => { const b = button('', () => { set(k); show(); }), [a, c] = tell(k); b.append(el('strong', '', a), el('small', '', c)); b.setAttribute('aria-pressed', String(k === now)); return b; }));
      function show() {
        const p = gear.plan(mode, where, dex); pick(how, modes, mode, k => LABEL[k], k => { mode = k; }); pick(put, places, where, k => [E.WHERE[k].name, E.WHERE[k].info], k => { where = k; }); put.hidden = putHead.hidden = !p.drop.length;
        const rest = p.quality >= 1 ? 'Descansas bien.' : p.quality >= .8 ? 'Descansas casi igual.' : p.quality >= .6 ? 'Descansas mal: amaneces con algo de sueño.' : 'Descansas muy mal: amaneces a medio dormir.';
        sum.replaceChildren(...[['Prepararte toma', mins(p.minutes)], ...(p.drop.length || sack ? [['Te quitas', [sack && 'la mochila', ...V.order(E5().filter(s => s === 'pecho' ? p.drop.includes('peto') : p.drop.includes('resto')), true).map(s => gear.plain ? 'tu ropa de viaje' : {casco: 'casco', pecho: 'pecho', piernas: 'piernas', guantes: 'guantes', botas: 'botas'}[s]), p.drop.includes('armas') && 'armas'].filter(Boolean).join(', ')]] : []), ['Descanso', rest], ['Si te despierta un peligro', `CA ${p.ac}${p.ac < p.full ? ` (completo: ${p.full})` : ''}. ${p.arms ? 'Tomar tus armas es una acción' + (where === 'mano' ? ', sin levantarte.' : '.') : ''}${p.ready ? ` Volver a estar completo: ${mins(p.ready)}.` : ''}`]].map(([a, b]) => { const li = el('li'); li.append(el('strong', '', a + ': '), b); return li; }));
      }
      show(); const far = gear.where(), sure = button('Dormir así', () => {
        drawer.hidden = true; const p = gear.plan(mode, where, dex), loc = {map: tag, where, at: at[where].at, yaw: at[where].yaw, name: named(at[where].at)}, stay = [...m.pos], lie = () => { if (h.me().mode !== 'ground' && h.me().mode !== 'rest' || hypot(h.me().pos[0] - stay[0], h.me().pos[2] - stay[2]) > .6) return; go(); };
        if (!p.drop.length && !sack) return go(); change_(p.drop, true, loc, p.minutes, p.drop.includes('peto') || p.drop.includes('resto') ? gear.plain ? 'Te cambias para dormir' : 'Te quitas la armadura' : 'Acomodas tus armas', lie, sack ? park(at[where]) : null);
      }, 'main'); const foot = el('div', 'm-row m-foot'); foot.append(sum, sure);
      drawer.replaceChildren(sheet('Antes de dormir'), el('h3', '', '¿Cómo quieres dormir?'), how, putHead, put, ...(far ? [el('p', 'm-help', `Lo demás de tu equipo sigue en ${far}.`)] : []), foot);
    }
    function open() {
      if (job) return quit('Dejas de cambiarte. Lo que ya estaba, se queda.'); const list = reach(), sack = h.me().mode === 'ground' && h.sack?.near() ? () => h.sack.take() : null; if (!list.length && !sack) return; if (!h.danger() && (!list.some(p => p !== 'armas') || gear.can(list))) return change_(list, false, null, gear.cost(list), 'Te pones tu equipo', () => say(gear.full ? 'Tienes puesto todo tu equipo.' : 'Listo.', 'good'), sack); if (!list.length) return h.sack.take(); const bad = h.danger(), armor = list.filter(p => p !== 'armas'), box = el('div', 'm-goods'), line = (name, info, parts, off, word) => { const n = el('div'), t = el('span'), b = button(word, () => { drawer.hidden = true; const c = gear.cost(parts); change_(parts, false, null, c, parts.some(p => p !== 'armas') ? 'Te pones tu equipo' : 'Tomas tus armas', () => say(gear.full ? 'Tienes puesto todo tu equipo.' : parts.includes('armas') && parts.length === 1 ? 'Tienes tus armas.' : 'Listo.', 'good')); }); b.disabled = off; b.setAttribute('aria-label', `${word}: ${name}`); t.append(el('strong', '', name), el('small', '', info)); n.append(t, b); box.append(n); };
      const wait = c => bad && c ? `No hay tiempo con el peligro encima: toma ${mins(c)}` : c ? `Toma ${mins(c)}` : 'Una acción', gown = gear.plain ? 'Tu ropa de viaje' : armor.includes('peto') ? 'La armadura' : 'Lo que te falta de la armadura';
      if (list.includes('armas')) line(gear.shield ? 'Tus armas y el escudo' : 'Tus armas', 'Una acción', ['armas'], false, 'Tomar'); if (armor.length && gear.can(armor)) { const c = gear.cost(armor); line(gown, wait(c), armor, bad && c > 0, 'Ponerte'); if (list.includes('armas')) { const all = gear.cost(list); line('Todo', wait(all), list, bad && all > 0, 'Ponerte'); } }
      const far = E.PARTS.filter(p => gear.away[p] && !list.includes(p)); drawer.replaceChildren(sheet('Tu equipo'), el('p', 'm-help', `Ahora tu CA es ${gear.ac(h.hero().dex)}. Con todo puesto, ${gear.plan('comodo', 'piso', h.hero().dex).full}.`), box, ...(far.length ? [el('p', 'm-help', `Otra parte sigue en ${[...new Set(far.map(p => gear.away[p].name))].join(' y ')}.`)] : []));
    }
    btn.onclick = open;

    /* ---- la ropa: se elige al crear al personaje, o después. Mientras se elige, se le ve sin armadura; al cerrar, queda como estaba. */
    let trying = null, before_ = null;
    const swatches = (box, list, now, set) => box.replaceChildren(...Object.entries(list).map(([name, c]) => { const b = button('', () => set(c), 'm-dye'); b.style.setProperty('--tono', c); b.setAttribute('aria-label', name); b.title = name; b.setAttribute('aria-pressed', String(c === now)); return b; }));
    function dressing() {
      const m = h.me(); if (!gear || moving || job || trying) return; if (h.danger()) return say('Con el peligro cerca no es momento de cambiarse.', 'bad', {short: 'Peligro cerca'}); if (m.mode !== 'ground') return say('Ponte de pie para probarte ropa.', 'ya');
      trying = ropa({name: who}); const styles = el('div', 'm-pick m-slim'), shirt = el('div', 'm-dyes'), pants = el('div', 'm-dyes'), bare = () => h.swap(E.outfit(base, {level: 'nada', arms: false}, E.garments(trying))).catch(error => console.error('[Lumen] ropa', error));
      const put = v => { Object.assign(trying, v); paint(); bare(); }, paint = () => { styles.replaceChildren(...E.CLOTHES.map(c => { const b = button('', () => put({id: c.id})); b.append(el('strong', '', c.name)); b.title = c.info; b.setAttribute('aria-label', `${c.name}: ${c.info}`); b.setAttribute('aria-pressed', String(c.id === trying.id)); return b; })); swatches(shirt, E.SHIRTS, trying.shirt, c => put({shirt: c})); swatches(pants, E.PANTS, trying.pants, c => put({pants: c})); };
      const foot = el('div', 'm-row m-foot'); foot.append(button('Usar esta ropa', () => { drawer.hidden = true; }, 'main')); drawer.replaceChildren(sheet('Su ropa'), el('p', 'm-help', gear.plain ? 'La lleva debajo de su atuendo y con ella duerme.' : 'La lleva debajo de la armadura; es lo que se le ve al quitársela.'), styles, el('h3', '', 'Camisa'), shirt, el('h3', '', 'Pantalón o falda'), pants, foot); drawer.className = 'm-panel m-low-panel'; paint();
      const c = view.cam; before_ = {yaw: c.yaw, far: c.far, pitch: c.pitch}; c.yaw = m.yaw + .3; c.far = 3.6; c.pitch = .16; frame(); bare();
    }
    // El panel tapa la mitad de abajo, o la derecha en pantalla baja: la vista se corre para que se vea el cuerpo entero.
    const frame = () => { const w = root.innerWidth, t = root.innerHeight; const low = t <= 480; view.camera.setViewOffset?.(w, t, low ? Math.round(w * .24) : 0, Math.round(t * (low ? .02 : .27)), w, t); };
    // Se cierra el probador: la ropa queda guardada y el cuerpo vuelve a traer lo que traía.
    async function fitted() {
      const v = trying; trying = null; drawer.classList.remove('m-low-panel'); Object.assign(view.cam, before_); view.camera.clearViewOffset?.(); try { store.setItem(WEAR, JSON.stringify({...closet(), [who]: v})); } catch { /* sin almacén dura lo que la partida */ }
      if (E.armored(base)) { base = {...base, ...E.garments(v, true)}; kit = null; } moving = true; try { await h.swap(outfit()); } catch (error) { console.error('[Lumen] ropa', error); } moving = false; h.card();
    }

    // ---- los vecinos: quien duerme con armadura en casa se la quita y la deja junto a la cama
    let making = false; const clad = s => !!s && (Object.entries(s.armor || {}).some(([k, v]) => /helmet|chest|shoulders|arms|legs/.test(k) && v !== 'ninguno') || s.weapon && s.weapon.type !== 'ninguna');
    function night() {
      for (const p of h.people()) { if (!p.w || !p.mind || !p.day || !clad(p.spec)) continue; const down = !!p.mind.asleep;
        if (!down && p.abed) { const b = p.b; p.b = p.abed.b; p.limbs = p.abed.limbs; p.w.armed = p.abed.armed; p.w.drawn = false; p.w.draw = 0; b.group.visible = false; p.abed.night = b; drop(p.abed.pile); p.pyjama = {b, limbs: p.abed.sleep}; p.abed = null; }
        else if (down && !p.abed) { const wear = n => { const seat = p.w?.rest?.seat; if (!seat || !p.mind?.asleep || p.abed) return; const from = [seat.at[0], seat.y, seat.at[1]], at = spots(place, h.stand, from, {yaw: seat.yaw, bed: true}), k = at.orden && hypot(at.orden.at[0] - from[0], at.orden.at[2] - from[2]) < 1.9 ? 'orden' : 'piso'; p.abed = {b: p.b, limbs: p.limbs, armed: p.w.armed, sleep: n.limbs, pile: set({where: k, parts: E.PARTS, at: at[k].at, yaw: at[k].yaw}, p.b.data, p.b.meshes?.[0]?.material.map || null)}; p.b.group.visible = false; p.b = n.b; p.limbs = n.limbs; p.w.armed = null; p.w.drawn = false; p.w.draw = 0; };
          if (p.pyjama) wear(p.pyjama); else if (!making && !p.nude) { making = true; h.sew(p, E.outfit(p.spec, {level: 'nada', arms: false}, E.own(p.spec) || E.garments(E.clothes(null, p.name)))).then(n => { p.pyjama = n; n.b.group.visible = false; wear(n); }, error => { p.nude = true; console.error('[Lumen] ropa de dormir', p.id, error); }).finally(() => { making = false; }); } }
        if (p.abed) show(p.abed.pile); }
    }
    // Cambiarse la armadura entera: toma sus minutos y, al final, change() rehace el cuerpo. Dice si se pudo.
    const change = (minutes, name, f, {part = null, off = false} = {}) => new Promise(ok => { wasCut = false; if (!gear || moving || job || trying || gear.away.peto || gear.away.resto) return ok(false); work(minutes, name, [{part, off, put: f}], {end: ok}); });
    // Al terminar una tanda de cambios: la cámara vuelve y se olvida el «saltar».
    const rest = () => { hurry = false; if (!job) front(false); };
    // La armadura suelta en el piso: la misma malla que se trae puesta. D: los datos del cuerpo con ella.
    const heap = (D, at, yaw, where = 'piso') => set({where, parts: where === 'piso' ? ['peto'] : ['peto', 'resto'], at, yaw}, D);
    return {change, rest, skip, half, get cut() { return wasCut; }, get hurry() { return hurry; }, get job() { return job; }, flourish: (part, off = false) => { const m = h.me(); if (job || !m || m.mode !== 'ground' || m.prone > 0 || h.danger()) return null; return m.vest = V.begin(part, off); }, /* el bono de su conjunto; null mientras no se sabe qué trae */ fx: () => gear ? gear.fx : null, /* ¿lo puesto estorba al esconderse? */ loud: () => !!gear && gear.loud, heap, drop, load, redress, sling, loose, weapon, dressed: () => gear ? E.outfit(base, {level: gear.level, arms: gear.armsOn, up: gear.up}, E.garments(ropa({name: who}))) : null, saved, ropa, fresh, under: hero => E.garments(ropa(hero), !(hero.plain && hero.armorId === 'none')), dressing, ask, open, step, quit, outfit, spots: (from, o) => spots(place, h.stand, from, o), get gear() { return gear; }, get trying() { return !!trying; }, get base() { return base; }, get busy() { return !!job || moving || !!trying; }, get shown() { return shown; },
      // Para la ficha y el renglón de estado.
      ac: () => (gear ? gear.ac(h.hero().dex) : 10) + (h.boon?.().ac || 0), get quality() { return gear ? gear.quality : 1; }, status() { if (!gear || gear.full) return ''; const l = gear.level, w = l === 'nada' ? gear.plain ? 'En ropa sencilla' : 'Sin armadura' : l === 'media' ? 'Armadura a medias' : ''; return [w, gear.away.armas ? 'sin armas' : ''].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase()); }};
  }
  return {create, spots};
});
