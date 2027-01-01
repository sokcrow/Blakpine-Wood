/* Lumen · piezas de granja: corral, chiquero y gallinero para cualquier villa, granja o aldea, escrita a mano o generada.
 * Cada función recibe dónde va y hacia dónde mira, y devuelve un pedazo de granja: cosas para dibujar, lugares para quien cuida, zonas donde andan los animales,
 * puertas y de qué comen y beben. junta() une los pedazos en lo que espera un lugar: {things, spots, granja}. Aquí no hay establo: «establo» dice dónde iría
 * uno del armador de casas; mientras no exista, los animales duermen en la paja. Son datos: quién hace qué lo decide fh-mundo-animales. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(...(node ? [require('./fh-mundo-forma.js'), require('./fh-mundo-cosas.js')] : [root.FHMundoForma, root.FHMundoCosas])));
  if (node) module.exports = api;
  root.FHMundoGranja = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (F, C) {
  'use strict';
  const {PI, max, min} = Math, OAK = '#b08a60', DARK = '#7c5a3b', box = (w, h, d, at, tint = OAK, more = {}) => C.slab(w, h, d, 'mango', {at, tint, ...more}), rod = (a, b, r, tint = OAK) => C.stick(a, b, r, 'mango', {tint}), hard = (x, y, z, w, h, d, yaw) => F.box(x, y, z, w, h, d, yaw, {hidden: true});
  // ---- cosas que no existían: se dibujan con el resto del lugar. Lo que sube y baja (heno, agua, comida) lo pinta fh-mundo-animales.
  const at = o => ({x: o.x, y: o.y || 0, z: o.z, yaw: o.yaw || 0});
  const things = {
    // Comedero de heno: patas en equis y barrotes por donde meten el hocico.
    comedero: o => { const w = o.w || 2.2, out = [hard(o.x, o.y || 0, o.z, w, .95, .5, o.yaw || 0)], n = Math.round(w / .24); const L = [...[-1, 1].flatMap(m => [rod([m * (w / 2 - .08), 0, -.30], [m * (w / 2 - .08), .98, .30], .055, DARK), rod([m * (w / 2 - .08), 0, .30], [m * (w / 2 - .08), .98, -.30], .055, DARK)]), rod([-w / 2, .96, .29], [w / 2, .96, .29], .05), rod([-w / 2, .96, -.29], [w / 2, .96, -.29], .05), rod([-w / 2, .46, 0], [w / 2, .46, 0], .06, DARK)]; for (let i = 1; i < n; i++) { const x = -w / 2 + i * w / n; L.push(rod([x, .46, .02], [x, .96, .29], .022), rod([x, .46, -.02], [x, .96, -.29], .022)); } return [...out, ...C.put(L, at(o))]; },
    // Bebedero y batea: un tronco ahuecado. low: para cerdos y gallinas.
    bebedero: o => { const w = o.w || 2, h = o.low ? .24 : .56, d = o.low ? .42 : .56, L = [box(w, h, .07, [0, 0, d / 2 - .035]), box(w, h, .07, [0, 0, -d / 2 + .035]), box(.07, h, d - .12, [w / 2 - .035, 0, 0], DARK), box(.07, h, d - .12, [-w / 2 + .035, 0, 0], DARK), box(w - .12, .06, d - .12, [0, h * .22, 0], DARK)]; if (!o.low) L.push(...[-1, 1].map(m => box(.12, .12, d + .12, [m * (w / 2 - .32), -.02, 0], DARK))); return [hard(o.x, o.y || 0, o.z, w, h, d, o.yaw || 0), ...C.put(L, at(o))]; },
    lodazal: o => C.put([C.lathe([[1, 0, 'tierra'], [.86, .035], [.5, .025], [0, .03]], {n: 13, turns: 3, tint: '#6b4a34', ink: [], smooth: false, bump: .05})].map(s => s), {...at(o), size: o.r || 1.6}),
    camada: o => C.put([C.lathe([[1, 0, 'heno'], [.82, .045], [.4, .055], [0, .05]], {n: 11, turns: 3, ink: [], bump: .04})], {...at(o), size: o.r || 1.3}),
    /* Gallinero: caseta sobre patas, techo de dos aguas, rampa con travesaños y frente de barrotes para ver quién duerme en la percha. */
    gallinero: o => {
      const w = 2.1, d = 1.5, y0 = .55, h = 1.05, X = w / 2, Z = d / 2, L = [], roof = o.roof || '#8c4f34', wall = o.tone || '#c9a878';
      for (const a of [-1, 1]) for (const b of [-1, 1]) L.push(box(.11, y0 + h + .04, .11, [a * (X - .05), 0, b * (Z - .05)], DARK));
      L.push(box(w, .07, d, [0, y0 - .07, 0]), box(w, h, .05, [0, y0, -Z + .03], wall), box(.05, h, d - .1, [X - .03, y0, 0], wall), box(.05, h, d - .1, [-X + .03, y0, 0], wall), box(w, .10, .06, [0, y0, Z - .03]), box(w, .12, .06, [0, y0 + h - .1, Z - .03]), box(.07, h, .07, [-.36, y0, Z - .03]), box(.07, h, .07, [-X + .06, y0, Z - .03]));
      for (let i = 1; i < 11; i++) L.push(rod([-.36 + i * .128, y0 + .1, Z - .03], [-.36 + i * .128, y0 + h - .08, Z - .03], .018, DARK));
      L.push(rod([-X + .08, y0 + .40, -.34], [X - .08, y0 + .40, -.34], .035, DARK), rod([-X + .08, y0 + .22, .10], [X - .08, y0 + .22, .10], .035, DARK));
      for (const m of [-1, 1]) L.push(C.skin(F.beam([0, y0 + h + .47, m * .0], [0, y0 + h - .04, m * (Z + .22)], w + .36, .06, {ghost: true, tint: roof}), 'mango'));
      for (const m of [-1, 1]) L.push(C.skin(F.solid([[[m * X, y0 + h, -Z], [m * X, y0 + h, Z], [m * X, y0 + h + .42, 0]], [[m * (X - .05), y0 + h, Z], [m * (X - .05), y0 + h, -Z], [m * (X - .05), y0 + h + .42, 0]]].map(f => m > 0 ? f.map(q => q).reverse() : f), {ghost: true, tint: wall}), 'mango'));
      const r0 = [-.72, y0 - .01, Z], r1 = [-.72, .02, Z + 1.25]; L.push(C.skin(F.beam(r0, r1, .42, .045, {ghost: true, tint: OAK}), 'mango')); for (let i = 1; i < 7; i++) { const k = i / 7; L.push(box(.40, .03, .035, [-.72, r0[1] + (r1[1] - r0[1]) * k + .02, r0[2] + (r1[2] - r0[2]) * k], DARK)); }
      const [u, v] = F.turned(0, 0, o.yaw || 0); return [hard(o.x + u, (o.y || 0) + y0 - .1, o.z + v, w, h + .3, d, o.yaw || 0), ...C.put(L, at(o))];
    }
  };
  /* Un pedazo: todo se escribe con el frente hacia +z, desde el centro, y se gira al final.
   * slots: dónde se para cada animal a comer, viendo al comedero. serv: dónde se para quien lo llena, por fuera de la cerca. */
  function piece({id, x, z, yaw = 0}) {
    const g = (a, b) => { const [u, v] = F.turned(a, b, yaw); return [x + u, z + v]; }, r2 = v => Math.round(v * 100) / 100, P = {id, things: [], spots: {}, zones: [], gates: [], sources: [], herd: [], establo: null};
    P.at = g; P.put = (kind, a, b, more = {}) => { const [u, v] = g(a, b); P.things.push({kind, x: r2(u), z: r2(v), yaw: yaw + (more.turn || 0), ...more}); return [u, v]; };
    P.spot = (name, a, b, face) => { P.spots[name] = {at: g(a, b).map(r2), yaw: yaw + face}; return name; };
    P.zone = (name, a, b, w, d, more = {}) => { const [u, v] = g(a, b); P.zones.push({id: name, x: u, z: v, yaw, w, d, ...more}); };
    P.fence = (...pts) => P.things.push({kind: 'fence', h: more_.h, points: pts.map(p => g(...p).map(r2))}); const more_ = {h: 1.15}; P.tall = h => { more_.h = h; };
    P.source = (name, kind, zone, a, b, slots, more = {}) => { const [u, v] = g(a, b); P.sources.push({id: name, kind, zone, x: u, z: v, yaw, slots: slots && slots.map(([p, q, f]) => [...g(p, q), yaw + f]), ...more}); };
    P.gate = (name, a, b, w, face, zone, out, serv) => { const [u, v] = g(a, b); P.gates.push({id: name, x: u, z: v, yaw: yaw + face, w, in: zone, out, h: more_.h}); P.spot(name + '.puerta', ...serv); };
    return P;
  }
  const herd = (P, kind, list, home, out, gate) => list.forEach((c, i) => P.herd.push({id: `${P.id}.${kind}.${i + 1}`, kind, home, out, gate, ...(typeof c === 'number' ? {coat: c} : c)}));
  /* Corral de vacas. out: {zone, ...} el potrero a donde salen; sin él, se quedan adentro. */
  function corral({id = 'corral', w = 15, d = 12, vacas = [0, 1, 2], toros = [0], potrero = null, ...o}) {
    const P = piece({id, ...o}), X = w / 2, Z = d / 2, gx = -X + 2.3, gw = 2.6; P.fence([gx + gw / 2, Z], [X, Z], [X, -Z], [-X, -Z], [-X, Z], [gx - gw / 2, Z]); P.zone(id, 0, 0, w, d);
    const hx = X - 7.1, wx = X - 2.9; P.put('comedero', hx, Z - .55, {w: 3.4}); P.put('bebedero', wx, Z - .55, {w: 2.6}); P.source(id + '.heno', 'heno', id, hx, Z - .55, [-1.15, 0, 1.15].map(k => [hx + k, Z - 2.18, 0]), {w: 3.2, fill: .5, y: .5}); P.source(id + '.bebe', 'agua', id, wx, Z - .55, [-.72, .72].map(k => [wx + k, Z - 2.24, 0]), {w: 2.4, fill: .36, y: .14, d: .40});
    P.put('camada', -X + 3.4, -Z + 2.8, {r: 2.1}); P.put('camada', X - 4.4, -Z + 2.7, {r: 2.2}); P.put('camada', -.6, -Z + 2.5, {r: 1.8}); P.source(id + '.cama', 'cama', id, 0, -Z + 2.8, [[-X + 2.7, -Z + 3.3, 1.9], [-X + 5.1, -Z + 2.2, -1.4], [X - 3.3, -Z + 3.4, -1.9], [X - 5.7, -Z + 2.1, 1.2], [-.6, -Z + 2.5, .5]], {always: true});
    P.put('heno', X - 5.2, Z + 3.1, {r: 1.05}); P.spot(id + '.monton', X - 6.1, Z + 2.0, .7); P.spot(id + '.heno', hx, Z + .72, PI); P.spot(id + '.bebe.agua', wx, Z + .72, PI); P.spot(id + '.guarda', gx + 2.6, Z + 1.5, PI - .4);
    P.gate(id + '.p', gx, Z, gw, 0, id, potrero || null, [gx + gw / 2 + .45, Z + .75, PI]); herd(P, 'vaca', vacas, id, potrero, id + '.p'); herd(P, 'toro', toros, id, potrero, id + '.p'); P.establo = {x: P.at(0, -Z + 2.6)[0], z: P.at(0, -Z + 2.6)[1], yaw: o.yaw || 0, w: w - 2, d: 4.6}; return P;
  }
  // Potrero abierto: pasto para todos y, si hay orilla, agua del río. No lleva cerca: quien cuida saca y mete al ganado.
  function potrero({id = 'potrero', w = 26, d = 16, orilla = [], sombra = [], ...o}) { const P = piece({id, ...o}); P.zone(id, 0, 0, w, d, {open: true}); P.sources.push({id: id + '.pasto', kind: 'pasto', zone: id, x: o.x, z: o.z, yaw: 0, slots: null, always: true}); if (orilla.length) P.sources.push({id: id + '.rio', kind: 'agua', zone: id, x: orilla[0][0], z: orilla[0][1], yaw: 0, slots: orilla, always: true}); if (sombra.length) P.sources.push({id: id + '.sombra', kind: 'sombra', zone: id, x: sombra[0][0], z: sombra[0][1], yaw: 0, slots: sombra, always: true}); return P; }
  // Un paso entre zonas: que el corral llegue al potrero sin cruzar sembradíos.
  function vereda({id = 'vereda', w, d, ...o}) { const P = piece({id, ...o}); P.zone(id, 0, 0, w, d, {open: true}); return P; }
  function chiquero({id = 'chiquero', w = 9, d = 7.5, cerdos = [0, 1, 2], ...o}) {
    const P = piece({id, ...o}), X = w / 2, Z = d / 2; P.tall(.85); P.fence([X, Z], [X, -Z], [-X, -Z], [-X, Z], [X, Z]); P.zone(id, 0, 0, w, d); const fx = -X + 2.3, wx = X - 2.0;
    P.put('bebedero', fx, Z - .5, {w: 2.9, low: true}); P.put('bebedero', wx, Z - .5, {w: 1.7, low: true}); P.source(id + '.comida', 'sobras', id, fx, Z - .5, [-1, 0, 1].map(k => [fx + k, Z - 1.42, 0]), {w: 2.7, fill: .13, y: .07, d: .28, eager: true}); P.source(id + '.bebe', 'agua', id, wx, Z - .5, [-.45, .45].map(k => [wx + k, Z - 1.44, 0]), {w: 1.5, fill: .12, y: .07, d: .28});
    P.put('lodazal', X - 2.4, -Z + 2.4, {r: 1.75}); P.source(id + '.lodo', 'lodo', id, X - 2.4, -Z + 2.4, [[X - 2.9, -Z + 2.4, .6], [X - 1.9, -Z + 2.5, -2.2]], {always: true}); P.put('camada', -X + 2.3, -Z + 1.9, {r: 1.55}); P.source(id + '.cama', 'cama', id, -X + 2.3, -Z + 1.9, [[-X + 1.7, -Z + 2.2, 2.3], [-X + 2.9, -Z + 2.1, -2.1], [-X + 2.3, -Z + 1.2, .2], [-X + 3.6, -Z + 1.3, 1.1]], {always: true});
    P.put('barrel', -X + .6, Z + 1.9, {tipo: 'abierto'}); P.spot(id + '.sobras', -X + 1.35, Z + 1.9, -PI / 2); P.spot(id + '.comida', fx, Z + .72, PI); P.spot(id + '.bebe.agua', wx, Z + .72, PI); P.spot(id + '.guarda', .2, Z + 1.3, PI); herd(P, 'cerdo', cerdos, id, null, null); return P;
  }
  // Gallinas sueltas de día en el patio; de noche, a la percha.
  function gallinero({id = 'gallinero', w = 15, d = 8, caseta = [0, 0], gallinas = [0, 1, 2, 3, 4, 0], ...o}) {
    const P = piece({id, ...o}), [cx, cz] = caseta; P.put('gallinero', cx, cz, {roof: o.roof}); P.zone(id + '.patio', 0, 0, w, d, {open: true}); const perch = []; for (let i = 0; i < 4; i++) perch.push([cx - .55 + i * .44, cz - .34, 0, .97]); for (let i = 0; i < 4; i++) perch.push([cx - .35 + i * .36, cz + .10, 0, .79]);
    P.source(id + '.percha', 'percha', id + '.patio', cx - .72, cz + 2.15, perch.map(p => p.slice(0, 3)), {always: true, ramp: [[cx - .72, cz + 2.15, .0], [cx - .72, cz + .72, .55]].map(([a, b, y]) => [...P.at(a, b), y]), high: perch.map(p => p[3])});
    P.put('bebedero', cx + 2.0, cz + 1.3, {w: .95, low: true}); P.source(id + '.bebe', 'agua', id + '.patio', cx + 2, cz + 1.3, [[-.3, .36, PI], [.3, .36, PI], [-.3, -.36, 0], [.3, -.36, 0]].map(([a, b, f]) => [cx + 2 + a, cz + 1.3 + b, f]), {w: .8, fill: .12, y: .07, d: .28});
    P.source(id + '.grano', 'grano', id + '.patio', cx + .4, cz + 3.2, null, {r: 1.5, eager: true, scatter: true}); P.source(id + '.polvo', 'polvo', id + '.patio', cx - 2.3, cz + .8, [[cx - 2.5, cz + .6, 1], [cx - 2.0, cz + 1.2, -2]], {always: true}); P.put('lodazal', cx - 2.25, cz + .9, {r: .75});
    P.spot(id + '.grano', cx + .4, cz + 4.9, PI); P.spot(id + '.bebe.agua', cx + 2.0, cz + 2.1, PI); P.spot(id + '.guarda', cx + 1.4, cz + 3.6, PI); P.gates.push({id: id + '.p', x: P.at(cx - .70, cz + .74)[0], z: P.at(cx - .70, cz + .74)[1], yaw: o.yaw || 0, w: .62, in: 'percha', out: id + '.patio', h: .85, y: .58, coop: true}); P.spot(id + '.p.puerta', cx + .1, cz + 1.35, PI); herd(P, 'gallina', gallinas, id + '.patio', null, id + '.p'); return P;
  }
  // wells: de dónde sacan agua; keepers: quiénes cuidan.
  function junta(list, {keepers = []} = {}) { const G = {keepers, zones: [], gates: [], sources: [], herd: [], establos: []}, things_ = [], spots = {}; for (const P of list) { things_.push(...P.things); Object.assign(spots, P.spots); for (const k of ['zones', 'gates', 'sources', 'herd']) G[k].push(...P[k]); if (P.establo) G.establos.push({id: P.id, ...P.establo}); } return {things: things_, spots, granja: G}; }
  return {things, piece, corral, potrero, vereda, chiquero, gallinero, junta};
});
