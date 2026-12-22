/* Blakpine Wood — escritorio de historias del DM: escribir, empezar, seguir y torcer historias vivas.
 * Solo pantalla; las reglas están en FHDndStoryScript y FHDndStoryStage. Exclusivo del modo D&D. */
(function (root, factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; root.FHDndStoryDesk = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const SHELF = 'lumen_dnd_guiones_v1', DRAFT = 'lumen_dnd_guion_borrador_v1', STATE = {live: 'En marcha', paused: 'En pausa', waiting: 'Esperando', end: 'Terminada'};
  function mount(t) {
    const {root, doc, win, stage, el, button, say} = t, Script = root.FHDndStoryScript; if (!Script) return null;
    let screen = 'list', open = null, draft = null, again = () => {};
    const read = (key, other) => { try { return JSON.parse(win.localStorage.getItem(key)) ?? other; } catch { return other; } }, write = (key, v) => { try { win.localStorage.setItem(key, JSON.stringify(v)); } catch { /* sin espacio: queda en memoria */ } };
    const shelf = () => { const l = read(SHELF, []); return Array.isArray(l) ? l.map(Script.normalize) : []; }, keep = g => write(SHELF, [{...g, witness: null, villain: null, leader: null}, ...shelf().filter(x => x.title !== g.title)].slice(0, 20));
    // Una idea sin cambios no hace falta guardarla: ya está en la lista.
    const same = (a, b) => { const n = Script.normalize(a); return n.kind === b.kind && Script.fields(b.kind).every(f => f.type === 'person' || JSON.stringify(n[f.key]) === JSON.stringify(b[f.key])); };
    const go = (name, extra = {}) => { screen = name; if ('open' in extra) open = extra.open; again(); };
    const note = text => el('p', 'tb-note', text), bold = (title, small, cls = 'tb-line-text') => { const n = el('span', cls); n.append(el('strong', '', title), el('small', '', small)); return n; };

    function render(body, redo) { again = redo; const box = el('div', 'tb-desk'); body.append(box); if (screen === 'one' && !stage.dmViews().some(v => v.sid === open)) screen = 'list'; ({list, pick, form, one})[screen](box); }

    /* ---------- todas las historias ---------- */
    function list(box) {
      const sw = el('label', 'tb-switch'), c = el('input'); c.type = 'checkbox'; c.checked = stage.on(); c.addEventListener('change', () => stage.setOn(c.checked)); sw.append(c, el('span', '', 'Historias vivas: la gente piensa, habla y actúa por su cuenta')); box.append(sw);
      const all = stage.dmViews(), active = all.filter(v => v.state !== 'end').length; if (all.length) box.append(el('h3', '', active === 1 ? 'El Director lleva 1 historia' : 'El Director lleva ' + active + ' historias'));
      for (const v of all) { const b = button('tb-item with-pic tb-story', '', () => go('one', {open: v.sid})); b.append(el('span', 'tb-glyph', Script.KINDS[v.kind]?.icon || '📖'), el('strong', '', v.title), el('small', '', (v.state === 'waiting' ? v.waiting === 'night' ? 'Empieza al anochecer' : 'Empieza cuando termine otra' : v.state === 'end' ? 'Terminó: ' + v.ending.title : STATE[v.state] + ' · ' + v.phase))); box.append(b); }
      if (!stage.canStart(3)) { box.append(note('Para contar una historia hacen falta al menos 3 personas en el mapa. Añádelas en «Criaturas».')); return; }
      if (!all.length) box.append(note('Escribe quién oculta algo, qué quiere y quién lo sabe. El Director mueve a los demás.'));
      box.append(button('tb-main', '＋ Escribir una historia', () => go('pick')), button('tb-second', 'Que el Director invente una', () => { draft = Script.idea(Math.random, all.map(v => v.title)); go('form'); }));
      if (!all.length && stage.canStart()) box.append(button('tb-second', 'Empezar «El testigo»', () => { const error = stage.begin({forced: true}); if (error) throw Error(error); stage.setOn(true); say('La historia empieza.'); go('list'); }));
    }
    const back = (box, text, to) => box.append(button('tb-chip tb-back', '← ' + text, () => go(to)));

    /* ---------- elegir de qué va ---------- */
    function pick(box) {
      back(box, 'Historias', 'list'); const saved = read(DRAFT, null); if (saved) box.append(button('tb-item', 'Seguir con lo que estabas escribiendo', () => { draft = Script.normalize(saved); go('form'); }));
      box.append(el('h3', '', '¿Qué clase de historia?')); const grid = el('div', 'tb-grid'); for (const [kind, k] of Object.entries(Script.KINDS)) { const b = button('tb-item with-pic', '', () => { draft = Script.normalize({kind}); draft.title = ''; go('form'); }); b.append(el('span', 'tb-glyph', k.icon), el('strong', '', k.title), el('small', '', k.help)); grid.append(b); } box.append(grid);
      const shown = (title, rows) => { if (!rows.length) return; box.append(el('h3', '', title)); const g = el('div', 'tb-grid'); for (const r of rows) { const b = button('tb-item with-pic', '', () => { draft = Script.normalize(r); go('form'); }); b.append(el('span', 'tb-glyph', Script.KINDS[r.kind].icon), el('strong', '', r.title), el('small', '', r.kind === 'dispute' ? 'Discuten por ' + r.issue : r.kind === 'threat' ? 'Alguien vio ' + r.seen : 'Alguien ' + r.truth)); g.append(b); } box.append(g); };
      shown('Tus historias', shelf().slice(0, 6)); shown('Ideas listas para cambiar a tu gusto', Script.IDEAS);
    }

    /* ---------- escribirla ---------- */
    function form(box) {
      draft = draft || Script.normalize({kind: 'secret'}); back(box, 'Elegir otra', 'pick'); const people = stage.people(), names = Object.fromEntries(people.map(p => [p.id, p.name])), rows = new Map(), sample = el('div', 'tb-sample'), warn = el('p', 'tb-warn'); warn.setAttribute('role', 'alert'); warn.hidden = true;
      // Las personas de otra partida ya no están: vuelven a «Que elija el Director».
      for (const k of ['witness', 'villain', 'leader']) if (!names[draft[k]]) draft[k] = null;
      const changed = () => {
        write(DRAFT, draft); const g = Script.normalize(draft); for (const [f, row] of rows) row.hidden = !!f.when && !f.when(g) || f.key === 'reaction' && g.nature === 'guardian' || f.key === 'foes' && g.nature === 'guardian' && g.kind === 'secret';
        const who = k => names[draft[k]] || undefined; sample.replaceChildren(el('h3', '', who('witness') && who('villain') && who('leader') ? 'Así sonará' : 'Así sonará (con nombres de ejemplo)'), ...Script.preview(draft, {witness: who('witness'), villain: who('villain'), leader: who('leader'), hero: t.me().name?.split(' ')[0]}).map((l, i) => { const p = el('p', 'tb-speech'); if (l.who) p.append(el('b', '', l.who + ': '), doc.createTextNode('«' + l.text + '»')); else p.textContent = l.text; if (l.who && i === 0 && Script.TONGUED(g)) p.append(el('small', 'tb-runes-line', 'Quien no hable ' + root.FHDndTongues.name(g.tongue) + ' verá' + (root.FHDndTongues.knows(t.me()).includes(g.tongue) ? ' (tu personaje sí lo habla)' : '') + ': '), root.FHDndTongues.draw(doc, root.FHDndTongues.veil(l.text, g.tongue), g.tongue)); return p; }));
      };
      for (const f of Script.fields(draft.kind)) {
        const row = el('div', 'tb-field'), id = 'guion-' + f.key, label = el('label', '', f.label); label.htmlFor = id; if (f.type !== 'list') row.append(label);
        if (f.type === 'text') {
          const line = el('div', 'tb-lead'), input = el('input'); input.type = 'text'; input.id = id; input.maxLength = 160; input.placeholder = f.sample; input.value = draft[f.key] || ''; input.autocomplete = 'off'; input.addEventListener('input', () => { draft[f.key] = input.value; changed(); }); if (f.lead) line.append(el('span', '', f.lead)); line.append(input); row.append(line); if (f.note) row.append(el('small', '', f.note));
        } else if (f.type === 'list') {
          const d = el('details', 'tb-whispers'); d.open = !!draft[f.key]?.length; d.append(el('summary', '', f.label)); for (let i = 0; i < f.max; i++) { const input = el('input'); input.type = 'text'; input.maxLength = 180; input.placeholder = i ? 'Otra pista' : f.sample; input.value = draft[f.key]?.[i] || ''; input.setAttribute('aria-label', 'Pista ' + (i + 1)); input.addEventListener('input', () => { const l = [...(draft[f.key] || [])]; l[i] = input.value; draft[f.key] = Array.from(l, x => x || ''); changed(); }); d.append(input); } row.append(d);
        } else {
          const s = el('select'); s.id = id; const options = f.type === 'person' ? [['', 'Que elija el Director'], ...people.map(p => [p.id, p.name])] : f.choices; for (const [v, text] of options) { const o = el('option', '', text); o.value = v; s.append(o); } s.value = draft[f.key] || options[0][0]; s.addEventListener('change', () => { draft[f.key] = s.value || null; changed(); }); row.append(s); if (f.note) row.append(el('small', '', f.note));
        }
        rows.set(f, row); box.append(row);
      }
      box.append(sample, warn, button('tb-main', 'Empezar historia', () => {
        const wrong = Script.problems(draft)[0]; if (wrong) { warn.textContent = wrong.text; warn.hidden = false; doc.getElementById('guion-' + wrong.key)?.focus(); return; }
        const g = Script.normalize(draft), error = stage.begin({guion: draft, forced: true}); if (error) { warn.textContent = error; warn.hidden = false; warn.scrollIntoView?.({block: 'center'}); return; }
        if (!Script.IDEAS.some(i => same(i, g))) keep(g); write(DRAFT, null); draft = null; stage.setOn(true); say(g.starts === 'now' ? '«' + g.title + '» empieza ahora.' : '«' + g.title + '» queda preparada.', 3600); go('list');
      }), button('tb-second', 'Otra idea', () => { draft = Script.idea(Math.random, [draft.title]); again(); })); changed();
    }

    /* ---------- seguir una ---------- */
    const FEEL = {secret: ['le cree a ', 'empieza a creer', 'duda', 'no lo cree', 'no se cree nada'], dispute: [0, 0, 'no se decide', 0, 0], threat: ['quiere prepararse', 'empieza a preocuparse', 'duda', 'no lo cree', 'no se cree nada']};
    function feel(v, m) { const i = m.belief >= 40 ? 0 : m.belief >= 10 ? 1 : m.belief > -10 ? 2 : m.belief > -40 ? 3 : 4, f = FEEL[v.kind] || FEEL.secret; return v.kind === 'dispute' ? i === 2 ? f[2] : (i === 1 || i === 3 ? 'se inclina por ' : 'está con ') + (i < 2 ? v.witness : v.villain) : i === 0 && v.kind !== 'threat' ? f[0] + v.witness : f[i]; }
    function one(box) {
      const v = stage.dmViews().find(x => x.sid === open); back(box, 'Historias', 'list'); box.append(el('h3', '', v.title + ' · ' + (v.state === 'live' ? v.phase : STATE[v.state])), note(v.parts[0] + ': ' + v.witness + '. ' + v.parts[1] + ': ' + v.villain + '. ' + v.truth));
      if (v.ending) box.append(note('Terminó: ' + v.ending.title + '.')); if (v.state === 'waiting') box.append(button('tb-second', 'Empezarla ya', () => { stage.start(v.sid); go('one'); }));
      const bar = (name, value) => { const r = el('div', 'tb-track'), b = el('span', 'tb-bar'), i = el('i'); i.style.width = value + '%'; b.append(i); r.append(el('span', '', name), b, el('b', '', String(value))); return r; }; [v.tracks.truth, v.tracks.cover, v.tracks.exposure].forEach((n, i) => { if (v.labels[i]) box.append(bar(v.labels[i], n)); });
      if (v.fault) box.append(note('La pelea no pudo empezar todavía (' + v.fault + '). Se vuelve a intentar sola.'));
      if (v.state === 'live') {
        // Un giro del DM a media partida.
        const row = el('div', 'tb-field'), input = el('input'), side = el('select'), label = el('label', '', 'Añadir algo que acaba de pasar'); input.type = 'text'; input.id = label.htmlFor = 'guion-giro'; input.maxLength = 160; input.placeholder = 'Se quemó el granero'; side.setAttribute('aria-label', 'A quién favorece'); for (const [val, text] of [['0', 'No favorece a nadie'], ['1', 'Favorece a ' + v.witness], ['-1', 'Favorece a ' + v.villain]]) { const o = el('option', '', text); o.value = val; side.append(o); }
        row.append(label, input, side, el('small', '', 'La gente lo contará de boca en boca y el Director cambiará el rumbo.')); box.append(row, button('tb-second', 'Que corra la voz', () => { if (!input.value.trim()) { input.focus(); return; } if (stage.twist(v.sid, input.value, Number(side.value))) { say('Ya se empieza a comentar.', 2600); go('one'); } }));
      }
      if (v.facts.length) box.append(el('h3', '', 'Lo que añadiste'), ...v.facts.map(note));
      box.append(el('h3', '', 'Qué piensa cada quien')); const ROLE = {witness: v.parts[0], villain: v.parts[1], leader: 'Decide', gossip: 'Todo lo cuenta', folk: 'Vecindario'};
      for (const m of v.minds) { const line = el('div', 'tb-line'), main = m.role === 'witness' || m.role === 'villain'; line.append(bold(m.name + (m.gone ? ' (ya no está)' : ''), [ROLE[m.role], 'INT ' + m.int, main ? '' : feel(v, m) + ' (' + m.belief + ')', m.suspect.length ? 'sospecha de ' + m.suspect.join(', ') : '', m.fear ? 'con miedo' : ''].filter(Boolean).join(' · '))); box.append(line); }
      const fold = (title, rows) => { if (!rows.length) return; const d = el('details', 'tb-whispers'), ul = el('ul'); d.append(el('summary', '', title)); for (const r of rows) ul.append(el('li', '', r)); d.append(ul); box.append(d); };
      fold('Pistas del Director', v.hints.map(h => h.to + ' (INT ' + h.int + '): ' + h.text)); fold('Tiradas', v.log.map(l => l.text));
      if (v.state === 'live' || v.state === 'paused') box.append(button('tb-second', v.state === 'paused' ? 'Seguir con ella' : 'Ponerla en pausa', () => { stage.pause(v.sid, v.state !== 'paused'); go('one'); }));
      box.append(button('tb-second', 'Borrar esta historia', () => { if (win.confirm('¿Borrar «' + v.title + '»? Se pierde lo que haya pasado en ella.')) { stage.drop(v.sid); go('list'); } }));
    }
    return {render};
  }
  return Object.freeze({mount});
});
