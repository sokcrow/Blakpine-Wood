import {S} from './strings.js';
import {icon} from './iconos.js';
import {firebaseConfig, configured} from './config.js';
import {onlyDigits, showNumber, readNumber} from './number-model.js';
import {mountWheel} from './rueda.js';
import {drums, numberInput, numberShow} from './cifras.js';
import {embers} from './lumbre.js';
import {fuse} from './mecha.js';
import {asCampaign} from './libro.js';
import {campaignAccess} from './cartridge-access.js';
import {cartridgeError} from './cartridge-strings.js';

const $ = (s, from = document) => from.querySelector(s), app = $('#app'), nav = $('#nav'), notice = $('#notice');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const link = (text, url, cls = '', mark = '') => `<a class="${cls}" href="${esc(url)}">${mark ? icon(mark) : ''}<span>${esc(text)}</span></a>`;
const button = (text, act, cls = '', mark = '') => `<button type="button" class="${cls}" data-act="${act}">${mark ? icon(mark) : ''}<span>${esc(text)}</span></button>`;
const field = (id, label, {type = 'text', value = '', hint = '', more = ''} = {}) => `<div class="campo"><label for="${id}">${esc(label)}</label><input id="${id}" name="${id}" type="${type}" value="${esc(value)}" required ${hint ? `aria-describedby="${id}-nota"` : ''} ${more}>${hint ? `<small id="${id}-nota">${esc(hint)}</small>` : ''}</div>`;
const passwordField = fresh => `<div class="campo"><label for="password">${S.auth.password}</label><div class="clave"><input id="password" name="password" type="password" required minlength="${fresh ? 8 : 6}" maxlength="128" spellcheck="false" autocomplete="${fresh ? 'new-password' : 'current-password'}" ${fresh ? 'aria-describedby="password-nota"' : ''}><button type="button" class="ver" data-act="see" aria-controls="password" aria-pressed="false">${S.auth.show}</button></div>${fresh ? `<small id="password-nota">${S.auth.passwordHint}</small>` : ''}</div>`;
const nameField = (value = '') => field('displayName', S.home.who, {value, hint: S.home.whoHint, more: 'minlength="3" maxlength="32" autocomplete="nickname" spellcheck="false"'});
const numberField = (value = '') => `<div class="campo numero"><label for="numero">${S.home.number}</label><div class="ruletas">${drums()}<input id="numero" name="numero" type="text" inputmode="numeric" autocomplete="off" required value="${esc(showNumber(value))}"></div></div>`;
// La rueda para elegir. Cada pétalo es una opción con su escena; la de arriba es la elegida.
const petal = ({name, value, art, on, cls = '', title, more = ''}) => `<label class="petalo ${cls}"><input type="radio" name="${name}" value="${esc(value)}" ${on ? 'checked' : ''}><span class="vidrio" data-arte="${esc(art)}"></span><span class="letrero"><strong>${esc(title)}</strong>${more}</span><span class="sombra"></span></label>`;
const step = (n, label) => n ? `<b class="paso" aria-label="Paso ${n}">${n}</b>${esc(label)}` : esc(label);
const wheel = (id, label, petals, n = 0) => `<fieldset class="rueda" id="${id}" data-n="${petals.length}"><legend>${step(n, label)}</legend><span class="aro" aria-hidden="true"></span>${petals.map(petal).join('')}${petals.length > 1 ? `<button type="button" class="gira izq" data-gira="-1" aria-label="${S.wheel.left}">${icon('atras')}</button><button type="button" class="gira der" data-gira="1" aria-label="${S.wheel.right}">${icon('atras')}</button>` : ''}</fieldset>`;
const spin = (id, more) => { const el = $('#' + id); if (el) leave.push(mountWheel(el, more)); };
// Ir a una pantalla; si ya se estaba en ella, se vuelve a dibujar.
const to = hash => { if (location.hash.slice(1) === hash) void render(); else location.hash = hash; };
const words = (...v) => v.filter(Boolean).join(' · ');

let data = null, me = null, epoch = 0, leave = [], broken = false, actions = {}, playing = null, busy = false;
// Lo que alguien ya escribió no se pierde si primero tiene que hacer su cuenta.
const kept = {number: '', name: '', next: ''};

// ---- avisos: abajo, junto al pulgar. Con «Deshacer» cuando se puede, en vez de preguntar antes.
let quiet = 0;
function say(text = '', {bad = false, undo = null, stay = false} = {}) {
  clearTimeout(quiet); notice.className = bad ? 'mal' : ''; notice.replaceChildren();
  if (!text) return; const p = document.createElement('p'); p.textContent = text; notice.append(p);
  if (undo) { const b = document.createElement('button'); b.type = 'button'; b.textContent = S.table.undo; b.onclick = () => { say(); undo().catch(fail); }; notice.append(b); }
  if (!stay) quiet = setTimeout(() => say(), undo ? 9000 : 6000);
}
function reason(error) {
  const c = String(error?.code || error?.message || ''), E = S.errors, hit = (...w) => w.some(v => c.includes(v));
  if (hit('TICKET_INVALID')) return E.ticketShape; if (hit('TICKET_UNKNOWN')) return E.ticket; if (hit('FILE_NEWER')) return E.fileNewer; if (hit('FILE_INVALID')) return E.file; if (hit('NO_ROOM')) return E.noRoom; if (hit('DISPLAY_NAME')) return E.name; if (hit('CAMPAIGN_NAME')) return E.game;
  if (hit('ACCOUNT_REQUIRED')) return S.create.needAccount; if (hit('network-request-failed', 'unavailable')) return E.network; if (hit('email-already-in-use', 'credential-already-in-use')) return E.emailUsed;
  if (hit('invalid-email')) return E.email; if (hit('weak-password')) return E.weak; if (hit('invalid-credential', 'wrong-password', 'user-not-found')) return E.login; if (hit('too-many-requests')) return E.many; if (hit('permission-denied', 'unauthenticated')) return E.denied; if (hit('NO_SERVICE')) return E.service;
  console.error('[Lumen]', error); return E.other;
}
const fail = error => say(reason(error), {bad: true});
const guestsOff = error => /admin-restricted-operation|operation-not-allowed/.test(error?.code || '');

