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
    losa: {name: 'Losa', r: .62, dc: [12, 12], act: 'Desarmar', nota: 'Una losa del piso está más alta que las demás: pisarla suelta algo.', hecho: 'Calzas la losa con una cuña. Ya no se hunde.', cae: 'La losa se hunde y cae una piedra del techo.', salva: [12, 14], dados: [[1, 10], [2, 10]]},
    // En todos lados.
    reja: {name: 'Reja', r: .62, dc: [13, 12], act: 'Desarmar', nota: 'Hay una ranura en el techo y una placa en el piso: aquí cae una reja.', hecho: 'Trabas la cadena. La reja ya no cae.', cae: 'Una reja cae y cierra el pasillo. Se puede levantar.', fuerza: 12},
    aguja: {name: 'Aguja', r: 0, dc: [14, 12], act: 'Desarmar', nota: 'La cerradura del cofre tiene un resorte: esconde una aguja.', hecho: 'Sacas la aguja sin tocar la punta.', cae: 'Al abrirlo te pica una aguja con veneno.', stat: 'con', salva: [11, 13], dados: [[1, 10], [2, 10]], tipo: 'veneno'},
    // Cripta.
    hoja: {name: 'Hoja que se mece', r: 1.15, dc: [5, 14], act: 'Trabar', nota: 'Una hoja se mece de muro a muro. Pasa cuando esté del otro lado.', hecho: 'Metes una cuña en el eje. La hoja se queda quieta.', cae: 'La hoja te alcanza.', stat: 'des', salva: [12, 14], dados: [[1, 10], [2, 10]], tipo: 'cortante'},
    techo: {name: 'Techo que baja', r: .62, dc: [13, 13], act: 'Desarmar', nota: 'El techo de este pasillo está despegado de los muros y hay una placa en el piso.', hecho: 'Trabas el contrapeso. El techo ya no baja.', cae: '¡El techo baja! Sal del pasillo.', stat: 'des', salva: [12, 14], dados: [[2, 6], [4, 6]], tarda: 3},
    gas: {name: 'Gas', r: .62, dc: [13, 12], act: 'Desarmar', nota: 'Hay rejillas junto al piso y huele a huevo podrido: gas.', hecho: 'Tapas las rejillas. Ya no sale gas.', cae: 'Sale gas venenoso del piso. Aléjate.', stat: 'con', salva: [11, 13], dados: [[1, 6], [2, 6]], tipo: 'veneno', radio: 3.4, dura: 12, cada: 2.5},
    // Sótano.
    runa: {name: 'Runa de fuego', r: .7, dc: [14, 13], act: 'Borrar', nota: 'Hay una runa dibujada en el piso. Pisarla la enciende.', hecho: 'Borras un trazo y la runa se apaga.', cae: 'La runa estalla en fuego.', stat: 'des', salva: [12, 14], dados: [[2, 6], [4, 6]], tipo: 'fuego'},
    podrido: {name: 'Piso podrido', r: .95, dc: [12, 0], act: 'Romper', nota: 'Estas tablas están podridas. Corriendo alcanzas a pasar.', hecho: 'Rompes las tablas. Abajo hay otro piso.', cae: 'Las tablas se quiebran bajo tus pies.', aguanta: .9},
    // Mina.
    derrumbe: {name: 'Derrumbe', r: .9, dc: [13, 13], act: 'Apuntalar', nota: 'La viga del techo está vencida: se va a venir abajo.', hecho: 'Apuntalas la viga. Ya no se cae.', cae: '¡Truena la viga! Quítate de abajo.', stat: 'des', salva: [12, 14], dados: [[2, 6], [4, 6]], radio: 1.9, tarda: 1.3},
    vagoneta: {name: 'Vagoneta suelta', r: .62, dc: [13, 12], act: 'Desarmar', nota: 'Un cable cruza el piso y sube por el muro: suelta una vagoneta.', hecho: 'Cortas el cable. La vagoneta no se mueve.', cae: '¡Viene una vagoneta! Pégate al muro.', stat: 'des', salva: [12, 14], dados: [[2, 6], [4, 6]], veloz: 7}
  });
  // Las que se abren al piso de abajo: la caída es la que cobra.
  const HOYOS = new Set(['fosa', 'podrido']), SALVA = {des: 'Destreza', con: 'Constitución'};
  // Los dados y quién aguanta: puro, para probarlo sin pantalla. d: una tirada de tantas caras.
  function golpe(kind, {nivel = 1, ac = 10, des = 0, con = 0} = {}, d) {
    const T = TIPOS[kind], k = nivel < 5 ? 0 : 1;
    if (kind === 'dardos') { const tiros = Array.from({length: T.dardos[k]}, () => { const n = d(20), total = n + T.ataque[k], pega = n === 20 || n > 1 && total >= ac; return {n, total, pega, dano: pega ? d(T.dado[1]) + (n === 20 ? d(T.dado[1]) : 0) : 0}; }); return {tiros, pegan: tiros.filter(t => t.pega).length, dano: tiros.reduce((a, t) => a + t.dano, 0)}; }
    if (T.salva) { const n = d(20), total = n + (T.stat === 'con' ? con : des), ok = total >= T.salva[k]; let dano = 0; for (let i = 0; i < T.dados[k][0]; i++) dano += d(T.dados[k][1]); return {n, total, dc: T.salva[k], ok, dano: ok ? floor(dano / 2) : dano}; }
    return {dano: 0}; // la fosa la cobra la caída
  }
  const tono = (hex, k) => '#' + [1, 3, 5].map(i => max(0, min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
  const caja = (x, y, z, w, h, d, more, yaw = 0) => F.box(x, y, z, w, h, d, yaw, more);
  /* Cómo se ve cada una. El ojo atento la distingue antes de que salga el aviso: junta más oscura, placa levantada, agujeros en el muro. */
  const FIG = Object.assign(Object.create(null), {
    fosa: t => [caja(t.x, t.y - .07, t.z, 2.4, .07, 2.4, {mat: t.piso[0], tint: tono(t.piso[1], .9)})],
    dardos: t => [caja(t.x, t.y, t.z, 1.1, .025, 1.1, {mat: t.piso[0], tint: tono(t.piso[1], .86), ghost: true}), ...[-.3, 0, .3].flatMap(k => [.9, 1.25].map(h => caja(t.x + t.muro[0] * 1.19 + t.muro[1] * k, t.y + h, t.z + t.muro[1] * 1.19 + t.muro[0] * k, t.muro[0] ? .04 : .09, .09, t.muro[0] ? .09 : .04, {mat: 'madera', tint: '#171310', ghost: true, ink: false})))],
    placa: t => [caja(t.x, t.y, t.z, 1.1, .025, 1.1, {mat: t.piso[0], tint: tono(t.piso[1], .86), ghost: true})],
    reja: t => [...FIG.placa(t), caja(t.reja[0], t.reja[2] - .05, t.reja[1], t.reja[3] ? .14 : 2.2, .05, t.reja[3] ? 2.2 : .14, {mat: 'madera', tint: '#171310', ghost: true, ink: false})],
    // Barrotes: lo que detiene es una sola pieza que no se ve.
    barrotes: t => { const [x, z, c, e] = t.reja, h = c - t.y, a = k => e ? [x, z + k] : [x + k, z], F_ = {mat: 'hierro', tint: '#5c6168', ghost: true}; return [caja(x, t.y, z, e ? .16 : 2.4, h, e ? 2.4 : .16, {mat: 'hierro', hidden: true}), ...[-1, -.67, -.33, 0, .33, .67, 1].map(k => F.post(...[a(k)[0], t.y, a(k)[1]], .035, h, F_, 5)), ...[.25, 1.1, 1.95].map(y => caja(x, t.y + y, z, e ? .05 : 2.36, .07, e ? 2.36 : .05, F_))]; },
    aguja: t => [caja(t.x + t.frente[0] * .34, t.y + .3, t.z + t.frente[1] * .34, .07, .09, .07, {mat: 'laton', tint: '#e8b64a', ghost: true})],
    hoja: t => { const L = t.alto - .55, e = !!t.muro[0]; return [-1, 1].map(m => caja(t.x + t.muro[0] * m * 1.19, t.y + .5, t.z + t.muro[1] * m * 1.19, e ? .05 : .16, L * .62, e ? .16 : .05, {mat: 'madera', tint: '#120f0d', ghost: true, ink: false})); },
    techo: t => [...FIG.placa(t), ...t.tramo.map(([x, z]) => caja(x, t.y + t.alto - .07, z, 2.1, .06, 2.1, {mat: t.piso[0], tint: tono(t.piso[1], .7), ghost: true}))],
    gas: t => [...FIG.placa(t), ...[-1, 1].map(m => caja(t.x + m * .9, t.y, t.z, .22, .03, .5, {mat: 'hierro', tint: '#2d3a2a', ghost: true}))],
    runa: t => { const o = {mat: 'yeso', tint: '#8c3d2a', ghost: true, ink: false}, P = Array.from({length: 8}, (_, i) => [t.x + Math.cos(i * PI / 4) * .62, t.y + .012, t.z + Math.sin(i * PI / 4) * .62]); return [...P.map((p, i) => F.beam(p, P[(i + 1) % 8], .05, .015, o)), ...[[0, 3], [3, 6], [6, 1], [1, 4]].map(([a, b]) => F.beam(P[a], P[b], .04, .015, o))]; },
    podrido: t => [caja(t.x, t.y - .07, t.z, 2.4, .07, 2.4, {mat: 'tabla', tint: '#3b3129'}), ...[-.98, -.58, -.2, .22, .6, .99].map((k, i) => caja(t.x + k, t.y, t.z + [.1, -.06, .04, -.1, .08, 0][i], .34, .02, 2.15, {mat: 'tabla', tint: ['#6d5a3e', '#5a4a36', '#66573a'][i % 3], ghost: true}))],
    derrumbe: t => [F.beam([t.x - .9, t.y + t.alto - .18, t.z - .2], [t.x + .9, t.y + t.alto - .42, t.z + .25], .2, .2, {mat: 'madera', tint: '#6b5238', ghost: true}), ...[[.3, .2], [-.4, -.3], [.1, -.5]].map(([a, b], i) => F.rock(t.x + a, t.y + .03, t.z + b, .09, 'der' + i + t.id, {mat: 'piedra', tint: '#8a8175', ghost: true}))],
    vagoneta: t => { const e = t.via[1][0] !== t.via[0][0]; return [caja(t.x, t.y + .04, t.z, e ? .025 : 2.3, .02, e ? 2.3 : .025, {mat: 'madera', tint: '#3a2f24', ghost: true})]; },
    escombro: t => Array.from({length: 7}, (_, i) => { const a = i * 2.4, q = .25 + i * .17; return F.rock(t.x + Math.cos(a) * q, t.y + .05, t.z + Math.sin(a) * q, .2 + (i % 3) * .09, 'esc' + i + t.id, {mat: 'piedra', tint: '#877e70', ghost: true}); }),
    losa: t => [caja(t.x, t.y, t.z, 1.15, .045, 1.15, {mat: t.piso[0], tint: tono(t.piso[1], 1.1), ghost: true})],
    // Lo que queda después.
    clavados: t => [-.3, 0, .3].map(k => { const p = [t.x - t.muro[0] * 1.15 + t.muro[1] * k, t.y + 1 + k * .4, t.z - t.muro[1] * 1.15 + t.muro[0] * k]; return F.beam(p, [p[0] + t.muro[0] * .34, p[1] + .03, p[2] + t.muro[1] * .34], .025, .025, {mat: 'madera', tint: '#9c7a4c', ghost: true}); }),
    piedra: t => [F.rock(t.x + .2, t.y + .15, t.z, .42, 'losa' + t.id, {mat: 'piedra', tint: t.piso[1], ghost: true}), F.rock(t.x - .4, t.y + .06, t.z + .3, .2, 'losb' + t.id, {mat: 'piedra', tint: t.piso[1], ghost: true})],
    // La marca de quien ya la vio: cuatro trazos de gis en las esquinas.
    gis: t => [-1, 1].flatMap(a => [-1, 1].flatMap(b => [[.34, .05, .17, 0], [.05, .34, 0, .17]].map(([w, d, u, v]) => caja(t.x + a * (TIPOS[t.kind].r + .08 - u), t.y + .03, t.z + b * (TIPOS[t.kind].r + .08 - v), w, .02, d, {mat: 'yeso', tint: '#f3e9cf', ghost: true, ink: false})))),
    llave: t => [caja(t.x, t.y + .02, t.z, .05, .03, .3, {mat: 'laton', tint: '#e8b64a', ghost: true}), F.post(t.x, t.y + .02, t.z - .2, .09, .035, {mat: 'laton', tint: '#e8b64a', ghost: true}, 8), ...[.06, .12].map(k => caja(t.x + .05, t.y + .02, t.z + k, .09, .03, .035, {mat: 'laton', tint: '#e8b64a', ghost: true}))]
  });

  // Lo que se mueve, armado alrededor del origen: se coloca cuadro por cuadro.
  const MOVIL = {
    hoja: t => { const L = t.alto - .55, e = !!t.muro[0], ac = {mat: 'hierro', tint: '#b9c0c6', ghost: true}; return [F.beam([0, 0, 0], [0, -L + .2, 0], .06, .06, {mat: 'hierro', tint: '#4c4f54', ghost: true}), F.solid([[[-.5, -.02], [.5, -.02], [.34, -.34], [0, -.46], [-.34, -.34]].map(([a, b]) => e ? [a, -L + .2 + b, .025] : [.025, -L + .2 + b, a]), [[-.5, -.02], [-.34, -.34], [0, -.46], [.34, -.34], [.5, -.02]].map(([a, b]) => e ? [a, -L + .2 + b, -.025] : [-.025, -L + .2 + b, a])], {...ac, smooth: false})]; },
    // Sin tapa de arriba: cuando baja más que la cámara, se sigue viendo a quien está abajo.
    techo: t => t.tramo.map(([x, z]) => { const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x - t.x + a * 1.18, z - t.z + b * 1.18]); return F.solid([P.map(p => [p[0], 0, p[1]]), ...P.map((p, i) => { const q = P[(i + 1) % 4]; return [[p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], .05, q[1]], [p[0], .05, p[1]]]; })], {mat: t.piso[0], tint: tono(t.piso[1], .8), ghost: true}); }),
    vagoneta: () => { const A = [[-.34, -.5], [.34, -.5], [.34, .5], [-.34, .5]], B = A.map(([a, b]) => [a * 1.4, b * 1.32]), M = {mat: 'tabla', tint: '#6f5a48', ghost: true}, H = {mat: 'hierro', tint: '#4b4e53', ghost: true}; return [F.solid([A.map(p => [p[0], .34, p[1]]), B.map(p => [p[0], .94, p[1]]), ...[0, 1, 2, 3].map(i => { const j = (i + 1) % 4; return [[A[i][0], .34, A[i][1]], [A[j][0], .34, A[j][1]], [B[j][0], .94, B[j][1]], [B[i][0], .94, B[i][1]]]; })], M), caja(0, .9, 0, 1.02, .08, 1.38, H), ...[-1, 1].flatMap(a => [-1, 1].map(b => caja(a * .36, .02, b * .36, .08, .32, .32, H)))]; }
  };
  const VAIVEN = 3.4, ABRE = .62; // la hoja: segundos de ida y vuelta, y cuánto se abre (radianes)
  const giro = s => ABRE * Math.sin(s * 2 * PI / VAIVEN);

  /* h: me, paso (percepción pasiva), ac, des y con (salvación), fuerza (Atletismo), con qué humo y fuego se ve (fx), reloj (segundos; solo para probar), manos (herramientas o Destreza), kit, dado(caras), hurt(n, porqué), ruido(metros), vencido(idDePelea),
     registrable(idDePersona): si su cuerpo se puede registrar ahora. Con eso la llave sale del cuerpo; sin eso, queda en el piso. */
  function create({map, place, view = null, say, h}) {
    const C = map.cave, nivel = C.nivel || 1, traps = (C.traps || []).map(t => ({...t})), hechas = new Set(C.hechas || []), vistas = new Set(), puestas = new Map(), LL = C.llave || null, vivos = new Map(), cosas = [], puerta = LL && place.doors.find(d => hypot(d.center[0] - LL.puerta[0], d.center[2] - LL.puerta[1]) < .8 && abs(d.y - LL.puerta[2]) < 1) || null; let caida = null, aviso = false, tiene = hechas.has('llave');
    function pon(id, list) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const s of list) for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], s.lo[k]); hi[k] = max(hi[k], s.hi[k]); } const rec = place.levanta({id: 'trampa.' + id, grupos: [{id: 'trampa.' + id, lo, hi, list, part: 'shell'}]}); view?.suma(rec); puestas.set(id, rec); }
    function quita(id) { const rec = puestas.get(id); if (!rec) return; view?.quita(rec); place.tumba(rec); puestas.delete(id); }
    for (const t of traps) if (!hechas.has(t.id)) pon(t.id, FIG[t.kind](t));
    // Piezas que se mueven: solo existen con alguien cerca.
    function nace(id, list) { let o = vivos.get(id); if (!o) { o = view?.model ? view.model(list()) : {position: {set() {}}, rotation: {set() {}}}; vivos.set(id, o); } return o; }
    function muere(id) { const o = vivos.get(id); if (o && view?.unmodel && o.traverse) view.unmodel(o); vivos.delete(id); }
    const fx = (que, ...a) => { try { h.fx?.()?.[que]?.(...a); } catch { /* sin efectos, la trampa pega igual */ } };
    const dentro = (p, x, z, y, r) => hypot(p[0] - x, p[2] - z) < r && abs(p[1] - y) < 1.4;
    const yo = () => ({nivel, ac: h.ac(), des: h.des(), con: h.con?.() ?? 0});
    function pega(t, antes = TIPOS[t.kind].cae) {
      const T = TIPOS[t.kind], r = golpe(t.kind, yo(), h.dado), S = SALVA[T.stat || 'des'];
      say(`${antes ? antes + ' ' : ''}${S} ${r.total} contra CD ${r.dc}: ${r.ok ? T.stat === 'con' ? 'aguantas' : 'te quitas a tiempo' : T.stat === 'con' ? 'te hace daño' : 'te alcanza'}, ${r.dano} de daño.`, r.ok ? 'ya' : 'bad', {short: `${T.name} · ${r.dano}`, die: {n: r.total, dc: r.dc, ok: r.ok, name: 'Salvación de ' + S}});
      if (r.dano) h.hurt(r.dano, `${T.name}: quedaste sin sentido.`, T.tipo || 'contundente'); return r;
    }
    /* Las que tardan: cada una da un paso por cuadro y avisa cuando acaba. */
    const TARDAN = {
      reja(t) { let y = t.reja[2] - t.y; const o = nace(t.id, () => FIG.barrotes({...t, y: 0, reja: [0, 0, t.reja[2] - t.y, t.reja[3]]})); return dt => { y = max(0, y - dt * 9); o.position.set(t.reja[0], t.y + y, t.reja[1]); if (y > 0) return false; muere(t.id); pon(t.id + '.reja', FIG.barrotes(t)); t.abajo = true; fx('smoke', [t.reja[0], t.y + .1, t.reja[1]], 'trueno', 5, {wide: .9, size: .4, rise: .3}); return true; }; },
      techo(t) { const T = TIPOS.techo; let s = 0, hit = false; const o = nace(t.id, () => MOVIL.techo(t)), alto = t.alto - .3; return (dt, p) => {
        s += dt; const baja = s < T.tarda ? s / T.tarda : s < T.tarda + 1 ? 1 : max(0, 1 - (s - T.tarda - 1) / 3), y = .75 + (alto - .75) * (1 - baja); o.position.set(t.x, t.y + y, t.z); if (Math.random() < dt * 9) { const q = t.tramo[floor(Math.random() * t.tramo.length)]; fx('chips', [q[0], t.y + y, q[1]], [.5, .47, .42], 2, {speed: .6, size: .07, down: true}); }
        if (!hit && s >= T.tarda * .86) { hit = true; if (t.tramo.some(q => abs(p[0] - q[0]) < 1.2 && abs(p[2] - q[1]) < 1.2) && abs(p[1] - t.y) < .6) pega(t, 'El techo te prensa.'); else say('El techo cae detrás de ti y vuelve a subir.', 'good', {short: 'Te salvas'}); h.ruido?.(14); }
        if (s < T.tarda + 4) return false; muere(t.id); return true; }; },
      gas(t) { const T = TIPOS.gas; let s = 0, toca = .6; return (dt, p) => { s += dt; if (Math.random() < dt * 14) { const a = Math.random() * 2 * PI, q = Math.sqrt(Math.random()) * T.radio * min(1, s / 1.5); fx('smoke', [t.x + Math.cos(a) * q, t.y + .3, t.z + Math.sin(a) * q], 'veneno', 2, {wide: .5, size: .8, grow: 1.1, life: 2.2, rise: .45, alpha: .5}); } if ((toca -= dt) <= 0) { if (dentro(p, t.x, t.z, t.y, T.radio)) { toca = T.cada; pega(t, 'Respiras el gas.'); } else toca = .2; } return s > T.dura; }; },
      derrumbe(t) { const T = TIPOS.derrumbe; let s = 0; return (dt, p) => { s += dt; if (Math.random() < dt * 16) fx('chips', [t.x + Math.random() * 1.6 - .8, t.y + t.alto - .1, t.z + Math.random() * 1.6 - .8], [.55, .5, .43], 2, {speed: .5, size: .09, down: true}); if (s < T.tarda) return false; pon(t.id + '.resto', FIG.escombro(t)); fx('smoke', [t.x, t.y + .3, t.z], 'trueno', 14, {wide: 1.3, size: 1, grow: 1.2, life: 1.8}); h.ruido?.(18); if (dentro(p, t.x, t.z, t.y, T.radio)) pega(t, 'El techo se te viene encima.'); else say('El techo se viene abajo donde estabas.', 'good', {short: 'Te salvas'}); return true; }; },
      vagoneta(t) { const T = TIPOS.vagoneta, [A, B] = t.via, L = hypot(B[0] - A[0], B[1] - A[1]), n = [(B[0] - A[0]) / L, (B[1] - A[1]) / L]; let s = 0, hit = false; const o = nace(t.id, MOVIL.vagoneta); o.rotation.set(0, Math.atan2(n[0], n[1]), 0); return (dt, p) => { const v = T.veloz * min(1, .35 + s / 4); s += v * dt; const x = A[0] + n[0] * s, z = A[1] + n[1] * s; o.position.set(x, t.y, z); if (Math.random() < dt * 12) fx('smoke', [x, t.y + .1, z], 'trueno', 1, {wide: .5, size: .3, rise: .3}); const a = (p[0] - x) * n[0] + (p[2] - z) * n[1], b = (p[0] - x) * n[1] - (p[2] - z) * n[0]; if (!hit && abs(p[1] - t.y) < .7 && abs(a) < .95 && abs(b) < .72) { hit = true; pega(t, 'La vagoneta te arrolla.'); } if (s < L) return false; if (!hit) say('La vagoneta pasa de largo y se estrella.', 'good', {short: 'Te salvas'}); h.ruido?.(18); fx('chips', [x, t.y + .5, z], [.43, .35, .28], 14, {speed: 3, size: .16}); muere(t.id); return true; }; }
    };
    if (puerta && hechas.has('cerradura')) puerta.locked = false;
    const activa = t => !hechas.has(t.id), sobre = (t, p, r = TIPOS[t.kind].r) => abs(p[0] - t.x) < r && abs(p[2] - t.z) < r && abs(p[1] - t.y) < .35;
    function fin(t) { hechas.add(t.id); quita(t.id); quita(t.id + '.gis'); }
    function salta(t) {
      const T = TIPOS[t.kind]; if (t.kind === 'hoja') return; fin(t);
      if (HOYOS.has(t.kind)) { caida = t; say(T.cae, 'bad', {short: T.name}); h.ruido?.(10); return; }
      if (TARDAN[t.kind]) { say(T.cae, 'bad', {short: T.name}); h.ruido?.(8); cosas.push(TARDAN[t.kind](t)); return; }
      if (t.kind === 'runa') { fx('blast', 'fuego', [t.x, t.y + .5, t.z], 2.4); h.ruido?.(16); return void pega(t); }
      if (t.kind === 'aguja') return void pega(t);
      const r = golpe(t.kind, yo(), h.dado); h.ruido?.(t.kind === 'losa' ? 14 : 6);
      if (t.kind === 'dardos') { pon(t.id + '.resto', FIG.clavados(t)); say(r.pegan ? `${T.cae} ${r.pegan === 1 ? 'Te da uno' : `Te dan ${r.pegan}`}: ${r.dano} de daño.` : `${T.cae} Ninguno te da.`, r.pegan ? 'bad' : 'good', {short: r.pegan ? `Dardos · ${r.dano}` : 'Dardos · fallan'}); }
      else { pon(t.id + '.resto', FIG.piedra(t)); say(`${T.cae} Destreza ${r.total} contra CD ${r.dc}: ${r.ok ? 'te quitas a tiempo' : 'te alcanza'}, ${r.dano} de daño.`, r.ok ? 'ya' : 'bad', {short: `Piedra · ${r.dano}`, die: {n: r.total, dc: r.dc, ok: r.ok, name: 'Salvación de Destreza'}}); }
      if (r.dano) h.hurt(r.dano, `${T.name}: quedaste sin sentido.`, t.kind === 'dardos' ? 'perforante' : 'contundente');
    }
    // La llave la trae alguien. Si ya cayó y su cuerpo no se puede registrar, queda en el piso junto a donde estaba.
    const suelta = () => LL && !tiene && !hechas.has('cerradura') && !h.registrable?.(LL.quien) && (!(map.encounters || []).some(e => e.id === LL.pelea) || h.vencido(LL.pelea));
    function tomaLlave() { if (!LL || tiene) return false; tiene = true; hechas.add('llave'); quita('llave'); say(`Llevas la llave. Abre la puerta cerrada ${LL.donde}.`, 'good', {short: 'Llave'}); return true; }
    let antes = null, pisado = 0;
    // Abrir un cofre con aguja la hace saltar.
    const cofre = c => { const t = traps.find(t => t.kind === 'aguja' && t.cofre === c.id && activa(t)); if (t) salta(t); return !!t; };
    // Un cofre con la aguja ya vista no se abre hasta quitarla.
    const guarda = id => traps.some(t => t.kind === 'aguja' && t.cofre === id && activa(t) && vistas.has(t.id));
    function hojas(s, p, dt) { for (const t of traps) if (t.kind === 'hoja') {
      if (hypot(p[0] - t.x, p[2] - t.z) > 15 || abs(p[1] - t.y) > 3) { muere(t.id); continue; }
      const quieta = !activa(t), g = quieta ? 0 : giro(s + t.fase), o = nace(t.id, () => MOVIL.hoja(t)), L = t.alto - .55, e = !!t.muro[0]; o.position.set(t.x, t.y + t.alto, t.z); e ? o.rotation.set(0, 0, g) : o.rotation.set(-g, 0, 0); t.cae = max(0, (t.cae || 0) - dt); if (quieta || t.cae) continue;
      const q = Math.sin(g) * L, a = e ? p[0] - t.x : p[2] - t.z, b = e ? p[2] - t.z : p[0] - t.x; if (abs(b) < .32 && abs(a - q) < .5 && abs(p[1] - t.y) < .6) { t.cae = 1.4; pega(t); }
    } }
    function step() {
      const me = h.me(), p = me.pos, ya = h.reloj ? h.reloj() : Date.now() / 1000, dt = antes === null ? 0 : min(.1, max(0, ya - antes)); antes = ya;
      hojas(ya, p, dt); for (let i = cosas.length - 1; i >= 0; i--) if (cosas[i](dt, p)) cosas.splice(i, 1);
      if (puerta) {
        me.keys = d => d === puerta && tiene; if (!puerta.locked && !hechas.has('cerradura')) hechas.add('cerradura');
        if (!aviso && puerta.locked && !tiene && hypot(p[0] - puerta.center[0], p[2] - puerta.center[2]) < 2.2 && abs(p[1] - puerta.y) < 1) { aviso = true; say('Esta puerta tiene llave. Alguien de aquí abajo la trae.', 'ya', {short: 'Con llave'}); }
        const s = suelta(); if (s && !puestas.has('llave')) pon('llave', FIG.llave({x: LL.at[0], y: LL.y, z: LL.at[1]})); else if (!s) quita('llave');
      }
      if (caida && (p[1] < caida.y - 1.5 && me.mode === 'ground' || !sobre({...caida, y: p[1]}, p, 1.6))) caida = null;
      for (const t of traps) if (activa(t)) {
        if (!vistas.has(t.id) && abs(p[1] - t.y) < 1.2 && hypot(p[0] - t.x, p[2] - t.z) < 4 && !t.tirada) { t.tirada = true; if (h.paso() >= t.dc) { vistas.add(t.id); pon(t.id + '.gis', FIG.gis(t)); say(TIPOS[t.kind].nota, 'ya', {short: TIPOS[t.kind].name}); } }
        if (t.kind === 'podrido') { if (me.mode !== 'ground' || !sobre(t, p)) { if (t.cruje) t.cruje = 0; continue; } if (!t.cruje) say('Las tablas crujen.', 'bad', {short: 'Cruje'}); if ((t.cruje = (t.cruje || 0) + max(dt, 1e-3)) > TIPOS.podrido.aguanta) { salta(t); break; } continue; }
        if (t.kind !== 'aguja' && t.kind !== 'hoja' && me.mode === 'ground' && sobre(t, p)) { salta(t); break; }
      }
    }
    // Lo que se puede hacer aquí y ahora, para el botón de acción.
    function cerca() {
      const me = h.me(), p = me.pos; if (me.mode !== 'ground') return null;
      if (puestas.has('llave') && hypot(p[0] - LL.at[0], p[2] - LL.at[1]) < 1.3 && abs(p[1] - LL.y) < .8) return {act: 'Tomar la llave', at: [LL.at[0], LL.y + .1, LL.at[1]], f: tomaLlave};
      // La reja caída se levanta con fuerza, las veces que haga falta. Nadie se queda encerrado.
      const re = traps.find(t => t.abajo && abs(p[1] - t.y) < .8 && hypot(p[0] - t.reja[0], p[2] - t.reja[1]) < 1.5);
      if (re) { const T = TIPOS.reja, mod = h.fuerza?.() ?? 0, abre = () => { re.abajo = false; quita(re.id + '.reja'); }; return {act: 'Levantar la reja', dc: T.fuerza, mod, at: [re.reja[0], re.y + .4, re.reja[1]], f: () => { if (10 + mod >= T.fuerza) { abre(); return say('Levantas la reja y la trabas arriba.', 'good'); } const n = h.dado(20) + mod, ok = n >= T.fuerza; if (ok) abre(); else h.ruido?.(6); say(`Levantar: ${n} contra CD ${T.fuerza}. ${ok ? 'La reja sube y la trabas.' : 'Pesa demasiado. Inténtalo otra vez.'}`, ok ? 'good' : 'bad', {die: {n, dc: T.fuerza, ok, name: 'Atletismo'}}); }}; }
      const t = traps.filter(t => activa(t) && vistas.has(t.id) && abs(p[1] - t.y) < .6 && max(abs(p[0] - t.x), abs(p[2] - t.z)) < TIPOS[t.kind].r + (t.kind === 'aguja' ? 1.5 : .9)).sort((a, b) => hypot(p[0] - a.x, p[2] - a.z) - hypot(p[0] - b.x, p[2] - b.z))[0]; if (!t) return null;
      const T = TIPOS[t.kind]; if (!T.dc[1]) return {act: T.act, at: [t.x, t.y, t.z], f: () => { fin(t); h.ruido?.(4); say(T.hecho, 'good'); }};
      return {act: T.act, dc: T.dc[1], mod: h.manos(), at: [t.x, t.y, t.z], f: () => { const n = h.dado(20), total = n + h.manos(), ok = total >= T.dc[1]; say(`Desarmar: ${total} contra CD ${T.dc[1]}. ${ok ? T.hecho : total <= T.dc[1] - 5 ? 'La sueltas sin querer.' : 'No cede. Puedes intentarlo otra vez.'}`, ok ? 'good' : 'bad', {die: {n: total, dc: T.dc[1], ok, name: 'Desarmar'}}); if (ok) fin(t); else if (total <= T.dc[1] - 5) t.kind === 'hoja' ? pega(t) : salta(t); }};
    }
    const api = {step, cerca, tomaLlave, cofre, guarda, TIPOS, get ocupada() { return cosas.length; }, suelta_() { for (const k of [...vivos.keys()]) muere(k); }, get cayendo() { return !!caida; }, get tieneLlave() { return tiene; }, get llave() { return LL; }, puerta, traps, vistas, log: () => [...hechas], suelta};
    return api;
  }
  return Object.freeze({create, golpe, giro, HOYOS, TIPOS});
});
