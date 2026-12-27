/* Lumen · mundo sin cuadrícula — por dónde llega un personaje que no maneja nadie.
 * Usa el mismo cuerpo que quien juega (fh-mundo-paso): pregunta qué se puede hacer desde cada sitio, compara con la hoja del personaje y maneja los mismos controles.
 * Un aldeano rodea y abre la puerta; quien tiene con qué, salta la barda o trepa el muro. Sin manos (hands: false) solo camina. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(typeof module === 'object' && module.exports ? require('./fh-mundo-paso.js') : root.FHMundoPaso, typeof module === 'object' && module.exports ? require('./fh-mundo-sitio.js') : root.FHMundoSitio));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoRuta = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Paso, Site) {
  'use strict';
  const {hypot, abs, min, max, round, sqrt, PI, atan2} = Math, GRID = .5, STEP = .42, G = 11, DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
  /* Regla de la casa: a qué CD está cada maniobra para quien no va jugando. Se compara 10 + el mejor de Atletismo y Acrobacias; sin tirar.
   * Escalar usa la CD de la pared, solo con Atletismo, como en quien juega. */
  const MOVES = Object.freeze({pasar: 8, subir: 5, baja: 0, trepar: 10, ventana: 10, descuelga: 12, salto: 12, alcanzar: 13});
  // Sentido común: sin prisa ni peligro nadie sale por la ventana, brinca una barda ni trepa un muro. Si lo encerraron, sí (ver pilot).
  const ODD = new Set(['ventana', 'pasar', 'trepar', 'alcanzar', 'escalar', 'salto', 'descuelga']);
  const KIND = {Pasar: 'pasar', Subir: 'subir', Trepar: 'trepar', 'Alcanzar el borde': 'alcanzar', Escalar: 'escalar', 'Pasar por la ventana': 'ventana'};
  const solid = s => !s.ghost && !s.door;

  // Lo que este cuerpo puede hacer: el movimiento, su CD, y si va con prisa o con calma.
  function can(who, edge, {need = false, hands = true, keys = null, slick = 0, wet = false} = {}) {
    const best = 10 + max(who.athletics, who.acrobatics), k = edge.kind; if (k === 'anda') return true; if (k === 'baja') return true; if (k === 'nado') return need || wet || who.fish; /* nadie se echa al río por gusto */ if (!hands) return k === 'puerta' && edge.door.open;
    if (k === 'puerta') { const d = edge.door; return !d.locked || !!keys?.(d) || need && d.lock <= 18 + max(who.athletics, who.tools ?? -9); }
    if (k === 'escalera') return true; if (!need && ODD.has(k)) return false; if (k === 'escalar') return who.free || 10 + who.athletics + (need ? 4 : 0) >= edge.dc + slick; return best + (need ? 2 : 0) >= MOVES[k];
  }

  /* Un mapa que se va descubriendo: cada sitio guarda a dónde se llega desde ahí. Vale para una sola hoja, porque el alcance depende de ella. */
  function map(space, who, {bound = who.bound || 1e9} = {}) {
    const tall = who.height, r = .27, known = new Map(), scout = Paso.walker(space, who, {at: [0, 0, 0]}), key = (x, y, z) => round(x * 4) + ',' + round(y * 2.5) + ',' + round(z * 4);
    const floor = (x, z, from) => space.floorAt(x, z, from), stand = (x, y, z) => { const head = space.roomAbove(x, y + .05, z) + .05, k = head >= tall * .98 ? 1 : head >= tall * .62 ? 2 : 0; return k && fits(x, y, z, k > 1 ? tall * .6 : tall) ? k : 0; };
    // Los mismos cuatro toques con que choca el cuerpo al andar: si de aquí lo empujan, no cabe.
    const fits = (x, y, z, h) => { const q = [x, y, z]; space.push(q, r, [STEP, h * .5, h * .78, h - .07], solid, true); return hypot(q[0] - x, q[2] - z) < .03 && !Site.blocked(space, x, z, r * .5, y + STEP, y + h * .95, solid); };
    // ¿El tramo cruza el plano de una puerta? Entonces no es caminar: se pasa por ella.
    const crosses = (a, b) => space.doors.some(d => { if (abs(a[1] - d.y) > 1) return false; const s = p => (p[0] - d.hinge[0]) * d.n[0] + (p[2] - d.hinge[1]) * d.n[1], u = s(a), v = s(b); if (u * v > 0 || u === v) return false; const k = u / (u - v), x = a[0] + (b[0] - a[0]) * k - d.hinge[0], z = a[2] + (b[2] - a[2]) * k - d.hinge[1], t = x * d.dir[0] + z * d.dir[1]; return t > -.1 && t < d.w + .1; });
    // Agua donde no da pie: ahí se flota. Devuelve la altura de los pies al nadar, o null.
    const tide = (x, z) => space.water ? space.water(x, z) : -Infinity, deep = (x, z, y) => { const l = tide(x, z); return l > -1e8 && l - max(space.ground(x, z).y, floor(x, z, max(l - tall * .5, y + STEP)).y) > tall * .72 ? l - tall * .8 : null; };
    function walkable(a, x, z) {
      const m = [(a[0] + x) / 2, (a[2] + z) / 2], f1 = floor(m[0], m[1], a[1] + STEP); if (abs(f1.y - a[1]) > STEP) return {gap: f1.y - a[1]}; const f = floor(x, z, f1.y + STEP); if (f.y - f1.y < -STEP) return {gap: f.y - a[1], f}; for (const k of [.25, .5, .75, 1]) { const g = k === 1 ? f : k === .5 ? f1 : floor(a[0] + (x - a[0]) * k, a[2] + (z - a[2]) * k, a[1] + STEP); if (g.n[1] < .68 && !g.s && f.y > a[1] - .02) return null; } if (f.n[1] < .64 && !f.s) return null; const h = stand(m[0], f1.y, m[1]), k = h && stand(x, f.y, z); return k ? {to: [x, f.y, z], low: k > 1 || h > 1} : null;
    }
    // Junto a una orilla o a un talud que resbala: se puede, pero mejor no.
    const brink = p => [[.36, 0], [-.36, 0], [0, .36], [0, -.36]].some(([i, j]) => { const f = floor(p[0] + i, p[2] + j, p[1] + STEP); return p[1] - f.y > STEP || f.n[1] < .64 && !f.s && f.y < p[1]; });
    const link = (to, kind, time, more) => ({to, kind, time, ...more});
    function near(p) {
      const id = key(...p), old = known.get(id); if (old) return old; if (known.size > 60000) known.clear(); const out = [], ci = round(p[0] / GRID), cj = round(p[2] / GRID); let blocked = 0;
      DIRS.forEach(([i, j], n) => {
        const x = (ci + i) * GRID, z = (cj + j) * GRID, l = hypot(x - p[0], z - p[2]); if (l < .05 || abs(x) > bound || abs(z) > bound) return; const q = [x, p[1], z];
        if (space.water) { const A = deep(p[0], p[2], p[1]), B = deep(x, z, p[1]); if (A !== null && p[1] < A + .5 || B !== null) { const from = A === null ? p[1] : A; if (B !== null ? abs(B - from) < .9 : false) { if (!space.ray([p[0], B + tall * .7, p[2]], [(x - p[0]) / l, 0, (z - p[2]) / l], l + r, {want: solid})) out.push(link([x, B, z], 'nado', l / who.swim)); } else if (B === null) { const f = floor(x, z, from + tall * .8 + .3); if (f.y > from - .3 && f.y < from + .75 && stand(x, f.y, z)) out.push(link([x, f.y, z], 'nado', l / who.swim)); } return; } }
        const w = walkable(p, x, z); if (w?.to) { if (!crosses(p, w.to)) out.push(link(w.to, 'anda', l / who.walk * (w.low ? 1.8 : 1) + max(0, w.to[1] - p[1]) * .5 + (brink(w.to) ? 1.4 : 0) + (tide(x, z) > w.to[1] + .12 ? 1.5 : 0))); return; }
        const dir = [i / hypot(i, j), j / hypot(i, j)]; if (w && w.gap < -STEP) { if (n < 4) fall(p, dir, out); return; } if (!crosses(p, q)) blocked |= 1 << n;
      });
      if (blocked) for (let n = 0; n < 4; n++) if (blocked & 1 << n) hurdle(p, DIRS[n], out);
      for (const l of space.ladders) { const foot = [l.at[0] + l.n[0] * .62, l.y0, l.at[1] + l.n[2] * .62], top = [l.at[0] - l.n[0] * .5, 0, l.at[1] - l.n[2] * .5]; top[1] = floor(top[0], top[2], l.y1 + .75).y; if (top[1] < l.y1 - .7) continue; const sunk = deep(foot[0], foot[2], l.y0) !== null; if (sunk) { const t = deep(p[0], p[2], p[1]); if (t !== null && p[1] < t + .5 && hypot(p[0] - foot[0], p[2] - foot[2]) < .9) out.push(link(top, 'escalera', 3.5, {n: l.n, up: true, from: [foot[0], t, foot[2]], wet: true})); continue; } const time = (l.y1 - l.y0) / who.pace() + 1.6;
        if (abs(p[1] - l.y0) < .7 && hypot(p[0] - foot[0], p[2] - foot[2]) < .75) out.push(link(top, 'escalera', time, {n: l.n, up: true, from: foot})); if (abs(p[1] - top[1]) < .6 && hypot(p[0] - top[0], p[2] - top[2]) < .75) out.push(link([foot[0], floor(foot[0], foot[2], l.y0 + .5).y, foot[2]], 'escalera', time, {n: l.n, up: false, from: top})); }
      for (const d of space.doors) { if (abs(p[1] - d.y) > .8 || hypot(p[0] - d.center[0], p[2] - d.center[2]) > 1.6) continue; const s = d.side(p), at = m => { const x = d.center[0] + d.n[0] * m, z = d.center[2] + d.n[1] * m; return [x, floor(x, z, d.y + .5).y, z]; }, a = at(s * .8), b = at(-s * .8), v = [a[0] - p[0], 0, a[2] - p[2]], l = hypot(...v); if (l > .05 && space.ray([p[0], p[1] + 1, p[2]], v.map(c => c / l), l, {want: solid})) continue; out.push(link(b, 'puerta', (l + 1.6) / who.walk + 1.1, {door: d, from: a})); }
      known.set(id, out); return out;
    }
    // Lo que se ofrecería a quien juega si estuviera parado aquí mirando hacia allá.
    function hurdle(p, dir, out) {
      scout.pos = [...p]; scout.mode = 'ground'; const e = scout.offerAt(dir[0], dir[1]), kind = e && KIND[e.act]; if (!kind) return; // Del otro lado de un barandal está el hueco de la escalera: un vecino no lo brinca.
      if (space.ray([p[0], p[1] + .5, p[2]], [dir[0], 0, dir[1]], 1.4)?.s?.barandal) return;
      // Que no sea por un pelo: un paso a los lados también se tiene que poder.
      for (const s of [.07, -.07]) { scout.pos = [p[0] + dir[1] * s, p[1], p[2] - dir[0] * s]; scout.mode = 'ground'; if (KIND[scout.offerAt(dir[0], dir[1])?.act] !== kind) return; } const o = e.o || e.w, n = o.n; let to = null, time = 1.4;
      if (kind === 'pasar') to = o.over; else if (kind === 'ventana') { to = o.land; time = 1.9; } else if (kind === 'escalar') { const top = summit(p, o); if (!top) return; to = top.to; time = top.rise / who.pace(o.grip) + 1.8; } else { to = o.up; time = kind === 'subir' ? .9 : kind === 'trepar' ? 1.5 : 2.6; }
      if (!to) return; to = [to[0], floor(to[0], to[2], to[1] + .4).y, to[2]]; if (kind !== 'escalar' && !stand(...to) && kind !== 'trepar') return; if (!out.some(v => v.kind === kind && hypot(v.to[0] - to[0], v.to[2] - to[2]) < .3)) out.push(link(to, kind, time, {n, dc: kind === 'escalar' ? o.grip.dc : 0, wall: o.p, from: p}));
    }
    // Hasta dónde llega una pared que se puede escalar, y si arriba hay dónde pararse.
    function summit(p, o) {
      const n = o.n, x = o.p[0], z = o.p[2]; let y = p[1] + .6; for (; y < p[1] + 14; y += .3) { const h = space.ray([x + n[0] * .5, y, z + n[2] * .5], [-n[0], 0, -n[2]], 1.6); if (!h) break; if (!Paso.GRIPS[h.s?.grip]) { if (y - p[1] < tall) return null; break; } if (space.roomAbove(x + n[0] * .3, y, z + n[2] * .3) < .5) return null; }
      for (const k of [.35, .7, 1.1]) { const f = floor(x - n[0] * k, z - n[2] * k, y + .9); if (f.y > y - .75 && f.n[1] > .5 && f.y > p[1] + 1 && stand(x - n[0] * k, f.y, z - n[2] * k)) return {to: [x - n[0] * k, f.y, z - n[2] * k], rise: f.y - p[1]}; } return null;
    }
    // Una orilla: bajar, descolgarse, o brincar al otro lado.
    function fall(p, d, out) {
      const at = k => [p[0] + d[0] * k, p[2] + d[1] * k]; let lip = 0; for (let k = .1; k <= .7; k += .1) if (floor(...at(k), p[1] + .3).y < p[1] - STEP) { lip = k; break; } if (!lip || !clearAir(p, d, lip + .4)) return; const [x, z] = at(lip + .35); if (deep(x, z, p[1]) !== null) return; const f = floor(x, z, p[1] + .1), h = p[1] - f.y; if (f.y > -1e8 && stand(x, f.y, z) && f.n[1] > .66) { if (h <= min(2.9, tall * 1.25)) out.push(link([x, f.y, z], 'baja', .8 + h * .2, {n: [-d[0], 0, -d[1]], from: p})); else if (h < tall * 1.14 + 2.6) out.push(link([x, f.y, z], 'descuelga', 3.4, {n: [-d[0], 0, -d[1]], from: p})); }
      for (const run of [false, true]) { const air = 2 * sqrt(2 * G * (run ? who.high : who.highStill)) / G, v = min((run ? who.leap : who.leapStill) / air, run ? 6.2 : 3.2), far = v * air; if (far < lip + .6) continue; const y = [-.45, 0, .45].map(k => floor(...at(far + k), p[1] + .35)); if (y.some(q => abs(q.y - p[1]) > .3 || q.n[1] < .8)) continue; const [tx, tz] = at(far); if (deep(tx, tz, p[1]) !== null || !stand(tx, y[1].y, tz) || !clearAir(p, d, far)) continue; out.push(link([tx, y[1].y, tz], 'salto', air + .6, {n: [-d[0], 0, -d[1]], run, from: p})); break; }
    }
    const clearAir = (p, d, far) => [.5, tall * .6, tall * 1.05].every(h => !space.ray([p[0], p[1] + h, p[2]], [d[0], 0, d[1]], far, {want: solid}));
    // ¿Se puede ir derecho de a a b? Para no caminar en zigzag.
    function straight(a, b) { const l = hypot(b[0] - a[0], b[2] - a[2]), n = Math.ceil(l / .3); let p = a; for (let i = 1; i <= n; i++) { const w = walkable(p, a[0] + (b[0] - a[0]) * i / n, a[2] + (b[2] - a[2]) * i / n); if (!w?.to || crosses(p, w.to) || brink(w.to)) return false; p = w.to; } return abs(p[1] - b[1]) < .3; }
    return {near, key, straight, stand, floor, deep, who, space, get size() { return known.size; }};
  }

  function heap() { const a = []; return {get size() { return a.length; }, push(v) { a.push(v); let i = a.length - 1; while (i) { const p = i - 1 >> 1; if (a[p].f <= a[i].f) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }, pop() { const t = a[0], e = a.pop(); if (a.length) { a[0] = e; let i = 0; for (;;) { const l = 2 * i + 1; if (l >= a.length) break; const c = l + 1 < a.length && a[l + 1].f < a[l].f ? l + 1 : l; if (a[c].f >= a[i].f) break; [a[c], a[i]] = [a[i], a[c]]; i = c; } } return t; }}; }

  /* Busca el camino más rápido para esa hoja, por partes: work(ms) avanza y devuelve true al terminar. route: los pasos; reached: si de veras llega.
   * need: con necesidad cuenta el tiempo tal cual; con calma, todo lo que no sea caminar, abrir o subir escaleras cuesta mucho más. */
  function search(m, from, goal, {need = false, hands = true, keys = null, ban = null, near = .55, most = 14000} = {}) {
    const {who} = m, wet = m.deep(from[0], from[2], from[1]) !== null, open = heap(), best = new Map(), left = p => (hypot(p[0] - goal[0], p[2] - goal[2]) / who.walk + abs(p[1] - goal[1]) * 1.3) * 1.2, start = {p: from, g: 0, f: left(from), edge: null, back: null}; let close = start, n = 0; best.set(m.key(...from), 0); open.push(start); const out = {done: false, route: null, reached: false, seen: 0};
    out.work = (ms = Infinity) => {
      const t0 = ms === Infinity ? 0 : now(); let end = null; while (!out.done) {
        if (!open.size || n > most) { end = close; break; } if (ms !== Infinity && n % 4 === 3 && now() - t0 > ms) { n++; return false; } const c = open.pop(); n++; if (c.g > (best.get(m.key(...c.p)) ?? 1e9) + 1e-6) continue; const h = left(c.p); if (h < left(close.p)) close = c; if (abs(c.p[1] - goal[1]) < .7 && hypot(c.p[0] - goal[0], c.p[2] - goal[2]) < near) { end = c; out.reached = true; break; }
        for (const e of m.near(c.p)) { const k = m.key(...e.to), id = e.kind === 'anda' ? null : e.kind + m.key(...e.to); if (ban && (ban.has(id) || ban.has('anda' + k))) continue; const slick = e.kind === 'escalar' && m.space.slick ? m.space.slick(e.wall, e.n) : 0; if (!can(who, e, {need, hands, keys, slick, wet})) continue; const plain = ['anda', 'puerta', 'escalera', 'nado'].includes(e.kind), g = c.g + (plain || need ? e.time : e.kind === 'baja' ? e.time * 1.5 + .5 : e.time * 2.5 + 3) + (e.door?.locked && !keys?.(e.door) ? 4 : 0); if (g < (best.get(k) ?? 1e9) - 1e-6) { best.set(k, g); open.push({p: e.to, g, f: g + left(e.to), edge: e, back: c}); } }
      } if (out.done) return true; out.done = true; out.seen = n; const list = []; for (let c = end; c.back; c = c.back) list.unshift(c.edge); out.time = end.g; out.route = smooth(m, from, list); if (out.reached && out.route.length && out.route[out.route.length - 1].kind === 'anda') { const l = out.route[out.route.length - 1], g = [goal[0], l.to[1], goal[2]]; if (m.straight(l.to, g)) l.to = g; } return true;
    }; return out;
  }
  const now = () => typeof performance === 'undefined' ? Date.now() : performance.now();
  // Junta los pasitos en tramos derechos y agrega el punto exacto desde donde se hace cada maniobra.
  function smooth(m, from, list) { const out = []; let at = from, i = 0; while (i < list.length) { const e = list[i]; if (e.kind !== 'anda') { if (e.from && hypot(e.from[0] - at[0], e.from[2] - at[2]) > .12) out.push({kind: 'anda', to: e.from, exact: true}); else if (out.length) out[out.length - 1].exact = true; out.push(e); at = e.to; i++; continue; } let j = i; while (j + 1 < list.length && list[j + 1].kind === 'anda' && j - i < 24 && m.straight(at, list[j + 1].to)) j++; out.push({kind: 'anda', to: list[j].to}); at = list[j].to; i = j + 1; } return out; }

  /* Quien maneja un cuerpo: go(meta) y, en cada paso, drive(dt) → los controles. Si algo no sale (se atora, se resbala, le cierran), lo descarta y busca por otro lado. */
  function pilot(w, m, {hands = true, keys = null, tidy = false} = {}) {
    const me = {state: 'quieto', route: [], i: 0, goal: null, fails: 0, doing: null, get busy() { return this.state === 'piensa' || this.state === 'anda'; }}; let find = null, fresh = null, opt = {}, ban = new Map(), t = 0, locked = null, tap = 0, close = 1e9, idle = 0, shut = null, clock = 0, trapped = false;
    const flat = (a, b) => hypot(a[0] - b[0], a[2] - b[2]), rest = {x: 0, z: 0};
    // Reservar el paso antes de llegar a la manija. La espera no consume el tiempo de ruta.
    function leaveLine() { w.doorTurn?.cancel(); }
    function yieldAt(edge) {
      const d = edge?.door;
      if (w.doorTurn && w.doorTurn.door !== d) leaveLine();
      if (!d || abs(w.pos[1]-d.y) > .85 || flat(w.pos,d.center) > 2.45 && !w.doorTurn) return null;
      const line = d.line ||= [];
      if (!w.doorTurn) {
        const turn = {door:d, side:d.side(edge.from || w.pos), cancel() {
          const i = line.indexOf(turn);
          if (i >= 0) line.splice(i,1);
          if (w.doorTurn === turn) w.doorTurn = null;
        }};
        line.push(turn); w.doorTurn = turn;
      }
      const turn = w.doorTurn;
      turn.absent = 0;
      if (w.mode === 'door' || line[0] === turn && (!d.busy || d.busy === w) && !d.spin) return null;
      if (w.mode !== 'ground') return rest;
      // Esperar a un lado del vano, fuera del arco que describe la hoja.
      const i = line.indexOf(turn);
      let ahead = 0;
      for (let j=0; j<i; j++) if (line[j].side === turn.side) ahead++;
      const depth = d.w + .38 + min(3,ahead)*.54;
      const dx = d.center[0] + turn.side*(d.n[0]*depth + d.dir[0]*.45) - w.pos[0];
      const dz = d.center[2] + turn.side*(d.n[1]*depth + d.dir[1]*.45) - w.pos[2];
      const dist = hypot(dx,dz);
      if (dist < .12) return rest;
      // No retroceder por un desnivel ni abrir otra puerta mientras se espera.
      const step = min(.42,dist), x = w.pos[0]+dx*step/dist, z = w.pos[2]+dz*step/dist;
      if (abs(m.floor(x,z,w.pos[1]+.42).y-w.pos[1]) > .42) return rest;
      const k = min(.82,dist*1.7)/dist;
      return {x:dx*k,z:dz*k, yielding:true};
    }
    function plan() { leaveLine(); for (const [k, until] of ban) if (until < clock) ban.delete(k); find = search(m, [...w.pos], me.goal, {...opt, hands, keys, ban}); me.state = 'piensa'; }
    me.go = (goal, o = {}) => { leaveLine(); const g = [goal[0], goal[2] ?? 0, goal[1]]; if (goal[2] === undefined) g[1] = m.floor(goal[0], goal[1], o.from ?? 1e9).y; me.goal = g; opt = o; trapped = false; me.fails = 0; shut = null; fresh = null; if (!afoot()) me.state = 'espera'; else if (me.state === 'anda' && me.route[me.i]?.kind === 'anda') fresh = search(m, [...w.pos], g, {...opt, hands, keys, ban}); else plan(); };
    me.stop = () => { leaveLine(); me.state = 'quieto'; me.route = []; find = fresh = null; shut = null; };
    const afoot = () => w.mode === 'ground' || w.mode === 'swim', next = () => { me.i++; t = 0; close = 1e9; idle = 0; tap = 0; };
    function fail(e) { leaveLine(); ban.set((e.kind === 'anda' ? 'anda' : e.kind) + m.key(...e.to), clock + 45); if (++me.fails > 5) { me.state = 'fallo'; return rest; } if (afoot()) plan(); else me.state = 'espera'; return rest; }
    me.drive = (dt, ms = 2) => {
      clock += dt; me.doing = null; if (me.state === 'espera') { if (afoot()) plan(); else return w.mode === 'air' || w.mode === 'script' ? rest : {x: -Math.sin(w.yaw) , z: -Math.cos(w.yaw), v: -1}; }
      if (me.state === 'piensa') { if (!find.work(ms)) return rest; if (!find.reached && !opt.need && !trapped && find.seen < 90) { trapped = true; opt = {...opt, need: true}; plan(); return rest; } me.route = find.route; me.reached = find.reached; me.i = -1; next(); me.state = 'anda'; }
      if (me.state !== 'anda') return rest; if (fresh && w.mode === 'ground' && fresh.work(ms)) { me.route = fresh.route; me.reached = fresh.reached; fresh = null; me.i = -1; next(); while (me.route[me.i]?.kind === 'anda' && !me.route[me.i].exact && me.i < me.route.length - 1 && flat(w.pos, me.route[me.i].to) < .6) next(); } const e = me.route[me.i];
      // Ya pasó: cierra tras de sí si es de buena costumbre y nadie viene detrás.
      if (shut) {
        const d = shut.door;
        shut.t += dt;
        if (w.mode === 'door') return rest;
        if (!d.open || d.busy || d.traffic(w) || shut.t > 4 || shut.tries > 2) {
          if (!d.angle && shut.key) { d.locked = true; d.relock = d.deferredClose = false; }
          else if (d.relock && d.angle) d.deferredClose = true;
          shut = null;
        } else {
          const h = d.handle(d.face(w.pos)), dx = h[0] - w.pos[0], dz = h[2] - w.pos[2], l = hypot(dx,dz) || 1;
          if (l > 1.15) return {x:dx/l*.6, z:dz/l*.6};
          w.yaw = atan2(dx,dz); shut.wait = (shut.wait || 0) - dt;
          const offer = shut.wait <= 0 && w.offerAt(dx/l,dz/l);
          if (offer?.door === d && offer.act === 'Cerrar') {
            shut.tries++; shut.wait = .6;
            return {x:0, z:0, act:true, tidy:true};
          }
          return rest;
        }
      }
      const doorEdge = e?.kind === 'puerta' ? e : e?.kind === 'anda' && e.exact && me.route[me.i+1]?.kind === 'puerta' ? me.route[me.i+1] : null;
      const waiting = yieldAt(doorEdge);
      if (waiting) return waiting;
      if (!e) { me.state = me.reached ? 'llego' : 'cerca'; return rest; } t += dt; me.doing = e.kind; const p = w.pos, run = !!opt.run;
      if (e.kind === 'anda') {
        const d = flat(p, e.to), dx = (e.to[0] - p[0]) / (d || 1), dz = (e.to[2] - p[2]) / (d || 1), last = me.i === me.route.length - 1; if (w.mode === 'ground' && d < (e.exact ? .14 : last ? .25 : .34)) { if (abs(p[1] - e.to[1]) > .9) return fail(e); next(); return me.drive(0, ms); }
        if (w.mode === 'hang' || w.mode === 'climb' || w.mode === 'ladder') { me.state = 'espera'; return rest; } if (d < close - .04) { close = d; idle = 0; } else if (afoot()) idle += dt; if (idle > 1.8) return fail(e); const k = (e.exact || last) && d < .7 ? max(.3, d / .7) : 1; return {x: dx * k * (run ? 1 : opt.pace || .8), z: dz * k * (run ? 1 : opt.pace || .8), run: run && d > 1.2};
      }
      if (e.kind === 'nado') { const d = flat(p, e.to), dx = (e.to[0] - p[0]) / (d || 1), dz = (e.to[2] - p[2]) / (d || 1); if (d < .55) { next(); return me.drive(0, ms); } if (d < close - .04) { close = d; idle = 0; } else if ((idle += dt) > 4) return fail(e); return {x: dx, z: dz, run}; }
      const there = w.mode === 'ground' && abs(p[1] - e.to[1]) < .45 && flat(p, e.to) < (e.kind === 'puerta' ? .4 : e.kind === 'salto' ? 1.3 : .95); if (there && t > .2) { const d = e.door; next();
        if (d) {
          leaveLine();
          if (locked === d) { d.relock = true; locked = null; }
          if (d.open && tidy && !run) {
            if (!d.traffic(w)) shut = {door:d,t:0,tries:0,key:!!d.relock};
            else if (d.relock) d.deferredClose = true;
          }
        } return rest; }
      if (t > e.time * 2.5 + 6) return fail(e); tap -= dt; let dir = e.n ? [-e.n[0], -e.n[2]] : [(e.to[0] - p[0]) / (flat(p, e.to) || 1), (e.to[2] - p[2]) / (flat(p, e.to) || 1)], act = false; const press = ok => { if (tap <= 0 && afoot() && ok) { tap = .5; act = true; } };
      if (e.kind === 'puerta') { const o = e.door.locked && w.offerAt(...dir); if (o?.door === e.door) { if (o.key) locked = e.door; press(true); return {x: dir[0] * .2, z: dir[1] * .2, act}; } return {x: dir[0] * .8, z: dir[1] * .8, run: false}; }
      if (e.kind === 'escalera') { if (!e.up) dir = [e.n[0], e.n[2]]; press(w.offerAt(...dir)?.ladder); return {x: dir[0], z: dir[1], v: e.up ? 1 : -1, act, run: run && e.up}; }
      if (e.kind === 'salto') { press(t > .05); return {x: dir[0], z: dir[1], run: e.run, act}; } if (e.kind === 'baja' || e.kind === 'descuelga') { if (w.mode === 'ground' && abs(p[1] - e.to[1]) < .45 && t > .5) { next(); return rest; } return {x: dir[0], z: dir[1]}; }
      // Barda, muro o ventana: de frente y con el botón, hasta quedar del otro lado.
      if (w.mode === 'ground' && t > .15) { const o = w.offerAt(...dir), k = o && KIND[o.act]; press(k && (k === e.kind || k !== 'escalar' || e.kind === 'escalar')); idle = k || w.after ? 0 : idle + dt; if (idle > 1.3) return fail(e); if (e.kind === 'escalar' && flat(p, e.from) > 1.3) return fail(e); } return {x: dir[0], z: dir[1], act, v: 1};
    }; return me;
  }
  return {map, search, pilot, can, MOVES, GRID};
});
