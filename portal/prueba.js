// Solo en la página privada de prueba: guarda en el aparato, no toca Firebase y deja ver la página desde los dos lados.
import {localData} from './datos-prueba.js';
let data; window.LUMEN_DATOS = async () => data ||= localData();
const bar = document.createElement('aside'); bar.className = 'prueba';
bar.innerHTML = '<p><strong>Página de prueba.</strong> <span>No está conectada a Firebase: lo que hagas se queda en este aparato.</span></p><div role="group" aria-label="Ver la página como"><button type="button" data-ver="">Recién llegado</button><button type="button" data-ver="dm">Quien dirige</button><button type="button" data-ver="ju">Jugador</button></div>';
document.body.prepend(bar); const line = bar.querySelector('span'), base = line.textContent;
const mark = () => { const me = data?.session.me?.uid || ''; for (const b of bar.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.ver === me)); line.textContent = me ? base : 'No está conectada a Firebase. Entra con el número 4827 1936 y el nombre que quieras.'; };
bar.addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return; await window.LUMEN_DATOS(); if (b.dataset.ver) data.as(b.dataset.ver); else data.start(); location.hash = b.dataset.ver ? 'partidas' : 'inicio'; mark(); });
// El editor completo no viene en esta página.
document.addEventListener('click', e => { const a = e.target.closest?.('a[href*="editor=1"]'); if (!a) return; e.preventDefault(); line.textContent = 'El editor de mapas no viene en esta prueba; no cambió.'; scrollTo({top: 0}); }, true);
await window.LUMEN_DATOS(); data.session.watch(mark); mark();
await import('./app.js');
