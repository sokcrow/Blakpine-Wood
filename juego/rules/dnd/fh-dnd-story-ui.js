/* Blakpine Wood — pantalla de la historia viva: globos de diálogo, pistas en el mapa, charla,
 * diario y vista del DM. Usa las piezas de la Mesa D&D (FHDndTable). Exclusivo del modo D&D. */
(function (root, factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; root.FHDndStoryUi = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function mount(t) {
    const {root, doc, win, E, stage, el, button, pic, sheetOf, closeDialog, say, banner, label, goNear, chips, gainXp, me, roll, layer} = t; if (!stage) return null;
    const bubbles = new Map(), marks = new Map(); let unread = 0;
    stage.whileDialog(() => !!t.dialog());
    stage.listen(e => {
      if (e.type === 'line') t.record(label(e.id) + ': «' + e.text + '»');
      else if (e.type === 'note') { say(e.text, 4200); unread++; }
      else if (e.type === 'xp') gainXp(e.amount * Math.max(1, me().level), e.why + ':');
      else if (e.type === 'gold') { const inv = me().inventory; if (inv?.coins) { inv.coins.gp = (inv.coins.gp || 0) + e.amount; say('Recibes ' + e.amount + ' po.', 2600); } }
      else if (e.type === 'approach') say(label(e.id) + ' quiere hablar contigo.', 4200);
      else if (e.type === 'danger') { banner('¡Peligro!'); say(e.text, 5200); unread++; }
      else if (e.type === 'ending') win.setTimeout(() => { if (!t.closed()) showEnding(e); }, 2600);
    });
    const speech = (body, id, text) => { const p = el('p', 'tb-speech'); p.append(el('b', '', label(id) + ': '), doc.createTextNode('«' + text + '»')); body.append(p); };

    /* ---------- globos y pistas ---------- */
    function paint() {
      const W = win.innerWidth, H = win.innerHeight, live = stage.bubbles();
      for (const [id, n] of bubbles) if (!live.some(b => b.id === id && b.text === n.dataset.text)) { n.remove(); bubbles.delete(id); }
      for (const b of live) {
        const head = E.participantMap?.readHead?.(b.id); let n = bubbles.get(b.id); if (!n) { n = el('div', 'tb-bubble', b.text); n.dataset.text = b.text; layer.append(n); bubbles.set(b.id, n); }
        const inside = head && head.x > -40 && head.x < W + 40 && head.y > 0 && head.y < H; n.hidden = !inside || !!t.dialog(); if (!inside) continue; const half = Math.min(130, W * .36); n.style.transform = 'translate(' + Math.round(Math.max(half + 6, Math.min(W - half - 6, head.x))) + 'px,' + Math.round(Math.max(96, head.y - 30)) + 'px) translate(-50%,-100%)';
      }
      const list = E.fighting() ? [] : stage.markers();
      for (const [id, n] of marks) if (!list.some(m => m.id === id)) { n.remove(); marks.delete(id); }
      for (const m of list) {
        const at = E.project?.(m); let n = marks.get(m.id); if (!n) { n = button('tb-clue', '', () => look(m.id)); n.append(pic(m.info.icon, '🔎'), el('small')); n.setAttribute('aria-label', 'Pista: ' + m.info.title); layer.append(n); marks.set(m.id, n); }
        n.lastChild.textContent = m.distance <= 9 ? 'Revisar' : Math.round(m.distance / 5) * 5 + ' pies'; const inside = at && at.x > 24 && at.x < W - 24 && at.y > 90 && at.y < H - 110; n.hidden = !inside || !!t.dialog(); if (inside) n.style.transform = 'translate(' + Math.round(at.x) + 'px,' + Math.round(at.y) + 'px) translate(-50%,-100%)';
      }
    }
    function look(id) { const m = stage.markers().find(x => x.id === id); if (!m) return; t.goTo(m, 7, () => openSpot(id)); }
    function openSpot(id) {
      const m = stage.markers().find(x => x.id === id); if (!m) return; const body = sheetOf('clue', m.info.title), names = root.FH_DND_TEXT; body.append(el('p', 'tb-speech', m.tries ? 'Le das otra vuelta. Algo se te escapa.' : 'Algo pasó aquí. ¿Cómo lo revisas?'));
      const grid = el('div', 'tb-grid'); for (const skill of [...new Set([m.info.skill, 'investigation', 'perception', 'religion'])].slice(0, 4)) { const b = button('tb-item with-pic', '', () => { closeDialog(); roll(skill, skill === m.info.skill ? m.info.dc : m.info.dc + 3, r => { const out = stage.investigate(id, {success: r.success}); story(out); }); }); b.append(pic(skill, '🎲'), el('strong', '', names?.skillName?.(skill) || skill), el('small', '', skill === m.info.skill ? 'Lo más indicado' : 'También puede servir')); grid.append(b); } body.append(grid);
    }
    function story(out) { if (!out?.notes.length) return; for (const n of out.notes) say(n, 5200); }

    /* ---------- hablar ---------- */
    function talk(id) {
      if (!stage.inCast(id)) return false; const body = sheetOf('talk', label(id)), npc = root.FHDndNpc?.publicView?.(E.mapActor(id)), mood = stage.greeting(id);
      body.append(el('p', 'tb-speech', mood ? '«' + mood + '»' : npc?.greeting ? '«' + npc.greeting + '»' : 'Te mira y espera a que hables.')); verbs(body, id); return true;
    }
    function verbs(body, id) {
      const grid = el('div', 'tb-grid tb-verbs'); for (const o of stage.options(id)) { const b = button('tb-item with-pic', '', () => run(id, o)); b.append(o.skill ? pic(o.skill, '💬') : el('span', 'tb-glyph', {rumors: '👂', guide: '📍', assembly: '📣'}[o.verb] || '💬'), el('strong', '', o.title), el('small', '', (o.skill ? (root.FH_DND_TEXT?.skillName?.(o.skill) || o.skill) + ' · ' : '') + o.help)); grid.append(b); }
      body.append(grid, el('p', 'tb-note', 'Lo que digas aquí corre de boca en boca.'));
    }
    function run(id, o) {
      if (o.pick) { const body = sheetOf('talk', '¿A quién acusas?'); const g = el('div', 'tb-grid'); for (const s of o.pick) g.append(button('tb-item', s.name, () => run(id, {...o, pick: null, target: s.id}))); body.append(g); return; }
      if (o.verb === 'pact' && stage.story().asked.courted && !stage.story().unmasked && !win.confirm('¿Aceptar? Le das la espalda a quien vio a los muertos.')) return;
      const done = r => answer(id, stage.choose(id, o.verb, {success: r.success, natural: r.natural, margin: r.margin, target: o.target}));
      if (!o.skill) return done({success: true, natural: null, margin: 0}); closeDialog(); const dc = stage.difficulty(id, o.verb); roll(o.skill, dc, r => done({success: r.success, natural: r.roll ?? null, margin: (r.total ?? (r.success ? dc : dc - 1)) - dc}));
    }
    function answer(id, out) {
      if (!out) return; const body = sheetOf('talk', label(id)); for (const l of out.lines) { speech(body, l.id, l.text); t.record(label(l.id) + ': «' + l.text + '»'); } for (const n of out.notes) body.append(el('p', 'tb-note', n)); if (!out.lines.length && !out.notes.length) body.append(el('p', 'tb-speech', 'Asiente en silencio.'));
      if (out.effects.some(e => ['attack', 'ending'].includes(e.type))) { body.append(button('tb-main', 'Seguir', closeDialog)); if (out.effects.some(e => e.type === 'attack')) win.setTimeout(closeDialog, 1800); return; } if (E.mapActor(id)?.hp > 0) verbs(body, id);
    }

    /* ---------- diario y final ---------- */
    function openJournal() {
      const v = stage.view(), body = sheetOf('story', 'Diario'); unread = 0; if (!v) { body.append(el('p', 'tb-note', 'Aún no hay nada que contar.')); return; }
      if (v.ending) body.append(el('h3', '', v.ending.title)); if (v.clues.length) { body.append(el('h3', '', 'Pistas (' + v.clues.length + ')')); const ul = el('ul', 'tb-notes'); for (const c of v.clues) ul.append(el('li', '', c)); body.append(ul); }
      const heard = v.journal.filter(j => j.tag !== 'pista'); if (heard.length) { body.append(el('h3', '', 'Lo que sabes')); const ul = el('ul', 'tb-notes'); for (const j of heard) ul.append(el('li', 'is-' + j.tag, j.text)); body.append(ul); }
      const over = stage.story().overheard || []; if (over.length) { body.append(el('h3', '', 'Lo que oíste al pasar')); const ul = el('ul', 'tb-notes'); for (const o of over.slice(0, 8)) ul.append(el('li', '', o.who + ': «' + o.text + '»')); body.append(ul); }
      if (!v.known) body.append(el('p', 'tb-note', 'Acércate a la gente y escucha. Alguien trae prisa por contar algo.')); else if (!v.ending) body.append(el('p', 'tb-note', 'Puedes respaldar, desmentir, investigar, acusar… o hacer un trato.'));
    }
    function showEnding(e) { banner(e.title); const body = sheetOf('ending', e.title); body.append(el('p', 'tb-speech', e.text)); if (e.xp) body.append(el('p', 'tb-note', 'Ganas ' + e.xp * Math.max(1, me().level) + ' PX.')); body.append(button('tb-main', 'Seguir jugando', () => { closeDialog(); if (e.xp) gainXp(e.xp * Math.max(1, me().level), 'Final:'); })); }

    /* ---------- DM ---------- */
    function dm(body, again) {
      const sw = el('label', 'tb-switch'), c = el('input'); c.type = 'checkbox'; c.checked = stage.on(); c.addEventListener('change', () => { stage.setOn(c.checked); }); sw.append(c, el('span', '', 'Historia viva: la gente piensa, habla y conspira por su cuenta')); body.append(sw); const v = stage.dmView();
      if (!v) { body.append(el('p', 'tb-note', stage.canStart() ? '«El testigo»: alguien vio muertos en el bosque y nadie le cree. Uno de los vecinos los levanta.' : 'Hacen falta al menos 4 personas en el mapa.')); if (stage.canStart()) body.append(el('h3', '', 'Quién levanta a los muertos'), ...[['evil', 'Es malvado'], ['grief', 'Busca a quien perdió'], ['guardian', 'Los mantiene dormidos'], [null, 'Que lo decida el azar']].map(([truth, text]) => button('tb-second', text, () => { const error = stage.begin({truth, forced: true}); if (error) throw Error(error); stage.setOn(true); say('La historia empieza.'); again(); }))); return; }
      const bar = (name, value) => { const r = el('div', 'tb-track'); const b = el('span', 'tb-bar'), i = el('i'); i.style.width = value + '%'; b.append(i); r.append(el('span', '', name), b, el('b', '', String(value))); return r; };
      body.append(el('h3', '', v.title + ' · ' + v.phase), el('p', 'tb-note', 'Testigo: ' + v.witness + '. Culpable: ' + v.villain + '. ' + v.truth), bar('Le creen al testigo', v.tracks.truth), bar('Creen que es cuento', v.tracks.cover), bar('Sospechan del culpable', v.tracks.exposure));
      if (stage.fault?.()) body.append(el('p', 'tb-note', 'El asalto no pudo empezar todavía (' + stage.fault() + '). Se vuelve a intentar solo.')); body.append(el('h3', '', 'Qué piensa cada quien')); for (const m of v.minds) { const line = el('div', 'tb-line'), info = el('span', 'tb-line-text'); info.append(el('strong', '', m.name + (m.gone ? ' (ya no está)' : '')), el('small', '', ({witness: 'Testigo', villain: 'Culpable', leader: 'Manda aquí', gossip: 'Todo lo cuenta', folk: 'Vecino'})[m.role] + ' · INT ' + m.int + ' · ' + (m.role === 'witness' || m.role === 'villain' ? '' : (m.belief >= 40 ? 'cree al testigo' : m.belief >= 10 ? 'empieza a creer' : m.belief > -10 ? 'duda' : m.belief > -40 ? 'cree que es cuento' : 'no se cree nada') + ' (' + m.belief + ') · ') + (m.suspect.length ? 'sospecha de ' + m.suspect.join(', ') : 'no sospecha de nadie') + (m.fear ? ' · con miedo' : ''))); line.append(info); body.append(line); }
      const fold = (title, rows) => { if (!rows.length) return; const d = el('details', 'tb-whispers'), ul = el('ul'); d.append(el('summary', '', title)); for (const r of rows) ul.append(el('li', '', r)); d.append(ul); body.append(d); };
      fold('Pistas del Director', v.hints.map(h => h.to + ' (INT ' + h.int + '): ' + h.text)); fold('Tiradas', v.log.map(l => l.text)); body.append(button('tb-second', 'Borrar esta historia', () => { if (win.confirm('¿Borrar la historia y empezar otra cuando quieras?')) { stage.setOn(false); stage.drop(); again(); } }));
    }
    return {paint, talk, openJournal, dm, unread: () => unread, active: () => !!stage.view()?.known || !!stage.invited(), close() { for (const n of [...bubbles.values(), ...marks.values()]) n.remove(); }};
  }
  return Object.freeze({mount});
});
