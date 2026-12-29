/* Lumen · mundo sin cuadrícula — la hora, el clima y la luz. Aquí se calcula; no se dibuja nada.
 * Un solo calendario: GameState.clock, con el reloj de D&D (fh-dnd-clock) y el clima por estación (fh-weather-core) de siempre.
 * De aquí salen los colores del cielo, cuánta luz hay en cada punto y lo que las reglas dicen del clima. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(...(node ? [require('../assets/fh-weather-core.js'), require('../rules/dnd/fh-dnd-clock.js'), require('../assets/fh-natural-light.js')] : [root.FHWeatherCore, root.FHDndClock, root.FHNaturalLight])));
  if (node) module.exports = api;
  root.FHMundoCielo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Weather, Clock, Natural) {
  'use strict';
  const {sin, cos, hypot, min, max, abs, floor, PI} = Math, FT = .3048, DAY = 1440, clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, soft = v => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
  const {sunrise: RISE, sunset: SET} = Natural.daylightCycle, NOON = (RISE + SET) / 2;

  // Los climas que elige quien dirige: los mismos nombres que ya usa el mapa de D&D.
  const KINDS = {auto: 'Automático', clear: 'Despejado', cloudy: 'Nublado', rain: 'Lluvia', storm: 'Tormenta', snow: 'Nieve', fog: 'Niebla'};
  const MADE = {clear: {cloud: .12, wind: .15}, cloudy: {cloud: .85, wind: .3}, rain: {cloud: .92, fall: .6, wind: .4}, storm: {cloud: 1, fall: 1, wind: 1, bolt: true}, snow: {cloud: .88, fall: .7, wind: .25, cold: true}, fog: {cloud: .6, fog: 3, wind: 0}};
  const TYPE = {soleado: [.1, .15, 'Despejado'], parcial_nublado: [.45, .25, 'Medio nublado'], nublado: [.85, .3, 'Nublado'], llovizna: [.88, .3, 'Llovizna'], lluvia: [.93, .45, 'Lluvia'], tormenta: [1, 1, 'Tormenta']};
  const SEASONS = {primavera: 4, verano: 7, otono: 10, invierno: 1}, MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  // Visión en la oscuridad (60 pies) por especie, para quien no trae ese dato en su ficha.
  const DARK = new Set(['dwarf', 'elf', 'gnome', 'half-elf', 'half-orc', 'tiefling']), darkvision = id => DARK.has(id) ? 60 * FT : 0;

  // ---- colores del cielo según la altura del sol (−1 a 1)
  const KEYS = [
    {e: -.24, zenith: [.030, .045, .105], horizon: [.075, .105, .19], sun: [.62, .74, 1]},
    {e: -.03, zenith: [.15, .19, .38], horizon: [.74, .43, .33], sun: [1, .55, .34]},
    {e: .12, zenith: [.31, .47, .69], horizon: [.94, .74, .53], sun: [1, .74, .46]},
    {e: .42, zenith: [.30, .52, .76], horizon: [.66, .77, .84], sun: [1, .94, .82]}
  ];
  function palette(e) { let i = 0; while (i < KEYS.length - 2 && e > KEYS[i + 1].e) i++; const a = KEYS[i], b = KEYS[i + 1], k = soft((e - a.e) / (b.e - a.e)), f = n => a[n].map((v, j) => mix(v, b[n][j], k)); return {zenith: f('zenith'), horizon: f('horizon'), sun: f('sun')}; }
  const height = m => { m = ((m % DAY) + DAY) % DAY; return m >= RISE && m <= SET ? sin(PI * (m - RISE) / (SET - RISE)) : -sin(PI * ((m - SET + DAY) % DAY) / (DAY - SET + RISE)); };
  // De este a oeste. De noche la luna hace el mismo recorrido.
  function heading(m) { m = ((m % DAY) + DAY) % DAY; const day = m >= RISE && m <= SET, t = day ? (m - RISE) / (SET - RISE) : ((m - SET + DAY) % DAY) / (DAY - SET + RISE), v = [cos(PI * t), sin(PI * t), .45], l = hypot(...v); return v.map(c => c / l); }
  // Fase de la luna: 0 nueva, 1 llena.
  const phase = minute => { const p = ((minute / DAY - 10962.76) / 29.530588 % 1 + 1) % 1; return {age: p, lit: (1 - cos(2 * PI * p)) / 2, name: ['Luna nueva', 'Luna creciente', 'Cuarto creciente', 'Luna casi llena', 'Luna llena', 'Luna menguante', 'Cuarto menguante', 'Luna menguante'][Math.round(p * 8) % 8]}; };

  /* chill: grados que se le quitan al clima por estar en lo alto. */
  /* saved: lo guardado de la partida. tempo: 'dnd' (el tiempo pasa al andar, actuar o esperar), 'corre' (un minuto por segundo) o 'vivo' (lo lleva fh-mundo-tiempo: un día cada 4 horas reales). */
  const TEMPOS = ['dnd', 'corre', 'vivo'];
  function create({chill = 0, saved = null, random = Math.random, speed = () => 30, changed = () => {}} = {}) {
    const ok = saved && typeof saved === 'object' ? saved : {}, game = {clock: {year: 1492, month: 4, day: 12, minutes: 600, ...ok.clock}, weather: {seed: 1 + floor(random() * 4e9), ...ok.weather}}; if (ok.dndTime) game.dndTime = ok.dndTime;
    const clock = Clock.create({gameState: game, readSpeed: speed}), core = Weather.createRuntime({gameState: game, config: {advanceClock: false}});
    const set = {kind: KINDS[ok.kind] ? ok.kind : 'auto', tempo: TEMPOS.includes(ok.tempo) ? ok.tempo : 'dnd'}, v = {wet: clamp(+ok.wet || 0, 0, 1), snow: clamp(+ok.snow || 0, 0, 1)}, at = {cloud: 0, fall: 0, cold: 0, fog: 0, wind: 0}; let pending = 0, rate = 0, last = clock.minute(), first = true, bolt = 6, flash = 0, time = 0;
    // A dónde va el clima ahora mismo.
    function goal() {
      const w = core.view(), m = MADE[set.kind]; if (m) return {cloud: m.cloud, wind: m.wind, fall: m.fall || 0, fog: m.fog || 0, bolt: !!m.bolt, cold: !!m.cold, temp: m.cold ? min(w.temp, -2) : m.fall ? max(w.temp, 5) : w.temp, name: KINDS[set.kind]};
      const [cloud, wind, name] = TYPE[w.type] || TYPE.soleado, temp = w.temp - chill, cold = w.phase === 'nieve' || w.phase === 'aguanieve' || w.phase !== 'ninguna' && temp < 1; return {cloud, wind, fall: w.phase === 'ninguna' ? 0 : w.intensity, fog: w.fog, bolt: w.type === 'tormenta' && !cold, cold, temp, name: w.phase === 'nieve' || cold && w.phase !== 'aguanieve' ? 'Nieve' : w.phase === 'aguanieve' ? 'Aguanieve' : w.fog > 1 ? 'Niebla' : name};
    }
    // flow: minutos que pasan en este paso cuando el tiempo lo lleva la mesa (tempo 'vivo'; ver fh-mundo-tiempo).
    function step(dt, flow = 0) {
      time += dt; const quick = flow > dt * 1.5; if (set.tempo === 'vivo' && flow > 0) clock.wait(flow); if (pending > 0) { const go = min(pending, rate * dt, 60); if (go > 0) { clock.wait(go); pending -= go; } if (pending <= 1e-6) { pending = 0; changed(); } } else if (set.tempo === 'corre' && dt > 0) clock.wait(dt);
      core.update(0); const g = goal(), minute = clock.minute(), gone = clamp(minute - last, 0, DAY); last = minute; const k = first ? 1 : 1 - Math.exp(-dt * .9 - gone * .05); for (const n of ['cloud', 'fall', 'wind', 'fog']) at[n] += (g[n] - at[n]) * k; at.cold += ((g.cold ? 1 : 0) - at.cold) * (first || at.fall < .05 ? 1 : k); first = false;
      // La lluvia moja y la nieve cuaja aunque el reloj esté quieto; secarse también, más lento.
      const c = clock.view(), m = game.clock.minutes, e = height(m), warm = max(0, g.temp), rain = at.fall * (1 - at.cold), flakes = at.fall * at.cold, pass = gone + dt * 2;
      const melt = min(v.snow, pass * (.0004 + warm * .0005 + rain * .004) * (g.temp > 0 ? 1 : 0)); v.snow = clamp(v.snow + pass * flakes * .006 - melt, 0, 1); v.wet = clamp(v.wet + pass * rain * .05 + melt * 2 - (rain > .02 ? 0 : pass * (.002 + .006 * max(0, e) + .003 * at.wind)), 0, 1);
      if (g.bolt && at.fall > .6) { if ((bolt -= dt) <= 0) { flash = .34; bolt = 5 + random() * 9; } } else bolt = max(bolt, 2.5); flash = max(0, flash - dt); const glow = flash > 0 ? flash > .26 || flash < .17 ? min(1, flash * 5) : .15 : 0;
      const moon = phase(minute), clear = 1 - soft((at.cloud - .3) / .6) * .9, P = palette(e), day = soft((e + .2) / .52), lum = (P.horizon[0] + P.horizon[1] + P.horizon[2]) / 3, grey = [.94, .98, 1.05].map(q => q * (lum * .8 + .012)), over = soft((at.cloud - .25) / .7) * .88, dim = 1 - at.fall * .22, tone = l => l.map((q, i) => min(1, mix(q, grey[i], over) * dim + glow * .5));
      const moonlit = moon.lit * clear * (1 - day), direct = e > 0 ? soft(e / .34) * .74 * mix(1, .12, over) : soft(-e / .2) * moon.lit * clear * .13, cool = [.55, .68, 1], sky = mix(.05 + .085 * moonlit, .78, day) * mix(1, .86, over * day);
      Object.assign(v, {minute, hour: c.hour, minuteOfHour: c.minute, day: c.day, month: c.month, date: `${c.day} de ${MONTHS[c.month - 1]}`, clock: `${c.hour}:${String(c.minute).padStart(2, '0')}`, season: core.view().season, temp: g.temp, name: g.name, kind: set.kind, tempo: set.tempo, elevation: e, dir: heading(m), night: 1 - day, moon, moonlit, cloud: at.cloud, fall: at.fall, rain, flakes, fog: at.fog, wind: at.wind, flash: glow, lightning: flash > 0, moving: pending > 0 || quick, time,
        zenith: tone(P.zenith), horizon: tone(P.horizon), sunTone: P.sun, sunPower: direct, skyPower: sky + glow * .8, skyTone: [0, 1, 2].map(i => mix(cool[i], [.913, .945, 1][i], day)), groundTone: [0, 1, 2].map(i => mix([.30, .36, .5][i], [.553, .518, .408][i], day)), stars: (1 - soft((e + .22) / .2)) * clear, reach: [mix(34, 1.5, soft(at.fog / 3)), mix(84, 13, soft(at.fog / 3)) * mix(1, .72, at.fall)]});
      // Los personajes traen la luz pintada: este es el tono que se les pone encima, sin contar faroles.
      const power = clamp((sky + direct * .7) / 1.25, 0, 1); v.tint = [0, 1, 2].map(i => min(1, mix(cool[i], 1, day) * power + (1 - power) * 0 + glow * .5)); if (day > .98) v.tint = v.tint.map(q => mix(q, 1, .55)); return v;
    }
    step(0);
    const level = () => v.elevation > .06 ? 'clara' : v.elevation > -.13 || v.moon.lit > .85 && v.cloud < .5 ? 'tenue' : 'oscura';
    const api = {view: v, step, level, game, clock,
      get kind() { return set.kind; }, set kind(k) { if (KINDS[k]) { set.kind = k; changed(); } }, get tempo() { return set.tempo; }, set tempo(k) { set.tempo = TEMPOS.includes(k) ? k : 'dnd'; changed(); },
      // Un ratito que toma algo (una pregunta, una compra): pasa de golpe.
      pass(minutes) { if (set.tempo !== 'corre' && minutes > 0 && !pending) clock.wait(minutes); },
      // Dejar pasar el tiempo: el cielo corre a la vista en vez de saltar.
      wait(minutes) { if (!(minutes > 0)) return false; pending = min(DAY, pending + minutes); rate = pending / clamp(1.4 + pending / 130, 1.6, 7); return true; },
      halt() { pending = 0; }, get rushing() { return pending > 0; },
      until(target) { pending = 0; const now = game.clock.minutes, d = ((target - now) % DAY + DAY) % DAY; return api.wait(d < 1 ? DAY : d); },
      season(name) { if (!SEASONS[name]) return; game.clock.month = SEASONS[name]; game.clock.day = 12; delete game.weather.nextAt; v.snow = 0; core.update(0); last = clock.minute(); first = true; changed(); },
      move: metres => set.tempo === 'dnd' && !pending && clock.move(metres), action: () => set.tempo !== 'corre' && !pending && clock.action(),
      save: () => ({clock: game.clock, weather: game.weather, dndTime: game.dndTime, kind: set.kind, tempo: set.tempo, wet: v.wet, snow: v.snow}), rules: () => rules(v, level())};
    return api;
  }

  /* Lo que el clima cambia en las reglas. Manual (2014): luz tenue, lluvia o nieve fuerte y niebla ligera dan desventaja en Percepción con la vista;
   * lluvia fuerte y viento fuerte, también con el oído; el viento fuerte, en ataques a distancia con armas.
   * De la casa, porque el manual lo deja al DM: lo mojado sube 2 la CD de escalar, y el hielo 5; el ruido se oye menos lejos. */
  function rules(v, sky) {
    const heavy = v.fall > .45, gale = v.wind > .75, ice = v.snow > .25 || v.temp < 0 && v.wet > .35, list = [];
    const r = {sky, blurred: heavy || v.fog > .7 && v.fog <= 2.4, blind: v.fog > 2.4, range: v.fog > 2.4 ? 6 : v.fog > 1.5 ? 18 : 60, deaf: heavy || gale, ranged: gale, slick: ice ? 5 : v.wet > .35 ? 2 : 0, ice, mire: v.snow > .55 ? .5 : 1, hush: clamp(1 - .4 * v.rain - .25 * v.wind * (gale ? 1 : 0), .4, 1), cold: v.temp <= -18, heat: v.temp >= 38};
    list.push(sky === 'clara' ? 'Luz clara' : sky === 'tenue' ? 'Luz tenue: desventaja en Percepción con la vista' : 'Oscuridad: sin luz ni visión en la oscuridad, no se ve');
    if (r.blind) list.push('Niebla cerrada: no se ve a más de 20 pies'); else if (r.blurred) list.push((heavy ? v.flakes > v.rain ? 'Nevada fuerte' : 'Lluvia fuerte' : 'Niebla ligera') + ': desventaja en Percepción con la vista' + (heavy ? ' y el oído' : '')); if (gale) list.push('Viento fuerte: desventaja en ataques a distancia con armas y para oír');
    if (r.slick) list.push(`Paredes ${ice ? 'con hielo' : 'mojadas'}: +${r.slick} a la CD de escalar`); if (r.mire < 1) list.push('Nieve profunda: se avanza a la mitad'); if (r.cold) list.push('Frío extremo: salvación de Constitución CD 10 cada hora sin ropa de abrigo'); if (r.heat) list.push('Calor extremo: salvación de Constitución cada hora sin agua'); r.list = list; return r;
  }

  // ---- techos: a qué altura topa la lluvia en cada punto del mapa
  function canopy(place, n = 128) {
    const half = place.land.half, size = half * 2, H = new Float32Array(n * n), want = s => !s.hidden && (!s.ghost || s.mat === 'hoja'); let lo = 1e9, hi = -1e9;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const f = place.space.floorAt((i + .5) / n * size - half, (j + .5) / n * size - half, 1e9, want), y = f.s ? min(f.y, f.s.hi[1]) : f.y; H[j * n + i] = y; lo = min(lo, y); hi = max(hi, y); }
    const top = (x, z) => { const i = clamp(floor((x + half) / size * n), 0, n - 1), j = clamp(floor((z + half) / size * n), 0, n - 1); return H[j * n + i]; };
    // Bajo techo: algo tapa por encima de la cabeza justo en ese punto.
    return {n, half, size, lo, span: max(1, hi - lo), H, top, covered: (p, over = 1) => place.space.floorAt(p[0], p[2], 1e9, want).y > p[1] + over};
  }

  // ---- faroles y velas. Un farol da luz clara a 30 pies y tenue otros 30 (manual); una lámpara, 15 y 30.
  // Techo de una ventana métrica: muestreo rectangular en coordenadas mundiales.
  function canopyWorld(space, {bounds, n = 128} = {}) {
    if (typeof space?.floorAt !== 'function' || !Array.isArray(bounds) || bounds.length !== 4 ||
        ![...bounds].every(Number.isFinite) || !Number.isSafeInteger(n) || n <= 0 || n > 256)
      throw new RangeError('Ventana de techo inválida');
    const [x0,z0,x1,z1] = bounds, widthMeters = x1-x0, depthMeters = z1-z0;
    if (![128,256,384].includes(widthMeters) || ![128,256,384].includes(depthMeters) ||
        max(Math.abs(x0),Math.abs(x1),Math.abs(z0),Math.abs(z1))*Number.EPSILON > min(widthMeters,depthMeters)/n/4)
      throw new RangeError('Rectángulo de techo inválido');
    const H = new Float32Array(n*n), want = s => !s.hidden && (!s.ghost || s.mat === 'hoja');
    const inside = (x,z) => Number.isFinite(x) && Number.isFinite(z) && x>=x0 && x<x1 && z>=z0 && z<z1;
    const roofAt = (x,z) => { if (!inside(x,z)) throw new RangeError('Consulta fuera del techo métrico'); const f = space.floorAt(x,z,1e9,want); const y = f?.s ? min(f.y,f.s.hi[1]) : f?.y; if (!Number.isFinite(y) || !Number.isFinite(Math.fround(y))) throw new RangeError('Altura de techo inválida'); return y; };
    let lo = Infinity, hi = -Infinity;
    for (let j=0;j<n;j++) for (let i=0;i<n;i++) {
      const y=roofAt(x0+(i+.5)*widthMeters/n,z0+(j+.5)*depthMeters/n);
      H[j*n+i]=y; lo=min(lo,y); hi=max(hi,y);
    }
    const top = (x,z) => { if (!inside(x,z)) throw new RangeError('Consulta fuera del techo métrico'); const i=min(n-1,floor((x-x0)/widthMeters*n)), j=min(n-1,floor((z-z0)/depthMeters*n)); return H[j*n+i]; };
    const covered = (p,over=1) => { if (!Number.isFinite(p?.[1]) || !Number.isFinite(over) || over<0) throw new RangeError('Altura inválida'); if (!inside(p?.[0],p?.[2])) throw new RangeError('Consulta fuera del techo métrico'); const y=space.floorAt(p[0],p[2],1e9,want)?.y; if (!Number.isFinite(y)) throw new RangeError('Altura de techo inválida'); return y>p[1]+over; };
    return {n,H,lo,span:max(1,hi-lo),origin:Object.freeze([x0+widthMeters/2,z0+depthMeters/2]),bounds:Object.freeze([...bounds]),widthMeters,depthMeters,top,covered};
  }
  const LANTERN = {bright: 30 * FT, dim: 60 * FT}, LAMP = {bright: 15 * FT, dim: 45 * FT};
  const near = (l, p) => hypot(l.p[0] - p[0], l.p[1] - p[1], l.p[2] - p[2]);
  // Qué luz le toca a un cuerpo parado en p: la del cielo o la de un farol que de veras lo alcance.
  function levelAt(place, lamps, sky, p, tall = 1.7) {
    if (sky === 'clara') return 'clara'; const c = [p[0], p[1] + tall * .6, p[2]], open = !place.within(p[0], p[2], p[1] + .5); let best = open ? sky : 'oscura';
    for (const l of lamps) { if (!l.on) continue; const d = near(l, c); if (d > l.dim || best === 'tenue' && d > l.bright) continue; const v = c.map((q, i) => q - l.p[i]), n = hypot(...v) || 1; if (d > .8 && place.space.ray(l.p, v.map(q => q / n), n - .35, {land: true})) continue; if (d <= l.bright) return 'clara'; best = 'tenue'; } return best;
  }
  // Cuánta luz cálida le llega, para teñir a los personajes.
  function warmth(lamps, p) { const out = [0, 0, 0]; for (const l of lamps) { if (!l.on) continue; const k = max(0, 1 - near(l, p) / l.dim); if (k > 0) for (let i = 0; i < 3; i++) out[i] += l.tone[i] * k * k * .85 * (l.beat ?? 1); } return out; }
  return {create, rules, canopy, canopyWorld, levelAt, warmth, palette, height, heading, phase, darkvision, KINDS, SEASONS, LANTERN, LAMP, RISE, SET, NOON};
});