// ---- piezas que se repiten
function form(id, run) {
  const f = $('#' + id); if (!f) return;
  f.addEventListener('submit', async event => {
    event.preventDefault(); if (busy) return; const b = $('button[type=submit]', f), was = b.innerHTML; for (const e of f.querySelectorAll('.error')) e.remove(); for (const i of f.querySelectorAll('[aria-invalid]')) i.removeAttribute('aria-invalid');
    busy = true; b.disabled = true; b.textContent = S.loading; say();
    try { await opening; if (!data) throw Error('NO_SERVICE'); await run(Object.fromEntries(new FormData(f))); }
    catch (error) {
      // El error va junto al campo que lo causó, y el cursor también.
      const c = String(error?.code || error?.message), where = /TICKET/.test(c) ? '#numero' : /DISPLAY_NAME/.test(c) ? '#displayName' : /CAMPAIGN_NAME/.test(c) ? '#name' : /email/.test(c) ? '#email' : /password|credential/.test(c) ? '#password' : '', input = where && $(where, f), p = document.createElement('p');
      p.className = 'error'; p.id = id + '-error'; p.setAttribute('role', 'alert'); p.textContent = reason(error);
      if (input) { input.closest('.campo').append(p); input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-errormessage', p.id); input.focus(); } else b.before(p);
    } finally { busy = false; if (b.isConnected) { b.disabled = false; b.innerHTML = was; } }
  });
}
app.addEventListener('click', async event => {
  const b = event.target.closest('[data-act]'); if (!b || b.disabled) return; const [act, arg] = b.dataset.act.split(':');
  if (act === 'see') { const i = $('#password'), on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.setAttribute('aria-pressed', String(on)); b.textContent = on ? S.auth.hide : S.auth.show; return; }
  if (!actions[act]) return; b.disabled = true; try { await actions[act](arg, b); } catch (error) { fail(error); } finally { if (b.isConnected) b.disabled = false; }
});
// Cambia solo la parte que cambió: lo que se está escribiendo y el botón que se está tocando no se mueven.
const drawn = new WeakMap(); function paint(id, html) { const n = $('#' + id); if (n && drawn.get(n) !== html) { drawn.set(n, html); n.innerHTML = html; } }
const screen = (html, cls = '') => { app.className = cls; app.innerHTML = html; const n = $('#numero'); if (n) numberInput(n); };
const paper = (inner, id = '') => `<div class="papel"${id ? ` id="${id}"` : ''}>${inner}</div>`;

async function enterWith({numero, displayName}) {
  const number = readNumber(numero); kept.number = number;
  if (!me) { kept.name = displayName || ''; try { me = await data.session.guest(displayName); } catch (error) { if (!guestsOff(error)) throw error; kept.next = 'entrar/' + number; location.hash = 'registro'; say(S.errors.guestOff, {stay: true}); return; } }
  const id = await data.join(number); kept.number = ''; to('mesa/' + id);
}
const ticketForm = (id, value = '') => `<form id="${id}" novalidate>${numberField(value)}${me ? '' : nameField(kept.name)}<button type="submit" class="oro">${S.home.enter}</button>${me ? '' : `<p class="nota">${S.home.free}</p>`}</form>`;

// ---- inicio: lo primero es el número, porque casi todos llegan con uno
function home(number = '') {
  const H = S.home, M = S.modes, W = {dnd: () => button(H.solo, 'solo', 'filo'), legacy: () => link(H.map, '../index.html?editor=1', 'boton filo'), 'moon-system': () => `<p class="nota">${H.soon}.</p>`};
  screen(`<section class="portada"><canvas class="chispas" aria-hidden="true"></canvas><span class="resplandor" aria-hidden="true"></span><div class="portada-texto"><h1>${S.brand}</h1><p>${H.lead}</p></div>
    ${paper(`<h2>${H.have}</h2>${ticketForm('entrar', number || kept.number)}`, 'boleto')}</section>
    <section class="dirigir"><h2>${H.host}</h2><p>${H.hostText}</p><div class="acciones">${link(H.open, '#nueva', 'boton oro')}</div></section>
    <section class="mundos">${wheel('mundo', H.playable, Object.keys(M).map((k, i) => ({name: 'mundo', value: k, art: k, title: M[k].name, on: !i, cls: k})))}<div class="cubo" id="mundo-texto" aria-live="polite"></div></section>`, 'inicio');
  const about = k => paint('mundo-texto', `<p>${M[k].text}</p>${W[k]()}`); about('dnd'); spin('mundo', {pick: about}); leave.push(embers($('.chispas')));
  form('entrar', enterWith); actions = {solo: () => play({map: 'odhar', id: 'solo'})};
}

// ---- mis partidas: una rueda de vitrales. La que tiene la mesa abierta sale primero y encendida.
function games() {
  const G = S.games; let list = [], keys = '', chosen = '', stopWheel = null;
  screen(`<div class="cabeza centro"><h1>${G.title}</h1></div><div id="estante"></div><div class="cubo" id="elegida" aria-live="polite"></div><div class="pie-partidas" id="pie"></div>`, 'partidas');
  const art = g => g.map && S.places[g.map] ? g.map : g.ruleset, find = () => list.find(g => g.id === chosen) || list[0];
  function under() {
    if (chosen === 'nueva') return paint('elegida', `<p>${me.guest ? S.create.needAccount : G.createText}</p>${link(me.guest ? S.auth.signup : G.create, '#nueva', 'boton oro')}`); if (chosen === 'numero') return paint('elegida', `<p>${G.anotherText}</p>${link(G.another, '#entrar', 'boton oro')}`);
    const g = find(); if (!g) return; paint('elegida', `<p class="${g.here ? 'viva' : ''}">${g.here ? `${icon('vela')} <strong>${g.mine && g.lit ? G.lit : G.here}</strong> ` : ''}<span>${esc(g.mine ? g.people ? G.people(g.people) : G.nobody : G.play(g.dm) + (g.hero ? `, llevas a ${g.hero.name}` : ''))}</span></p>${link(g.mine ? G.openMine : g.here ? G.enterNow : G.openTheirs, '#mesa/' + g.id, 'boton oro')}${g.mine ? '' : button(G.forget, 'forget:' + g.id, 'callado')}`);
  }
  function draw() {
    const key = JSON.stringify(list.map(g => [g.id, g.name, g.map, g.here])); if (key !== keys) {
      keys = key; const extra = [{name: 'partida', value: 'numero', art: 'numero', cls: 'mas', title: G.another}, {name: 'partida', value: 'nueva', art: 'nueva', cls: 'mas', title: G.create}]; if (![...list.map(g => g.id), 'nueva', 'numero'].includes(chosen)) chosen = list[0]?.id || 'numero';
      stopWheel?.(); paint('estante', wheel('partidas', G.title, [...list.map(g => ({name: 'partida', value: g.id, art: art(g), cls: g.here ? 'encendida' : '', title: g.name, more: g.mine ? `<b class="liston">${G.host}</b>` : ''})), ...extra].map(p => ({...p, on: p.value === chosen})))); stopWheel = mountWheel($('#partidas'), {pick: v => { chosen = v; under(); }, open: v => { location.hash = v === 'nueva' ? 'nueva' : v === 'numero' ? 'entrar' : 'mesa/' + v; }});
    }
    under(); const old = data.archived(); paint('pie', `${me.guest ? link(S.account.guestTitle, '#cuenta', 'callado') : `<button type="button" class="callado" data-act="file">${esc(G.bring)}</button>`}${old.length ? `<details><summary>${G.trunk}</summary><ul class="gente">${old.map(g => `<li><strong>${esc(g.name)}</strong>${button(G.takeOut, 'takeOut:' + g.id, 'callado')}</li>`).join('')}</ul></details>` : ''}`);
  }
  leave.push(() => stopWheel?.(), data.list(v => { list = v; draw(); }));
  actions = {file: () => bringFile(), forget(id) { const g = find(), undo = data.leave(id.slice(1)); say(G.forgot(g.name), {undo: async () => undo()}); }, async takeOut(id) { const g = data.game(id); await data.archive(id, false); chosen = id; keys = ''; draw(); say(G.tookOut(g.name)); }};
}
// Una partida que viene en un archivo. Si ya estaba aquí, se puede deshacer.
function bringFile() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.lumen,application/json'; i.onchange = async () => {
    const f = i.files?.[0]; if (!f) return; try { if (f.size > 12e6) throw Error('FILE_INVALID'); const v = data.openFile(await f.text()); let back = () => {}; if (v.world) back = putWorld(v.id, v.world); say(S.games.brought(v.name), {undo: async () => { v.undo(); back(); }}); } catch (error) { fail(error); }
  }; i.click();
}
// Lo que pasó en los mapas lo guarda el motor aparte (juego/mundo/mesa.js). Aquí solo se empaca y se devuelve a su sitio.
const NOW = 'mesa.actual', BOX = 'mesa.guardado.', WORLD = /^lumen\.[\w.·-]{1,60}$/;
function takeWorld(id) { try { if (localStorage.getItem(NOW) !== id) return JSON.parse(localStorage.getItem(BOX + id)); const out = {}; for (const k of Object.keys(localStorage)) if (WORLD.test(k) && !['lumen.heroes', 'lumen.sabe'].includes(k)) out[k] = localStorage.getItem(k); return out; } catch { return null; } }
function putWorld(id, world) { const was = localStorage.getItem(BOX + id), now = localStorage.getItem(NOW); try { localStorage.setItem(BOX + id, JSON.stringify(world)); } catch { throw Error('NO_ROOM'); } if (now === id) localStorage.setItem(NOW, 'antes'); return () => { if (was === null) localStorage.removeItem(BOX + id); else localStorage.setItem(BOX + id, was); }; }

