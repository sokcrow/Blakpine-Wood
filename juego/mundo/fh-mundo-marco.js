/* Lumen · mundo sin cuadrícula — el marco de la pantalla: íconos, avisos, estados y pestañas.
 * Regla de la casa: la pantalla es del mundo. Un botón es un ícono; un aviso es uno solo, corto y se va; lo largo queda en el registro. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoMarco = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // Trazos de 24×24.
  const DRAW = {
    recoge: 'M4 20h16M7 20v-5h10v5M12 3v8M8.500 7.500L12 11l3.500-3.500',
    bolsa: 'M5 9h14l1 12H4zM8.500 9V7a3.500 3.500 0 0 1 7 0v2M9 13a3 3 0 0 0 6 0',
    salto: 'M13 4.5a1.8 1.8 0 1 0 .1 0M11 9l-4 2-2-2M11 9l4 1 3-2M11 9l-1 5 4 2 1 4M10 14l-4 3M4 21h4', puerta: 'M6 21V4l9-1v18zM15 5h3v16M3 21h18M12 12v1.5', ventana: 'M5 4h14v16H5zM12 4v16M5 12h14', subir: 'M5 21h4v-4h4v-4h4V9h3M8 10l-3-3m0 0L2 10m3-3v7', trepar: 'M7 3v18M17 3v18M7 7h10M7 12h10M7 17h10', bajar: 'M12 4v13M6 12l6 6 6-6M5 21h14', pared: 'M4 20V6h16v14zM4 11h16M4 15.500h16M10 6v5M15 11v4.500M9 15.500V20',
    caballo: 'M4 20v-6l3-3 4-1 2-5 2-2 1 5 4 4-2 3-4-1-2 3v3M4 17h7M6 20v2M12 20v2', pie: 'M12 3.500a2 2 0 1 0 .1 0M12 8v7M12 10l-4 3M12 10l4 3M12 15l-3 6M12 15l3 6', agacha: 'M14 5a2 2 0 1 0 .1 0M13 9.500l-5 3 5 3.500-3 5M13 16l5 1v4M11 11l5 2M4 21h16', pecho: 'M19 11a2 2 0 1 0 .1 0M16 15H7l-4 2M12 15l3 3h4M7 15l-2-3M2 20.500h20', asoma: 'M9 3v18M3 3h6M3 21h6M12 12s2.500-4 5-4 5 4 5 4-2.500 4-5 4-5-4-5-4M17 11.200v1.600', pasar: 'M4 3v18M20 3v18M12 5a1.600 1.600 0 1 0 .1 0M12 9v6l-2 5M12 15l2 5', mano: 'M8 12V6a1.300 1.300 0 0 1 2.600 0V4.500a1.300 1.300 0 0 1 2.600 0V6a1.300 1.300 0 0 1 2.600 0v2a1.300 1.300 0 0 1 2.600 0v6c0 4-2.500 7-6 7-3 0-4.500-1.500-6-4l-2.300-4c-.6-1.400 1-2.300 2-1.200z',
    habla: 'M4 5h16v11h-9l-4 4v-4H4zM8 9h8M8 12h5', silla: 'M7 3v18M7 13h10v8M7 5h2v5H7', cama: 'M3 6v13M3 15h18v4M21 15v-2c0-2-1-3-3-3h-8v5M6.500 10.500a1.500 1.500 0 1 0 .1 0', llave: 'M8 8a4 4 0 1 0 .1 0M11 12h10M18 12v4M15 12v3', agua: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11zM9.500 14a2.500 2.500 0 0 0 2.500 2.500', nada: 'M2 17c2-2 4-2 6 0s4 2 6 0 4-2 6 0M15 7a2 2 0 1 0 .1 0M4 13l5-4 3 1 3 4', flota: 'M2 19c2-2 4-2 6 0s4 2 6 0 4-2 6 0M12 15V4M7 9l5-5 5 5', hunde: 'M2 5c2-2 4-2 6 0s4 2 6 0 4-2 6 0M12 9v11M7 15l5 5 5-5',
    espada: 'M20 3l-9 11M20 3l-1 5-7 7M20 3l-5 1-6 7M7 11l6 6M10 14l-6 6M3 19l2 2', funda: 'M14 9l5 0M15 6l3 0M16.500 6V3M14 9L6 20l3 1.500 10-12.500M12 12l3 2.500', foco: 'M9 21L15 9M15 3l1.500 3.500L20 8l-3.500 1.500L15 13l-1.500-3.500L10 8l3.500-1.500z', escudo: 'M12 2.500l8 3v6c0 5-3.500 8-8 10-4.500-2-8-5-8-10v-6z', armadura: 'M8 3l-4 3 1 5h2v9h10v-9h2l1-5-4-3c-1 2-7 2-8 0zM12 7v13M7 14h10', ropa: 'M8 3L3 7l2 4 2-1v11h10V10l2 1 2-4-5-4c-1 2.500-7 2.500-8 0z',
    farol: 'M9 8h6l1.500 11h-9zM8 5h8l-1 3H9zM12 5V2.500M12 11c1.500 2 1.500 4 0 5-1.500-1-1.500-3 0-5M7 21.500h10', fogata: 'M12 3c1 4 5 5 5 9.500a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 2 1.500 2 2 2 .5-3-.5-5 1-7.500M4 21l16-3M4 18l16 3', reloj: 'M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9', dado: 'M12 2l8.700 5v10L12 22l-8.700-5V7zM12 2L7 9h10zM7 9l5 8 5-8M3.300 7L7 9M20.700 7L17 9M3.300 17L12 17l8.700 0M12 17v5', libro: 'M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2zM12 6v14', ajustes: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4', mapa: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14', comida: 'M6 3v6c0 2 4 2 4 0V3M8 3v18M17 21v-8c-3 0-3-10 0-10z', herramienta: 'M14 6l4 4M12 4c3-2 7-1 9 3l-3-.500-2.500 2.500L20 14M13 9L3 19l2 2L15 11', cerrar: 'M6 6l12 12M18 6L6 18',
    sol: 'M12 8a4 4 0 1 0 .1 0M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300L19 19M19 5l-1.700 1.700M6.700 17.300L5 19', luna: 'M19 14.500A8 8 0 1 1 10 4a6.500 6.500 0 0 0 9 10.500z', nube: 'M7 18a4.500 4.500 0 0 1 0-9 6 6 0 0 1 11 2 3.500 3.500 0 0 1 0 7z', lluvia: 'M7 14a4 4 0 0 1 0-8 5.500 5.500 0 0 1 10.500 2 3 3 0 0 1 0 6zM8 17l-1 4M13 17l-1 4M18 17l-1 4', tormenta: 'M7 13a4 4 0 0 1 0-8 5.500 5.500 0 0 1 10.500 2 3 3 0 0 1 0 6M13 11l-3 5h4l-3 6', nieve: 'M12 3v18M4 7.500l16 9M20 7.500l-16 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500', niebla: 'M4 8h13M7 12h13M3 16h13M9 20h10',
    ojo: 'M2 12s4-6.500 10-6.500S22 12 22 12s-4 6.500-10 6.500S2 12 2 12zM12 9a3 3 0 1 0 .1 0', oculto: 'M2 12s4-6.500 10-6.500c2 0 3.800.700 5.300 1.700M22 12s-4 6.500-10 6.500c-2 0-3.800-.700-5.300-1.700M4 20L20 4', sueno: 'M4 6h6l-6 7h6M13 11h7l-7 8h7', peligro: 'M12 3l10 18H2zM12 10v5M12 17.500v1', peso: 'M4 8h16M4 8l-1 9M20 8l1 9M12 8v13M8 21h8M12 4a2 2 0 1 0 .1 0',
    fuego: 'M12 2c1 5 6 6 6 12a6 6 0 0 1-12 0c0-3 1.500-4 2.500-6 .5 2 1.500 3 2.500 3 1-3-1-5 1-9z', frio: 'M12 2v20M3.500 7l17 10M20.500 7l-17 10M12 6l-2.500-2.500M12 6l2.500-2.500M12 18l-2.500 2.500M12 18l2.500 2.500', rayo: 'M13 2L5 13h6l-2 9 10-13h-7z', fuerza: 'M3 19L14 8M8 21l8-8M3 14l7-7M14 8l1-4 5-1-1 5-4 1z', trueno: 'M4 9v6M8 6v12M12 3v18M16 6v12M20 9v6', radiante: 'M12 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2z', acido: 'M9 3h6M10 3v6l-5 9c-1 2 0 3 2 3h10c2 0 3-1 2-3l-5-9V3M8 15h8', veneno: 'M12 3a7 7 0 0 0-7 7c0 3 1.500 4 3 5v3h8v-3c1.500-1 3-2 3-5a7 7 0 0 0-7-7zM9 10v1.500M15 10v1.500M10 18v3M14 18v3', necrotico: 'M7 13V7.500M10 12V4.500M13 12V4M16 12.500V6M7 13l-2.500-2M16 12.500c2 5-1 8.500-5 8.500-3 0-5-2-6.500-6', psiquico: 'M12 12a1.500 1.500 0 0 1 3 0 3.500 3.500 0 0 1-7 0 5.500 5.500 0 0 1 11 0 7.500 7.500 0 0 1-15 0', curar: 'M12 20S3 14.500 3 8.500a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 6-9 11.500-9 11.500zM12 9.500v5M9.500 12h5'
  };
  const NS = 'http://www.w3.org/2000/svg';
  function icon(doc, id) { const s = doc.createElementNS(NS, 'svg'), p = doc.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.classList.add('m-ico'); p.setAttribute('d', DRAW[id] || DRAW.mano); s.append(p); return s; }
  // Qué dibujo le toca a cada acción del mundo.
  const ACTS = [[/^(Montar|Liberar caballo)/, 'caballo'], [/^Desmontar/, 'bajar'], [/^Hablar/, 'habla'], [/^Elegir/, 'bolsa'], [/^Recoger/, 'recoge'], [/^Mirar/, 'ojo'], [/llave|cerradura/, 'llave'], [/^Forzar/, 'puerta'], [/^(Abrir|Cerrar|Arrastra)/, 'puerta'], [/ventana/, 'ventana'], [/^Bajar|^Soltarse/, 'bajar'], [/escalera/, 'trepar'], [/^(Escalar|Alcanzar)/, 'pared'], [/^(Trepar|Subir)/, 'subir'], [/^Pecho/, 'pecho'], [/^Pasar/, 'pasar'], [/^Levantarse/, 'pie'], [/^Sentarse/, 'silla'], [/^Acostarse/, 'cama'], [/^Sumergirse/, 'hunde'], [/flote|^Salir/, 'flota'], [/^Saltar/, 'salto']];
  const forAct = act => (ACTS.find(([r]) => r.test(act || '')) || [0, 'mano'])[1];
  const WORDS = [[/llave$/, 'Llave'], [/cerradura/, 'Ganzúa'], [/^Pecho/, 'Al suelo']], word = act => (WORDS.find(([r]) => r.test(act)) || [0, String(act || '').split(' ')[0]])[1];
  const forSky = (v = {}) => /tormenta/i.test(v.name) ? 'tormenta' : /nieve|nev/i.test(v.name) ? 'nieve' : /lluvia|llov|llovizna/i.test(v.name) ? 'lluvia' : /niebla/i.test(v.name) ? 'niebla' : /nubl|nub/i.test(v.name) ? 'nube' : v.night > .5 ? 'luna' : 'sol';

  /* Avisos. Se ve uno a la vez y solo si importa ahora: tono 'bad', 'good' o 'ya' (respuesta a lo que tocaste).
     Sin tono va directo al registro. more: {short: lo que cabe en la franja, die: {n, dc, ok}}. */
  const SHOWN = new Set(['bad', 'good', 'ya']);
  function plan(text, tone = '', {short = '', die = null, quiet = false} = {}) { const line = short || String(text); return {show: !quiet && (!!die || SHOWN.has(tone)), line: die && !short ? '' : line, secs: die ? 2.2 : Math.min(3.4, 1.6 + line.length * .028)}; }
  function teller({doc, note, now = () => Date.now(), timer = setTimeout, clock = () => ''}) {
    const log = []; let turn = 0;
    function say(text, tone = '', more = {}) {
      const last = log[log.length - 1], t = now(); if (last && last.text === text && t - last.at < 2500) return; log.push({text, tone, at: t, hour: clock()}); if (log.length > 60) log.shift();
      const p = plan(text, tone, more); if (!p.show) return; const n = doc.createElement('p'), mine = ++turn; n.className = tone; if (more.die) { const d = doc.createElement('b'); d.className = 'm-die ' + (more.die.ok ? 'good' : 'bad'); d.append(icon(doc, 'dado')); const v = doc.createElement('span'); v.textContent = more.die.n; d.append(v); n.append(d); const s = doc.createElement('small'); s.textContent = (more.die.versus || 'CD') + ' ' + more.die.dc; n.append(s); }
      if (p.line) n.append(p.line); n.setAttribute('aria-label', text); note.replaceChildren(n); timer(() => { if (turn === mine) n.remove(); }, p.secs * 1000);
    }
    return {say, log};
  }
  // Un botón con dibujo: el nombre queda para lectores de pantalla y al pasar el ratón.
  function face(doc, b, id, name, key) { const now = id + '|' + name; if (b.dataset.face === now) return; b.dataset.face = now; b.replaceChildren(icon(doc, id)); b.setAttribute('aria-label', name); b.title = name; if (key) b.dataset.key = key; }
  // Los estados, como en una mesa: fichas chicas junto al retrato.
  function states(doc, box, list) {
    const sig = list.map(s => [s.id, s.badge || '', s.tone || '', s.text].join('·')).join('|'); if (box.dataset.sig === sig) return; box.dataset.sig = sig; box.hidden = !list.length; box.setAttribute('aria-label', 'Estado: ' + list.map(s => s.text).join('. '));
    box.replaceChildren(...list.map(s => { const n = doc.createElement('span'); n.className = s.tone || ''; n.title = s.text; n.append(icon(doc, s.id)); if (s.badge) { const b = doc.createElement('b'); b.textContent = s.badge; n.append(b); } return n; }));
  }
  // Pestañas de un panel: se ve una hoja a la vez.
  function tabs(doc, list, start, moved = () => {}) {
    const bar = doc.createElement('div'), box = doc.createElement('div'); bar.className = 'm-tabs'; box.className = 'm-page'; bar.setAttribute('role', 'tablist');
    const open = id => { for (const b of bar.children) b.setAttribute('aria-selected', String(b.dataset.id === id)); const t = list.find(t => t.id === id) || list[0]; box.replaceChildren(...t.nodes()); box.scrollTop = 0; moved(t.id); };
    for (const t of list) { const b = doc.createElement('button'); b.type = 'button'; b.dataset.id = t.id; b.setAttribute('role', 'tab'); b.setAttribute('aria-label', t.name); b.title = t.name; b.append(icon(doc, t.icon)); const s = doc.createElement('small'); s.textContent = t.name; b.append(s); b.onclick = () => open(t.id); bar.append(b); } open(list.some(t => t.id === start) ? start : list[0].id); return {bar, box, open};
  }
  return {DRAW, icon, forAct, forSky, word, plan, teller, face, states, tabs};
});
