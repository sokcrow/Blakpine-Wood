/* Lumen · mundo sin cuadrícula — el arado: un caballo tira, alguien guía por las manceras y la tierra se voltea surco por surco.
 * track y field son puros (el recorrido y lo que va arado); create mueve al caballo, el arado y los surcos.
 * Todo se mide en metros de la reja sobre el recorrido (s): quien guía va BACK atrás y el caballo AHEAD adelante. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(...(typeof module === 'object' && module.exports ? [require('./fh-mundo-forma.js'), require('./fh-mundo-cosas.js')] : [root.FHMundoForma, root.FHMundoCosas])));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoArado = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (F, C) {
  'use strict';
  const root_ = typeof globalThis !== 'undefined' ? globalThis : this;
  const {sin, cos, atan2, hypot, min, max, floor, ceil, abs, PI} = Math, WIDE = .6, BACK = 1.25, AHEAD = 2.55, PACE = .85, OUT = .7, REST = 3 * 1440;
  /* El recorrido: ida por un surco y vuelta por otro de la otra mitad, para que el caballo dé una vuelta amplia y no gire en su lugar. */
  function track({w, d}) {
    const n = max(2, floor(w / WIDE)), half = ceil(n / 2), order = []; for (let i = 0; i < half; i++) { order.push(i); if (i + half < n) order.push(i + half); }
    const X = i => (i - (n - 1) / 2) * WIDE, legs = []; let s = 0; const lead = d / 2 + 4; order.forEach((row, k) => {
      const dir = k % 2 ? -1 : 1, x = X(row), first = !k, last = k === order.length - 1, a = first ? -lead : -d / 2 - OUT, b = last ? lead : d / 2 + OUT; legs.push({row, x, dir, a, b, s, l: b - a, cut: s - a - d / 2}); s += b - a;
      if (!last) { const to = X(order[k + 1]), r = abs(to - x) / 2; legs.push({arc: true, x: (x + to) / 2, r, side: to > x ? 1 : -1, dir, z: dir * (d / 2 + OUT), s, l: PI * r}); s += PI * r; }
    });
    const at = v => { v = min(s - 1e-6, max(0, v)); const g = legs.find(q => v < q.s + q.l) || legs.at(-1), u = v - g.s; if (!g.arc) return {x: g.x, z: g.dir * (g.a + u), yaw: g.dir > 0 ? 0 : PI, row: g.row, turn: false}; const a = u / g.r; return {x: g.x - g.side * cos(a) * g.r, z: g.z + g.dir * sin(a) * g.r, yaw: atan2(g.side * sin(a), g.dir * cos(a)), turn: true}; };
    const start = 4, end = s - 4; // la reja entra al primer surco y sale del último
    // Cuánto lleva arado cada surco, de 0 a 1, y desde qué punta.
    const rows = v => legs.filter(g => !g.arc).map(g => ({row: g.row, x: g.x, dir: g.dir, k: min(1, max(0, (v - g.cut) / d))}));
    return {n, long: s, start, end, at, rows, legs, d, w};
  }
  function field(t, saved = null) {
    let s = Number.isFinite(saved?.s) ? min(t.end, max(t.start, saved.s)) : t.start, since = Number.isFinite(saved?.since) ? saved.since : null;
    return {get s() { return s; }, get done() { return s >= t.end - .01; }, move(d, minute = 0) { s = min(t.end, s + d); if (s >= t.end - .01 && since === null) since = minute; }, get rows() { return t.rows(s).filter(r => r.k >= 1).length; }, save: () => ({s: Math.round(s * 100) / 100, since}),
      // Arado, descansa unos días; luego la hierba lo vuelve a tapar.
      rest(minute) { if (since !== null && minute - since > REST) { s = t.start; since = null; return true; } return false; }};
  }
  const wood = '#a9784c', dark = '#7c5533';
  function plow() {
    const S = (a, b, r, tint = wood) => C.stick(a, b, r, 'mango', {tint}); const iron = (pts, faces) => F.solid(faces.map(f => f.map(i => pts[i])), {mat: 'madera', tint: '#5b5a5e', ghost: true});
    return [S([0, .27, -.34], [0, .47, .55], .055), S([0, .47, .55], [0, .56, 1.28], .048), S([0, .05, -.42], [0, .05, .12], .06, dark), S([0, .03, .06], [0, .42, .20], .045, dark), ...[-1, 1].flatMap(m => [S([m * .03, .08, -.30], [m * .17, .52, -.58], .034), S([m * .17, .52, -.58], [m * .27, .97, -.94], .030), S([m * .27, .97, -.94], [m * .27, 1.0, -1.14], .026, dark)]), S([-.17, .52, -.58], [.17, .52, -.58], .022, dark),
      iron([[0, -.09, .44], [.17, -.05, .02], [-.07, -.05, .02], [0, .10, .10]], [[0, 1, 3], [0, 3, 2], [0, 2, 1], [1, 2, 3]]), iron([[.02, 0, .22], [.20, .02, -.10], [.34, .30, -.34], [.05, .32, .10], [-.02, 0, .20], [.16, .02, -.12], [.30, .30, -.36], [.01, .32, .08]], [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]),
      S([-.36, .58, 1.34], [.36, .58, 1.34], .03, dark)];
  }
  // Un camellón de un metro, volteado hacia un lado; se estira conforme avanza la reja.