// ---- crear una partida: nombre y juego, nada más
function newGame() {
  const N = S.create, M = S.modes, about = k => paint('juego-texto', `<p>${esc(M[k].text)}</p>`);
  screen(`<div class="cabeza centro"><h1>${N.title}</h1></div><form id="nueva" novalidate>${wheel('juego', N.game, ['dnd', 'legacy'].map((k, i) => ({name: 'ruleset', value: k, art: k, title: M[k].name, on: !i})))}<div class="cubo" id="juego-texto" aria-live="polite"></div>${paper(`${field('name', N.name, {more: `maxlength="80" autocomplete="off" placeholder="${esc(N.nameExample)}"`})}<button type="submit" class="oro">${N.action}</button><p class="nota">${N.after}</p>`)}</form>`, 'nueva');
  about('dnd'); spin('juego', {pick: about}); actions = {}; form('nueva', async v => { location.hash = 'mesa/' + await data.create(v); });
}

// ---- la mesa: la misma página para quien dirige y para quien juega; cambia lo que cada quien puede hacer
async function table(ticket, id, then) {
  const T = S.table, J = S.join; let it; try { it = await data.open(id); } catch (error) { if (!/NO_GAME/.test(error.message)) throw error; screen(`<div class="cabeza"><h1>${T.gone}</h1><p>${T.goneHint}</p></div><div class="acciones">${link(S.games.back, '#partidas', 'boton oro')}</div>`, 'angosta'); return; }
  if (ticket !== epoch) return; const t = it.table, dm = it.dm; let ready = '', pick = null, auto = then === 'jugar', shownNumber = '', stopWheel = null, mark = null;
  // La primera vez se guía con dos pasos: pasar el número y empezar. Después, lo primero es seguir jugando.
  const guided = dm && data.game(id)?.ruleset === 'dnd' && !data.game(id).table;
  const game = () => dm ? data.game(id) : t.data, dmName = () => (dm ? me.name : t.data?.people.find(p => p.dm)?.name || t.info?.dm || data.seat(t.number)?.dm) || J.dm, lit = () => dm ? !!game().table?.open : t.state === 'dentro' && !!t.data?.table, myHero = () => dm ? game().hero : t.hero;
  function frame(g) {
    const kind = (dm ? 'dm' : 'ju') + (g?.ruleset || ''); if (ready === kind) return; ready = kind; stopWheel = null;
    screen(`<header id="cartel"></header><section id="tocan" aria-live="assertive"></section><div class="mesa-orden"><section id="jugar"></section>${dm ? paper('<div id="pase"></div>') : ''}<section id="grupo"></section>
      ${g?.ruleset === 'dnd' ? `<details class="hojas"><summary>${T.sheets}</summary><div id="campaign-characters"></div></details>` : ''}
      ${dm ? `<details class="ajustes"><summary>${T.settings}</summary><form id="renombrar" novalidate>${field('name', T.name, {value: g.name, more: 'maxlength="80" autocomplete="off"'})}<button type="submit" class="filo">${T.saveName}</button></form><div class="renglon"><p>${T.fileHint}</p>${button(T.file, 'file', 'filo')}</div><div class="renglon"><p>${T.newNumberHint}</p>${button(T.newNumber, 'number', 'filo')}</div><div class="renglon"><p>${T.archiveHint}</p>${button(T.archive, 'archive', 'filo')}</div></details>` : ''}</div>`, 'mesa');
    form('renombrar', async v => { t.rename(v.name); say(T.nameSaved); }); let sheets = null;
    $('.hojas')?.addEventListener('toggle', async e => {
      if (!e.target.open || sheets) return; const host = $('#campaign-characters'); sheets = () => {}; if (data.kind !== 'firebase') { host.innerHTML = `<p class="nota">${T.sheetsTrial}</p>`; return; }
      const {mountCharacters} = await import('./characters.js'); if (!host.isConnected) return; const store = dm ? {...t.sheets, can: () => true, on: f => { it.listeners.add(f); return () => it.listeners.delete(f); }} : t.sheets;
      leave.push(sheets = mountCharacters({host, store, uid: me.uid, dm, people: () => dm ? t.people() : [], isCurrent: () => host.isConnected}));
    });
  }
  const waiting = () => t.away ? `<div class="aguarda"><strong>${esc(J.lejos(dmName())[0])}</strong><p>${J.lejos()[1]}</p></div>` : `<div class="aguarda"><strong>${esc(T.waiting(dmName()))}</strong><p>${T.waitingHint}</p></div>`;
  function draw() {
    if (ticket !== epoch) return; const g = game(); if (dm && !g) return to('partidas'); frame(g); const on = lit(), dnd = g?.ruleset !== 'legacy', map = pick || g?.table?.map || (dm ? 'odhar' : data.seat(t.number)?.map) || 'odhar', place = S.places[g?.table?.map]?.name || g?.table?.name, inside = dm || t.state === 'dentro'; document.title = (g?.name || S.title) + (g ? ' · ' + S.title : '');
    const state = dm ? ({poniendo: T.laying, 'sin-red': T.offline, otra: T.elsewhere})[t.state] : ''; paint('cartel', `<div class="escena${on ? ' encendida' : ''}" data-arte="${esc(dnd && g ? map : g?.ruleset || 'dnd')}"></div><div class="cartel-texto"><h1 tabindex="-1">${esc(g?.name || t.info?.name || (dm ? '' : J.buscando()[0]))}</h1><p>${inside ? `${icon(on || !state ? 'vela' : 'vela-apagada')} <span>${esc(state && t.state !== 'puesta' ? state : on ? place ? T.isLit(place) : S.games.lit : T.laid)}</span>` : ''}</p></div>`);
    if (!dm && !inside) { const [a, b] = (t.away && ['no-contesta', 'cortada'].includes(t.state) ? J.lejos : J[t.state] || J.buscando)(dmName()), again = ['no-contesta', 'fallo', 'cortada', 'sin-red', 'llena', 'otra-pestana'].includes(t.state), other = ['no-existe', 'otra-persona', 'no', 'fallo', 'llena'].includes(t.state); if (!$('#mecha')) { paint('jugar', `<div class="llegada"><div id="mecha"></div><div id="llegada-texto" role="status"></div><div class="acciones" id="llegada-botones"></div></div>`); mark = fuse($('#mecha')); } mark.set(t.state, {you: me.name, dm: dmName()}); paint('llegada-texto', `<h2>${esc(a)}</h2>${b ? `<p>${esc(b)}</p>` : ''}`); paint('llegada-botones', `${again ? button(J.retry, 'retry', 'oro') : ''}${other ? link(J.other, '#entrar', t.state === 'fallo' ? 'callado' : 'boton oro') : ''}`); }
    else {
      mark = null; let go = '', wheelOn = false; const hero = myHero();
      if (dm && t.state === 'otra') go = `<div class="aguarda"><strong>${T.elsewhere}</strong><p>${T.elsewhereHint}</p>${button(T.bring, 'bring', 'oro')}</div>`;
      else if (!dnd) go = dm ? `${on ? link(T.enter, '#jugar/' + id, 'boton oro') + link(T.maps, '#mapas/' + id, 'boton filo', 'mapa') + button(T.dim, 'dim', 'callado') : link(T.maps, '#mapas/' + id, 'boton oro', 'mapa') + `<p class="nota">${T.mapsHint}</p>`}` : on ? link(T.enter, '#jugar/' + id, 'boton oro') : waiting();
      else if (dm && !on) { wheelOn = true; go = `${wheel('lugar', guided ? T.begin : T.where, Object.entries(S.places).map(([k, p]) => ({name: 'lugar', value: k, art: k, title: p.name, on: k === (g.table?.map || 'odhar')})), guided ? 2 : 0)}<div class="cubo"><p id="lugar-texto" aria-live="polite">${esc(S.places[g.table?.map || 'odhar'].text)}</p>${button(T.light, 'light', 'oro', 'vela')}<p class="nota" id="llegaron"></p></div>`; }
      else go = on ? `${button(T.enter, 'enter', 'oro')}${dm ? button(T.dim, 'dim', 'callado') : ''}` : waiting();
      if (dnd && !wheelOn && t.state !== 'otra') go += `<p class="heroe"><span>${T.hero}</span><strong>${hero ? esc(words(hero.name, hero.job).replace(' · ', ', ')) : T.noHero}</strong>${hero && on ? button(T.changeHero, 'hero', 'callado') : ''}</p>`; if (dnd && on) go += `<p class="nota">${T.saved}</p>`;
      if (!wheelOn && stopWheel) { stopWheel(); stopWheel = null; } paint('jugar', go); if (wheelOn && !stopWheel) stopWheel = mountWheel($('#lugar'), {pick: v => { pick = v; paint('lugar-texto', esc(S.places[v].text)); $('.escena')?.setAttribute('data-arte', v); }});
    }
    if (dm) {
      const came = t.people().filter(p => !p.dm && p.here).map(p => p.name); if (on || !$('#llegaron')) { /* ya empezó */ } else paint('llegaron', esc(came.length ? T.came(came) : T.anytime));
      paint('tocan', t.asking.map(a => `<div class="toca"><strong>${esc(T.knocks(a.name))}</strong><div class="acciones">${button(T.let, 'let:' + a.uid, 'oro')}${button(T.refuse, 'refuse:' + a.uid, 'callado')}</div></div>`).join(''));
      if (g.number) paint('pase', `<h2>${guided && !on ? step(1, T.pass) : T.number}</h2><output class="ruletas" aria-label="${esc(showNumber(g.number).split('').join(' '))}">${drums()}</output><div class="acciones">${button(T.share, 'share', 'oro', 'compartir')}${button(T.copy, 'copy', 'filo', 'copiar')}</div><p class="nota">${T.passHint}</p><p class="puerta">${icon(g.door ? 'puerta-abierta' : 'puerta')}<span><strong>${g.door ? T.doorOpen : T.doorShut}</strong> ${g.door ? T.doorOpenHint : T.doorShutHint}</span></p>${button(g.door ? T.shutDoor : T.openDoor, 'door:' + (g.door ? '0' : '1'), 'callado')}`);
      if (g.number && $('#pase .cifras') && !$('#pase .cifras').dataset.n) { const el = $('#pase .cifras'); el.dataset.n = g.number; if (shownNumber === g.number) { el.classList.add('quieto'); } shownNumber === g.number ? import('./cifras.js').then(m => m.setDrums(el, g.number)) : numberShow(el, g.number); shownNumber = g.number; }
    }
    const people = dm ? t.people() : g?.people || [], here = people.filter(p => !p.out), out = people.filter(p => p.out), mine = p => dm ? p.uid === me.uid : p.uid === t.uid; $('.mesa-orden')?.classList.toggle('pasos', guided && !on); if (dm) { const first = guided && !on || !dnd && here.length < 2 ? $('.mesa-orden>.papel') : $('#jugar'); if ($('.mesa-orden').firstElementChild !== first) $('.mesa-orden').prepend(first); }
    paint('grupo', here.length ? `<h2>${T.group}</h2><ul class="gente">${here.map(p => `<li class="${p.here ? 'presente' : ''}">${seal(p.name)}<span><strong>${esc(p.name)}</strong><small>${p.dm ? `<b class="liston">${T.leads}</b>` : ''}${esc([mine(p) && T.you, p.hero && words(p.hero.name, p.hero.job).replace(' · ', ', '), !p.here && T.away].filter(Boolean).join(', '))}</small></span>${dm && !p.dm ? button(T.remove, 'remove:' + p.uid, 'callado') : ''}</li>`).join('')}${out.map(p => `<li class="afuera">${seal(p.name)}<span><strong>${esc(p.name)}</strong><small>${T.out}</small></span>${button(T.restore, 'restore:' + p.uid, 'callado')}</li>`).join('')}</ul>${dm && here.length < 2 ? `<p class="nota">${T.alone}</p>` : ''}` : '');
    if (auto && on) { auto = false; enter(); }
  }
  const enter = choose => { const g = game(); return play({id: dm ? id : g.id + t.host.replace(/[^A-Za-z0-9]/g, '').slice(0, 8), map: g.table?.map || 'odhar', hero: myHero(), choose, table: t}); }, nameOf = uid => t.people().find(p => p.uid === uid)?.name || '';
  const shareUrl = () => new URL('#entrar/' + game().number, location.href.split('#')[0]).href;
  actions = {
    light() { t.light({map: pick || $('input[name=lugar]:checked')?.value || 'odhar'}); return enter(); }, enter: () => enter(), hero: () => enter(true), dim() { t.dim(); say(T.dimmed); }, retry: () => t.again(), let: uid => t.let(uid, true), refuse: uid => t.let(uid, false), async bring() { await data.rest(); void render(); },
    async share() { const g = game(), text = T.shareText(g.name, showNumber(g.number), shareUrl()); if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({text}); return; } catch (error) { if (error.name === 'AbortError') return; } } await copy(text); }, copy: () => copy(showNumber(game().number)),
    door: on => t.door(on === '1'), async number() { await t.number(); say(T.numberChanged); $('#pase')?.scrollIntoView({block: 'center'}); },
    remove(uid) { const name = nameOf(uid), door = t.remove(uid); say(T.removed(name), {undo: async () => t.restore(uid, door)}); }, restore(uid) { const name = nameOf(uid); t.restore(uid); say(T.restored(name)); },
    file() { const g = game(), a = document.createElement('a'), url = URL.createObjectURL(new Blob([data.file(id, takeWorld(id))], {type: 'application/json'})); a.href = url; a.download = (g.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'partida') + '.lumen'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 4000); say(T.fileSaved); },
    async archive() { await data.archive(id); location.hash = 'partidas'; setTimeout(() => say(T.archived, {undo: () => data.archive(id, false)}), 50); }
  };
  it.listeners.add(draw); leave.push(() => it.listeners.delete(draw), () => stopWheel?.()); draw(); awake();
}
const seal = name => `<span class="sello" aria-hidden="true">${esc([...String(name).trim()][0]?.toUpperCase() || '?')}</span>`;
// Avisos de la mesa que llegan aunque se esté en otra pantalla o dentro del mapa.
function heard(v) {
  const T = S.table; if (v.type === 'mudanza') { if (location.hash === '#mesa/' + v.id || location.hash === '#jugar/' + v.id) history.replaceState(null, '', '#mesa/n' + v.number); if (playing) closePlay(); void render(); return; }
  if (v.type === 'numero') return say(T.numberTaken, {stay: true}); if (v.type === 'sin-lugar') return say(S.errors.noRoom, {bad: true});
  if (v.type === 'toca') { if (!location.hash.startsWith('#mesa/' + v.id) || playing) knockBar(v); navigator.vibrate?.([40, 60, 40]); return; } if (v.type === 'entra' && !playing && !location.hash.startsWith('#mesa/' + v.id)) say(T.arrived(v.name));
}
function knockBar({uid, name}) {
  const bar = document.createElement('div'), T = S.table, t = data.hosting?.table; if (!t) return; bar.className = 'toca flota'; bar.setAttribute('role', 'alertdialog'); bar.setAttribute('aria-label', T.knocks(name)); bar.innerHTML = `<strong>${esc(T.knocks(name))}</strong><div class="acciones"></div>`;
  for (const [label, yes, cls] of [[T.let, true, 'oro'], [T.refuse, false, 'callado']]) { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = label; b.onclick = () => { bar.remove(); t.let(uid, yes); }; bar.lastElementChild.append(b); } document.body.append(bar);
}
// La pantalla no se apaga mientras se está en una mesa: si se apaga, se corta la conexión con el grupo. No pide permiso.
let lamp = null; async function awake() { try { if (!lamp && (data.hosting || data.sitting) && document.visibilityState === 'visible') { lamp = await navigator.wakeLock.request('screen'); lamp.onrelease = () => { lamp = null; }; } } catch { /* ahorro de batería: se sigue igual */ } }
document.addEventListener('visibilitychange', () => { if (data) void awake(); });
async function copy(text) { try { await navigator.clipboard.writeText(text); say(S.table.copied); } catch { const n = $('.cifra'); if (n) getSelection().selectAllChildren(n); say(text, {stay: true}); } }

