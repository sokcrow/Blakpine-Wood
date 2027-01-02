/* Lumen · mundo sin cuadrícula — lo que se pone en marcha: campanas, faros y molinos.
 * Cada uno sabe su hora: la campana da los toques del día, el faro se prende al anochecer y el molino muele de día. Quien llega a la soga, al fuego o al freno lo mueve a mano,
 * y eso vale hasta que toque el siguiente cambio de su horario. Entre varios jugadores viaja solo la orden (un dato corto), no el movimiento.
 * toque, sigue y horario son puros; create pone las piezas que se mueven en escena. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(typeof module === 'object' && module.exports ? require('./fh-mundo-forma.js') : root.FHMundoForma));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoMarcha = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (F) {
  'use strict';
  const {min, max, sin, exp, hypot, floor, PI} = Math, DIA = 1440, E = PI / 2;
  /* Los toques del día, en minutos: cuántas campanadas y para qué. */
  const TOQUES = Object.freeze({360: [6, 'el amanecer'], 590: [8, 'la misa'], 720: [9, 'el mediodía'], 1080: [6, 'el fin del trabajo'], 1260: [4, 'la queda']});
  // De qué hora a qué hora anda solo cada uno.
  const TURNO = Object.freeze({faro: [1110, 390], molino: [420, 1080], rastrillo: [300, 1260]}), SOLO = 90;
  const SITIO = Object.freeze({campana: '.cuerda', faro: '.fuego', molino: '.freno', rastrillo: '.torno'}), GOLPE = 1.7, REPIQUE = 6;
  const hoy = m => (m % DIA + DIA) % DIA;
  /* Qué toque cae entre dos minutos. Si el tiempo saltó (dormir, viajar), no suena lo que ya pasó. */
  function toque(de, a) { if (!(a > de) || a - de > 45) return null; for (const k in TOQUES) { const t = floor(de / DIA) * DIA + +k; for (const q of [t, t + DIA]) if (q > de && q <= a) return {n: TOQUES[k][0], por: TOQUES[k][1]}; } return null; }
  function horario(tipo, minuto) { const t = TURNO[tipo]; if (!t) return false; const m = hoy(minuto); return t[0] < t[1] ? m >= t[0] && m < t[1] : m >= t[0] || m < t[1]; }
  /* Una orden a mano, {on, at}, vale hasta el siguiente cambio de turno. */
  function sigue(tipo, minuto, orden = null) { const auto = horario(tipo, minuto); if (!orden || orden.at > minuto + 1 || minuto - orden.at > DIA) return auto; const t = TURNO[tipo], base = floor(minuto / DIA) * DIA; for (const q of t) for (const d of [base - DIA, base]) if (d + q > orden.at && d + q <= minuto) return auto; return orden.on; }

  /* La llama del faro: usa la pintura de los vidrios con luz, así alumbra de noche sin pedir otro dibujo. */
  const llama = (r = .34, h = 1) => [[0, r * .55, h * .34, r], [h * .34, r, h * .66, .02]].map(([y, a, alto, b]) => { const s = F.post(0, y, 0, a, alto, {mat: 'vidriera', tint: '#ffb347', ghost: true, ink: false}, 7, b); s.uv = s.faces.map(f => f.map(() => [2.5, .5])); return s; });

  /* Lo que no sigue un horario: en reposo el rastrillo está arriba y la señal apagada; una orden dura SOLO minutos. */
  function anda_(u, minuto) { if (u.turno !== false && !u.senal) return sigue(u.kind, minuto, u.orden); return u.orden && u.orden.at <= minuto + 1 && minuto - u.orden.at < SOLO ? u.orden.on : u.kind === 'rastrillo'; }

  function create({view = null, place, fx = null, sound = null, noise = null, party = null, tag = '', say = () => {}}) {
    const PRE = `f${tag}.`, usos = (place.usos || []).map((u, i) => ({...u, i, k: PRE + i, sitio: place.spots[u.id + SITIO[u.kind]] || null, orden: null, golpes: 0, falta: 0, t: 99, vel: 0})), piezas = (place.moviles || []).map(m => ({...m, giro: 0, o: null, uso: usos.find(u => u.id === m.id && (u.kind === m.kind || u.kind === 'molino' && !/campana|rastrillo/.test(m.kind))) || null}));
    for (const u of usos) if (u.kind === 'faro') { place.lamps.push(u.luz = {p: [u.fuego[0], u.fuego[1] + .5, u.fuego[2]], tone: [1, .66, .3], on: false, mando: true, bright: 9, dim: 34, house: null}); if (view) { u.lumbre = view.model(llama()); u.lumbre.position.set(u.fuego[0], u.fuego[1] - .1, u.fuego[2]); u.lumbre.visible = false; } }
    for (const q of piezas) if (view) { q.o = view.model(q.list); q.o.position.set(...q.at); q.o.rotation.order = 'YXZ'; q.o.rotation.y = q.yaw || 0; }
    let antes = null, minuto = 0; const dicho = u => ({campana: 'La campana', faro: 'El faro', molino: 'El molino'})[u.kind], anda = u => anda_(u, minuto);
    function golpea(u, n, mano) { u.golpes = min(12, max(u.golpes, n)); if (u.t > GOLPE) u.falta = 0; if (mano) noise?.({at: [u.at[0], u.sitio ? u.sitio.y + 1 : u.at[1], u.at[2]], r: u.alarma ? 60 : 34, what: 'campana'}); }
    function manda(u, v) { u.visto = ++cuenta; party?.fact(u.k, [...v, u.visto]); } let cuenta = 0;
    /* A un paso del sitio y en el mismo piso. */
    function near(pos) { let best = null, d0 = 1.25; for (const u of usos) if (u.sitio && Math.abs(u.sitio.y - pos[1]) < .8) { const d = hypot(u.sitio.at[0] - pos[0], u.sitio.at[1] - pos[2]); if (d < d0) { d0 = d; best = u; } } return best && {uso: best, yaw: best.sitio.yaw, act: best.kind === 'campana' ? (best.alarma ? 'Tocar la alarma' : 'Tocar la campana') : best.kind === 'rastrillo' ? (anda(best) ? 'Bajar el rastrillo' : 'Subir el rastrillo') : best.kind === 'faro' ? (anda(best) ? 'Apagar ' : 'Prender ') + (best.senal ? 'la señal' : 'el faro') : anda(best) ? 'Frenar el molino' : 'Soltar el freno'}; }
    function use(u) {
      if (u.kind === 'campana') { golpea(u, REPIQUE, true); manda(u, [REPIQUE, floor(minuto)]); return u.alarma ? 'Das la alarma: se oye en todo el poblado.' : 'La campana se oye en todo el poblado.'; }
      const on = !anda(u); u.orden = {on, at: minuto}; manda(u, [on ? 1 : 0, floor(minuto)]); if (u.kind === 'rastrillo') return on ? 'El rastrillo sube.' : 'El rastrillo baja.'; if (u.senal) return on ? 'La señal arde: se ve desde muy lejos.' : 'Apagas la señal.'; return u.kind === 'faro' ? (on ? 'El fuego del faro prende.' : 'El faro queda a oscuras.') : on ? 'Las piedras empiezan a moler.' : 'El molino se detiene.';
    }
    function oye() { if (!party) return; for (const [k, f] of party.facts) { if (f.met || f.by === party.key || !k.startsWith(PRE)) continue; f.met = true; const u = usos[+k.slice(PRE.length)], v = f.v; if (!u || !Array.isArray(v) || !Number.isFinite(v[0]) || !Number.isFinite(v[1])) continue; if (u.kind === 'campana') { if (Math.abs(minuto - v[1]) < 20) golpea(u, min(12, max(1, v[0])), true); } else u.orden = {on: v[0] === 1, at: v[1]}; } }
    function step(dt, m, yo, viento = .4) {
      minuto = m; oye(); const q = antes === null ? null : toque(antes, m); antes = m; if (q) for (const u of usos) if (u.kind === 'campana' && !u.alarma) golpea(u, q.n, false);
      for (const u of usos) {
        if (u.kind === 'campana') { u.t += dt; if (u.golpes > 0 && (u.falta -= dt) <= 0) { u.golpes--; u.falta = GOLPE; u.t = 0; const d = hypot(u.at[0] - yo[0], u.at[1] - yo[1], u.at[2] - yo[2]), g = max(0, 1 - d / 170); if (g > 0) sound?.bell?.({gain: g * g, pitch: 1 / (u.talla || 1)}); } }
        else if (u.kind === 'rastrillo') { const on = u.on = anda(u); u.vel = u.listo ? max(0, min(1, u.vel + dt * (on ? .22 : -.4))) : on ? 1 : 0; u.listo = true; cierra(u); }
        else { const on = u.on = anda(u); u.vel += ((on ? 1 : 0) - u.vel) * min(1, dt * (on ? .5 : .9)); if (u.luz) { u.luz.on = on; if (u.lumbre) { const t = m * 9 + u.i; u.lumbre.visible = on && !view.above?.(u.fuego); u.lumbre.scale.set(1, .9 + .14 * sin(t * 7.1), 1); } if (on && fx && hypot(u.fuego[0] - yo[0], u.fuego[2] - yo[2]) < 60) fx.flame(u.fuego, .5); } }
      }
      for (const p of piezas) { const u = p.uso; if (!p.o) continue; if (p.kind === 'rastrillo') { p.o.visible = !view.above?.(p.at); p.o.position.y = p.at[1] + (u ? u.vel : 1) * p.sube; continue; } p.o.visible = !view.above?.(p.at); if (p.kind === 'campana') p.o.rotation.x = u && u.t < 9 ? .42 * exp(-u.t * .5) * sin(u.t * PI * 2 / GOLPE) : 0; else if (u && u.vel > .002) { p.giro = (p.giro + dt * u.vel * (p.kind === 'aspas' ? .35 + viento * .8 : p.kind === 'noria' ? .55 : .9)) % (PI * 2); p.o.rotation[p.eje || 'z'] = p.eje === 'y' ? (p.yaw || 0) + p.giro : p.giro; } }
    }
    /* La reja abajo cierra el paso de verdad; a medio subir ya se pasa agachado. */
    function cierra(u) { const q = piezas.find(p => p.uso === u); if (!q) return; const baja = u.vel < .45; if (baja === !!u.tope) return; if (baja) { const s = F.box(q.at[0], q.at[1], q.at[2], q.w, q.h, .2, q.yaw || 0, {mat: 'madera', hidden: true, climbable: false}); u.tope = s; place.space?.add([s]); } else { place.space?.drop([u.tope]); u.tope = null; } }
    function dispose() { for (const u of usos) if (u.tope) { place.space?.drop([u.tope]); u.tope = null; } for (const p of piezas) if (p.o) view.unmodel(p.o); for (const u of usos) { if (u.lumbre) view.unmodel(u.lumbre); if (u.luz) { const i = place.lamps.indexOf(u.luz); if (i >= 0) place.lamps.splice(i, 1); } } }
    return {near, use, step, dispose, usos, piezas, anda};
  }
  return {llama, TOQUES, TURNO, SITIO, REPIQUE, toque, horario, sigue, create};
});
