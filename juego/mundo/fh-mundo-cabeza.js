/* Lumen · lo que sale sobre las cabezas: la vida cuando cambia, el dado de una tirada, los ojos de quien te ve y los globos de lo que se dice.
 * Nada de esto se queda en la pantalla: aparece donde pasa, sobre quien le pasa, y se va. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoCabeza = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {min, max, abs, round, sqrt} = Math, clamp = (v, a, b) => max(a, min(b, v));
  /* La barra de Blakpine: al pegar, el rojo cae de una vez y lo perdido se queda claro un momento antes de irse.
   * Al curar, lo ganado se pinta primero y el rojo lo alcanza. Todo en por ciento; t en ms desde el cambio. */
  const LEAD = 450, FOLLOW = 750, STAY = 3400;
  function frame(from, to, t) {
    const k = clamp((t - LEAD) / FOLLOW, 0, 1), go = from + (to - from) * k; if (to < from) return {red: to, lost: go, won: to}; if (to > from) return {red: go, lost: go, won: max(go, from + (to - from) * clamp(t / LEAD, 0, 1))}; return {red: to, lost: to, won: to};
  }
  // Lo que se dice, en hojas que caben en un globo. Corta donde acaba una frase; si no se puede, entre palabras.
  function pages(text, most = 170) {
    const out = []; let left = String(text).trim();
    while (left.length > most) { const s = left.slice(0, most), a = max(...['. ', '? ', '! ', '… ', '; '].map(m => s.lastIndexOf(m))); let cut = a > most * .35 ? a + 1 : s.lastIndexOf(', ') > most * .5 ? s.lastIndexOf(', ') + 1 : s.lastIndexOf(' '); if (cut <= 0) cut = most; out.push(left.slice(0, cut).trim()); left = left.slice(cut).trim(); }
    if (left) out.push(left); return out;
  }
  const readTime = text => 1.8 + text.length * .055;
  /* Un globo cerca de su dueño: x, y es la punta (en px), w y h su tamaño. busy: lo que ya está puesto. Se corre a un lado o sube, pero nunca sale del espacio libre. */
  function settle({x, y, w, h}, {left = 8, top = 8, right, bottom = 1e9}, busy = []) {
    const hw = w / 2, lo = left + hw, hi = max(lo, right - hw), cy = v => max(v, top + h); let bx = clamp(x, lo, hi), by = min(cy(y), bottom);
    const hits = (px, py) => busy.find(r => px + hw > r.x0 && px - hw < r.x1 && py > r.y0 && py - h < r.y1); let r = hits(bx, by);
    if (r) { const side = x >= (r.x0 + r.x1) / 2 ? [r.x1 + hw + 6, r.x0 - hw - 6] : [r.x0 - hw - 6, r.x1 + hw + 6], tries = [[side[0], by], [bx, r.y0 - 6], [side[0], r.y0 - 6], [side[1], by]]; for (const [px, py] of tries) if (px >= lo - .5 && px <= hi + .5 && py - h >= top - .5 && !hits(px, py)) { bx = px; by = py; break; } }
    return {x: bx, y: by, tail: clamp(x - bx, 20 - hw, hw - 20)};
  }
  // Qué dicen los ojos de alguien sobre ti. seen: 0 a 1.
  function gaze({seen = 0, sure = false, chase = false, heard = false, missed = false}) {
    if (chase) return {id: 'caza', word: 'Te persigue', k: 1}; if (sure) return {id: 'vio', word: 'Te vio', k: 1}; if (missed && seen <= .31) return {id: 'nada', word: 'No te nota', k: .12}; if (seen > .05) return {id: 'nota', word: 'Te está notando', k: clamp(seen, .1, 1)}; if (heard) return {id: 'oye', word: 'Oyó algo', k: .12}; return null;
  }

  function create({doc, hud, screen, now = () => performance.now(), icon}) {
    const el = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
    const bars = new Map(), busy = [], slim = new Set(); let W = 0, H = 0, free = 0, roof = 8, dice = null, diceN = null;
    const put = (n, x, y, base = 'translate(-50%,-100%)') => { n.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) ${base}`; };
    const spot = p => { const s = p && screen(p); return s && Number.isFinite(s[0]) && s[0] > -.4 && s[0] < 1.4 && s[1] > -.6 && s[1] < 1.5 ? [s[0] * W, s[1] * H] : null; };

    // ---- la vida. was, hp y max en PG; mine: la propia, con su número y su armadura.
    function bar(mine = false) { const n = el('div', 'm-barra' + (mine ? ' mia' : '')), t = el('span', 'm-tira'), lost = el('i', 'ido'), won = el('i', 'gana'), red = el('i', 'queda'), num = el('b'), ac = el('b', 'm-ac'); t.append(lost, won, red); if (mine) t.append(num); n.append(...(mine ? [ac] : []), t); return {n, lost, won, red, num, ac}; }
    const paint = (b, f) => { b.red.style.width = f.red + '%'; b.lost.style.width = f.lost + '%'; b.won.style.width = f.won + '%'; };
    function life(id, {was, hp, max: top, ac = null, at, mine = false, stay = STAY}) {
      let v = bars.get(id); if (!v) { v = {...bar(mine), from: 0, to: 0, t0: 0, end: 0}; v.n.hidden = true; v.n.setAttribute('role', 'status'); hud.append(v.n); bars.set(id, v); } const t = now(), to = clamp(hp / top * 100, 0, 100), a = clamp(was / top * 100, 0, 100), live = v.end > t;
      // Golpes seguidos: lo perdido se junta y se va de una vez.
      const still = live && v.to < v.from && to < v.to && t - v.t0 < LEAD + FOLLOW; if (a !== to) { v.from = still ? v.from : a; v.t0 = t; } else if (!live) { v.from = to; v.t0 = t; } v.to = to; v.at = at; v.end = max(v.end, t + stay); if (mine) { v.num.textContent = `${hp} / ${top}`; v.ac.textContent = ac ?? ''; v.n.setAttribute('aria-label', `Vida: ${hp} de ${top}`); } v.n.classList.toggle('mal', to < 35);
    }
    const quiet = () => { for (const v of bars.values()) { v.end = 0; v.n.hidden = true; } };
    // La misma barra, quieta, para la hoja del personaje.
    function still({hp, max: top}) { const b = bar(true), k = clamp(hp / top * 100, 0, 100); b.ac.remove(); b.n.classList.add('quieta'); b.n.classList.toggle('mal', k < 35); paint(b, {red: k, lost: k, won: k}); b.num.textContent = `Vida ${hp} / ${top}`; b.n.setAttribute('role', 'img'); b.n.setAttribute('aria-label', `Vida: ${hp} de ${top}`); return b.n; }

    // ---- el dado de una tirada: rueda, cae en su número y dice si salió.
    function check({n, ok, name = ''}, at) {
      if (!diceN) { diceN = el('div', 'm-tirada'); diceN.setAttribute('role', 'status'); const d = el('span', 'm-d20'); d.append(icon('dado'), el('b')); diceN.append(d, el('strong'), el('small')); hud.append(diceN); }
      const [d, w, s] = diceN.children, t = now(); dice = {t0: t, end: t + 3300, n, ok, at, open: false, roll: 0}; diceN.className = 'm-tirada'; void diceN.offsetWidth; diceN.classList.add('rueda'); d.lastChild.textContent = '?'; w.textContent = ''; w.replaceChildren(icon(ok ? 'si' : 'no'), ok ? 'Éxito' : 'Fallo'); s.textContent = name; s.hidden = !name; diceN.setAttribute('aria-label', `${name || 'Tirada'}: ${n}. ${ok ? 'Éxito' : 'Fallo'}`); diceN.hidden = true;
    }

    // ---- los ojos de quien te ve. look: lo que da gaze(); from y to: su cabeza y la tuya en el mundo.
    function eye() { const n = el('span', 'm-ojo'), a = el('span', 'm-parpado'), i = el('i'), g = el('i', 'm-iris'), w = el('em'), f = el('b', 'm-flecha'); a.append(i, g); n.append(a, w, f); n.hidden = true; hud.append(n); return n; }
    function eyes(n, look, from, to) {
      const s = look && screen(from); n.hidden = !s; if (!s) return; let x = s[0] * W, y = s[1] * H; const hw = 58, x1 = clamp(x, hw, free - hw); let y1 = clamp(y, 62, H - 96); const out = abs(x1 - x) > 14 || abs(y1 - y) > 30;
      // Si ya está hablando, el ojo se sube a su globo.
      { const r = busy.find(r => x1 + 30 > r.x0 && x1 - 30 < r.x1 && y1 > r.y0 && y1 - 56 < r.y1); if (r) y1 = r.y0 - 3 > 58 ? r.y0 - 3 : min(H - 96, r.y1 + 62); } n.classList.toggle('fuera', out); if (out) n.style.setProperty('--rumbo', Math.atan2(y - y1, x - x1).toFixed(2) + 'rad');
      if (n.dataset.id !== look.id) { n.dataset.id = look.id; n.children[1].textContent = look.word; } const k = round(look.k * 100) + '%'; if (n.style.getPropertyValue('--k') !== k) n.style.setProperty('--k', k); const p = to && screen(to); n.style.setProperty('--mira', clamp(p ? (p[0] * W - x) / 26 : 0, -9, 9).toFixed(1) + 'px'); put(n, x1, y1); busy.push({x0: x1 - hw, x1: x1 + hw, y0: y1 - 58, y1});
    }

    // ---- cada cuadro: primero lo que se queda en su lugar; los globos se acomodan después.
    function begin(w, h, room = w, top = 8) {
      W = w; H = h; free = room; roof = top; busy.length = 0; const t = now(), low = {};
      for (const [id, v] of bars) { const left = v.end - t, s = left > 0 && spot(v.at()); v.n.hidden = !s; if (!s) continue; paint(v, frame(v.from, v.to, t - v.t0)); v.n.style.opacity = clamp(left / 350, 0, 1).toFixed(2); const hw = v.n.offsetWidth / 2 || 60, x = clamp(s[0], hw + 6, max(hw + 6, free - hw - 6)), y = clamp(s[1], 40, H - 20); put(v.n, x, y); low[id] = y - 30; busy.push({x0: x - hw, x1: x + hw, y0: y - 30, y1: y}); }
      if (dice) { const left = dice.end - t; if (left <= 0) { dice = null; diceN.hidden = true; } else { const d = diceN.children[0].lastChild; if (!dice.open && t - dice.t0 > 520) { dice.open = true; diceN.classList.remove('rueda'); diceN.classList.add(dice.ok ? 'bien' : 'mal'); d.textContent = dice.n; } else if (!dice.open && t - dice.roll > 70) { dice.roll = t; d.textContent = 1 + Math.floor((t * 7.3) % 20); }
        const s = spot(dice.at()); diceN.hidden = !s; if (s) { const h_ = diceN.offsetHeight || 96, hw = (diceN.offsetWidth || 90) / 2, x = clamp(s[0], hw + 6, max(hw + 6, free - hw - 6)), y = clamp(low.yo ?? s[1], h_ + roof, H); diceN.style.opacity = clamp(left / 300, 0, 1).toFixed(2); put(diceN, x, y); busy.push({x0: x - hw, x1: x + hw, y0: y - h_, y1: y}); } } }
    }
    // Un globo sobre alguien. held: el de tu plática, que no se pierde aunque su dueño quede fuera de cuadro.
    function over(n, p, held = false, lateral = false) {
      const s = p && screen(p); if (!held && (!s || s[0] < .02 || s[0] > .98 || s[1] < .02 || s[1] > .95) || !W) { n.hidden = true; return; } n.hidden = false; if (!dice && slim.delete(n)) n.style.removeProperty('--tope');
      if (lateral && s) {
        const x = s[0] * W, y = s[1] * H;
        const left = x - 20, right = free - x - 20;
        const side = right >= left ? 1 : -1;
        const available = max(left, right);
        n.style.setProperty('--tope', max(86, available).toFixed(0) + 'px');
        const w = n.offsetWidth || 86, h = n.offsetHeight || 18;
        const k = settle({x: x + side * (w / 2 + 12), y: y + h / 2, w, h},
          {left: 8, top: roof, right: free - 8, bottom: H - 24}, busy);
        put(n, k.x, k.y);
        busy.push({x0: k.x - w / 2, x1: k.x + w / 2, y0: k.y - h, y1: k.y});
        return;
      }
      let w, h, k; const all = busy.concat({x0: 0, x1: 82, y0: 0, y1: 98}), set = () => { w = n.offsetWidth || 120; h = n.offsetHeight || 40; k = settle({x: s ? s[0] * W : free / 2, y: s ? s[1] * H - 8 : H * .4, w, h}, {left: 8, top: roof, right: free - 8, bottom: H - 30}, all); return all.find(r => k.x + w / 2 > r.x0 && k.x - w / 2 < r.x1 && k.y > r.y0 && k.y - h < r.y1); }, r = set();
      // Si junto al dado no cabe, el globo se hace angosto mientras el dado está ahí.
      if (r && dice && !slim.has(n)) { const a = free - 8 - r.x1 - 6, b = r.x0 - 14, wide = max(a, b); if (wide >= 130) { slim.add(n); n.style.setProperty('--tope', wide.toFixed(0) + 'px'); set(); } }
      n.style.setProperty('--cola', k.tail.toFixed(0) + 'px'); put(n, k.x, k.y); busy.push({x0: k.x - w / 2, x1: k.x + w / 2, y0: k.y - h, y1: k.y});
    }
    // ¿Ya hay algo en ese punto? Para que un letrero no quede debajo.
    const covers = (p, r = 34) => { const s = spot(p); return !!s && busy.some(b => s[0] + r > b.x0 && s[0] - r < b.x1 && s[1] + 10 > b.y0 && s[1] - 10 < b.y1); };
    return {life, still, check, eye, eyes, begin, over, covers, quiet, get busy() { return busy; }};
  }
  /* Frío y calor. Dos piezas que dicen lo mismo:
   * dial, siete vidrios bajo la hora: el de en medio es estar a gusto; hacia el copo se encienden los del frío y hacia la llama los del calor.
   * veil, el vidrio de tu retrato: se escarcha por la orilla o se enciende desde abajo. */
  const EDGE = [[30, 1.5], [44, 9.5], [55, 18], [58.5, 31], [56, 45], [50, 60], [46, 78.5], [30, 75.8], [14, 78.5], [10, 60], [4, 45], [1.5, 31], [5, 18], [16, 9.5]];
  function frost(n) {
    const hot = n > 0, k = abs(n), out = [], N = EDGE.length; let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { const a = EDGE[i], b = EDGE[(i + 1) % N], u = (j + .1) / 3, w = (j + 1) / 3, p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], q = [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], wild = r(), low = clamp((m[1] - 14) / 46, 0, 1);
      const d = hot ? low * (9 + 7 * k * wild + 4 * k) : (3 + 3.5 * k * (.35 + wild)) * (m[1] < 40 ? 1.15 : .9); if (d < 2) continue; const v = hot ? [(30 - m[0]) * (.10 + .06 * k), -d] : [30 - m[0], 40 - m[1]], l = hot ? 1 : Math.hypot(...v) / d, f = c => c.toFixed(1); out.push(`M${f(p[0])} ${f(p[1])}L${f(m[0] + v[0] / l + (wild - .5) * 3)} ${f(m[1] + v[1] / l)}L${f(q[0])} ${f(q[1])}Z`); }
    return out.join('');
  }
  function temple({doc, icon, names}) {
    const NS = 'http://www.w3.org/2000/svg', svg = (tag, at) => { const n = doc.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); return n; }, dial = doc.createElement('span'), rose = svg('svg', {viewBox: '0 0 104 22', 'aria-hidden': 'true'}), veil = svg('svg', {viewBox: '0 0 60 80', 'aria-hidden': 'true'}), ice = svg('path', {}), panes = []; let now = null;
    // Los vidrios cuelgan en arco, con punta abajo, como la orilla del rosetón.
    for (let i = -3; i <= 3; i++) { const P = (a, r) => { const t = a * .0165; return [52 + Math.sin(t) * r, Math.cos(t) * r - 878].map(v => v.toFixed(2)).join(' '); }, tall = i ? 890 : 893, p = svg('path', {d: `M${P(i - .44, 880)}L${P(i + .44, 880)}L${P(i + .44, tall)}L${P(i, tall + 5)}L${P(i - .44, tall)}Z`}); p.dataset.n = i; panes.push(p); rose.append(p); }
    dial.className = 'm-temple'; dial.append(icon('frio'), rose, icon('fuego')); veil.classList.add('m-velo'); veil.append(ice); veil.style.opacity = 0;
    return {dial, veil, set(n) { if (n === now) return; now = n; for (const p of panes) { const i = +p.dataset.n; p.classList.toggle('on', n === 0 ? i === 0 : i * n > 0 && abs(i) <= abs(n)); } dial.dataset.lado = n < 0 ? 'frio' : n > 0 ? 'calor' : ''; dial.dataset.n = abs(n); dial.title = names[n]; if (n) { veil.dataset.lado = dial.dataset.lado; ice.setAttribute('d', frost(n)); } veil.style.opacity = [0, .55, .8, 1][abs(n)]; }};
  }
  return {frost, temple, LEAD, FOLLOW, STAY, frame, pages, readTime, settle, gaze, create};
});