// ---- el mapa: el motor carga en el aparato, dentro de esta misma página, para no soltar la conexión
async function play({id, map, hero = null, choose = false, table = null}) {
  if (playing) return; const frame = document.createElement('iframe'), room = table ? table.room() : null;
  window.lumenMesa = {id, map, room, hero, choose, onHero: h => { if (!table) return; const v = slim(h); if (table.hero && typeof table.hero === 'function') table.hero(v); else { table.setHero(v); data.keepHero(table.number, v); } }, onExit: () => closePlay(true)};
  frame.className = 'motor'; frame.title = S.places[map]?.name || S.title; frame.allow = 'fullscreen; autoplay'; frame.src = `../juego/mundo/mesa.html?mapa=${map}&partida=${encodeURIComponent(id)}`;
  let first = true; frame.onload = () => { if (first) { first = false; frame.contentWindow.focus(); } else closePlay(true); };
  playing = {frame, room}; document.body.append(frame); document.body.classList.add('jugando'); try { history.pushState({motor: true}, '', location.href); } catch { /* sin historial, se sale con el botón */ }
}
const slim = h => { const o = {...h}; let t = JSON.stringify(o); for (const k of ['making', 'outfit', 'look', 'wearing']) if (t.length > 7500) { delete o[k]; t = JSON.stringify(o); } return o; };
function closePlay(back = false) {
  if (!playing) return; const {frame, room} = playing; playing = null; try { const m = frame.contentWindow.FHMundo; if (m?.live) m.stop(); } catch { /* ya estaba cerrado */ }
  room?.close(); frame.onload = null; frame.remove(); delete window.lumenMesa; document.body.classList.remove('jugando'); if (back && history.state?.motor) history.back(); app.focus({preventScroll: true});
}
addEventListener('popstate', () => { if (playing) closePlay(); });
addEventListener('message', e => { if (playing && e.source === playing.frame.contentWindow && e.data?.type === 'LUMEN_SALIR') closePlay(true); });

