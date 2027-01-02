/* Lumen · vigila que el juego arranque. Recién subida una versión, el servidor puede dar por unos minutos archivos viejos y nuevos revueltos: falta uno, o no se entienden, y la pantalla se queda en negro.
 * Si eso pasa avisa, pide otra vez cada archivo sin la copia guardada y vuelve a abrir. A lo más tres veces; después deja el botón a la mano. No toca nada de lo guardado.
 * data-espera: segundos para ver el primer cuadro; sin él solo cuida que no falte un archivo (las páginas que esperan a que la gente elija). */
(function () {
  'use strict';
  var KEY = 'lumen.arranque', yo = document.currentScript, espera = Number(yo && yo.getAttribute('data-espera')) || 0, falta = false, desde = 0, hecho = false, reloj = 0;
  function lee() { try { var v = JSON.parse(sessionStorage.getItem(KEY)); return v && Date.now() - v.t < 600000 ? v : {n: 0, t: Date.now()}; } catch (e) { return {n: 3, t: 0}; } }
  function guarda(v) { try { if (v) sessionStorage.setItem(KEY, JSON.stringify(v)); else sessionStorage.removeItem(KEY); return true; } catch (e) { return false; } }
  function vivo() { var q = window.FHMundo; return !!(q && q.view && q.view.state && q.view.state.drawn > 0); }
  function letrero(html) { var w = document.querySelector('.m-wait'); if (!w) { w = document.createElement('p'); w.className = 'm-wait'; w.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-content:center;margin:0;padding:24px;text-align:center;background:#14100c;color:#f4d493'; document.body.appendChild(w); } w.setAttribute('role', 'status'); w.innerHTML = html; }
  function otra() { var l = [].map.call(document.querySelectorAll('script[src]'), function (s) { return s.src; }).filter(function (u) { return u.indexOf(location.origin) === 0; }), fin = function () { location.reload(); }; Promise.all([location.href].concat(l).map(function (u) { return fetch(u, {cache: 'reload'}).catch(function () {}); })).then(fin, fin); }
  function repara() {
    if (hecho) return; hecho = true; clearInterval(reloj); var v = lee(); v.n++; if (v.n > 3 || !guarda(v)) { guarda(null); letrero('Lumen no pudo abrir. <a href="">Intentar otra vez</a>'); return; }
    letrero('Lumen se está actualizando. Vuelve a abrir sola en unos segundos.'); setTimeout(otra, v.n * 4000);
  }
  window.addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'SCRIPT' && t.src && t.src.indexOf(location.origin) === 0) falta = true; }, true);
  window.addEventListener('load', function () { if (falta) return repara(); if (!espera) return; desde = 0; reloj = setInterval(function () { if (vivo()) { clearInterval(reloj); guarda(null); return; } if (!document.hidden && ++desde >= espera) repara(); }, 1000); });
})();
