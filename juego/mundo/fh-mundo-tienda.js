/* Lumen · mundo sin cuadrícula — lo que está a la vista: la mercancía en su repisa y la despensa y la tinaja de cada casa.
 * En una tienda no hay lista: te acercas a lo que quieres, lo escoges ahí mismo y quien atiende te habla desde su lugar. Lo que se llevan, ya no está.
 * figure() y nearest() son puros; create() dibuja y atiende. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(root, node ? require('./fh-mundo-cosas.js') : root.FHMundoCosas, node ? require('./fh-mundo-forja.js') : root.FHMundoForja, node ? require('./fh-mundo-rutina.js') : root.FHMundoRutina, node ? require('./fh-mundo-hogar.js') : root.FHMundoHogar));
  if (node) module.exports = api;
  root.FHMundoTienda = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root, C, Forja, Rutina, Hogar) {
  'use strict';
  const {PI, sin, cos, hypot, abs, min, max, floor} = Math, {lathe, slab, stick, put, wedge} = C, {GOODS, coins} = Rutina;
  const roll = (r, l, cell, tint, more) => put([lathe([[0, 0, cell], [r, .001, cell], [r, l], [r, l + .001, cell], [0, l + .002]].filter((p, i) => i !== 3), {n: 9, turns: 1, tint, ink: [1, 2], ...more})], {roll: PI / 2, x: l / 2, y: r});
  // Cada producto, del tamaño que tiene. Apoyado en y = 0 y viendo hacia +z.
  const FIG = {
    pan: () => C.goods('hogaza'), pastel: () => [lathe([[.10, 0, 'barro'], [.125, .05], [.13, .055, 'pan'], [.09, .10], [0, .115]], {n: 11, turns: 1, ink: [1]}), ...[0, 1, 2].map(i => slab(.05, .008, .012, 'corte', {at: [0, .104, 0], yaw: i * PI / 3, tint: '#8a5a30', ink: false}))], fruta: () => C.goods('canasta:0'), verdura: () => [...put(C.goods('col'), {x: -.07}), ...put(C.goods('col'), {x: .09, z: .04, size: .85})],
    queso: () => C.goods('queso'), huevos: () => [...C.basket(null, .15), lathe([[.13, .10, 'heno'], [0, .12]], {n: 8, turns: 1, ink: []}), ...[[0, 0], [.06, .03], [-.06, .02], [.02, -.06], [-.03, .07], [-.05, -.05]].map(([x, z]) => put([lathe([[0, 0, 'costal'], [.026, .018], [.022, .044], [0, .06]], {n: 7, turns: 1, tint: '#fff4e2', ink: []})], {x, y: .115, z})).flat()],
    pescado: () => [...put(C.fish(.34), {x: -.17, y: .05, yaw: PI / 2}), slab(.42, .015, .2, 'tapa')], carne: () => [lathe([[.05, .02, 'pintada'], [.10, .05], [.095, .12], [.05, .16], [0, .165]], {n: 9, turns: 1, tint: '#b8503f'}), ...put([stick([0, 0, 0], [0, .16, 0], .03, 'costal')], {y: .11, x: .04, roll: -.9}), slab(.32, .015, .22, 'tapa')],
    cerveza: () => [lathe([[.055, 0, 'cubeta'], [.06, .02], [.056, .13], [.06, .15], [.052, .15, 'costal'], [.035, .175], [0, .18]], {n: 9, turns: 1, ink: [0, 3]}), stick([.055, .04, 0], [.095, .06, 0], .018), stick([.095, .055, 0], [.095, .12, 0], .018), stick([.095, .115, 0], [.055, .13, 0], .018)], vino: () => put(Forja.tool('jarra'), {y: 0}).length ? stand(Forja.tool('jarra')) : [], comida: () => [lathe([[.07, 0, 'barro'], [.13, .035], [.135, .05], [.115, .048], [.10, .035, 'calabaza'], [0, .05]], {n: 11, turns: 1, ink: [1]}), ...put(C.goods('hogaza'), {x: .19, size: .6})],
    cuarto: () => [lathe([[.045, .012, 'laton'], [.045, .024, 'laton'], [0, .024]], {n: 9, turns: 1}), slab(.022, .014, .15, 'laton', {at: [0, .012, .10]}), slab(.05, .014, .02, 'laton', {at: [.022, .012, .15]}), slab(.05, .014, .02, 'laton', {at: [.022, .012, .115]}), slab(.16, .012, .3, 'cuero', {at: [0, 0, .06]})],
    raciones: () => [...put(C.sack('#d9c29a'), {size: .36}), slab(.12, .05, .08, 'pan', {at: [.15, 0, .04]})], antorcha: () => put([lathe([[.014, 0, 'mango'], [.02, .3], [.04, .33, 'soga'], [.045, .44], [.02, .48], [0, .485]], {n: 7, turns: 1})], {tip: PI / 2 - .16, z: -.22, y: .03}), aceite: () => C.bottle(3, '#e0b25a'), cuerda: () => [0, 1, 2].map(i => lathe([[.075, i * .035, 'soga'], [.125, i * .035 + .008], [.13, i * .035 + .03], [.08, i * .035 + .038]], {n: 12, turns: 3, ink: [1]})),
    mochila: () => [slab(.3, .3, .16, 'cuero', {tint: '#b98a5a'}), slab(.31, .12, .18, 'cuero', {at: [0, .2, 0], tint: '#8f6238'}), ...[-.08, .08].map(x => slab(.03, .16, .02, 'laton', {at: [x, .12, .092]})), ...put(roll(.05, .34, 'tela', '#7a8a5a'), {y: .31})], saco: () => [...roll(.10, .38, 'tela', '#8a7a5c'), ...[-.1, .1].map(x => put([lathe([[.104, 0, 'cuero'], [.104, .03]], {n: 9, turns: 1})], {roll: PI / 2, x: x + .015, y: .1})).flat()],
    farol: () => [slab(.13, .025, .13, 'fierro'), slab(.095, .14, .095, 'laton', {at: [0, .025, 0], tint: '#ffd98a'}), ...[-1, 1].flatMap(a => [-1, 1].map(b => slab(.014, .15, .014, 'fierro', {at: [a * .055, .025, b * .055], ink: false}))), lathe([[.085, .165, 'fierro'], [.03, .215], [0, .22]], {n: 6, turns: 1}), stick([-.03, .215, 0], [0, .27, 0], .01, 'fierro'), stick([.03, .215, 0], [0, .27, 0], .01, 'fierro')],
    pocion: () => C.bottle(0, '#d0483e'), harina: () => put(C.sack('#fff6e4', 'grano'), {size: .4}), sal: () => [lathe([[.07, 0, 'barro'], [.09, .05], [.08, .11], [.07, .11, 'costal'], [0, .15]], {n: 9, turns: 1, tint: '#f4f6fa'})], cera: () => [[-.06, 0, .17], [0, .03, .21], [.06, -.01, .14]].map(([x, z, h]) => put([lathe([[.02, 0, 'costal'], [.019, h], [.004, h + .004, 'fierro'], [0, h + .025]], {n: 7, turns: 1, tint: '#fff2cf'})], {x, z})).flat(),
    ceramica: () => C.jug(.42), hierbas: () => put([lathe([[.012, 0, 'soga'], [.03, .12], [.075, .24, 'hojas'], [.06, .32], [0, .35]], {n: 8, turns: 1})], {tip: PI / 2 - .2, z: -.16, y: .03}), tejidos: () => [...put(roll(.05, .32, 'tela', '#7fb0cf'), {z: -.05}), ...put(roll(.05, .32, 'tela', '#b9574c'), {z: .055}), ...put(roll(.05, .32, 'tela', '#79b46a'), {y: .085})],
    daga: () => lay([wedge(.030, .012, .006, .004, .2), slab(.09, .018, .018, 'laton', {at: [0, -.009, -.012]}), stick([0, 0, -.02], [0, 0, -.12], .022, 'cuero')], .02), espada: () => lay([wedge(.042, .014, .012, .005, .46), slab(.15, .022, .024, 'laton', {at: [0, -.011, -.016]}), stick([0, 0, -.03], [0, 0, -.16], .026, 'cuero'), ...put([lathe([[0, 0, 'laton'], [.024, .012], [.024, .03], [0, .042]], {n: 7, turns: 1})], {tip: -PI / 2, z: -.155})], .025),
    martillo: () => put(Forja.tool('martillo'), {tip: PI / 2, y: .05, z: -.06}), clavos: () => [slab(.2, .06, .14, 'caja'), ...[-.06, -.02, .02, .06].map((x, i) => stick([x, .06, -.03 + (i % 2) * .05], [x + .02, .13, .02 - (i % 2) * .05], .012, 'fierro'))], flechas: () => [lathe([[.045, 0, 'cuero'], [.055, .24], [.05, .24, 'cuero'], [0, .2]], {n: 8, turns: 1}), ...[[-.02, 0], [.02, .015], [0, -.022], [.01, .03]].map(([x, z]) => stick([x, .1, z], [x * 1.7, .36, z * 1.7], .01, 'mango')), ...[[-.034, 0], [.034, .025], [0, -.037]].map(([x, z]) => slab(.03, .07, .006, 'costal', {at: [x, .3, z], tint: '#e8604a', ink: false}))]
  };
  const lay = (l, y) => put(l, {y, z: 0}), stand = l => { const y = min(...l.map(s => s.lo[1])); return put(l, {y: -y}); };
  function figure(good) { const f = FIG[good]; return f ? f() : C.goods('caja'); }
  // Lo que se ve de cada producto: se reparte lo que queda entre sus lugares, primero uno en cada uno.
  function shown(slots, stock) { const seen = {}, out = [], most = max(0, ...slots.map(s => s.units.length)); for (let k = 0; k < most; k++) for (const s of slots) if (k < s.units.length) { const n = seen[s.good] = (seen[s.good] || 0) + 1; if (n <= (stock[s.good] || 0)) out.push({slot: s, k, at: s.units[k]}); } return out; }
  // Lo que se tiene enfrente: de lo que hay a la mano, lo que está más de frente. keep: lo que ya se miraba, para que no brinque.
  function nearest(list, pos, yaw, keep = null) { let best = null, top = .62; for (const u of list) { const dx = u.at[0] - pos[0], dz = u.at[2] - pos[2], d = hypot(dx, dz); if (d > 1.65 || d < .12 || abs(u.at[1] - pos[1] - .9) > 1.4) continue; const f = (dx * sin(yaw) + dz * cos(yaw)) / d, k = f - d * .12 + (keep && keep.slot === u.slot ? .05 : 0); if (f > .7 && k > top) { best = {...u, f, d}; top = k; } } return best; }

  function create({THREE, view, place, market, hogar, people, el, hud, drawer, say, stow, h}) {
    const shops = {}, tag = el('button', 'm-price'); tag.type = 'button'; tag.hidden = true; tag.tabIndex = -1; tag.onclick = () => choose(); hud.append(tag); let focus = null, held = null, open = null, spin = 0, wait = 0;
    for (const s of place.slots || []) if (market?.shops[s.shop]) (shops[s.shop] ||= {id: s.shop, slots: [], list: [], key: '', node: null}).slots.push(s);
    const minds = id => people.find(p => p.shop === id && p.w && p.mind), seller = id => { const p = minds(id); return p && p.mind.selling ? p : null; };
    // Un puesto en la calle se levanta al irse quien lo atiende; adentro, la mercancía se queda.
    const out = s => s.slots.some(q => q.house) || !!people.find(p => p.shop === s.id && (p.mind?.selling || p.day && Rutina.at(p.day, h.minutes()).sells));
    const near = (at, far) => { const p = h.me().pos; return hypot(at[0] - p[0], at[1] - p[2]) < far; };
    function draw(o, list) { if (o.node) { view.unmodel(o.node); o.node = null; } if (list.length) { o.node = view.model(list); o.node.traverse(m => { m.frustumCulled = true; }); } }
    function stock(s) {
      const nearBy = s.slots.some(q => near(q.at, 34)), live = nearBy && out(s), hide = held && held.shop === s.id ? held.key : '', key = live ? JSON.stringify(market.shops[s.id].stock) + hide : 'no'; if (key === s.key) return; s.key = key; s.list = live ? shown(s.slots, market.shops[s.id].stock) : [];
      draw(s, s.list.filter(u => !held || held.slot !== u.slot || held.k !== u.k).flatMap(u => put(figure(u.slot.good), {x: u.at[0], y: u.at[1], z: u.at[2], yaw: u.slot.yaw + sin(u.at[0] * 7 + u.k * 3) * .12})));
    }
    // La casa: el agua de la tinaja a su nivel, la cubeta junto a ella (si nadie la trae) y la comida, cada cosa donde se guarda.
    const homes = (place.homes || []).map(o => ({...o, node: null, key: ''}));
    function keepHouse(o) {
      const on = near(o.vat.at, 16) && place.within(h.me().pos[0], h.me().pos[2], h.me().pos[1] + .5) === o.house, H = hogar.homes[o.id], key = on ? Math.round(H.agua / 2) + '·' + H.fuera + '·' + H.comida.map(f => f.good + (f.sal ? '+' : '')).join() : 'no'; if (key === o.key) return; o.key = key; if (!on) return draw(o, []);
      const list = [], V = o.vat, k = hogar.level(o.id); if (k > .02) list.push(...put([lathe([[.246, 0, 'tela'], [0, .001]], {n: 13, turns: 1, tint: '#4fb4cc', ink: []})], {x: V.at[0], y: V.y + .13 + .5 * k, z: V.at[1]}));
      const away = [o.house.center[0] - V.at[0], o.house.center[1] - V.at[1]], side = abs(away[0]) > abs(away[1]) ? [0, Math.sign(away[1]) || 1] : [Math.sign(away[0]) || 1, 0]; if (!H.fuera) list.push(...put(C.bucket(null), {x: V.at[0] + side[0] * .56, y: V.y, z: V.at[1] + side[1] * .56, yaw: 1}));
      const used = {arriba: 0, medio: 0, abajo: 0, cuelga: 0}, L = o.larder; for (const f of L ? H.comida : []) { const G = Hogar.GUARDA[f.good]; let row = G.en; if (used[row] >= 4) row = ['medio', 'arriba', 'abajo'].find(r => used[r] < 4); if (!row) continue; const p = L[row][used[row]++]; if (row === 'cuelga') list.push(...hang(f, p, L.yaw)); else list.push(...put(figure(f.good), {x: p[0], y: p[1], z: p[2], yaw: L.yaw + sin(p[0] * 9) * .2, size: .92})); }
      draw(o, list);
    }
    // Colgado de un gancho; lo salado se ve blanco de sal.
    function hang(f, p, yaw) { const pale = f.sal ? '#f4ece0' : '#ffffff', y = p[1]; return [...(f.good === 'pescado' ? put(C.fish(.3).map(s => ({...s, tint: pale})), {tip: PI / 2, x: p[0], y: y - .10, z: p[2], yaw}) : put([lathe([[.02, 0, 'mango'], [.03, .05, 'pintada'], [.075, .15], [.07, .24], [.02, .3]], {n: 8, turns: 1, tint: f.sal ? '#c98a78' : '#b8503f'})], {roll: PI, x: p[0], y: y - .06, z: p[2], yaw})), stick([p[0], y - .11, p[2]], [p[0], y + .01, p[2]], .012, 'soga', {ink: false})]; }

    // ---- escoger
    const today = () => floor(h.stamp() / 1440), rate = p => h.bare() ? 1.2 : p?.deal && p.deal.day === today() ? p.deal.k : 1;
    function label(u) { const g = GOODS[u.slot.good], p = seller(u.slot.shop); return [g.name, `${coins(market.price(u.slot.good, rate(p)))}`]; }
    function lift(u) { const was = held; if (was?.node) view.unmodel(was.node); held = u ? {slot: u.slot, k: u.k, at: u.at, shop: u.slot.shop, key: '#' + u.slot.units[u.k].join(), node: view.model(put(figure(u.slot.good), {size: 1.12}))} : null; for (const s of [was?.shop, held?.shop]) if (s && shops[s]) stock(shops[s]); if (u) { const [a, b] = label(u); tag.replaceChildren(el('strong', '', a), el('span', '', b)); tag.setAttribute('aria-label', `Elegir: ${a}, ${b}`); } }
    const tell = (p, what, o, secs = 9) => { const t = h.trato().charla.sell(p, what, o); h.trato().bubble(p, t, secs); p.b.feel(what === 'vende' ? 'feliz' : what === 'nofia' ? 'triste' : 'calma', 1); return t; };
    function shut(word = false) { if (!open) return; const p = open.p; open = null; drawer.hidden = true; drawer.classList.remove('talk'); if (word && p) tell(p, 'adios', {}, 4); }
    function choose() {
      if (!focus) return; const s = focus.slot, g = GOODS[s.good], p = seller(s.shop); if (!p) { const q = minds(s.shop); return say(q ? `Nadie atiende ahora. ${opens(q)}` : 'Nadie atiende ahora.', 'ya', {short: 'Nadie atiende'}); }
      open = {slot: s, p, u: focus}; aim(); p.chat = 6; h.turnTo(focus.at); const k = rate(p), o = {thing: g.name, price: coins(market.price(s.good, k)), left: market.shops[s.shop].stock[s.good], k}; show(tell(p, 'mira', o));
    }
    // La cámara se asoma por encima del hombro para ver bien lo que se escoge, y al cerrar vuelve a donde estaba.
    let peep = null; const wrap = a => Math.atan2(sin(a), cos(a));
    function aim() { const c = h.cam, back = h.me().yaw + PI, off = wrap(c.yaw - back); peep ||= {yaw: c.yaw, pitch: c.pitch, far: c.far}; Object.assign(peep, {to: back + (off < 0 ? -.72 : .72), up: .42, near: 2.7, live: true, t: 0}); }
    function glide(dt) { if (!peep) return; const c = h.cam, k = min(1, dt * 5), on = !!open; if (!on && peep.live) { peep.live = false; peep.t = 0; } peep.t += dt; if (peep.t > .9) { if (!on) peep = null; return; } c.yaw += wrap((on ? peep.to : peep.yaw) - c.yaw) * k; c.pitch += ((on ? peep.up : peep.pitch) - c.pitch) * k; c.far += ((on ? peep.near : peep.far) - c.far) * k; }
    // A qué hora vuelve a atender, según su día.
    function opens(p) { const m = h.minutes(), l = (p.day || []).filter(e => e.sells), e = l.find(e => e.at > m) || l[0]; return e ? `Vuelve a las ${floor(e.at / 60)}:${String(e.at % 60).padStart(2, '0')}.` : ''; }
    function show(text) {
      const {slot: s, p} = open, g = GOODS[s.good], T = h.trato(), k = rate(p), c = market.price(s.good, k), n = market.shops[s.shop].stock[s.good] || 0, head = el('header'), x = el('button', '', '✕'), words = el('p', 'm-words', `«${text}»`), row = el('div', 'm-row'), add = (t, f, cls = '') => { const b = el('button', cls, t); b.type = 'button'; b.onclick = f; row.append(b); return b; }; x.type = 'button'; x.setAttribute('aria-label', 'Dejarlo en su lugar'); x.onclick = () => shut(true); head.append(el('h2', '', g.name), x); words.setAttribute('role', 'status');
      if (n > 0) { const b = add(g.sleep ? `Tomar el cuarto · ${coins(c)}` : `Llevar · ${coins(c)}`, () => buy(1), 'main'); if (!g.now && c <= 50 && n >= 5) add(`Llevar 5 · ${coins(c * 5)}`, () => buy(5)); void b; } add(`Platicar con ${T.label(p).toLowerCase() === T.label(p) ? T.label(p) : T.book[p.id] === 'trato' ? T.label(p) : (p.fem ? 'la ' : 'el ') + T.label(p).toLowerCase()}`, () => { shut(); T.talk(p); }); add('Dejar', () => shut(true));
      drawer.className = 'm-panel talk'; drawer.setAttribute('aria-label', g.name); drawer.replaceChildren(head, words, el('p', 'm-help', `${n > 0 ? n === 1 ? 'Queda uno' : `Quedan ${n}` : 'Ya no queda'} · Traes ${coins(market.purse)}${k < 1 ? ' · Con rebaja' : k > 1 ? ' · Más caro: traes el arma en la mano' : ''}`), row); drawer.hidden = false; (row.querySelector('.main') || x).focus({preventScroll: true});
    }
    function buy(n) {
      const {slot: s, p} = open, g = GOODS[s.good], k = rate(p), c = market.price(s.good, k); if (market.purse < c * n) return show(tell(p, 'nofia', {price: coins(c * n)})); let got = 0; while (got < n && market.buy(s.shop, s.good, k).ok) got++; if (!got) return show(tell(p, 'mira', {thing: g.name, price: coins(c), k})); stow(); h.action(); if (g.sleep) { shut(); return h.lodge(p); }
      say(`${g.now ? 'Te sirven' : 'Llevas'}: ${g.name.toLowerCase()}${got > 1 ? ' ×' + got : ''}, ${coins(c * got)}.`, 'good', {short: g.name + (got > 1 ? ' ×' + got : '')}); const t = tell(p, 'vende'); stock(shops[s.shop]); const next = shops[s.shop].list.find(u => u.slot === s) || shops[s.shop].list.find(u => u.slot.good === s.good); if (next) lift(next); else lift(null); show(t);
    }

    // ---- la despensa de alguien: se mira, no se toca
    const larder = () => { const m = h.me(), H = place.within(m.pos[0], m.pos[2], m.pos[1] + .5); if (!H) return null; const o = homes.find(v => v.house === H); if (!o) return null; for (const [what, v] of [['tinaja', o.vat], ['despensa', o.larder]]) { if (!v) continue; const dx = v.at[0] - m.pos[0], dz = v.at[1] - m.pos[2], d = hypot(dx, dz); if (d < 1.35 && abs(v.y - m.pos[1]) < .8 && (dx * sin(m.yaw) + dz * cos(m.yaw)) / (d || 1) > .75) return {o, what}; } return null; };
    function peek(v) { const id = v.o.id; if (v.what === 'tinaja') return say(`La tinaja está ${hogar.say(id)}.${hogar.homes[id].fuera ? ' Alguien fue por agua.' : ''}`, '', {short: `Tinaja ${hogar.say(id)}`}); const l = hogar.list(id, h.stamp()); if (!l.length) return say('La despensa está vacía.'); const one = f => `${GOODS[f.good].name.toLowerCase()}${f.n > 1 ? ' ×' + f.n : ''}: ${f.sal ? 'en sal, ' : ''}${f.como}; ${f.dias < 1 ? 'hoy se pasa' : f.dias === 1 ? 'aguanta un día' : `aguanta ${f.dias} días`}`; open = null; const head = el('header'), x = el('button', '', '✕'), u = el('ul', 'm-can'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = () => { drawer.hidden = true; }; head.append(el('h2', '', 'Despensa'), x); for (const f of l) { const t = one(f); u.append(el('li', '', t[0].toUpperCase() + t.slice(1) + '.')); } drawer.className = 'm-panel talk'; drawer.setAttribute('aria-label', 'Despensa'); drawer.replaceChildren(head, u); drawer.hidden = false; x.focus({preventScroll: true}); }

    function step(dt) {
      const m = h.me(); if (!m) return; glide(dt); if ((wait -= dt) <= 0) { wait = .25; for (const id in shops) stock(shops[id]); if (hogar) for (const o of homes) keepHouse(o); }
      if (open) { const far = hypot(open.u.at[0] - m.pos[0], open.u.at[2] - m.pos[2]); if (drawer.hidden) { open = null; } else if (far > 2.1 || m.mode !== 'ground' || open.p.mind.chasing) shut(true); else open.p.chat = max(open.p.chat, 1.5); }
      let best = null; if (open) best = focus; else if (m.mode === 'ground' && m.speed < 2.6 && !m.task && m.prone <= 0) { const inside = place.within(m.pos[0], m.pos[2], m.pos[1] + .5); for (const id in shops) if (shops[id].list.length) { const u = nearest(shops[id].list.filter(u => (u.slot.house || null) === inside && u.k === shops[id].list.filter(q => q.slot === u.slot)[0].k), m.pos, m.yaw, focus); if (u && (!best || u.f - u.d * .12 > best.f - best.d * .12)) best = u; } }
      if (best?.slot !== held?.slot || !!best !== !!held) lift(best); focus = best; if (held?.node) { spin += dt; const n = held.node; n.position.set(held.at[0], held.at[1] + .045 + sin(spin * 2.6) * .012, held.at[2]); n.rotation.y = held.slot.yaw + sin(spin * .9) * .5; }
    }
    // El letrerito del precio, sobre lo que se mira.
    function pinned(pin, W, H) { pin(tag, held ? [held.at[0], held.at[1] + .42, held.at[2]] : [0, 0, 0], !!held && !open, W, H); }
    // Con quien atiende enfrente, gana el que esté más de frente: la persona o la cosa.
    const wins = p => { if (!focus) return false; if (!p) return true; const m = h.me(), dx = p.w.pos[0] - m.pos[0], dz = p.w.pos[2] - m.pos[2]; return focus.f >= (dx * sin(m.yaw) + dz * cos(m.yaw)) / (hypot(dx, dz) || 1) - .01; };
    return {step, choose, pinned, wins, buy, larder, peek, shops, homes, get focus() { return focus; }, get open() { return open; }, close: () => shut()};
  }
  return {create, figure, shown, nearest, FIG};
});