// ---- cuenta
function account() {
  const A = S.account;
  screen(`<div class="cabeza"><h1>${A.title}</h1></div>${paper(`<form id="nombre" novalidate>${field('displayName', A.name, {value: me.name, hint: A.visible, more: 'minlength="3" maxlength="32" autocomplete="nickname" spellcheck="false"'})}<button type="submit" class="oro">${A.save}</button></form>`)}
    ${me.guest ? `<section class="lugar"><h2>${A.guestTitle}</h2><p>${A.guest}</p><form id="guardar" novalidate>${field('email', S.auth.email, {type: 'email', more: 'autocomplete="email" maxlength="254" spellcheck="false"'})}${passwordField(true)}<button type="submit" class="oro">${A.keep}</button></form></section>` : `<p class="correo">${esc(me.email)}</p>`}<p class="nota">${A.where}</p>
    <div class="renglon">${me.guest ? `<p>${A.guestOutHint}</p>` : ''}${button(me.guest ? A.guestOut : A.out, 'out', 'filo')}</div>`, 'angosta');
  form('nombre', async v => { await data.session.rename(v.displayName); me = data.session.me; header(); say(A.saved); });
  form('guardar', async v => { me = await data.session.signUp({name: me.name, email: v.email.trim(), password: v.password}); render(); say(A.kept); });
  actions = {async out() { const {clearMapLibraries, confirmDiscardMapLibraries} = await import('./map-library.js'); if (!confirmDiscardMapLibraries()) return; clearMapLibraries(); for (const f of leave.splice(0)) f(); busy = true; try { await data.session.signOut(); } finally { busy = false; } me = null; to('inicio'); say(A.signedOut); }};
}
function auth(mode) {
  const A = S.auth, up = mode === 'registro', reset = mode === 'recuperar';
  screen(`<div class="cabeza"><h1>${up ? A.signup : reset ? A.reset : A.login}</h1>${up && kept.next === 'nueva' ? `<p>${S.create.needAccount}</p>` : ''}</div>${paper(`<form id="llave" novalidate>${up ? nameField(kept.name || me?.name || '') : ''}${field('email', A.email, {type: 'email', more: 'autocomplete="email" maxlength="254" spellcheck="false"'})}${reset ? '' : passwordField(up)}<button type="submit" class="oro">${up ? A.signupAction : reset ? A.resetAction : A.loginAction}</button></form>`)}
    <p class="otras">${up ? link(A.toLogin, '#acceso') : link(A.toSignup, '#registro')}${reset || up ? '' : link(A.forgot, '#recuperar')}</p>${reset ? '' : `<p class="nota">${A.local}</p>`}`, 'angosta');
  actions = {}; form('llave', async v => {
    const email = v.email.trim(); if (reset) { await data.session.reset(email); say(A.resetSent, {stay: true}); return; }
    me = up ? await data.session.signUp({name: v.displayName, email, password: v.password}) : await data.session.signIn({email, password: v.password}); const next = kept.next || 'partidas'; kept.next = ''; to(next); header();
  });
}

