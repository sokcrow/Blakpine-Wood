/* Lumen · trampas y cerraduras de los recintos bajo tierra. El mapa (fh-mundo-recintos) dice dónde van; aquí está lo que pasa.
   Con números del SRD 5.1: se notan con Percepción pasiva, se desarman con herramientas de ladrón o Destreza, y pegan según el nivel del lugar.
   Lo que ya saltó, lo desarmado y la llave tomada van en log(): con eso el lugar se abre igual la próxima vez. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./fh-mundo-forma.js'));
  else root.FHMundoTrampas = factory(root.FHMundoForma);
})(globalThis, function (F) {
  'use strict';
  const {abs, floor, hypot, max, min, PI} = Math;
  /* r: medio lado de lo que se pisa. dc: [notarla, desarmarla]. Los dados, a nivel 1-4 y de 5 en adelante. */
  const TIPOS = Object.freeze({
    fosa: {name: 'Fosa', r: .8, dc: [14, 0], act: 'Destapar', nota: 'El piso suena hueco aquí: hay una fosa tapada.', hecho: 'Quitas la tapa. La fosa da al piso de abajo.', cae: 'El piso se abre: era una fosa.'},
    dardos: {name: 'Dardos', r: .62, dc: [13, 12], act: 'Desarmar', nota: 'Hay agujeros en el muro y una placa en el piso: dardos.', hecho: 'Trabas el resorte. Los dardos ya no salen.', cae: 'Pisas una placa y salen dardos del muro.', ataque: [5, 7], dardos: [2, 3], dado: [1, 4]},
    losa: {name: 'Losa', r: .62, dc: [12, 12], act: 'Desarmar', nota: 'Una losa del piso está más alta que las demás: pisarla suelta algo.', hecho: 'Calzas la losa con una cuña. Ya no se hunde.', cae: 'La losa se hunde y cae una piedra del techo.', salva: [12, 14], dados: [[1, 10], [2, 10]]}
  });
  // Los dados y quién aguanta: puro, para probarlo sin pantalla. d: una tirada de tantas caras.
  function golpe(kind, {nivel = 1, ac = 10, des = 0} = {}, d) {
    const T = TIPOS[kind], k = nivel < 5 ? 0 : 1;
    if (kind === 'dardos') { const tiros = Array.from({length: T.dardos[k]}, () => { const n = d(20), total = n + T.ataque[k], pega = n === 20 || n > 1 && total >= ac; return {n, total, pega, dano: pega ? d(T.dado[1]) + (n === 20 ? d(T.dado[1]) : 0) : 0}; }); return {tiros, pegan: tiros.filter(t => t.pega).length, dano: tiros.reduce((a, t) => a + t.dano, 0)}; }
    if (kind === 'losa') { const n = d(20), total = n + des, ok = total >= T.salva[k]; let dano = 0; for (let i = 0; i < T.dados[k][0]; i++) dano += d(T.dados[k][1]); return {n, total, dc: T.salva[k], ok, dano: ok ? floor(dano / 2) : dano}; }
    return {dano: 0}; // la fosa la cobra la caída
  }
  const tono = (hex, k) => '#' + [1, 3, 5].map(i => max(0, min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
  const caja = (x, y, z, w, h, d, more, yaw = 0) => F.box(x, y, z, w, h, d, yaw, more);
  /* Cómo se ve cada una. El ojo atento la distingue antes de que salga el aviso: junta más oscura, placa levantada, agujeros en el muro. */
  const FIG = {
    fosa: t => [caja(t.x, t.y - .07, t.z, 2.4, .07, 2.4, {mat: t.piso[0], tint: tono(t.piso[1], .9)})],
    dardos: t => [caja(t.x, t.y, t.z, 1.1, .025, 1.1, {mat: t.piso[0], tint: tono(t.piso[1], .86), ghost: true}), ...[-.3, 0, .3].flatMap(k => [.9, 1.25].map(h => caja(t.x + t.muro[0] * 1.19 + t.muro[1] * k, t.y + h, t.z + t.muro[1] * 1.19 + t.muro[0] * k, t.muro[0] ? .04 : .09, .09, t.muro[0] ? .09 : .04, {mat: 'madera', tint: '#171310', ghost: true, ink: false})))],
    losa: t => [caja(t.x, t.y, t.z, 1.15, .045, 1.15, {mat: t.piso[0], tint: tono(t.piso[1], 1.1), ghost: true})],
    // Lo que queda después.
    clavados: t => [-.3, 0, .3].map(k => { const p = [t.x - t.muro[0] * 1.15 + t.muro[1] * k, t.y + 1 + k * .4, t.z - t.muro[1] * 1.15 + t.muro[0] * k]; return F.beam(p, [p[0] + t.muro[0] * .34, p[1] + .03, p[2] + t.muro[1] * .34], .025, .025, {mat: 'madera', tint: '#9c7a4c', ghost: true}); }),
    piedra: t => [F.rock(t.x + .2, t.y + .15, t.z, .42, 'losa' + t.id, {mat: 'piedra', tint: t.piso[1], ghost: true}), F.rock(t.x - .4, t.y + .06, t.z + .3, .2, 'losb' + t.id, {mat: 'piedra', tint: t.piso[1], ghost: true})],
    // La marca de quien ya la vio: cuatro trazos de gis en las esquinas.
    gis: t => [-1, 1].flatMap(a => [-1, 1].flatMap(b => [[.34, .05, .17, 0], [.05, .34, 0, .17]].map(([w, d, u, v]) => caja(t.x + a * (TIPOS[t.kind].r + .08 - u), t.y + .03, t.z + b * (TIPOS[t.kind].r + .08 - v), w, .02, d, {mat: 'yeso', tint: '#f3e9cf', ghost: true, ink: false})))),
    llave: t => [caja(t.x, t.y + .02, t.z, .05, .03, .3, {mat: 'laton', tint: '#e8b64a', ghost: true}), F.post(t.x, t.y + .02, t.z - .2, .09, .035, {mat: 'laton', tint: '#e8b64a', ghost: true}, 8), ...[.06, .12].map(k => caja(t.x + .05, t.y + .02, t.z + k, .09, .03, .035, {mat: 'laton', tint: '#e8b64a', ghost: true}))]
  };

  /* h: me, paso (percepción pasiva), ac, des (salvación), manos (herramientas o Destreza), kit, dado(caras), hurt(n, porqué), ruido(metros), vencido(idDePelea),
     registrable(idDePersona): si su cuerpo se puede registrar ahora. Con eso la llave sale del cuerpo; sin eso, queda en el piso. */
  function create({map, place, view = null, say, h}) {
    const C = map.cave, nivel = C.nivel || 1, traps = (C.traps || []).map(t => ({...t})), hechas = new Set(C.hechas || []), vistas = new Set(), puestas = new Map(), LL = C.llave || null, puerta = LL && place.doors.find(d => hypot(d.center[0] - LL.puerta[0], d.center[2] - LL.puerta[1]) < .8 && abs(d.y - LL.puerta[2]) < 1) || null; let caida = null, aviso = false, tiene = hechas.has('llave');
    function pon(id, list) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const s of list) for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], s.lo[k]); hi[k] = max(hi[k], s.hi[k]); } const rec = place.levanta({id: 'trampa.' + id, grupos: [{id: 'trampa.' + id, lo, hi, list, part: 'shell'}]}); view?.suma(rec); puestas.set(id, rec); }
    function quita(id) { const rec = puestas.get(id); if (!rec) return; view?.quita(rec); place.tumba(rec); puestas.delete(id); }
    for (const t of traps) if (!hechas.has(t.id)) pon(t.id, FIG[t.kind](t));
    if (puerta && hechas.has('cerradura')) puerta.locked = false;
    const activa = t => !hechas.has(t.id), sobre = (t, p, r = TIPOS[t.kind].r) => abs(p[0] - t.x) < r && abs(p[2] - t.z) < r && abs(p[1] - t.y) < .35;
    function fin(t) { hechas.add(t.id); quita(t.id); quita(t.id + '.gis'); }
    function salta(t) {
      const T = TIPOS[t.kind]; fin(t);
      if (t.kind === 'fosa') { caida = t; say(T.cae, 'bad', {short: 'Fosa'}); h.ruido?.(10); return; }
      const r = golpe(t.kind, {nivel, ac: h.ac(), des: h.des()}, h.dado); h.ruido?.(t.kind === 'losa' ? 14 : 6);
      if (t.kind === 'dardos') { pon(t.id + '.resto', FIG.clavados(t)); say(r.pegan ? `${T.cae} ${r.pegan === 1 ? 'Te da uno' : `Te dan ${r.pegan}`}: ${r.dano} de daño.` : `${T.cae} Ninguno te da.`, r.pegan ? 'bad' : 'good', {short: r.pegan ? `Dardos · ${r.dano}` : 'Dardos · fallan'}); }
      else { pon(t.id + '.resto', FIG.piedra(t)); say(`${T.cae} Destreza ${r.total} contra CD ${r.dc}: ${r.ok ? 'te quitas a tiempo' : 'te alcanza'}, ${r.dano} de daño.`, r.ok ? 'ya' : 'bad', {short: `Piedra · ${r.dano}`, die: {n: r.total, dc: r.dc, ok: r.ok, name: 'Salvación de Destreza'}}); }
      if (r.dano) h.hurt(r.dano, `${T.name}: quedaste sin sentido.`);
    }
    // La llave la trae alguien. Si ya cayó y su cuerpo no se puede registrar, queda en el piso junto a donde estaba.
    const suelta = () => LL && !tiene && !hechas.has('cerradura') && !h.registrable?.(LL.quien) && (!(map.encounters || []).some(e => e.id === LL.pelea) || h.vencido(LL.pelea));
    function tomaLlave() { if (!LL || tiene) return false; tiene = true; hechas.add('llave'); quita('llave'); say(`Llevas la llave. Abre la puerta cerrada ${LL.donde}.`, 'good', {short: 'Llave'}); return true; }
    function step() {
      const me = h.me(), p = me.pos;
      if (puerta) {
        me.keys = d => d === puerta && tiene; if (!puerta.locked && !hechas.has('cerradura')) hechas.add('cerradura');
        if (!aviso && puerta.locked && !tiene && hypot(p[0] - puerta.center[0], p[2] - puerta.center[2]) < 2.2 && abs(p[1] - puerta.y) < 1) { aviso = true; say('Esta puerta tiene llave. Alguien de aquí abajo la trae.', 'ya', {short: 'Con llave'}); }
        const s = suelta(); if (s && !puestas.has('llave')) pon('llave', FIG.llave({x: LL.at[0], y: LL.y, z: LL.at[1]})); else if (!s) quita('llave');
      }
      if (caida && (p[1] < caida.y - 1.5 && me.mode === 'ground' || !sobre({...caida, y: p[1]}, p, 1.6))) caida = null;
      for (const t of traps) if (activa(t)) {
        if (!vistas.has(t.id) && abs(p[1] - t.y) < 1.2 && hypot(p[0] - t.x, p[2] - t.z) < 4 && !t.tirada) { t.tirada = true; if (h.paso() >= t.dc) { vistas.add(t.id); pon(t.id + '.gis', FIG.gis(t)); say(TIPOS[t.kind].nota, 'ya', {short: TIPOS[t.kind].name}); } }
        if (me.mode === 'ground' && sobre(t, p)) { salta(t); break; }
      }
    }
    // Lo que se puede hacer aquí y ahora, para el botón de acción.
    function cerca() {
      const me = h.me(), p = me.pos; if (me.mode !== 'ground') return null;
      if (puestas.has('llave') && hypot(p[0] - LL.at[0], p[2] - LL.at[1]) < 1.3 && abs(p[1] - LL.y) < .8) return {act: 'Tomar la llave', at: [LL.at[0], LL.y + .1, LL.at[1]], f: tomaLlave};
      const t = traps.find(t => activa(t) && vistas.has(t.id) && abs(p[1] - t.y) < .6 && max(abs(p[0] - t.x), abs(p[2] - t.z)) < TIPOS[t.kind].r + .9); if (!t) return null;
      const T = TIPOS[t.kind]; if (!T.dc[1]) return {act: T.act, at: [t.x, t.y, t.z], f: () => { fin(t); h.ruido?.(4); say(T.hecho, 'good'); }};
      return {act: T.act, dc: T.dc[1], mod: h.manos(), at: [t.x, t.y, t.z], f: () => { const n = h.dado(20), total = n + h.manos(), ok = total >= T.dc[1]; say(`Desarmar: ${total} contra CD ${T.dc[1]}. ${ok ? T.hecho : total <= T.dc[1] - 5 ? 'La sueltas sin querer.' : 'No cede. Puedes intentarlo otra vez.'}`, ok ? 'good' : 'bad', {die: {n: total, dc: T.dc[1], ok, name: 'Desarmar'}}); if (ok) fin(t); else if (total <= T.dc[1] - 5) salta(t); }};
    }
    const api = {step, cerca, tomaLlave, TIPOS, get cayendo() { return !!caida; }, get tieneLlave() { return tiene; }, get llave() { return LL; }, puerta, traps, vistas, log: () => [...hechas], suelta};
    return api;
  }
  return Object.freeze({create, golpe, TIPOS});
});
