/* Lumen · mundo sin cuadrícula — cómo se mueve alguien.
 * Camina, corre, se agacha, salta, pasa bardas y ventanas, abre puertas, usa escaleras, se cuelga y escala según su hoja: Fuerza, Destreza y competencias.
 * Decide posiciones y qué se puede hacer; el cuerpo (fh-mundo-cuerpo) solo lo interpreta. Metros y segundos. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoPaso = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {hypot, min, max, abs, sqrt, atan2, floor, PI} = Math, FT = .3048, G = 11, R = .25, STEEP = .64;
  const clamp = (v, a, b) => max(a, min(b, v)), lerp = (a, b, k) => a + (b - a) * k, turn = (a, b, k) => a + ((((b - a) % (2 * PI)) + 3 * PI) % (2 * PI) - PI) * k, mod = v => floor(((v ?? 10) - 10) / 2);
  // Qué tan difícil es agarrarse: la CD de Atletismo. Sin nombre aquí, no hay de dónde sujetarse.
  const GRIPS = Object.freeze({escalera: {dc: 0, name: 'Escalera'}, hiedra: {dc: 5, name: 'Enredadera'}, red: {dc: 5, name: 'Red'}, tronco: {dc: 10, name: 'Tronco'}, roca: {dc: 10, name: 'Roca con salientes'}, muro: {dc: 15, name: 'Muro de piedra'}, liso: {dc: 20, name: 'Pared casi lisa'}});

  const DOOR_OPEN = PI * .53, WALK = 1.75, RUNG = .3, AWAY = .36, inFeet = v => Math.round(v / WALK * 30);
  const left = n => [-n[2], 0, n[0]]; // la izquierda de quien mira de frente a una pared con normal n

  /* De la hoja a lo que el cuerpo puede hacer. Salto: las reglas de 5e (altura 3 + mod. FUE pies, largo = FUE en pies; la mitad sin carrera).
   * La Destreza no sube el salto: da soltura, o sea, pasar y trepar más rápido. */
  function traits({str = 10, dex = 10, prof = 2, athletics = 0, acrobatics = 0, stealth = 0, tools = 0, height = 1.75, speed = 30, climb = 0, bound = 0} = {}) {
    const S = mod(str), D = mod(dex), k = speed / 30, high = max(1, 3 + S) * FT, skill = S + prof * athletics;
    /* Escalar cuesta el doble (manual): la mitad de la velocidad, o la velocidad de trepar completa si se tiene.
     * Regla de la casa: sobre eso, la soltura. Cada punto que 10 + Atletismo pasa de la CD da 4 %, y en escalera cada punto de Destreza 3 %. */
    const pace = (grip = {dc: 0}) => climb ? WALK * climb / 30 : WALK / 2 * k * clamp(.7 + .04 * (10 + skill - grip.dc) + (grip.dc === 0 ? .03 * D : 0), .5, 1.7);
    return Object.freeze({height, S, D, bound, pace, tools: tools ? D + prof * tools : null, walk: WALK * k, run: 4.3 * k, sneak: 1.25 * k, free: climb > 0,
      high, highStill: high / 2, leap: str * FT, leapStill: str * FT / 2, reach: height * 1.24, athletics: skill, acrobatics: D + prof * acrobatics, stealth: D + prof * stealth, ease: clamp(1 - .055 * D, .7, 1.3)});
  }

  function walker(space, who, {at = [0, 0, 0], yaw = 0, roll = () => 1 + floor(Math.random() * 20), tell = () => {}} = {}) {
    const me = {pos: [...at], vel: [0, 0, 0], yaw, mode: 'ground', crouch: 0, low: false, height: who.height, tall: who.height, floor: {n: [0, 1, 0], s: null}, land: 0, lift: 0, offer: null, script: null, wall: null, balance: 0, peak: at[1], who, speed: 0, pressed: 0};
    let rest = 0, lastAct = false, tired = 0, passed = new WeakSet(), still = 0;
    const H = () => who.height * (1 - .40 * me.crouch), tall = who.height;
    const support = (x, z, from) => { let best = space.floorAt(x, z, from); for (const [i, j] of [[.13, 0], [-.13, 0], [0, .13], [0, -.13]]) { const f = space.floorAt(x + i, z + j, from); if (f.y > best.y + .02 && f.s) best = f; } return best; };
    const room = (x, y, z) => { let r = space.roomAbove(x, y + .03, z); if (r < .4) r = 4; for (const [i, j] of [[.16, 0], [-.16, 0], [0, .16], [0, -.16]]) { const v = space.roomAbove(x + i, y + .03, z + j); if (v > .4) r = min(r, v); } return r + .03; };

    // Mira lo que hay delante: dónde está la pared, dónde su borde y qué queda detrás.
    function probe(dx, dz, far = R + .4) {
      const p = me.pos; let hit = null; for (const h of [.3, .6, .95, 1.3, 1.7]) { const v = space.ray([p[0], p[1] + h * tall / 1.75, p[2]], [dx, 0, dz], far); if (v && abs(v.n[1]) < .6 && (!hit || v.t < hit.t - .06)) hit = v; }
      if (!hit) return null; const l = hypot(hit.n[0], hit.n[2]) || 1, n = [hit.n[0] / l, 0, hit.n[2] / l]; if (n[0] * dx + n[2] * dz > -.35) return null;
      const limit = p[1] + who.reach + who.high + .1, spot = k => space.floorAt(hit.p[0] - n[0] * k, hit.p[2] - n[2] * k, limit), a = spot(.03), c = spot(.14), top = c.y > a.y - .02 ? c : a, k1 = top === c ? .14 : .03, in1 = [hit.p[0] - n[0] * k1, hit.p[2] - n[2] * k1], rise = top.y - p[1], hold = [.62, .98].map(h => space.ray([p[0], p[1] + h * tall, p[2]], [-n[0], 0, -n[2]], hit.t + .6, {want: s => !s.ghost})), firm = hold.every(v => GRIPS[v?.s?.grip]) ? hold[0] : null, grip = firm ? GRIPS[firm.s.grip] : null;
      const out = {n, p: [hit.p[0], top.y, hit.p[2]], t: hit.t, s: firm?.s || hit.s, grip, rise, top: top.y}; if (!(rise > .3) || top.y < hit.p[1] - .05 || top.n[1] < .5) return {...out, rise: Infinity};
      out.room = space.roomAbove(in1[0], top.y + .03, in1[1]); out.up = [hit.p[0] - n[0] * .3, top.y, hit.p[2] - n[2] * .3];
      // ¿Es delgado? Entonces se pasa al otro lado.
      for (const k of [.55, .8, 1.05]) { const x = hit.p[0] - n[0] * k, z = hit.p[2] - n[2] * k, f = space.floorAt(x, z, top.y + .1); if (f.y < top.y - .35) { const q = k + .28, x2 = hit.p[0] - n[0] * q, z2 = hit.p[2] - n[2] * q, g = space.floorAt(x2, z2, top.y - .2); if (g.y > p[1] - 1.6 && room(x2, g.y, z2) > tall * .6) out.over = [x2, g.y, z2]; break; } }
      return out;
    }
    // Qué haría el botón en este momento, y con qué palabra se ofrece.
    function offer(dx, dz) {
      if (me.mode === 'hang') return {act: 'Subir'}; if (me.mode === 'climb' || me.mode === 'ladder') return {act: 'Soltarse'}; if (me.mode !== 'ground') return null;
      const d = doorway(dx, dz); if (d) return d; const l = rungs(dx, dz); if (l) return l;
      const o = probe(dx, dz, R + .55), w = window(dx, dz); if (w) return {act: me.hurry ? 'Saltar por la ventana' : 'Pasar por la ventana', w}; if (o) {
        const k = o.rise / tall; if (o.room > tall * .55) { if (o.over && k < .72) return {act: 'Pasar', o}; if (k < .8) return {act: 'Subir', o}; if (o.rise <= who.reach) return {act: 'Trepar', o}; if (o.rise <= who.reach + who.highStill) return {act: 'Alcanzar el borde', o}; }
        if (o.grip) return {act: 'Escalar', o, dc: o.grip.dc}; if (o.rise > who.reach) return {act: 'Saltar', o, why: o.rise < Infinity && o.rise <= who.reach + who.high ? 'Alcanzas el borde si llegas con carrera' : 'No hay de dónde agarrarse'};
      } return {act: 'Saltar'};
    }
    const say = (kind, more) => tell({kind, ...more});
    function face(n) { me.yaw = atan2(-n[0], -n[2]); }
    function play(kind, path, dur, more) { me.mode = 'script'; me.script = {kind, path, dur: dur * who.ease, t: 0, u: 0, ...more}; me.vel = [0, 0, 0]; if (more?.n) me.script.yaw = atan2(-more.n[0], -more.n[2]); }
    function holds(o) { const s = left(o.n), at = m => [o.p[0] + s[0] * m, o.top, o.p[2] + s[2] * m]; return {L: at(.2), R: at(-.2)}; }
    function over(o, quick) { const p = me.pos, e = o.rise; play('pasar', [[...p], [o.p[0] + o.n[0] * .05, o.top - tall * .30, o.p[2] + o.n[2] * .05], [o.p[0] - o.n[0] * .3, max(o.top - tall * .22, o.over[1]), o.p[2] - o.n[2] * .3], o.over], .5 + e * .32, {n: o.n, hands: holds(o), rise: e, keep: quick ? 1 : .3}); }
    function up(o) { const p = me.pos, e = o.rise, near = [o.p[0] + o.n[0] * (R + .03), 0, o.p[2] + o.n[2] * (R + .03)]; play(e < tall * .5 ? 'subir' : 'trepar', [[...p], [near[0], max(p[1], o.top - tall * (e < tall * .5 ? .42 : .62)), near[2]], [o.p[0] - o.n[0] * .08, o.top - tall * .12, o.p[2] - o.n[2] * .08], o.up], .55 + e * .38, {n: o.n, hands: holds(o), rise: e, low: o.room < tall}); }
    function hang(o) { me.mode = 'hang'; me.latch = false; me.wall = o; me.vel = [0, 0, 0]; me.pos = [o.p[0] + o.n[0] * .3, o.top - tall * 1.14, o.p[2] + o.n[2] * .3]; me.move = [0, 0]; face(o.n); say('colgado'); }
    // Agarrarse a una pared: 10 + Atletismo basta para lo fácil; lo difícil se tira una vez por pared.
    function cling(o) {
      if (!o.grip) return false; if (o.s?.ladder) return mount(o.s.ladder); const key = o.s, sum = 10 + who.athletics; if (!who.free && !passed.has(key) && sum < o.grip.dc) { if (tired > 0) return false; const d = roll(), total = d + who.athletics, ok = total >= o.grip.dc; say('tirada', {skill: 'Atletismo', d, total, dc: o.grip.dc, ok, name: o.grip.name}); if (!ok) { tired = 1.6; me.vel = [o.n[0] * 1.2, 1.4, o.n[2] * 1.2]; me.mode = 'air'; me.peak = me.pos[1]; return false; } }
      if (key) passed.add(key); me.mode = 'climb'; me.wall = o; me.vel = [0, 0, 0]; me.move = [0, 0]; face(o.n); if (me.pos[1] - me.floor.y < .3) me.pos[1] += .22; say('escala', {name: o.grip.name, feet: inFeet(who.pace(o.grip))}); return true;
    }
    function jump(dx, dz, run) {
      const h = run ? who.high : who.highStill, vy = sqrt(2 * G * h), air = 2 * vy / G, go = hypot(dx, dz) > .1, v = go ? max(me.speed, min((run ? who.leap : who.leapStill) / air, run ? 6.2 : 3.2)) : 0;
      me.vel = [dx * v, vy, dz * v]; me.mode = 'air'; me.peak = me.pos[1]; me.jumped = {from: [...me.pos], run}; say('salto', {run});
    }
    function act(want, dx, dz, run) {
      if (me.mode === 'hang') return hoist(); if (me.mode === 'climb' || me.mode === 'ladder') { const n = me.wall.n; me.mode = 'air'; me.peak = me.pos[1]; me.vel = [n[0] * 1.6, 1, n[2] * 1.6]; rest = .5; return; }
      if (me.mode !== 'ground' || rest > 0) return; const e = offer(dx, dz); if (!e) return; const o = e.o;
      if (e.door) return operate(e, run); if (e.ladder) return e.top ? descend(e.ladder) : mount(e.ladder); if (e.w) return through(e.w, run);
      if (me.crouch > .5 && room(...me.pos) < tall * .97 && e.act === 'Saltar') return say('techo');
      if (e.act === 'Pasar') return over(o, run); if (e.act === 'Subir' || e.act === 'Trepar') return up(o); if (e.act === 'Escalar') return void cling(o);
      if (e.act === 'Alcanzar el borde') { jump(0, 0, false); me.vel[1] = sqrt(2 * G * max(.3, o.rise - tall * 1.1)); me.vel[0] = -o.n[0] * .6; me.vel[2] = -o.n[2] * .6; return; }
      if (e.why && !run) say('aviso', {text: e.why}); jump(want ? dx : 0, want ? dz : 0, run && want);
    }
    function hoist() { const o = me.wall, w = window(-o.n[0], -o.n[2], o); if (w?.land) return through(w, false); const x = o.p[0] - o.n[0] * .3, z = o.p[2] - o.n[2] * .3, f = space.floorAt(x, z, o.top + .3); if (space.roomAbove(x, f.y + .03, z) < tall * .55) return say('aviso', {text: 'Arriba no cabes'}); o.up = [x, f.y, z]; o.rise = o.top - me.pos[1]; o.room = space.roomAbove(x, f.y + .03, z); up(o); }

    function ground(dt, want, dx, dz, input) {
      const p = me.pos; const gap = k => { const v = room(p[0] + dx * k, p[1], p[2] + dz * k); return v > tall * .42 ? v : 9; }, ahead = want ? min(gap(.3), gap(.55)) : 9, here = room(...p), tight = min(here, ahead), must = tight < tall * 1.01, need = must ? clamp((1 - (tight - .05) / tall) / .40, .3, 1) : 0;
      me.low = must; const bend = max(input.crouch ? .82 : 0, need); me.crouch += clamp(bend - me.crouch, -dt * 4.5, dt * 6);
      const beamed = me.balance > .5, top = (input.run && me.crouch < .3 && !beamed ? who.run : me.crouch > .3 ? who.sneak : who.walk) * (beamed ? .7 : 1) * min(1, want), a = me.floor.n[1] < .95 && want ? clamp(1 - (-(me.floor.n[0] * dx + me.floor.n[2] * dz)) * .9, .45, 1.15) : 1, k = min(1, dt * 11);
      me.vel[0] += (dx * top * a - me.vel[0]) * k; me.vel[2] += (dz * top * a - me.vel[2]) * k; me.vel[1] = 0; const x0 = p[0], z0 = p[2]; p[0] += me.vel[0] * dt; p[2] += me.vel[2] * dt;
      const h = H(), wall = space.push(p, R, [.42, h * .5, h * .78, h - .07]); let f = support(p[0], p[2], p[1] + .4);
      if (f.y > -1e8 && (f.n[1] < STEEP && !f.s && f.y > p[1] + .002)) { p[0] = x0; p[2] = z0; f = support(x0, z0, p[1] + .4); }
      me.speed = hypot(p[0] - x0, p[2] - z0) / max(dt, 1e-4); if (want) me.yaw = turn(me.yaw, atan2(dx, dz), min(1, dt * 10));
      if (p[1] - f.y > .42) { const l = !input.run && want && rungs(dx, dz); if (l?.top) { p[0] = x0; p[2] = z0; return descend(l.ladder); } me.mode = 'air'; me.peak = p[1]; me.jumped = null; const v = max(hypot(me.vel[0], me.vel[2]), .8); if (hypot(me.vel[0], me.vel[2]) > .2) { const l = hypot(me.vel[0], me.vel[2]); me.vel[0] *= v / l; me.vel[2] *= v / l; } return; }
      me.lift += f.y - p[1]; me.lift = clamp(me.lift, -.5, .5); p[1] = f.y; me.floor = f; me.lift *= Math.exp(-dt * 13);
      if (f.n[1] < STEEP && !f.s) { const l = hypot(f.n[0], f.n[2]) || 1; p[0] += f.n[0] / l * dt * 2.2; p[2] += f.n[2] / l * dt * 2.2; }
      // Un tronco o una viga: camina despacio y con los brazos abiertos.
      let thin = 0; if (f.s) { const s = [dz || Math.cos(me.yaw), -(dx || Math.sin(me.yaw))], l = hypot(...s) || 1; thin = [1, -1].every(m => space.floorAt(p[0] + s[0] / l * .34 * m, p[2] + s[1] / l * .34 * m, p[1] + .1).y < p[1] - .5) ? 1 : 0; } me.balance += (thin - me.balance) * min(1, dt * 7);
      // Empujar contra algo bajo lo pasa solo; lo alto pide el botón.
      if (want > .5 && wall && wall.n[0] * dx + wall.n[2] * dz < -.55) { me.pressed += dt; const D = wall.s.door; if (D && !D.locked && !D.open && !D.busy && me.pressed > .08) { me.pressed = 0; return operate({act: 'Abrir', door: D}, input.run); } if (wall.s.ladder && me.pressed > .22) { const l = rungs(dx, dz); if (l) { me.pressed = 0; return mount(l.ladder); } } if (me.pressed > (input.run ? .03 : .16)) { const o = probe(dx, dz); if (o && o.rise < tall * .62 && o.room > tall * .55 && !input.crouch) { me.pressed = 0; o.over && o.rise > .42 ? over(o, input.run) : up(o); } } } else me.pressed = 0;
    }
    function air(dt, want, dx, dz) {
      const p = me.pos; me.vel[1] -= G * dt; const c = want ? 2.4 * dt : 0; me.vel[0] += dx * c; me.vel[2] += dz * c; const v = hypot(me.vel[0], me.vel[2]); if (v > 6.4) { me.vel[0] *= 6.4 / v; me.vel[2] *= 6.4 / v; }
      p[0] += me.vel[0] * dt; p[2] += me.vel[2] * dt; me.speed = v; me.peak = max(me.peak, p[1]); me.crouch = max(0, me.crouch - dt * 4); const wall = space.push(p, R, [.12, tall * .4, tall * .75, tall - .1]); if (wall) { const d = me.vel[0] * wall.n[0] + me.vel[2] * wall.n[2]; if (d < 0) { me.vel[0] -= wall.n[0] * d; me.vel[2] -= wall.n[2] * d; } }
      if (me.vel[1] > 0) { const up = room(...p); if (up < tall + me.vel[1] * dt) { me.vel[1] = 0; p[1] += max(0, up - tall - .01); } }
      if (rest <= 0 && me.vel[1] < 2.2) { const gx = want ? dx : Math.sin(me.yaw), gz = want ? dz : Math.cos(me.yaw), o = probe(gx, gz, R + .3); if (o) { if (o.rise > tall * .62 && o.rise <= who.reach + .06 && o.room > tall * .5) return hang(o); if (o.rise <= tall * .62 && o.rise > .35 && o.room > tall * .55 && me.vel[1] < 0) return up(o); if (o.grip && want && o.rise > who.reach && (passed.has(o.s) || who.free || 10 + who.athletics >= o.grip.dc)) return void cling(o); } }
      const y = p[1] + me.vel[1] * dt, f = support(p[0], p[2], p[1] + .3); if (me.vel[1] <= 0 && y <= f.y) { p[1] = f.y; me.floor = f; me.mode = 'ground'; const drop = me.peak - f.y, feet = drop / FT; me.land = clamp(-me.vel[1] / 9, .12, 1); me.vel[1] = 0; rest = .12; me.lift = 0; if (feet >= 10) say('caida', {feet: Math.round(feet), dice: min(20, floor(feet / 10))}); else say('aterriza', {force: me.land}); } else p[1] = y;
    }
    function climb(dt, want, dx, dz) {
      const p = me.pos, w = me.wall, n = w.n, side = left(n), rise = -(dx * n[0] + dz * n[2]) * want, slip = (dx * side[0] + dz * side[2]) * want, v = who.pace(w.grip || undefined); me.move = [slip * v * .8, rise * v]; me.speed = hypot(...me.move);
      const q = [p[0] + side[0] * me.move[0] * dt, p[1] + me.move[1] * dt, p[2] + side[2] * me.move[0] * dt], see = h => space.ray([q[0] + n[0] * .35, q[1] + h, q[2] + n[2] * .35], [-n[0], 0, -n[2]], 1.35, {want: s => !!s.grip || !s.ghost}), chest = see(tall * .62), head = see(tall * .98), foot = see(tall * .16);
      // Un alero o un piso que sobresale: se suelta la pared y se cuelga de su orilla.
      if (rise > 0 && (room(p[0], p[1], p[2]) < tall * 1.04 || head && !GRIPS[head.s?.grip] || chest && !GRIPS[chest.s?.grip])) { const o = eave(p, n); if (o) return hang(o); }
      const hit = chest || foot; if (rise > 0 && !head) { const o = edge(q, n, w); if (o && o.rise <= tall * 1.02) { if (o.room > tall * .5) { me.wall = {...w, ...o}; return up(me.wall); } return; } }
      if (!hit || !GRIPS[hit.s?.grip]) { if (rise < 0 && space.floorAt(p[0], p[2], p[1] + .3).y > p[1] - .1) return down(); if (abs(slip) > .1 || !hit) return; me.mode = 'air'; me.peak = p[1]; return; }
      if (rise > 0 && room(q[0], q[1], q[2]) < tall) return; const l = hypot(hit.n[0], hit.n[2]); if (l < .3) return; const m = [hit.n[0] / l, 0, hit.n[2] / l], k = min(1, dt * 9), N = [lerp(n[0], m[0], k), 0, lerp(n[2], m[2], k)], z = hypot(N[0], N[2]); w.n = [N[0] / z, 0, N[2] / z]; if (hit.s !== w.s) { w.s = hit.s; w.grip = GRIPS[hit.s.grip]; }
      // El cuerpo queda a un brazo de la pared, medido a la altura del pecho.
      const off = .33; me.pos = [lerp(q[0], hit.p[0] + m[0] * off, min(1, dt * 14)), q[1], lerp(q[2], hit.p[2] + m[2] * off, min(1, dt * 14))]; w.lean = foot && chest ? (chest.p[0] - foot.p[0]) * -m[0] + (chest.p[2] - foot.p[2]) * -m[2] : 0; me.yaw = turn(me.yaw, atan2(-w.n[0], -w.n[2]), min(1, dt * 9)); me.crouch = max(0, me.crouch - dt * 4);
      if (rise < 0) { const f = support(me.pos[0], me.pos[2], me.pos[1] + .3); if (f.y >= me.pos[1] - .02) { me.pos[1] = f.y; me.floor = f; down(); } }
    }
    function eave(p, n) { for (let h = tall * .8; h <= who.reach + .35; h += .09) { const v = space.ray([p[0] + n[0] * 1.5, p[1] + h, p[2] + n[2] * 1.5], [-n[0], 0, -n[2]], 1.75); if (!v || v.s?.grip) continue; const f = space.floorAt(v.p[0] - n[0] * .1, v.p[2] - n[2] * .1, p[1] + who.reach + .6), top = f.y, up = space.roomAbove(v.p[0] - n[0] * .1, top + .03, v.p[2] - n[2] * .1); if (f.n[1] < .5 || top < v.p[1] - .02 || top - p[1] > who.reach + .4 || up < tall * .5) continue; return {n, p: [v.p[0], top, v.p[2]], top, s: v.s, grip: null, rise: top - p[1], room: up}; } return null; }
    function edge(q, n, w) { for (const h of [.95, .8, .62, .45, .28]) { const v = space.ray([q[0] + n[0] * .35, q[1] + h * tall, q[2] + n[2] * .35], [-n[0], 0, -n[2]], 1.3); if (!v) continue; const x = v.p[0] - n[0] * .14, z = v.p[2] - n[2] * .14, f = space.floorAt(x, z, q[1] + tall * 1.3); if (f.y < v.p[1] - .05 || f.n[1] < .5) continue; return {p: [v.p[0], f.y, v.p[2]], top: f.y, rise: f.y - q[1], room: space.roomAbove(x, f.y + .03, z), up: [v.p[0] - n[0] * .32, space.floorAt(v.p[0] - n[0] * .32, v.p[2] - n[2] * .32, f.y + .35).y, v.p[2] - n[2] * .32], n}; } return null; }
    function down() { me.mode = 'ground'; me.vel = [0, 0, 0]; rest = .2; const f = support(me.pos[0], me.pos[2], me.pos[1] + .35); me.pos[1] = f.y; me.floor = f; }
    function hanging(dt, want, dx, dz, input) {
      const w = me.wall, n = w.n, side = left(n), rise = held(want, input.v ?? -(dx * n[0] + dz * n[2]) * want, false), slip = (dx * side[0] + dz * side[2]) * want, v = who.pace(GRIPS.roca) * .7; me.move = [0, 0]; me.speed = 0; still += dt;
      if (rise > .5 && still > .35) { still = 0; return hoist(); }
      if (rise < -.6 && still > .3) { still = 0; if (w.grip) { me.pos[1] -= .25; if (cling(w)) return; } me.mode = 'air'; me.peak = me.pos[1]; me.vel = [n[0] * .6, 0, n[2] * .6]; rest = .6; return; }
      if (abs(slip) > .3) { const dir = Math.sign(slip), x = w.p[0] + side[0] * dir * (v * dt + .3), z = w.p[2] + side[2] * dir * (v * dt + .3), f = space.floorAt(x - n[0] * .14, z - n[2] * .14, w.top + .2), hit = space.ray([x + n[0] * .5, w.top - .12, z + n[2] * .5], [-n[0], 0, -n[2]], .9); if (hit && abs(f.y - w.top) < .18) { const s = v * dt * dir; w.p = [w.p[0] + side[0] * s, w.top += clamp(f.y - w.top, -dt * .5, dt * .5), w.p[2] + side[2] * s]; me.pos = [w.p[0] + n[0] * .3, w.top - tall * 1.14, w.p[2] + n[2] * .3]; me.move = [slip * v, 0]; me.speed = abs(slip * v); } }
    }
    function scripted(dt) {
      const s = me.script; s.t += dt; s.u = min(1, s.t / s.dur); const n = s.path.length - 1, x = s.u * n, i = min(n - 1, floor(x)), k = x - i, P = j => s.path[clamp(j, 0, n)], a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
      me.pos = [0, 1, 2].map(m => .5 * (2 * b[m] + (c[m] - a[m]) * k + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * k * k + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * k * k * k)); const aim = s.back && s.u > .42 ? s.yaw + PI : s.yaw; me.yaw = turn(me.yaw, aim, min(1, dt * 12)); me.crouch += clamp((s.low ? .85 : 0) - me.crouch, -dt * 3, dt * 3);
      if (s.u >= 1) { me.pos = [...s.path[n]]; me.script = null; me.yaw = aim; if (s.then) return s.then(); me.mode = 'ground'; const f = support(me.pos[0], me.pos[2], me.pos[1] + .35); if (me.pos[1] - f.y < .5) { me.pos[1] = f.y; me.floor = f; } else { me.mode = 'air'; me.peak = me.pos[1]; } const v = (s.keep || 0) * who.run * .7; me.vel = [-s.n[0] * v, 0, -s.n[2] * v]; rest = .1; me.land = .16; me.lift = 0; }
    }
    // ---- escalera de mano: un riel. Solo se sube o se baja, un peldaño a la vez; a los lados no hay nada que pisar.
    // Quien llega empujando el control (de un tejado, de una ventana) no sube ni se suelta hasta que lo soltó una vez o pidió bajar.
    const held = (want, v, down = true) => { if (me.latch && (!want || down && v < -.25)) me.latch = false; return me.latch ? 0 : v; };
    const onLadder = (l, y) => [l.at[0] + l.n[0] * AWAY, y, l.at[1] + l.n[2] * AWAY];
    function rungs(dx, dz) {
      const p = me.pos; for (const l of space.ladders) { const x = p[0] - l.at[0], z = p[2] - l.at[1], out = x * l.n[0] + z * l.n[2], s = left(l.n), off = abs(x * s[0] + z * s[2]), to = -(dx * l.n[0] + dz * l.n[2]);
        if (off < .5 && out > .1 && out < .95 && p[1] > l.y0 - .7 && p[1] < l.y1 - .9 && to > .5) return {act: 'Subir la escalera', ladder: l};
        if (off < .5 && out < .5 && out > -1 && abs(p[1] - l.y1) < .7 && to < -.2) return {act: 'Bajar la escalera', ladder: l, top: true}; } return null;
    }
    function mount(l) { me.mode = 'ladder'; me.latch = false; me.ladder = l; me.wall = {n: l.n, grip: GRIPS.escalera}; me.vel = [0, 0, 0]; me.move = [0, 0]; me.crouch = 0; me.pos[1] = clamp(me.pos[1], l.y0 + .05, max(l.y0, l.y1 - .6)); say('escala', {name: 'Escalera', feet: inFeet(who.pace())}); return true; }
    // Desde arriba: se da la vuelta y busca el primer peldaño con el pie.
    function descend(l) { const p = me.pos, end = onLadder(l, l.y1 - .62); play('bajarse', [[...p], [l.at[0] - l.n[0] * .16, l.y1 + .04, l.at[1] - l.n[2] * .16], onLadder(l, l.y1 - .2), end], 1.05, {n: l.n, hands: rails(l), step: l.y1, then: () => { mount(l); me.latch = true; }}); }
    const rails = l => { const s = left(l.n), at = m => [l.at[0] + s[0] * m, l.y1 + min(l.rails, .5) * tall / 1.75, l.at[1] + s[2] * m]; return {L: at(l.w / 2), R: at(-l.w / 2), rail: true}; };
    function ladder(dt, want, dx, dz, input) {
      const l = me.ladder, p = me.pos, k = min(1, dt * 14), ask = held(want, input.v ?? -(dx * l.n[0] + dz * l.n[2]) * want), go = abs(ask) > .25 ? ask : 0, slide = go < 0 && input.run, v = who.pace() * (input.run && go > 0 ? 1.35 : 1);
      me.slide = slide; me.yaw = turn(me.yaw, atan2(-l.n[0], -l.n[2]), min(1, dt * 12)); const spot = onLadder(l, 0); p[0] += (spot[0] - p[0]) * k; p[2] += (spot[2] - p[2]) * k;
      let up = slide ? -3.4 : go * v; if (!go) { const g = (p[1] - l.y0) / RUNG, d = (Math.round(g - .1) + .1 - g) * RUNG; up = clamp(d / max(dt, 1e-4), -v * .6, v * .6); if (abs(d) < .004) up = 0; } // al soltar el control termina el peldaño y descansa
      const y = p[1] + up * dt; me.move = [0, up]; me.speed = abs(up);
      if (up > 0 && room(p[0], p[1], p[2]) < tall + .03) { me.move = [0, 0]; me.speed = 0; return; }
      const last = l.y1 - tall * .5; if (y >= last && go > 0) { const e = landing(l); if (e) return play('subir', [[...p], [spot[0], l.y1 - .22, spot[2]], [l.at[0] - l.n[0] * .06, e[1] + .06, l.at[1] - l.n[2] * .06], e], .95, {n: l.n, hands: rails(l), step: e[1], rise: e[1] - p[1]}); p[1] = min(max(p[1], last), y); return; }
      p[1] = min(y, l.y1); const f = support(p[0], p[2], p[1] + .3); if (up < 0 && p[1] <= f.y + .02) { p[1] = f.y; down(); if (slide) { me.land = .5; say('aterriza', {force: .5}); } }
    }
    function landing(l) { for (const k of [.42, .55, .7]) { const x = l.at[0] - l.n[0] * k, z = l.at[1] - l.n[2] * k, f = space.floorAt(x, z, l.y1 + .75); if (f.y > l.y1 - .6 && f.n[1] > .5 && room(x, f.y, z) > tall * .6) return [x, f.y, z]; } return null; }

    // ---- ventanas: un hueco con antepecho y dintel. Se busca en las piezas mismas, así que sirve cualquier hueco donde quepa el cuerpo.
    function window(dx, dz, from) {
      const p = me.pos, base = from ? from.top - tall * .5 : p[1]; let hit = null; for (const h of from ? [.46] : [.3, .5, .62]) { const v = space.ray([p[0], base + h * tall, p[2]], [dx, 0, dz], R + .6); if (v && abs(v.n[1]) < .3 && !v.s.door && (!hit || v.t < hit.t)) hit = v; } if (!hit) return null;
      const l = hypot(hit.n[0], hit.n[2]), n = [hit.n[0] / l, 0, hit.n[2] / l], s = left(n); if (n[0] * dx + n[2] * dz > -.6) return null; const at = (k, m = 0) => [hit.p[0] - n[0] * k + s[0] * m, hit.p[2] - n[2] * k + s[2] * m];
      // Se centra en el hueco: la persona no tiene que atinarle al medio.
      let sill = null, mid = 0; for (const m of [0, .15, -.15, .3, -.3]) { const c = at(.16, m), f = space.floorAt(...c, base + tall * .8), high = space.roomAbove(c[0], f.y + .02, c[1]); if (f.y - base > .3 && f.y - base < tall * .8 && high > .7 && high < 2.4) { sill = {y: f.y, high}; mid = m; break; } } if (!sill) return null;
      const y = sill.y + .35, q = at(-.2, mid), side = m => space.ray([at(.16, mid)[0], y, at(.16, mid)[1]], [s[0] * m, 0, s[2] * m], 1.2), a = side(1), b = side(-1); if (!a || !b || a.t + b.t < .55 || space.ray([q[0], y, q[1]], [-n[0], 0, -n[2]], 1.1)) return null; mid += (a.t - b.t) / 2;
      const c = at(.16, mid); let far = .2; while (far < .75 && space.floorAt(...at(far, mid), sill.y + .05).y > sill.y - .1) far += .04; if (far >= .75) return null;
      const e = at(far + .42, mid), f = space.floorAt(...e, sill.y + .1), land = sill.y - f.y < tall * .85 && room(e[0], f.y, e[1]) > tall * .6 ? [e[0], f.y, e[1]] : null, near = at(-.34, mid), edge = at(far, mid);
      return {n, sill: sill.y, high: sill.high, mid: [c[0], sill.y, c[1]], near: [near[0], p[1], near[1]], edge: [edge[0], sill.y, edge[1]], land, drop: sill.y - f.y, rise: sill.y - p[1]};
    }
    function through(w, run) {
      const p = me.pos, n = w.n, s = left(n), hand = m => [w.mid[0] + n[0] * .1 + s[0] * m, w.sill, w.mid[2] + n[2] * .1 + s[2] * m], hands = {L: hand(.2), R: hand(-.2)}, hip = tall * .52, low = w.sill + tall * (run ? .17 : .21) - hip, out = [w.edge[0] - n[0] * .4, low - .02, w.edge[2] - n[2] * .4];
      if (run) { const end = w.land || [out[0] - n[0] * .25, low - .12, out[2] - n[2] * .25]; say('ventana', {run, drop: w.drop}); return play('clavado', [[...p], [w.near[0], min(low, p[1] + .5), w.near[2]], [w.mid[0], low, w.mid[2]], out, end], .78, {n, hands, then: w.land ? null : () => { me.mode = 'air'; me.peak = me.pos[1]; me.vel = [-n[0] * 2.6, -.5, -n[2] * 2.6]; }, keep: .7}); }
      say('ventana', {drop: w.drop}); const path = [[...p], [w.near[0], max(p[1], low - .3), w.near[2]], [w.mid[0], low, w.mid[2]]]; if (w.land) return play('ventana', [...path, out, w.land], 1.35, {n, hands});
      // Afuera no hay piso cerca: sale de espaldas y queda colgado del antepecho.
      const o = {n: [-n[0], 0, -n[2]], p: w.edge, top: w.sill, s: null, grip: null}; play('ventana', [...path, [w.edge[0] - n[0] * .3, w.sill - tall * .8, w.edge[2] - n[2] * .3], [w.edge[0] - n[0] * .3, w.sill - tall * 1.14, w.edge[2] - n[2] * .3]], 1.7, {n, hands, hands2: holds(o), back: true, then: () => { hang(o); still = 0; me.latch = true; }});
    }

    // ---- puertas
    function doorway(dx, dz) {
      const p = me.pos; let best = null; for (const d of space.doors) { if (d.busy || abs(p[1] - d.y) > .9) continue; const x = d.center[0] - p[0], z = d.center[2] - p[2], l = hypot(x, z); if (l > 1.7) continue; const s = d.side(p), across = abs((p[0] - d.hinge[0]) * d.n[0] + (p[2] - d.hinge[1]) * d.n[1]), along = (p[0] - d.hinge[0]) * d.dir[0] + (p[2] - d.hinge[1]) * d.dir[1], h = d.handle(s), f = l > .2 ? (x * dx + z * dz) / l : 0, fh = ((h[0] - p[0]) * dx + (h[2] - p[2]) * dz) / (hypot(h[0] - p[0], h[2] - p[2]) || 1);
        if (d.open) { if (l > .45 && max(f, fh) > .6 && (!best || l < best.l)) best = {act: 'Cerrar', door: d, l}; continue; }
        if (across > 1.35 || along < -.2 || along > d.w + .2 || f < .45 || best && best.l < l) continue; const pick = d.locked && who.tools !== null && who.tools >= who.athletics; best = {act: d.locked ? pick ? 'Abrir cerradura' : 'Forzar' : 'Abrir', door: d, l, pick, dc: d.locked ? d.lock : undefined, mod: pick ? who.tools : who.athletics}; } return best;
    }
    function operate(e, run) {
      const d = e.door, s = d.side(me.pos), shut = e.act === 'Cerrar', p = me.pos; let force = false;
      if (d.locked) { if (tired > 0) return; const sum = 10 + e.mod; let ok = sum >= d.lock; if (!ok) { const r = roll(), total = r + e.mod; ok = total >= d.lock; say('tirada', {skill: e.pick ? 'Herramientas de ladrón' : 'Atletismo', d: r, mod: e.mod, total, dc: d.lock, ok, name: 'Puerta con llave', good: e.pick ? 'La cerradura cede.' : 'La puerta cede.', bad: 'No cede.'}); } force = !e.pick; if (ok) { d.locked = false; say('puerta', {ok, pick: e.pick}); } else tired = 1.2; e.ok = ok; } else e.ok = true;
      // De qué lado queda la manija decide la mano; así el brazo nunca cruza el cuerpo.
      const mid = d.w * (shut && s === Math.sign(d.angle) ? 1.12 : .6), away = shut && s === Math.sign(d.angle) ? .66 : force ? .42 : .55, at = [d.hinge[0] + d.dir[0] * mid + d.n[0] * s * away, p[1], d.hinge[1] + d.dir[1] * mid + d.n[1] * s * away], look = [d.n[0] * -s, d.n[1] * -s], L = left([-look[0], 0, -look[1]]), hand = (d.dir[0] * L[0] + d.dir[1] * L[2]) * (d.w - .11 - mid) > 0 ? 'L' : 'R', from = d.angle, goal = shut ? 0 : e.ok ? -s * DOOR_OPEN : 0;
      me.mode = 'door'; me.vel = [0, 0, 0]; me.crouch = min(me.crouch, .82); d.busy = me; me.task = {door: d, s, hand, shut, force, run, ok: e.ok, t: 0, u: 0, dur: (shut ? .95 : force ? .8 : run ? .55 : .9) * (.5 + .5 * who.ease), start: [...p], at, from, goal, yaw: atan2(look[0], look[1]), stuck: 0};
    }
    function dooring(dt) {
      const k = me.task, d = k.door, x0 = me.pos[0], z0 = me.pos[2]; k.t += dt; k.u = min(1, k.t / k.dur); const u = k.u, a = clamp(u / .34, 0, 1), swing = clamp((u - .34) / .66, 0, 1), q = swing * swing * (3 - 2 * swing), g = a * a * (3 - 2 * a), step = k.shut || !k.ok ? 0 : q * .3, look = [Math.sin(k.yaw), Math.cos(k.yaw)];
      for (const [i, m] of [[0, 0], [2, 1]]) me.pos[i] = lerp(k.start[i], k.at[i], g) + look[m] * step; space.push(me.pos, R, [.42, tall * .5, tall * .78], v => !v.ghost && !v.door); const f = support(me.pos[0], me.pos[2], me.pos[1] + .4); if (abs(f.y - me.pos[1]) < .45) { me.lift = clamp(me.lift + f.y - me.pos[1], -.5, .5); me.pos[1] = f.y; me.floor = f; } me.lift *= Math.exp(-dt * 13);
      me.yaw = turn(me.yaw, k.yaw, min(1, dt * 12)); me.speed = min(who.walk, hypot(me.pos[0] - x0, me.pos[2] - z0) / max(dt, 1e-4)); if (k.goal !== k.from && swing > 0 && !d.turn(lerp(k.from, k.goal, q), me)) { k.t -= dt; k.stuck += dt; }
      if (u >= 1 && k.t >= k.dur || k.stuck > .7) { d.busy = null; me.task = null; me.mode = 'ground'; rest = .1; me.pressed = 0; if (k.stuck > .7) { d.turn(k.from, me); say('aviso', {text: 'Hay alguien en medio de la puerta'}); } }
    }
    // input: x,z hacia dónde (de -1 a 1, en el mundo), v (subir o bajar en escalera, sin importar la cámara), run, crouch, act (mantener o soltar: cuenta al apretar).
    const edges = () => { const m = who.bound; if (m) { me.pos[0] = clamp(me.pos[0], -m, m); me.pos[2] = clamp(me.pos[2], -m, m); } };
    function step(dt, input = {}) {
      // Nadie queda debajo del terreno: si aparece enterrado, sale a la superficie.
      if (me.mode !== 'script') { const g = space.ground(me.pos[0], me.pos[2]).y; if (me.pos[1] < g - .02) { me.pos[1] = g; me.vel[1] = max(0, me.vel[1]); } }
      dt = min(dt, .05); let dx = input.x || 0, dz = input.z || 0; const want = min(1, hypot(dx, dz)); if (want > .05) { dx /= hypot(input.x || 0, input.z || 0); dz /= hypot(input.x || 0, input.z || 0); } else dx = dz = 0; const go = want > .05 ? want : 0;
      rest = max(0, rest - dt); tired = max(0, tired - dt); me.land = max(0, me.land - dt * 3.2); const fx = go ? dx : Math.sin(me.yaw), fz = go ? dz : Math.cos(me.yaw), pressed = input.act && !lastAct; lastAct = !!input.act; me.hurry = !!input.run;
      if (pressed) act(go, fx, fz, !!input.run);
      if (me.mode === 'ground') ground(dt, go, dx, dz, input); else if (me.mode === 'air') air(dt, go, dx, dz); else if (me.mode === 'climb') climb(dt, go, dx, dz); else if (me.mode === 'ladder') ladder(dt, go, dx, dz, input); else if (me.mode === 'door') dooring(dt); else if (me.mode === 'hang') hanging(dt, go, dx, dz, input); else scripted(dt); edges();
      if (me.mode !== 'ground') me.balance = max(0, me.balance - dt * 5); me.offer = offer(fx, fz); return me;
    }
    me.step = step; me.offerAt = offer; me.put = (p, y = me.yaw) => { me.pos = [...p]; me.yaw = y; me.vel = [0, 0, 0]; me.mode = 'ground'; me.script = null; if (me.task) { me.task.door.busy = null; me.task = null; } const f = support(p[0], p[2], p[1] + .5); me.pos[1] = f.y; me.floor = f; me.peak = f.y; me.lift = 0; };
    me.put(at); return me;
  }

  /* ¿Cuánto te tapa lo que hay entre tú y quien mira? De 0 (a la vista) a 1 (no te ve).
   * Agachado detrás de algo que cubra la mitad, o entre pasto alto, tienes ventaja en Sigilo sin pedirla. */
  function cover(space, eye, p, height, want) { let hid = 0; const s = [0.12, .38, .64, .92]; for (const k of s) { const t = [p[0], p[1] + height * k, p[2]], v = [t[0] - eye[0], t[1] - eye[1], t[2] - eye[2]], l = hypot(...v) || 1; if (space.ray(eye, v.map(c => c / l), l - .15, {land: true, want: want || (q => !q.ghost || q.veil)})) hid++; } return hid / s.length; }
  function hiding(space, me, eyes, {grass = 0, dark = false} = {}) {
    const h = me.height * (1 - .40 * me.crouch), sneak = me.crouch > .5; let worst = 1; for (const e of eyes) worst = min(worst, cover(space, e, me.pos, h)); const deep = grass > 0 && h < grass * 1.35;
    const level = worst >= 1 ? 'total' : worst >= .75 ? 'tres cuartos' : worst >= .5 ? 'media' : 'ninguna'; return {cover: worst, level, sneak, grass: deep, advantage: sneak && (worst >= .5 || deep || dark), bonus: worst >= .75 ? 5 : worst >= .5 ? 2 : 0};
  }
  return {traits, walker, cover, hiding, left, inFeet, GRIPS, FT, RUNG, RADIUS: R};
});