// ---- mapas de Blakpine: siguen siendo los suyos, con su editor
let stopMaps = null, mapsHash = '';
async function maps(ticket, id, workspaceId) {
  if (data.kind !== 'firebase') { screen(`<div class="cabeza"><h1>${S.table.maps}</h1><p>${S.table.mapsTrial}</p></div>`, 'angosta'); return; }
  const {mountMapLibrary} = await import('./map-library.js'), uid = me.uid, book = {uid, game: data.game}, verify = () => campaignAccess({uid, campaignId: id, currentUid: () => ticket === epoch && data.session.me?.uid === uid ? uid : null, readCampaign: async cid => asCampaign(book, cid)});
  try {
    const context = await verify(); if (ticket !== epoch) return; screen('<section class="map-library"></section>', 'mapas');
    const stop = await mountMapLibrary({element: $('.map-library'), context, campaignName: context.name, verify, onError: () => {}, workspaceId, publish: context.rulesetId === 'legacy' ? async (doc, mapId, validate) => { await verify(); const put = await data.release.put(id, doc, context, mapId, validate), it = await data.open(id); it.table.light(put); location.hash = 'jugar/' + id; } : null});
    if (ticket !== epoch) stop(); else { stopMaps = stop; if (workspaceId) { history.replaceState(null, '', '#mapas/' + id); mapsHash = location.hash; } }
  } catch (error) { if (ticket === epoch) screen(`<div class="cabeza"><h1>${S.table.maps}</h1><p>${esc(cartridgeError(error))}</p></div>`, 'angosta'); }
}
async function room(ticket, id) {
  const {mountGameRoom} = await import('./game-room.js'), {roomStore} = await import('./mapa-publicado.js'), it = await data.open(id); if (ticket !== epoch) return; screen('<section class="game-room"></section>', 'mapas');
  const t = it.table, game = () => it.dm ? data.game(id) : t.data, on = f => { it.listeners.add(f); return () => it.listeners.delete(f); }, context = () => { const g = game(), uid = me.uid, ownerUid = it.dm ? uid : t.host; return {uid, ownerUid, campaignId: g.id, rulesetId: g.ruleset, status: 'active', name: g.name}; };
  const stop = await mountGameRoom({element: $('.game-room'), store: roomStore({read: () => { const v = game()?.table; return v?.open ? v : null; }, piece: r => it.dm ? data.release.get(id, r) : t.piece(), context, on}), campaignId: id, isCurrent: () => ticket === epoch && !!me}); if (ticket !== epoch) stop(); else leave.push(stop);
}

