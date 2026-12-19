/* Blakpine Wood — inspector del agua natural: tipo, profundidad y corriente. */
(function (win) {
  'use strict';
  const doc = win.document;
  const items = () => { try { return win.eval('current()').items; } catch (_) { return []; } };
  const selected = () => { try { return win.eval('selection'); } catch (_) { return null; } };
  const commit = () => { try { win.eval('record')(); } catch (_) {} try { win.render(); } catch (_) {} };
  const reopen = () => { try { win.openInspector(); } catch (_) {} };
  const el = (tag, text, cls) => { const e = doc.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
  const DIRS = [['', 'Sin corriente / automática'], ['e', 'Hacia el este →'], ['w', 'Hacia el oeste ←'], ['s', 'Hacia el sur ↓'], ['n', 'Hacia el norte ↑']];
  const VEC = {e: {x: 1, y: 0}, w: {x: -1, y: 0}, s: {x: 0, y: 1}, n: {x: 0, y: -1}};
  function panel(it) {
    const W = win.FHWaterBodies, info = W ? W.normalize(it) : {kind: it.waterKind || 'lake', depthFt: it.depthFt || 5};
    const box = el('section', undefined, 'fh-water-natural');
    box.append(el('b', 'Agua natural'), el('small', 'Hasta 3 ft es agua baja (terreno difícil, te hundes según la profundidad). Más honda: se nada (coste doble sin velocidad de nado) y te hundes hasta media figura. Un camino o suelo encima hace de puente.'));
    const row = (label, input) => { const r = el('label'); r.append(el('span', label), input); box.append(r); };
    const set = (k, v) => { if (v === '' || v == null) delete it[k]; else it[k] = v; commit(); reopen(); };
    const kind = el('select');
    for (const [k, d] of Object.entries(W?.KINDS || {lake: {label: 'Lago'}})) { const o = el('option', d.label); o.value = k; o.selected = info.kind === k; kind.append(o); }
    kind.onchange = () => set('waterKind', kind.value);
    row('Tipo de agua', kind);
    const depth = el('input'); depth.type = 'number'; depth.min = 0.5; depth.max = 60; depth.step = 0.5; depth.value = it.depthFt ?? info.depthFt;
    depth.onchange = () => set('depthFt', Math.max(0.5, Math.min(60, Number(depth.value) || 3)));
    row('Profundidad en el centro (ft)', depth);
    const dir = el('select'), cur = Object.entries(VEC).find(([, v]) => it.flow && v.x === it.flow.x && v.y === it.flow.y)?.[0] || '';
    for (const [k, t] of DIRS) { const o = el('option', t); o.value = k; o.selected = cur === k; dir.append(o); }
    dir.onchange = () => set('flow', VEC[dir.value] ? {...VEC[dir.value]} : '');
    row('Dirección de la corriente', dir);
    const speed = el('input'); speed.type = 'number'; speed.min = 0; speed.max = 60; speed.step = 5; speed.value = it.flowFtPerRound ?? info.flowFtPerRound ?? 0;
    speed.onchange = () => set('flowFtPerRound', Math.max(0, Math.min(60, Number(speed.value) || 0)));
    row('Arrastre por ronda en agua honda (ft)', speed);
    return box;
  }
  function install() {
    if (typeof win.openInspector !== 'function') return;
    const css = el('style');
    css.textContent = '.fh-water-natural{grid-column:1/-1;display:flex;flex-direction:column;gap:7px}.fh-water-natural small{color:#9aa6bb;font-size:11px;line-height:1.35}';
    doc.head.append(css);
    const base = win.openInspector;
    win.openInspector = function () {
      const out = base.apply(this, arguments);
      try { const it = items().find(v => v.id === selected()), fields = doc.getElementById('fields'); if (it?.type === 'water' && fields) fields.append(panel(it)); }
      catch (e) { console.warn('[Agua]', e); }
      return out;
    };
  }
  if (doc.getElementById('fields')) { if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', install); else install(); }
})(window);
