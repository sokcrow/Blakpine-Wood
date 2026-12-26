/* Moon System sobre el motor 3D de Lumen: mueve a los personajes y la cámara. No decide nada: recibe un turno ya resuelto
 * (fh-moon-batalla.js) y arma de una vez todo su guion, con la hora exacta de cada carrera, choque y golpe.
 *
 * Reglas del ritmo, para que nunca se vea trabado:
 *  · al apretar «Listo» los primeros dos arrancan en ese mismo cuadro; las monedas giran mientras corren;
 *  · la pareja que sigue sale antes de que la anterior acabe de regresar;
 *  · el choque se acelera si se alarga. */
(function (root, factory) { 'use strict'; const api = Object.freeze(factory(root)); if (typeof module === 'object' && module.exports) module.exports = api; root.FHMoonEscena = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const {min, max, hypot, atan2, sin, cos, abs, PI, exp, floor} = Math, clamp = (v, a, b) => min(b, max(a, v)), suave = k => k * k * (3 - 2 * k), mezcla = (a, b, k) => a + (b - a) * k;

  // Todos los tiempos del combate, en segundos.
  const RITMO = Object.freeze({carrera: 7.2, minima: .42, maxima: .85, gira: .3, vuelta: .06, choques: [.64, .6, .5, .42, .36], remate: .46, golpe: [.42, .36, .32], fin: .3, relevo: .14, regreso: .55, amague: .27});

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
  const CASA = {heroe: [[-2.5, .3], [-3.9, -2], [-5, 1.8]], rival: [[2.5, .3], [4, -2.2], [5.1, 1.9]]};
  const CLIPS = ['Reposo', 'En guardia', 'Correr', 'Ataque', 'Ataque especial', 'Combo', 'Victoria', 'Caminar'];

  function create({THREE, canvas, renderer, win = root, doc = root.document, motor, clase = {}, suena = () => {}, quieto = false} = {}) {
    const place = root.FHMundoLugar.place(MAPA), view = root.FHMundoVista.create({THREE, canvas, place, renderer, ...clase}), sky = root.FHMundoCielo.create({saved: {kind: 'auto', clock: {minutes: 17.55 * 60}}, random: () => .4, speed: () => 30});
    const fx = view.effects(root.FHMundoEfectos.create({THREE, scene: view.scene, space: place.space, doc, flat: view.flat, calm: quieto})), actores = new Map(), foco = {pos: [0, 0, 0], lift: 0, crouch: 0, prone: 0, shift: () => [0, 0, 0]};
    // El combate se ve completo: aquí nadie se esconde detrás de una caja, así que la vista no recorta por lo que tape.
    if (view.eyes) { view.eyes.look = () => {}; view.eyes.settle = () => {}; view.eyes.shown?.fill(120); view.eyes.reach?.fill(120); view.eyes.sees = () => true; view.eyes.box = () => true; }
    const suelo = (x, z) => place.land.ground(x, z).y;
    let T = 0, freno = 0, guion = [], alto = 0, fase = 'plan', camara = {x: 0, z: 0, far: 9, yaw: 0, pitch: .3, y: 0}, meta = {...camara}, velocidad = 1, lado = 1, alzada = null, golpeCam = 0;

    async function carga(unidades, avisa = () => {}) {
      const taller = root.FHDndActors.workshop({win}), n = {heroe: 0, rival: 0}; let hechos = 0;
      for (const a of actores.values()) { a.b.dispose(); view.scene.remove(a.sombra); } actores.clear();
      await Promise.all(unidades.map(async u => {
        const casa = CASA[u.lado][n[u.lado]++], data = await taller.ask({act: 'actor', key: 'moon-' + u.id, profile: u.perfil, spec: u.perfil.spec, size: win.innerWidth < 820 ? 512 : 1024, clips: CLIPS, live: true}), b = view.person(root.FHDndActors.body(THREE, data));
        const a = {id: u.id, lado: u.lado, b, casa, alto: data.height || 1.75, x: casa[0], z: casa[1], yaw: u.lado === 'heroe' ? PI / 2 : -PI / 2, mira: null, paso: null, fondo: 'En guardia', ritmo: 1, inclina: 0, empuje: 0, caida: 0, cae: 0, sombra: view.blob(), brillo: 0, visto: null, giro: 0}; a.ve = a.yaw;
        b.play('En guardia'); b.step(Math.random()); actores.set(u.id, a); avisa(++hechos, unidades.length);
      }));
    }
    function pon(unidades) { for (const u of unidades) { const a = actores.get(u.id); if (!a) continue; a.visto = {hp: u.hp, maxHp: u.maxHp, sp: u.sp, estados: JSON.parse(JSON.stringify(u.estados)), aturde: u.aturde, subido: u.subido, umbrales: u.umbrales, cruzados: u.cruzados, velocidad: u.velocidad, nombre: u.nombre, cae: u.cae}; a.hpAnte ??= u.hp; if (!u.cae) { a.caida = 0; a.cae = 0; a.b.group.visible = true; a.b.fade?.(1); a.b.closed?.(false); } } }

    // ---- el guion de un turno
    function juega(eventos, {hud, alFin}) {
      const P = new Map([...actores].map(([id, a]) => [id, {x: a.x, z: a.z}])), cues = [], caidos = new Set(), en = (t, f) => cues.push({t, f}), libre = {}; let t0 = 0, i = 0, ultimo = 0, vuelta = 0;
      const aplica = (x, t) => en(t, () => { for (const [id, v] of Object.entries(x.u || {})) { const a = actores.get(id); if (a) Object.assign(a.visto, v); } });
      const mueve = (id, t, d, x, z, o = {}) => { const p = P.get(id); p.x = x; p.z = z; en(t, () => { const a = actores.get(id); a.paso = {x0: a.x, z0: a.z, x1: x, z1: z, t0: t, t1: t + max(.001, d), corre: !!o.corre, suelta: o.suelta}; if (o.mira) a.mira = o.mira; a.fondo = o.corre ? 'Correr' : 'En guardia'; a.ritmo = o.corre ? clamp(hypot(x - a.x, z - a.z) / d / 5.2, .9, 1.9) : 1; }); };
      const tira = (id, t, clip, amague = RITMO.amague) => en(t - amague, () => { const a = actores.get(id), c = a.b.has(clip) ? clip : 'Ataque', dur = {Ataque: 1.285, 'Ataque especial': 1.6, Combo: 2.47}[c], toca = {Ataque: .43, 'Ataque especial': .5, Combo: .24}[c]; a.b.strike(c); a.tiro = {t, rapido: toca * dur / 1.12 / amague, corta: t + .2, clip: c}; });
      const usados = {}, clipDe = (id, fuerte) => { const k = usados[id] = (usados[id] || 0) + 1; return fuerte ? 'Ataque especial' : k % 3 === 2 ? 'Combo' : 'Ataque'; };
      const resto = (x, t) => { // lo que le pasa a uno solo: sanidad, estados, aturdido, caída
        aplica(x, t);
        if (x.e === 'sp') en(t, () => hud.sp(x.id, x.d)); else if (x.e === 'estado') en(t, () => { hud.estado(x.id, x.estado, x.p, x.c); suena('estado'); }); else if (x.e === 'tiembla') en(t, () => { hud.letrero(x.id, 'TEMBLOR', '#d8a53c'); fx.burst?.(punto(x.id, .3), 'trueno', 14); suena('tiembla'); });
        else if (x.e === 'aturde') en(t, () => { const a = actores.get(x.id); hud.letrero(x.id, x.nivel > 1 ? 'ATURDIDO +' : 'ATURDIDO', '#ffd36b', 1.3); a.b.feel('dolor', 2); a.brillo = 1; suena('aturde'); golpeCam = max(golpeCam, .5); });
        else if (x.e === 'cae') en(t, () => { const a = actores.get(x.id); a.cae = 1; a.b.closed(true); a.b.calm(); hud.letrero(x.id, 'CAE', '#e06a5f', 1.2); fx.smoke?.(punto(x.id, .1), 'golpe', 6, {wide: .6, size: .4, alpha: .45}); suena('cae'); });
        else if (x.e === 'panico') en(t, () => { hud.letrero(x.id, 'PÁNICO', '#b58cff', 1.2); actores.get(x.id).b.feel('dolor', 3); suena('panico'); }); else if (x.e === 'arde') en(t, () => { hud.dano(x.id, x.d, {tono: '#ff8a4a'}); fx.splash?.('fuego', punto(x.id, .6), [0, 1, 0], .7); suena('fuego'); }); else if (x.e === 'gana') en(t, () => { hud.gana(x); suena('gana'); });
      };
      while (i < eventos.length) {
        const g = eventos[i]; if (g.e !== 'accion') { if (g.e === 'finTurno') { aplica(g, max(t0, vuelta)); i++; continue; } resto(g, max(ultimo + .2, t0)); ultimo = max(ultimo + .2, t0); t0 = ultimo; i++; continue; }
        const grupo = []; i++; while (i < eventos.length && eventos[i].e !== 'sigue') grupo.push(eventos[i++]); i++;
        const {a, b} = g, choque = g.tipo === 'choque', pa = {...P.get(a)}, pb = {...P.get(b)}, inicio = max(t0, libre[a] || 0, libre[b] || 0), dx = pb.x - pa.x, dz = pb.z - pa.z, dist = hypot(dx, dz) || 1, ux = dx / dist, uz = dz / dist, A = actores.get(a), B = actores.get(b), brecha = .62 + (A.alto + B.alto) * .2;
        const corre = clamp((choque ? (dist - brecha) / 2 : dist - brecha) / RITMO.carrera, RITMO.minima, RITMO.maxima), llega = inicio + corre; let cx, cz, tc = inicio, eje = {x: ux, z: uz};
        const lanzas = grupo.filter(x => x.e === 'lanza');
        en(inicio, () => { fase = 'accion'; lado = -lado; meta.par = [a, b]; hud.abre(g, {t: inicio, llega, n: lanzas.length}); suena('corre'); });
        if (choque) { cx = (pa.x + pb.x) / 2 * .72; cz = (pa.z + pb.z) / 2 * .8; mueve(a, inicio, corre, cx - ux * brecha / 2, cz - uz * brecha / 2, {corre: true, mira: b}); mueve(b, inicio, corre, cx + ux * brecha / 2, cz + uz * brecha / 2, {corre: true, mira: a}); }
        else { mueve(a, inicio, corre, pb.x - ux * brecha, pb.z - uz * brecha, {corre: true, mira: b}); en(inicio, () => { if (!B.cae) B.mira = a; }); }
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
          if (x.e !== 'golpe' && x.e !== 'esquiva') { const t = previo + (x.e === 'cae' ? .02 : x.e === 'aturde' ? .1 : .06); resto(x, t); continue; }
          const t = h ? previo + RITMO.golpe[min(h, RITMO.golpe.length - 1)] : choque ? tc + RITMO.remate : llega + .1, de = x.de, a_ = x.a, fuerte = ++h === total && total > 1 || total === 1, p = P.get(a_), q = P.get(de), L = hypot(p.x - q.x, p.z - q.z) || 1, vx = (p.x - q.x) / L, vz = (p.z - q.z) / L, saca = x.e === 'esquiva' && x.ok ? 0 : fuerte ? .95 : .3;
          tira(de, t, clipDe(de, fuerte), min(.3, h > 1 ? (t - previo) * .75 : .3)); en(t - .2, () => hud.moneda(x, t)); if (L > brecha + .15) mueve(de, t - .22, .2, p.x - vx * brecha, p.z - vz * brecha, {mira: a_});
          aplica(x, t);
          if (x.e === 'esquiva') { const s = h % 2 ? 1 : -1; if (x.ok) { mueve(a_, t - .16, .2, p.x - vz * .8 * s, p.z + vx * .8 * s, {mira: de}); en(t, () => { hud.letrero(a_, 'ESQUIVA', '#9fe3d8'); suena('aire'); }); } }
          else { en(t, () => { const m = punto(a_, .62), v = [vx, .25, vz], T_ = actores.get(a_); fx.strike(m, [-vx, .3, -vz], 'cuerpo', fuerte || x.critico); fx.burst?.(m, 'golpe', fuerte ? 16 : 8, {dir: v}); if (fuerte) fx.smoke?.(punto(a_, .05), 'golpe', 4, {wide: .5, size: .35, alpha: .4}); T_.empuje = fuerte ? 1 : .6; T_.b.feel('dolor', .9); T_.brillo = .8; actores.get(de).b.feel('enojo', .8); hud.dano(a_, x.dano, x); if (x.sangra) hud.dano(de, x.sangra, {tono: '#d2453f'}); suena(x.tapa && !x.dano ? 'guardia' : 'golpe', fuerte ? 2 : 1); golpeCam = max(golpeCam, fuerte ? .9 : .35); freno = max(freno, fuerte ? .1 : .045); }); mueve(a_, t + .02, fuerte ? .34 : .2, p.x + vx * saca, p.z + vz * saca); }
          previo = t;
        }
        const fin = previo + RITMO.fin; ultimo = previo; for (const x of grupo) if (x.e === 'cae') caidos.add(x.id); for (const id of [a, b]) { if (caidos.has(id)) continue; const c = actores.get(id).casa, p = P.get(id), d = hypot(c[0] - p.x, c[1] - p.z), sale = fin; if (d > .2) { mueve(id, sale, max(RITMO.regreso, d / 6.5), c[0], c[1], {corre: d > 1.4, suelta: true}); } libre[id] = sale + .02; vuelta = max(vuelta, sale + max(RITMO.regreso, d / 6.5)); }
        en(fin, () => hud.cierra(g)); t0 = previo + RITMO.relevo;
      }
      // las caídas y quien ya no está: no vuelve a su sitio
      cues.forEach((c, n) => c.n = n); cues.sort((x, y) => x.t - y.t || x.n - y.n); guion = cues; T = 0; alto = max(ultimo + .45, vuelta - .35); guion.push({t: alto, f: () => { fase = 'plan'; meta.par = null; alFin?.(); }}); guion.sort((x, y) => x.t - y.t); corre(0); return {dura: alto, primero: cues.find(c => c.t > 0)?.t ?? 0};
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
        const L = sky.view.tint || [1, 1, 1], w = 1 + a.brillo * .9; a.b.tint(min(2, (L[0] ?? 1) * w), min(2, (L[1] ?? 1) * w * (1 - a.brillo * .2)), min(2, (L[2] ?? 1) * w * (1 - a.brillo * .25))); if (a.cae) { a.cae += dt; const v = clamp(2.4 - a.cae, 0, 1); a.b.fade(v); if (v <= 0) a.b.group.visible = false; a.sombra.material.opacity = v; } else a.sombra.material.opacity = 1;
        a.sombra.visible = a.b.group.visible; a.sombra.position.set(a.x, y + .02, a.z); a.sombra.rotation.set(-PI / 2, 0, 0); if (a.visto) { a.hpAnte = a.hpAnte > a.visto.hp ? max(a.visto.hp, a.hpAnte - dt * a.visto.maxHp * .55) : a.visto.hp; }
      }
      encuadra(d0); sky.step?.(0); view.frame({now, dt: d0, me: foco, height: 1.75, air: sky.view, lamps: place.lamps, dark: 60, passive: 14, int: 12});
      const s = golpeCam; golpeCam *= exp(-d0 * 9); if (s > .02 && !quieto) { const c = view.camera; c.position.x += sin(now * .09) * s * .07; c.position.y += cos(now * .11) * s * .06; c.updateMatrixWorld(); }
    }
    // Encuadre: todos a la vista mientras se elige; cerca de la pareja mientras chocan. alzada: parte de la pantalla que tapan las cartas.
    let caja = {w: 16, h: 9, abajo: .3};
    function encuadra(dt) {
      const parado = caja.w / caja.h < .8, par = meta.par?.map(id => actores.get(id)); let q;
      if (fase === 'accion' && par) { const [a, b] = par, x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, d = hypot(a.x - b.x, a.z - b.z); q = parado ? {x, z, far: clamp(3.2 + d * 1.15, 4.4, 11), yaw: -.35 * lado - .1, pitch: .2, y: -.55} : {x, z, far: clamp(2.7 + d * .72, 3.8, 8), yaw: .3 * lado, pitch: .14, y: -.12}; }
      else q = parado ? {x: -.5, z: -.45, far: 13.8, yaw: -PI / 2 + .06, pitch: .52, y: -2.75} : {x: 0, z: .3, far: 9, yaw: 0, pitch: .3, y: -1.35};
      const v = 1 - exp(-dt * (fase === 'accion' ? 5.5 : 3.4)); for (const k of ['x', 'z', 'far', 'yaw', 'pitch', 'y']) camara[k] += (q[k] - camara[k]) * (alzada ? v : 1); alzada = true;
      foco.pos = [camara.x, camara.y, camara.z]; view.cam.yaw = camara.yaw; view.cam.pitch = camara.pitch; view.cam.far = camara.far; if (view.cam.aim && view.cam.ready) { view.cam.aim.set(camara.x, camara.y + 1.75 * .82, camara.z); view.cam.now = camara.far; }
    }
    const V = new THREE.Vector3(); function pantalla(id, k, W, H) { const a = actores.get(id); if (!a) return null; V.set(a.x, suelo(a.x, a.z) + a.alto * k, a.z).project(view.camera); return {x: (V.x + 1) / 2 * W, y: (1 - V.y) / 2 * H, z: V.z, e: 1 / max(.1, hypot(view.camera.position.x - a.x, view.camera.position.z - a.z))}; }
    return {carga, pon, juega, frame, pantalla, view, actores, place, tam(w, h, abajo) { caja = {w, h, abajo}; view.size(w, h); }, get fase() { return fase; }, get reloj() { return T; }, get ocupado() { return guion.length > 0; }, set velocidad(v) { velocidad = v; }, get velocidad() { return velocidad; }, celebra(l) { for (const a of actores.values()) if (a.lado === l && !a.cae) { a.fondo = 'Victoria'; a.mira = null; } }, corta() { guion = []; }, dispose() { view.dispose?.(); }};
  }
  return {create, MAPA, RITMO, CLIPS};
});
