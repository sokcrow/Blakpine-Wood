/* Moon System en 3D: la página. Abre el combate, mide la pantalla, pone botones de verdad sobre lo pintado y lleva el reloj. */
(function (root, factory) { 'use strict'; const api = Object.freeze(factory(root)); if (typeof module === 'object' && module.exports) module.exports = api; root.FHMoonPagina = api; if (root.document?.getElementById('mesa')) api.abre({cuarto: root.claude?.use ? root.claude.use('room') : null}); })(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  function abre({cuarto = null, doc = root.document, win = root, renderer, clase, semilla, lienzo = doc.getElementById('tablero'), canvas = doc.getElementById('mundo')}) {
    const $ = id => doc.getElementById(id), lugares = [...doc.querySelectorAll('#lugares button')], carga = $('carga'), avance = $('avance'), botones = $('botones'), voz = $('voz'), puestos = new Map(), sonido = root.FHMoonSonido.create({win}), textos = new Map(lugares.map(b => [b, b.querySelector('span').textContent])); let juego = null, antes = 0, roto = false, room = null, dentro = false, cargado = false;
    const falla = (texto, e) => { roto = true; if (e) console.error('[Moon]', e); $('portada').hidden = false; carga.hidden = false; carga.textContent = texto; for (const b of lugares) b.disabled = true; avance.hidden = true; };
    try { juego = root.FHMoonJuego.create({THREE: root.THREE, canvas, renderer, clase, lienzo, doc, win, sonido, semilla, quieto: !!win.matchMedia?.('(prefers-reduced-motion: reduce)').matches}); } catch (e) { falla('Este navegador no pudo abrir el 3D', e); return null; }
    const orilla = {}; function mide() { const c = win.getComputedStyle ? win.getComputedStyle($('portada')) : {}, n = k => Math.max(0, (parseFloat(c[k]) || 16) - 16); Object.assign(orilla, {top: n('paddingTop'), right: n('paddingRight'), bottom: n('paddingBottom'), left: n('paddingLeft')}); juego.tam($('mesa').clientWidth || win.innerWidth, $('mesa').clientHeight || win.innerHeight, Math.min(2.5, win.devicePixelRatio || 1), orilla); }
    // Un botón invisible por cada cosa que se puede tocar, siempre donde se ve pintada.
    function acomoda() {
      const R = dentro ? juego.regiones() : [], vivos = new Set(); for (const r of R) { vivos.add(r.id); let b = puestos.get(r.id); if (!b) { b = doc.createElement('button'); b.type = 'button'; b.dataset.id = r.id; puestos.set(r.id, b); botones.append(b); }
        const f = `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.w)},${Math.round(r.h)},${r.etiqueta},${r.puesta},${r.apagado}`; if (b.firma === f) continue; b.firma = f; b.style.transform = `translate(${Math.round(r.x)}px,${Math.round(r.y)}px)`; b.style.width = Math.round(r.w) + 'px'; b.style.height = Math.round(r.h) + 'px'; b.style.zIndex = /^(meta|soy)/.test(r.id) ? 1 : 2; b.setAttribute('aria-label', r.etiqueta); if (r.puesta !== undefined) b.setAttribute('aria-pressed', String(!!r.puesta)); b.disabled = !!r.apagado; }
      for (const [id, b] of puestos) if (!vivos.has(id)) { b.remove(); puestos.delete(id); }
    }
    let dijo = ''; botones.addEventListener('click', e => { const b = e.target.closest?.('button'); if (!b || b.disabled) return; sonido.abre(); juego.toca(b.dataset.id); });
    function vuelta(now) { if (!roto) win.requestAnimationFrame(vuelta); const dt = antes ? (now - antes) / 1000 : 0; antes = now; try { juego.cuadro(now, dt); acomoda(); const t = juego.modo + (juego.estado?.turno || 0); if (dentro && t !== dijo) { dijo = t; voz.textContent = juego.modo === 'accion' ? 'Empieza el choque' : juego.modo === 'fin' ? 'Terminó la pelea' : 'Turno ' + juego.estado.turno; } } catch (e) { falla('Algo falló. Vuelve a abrir la página', e); } }
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); falla('El teléfono soltó el 3D. Vuelve a abrir la página'); }); win.addEventListener('resize', mide); mide();
    // Quién ya está adentro: se ve antes de elegir, para no tomar el mismo personaje.
    function sala() {
      const P = room ? room.peers().filter(p => !p.sameTab && p.kind !== 'agent' && p.presence?.r) : [], de = r => P.some(p => p.presence.r === r); for (const b of lugares) { const o = de(b.dataset.rol); b.classList.toggle('ocupado', o); b.disabled = !cargado || roto || o; b.querySelector('span').textContent = o ? 'Ya lo lleva alguien' : textos.get(b); }
      $('sala').textContent = P.length ? `Hay ${P.length} ${P.length === 1 ? 'persona' : 'personas'} en esta pelea. Los lugares libres van en automático.` : 'Puedes jugar solo: los demás van en automático. Si alguien más abre esta página con su cuenta de Claude, entra a la misma pelea.';
    }
    if (cuarto) Promise.resolve(cuarto).catch(() => null).then(r => { if (!r) return; room = r; r.onPeers(() => { if (!dentro) sala(); }, () => { room = null; sala(); }); if (dentro && juego.mesa) juego.entra(juego.mesa.rol, room); });
    const letra = doc.fonts?.load ? doc.fonts.load('20px "Bebas Kai"').catch(() => {}) : null;
    const listo = Promise.resolve(letra).then(() => juego.empieza((n, de) => { avance.max = de; avance.value = n; carga.textContent = `Vistiendo a los personajes: ${n} de ${de}`; })).then(() => { mide(); cargado = true; carga.hidden = avance.hidden = true; sala(); win.requestAnimationFrame(vuelta); }, e => falla('No se pudo cargar. Vuelve a abrir la página', e));
    for (const b of lugares) b.addEventListener('click', () => { sonido.abre(); dentro = true; $('portada').hidden = true; juego.entra(b.dataset.rol, room); });
    return {juego, listo, vuelta, mide};
  }
  return {abre};
});
