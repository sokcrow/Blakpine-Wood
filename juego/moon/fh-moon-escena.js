/* Moon System sobre el motor 3D de Lumen: mueve a los personajes y la cámara. No decide nada: recibe un turno ya resuelto
 * (fh-moon-batalla.js) y arma de una vez todo su guion, con la hora exacta de cada carrera, choque y golpe.
 *
 * Reglas del ritmo, para que nunca se vea trabado:
 *  · al apretar «Listo» los primeros dos arrancan en ese mismo cuadro; las monedas giran mientras corren;
 *  · la pareja que sigue sale antes de que la anterior acabe de acomodarse;
 *  · el choque se acelera si se alarga.
 * Nadie vuelve a su formación: cada quien se queda donde terminó su choque y de ahí sale el turno que sigue. Los sitios salen de los
 * eventos del turno, nunca del reloj de cada aparato, así que quedan iguales en todas las pantallas. */
(function (root, factory) { 'use strict'; const api = Object.freeze(factory(root)); if (typeof module === 'object' && module.exports) module.exports = api; root.FHMoonEscena = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const {min, max, hypot, atan2, sin, cos, abs, PI, exp, floor} = Math, clamp = (v, a, b) => min(b, max(a, v)), suave = k => k * k * (3 - 2 * k), mezcla = (a, b, k) => a + (b - a) * k;

  // Todos los tiempos del combate, en segundos.
  const RITMO = Object.freeze({carrera: 7.2, minima: .42, maxima: .85, gira: .3, vuelta: .06, choques: [.64, .6, .5, .42, .36], remate: .46, golpe: [.42, .36, .32], fin: .3, relevo: .14, regreso: .55, caida: .6, amague: .27});

  // El camino de la emboscada: un claro entre árboles, con la carreta que venían cuidando.
  const MAPA = {
    id: 'moon-camino', name: 'Emboscada en el camino', spawn: [0, 0], yaw: 0,
    land: {size: 72, seed: 12, wave: .5, marks: [{kind: 'colina', x: -4, z: -25, rx: 26, rz: 9, h: 4.2}, {kind: 'colina', x: 25, z: -10, r: 9, h: 2.6}, {kind: 'colina', x: -25, z: 12, r: 9, h: 2}, {kind: 'llano', x: 0, z: 0, w: 17, d: 11, y: 0}, {kind: 'camino', w: 4.4, points: [[-34, 3], [-14, .6], [0, 0], [14, -.8], [34, -5]]}]},
    things: [
      {kind: 'carreta_abasto', x: -9.6, z: -3.6, yaw: 1.2}, {kind: 'crate', x: -7.2, z: -4.7, s: .8, yaw: .4}, {kind: 'crate', x: -6.3, z: -5.2, s: .7, yaw: 1.1}, {kind: 'barrel', x: -8, z: -5.9}, {kind: 'barril_caido', x: 6.6, z: -5, yaw: .7}, {kind: 'costal', x: -5.6, z: -4.5, yaw: .3},
      {kind: 'farol', x: -3.4, z: -4.4, yaw: 0}, {kind: 'fence', points: [[2.6, -5.6], [6, -6.2], [9.6, -5.8]]}, {kind: 'tocon', x: 4, z: -4.7}, {kind: 'lena', x: 9.2, z: -4.2, yaw: .5},
      ...[[-13, -9], [-7, -11], [-1.5, -9.4], [4, -11.5], [9, -9], [14, -8], [18, -3], [17, 5], [-17, -4], [-16, 7], [-20, 1], [21, 1], [12, -15], [-4, -17], [-12, -17], [3, -18]].map(([x, z], i) => ({kind: 'tree', x, z, h: 6.4 + i * 1.7 % 3, r: .26 + i % 3 * .05, seed: i + 1})),
      {kind: 'rocks', x: 11.5, z: -3, r: 1.8, n: 6, seed: 4, big: .5}, {kind: 'rocks', x: -13, z: 4.6, r: 2, n: 6, seed: 9, big: .6}, ...[[-4.4, -6.6], [1, -6.8], [7.6, -7.4], [-10.5, -7.2]].map(([x, z], i) => ({kind: 'arbusto', x, z, r: .6 + i % 2 * .2, h: .8, flor: i % 2 ? '#e8d7ff' : undefined}))
    ],
    grass: [[-6, -7.4, 3], [3, -8, 3], [9, -6.6, 2.4], [-13, -3, 2.4], [13, 3, 2.4], [-10, 6.4, 2.6], [0, 7.6, 2.8], [8, 6.8, 2.6]].map(([x, z, r]) => ({x, z, r, h: .55, thin: 9}))
  };
  // Hasta dónde se pelea, y cuánto aire se deja con quien no está en ese choque.
  const CAMPO = {x: 5.2, z: 3.3, aire: 1.9};
  // Lo que estorba si queda entre la cámara y mi personaje: [x, z, radio]. El segundo es el caballo de la carreta.
  const BULTOS = [[-9.6, -3.6, 1.9], [-7.2, -2.7, 2.2], ...MAPA.things.flatMap(t => t.points ? t.points.map(p => [...p, .7]) : t.kind === 'carreta_abasto' || t.kind === 'rocks' || t.x === undefined ? [] : [[t.x, t.z, t.kind === 'tree' ? .7 : .55]])];
  const CASA = {heroe: [[-2.7, -.2], [-4.3, -2.4], [-3.7, 2.6]], rival: [[2.7, .1], [4.2, -2.2], [3.9, 2.3]]};
  const CLIPS = ['Reposo', 'En guardia', 'Correr', 'Ataque', 'Ataque especial', 'Combo', 'Victoria', 'Caminar'];

  function create({THREE, canvas, renderer, win = root, doc = root.document, motor, clase = {}, suena = () => {}, quieto = false} = {}) {
    const place = root.FHMundoLugar.place(MAPA), view = root.FHMundoVista.create({THREE, canvas, place, renderer, ...clase}), sky = root.FHMundoCielo.create({saved: {kind: 'auto', clock: {minutes: 17.55 * 60}}, random: () => .4, speed: () => 30});
    const fx = view.effects(root.FHMundoEfectos.create({THREE, scene: view.scene, space: place.space, doc, flat: view.flat, calm: quieto})), actores = new Map(), foco = {pos: [0, 0, 0], lift: 0, crouch: 0, prone: 0, shift: () => [0, 0, 0]};
    // El combate se ve completo: aquí nadie se esconde detrás de una caja, así que la vista no recorta por lo que tape.
    if (view.eyes) { view.eyes.look = () => {}; view.eyes.settle = () => {}; view.eyes.shown?.fill(120); view.eyes.reach?.fill(120); view.eyes.sees = () => true; view.eyes.box = () => true; }
    const suelo = (x, z) => place.land.ground(x, z).y;
    let T = 0, freno = 0, guion = [], alto = 0, fase = 'plan', camara = {x: 0, z: 0, far: 9, yaw: 0, pitch: .3, y: 0}, meta = {...camara}, velocidad = 1, lado = 1, golpeCam = 0;

    async function carga(unidades, avisa = () => {}) {
      const taller = root.FHDndActors.workshop({win}), n = {heroe: 0, rival: 0}; let hechos = 0;
      for (const a of actores.values()) { a.b.dispose(); view.scene.remove(a.sombra); } actores.clear();
      await Promise.all(unidades.map(async u => {
        const casa = CASA[u.lado][n[u.lado]++], data = await taller.ask({act: 'actor', key: 'moon-' + u.id, profile: u.perfil, spec: u.perfil.spec, size: win.innerWidth < 820 ? 512 : 1024, clips: CLIPS, live: true}), b = view.person(root.FHDndActors.body(THREE, data));
        const a = {id: u.id, lado: u.lado, b, casa, inicio: casa, alto: data.height || 1.75, x: casa[0], z: casa[1], yaw: u.lado === 'heroe' ? PI / 2 : -PI / 2, mira: null, paso: null, fondo: 'En guardia', ritmo: 1, inclina: 0, empuje: 0, caida: 0, cae: 0, sombra: view.blob(), brillo: 0, visto: null, giro: 0}; a.ve = a.yaw;
        b.play('En guardia'); b.step(Math.random()); actores.set(u.id, a); avisa(++hechos, unidades.length);
      }));
    }
    function pon(unidades) { for (const u of unidades) { const a = actores.get(u.id); if (!a) continue; a.visto = {hp: u.hp, maxHp: u.maxHp, sp: u.sp, estados: JSON.parse(JSON.stringify(u.estados)), aturde: u.aturde, subido: u.subido, umbrales: u.umbrales, cruzados: u.cruzados, velocidad: u.velocidad, nombre: u.nombre, cae: u.cae}; a.hpAnte ??= u.hp; if (u.cae) { if (!a.cae) { a.cae = 9; a.caida = 1; } } else { a.caida = 0; a.cae = 0; a.b.group.visible = true; a.b.fade?.(1); a.b.closed?.(false); } } }

    // ---- los sitios: dónde está parado cada quien entre turno y turno
    const dentro = p => { p.x = clamp(p.x, -CAMPO.x, CAMPO.x); p.z = clamp(p.z, -CAMPO.z, CAMPO.z); return p; }, fino = v => Math.round(v * 1e4) / 1e4, sitios = () => new Map([...actores].map(([id, a]) => [id, {x: a.casa[0], z: a.casa[1], cae: !!a.visto?.cae}])), formacion = () => new Map([...actores].map(([id, a]) => [id, {x: a.inicio[0], z: a.inicio[1], cae: false}]));
    // Se hace a un lado lo justo para no quedar encima de nadie: solo se mueven los que se le pasan en «quienes».
    function separa(P, quienes, aire = CAMPO.aire) { for (let n = 0; n < 10; n++) { let toca = false; for (const id of quienes) { const p = P.get(id); if (p.cae) continue; for (const [o, q] of P) { if (o === id || q.cae) continue; let dx = p.x - q.x, dz = p.z - q.z, d = hypot(dx, dz); if (d >= aire - .01) continue; toca = true; if (d < .05) { dx = 0; dz = id < o ? 1 : -1; d = 1; } const f = (aire - min(d, aire)) * (quienes.includes(o) ? .5 : 1) || aire * .5; p.x += dx / d * f; p.z += dz / d * f; } dentro(p); } if (!toca) break; } }
    // Sin mover a nadie: dónde quedan todos después de esos turnos. Con esto se pone al día quien entra a media pelea.
    function trasTurnos(turnos) { let P = formacion(); for (const eventos of turnos) P = arma(eventos, P, null).P; return P; }
    function planta(P) { for (const [id, p] of P) { const a = actores.get(id); a.casa = [fino(p.x), fino(p.z)]; } }
    // Entre turnos cada quien mira al rival que tiene más cerca.
    function encara() { for (const a of actores.values()) { let m = null, d = 1e9; for (const o of actores.values()) { if (o.lado === a.lado || o.cae || o.visto?.cae) continue; const q = hypot(o.casa[0] - a.casa[0], o.casa[1] - a.casa[1]); if (q < d) { d = q; m = o.id; } } a.mira = m; } }

    // ---- el guion de un turno
    function arma(eventos, P, hud) {
      const cues = [], en = (t, f) => cues.push({t, f}), libre = {}; let t0 = 0, i = 0, ultimo = 0, vuelta = 0;
      const aplica = (x, t) => en(t, () => { for (const [id, v] of Object.entries(x.u || {})) { const a = actores.get(id); if (a) Object.assign(a.visto, v); } });
      const mueve = (id, t, d, x, z, o = {}) => { const p = P.get(id); p.x = x; p.z = z; en(t, () => { const a = actores.get(id); a.paso = {x0: a.x, z0: a.z, x1: x, z1: z, t0: t, t1: t + max(.001, d), corre: !!o.corre, suelta: o.suelta}; if (o.mira) a.mira = o.mira; a.fondo = o.corre ? 'Correr' : 'En guardia'; a.ritmo = o.corre ? clamp(hypot(x - a.x, z - a.z) / d / 5.2, .9, 1.9) : 1; }); };
      const tira = (id, t, clip, amague = RITMO.amague) => en(t - amague, () => { const a = actores.get(id), c = a.b.has(clip) ? clip : 'Ataque', dur = {Ataque: 1.285, 'Ataque especial': 1.6, Combo: 2.47}[c], toca = {Ataque: .43, 'Ataque especial': .5, Combo: .24}[c]; a.b.strike(c); a.tiro = {t, rapido: toca * dur / 1.12 / amague, corta: t + .2, clip: c}; });
      const usados = {}, clipDe = (id, fuerte) => { const k = usados[id] = (usados[id] || 0) + 1; return fuerte ? 'Ataque especial' : k % 3 === 2 ? 'Combo' : 'Ataque'; };
      const resto = (x, t) => { // lo que le pasa a uno solo: sanidad, estados, aturdido, caída
        aplica(x, t);
        if (x.e === 'sp') en(t, () => hud.sp(x.id, x.d)); else if (x.e === 'estado') en(t, () => { hud.estado(x.id, x.estado, x.p, x.c); suena('estado'); }); else if (x.e === 'tiembla') en(t, () => { hud.letrero(x.id, 'TEMBLOR', '#d8a53c'); fx.burst?.(punto(x.id, .3), 'trueno', 14); suena('tiembla'); });
        else if (x.e === 'aturde') en(t, () => { const a = actores.get(x.id); hud.letrero(x.id, x.nivel > 1 ? 'ATURDIDO +' : 'ATURDIDO', '#ffd36b', 1.3); a.b.feel('dolor', 2); a.brillo = 1; suena('aturde'); golpeCam = max(golpeCam, .5); });
        else if (x.e === 'cae') en(t, () => { const a = actores.get(x.id); a.cae = 1; a.b.closed(true); a.b.calm(); hud.letrero(x.id, 'CAE', '#e06a5f', 1.35, 1700); fx.smoke?.(punto(x.id, .1), 'golpe', 6, {wide: .6, size: .4, alpha: .45}); suena('cae'); });
        else if (x.e === 'desanimo') en(t, () => hud.letrero(x.id, 'BAJA MORAL', '#9db4ff')); else if (x.e === 'panico') en(t, () => { hud.letrero(x.id, 'PÁNICO', '#b58cff', 1.2); actores.get(x.id).b.feel('dolor', 3); suena('panico'); }); else if (x.e === 'arde') en(t, () => { hud.dano(x.id, x.d, {tono: '#ff8a4a'}); fx.splash?.('fuego', punto(x.id, .6), [0, 1, 0], .7); suena('fuego'); }); else if (x.e === 'gana') en(t, () => { hud.gana(x); suena('gana'); }); else if (x.e === 'grieta') en(t, () => { hud.grieta(x); hud.letrero(x.id, 'IRROMPIBLE', '#ff5a4a'); suena('tiembla'); });
      };
      while (i < eventos.length) {
        const g = eventos[i]; if (g.e !== 'accion') { if (g.e === 'finTurno') { aplica(g, max(t0, vuelta)); i++; continue; } resto(g, max(ultimo + .2, t0)); ultimo = max(ultimo + .2, t0); t0 = ultimo; i++; continue; }
        const grupo = []; i++; while (i < eventos.length && eventos[i].e !== 'sigue') grupo.push(eventos[i++]); i++;
        const {a, b} = g, choque = g.tipo === 'choque', pa = {...P.get(a)}, pb = {...P.get(b)}, inicio = max(t0, libre[a] || 0, libre[b] || 0), dx = pb.x - pa.x, dz = pb.z - pa.z, dist = hypot(dx, dz) || 1, A = actores.get(a), B = actores.get(b), brecha = .84 + (A.alto + B.alto) * .2; let ux = dx / dist, uz = dz / dist;
        const corre = clamp((choque ? (dist - brecha) / 2 : dist - brecha) / RITMO.carrera, RITMO.minima, RITMO.maxima), llega = inicio + corre; let tc = inicio; const ajenos = [...P].filter(([id, p]) => id !== a && id !== b && !p.cae).map(([, p]) => p);
        const lanzas = grupo.filter(x => x.e === 'lanza');
        en(inicio, () => { fase = 'accion'; lado = -lado; meta.par = [a, b]; hud.abre(g, izquierda(a, b)); suena('corre'); });
        if (choque) { // se encuentran a la mitad; si ahí hay alguien, un poco a un lado
          let mejor = null; for (const lx of [0, .8, -.8, 1.6, -1.6, 2.4, -2.4]) { const p = dentro({x: (pa.x + pb.x) / 2 * .88 - uz * lx, z: (pa.z + pb.z) / 2 * .88 + ux * lx}), cerca = ajenos.reduce((n, o) => n + max(0, 1.75 - hypot(o.x - p.x, o.z - p.z)) * 3, 0), v = cerca + abs(lx) * .5; if (!mejor || v < mejor.v - 1e-9) mejor = {v, ...p}; }
          mueve(a, inicio, corre, mejor.x - ux * brecha / 2, mejor.z - uz * brecha / 2, {corre: true, mira: b}); mueve(b, inicio, corre, mejor.x + ux * brecha / 2, mejor.z + uz * brecha / 2, {corre: true, mira: a});
        } else { // llega por el lado que esté libre
          let mejor = null; for (const g_ of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3]) { const x = ux * cos(g_) - uz * sin(g_), z = ux * sin(g_) + uz * cos(g_), p = {x: pb.x - x * brecha, z: pb.z - z * brecha}, v = abs(g_) * .5 + ajenos.reduce((n, o) => n + max(0, 1.2 - hypot(o.x - p.x, o.z - p.z)) * 3, 0) + max(0, abs(p.x) - CAMPO.x) + max(0, abs(p.z) - CAMPO.z); if (!mejor || v < mejor.v - 1e-9) mejor = {v, ...p, ux: x, uz: z}; }
          ux = mejor.ux; uz = mejor.uz; mueve(a, inicio, corre, mejor.x, mejor.z, {corre: true, mira: b}); en(inicio, () => { if (!B.cae) B.mira = a; }); }
        // choque, moneda por moneda
        let k = 0; tc = llega;
        for (const x of lanzas) { const t = k ? tc + RITMO.choques[min(k, RITMO.choques.length - 1)] : llega + .08, gira = min(RITMO.gira, k ? (t - tc) * .7 : corre * .8); k++;
          en(max(inicio, t - gira - .04), () => hud.lanza(x, t, gira)); tira(a, t, clipDe(a, false), min(RITMO.amague, k > 1 ? (t - tc) * .6 : .3)); tira(b, t, clipDe(b, false), min(RITMO.amague, k > 1 ? (t - tc) * .6 : .3));
          en(t, () => { const m = medio(a, b, 1.05); fx.strike(m, [0, 1, 0], 'metal', true); fx.chips?.(m, '#ffd98a', 10, {speed: 3.4, size: .07, glow: .6}); suena('choque', k); golpeCam = max(golpeCam, .35 + .08 * k); freno = max(freno, .055); hud.rompe(x); });
          const q = x.pierde === a ? -1 : x.pierde ? 1 : 0, d = q ? .34 : 0; for (const [id, s] of [[a, -1], [b, 1]]) { const p = P.get(id); mueve(id, t + .02, .2, p.x + ux * (d * q) + ux * (q ? 0 : s * .12), p.z + uz * (d * q) + uz * (q ? 0 : s * .12)); } if (x.pierde) en(t, () => { const p = actores.get(x.pierde); p.empuje = max(p.empuje, .5); }); tc = t; }
        // golpes de quien ganó, o ataque sin oposición
        const golpes = grupo.filter(x => x.e === 'golpe' || x.e === 'esquiva'), total = golpes.length; let h = 0, previo = tc, defiende = false;
        for (const x of grupo) {
          if (x.e === 'lanza') continue;
          if (x.e === 'guardia') { const t = max(inicio + .1, previo - .3); aplica(x, t); en(t, () => { hud.guardia(x); suena('guardia'); }); defiende = true; continue; }
          if (x.e !== 'golpe' && x.e !== 'esquiva') { const t = previo + (x.e === 'cae' ? .02 : x.e === 'aturde' ? .1 : .06); resto(x, t); if (x.e === 'grieta') previo = t + .2; continue; }
          const t = h ? previo + RITMO.golpe[min(h, RITMO.golpe.length - 1)] : choque ? tc + RITMO.remate : llega + .1, de = x.de, a_ = x.a, fuerte = ++h === total && total > 1 || total === 1, p = P.get(a_), q = P.get(de), L = hypot(p.x - q.x, p.z - q.z) || 1, vx = (p.x - q.x) / L, vz = (p.z - q.z) / L, saca = x.e === 'esquiva' && x.ok ? 0 : fuerte ? 1.5 : .3;
          tira(de, t, clipDe(de, fuerte), min(.3, h > 1 ? (t - previo) * .75 : .3)); en(t - .2, () => hud.moneda(x, t)); if (L > brecha + .15) mueve(de, t - .22, .2, p.x - vx * brecha, p.z - vz * brecha, {mira: a_});
          aplica(x, t);
          if (x.e === 'esquiva') { const s = h % 2 ? 1 : -1; if (x.ok) { mueve(a_, t - .16, .2, p.x - vz * .8 * s, p.z + vx * .8 * s, {mira: de}); en(t, () => { hud.letrero(a_, 'ESQUIVA', '#9fe3d8'); suena('aire'); }); } }
          else { en(t, () => { const m = punto(a_, .62), v = [vx, .25, vz], T_ = actores.get(a_); fx.strike(m, [-vx, .3, -vz], 'cuerpo', fuerte || x.critico); fx.burst?.(m, 'golpe', fuerte ? 16 : 8, {dir: v}); if (fuerte) fx.smoke?.(punto(a_, .05), 'golpe', 4, {wide: .5, size: .35, alpha: .4}); T_.empuje = fuerte ? 1 : .6; T_.b.feel('dolor', .9); T_.brillo = .8; actores.get(de).b.feel('enojo', .8); hud.dano(a_, x.dano, x); if (x.sangra) hud.dano(de, x.sangra, {tono: '#d2453f'}); suena(x.tapa && !x.dano ? 'guardia' : 'golpe', fuerte ? 2 : 1); golpeCam = max(golpeCam, fuerte ? .9 : .35); freno = max(freno, fuerte ? .1 : .045); }); mueve(a_, t + .02, fuerte ? .34 : .2, p.x + vx * saca, p.z + vz * saca); }
          previo = t;
        }
        const remate = grupo.some(x => x.e === 'cae') ? RITMO.caida : 0, fin = previo + RITMO.fin + remate; ultimo = previo + remate; for (const x of grupo) if (x.e === 'cae') P.get(x.id).cae = true;
        // Se quedan donde terminaron. Solo dan un paso si quedaron encimados con alguien o fuera del claro.
        const era = [a, b].map(id => ({...P.get(id)})); for (const id of [a, b]) dentro(P.get(id)); separa(P, [a, b]); [a, b].forEach((id, n) => { const p = P.get(id), d = hypot(p.x - era[n].x, p.z - era[n].z); if (!p.cae && d > .04) mueve(id, previo + .36, .3, p.x, p.z, {mira: n ? a : b}); libre[id] = previo + .36 + (d > .04 ? .3 : 0); }); vuelta = max(vuelta, fin);
        en(fin, () => hud.cierra(g)); t0 = previo + RITMO.relevo + remate;
      }
      for (const p of P.values()) { p.x = fino(p.x); p.z = fino(p.z); } cues.forEach((c, n) => c.n = n); cues.sort((x, y) => x.t - y.t || x.n - y.n); return {cues, P, alto: max(ultimo + .45, vuelta)};
    }
    function juega(eventos, {hud, alFin}) {
      const g = arma(eventos, sitios(), hud); guion = g.cues; T = 0; alto = g.alto; planta(g.P); const primero = guion.find(c => c.t > 0)?.t ?? 0; guion.push({t: alto, f: () => { fase = 'plan'; meta.par = null; encara(); alFin?.(); }}); guion.sort((x, y) => x.t - y.t); corre(0); return {dura: alto, primero};
    }
    const punto = (id, k = .6) => { const a = actores.get(id); return [a.x, suelo(a.x, a.z) + a.alto * k, a.z]; }, medio = (a, b, h) => { const p = actores.get(a), q = actores.get(b); return [(p.x + q.x) / 2, suelo(p.x, p.z) + h * (p.alto + q.alto) / 3.5, (p.z + q.z) / 2]; };
    function corre(dt) { T += dt; while (guion.length && guion[0].t <= T + 1e-6) guion.shift().f(); }

    // ---- cada cuadro
    function frame(now, real) {
      let dt = min(.05, real); const d0 = dt; dt *= velocidad; if (freno > 0) { freno -= d0; dt *= .08; } if (guion.length) corre(dt); else T += dt;
      for (const a of actores.values()) {
        const p = a.paso; if (p) { const k = clamp((T - p.t0) / (p.t1 - p.t0), 0, 1), s = p.corre ? k : 1 - (1 - k) ** 3; if (!a.cae || !p.corre) { a.x = mezcla(p.x0, p.x1, s); a.z = mezcla(p.z0, p.z1, s); } if (k >= 1) { a.paso = null; a.fondo = 'En guardia'; a.ritmo = 1; if (p.suelta) a.mira = null; } }
        const m = a.mira && actores.get(a.mira); let quiere = p?.corre && p.suelta && hypot(p.x1 - p.x0, p.z1 - p.z0) > 2.4 && T < p.t1 - .16 ? atan2(p.x1 - p.x0, p.z1 - p.z0) : m && !(p?.corre && p.suelta) ? atan2(m.x - a.x, m.z - a.z) : a.lado === 'heroe' ? PI / 2 : -PI / 2, dif = ((quiere - a.ve + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; a.ve += dif * (1 - exp(-dt * 16));
        if (a.b.once && a.tiro) { const r = T < a.tiro.t ? a.tiro.rapido : 1.25; a.b.step(dt * r); if (T > a.tiro.corta && a.tiro.t < T) { a.b.calm(); a.tiro = null; a.b.play(a.fondo); } } else { a.b.play(a.cae ? 'Reposo' : a.fondo); a.b.step(a.cae ? 0 : dt, a.ritmo); }
        a.empuje *= exp(-dt * 7); a.brillo *= exp(-dt * 6); a.caida += ((a.cae ? 1 : 0) - a.caida) * (1 - exp(-dt * 6)); const y = suelo(a.x, a.z), q = a.b.pivot; a.b.group.position.set(a.x, y + a.caida * .12, a.z); a.b.group.rotation.y = a.ve; q.rotation.x = -a.empuje * .42 - a.caida * PI / 2 * .97 + (a.visto?.aturde && !a.cae ? .16 + sin(now * .004) * .05 : 0); q.position.z = -a.empuje * .06; q.position.y = 0;
        const L = sky.view.tint || [1, 1, 1], w = 1 + a.brillo * .9; a.b.tint(min(2, (L[0] ?? 1) * w), min(2, (L[1] ?? 1) * w * (1 - a.brillo * .2)), min(2, (L[2] ?? 1) * w * (1 - a.brillo * .25))); if (a.cae) { a.cae += dt; const v = clamp(2.4 - a.cae, 0, 1); a.b.fade(v); a.vela = 1; if (v <= 0) a.b.group.visible = false; a.sombra.material.opacity = v; } 
        a.sombra.visible = a.b.group.visible; a.sombra.position.set(a.x, y + .02, a.z); a.sombra.rotation.set(-PI / 2, 0, 0); if (a.visto) { a.hpAnte = a.hpAnte > a.visto.hp ? max(a.visto.hp, a.hpAnte - dt * a.visto.maxHp * .55) : a.visto.hp; }
      }
      encuadra(d0); const mio = fase !== 'accion' && !ojo.todos && ojo.yo && actores.get(ojo.yo); despeja(fase === 'accion' ? meta.par?.map(id => actores.get(id)) : mio ? [mio, mio] : null, d0); sky.step?.(0); view.frame({now, dt: d0, me: foco, height: 1.75, air: sky.view, lamps: place.lamps, dark: 60, passive: 14, int: 12});
      const s = golpeCam; golpeCam *= exp(-d0 * 9); if (s > .02 && !quieto) { const c = view.camera; c.position.x += sin(now * .09) * s * .07; c.position.y += cos(now * .11) * s * .06; c.updateMatrixWorld(); }
    }
    /* Encuadre: la cámara se acerca todo lo que se pueda sin sacar a nadie de cuadro. Mientras se elige caben todos;
     * en el choque, los dos completos con su barra. libre: la parte de la pantalla que no tapan el tablero ni las cartas. */
    let caja = {w: 16, h: 9, abajo: .3};
    const base = (yaw, pitch) => { const c = cos(pitch), s = sin(pitch), a = sin(yaw), b = cos(yaw); return {r: [b, 0, -a], u: [-a * s, c, -b * s], f: [-a * c, -s, -b * c]}; }, escalar = (v, q) => v[0] * q[0] + v[1] * q[1] + v[2] * q[2];
    function cuerpos(lista, B) { const o = []; for (const a of lista) { const y = suelo(a.x, a.z), ancho = .32; for (const [h, k] of [[0, 0], [1.04, 0], [.6, 1], [.6, -1]]) o.push([a.x + B.r[0] * ancho * k, y + a.alto * h, a.z + B.r[2] * ancho * k]); } return o; }
    function libre(accion, parado) { const {w, h} = caja, px = v => 2 * v / w, py = v => 2 * v / h, lado_ = accion ? parado ? 40 : 90 : parado ? 34 : 56; return accion ? {x0: -1 + px(lado_), x1: 1 - px(lado_), y0: -1 + py(parado ? h * caja.choque + 50 : 62), y1: 1 - py(parado ? 150 : 116)} : {x0: -1 + px(lado_), x1: 1 - px(lado_), y0: -1 + py(h * caja.abajo + 34), y1: 1 - py(parado ? 112 : 56)}; }
    function ajusta(P, yaw, pitch, q, cerca) {
      const B = base(yaw, pitch), ty = Math.tan(view.camera.fov * PI / 360), tx = ty * caja.w / caja.h, c = [0, 1, 2].map(k => P.reduce((s, p) => s + p[k], 0) / P.length); let far = 8;
      for (let n = 0; n < 14; n++) { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of P) { const v = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], z = max(.4, far + escalar(v, B.f)), x = escalar(v, B.r) / z / tx, y = escalar(v, B.u) / z / ty; x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); } const k = max((x1 - x0) / (q.x1 - q.x0), (y1 - y0) / (q.y1 - q.y0)), dx = ((x0 + x1) - (q.x0 + q.x1)) / 2 * far * tx, dy = ((y0 + y1) - (q.y0 + q.y1)) / 2 * far * ty; for (let m = 0; m < 3; m++) c[m] += B.r[m] * dx + B.u[m] * dy; far = clamp(far * (1 + (k - 1) * .8), cerca, 17); }
      return {x: c[0], y: c[1], z: c[2], far, yaw, pitch};
    }
    // Quien no pelea y queda entre la cámara y el choque se vuelve casi transparente, para no taparlo.
    function despeja(par, dt) {
      const c = view.camera.position, m = par && {x: (par[0].x + par[1].x) / 2, z: (par[0].z + par[1].z) / 2}, dx = m ? m.x - c.x : 0, dz = m ? m.z - c.z : 0, L = hypot(dx, dz) || 1;
      for (const a of actores.values()) { if (a.cae) continue; let t = 1; if (m && !par.includes(a)) { const px = a.x - c.x, pz = a.z - c.z, d = (px * dx + pz * dz) / L, s = abs(px * dz - pz * dx) / L; if (d < L - .55 && (d < 1.9 || s < .55 + .28 * d)) t = .12; } a.vela = (a.vela ?? 1) + (t - (a.vela ?? 1)) * (1 - exp(-dt * 14)); const q = a.vela > .97 ? 1 : floor(a.vela * 12) / 12 || .08; if (q !== a.velo) { a.velo = q; a.b.fade(q); } a.sombra.material.opacity = q; }
    }
    // Lo menos lejos que puede estar la cámara, desde donde apunta ahora, para que esos puntos no se salgan.
    function minimo(P, c) { const B = base(c.yaw, c.pitch), ty = Math.tan(view.camera.fov * PI / 360), tx = ty * caja.w / caja.h, mx = 1 - 2 * 30 / caja.w; let d = 0; for (const p of P) { const v = [p[0] - c.x, p[1] - c.y, p[2] - c.z], z = escalar(v, B.f); d = max(d, abs(escalar(v, B.r)) / tx / mx - z, abs(escalar(v, B.u)) / ty / .94 - z); } return min(17, d); }
    /* Desde mi personaje: la cámara va pegada a su espalda, él queda a la izquierda y los rivales al fondo.
     * Su menú va a la derecha de sus piernas; con el celular acostado, a su izquierda, como en Luminos.
     * Se busca el giro que deja a los rivales donde no los tapan ni él ni el menú. */
    let ojo = {yo: null, lista: null, todos: false};
    let visto_ = {clave: '', q: null};
    function detras(A, otros, parado) {
      const todos = [...actores.values()].filter(a => a !== A && a.cae < .6), clave = [A.id, caja.w, caja.h, ...[A, ...todos].flatMap(a => [a.id, ...a.casa])].join(); if (visto_.clave === clave) return visto_.q;
      const ty = Math.tan(view.camera.fov * PI / 360), tx = ty * caja.w / caja.h, k = parado ? {alto: .35, x: -.5, y: caja.h < 800 ? .18 : .12, pitch: [.3, .4, .5, .6], menu: [-.1, .95, -.6, -.06]} : {alto: .6, x: -.4, y: -.2, pitch: [.2, .28, .36], menu: [-1.2, -.42, -1, .9]}, far = A.alto / (k.alto * 2 * ty), pies = suelo(A.casa[0], A.casa[1]), C = [A.casa[0], pies + A.alto / 2, A.casa[1]];
      const m = otros.length ? otros.reduce((o, b) => [o[0] + b.casa[0] / otros.length, o[1] + b.casa[1] / otros.length], [0, 0]) : [C[0] + (A.lado === 'heroe' ? 6 : -6), C[2]], base0 = atan2(-(m[0] - C[0]), -(m[1] - C[2]));
      const pon_ = (yaw, pitch) => { const B = base(yaw, pitch); return {x: C[0] - (B.r[0] * k.x * tx + B.u[0] * k.y * ty) * far, y: C[1] - (B.u[1] * k.y * ty) * far, z: C[2] - (B.r[2] * k.x * tx + B.u[2] * k.y * ty) * far, far, yaw, pitch}; }, ve = (q, B, p, h) => { const v = [p[0] - q.x, suelo(p[0], p[1]) + h - q.y, p[1] - q.z], z = far + escalar(v, B.f); return {x: escalar(v, B.r) / max(.3, z) / tx, y: escalar(v, B.u) / max(.3, z) / ty, z}; };
      // Se prueban varios giros y alturas; gana el que deja ver a todos los rivales sin taparlos con mi cuerpo ni entre ellos.
      const ancho = .36 / far / tx; let mejor = null; for (const pitch of k.pitch) for (let g = -1.5; g <= 1.5; g += .1) { const yaw = base0 + g, q = pon_(yaw, pitch), B = base(yaw, pitch), cam = [q.x - B.f[0] * far, q.z - B.f[2] * far], puestos = []; let v = abs(g) * .12 + (pitch - k.pitch[0]) * 1.6; for (const [x, z, r] of BULTOS) { const dx = C[0] - cam[0], dz = C[2] - cam[1], t = clamp(((x - cam[0]) * dx + (z - cam[1]) * dz) / (dx * dx + dz * dz), 0, .92), d = hypot(cam[0] + dx * t - x, cam[1] + dz * t - z); if (d < r + .35) v += 9; }
        for (const o of todos) { const r = o.lado !== A.lado, w = r ? 1 : .3, f = ve(q, B, o.casa, 0), c = ve(q, B, o.casa, o.alto * .8), an = .34 / max(.3, f.z) / tx; if (f.z < .6) { v += r ? 8 : 0; continue; } if (!r && f.z < far && abs(f.x) < 1.2) v += f.x > -.2 ? 3 : .6; const borde = max(0, abs(f.x) + an * 1.25 - .97); v += w * borde * 7 + (r && borde > .3 ? 4 : 0); const tapa = max(0, ancho + an - abs(c.x - k.x)) / (ancho + an); if (f.z > far) v += w * tapa * 4; if (r) { const en_ = q => q.x > k.menu[0] - an * .5 && q.x < k.menu[1] + an * .5 && q.y > k.menu[2] && q.y < k.menu[3]; v += (en_(f) ? 1.6 : 0) + (en_(c) ? 1.6 : 0) + max(0, c.y - (parado ? .72 : .66)) * 5; } for (const p of puestos) v += w * p.w * max(0, 1 - abs(p.x - f.x) / (an + p.an)) * max(0, 1 - abs(p.y - f.y) / .2) * 2.4; puestos.push({x: f.x, y: f.y, an, w}); }
        if (!mejor || v < mejor.v) mejor = {v, q}; }
      visto_ = {clave, q: mejor.q}; return mejor.q;
    }
    /* La cámara del choque se pone de lado a la pareja, siempre del mismo lado del camino, para que no dé vueltas de un choque a otro.
     * Devuelve quién queda a la izquierda en pantalla: el tablero acomoda a los dos igual. */
    function izquierda(a, b) { const A = actores.get(a), B = actores.get(b); let dx = B.x - A.x, dz = B.z - A.z, izq = a; if (dx < 0) { dx = -dx; dz = -dz; izq = b; } meta.eje = atan2(-dz, dx); return izq; }
    function encuadra(dt) {
      const yo = fase !== 'accion' && !ojo.todos && ojo.yo && actores.get(ojo.yo); if (yo && !yo.cae) {
        const q = detras(yo, [...actores.values()].filter(a => a.lado !== yo.lado && a.cae < .6), caja.w / caja.h < .8); if (!camara.lista) Object.assign(camara, q, {lista: true}); const v = 1 - exp(-dt * 5); for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'far']) camara[k] += (k === 'yaw' ? ((q.yaw - camara.yaw + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI : q[k] - camara[k]) * v; pone(); return;
      }
      const parado = caja.w / caja.h < .8, par = fase === 'accion' && meta.par?.map(id => actores.get(id)), mia = par && par.some(a => ojo.lista?.includes(a.id)), mano = ojo.yo && actores.get(ojo.yo)?.lado === 'rival' ? -1 : 1, yaw = par ? meta.eje + (parado ? (meta.eje > .35 || meta.eje >= -.35 && mano < 0 ? -1 : 1) * (lado > 0 ? .8 : .56) * (abs(meta.eje) > .35 ? 1 : -1) : .3 * lado) : parado ? mano * (-PI / 2 + .1) : 0, pitch = par ? parado ? .24 : .13 : parado ? .46 : .27, vivos = par || [...actores.values()].filter(a => a.cae < .6);
      const P = cuerpos(vivos.length ? vivos : [...actores.values()], base(yaw, pitch)), q = ajusta(P, yaw, pitch, libre(!!par, parado), par ? 3.1 : 5); if (!camara.lista) Object.assign(camara, q, {lista: true});
      const v = 1 - exp(-dt * (par ? 7.5 : 4)); camara.yaw = ((camara.yaw + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; for (const k of ['x', 'y', 'z', 'yaw', 'pitch']) camara[k] += (k === 'yaw' ? ((q.yaw - camara.yaw + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI : q[k] - camara[k]) * v; const lejos = max(q.far * (par && ojo.lista && !mia ? 1.14 : 1), par ? minimo(P, camara) : 0); camara.far += (lejos - camara.far) * (1 - exp(-dt * (lejos > camara.far ? 15 : par ? 5 : 4)));
      pone();
    }
    function pone() { foco.pos = [camara.x, camara.y - 1.75 * .82, camara.z]; view.cam.yaw = camara.yaw; view.cam.pitch = camara.pitch; view.cam.far = camara.far; if (view.cam.aim && view.cam.ready) { view.cam.aim.set(camara.x, camara.y, camara.z); view.cam.now = camara.far; }
    }
    const V = new THREE.Vector3(), S = new THREE.Vector3(); function pantalla(id, k, W, H) { const a = actores.get(id); if (!a) return null; V.set(a.x, suelo(a.x, a.z) + a.alto * k, a.z).project(view.camera); return {x: (V.x + 1) / 2 * W, y: (1 - V.y) / 2 * H, z: V.z, m: H / 2 / Math.tan(view.camera.fov * PI / 360) / max(.3, view.camera.position.distanceTo(S.set(a.x, suelo(a.x, a.z), a.z)))}; }
    return {carga, pon, juega, frame, pantalla, view, actores, place, tam(w, h, abajo, choque = .1) { caja = {w, h, abajo, choque}; view.size(w, h); }, get fase() { return fase; }, get reloj() { return T; }, get ocupado() { return guion.length > 0; }, set velocidad(v) { velocidad = v; }, get velocidad() { return velocidad; }, mira(o) { ojo = {...ojo, ...o}; }, celebra(l) { for (const a of actores.values()) if (a.lado === l && !a.cae) { a.fondo = 'Victoria'; a.mira = null; } }, corta() { guion = []; fase = 'plan'; meta.par = null; }, lugar(turnos = []) { planta(trasTurnos(turnos)); for (const a of actores.values()) { a.x = a.casa[0]; a.z = a.casa[1]; a.paso = a.mira = a.tiro = null; a.fondo = 'En guardia'; a.ritmo = 1; a.cae = a.caida = a.empuje = 0; a.hpAnte = undefined; a.velo = 1; a.vela = 1; a.b.calm(); a.b.closed(false); a.b.fade(1); a.b.group.visible = true; } encara(); }, sitios: () => [...actores].map(([id, a]) => id + ':' + a.casa.join()).join(' '), dispose() { view.dispose?.(); }};
  }
  return {create, MAPA, RITMO, CLIPS};
});
