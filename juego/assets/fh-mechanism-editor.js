/* Forest Horror — editor section for pressure plates and buttons.
 * Plate/button: pick the doors it controls, an optional flag (signal) and, for plates, "stuck".
 * Door controlled by plates: choose whether it needs every plate or any one.
 */
(function (win) {
  'use strict';
  const doc = win.document;
  const M = () => win.FHMechanisms;
  const items = () => { try { return win.eval('current()').items; } catch (_) { return []; } };
  const selected = () => { try { return win.eval('selection'); } catch (_) { return null; } };
  const commit = () => { try { win.eval('record')(); } catch (_) {} try { win.render(); } catch (_) {} };
  const reopen = () => { try { win.openInspector(); } catch (_) {} };
  const DOORS = new Set(['door', 'peephole_door']);
  const label = it => it.label || (it.type === 'peephole_door' ? 'Puerta con mirilla' : 'Puerta') + ' · ' + String(it.id).slice(-4);

  function el(tag, text, cls) { const e = doc.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; }

  function mechanismPanel(it) {
    const s = M().spec(it), box = el('section', undefined, 'fh-mech-editor');
    box.append(el('b', s.kind === 'plate' ? 'Mecanismo · Placa de presión' : 'Mecanismo · Botón'));
    box.append(el('small', s.kind === 'plate'
      ? 'Mientras alguien la pisa (el jugador o una criatura), abre las puertas marcadas y activa la señal. Al soltarla, se cierran.'
      : 'Al pulsarlo con «Usar», abre o cierra las puertas marcadas y alterna la señal.'));
    const doors = items().filter(d => DOORS.has(d.type));
    const list = el('div', undefined, 'fh-mech-doors');
    if (!doors.length) list.append(el('small', 'No hay puertas en este piso.'));
    for (const d of doors) {
      const row = el('label', undefined, 'ck'), check = el('input');
      check.type = 'checkbox'; check.checked = s.targets.includes(d.id);
      check.onchange = () => {
        const m = it.mechanism = {...(it.mechanism || {}), kind: s.kind};
        const set = new Set(M().spec(it).targets);
        if (check.checked) set.add(d.id); else set.delete(d.id);
        m.targets = [...set];
        commit(); reopen();
      };
      row.append(check, el('span', label(d)));
      list.append(row);
    }
    box.append(el('i', 'Puertas que controla'), list);
    const flagRow = el('label'), flag = el('input');
    flag.type = 'text'; flag.value = s.flag; flag.placeholder = 'p. ej. pinchos_desactivados';
    flag.onchange = () => {
      const v = flag.value.trim().replace(/\s+/g, '_');
      it.mechanism = {...(it.mechanism || {}), kind: s.kind};
      if (/^[A-Za-z0-9_.:-]{1,80}$/.test(v)) it.mechanism.flag = v; else delete it.mechanism.flag;
      commit(); reopen();
    };
    flagRow.append(el('span', 'Señal (flag) que activa'), flag);
    box.append(flagRow);
    if (s.kind === 'plate') {
      const stuck = el('label', undefined, 'ck'), c = el('input');
      c.type = 'checkbox'; c.checked = it.stuck === true;
      c.onchange = () => { if (c.checked) it.stuck = true; else delete it.stuck; commit(); };
      stuck.append(c, el('span', 'Atascada (cuenta siempre como pisada)'));
      box.append(stuck);
    }
    return box;
  }

  function doorPanel(it) {
    const plates = items().filter(p => M().spec(p)?.kind === 'plate' && M().spec(p).targets.includes(it.id));
    if (!plates.length) return null;
    const box = el('section', undefined, 'fh-mech-editor');
    box.append(el('b', `Placas de presión · ${plates.length}`));
    const row = el('label'), select = el('select');
    for (const [v, t] of [['all', 'Se abre con todas las placas pisadas a la vez'], ['any', 'Se abre con cualquiera de las placas']]) {
      const o = el('option', t); o.value = v; o.selected = (it.mechanismMode === 'any' ? 'any' : 'all') === v; select.append(o);
    }
    select.onchange = () => { if (select.value === 'any') it.mechanismMode = 'any'; else delete it.mechanismMode; commit(); };
    row.append(el('span', 'Condición de apertura'), select);
    box.append(row, el('small', 'Solo una pisada (con «todas») → la puerta sigue cerrada. Al soltar las placas, se cierra.'));
    return box;
  }

  function install() {
    if (!M() || typeof win.openInspector !== 'function') return;
    const css = el('style');
    css.textContent = `.fh-mech-editor{grid-column:1/-1;display:flex;flex-direction:column;gap:7px}.fh-mech-editor small{color:#9aa6bb;font-size:11px;line-height:1.35}
.fh-mech-editor i{font-style:normal;font-size:11px;color:#adbed5}.fh-mech-doors{display:flex;flex-direction:column;gap:4px;max-height:160px;overflow:auto;border:1px solid #33415a;border-radius:7px;padding:6px}`;
    doc.head.append(css);
    const base = win.openInspector;
    win.openInspector = function () {
      const out = base.apply(this, arguments);
      try {
        const it = items().find(v => v.id === selected()), fields = doc.getElementById('fields');
        if (it && fields) {
          const panel = M().kindOf(it) ? mechanismPanel(it) : DOORS.has(it.type) ? doorPanel(it) : null;
          if (panel) fields.append(panel);
        }
      } catch (e) { console.warn('[Mecanismos]', e); }
      return out;
    };
  }
  if (doc.getElementById('fields')) { if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', install); else install(); }
})(window);