// ---- camino
function header() {
  const [route, id] = location.hash.slice(1).split('/'), deep = ['mapas', 'jugar'].includes(route);
  nav.innerHTML = me ? (deep ? link(S.table.back, '#mesa/' + id, 'vuelve', 'atras') : route && !['partidas', 'inicio'].includes(route) ? link(S.games.back, '#partidas', 'vuelve', 'atras') : '') + link(me.name || S.account.title, '#cuenta', 'yo') : route && route !== 'inicio' && route !== 'entrar' ? link(S.home.back, '#inicio', 'vuelve', 'atras') : link(S.home.account, '#acceso', 'yo');
}
async function render() {
  if (stopMaps) { if (stopMaps() === false) { history.replaceState(null, '', mapsHash || '#partidas'); return; } stopMaps = null; }
  const ticket = ++epoch; for (const f of leave.splice(0)) f(); closePlay(); actions = {}; mapsHash = location.hash; document.title = S.title; header();
  const [route, id, more] = location.hash.slice(1).split('/'), valid = /^([A-Za-z0-9]{20}|n[0-9]{8})$/.test(id || '');
  const inside = ['partidas', 'archivo', 'nueva', 'mesa', 'dm', 'sala', 'mapas', 'jugar', 'cuenta', 'perfil'].includes(route);
  if (route === 'entrar') { home(onlyDigits(id)); }
  else if (['registro', 'acceso', 'recuperar'].includes(route)) { if (me && !me.guest) { location.hash = 'partidas'; return; } auth(route); }
  else if (inside && !me) { kept.next = location.hash.slice(1); if (!data && !broken) screen(`<p class="espera">${S.loading}</p>`); else { auth(route === 'nueva' ? 'registro' : 'acceso'); } }
  else if (route === 'nueva') { if (me.guest) { kept.next = 'nueva'; auth('registro'); } else newGame(); }
  else if (['mesa', 'dm', 'sala'].includes(route) && valid) await table(ticket, id, more);
  else if (route === 'mapas' && valid) await maps(ticket, id, more); else if (route === 'jugar' && valid) await room(ticket, id);
  else if (route === 'cuenta' || route === 'perfil') account(); else if (me) games(); else home();
  if (ticket === epoch) { app.setAttribute('aria-busy', 'false'); scrollTo(0, 0); }
}
// Al cambiar de pantalla la luz se abre desde donde se tocó. Si el navegador no sabe hacerlo, cambia y ya.
let touched = {x: innerWidth / 2, y: innerHeight / 2}; addEventListener('pointerdown', e => { touched = {x: e.clientX, y: e.clientY}; }, {capture: true, passive: true});
function pass() {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches || playing || document.hidden) return void render();
  const root = document.documentElement.style; root.setProperty('--x', touched.x + 'px'); root.setProperty('--y', touched.y + 'px'); root.setProperty('--luz', Math.hypot(Math.max(touched.x, innerWidth - touched.x), Math.max(touched.y, innerHeight - touched.y)) + 'px');
  const t = document.startViewTransition(() => Promise.race([render(), new Promise(r => setTimeout(r, 250))])); t.finished.catch(() => {}); t.ready.catch(() => {});
}
addEventListener('hashchange', () => { say(); pass(); });
addEventListener('offline', () => say(S.errors.offline, {bad: true, stay: true})); addEventListener('online', () => say(S.errors.back));