function ridge(l) { const R = F.dice('camellon'), n = max(2, Math.round(l / .42)), rows = Array.from({length: n + 1}, (_, i) => { const h = R.between(-.035, .045), w = R.between(-.035, .035); return [[-.32 + w, -.10], [-.17 + w, .06 + h], [.05 - w, .13 + h], [.30 + w, -.10]].map(([x, y]) => [x, y, i / n * l]); }), out = []; for (let i = 0; i < n; i++) { const A = rows[i], B = rows[i + 1]; out.push(C.skin(F.solid([A, B, ...[0, 1, 2].flatMap(j => [[A[j], A[j + 1], B[j + 1]], [A[j], B[j + 1], B[j]]]), [A[3], A[0], B[0], B[3]]], {ghost: true, ink: false}), 'tierra')); } return out; }

  function create({THREE, view, place, horses, fx = null, saved = null, minute = 0}) {
    const o = place.spec.arado; if (!o) return null; const t = track(o), f = field(t, saved), yaw = o.yaw || 0, y = (x, z) => place.land.ground(x, z).y, scene = THREE && view, horse = (place.animals || []).find(h => h.id === o.caballo) || null, home = horse && {x: horse.x, y: horse.y, z: horse.z, yaw: horse.yaw};
    const world = p => { const [u, v] = F.turned(p.x, p.z, yaw), x = o.x + u, z = o.z + v; return {x, z, y: y(x, z), yaw: p.yaw + yaw, turn: p.turn, row: p.row}; }, on = d => world(t.at(f.s + d));
    let who = null, v = 0, wall = null, wallAt = null, away = false, now = minute, dust = 0; const me = {track: t, field: f, get who() { return who; }, get horse() { return horse; }, get stand() { return on(-BACK); }, get turning() { return on(0).turn; }};
    const spot = () => { const q = on(-BACK), s = place.spots.arado; if (s) { s.at = [q.x, q.z]; s.yaw = q.yaw; s.y = q.y; } };
    // El cuerpo del caballo estorba donde de verdad está.
    function block() { if (!horse) return; if (wallAt && hypot(wallAt[0] - horse.x, wallAt[1] - horse.z) < .2) return; if (horse.solids) place.space.drop(horse.solids); wall = F.box(horse.x, horse.y, horse.z, .75, 1.7, 2.1, horse.yaw, {hidden: true}); wallAt = [horse.x, horse.z]; horse.solids = [wall]; place.space.add(horse.solids); }
    function hitch() { if (!horse) return; const p = away ? home : on(AHEAD); let q = p.yaw; if (!away) { const a = on(AHEAD - .7), b = on(AHEAD + .5); q = atan2(b.x - a.x, b.z - a.z); } Object.assign(horse, {x: p.x, z: p.z, y: p.y, yaw: q, tiro: !away}); block(); }
    me.begin = w => { if (who && who !== w || f.done) return false; away = false; who = w; v = 0; hitch(); return true; };
    me.quit = w => { if (who === w) { who = null; v = 0; spot(); } };
    /* Un paso de quien guía. push: 0 a 1, cuánto empuja. Devuelve hacia dónde camina, en el mundo. */
    me.drive = (w, dt, push = 1, clear = () => true) => {
      const q = on(-BACK), dx = q.x - w.pos[0], dz = q.z - w.pos[2], far = hypot(dx, dz), go = push > .15 && far < .45 && !f.done && clear(on(AHEAD + 1.7)); v += ((go ? PACE * min(1, push) * (on(0).turn ? .85 : 1) : 0) - v) * min(1, dt * 3); if (v < .01) v = 0; if (v) { f.move(v * dt, now); hitch(); spot(); }
      const n = on(.25 - BACK), a = n.x - w.pos[0], b = n.z - w.pos[2], l = hypot(a, b) || 1, k = v > .05 || far > .12 ? min(1, max(0, far * 1.5 + v * .42)) : 0; return {x: a / l * k, z: b / l * k, v};
    };
    let node = null, strips = [], lines = [], mat = null; const V = scene ? new THREE.Vector3() : null, UPV = scene ? new THREE.Vector3(0, 1, 0) : null;
    function build() { node = view.model(plow()); strips = t.rows(f.s).map(r => { const g = view.model(ridge(t.d)), p = world({x: r.x, z: -r.dir * t.d / 2, yaw: r.dir > 0 ? 0 : PI}), e = world({x: r.x, z: r.dir * t.d / 2, yaw: 0}); g.position.set(p.x, p.y, p.z); g.rotation.set(-atan2(e.y - p.y, t.d), p.yaw, 0, 'YXZ'); g.visible = false; return g; }); mat = new THREE.MeshLambertMaterial({color: 0x5a3d28}); lines = Array.from({length: 10}, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1), mat); m.frustumCulled = false; view.scene.add(m); return m; }); }
    function strip() { if (!node) return; view.unmodel(node); for (const g of strips) view.unmodel(g); for (const m of lines) { m.geometry.dispose(); view.scene.remove(m); } mat.dispose(); node = null; strips = []; lines = []; }
    function line(m, a, b, r) { V.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = V.length(); m.visible = true; m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(UPV, V.divideScalar(l || 1)); m.scale.set(r, l, r); }
    const local = (p, a) => { const c = cos(p.yaw), s = sin(p.yaw); return [p.x + a[0] * c + a[2] * s, p.y + a[1], p.z - a[0] * s + a[2] * c]; };
    me.step = (dt, eye, at = now, hour = 12) => {
      now = at; if (who && (who.work !== 'ara' || who.mode && who.mode !== 'ground')) me.quit(who); if (!who) { f.rest(now); spot(); }
      const d = hypot(o.x - eye[0], o.z - eye[2]), late = hour < 5.5 || hour > 19 || f.done; if (!who && d > 48 && away !== late) { away = late; hitch(); }
      if (!scene) return; if (d > 60) return strip(); if (!node) build();
      const q = on(0), hand = on(-BACK), rows = t.rows(f.s); rows.forEach((r, i) => { const g = strips[i]; g.visible = r.k > .01; g.scale.z = max(.01, r.k); });
      const p = {...q, yaw: atan2(q.x - hand.x, q.z - hand.z)}, lift = q.turn ? 1 : 0; me.up = (me.up || 0) + (lift - (me.up || 0)) * min(1, dt * 4); node.position.set(p.x, p.y - .05 + .13 * me.up, p.z); node.rotation.set(-.05 * me.up, p.yaw, v > .1 && !lift ? .02 * sin(f.s * 7) : 0, 'YXZ'); node.visible = true;
      // Tiros a la collera del caballo; si solo está el caballo de respaldo, se dibujan pechera y cincha.
      const real = horse && !away && root_.FHMundoTransporte?.hitch?.(horses?.active?.get(horse.id) || {}); if (real) { for (const m of lines) m.visible = false; [1, 0].forEach((i, k) => line(lines[4 + k], real.tiro[i], local(p, [(i ? 1 : -1) * .34, .53 + .13 * me.up, 1.34]), .016)); } else if (horse && !away) { const H = horse, h = a => local(H, a), bar = m => { const b = local(p, [m * .34, .53 + .13 * me.up, 1.34]); return b; }, ch = [[.30, 1.14, .26], [.25, 1.10, .56], [0, 1.06, .72], [-.25, 1.10, .56], [-.30, 1.14, .26]].map(h); for (let i = 0; i < 4; i++) line(lines[i], ch[i], ch[i + 1], .034); line(lines[4], ch[0], bar(1), .016); line(lines[5], ch[4], bar(-1), .016); const top = h([0, 1.47, .02]); [1, -1].forEach((m, i) => { const mid = h([m * .25, 1.36, .13]); line(lines[6 + i * 2], ch[i * 4], mid, .026); line(lines[7 + i * 2], mid, top, .026); }); } else for (const m of lines) m.visible = false;
      if (fx && v > .2 && !q.turn && (dust -= dt) <= 0) { dust = .16; fx.chips([p.x + .15 * cos(p.yaw), p.y + .08, p.z - .15 * sin(p.yaw)], [.42, .28, .16], 3, {speed: 1.1, size: .10}); }
    };
    me.save = () => f.save(); me.dispose = strip; f.rest(now); away = f.done; spot(); hitch(); return me;
  }
  return {WIDE, BACK, AHEAD, PACE, REST, track, field, plow, ridge, create};
});
