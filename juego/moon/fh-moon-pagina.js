/* Moon System en 3D: la página. Abre el combate, mide la pantalla, pone botones de verdad sobre lo pintado y lleva el reloj. */
(function (root, factory) { 'use strict'; const api = Object.freeze(factory(root)); if (typeof module === 'object' && module.exports) module.exports = api; root.FHMoonPagina = api; if (root.document?.getElementById('mesa')) api.abre({}); })(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  function abre({doc = root.document, win = root, renderer, clase, semilla, lienzo = doc.getElementById('tablero'), canvas = doc.getElementById('mundo')}) {
    const $ = id => doc.getElementById(id), pelear = $('pelear'), avance = $('avance'), botones = $('botones'), voz = $('voz'), puestos = new Map(), sonido = root.FHMoonSonido.create({win}); let juego = null, antes = 0, firma = '', roto = false;
    const falla = (texto, e) => { roto = true; if (e) console.error('[Moon]', e); $('portada').hidden = false; pelear.textContent = texto; pelear.disabled = true; avance.hidden = true; };
    try { juego = root.FHMoonJuego.create({THREE: root.THREE, canvas, renderer, clase, lienzo, doc, win, sonido, semilla, quieto: !!win.matchMedia?.('(prefers-reduced-motion: reduce)').matches}); } catch (e) { falla('Este navegador no pudo abrir el 3D', e); return null; }
    const orilla = {}; function mide() { const c = win.getComputedStyle ? win.getComputedStyle($('portada')) : {}, n = k => Math.max(0, (parseFloat(c[k]) || 16) - 16); Object.assign(orilla, {top: n('paddingTop'), right: n('paddingRight'), bottom: n('paddingBottom'), left: n('paddingLeft')}); juego.tam($('mesa').clientWidth || win.innerWidth, $('mesa').clientHeight || win.innerHeight, Math.min(2.5, win.devicePixelRatio || 1), orilla); }
    // Un botón invisible por cada cosa que se puede tocar, siempre donde se ve pintada.
    function acomoda() {
      const R = juego.regiones(), vivos = new Set(); for (const r of R) { vivos.add(r.id); let b = puestos.get(r.id); if (!b) { b = doc.createElement('button'); b.type = 'button'; b.dataset.id = r.id; puestos.set(r.id, b); botones.append(b); }
        const f = `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.w)},${Math.round(r.h)},${r.etiqueta},${r.puesta},${r.apagado}`; if (b.firma === f) continue; b.firma = f; b.style.transform = `translate(${Math.round(r.x)}px,${Math.round(r.y)}px)`; b.style.width = Math.round(r.w) + 'px'; b.style.height = Math.round(r.h) + 'px'; b.style.zIndex = r.id.startsWith('meta') ? 1 : 2; b.setAttribute('aria-label', r.etiqueta); if (r.puesta !== undefined) b.setAttribute('aria-pressed', String(!!r.puesta)); b.disabled = !!r.apagado; }
      for (const [id, b] of puestos) if (!vivos.has(id)) { b.remove(); puestos.delete(id); }
    }
    botones.addEventListener('click', e => { const b = e.target.closest?.('button'); if (!b || b.disabled) return; sonido.abre(); juego.toca(b.dataset.id); const q = juego.estado; const t = juego.modo === 'accion' ? `Turno ${q.turno}: empieza el combate` : ''; if (t) voz.textContent = t; });
    function vuelta(now) { if (!roto) win.requestAnimationFrame(vuelta); const dt = antes ? (now - antes) / 1000 : 0; antes = now; try { juego.cuadro(now, dt); acomoda(); } catch (e) { falla('Algo falló. Vuelve a abrir la página', e); } }
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); falla('El teléfono soltó el 3D. Vuelve a abrir la página'); }); win.addEventListener('resize', mide); mide();
    const letra = doc.fonts?.load ? doc.fonts.load('20px "Bebas Kai"').catch(() => {}) : null;
    const listo = Promise.resolve(letra).then(() => juego.empieza((n, de) => { avance.max = de; avance.value = n; pelear.textContent = `Vistiendo a los personajes: ${n} de ${de}`; })).then(() => { mide(); pelear.textContent = 'Pelear'; pelear.disabled = false; avance.hidden = true; botones.inert = true; win.requestAnimationFrame(vuelta); }, e => falla('No se pudo cargar. Vuelve a abrir la página', e));
    pelear.addEventListener('click', () => { sonido.abre(); $('portada').hidden = true; botones.inert = false; });
    return {juego, listo, vuelta, mide};
  }
  return {abre};
});
