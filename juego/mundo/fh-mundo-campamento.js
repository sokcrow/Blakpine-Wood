/* Lumen · el campamento: una fogata por grupo y una casa de campaña por jugador. Montarlo no descansa a nadie:
 * hay que acostarse y dormirse como siempre. Se guarda en lumen.<mapa>.campamento y se avisa a la partida. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('./fh-mundo-lugar.js') : root.FHMundoLugar, node ? require('./fh-mundo-calor.js') : root.FHMundoCalor));
  if (node) module.exports = api;
  root.FHMundoCampamento = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (L, Calor) {
  'use strict';
  const {sin, cos, hypot, abs, round} = Math, APARTE = 1.8;

  /* ¿Se puede montar ahí? Devuelve null, o por qué no. */
  function estorbo(place, x, z, y) {
    if (abs(x) > place.bound || abs(z) > place.bound) return 'Muy a la orilla.';
    if (place.within(x, z, y + .5)) return 'Bajo techo no.';
    const piso = (a, b) => place.space.floorAt(a, b, y + .8).y, suelo = piso(x, z);
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (place.space.water(x + a, z + b) > piso(x + a, z + b)) return 'Ahí hay agua.';
      if (abs(piso(x + a, z + b) - suelo) > .45) return 'El suelo está muy inclinado.';
    }
    return null;
  }

  function crea({place, view, store, clave, party = null, quien, origen = [0, 0]}) { // origen: dónde queda en el mundo el (0, 0) de este lugar
    const puestos = new Map(), KEY = `lumen.${clave}.campamento`, HECHO = `c${clave}.`.slice(0, 20);
    const nombre = tipo => tipo === 'fogata' ? 'fogata' : ('carpa.' + quien).slice(0, 19);
    let datos = {};
    try { datos = JSON.parse(store?.getItem(KEY) || '{}') || {}; } catch { datos = {}; }
    const guarda = () => { try { store?.setItem(KEY, JSON.stringify(datos)); } catch { /* sin almacén dura la sesión */ } };

    function levanta(id, [wx, wz, yaw = 0]) {
      const x = wx - origen[0], z = wz - origen[1]; if (abs(x) > place.bound || abs(z) > place.bound) return; // quedó en otra parte del mundo
      const y = place.space.floorAt(x, z, 1e4).y, fogata = id === 'fogata';
      const list = fogata ? L.things.fogata({x, z, y, seed: 7}) : L.things.carpa({x, z, y, yaw});
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const s of list) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], s.lo[k]); hi[k] = Math.max(hi[k], s.hi[k]); }
      const rec = place.levanta({id: 'campamento.' + id, grupos: [{id: 'campamento.' + id, lo, hi, list, part: 'shell'}], ...(fogata && {hearths: [Calor.source('fogata', x, y, z)], luces: [{p: [x, y + .5, z], on: true, fire: true}]})});
      view?.suma(rec); puestos.set(id, {rec, x, z, y, yaw});
    }
    function tumba(id) { const p = puestos.get(id); if (!p) return; view?.quita(p.rec); place.tumba(p.rec); puestos.delete(id); }
    function cambia(id, v, avisa = true) {
      tumba(id); if (v) { datos[id] = v; levanta(id, v); } else delete datos[id];
      guarda(); if (avisa) party?.fact(HECHO + id, v || 0);
    }
    for (const [id, v] of Object.entries(datos)) levanta(id, v);

    return {
      // Puesto aquí o en otra parte: en cualquier caso, ya no hay otro que montar.
      tiene: tipo => !!datos[nombre(tipo)],
      /* Lo monta un paso adelante de quien lo pide. Devuelve null, o por qué no se pudo. */
      pon(tipo, pos, yaw) {
        if (datos[nombre(tipo)]) return tipo === 'fogata' ? 'El grupo ya tiene su fogata.' : 'Ya montaste tu casa de campaña.';
        const lejos = tipo === 'fogata' ? 1.4 : 2, x = round((pos[0] + sin(yaw) * lejos) * 100) / 100, z = round((pos[2] + cos(yaw) * lejos) * 100) / 100;
        const no = estorbo(place, x, z, pos[1]) || ([...puestos.values()].some(p => hypot(p.x - x, p.z - z) < APARTE) ? 'Muy pegado a lo que ya está montado.' : null);
        if (no) return no;
        cambia(nombre(tipo), [x + origen[0], z + origen[1], round(yaw * 100) / 100]); return null;
      },
      quita(tipo, pos) { const p = puestos.get(nombre(tipo)); if (!p) return 'No está montado.'; if (pos && hypot(p.x - pos[0], p.z - pos[2]) > 4) return 'Acércate para levantarlo.'; cambia(nombre(tipo), null); return null; },
      /* Bajo una lona no cae lluvia ni nieve. */
      cubre: p => [...puestos].some(([id, q]) => id !== 'fogata' && hypot(q.x - p[0], q.z - p[2]) < 1.1),
      /* Lo que montaron o levantaron los compañeros. */
      oye() { for (const [k, f] of party?.facts || []) { if (!k.startsWith(HECHO)) continue; const id = k.slice(HECHO.length), v = Array.isArray(f.v) && f.v.every(Number.isFinite) ? f.v : null; if (String(datos[id] || '') !== String(v || '')) cambia(id, v, false); } }
    };
  }
  return {crea, estorbo};
});
