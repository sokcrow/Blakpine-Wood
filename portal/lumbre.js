// Las chispas de la vela de la portada. Pocas, a treinta cuadros por segundo, y quietas si no se ven o si la persona pidió menos movimiento.
export function embers(canvas) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const c = canvas.getContext('2d'); let on = false, raf = 0, last = 0, w = 0, h = 0; const born = (p, y = 1) => Object.assign(p, {x: .5 + (Math.random() - .5) * .5, y: y + Math.random() * .1, r: .7 + Math.random() * 1.5, v: .05 + Math.random() * .09, a: Math.random() * 6.3, s: .4 + Math.random() * .6}), list = Array.from({length: 18}, () => born({}, Math.random()));
  const size = () => { w = canvas.width = canvas.offsetWidth; h = canvas.height = canvas.offsetHeight; };
  function run(t) { raf = on ? requestAnimationFrame(run) : 0; if (t - last < 33) return; const dt = Math.min(.05, (t - last) / 1000); last = t; c.clearRect(0, 0, w, h); for (const p of list) { p.y -= p.v * dt * 2; p.a += dt * 1.6; p.x += Math.sin(p.a) * dt * .025; if (p.y < 0) born(p); const k = Math.min(1, p.y * 2.4) * p.s * (.65 + .35 * Math.sin(p.a * 5)); c.fillStyle = `rgba(255,${150 + p.s * 70 | 0},70,${Math.max(0, k).toFixed(2)})`; c.beginPath(); c.arc(p.x * w, p.y * h, p.r, 0, 6.3); c.fill(); } }
  const set = v => { on = v && !document.hidden; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(run); } }; let near = false; const eye = new IntersectionObserver(e => { near = e[0].isIntersecting; set(near); }), hid = () => set(near); eye.observe(canvas); document.addEventListener('visibilitychange', hid); addEventListener('resize', size); size();
  return () => { on = false; cancelAnimationFrame(raf); eye.disconnect(); document.removeEventListener('visibilitychange', hid); removeEventListener('resize', size); };
}
