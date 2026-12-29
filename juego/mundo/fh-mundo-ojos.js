/* Lumen · mundo sin cuadrícula — hasta dónde ve cada criatura, de qué color, y cuánto recuerda lo que dejó de ver.
 * La misma cuenta sirve para el jugador, los NPC y lo que se carga del mapa: lo que nadie ve ni recuerda no ocupa memoria.
 * El dibujo a color lleva luz; en grises, visión en la oscuridad; en gris apagado, recuerdo.
 * Puro: ni dibujo ni reloj propio. Distancias en metros, tiempos en segundos reales. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoOjos = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {min, max, hypot, floor, pow, round} = Math, FT = .3048, clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, soft = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  /* Reglas de la casa, todas aquí para poder afinarlas:
   * EACH   pies de vista por punto de Percepción pasiva (10 → 100 pies).
   * TOUCH  a oscuras y sin visión en la oscuridad solo se nota lo que se tiene enfrente.
   * FAR    lo iluminado se ve de lejos, hasta aquí. */
  const EACH = 10, TOUCH = 2 * FT, FAR = 60, MIND = 60, PLACE = 10;
  const range = (passive = 10) => clamp(passive * EACH * FT, 2 * FT, FAR), mod = v => floor((v - 10) / 2);
  /* Cuánto recuerda a alguien que dejó de ver: INT 10, un minuto; cada +1 lo duplica y cada −1 lo parte a la mitad. Un lugar se recuerda diez veces más. */
  const span = (int = 10) => clamp(MIND * pow(2, mod(int)), 2, 3600), placeSpan = int => min(7200, span(int) * PLACE);
  const span4 = s => s < 90 ? `${round(s)} s` : s < 5400 ? `${round(s / 60)} min` : `${round(s / 3600)} h`;

  /* Lo que alcanza con la luz que hay. sky: la vista del cielo. Devuelve metros:
   *   out / in  a color, afuera y bajo techo     dark  en grises, por visión en la oscuridad
   *   dim, black  de 0 a 1, cuánto ha bajado la luz     keep  lo más lejos que vale la pena tener cargado sin luz propia */
  function light(sky, {passive = 10, darkvision = 0, blurred = false, fog = FAR} = {}) {
    const e = sky.elevation, moon = sky.moon && sky.moon.lit > .85 && sky.cloud < .5, dim = soft((.12 - e) / .12), black = moon ? 0 : soft((-.07 - e) / .09), shut = soft((.08 - e) / .09), full = min(fog, range(passive - (blurred ? 5 : 0))), /* lluvia fuerte o niebla: −5; niebla cerrada: no más de 20 pies */ low = min(full, max(range(max(1, passive - 5)), darkvision)), fade = (a, k) => a * pow(TOUCH / a, k), open = mix(full, low, dim);
    return {out: fade(open, black), in: fade(full, shut), dark: max(black, shut) > .02 ? min(darkvision, full) : 0, dim, black, shut, keep: full};
  }
  /* ¿Cómo lo ve? 'color', 'gris' o null. d: a qué distancia; room: si está bajo techo; lamp: si le da un farol; clear: si nada lo tapa. */
  const looks = (l, d, {room = false, lamp = false, clear = true, body = 0} = {}) => !clear ? null : d - body <= (room ? l.in : l.out) || lamp && d <= FAR ? 'color' : d - body <= l.dark ? 'gris' : null;
  // Lo mismo para quien no tiene pantalla: level es la luz que le da al otro ('clara', 'tenue', 'oscura').
  function spots(p, d, level, {body = .35} = {}) { const dv = p.darkvision || 0, full = range(p.passive); if (level === 'clara') return d <= max(full, 0); if (level === 'tenue') return d <= max(range(max(1, (p.passive || 10) - 5)), min(full, dv)); return d - body <= max(TOUCH, min(dv, full)); }

  /* El recuerdo de un lugar: una cuadrícula de un metro con la última vez que se vio cada parte. rooms(x,z) dice en qué casa cae (−1: ninguna). */
  function map(half, rooms = () => -1, step = 1, options) {
    if (options && Object.prototype.hasOwnProperty.call(options, 'origin')) {
      const origin = options.origin;
      if (!Array.isArray(origin) || origin.length !== 2 || !Number.isFinite(origin[0]) || !Number.isFinite(origin[1]) ||
          !Number.isFinite(half) || half <= 0 || !Number.isFinite(step) || step <= 0 || !Number.isSafeInteger(half * 2 / step) || half * 2 / step > 1024)
        throw new RangeError('Ventana métrica inválida');
      const [ox, oz] = origin;
      if (!(ox - half < ox && ox + half > ox && oz - half < oz && oz + half > oz) || (max(Math.abs(ox), Math.abs(oz)) + half) * Number.EPSILON > step / 4) throw new RangeError('Origen métrico inválido');
      const inside = (x, z) => Number.isFinite(x) && Number.isFinite(z) && x - ox >= -half && x - ox < half && z - oz >= -half && z - oz < half;
      const local = map(half, (x, z) => rooms(x + ox, z + oz), step);
      const toLocal = p => [p[0] - ox, p[1], p[2] - oz];
      const api = Object.defineProperties({}, Object.getOwnPropertyDescriptors(local));
      api.origin = Object.freeze([ox, oz]);
      api.at = (x, z) => inside(x, z) ? local.at(x - ox, z - oz) : -1;
      api.sees = (x, z) => inside(x, z) && local.sees(x - ox, z - oz);
      api.knows = (x, z) => inside(x, z) ? local.knows(x - ox, z - oz) : 0;
      api.fresh = k => Number.isInteger(k) && k >= 0 && k < local.n ** 2 ? local.fresh(k) : 0;
      api.box = (lo, hi, pad = .6) => {
        if (![lo?.[0], lo?.[2], hi?.[0], hi?.[2], pad].every(Number.isFinite) || pad < 0 ||
            lo[0] > hi[0] || lo[2] > hi[2] || hi[0] < ox - half || lo[0] >= ox + half ||
            hi[2] < oz - half || lo[2] >= oz + half) return 0;
        return local.box([max(-half, lo[0] - ox), lo[1], max(-half, lo[2] - oz)],
          [min(half, hi[0] - ox), hi[1], min(half, hi[2] - oz)], pad);
      };
      api.look = (t, eye, light, lamps, sees, int = 10) => {
        if (![eye?.[0], eye?.[2]].every(Number.isFinite)) throw new RangeError('Ojo métrico inválido');
        const live = inside(eye[0], eye[2]), localLamps = lamps.map(q => ({...q, p: toLocal(q.p)}));
        return local.look(t, toLocal(eye), light, localLamps,
          (x, z) => live && inside(x + ox, z + oz) && sees(x + ox, z + oz), int);
      };
      return api;
    }
    const n = Math.ceil(half * 2 / step), when = new Float32Array(n * n).fill(-1e9), room = new Int16Array(n * n), now = new Uint8Array(n * n), pic = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) room[j * n + i] = rooms((i + .5) * step - half, (j + .5) * step - half); let life = 600, clock = 0, lit = '';
    const cell = v => clamp(floor((v + half) / step), 0, n - 1), glow = l => l.dim * (l.short || .8) * .8;
    // Los faroles fijos se pintan una vez en el plano (verde: afuera; azul: bajo techo). Así alumbran todos, no solo los más cercanos, y no cuesta más.
    function bake(lamps) { const fixed = lamps.filter(q => q.on && !q.carried), key = fixed.map(q => q.p[0].toFixed(1) + q.p[2].toFixed(1)).join(); if (key === lit) return; lit = key; for (let k = 0; k < n * n; k++) pic[k * 4 + 1] = pic[k * 4 + 2] = 0; for (const q of fixed) { const R = q.dim * (q.short || .8), c = q.house ? 2 : 1; for (let j = cell(q.p[2] - R), J = cell(q.p[2] + R); j <= J; j++) for (let i = cell(q.p[0] - R), I = cell(q.p[0] + R); i <= I; i++) { const k = j * n + i; if (q.house ? room[k] !== q.room : room[k] >= 0) continue; const d = hypot((i + .5) * step - half - q.p[0], (j + .5) * step - half - q.p[2], 1.6), u = 1 - d / R; if (u > 0) pic[k * 4 + c] = max(pic[k * 4 + c], min(255, 255 * u * u * (.42 + .9 * Math.exp(-d * .55)))); } } }
    const api = {n, step, half, when, room, pic, get life() { return life; },
      // Mira alrededor: marca lo que se ve ahora y deja que lo demás se borre. sees(x,z): si nada lo tapa.
      look(t, eye, l, lamps, sees, int = 10) {
        clock = t; life = placeSpan(int); now.fill(0); bake(lamps); /* de lejos solo carga lo que de veras está alumbrado; más allá queda el puntito de la llama */ const reach = min(FAR, l.keep * 1.3), on = lamps.filter(q => q.on && hypot(q.p[0] - eye[0], q.p[2] - eye[2]) < reach + q.dim), i0 = cell(eye[0] - reach), i1 = cell(eye[0] + reach), j0 = cell(eye[2] - reach), j1 = cell(eye[2] + reach);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = (i + .5) * step - half, z = (j + .5) * step - half, d = hypot(x - eye[0], z - eye[2]); if (d > reach) continue; const k = j * n + i, r = room[k]; let ok = d - .7 <= (r < 0 ? l.out : l.in) || d - .7 <= l.dark; if (!ok) for (const q of on) if (hypot(q.p[0] - x, q.p[2] - z) < glow(q) * (d > 20 ? .6 : 1) && (q.carried || (q.house ? q.room === r : r < 0))) { ok = true; break; } if (ok && sees(x, z)) { now[k] = 1; when[k] = t; } }
        for (let k = 0; k < n * n; k++) pic[k * 4] = when[k] < -1e8 ? 0 : 255 * api.fresh(k);
      },
      // De 1 (claro en la memoria) a 0 (olvidado): se borra en el último tercio.
      fresh: k => clamp((1 - (clock - when[k]) / life) * 3, 0, 1), at: (x, z) => cell(z) * n + cell(x), sees: (x, z) => !!now[cell(z) * n + cell(x)], knows: (x, z) => api.fresh(cell(z) * n + cell(x)),
      // Una caja: 2 si se ve algo de ella, 1 si se recuerda, 0 si no existe para quien mira.
      box(lo, hi, pad = .6) { let best = 0; for (let j = cell(lo[2] - pad), J = cell(hi[2] + pad); j <= J; j++) for (let i = cell(lo[0] - pad), I = cell(hi[0] + pad); i <= I; i++) { const k = j * n + i; if (now[k]) return 2; if (!best && clock - when[k] < life) best = 1; } return best; },
      forget() { when.fill(-1e9); now.fill(0); }
    }; return api;
  }

  /* El recuerdo de alguien: dónde estaba, hacia dónde iba y hasta cuándo se acuerda. */
  const recall = (p, body, t, int = 10) => { const v = body.speed || 0; return {at: [...body.pos], v: [Math.sin(body.yaw || 0) * v, Math.cos(body.yaw || 0) * v], t, until: t + span(int), int}; };
  const left = (m, t) => m ? max(0, m.until - t) : 0;
  /* Dónde lo buscaría: primero donde lo vio, luego hacia donde iba, luego a los lados. Mientras más listo, más lugares se le ocurren (de 1 a 5). */
  function trail(m) { const n = clamp(2 + mod(m.int), 1, 5), l = hypot(...m.v), a = l > .3 ? Math.atan2(m.v[0], m.v[1]) : null, out = [[m.at[0], m.at[2]]]; for (const [turn, d] of a === null ? [[0, 5], [PI2 / 3, 5], [PI2 * 2 / 3, 5], [PI2 / 2, 8]] : [[0, 6], [0, 12], [.9, 8], [-.9, 8]]) out.push([m.at[0] + Math.sin((a || 0) + turn) * d, m.at[2] + Math.cos((a || 0) + turn) * d]); return out.slice(0, n); }
  const PI2 = Math.PI * 2;
  return {EACH, TOUCH, FAR, FT, range, span, placeSpan, say: span4, light, looks, spots, map, recall, left, trail, mod};
});
