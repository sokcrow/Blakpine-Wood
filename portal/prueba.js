// Solo en la página privada de prueba: guarda en el aparato, no toca Firebase y deja ver la página desde los dos lados.
import {localData, NUMBERS} from './datos-prueba.js';
import {showNumber} from './number-model.js';
let data; window.LUMEN_DATOS = async () => data ||= localData();
const bar = document.createElement('aside'); bar.className = 'prueba';
bar.innerHTML = '<p><strong>Página de prueba.</strong> <span>Sin Firebase y con compañeros de mentira: lo que hagas se queda en este aparato.</span></p><div role="group" aria-label="Ver la página como"><button type="button" data-ver="">Recién llegado</button><button type="button" data-ver="mara">Quien dirige</button><button type="button" data-ver="iker">Jugador</button></div>';
document.body.prepend(bar); const line = bar.querySelector('span'), base = line.textContent;
const mark = () => { const me = data?.session.me?.uid || ''; for (const b of bar.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.ver === me)); line.textContent = me ? base : `Con ${showNumber(NUMBERS.entra)} entras, con ${showNumber(NUMBERS.espera)} esperas a quien dirige y con ${showNumber(NUMBERS.falla)} ves qué pasa si falla.`; };
bar.addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return; await window.LUMEN_DATOS(); if (b.dataset.ver) await data.as(b.dataset.ver); else await data.start(); location.hash = b.dataset.ver ? 'partidas' : 'inicio'; mark(); });
// El editor completo no viene en esta página.
document.addEventListener('click', e => { const a = e.target.closest?.('a[href*="editor=1"]'); if (!a) return; e.preventDefault(); line.textContent = 'El editor de mapas no viene en esta prueba; no cambió.'; scrollTo({top: 0}); }, true);
await window.LUMEN_DATOS(); data.session.watch(mark); mark();
await import('./app.js');
