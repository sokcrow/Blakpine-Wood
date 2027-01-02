/* Sonidos del Moon System, hechos aquí mismo con el sintetizador del navegador: no usa ninguna grabación. */
(function (root, factory) { 'use strict'; const api = Object.freeze(factory(root)); if (typeof module === 'object' && module.exports) module.exports = api; root.FHMoonSonido = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  function create({win = root} = {}) {
    let c = null, sale = null, ruido = null, vivo = true;
    function abre() { if (c) { if (c.state === 'suspended') c.resume(); return; } const A = win.AudioContext || win.webkitAudioContext; if (!A) return; c = new A(); const comp = c.createDynamicsCompressor(); sale = c.createGain(); sale.gain.value = .55; sale.connect(comp); comp.connect(c.destination); const n = c.sampleRate, b = c.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; ruido = b; }
    const env = (t, a, d, v) => { const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(sale); return g; };
    const nota = (f, t, d, v, tipo = 'sine', f1 = f, a = .004) => { const o = c.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (f1 !== f) o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(env(t, a, d, v)); o.start(t); o.stop(t + a + d + .05); };
    const soplo = (t, d, v, tipo, f, f1 = f, q = 1, a = .004) => { const s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = ruido; s.loop = true; b.type = tipo; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); s.connect(b); b.connect(env(t, a, d, v)); s.start(t, Math.random() * .8); s.stop(t + a + d + .05); };
    const S = {
      toca: t => { nota(620, t, .05, .12, 'triangle'); }, listo: t => { nota(196, t, .3, .3, 'triangle'); nota(294, t + .06, .35, .25, 'triangle'); soplo(t, .25, .2, 'bandpass', 400, 2400, .8, .08); },
      corre: t => { for (let i = 0; i < 4; i++) soplo(t + i * .13, .06, .16, 'lowpass', 420, 160); for (let i = 0; i < 5; i++) nota(2300 + i * 130, t + .2 + i * .06, .05, .05, 'sine'); },
      choque: (t, k = 1) => { const f = 1 + min(k, 6) * .05; for (const [m, v] of [[1870, .16], [2790, .12], [4130, .08], [5230, .05]]) nota(m * f * (.98 + Math.random() * .04), t, .34, v, 'triangle'); soplo(t, .05, .5, 'highpass', 2600, 1800); nota(120, t, .12, .5, 'sine', 60); },
      golpe: (t, f = 1) => { soplo(t - 0, .09, .4, 'bandpass', 1500, 400, .7); nota(f > 1 ? 120 : 160, t, f > 1 ? .28 : .14, f > 1 ? .9 : .55, 'sine', 42); if (f > 1) soplo(t + .01, .3, .35, 'lowpass', 900, 120); }, aire: t => soplo(t, .2, .3, 'bandpass', 700, 2600, 1.4, .06), guardia: t => { nota(520, t, .22, .25, 'square', 380); soplo(t, .08, .4, 'bandpass', 900, 500, 2); },
      gana: t => { [523, 784, 1047].forEach((f, i) => nota(f, t + i * .05, .22, .13, 'triangle')); }, aturde: t => { nota(90, t, .5, .7, 'sine', 38); [1400, 1180, 990].forEach((f, i) => nota(f, t + .05 + i * .07, .2, .1, 'triangle')); }, cae: t => { soplo(t + .15, .3, .5, 'lowpass', 300, 70); nota(70, t + .15, .3, .6, 'sine', 36); }, estado: t => nota(880, t, .12, .07, 'sine', 1320), tiembla: t => { for (let i = 0; i < 4; i++) nota(64, t + i * .06, .08, .5, 'square', 44); }, panico: t => { nota(311, t, .7, .2, 'sawtooth', 147); nota(330, t, .7, .2, 'sawtooth', 156); }, fuego: t => soplo(t, .4, .35, 'bandpass', 500, 1300, .6, .05),
      victoria: t => [392, 523, 659, 784].forEach((f, i) => { nota(f, t + i * .13, .5, .2, 'triangle'); nota(f / 2, t + i * .13, .5, .16, 'sine'); }), derrota: t => [330, 294, 247, 196].forEach((f, i) => nota(f, t + i * .2, .6, .2, 'triangle'))
    }, min = Math.min;
    return {abre, toca(n, x) { if (!vivo || !c || !S[n]) return; try { S[n](c.currentTime + .005, x); } catch {} }, cambia() { vivo = !vivo; if (vivo) abre(); return vivo; }, get vivo() { return vivo; }};
  }
  return {create};
});
