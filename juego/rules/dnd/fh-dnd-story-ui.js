/* Blakpine Wood — pantalla de la historia viva: globos de diálogo, pistas en el mapa, charla,
 * diario y vista del DM. Usa las piezas de la Mesa D&D (FHDndTable). Exclusivo del modo D&D. */
(function (root, factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; root.FHDndStoryUi = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function mount(t) {
    const {root, doc, win, E, stage, el, button, pic, sheetOf, closeDialog, banner, label, goNear, chips, gainXp, me, roll, layer} = t; if (!stage) return null;
    // Lo que lee el jugador no revela nombres que su personaje no sabe; los que oye en una frase ya le suenan.
    const Npc = root.FHDndNpc, people = () => (E.mapIds?.() || []).map(id => E.mapActor(id)).filter(Boolean), names = () => root.FH_DND_BESTIARY_TEXT?.names, veil = text => Npc?.veil ? Npc.veil(text, people(), names()) : text;
    const say = (text, ms) => t.say(veil(text), ms), someone = id => t.someone?.(id) || label(id), who = id => E.perceives(E.mapActor(id)) ? label(id) : 'Alguien';
    const listenTo = (text, tongue) => { if (!tongue && Npc?.mentions) for (const a of Npc.mentions(text, people())) a.npc.heard = true; };
    const bubbles = new Map(), marks = new Map(), desk = root.FHDndStoryDesk?.mount({root, doc, win, stage, el, button, say, me}) || null, tongues = root.FHDndTongues; let unread = 0;
    stage.whileDialog(() => !!t.dialog());
    stage.listen(e => {
      if (e.type === 'line') { listenTo(e.text, e.tongue); t.record(who(e.id) + ': ' + (e.tongue ? '(en ' + tongues.name(e.tongue) + ')' : '«' + e.text + '»'), e.id + '|' + e.text, e.tongue ? tongues.draw(doc, e.text, e.tongue) : null); }
      else if (e.type === 'note') { say(e.text, 4200); unread++; }
      else if (e.type === 'xp') gainXp(e.amount * Math.max(1, me().level), e.why + ':');
      else if (e.type === 'gold') { const inv = me().inventory; if (inv?.coins) { inv.coins.gp = (inv.coins.gp || 0) + e.amount; say('Recibes ' + e.amount + ' po.', 2600); } }
      else if (e.type === 'approach') say(someone(e.id) + ' quiere hablar contigo.', 4200);
      else if (e.type === 'danger') { banner('¡Peligro!'); say(e.text, 5200); unread++; }
      else if (e.type === 'ending') {
        // El final espera a que cierres lo que estás leyendo o tirando.
        const show = () => { if (t.closed()) return; if (t.dialog() || doc.querySelector('.dnd-roll-overlay')) { win.setTimeout(show, 900); return; } showEnding(e); }; win.setTimeout(show, 2600);
      }
    });
    // Lo que no se entiende se dibuja en runas; el texto de verdad nunca llega a la pantalla.
    const voice = h => h.tongue ? tongues.draw(doc, h.text, h.tongue) : doc.createTextNode('«' + h.text + '»');
    const speech = (body, id, text) => { const p = el('p', 'tb-speech'); p.append(el('b', '', label(id) + ': '), voice(stage.heard(id, text))); body.append(p); };

    /* ---------- globos y pistas ---------- */
    // Quien tiene una frase la dice en su globo cuando te acercas (y otra vez al minuto y medio), aunque no esté en ninguna historia.
    const greeted = new Map(); let bark = null, barkAt = 0;
    function barks() {
      const now = Date.now(); if (bark && now > bark.until) bark = null; if (now - barkAt < 700) return bark ? [bark] : []; barkAt = now;
      if (bark || t.dialog() || E.fighting() || me().hp <= 0) return bark ? [bark] : []; const p = E.player(), at = id => E.mapActor(id)?.mapParticipant;
      for (const id of E.mapIds()) {
        const a = E.mapActor(id), m = at(id); if (now - (greeted.get(id) || -1e9) < 90000 || !(a?.hp > 0) || m.relation === 'hostile' || m.position.floor !== p.floor || Math.hypot(m.position.x - p.x, m.position.z - p.z) > 4.6 || !E.perceives(a)) continue;
        greeted.set(id, now); const text = root.FHDndNpc?.publicView?.(a)?.greeting; if (!text || stage.inCast(id)) continue;
        const h = tongues ? tongues.hear(me(), a, text) : {text, tongue: null}; bark = {id, ...h, until: now + 4200 + h.text.length * 45}; t.record(label(id) + ': ' + (h.tongue ? '(en ' + tongues.name(h.tongue) + ')' : '«' + h.text + '»'), id + '|' + h.text, h.tongue ? tongues.draw(doc, h.text, h.tongue) : null); break;
      }
      return bark ? [bark] : [];
    }
    function paint() {
      const W = win.innerWidth, H = win.innerHeight, told = stage.bubbles(), live = told.concat(barks().filter(b => !told.some(x => x.id === b.id)));
      for (const [id, n] of bubbles) if (!live.some(b => b.id === id && b.text === n.dataset.text)) { n.remove(); bubbles.delete(id); }
      const taken = [];
      for (const b of live) {
        const head = E.participantMap?.readHead?.(b.id); let n = bubbles.get(b.id); if (!n) { n = el('div', 'tb-bubble' + (b.tongue ? ' is-runes' : '')); n.append(b.tongue ? voice(b) : b.text); n.dataset.text = b.text; layer.append(n); bubbles.set(b.id, n); root.FHDndActors?.speak(b.id, b.text); }
        const inside = head && E.perceives(E.mapActor(b.id)) && head.x > -40 && head.x < W + 40 && head.y > 0 && head.y < H; n.hidden = !inside || !!t.dialog(); if (!inside) continue;
        // Lo que ya se lee en un globo no se repite en el registro; en vertical, el globo no se mete bajo los botones.
        for (const p of doc.querySelectorAll('.tb-log p:not(.spoken)')) if (p.dataset.spoken === b.id + '|' + b.text) p.classList.add('spoken');
        const half = Math.min(130, W * .36), edge = W <= 640 ? 68 : 6; const x = Math.round(Math.max(half + 6, Math.min(W - half - edge, head.x))), w = n.offsetWidth || 0, h = n.offsetHeight || 0; let y = Math.round(Math.max(96, head.y - 30));
        // Dos globos juntos se apilan en vez de taparse; si arriba no cabe, el nuevo va debajo.
        for (const r of taken) if (Math.abs(x - r.x) < (w + r.w) / 2 + 4 && y > r.y - r.h - 4 && y - h < r.y + 4) y = r.y - r.h - 6 - h > 8 ? r.y - r.h - 6 : r.y + h + 6;
        taken.push({x, y, w, h}); n.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-100%)';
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
    function subjects(body, id, sid) { const list = stage.topics(id); if (list.length > 1) body.append(chips(list.map(x => ({id: x.sid, label: veil(x.label)})), sid, r => talk(id, r.id))); }
    function talk(id, sid = null, words = '') {
      if (!stage.inCast(id)) return false; sid = sid || stage.topics(id)[0]?.sid; if (!sid) return false; const body = sheetOf('talk', label(id)), npc = root.FHDndNpc?.publicView?.(E.mapActor(id)), mood = stage.greeting(id, sid); subjects(body, id, sid);
      const said = words || mood || npc?.greeting, p = el('p', 'tb-speech', said ? '' : 'Te mira y espera a que hables.'); if (said) p.append(voice(stage.heard(id, said))); const pic = root.FHDndActors?.portrait(doc, id); if (pic) p.prepend(pic); body.append(p); t.social?.note(body, id); verbs(body, id, sid); return true;
    }
    function verbs(body, id, sid) {
      const grid = el('div', 'tb-grid tb-verbs'), ask = t.social?.ask?.(id, words => talk(id, sid, words)); if (ask) grid.append(ask); for (const o of stage.options(id, sid)) { const b = button('tb-item with-pic', '', () => run(id, o, sid)); b.append(o.skill ? pic(o.skill, '💬') : el('span', 'tb-glyph', {rumors: '👂', guide: '📍', assembly: '📣', mediate: '🤝'}[o.verb] || '💬'), el('strong', '', veil(o.title)), el('small', '', (o.skill ? (root.FH_DND_TEXT?.skillName?.(o.skill) || o.skill) + ' · ' : '') + veil(o.help))); grid.append(b); }
      body.append(grid); t.social?.offer(body, id, (kind, success) => answer(id, stage.magic(id, kind, success, sid), sid), () => talk(id, sid)); body.append(el('p', 'tb-note', 'Lo que digas aquí corre de boca en boca.'));
    }
    const pickName = s => { const a = E.mapActor(s.id); return !a || !Npc?.met || Npc.met(a) || a.npc?.heard ? s.name : label(s.id); };
    function run(id, o, sid) {
      if (o.pick) { const body = sheetOf('talk', '¿A quién acusas?'); const g = el('div', 'tb-grid'); for (const s of o.pick) g.append(button('tb-item', pickName(s), () => run(id, {...o, pick: null, target: s.id}, sid))); body.append(g); return; }
      if (o.verb === 'pact' && stage.story(sid).asked.courted && !stage.story(sid).unmasked && !win.confirm('¿Aceptar? Le das la espalda a quien dio la voz de alarma.')) return;
      const done = r => answer(id, stage.choose(id, o.verb, {success: r.success, natural: r.natural, margin: r.margin, target: o.target}, sid), sid);
      if (o.skill && stage.compelled(id, sid) && !['redeem', 'read'].includes(o.verb)) return done({success: true, natural: null, margin: 5});
      if (!o.skill) return done({success: true, natural: null, margin: 0}); closeDialog(); const dc = stage.difficulty(id, o.verb, sid); roll(o.skill, dc, r => done({success: r.success, natural: r.roll ?? null, margin: (r.total ?? (r.success ? dc : dc - 1)) - dc}));
    }
    function answer(id, out, sid) {
      if (!out) return; const body = sheetOf('talk', label(id)); subjects(body, id, sid); for (const l of out.lines) { listenTo(stage.heard(l.id, l.text).text, stage.heard(l.id, l.text).tongue); speech(body, l.id, l.text); const h = stage.heard(l.id, l.text); t.record(label(l.id) + ': ' + (h.tongue ? '(en ' + tongues.name(h.tongue) + ')' : '«' + h.text + '»')); } for (const n of out.notes) body.append(el('p', 'tb-note', veil(n))); if (!out.lines.length && !out.notes.length) body.append(el('p', 'tb-speech', 'Asiente en silencio.'));
      if (out.effects.some(e => ['attack', 'ending'].includes(e.type))) { body.append(button('tb-main', 'Seguir', closeDialog)); if (out.effects.some(e => e.type === 'attack')) win.setTimeout(closeDialog, 1800); return; } if (E.mapActor(id)?.hp > 0) verbs(body, id, sid);
    }

    /* ---------- diario y final ---------- */
    const veilName = n => { const a = people().find(x => x.npc?.name === n); return a ? label(E.mapIds().find(id => E.mapActor(id) === a)) : n; };
    function openJournal() {
      const body = sheetOf('story', 'Diario'), views = stage.views().filter(v => v.known); unread = 0; const listOf = rows => { const ul = el('ul', 'tb-notes'); for (const [text, cls] of rows) ul.append(el('li', cls || '', veil(text))); return ul; };
      for (const v of views.sort((a, b) => !!a.ending - !!b.ending)) {
        body.append(el('h3', '', views.length > 1 ? veil(v.topic) + (v.ending ? ' · ' + v.ending.title : '') : v.ending ? v.ending.title : v.topic));
        const facts = v.journal.filter(j => j.tag !== 'pista').map(j => [j.text, 'is-' + j.tag]); if (facts.length) body.append(listOf(facts)); if (v.clues.length) body.append(el('p', 'tb-note', v.clues.length === 1 ? '1 pista' : v.clues.length + ' pistas'), listOf(v.clues.map(c => [c])));
      }
      const over = stage.overheard(); if (over.length) body.append(el('h3', '', 'Lo que oíste al pasar'), (() => { const ul = el('ul', 'tb-notes'); for (const o of over.slice(0, 8)) { const li = el('li', '', veilName(o.who) + ': '); li.append(voice(o)); if (o.tongue) li.append(el('small', 'tb-tongue', ' ' + tongues.name(o.tongue))); ul.append(li); } return ul; })());
      if (!views.length) body.append(el('p', 'tb-note', 'Acércate a la gente y escucha. Alguien trae prisa por contar algo.')); else if (views.some(v => !v.ending)) body.append(el('p', 'tb-note', 'Puedes tomar partido, investigar, mediar… o hacer un trato.'));
    }
    function showEnding(e) { banner(e.title); const body = sheetOf('ending', e.title); body.append(el('p', 'tb-speech', veil(e.text))); if (e.xp) body.append(el('p', 'tb-note', 'Ganas ' + e.xp * Math.max(1, me().level) + ' PX.')); body.append(button('tb-main', 'Seguir jugando', () => { closeDialog(); if (e.xp) gainXp(e.xp * Math.max(1, me().level), 'Final:'); })); }

    /* ---------- DM ---------- */
    const dm = (body, again) => desk?.render(body, again);
    return {paint, talk, openJournal, dm, unread: () => unread, active: () => stage.views().some(v => v.known) || !!stage.invited(), close() { for (const n of [...bubbles.values(), ...marks.values()]) n.remove(); }};
  }
  return Object.freeze({mount});
});
