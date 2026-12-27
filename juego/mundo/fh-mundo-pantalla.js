/* La pantalla en el celular: siempre acostada y completa, sin preguntar nada.
 * El mapa vive en un marco (lo pone portal/, o pantalla.html si se abre suelto). Con el toque que entra al mapa se pide pantalla completa y se fija a lo ancho;
 * donde el navegador no deja (iPhone, la página de prueba), el marco se dibuja girado: así los toques, el mando y las medidas del juego salen bien sin tocar el motor.
 * En computadora no hace nada. */
(function () {
  'use strict';
  if (!matchMedia('(pointer:coarse)').matches) return;
  var frame = null; try { frame = window.frameElement; } catch (e) { /* marco de otra dirección */ }
  if (!frame) { if (window.stop) window.stop(); location.replace(new URL('pantalla.html', document.baseURI).href + location.search + location.hash); return; }
  var P = frame.ownerDocument.defaultView, D = P.document, root = document.documentElement, KEEP = 'lumen.pantalla', off = new AbortController(), on = {signal: off.signal}, wide = 0, field = null, sheet = null, asking = false, want = true;
  try { want = localStorage.getItem(KEEP) !== 'no'; } catch (e) { /* sin almacén */ }
  // Cuánto se come la cámara del celular en cada orilla: dentro del marco no se sabe, se mide afuera.
  var gauge = D.createElement('i'), G = gauge.style; G.position = 'fixed'; G.visibility = 'hidden'; G.pointerEvents = 'none'; ['Top', 'Right', 'Bottom', 'Left'].forEach(function (k) { G['padding' + k] = 'env(safe-area-inset-' + k.toLowerCase() + ',0px)'; }); D.body.append(gauge);

  function fit() {
    var w = P.innerWidth, h = P.innerHeight, s = frame.style; if (field && w === wide) return; wide = w; // al salir el teclado la ventana se achica: eso no es girar
    var tall = h > w, c = P.getComputedStyle(gauge), cut = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'].map(function (k) { return c[k] || '0px'; });
    s.position = 'fixed'; s.left = s.top = '0'; s.right = s.bottom = 'auto'; s.maxWidth = s.maxHeight = 'none'; s.width = (tall ? h : w) + 'px'; s.height = (tall ? w : h) + 'px'; s.transformOrigin = '0 0'; s.transform = tall ? 'translateX(' + w + 'px) rotate(90deg)' : 'none';
    if (tall) cut = [cut[1], cut[2], cut[3], cut[0]]; ['a', 'd', 'b', 'i'].forEach(function (k, i) { root.style.setProperty('--corte-' + k, cut[i]); }); root.classList.toggle('girada', tall);
  }
  function lock() { try { var o = P.screen.orientation, p = o && o.lock && o.lock('landscape'); if (p) p.catch(function () { /* aquí no se deja: queda girada */ }); } catch (e) { /* igual */ } }
  function full() { return D.fullscreenElement || D.webkitFullscreenElement || null; }
  function ask() {
    if (!want || asking || field) return; if (full()) return lock(); var el = D.documentElement, go = el.requestFullscreen || el.webkitRequestFullscreen; if (!go) return lock(); asking = true;
    var done = function () { asking = false; }, p; try { p = go.call(el, {navigationUI: 'hide'}); } catch (e) { done(); return; } if (p && p.then) p.then(function () { done(); lock(); fit(); }, done); else done();
  }
  function free() { try { var o = P.screen.orientation; if (o && o.unlock) o.unlock(); } catch (e) { /* nada que soltar */ } try { if (full()) { var p = (D.exitFullscreen || D.webkitExitFullscreen).call(D); if (p && p.catch) p.catch(function () { /* ya había salido */ }); } } catch (e) { /* igual */ } }

  /* Escribir: el teclado sale parado y tapa medio mapa, así que lo que se escribe va en un renglón derecho, arriba de todo. */
  function write(f) {
    if (field) return; field = f; var long = f.tagName === 'TEXTAREA', box = D.createElement('div'), page = D.createElement('label'), name = D.createElement('span'), i = D.createElement(long ? 'textarea' : 'input'), ok = D.createElement('button'), css = function (n, o) { for (var k in o) n.style[k] = o[k]; };
    name.textContent = f.getAttribute('aria-label') || f.closest('label') && f.closest('label').firstChild.textContent || f.placeholder || 'Escribe'; ok.type = 'button'; ok.textContent = 'Listo'; i.value = f.value; if (f.maxLength > 0) i.maxLength = f.maxLength; i.placeholder = f.placeholder; i.autocomplete = 'off'; i.enterKeyHint = 'done'; if (long) i.rows = 4;
    css(box, {position: 'fixed', inset: '0', zIndex: '2147483000', background: '#0b0907d9', display: 'block'}); css(page, {display: 'grid', gridTemplateColumns: '1fr auto', gap: '8px 12px', alignItems: 'end', boxSizing: 'border-box', padding: 'calc(env(safe-area-inset-top,0px) + 16px) max(18px,env(safe-area-inset-right,0px)) 20px max(18px,env(safe-area-inset-left,0px))', background: 'linear-gradient(200deg,#f3e1b8,#ead4a4 45%,#d8bb82)', color: '#1d130b', font: '800 18px/1.3 "Alegreya Sans",system-ui,sans-serif', borderBottom: '3px solid #6b4d27'});
    css(name, {gridColumn: '1/-1'}); css(i, {minWidth: '0', width: '100%', minHeight: '50px', boxSizing: 'border-box', padding: long ? '8px 0' : '0', border: '0', borderBottom: '2px solid #1d130b', borderRadius: '0', outline: '0', background: 'none', color: 'inherit', font: '500 21px/1.3 "Alegreya Sans",system-ui,sans-serif', resize: 'none'}); css(ok, {minHeight: '50px', padding: '0 22px', border: '0', borderRadius: '3px', background: '#1d130b', color: '#f4d493', font: '800 18px/1 "Alegreya Sans",system-ui,sans-serif'});
    var close = function () { if (field !== f) return; field = null; sheet = null; box.remove(); f.dispatchEvent(new Event('change', {bubbles: true})); setTimeout(fit, 350); };
    i.oninput = function () { f.value = i.value; f.dispatchEvent(new Event('input', {bubbles: true})); }; i.onkeydown = function (e) { if (e.key === 'Escape' || e.key === 'Enter' && !long) { e.preventDefault(); close(); } }; ok.onclick = close; box.onpointerdown = function (e) { if (e.target === box) { e.preventDefault(); close(); } };
    page.append(name, i, ok); box.append(page); D.body.append(box); sheet = box; i.focus({preventScroll: true}); if (!long) i.select();
  }
  function text(n) { return n && n.matches && n.matches('input[type=text],input:not([type]),textarea') ? n : null; }
  document.addEventListener('focusin', function (e) { var f = text(e.target); if (f) { f.blur(); write(f); } }, on);

  // Cualquier toque sirve para volver a la pantalla completa: si se perdió al cambiar de app o con el gesto de regresar, el siguiente la recupera.
  ['pointerup', 'click'].forEach(function (k) { document.addEventListener(k, function (e) { if (e.isTrusted) ask(); }, {capture: true, signal: off.signal}); });
  P.addEventListener('resize', fit, on); P.addEventListener('orientationchange', function () { setTimeout(fit, 60); }, on); D.addEventListener('fullscreenchange', function () { setTimeout(fit, 60); }, on); D.addEventListener('visibilitychange', function () { if (!D.hidden) { if (full()) lock(); fit(); } }, on);
  // Al cerrarse el mapa la página vuelve a su tamaño. El marco ya se está yendo, así que la salida queda encargada a la ventana de afuera.
  window.addEventListener('pagehide', function () { try { var out = D.exitFullscreen || D.webkitExitFullscreen; if (full() && out) P.setTimeout(out.bind(D), 0); } catch (e) { /* igual */ } free(); off.abort(); gauge.remove(); if (sheet) sheet.remove(); });
  window.FHPantalla = {get puede() { return !!(D.fullscreenEnabled || D.webkitFullscreenEnabled); }, get completa() { return want; }, set completa(v) { want = !!v; try { localStorage.setItem(KEEP, want ? 'si' : 'no'); } catch (e) { /* dura lo que la visita */ } if (want) ask(); else free(); }, salir: free};
  // Se llega aquí con un toque en «Entrar al mapa»: ese mismo toque alcanza.
  fit(); if (P.navigator.userActivation && P.navigator.userActivation.isActive) ask();
})();
