/* Lumen · mundo sin cuadrícula — cómo se mueve alguien.
 * Camina, corre, se agacha, salta, pasa bardas y ventanas, abre puertas, usa escaleras, se cuelga y escala según su hoja: Fuerza, Destreza y competencias.
 * Decide posiciones y qué se puede hacer; el cuerpo (fh-mundo-cuerpo) solo lo interpreta. Metros y segundos. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(typeof module === 'object' && module.exports ? require('./fh-mundo-sitio.js') : root.FHMundoSitio, typeof module === 'object' && module.exports ? require('./fh-mundo-oficios.js') : root.FHMundoOficios));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoPaso = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Site, O) {
  'use strict';
  const {hypot, min, max, abs, sqrt, atan2, floor, PI} = Math, FT = .3048, G = 11, R = .25, STEEP = .64, HURTS = 10 * FT - .1; // desde aquí la caída ya cuesta un dado
  const clamp = (v, a, b) => max(a, min(b, v)), lerp = (a, b, k) => a + (b - a) * k, turn = (a, b, k) => a + ((((b - a) % (2 * PI)) + 3 * PI) % (2 * PI) - PI) * k, mod = v => floor(((v ?? 10) - 10) / 2);
  // Qué tan difícil es agarrarse: la CD de Atletismo. Sin nombre aquí, no hay de dónde sujetarse.
  const noClimb = s => s?.climbable === false;
  const GRIPS = Object.freeze({escalera: {dc: 0, name: 'Escalera'}, hiedra: {dc: 5, name: 'Enredadera'}, red: {dc: 5, name: 'Red'}, tronco: {dc: 10, name: 'Tronco'}, roca: {dc: 10, name: 'Roca con salientes'}, muro: {dc: 15, name: 'Muro de piedra'}, liso: {dc: 20, name: 'Pared casi lisa'}});

  const DOOR_OPEN = PI / 2, REACH = .40, FLING = 4.2, ONE_HAND = .8, WALK = 1.75, RUNG = .3, AWAY = .36, inFeet = v => Math.round(v / WALK * 30);
  const left = n => [-n[2], 0, n[0]]; // la izquierda de quien mira de frente a una pared con normal n

  /* De la hoja a lo que el cuerpo puede hacer. Salto: las reglas de 5e (altura 3 + mod. FUE pies, largo = FUE en pies; la mitad sin carrera).
   * La Destreza no sube el salto: da soltura, o sea, pasar y trepar más rápido. */
  function traits({str = 10, dex = 10, prof = 2, athletics = 0, acrobatics = 0, stealth = 0, cha = 10, persuasion = 0, tools = 0, height = 1.75, speed = 30, climb = 0, swim = 0, con = 10, bound = 0, girth = null, hold = 0, gills, fly = 0, glide = false, float = false, stroke = false, rise = false, unsling = false, sly = false} = {}) {
    const S = mod(str), D = mod(dex), k = speed / 30, high = max(1, 3 + S) * FT, skill = S + prof * athletics;
    /* Escalar cuesta el doble (manual): la mitad de la velocidad, o la velocidad de trepar completa si se tiene.
     * Regla de la casa: sobre eso, la soltura. Cada punto que 10 + Atletismo pasa de la CD da 4 %, y en escalera cada punto de Destreza 3 %. */
    const pace = (grip = {dc: 0}) => climb ? WALK * climb / 30 : WALK / 2 * k * clamp(.7 + .04 * (10 + skill - grip.dc) + (grip.dc === 0 ? .03 * D : 0), .5, 1.7);
    return Object.freeze({height, size: Site.girth({height, ...girth}), S, D, bound, pace, tools: tools ? D + prof * tools : null, walk: WALK * k, run: 4.3 * k, sneak: 1.25 * k, free: climb > 0,
      // Nadar cuesta el doble, como escalar (o la velocidad de nado completa si se tiene); el Atletismo da soltura. Aguantar el aire: 1 + mod. CON minutos, y nunca menos de 30 segundos.
      // stroke: ventaja al nadar, que aquí vale +5. float: la armadura no pesa en el agua.
      swim: max(swim ? WALK * swim / 30 : WALK / 2 * k * clamp(1 + .04 * (skill + (stroke ? 5 : 0)), .8, stroke ? 1.6 : 1.4), float ? WALK * k : 0), rise, unsling, fish: gills ?? swim > 0, breath: max(30, 60 * (1 + mod(con)), 60 * hold),
      // Alas: a qué paso vuela (la velocidad de vuelo de su raza) y si sabe caer despacio.
      fly: 4.3 * fly / 30, glide: !!(glide || fly),
      high, highStill: high / 2, leap: str * FT, leapStill: str * FT / 2, reach: height * 1.24, athletics: skill, acrobatics: D + prof * acrobatics, stealth: D + prof * stealth + (sly ? 5 : 0), persuasion: mod(cha) + prof * persuasion, ease: clamp(1 - .055 * D, .7, 1.3)});
  }

  // Qué tan alto está ahora: de pie, agachado o pecho a tierra.
  const stature = me => lerp(me.height * (1 - .40 * me.crouch), me.who?.size.flat || me.height * .27, me.prone || 0);
  function walker(space, who, opts = {}) {
    const {at = [0, 0, 0], yaw = 0, roll = () => 1 + floor(Math.random() * 20), tell = () => {}} = opts;
    // Omitir bounds conserva el borde nativo. Si se indica, limita el centro del actor.
    const bounded = 'bounds' in opts;
    const {minX, maxX, minZ, maxZ} = bounded ? opts.bounds ?? {} : {};
    if (bounded && (![minX, maxX, minZ, maxZ].every(Number.isFinite) || minX >= maxX || minZ >= maxZ))
      throw new RangeError('bounds requiere límites finitos con minX < maxX y minZ < maxZ');
    const me = {pos: [...at], vel: [0, 0, 0], yaw, mode: 'ground', crouch: 0, low: false, height: who.height, tall: who.height, floor: {n: [0, 1, 0], s: null}, land: 0, lift: 0, offer: null, script: null, wall: null, balance: 0, peak: at[1], get who() { return who; }, set who(v) { who = v; }, speed: 0, pressed: 0,
      // El arma: armed = {side, two, time} si lleva una; drawn = si la quiere en la mano; draw = cuánto lleva desenvainado (0 a 1).
      armed: null, drawn: false, draw: 0, after: null, flung: null,
      // Pecho a tierra (lying lo pide, prone cuánto lleva), de lado por un paso angosto (tight, slim) y asomado (nook, lean).
      lying: false, prone: 0, tilt: 0, tight: null, slim: 0, sidle: 0, nook: null, lean: 0,
      // En el agua: hasta dónde le llega (wet), si va por debajo (diving, sunk) y el aire que le queda. rest: sentado o acostado.
      wet: 0, diving: false, sunk: 0, breath: who.breath || 60, rest: null};
    const busy = () => !!me.armed && me.draw > .5, spare = () => busy() ? me.armed.side === 'L' ? 'R' : 'L' : null;
    let rest = 0, lastAct = false, tired = 0, passed = new WeakSet(), still = 0;
    const H = () => stature(me), tall = who.height;
    const support = (x, z, from) => { let best = space.floorAt(x, z, from); for (const [i, j] of [[.13, 0], [-.13, 0], [0, .13], [0, -.13]]) { const f = space.floorAt(x + i, z + j, from); if (f.y > best.y + .02 && f.s) best = f; } return best; };
    const room = (x, y, z) => { let r = space.roomAbove(x, y + .03, z); if (r < .4) r = 4; for (const [i, j] of [[.16, 0], [-.16, 0], [0, .16], [0, -.16]]) { const v = space.roomAbove(x + i, y + .03, z + j); if (v > .4) r = min(r, v); } return r + .03; };

    /* ¿Hay un techo bajo por el que se pasa agachado? Solo cuenta si cubre el camino a lo ancho y detrás hay por dónde seguir: ni la esquina de algo,
     * ni el borde de una ventana, ni una mesa o repisa, que se rodean de pie. Devuelve su altura, o 9. */
    function beneath(x, y, z, dx, dz) {
      const mid = space.lid(x, y + .03, z), low = v => v < tall * 1.01; if (!mid.s || !low(mid.r) || mid.r < tall * .42) return 9; const s = mid.s; if (s.hi[1] < y + tall * .95 && s.hi[1] - s.lo[1] < .16) return 9;
      let r = mid.r; for (const m of [.15, -.15]) { const v = space.roomAbove(x + dz * m, y + .03, z - dx * m); if (!low(v)) return 9; if (v > .4) r = min(r, v); }
      const head = min(r, tall * .6) - .06; for (const k of [0, .3]) if (Site.blocked(space, x + dx * k, z + dz * k, R * .5, y + .42, y + max(.5, head))) return 9; return r + .03;
    }
    // ¿Se puede ir de un punto al siguiente sin cruzar nada sólido? Un canto angosto no dice qué hay detrás: puede ser el muro de la casa.
    const reachable = pts => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], d = [pts[i][0] - a[0], pts[i][1] - a[1], pts[i][2] - a[2]], l = hypot(...d); if (l > .01 && space.ray(a, d.map(v => v / l), l, {want: s => !s.ghost})) return false; } return true; };
    // Mira lo que hay delante: dónde está la pared, dónde su borde y qué queda detrás.
    function probe(dx, dz, far = R + .4) {
      const p = me.pos;
      let hit = null, barrier = Infinity;
      for (const h of [.3, .6, .95, 1.3, 1.7]) {
        const v = space.ray([p[0], p[1] + h * tall / 1.75, p[2]], [dx, 0, dz], far);
        if (!v || abs(v.n[1]) >= .6) continue;
        if (noClimb(v.s)) barrier = min(barrier, v.t);
        if (!hit || v.t < hit.t - .06) hit = v;
      }
      // Una losa vista por encima de un barandal no es un borde alcanzable.
      if (!hit || barrier <= hit.t + .06 || hit.s?.stairTread) return null;
      const l = hypot(hit.n[0], hit.n[2]) || 1, n = [hit.n[0] / l, 0, hit.n[2] / l]; if (n[0] * dx + n[2] * dz > -.35) return null;
      const limit = p[1] + min(who.reach + who.high + .1, .5 + space.roomAbove(p[0], p[1] + .5, p[2])), spot = k => space.floorAt(hit.p[0] - n[0] * k, hit.p[2] - n[2] * k, limit), a = spot(.03), c = spot(.14), top = c.y > a.y - .02 ? c : a, k1 = top === c ? .14 : .03, in1 = [hit.p[0] - n[0] * k1, hit.p[2] - n[2] * k1], rise = top.y - p[1], hold = [.62, .98].map(h => space.ray([p[0], p[1] + h * tall, p[2]], [-n[0], 0, -n[2]], hit.t + .6, {want: s => !s.ghost})), firm = hold.every(v => !noClimb(v?.s) && GRIPS[v?.s?.grip]) ? hold[0] : null, grip = firm ? GRIPS[firm.s.grip] : null;
      const out = {n, p: [hit.p[0], top.y, hit.p[2]], t: hit.t, s: firm?.s || hit.s, grip, rise, top: top.y}; if (noClimb(top.s)) return null;
      if (!(rise > .3) || top.y < hit.p[1] - .05 || top.n[1] < .5) return {...out, rise: Infinity};
      out.room = space.roomAbove(in1[0], top.y + .03, in1[1]); out.up = [hit.p[0] - n[0] * .3, top.y, hit.p[2] - n[2] * .3];
      // ¿Es delgado? Entonces se pasa al otro lado.
      for (const k of [.55, .8, 1.05]) { const x = hit.p[0] - n[0] * k, z = hit.p[2] - n[2] * k, f = space.floorAt(x, z, top.y + .1); if (f.y < top.y - .35) { const q = k + .28, x2 = hit.p[0] - n[0] * q, z2 = hit.p[2] - n[2] * q, g = space.floorAt(x2, z2, top.y - .2); if (g.y > p[1] - 1.6 && room(x2, g.y, z2) > tall * .6) out.over = [x2, g.y, z2]; break; } }
      const high = max(p[1] + tall * .5, top.y + .28), start = [[p[0], p[1] + tall * .5, p[2]], [p[0], high, p[2]]], tight = min(tall * .4, out.room - .05);
      if (out.over && !reachable([...start, [out.over[0], high, out.over[2]], [out.over[0], out.over[1] + .3, out.over[2]]])) out.over = null;
      if (!(tight > .1) || !reachable([start[0], [p[0], top.y + tight, p[2]], [out.up[0], top.y + tight, out.up[2]]])) out.room = 0;
      return out;
    }
    // Si el pie pierde el apoyo entre peldaños, recuperarlo solo durante
    // el primer instante de caída y si sigue habiendo escalera justo debajo.
    function stairContact() {
      if (me.mode !== 'air' || me.jumped || me.aloft || me.vel[1] > 0 ||
          (me.airborne || 0) > .1 || !me.floor.s?.stairTread) return null;
      const [x, y, z] = me.pos;
      const f = support(x, z, y + .12);
      return f.s?.stairTread && y - f.y <= .28 ? f : null;
    }
    // Qué haría el botón en este momento, y con qué palabra se ofrece.
    function offer(dx, dz) {
      if (stairContact()) return {act: 'Saltar'};
      if (me.mode === 'hang') return {act: 'Subir'}; if (me.mode === 'climb' || me.mode === 'ladder') return {act: 'Soltarse'}; if (me.mode === 'rest') return {act: 'Levantarse'}; if (me.mode === 'swim') { const o = shore(dx, dz), l = !o && rungs(dx, dz); return o ? {act: 'Salir del agua', o} : l && !l.top ? l : me.diving ? {act: 'Salir a flote'} : {act: 'Sumergirse'}; } if (me.mode !== 'ground' || me.slim > .5) return null; if (me.lying) return {act: 'Levantarse'}; if (me.prone > 0) return null;
      const d = doorway(dx, dz); if (d) return d;
      if (space.shutterLocks) {
        const [x,y,z] = me.pos;
        const hit = space.ray([x,y + 1.38,z], [dx,0,dz], 1.35);
        const shutter = hit && space.shutterLocks.get(hit.s);
        if (shutter) {
          const pick = who.tools != null && who.tools >= who.athletics;
          return {act: pick ? 'Abrir cerradura' : 'Forzar ventana', shutter, pick, dc:15, mod:pick ? who.tools : who.athletics};
        }
      }
      const l = rungs(dx, dz); if (l) return l; const seat = seatBy(dx, dz); if (seat) return {act: seat.kind === 'acuesta' ? 'Acostarse' : 'Sentarse', seat};
      if (me.floor.s?.stairTread) return {act: 'Saltar'};
      const o = probe(dx, dz, R + .55), w = window(dx, dz); if (w) return {act: me.hurry ? 'Saltar por la ventana' : 'Pasar por la ventana', w}; if (o) {
        const k = o.rise / tall, c = k > .62 && under(dx, dz); if (c) return c; if (o.room > tall * .55) { if (o.over && k < .72) return {act: 'Pasar', o}; if (k < .8) return {act: 'Subir', o}; if (o.rise <= who.reach) return {act: 'Trepar', o}; if (o.rise <= who.reach + who.highStill) return {act: 'Alcanzar el borde', o}; }
        if (o.grip) return {act: 'Escalar', o, dc: slick(o.grip, o).dc}; if (o.rise > who.reach) return {act: 'Saltar', o, why: o.rise < Infinity && o.rise <= who.reach + who.high ? 'Alcanzas el borde si llegas con carrera' : 'No hay de dónde agarrarse'};
      } return under(dx, dz) || {act: 'Saltar'};
    }
    const under = (dx, dz) => Site.crawl(space, me.pos, dx, dz, {height: tall, flat: who.size.flat}) ? {act: 'Pecho a tierra'} : null;
    const say = (kind, more) => tell({kind, ...more});
    function face(n) { me.yaw = atan2(-n[0], -n[2]); }
    function play(kind, path, dur, more) { me.mode = 'script'; me.script = {kind, path, dur: dur * who.ease, t: 0, u: 0, ...more}; me.vel = [0, 0, 0]; if (more?.n) me.script.yaw = atan2(-more.n[0], -more.n[2]); }
    function holds(o) { const s = left(o.n), at = m => [o.p[0] + s[0] * m, o.top, o.p[2] + s[2] * m]; return {L: at(.2), R: at(-.2)}; }
    /* Pasar una barda: una mano encima (la del lado sin funda, que así queda arriba) y las piernas por el costado. Hace falta lugar a ese lado; si no lo hay, de frente. */
    function over(o, quick) {
      const p = me.pos, e = o.rise, s = left(o.n), free = spare(), clear = m => !space.ray([o.p[0] + o.n[0] * .35, o.top + tall * .22, o.p[2] + o.n[2] * .35], [s[0] * m, 0, s[2] * m], tall * .52) && !space.ray([o.p[0] - o.n[0] * .3, o.top + tall * .22, o.p[2] - o.n[2] * .3], [s[0] * m, 0, s[2] * m], tall * .52);
      const plant = e < tall * .24 ? null : (free ? [free] : me.armed?.hip === 'L' ? ['R', 'L'] : ['L', 'R']).find(h => clear(h === 'L' ? -1 : 1)) || null, side = plant, lift = .22;
      // De lado no se pierde el vuelo: se bate con un pie, la cadera pasa rozando el borde y se cae ya andando.
      if (side) {
        const n = o.n, v = clamp(quick ? me.speed : 1.9, 1.9, who.run) * .92, far = q => [o.over[0] - n[0] * q, 0, o.over[2] - n[2] * q], land = [.55, .3, 0].map(q => quick || !q ? far(q) : null).find(q => { if (!q) return false; const g = space.floorAt(q[0], q[2], o.top - .2); q[1] = g.y; return abs(g.y - o.over[1]) < .3 && room(q[0], g.y, q[2]) > tall * .95 && !space.ray([o.over[0], o.over[1] + tall * .3, o.over[2]], [-n[0], 0, -n[2]], hypot(q[0] - o.over[0], q[2] - o.over[2]) + R); }) || o.over;
        const long = hypot(land[0] - p[0], land[2] - p[2]), wide = hypot(o.over[0] - o.p[0], o.over[2] - o.p[2]) - .28, mid = clamp((hypot(o.p[0] - p[0], o.p[2] - p[2]) + wide * .5) / long, .36, .62), hands = holds(o); for (const h of ['L', 'R']) hands[h] = [hands[h][0] - n[0] * .10, hands[h][1], hands[h][2] - n[2] * .10];
        return play('pasar', [[...p], land], clamp(long / v, .52, .95) * (busy() ? 1.2 : 1), {n, hands, rise: e, plant: side, keep: quick ? v / (who.run * .7) : .5, v, arc: {edge: [o.p[0], o.top, o.p[2]], wide, top: o.top - tall * .34, mid, up: max(.06, mid - .36), down: .93}});
      }
      play('pasar', [[...p], [o.p[0] + o.n[0] * .05, o.top - tall * .30, o.p[2] + o.n[2] * .05], [o.p[0] - o.n[0] * .3, max(o.top - tall * lift, o.over[1]), o.p[2] - o.n[2] * .3], o.over], (.5 + e * .32) * (busy() ? 1.2 : 1), {n: o.n, hands: holds(o), rise: e, plant: side, keep: quick ? 1 : .3});
    }
    // Comprobar el apoyo que usará el ajuste final de posición, no solo el canto.
    function mantleLanding([x, y, z]) {
      const floor = support(x, z, y + .35);
      if (noClimb(floor.s)) return null;
      const base = y - floor.y < .5 ? floor.y : y;
      const clear = h => !Site.blocked(space, x, z, R, base + .04, base + h + .02) &&
        [[0, 0], [R, 0], [-R, 0], [0, R], [0, -R]].every(([dx, dz]) =>
          space.roomAbove(x + dx, base + .02, z + dz) >= h);
      if (clear(tall)) return {floor, low: false};
      return clear(tall * .66) ? {floor, low: true} : null;
    }
    function up(o) {
      const landing = noClimb(o.s) ? null : mantleLanding(o.up);
      if (!landing) return say('aviso', {text: 'Arriba no cabes'});
      const p = me.pos, e = o.rise;
      const near = [o.p[0] + o.n[0] * (R + .03), 0, o.p[2] + o.n[2] * (R + .03)];
      const fromMode = me.mode;
      const held = me.mode === 'hang' || me.mode === 'climb';
      play(e < tall * .5 ? 'subir' : 'trepar', [[...p],
        [near[0], max(p[1], o.top - tall * (e < tall * .5 ? .42 : .62)), near[2]],
        [o.p[0] - o.n[0] * .08, o.top - tall * .12, o.p[2] - o.n[2] * .08], o.up],
        .55 + e * .38, {n: o.n, hands: holds(o), rise: e, low: landing.low || o.room < tall,
          seat: o.up, held, fromMode});
    }
    // Colgarse o escalar pide las dos manos: el arma se guarda sola, y hasta entonces no se avanza.
    const stow = () => { if (me.armed && (me.drawn || me.draw > 0)) { me.drawn = false; return true; } return false; };
    // Colgado, el cuerpo queda a donde dan los brazos (`grasp` lo mide el cuerpo dibujado), y llega ahí en un tirón corto, no de golpe.
    const dangle = () => min(tall * 1.14, me.grasp || 9), below = w => [w.p[0] + w.n[0] * .3, w.top - dangle(), w.p[2] + w.n[2] * .3];
    function hang(o) { stow(); me.mode = 'hang'; me.latch = false; me.wall = o; me.vel = [0, 0, 0]; o.from = [...me.pos]; o.t = 0; me.move = [0, 0]; face(o.n); say('colgado'); }
    // Lo mojado y el hielo suben la CD de escalar (space.slick lo dice quien conoce el clima). A una escalera de mano no la cambian.
    const slick = (g, o) => { const more = g && g.dc > 0 && space.slick ? space.slick(o?.p || me.pos, o?.n, me) : 0; return more ? {...g, dc: g.dc + more, name: g.name + (more > 2 ? ' con hielo' : /^(Muro|Tronco)/.test(g.name) ? ' mojado' : ' mojada')} : g; };
    // Agarrarse a una pared: 10 + Atletismo basta para lo fácil; lo difícil se tira una vez por pared.
    function cling(o) {
      if (!o.grip || noClimb(o.s)) return false; if (o.s?.ladder) return mount(o.s.ladder); if (me.laden) { if (nagged <= 0) { nagged = 4; say('aviso', {text: 'Con una mano ocupada no puedes trepar'}); } return false; } const grip = slick(o.grip, o), key = o.s, sum = 10 + who.athletics; if (!who.free && !passed.has(key) && sum < grip.dc) { if (tired > 0) return false; const d = roll(), total = d + who.athletics, ok = total >= grip.dc; say('tirada', {skill: 'Atletismo', d, total, dc: grip.dc, ok, name: grip.name}); if (!ok) { tired = 1.6; me.vel = [o.n[0] * 1.2, 1.4, o.n[2] * 1.2]; me.mode = 'air'; me.peak = me.pos[1]; return false; } }
      if (key) passed.add(key); stow(); me.mode = 'climb'; me.wall = o; me.vel = [0, 0, 0]; me.move = [0, 0]; face(o.n); if (me.pos[1] - me.floor.y < .3) me.pos[1] += .22; say('escala', {name: grip.name, feet: inFeet(who.pace(grip))}); return true;
    }
    function jump(dx, dz, run) {
      const h = run ? who.high : who.highStill, vy = sqrt(2 * G * h), air = 2 * vy / G, go = hypot(dx, dz) > .1, v = go ? max(me.speed, min((run ? who.leap : who.leapStill) / air, run ? 6.2 : 3.2)) : 0;
      me.vel = [dx * v, vy, dz * v]; me.mode = 'air'; me.peak = me.pos[1]; me.jumped = {from: [...me.pos], run}; say('salto', {run});
    }
    function act(want, dx, dz, run, manual = false) {
      if (me.mode === 'hang') return hoist(); if (me.mode === 'climb' || me.mode === 'ladder') { if (abyss() > HURTS && !(me.sure > 0)) { me.sure = 2.5; return say('aviso', {text: `Son ${Math.round(abyss() / FT)} pies hasta el suelo. Otra vez para soltarte de todos modos`}); } me.sure = 0; const n = me.wall.n; me.mode = 'air'; me.peak = me.pos[1]; me.vel = [n[0] * 1.6, 1, n[2] * 1.6]; rest = .5; return; }
      if (me.mode === 'rest') return rise(); if (me.mode === 'swim') { const e = offer(dx, dz); if (e.o) return up(e.o); if (e.ladder) return mount(e.ladder); me.diving = !me.diving; return; }
      if (rest > 0) return;
      const stair = stairContact();
      if (stair) {
        me.pos[1] = stair.y;
        me.floor = stair;
        return jump(want ? dx : 0, want ? dz : 0, run);
      }
      if (me.mode !== 'ground') return;
      const e = offer(dx, dz); if (!e) return; const o = e.o; if (e.act === 'Levantarse') return void lie(false); if (e.act === 'Pecho a tierra') return void lie(true);
      if (me.draw > 0 && ['Trepar', 'Escalar', 'Alcanzar el borde'].includes(e.act) && stow()) { me.after = {want, dx, dz, run}; return say('guarda'); }
      if (me.lockMenu && e.dc && (e.shutter || e.door)) {
        if (tired > 0) return;
        return me.lockMenu(e, pick => {
          const current = offer(Math.sin(me.yaw), Math.cos(me.yaw));
          if (me.mode !== 'ground' || tired > 0 || !current || current.dc !== e.dc ||
              current.door !== e.door || current.shutter !== e.shutter) return null;
          current.pick = pick;
          current.mod = pick ? (who.tools ?? who.D) : who.athletics;
          if (current.door) operate(current, false);
          else {
            current.ok = unlock(current, 'Ventana cerrada', current.dc);
            if (current.ok) current.shutter();
          }
          return current.ok;
        });
      }
      if (e.shutter) {
        if (tired <= 0 && unlock(e, 'Ventana cerrada', e.dc)) e.shutter();
        return;
      }
      if (e.seat) return void sit(e.seat); if (e.door) return operate(e, run, manual); if (e.ladder) return e.top ? descend(e.ladder) : mount(e.ladder); if (e.w) return through(e.w, run);
      if (me.crouch > .5 && room(...me.pos) < tall * .97 && e.act === 'Saltar') return say('techo');
      if (e.act === 'Pasar') return over(o, run); if (e.act === 'Subir' || e.act === 'Trepar') return up(o); if (e.act === 'Escalar') return void cling(o);
      if (e.act === 'Alcanzar el borde') { jump(0, 0, false); me.vel[1] = sqrt(2 * G * max(.3, o.rise - tall * 1.1)); me.vel[0] = -o.n[0] * .6; me.vel[2] = -o.n[2] * .6; return; }
      if (e.why && !run) say('aviso', {text: e.why}); jump(want ? dx : 0, want ? dz : 0, run && want);
    }
    function hoist() { const o = me.wall, w = window(-o.n[0], -o.n[2], o); if (w?.land) return through(w, false); const x = o.p[0] - o.n[0] * .3, z = o.p[2] - o.n[2] * .3, f = space.floorAt(x, z, o.top + .3); if (space.roomAbove(x, f.y + .03, z) < tall * .55) return say('aviso', {text: 'Arriba no cabes'}); o.up = [x, f.y, z]; o.rise = o.top - me.pos[1]; o.room = space.roomAbove(x, f.y + .03, z); up(o); }

    /* Instinto: nadie camina hacia una caída que lastima. Frena en la orilla y, si se insiste, se da la vuelta y se descuelga. Para lanzarse está el salto.
     * Andando también se descuelga de lo que mide más que uno; corriendo, eso lo brinca. */
    const sheer = (x, z, y, limit) => { const f = space.floorAt(x, z, y + .3).y, w = level(x, z); return y - (w - f > tall * .72 ? max(f, w - tall * .5) : f) > limit; }, abyss = () => { const p = me.pos, f = space.floorAt(p[0], p[2], p[1] + .1).y, w = level(p[0], p[2]); return p[1] - (w - f > tall * .72 ? max(f, w - tall * .5) : f); }, brave = o => !!o?.grip && (who.free || passed.has(o.s) || 10 + who.athletics >= slick(o.grip, o).dc);
    let nerve = 0, dread = 0, warned = 0;
    // ---- el agua
    // Hasta dónde llega el agua en un punto; −∞ si está seco.
    function level(x, z) { return space.water ? space.water(x, z) : -Infinity; }
    // Una orilla que se alcanza desde el agua: muelle, escalón o lancha a no más de lo que da el brazo.
    function shore(dx, dz) {
      const p = me.pos, w = level(p[0], p[2]); if (w === -Infinity || me.sunk > .35) return null; let best = null; for (let h = .04; h < 1.2; h += .11) { const v = space.ray([p[0], w + h, p[2]], [dx, 0, dz], R + .55); if (!v || abs(v.n[1]) > .6) continue; const l = hypot(v.n[0], v.n[2]), n = [v.n[0] / l, 0, v.n[2] / l]; if (n[0] * dx + n[2] * dz > -.35) continue; const x = v.p[0] - n[0] * .16, z = v.p[2] - n[2] * .16, f = space.floorAt(x, z, w + 1.25); if (f.y < w + .05 || f.y > w + 1.2 || f.n[1] < .7 || space.roomAbove(x, f.y + .03, z) < tall * .55 || best && best.top >= f.y) continue; best = {n, p: [v.p[0], f.y, v.p[2]], t: v.t, s: v.s, grip: null, top: f.y, rise: f.y - p[1], room: space.roomAbove(x, f.y + .03, z), up: [v.p[0] - n[0] * .34, f.y, v.p[2] - n[2] * .34]}; } return best;
    }
    function plunge(w) {
      const feet = max(0, (me.peak - w) / FT); me.mode = 'swim'; me.diving = false; me.pressed = 0; me.gulp = 0; stow(); me.sunk = 0; me.lift = 0; me.land = 0; say('chapuzon', {force: clamp(-me.vel[1] / 8, .1, 1), at: [me.pos[0], w, me.pos[2]]}); me.vel = [me.vel[0] * .45, max(-3.6, me.vel[1] * .5), me.vel[2] * .45];
      // Regla de la casa: el agua honda perdona los primeros 20 pies; del resto, CD 15 de Atletismo o Acrobacias para la mitad.
      const dice = min(20, floor((feet - 20) / 10)); if (dice > 0) { const best = max(who.athletics, who.acrobatics), d = roll(), ok = d + best >= 15; say('tirada', {skill: who.athletics >= who.acrobatics ? 'Atletismo' : 'Acrobacias', mod: best, d, total: d + best, dc: 15, ok, name: 'Clavado', good: 'Entras limpio: la mitad del daño.', bad: 'Caes de panzazo.'}); say('caida', {feet: Math.round(feet), dice, half: ok, water: true}); }
    }
    function swim(dt, want, dx, dz, input) {
      const p = me.pos, w = level(p[0], p[2]), float = w - tall * .80; let bottom = space.floorAt(p[0], p[2], p[1] + .6).y; if (w === -Infinity) { me.mode = 'air'; me.peak = p[1]; return; }
      if (!!input.crouch !== !!me.ducked) { me.ducked = !!input.crouch; me.diving = me.ducked; } if (float - bottom < .45) me.diving = false; me.crouch = max(0, me.crouch - dt * 4);
      // Agua brava: cada seis segundos, Atletismo CD 10; si falla, la corriente lo revuelca.
      const rough = space.rough?.() || 0; if (rough && !who.fish) { me.gulp = (me.gulp ?? 0) + dt; if (me.gulp > 6) { me.gulp = 0; const d = roll(), total = d + who.athletics, ok = total >= 10; say('tirada', {skill: 'Atletismo', d, total, dc: 10, ok, name: 'Agua brava', good: 'Mantienes la cabeza afuera.', bad: 'La corriente te revuelca.'}); if (!ok) me.tumble = 2; } } me.tumble = max(0, (me.tumble || 0) - dt);
      const go = me.tumble > 0 ? .15 : 1, aim = me.tumble > 0 ? float - .7 : me.diving ? max(bottom + .05, float - 1.5) : float, vy = clamp((aim - p[1]) * 2.4, -1, 1.1); me.vel[1] += (vy - me.vel[1]) * min(1, dt * 3.2);
      const top = who.swim * (me.burden ?? 1) * (input.run ? 1.6 : 1) * min(1, want) * go * (busy() ? .7 : 1), k = min(1, dt * (want ? 3 : 1.6)), f = space.flow ? space.flow(p[0], p[2]) : [0, 0], push = 1 + rough * 1.6; me.vel[0] += (dx * top - me.vel[0]) * k; me.vel[2] += (dz * top - me.vel[2]) * k;
      const x0 = p[0], z0 = p[2]; p[0] += (me.vel[0] + f[0] * push) * dt; p[2] += (me.vel[2] + f[1] * push) * dt; p[1] += me.vel[1] * dt; const wall = space.push(p, R, [.3, tall * .5, tall * .85]); bottom = space.floorAt(p[0], p[2], p[1] + .6).y; if (p[1] < bottom) { p[1] = bottom; me.vel[1] = max(0, me.vel[1]); }
      me.sunk = max(0, float - p[1]); me.wet = w - bottom; me.speed = hypot(me.vel[0], me.vel[2]); me.hasty = !!input.run && want > .3; if (want) me.yaw = turn(me.yaw, atan2(dx, dz), min(1, dt * 4.5)); me.floor = {y: bottom, n: [0, 1, 0], s: null};
      me.under = me.sunk > .28; if (me.under && !who.fish) { me.breath -= dt; if (me.breath <= 0) { me.breath = 0; if (me.diving) say('ahogo', {}); me.diving = false; } } else me.breath = min(who.breath || 60, me.breath + dt * (who.breath || 60) / 4);
      if (!me.diving && w - bottom < tall * .62) { me.mode = 'ground'; p[1] = max(p[1], min(bottom, p[1] + .25)); me.lift = clamp(p[1] - bottom, -.5, .5) * -1; p[1] = bottom; me.under = false; me.sunk = 0; me.crouch = 0; me.ducked = false; return; }
      // Empujar hacia el muelle lo sube solo; el botón también.
      if (!input.yielding && want > .5 && wall && wall.n[0] * dx + wall.n[2] * dz < -.4) { me.pressed += dt; if (me.pressed > .3) { const o = shore(dx, dz); if (o) { me.pressed = 0; me.under = false; me.sunk = 0; return up(o); } } } else me.pressed = 0;
    }
    // ---- sentarse y acostarse
    function seatBy(dx, dz) { if (!space.seats || !space.seats.length) return null; let best = null, l = 1.15; for (const s of space.seats) { if (s.by && s.by !== me || abs(s.y - me.pos[1]) > .5) continue; const x = s.at[0] - me.pos[0], z = s.at[1] - me.pos[2], d = hypot(x, z); if (d < l && (d < .3 || (x * dx + z * dz) / d > .5)) { l = d; best = s; } } return best; }
    /* Sentarse y acostarse van por etapas, y levantarse es lo mismo al revés: se acerca y se voltea, baja la cadera (a, de 0 a 1), y si va a acostarse, sube las piernas y se tiende (b, de 0 a 1).
     * k lleva la cuenta de 0 a 1. T: segundos en total; w: hasta dónde camina; s: dónde termina de sentarse. */
    const PLAN = {silla: {T: 1.5, w: .36, s: 1}, cama: {T: 3.3, w: .24, s: .52}, piso: {T: 1.5, w: 0, s: 1}, tendido: {T: 2.9, w: 0, s: .5}}, planOf = s => PLAN[s.floor ? s.kind === 'acuesta' ? 'tendido' : 'piso' : s.kind === 'acuesta' ? 'cama' : 'silla'];
    function sit(s) {
      if (me.mode !== 'ground' || s.by && s.by !== me) return false; me.drawn = false; s.by = me; const p = me.pos, r = me.rest = {seat: s, k: 0, a: 0, b: 0, v: 0, low: 0, from: [...p], yaw: me.yaw, up: false}, c = Math.cos(s.yaw), q = Math.sin(s.yaw);
      if (s.floor) { r.stand = r.edge = [...p]; r.face = s.yaw; } else if (s.kind === 'acuesta') { const u = (p[0] - s.at[0]) * c - (p[2] - s.at[1]) * q, half = s.half || .45, free = m => room(s.at[0] + c * m * (half + .35), s.y, s.at[1] - q * m * (half + .35)) > tall * .8 && !space.ray([s.at[0], s.y + .9, s.at[1]], [c * m, 0, -q * m], half + .5, {want: v => !v.ghost}); let m = u < 0 ? -1 : 1; if (abs(u) < half * .8 && !free(m) && free(-m)) m = -m; const at = k => [s.at[0] + c * m * k, s.y, s.at[1] - q * m * k]; r.edge = at(half - .10); r.stand = at(half + .24); r.face = atan2(c * m, -q * m); } else { r.edge = [s.at[0], s.y, s.at[1]]; r.stand = [s.at[0] + q * .30, s.y, s.at[1] + c * .30]; r.face = s.yaw; }
      // La interpolación de escalones pertenece a la marcha, no al mueble.
      me.lift = 0; me.low = false; me.work = null;
      me.mode = 'rest'; me.vel = [0, 0, 0]; me.speed = 0; me.lying = false; me.prone = 0; return true;
    }
    function rise() { if (me.rest) { me.rest.up = true; me.rest.to = null; } }
    /* En el suelo, donde esté. lie: tendido, si hay largo libre para el cuerpo; se prueba primero hacia donde ya mira. */
    function rug(lie = false) {
      const p = me.pos, r = me.rest; if (me.wet > .02) return say('aviso', {text: 'Aquí hay agua'}), false; if (r) { if (!r.seat.floor) return false; if (!lie) { if (r.seat.kind !== 'acuesta') return false; r.to = 'sienta'; return true; } if (r.seat.kind === 'acuesta') return false; }
      else if (me.mode !== 'ground' || me.slim > .3) return false; if (abs(space.floorAt(p[0], p[2], p[1] + .3).y - p[1]) > .3) return false; let yaw = me.yaw;
      if (lie) { const clear = a => { const d = [Math.sin(a), Math.cos(a)], w = [d[1], -d[0]]; for (const m of [-1, 1]) for (const k of [-.2, 0, .2]) for (const h of [.16, .4]) if (space.ray([p[0] + w[0] * k, p[1] + h, p[2] + w[1] * k], [d[0] * m, 0, d[1] * m], tall * (m > 0 ? .54 : .5), {want: v => !v.ghost})) return false; for (const k of [-.45, -.2, .25, .5]) if (abs(space.floorAt(p[0] + d[0] * k * tall, p[2] + d[1] * k * tall, p[1] + .4).y - p[1]) > .16 + .1 * abs(k)) return false; return true; }, list = r ? [0] : [0, PI / 8, -PI / 8, PI / 4, -PI / 4, PI / 2, -PI / 2, PI * .75, -PI * .75, PI]; let k = list.find(v => clear(yaw + v)); if (k === undefined) { say('aviso', {text: 'Aquí no cabes acostado'}); return false; } yaw += k; }
      const seat = {kind: lie ? 'acuesta' : 'sienta', floor: true, at: [p[0], p[2]], y: p[1], h: 0, yaw, by: null}; if (r) { r.seat.by = null; r.seat = seat; seat.by = me; r.k = PLAN.tendido.s * r.a; r.up = false; return true; } return sit(seat);
    }
    function resting(dt, want) {
      const r = me.rest, s = r.seat, L = planOf(s), soft = u => u * u * (3 - 2 * u), way = (u, v, k) => u.map((c, i) => lerp(c, v[i], k)); me.crouch = max(0, me.crouch - dt * 4); if (want > .3 && r.k > 0 && !me.asleep) r.up = true;
      // De acostado a sentado, sin pararse.
      if (r.to && !r.up) { r.k = max(L.s, r.k - dt / L.T); if (r.k <= L.s) { s.kind = 'sienta'; r.k = 1; r.to = null; } } else r.k = clamp(r.k + (r.up ? -1.15 : 1) * dt / L.T, 0, 1);
      const P = planOf(s), k = r.k, w = P.w ? soft(clamp(k / P.w, 0, 1)) : 1, was = me.pos; r.a = soft(clamp((k - P.w) / (P.s - P.w), 0, 1)); r.b = P.s < 1 ? soft(clamp((k - P.s) / (1 - P.s), 0, 1)) : 0; r.low = r.a * (s.floor ? .85 : .5) + r.b * (s.floor ? .85 : .75); r.low = min(1.5, r.low);
      const lie = [s.at[0], s.y, s.at[1]], n = r.a <= 0 ? way(r.from, r.stand, w) : r.b <= 0 ? way(r.stand, r.edge, r.a) : way(r.edge, lie, r.b); r.v = hypot(n[0] - was[0], n[2] - was[2]) / max(dt, 1e-4) * (r.a <= 0 ? 1 : 0); me.speed = 0; me.pos = n; me.yaw = r.b > 0 ? turn(r.face, s.yaw, min(1, r.b * 1.35)) : P.w ? turn(r.yaw, r.face, w) : turn(r.yaw, s.yaw, r.a); me.floor = {y: n[1], n: [0, 1, 0], s: null}; if (r.up && r.k <= 0) leave();
    }
    function leave() { const r = me.rest; if (!r) return; r.seat.by = null; me.rest = null; me.mode = 'ground'; me.pos = [...r.from]; rest = .25; const f = support(me.pos[0], me.pos[2], me.pos[1] + .3); me.pos[1] = f.y; me.floor = f; me.lift = 0; }
    function ledge(dt, want, dx, dz, run) {
      if (me.floor.s?.stairTread) {
        me.ledge = null;
        nerve = 0;
        return;
      }
      const p = me.pos, limit = run ? HURTS : min(HURTS, tall * 1.3), v = hypot(me.vel[0], me.vel[2]), out = v > .05 ? [me.vel[0] / v, me.vel[2] / v] : [dx, dz], look = .14 + v * .11; me.ledge = null; warned = max(0, warned - dt); if (!out[0] && !out[1]) return void (nerve = 0);
      // A lo que no se ha visto nadie le frena.
      if (space.blind?.(me)) return void (nerve = 0);
      let e = 0; for (let k = .06; k <= look + .001; k += .06) if (sheer(p[0] + out[0] * k, p[2] + out[1] * k, p[1], limit) && sheer(p[0] + out[0] * (k + .3), p[2] + out[1] * (k + .3), p[1], limit)) { e = k; break; } if (!e) return void (nerve = max(0, nerve - dt * 3)); if (rungs(out[0], out[1])?.top) return;
      // Hacia dónde queda el vacío: solo se frena eso, a lo largo de la orilla se sigue andando.
      let nx = 0, nz = 0; for (let i = 0; i < 16; i++) { const a = i / 8 * PI, x = Math.sin(a), z = Math.cos(a); if (sheer(p[0] + x * (e + .12), p[2] + z * (e + .12), p[1], limit)) { nx += x; nz += z; } } const l = hypot(nx, nz), n = l > .5 && (nx * out[0] + nz * out[1]) / l > .1 ? [nx / l, nz / l] : out;
      const go = me.vel[0] * n[0] + me.vel[2] * n[1], most = max(0, e - .10) * 7; if (go > most) { me.vel[0] -= n[0] * (go - most); me.vel[2] -= n[1] * (go - most); } if (sheer(p[0] + me.vel[0] * dt, p[2] + me.vel[2] * dt, p[1], limit)) me.vel = [0, 0, 0];
      const drop = p[1] - space.floorAt(p[0] + n[0] * (e + .3), p[2] + n[1] * (e + .3), p[1] + .3).y; me.ledge = {n, drop}; if (want < .5 || dx * n[0] + dz * n[1] < .6) return void (nerve = max(0, nerve - dt * 3)); nerve += dt;
      const o = nerve > .2 ? brink(n) : null; if (nerve > .2 && warned <= 0) { warned = 7; if (drop > HURTS) say('orilla', {feet: Math.round(drop / FT), dice: min(20, floor(drop / FT / 10 + .04)), hang: !!o}); } if (nerve > .5 && o) { if (stow()) return; if (me.draw <= 0) { nerve = 0; lower(o); } }
    }
    // De qué se cuelga uno: el canto justo delante de los pies y, si la pared de abajo se puede escalar, por ella.
    function brink(n) {
      const p = me.pos, see = h => space.ray([p[0] + n[0] * .95, p[1] - h, p[2] + n[1] * .95], [-n[0], 0, -n[1]], 1.3, {want: s => !s.ghost}); let hit = null; for (const h of [.3, .1, .55]) if ((hit = see(h)) && abs(hit.n[1]) < .6) break; else hit = null; if (!hit || noClimb(hit.s)) return null;
      const l = hypot(hit.n[0], hit.n[2]) || 1, N = [hit.n[0] / l, 0, hit.n[2] / l]; if (N[0] * n[0] + N[2] * n[1] < .5) return null; const f = space.floorAt(hit.p[0] - N[0] * .1, hit.p[2] - N[2] * .1, p[1] + .3), top = f.y; if (abs(top - p[1]) > .3) return null;
      const firm = see(1.1), s = firm && !noClimb(firm.s) && GRIPS[firm.s?.grip] ? firm.s : hit.s; return {n: N, p: [hit.p[0], top, hit.p[2]], top, s, grip: GRIPS[s?.grip] || null, rise: dangle(), room: tall * 2, up: [...p]};
    }
    // Descolgarse es trepar al revés: el mismo movimiento, contado hacia atrás.
    function lower(o) {
      const n = o.n, seat = [o.p[0] - n[0] * .3, o.top, o.p[2] - n[2] * .3]; say('descuelga'); play('trepar', [[...me.pos], [o.p[0] - n[0] * .08, o.top - tall * .12, o.p[2] - n[2] * .08], [o.p[0] + n[0] * (R + .03), o.top - tall * .62, o.p[2] + n[2] * (R + .03)], below(o)], 1.25, {n, hands: holds(o), rise: o.rise, seat, rev: true, then: () => { hang(o); still = 0; me.latch = 'down'; }});
    }
    /* Paredes angostas. Se mide el hueco y se compara con el cuerpo: si pasa de frente, sigue; si no, de lado y a media velocidad (así se cobra apretarse en 5e).
     * Un arma larga a la espalda abulta: si es lo único que estorba, se la descuelga, la lleva en la mano y la vuelve a colgar al salir. */
    /* packed: lo que abulta la mochila puesta, en metros; haul: cómo la lleva pecho a tierra (empuja o jala); laden: trae una mano ocupada. Los pone fh-mundo-mochila. */
    me.packed = 0; me.haul = null; me.laden = false; let crept = 0, caught = 0;
    const load = () => me.armed?.back && me.draw < 1 ? who.size.pack : 0, bulky = () => { if (nagged <= 0) { nagged = 4; say('mochila'); } }; let look_ = 0, nagged = 0, freed = 0;
    function squeeze(dt, want, dx, dz) {
      const size = who.size, was = me.tight; nagged = max(0, nagged - dt); let t = null, out = {r: R, k: 1, turn: 0}, d = want ? [dx, dz] : was?.axis; if (was && want) { const c = was.axis[0] * dx + was.axis[1] * dz; if (abs(c) > .25) d = [was.axis[0] * Math.sign(c), was.axis[1] * Math.sign(c)]; }
      if (d && (was || look_++ % 3 === 0)) t = Site.slot(space, me.pos, d[0], d[1], {height: H(), wide: max(size.wide * 1.15, 2 * R + .02) + .28}); if (t && !want && !t.here) t = null;
      me.tight = t; let side = false; if (t) {
        freed = 0; const pack = load(); t.fit = t.width >= max(size.wide * 1.15, 2 * R + .02) ? 'holgado' : t.width >= size.wide * 1.15 ? 'justo' : t.width >= size.deep + max(pack, me.packed) ? 'lado' : me.packed && t.width >= size.deep ? 'mochila' : t.width >= size.deep ? 'estorba' : 'no'; side = t.fit === 'lado';
        if (t.fit === 'estorba' && !me.drawn) { me.drawn = true; me.unslung = true; say('angosto', {pack: true}); } if (me.unslung && me.draw < 1) out.k = 0; if (t.fit === 'no' && nagged <= 0) { nagged = 5; say('angosto', {width: t.width, need: size.deep}); }
        if (t.fit === 'justo') { out.r = min(R, t.width / 2 - .015); out.k = .8; } if (side) { out.k = .5; if (me.slim > .7) out.r = clamp(t.width / 2 - .015, .05, R); }
        if (t.fit === 'mochila' && want) bulky(); if (want && !['no', 'estorba', 'mochila'].includes(t.fit) && abs(t.off) < .34) { const k = t.off * min(1, dt * 6); me.pos[0] += t.n[0] * k; me.pos[2] += t.n[1] * k; }
      } else if (me.unslung && (freed += dt) > .7) { me.unslung = false; me.drawn = false; }
      me.slim = clamp(me.slim + (side ? 1 : -1) * dt * 4, 0, 1); if (side) { const a = atan2(d[0], d[1]), near = v => abs(((v - me.yaw) % (2 * PI) + 3 * PI) % (2 * PI) - PI), lead = me.armed?.side === 'L' ? -1 : 1; me.flank = me.slim > .3 ? near(a + PI / 2) < near(a - PI / 2) ? 1 : -1 : lead; out.yaw = a + me.flank * PI / 2; } return out;
    }
    /* Pecho a tierra. El cuerpo ya no es un poste: cuentan la cabeza, el centro y los pies. Avanza a la mitad (gatear cuesta doble en 5e) y no se cae de ninguna orilla. */
    const spine = [.42, 0, -.42], along = (p, yaw, k) => [p[0] + Math.sin(yaw) * k * tall, p[1], p[2] + Math.cos(yaw) * k * tall];
    function lay(at, yaw, pack) {
      const q = [...at], flat = who.size.flat + pack; for (let i = 0; i < 4; i++) for (const k of spine) { const c = along(q, yaw, k), x = c[0], z = c[2]; space.push(c, .17, [.27, flat - .05]); q[0] += c[0] - x; q[2] += c[2] - z; }
      // Solo se limita el centro resuelto. Cabeza y pies pueden explorar el halo.
      if (bounded) clipHorizontal(q);
      for (const k of spine) { const c = along(q, yaw, k), f = space.floorAt(c[0], c[2], q[1] + .4); if (Site.blocked(space, c[0], c[2], .14, q[1] + .27, q[1] + flat - .05)) return null; if (k >= 0 && space.roomAbove(c[0], max(f.y, q[1] - .3) + .04, c[2]) + .04 < flat - .02) return null; }
      return reachable([[at[0], at[1] + .3, at[2]], [q[0], q[1] + .3, q[2]]]) ? q : null;
    }
    function lie(v = !me.lying) { if (!v) me.limp = null; if (v && me.wet > .25) { say('aviso', {text: 'Aquí hay agua'}); return false; }
      if (v === me.lying) return true; const p = me.pos; if (v) {
        if (me.mode !== 'ground' || me.slim > .3) return false; let q = null, yaw = me.yaw; for (const t of [0, .5, -.5, 1, -1, PI / 2, -PI / 2]) { q = lay(p, me.yaw + t, max(load(), me.packed)); if (q && hypot(q[0] - p[0], q[2] - p[2]) < .6) { yaw = me.yaw + t; break; } q = null; }
        if (!q) { if (me.packed && lay(p, me.yaw, load())) bulky(); else say('aviso', {text: 'Aquí no cabes acostado'}); return false; } me.lying = true; me.slide_ = [q[0] - p[0], q[2] - p[2], yaw]; me.vel = [0, 0, 0]; me.nook = null; say('suelo'); return true;
      }
      if (space.roomAbove(p[0], p[1] + .05, p[2]) < tall * .54) { say('techo'); return false; } me.lying = false; return true;
    }
    function crawling(dt, want, dx, dz) {
      const p = me.pos, x0 = p[0], z0 = p[2], yaw0 = me.yaw; me.low = false; me.roof = null; me.vel = [0, 0, 0]; me.speed = 0; me.slim = 0; me.tight = null; me.lean = 0; me.ledge = null; me.crouch = clamp(me.crouch + dt * 4, 0, .82);
      if (!me.lying) { me.prone = max(0, me.prone - dt / (who.rise ? .3 : .75)); me.tilt *= me.prone; const f = support(p[0], p[2], p[1] + .3); if (abs(f.y - p[1]) < .45) { p[1] = f.y; if (bounded) me.floor = f; } return; }
      const was = me.prone; me.prone = min(1, was + dt / .6); if (me.slide_) { const k = min(1, (me.prone - was) / max(1e-6, 1 - was)); p[0] += me.slide_[0] * k; p[2] += me.slide_[1] * k; me.slide_[0] *= 1 - k; me.slide_[1] *= 1 - k; me.yaw = turn(me.yaw, me.slide_[2], k); if (me.prone >= 1) me.slide_ = null; }
      if (bounded && (p[0] !== x0 || p[2] !== z0)) {
        clipHorizontal(p);
        me.floor = support(p[0], p[2], p[1] + .3);
        p[1] = me.floor.y;
      }
      const pack = max(load(), me.packed); nagged = max(0, nagged - dt); let v = 0; if (want && me.prone > .85) { let a = ((atan2(dx, dz) - me.yaw) % (2 * PI) + 3 * PI) % (2 * PI) - PI; const back = abs(a) > 2.3; if (back) a -= Math.sign(a) * PI; me.yaw += clamp(a, -1.7 * dt, 1.7 * dt); v = who.walk * .5 * max(0, Math.cos(a)) ** 2 * want * (back ? -.7 : 1) * (me.haul ? 2 / 3 : 1); }
      // Jalada bajo un techo bajo, a veces se atora: Atletismo CD 10 la zafa.
      if (me.haul === 'jala' && v && space.roomAbove(p[0], p[1] + .05, p[2]) < tall * .5) { if (caught > 0) { v = 0; if ((caught -= dt) <= 0) { const d = roll(), total = d + who.athletics, ok = total >= 10; caught = ok ? 0 : 1.6; say('tirada', {skill: 'Atletismo', d, total, dc: 10, ok, name: 'Mochila atorada', good: 'La zafas.', bad: 'Sigue atorada.'}); } } else if ((crept += abs(v) * dt) > 3) { crept = 0; if (roll() <= 5) { caught = 1.2; say('aviso', {text: 'Se atoró la mochila'}); } } }
      const go = (v_, yaw) => {
        const s = v_ < 0 ? -1 : 1, q = [x0 + Math.sin(yaw) * v_ * dt, p[1], z0 + Math.cos(yaw) * v_ * dt];
        if (bounded) clipHorizontal(q);
        const r = lay(q, yaw, pack);
        if (!r) return false;
        const f = support(r[0], r[2], p[1] + .3), h = along(r, yaw, .3 * s);
        if (p[1] - f.y > .4 || p[1] - space.floorAt(h[0], h[2], p[1] + .35).y > .6 || f.n[1] < STEEP) return false;
        p[0] = r[0]; p[2] = r[2]; p[1] = f.y; me.floor = f; return true;
      };
      if (want && me.prone > .85) { if (!go(v, me.yaw) && !go(v, yaw0)) { p[0] = x0; p[2] = z0; me.yaw = yaw0; }
        // ¿Es la mochila lo que topa? Casi no avanzó, y sin ella puesta sí cabría un poco más allá.
        if (me.packed && abs(v) > .05 && hypot(p[0] - x0, p[2] - z0) < abs(v) * dt * .4) { const s = Math.sign(v) * .2, q = lay([x0 + Math.sin(yaw0) * s, p[1], z0 + Math.cos(yaw0) * s], yaw0, load()); if (q && hypot(q[0] - x0, q[2] - z0) > .14) bulky(); }
        const c = along(p, me.yaw, .6); if (load() && !me.drawn && space.roomAbove(c[0], p[1] + .05, c[2]) + .05 < who.size.flat + load()) { me.drawn = true; me.unslung = true; say('angosto', {pack: true}); } }
      if (me.unslung) { const c = along(p, me.yaw, .62); if (min(...[c, p, along(p, me.yaw, -.62)].map(q => space.roomAbove(q[0], p[1] + .05, q[2]))) > who.size.flat + who.size.pack + .1) { if ((freed += dt) > .7) { me.unslung = false; me.drawn = false; } } else freed = 0; }
      me.speed = hypot(p[0] - x0, p[2] - z0) / max(dt, 1e-4); me.backing = v < 0; const y = k => { const c = along(p, me.yaw, k), f = space.floorAt(c[0], c[2], p[1] + .45); return clamp(f.y - p[1], -.5, .45); }; me.tilt += (atan2(y(.42) - y(-.42), .84 * tall) - me.tilt) * min(1, dt * 8);
    }
    // Asomarse: el cuerpo se queda; salen la cabeza y un hombro, o se alza lo justo sobre el borde.
    let told = false; const eyeOf = () => tall * (.93 - .36 * me.crouch);
    function peep(dt, want, input) {
      const ask = !!input.peek && want < .25 && me.slim <= 0; if (!input.peek) told = false; if (ask && !me.nook) { me.nook = Site.nook(space, me.pos, input.look ?? me.yaw, {height: tall, eye: eyeOf()}); if (me.nook) me.nook.eye = eyeOf(); else if (!told) { told = true; say('aviso', {text: 'Aquí no hay nada de qué asomarse'}); } }
      me.lean = clamp(me.lean + (ask && me.nook ? 1 : -1) * dt * 4.2, 0, 1); if (me.lean <= 0 && !ask) me.nook = null; if (me.nook && !want) me.yaw = turn(me.yaw, me.nook.yaw, min(1, dt * 9)); return me.nook?.kind === 'arriba' && ask ? clamp((.93 - (me.nook.eye + me.nook.off[1]) / tall) / .36, 0, .82) : null;
    }
    // Cuánto se corre la cabeza al asomarse, en el mundo.
    me.lie = lie; me.shift = () => me.nook && me.lean > 0 && me.nook.side ? me.nook.off.map(v => v * me.lean * me.lean * (3 - 2 * me.lean)) : [0, 0, 0]; me.canPeek = look => me.mode === 'ground' && !me.lying && me.prone <= 0 && me.slim <= 0 && !!Site.nook(space, me.pos, look, {height: tall, eye: eyeOf()});
    function clipAxis(p, axis, lo, hi) {
      p[axis] = clamp(p[axis], lo, hi);
      if ((p[axis] === lo && me.vel[axis] < 0) || (p[axis] === hi && me.vel[axis] > 0)) me.vel[axis] = 0;
    }
    function clipHorizontal(p) {
      clipAxis(p, 0, minX, maxX);
      clipAxis(p, 2, minZ, maxZ);
    }
    function ground(dt, want, dx, dz, input) {
      if (me.lying || me.prone > 0) return crawling(dt, want, dx, dz); [dx, dz] = steer(dt, want, dx, dz); const sq = squeeze(dt, want, dx, dz), rise = peep(dt, want, input);
      const p = me.pos, gap = k => beneath(p[0] + dx * k, p[1], p[2] + dz * k, dx, dz), ahead = want ? min(gap(.3), gap(.55)) : 9, here = room(...p), tight = min(here, ahead), must = tight < tall * 1.01, need = must ? clamp((1 - (tight - .05) / tall) / .40, .3, 1.2) : 0;
      me.low = must; me.roof = must ? tight : null; const bend = max(rise ?? (input.crouch ? .82 : 0), need); me.crouch += clamp(bend - me.crouch, -dt * 4.5, dt * 6);
      // Vadear es terreno difícil; donde ya no da pie, se nada.
      const sea = level(p[0], p[2]), dry = me.wet; me.wet = sea === -Infinity ? 0 : max(0, sea - p[1]); if (dry < .1 && me.wet >= .1) say('moja', {force: clamp(me.speed / 7 + me.land * .8, .1, .8), at: [p[0], sea, p[2]]}); if (me.wet > tall * .72) { me.mode = 'swim'; me.pressed = 0; me.gulp = 0; me.diving = false; me.ducked = !!input.crouch; me.sunk = 0; stow(); say('nada', {}); return swim(dt, want, dx, dz, input); } if (me.wet > tall * .3 && me.lying) me.lying = false;
      const beamed = me.balance > .5;
      // Solo exploración humana en suelo: input.metricGait elige el paso a 30 pies por 6 s, escalado por k.
      const gait = input.metricGait, factor = gait === 'walk' ? .5 : gait === 'jog' ? 1 : gait === 'run' ? 2 : 0;
      const pace = me.crouch > .3 ? who.sneak
        : factor && me.crouch < .3 && !beamed ? 30 * FT / 6 * (who.walk / WALK) * factor
        : input.run && me.crouch < .3 && !beamed ? who.run : who.walk;
      const top = (me.wet > tall * .22 ? .5 + .5 * clamp(1 - (me.wet / tall - .22) / .2, 0, 1) : 1) * pace * (beamed ? .7 : 1) * (space.mire ? space.mire(me.pos, me) : 1) * (me.vigor ?? 1) * (me.burden ?? 1) * min(1, want) * (me.tight && sq.k < 1 ? min(1, who.walk * sq.k / max(.1, input.run && me.crouch < .3 ? who.run : who.walk)) : 1), a = me.floor.n[1] < .95 && want ? clamp(1 - (-(me.floor.n[0] * dx + me.floor.n[2] * dz)) * .9, .45, 1.15) : 1, k = min(1, dt * 11);
      me.vel[0] += (dx * top * a - me.vel[0]) * k; me.vel[2] += (dz * top * a - me.vel[2]) * k; me.vel[1] = 0; ledge(dt, want, dx, dz, !!input.run); if (me.mode !== 'ground') return; const x0 = p[0], z0 = p[2]; p[0] += me.vel[0] * dt; p[2] += me.vel[2] * dt;
      if (bounded) clipHorizontal(p);
      const h = H(), wall = space.push(p, sq.r, [.42, h * .5, h * .78, h - .07], undefined, true);
      if (bounded) clipHorizontal(p);
      let f = support(p[0], p[2], p[1] + .4);
      if (f.y > -1e8 && (f.n[1] < STEEP && !f.s && f.y > p[1] + .002)) { p[0] = x0; p[2] = z0; f = support(x0, z0, p[1] + .4); }
      me.speed = hypot(p[0] - x0, p[2] - z0) / max(dt, 1e-4); if (sq.yaw !== undefined) me.yaw = turn(me.yaw, sq.yaw, min(1, dt * 9)); else if (want) me.yaw = turn(me.yaw, atan2(dx, dz), min(1, dt * 10)); me.sidle = me.slim > 0 ? ((p[0] - x0) * Math.cos(me.yaw) - (p[2] - z0) * Math.sin(me.yaw)) / max(dt, 1e-4) : 0;
      if (p[1] - f.y > .42) { const l = !input.run && want && rungs(dx, dz); if (l?.top) { p[0] = x0; p[2] = z0; return descend(l.ladder); } me.mode = 'air'; me.peak = p[1]; me.jumped = null; const v = max(hypot(me.vel[0], me.vel[2]), .8); if (hypot(me.vel[0], me.vel[2]) > .2) { const l = hypot(me.vel[0], me.vel[2]); me.vel[0] *= v / l; me.vel[2] *= v / l; } return; }
      me.lift += f.y - p[1]; me.lift = clamp(me.lift, -.5, .5); p[1] = f.y; me.floor = f; me.lift *= Math.exp(-dt * 13);
      if (f.n[1] < STEEP && !f.s) { const l = hypot(f.n[0], f.n[2]) || 1; p[0] += f.n[0] / l * dt * 2.2; p[2] += f.n[2] / l * dt * 2.2; }
      // Un tronco o una viga: camina despacio y con los brazos abiertos.
      let thin = 0; if (f.s) { const s = [dz || Math.cos(me.yaw), -(dx || Math.sin(me.yaw))], l = hypot(...s) || 1; thin = [1, -1].every(m => space.floorAt(p[0] + s[0] / l * .34 * m, p[2] + s[1] / l * .34 * m, p[1] + .1).y < p[1] - .5) ? 1 : 0; } me.balance += (thin - me.balance) * min(1, dt * 7);
      // Corriendo, la barda se toma antes de chocar con ella.
      if (!f.s?.stairTread && input.run && want > .5 && me.speed > 2 && rest <= 0 && !input.crouch && me.crouch < .2) { const o = probe(dx, dz, R + .50); if (o?.over && o.rise > .42 && o.rise < tall * .62 && o.room > tall * .55 && -(o.n[0] * dx + o.n[2] * dz) > .75) { me.pressed = 0; return over(o, true); } }
      // Empujar contra algo bajo lo pasa solo; lo alto pide el botón.
      if (!input.yielding && want > .5 && wall && wall.n[0] * dx + wall.n[2] * dz < -.55) { me.pressed += dt; const D = wall.s.door; if (D && !D.locked && abs(D.angle) < 1.2 && !D.busy && !D.spin && me.pressed > .08) { me.pressed = 0; return operate({act: 'Abrir', door: D}, input.run); } if (wall.s.ladder && me.pressed > .22) { const l = rungs(dx, dz); if (l) { me.pressed = 0; return mount(l.ladder); } } if (!f.s?.stairTread && !noClimb(wall.s) && me.pressed > (input.run ? .03 : .16)) { const o = probe(dx, dz); if (o && o.rise < tall * .62 && o.room > tall * .55 && !input.crouch && !hollow(wall)) { me.pressed = 0; const w = window(dx, dz); w ? w.land && through(w, false) : o.over && o.rise > .42 ? over(o, input.run) : up(o); } } } else me.pressed = 0;
    }
    // Una tabla con aire abajo (mesa, repisa): chocar con ella no es querer subirse. Para eso está el botón.
    const hollow = w => w.s.lo[1] > me.pos[1] + .3 && w.s.hi[1] - w.s.lo[1] < .3 && space.floorAt(me.pos[0] - w.n[0] * (R + .3), me.pos[2] - w.n[2] * (R + .3), w.s.hi[1] + .1).y > w.s.hi[1] - .1 && !space.ray([me.pos[0], w.s.lo[1] - .08, me.pos[2]], [-w.n[0], 0, -w.n[2]], R + .25);
    /* Con alas: en el aire, mantener el botón sube; soltarlo planea; agacharse baja aprisa. Nunca se cae uno: la cuenta de la caída empieza donde se pliegan. */
    const CEILING = 22, soar = (dt, want, dx, dz, input) => {
      const p = me.pos, top = who.fly || 3.2, k = min(1, dt * 2.6), v = [dx * top * want * (input.run || !who.fly ? 1 : .62), 0, dz * top * want * (input.run || !who.fly ? 1 : .62)], up = input.crouch ? -4.2 : input.act && who.fly ? (p[1] - space.ground(p[0], p[2]).y > CEILING ? 0 : 2.4) : who.fly ? -.9 : -1.5;
      me.vel[0] += (v[0] - me.vel[0]) * k; me.vel[2] += (v[2] - me.vel[2]) * k; me.vel[1] += (up - me.vel[1]) * min(1, dt * 4) + G * dt; if (want) me.yaw = turn(me.yaw, atan2(dx, dz), min(1, dt * 5)); me.peak = p[1]; me.float = (me.float || 0) + dt;
    };
    function air(dt, want, dx, dz, input = {}) {
      me.airborne = (me.airborne || 0) + dt; if (me.clipped) me.aloft = false; else if (who.glide && !me.aloft && (input.act && me.airborne > .22 && me.vel[1] < 1.4)) { me.aloft = true; me.float = 0; say('vuelo', {fly: who.fly > 0}); } if (me.aloft) soar(dt, want, dx, dz, input);
      const p = me.pos; me.vel[1] -= G * dt; const c = want && !me.aloft ? 2.4 * dt : 0; me.vel[0] += dx * c; me.vel[2] += dz * c; const v = hypot(me.vel[0], me.vel[2]); const cap = me.aloft ? max(6.4, who.fly * 1.05) : 6.4; if (v > cap) { me.vel[0] *= cap / v; me.vel[2] *= cap / v; }
      const was = [p[0], p[2]]; p[0] += me.vel[0] * dt; p[2] += me.vel[2] * dt;
      if (bounded) clipHorizontal(p);
      me.speed = v; me.peak = max(me.peak, p[1]); me.crouch = max(0, me.crouch - dt * 4);
      const wall = space.push(p, R, [.12, tall * .4, tall * .75, tall - .1]);
      if (bounded) clipHorizontal(p);
      if (!reachable([[was[0], p[1] + tall * .5, was[1]], [p[0], p[1] + tall * .5, p[2]]])) { p[0] = was[0]; p[2] = was[1]; me.vel[0] = me.vel[2] = 0; } if (wall) { const d = me.vel[0] * wall.n[0] + me.vel[2] * wall.n[2]; if (d < 0) { me.vel[0] -= wall.n[0] * d; me.vel[2] -= wall.n[2] * d; } }
      if (bounded) {
        // La normal de una pared oblicua puede volver a empujar hacia el borde.
        clipHorizontal(p);
        me.speed = hypot(me.vel[0], me.vel[2]);
      }
      if (me.vel[1] > 0) { const up = room(...p); if (up < tall + me.vel[1] * dt) { me.vel[1] = 0; p[1] += max(0, up - tall - .01); } }
      if (!me.aloft && rest <= 0 && me.vel[1] < 2.2 && !noClimb(wall?.s) && !space.blind?.(me)) { const gx = want ? dx : Math.sin(me.yaw), gz = want ? dz : Math.cos(me.yaw), o = probe(gx, gz, R + .3); if (o) { if (o.rise > tall * .62 && o.rise <= who.reach + .06 && o.room > tall * .5) return hang(o); if (o.rise <= tall * .62 && o.rise > .35 && o.room > tall * .55 && me.vel[1] < 0) return up(o); if (o.grip && want && o.rise > who.reach && (passed.has(o.s) || who.free || 10 + who.athletics >= slick(o.grip, o).dc)) return void cling(o); } }
      const y = p[1] + me.vel[1] * dt, f = support(p[0], p[2], p[1] + .3), sea = level(p[0], p[2]); if (sea - f.y > tall * .72 && y < sea - tall * .4) { p[1] = y; return plunge(sea); } if (me.vel[1] <= 0 && y <= f.y) { p[1] = f.y; me.floor = f; me.mode = 'ground'; const drop = me.peak - f.y, feet = drop / FT; me.land = clamp(-me.vel[1] / 9, .12, 1); me.vel[1] = 0; rest = .12; me.lift = 0; if (feet >= 10) say('caida', {feet: Math.round(feet), dice: min(20, floor(feet / 10))}); else say('aterriza', {force: me.land}); } else p[1] = y;
    }
    // De lado por una pared se avanza hasta donde haya roca: en un rincón no se atraviesa.
    const beside_ = (slip, side) => { if (abs(slip) < .05) return slip; const g = Math.sign(slip), p = me.pos; return [.35, .62].some(k => space.ray([p[0], p[1] + tall * k, p[2]], [side[0] * g, 0, side[2] * g], R + .06)) ? 0 : slip; };
    function climb(dt, want, dx, dz) {
      const p = me.pos, w = me.wall, n = w.n, side = left(n), firmly = me.latch === 'down' && want > 0, rise = firmly ? -want : -(dx * n[0] + dz * n[2]) * want, slip = firmly ? 0 : beside_((dx * side[0] + dz * side[2]) * want, side), top = who.pace(slick(w.grip, w) || undefined) * (me.burden ?? 1);
      /* A tirones, como escala la gente: despacio mientras la mano busca, rápido cuando las piernas empujan. El promedio es justo la velocidad de su hoja.
       * beat cuenta los ciclos (dos manos y dos pies) y armful cuánto se avanza en cada uno; el cuerpo saca de ahí a quién le toca moverse. */
      me.armful = tall * clamp(.22 + .13 * top, .27, .38); me.beat = me.beat || 0; const v = top / (1 - .42 * Math.cos(4 * PI * (me.beat - .40))); me.move = [slip * v * .8, rise * v]; me.speed = hypot(...me.move); const y0 = p[1], x0 = p[0], z0 = p[2];
      const q = [p[0] + side[0] * me.move[0] * dt, p[1] + me.move[1] * dt, p[2] + side[2] * me.move[0] * dt], see = h => space.ray([q[0] + n[0] * .35, q[1] + h, q[2] + n[2] * .35], [-n[0], 0, -n[2]], 1.35, {want: s => !!s.grip || !s.ghost}), chest = see(tall * .62), head = see(tall * .98), foot = see(tall * .16);
      // Un alero o un piso que sobresale: se suelta la pared y se cuelga de su orilla.
      if (rise > 0 && (room(p[0], p[1], p[2]) < tall * 1.04 || head && !GRIPS[head.s?.grip] || chest && !GRIPS[chest.s?.grip])) { const o = eave(p, n); if (o) return hang(o); }
      const hit = chest || foot; if (rise > 0 && !head) { const o = edge(q, n, w); if (o && o.rise <= tall * 1.02) { if (o.room > tall * .5) return up({...w, ...o}); return; } }
      if (noClimb(hit?.s)) return;
      if (!hit || !GRIPS[hit.s?.grip]) { if (rise < 0 && space.floorAt(p[0], p[2], p[1] + .3).y > p[1] - .1) return down(); if (abs(slip) > .1 || !hit || abyss() > HURTS) return; me.mode = 'air'; me.peak = p[1]; return; }
      if (rise > 0 && room(q[0], q[1], q[2]) < tall) return; const l = hypot(hit.n[0], hit.n[2]); if (l < .3) return; const m = [hit.n[0] / l, 0, hit.n[2] / l], k = min(1, dt * 9), N = [lerp(n[0], m[0], k), 0, lerp(n[2], m[2], k)], z = hypot(N[0], N[2]); w.n = [N[0] / z, 0, N[2] / z]; if (hit.s !== w.s) { w.s = hit.s; w.grip = GRIPS[hit.s.grip]; }
      // El cuerpo queda a un brazo de la pared, medido a la altura del pecho.
      const off = .33; me.pos = [lerp(q[0], hit.p[0] + m[0] * off, min(1, dt * 14)), q[1], lerp(q[2], hit.p[2] + m[2] * off, min(1, dt * 14))]; me.beat += hypot(((me.pos[0] - x0) * side[0] + (me.pos[2] - z0) * side[2]) * 1.9, me.pos[1] - y0) / me.armful; w.lean = foot && chest ? (chest.p[0] - foot.p[0]) * -m[0] + (chest.p[2] - foot.p[2]) * -m[2] : 0; me.yaw = turn(me.yaw, atan2(-w.n[0], -w.n[2]), min(1, dt * 9)); me.crouch = max(0, me.crouch - dt * 4);
      if (rise < 0) { const f = support(me.pos[0], me.pos[2], me.pos[1] + .3); if (f.y >= me.pos[1] - .02) { me.pos[1] = f.y; me.floor = f; down(); } }
    }
    function eave(p, n) { for (let h = tall * .8; h <= who.reach + .35; h += .09) { const v = space.ray([p[0] + n[0] * 1.5, p[1] + h, p[2] + n[2] * 1.5], [-n[0], 0, -n[2]], 1.75); if (!v || noClimb(v.s) || v.s?.grip) continue; const f = space.floorAt(v.p[0] - n[0] * .1, v.p[2] - n[2] * .1, p[1] + who.reach + .6), top = f.y, up = space.roomAbove(v.p[0] - n[0] * .1, top + .03, v.p[2] - n[2] * .1); if (noClimb(f.s) || f.n[1] < .5 || top < v.p[1] - .02 || top - p[1] > who.reach + .4 || up < tall * .5) continue; return {n, p: [v.p[0], top, v.p[2]], top, s: v.s, grip: null, rise: top - p[1], room: up}; } return null; }
    function edge(q, n, w) { for (const h of [.95, .8, .62, .45, .28]) { const v = space.ray([q[0] + n[0] * .35, q[1] + h * tall, q[2] + n[2] * .35], [-n[0], 0, -n[2]], 1.3); if (!v || noClimb(v.s)) continue; const x = v.p[0] - n[0] * .14, z = v.p[2] - n[2] * .14, f = space.floorAt(x, z, q[1] + tall * 1.3); if (noClimb(f.s) || f.y < v.p[1] - .05 || f.n[1] < .5) continue; return {p: [v.p[0], f.y, v.p[2]], top: f.y, rise: f.y - q[1], room: space.roomAbove(x, f.y + .03, z), up: [v.p[0] - n[0] * .32, space.floorAt(v.p[0] - n[0] * .32, v.p[2] - n[2] * .32, f.y + .35).y, v.p[2] - n[2] * .32], n}; } return null; }
    function down() { me.mode = 'ground'; me.latch = false; me.vel = [0, 0, 0]; rest = .2; const f = support(me.pos[0], me.pos[2], me.pos[1] + .35); me.pos[1] = f.y; me.floor = f; }
    function hanging(dt, want, dx, dz, input) {
      const w = me.wall, n = w.n, side = left(n), rise = held(want, input.v ?? -(dx * n[0] + dz * n[2]) * want, false), slip = (dx * side[0] + dz * side[2]) * want, v = who.pace(GRIPS.roca) * .7; me.move = [0, 0]; me.speed = 0; still += dt; if (w.t < .16) { w.t = min(.16, w.t + dt); const k = w.t / .16, g = below(w); me.pos = g.map((v, i) => lerp(w.from[i], v, k * (2 - k))); if (w.t < .16) return; }
      if (rise > .5 && still > .35) { still = 0; return hoist(); }
      // Abajo: si sabe bajar por la pared, baja; si el salto no lastima, se suelta; si lastima, hay que insistir.
      if (rise > -.6) dread = 0; else if (!brave(w) && abyss() > HURTS) { const before = dread; dread += dt; if (dread < 1.2 || me.latch === 'down') { if (before <= 0) say('aviso', {text: `Son ${Math.round(abyss() / FT)} pies hasta el suelo: no te sueltas. Suelta el control y mantén abajo si de verdad quieres caer`}); return; } }
      if (rise < -.6 && still > .3) { still = 0; dread = 0; if (w.grip && (brave(w) ? abyss() > .9 : abyss() > HURTS)) { me.pos[1] -= .25; if (cling(w)) return; } me.mode = 'air'; me.peak = me.pos[1]; me.vel = [n[0] * .6, 0, n[2] * .6]; rest = .6; return; }
      if (abs(slip) > .3) { const dir = Math.sign(slip), x = w.p[0] + side[0] * dir * (v * dt + .3), z = w.p[2] + side[2] * dir * (v * dt + .3), f = space.floorAt(x - n[0] * .14, z - n[2] * .14, w.top + .2), hit = space.ray([x + n[0] * .5, w.top - .12, z + n[2] * .5], [-n[0], 0, -n[2]], .9); if (hit && !noClimb(hit.s) && !noClimb(f.s) && abs(f.y - w.top) < .18) { const s = v * dt * dir; w.p = [w.p[0] + side[0] * s, w.top += clamp(f.y - w.top, -dt * .5, dt * .5), w.p[2] + side[2] * s]; me.pos = below(w); me.move = [slip * v, 0]; me.speed = abs(slip * v); } }
    }
    function scripted(dt) {
      const s = me.script, A = s.arc; s.t += dt; const done = min(1, s.t / s.dur); s.u = s.rev ? 1 - done : done; const n = s.path.length - 1, x = done * n, i = min(n - 1, floor(x)), k = x - i, P = j => s.path[clamp(j, 0, n)], a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
      me.pos = [0, 1, 2].map(m => .5 * (2 * b[m] + (c[m] - a[m]) * k + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * k * k + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * k * k * k)); if (A) { const u = s.u, rise = clamp((u - A.up) / (A.mid - A.up), 0, 1), fall = clamp((u - A.mid) / (A.down - A.mid), 0, 1), from = s.path[0], to = s.path[1], top = max(A.top, from[1] + .12, to[1] + .12); me.pos = [lerp(from[0], to[0], u), u < A.mid ? lerp(from[1], top, 1 - (1 - rise) * (1 - rise)) : lerp(top, to[1], fall * fall), lerp(from[2], to[2], u)]; } const aim = s.back && s.u > .42 ? s.yaw + PI : s.yaw; me.yaw = turn(me.yaw, aim, min(1, dt * 12)); me.crouch += clamp((s.low ? .85 : 0) - me.crouch, -dt * 3, dt * 3);
      if (done < 1) return;
      const landing = s.fromMode && mantleLanding(s.path[n]);
      if (s.fromMode && (!landing || landing.low && !s.low)) {
        me.pos = [...s.path[0]];
        me.mode = s.fromMode;
        me.script = null;
        rest = .2;
        return say('aviso', {text: 'Arriba no cabes'});
      }
      me.pos = [...s.path[n]];
      me.script = null;
      me.yaw = aim;
      if (s.then) return s.then();
      me.mode = 'ground';
      const f = landing?.floor || support(me.pos[0], me.pos[2], me.pos[1] + .35);
      if (me.pos[1] - f.y < .5) { me.pos[1] = f.y; me.floor = f; }
      else { me.mode = 'air'; me.peak = me.pos[1]; }
      const v = (s.keep || 0) * who.run * .7;
      me.vel = [-s.n[0] * v, 0, -s.n[2] * v];
      rest = .1;
      me.land = A ? .34 : .16;
      me.lift = 0;
    }
    // ---- escalera de mano: un riel. Solo se sube o se baja, un peldaño a la vez; a los lados no hay nada que pisar.
    // Quien llega empujando el control (de un tejado, de una ventana) no sube ni se suelta hasta que lo soltó una vez o pidió bajar.
    const held = (want, v, down = true) => { if (me.latch === 'down') { if (want) return -want; me.latch = false; return 0; } if (me.latch && (!want || down && v < -.25)) me.latch = false; return me.latch ? 0 : v; };
    const onLadder = (l, y) => [l.at[0] + l.n[0] * AWAY, y, l.at[1] + l.n[2] * AWAY];
    function rungs(dx, dz) {
      const p = me.pos; for (const l of space.ladders) { const x = p[0] - l.at[0], z = p[2] - l.at[1], out = x * l.n[0] + z * l.n[2], s = left(l.n), off = abs(x * s[0] + z * s[2]), to = -(dx * l.n[0] + dz * l.n[2]);
        if (off < .5 && out > .1 && out < .95 && p[1] > l.y0 - .7 && p[1] < l.y1 - .9 && to > .5) return {act: 'Subir la escalera', ladder: l};
        if (off < .5 && out < .5 && out > -1 && abs(p[1] - l.y1) < .7 && to < -.2) return {act: 'Bajar la escalera', ladder: l, top: true}; } return null;
    }
    const armPace = up => busy() ? up ? ONE_HAND : .95 : 1;
    function mount(l) { me.mode = 'ladder'; me.latch = false; me.ladder = l; me.wall = {n: l.n, grip: GRIPS.escalera}; me.vel = [0, 0, 0]; me.move = [0, 0]; me.crouch = 0; me.pos[1] = clamp(me.pos[1], l.y0 + .05, max(l.y0, l.y1 - .6)); say('escala', {name: 'Escalera', feet: inFeet(who.pace() * armPace(true)), one: busy()}); return true; }
    // Desde arriba: se da la vuelta y busca el primer peldaño con el pie.
    function descend(l) { const p = me.pos, end = onLadder(l, l.y1 - .62); play('bajarse', [[...p], [l.at[0] - l.n[0] * .16, l.y1 + .04, l.at[1] - l.n[2] * .16], onLadder(l, l.y1 - .2), end], 1.05, {n: l.n, hands: rails(l), step: l.y1, then: () => { mount(l); me.latch = true; }}); }
    const rails = l => { const s = left(l.n), at = m => [l.at[0] + s[0] * m, l.y1 + min(l.rails, .5) * tall / 1.75, l.at[1] + s[2] * m]; return {L: at(l.w / 2), R: at(-l.w / 2), rail: true}; };
    function ladder(dt, want, dx, dz, input) {
      const l = me.ladder, p = me.pos, k = min(1, dt * 14), ask = held(want, input.v ?? -(dx * l.n[0] + dz * l.n[2]) * want), go = abs(ask) > .25 ? ask : 0, slide = go < 0 && input.run, v = who.pace() * (me.burden ?? 1) * (input.run && go > 0 ? 1.35 : 1) * armPace(go > 0);
      me.slide = slide; me.yaw = turn(me.yaw, atan2(-l.n[0], -l.n[2]), min(1, dt * 12)); const spot = onLadder(l, 0); p[0] += (spot[0] - p[0]) * k; p[2] += (spot[2] - p[2]) * k;
      let up = slide ? busy() ? -2.7 : -3.4 : go * v; if (!go) { const g = (p[1] - l.y0) / RUNG, d = (Math.round(g - .1) + .1 - g) * RUNG; up = clamp(d / max(dt, 1e-4), -v * .6, v * .6); if (abs(d) < .004) up = 0; } // al soltar el control termina el peldaño y descansa
      const y = p[1] + up * dt; me.move = [0, up]; me.speed = abs(up);
      if (up > 0 && room(p[0], p[1], p[2]) < tall + .03) { me.move = [0, 0]; me.speed = 0; return; }
      const last = l.y1 - tall * .5; if (y >= last && go > 0) { const e = landing(l); if (e) return play('subir', [[...p], [spot[0], l.y1 - .22, spot[2]], [l.at[0] - l.n[0] * .06, e[1] + .06, l.at[1] - l.n[2] * .06], e], .95, {n: l.n, hands: rails(l), step: e[1], rise: e[1] - p[1]}); p[1] = min(max(p[1], last), y); return; }
      p[1] = min(y, l.y1); const f = support(p[0], p[2], p[1] + .3); if (up < 0 && p[1] <= f.y + .02) { p[1] = f.y; down(); if (slide) { me.land = .5; say('aterriza', {force: .5}); } }
    }
    function landing(l) { for (const k of [.42, .55, .7]) { const x = l.at[0] - l.n[0] * k, z = l.at[1] - l.n[2] * k, f = space.floorAt(x, z, l.y1 + .75); if (f.y > l.y1 - .6 && f.n[1] > .5 && room(x, f.y, z) > tall * .6) return [x, f.y, z]; } return null; }

    // ---- ventanas: un hueco con antepecho y dintel. Se busca en las piezas mismas, así que sirve cualquier hueco donde quepa el cuerpo.
    function window(dx, dz, from) {
      const p = me.pos, base = from ? from.top - tall * .5 : p[1]; let hit = null; for (const h of from ? [.46] : [.3, .5, .62]) { const v = space.ray([p[0], base + h * tall, p[2]], [dx, 0, dz], R + .6); if (v && abs(v.n[1]) < .3 && !v.s.door && (!hit || v.t < hit.t)) hit = v; } if (!hit || noClimb(hit.s) || hit.s?.stairTread) return null;
      const l = hypot(hit.n[0], hit.n[2]), n = [hit.n[0] / l, 0, hit.n[2] / l], s = left(n); if (n[0] * dx + n[2] * dz > -.6) return null; const at = (k, m = 0) => [hit.p[0] - n[0] * k + s[0] * m, hit.p[2] - n[2] * k + s[2] * m];
      // Se centra en el hueco: la persona no tiene que atinarle al medio.
      let sill = null, mid = 0; for (const m of [0, .15, -.15, .3, -.3]) { const c = at(.16, m), f = space.floorAt(...c, base + tall * .8), high = space.roomAbove(c[0], f.y + .02, c[1]); if (!noClimb(f.s) && f.y - base > .3 && f.y - base < tall * .8 && high > .7 && high < 2.4) { sill = {y: f.y, high}; mid = m; break; } } if (!sill) return null;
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
      const o = {n: [-n[0], 0, -n[2]], p: w.edge, top: w.sill, s: null, grip: null}; play('ventana', [...path, [w.edge[0] - n[0] * .3, w.sill - tall * .8, w.edge[2] - n[2] * .3], [w.edge[0] - n[0] * .3, w.sill - dangle(), w.edge[2] - n[2] * .3]], 1.7, {n, hands, hands2: holds(o), back: true, then: () => { hang(o); still = 0; me.latch = true; }});
    }

    // ---- puertas
    function doorway(dx, dz) {
      const p = me.pos; let best = null; for (const d of space.doors) { if (d.busy || d.spin || abs(p[1] - d.y) > .9) continue; const x = d.center[0] - p[0], z = d.center[2] - p[2], l = hypot(x, z); if (l > 1.7) continue; const across = abs((p[0] - d.hinge[0]) * d.n[0] + (p[2] - d.hinge[1]) * d.n[1]), along = (p[0] - d.hinge[0]) * d.dir[0] + (p[2] - d.hinge[1]) * d.dir[1], h = d.handle(d.face(p)), f = l > .2 ? (x * dx + z * dz) / l : 0, fh = ((h[0] - p[0]) * dx + (h[2] - p[2]) * dz) / (hypot(h[0] - p[0], h[2] - p[2]) || 1);
        if (d.open) { const ajar = abs(d.angle) < 1.2, hd = hypot(h[0] - p[0], h[2] - p[2]); const near = offLeaf(d, p, d.angle); if ((hd < 1.35 || near < 1.5) && (fh > .35 || f > .35 && l > .3 || near < .45) && (!best || l < best.l)) best = {act: abs(d.angle) < .6 ? 'Abrir' : 'Cerrar', door: d, l, hint: 'empuja o jala'}; continue; }
        if (across > 1.35 || along < -.2 || along > d.w + .2 || f < .45 || best && best.l < l) continue; const desdeDentro = d.privateHome && d.face(p) === d.face([d.house.center[0], d.y, d.house.center[1]]), key = d.locked && (desdeDentro || !!me.keys?.(d)), pick = d.locked && !key && who.tools !== null && who.tools >= who.athletics; best = {key, hint: d.locked ? '' : !d.only ? 'empuja o jala' : d.only === d.face(p) ? 'se jala' : 'se empuja', act: d.locked ? desdeDentro ? 'Quitar el cerrojo' : key ? 'Abrir con llave' : pick ? 'Abrir cerradura' : 'Forzar' : 'Abrir', door: d, l, pick, dc: d.locked && !key ? d.lock : undefined, mod: pick ? who.tools : who.athletics}; } return best;
    }
    /* Se toma la manija que se tiene más cerca, desde donde se esté, y se empuja o se jala. Un toque la abre o la cierra por completo; «manual»: quien juega
     * la mueve (input.swing, radianes) mientras mantiene el botón. Pasada cierta velocidad ya no se acompaña: sigue por su cuenta. */
    function unlock(e, name, dc) {
      const d = roll(), total = d + e.mod, ok = total >= dc;
      say('tirada', {skill: e.pick ? 'Herramientas de ladrón' : 'Atletismo', d, mod:e.mod, total, dc, ok, name,
        good:e.shutter ? 'El postigo cede.' : e.pick ? 'La cerradura cede.' : 'La puerta cede.', bad:'No cede.'});
      if (!ok) tired = 1.2;
      return ok;
    }
    function operate(e, run, manual = false) {
      const d = e.door, shut = e.act === 'Cerrar', p = me.pos, f = d.face(p); let force = false;
      if (manual && !shut && !d.locked) d.cancelDeferred?.();
      if (d.locked) { manual = false; if (tired > 0) return; const ok = e.key || unlock(e, 'Puerta con llave', d.lock); force = !e.pick && !e.key; if (ok) { d.locked = false; say('puerta', {ok, pick: e.pick}); } e.ok = ok; } else e.ok = true;
      // La mano es la que queda de ese lado, así el brazo no cruza el cuerpo. Si esa lleva el arma, la otra.
      const h = d.handle(f), {m} = d.frame(), off = (h[0] - p[0]) * -m[1] * f + (h[2] - p[2]) * m[0] * f, hand = spare() || (abs(off) < .06 ? f > 0 ? 'L' : 'R' : off > 0 ? 'L' : 'R'), way = d.way || d.only || -f;
      me.mode = 'door'; me.vel = [0, 0, 0]; me.crouch = min(me.crouch, .82); d.busy = me;
      me.task = {door: d, s: f, face: f, hand, shut, force, run, ok: e.ok, manual, moved: 0, held: 0, stage: 'toma', t: 0, grip: 0, push: 0, spin: 0, aim: null, goal: shut ? 0 : way * DOOR_OPEN, start: [...p], stuck: 0, home: d.side(p), keep: min(.31, abs((p[0] - d.hinge[0]) * d.n[0] + (p[2] - d.hinge[1]) * d.n[1])), carry: false, slides: shut, own: d.angle ? d.way : 0, yaw0: me.yaw,
        rate: force || run ? 7.5 : me.crouch > .4 ? 1.05 : 2.5, reach: (force ? .24 : run ? .16 : .3) * (.5 + .5 * who.ease)};
      if (e.ok && (!manual || shut)) { aside(me.task, Math.sign(me.task.goal - d.angle)); }
      if (!force) { const q = stand(me.task, p).at; me.task.reach = max(me.task.reach, hypot(q[0] - p[0], q[1] - p[2]) / 2.1); }
    }
    /* Si la hoja viene hacia uno, estorba quien esté dentro de su arco. Sale de él hacia afuera, por donde ya estaba, y la hoja le pasa por delante:
     * nunca cambia de lado de la hoja. k.spot: {at: ángulo donde se para, r: a cuánto de la bisagra}. Pegado a la bisagra, al abrir, retrocede con ella. */
    const polar = (d, w, q) => { const x = q[0] - d.hinge[0], z = q[2] - d.hinge[1]; return atan2((x * d.n[0] + z * d.n[1]) * w, x * d.dir[0] + z * d.dir[1]); }, onArc = (d, w, a, r) => { const c = Math.cos(a) * r, s = Math.sin(a) * r * w; return [d.hinge[0] + d.dir[0] * c + d.n[0] * s, d.hinge[1] + d.dir[1] * c + d.n[1] * s]; };
    function aside(k, to) {
      const d = k.door, w = d.way || k.own || d.only || to; if (k.spot || !to || to * d.face(me.pos) <= 0 || w * k.home <= 0) return; const opens = to * w > 0; if (opens && !k.carry && (k.start[0] - d.hinge[0]) * d.dir[0] + (k.start[2] - d.hinge[1]) * d.dir[1] < d.w * .42) return;
      const r = d.w + .28, a0 = clamp(polar(d, w, me.pos), .24, DOOR_OPEN - .1), now = d.angle * w, first = opens ? min(a0, now + REACH) : max(a0, now - REACH), free = a => { const q = onArc(d, w, a, r), b = [q[0], me.pos[1], q[1]]; space.push(b, R, [.42, tall * .5, tall * .78], v => !v.ghost && !v.door); return hypot(b[0] - q[0], b[2] - q[1]) < .08; };
      for (let i = 0; i < 12; i++) for (const e of i ? [1, -1] : [1]) { const a = first + e * i * .1; if (a < .24 || a > DOOR_OPEN - .1 || !free(a)) continue; k.spot = {at: i ? a : a0, r, w, side: d.face(me.pos), opens}; return; }
    }
    // Antes de que le pase, se acerca lo que haga falta para alcanzarla; después vuelve a su sitio. Quien la lleva a mano la sigue teniendo al alcance.
    function arc(k) { const o = k.spot, now = k.door.angle * o.w; let a = o.at; if (k.manual) a = clamp(a, now - REACH, now + REACH); else a = o.opens ? min(a, max(now, 0) + REACH) : max(a, now - REACH); return onArc(k.door, o.w, clamp(a, .24, DOOR_OPEN - .1), o.r); }
    // Qué tan lejos de la hoja, puesta en ese ángulo, queda alguien parado en q.
    const offLeaf = (d, q, a) => { const c = Math.cos(a), s = Math.sin(a), u = [d.dir[0] * c + d.n[0] * s, d.dir[1] * c + d.n[1] * s], x = q[0] - d.hinge[0], z = q[2] - d.hinge[1], t = clamp(x * u[0] + z * u[1], 0, d.w); return hypot(x - u[0] * t, z - u[1] * t); };
    /* Dónde se para quien la tiene tomada: de su lado, donde ya estaba. Al empujar no sigue a la manija, la mano se desliza por la hoja (hold);
     * al jalar solo sale de su camino, y desde el lado de la bisagra retrocede con ella. Solo quien va andando la acompaña y cruza (k.carry). */
    function hold(k, dt) {
      const d = k.door, {d: u, m} = d.frame(), top = d.w - .11, far = tall * .38, dist = r => hypot(d.hinge[0] + u[0] * r - me.pos[0], d.hinge[1] + u[1] * r - me.pos[2]); let g = top; if (k.slides) { while (g > .16 && dist(g) > far) g -= .02; if (dist(g) > far) g = clamp((me.pos[0] - d.hinge[0]) * u[0] + (me.pos[2] - d.hinge[1]) * u[1], .16, top); }
      k.g = k.g === undefined ? top : k.g + clamp(g - k.g, -dt * 3.5, dt * 3.5); k.flat = clamp((top - k.g) / .1, 0, 1); const o = k.s * lerp(.09, .045, k.flat); k.hold = [d.hinge[0] + u[0] * k.g + m[0] * o, d.y + 1.02 + .1 * k.flat, d.hinge[1] + u[1] * k.g + m[1] * o]; k.gone = dist(k.g);
    }
    // Ya está fuera del barrido de la hoja: más allá del canto, o ya le pasó.
    const clear = k => { const d = k.door, x = me.pos[0] - d.hinge[0], z = me.pos[2] - d.hinge[1]; return hypot(x, z) > d.w + .24 || past(k); };
    const past = k => { const o = k.spot; return !!o && (polar(k.door, o.w, me.pos) - k.door.angle * o.w) * (o.opens ? 1 : -1) < -.1; };
    function stand(k, from, pulls = false) {
      const d = k.door, {d: u, m} = d.frame(), arm = tall * (k.force ? .26 : .36), h = d.handle(0); let x = from[0], z = from[2]; const ax = v => d.hinge[0] + u[0] * v, az = v => d.hinge[1] + u[1] * v;
      const out = k.spot && !(k.carry && k.stage !== 'toma' && clear(k)); if (out) [x, z] = arc(k);
      let l = hypot(x - h[0], z - h[2]); if (!out && l > arm && !k.shut && (!k.slides || k.stage === 'toma') && !(k.passed && !k.manual && !k.carry)) { x = h[0] + (x - h[0]) / l * arm; z = h[2] + (z - h[2]) / l * arm; }
      else if (!out && k.slides && k.hold && k.gone > tall * .40) { const q = tall * .40 / k.gone; x = lerp(k.hold[0], x, q); z = lerp(k.hold[2], z, q); } // un pasito, sin salir de su lado
      const t = clamp((x - d.hinge[0]) * u[0] + (z - d.hinge[1]) * u[1], 0, d.w), nx = x - ax(t), nz = z - az(t), g = hypot(nx, nz), least = k.force ? .40 : .31; if (g < least) { const q = g > .02 ? [nx / g, nz / g] : [m[0] * k.face, m[1] * k.face]; x = ax(t) + q[0] * least; z = az(t) + q[1] * least; }
      if (!k.carry) { const c = ((x - d.hinge[0]) * d.n[0] + (z - d.hinge[1]) * d.n[1]) * k.home, lack = k.keep - c; if (lack > 0) { x += d.n[0] * lack * k.home; z += d.n[1] * lack * k.home; } }
      const c = min(d.w * .72, (k.g ?? d.w) * .85), look = [ax(c) - x, az(c) - z]; l = hypot(...look) || 1; return {at: [x, z], look: [look[0] / l, look[1] / l]};
    }
    /* Andar sin soltar la manija: el cuerpo va a donde uno quiera y la hoja lo sigue. Topar con ella la empuja; alejarse, la jala.
     * Si ya no da más y se insiste, se suelta. Devuelve hacia dónde mira. */
    /* Quien va hacia el hueco pero toparía con el marco se corre lo justo para entrar. No jala a quien camina a lo largo del muro ni a quien va a otra parte. */
    function funnel(dx, dz, want) {
      if (want < .3) return null; const p = me.pos; for (const d of space.doors) {
        if (abs(p[1] - d.y) > .6) continue; const rx = p[0] - d.hinge[0], rz = p[2] - d.hinge[1], off = rx * d.n[0] + rz * d.n[1], along = rx * d.dir[0] + rz * d.dir[1]; if (abs(off) > 1.25 || along < -.45 || along > d.w + .45) continue;
        const s = off >= 0 ? 1 : -1, into = -(dx * d.n[0] + dz * d.n[1]) * s, slip = dx * d.dir[0] + dz * d.dir[1]; if (into < .55 && !(abs(off) < .3 && abs(into) > .55)) continue; if (d.locked && !d.open) continue;
        // La hoja abierta también quita lugar: del lado de la bisagra se deja pasar entre ella y el otro marco.
        const a = d.angle, leaf = abs(a) > .3 ? max(0, Math.cos(a)) * d.w : 0, room = R + .06, lo = min(d.w / 2, (abs(a) > .3 ? leaf + .33 : room)), hi = d.w - room, l = lo > hi ? hi : lo, need = clamp(along, l, hi) - along; if (abs(need) < .01 || need * slip < -.35) continue;
        return {x: d.dir[0] * Math.sign(need), z: d.dir[1] * Math.sign(need), need: abs(need), off: abs(off)};
      } return null;
    }
    // Desvía el rumbo hacia el hueco: más cuanto más cerca está el muro.
    function steer(dt, want, dx, dz) { const f = funnel(dx, dz, want); if (!f) return [dx, dz]; const k = min(1.4, f.need / max(.12, f.off - .38)), x = dx + f.x * k, z = dz + f.z * k, l = hypot(x, z) || 1; return [x / l, z / l]; }
    function lead(k, dt, want, dx, dz) {
      const d = k.door, p = me.pos, leash = tall * .43, gap = .31, lever = k.g ?? d.w - .11, slid = lever < d.w - .13, was = d.angle, v = (me.crouch > .4 ? who.sneak : who.walk * .8) * min(1, want); [dx, dz] = steer(dt, want, dx, dz);
      k.lead = min(1, (k.lead || 0) + dt * 6); const q = [p[0] + dx * v * k.lead * dt, p[1], p[2] + dz * v * k.lead * dt]; space.push(q, R, [.42, tall * .5, tall * .78], x => !x.ghost && !x.door);
      const grip = a => { const c = Math.cos(a), s = Math.sin(a); return [d.hinge[0] + (d.dir[0] * c + d.n[0] * s) * lever, d.hinge[1] + (d.dir[1] * c + d.n[1] * s) * lever]; };
      const wrong = a => { const h = grip(a); return max(0, gap - offLeaf(d, q, a)) * 2 + (slid ? 0 : max(0, hypot(h[0] - q[0], h[1] - q[2]) - leash)); }, side = d.face(p), w = k.own || d.way || d.only, lo = w > 0 ? 0 : -DOOR_OPEN, hi = w < 0 ? 0 : DOOR_OPEN;
      // El menor giro que deja la manija a la mano sin que la hoja toque el cuerpo.
      let best = was, cost = wrong(was); if (cost > 1e-3) for (let i = 1; i <= 8; i++) for (const e of [1, -1]) { const a = clamp(was + e * i / 8 * (k.pulled ? 9 : 3.4) * dt, lo, hi); if (offLeaf(d, q, was) < gap && e === side && offLeaf(d, q, a) < offLeaf(d, q, was)) continue; const c = wrong(a); if (c < cost - 1e-5) { cost = c; best = a; } }
      if (best !== was && d.move((best - was) / dt, dt, me) === 'choca') best = was; k.aim += d.angle - was; k.spin = (d.angle - was) / dt;
      // Lo que la hoja no cede lo cede el cuerpo: no la atraviesa ni se estira de más.
      const {d: u, m} = d.frame(), x = q[0] - d.hinge[0], z = q[2] - d.hinge[1], t = clamp(x * u[0] + z * u[1], 0, d.w), n = [x - u[0] * t, z - u[1] * t], g = hypot(...n); if (g < gap) { const o = g > .02 ? [n[0] / g, n[1] / g] : [m[0] * side, m[1] * side]; q[0] += o[0] * (gap - g); q[2] += o[1] * (gap - g); }
      const h = grip(d.angle), l = hypot(q[0] - h[0], q[2] - h[1]); if (l > leash) { const back = min(l - leash, v * dt * 1.2); q[0] += (h[0] - q[0]) / l * back; q[2] += (h[1] - q[2]) / l * back; k.taut = max(0, (k.taut || 0) + (abs(d.angle - was) < .6 * dt && (dx * (q[0] - h[0]) + dz * (q[2] - h[1])) / l > .2 ? dt : -dt)); } else k.taut = 0;
      { const x = q[0] - p[0], z = q[2] - p[2], l = hypot(x, z), c = min(1, (v * 1.4 + .3) * dt / (l || 1)); p[0] += x * c; p[2] += z * c; } k.start = [...p]; k.home = d.side(p); k.keep = min(.31, abs((p[0] - d.hinge[0]) * d.n[0] + (p[2] - d.hinge[1]) * d.n[1])); k.spot = null; k.slides = slid; k.pulls = false;
      if (k.taut > .3) { k.stage = 'suelta'; k.spin = 0; }
      const to = [h[0] - p[0], h[1] - p[2]], c = (to[0] * dx + to[1] * dz) / (hypot(...to) || 1); if (!k.way || k.way[0] * dx + k.way[1] * dz < .5) { k.way = [dx, dz]; me.backing = c < -.35; } /* de espaldas o de frente se decide al cambiar de rumbo, no a media marcha */ if (!k.pulled) { k.aim = d.angle; k.spin = 0; } return me.backing ? [-dx, -dz] : [dx + to[0] * .6, dz + to[1] * .6];
    }
    function dooring(dt, input = {}, want = 0, dx = 0, dz = 0) {
      const k = me.task, d = k.door, x0 = me.pos[0], z0 = me.pos[2]; k.t += dt; k.carry = !k.manual && !k.shut && want > .5 && (dx * d.n[0] + dz * d.n[1]) * -k.home > .4; let spin = 0, go = stand(k, k.stage === 'toma' ? k.start : me.pos, k.pulls);
      if (k.tidy && k.stage !== 'suelta' && d.traffic(me)) {
        k.stage = 'suelta'; k.spin = 0;
      }
      if (k.stage === 'toma') {
        const u = clamp(k.t / k.reach, 0, 1), g = u * u * (3 - 2 * u); k.grip = g; me.pos[0] = lerp(k.start[0], go.at[0], g); me.pos[2] = lerp(k.start[2], go.at[1], g); if (k.manual) { k.swing = (k.swing || 0) + (input.swing || 0); k.moved += abs(input.swing || 0); }
        if (u >= 1) { k.stage = k.ok ? 'gira' : 'forcejea'; k.t = 0; k.aim = d.angle + (k.swing || 0); }
      } else if (k.stage === 'forcejea') { k.push = Math.sin(clamp(k.t / .5, 0, 1) * PI); if (k.t > .5) k.stage = 'suelta'; }
      else if (k.stage === 'gira') {
        if (k.manual) {
          // Un toque sin arrastrar: que lo haga sola. El control de caminar también empuja o jala.
          // Soltarla a medio tirón la avienta: el impulso que llevaba la mano sigue en la hoja.
          const gap = k.aim - d.angle; if (!input.act) { if (k.moved < .06 && k.held < .3) { k.manual = false; } else if (abs(gap) > .3) { k.spin = Math.sign(gap) * max(abs(k.spin), min(8, 3.4 + abs(gap) * 5)); k.hurl = true; } else { if (abs(d.angle) < .14 && d.angle) { d.turn(0, me); d.way = 0; d.tell('cierra', .5); } k.stage = 'suelta'; } }
          k.held += dt; const ask = input.swing || 0; k.pulled = abs(ask) > 1e-4; k.moved += abs(ask);
          // Cerrada, la mano decide hacia dónde: empujar o jalar. El pestillo pide un tironcito para salir.
          const w = k.own || d.way || d.only, lo = w > 0 ? 0 : -DOOR_OPEN, hi = w < 0 ? 0 : DOOR_OPEN; k.aim = clamp(k.aim + ask, lo, hi); spin = !d.angle && abs(k.aim) < .06 ? 0 : clamp((k.aim - d.angle) * 16, -9, 9); if (!d.angle && d.only && ask * d.only < -.001 && k.aim === 0 && !k.told && (k.wrong = (k.wrong || 0) + abs(ask)) > .5) { k.told = true; say('aviso', {text: d.only === k.face ? 'Esta puerta se jala' : 'Esta puerta se empuja'}); }
        }
        const led = k.manual && want > .15; if (led) k.moved += dt;
        if (!k.manual) { const left = k.goal - d.angle; spin = Math.sign(left) * min(k.rate, max(.8, abs(left) * 9)); if (k.force || k.run) spin = Math.sign(left) * k.rate; }
        { const to = Math.sign(k.hurl ? k.spin : spin); if (!led) aside(k, to); k.pulls = to * d.face(me.pos) > 0; k.slides = !k.spot && (k.shut || !!to && !k.pulls && !k.carry && !k.force); k.passed = past(k); if (k.pulls && !clear(k)) { k.hurl = false; spin = clamp(spin, -2.4, 2.4); k.spin = clamp(k.spin, -2.4, 2.4); } if (to && (k.stage === 'gira' || k.hurl)) { const next = d.angle + to * max(.05, abs(k.spin) * dt * 1.5), now = offLeaf(d, me.pos, d.angle), then = offLeaf(d, me.pos, next); k.blocked = then < .255 && then < now - 1e-4; } else k.blocked = false; }
        if (k.blocked) { spin = 0; k.spin = 0; k.hurl = false; k.stage = 'gira'; k.jam = (k.jam || 0) + dt; if (k.jam > .9 && !(k.manual && input.act)) { k.stage = 'suelta'; say('aviso', {text: 'No hay lugar para que abra hacia ti'}); } } else k.jam = 0;
        if (!k.hurl && !k.pulls && !k.force && !k.slides) { const h = d.handle(0), l = hypot(h[0] - me.pos[0], h[2] - me.pos[2]); if (l > tall * .42 && abs(spin) < FLING) spin *= .3; } // que el cuerpo alcance a la hoja
        if (!k.hurl) k.spin += clamp(spin - k.spin, -dt * 60, dt * 60); k.push = clamp(k.spin * -k.face / 3, -1, 1);
        // Fuera de alcance y sin nadie que la guíe: un último impulso, lo justo para que llegue sola.
        if (!k.manual && !k.carry && !k.force && !k.hurl && k.stage === 'gira' && k.gone > tall * .47 && k.grip > .9 && (k.slides || k.passed)) { const left = k.goal - d.angle; if (abs(left) > .05) { d.spin = Math.sign(left) * max(abs(k.spin) * .6, abs(left) * .95 + .35); d.thrower = me; me.flung = d; k.stage = 'suelta'; } }
        if (k.stage === 'gira' && (abs(k.spin) > FLING || k.hurl)) { d.spin = Math.sign(k.spin) * max(abs(k.spin), k.manual ? min(8, 3.4 + abs(k.aim - d.angle) * 5) : 0); d.thrower = k.pulls && !clear(k) ? null : me; me.flung = d; k.threw = true; k.stage = 'suelta'; say('portazo', {shut: k.spin * d.way < 0}); }
        else if (k.stage === 'gira') { const r = d.move(k.spin, dt, me); if (r === 'choca') { k.spin = 0; k.stuck += dt; k.aim = d.angle; if (!k.manual && k.stuck > .7) { k.stage = 'suelta'; say('aviso', {text: 'Hay alguien en medio de la puerta'}); } } else { k.stuck = 0; if (!k.manual && (r || abs(k.goal - d.angle) < .012)) { if (!k.goal && d.angle && d.turn(0, me)) { d.way = 0; d.tell('cierra', .8); } k.stage = 'suelta'; } } go = stand(k, me.pos, k.pulls); }
        if (led && k.stage === 'gira') { const l = lead(k, dt, want, dx, dz), n = hypot(...l) || 1; go = {at: [me.pos[0], me.pos[2]], look: [l[0] / n, l[1] / n]}; } else { me.backing = false; k.lead = 0; k.way = null; }
      }
      k.face = d.face(me.pos); k.s += clamp(k.face - k.s, -dt * 7, dt * 7); if (k.stage !== 'toma') { const v = who.walk * 1.7 * dt, gx = go.at[0] - me.pos[0], gz = go.at[1] - me.pos[2], l = hypot(gx, gz), q = k.threw ? 0 : min(1, v / (l || 1)); me.pos[0] += gx * q; me.pos[2] += gz * q; }
      if (k.stage === 'suelta') { k.out = (k.out || 0) + dt; const time = k.threw ? .16 : .2; k.grip = 1 - clamp(k.out / time, 0, 1); k.push = k.threw ? k.push : k.push * Math.exp(-dt * 12); if (k.out >= time) { d.busy = null; me.task = null; me.backing = false; me.mode = 'ground'; rest = .1; me.pressed = 0; } }
      space.push(me.pos, R, [.42, tall * .5, tall * .78], v => !v.ghost && !v.door); if (!k.force) { const x = me.pos[0] - x0, z = me.pos[2] - z0, l = hypot(x, z), c = min(1, 3.3 * dt / (l || 1)); me.pos[0] = x0 + x * c; me.pos[2] = z0 + z * c; } const f = support(me.pos[0], me.pos[2], me.pos[1] + .4); if (abs(f.y - me.pos[1]) < .45) { me.lift = clamp(me.lift + f.y - me.pos[1], -.5, .5); me.pos[1] = f.y; me.floor = f; } me.lift *= Math.exp(-dt * 13);
      hold(k, dt); me.yaw = turn(me.yaw, atan2(go.look[0], go.look[1]), min(1, dt * 12)); me.speed = min(who.walk, hypot(me.pos[0] - x0, me.pos[2] - z0) / max(dt, 1e-4));
    }
    // Enfundar o desenfundar. Se puede caminando; en una puerta o a media barda, espera.
    function sheathe(v) { if (!me.armed || ['climb', 'hang', 'swim', 'rest'].includes(me.mode)) return false; const next = v === undefined ? !me.drawn : !!v; if (!next && me.armed.back && me.tight?.here && me.tight.width < who.size.deep + who.size.pack) { say('aviso', {text: 'Aquí no cabe a la espalda'}); return false; } me.unslung = false; me.drawn = next; me.after = null; return true; }
    function arm(dt) {
      if (!me.armed) return; const calm = me.mode === 'script' || me.mode === 'door' ? 0 : 1; me.draw = clamp(me.draw + (me.drawn ? 1 : -1) * dt / (me.armed.time || .8) * calm, 0, 1);
      if (me.after && me.draw <= 0) { const a = me.after; me.after = null; if (me.mode === 'ground') act(a.want, a.dx, a.dz, a.run); }
    }
    // Otros modos (guiones, nado, escalera...) también pueden desplazar o sustituir pos.
    function edges(start, dt) {
      if (bounded) {
        const [x, , z] = me.pos;
        clipHorizontal(me.pos);
        if (x !== me.pos[0] || z !== me.pos[2])
          me.speed = hypot(me.pos[0] - start[0], me.pos[2] - start[2]) / max(dt, 1e-4);
        return;
      }
      const m = who.bound; if (m) { me.pos[0] = clamp(me.pos[0], -m, m); me.pos[2] = clamp(me.pos[2], -m, m); }
    }
    // input: x,z hacia dónde (de -1 a 1, en el mundo), v (subir o bajar en escalera, sin importar la cámara), run, crouch, act (mantener o soltar: cuenta al apretar), swing (cuánto se mueve la puerta que se tiene agarrada).
    function step(dt, input = {}) {
      const start = bounded && [...me.pos];
      // Si se interrumpe el piloto por conversación, peligro o cambio de plan, ceder el turno.
      if (me.doorTurn && (me.doorTurn.absent += dt) > .6) me.doorTurn.cancel();
      // Las coordenadas de ruta se mantienen en el piso. El cuerpo sube por peldaños.
      const bench = me.bench;
      if (bench?.stage) {
        if (input.act || input.jump || input.crouch || input.x || input.z || me.cast || me.bash ||
            (bench.stage !== 'return' && me.work !== bench.work)) {
          O.interruptStand(me); me.work = null;
        } else {
          input = O.transport(me,min(dt,.05));
          // Al colocar la pieza el suelo de referencia sigue siendo la base, no la tapa.
          if (me.bench?.placed && !me.bench.stage) return me;
        }
      } else if (bench) {
        const interrupt = input.act || input.jump || input.crouch || hypot(input.x || 0, input.z || 0) > .05;
        if (me.mode !== 'ground' || me.work !== bench.work || me.cast || me.bash || interrupt) bench.down = true;
        if (bench.down && me.work === bench.work) me.work = null;
        const delta = min(dt, .05) / (.42 * bench.n);
        bench.k = clamp(bench.k + (bench.down ? -delta : delta), 0, 1);
        if (me.mode !== 'ground' || bench.down && (!bench.rise || bench.k <= 0)) {
          if (bench.stand && !interrupt && me.mode === 'ground' && !me.cast && !me.bash) {
            O.liftStand(me,bench.stand); bench.stage = 'return'; bench.time = 0;
            return me;
          }
          O.interruptStand(me);
        }
        else if (bench.down || bench.k < 1 || bench.stand) {
          me.vel = [0,0,0]; me.speed = me.lift = 0;
          me.yaw = bench.yaw; return me;
        }
      }
      if (me.approach) {
        const q = me.approach, dx = q[0]-me.pos[0], dz = q[2]-me.pos[2], d = hypot(dx,dz);
        if (me.mode !== 'ground' || input.act || input.jump || input.crouch || input.x || input.z) me.approach = null;
        else if (d > .025) {
          const v = min(.52, d * 2.6) / d;
          input = {...input, x: dx*v, z: dz*v, run: false};
        }
      }
      // Nadie queda debajo del terreno: si aparece enterrado, sale a la superficie.
      if (me.mode !== 'script') { const g = space.ground(me.pos[0], me.pos[2]).y; if (me.pos[1] < g - .02) { me.pos[1] = g; me.vel[1] = max(0, me.vel[1]); } }
      dt = min(dt, .05); let dx = input.x || 0, dz = input.z || 0; const want = min(1, hypot(dx, dz)); if (want > .05) { dx /= hypot(input.x || 0, input.z || 0); dz /= hypot(input.x || 0, input.z || 0); } else dx = dz = 0; const go = want > .05 ? want : 0;
      rest = max(0, rest - dt); tired = max(0, tired - dt); me.sure = max(0, (me.sure || 0) - dt); if (!want) { if (me.latch === 'down') me.latch = false; } if (me.mode !== 'ground' && me.mode !== 'swim') me.wet = 0; if (me.mode !== 'ground') { me.ledge = me.tight = me.nook = null; me.lying = false; me.lean = 0; me.prone = max(0, me.prone - dt * 4); me.slim = max(0, me.slim - dt * 5); } me.land = max(0, me.land - dt * 3.2); const fx = go ? dx : Math.sin(me.yaw), fz = go ? dz : Math.cos(me.yaw), pressed = input.act && !lastAct; lastAct = !!input.act; me.hurry = !!input.run;
      arm(dt); if (me.flung) { me.flung.tick(dt); if (!me.flung.spin) me.flung = null; } if (pressed) {
        act(go, fx, fz, !!input.run, input.swing !== undefined);
        if (input.tidy && me.task?.shut) me.task.tidy = true;
      }
      if (me.mode === 'ground') ground(dt, go, dx, dz, input); else if (me.mode === 'air') air(dt, go, dx, dz, input); else if (me.mode === 'climb') climb(dt, me.armed && me.draw > 0 ? 0 : go, dx, dz); else if (me.mode === 'ladder') ladder(dt, go, dx, dz, input); else if (me.mode === 'door') dooring(dt, input, go, dx, dz); else if (me.mode === 'swim') swim(dt, go, dx, dz, input); else if (me.mode === 'rest') resting(dt, go); else if (me.mode === 'hang') me.armed && me.draw > 0 ? hanging(dt, 0, 0, 0, {}) : hanging(dt, go, dx, dz, input); else scripted(dt); edges(start, dt);
      if (me.mode !== 'air') { me.aloft = false; me.airborne = 0; } if (me.mode !== 'ground') me.balance = max(0, me.balance - dt * 5); me.offer = offer(fx, fz); return me;
    }
    me.releaseDoor = () => {
      me.doorTurn?.cancel();
      if (me.task?.door.busy === me) me.task.door.busy = null;
      if (me.flung) { me.flung.spin = 0; me.flung.thrower = null; me.flung = null; }
      me.task = null; me.backing = false;
      if (me.mode === 'door') me.mode = 'ground';
    };
    me.step = step; me.sheathe = sheathe; me.busyHand = () => busy() ? me.armed.side : null; me.offerAt = offer; me.sit = sit; me.rise = rise; me.rug = rug; me.shore = shore; me.put = (p, y = me.yaw) => { me.limp = null; me.releaseDoor(); O.release(me); me.approach = null; if (me.rest) { me.rest.seat.by = null; me.rest = null; } me.wet = me.sunk = 0; me.under = me.diving = false; me.pos = [...p]; me.yaw = y; me.vel = [0, 0, 0]; if (bounded) clipHorizontal(me.pos); me.mode = 'ground'; me.script = me.tight = me.nook = null; me.lying = false; me.prone = me.slim = me.lean = me.tilt = 0; const f = support(me.pos[0], me.pos[2], me.pos[1] + .5); me.pos[1] = f.y; me.floor = f; me.peak = f.y; me.lift = 0; };
    me.put(at); return me;
  }

  /* ¿Cuánto te tapa lo que hay entre tú y quien mira? De 0 (a la vista) a 1 (no te ve).
   * Agachado detrás de algo que cubra la mitad, o entre pasto alto, tienes ventaja en Sigilo sin pedirla. */
  function cover(space, eye, p, height, want, shift = [0, 0, 0]) { let hid = 0; const s = [0.12, .38, .64, .92]; for (const k of s) { const out = k > .9 ? 1 : k > .6 ? .55 : 0, t = [p[0] + shift[0] * out, p[1] + height * k, p[2] + shift[2] * out], v = [t[0] - eye[0], t[1] - eye[1], t[2] - eye[2]], l = hypot(...v) || 1; if (space.ray(eye, v.map(c => c / l), l - .15, {land: true, want: want || (q => !q.ghost || q.veil)})) hid++; } return hid / s.length; }
  function hiding(space, me, eyes, {grass = 0, dark = false} = {}) {
    const h = stature(me), shift = me.shift?.() || [0, 0, 0], peek = me.lean > .5, sneak = me.crouch > .5 || me.prone > .5 || peek; let worst = 1; for (const e of eyes) worst = min(worst, cover(space, e, me.pos, h, null, shift)); const deep = grass > 0 && h < grass * 1.35;
    const level = worst >= 1 ? 'total' : worst >= .75 ? 'tres cuartos' : worst >= .5 ? 'media' : 'ninguna'; return {cover: worst, level, sneak, peek, prone: me.prone > .5, grass: deep, advantage: sneak && (worst >= .5 || deep || dark), bonus: worst >= .75 ? 5 : worst >= .5 ? 2 : 0};
  }
  return {traits, walker, cover, hiding, stature, left, inFeet, GRIPS, FT, RUNG, ONE_HAND, RADIUS: R};
});