async function start() {
  $('#footer').textContent = S.footer;
  // El inicio se dibuja sin esperar a Firebase: escribir el número no depende de la red.
  if (['', 'inicio', 'entrar'].includes(location.hash.slice(1).split('/')[0])) void render(); else screen(`<p class="espera">${S.loading}</p>`);
  try {
    if (window.LUMEN_DATOS) data = await window.LUMEN_DATOS();
    else { if (!configured) throw Error('NO_SERVICE'); const local = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('emulador'); data = await (await import('./armar.js')).firebaseData(local ? {...firebaseConfig, projectId: 'demo-lumen'} : firebaseConfig, {emulator: local}); }
    data.onNews(heard); let known; data.session.watch((next, error) => { if (error) return fail(error); const id = next?.uid || null, first = known === undefined, changed = id !== known; known = id; me = next; if (changed && next) data.bring().then(n => { if (n) say(S.games.copied(n)); }, error => console.warn('[Lumen] traer', error?.code || error)); if (busy) { header(); return; } if (first ? (next || !['', 'inicio', 'entrar'].includes(location.hash.slice(1).split('/')[0])) : changed) void render(); else header(); });
  } catch (error) { broken = true; void render(); say(S.errors.service, {bad: true, stay: true}); console.error('[Lumen]', error); }
}
const opening = start();
