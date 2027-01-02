/* Lumen · el campo de visión: qué se dibuja según lo que alcanza a ver la cabeza. Sirve igual en un hamlet, en Vado del Sauce o en una metrópolis.
 *
 * 1) Desde los ojos salen rayos alrededor. Un cuadro del mapa cuenta solo si asoma por encima de lo que lo tapa: entre más alto el ojo, más lejos ve.
 * 2) El cono nace detrás del jugador y es más ancho que la pantalla: al girar, lo de la orilla ya está. Alrededor queda siempre un anillo corto.
 * 3) A cada cuadro le toca un nivel: 2 completo, 1 sencillo, 0 un bulto. Lo que no asoma no existe en la memoria.
 *
 * Esto decide solo lo que dibuja ESTE aparato. Nunca apaga reglas: peleas, animales, GOAP y rutinas son de quien lleva la partida y siguen aunque nadie los mire.
 * Puro: no dibuja ni guarda nada en el mapa; corre también en node. Cómo usarlo: README, «Cargar por vista». */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoCampoVision = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {sin, cos, tan, atan2, hypot, abs, floor, ceil, round, max, min, PI} = Math, NO = -1e6;
  // anillo: lo que queda cargado aunque le des la espalda · cerca, medio, lejos: hasta dónde llega cada nivel · atras: qué tan atrás nace el cono · margen: lo que sobra a cada lado, en radianes.
  const MEDIDAS = Object.freeze({cuadro: 64, anillo: 92, cerca: 120, medio: 470, lejos: 2200, atras: 30, rayos: 300, margen: .42});

  /* El relieve que tapa: la altura de lo sólido cada `paso` metros y lo más alto de cada cuadro.
   * caja [x, z, ancho, largo] · suelo(x, z) → y · solidos [{x, z, u:[ux,uz], w, d, tapa, punta}]: tapa es hasta dónde estorba la vista; punta, lo más alto que se le ve (techo, torre) · puntas [[x, z, y]]: árboles, mástiles, letreros. */
  function relieve({caja: [x0, z0, w, d], paso = 4, cuadro = MEDIDAS.cuadro, suelo, solidos = [], puntas = []}) {
    const nx = ceil(w / paso) + 1, nz = ceil(d / paso) + 1, H = new Float32Array(nx * nz), tops = {}, lift = (x, z, y) => { const k = floor(x / cuadro) + ',' + floor(z / cuadro); if (!(tops[k] >= y)) tops[k] = y; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * paso, z = z0 + j * paso, y = suelo(x, z); H[j * nx + i] = y; lift(x, z, y); }
    for (const q of solidos) { const [ux, uz] = q.u || [1, 0], a = q.w / 2, b = q.d / 2, r = hypot(a, b); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) lift(q.x + ux * a * i - uz * b * j, q.z + uz * a * i + ux * b * j, q.punta ?? q.tapa); if (q.tapa == null) continue;
      for (let j = max(0, floor((q.z - r - z0) / paso)); j <= min(nz - 1, (q.z + r - z0) / paso); j++) for (let i = max(0, floor((q.x - r - x0) / paso)); i <= min(nx - 1, (q.x + r - x0) / paso); i++) { const dx = x0 + i * paso - q.x, dz = z0 + j * paso - q.z; if (abs(dx * ux + dz * uz) < a - .2 && abs(dz * ux - dx * uz) < b - .2) { const k = j * nx + i; if (H[k] < q.tapa) H[k] = q.tapa; } } }
    for (const [x, z, y] of puntas) lift(x, z, y); return {a: x0, b: z0, S: paso, nx, nz, H, tops, cuadro};
  }
  // El relieve de un lugar de Lumen ya armado (lo que da FHMundoLugar.place): Vado del Sauce, Beinn Odhar, el campo de pruebas…
  function deLugar(place, {paso = 3, cuadro = MEDIDAS.cuadro} = {}) {
    const half = (place.spec?.land?.size || place.land?.size || 200) / 2, suelo = (x, z) => place.land.ground(x, z).y, solidos = (place.houses || []).map(h => ({x: h.center[0], z: h.center[1], u: [cos(h.yaw || 0), -sin(h.yaw || 0)], w: h.half[0] * 2, d: h.half[1] * 2, tapa: h.top, punta: h.ridge})), puntas = [];
    for (const g of place.groups || []) if (g.hi && g.lo && !g.house) puntas.push([(g.lo[0] + g.hi[0]) / 2, (g.lo[2] + g.hi[2]) / 2, g.hi[1]]); return relieve({caja: [-half, -half, half * 2, half * 2], paso, cuadro, suelo, solidos, puntas});
  }

  function create(opciones = {}) {
    const M = {...MEDIDAS, ...opciones}; let map = null, visto = new Map(), desde = {x: 1e9, y: 0, z: 0}, want = new Map(), cono = {x: 0, z: 0, yaw: 99, half: 1, fx: 0, fz: -1, ch: 0};
    const at = (x, z) => { const i = round((x - map.a) / map.S), j = round((z - map.b) / map.S); return i < 0 || j < 0 || i >= map.nx || j >= map.nz ? NO : map.H[j * map.nx + i]; };
    function rayos([ex, ey, ez]) { // todo alrededor: girar no obliga a repetirlo
      const {a, b, S, nx, nz, H, tops} = map, Z = M.cuadro; desde = {x: ex, y: ey, z: ez}; visto = new Map();
      for (let n = 0; n < M.rayos; n++) { const t = n / M.rayos * 2 * PI, ux = sin(t), uz = cos(t); let wall = -9, ci = 1e9, cj = 0; for (let d = 3; d < M.lejos; d += d < 240 ? S : d < 700 ? S * 2 : S * 5) { const x = ex + ux * d, z = ez + uz * d, i = ((x - a) / S + .5) | 0, j = ((z - b) / S + .5) | 0; if (x < a || z < b || i >= nx || j >= nz) break; const u = floor(x / Z), v = floor(z / Z);
        if (u !== ci || v !== cj) { ci = u; cj = v; const k = u + ',' + v, top = tops[k]; if (top !== undefined && (top - ey) / d > wall) { const o = visto.get(k); if (o === undefined || d < o) visto.set(k, d); } } const h = (H[j * nx + i] - ey) / d; if (h > wall) wall = h; if (wall > 1.2) break; } }
      const c = floor(ex / Z), e = floor(ez / Z), q = ceil((M.anillo + 20) / Z); for (let i = -q; i <= q; i++) for (let j = -q; j <= q; j++) { const d = hypot((c + i + .5) * Z - ex, (e + j + .5) * Z - ez); if (d < M.anillo + 20) visto.set((c + i) + ',' + (e + j), d); }
    }
    function escoge({yaw, fov, aspect, alto}) { // qué nivel le toca a cada cuadro que asoma
      const Z = M.cuadro, half = min(1.5, atan2(tan(fov * PI / 360) * aspect, 1) + M.margen), fx = -sin(yaw), fz = -cos(yaw), ax = desde.x - fx * M.atras, az = desde.z - fz * M.atras, ch = cos(half), up = alto ? 1.5 : 1; cono = {x: ax, z: az, yaw, half, fx, fz, ch}; want = new Map();
      for (const k of visto.keys()) { const c = k.indexOf(','), zx = (+k.slice(0, c) + .5) * Z, zz = (+k.slice(c + 1) + .5) * Z, d = hypot(zx - desde.x, zz - desde.z), dx = zx - ax, dz = zz - az, l = hypot(dx, dz) || 1, frente = (dx * fx + dz * fz) / l > ch - Z * .75 / l; want.set(k, [d < M.anillo ? 2 : !frente ? 0 : d < M.cerca * up ? 2 : d < M.medio ? 1 : 0, d, frente]); }
    }
    return {
      MEDIDAS: M, get mapa() { return map; }, get want() { return want; }, get visto() { return visto; }, get cono() { return cono; },
      relieve(r) { map = r; M.cuadro = r.cuadro || M.cuadro; desde.x = 1e9; },
      /* ojo [x, y, z] · yaw (0 mira hacia −z) · fov y aspect de la cámara · alto: está en una torre o muralla. Devuelve true si cambió algo. paso: en qué cuadro va el juego, para no lanzar rayos dos seguidas. */
      mira({ojo, yaw, fov, aspect, alto = false, paso = 0}) { if (!map) return false; const moved = hypot(ojo[0] - desde.x, ojo[2] - desde.z) > 5 || abs(ojo[1] - desde.y) > 1.2; let turn = abs(yaw - cono.yaw) % (2 * PI); if (turn > PI) turn = 2 * PI - turn; if (moved && paso % 2 === 0) rayos(ojo); else if (!(turn > .12) && !(moved && visto.size === 0)) return false; escoge({yaw, fov, aspect, alto}); return true; },
      olvida() { cono.yaw = 99; },
      // ¿Cae dentro del cono (que nace atrás del jugador)? Para gente y cosas que se mueven.
      enCono(x, z, radio = 1) { const dx = x - cono.x, dz = z - cono.z, l = hypot(dx, dz) || 1; return (dx * cono.fx + dz * cono.fz) / l > cono.ch - radio / l; },
      // ¿Asoma por encima de lo que hay en medio? y: lo más alto de esa cosa.
      asoma(ojo, x, y, z) { if (!map) return true; const dx = x - ojo[0], dz = z - ojo[2], l = hypot(dx, dz), n = floor(l / map.S); for (let i = 1; i < n; i++) { const t = i / n; if (at(ojo[0] + dx * t, ojo[2] + dz * t) > ojo[1] + (y - ojo[1]) * t + .3) return false; } return true; }
    };
  }
  return {MEDIDAS, relieve, deLugar, create};
});
