/* Lumen · mundo sin cuadrícula — las herramientas en escena: lo que cada quien trae en las manos, lo que salta al trabajar y el hilo de la caña.
 * El cuerpo (fh-mundo-cuerpo) dice dónde quedó la mano; aquí solo se pone la pieza ahí, para que nunca flote. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(...(typeof module === 'object' && module.exports ? [require('./fh-mundo-oficios.js'), require('./fh-mundo-cosas.js')] : [root.FHMundoOficios, root.FHMundoCosas])));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoFaena = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (O, C) {
  'use strict';
  const {min, max, sin, hypot, PI} = Math, UP = [0, 1, 0];
  // Lo que salta al pegar: color de las motas, cuántas y si levanta polvo.
  const FX = {tierra: ['#7a5430', 9, 2.3, .13], pasto: ['#8fb04a', 10, 2.2, .14], paja: ['#e0bd58', 9, 1.8, .15], semilla: ['#e8d48a', 8, 1.7, .05], astillas: ['#d2a468', 11, 3.4, .13], piedra: ['#b8b0a4', 9, 3.6, .11], polvo: ['#b9a684', 3, .9, .09], agua: ['#8fdcec', 5, .8, .09], cerveza: ['#e8b04a', 4, .5, .06], brasas: ['#ffb04a', 7, 2.0, .07], golpe: ['#e8e0cc', 0, 0, 0]};
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
  function create({THREE, view, fx, place}) {
    const held = new Map(), far = 26, up = new THREE.Vector3();
    const node = (list) => { const o = view.model(list); o.visible = false; return o; };
    function drop(h, k) { if (h[k]) { view.unmodel(h[k].o); h[k] = null; } }
    function set(h, k, key, make, p, q, size) { if (h[k]?.key !== key) { drop(h, k); h[k] = {key, o: node(make())}; } const o = h[k].o; o.visible = size > .02; o.position.set(...p); o.quaternion.set(...q); o.scale.setScalar(max(.001, size)); }
    // El hilo: del puntero de la caña al flotador, con su comba.
    function thread(h) { if (h.line) return h.line; const n = 10, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const o = new THREE.Line(g, new THREE.LineBasicMaterial({color: 0xf4efe0, transparent: true, opacity: .85})); o.frustumCulled = false; view.scene.add(o); return h.line = {o, n}; }
    function cut(h) { if (h.line) { h.line.o.geometry.dispose(); h.line.o.material.dispose(); view.scene.remove(h.line.o); h.line = null; } drop(h, 'float'); drop(h, 'catch'); h.wet = false; h.spot = null; }
    function fishing(h, w, A, t) {
      const r = A.raw; if (A.name !== 'cana' || r?.line === undefined || A.show < .9) { if (h.line) cut(h); return; } if (!h.spot) { const s = O.site(place, w.pos, w.yaw, 'agua'); if (!s) return; h.spot = s.at; } const S = h.spot, T = A.tip, hang = [T[0], T[1] - .55, T[2]], k = r.line, y = place.space.water(S[0], S[2]), arc = sin(k * PI) * (r.catch ? .5 : 1.4), bob = k >= 1 ? sin(t * 2.1) * .015 - (r.bite ? .09 * max(0, sin(t * 15)) : 0) : 0, p = [hang[0] + (S[0] - hang[0]) * k, hang[1] + (y - hang[1]) * k + arc + bob, hang[2] + (S[2] - hang[2]) * k];
      if (k >= 1 && !h.wet) { h.wet = true; view.water.splash(S[0], y, S[2], .16); } else if (h.wet && r.catch) { h.wet = false; view.water.splash(S[0], y, S[2], .42); } if (k >= 1 && Math.random() < (r.bite ? .12 : .012)) view.water.ripple(S[0], S[2], r.bite ? .5 : .25);
      set(h, 'float', 'flota', () => [C.lathe([[0, -.05, 'tela'], [.035, -.015], [.038, .01, 'pintada'], [.012, .045], [0, .09]], {n: 7, turns: 1, tint: '#e8604a'})], p, [0, 0, 0, 1], 1); const got = r.catch && w.lure !== false; if (got) { const a = sin(t * 11) * .5; set(h, 'catch', 'pez', () => C.put(C.fish(.34), {tip: -PI / 2, y: 0}), [p[0], p[1] - .06, p[2]], [0, sin(a / 2), 0, Math.cos(a / 2)], 1); } else if (h.catch) h.catch.o.visible = false;
      const L = thread(h), a = L.o.geometry.attributes.position, sag = k >= 1 && !r.catch ? .22 : .06; for (let i = 0; i < L.n; i++) { const u = i / (L.n - 1); a.setXYZ(i, T[0] + (p[0] - T[0]) * u, T[1] + (p[1] + .06 - T[1]) * u - sin(u * PI) * sag, T[2] + (p[2] - T[2]) * u); } a.needsUpdate = true; L.o.visible = true;
    }
    function hit(kind, p) { if (kind === 'golpe') return; if (kind === 'chispas') return fx.chips(p, [1, .72, .25], 14, {speed: 3.4, size: .09, glow: .9}); if (kind === 'vapor') return fx.smoke(p, 'golpe', 5, {size: .17, rise: 1.5, alpha: .34, tone: [.92, .95, .97]}); const f = FX[kind]; if (!f) return; fx.chips(p, hex(f[0]), f[1], {speed: f[2], size: f[3]}); if (['tierra', 'polvo'].includes(kind)) fx.smoke(p, 'golpe', kind === 'polvo' ? 2 : 1, {size: .28, rise: .4, alpha: .35, tone: hex('#c2a77c')}); }
    /* Cada cuadro, después de acomodar el cuerpo. shown: si a esa persona se le ve. */
    // Tarima plegable de madera. La altura sigue la subida de los pies.
    function platform() {
      const wood = (x,y,z,a,b,c,tint) => C.slab(a,b,c,'mango',{at:[x,y,z],tint});
      const pieces = [];
      for (const m of [-1,1]) {
        pieces.push(wood(0,.85,m*.099,.50,.15,.194,'#b07a46'));
        pieces.push(wood(m*.185,0,0,.065,.85,.33,'#765036'));
        pieces.push(wood(0,.55,m*.13,.41,.15,.04,'#885933'));
      }
      return pieces;
    }
    // El objeto pertenece al taller. Su visibilidad no depende de que el operario tenga herramienta.
    const stands = (place?.stands || []).map(s => ({s,o:node(platform())}));
    function drawStands(player) {
      for (const {s,o} of stands) {
        const w = s.owner, b = w?.bench;
        const carry = w?.carryStand === s;
        const focus = carry ? w.pos : s.at;
        if (hypot(focus[0]-player.pos[0],focus[2]-player.pos[2])>40) { o.visible = false; continue; }
        let mix = carry ? 1 : 0, at = s.at;
        if (b?.stage && b.pause) {
          const t = min(1,b.pause/.24);
          mix = b.stage === 'fetch' ? t : 1-t;
          if (b.stage === 'return') at = s.home;
          if (b.stage === 'bring') at = b.base;
        }
        o.visible = true; o.rotation.y = mix ? w.yaw : s.yaw;
        o.position.set(...at);
        if (mix) {
          const d = w.height*.205;
          o.position.lerp(up.set(w.pos[0]+sin(w.yaw)*d,w.pos[1]+w.height*.54-.08,w.pos[2]+Math.cos(w.yaw)*d),mix);
        }
        o.scale.y = b?.placed && !b.stage ? .16+(s.h-.16)*b.k : .16;
      }
    }
    function step(key, w, shown, dt, t) {
      if (key === 'yo') drawStands(w);
      const A = w.carryStand || w.bench?.stage ? null : w.toolAt; let h = held.get(key);
      if (!A || !shown) { if (h) { for (const k of ['a', 'b', 'float', 'catch']) if (h[k]) h[k].o.visible = false; if (h.line) h.line.o.visible = false; if (!A) clear(key); } w.struck = w.pours = null; return; } if (!h) held.set(key, h = {});
      const r = A.raw || {}, T = O.TOOLS[A.name], none = r.bare || r.empty || w.hollow && !r.full && A.name === 'cubeta', kind = A.name + (none ? '-' : ''); set(h, 'a', kind, () => T.make(none ? false : undefined), A.p, A.q, A.k * A.show); if (A.two) set(h, 'b', A.two.name, () => O.TOOLS[A.two.name].make(), A.two.p, A.two.q, A.k * A.show); else if (h.b) h.b.o.visible = false;
      fishing(h, w, A, t); if (w.struck) { hit(w.struck.fx, w.struck.at); w.struck = null; } if (w.pours) { h.drip = (h.drip || 0) - dt; if (h.drip <= 0) { h.drip = .05; const p = w.pours.at; if (w.pours.fx === 'chispas') { h.drip = .12; fx.chips(p, [1, .75, .3], 3, {speed: 2.6, size: .05, glow: .7}); } else { const f = FX[w.pours.fx]; fx.chips(p, hex(f[0]), 2, {speed: .35, size: f[3], down: true}); } } }
    }
    function clear(key) { const h = held.get(key); if (!h) return; drop(h, 'a'); drop(h, 'b'); cut(h); held.delete(key); }
    return {step, clear, hit, held, dispose() { for (const {o} of stands) view.unmodel(o); for (const k of [...held.keys()]) clear(k); }};
  }
  /* El jugador y sus herramientas: tomarlas de una percha, trabajar donde se puede y, si hace falta, pegar con ellas.
   * h da lo que hay alrededor: me(), sheet(), hero(), roll(), aim(), market, trato, sky, say, drawer, el, stow(). */
  // Medir desde el torso. La tolerancia final deja tocar el frente de la propia percha.
  function interaction(space, m, at, person = false) {
    const dx = at[0] - m.pos[0], dz = at[2] - m.pos[2], dy = at[1] - m.pos[1];
    const d = hypot(dx, dz), range = person ? 3 : 2.5;
    if (hypot(d, dy) > range || Math.abs(dy) > 1.25) return Infinity;
    const facing = (dx * sin(m.yaw) + dz * Math.cos(m.yaw)) / (d || 1);
    if (person && d > .65 && facing < .3) return Infinity;
    const y = m.pos[1] + (m.height || 1.7) * .8, rise = at[1] + (person ? 1.32 : 1.05) - y;
    const length = hypot(d, rise), margin = person ? .05 : .28;
    if (length > margin && space.ray([m.pos[0], y, m.pos[2]], [dx / length, rise / length, dz / length], length - margin)) return Infinity;
    return d + (person ? .65 * (1 - facing) : 0);
  }
  function labor({view, place, say, el, hud, more, drawer, market, stow, sky, fx, h}) {
    const carry = el('button','m-job');
    
    carry.type = 'button'; carry.hidden = true; more.prepend(carry);
    function moveStand() {
      const w = h.me();
      if (!w || job || w.bench || w.mode !== 'ground') return;
      if (!O.moveStand(w,place)) say(w.carryStand ? 'Busca suelo libre delante de ti.' : 'Acércate a una tarima libre.');
    }
    carry.onclick = moveStand;
    const btn = el('button', 'm-job'); btn.type = 'button'; btn.hidden = true; more.prepend(btn); let job = null, duel = null, rack = null, offer = null, home = null, shown = '', blow = 0, lands = 0, serial = 0;
    const mod = v => Math.floor(((v ?? 10) - 10) / 2), sign = v => (v < 0 ? '−' : '+') + Math.abs(v), busy = () => !!job || !!duel, dice = (id) => { const w = O.weapon(id); return w ? `${w.improvised ? 'Improvisada, ' : ''}${w.dice} de daño ${w.kind}` : 'No sirve para pelear'; };
    const near = () => {
      const m = h.me();
      let best = null, score = Infinity;
      for (const r of place.racks) {
        const d = interaction(place.space, m, [r.x, r.y, r.z]);
        if (d < score) { score = d; best = r; }
      }
      return best;
    };
    function take(id, r) { const m = h.me(); if (m.tool) back(); m.tool = id; m.hollow = id === 'cubeta'; home = r; if (r) view.util(r.id + ':' + id, true); drawer.hidden = true; if (m.armed && m.drawn && !m.armed.focus) m.sheathe?.(); say(`Tomas: ${O.TOOLS[id].name.toLowerCase()}. ${O.TOOLS[id].use}`); }
    function back() { const m = h.me(); letGo(); if (!m.tool) return; stop(); m.hollow = false; if (home) view.util(home.id + ':' + m.tool, false); m.tool = null; home = null; }
    function open(r) {
      const m = h.me(), head = el('header'), x = el('button', '', '✕'), list = el('div', 'm-goods'); drawer.hidden = false; drawer.className = 'm-panel'; drawer.setAttribute('aria-label', 'Herramientas'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = () => { drawer.hidden = true; }; head.append(el('h2', '', 'Herramientas'), x);
      for (const id of new Set(r.holds)) { const n = el('div'), t = el('span'), b = el('button', '', m.tool === id ? 'Dejar' : 'Tomar'); b.type = 'button'; b.setAttribute('aria-label', `${b.textContent}: ${O.TOOLS[id].name}`); t.append(el('strong', '', O.TOOLS[id].name), el('small', '', `${O.TOOLS[id].use} ${dice(id)}.`)); b.onclick = () => { if (m.tool === id) { back(); drawer.hidden = true; } else if (Number.isFinite(interaction(place.space, m, [r.x, r.y, r.z]))) take(id, r); else drawer.hidden = true; }; n.append(t, b); list.append(n); }
      const extra = m.tool && !r.holds.includes(m.tool) ? [(() => { const b = el('button', '', `Dejar aquí: ${O.TOOLS[m.tool].name.toLowerCase()}`); b.type = 'button'; b.onclick = () => { back(); drawer.hidden = true; }; return b; })()] : []; drawer.replaceChildren(head, el('p', 'm-help', 'Una herramienta también golpea. Si no es un arma del manual cuenta como improvisada: 1d4 y sin bono de competencia.'), list, ...extra); x.focus();
    }
    /* Agua, con las manos: en un pozo se baja la cubeta con la soga; en una fuente o un río se hunde la que se trae; frente a una tinaja se vacía.
     * Sin cubeta propia, lo que sale del pozo se bebe. */
    let water = null; const holds = () => h.me().tool === 'cubeta', homeOf = () => { const m = h.me(); for (const o of place.homes || []) { const s = place.spots[o.id + '.agua']; if (s && hypot(m.pos[0] - s.at[0], m.pos[2] - s.at[1]) < 1.2 && Math.abs(m.pos[1] - s.y) < 1) return o.id; } return null; };
    function source() {
      const m = h.me(); if (!place.pozos || m.mode !== 'ground' || m.prone > 0 || m.carryStand || m.tool && !holds()) return null; const front = (x, z) => ((x - m.pos[0]) * sin(m.yaw) + (z - m.pos[2]) * Math.cos(m.yaw)) / (hypot(x - m.pos[0], z - m.pos[2]) || 1) > .5, full = holds() && !m.hollow;
      if (!m.tool) { const u = place.marcha?.near(m.pos); if (u) return {...u, do: 'mueve'}; } const A = place.arado; if (!m.tool && A && !A.who && !A.field.done) { const q = A.stand; if (hypot(q.x - m.pos[0], q.z - m.pos[2]) < 1.1 && Math.abs(q.y - m.pos[1]) < .6) return {act: 'Arar', do: 'ara'}; }
      if (full) { const id = homeOf(); return id && h.hogar?.() ? {act: 'Vaciar', do: 'vacia', id} : null; } const w = place.pozos.near(m.pos[0], m.pos[2], 1.85); if (w && Math.abs(w.y - m.pos[1]) < .6 && front(w.x, w.z)) return {act: 'Sacar agua', do: 'saca', w};
      if (!holds()) return null; const f = (place.pools || []).find(p => ['fuente', 'manantial'].includes(p.kind) && hypot(p.x - m.pos[0], p.z - m.pos[2]) < p.r + 1.1 && front(p.x, p.z)); return f || O.site(place, m.pos, m.yaw, 'agua', m.height) ? {act: 'Llenar', do: 'hunde'} : null;
    }
    function fetch(s) {
      const m = h.me(); if (job || water || blow > 0 || m.cast || m.lying) return; if (m.armed && m.draw > 0 && !m.armed.focus) return say('Guarda el arma primero: necesitas las manos.', 'ya', {short: 'Guarda el arma'});
      if (s.do === 'ara') { const q = place.arado.stand; if (m.armed && m.drawn) m.sheathe?.(); m.yaw = q.yaw; m.work = 'ara'; place.arado.begin(m); water = {...s, rows: place.arado.field.rows}; sky.action(); return say('Camina para que el caballo avance.', 'ya', {short: 'Camina para arar'}); }
      if (s.do === 'mueve') { const k = s.uso.kind; if (m.armed && m.drawn) m.sheathe?.(); m.yaw = s.yaw; water = {...s, t: 0, dura: k === 'campana' ? 9 : k === 'rastrillo' ? 3 : 1.6, at: [...m.pos]}; m.work = k === 'campana' || k === 'rastrillo' ? 'saca' : k === 'faro' ? 'aviva' : 'toma'; sky.action(); if (k === 'campana') say(place.marcha.use(s.uso), 'good', {short: 'Campana'}); return; }
      if (s.do === 'saca') { const own = holds(), q = place.pozos.begin(s.w, m, {own}); if (!q) return say('Alguien está sacando agua. Espera tu turno.', 'ya', {short: 'Espera tu turno'}); m.yaw = Math.atan2(s.w.x - m.pos[0], s.w.z - m.pos[2]); if (own) m.tool = null; water = {...s, q, own}; } else water = {...s}; water.t = 0; water.at = [...m.pos]; m.work = s.do; sky.action();
    }
    function letGo() { if (!water) return; const m = h.me(), s = water; water = null; if (s.do === 'ara') place.arado.quit(m); if (s.q) place.pozos.quit(m); if (s.own) m.tool = 'cubeta'; else if (m.tool === 'cuenco') m.tool = null; m.work = null; }
    function draw(dt) {
      const m = h.me(), s = water; s.t = (s.t || 0) + dt; if (s.do === 'ara') { const A = place.arado, n = A.field.rows; if (A.who !== m || m.mode !== 'ground' || m.cast || !m.work) return letGo(); if (n > s.rows) { s.rows = n; say(`Surco ${n} de ${A.track.n}.`, 'good', {short: `Surco ${n} de ${A.track.n}`}); } if (A.field.done) { letGo(); say('El campo queda arado, listo para sembrar.', 'good', {short: 'Campo arado'}); } return; } if (m.mode !== 'ground' || m.speed > .6 || m.cast || m.drawn && !m.armed?.focus || hypot(m.pos[0] - s.at[0], m.pos[2] - s.at[2]) > .4 || !m.work) return letGo();
      if (s.do === 'mueve') { if (s.t > s.dura) { const u = s.uso; letGo(); if (u.kind !== 'campana') say(place.marcha.use(u), 'good', {short: {faro: u.senal ? 'Señal' : 'Faro', molino: 'Molino', rastrillo: 'Rastrillo'}[u.kind]}); } return; }
      if (s.do === 'saca') { if (!s.q.done) { if (!s.q.busy) letGo(); return; } if (s.own) { letGo(); m.hollow = false; return say(`Llenas tu cubeta. El pozo queda ${place.pozos.book.say(s.w)}.`, 'good', {short: 'Cubeta llena'}); } m.tool = 'cuenco'; m.work = 'toma'; s.do = 'toma'; s.t = 0; return; }
      if (s.do === 'toma') { if (s.t > O.MOVES.toma.T + .4) { letGo(); say('Bebes agua fresca.', 'good', {short: 'Agua fresca'}); } return; }
      if (s.t < O.MOVES[s.do].T) { if (s.do === 'vacia' && !s.fed && s.t > O.MOVES.vacia.T * .55) { s.fed = true; h.hogar().pour(s.id); } return; } letGo(); m.hollow = s.do === 'vacia'; say(s.do === 'vacia' ? `Vacías la cubeta. La tinaja queda ${h.hogar().say(s.id)}.` : 'Llenas la cubeta.', 'good', {short: s.do === 'vacia' ? `Tinaja ${h.hogar().say(s.id)}` : 'Cubeta llena'});
    }
    const live = () => sky.tempo === 'vivo' && !!place.spec.city;
    function start() {
      const m = h.me(), J = O.JOBS[m.tool]; if (!J || m.mode !== 'ground' || job || duel || blow > 0 || m.cast) return; if (m.armed && m.draw > 0 && !m.armed.focus) return say('Guarda el arma primero: necesitas las manos.', 'ya', {short: 'Guarda el arma'}); const s = O.site(place, m.pos, m.yaw, J.needs, m.height); if (!s) return say(J.why, 'ya'); if (m.lying || m.prone > 0) return say('Ponte de pie.', 'ya'); const secs = J.work === 'pesca' ? 15.2 : 7;
      if (m.carryStand && (J.work !== 'forja' || m.height*.48 >= .735)) return say('Deja la tarima primero.');
      if (J.work === 'pesca') { m.yaw = Math.atan2(s.at[0] - m.pos[0], s.at[2] - m.pos[2]); const end = () => { duel = null; if (m.work === 'pesca') m.work = null; }; const handle = h.fishing?.({at: s.at, end}); if (!handle) return say('No logras echar la línea al agua.', 'ya'); duel = handle; m.work = 'pesca'; sky.action(); return; }
      if (J.work === 'forja') {
        if (place.stands?.some(t => t.owner && t.owner !== m && t.sites.some(p => hypot(p[0]-s.at[0],p[2]-s.at[2])<1.35))) return say('La fragua está ocupada.');
        const dx = s.at[0] - m.pos[0], dz = s.at[2] - m.pos[2], d = hypot(dx,dz);
        if (!d) return;
        const gap = O.anvilGap(m.height);
        m.approach = [s.at[0]-gap*dx/d, m.pos[1], s.at[2]-gap*dz/d];
        job = {J, s, tool: m.tool, secs, approach: true, t: 0};
        return;
      }
      begin(m, J, s, secs);
    }
    const toolSource = () => home?.id ?? 'propia';
    function begin(m, J, s, secs) {
      if (J.needs) m.yaw = Math.atan2(s.at[0] - m.pos[0], s.at[2] - m.pos[2]); let r = null; if (J.skill) { const d = J.skill === 'survival' && h.track?.() ? Math.max(h.roll(), h.roll()) : h.roll(), g = h.hero(), bonus = J.skill === 'athletics' ? h.sheet().athletics : mod(g.wis) + (g.prof || 2) * (g.survival || 0), wear = market?.toolWear?.(m.tool, toolSource()) >= 60 ? 2 : 0, total = d + bonus - wear; r = {d, bonus: bonus - wear, total, ok: total >= J.dc, great: total >= J.dc + 5}; }
      job = {J, r, t: 0, secs, task: null, at: [...m.pos], yaw: m.yaw}; m.lure = !r || r.ok; m.work = J.work; if (live()) { if (!h.trato().busy('faena', J.takes)) { stop(); return; } job.task = h.trato().tiempo.task(); job.task.secs = secs; job.task.name = J.act; }
    }
    function stop(word) { if (!job) return; const m = h.me(); if (job.task && h.trato().tiempo.task() === job.task) h.trato().tiempo.stop(); job = null; m.approach = null; m.work = null; if (word) say(word); }
    function finish() {
      const {J, r, tool} = job;
      if (market?.wearTool?.(tool, toolSource())) {
        stow();
        if (market.toolWear(tool, toolSource()) === 60) say('La herramienta está gastada. El herrero puede repararla.');
      }
      stop(); if (!r) return say(J.note, 'good'); const roll = `${J.skillName} ${r.total} (${r.d}${sign(r.bonus)}) contra CD ${J.dc}.`; if (!r.ok) return say(`${roll} ${J.fail}`, 'bad', {die: {n: r.total, dc: J.dc, ok: false, name: J.skillName}}); const [good, n] = J.gives[r.great ? 1 : 0], G = root_().FHMundoRutina.GOODS[good]; if (market) { market.bag[good] = (market.bag[good] || 0) + n; stow(); } say(`${roll} ${r.great ? '¡Muy bien! ' : ''}Consigues ${G.name.toLowerCase()}${n > 1 ? ' ×' + n : ''}.${market ? ' Va a tu bolsa: puedes venderlo.' : ''}`, 'good', {short: `${G.name}${n > 1 ? ' ×' + n : ''}`, die: {n: r.total, dc: J.dc, ok: true, name: J.skillName}});
    }
    // Pegar con lo que se trae en la mano.
    function strike() { const m = h.me(), id = m.tool; if (!id || m.armed && m.draw > 0 && !m.armed.focus) return false; if (m.mode !== 'ground' || blow > 0) return true; if (job) stop(); if (!O.weapon(id)) { say(`Con eso no le haces nada a nadie: ${O.TOOLS[id].name.toLowerCase()}.`, 'ya', {short: 'No sirve para pelear'}); return true; } const t = h.aim(3, .3); if (t) h.turnTo(t.at); m.bash = {id: ++serial}; blow = O.BASH.T; lands = O.BASH.T * O.BASH.hit; sky.action(); return true; }
    function land() {
      const m = h.me(), id = m.tool; if (!id) return; const t = h.aim(1.1 + max(.4, O.TOOLS[id].tip[1]), .35), hit = h.land(); if (!t) return hit; const g = h.hero(), ac = t.doll ? 10 : t.who.ac || 13, r = O.attack(id, {roll: h.roll, die: n => 1 + Math.floor(Math.random() * n), str: mod(g.str), prof: g.prof || 2, ac}), S = mod(g.str), bonus = r.total - r.d;
      say(`${r.name}${r.improvised ? ', arma improvisada' : ''}: ${r.total} (${r.d}${sign(bonus)}) contra CA ${ac}. ${r.hit ? `${r.crit ? '¡Crítico! ' : ''}${r.crit ? '2' + r.dice.slice(1) : r.dice}${S ? sign(S) : ''} = ${r.damage} de daño ${r.kind}.` : 'Fallas.'}`, r.hit ? 'good' : 'ya', {die: {n: r.total, dc: ac, ok: r.hit, versus: 'CA', name: 'Ataque'}, short: r.hit ? `${r.damage} de daño` : ''});
    }
    function step(dt) {
      const m = h.me(); if (!m) return; if (blow > 0) { blow -= dt; if (lands > 0 && (lands -= dt) <= 0) land(); if (blow <= 0) m.bash = null; }
      if (duel && (m.mode !== 'ground' || m.tool !== 'cana' || m.cast || m.lying || m.prone > 0)) { const current = duel; duel = null; current.close?.(); }
      carry.hidden = !!job || !!duel || !!m.bench || m.mode !== 'ground' || (!m.carryStand && !O.nearbyStand(m,place));
      if (!carry.hidden) root_().FHMundoMarco.face(root_().document,carry,m.carryStand ? 'bajar' : 'recoge',
        m.carryStand ? 'Dejar tarima' : 'Cargar tarima','Y',m.carryStand ? 'Dejar tarima' : 'Cargar tarima');
      if (job?.approach) {
        const q = m.approach;
        job.t += dt;
        if ((!q && !job.climbing) || m.mode !== 'ground' || m.cast || m.tool !== job.tool || job.t > (job.climbing ? 12 : 3) || (job.climbing && !m.work)) {
          stop('Dejas la tarea a medias.');
        } else if (job.climbing || hypot(m.pos[0]-q[0], m.pos[2]-q[2]) < .05 && m.speed < .12) {
          if (!job.climbing) {
            m.approach = null; job.climbing = true; m.work = job.J.work;
            if (O.fit(m,place,m.work,job.s.at) === false || !m.bench) return stop('La tarima no está disponible.');
          }
          if (m.bench?.k === 1 && !m.bench.down) {
            m.approach = null;
            begin(m, job.J, job.s, job.secs);
          }
        }
      } else if (job) { job.t += dt; const T = h.trato()?.tiempo; if (!m.work || hypot(m.pos[0] - job.at[0], m.pos[2] - job.at[2]) > .35 || m.mode !== 'ground' || m.speed > .6 || m.cast || (m.drawn && !m.armed?.focus) || !m.tool) stop('Dejas la tarea a medias.'); else if (job.task) { if (job.task.left <= 1e-6) finish(); else if (T.task() !== job.task) { job.task = null; stop(); } } else { sky.pass(job.J.takes * dt / job.secs); if (job.t >= job.secs) finish(); } }
      if (water) draw(dt); rack = near(); offer = !job && !duel && !water ? source() : null; const J = m.tool && O.JOBS[m.tool], word = duel ? 'Dejar de pescar' : job ? 'Dejar de trabajar' : water ? 'Dejar' : offer ? offer.act : rack && !ready(m) ? 'Herramientas' : J ? J.act : ''; if (word !== shown) { shown = word; btn.hidden = !word; if (word) root_().FHMundoMarco.face(root_().document, btn, duel || job || water ? 'cerrar' : offer ? 'agua' : 'herramienta', word, 'H', word); } btn.disabled = m.mode !== 'ground';
    }
    btn.onclick = () => press(); function press() { if (duel) return duel.close?.(); if (job) return stop('Dejas la tarea a medias.'); if (water) return letGo(); if (offer) return fetch(offer); if (rack && !ready(h.me())) return open(rack); start(); }
    // Con la herramienta en la mano y de frente a lo que pide, se trabaja aunque la percha quede cerca (el yunque de Beinn Odhar está junto a la suya).
    function ready(m) { const J = m?.tool && O.JOBS[m.tool]; return !!J?.needs && m.mode === 'ground' && !!O.site(place, m.pos, m.yaw, J.needs, m.height); }
    return {step, press, toolSource, moveStand, strike, take, back, start, stop, open, get busy() { return !!job || !!duel || !!water; }, get water() { return water; }, get job() { return job; }, get rack() { return rack; }};
  }
  const root_ = () => typeof globalThis !== 'undefined' ? globalThis : this;
  return {create, labor, interaction, FX};
});
