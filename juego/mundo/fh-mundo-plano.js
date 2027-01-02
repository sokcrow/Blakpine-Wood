/* Lumen · el plano que se dibuja solo. Con un kit de cartografía en la mochila, cada sala que pisas en un recinto queda en tu plano, y cada
   pasillo hasta donde lo caminaste. Lo que no has pisado no sale; solo la boca por donde seguiría. Se guarda en el aparato, un plano por lugar. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FHMundoPlano = factory();
})(globalThis, function () {
  'use strict';
  const KEY = 'lumen.planos', KIT = 'cartografia', NS = 'http://www.w3.org/2000/svg', DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]], K = 20, {floor, min, max} = Math;
  function create({map, storage = null}) {
    const P = map.plan, S = 2.4, cells = new Map(map.cells.map(c => [c.i + ',' + c.j, c])), c0 = map.cells[0], id = map.cave.tipo + '-' + map.cave.seed + '-' + map.cave.size;
    const lee = () => { try { const v = JSON.parse(storage?.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } };
    const visto = new Set((Array.isArray(lee()[id]) ? lee()[id] : []).filter(k => cells.has(k))), donde = p => cells.get(floor((p[0] - c0.x) / S + 1e-6) + c0.i + ',' + (floor((p[2] - c0.z) / S + 1e-6) + c0.j));
    // De qué piso es una casilla. Una escalera sale en los dos que une.
    const pisos = c => c.room !== undefined ? [P.rooms[c.room].level] : c.link === undefined ? [0] : [...new Set([P.rooms[P.links[c.link].a].level, P.rooms[P.links[c.link].b].level])];
    function guarda() { const v = lee(); delete v[id]; v[id] = [...visto]; const all = Object.keys(v); for (const k of all.slice(0, max(0, all.length - 40))) delete v[k]; try { storage?.setItem(KEY, JSON.stringify(v)); } catch {} }
    // Apunta lo que se pisa. true si hubo algo nuevo.
    function pisa(p) { const c = donde(p); if (!c || visto.has(c.i + ',' + c.j)) return false; if (c.room !== undefined) { const q = P.rooms[c.room]; for (const k of q.tiles) visto.add(String(k)); if (q.hoyo) visto.add(String(q.hoyo)); } else visto.add(c.i + ',' + c.j); guarda(); return true; }
    const piso = p => { const c = donde(p); if (!c) return 0; const l = pisos(c); return l.length < 2 ? l[0] : p[1] > (P.rooms[P.links[c.link].a].f + P.rooms[P.links[c.link].b].f) / 2 ? min(...l) : max(...l); };
    const conocidos = () => [...new Set([...visto].flatMap(k => pisos(cells.get(k))))].sort((a, b) => a - b), salas = () => P.rooms.filter(q => !q.paso && visto.has(String(q.tiles[0]))).length;
    function dibuja(doc, {yo = null, rumbo = 0, nivel = 0, cofres = []} = {}) {
      const el = (n, a, t) => { const e = doc.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t) e.textContent = t; return e; }, junta = (a, b) => { const o = a.hoyo !== undefined ? a : b.hoyo !== undefined ? b : null, v = o === a ? b : a; return !o || (nivel === pisos(o)[0] ? v.room !== undefined : v.room === undefined); }, aqui = [...visto].map(k => cells.get(k)).filter(c => pisos(c).includes(nivel)); if (!aqui.length) return null;
      const x0 = min(...aqui.map(c => c.i)) - 1, z0 = min(...aqui.map(c => c.j)) - 1, x1 = max(...aqui.map(c => c.i)) + 2, z1 = max(...aqui.map(c => c.j)) + 2, X = i => ((i - x0) * K).toFixed(1), Z = j => ((j - z0) * K).toFixed(1), suelo = [], muro = [], sigue = [], escalon = [];
      for (const c of aqui) {
        suelo.push(`M${X(c.i)} ${Z(c.j)}h${K}v${K}h${-K}z`);
        for (const d of DIRS) { const q = (c.i + d[0]) + ',' + (c.j + d[1]), seg = d[0] ? `M${X(c.i + (d[0] > 0))} ${Z(c.j)}v${K}` : `M${X(c.i)} ${Z(c.j + (d[1] > 0))}h${K}`; const v = cells.get(q); if (!v || !junta(c, v)) muro.push(seg); else if (!visto.has(q)) sigue.push(seg); }
        if (c.way) for (let k = 1; k < 5; k++) escalon.push(c.d[0] ? `M${X(c.i + k / 5)} ${Z(c.j + .1)}v${K * .8}` : `M${X(c.i + .1)} ${Z(c.j + k / 5)}h${K * .8}`);
      }
      const s = el('svg', {viewBox: `0 0 ${(x1 - x0) * K} ${(z1 - z0) * K}`, role: 'img', 'aria-label': `Plano del piso ${nivel + 1}: ${salas()} salas dibujadas`, style: 'display:block;width:100%;max-height:min(62dvh,520px);background:#e5d3a8;border-radius:3px'});
      s.append(el('path', {d: suelo.join(''), fill: '#f6ebcc'}), el('path', {d: escalon.join(''), stroke: '#8a6a3c', 'stroke-width': 1.4, fill: 'none'}), el('path', {d: sigue.join(''), stroke: '#b3421f', 'stroke-width': 3, 'stroke-dasharray': '4 4', fill: 'none'}), el('path', {d: muro.join(''), stroke: '#3a2a18', 'stroke-width': 3, 'stroke-linecap': 'square', fill: 'none'}));
      // Las puertas de hoja, los cofres abiertos, la salida y tú.
      for (const l of P.links) if (l.leaf !== null) { const [k, d] = l.leaf ? [l.to, [-l.e[0], -l.e[1]]] : [l.from, l.d], a = [k[0] + .5 + d[0] * .5, k[1] + .5 + d[1] * .5]; if (visto.has(String(k)) && pisos(cells.get(String(k))).includes(nivel)) s.append(el('rect', {x: X(a[0] - (d[0] ? .12 : .32)), y: Z(a[1] - (d[0] ? .32 : .12)), width: K * (d[0] ? .24 : .64), height: K * (d[0] ? .64 : .24), fill: '#8a5a2e', stroke: '#3a2a18'})); }
      const punto = (x, z) => [X((x - c0.x) / S + c0.i), Z((z - c0.z) / S + c0.j)]; for (const c of cofres) { const k = donde([c.x, 0, c.z]); if (k && visto.has(k.i + ',' + k.j) && pisos(k).includes(nivel)) { const [x, y] = punto(c.x, c.z); s.append(el('rect', {x: x - 4, y: y - 3, width: 8, height: 6, fill: c.abierto ? '#c9b688' : '#c98a1e', stroke: '#3a2a18'})); } }
      if (nivel === 0) { const [x, y] = punto(map.cave.exit.x, map.cave.exit.z); if (visto.has(`0,${P.boca - 1}`)) s.append(el('text', {x, y: +y + 15, 'text-anchor': 'middle', style: 'font:800 12px "Alegreya Sans",sans-serif;fill:#3a2a18'}, 'Salida')); }
      if (yo && piso(yo) === nivel) { const [x, y] = punto(yo[0], yo[2]); s.append(el('path', {d: 'M0-9 6 7 0 3.500-6 7Z', fill: '#b3261e', stroke: '#fff6e0', 'stroke-width': 1.5, transform: `translate(${x} ${y}) rotate(${(180 - rumbo * 180 / Math.PI).toFixed(0)})`})); }
      return s;
    }
    return {pisa, piso, dibuja, conocidos, salas, visto, id};
  }
  return Object.freeze({create, KIT, KEY});
});
