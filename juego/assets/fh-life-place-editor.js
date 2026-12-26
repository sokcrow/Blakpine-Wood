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
    ['den', 'Guarida de bestias'], ['post', 'Puesto de guardia'], ['patrol', 'Punto de patrulla'], ['barracks', 'Cuartel'], ['water', 'Agua para beber'], ['social', 'Punto de reunión']];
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

  const VENDORS = [['', '— No es tienda —'], ['market', 'Comercio (cobre, plata, oro, platino)'], ['tavern', 'Taberna'], ['artisan_guild', 'Gremio de artesanos (solo electro)'],
    ['artificer_guild', 'Gremio de artífices (solo electro)'], ['changer', 'Cambista']];
  function shopPanel(it) {
    const sh = it.shop || {}, box = el('section', undefined, 'fh-life-place');
    box.append(el('b', 'Tienda'), el('small', 'El jugador la abre con «Usar» (E). Los gremios solo aceptan electro; el cambista cambia monedas con comisión.'));
    const set = (key, v) => {
      const next = {...(it.shop || {})};
      if (v === '' || v == null) delete next[key]; else next[key] = v;
      if (!next.vendor) delete it.shop; else it.shop = next;
      if (it.interact?.id === 'shop_' + it.id) delete it.interact;
      commit(); reopen();
    };
    const row = (label, input) => { const r = el('label'); r.append(el('span', label), input); box.append(r); };
    const v = el('select');
    for (const [k, t] of VENDORS) { const o = el('option', t); o.value = k; o.selected = (sh.vendor || '') === k; v.append(o); }
    v.onchange = () => set('vendor', v.value);
    row('Tipo de tienda', v);
    if (!sh.vendor) return box;
    if (sh.vendor === 'changer') {
      const fee = el('input'); fee.type = 'number'; fee.min = 0; fee.max = 50; fee.value = sh.fee != null ? Math.round(sh.fee * 100) : 5;
      fee.onchange = () => set('fee', Math.max(0, Math.min(50, Number(fee.value) || 0)) / 100);
      row('Comisión (%)', fee);
    } else {
      const mk = el('input'); mk.type = 'number'; mk.min = 10; mk.max = 1000; mk.step = 5; mk.value = Math.round((sh.markup || 1) * 100);
      mk.onchange = () => set('markup', Math.max(10, Math.min(1000, Number(mk.value) || 100)) / 100);
      row('Precios (% del manual)', mk);
      const E = win.FHDndEconomy, goods = el('input');
      goods.value = (sh.goods || []).join(', '); goods.placeholder = 'vacío = surtido típico';
      goods.onchange = () => { const list = goods.value.split(/[,\s]+/).map(x => x.trim()).filter(x => x && (!E || E.PRICES[x])); set('goods', list.length ? list : ''); };
      row('Mercancía (ids separados por comas)', goods);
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
        if (it && fields && !/wall|stair|zone|light/i.test(it.type || '')) { fields.append(panel(it)); fields.append(shopPanel(it)); }
      } catch (e) { console.warn('[Lugar IA]', e); }
      return out;
    };
  }
  if (doc.getElementById('fields')) { if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', install); else install(); }
})(window);
