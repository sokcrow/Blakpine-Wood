/* Lumen · mundo sin cuadrícula — la pantalla de la mochila: lo que traes, en cuadros, y lo escogido girando a un lado.
 * Las cuentas (qué cabe, cuánto pesa) son de fh-mundo-carga. Aquí se ve, se acomoda, se suelta y se recoge, y la mochila se dibuja en la espalda. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(root));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoMochila = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const {PI, sin, cos, hypot, min, max, round, floor, abs} = Math;
  function create({THREE, view, place, doc, hud, el, say, I, C, market, stow, tag, shared = false, h}) {
    const K = root.FHMundoCarga, T = root.FHMundoRutina, F = root.FHMundoTienda, {put, stick} = C, KEY = `lumen.${tag}.carga`, saved = (() => { try { return JSON.parse(root.localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
    // Sin mercado (el campo) la cuenta es propia; con mercado, la bolsa es la misma que compra y vende.
    const bag = () => market ? market.bag : (own ||= {...(saved.bag || {})}); let own = null, piles = (Array.isArray(saved.piles) ? saved.piles : []).map(K.pile).filter(Boolean).slice(0, 40);
    const limits = () => K.limits(h.hero().str ?? 10, h.sturdy()), purse = () => market ? floor(market.purse / 100) + floor(market.purse % 100 / 10) + market.purse % 10 : 0, puesto = () => K.worn(h.hero(), h.away()) + purse() / 50, all = () => K.r1(pack.total + puesto());
    const carried = shared ? (()=>{try{return JSON.parse(root.localStorage.getItem('lumen.eirden.carga'))||saved.pack;}catch{return saved.pack;}})() : saved.pack; const pack = K.create({saved: carried, limit: () => limits().top - puesto()}); let sig = '', open = false, pick = null, cell = 56, spin = 0, exhibit = null, shownKey = '', drag = null, wait = 0, worn = null, note = '';
    const keep = () => { try { root.localStorage.setItem(KEY, JSON.stringify({...(shared ? {} : {pack: pack.save()}), piles: piles.map(({node, ...p}) => p), ...(market ? {} : {bag: bag()})})); if(shared)root.localStorage.setItem('lumen.eirden.carga',JSON.stringify(pack.save())); } catch { /* sin almacén se juega igual */ } };
    // La cuenta del mercado y los cuadros dicen lo mismo. Lo que no cupo queda a los pies.
    const count = () => { const b = bag(), c = pack.count(); for (const g in b) if (!c[g]) delete b[g]; Object.assign(b, c); sig = JSON.stringify(b); wait = 0; stow(); keep(); };
    function sync() { const s = JSON.stringify(bag()); if (s === sig) return; const over = pack.match(bag()), list = Object.entries(over); if (list.length) { lay({bag: null, items: list.map(([good, n]) => ({good, n, x: 0, y: 0, r: false}))}); say('No te cupo todo: lo demás queda a tus pies.', 'bad', {short: 'No te cabe todo'}); } count(); if (open) fill(); }
    const feet = () => { const m = h.me(), a = m.yaw, x = m.pos[0] + sin(a) * .55, z = m.pos[2] + cos(a) * .55, f = place.space.floorAt(x, z, m.pos[1] + .4), ok = abs(f.y - m.pos[1]) < .5 && !place.space.ray([m.pos[0], m.pos[1] + .5, m.pos[2]], [sin(a), 0, cos(a)], .7); return ok ? [x, f.y, z] : [...m.pos]; };

    // ---- lo que se deja en el piso
    function lay(p) { const at = feet(), near = !p.bag && piles.find(q => !q.bag && hypot(q.at[0] - at[0], q.at[2] - at[2]) < .8 && abs(q.at[1] - at[1]) < .5); if (near) { for (const t of p.items) { const s = near.items.find(q => q.good === t.good); if (s) s.n += t.n; else near.items.push(t); } wipe(near); } else piles.push({at: at.map(n => +n.toFixed(3)), yaw: h.me().yaw, ...p}); keep(); }
    const wipe = p => { if (p.node) { view.unmodel(p.node); p.node = null; } };
    function shape(p) { const list = []; if (p.bag) list.push(...F.figure(p.bag)); let i = 0; for (const t of p.bag ? [] : p.items) for (let k = 0; k < min(3, t.n) && i < 9; k++, i++) { const a = i * 2.4, r = i ? .13 + .05 * i : 0; list.push(...put(F.figure(t.good), {x: sin(a) * r, z: cos(a) * r, yaw: a})); } return list; }
    function ground() { const m = h.me(); for (const p of piles) { const on = hypot(p.at[0] - m.pos[0], p.at[2] - m.pos[2]) < 30 && view.eyes.sees(p.at[0], p.at[2], 1); if (on && !p.node) { p.node = view.model(put(shape(p), {x: p.at[0], y: p.at[1], z: p.at[2], yaw: p.yaw})); } else if (!on) wipe(p); } }
    function near() { const m = h.me(); if (!m || m.mode !== 'ground' || m.prone > 0 || open) return null; let best = null, far = 1.25; for (const p of piles) { const dx = p.at[0] - m.pos[0], dz = p.at[2] - m.pos[2], d = hypot(dx, dz); if (d < far && abs(p.at[1] - m.pos[1]) < .7 && (d < .35 || (dx * sin(m.yaw) + dz * cos(m.yaw)) / d > .35)) { best = p; far = d; } } return best; }
    function lift(p) { if (!p) return; const had = p.items.reduce((s, t) => s + t.n, 0) + (p.bag ? 1 : 0), left = pack.lift(p), rest = left.items.reduce((s, t) => s + t.n, 0) + (left.bag ? 1 : 0), names = p.bag ? K.BAGS[p.bag].name : T.GOODS[p.items[0].good].name + (had > p.items[0].n ? ' y más' : p.items[0].n > 1 ? ' ×' + p.items[0].n : ''); wipe(p); if (rest) { p.bag = left.bag; p.items = left.items; } else piles = piles.filter(q => q !== p); count(); h.action(); if (rest === had) say('No te cabe, o pesa demasiado.', 'bad', {short: 'No te cabe'}); else say(rest ? `Recoges lo que cabe; queda algo en el piso.` : `Recoges: ${names.toLowerCase()}.`, 'good', {short: rest ? 'Queda algo en el piso' : names}); }

    // ---- lo que se ve puesto. Se mide el cuerpo de verdad, con su capa y su armadura, para que no se encaje.
    function reachOf(b, bone, dir, high) {
      const G = b.meshes?.[0]?.geometry?.attributes; if (!G?.skinIndex) return .12; const {slot, home, parent, scale} = b.rig, at = [0, 0, 0]; for (let j = slot[bone]; j >= 0; j = parent[j]) for (let i = 0; i < 3; i++) at[i] += home[j][i]; const skip = new Set(Object.keys(slot).filter(n => /Arm|Hand|Finger|Index|Middle|Ring|Pinky|Thumb|Weapon|Head|Hair|Wing|Ala|Fae|Tail|Leg|Foot|Calf|Ear/i.test(n)).map(n => slot[n])), l = [];
      for (let i = 0; i < G.position.count; i++) { let k = 0; for (let q = 1; q < 4; q++) if (G.skinWeight.array[i * 4 + q] > G.skinWeight.array[i * 4 + k]) k = q; if (skip.has(G.skinIndex.array[i * 4 + k])) continue; const x = G.position.getX(i) - at[0], y = (G.position.getY(i) - at[1]) * scale, z = G.position.getZ(i) - at[2]; if (y < high[0] || y > high[1] || abs(x * dir[1] - z * dir[0]) * scale > .1) continue; l.push((x * dir[0] + z * dir[1]) * scale); }
      l.sort((a, b) => a - b); return l.length ? max(.05, l[floor(l.length * .97)]) : .12;
    }
    // Los tirantes siguen el contorno del cuerpo: de la espalda, por encima del hombro, y de vuelta bajo el brazo.
    function straps(b, k) {
      const G = b.meshes?.[0]?.geometry?.attributes, {slot, home, parent, scale} = b.rig; if (!G?.skinIndex) return []; const at = [0, 0, 0]; for (let j = slot.Chest; j >= 0; j = parent[j]) for (let i = 0; i < 3; i++) at[i] += home[j][i]; const skip = new Set(Object.keys(slot).filter(n => /LowerArm|Forearm|Hand|Finger|Index|Middle|Ring|Pinky|Thumb|Weapon|Head|Hair|Neck|Wing|Ala|Fae|Tail|Leg|Foot|Ear/i.test(n)).map(n => slot[n])), out = [];
      for (const x0 of [-.095 * k, .095 * k]) {
        const N = 13, r = Array(N).fill(0), A = i => PI * (1.08 - i / (N - 1) * 1.32); // de atrás (π) por arriba (π/2) al frente y un poco abajo
        for (let i = 0; i < G.position.count; i++) { let q = 0; for (let j = 1; j < 4; j++) if (G.skinWeight.array[i * 4 + j] > G.skinWeight.array[i * 4 + q]) q = j; if (skip.has(G.skinIndex.array[i * 4 + q])) continue; if (abs((G.position.getX(i) - at[0]) * scale - x0) > .035 * k) continue; const y = (G.position.getY(i) - at[1]) * scale, z = (G.position.getZ(i) - at[2]) * scale, d = hypot(y, z); if (d > .34 * k) continue; let a = Math.atan2(y, z); if (a < -PI / 2) a += 2 * PI; const n = round((1.08 - a / PI) / 1.32 * (N - 1)); if (n >= 0 && n < N) r[n] = max(r[n], d); }
        for (let i = 0; i < N; i++) if (!r[i]) { let a = i, c = i; while (a >= 0 && !r[a]) a--; while (c < N && !r[c]) c++; r[i] = a < 0 ? r[c] || .1 : c >= N ? r[a] : max(r[a], r[c]); }
        const P = r.map((d, i) => [x0, sin(A(i)) * (d + .004 * k), cos(A(i)) * (d + .004 * k)]); for (let i = 1; i < N; i++) out.push(stick(P[i - 1], P[i], .034 * k, 'cuero', {h: .012 * k, tint: '#a07a52'}));
      }
      return out;
    }
    function dressUp() {
      const b = h.body(), bags = pack.bags, key = [bags.espalda, bags.hombro, bags.cintura, bags.mano].join(); if (!b || !b.bones) return; if (worn && (worn.body !== b || worn.key !== key)) { for (const p of worn.parts) view.unmodel(p.node); worn = null; } if (worn) return; const k = b.height / 1.75, parts = [], side = b.side === 'L' ? 1 : -1;
      const add = (bone, list, at, yaw, size) => { if (b.rig.slot[bone] !== undefined) parts.push({bone: b.bones[b.rig.slot[bone]], node: view.model(put(list, {size})), at, q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)}); };
      if (bags.espalda) { const d = reachOf(b, 'Chest', [0, -1], [-.16 * k, .16 * k]), gear = h.me()?.armed?.back ? .07 : 0; add('Chest', F.figure('mochila'), [0, -.20 * k, -(d + .085 * k + gear)], PI, .92 * k); add('Chest', straps(b, k), [0, 0, 0], 0, 1); }
      if (bags.hombro) { const v = [side * .95, -.31], d = reachOf(b, 'Hips', v, [-.12 * k, .10 * k]); add('Hips', F.figure('morral').slice(0, 3), [v[0] * (d + .02 * k), -.17 * k, v[1] * (d + .02 * k)], Math.atan2(v[0], v[1]), .8 * k); }
      if (bags.cintura) { const v = [side * .74, .67], d = reachOf(b, 'Hips', v, [-.08 * k, .08 * k]); add('Hips', F.figure('bolsa'), [v[0] * (d + .035 * k), -.11 * k, v[1] * (d + .035 * k)], Math.atan2(v[0], v[1]), .78 * k); }
      if (bags.mano) add(side > 0 ? 'HandR' : 'HandL', F.figure('costal'), [0, -.46 * k, 0], 0, .95 * k); worn = {body: b, key, parts};
    }
    const V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), W = new THREE.Vector3();
    function hang() { if (!worn) return; const m = h.me(), hide = open || !h.body().group.visible || m.mode === 'rest' && m.rest?.b > .2 || m.lying && m.prone > .5 && h.asleep(); for (const p of worn.parts) { p.node.visible = !hide; if (hide) continue; p.bone.matrixWorld.decompose(V, Q, S); p.node.position.copy(W.set(...p.at).applyQuaternion(Q)).add(V); p.node.quaternion.copy(Q).multiply(p.q); } }

    // ---- la pantalla
    const btn = el('button', 'm-bag'), box = el('section', 'm-pack'); btn.type = 'button'; I.face(doc, btn, 'bolsa', 'Mochila', 'B', 'Mochila'); btn.onclick = () => toggle(); box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Mochila'); hud.append(btn, box);
    const head = el('header'), purseAt = el('span', 'm-purse'), load = el('div', 'm-load'), bar = el('i'), loadText = el('b'), x = el('button', '', '✕'), stage = el('div', 'm-stage'), side = el('div', 'm-about'), bags = el('div', 'm-bags'), live = el('p', 'm-help'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar mochila'); x.onclick = () => toggle(false); live.setAttribute('role', 'status'); { const line = el('span', 'm-loadbar'); line.append(bar); load.append(loadText, line); } head.append(el('h2', '', 'Mochila'), load, purseAt, x); box.append(head, stage, side, bags);
    const pics = new Map(), picture = (good, w, H) => { const k = good + w + H; if (!pics.has(k)) pics.set(k, view.icon(F.figure(good), w, H)); const c = pics.get(k); if (!c) return null; const n = doc.createElement('canvas'); n.width = c.width; n.height = c.height; n.getContext('2d').drawImage(c, 0, 0); return n; };
    const button = (t, f, cls = '') => { const b = el('button', cls, t); b.type = 'button'; b.onclick = f; return b; }, lbs = v => `${String(K.r1(v)).replace('.', ',')} lb`;
    // Lo puesto: no ocupa cuadros, pero pesa.
    function gear() { const H = h.hero(), a = h.away(), l = []; if (H.armorId && H.armorId !== 'none' && !a.peto) l.push({id: 'peto', icon: 'ropa', name: h.armorName(), text: 'Puesta y bien repartida: pesa la mitad que en la mano.', lb: (K.ARMOR[H.armorId] || 0) / 2}); if (h.me()?.armed) l.push({id: 'arma', icon: h.me().armed.focus ? 'foco' : 'espada', name: h.me().drawn ? 'Arma en mano' : 'Arma guardada', text: 'Va en su funda, siempre a la mano.', lb: (K.ARMS[H.weaponId] ?? 3) / 2, act: h.me().drawn ? 'Guardar' : 'Sacar', f: () => { toggle(false); h.swap(); }}); if (H.shield && !a.armas) l.push({id: 'escudo', icon: 'escudo', name: 'Escudo', text: 'Más 2 a la armadura mientras lo traigas.', lb: 3}); l.push({id: 'farol', icon: 'farol', name: 'Farol del cinto', text: 'Luz clara a 30 pies y tenue otros 30.', lb: 1, act: h.lamp() ? 'Apagar' : 'Encender', f: () => { h.light(); fill(); }}); return l; }
    function choose(v) { pick = v; note = ''; fill(); }
    const target = () => pick?.t && pack.get(pick.t) || null;
    function about() {
      const t = target(), g = pick?.gear && gear().find(q => q.id === pick.gear), b = pick?.bag && pack.spec(pick.bag) ? pick.bag : null, row = el('div', 'm-row'), title = (name, n = '', of = '') => { const q = el('h3', '', name); if (n) { const s = el('span', '', String(n)); if (of) s.append(el('small', '', '/' + of)); q.append(s); } return q; }; stage.replaceChildren(); let key = '';
      if (t) {
        const o = K.thing(t.good), [w, H] = pack.dims(t); key = t.good; const wear = K.BAGS[t.good]; if (T.GOODS[t.good].food || t.good === 'raciones') row.append(button('Comer', () => eat(t), 'main')); if (t.good === 'saco') row.append(button('Dormir aquí', () => { toggle(false); h.sleep(); }, 'main')); if (wear && !pack.bags[wear.slot]) row.append(button('Ponerse', () => { pack.wear(t.id); pick = {bag: wear.slot}; count(); fill(); }, 'main')); if (w !== H) row.append(button('Girar', () => spinIt())); row.append(button('Dejar', () => leave(t, 1))); if (t.n > 1) row.append(button(`Dejar los ${t.n}`, () => leave(t, t.n)));
        side.replaceChildren(title(T.GOODS[t.good].name, t.n, o.stack), el('p', 'm-lore', o.text), el('p', 'm-help', `${lbs(o.lb * t.n)} · ${w}×${H} ${w * H > 1 ? 'cuadros' : 'cuadro'} · vale ${T.coins(T.GOODS[t.good].cost)}`), row);
      } else if (g) { stage.append(I.icon(doc, g.icon)); if (g.act) row.append(button(g.act, g.f, 'main')); side.replaceChildren(title(g.name), el('p', 'm-lore', g.text), el('p', 'm-help', lbs(g.lb)), row); }
      else if (b) { const s = pack.spec(b), kind = pack.bags[b]; key = kind || ''; if (!kind) stage.append(I.icon(doc, 'bolsa')); else { const n = pack.within(b).length; row.append(button(n ? 'Soltarla con todo' : 'Soltarla', () => shed(b))); if (!n) row.append(button('Guardarla', () => { if (pack.stow(b)) { pick = null; count(); fill(); } else tell('No cabe en ninguna otra.'); })); } side.replaceChildren(title(s.name), el('p', 'm-lore', kind === 'costal' ? 'Te ocupa una mano: si sacas el arma, lo sueltas.' : kind ? K.thing(kind).text : 'Lo que cuelga a la mano: sogas, faroles, frascos y dagas.'), el('p', 'm-help', `Lleva ${lbs(pack.held(b))} de ${s.lb}`), row); }
      else { key = pack.bags.espalda || pack.bags.hombro || pack.bags.cintura || ''; side.replaceChildren(title(pack.items.length ? 'Lo que traes' : 'Vas sin nada'), el('p', 'm-lore', pack.items.length ? 'Toca algo para verlo. Ya escogido, arrástralo o toca el cuadro donde lo quieres.' : 'Lo que compres o juntes aparece aquí, si te cabe.'), row); }
      if (pack.items.length > 1 && !t && !g && !b) row.append(button('Acomodar todo', () => { tell(pack.tidy() ? 'Todo en su lugar.' : 'Ya no hay mejor manera de acomodarlo.'); count(); fill(); })); side.append(live); live.textContent = note;
      if (key !== shownKey) { exhibit?.free(); shownKey = key; exhibit = key ? view.exhibit(F.figure(key)) : null; spin = -.5; }
    }
    const tell = t => { note = t; live.textContent = t; };
    function eat(t) { const o = pack.drop(t.id, 1); if (!o) return; if (!pack.get(t.id)) pick = null; h.action(); h.body()?.feel?.('feliz', 1.4); count(); fill(); tell(`Te comes ${T.GOODS[o.good].name.toLowerCase()}.`); }
    function leave(t, n) { const o = pack.drop(t.id, n); if (!o) return; lay({bag: null, items: [{...o, x: 0, y: 0, r: false}]}); if (!pack.get(t.id)) pick = null; h.action(); count(); fill(); tell(`Dejas ${T.GOODS[o.good].name.toLowerCase()}${o.n > 1 ? ' ×' + o.n : ''} a tus pies.`); }
    function shed(slot) { const p = pack.shed(slot); if (!p) return; lay(p); pick = null; h.action(); count(); if (open) { fill(); tell(`${K.BAGS[p.bag].name} en el piso. Acércate para recogerla.`); } }
    function spinIt() { const t = target(); if (!t) return; if (pack.turn(t.id)) { count(); fill(); } else tell('Así no cabe.'); }
    function shift(b, x, y, r) { const t = target(); if (!t) return false; const id = pack.move(t.id, b, x, y, r); if (!id) { const s = pack.spec(b); tell(b === 'cinto' && !K.thing(t.good).hangs ? 'Eso no se cuelga del cinto.' : pack.held(b) + K.thing(t.good).lb * t.n > s.lb && t.bag !== b ? `${s.name}: no aguanta más peso.` : 'Ahí no cabe.'); return false; } pick = {t: id}; count(); note = ''; fill(); return true; }
    // Qué cuadro queda debajo de un punto. off: de dónde se agarró la cosa.
    function under(px, py, off = [0, 0]) { for (const g of bags.querySelectorAll('.m-grid')) { const r = g.getBoundingClientRect(); if (px >= r.left && px < r.right && py >= r.top && py < r.bottom) return {b: g.dataset.bag, x: round((px - off[0] - r.left) / cell - (off[2] ? 0 : .5)), y: round((py - off[1] - r.top) / cell - (off[2] ? 0 : .5)), g}; } return null; }
    function fill() {
      if (!open) return; const L = limits(), lb = all(), st = K.strain(lb, L); loadText.textContent = `${String(lb).replace('.', ',')} / ${L.top} lb`; load.title = st.text; load.setAttribute('aria-label', `Carga: ${lb} de ${L.top} libras. ${st.text}`); load.className = 'm-load ' + st.id; bar.style.width = min(100, lb / L.top * 100) + '%'; purseAt.textContent = market ? T.coins(market.purse) : ''; purseAt.hidden = !market; if (pick?.t && !target()) pick = null;
      const wide = root.innerWidth >= 760, room = (wide ? box.clientWidth * .56 : box.clientWidth) - (wide ? 60 : 32); cell = floor(max(40, min(wide ? 58 : 62, room / (wide ? 9.6 : 6)))); if (wide && root.innerHeight < 480) cell = 44; bags.style.setProperty('--c', cell + 'px'); const top = bags.scrollTop, focus = doc.activeElement?.dataset?.key, out = [], on = el('div', 'm-worn');
      for (const g of gear()) { const b = el('button', 'm-slot'); b.type = 'button'; b.dataset.key = 'g' + g.id; b.append(I.icon(doc, g.icon)); b.title = g.name; b.setAttribute('aria-label', `${g.name}, ${lbs(g.lb)}`); b.setAttribute('aria-pressed', String(pick?.gear === g.id)); b.onclick = () => choose({gear: g.id}); on.append(b); } out.push(on);
      for (const b of pack.places()) {
        const s = pack.spec(b), part = el('div', 'm-sack m-' + (pack.bags[b] || 'cinto')), name = el('button', 'm-sackname'), grid = el('div', 'm-grid'); name.type = 'button'; name.dataset.key = 'b' + b; name.append(el('strong', '', s.name), el('small', '', `${String(pack.held(b)).replace('.', ',')}/${s.lb} lb`)); name.setAttribute('aria-pressed', String(pick?.bag === b)); name.onclick = () => choose({bag: b}); grid.dataset.bag = b; grid.style.width = s.w * cell + 'px'; grid.style.height = s.h * cell + 'px'; grid.onclick = e => { if (e.target !== grid || !target()) return; const c = under(e.clientX, e.clientY); if (c) shift(c.b, c.x, c.y); };
        for (const t of pack.within(b)) { const [w, H] = pack.dims(t), n = el('button', 'm-item'), g = T.GOODS[t.good], pic = picture(t.good, w, H); n.type = 'button'; n.dataset.key = 't' + t.id; n.style.cssText = `left:${t.x * cell}px;top:${t.y * cell}px;width:${w * cell}px;height:${H * cell}px`; n.append(pic || el('span', 'm-word', g.name)); if (t.n > 1) n.append(el('b', '', String(t.n))); n.title = g.name; n.setAttribute('aria-label', `${g.name}${t.n > 1 ? ', ' + t.n : ''}`); n.setAttribute('aria-pressed', String(pick?.t === t.id)); n.onpointerdown = e => grab(e, t, n); n.onclick = () => { if (drag?.moved) { drag = null; return; } if (pick?.t !== t.id) { const was = target(); if (was && was.good === t.good && was.n + t.n <= K.thing(t.good).stack && shift(b, t.x, t.y)) return; choose({t: t.id}); } }; grid.append(n); }
        part.append(name, grid); out.push(part);
      }
      bags.replaceChildren(...out); bags.scrollTop = top; about(); if (focus) bags.querySelector(`[data-key="${focus}"]`)?.focus({preventScroll: true});
    }
    /* Arrastrar. Con el dedo, primero se escoge y luego se arrastra: así deslizar sobre las cosas sigue moviendo la lista. */
    function grab(e, t, n) {
      if (e.button || e.pointerType !== 'mouse' && pick?.t !== t.id) return; const r = n.getBoundingClientRect(), d = drag = {id: e.pointerId, x: e.clientX, y: e.clientY, off: [e.clientX - r.left, e.clientY - r.top, 1], moved: false, spot: null}, mark = el('i', 'm-drop'); n.setPointerCapture?.(e.pointerId);
      const move = q => { if (q.pointerId !== d.id) return; if (!d.moved && hypot(q.clientX - d.x, q.clientY - d.y) < 7) return; if (!d.moved) { d.moved = true; pick = {t: t.id}; n.classList.add('drag'); } n.style.transform = `translate(${q.clientX - d.x}px,${q.clientY - d.y}px)`; const c = under(q.clientX, q.clientY, d.off); d.spot = c; mark.remove(); if (c) { const [w, H] = pack.dims(t), same = pack.within(c.b).some(o => o !== t && o.good === t.good && o.n < K.thing(t.good).stack && o.x === c.x && o.y === c.y); mark.className = 'm-drop ' + (same || pack.can(t.good, t.n, c.b, c.x, c.y, t.r, t) ? 'ok' : 'no'); mark.style.cssText = `left:${c.x * cell}px;top:${c.y * cell}px;width:${w * cell}px;height:${H * cell}px`; c.g.append(mark); } };
      const end = q => { if (q.pointerId !== d.id) return; n.removeEventListener('pointermove', move); n.removeEventListener('pointerup', end); n.removeEventListener('pointercancel', end); mark.remove(); if (!d.moved) { drag = null; return; } root.setTimeout(() => { if (drag === d) drag = null; }, 0); n.classList.remove('drag'); n.style.transform = ''; if (q.type === 'pointerup' && d.spot && shift(d.spot.b, d.spot.x, d.spot.y)) return; const say_ = note; fill(); if (say_) tell(say_); };
      n.addEventListener('pointermove', move); n.addEventListener('pointerup', end); n.addEventListener('pointercancel', end);
    }
    function toggle(on = !open) {
      if (on === open) return; if (on && (h.blocked() || !h.me())) return; open = on; box.hidden = !on; hud.classList.toggle('empaca', on); if (on) { h.still(); sync(); pick = null; note = ''; shownKey = '-'; fill(); x.focus({preventScroll: true}); } else { exhibit?.free(); exhibit = null; shownKey = '-'; drag = null; btn.focus({preventScroll: true}); btn.blur(); }
    }
    root.addEventListener('resize', () => fill(), {signal: h.signal});
    // Con la mochila abierta las teclas son de la mochila.
    root.addEventListener('keydown', e => {
      if (e.target.closest?.('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey) return; if (!open) { if ((e.code === 'KeyB' || e.code === 'KeyI') && !e.repeat) { toggle(true); e.preventDefault(); e.stopImmediatePropagation(); } return; } if (['Tab', 'Enter', 'Space'].includes(e.code)) { if (e.code === 'Space') e.stopImmediatePropagation(); return; } e.stopImmediatePropagation(); const t = target(), A = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.code];
      if (['Escape', 'KeyB', 'KeyI'].includes(e.code)) { if (!e.repeat) toggle(false); } else if (e.code === 'KeyR') spinIt(); else if (e.code === 'KeyX' && t) leave(t, 1); else if (A && t) { const s = pack.spec(t.bag); let x1 = t.x + A[0], y1 = t.y + A[1]; while (x1 >= 0 && y1 >= 0 && x1 < s.w && y1 < s.h && !pack.can(t.good, t.n, t.bag, x1, y1, t.r, t)) { x1 += A[0]; y1 += A[1]; } if (x1 >= 0 && y1 >= 0 && x1 < s.w && y1 < s.h) shift(t.bag, x1, y1); } else return; e.preventDefault();
    }, {signal: h.signal, capture: true});

    function step(dt) {
      const m = h.me(); if (!m) return; if ((wait -= dt) <= 0) { wait = .3; sync(); dressUp(); ground(); const s = K.strain(all(), limits()), v = h.speed() || 30; m.burden = max(.17, (v - s.slow) / v); me.strain = s; btn.classList.toggle('warn', s.slow > 0); if (m.drawn && pack.busy) { shed('mano'); say('Sueltas el costal para usar las dos manos.', 'ya', {short: 'Sueltas el costal'}); } if (open && h.blocked()) toggle(false); } hang();
    }
    // Lo escogido, girando. Devuelve true si esta pantalla ya dibujó y el mundo no hace falta.
    function paint(dt) { if (!open) return false; spin += dt * .75; const r = stage.getBoundingClientRect(); view.showcase(exhibit, [r.left, r.top, r.width, r.height], spin); return true; }
    const me = {step, paint, toggle, near, lift, pack, sync, shed, strain: null, get open() { return open; }, get piles() { return piles; }, get load() { return all(); },
      // ¿Le cabe? Para avisar antes de pagar.
      room: (good, n = 1) => { sync(); return pack.room(good, n); }, dispose() { for (const p of piles) wipe(p); if (worn) for (const p of worn.parts) view.unmodel(p.node); exhibit?.free(); }};
    return me;
  }
  return {create};
});
