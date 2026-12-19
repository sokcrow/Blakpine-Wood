/* Forest Horror — DM links layer.
 * Shows the DM where every key is, what each button or interaction opens, and which
 * objects set or read the same flag. DM notes live in item.dmNote. Neither is shown
 * to the player: the game never reads dmNote and this file only runs in the editor.
 */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FHDmLinks = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const KIND = Object.freeze({
    key: {color: '#ff8a1f', label: 'Llave'},
    trigger: {color: '#3fd1c6', label: 'Activa'},
    flag: {color: '#b78cff', label: 'Señal'}
  });
  const SEGMENT = new Set(['wall', 'red_wall', 'property_wall', 'half_wall', 'fence', 'door', 'peephole_door', 'window', 'opening']);

  const mechanisms = () => root?.FHMechanisms || (typeof require === 'function' ? (() => { try { return require('./fh-mechanisms.js'); } catch (_) { return null; } })() : null);
  const center = it => SEGMENT.has(it.type) && it.a && it.b
    ? {x: (it.a.x + it.b.x) / 2, y: (it.a.y + it.b.y) / 2}
    : {x: Number(it.x) || 0, y: Number(it.y) || 0};
  const ids = list => (Array.isArray(list) ? list : []).map(e => typeof e === 'string' ? e : e?.id).filter(Boolean);
  const effects = it => Array.isArray(it?.interact?.effects) ? it.interact.effects : [];
  const conditions = it => Array.isArray(it?.interact?.conditions) ? it.interact.conditions : [];

  /* Keys an item needs, with what each one opens. */
  function needs(it) {
    const out = [];
    if (typeof it.keyId === 'string' && it.keyId) out.push({key: it.keyId, what: it.type === 'door' || it.type === 'peephole_door' ? 'cerradura' : 'cerradura del mueble'});
    if (typeof it.padlock?.keyId === 'string' && it.padlock.keyId) out.push({key: it.padlock.keyId, what: 'candado'});
    for (const c of conditions(it)) if (typeof c.hasItem === 'string' && c.hasItem) out.push({key: c.hasItem, what: 'interacción'});
    return out;
  }

  /* Where a key is now: objects that give it, containers that hold it, or the player. */
  function holders(key, items, state) {
    const out = [];
    for (const it of items) {
      if (effects(it).some(e => e.type === 'giveItem' && e.id === key)) out.push({item: it, how: 'la entrega'});
      if (ids(it.storage?.initialItems || it.storage?.items).includes(key)) out.push({item: it, how: 'la guarda'});
      if (ids(it.inventory).includes(key) || ids(it.carries).includes(key)) out.push({item: it, how: 'la lleva'});
    }
    if (state && Array.isArray(state.inventory) && state.inventory.includes(key)) out.push({player: true, how: 'la lleva'});
    return out;
  }

  function compute(items, state = null) {
    const list = (Array.isArray(items) ? items : []).filter(it => it && typeof it.id === 'string');
    const byId = new Map(list.map(it => [it.id, it]));
    const links = [], missing = [];
    for (const it of list) {
      for (const need of needs(it)) {
        const found = holders(need.key, list, state).filter(h => h.item !== it);
        if (!found.length) missing.push({item: it, key: need.key, what: need.what});
        for (const h of found) links.push({kind: 'key', from: it.id, to: h.player ? 'player' : h.item.id, key: need.key,
          text: `${need.what}: llave «${need.key}» — ${h.player ? 'la tiene el jugador' : name(h.item) + ' ' + h.how}`});
      }
      const mech = mechanisms()?.spec(it);
      if (mech) {
        const verb = mech.kind === 'plate' ? 'al pisarla abre' : 'al pulsarlo abre o cierra';
        for (const t of mech.targets) if (byId.has(t)) links.push({kind: 'trigger', from: it.id, to: t, text: `${name(it)} ${verb} ${name(byId.get(t))}`});
        for (const t of mech.targets) if (!byId.has(t)) missing.push({item: it, key: t, what: 'objetivo inexistente', target: true});
        if (mech.flag) for (const reader of list) {
          if (reader === it) continue;
          if (conditions(reader).some(c => c.flag === mech.flag) || reader.stairBlockFlag === mech.flag)
            links.push({kind: 'flag', from: it.id, to: reader.id, flag: mech.flag, text: `${name(it)} cambia «${mech.flag}», que usa ${name(reader)}`});
        }
      }
      for (const e of effects(it)) {
        if (e.type === 'toggleDoor' && byId.has(e.id)) links.push({kind: 'trigger', from: it.id, to: e.id, text: `${name(it)} abre o cierra ${name(byId.get(e.id))}`});
        if ((e.type === 'setFlag' || e.type === 'toggleFlag') && e.id) {
          for (const reader of list) {
            if (reader === it) continue;
            const reads = conditions(reader).some(c => c.flag === e.id) || reader.stairBlockFlag === e.id;
            if (reads) links.push({kind: 'flag', from: it.id, to: reader.id, flag: e.id, text: `${name(it)} cambia «${e.id}», que usa ${name(reader)}`});
          }
        }
      }
    }
    return {links, missing};
  }

  function name(it) {
    if (!it) return '?';
    let short = null; try { short = root?.eval?.('SHORT')?.[it.type]; } catch (_) {}
    return it.label || it.name || (it.modelId ? it.modelId.replace(/_/g, ' ') : short || it.type) + ' · ' + String(it.id).slice(-4);
  }

  function linksFor(id, result) {
    return result.links.filter(l => l.from === id || l.to === id);
  }

  /* ---------- editor overlay ---------- */
  function install(win) {
    const doc = win.document, STORE = 'fh_dm_links_visible_v1';
    if (typeof win.render !== 'function' || typeof win.renderOn !== 'function') return;
    let visible = win.localStorage.getItem(STORE) !== '0';
    const button = doc.createElement('button');
    button.type = 'button';
    button.id = 'fhDmLinksBtn';
    button.title = 'Vínculos del DM: llaves, botones y señales. El jugador no los ve.';
    const paintButton = () => { button.textContent = (visible ? '🔗 ' : '⛓ ') + 'Vínculos DM'; button.setAttribute('aria-pressed', String(visible)); };
    paintButton();
    button.onclick = () => { visible = !visible; win.localStorage.setItem(STORE, visible ? '1' : '0'); paintButton(); win.render(); };
    const joints = doc.getElementById('roomsBtn') || doc.getElementById('jointsBtn');
    if (joints) joints.after(button); else doc.body.append(button);
    const place = () => { const r = doc.getElementById('roomsBtn'); if (r && r.parentElement?.id === 'subbar' && button.previousElementSibling !== r) r.after(button); };
    win.addEventListener('load', () => setTimeout(place, 400));
    setTimeout(place, 1500);
    const css = doc.createElement('style');
    css.textContent = `.fh-dm-panel{grid-column:1/-1;display:block}#fhDmLinksBtn{white-space:nowrap}#fhDmLinksBtn[aria-pressed=true]{background:#5a3412;border-color:#ff8a1f;color:#ffd3a8}
.fh-dm-panel textarea{width:100%;min-height:64px;background:#080e1a;border:1px solid #6b5a3a;border-radius:7px;color:#ffe9c8;padding:8px;font:13px/1.35 system-ui;resize:vertical}
.fh-dm-panel ul{margin:6px 0 0;padding-left:16px;font-size:12px;color:#d4dbea}.fh-dm-panel li{margin:3px 0}
.fh-dm-panel .fh-dm-warn{color:#ffb36b}.fh-dm-panel small{color:#8d98ad;font-size:11px}`;
    doc.head.append(css);

    const project = () => { try { return win.eval('project'); } catch (_) { return null; } };
    const floorItems = () => { try { return win.eval('current()').items; } catch (_) { return []; } };
    const selected = () => { try { return win.eval('selection'); } catch (_) { return null; } };
    const view = () => { try { return win.eval('view'); } catch (_) { return null; } };
    const toPixel = p => win.eval('toPixel')(p);

    function draw() {
      if (!visible) return;
      const canvas = doc.getElementById('map');
      const cam = view();
      if (!canvas || !cam) return;
      const ctx = canvas.getContext('2d'), items = floorItems(), result = compute(items), byId = new Map(items.map(i => [i.id, i])), sel = selected();
      if (!result.links.length && !result.missing.length) return;
      const r = canvas.getBoundingClientRect(), dpr = canvas.width / Math.max(1, r.width), z = cam.scale;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.translate(cam.tx, cam.ty); ctx.scale(z, z);
      for (const l of result.links) {
        const a = byId.get(l.from), b = byId.get(l.to);
        if (!a || !b) continue;
        const p = toPixel(center(a)), q = toPixel(center(b)), focus = !sel || l.from === sel || l.to === sel;
        ctx.globalAlpha = focus ? 0.95 : 0.25;
        ctx.strokeStyle = KIND[l.kind].color; ctx.lineWidth = (focus && sel ? 4 : 2.5) / z;
        ctx.setLineDash(l.kind === 'flag' ? [8 / z, 6 / z] : []);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        ctx.setLineDash([]); ctx.fillStyle = KIND[l.kind].color;
        for (const s of [p, q]) { ctx.beginPath(); ctx.arc(s.x, s.y, 5 / z, 0, Math.PI * 2); ctx.fill(); }
        if (focus) {
          const m = {x: (p.x + q.x) / 2, y: (p.y + q.y) / 2}, text = l.kind === 'key' ? '🔑 ' + l.key : l.kind === 'flag' ? '⚑ ' + l.flag : '⚡';
          ctx.font = `${12 / z}px system-ui`; const w = ctx.measureText(text).width + 10 / z;
          ctx.fillStyle = '#0d1320e6'; ctx.fillRect(m.x - w / 2, m.y - 10 / z, w, 18 / z);
          ctx.fillStyle = KIND[l.kind].color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, m.x, m.y);
        }
      }
      ctx.globalAlpha = 1;
      for (const m of result.missing) {
        const p = toPixel(center(m.item));
        ctx.font = `${13 / z}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = '#ffb36b'; ctx.fillText((m.target ? '⚡? ' : '🔑? ') + m.key, p.x, p.y - 8 / z);
      }
      for (const it of items) if (it.dmNote) {
        const p = toPixel(center(it));
        ctx.font = `${14 / z}px system-ui`; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText('📝', p.x + 6 / z, p.y - 4 / z);
      }
      ctx.restore();
    }

    const baseRender = win.render;
    win.render = function () { const out = baseRender.apply(this, arguments); try { draw(); } catch (e) { console.warn('[Vínculos DM]', e); } return out; };

    function panel(it) {
      const section = doc.createElement('section');
      section.className = 'fh-dm-panel';
      const title = doc.createElement('b'); title.textContent = 'Nota del DM';
      const area = doc.createElement('textarea');
      area.placeholder = 'Solo la ves tú. Ej.: el botón está detrás de una piedra suelta; al pulsarlo se retraen los pinchos.';
      area.value = it.dmNote || '';
      area.setAttribute('aria-label', 'Nota del DM');
      area.onchange = () => {
        const v = area.value.trim().slice(0, 2000);
        if (v) it.dmNote = v; else delete it.dmNote;
        try { win.eval('record')(); } catch (_) {}
        win.render();
      };
      section.append(title, area);
      const result = compute(floorItems()), mine = linksFor(it.id, result), lost = result.missing.filter(m => m.item === it);
      const list = doc.createElement('ul');
      for (const l of mine) { const li = doc.createElement('li'); li.textContent = l.text; li.style.color = KIND[l.kind].color; list.append(li); }
      for (const m of lost) { const li = doc.createElement('li'); li.className = 'fh-dm-warn'; li.textContent = m.target ? `El objetivo «${m.key}» no existe en este piso.` : `Nadie tiene la llave «${m.key}» (${m.what}). Ponla en un cofre, un NPC o una interacción.`; list.append(li); }
      if (list.children.length) section.append(list);
      else { const s = doc.createElement('small'); s.textContent = 'Sin vínculos. Usa ID de llave, «Abrir puerta» o señales en las interacciones.'; section.append(s); }
      return section;
    }

    const baseInspector = win.openInspector;
    if (typeof baseInspector === 'function') {
      win.openInspector = function () {
        const out = baseInspector.apply(this, arguments);
        try {
          const it = floorItems().find(v => v.id === selected()), fields = doc.getElementById('fields');
          if (it && fields) fields.append(panel(it));
        } catch (e) { console.warn('[Vínculos DM]', e); }
        return out;
      };
    }
    win.render();
  }

  if (root && root.document && root.location && /index\.html|\/$/.test(root.location.pathname) && root.document.getElementById('fields')) {
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', () => install(root));
    else install(root);
  }
  return Object.freeze({compute, holders, needs, linksFor, name, center, KIND, install});
});
