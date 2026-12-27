/* Lumen · mundo sin cuadrícula — los pozos: de dónde les llega el agua, cuánto baja su nivel y cómo se saca con soga y cubeta.
 * El nivel es el de verdad (place.pools): con él se nada, se cae y se dibuja. Nunca se secan: bajan un poco y se vuelven a llenar.
 * source, levels y turn son puros; create pone la soga y la cubeta en escena. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(...(typeof module === 'object' && module.exports ? [require('./fh-mundo-agua.js'), require('./fh-mundo-cosas.js'), require('./fh-mundo-forma.js')] : [root.FHMundoAgua, root.FHMundoCosas, root.FHMundoForma])));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoPozo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (W, C, F) {
  'use strict';
  const {min, max, cos, sin, atan2, hypot, floor, round, PI} = Math, sat = v => min(1, max(0, v)), ease = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, k) => a + (b - a) * k, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

  /* De dónde sale. back: metros que recupera por hora. rain: metros que sube por hora de aguacero. dry: cuánto llega a bajar solo en tiempo seco.
   * Las medidas del nivel son de cuento: una cubeta de verdad movería milímetros y aquí tiene que notarse. */
  const SOURCES = Object.freeze({
    rio: {name: 'el río', back: .30, rain: .04, dry: 0, why: 'El agua se cuela bajo tierra desde el río. Se repone pronto.'},
    hondo: {name: 'un río subterráneo', back: .18, rain: 0, dry: 0, why: 'Abajo pasa un río subterráneo: da agua todo el año, aunque arriba esté helado.'},
    lluvia: {name: 'la lluvia', back: .07, rain: .22, dry: .22, why: 'Este pozo vive de la lluvia que guarda la tierra: sube cuando llueve y baja en las secas.'}
  });
  const SIP = .05, LOW = .60, HIGH = .30, SEEP = 70;
  function source(o, rivers, temp = 15) { if (SOURCES[o.fed]) return o.fed; if ((rivers || []).some(r => W.away(r.points, o.x, o.z) - r.w / 2 < SEEP)) return 'rio'; return temp < 6 || temp > 26 ? 'hondo' : 'lluvia'; }
  /* wells: [{key, fed, base}]. off: a cuántos metros de su nivel de siempre está cada uno. */
  function levels(wells, saved = null) {
    const off = {}; for (const w of wells) { const v = saved?.[w.key]; off[w.key] = Number.isFinite(v) ? min(HIGH, max(-LOW, v)) : 0; }
    return {off, at: w => w.base + off[w.key], take: (w, n = 1) => { off[w.key] = max(-LOW, off[w.key] - SIP * n); },
      pass(minutes, rain = 0) { if (!(minutes > 0)) return; const h = minutes / 60; for (const w of wells) { const S = SOURCES[w.fed], rest = rain > .05 ? 0 : -S.dry; let v = off[w.key]; if (v < rest) v = min(rest, v + S.back * h); else if (v > rest) v = max(rest, v - .012 * h); if (rain > .05) v = min(max(v, S.rain ? HIGH : 0), v + S.rain * rain * h); off[w.key] = min(HIGH, max(-LOW, v)); } },
      say: w => { const v = off[w.key]; return v < -.4 ? 'muy bajo' : v < -.12 ? 'algo bajo' : v > .1 ? 'crecido' : 'en su nivel'; }, save: () => Object.fromEntries(wells.map(w => [w.key, round(off[w.key] * 1000) / 1000]))};
  }

  /* Un turno en el pozo, de principio a fin. phi cuenta jalones: en cada uno la mano que aprieta recorre `pull` metros y la soga se mueve lo mismo.
   * Bajar es el mismo gesto que subir, al revés. drop: metros de la boca al agua. */
  const DOWN = 2.1, UP = 1.5, T = {suelta: .55, llena: 1.25, arrima: .75, vierte: 1.7, vuelve: .7};
  const paid = (phi, pull) => pull * (floor(phi) + (1 - cos(PI * (phi % 1))) / 2);
  function turn({drop, pull = .4}) {
    let phi = 0, stage = 'suelta', t = 0; const me = {get stage() { return stage; }, get phi() { return phi; }, get out() { return min(drop, paid(phi, pull)); }, get k() { return T[stage] ? sat(t / T[stage]) : 0; }, full: false, done: false, get over() { return stage === 'fin'; }, get busy() { return !['vuelve', 'fin'].includes(stage); },
      quit() { if (me.busy) { stage = 'vuelve'; t = 0; me.lost = paid(phi, pull); me.full = false; } },
      step(dt) { const was = stage, go = s => { stage = s; t = 0; }; t += dt;
        if (stage === 'baja') { phi += dt * DOWN; if (paid(phi, pull) >= drop) go('llena'); } else if (stage === 'sube') { phi = max(0, phi - dt * UP); if (!phi) go('arrima'); }
        else if (stage !== 'fin' && t >= T[stage]) { if (stage === 'llena') me.full = true; if (stage === 'vierte') { me.full = false; me.done = true; } go({suelta: 'baja', llena: 'sube', arrima: 'vierte', vierte: 'vuelve', vuelve: 'fin'}[stage]); }
        return stage !== was ? stage : null; }}; return me;
  }
  const lasts = (drop, pull = .4) => { const q = turn({drop, pull}); let s = 0; while (q.busy && s < 90) { q.step(.02); s += .02; } return s; };

  function create({THREE, view, place, fx = null, saved = null}) {
    const temp = place.spec.temp ?? (place.spec.chill ? -2 : 15), wells = place.pools.filter(w => w.kind === 'pozo').map(w => { w.fed = source(w, place.land.rivers, temp); w.base = w.level; w.key = round(w.x * 10) + ',' + round(w.z * 10); w.y = w.mouth; w.why ||= SOURCES[w.fed].why; return w; }), book = levels(wells, saved), scene = THREE && view;
    const settle = () => { for (const w of wells) w.level = book.at(w); }; settle();
    const near = (x, z, far = 2.3) => { let best = null, k = far; for (const w of wells) { const d = hypot(x - w.x, z - w.z); if (d < k) { k = d; best = w; } } return best; };
    // Quien saca se para en la boca; la cubeta va por el centro. own: si trae la suya, ahí vacía.
    function begin(w, who, {own = false} = {}) { if (!w || w.turn?.busy) return null; const q = turn({drop: w.y + .95 - w.level + .10, pull: .24 * (who.height || 1.7)}); q.who = who; q.own = own; w.turn = q; who.pull = q; return q; }
    const quit = who => { const q = who.pull; if (q) { q.quit(); who.pull = null; } };
    const gear = new Map(), rope = () => new THREE.CylinderGeometry(.014, .014, 1, 6, 1);
    function dress(w) { let g = gear.get(w); if (g) return g; const mat = new THREE.MeshLambertMaterial({color: 0xc9ab72}), line = Array.from({length: 7}, () => { const m = new THREE.Mesh(rope(), mat); m.frustumCulled = false; m.visible = false; view.scene.add(m); return m; }); g = {mat, line, empty: view.model(C.bucket(null)), full: view.model(C.bucket('agua')), own: null}; gear.set(w, g); return g; }
    function strip(g) { for (const m of g.line) { m.geometry.dispose(); view.scene.remove(m); } g.mat.dispose(); for (const k of ['empty', 'full']) view.unmodel(g[k]); if (g.own) view.unmodel(g.own); }
    const UPV = scene ? new THREE.Vector3(0, 1, 0) : null, A = scene ? new THREE.Vector3() : null;
    function string(m, a, b) { A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = A.length(); m.visible = l > .01; if (!m.visible) return; m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(UPV, A.divideScalar(l)); m.scale.set(1, l, 1); }
    const turned = (w, u, v) => { const [a, b] = F.turned(u, v, w.yaw || 0); return [w.x + a, w.z + b]; };
    /* Dónde va la cubeta del pozo ahora mismo, y cuánto se ladea. */
    function pose(w) {
      const q = w.turn, r = turned(w, .42, -.62), rest = [r[0], w.y + .75, r[1]], top = [w.x, w.y + .95, w.z]; if (!q || q.over) return {at: rest, tip: 0, dir: 0}; const p = q.who.pos, dir = atan2(p[0] - w.x, p[2] - w.z), edge = [w.x + sin(dir) * .86, w.y + .77, w.z + cos(dir) * .86], k = q.k;
      if (q.stage === 'suelta') return {at: mix(rest, top, ease(0, 1, k)).map((v, i) => v + (i === 1 ? .18 * sin(k * PI) : 0)), tip: 0, dir}; if (q.stage === 'arrima') return {at: mix(top, edge, ease(0, 1, k)), tip: 0, dir}; if (q.stage === 'vierte') return {at: edge, tip: (q.own ? 1.75 : .5) * ease(.05, .35, k) * (1 - ease(.78, 1, k)), dir};
      if (q.stage === 'vuelve') { const from = q.lost !== undefined ? [w.x, top[1] - q.lost, w.z] : edge; return {at: k < .5 && q.lost ? mix(from, top, k * 2) : mix(q.lost ? top : edge, rest, ease(q.lost ? .5 : 0, 1, k)), tip: 0, dir}; }
      const sway = .03 * sin(q.phi * 2.3); return {at: [w.x + sway, top[1] - q.out - (q.stage === 'llena' ? .20 * ease(.25, .7, k) : 0), w.z], tip: q.stage === 'llena' ? .9 * ease(0, .3, k) * (1 - ease(.55, .95, k)) : 0, dir};
    }
    const tint = (o, on) => { o.visible = on; };
    /* hands(who) → [izquierda, derecha] en el mundo, o null si no se le ve. Va después de acomodar los cuerpos. */
    function step(dt, me, hands = () => null) {
      settle(); for (const w of wells) {
        const q = w.turn; if (q && !q.over) { if (q.busy && (q.who.mode && q.who.mode !== 'ground' || q.who.work !== 'saca' || hypot(q.who.pos[0] - w.x, q.who.pos[2] - w.z) > 2.6)) quit(q.who); const s = q.step(dt), close = scene && hypot(w.x - me[0], w.z - me[2]) < 24; if (s === 'sube') { book.take(w); } if (close && s === 'llena') view.water.splash(w.x, w.level, w.z, .3); if (close && s === 'sube') view.water.ripple(w.x, w.z, .8); if (s === 'vuelve' && q.who.pull === q) q.who.pull = null; if (q.over) w.turn = null; }
        if (!scene) continue; const see = hypot(w.x - me[0], w.z - me[2]) < 34 && view.eyes.sees(w.x, w.z, 1); if (!see) { const g = gear.get(w); if (g) { for (const m of g.line) m.visible = false; tint(g.empty, false); tint(g.full, false); if (g.own) tint(g.own, false); } continue; }
        const g = dress(w), B = pose(w), n = w.turn, full = !!n?.full && !(n.stage === 'vierte' && n.k > .6), o = full ? g.full : g.empty; tint(g.empty, !full); tint(g.full, full); o.position.set(...B.at); o.rotation.set(0, B.dir + PI / 2, 0); if (B.tip) o.rotateZ(B.tip);
        // La soga: de la cubeta a la garrucha y de ahí a las manos; lo que sobra cae al suelo.
        const h = n?.busy && ['baja', 'llena', 'sube'].includes(n.stage) ? hands(n.who) : null, wheel = [w.x, w.y + 2.33, w.z], s = sin(B.tip) * .52, c = cos(B.tip) * .52, side = B.dir, knot = [B.at[0] + sin(side) * s, B.at[1] + c, B.at[2] + cos(side) * s]; string(g.line[0], knot, wheel);
        if (h) { const [hi, lo] = h[0][1] > h[1][1] ? h : [h[1], h[0]], y = n.who.pos[1], f = [lerp(lo[0], n.who.pos[0], .35), y + .03, lerp(lo[2], n.who.pos[2], .35)], m = mix(lo, f, .5); m[0] += .05; string(g.line[1], wheel, hi); string(g.line[2], hi, lo); string(g.line[3], lo, m); string(g.line[4], m, f); string(g.line[5], f, [f[0] + .22, f[1], f[2] + .10]); g.line[6].visible = false; }
        else { const e = turned(w, 1, 0), t = [e[0], w.y + 1.25, e[1]]; string(g.line[1], wheel, [e[0], w.y + 2.2, e[1]]); string(g.line[2], [e[0], w.y + 2.2, e[1]], t); for (let i = 3; i < 7; i++) g.line[i].visible = false; }
        // La cubeta propia espera en el suelo, junto al brocal, y ahí se vacía la otra.
        const own = n?.own && n.busy; if (own) { const key = n.stage === 'vierte' && n.k > .55; if (g.ownKey !== key || !g.own) { if (g.own) view.unmodel(g.own); g.own = view.model(C.bucket(key ? 'agua' : null)); g.ownKey = key; } const d = B.dir + .2; g.own.position.set(w.x + sin(d) * 1.2, n.who.pos[1], w.z + cos(d) * 1.2); g.own.visible = true; } else if (g.own) g.own.visible = false;
        if (fx && n) { g.t = (g.t || 0) - dt; if (g.t <= 0) { if (n.stage === 'vierte' && B.tip > (n.own ? .8 : .3) && n.k < .75) { g.t = .04; fx.chips([w.x + sin(B.dir + .15) * 1.2, B.at[1] + .12, w.z + cos(B.dir + .15) * 1.2], [.56, .86, .93], 2, {speed: .3, size: .09, down: true}); } else if (n.stage === 'sube') { g.t = .22; if (n.k < 1) view.water.ripple(w.x, w.z, .15); } } }
      }
    }
    return {wells, book, near, begin, quit, step, settle, pose, pass: (m, r) => { book.pass(m, r); settle(); }, save: () => book.save(), dispose() { for (const g of gear.values()) strip(g); gear.clear(); }};
  }
  return {SOURCES, SIP, LOW, HIGH, source, levels, turn, paid, lasts, create};
});
