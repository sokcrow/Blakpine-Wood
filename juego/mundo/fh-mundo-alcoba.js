/* Lumen · mundo sin cuadrícula — cambiarse antes de dormir y recuperar el equipo.
 * Une las reglas de fh-mundo-equipo.js con el mundo: pregunta, gasta el tiempo, cambia el cuerpo y dibuja lo que se dejó.
 * Todo cambio es de una sola pieza: si se interrumpe o falla, nada se movió. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(root, node ? require('./fh-mundo-equipo.js') : root.FHMundoEquipo));
  if (node) module.exports = api;
  root.FHMundoAlcoba = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root, E) {
  'use strict';
  const {sin, cos, abs, max, min, hypot, atan2, PI} = Math, KEY = 'lumen.equipo';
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
  function create({view, place, map, tag, el, say, hud, drawer, sky, before = null, store = root.localStorage, h}) {
    const read = () => { try { const v = JSON.parse(store.getItem(KEY)); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }, write = () => { try { store.setItem(KEY, JSON.stringify({...read(), [who]: gear.save()})); } catch { /* sin almacén se juega igual */ } };
    let gear = null, base = null, who = '', job = null, shown = [], moving = false, turn = 0; const btn = el('button', 'm-lamp m-gear'); btn.type = 'button'; btn.hidden = true; before ? hud.insertBefore(btn, before) : hud.append(btn);
    const clear = l => { for (const s of l) view.unmodel(s.o); l.length = 0; }, set = (pile, look, type) => { const o = view.model(E.shape(pile, look, type)); o.position.set(...pile.at); o.rotation.y = pile.yaw; return {o, at: pile.at}; };
    // Se ve como los muebles: si se está en el mismo cuarto o casa, siempre; de lejos, si los ojos llegan.
    const seen = p => { if (view.above(p)) return false; const m = h.me().pos, H = place.within(p[0], p[2], p[1] + .5); return (H ? place.within(m[0], m[2], m[1] + .5) === H : hypot(p[0] - m[0], p[2] - m[2]) < 6) || !!view.knows(p); };
    const fix = () => { for (const p of E.PARTS) { const a = gear.away[p]; if (!a || a.map !== tag) continue; const f = place.space.floorAt(a.at[0], a.at[2], a.at[1] + .6), out = max(abs(a.at[0]), abs(a.at[2])) > place.bound; if (out || abs(f.y - a.at[1]) > .6) { const [x, z] = map.spawn; gear.move(p, {at: [x + .8, place.space.floorAt(x + .8, z, 9).y, z], where: 'piso', name: 'el inicio'}); } } };
    const draw = () => { clear(shown); for (const p of gear.piles(tag)) shown.push(set(p, base, gear.type)); };
    const outfit = (g = gear) => E.outfit(base, {level: g.level, arms: g.armsOn}, who);
    // Quien entra a jugar: spec es su ficha completa. Devuelve la ficha con la que toca dibujarlo.
    function load(hero, spec) { quit(); who = hero.name; base = spec; gear = E.create({saved: read()[who], armorId: hero.armorId, shield: !!spec.weapon?.shield, armed: !!spec.weapon && spec.weapon.type !== 'ninguna'}); fix(); draw(); return gear.full ? null : outfit(); }
    const saved = hero => { const v = read()[hero.name]; return !!v && E.PARTS.some(p => v[p]); };
    const named = p => { const H = place.within(p[0], p[2], p[1] + .5), s = H && (map.shops?.[H.id]?.name || (H.id === 'cuartel' ? 'el cuartel' : H.id === 'templo' ? 'el templo' : 'una casa')); return `${s || 'campo abierto'}, ${map.city ? 'en la ciudad' : 'en el campo de pruebas'}`; };
    const copy = () => E.create({saved: gear.save(), armorId: h.hero().armorId, shield: gear.shield, armed: gear.armed});

    // ---- gastar el tiempo y, al final, cambiar todo de una vez
    function work(minutes, name, change, then) {
      const m = h.me(), done = async () => { job = null; moving = true; const next = copy(); change(next); let ok = false; try { ok = await h.swap(E.outfit(base, {level: next.level, arms: next.armsOn}, who)); } catch (error) { console.error('[Lumen] equipo', error); } moving = false; if (!ok) return say('No pudiste cambiarte. Tu equipo sigue como estaba.', 'bad'); gear = next; write(); draw(); h.card(); then?.(); };
      if (!minutes) return void done(); if (h.danger()) return say('No hay tiempo para eso: hay peligro cerca.', 'bad'); const secs = min(4, 1.2 + minutes * .28); job = {t: 0, secs, minutes, at: [...m.pos], done, task: null};
      if (h.live()) { const T = h.tiempo(); T.stop(); job.task = T.begin('viste', minutes); if (job.task) { job.task.name = name; job.task.secs = secs; } } say(`${name}: ${mins(minutes)}.`);
    }
    function quit(word) { if (!job) return; const T = h.tiempo(); if (job.task && T?.task() === job.task) T.stop(); job = null; if (word) say(word); }
    function step(dt) {
      const m = h.me(); if (!m || !gear) return; if (job) { job.t += dt; const T = h.tiempo(); if (h.danger() || hypot(m.pos[0] - job.at[0], m.pos[2] - job.at[2]) > .4 || !['ground', 'rest'].includes(m.mode)) quit('No terminaste de cambiarte: sigues como estabas.'); else if (job.task) { if (job.task.left <= 1e-6) job.done(); else if (T.task() !== job.task) quit('No terminaste de cambiarte: sigues como estabas.'); } else { sky.pass(job.minutes * dt / job.secs); if (job.t >= job.secs) job.done(); } }
      const n = !job && !moving && ['ground', 'rest'].includes(m.mode) ? reach() : [], word = job ? 'Dejar de cambiarte' : n.length ? 'Tomar tu equipo' : ''; btn.hidden = !word || m.asleep; if (word && btn.textContent !== word) btn.textContent = word;
      for (const s of shown) s.o.visible = seen(s.at); if ((turn += dt) > .5) { turn = 0; night(); }
    }
    const reach = () => gear.near(tag, h.me().pos, {hand: h.me().mode === 'rest'});

    // ---- las preguntas
    const sheet = title => { drawer.hidden = false; drawer.setAttribute('aria-label', title); const head = el('header'), x = el('button', '', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = () => { drawer.hidden = true; }; head.append(el('h2', '', title), x); return head; };
    const button = (text, go, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = go; return b; };
    /* Antes de acostarse. go() es lo que acuesta de verdad; seat, la cama, si hay. */
    function ask(go, {seat = null} = {}) {
      if (!gear || moving || job) return; const modes = gear.modes(); if (!modes.length) return go(); const m = h.me(), from = seat ? [seat.at[0], seat.y, seat.at[1]] : [...m.pos], inside = !!place.within(from[0], from[2], from[1] + .5), at = spots(place, h.stand, from, {yaw: seat ? seat.yaw : m.yaw, bed: !!seat}), dex = h.hero().dex;
      const places = ['soporte', 'baul', 'mesa', 'orden', 'mano', 'piso'].filter(k => at[k]); let mode = !inside && modes.includes('listo') ? 'listo' : modes[0], where = inside ? places[0] : places.includes('mano') ? 'mano' : places[0];
      const capped = !!base.armor?.helmet && base.armor.helmet !== 'ninguno', LABEL = {comodo: ['Cómodo', gear.plain ? 'Ropa de dormir y nada más' : 'Sin armadura, en ropa sencilla'], listo: ['Preparado', gear.level === 'media' ? 'Tal como estás: solo el peto' : capped ? 'Sin casco; conservas el peto' : 'Solo conservas el peto'], puesto: gear.plain ? ['Vestido', 'Con tu ropa de viaje'] : ['Con toda la armadura', capped ? 'Casco y todo. Se duerme mal' : 'Sin quitarte nada. Se duerme mal']};
      const how = el('div', 'm-pick'), put = el('div', 'm-pick'), sum = el('ul', 'm-can'), putHead = el('h3', '', '¿Dónde dejas lo que te quitas?'), pick = (box, list, now, tell, set) => box.replaceChildren(...list.map(k => { const b = button('', () => { set(k); show(); }), [a, c] = tell(k); b.append(el('strong', '', a), el('small', '', c)); b.setAttribute('aria-pressed', String(k === now)); return b; }));
      function show() {
        const p = gear.plan(mode, where, dex); pick(how, modes, mode, k => LABEL[k], k => { mode = k; }); pick(put, places, where, k => [E.WHERE[k].name, E.WHERE[k].info], k => { where = k; }); put.hidden = putHead.hidden = !p.drop.length;
        const rest = p.quality >= 1 ? 'Descansas bien.' : p.quality >= .8 ? 'Descansas casi igual.' : p.quality >= .6 ? 'Descansas mal: amaneces con algo de sueño.' : 'Descansas muy mal: amaneces a medio dormir.';
        sum.replaceChildren(...[['Prepararte toma', mins(p.minutes)], ['Descanso', rest], ['Si te despierta un peligro', `CA ${p.ac}${p.ac < p.full ? ` (completo: ${p.full})` : ''}. ${p.arms ? 'Tomar tus armas es una acción' + (where === 'mano' ? ', sin levantarte.' : '.') : ''}${p.ready ? ` Volver a estar completo: ${mins(p.ready)}.` : ''}`]].map(([a, b]) => { const li = el('li'); li.append(el('strong', '', a + ': '), b); return li; }));
      }
      show(); const far = gear.where(), sure = button('Dormir así', () => {
        drawer.hidden = true; const p = gear.plan(mode, where, dex), loc = {map: tag, where, at: at[where].at, yaw: at[where].yaw, name: named(at[where].at)}, stay = [...m.pos], lie = () => { if (h.me().mode !== 'ground' && h.me().mode !== 'rest' || hypot(h.me().pos[0] - stay[0], h.me().pos[2] - stay[2]) > .6) return; go(); };
        if (!p.drop.length) return go(); work(p.minutes, p.drop.includes('peto') || p.drop.includes('resto') ? gear.plain ? 'Te cambias para dormir' : 'Te quitas la armadura' : 'Acomodas tus armas', g => g.leave(p.drop, loc), lie);
      }, 'main'); const foot = el('div', 'm-row m-foot'); foot.append(sum, sure);
      drawer.replaceChildren(sheet('Antes de dormir'), el('h3', '', '¿Cómo quieres dormir?'), how, putHead, put, ...(far ? [el('p', 'm-help', `Lo demás de tu equipo sigue en ${far}.`)] : []), foot);
    }
    function open() {
      if (job) return quit('Dejas de cambiarte: sigues como estabas.'); const list = reach(); if (!list.length) return; const bad = h.danger(), armor = list.filter(p => p !== 'armas'), box = el('div', 'm-goods'), line = (name, info, parts, off, word) => { const n = el('div'), t = el('span'), b = button(word, () => { drawer.hidden = true; const c = gear.cost(parts); work(c, parts.some(p => p !== 'armas') ? 'Te pones tu equipo' : 'Tomas tus armas', g => g.take(parts), () => say(gear.full ? 'Tienes puesto todo tu equipo.' : parts.includes('armas') && parts.length === 1 ? 'Tienes tus armas.' : 'Listo.', 'good')); }); b.disabled = off; b.setAttribute('aria-label', `${word}: ${name}`); t.append(el('strong', '', name), el('small', '', info)); n.append(t, b); box.append(n); };
      const wait = c => bad && c ? `No hay tiempo con el peligro encima: toma ${mins(c)}` : c ? `Toma ${mins(c)}` : 'Una acción', gown = gear.plain ? 'Tu ropa de viaje' : armor.includes('peto') ? 'La armadura' : 'Lo que te falta de la armadura';
      if (list.includes('armas')) line(gear.shield ? 'Tus armas y el escudo' : 'Tus armas', 'Una acción', ['armas'], false, 'Tomar'); if (armor.length && gear.can(armor)) { const c = gear.cost(armor); line(gown, wait(c), armor, bad && c > 0, 'Ponerte'); if (list.includes('armas')) { const all = gear.cost(list); line('Todo', wait(all), list, bad && all > 0, 'Ponerte'); } }
      const far = E.PARTS.filter(p => gear.away[p] && !list.includes(p)); drawer.replaceChildren(sheet('Tu equipo'), el('p', 'm-help', `Ahora tu CA es ${gear.ac(h.hero().dex)}. Con todo puesto, ${gear.plan('comodo', 'piso', h.hero().dex).full}.`), box, ...(far.length ? [el('p', 'm-help', `Otra parte sigue en ${[...new Set(far.map(p => gear.away[p].name))].join(' y ')}.`)] : []));
    }
    btn.onclick = open;

    // ---- los vecinos: quien duerme con armadura en casa se la quita y la deja junto a la cama
    let making = false; const clad = s => !!s && (Object.entries(s.armor || {}).some(([k, v]) => /helmet|chest|shoulders|arms|legs/.test(k) && v !== 'ninguno') || s.weapon && s.weapon.type !== 'ninguna');
    function night() {
      for (const p of h.people()) { if (!p.w || !p.mind || !p.day || !clad(p.spec)) continue; const down = !!p.mind.asleep;
        if (!down && p.abed) { const b = p.b; p.b = p.abed.b; p.limbs = p.abed.limbs; p.w.armed = p.abed.armed; p.w.drawn = false; p.w.draw = 0; b.group.visible = false; p.abed.night = b; view.unmodel(p.abed.pile.o); p.pyjama = {b, limbs: p.abed.sleep}; p.abed = null; }
        else if (down && !p.abed) { const wear = n => { const seat = p.w.rest?.seat; if (!seat || !p.mind.asleep || p.abed) return; const from = [seat.at[0], seat.y, seat.at[1]], at = spots(place, h.stand, from, {yaw: seat.yaw, bed: true}), k = at.orden && hypot(at.orden.at[0] - from[0], at.orden.at[2] - from[2]) < 1.9 ? 'orden' : 'piso', type = /placas|malla|escamas/.test(p.spec.armor.chest) ? 'pesada' : p.spec.armor.chest === 'ninguno' ? 'ninguna' : 'ligera'; p.abed = {b: p.b, limbs: p.limbs, armed: p.w.armed, sleep: n.limbs, pile: set({where: k, parts: E.PARTS, at: at[k].at, yaw: at[k].yaw}, p.spec, type)}; p.b.group.visible = false; p.b = n.b; p.limbs = n.limbs; p.w.armed = null; p.w.drawn = false; p.w.draw = 0; };
          if (p.pyjama) wear(p.pyjama); else if (!making && !p.nude) { making = true; h.sew(p, E.outfit(p.spec, {level: 'nada', arms: false}, p.name)).then(n => { p.pyjama = n; n.b.group.visible = false; wear(n); }, error => { p.nude = true; console.error('[Lumen] ropa de dormir', p.id, error); }).finally(() => { making = false; }); } }
        if (p.abed) p.abed.pile.o.visible = seen(p.abed.pile.at); }
    }
    return {load, saved, ask, open, step, quit, outfit, spots: (from, o) => spots(place, h.stand, from, o), get gear() { return gear; }, get base() { return base; }, get busy() { return !!job || moving; }, get shown() { return shown; },
      // Para la ficha y el renglón de estado.
      ac: () => gear ? gear.ac(h.hero().dex) : 10, get quality() { return gear ? gear.quality : 1; }, status() { if (!gear || gear.full) return ''; const l = gear.level, w = l === 'nada' ? gear.plain ? 'En ropa de dormir' : 'Sin armadura' : l === 'media' ? 'Armadura a medias' : ''; return [w, gear.away.armas ? 'sin armas' : ''].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase()); }};
  }
  return {create, spots};
});
