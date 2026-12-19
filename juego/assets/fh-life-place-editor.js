/* Blakpine Wood — editor: marca un objeto como lugar que la IA de exploración reconoce
 * (casa, trabajo, comida, cultivo, cama, guarida, puesto, punto de patrulla, cuartel, agua).
 * Se guarda en item.lifePlace = {kind, owner?, group?, order?, diet?}. */
(function (win) {
  'use strict';
  const doc = win.document;
  const items = () => { try { return win.eval('current()').items; } catch (_) { return []; } };
  const selected = () => { try { return win.eval('selection'); } catch (_) { return null; } };
  const commit = () => { try { win.eval('record')(); } catch (_) {} try { win.render(); } catch (_) {} };
  const reopen = () => { try { win.openInspector(); } catch (_) {} };
  const KINDS = [['', '— Ninguno —'], ['home', 'Casa'], ['work', 'Trabajo'], ['food', 'Comida / despensa'], ['field', 'Cultivo / pasto'], ['bed', 'Cama'],
    ['den', 'Guarida de bestias'], ['post', 'Puesto de guardia'], ['patrol', 'Punto de patrulla'], ['barracks', 'Cuartel'], ['water', 'Agua para beber']];
  const el = (tag, text, cls) => { const e = doc.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
  const clean = v => String(v || '').trim().replace(/\s+/g, '_').slice(0, 60);

  function panel(it) {
    const lp = it.lifePlace || {}, box = el('section', undefined, 'fh-life-place');
    box.append(el('b', 'Lugar para la IA (exploración)'));
    box.append(el('small', 'Los aldeanos, guardias y bestias reconocen este objeto como su casa, trabajo, comida o ruta.'));
    const set = (key, value) => {
      const next = {...(it.lifePlace || {})};
      if (value === '' || value === undefined || value === null) delete next[key]; else next[key] = value;
      if (!next.kind) delete it.lifePlace; else it.lifePlace = next;
      commit(); reopen();
    };
    const row = (label, input) => { const r = el('label'); r.append(el('span', label), input); box.append(r); return input; };
    const kind = el('select');
    for (const [v, t] of KINDS) { const o = el('option', t); o.value = v; o.selected = (lp.kind || '') === v; kind.append(o); }
    kind.onchange = () => set('kind', kind.value);
    row('Tipo de lugar', kind);
    if (!lp.kind) return box;
    if (['home', 'work', 'bed', 'den'].includes(lp.kind)) {
      const owner = el('input'); owner.value = lp.owner || ''; owner.placeholder = 'vacío = de cualquiera';
      owner.onchange = () => set('owner', clean(owner.value));
      row('Dueño (etiqueta de la criatura)', owner);
    }
    if (['post', 'patrol', 'barracks'].includes(lp.kind)) {
      const group = el('input'); group.value = lp.group || ''; group.placeholder = 'p. ej. muralla_norte';
      group.onchange = () => set('group', clean(group.value));
      row('Grupo de guardias', group);
    }
    if (lp.kind === 'patrol') {
      const order = el('input'); order.type = 'number'; order.min = 0; order.max = 99; order.value = lp.order ?? '';
      order.onchange = () => set('order', order.value === '' ? '' : Math.max(0, Math.min(99, Math.round(Number(order.value) || 0))));
      row('Orden en la ruta', order);
    }
    if (lp.kind === 'food') {
      const stock = el('input'); stock.type = 'number'; stock.min = 0; stock.max = 9999; stock.value = lp.stock ?? ''; stock.placeholder = 'vacío = inagotable';
      stock.onchange = () => set('stock', stock.value === '' ? '' : Math.max(0, Math.min(9999, Math.round(Number(stock.value) || 0))));
      row('Raciones al empezar (almacén)', stock);
    }
    if (lp.kind === 'work') {
      const g = el('select');
      for (const [v, t] of [['', 'Taller corriente (paga en cobre)'], ['1', 'Gremio de artesanos o artífices (paga y cobra solo en electro)']]) { const o = el('option', t); o.value = v; o.selected = (lp.guild ? '1' : '') === v; g.append(o); }
      g.onchange = () => set('guild', g.value ? true : '');
      row('Tipo de taller', g);
    }
    if (['food', 'field'].includes(lp.kind)) {
      const diet = el('select');
      for (const [v, t] of [['', 'Para todos'], ['herbivore', 'Herbívoros'], ['carnivore', 'Carnívoros']]) { const o = el('option', t); o.value = v; o.selected = (lp.diet || '') === v; diet.append(o); }
      diet.onchange = () => set('diet', diet.value);
      row('Dieta', diet);
    }
    return box;
  }

  function install() {
    if (typeof win.openInspector !== 'function') return;
    const css = el('style');
    css.textContent = '.fh-life-place{grid-column:1/-1;display:flex;flex-direction:column;gap:7px}.fh-life-place small{color:#9aa6bb;font-size:11px;line-height:1.35}';
    doc.head.append(css);
    const base = win.openInspector;
    win.openInspector = function () {
      const out = base.apply(this, arguments);
      try {
        const it = items().find(v => v.id === selected()), fields = doc.getElementById('fields');
        if (it && fields && !/wall|stair|zone|light/i.test(it.type || '')) fields.append(panel(it));
      } catch (e) { console.warn('[Lugar IA]', e); }
      return out;
    };
  }
  if (doc.getElementById('fields')) { if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', install); else install(); }
})(window);
