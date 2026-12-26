/* Entrar al mapa desde una partida de Lumen (portal/). No cambia el motor: solo decide mapa, personaje, sala y de quién es lo guardado.
 * El portal deja en su ventana `lumenMesa` = {id, map, place, room, hero, choose, onHero, onExit}. Sin él, la página se juega sola con ?mapa=. */
(function () {
  'use strict';
  var J = window.FHMundoJuntos, G = window.FHMundoJuego, PT = window.FHMundoPartida, C = window.FHMundoCreador, q = new URLSearchParams(location.search), $ = function (s) { return document.querySelector(s); };
  var host = null; try { host = window.parent !== window && window.parent.lumenMesa || null; } catch (e) { /* otra dirección: se usa lo de la página */ }
  var PLACES = {odhar: 'Beinn Odhar', villa: 'Vado del Sauce', puerto: 'Puerto costero'}, map = (host && host.map) || q.get('mapa'); if (!PLACES[map]) map = 'odhar';
  var id = (host && host.id) || q.get('partida') || 'solo', box = $('.mesa-entrada'), list = $('.mesa-elenco'), line = $('.mesa-sala'), go = $('.mesa-entrar'), buttons = [], started = false, front = -1;
  function leave() { try { if (window.FHMundo && window.FHMundo.live) window.FHMundo.stop(); } catch (e) { /* ya estaba cerrado */ } if (host) host.onExit(); else if (window.parent !== window) window.parent.postMessage({type: 'LUMEN_SALIR'}, '*'); else location.href = new URL('../../portal/index.html', document.baseURI).href; }

  // Cada partida guarda lo suyo en este aparato. El elenco y lo que ya se aprendió de los botones son de la persona, no de la partida.
  var NOW = 'mesa.actual', BOX = 'mesa.guardado.', OWN = ['lumen.heroes', 'lumen.sabe'];
  try {
    var last = localStorage.getItem(NOW) || 'solo';
    if (last !== id) {
      var kept = OWN.map(function (k) { return localStorage.getItem(k); }), before = JSON.stringify(PT.pack(localStorage).data), next = {}; try { next = JSON.parse(localStorage.getItem(BOX + id)) || {}; } catch (e) { /* sin guardado previo */ }
      localStorage.setItem(BOX + last, before);
      if (PT.load(localStorage, next)) { localStorage.setItem(NOW, id); localStorage.removeItem(BOX + id); OWN.forEach(function (k, i) { if (kept[i] !== null) localStorage.setItem(k, kept[i]); }); }
    }
  } catch (e) { /* sin almacén, la partida dura lo que la visita */ }

  var room = host ? host.room : window.claude && window.claude.use ? window.claude.use('room') : null, alone = !room, party = alone ? {mates: new Map(), linked: false, dead: true} : J.open(J.later(room));
  $('#mesa-lugar').textContent = PLACES[map]; document.title = PLACES[map] + ' · Lumen'; $('.mesa-volver').onclick = leave;
  // El motor trae su propio «Salir a Lumen», que lleva al editor: aquí regresa a la mesa.
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.m-panel button'); if (b && /^Salir a Lumen$/.test(b.textContent.trim())) { e.preventDefault(); e.stopImmediatePropagation(); leave(); } }, true);

  var old = null; try { old = JSON.parse(localStorage.getItem(G.KEY) || 'null'); } catch (e) { /* se elige de nuevo */ }
  var own = []; try { own = JSON.parse(localStorage.getItem('lumen.heroes') || '[]').filter(function (h) { return h && typeof h.name === 'string'; }); } catch (e) { own = []; }
  var heroes = [], add = function (h) { if (h && h.name && !heroes.some(function (o) { return o.name === h.name; })) heroes.push(h); };
  add(host && host.hero); add(old); own.forEach(add); G.READY.forEach(add); C.made().map(C.hero).forEach(add);
  heroes.forEach(function (h, i) { var b = document.createElement('button'), n = document.createElement('strong'), s = document.createElement('small'); b.type = 'button'; n.textContent = h.name; s.textContent = h.job || ''; b.append(n, s); b.onclick = function () { if (i === front) enter(h); else center(i); }; b.onfocus = function () { if (i !== front && b.matches(':focus-visible')) center(i); }; list.append(b); buttons.push([b, h, s]); });
  /* La ruleta: el giro es el desplazamiento normal del navegador, que ya sabe de dedos, inercia y teclado. Aquí solo se curva lo que no está en medio. */
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches, ROW = 92, due = 0;
  function center(i) { list.scrollTo({top: i * ROW, behavior: calm ? 'auto' : 'smooth'}); }
  function turn() {
    due = 0; var at = list.scrollTop / ROW, now = Math.max(0, Math.min(buttons.length - 1, Math.round(at)));
    buttons.forEach(function (v, i) { var d = i - at, a = Math.min(3, Math.abs(d)); v[0].style.transform = calm ? '' : 'translateY(' + (-d * a * 5).toFixed(1) + 'px) rotateX(' + (Math.max(-3, Math.min(3, d)) * -24).toFixed(1) + 'deg) scale(' + (1 - a * .12).toFixed(3) + ')'; v[0].style.opacity = Math.max(.12, 1 - a * .42).toFixed(2); });
    if (now !== front) { if (front >= 0 && navigator.vibrate && !calm && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(5); front = now; go.textContent = 'Entrar con ' + heroes[front].name; }
  }
  list.addEventListener('scroll', function () { if (!due) due = requestAnimationFrame(turn); }, {passive: true}); go.onclick = function () { enter(heroes[front]); }; turn();
  function show() {
    if (started) return; var names = []; party.mates.forEach(function (m) { if (m.ficha) names.push(m.ficha.name); });
    line.textContent = alone || party.dead ? 'Juegas por tu cuenta.' : !party.linked ? 'Buscando a tu grupo…' : names.length ? 'Ya están adentro: ' + names.join(', ') + '.' : party.mates.size ? 'Alguien más está eligiendo personaje.' : 'Todavía no hay nadie más en el mapa.';
    buttons.forEach(function (v) { var taken = names.indexOf(v[1].name) >= 0; v[0].classList.toggle('ocupado', taken); v[2].textContent = (v[1].job || '') + (taken ? ' · ya lo trae alguien' : ''); });
  }
  party.onchange = show; show();
  function enter(h) {
    if (started) return; started = true; if (host && host.onHero) host.onHero(h);
    try { localStorage.setItem(G.KEY, JSON.stringify(h)); localStorage.setItem('lumen.mundo.lugar', map); } catch (e) { /* se juega igual */ }
    var url = new URL(location.href); url.searchParams.set('mapa', map); history.replaceState(history.state, '', url.href);
    buttons.forEach(function (v) { v[0].disabled = true; }); go.disabled = true; box.classList.add('entrando'); line.textContent = 'Abriendo ' + PLACES[map] + '…';
    // Un respiro para que se alcance a pintar el aviso antes de armar el mapa.
    setTimeout(function () { try { window.FHMundo = G.start({who: h}); reveal(); } catch (error) { console.error('[Lumen mesa]', error); started = false; box.classList.remove('entrando'); buttons.forEach(function (v) { v[0].disabled = false; }); go.disabled = false; line.textContent = 'No se pudo abrir el mapa en este aparato. Cierra otras pestañas y vuelve a tocar tu personaje.'; } }, 80);
  }
  // La portada del lugar se queda hasta que el mapa ya tiene a quién enseñar: nada de pantalla negra.
  function reveal() {
    var since = Date.now(), t = setInterval(function () { if (!(window.FHMundo && window.FHMundo.me) && Date.now() - since < 40000) return; clearInterval(t); requestAnimationFrame(function () { requestAnimationFrame(function () { box.remove(); }); }); }, 120);
    var out = document.createElement('button'); out.type = 'button'; out.className = 'mesa-salir'; out.textContent = 'Mesa'; out.setAttribute('aria-label', 'Volver a la mesa'); out.onclick = leave; document.getElementById('mundo').append(out);
  }
  box.dataset.lugar = map;
  if (host && host.hero && !host.choose) enter(host.hero);
})();
