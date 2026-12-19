/* Blakpine Wood — botón del editor «Generar aldea»: crea un mapa nuevo con FHVillageGen. */
(function (win) {
  'use strict';
  const doc = win.document;
  function open() {
    const G = win.FHVillageGen;
    if (!G || typeof win.importProject !== 'function') return;
    const seed = win.prompt('Semilla de la aldea (la misma semilla repite la misma aldea):', 'aldea-' + Math.floor(Math.random() * 1e6));
    if (seed == null) return;
    const houses = Number(win.prompt('Número de casas (2–10). Además siempre hay taberna, herrería, taller de artífices, granero y cuartel:', '6'));
    if (!Number.isFinite(houses)) return;
    if (!win.confirm('Se reemplazará el mapa actual por la aldea generada. Guarda antes si quieres conservarlo. ¿Continuar?')) return;
    const map = G.generate({seed: seed.trim() || 'aldea-1', houses});
    win.importProject(map);
    try { win.toast?.(map.notes); } catch (_) {}
  }
  function install() {
    if (typeof win.importProject !== 'function' || doc.getElementById('fhVillageBtn')) return;
    const b = doc.createElement('button');
    b.type = 'button'; b.id = 'fhVillageBtn'; b.textContent = '🏘 Generar aldea';
    b.title = 'Mapa procedural: claro en el bosque, plaza, calles, casas, oficios, gremios, campos, guardias y pobladores.';
    b.onclick = open;
    const anchor = doc.getElementById('fhDmLinksBtn') || doc.getElementById('roomsBtn');
    if (anchor) anchor.after(b); else doc.body.append(b);
  }
  if (doc.getElementById('fields')) { if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', install); else install(); }
  win.FHVillageEditor = Object.freeze({open});
})(window);
