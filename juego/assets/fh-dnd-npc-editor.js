/* Blakpine Wood — editor: «NPC de D&D» en el inspector de cualquier objeto.
 * Guarda item.dndNpc = {version:1, bestiaryId, relation, name, color?, greeting?, dmNote?, role?}.
 * En una partida D&D el NPC aparece junto a ese objeto (por ejemplo, el tendero junto al mostrador).
 * La nota del DM nunca se muestra a los jugadores. Datos y limpieza: FHDndNpc (fh-dnd-npc.js). */
(function (win) {
  'use strict';
  const doc = win.document;
  const items = () => { try { return win.eval('current()').items; } catch (_) { return []; } };
  const selected = () => { try { return win.eval('selection'); } catch (_) { return null; } };
  const commit = () => { try { win.eval('record')(); } catch (_) {} try { win.render(); } catch (_) {} };
  const reopen = () => { try { win.openInspector(); } catch (_) {} };
  const el = (tag, text, cls) => { const e = doc.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
  const RELATIONS = [['neutral', 'Neutral'], ['ally', 'Aliado'], ['hostile', 'Hostil']];
  const ROLES = [['', 'Se queda junto a su objeto'], ['villager', 'Aldeano (trabaja, come y duerme)'], ['guard', 'Guardia (patrulla por turnos)'], ['beast', 'Bestia (busca comida y guarida)']];
  const COLORS = {neutral: '#c2a34f', ally: '#338a80', hostile: '#a64e51'};
  const names = () => (win.FH_DND_BESTIARY_TEXT && win.FH_DND_BESTIARY_TEXT.names) || {};

  function species() {
    const n = names();
    let list = [];
    try { list = win.FHDndBestiary ? win.FHDndBestiary.search({}, n) : []; } catch (_) { list = []; }
    const rows = list.map(m => ({id: m.id, name: n[m.id] || m.id, humanoid: m.type === 'humanoid'}));
    if (!rows.length) for (const id of Object.keys(n)) rows.push({id, name: n[id], humanoid: false});
    return rows.sort((a, b) => (b.humanoid - a.humanoid) || a.name.localeCompare(b.name, 'es'));
  }

  function panel(it) {
    const N = win.FHDndNpc, npc = (N && N.normalize(it.dndNpc)) || null, box = el('section', undefined, 'fh-life-place fh-dnd-npc');
    box.append(el('b', 'NPC de D&D'));
    box.append(el('small', 'Aparece junto a este objeto al jugar el mapa en D&D. Sus estadísticas salen del bestiario. La nota del DM no la ven los jugadores.'));
    const save = patch => {
      const base = it.dndNpc && typeof it.dndNpc === 'object' ? it.dndNpc : {};
      const raw = {...base, ...patch, version: 1};
      for (const k of Object.keys(raw)) if (raw[k] === '' || raw[k] == null) delete raw[k];
      if (!raw.bestiaryId) delete it.dndNpc;
      else { const clean = N ? N.normalize(raw) : raw; if (clean) it.dndNpc = clean; else it.dndNpc = raw; }
      commit(); reopen();
    };
    const row = (label, input) => { const r = el('label'); r.append(el('span', label), input); box.append(r); return input; };

    const kind = el('select');
    const none = el('option', '— Sin NPC —'); none.value = ''; kind.append(none);
    const groups = {h: el('optgroup'), o: el('optgroup')}; groups.h.label = 'Humanoides'; groups.o.label = 'Otras criaturas';
    for (const m of species()) { const o = el('option', m.name); o.value = m.id; o.selected = (it.dndNpc && it.dndNpc.bestiaryId) === m.id; (m.humanoid ? groups.h : groups.o).append(o); }
    if (groups.h.children.length) kind.append(groups.h);
    if (groups.o.children.length) kind.append(groups.o);
    kind.onchange = () => {
      if (!kind.value) { delete it.dndNpc; commit(); reopen(); return; }
      const current = it.dndNpc && it.dndNpc.name;
      save({bestiaryId: kind.value, name: current || names()[kind.value] || kind.value, relation: (it.dndNpc && it.dndNpc.relation) || 'neutral'});
    };
    row('Especie (bestiario)', kind);
    if (!it.dndNpc || !it.dndNpc.bestiaryId) return box;
    if (!npc) box.append(el('small', 'Falta un nombre válido: el NPC no aparecerá hasta que lo tenga.'));

    const name = el('input'); name.maxLength = 40; name.value = (it.dndNpc && it.dndNpc.name) || ''; name.placeholder = 'p. ej. Bram el tendero';
    name.onchange = () => save({name: name.value});
    row('Nombre', name);

    const trade = el('input'); trade.maxLength = 30; trade.value = (npc && npc.trade) || ''; trade.placeholder = N && npc ? N.describe({bestiaryId: npc.bestiaryId, npc}, names()).text : 'p. ej. Tabernera';
    trade.onchange = () => save({trade: trade.value});
    row('Cómo lo ven antes de saber su nombre', trade);

    const rel = el('select');
    for (const [v, t] of RELATIONS) { const o = el('option', t); o.value = v; o.selected = ((npc && npc.relation) || 'neutral') === v; rel.append(o); }
    rel.onchange = () => save({relation: rel.value});
    row('Actitud', rel);

    const color = el('input'); color.type = 'color';
    color.value = (npc && npc.color) || COLORS[(npc && npc.relation) || 'neutral'];
    color.onchange = () => save({color: color.value});
    row('Color de la ficha', color);
    if (npc && npc.color) {
      const reset = el('button', 'Usar el color de la actitud'); reset.type = 'button';
      reset.onclick = () => save({color: ''});
      box.append(reset);
    }

    const role = el('select');
    for (const [v, t] of ROLES) { const o = el('option', t); o.value = v; o.selected = ((npc && npc.role) || '') === v; role.append(o); }
    role.onchange = () => save({role: role.value});
    row('Rutina', role);
    if (npc && npc.role) box.append(el('small', 'Su etiqueta para «Lugar para la IA» es «' + (N ? N.tagOf(npc.name) : npc.name) + '»: ponla como dueño de su casa o trabajo.'));

    const greeting = el('textarea'); greeting.rows = 2; greeting.maxLength = 280; greeting.value = (npc && npc.greeting) || ''; greeting.placeholder = 'Lo que dice al hablarle';
    greeting.onchange = () => save({greeting: greeting.value});
    row('Frase', greeting);

    const dmNote = el('textarea'); dmNote.rows = 3; dmNote.maxLength = 1000; dmNote.value = (npc && npc.dmNote) || ''; dmNote.placeholder = 'Secretos, motivaciones, lo que sabe…';
    dmNote.onchange = () => save({dmNote: dmNote.value});
    row('Nota del DM (oculta)', dmNote);
    return box;
  }

  function install() {
    if (typeof win.openInspector !== 'function') return;
    const css = el('style');
    css.textContent = '.fh-dnd-npc textarea{width:100%;box-sizing:border-box;resize:vertical}.fh-dnd-npc input[type=color]{width:56px;height:28px;padding:0}';
    doc.head.append(css);
    const base = win.openInspector;
    win.openInspector = function () {
      const out = base.apply(this, arguments);
      try {
        const it = items().find(v => v.id === selected()), fields = doc.getElementById('fields');
        // Los recintos generados se rehacen al guardar y no conservarían el NPC: se excluyen.
        if (it && fields && !it.autoGenerated && !/wall|stair|zone|light|door|window/i.test(it.type || '')) fields.append(panel(it));
      } catch (e) { console.warn('[NPC D&D]', e); }
      return out;
    };
  }
  if (doc.getElementById('fields')) { if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', install); else install(); }
})(window);
