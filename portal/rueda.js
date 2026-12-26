/* El rosetón: la rueda para elegir. Cada opción es un pétalo de un vitral que gira alrededor de un eje; la de arriba es la elegida.
 * Debajo hay botones de opción normales: sirve con el dedo, con un toque, con teclado y con lector de pantalla. Solo se mueven transform y opacity. */
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function mountWheel(el, {pick = () => {}, open = null} = {}) {
  const items = [...el.querySelectorAll('.petalo')], n = items.length, ring = el.querySelector('.aro'), radio = i => items[i].querySelector('input'); if (!n) return () => {};
  let chosen = Math.max(0, items.findIndex((_, i) => radio(i).checked)), pos = chosen, goal = chosen, speed = 0, raf = 0, last = 0, grab = null, moved = false, tick = chosen; const loop = n > 2, mod = v => ((v % n) + n) % n;
  radio(chosen).checked = true;
  const step = () => parseFloat(getComputedStyle(el).getPropertyValue('--paso')) || 44, away = i => { let d = i - pos; return loop ? d - Math.round(d / n) * n : d; };
  let angle = step();
  function draw() {
    items.forEach((p, i) => { const d = away(i), a = Math.abs(d); p.style.transform = `rotate(${(d * angle).toFixed(2)}deg) scale(${(1 - Math.min(a, 2) * .07).toFixed(3)})`; p.style.opacity = loop && n === 3 ? Math.max(0, Math.min(1, (1.46 - a) * 5)).toFixed(2) : Math.max(0, Math.min(1, (3 - a) * 2)).toFixed(2); p.style.zIndex = 20 - Math.round(a * 4); p.style.pointerEvents = a > 1.4 ? 'none' : ''; p.lastElementChild.style.opacity = Math.min(1, a).toFixed(2); p.children[2].style.opacity = Math.max(0, 1 - a * 1.8).toFixed(2); });
    if (ring) ring.style.transform = `rotate(${(-pos * angle).toFixed(2)}deg)`;
    const now = Math.round(pos); if (now !== tick) { tick = now; if (grab && !calm()) navigator.vibrate?.(5); }
  }
  function run(t) {
    const dt = Math.min(.032, (t - last) / 1000 || .016); last = t; const pull = (goal - pos) * 190 - speed * 24; speed += pull * dt; pos += speed * dt;
    if (Math.abs(goal - pos) < .002 && Math.abs(speed) < .02) { pos = goal; speed = 0; raf = 0; draw(); return; } draw(); raf = requestAnimationFrame(run);
  }
  const roll = () => { if (calm()) { pos = goal; speed = 0; draw(); return; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(run); } };
  function choose(i, quiet = false) { i = mod(i); if (i === chosen) return; chosen = i; radio(i).checked = true; mark(); if (!quiet) pick(radio(i).value, items[i]); }
  const mark = () => { items.forEach((p, i) => p.classList.toggle('arriba', i === chosen)); if (!loop) for (const b of el.querySelectorAll('[data-gira]')) b.disabled = !items[chosen + Number(b.dataset.gira)]; };
  const toward = i => { goal = Math.round(pos) + away2(i); roll(); }, away2 = i => { let d = i - mod(Math.round(pos)); if (loop) { if (d > n / 2) d -= n; if (d < -n / 2) d += n; } return d; };
  const turn = d => { const to = loop ? goal + d : Math.max(0, Math.min(n - 1, goal + d)); if (to === goal) return; goal = to; roll(); choose(goal); };
  el.addEventListener('change', e => { const i = items.findIndex(p => p.contains(e.target)); if (i < 0) return; toward(i); choose(i); });
  el.addEventListener('click', e => {
    if (moved) { e.preventDefault(); e.stopPropagation(); return; } const d = e.target.closest('[data-gira]'); if (d) return turn(Number(d.dataset.gira));
    const i = items.findIndex(p => p.contains(e.target)); if (open && i >= 0 && i === chosen && e.target.tagName !== 'INPUT' && Math.abs(away(i)) < .3) { e.preventDefault(); open(radio(i).value); }
  }, true);
  el.addEventListener('pointerdown', e => { if (n < 2 || e.button || e.target.closest('[data-gira]')) return; moved = false; grab = {x: e.clientX, y: e.clientY, pos, id: e.pointerId, at: e.timeStamp, last: e.clientX, v: 0}; });
  el.addEventListener('pointermove', e => {
    if (!grab || e.pointerId !== grab.id) return; const dx = e.clientX - grab.x; if (!moved) { if (Math.abs(dx) < 7) return; moved = true; el.setPointerCapture(e.pointerId); cancelAnimationFrame(raf); raf = 0; el.classList.add('girando'); }
    const dt = Math.max(1, e.timeStamp - grab.at); grab.v = grab.v * .6 + (e.clientX - grab.last) / dt * .4; grab.last = e.clientX; grab.at = e.timeStamp; let p = grab.pos - dx / (items[0].offsetWidth * .92); if (!loop) p = p < 0 ? p * .3 : p > n - 1 ? n - 1 + (p - n + 1) * .3 : p; pos = p; draw();
  });
  const release = e => { if (!grab || e.pointerId !== grab.id) return; const g = grab; grab = null; el.classList.remove('girando'); if (!moved) return; setTimeout(() => { moved = false; }, 0); const throwBy = Math.max(-1.6, Math.min(1.6, -g.v * 1.1)); let to = Math.round(pos + (e.type === 'pointercancel' ? 0 : throwBy)); if (!loop) to = Math.max(0, Math.min(n - 1, to)); speed = -g.v * 1000 / items[0].offsetWidth; goal = to; roll(); choose(to); };
  el.addEventListener('pointerup', release); el.addEventListener('pointercancel', release);
  const size = new ResizeObserver(() => { angle = step(); draw(); }); size.observe(el); mark(); draw(); el.classList.toggle('una', n < 2);
  // Al aparecer, la rueda llega girando desde un paso antes: así se entiende que gira.
  if (n > 1 && !calm()) { pos = goal - .55; draw(); roll(); }
  return () => { cancelAnimationFrame(raf); size.disconnect(); };
}
