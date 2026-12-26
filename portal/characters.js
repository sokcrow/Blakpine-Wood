import '../juego/rules/dnd/fh-dnd-rules.js';
import '../juego/rules/dnd/fh-dnd-capacities.js';
import '../juego/rules/dnd/fh-dnd-sheet.js';
import {DC as T} from './character-strings.js';
/* Las hojas completas. Viven en el aparato de quien dirige; a cada jugador le llegan solo las suyas.
 * store: {list, can, save, mute, on}. people(): quienes están en la partida. */
export function mountCharacters({host, store, uid, dm, people = () => [], isCurrent = () => true}) {
  let closed = false, frame = null, ticket = null, note = '', shown = '';
  const current = () => !closed && isCurrent(), el = (tag, text, cls = '') => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
  const status = el('p', T.loading, 'nota'), controls = el('div', undefined, 'acciones'), list = el('div'), frames = el('div'); host.replaceChildren(status, controls, list, frames);
  const button = (label, act, cls = '') => { const b = el('button', label, cls); b.type = 'button'; b.onclick = () => { if (!current()) return; try { act(); } catch (error) { say(error); } }; return b; };
  const say = error => { note = /NO_ROOM/.test(error?.message) ? T.noRoom : /TABLE_OFF/.test(error?.message) ? T.off : T.error; status.textContent = note; };
  const stop = () => { frame?.remove(); frame = null; ticket = null; frames.replaceChildren(); };
  function launch(record = null) {
    stop(); const id = ticket = crypto.randomUUID(), f = frame = el('iframe'); f.title = T.create; f.className = 'hoja-marco'; f.src = '../juego/character-creator.html#' + id;
    f.onload = () => { if (current() && f === frame) f.contentWindow.postMessage({type: 'DND_CREATOR_INIT', requestId: id, record}, location.origin); }; frames.append(button(T.close, stop, 'callado'), f); f.scrollIntoView({block: 'start'});
  }
  function draw() {
    if (!current()) return; const all = store.list(), group = people().filter(p => !p.out), key = JSON.stringify([all.map(r => [r.id, r.at, r.status]), group.map(p => [p.uid, p.name, p.mute]), store.can(), note]); if (key === shown) return; shown = key;
    const can = store.can(); status.textContent = note || (can ? T.scope : T.permission); note = ''; controls.replaceChildren(); list.replaceChildren();
    if (dm) { const pick = el('select'); pick.setAttribute('aria-label', T.assign); for (const p of group) { const o = el('option', p.uid === uid ? T.self : p.name); o.value = p.uid; pick.append(o); } if ([...pick.options].some(o => o.value === host.dataset.owner)) pick.value = host.dataset.owner; pick.onchange = () => { host.dataset.owner = pick.value; }; host.dataset.owner = pick.value; controls.append(pick); }
    const make = button(T.create, () => launch()); make.disabled = !can; controls.append(make);
    if (dm) { const best = el('a', T.bestiary, 'boton'); best.href = '../juego/dnd-workbench.html'; best.target = '_blank'; best.rel = 'noopener'; controls.append(best); for (const p of group.filter(p => p.uid !== uid)) { const l = el('label', p.name + ': ' + T.grant.toLowerCase(), 'permiso'), c = el('input'); c.type = 'checkbox'; c.checked = !p.mute; c.onchange = () => store.mute(p.uid, !c.checked); l.append(c); controls.append(l); } }
    if (!all.length) list.append(el('p', T.empty));
    for (const r of all) {
      let p; try { p = JSON.parse(r.sheetJson); if (!globalThis.FHDndSheet.valid(p)) throw Error('DND_SHEET_INVALID'); } catch { list.append(el('p', r.name + ': ' + T.broken)); continue; }
      const card = el('article', undefined, 'panel'), who = dm && group.find(g => g.uid === r.ownerUid)?.name; card.append(el('h3', r.name), el('p', [T[r.status], who, T.level + ' ' + p.level, T.hp + ' ' + p.hp + '/' + p.maxHp, T.ac + ' ' + p.armorClass].filter(Boolean).join(', ')));
      const d = el('details'); d.append(el('summary', T.review)); const view = el('iframe'); view.title = T.review; view.loading = 'lazy'; view.className = 'hoja-marco'; view.src = '../juego/character-creator.html#' + r.id; view.onload = () => { if (current()) view.contentWindow.postMessage({type: 'DND_CREATOR_REVIEW', requestId: r.id, record: {id: r.id, name: p.name, sheet: p}}, location.origin); }; d.append(view); card.append(d);
      const act = el('div', undefined, 'acciones'); if (dm) for (const [next, label] of [['approved', T.approve], ['rejected', T.reject]]) { if (r.status !== next) act.append(button(label, () => store.save({...r, status: next}))); } else if (r.status !== 'approved' && can) act.append(button(T.reopen, () => launch({id: r.id, name: p.name, sheet: p}))); if (act.childElementCount) card.append(act); list.append(card);
    }
  }
  function receive(e) {
    if (!current() || e.origin !== location.origin || !frame || e.source !== frame.contentWindow || e.data?.type !== 'DND_CREATOR_SAVE' || e.data.requestId !== ticket) return; if (!store.can()) return stop();
    const p = e.data.record?.sheet, sheetJson = JSON.stringify(p); if (!globalThis.FHDndSheet.valid(p) || typeof p.name !== 'string' || !p.name.trim() || p.name.length > 100 || !Number.isInteger(p.level) || p.level < 1 || p.level > 20 || sheetJson.length > 262144) return say();
    const old = store.list().find(r => r.id === e.data.record.id); try { store.save({id: old?.id || crypto.randomUUID(), ownerUid: old?.ownerUid || (dm ? host.dataset.owner || uid : uid), name: p.name, sheetJson, status: dm ? 'approved' : 'pending'}); stop(); note = T.saved; shown = ''; draw(); } catch (error) { say(error); }
  }
  window.addEventListener('message', receive); const off = store.on(draw); draw();
  return () => { closed = true; off(); stop(); window.removeEventListener('message', receive); };
}
