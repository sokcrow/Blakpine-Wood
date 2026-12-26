import {S, day} from './strings.js';
import {icon} from './iconos.js';
import {firebaseConfig, configured} from './config.js';
import {onlyDigits, showNumber, readTicket} from './number-model.js';
import {campaignAccess} from './cartridge-access.js';
import {cartridgeError} from './cartridge-strings.js';

const $ = (s, from = document) => from.querySelector(s), app = $('#app'), nav = $('#nav'), notice = $('#notice');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const link = (text, url, cls = '', mark = '') => `<a class="${cls}" href="${esc(url)}">${mark ? icon(mark) : ''}<span>${esc(text)}</span></a>`;
const button = (text, act, cls = '', mark = '') => `<button type="button" class="${cls}" data-act="${act}">${mark ? icon(mark) : ''}<span>${esc(text)}</span></button>`;
const field = (id, label, {type = 'text', value = '', hint = '', more = ''} = {}) => `<div class="campo"><label for="${id}">${esc(label)}</label><input id="${id}" name="${id}" type="${type}" value="${esc(value)}" required ${hint ? `aria-describedby="${id}-nota"` : ''} ${more}>${hint ? `<small id="${id}-nota">${esc(hint)}</small>` : ''}</div>`;
const passwordField = fresh => `<div class="campo"><label for="password">${S.auth.password}</label><div class="clave"><input id="password" name="password" type="password" required minlength="${fresh ? 8 : 6}" maxlength="128" spellcheck="false" autocomplete="${fresh ? 'new-password' : 'current-password'}" ${fresh ? 'aria-describedby="password-nota"' : ''}><button type="button" class="ver" data-act="see" aria-controls="password" aria-pressed="false">${S.auth.show}</button></div>${fresh ? `<small id="password-nota">${S.auth.passwordHint}</small>` : ''}</div>`;
const nameField = (value = '') => field('displayName', S.home.who, {value, hint: S.home.whoHint, more: 'minlength="3" maxlength="32" autocomplete="nickname" spellcheck="false"'});
const numberField = (value = '') => `<div class="campo numero"><label for="numero">${S.home.number}</label><input id="numero" name="numero" type="text" inputmode="numeric" autocomplete="off" required placeholder="0000 0000" value="${esc(showNumber(value))}"></div>`;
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
  if (hit('TICKET_INVALID')) return E.ticketShape; if (hit('TICKET_CLOSED', 'INVITATION')) return E.ticket; if (hit('REMOVED')) return E.removed; if (hit('DISPLAY_NAME')) return E.name; if (hit('CAMPAIGN_NAME')) return E.game;
  if (hit('TABLE_OFF')) return E.tableOff; if (hit('ACCOUNT_REQUIRED')) return S.create.needAccount; if (hit('network-request-failed', 'unavailable')) return E.network; if (hit('email-already-in-use', 'credential-already-in-use')) return E.emailUsed;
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
    try { if (!data) throw Error('NO_SERVICE'); await run(Object.fromEntries(new FormData(f))); }
    catch (error) {
      // El error va junto al campo que lo causó, y el cursor también.
      const c = String(error?.code || error?.message), where = /TICKET|INVIT|REMOVED/.test(c) ? '#numero' : /DISPLAY_NAME/.test(c) ? '#displayName' : /CAMPAIGN_NAME/.test(c) ? '#name' : /email/.test(c) ? '#email' : /password|credential/.test(c) ? '#password' : '', input = where && $(where, f), p = document.createElement('p');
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
app.addEventListener('input', event => { if (event.target.id !== 'numero') return; const i = event.target; if (/[a-f]/i.test(i.value)) return; const end = i.selectionStart === i.value.length, v = showNumber(i.value); if (v !== i.value) { const at = i.selectionStart; i.value = v; if (!end) i.setSelectionRange(at, at); } });
// Cambia solo la parte que cambió: lo que se está escribiendo y el botón que se está tocando no se mueven.
const drawn = new WeakMap(); function paint(id, html) { const n = $('#' + id); if (n && drawn.get(n) !== html) { drawn.set(n, html); n.innerHTML = html; } }
const screen = (html, cls = '') => { app.className = cls; app.innerHTML = html; };
const paper = (inner, id = '') => `<div class="papel"${id ? ` id="${id}"` : ''}>${inner}</div>`;

async function enterWith({numero, displayName}) {
  const ticket = readTicket(numero); kept.number = ticket.kind === 'number' ? ticket.value : numero;
  if (!me) { kept.name = displayName || ''; try { me = await data.session.guest(displayName); } catch (error) { if (!guestsOff(error)) throw error; kept.next = 'entrar/' + kept.number; location.hash = 'registro'; say(S.errors.guestOff, {stay: true}); return; } }
  const id = await data.join(kept.number); kept.number = ''; to('mesa/' + id);
}
const ticketForm = (id, value = '') => `<form id="${id}" novalidate>${numberField(value)}${me ? '' : nameField(kept.name)}<button type="submit" class="oro">${S.home.enter}</button>${me ? '' : `<p class="nota">${S.home.free}</p>`}</form>`;

// ---- inicio: lo primero es el número, porque casi todos llegan con uno
function home(number = '') {
  const H = S.home, M = S.modes;
  screen(`<section class="portada"><div class="portada-texto"><h1>${S.brand}</h1><p>${H.lead}</p></div>
    ${paper(`<h2>${H.have}</h2>${ticketForm('entrar', number || kept.number)}`, 'boleto')}</section>
    <section class="dirigir"><h2>${H.host}</h2><p>${H.hostText}</p><div class="acciones">${link(H.open, '#nueva', 'boton oro')}</div></section>
    <section class="mundos" aria-labelledby="mundos"><h2 id="mundos">${H.playable}</h2>
      <article class="mundo dnd"><div><h3>${M.dnd.name}</h3><p>${M.dnd.text}</p>${button(H.solo, 'solo', 'boton')}</div></article>
      <article class="mundo legacy"><div><h3>${M.legacy.name}</h3><p>${M.legacy.text}</p>${link(H.map, '../index.html?editor=1', 'boton')}</div></article>
      <article class="mundo moon-system"><div><h3>${M['moon-system'].name}</h3><p>${M['moon-system'].text}</p></div></article>
    </section>`, 'inicio');
  form('entrar', enterWith); actions = {solo: () => play({map: 'odhar', id: 'solo'})};
}

// ---- mis partidas
function gameRow(g) {
  const G = S.games; return `<li><a class="partida ${esc(g.ruleset)}${g.lit ? ' encendida' : ''}" href="#mesa/${esc(g.id)}"><span class="lomo" ${g.table?.map ? `data-lugar="${esc(g.table.map)}"` : ''}></span><span class="partida-texto"><strong>${esc(g.name)}</strong><small>${g.mine ? `<b class="liston">${G.host}</b>` : ''}${esc(words(!g.mine && G.play, S.modes[g.ruleset]?.name))}</small></span><span class="estado">${icon(g.lit ? 'vela' : 'vela-apagada')}<span>${g.lit ? G.lit : G.unlit}</span></span></a></li>`;
}
function games() {
  const G = S.games; let shown = null;
  screen(`<div class="cabeza"><h1>${G.title}</h1></div><div id="lista" aria-live="polite"><p class="espera">${S.loading}</p></div>
    <div class="pie-partidas">${me.guest ? '' : link(G.create, '#nueva', 'boton oro', 'mas')}<details id="otra"><summary>${G.another}</summary>${paper(ticketForm('entrar', kept.number))}</details>${me.guest ? link(S.account.guestTitle, '#cuenta', 'boton') : ''}</div>`, 'partidas');
  form('entrar', enterWith); actions = {};
  leave.push(data.list(({games: list, trouble}) => {
    const empty = !list.length; if (empty !== shown) { shown = empty; if (empty) $('#otra')?.setAttribute('open', ''); }
    paint('lista', (list.length ? `<ul class="estante">${list.map(gameRow).join('')}</ul>` : `<div class="vacio"><h2>${G.emptyTitle}</h2><p>${G.empty}</p></div>`) + (trouble ? `<p class="aviso">${S.errors.list}</p>` : ''));
  }));
}

// ---- abrir una partida: nombre y juego, nada más
function newGame() {
  const N = S.create, option = (id, on) => `<label class="juego ${id}"><input type="radio" name="ruleset" value="${id}" ${on ? 'checked' : ''}><span><strong>${esc(S.modes[id].name)}</strong><small>${esc(S.modes[id].text)}</small></span></label>`;
  screen(`<div class="cabeza"><h1>${N.title}</h1></div>${paper(`<form id="nueva" novalidate>${field('name', N.name, {more: `maxlength="80" autocomplete="off" placeholder="${esc(N.nameExample)}"`})}<fieldset><legend>${N.game}</legend>${option('dnd', true)}${option('legacy')}</fieldset><button type="submit" class="oro">${N.action}</button><p class="nota">${N.after}</p></form>`)}`, 'angosta');
  actions = {}; form('nueva', async v => { location.hash = 'mesa/' + await data.create(v); });
}

// ---- la mesa: la misma página para quien dirige y para quien juega; cambia lo que cada quien puede hacer
function table(id, then) {
  const T = S.table; let game = null, members = [], mine = null, door = null, doorOff = null, ready = false, sheets = null, numbering = false, pick = null, auto = then === 'jugar';
  screen(`<div id="mesa-cuerpo"><p class="espera">${S.loading}</p></div>`, 'mesa');
  const dmName = () => members.find(m => m.dm)?.name || T.dm;
  const frame = () => {
    screen(`<header id="cartel"></header><div class="mesa-orden"><section id="jugar"></section>${game.mine ? paper('<div id="pase"></div>') : ''}<section id="grupo"></section>
      ${game.ruleset === 'dnd' ? `<details class="hojas"><summary>${T.sheets}</summary><div id="campaign-characters"></div></details>` : ''}
      ${game.mine ? `<details class="ajustes"><summary>${T.settings}</summary><form id="renombrar" novalidate>${field('name', T.name, {value: game.name, more: 'maxlength="80" autocomplete="off"'})}<button type="submit">${T.saveName}</button></form><div class="renglon"><p>${T.newNumberHint}</p>${button(T.newNumber, 'number')}</div><div class="renglon"><p>${T.archiveHint}</p>${button(T.archive, 'archive')}</div></details>` : ''}</div>`, 'mesa');
    form('renombrar', async v => { await data.rename(game, v.name); say(T.nameSaved); });
    $('.hojas')?.addEventListener('toggle', async e => {
      if (!e.target.open || sheets) return; const host = $('#campaign-characters'); sheets = () => {}; if (data.kind !== 'firebase') { host.innerHTML = `<p class="nota">${S.table.sheetsTrial}</p>`; return; }
      const {mountCharacters} = await import('./characters.js'); if (!host.isConnected) return;
      sheets = mountCharacters({host, fs: data.raw.fs, db: data.raw.db, campaignId: id, uid: me.uid, dm: game.mine, members: members.map(m => ({userId: m.uid, status: m.active ? 'active' : 'removed'})), memberNames: new Map(members.map(m => [m.uid, m.name])), isCurrent: () => host.isConnected}); leave.push(sheets);
    });
    ready = true;
  };
  function draw() {
    if (!ready) frame(); const lit = game.lit, map = pick || game.table?.map || 'odhar', place = S.places[game.table?.map]?.name, dnd = game.ruleset === 'dnd';
    paint('cartel', `<div class="escena ${esc(game.ruleset)}${lit ? ' encendida' : ''}" ${dnd ? `data-lugar="${esc(map)}"` : ''}></div><div class="cartel-texto"><h1 tabindex="-1">${esc(game.name)}</h1><p>${icon(lit ? 'vela' : 'vela-apagada')} ${lit ? esc(place ? T.isLit(place) : S.games.lit + '.') : S.games.unlit + '.'}</p></div>`);
    let go = '';
    if (!dnd) go = game.mine ? `${link(T.maps, '#mapas/' + id, 'boton oro', 'mapa')}${lit ? link(T.enter, '#jugar/' + id, 'boton') + button(T.dim, 'dim', 'callado') : `<p class="nota">${T.mapsHint}</p>`}` : lit ? button(T.enter, 'sit', 'oro') : waiting();
    else if (game.mine && !lit) go = `<fieldset class="lugares"><legend>${T.where}</legend>${Object.entries(S.places).map(([k, p]) => `<label data-lugar="${k}"><input type="radio" name="lugar" value="${k}" ${k === map ? 'checked' : ''}><span><strong>${p.name}</strong><small>${p.text}</small></span></label>`).join('')}</fieldset>${button(T.light, 'light', 'oro', 'vela')}`;
    else go = lit ? `${button(T.enter, 'enter', 'oro')}${game.mine ? button(T.dim, 'dim', 'callado') : ''}` : waiting();
    const hero = mine?.hero; if (dnd && (lit || !game.mine)) go += `<p class="heroe"><span>${T.hero}</span><strong>${hero ? esc(words(hero.name, hero.job)) : T.noHero}</strong>${hero && lit ? button(T.changeHero, 'hero', 'callado') : ''}</p>`; if (dnd && lit) go += `<p class="nota">${T.saved}</p>`;
    paint('jugar', go);
    if (game.mine && game.number) { const open = door > Date.now(); paint('pase', `<h2>${T.number}</h2><output class="cifra">${esc(showNumber(game.number))}</output><div class="acciones">${button(T.share, 'share', 'oro', 'compartir')}${button(T.copy, 'copy', '', 'copiar')}</div>${door === null ? '' : `<p class="puerta">${icon('puerta')}<span><strong>${open ? T.doorOpen(day(door)) : T.doorShut}</strong> ${open ? T.doorOpenHint : T.doorShutHint}</span></p>${button(open ? T.shutDoor : T.openDoor, 'door:' + (open ? '0' : '1'), 'callado')}`}`); }
    const inside = members.filter(m => m.active); $('.mesa-orden')?.classList.toggle('sola', game.mine && inside.length < 2);
    const out = game.mine ? members.filter(m => !m.active) : [];
    paint('grupo', `<h2>${T.group}</h2><ul class="gente">${inside.map(m => `<li><span><strong>${esc(m.name)}</strong><small>${m.dm ? `<b class="liston">${T.leads}</b>` : ''}${esc(words(m.uid === me.uid && T.you, m.hero?.name, m.hero?.job))}</small></span>${game.mine && !m.dm ? button(T.remove, 'remove:' + m.uid, 'callado') : ''}</li>`).join('')}${out.map(m => `<li class="afuera"><span><strong>${esc(m.name)}</strong><small>${T.out}</small></span>${button(T.restore, 'restore:' + m.uid, 'callado')}</li>`).join('')}</ul>${game.mine && inside.length < 2 ? `<p class="nota">${T.alone}</p>` : ''}`);
  }
  const waiting = () => `<div class="aguarda"><strong>${esc(T.waiting(dmName()))}</strong><p>${T.waitingHint}</p></div>`;
  const go = choose => play({id, map: game.table?.map || 'odhar', hero: mine?.hero, choose, game});
  const shareUrl = () => new URL('#entrar/' + game.number, location.href.split('#')[0]).href;
  const nameOf = uid => members.find(m => m.uid === uid)?.name || '';
  actions = {
    async light() { pick = $('input[name=lugar]:checked')?.value || 'odhar'; await data.light(game, pick); game.table = {open: true, map: pick}; go(); },
    enter: () => go(), hero: () => go(true), async sit() { await data.sitDown(game); location.hash = 'jugar/' + id; },
    async dim() { await data.dim(game); say(T.dimmed); },
    async share() { const text = T.shareText(game.name, showNumber(game.number), shareUrl()); if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({text}); return; } catch (error) { if (error.name === 'AbortError') return; } } await copy(text); },
    copy: () => copy(showNumber(game.number)),
    door: on => data.openDoor(game, on === '1'), async number() { await data.newNumber(game); say(T.numberChanged); $('#pase')?.scrollIntoView({block: 'center'}); },
    async remove(uid) { const name = nameOf(uid), g = game; await data.remove(g, uid); say(T.removed(name), {undo: () => data.restore(g, uid)}); }, async restore(uid) { await data.restore(game, uid); say(T.restored(nameOf(uid))); },
    async archive() { const g = game; await data.archive(g); location.hash = 'partidas'; setTimeout(() => say(T.archived, {undo: () => data.archive(g, false)}), 50); }
  };
  app.addEventListener('change', chosen); leave.push(() => app.removeEventListener('change', chosen), () => doorOff?.());
  function chosen(e) { if (e.target.name === 'lugar') { pick = e.target.value; $('.escena')?.setAttribute('data-lugar', pick); } }
  leave.push(data.watch(id, async v => {
    if (!v.game || !v.game.active && !v.game.mine || v.me && !v.me.active) {
      ready = false; closePlay(); screen(`<div class="cabeza"><h1>${T.gone}</h1><p>${T.goneHint}</p></div><div class="acciones">${link(S.games.back, '#partidas', 'boton oro')}</div>`, 'angosta'); return; }
    game = v.game; if (v.members) { members = v.members; mine = v.me; } document.title = game.name + ' · ' + S.title;
    if (game.mine && game.number && !doorOff) doorOff = data.watchDoor(game.number, t => { door = t; if (ready) draw(); });
    if (doorOff?.number !== game.number && doorOff) { if (doorOff.number) { doorOff(); doorOff = data.watchDoor(game.number, t => { door = t; if (ready) draw(); }); } doorOff.number = game.number; }
    // Una partida de antes todavía no tiene número: se le pone uno sin preguntar.
    if (game.mine && !game.number && !numbering) { numbering = true; data.newNumber(game).catch(() => {}); }
    draw(); if (auto && game.lit && members.length) { auto = false; go(); }
  }));
}
async function copy(text) { try { await navigator.clipboard.writeText(text); say(S.table.copied); } catch { const n = $('.cifra'); if (n) getSelection().selectAllChildren(n); say(text, {stay: true}); } }

// ---- el mapa: el motor carga en el aparato, dentro de esta misma página, para no soltar la conexión
async function play({id, map, hero = null, choose = false, game = null}) {
  if (playing) return; const frame = document.createElement('iframe'); let room = null;
  if (game && data.kind === 'firebase') { const {directRoom} = await import('./sala-directa.js'); room = directRoom({fs: data.raw.fs, db: data.raw.db, campaignId: id, uid: me.uid}); room.ready.catch(error => console.warn('[Lumen] sala', error)); }
  window.lumenMesa = {id, map, room, hero, choose, onHero: h => { if (game) data.seatHero(game, slim(h)).catch(() => {}); }, onExit: () => closePlay(true)};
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
    ${me.guest ? `<section class="lugar"><h2>${A.guestTitle}</h2><p>${A.guest}</p><form id="guardar" novalidate>${field('email', S.auth.email, {type: 'email', more: 'autocomplete="email" maxlength="254" spellcheck="false"'})}${passwordField(true)}<button type="submit" class="oro">${A.keep}</button></form></section>` : `<p class="correo">${esc(me.email)}</p>`}
    <div class="renglon">${me.guest ? `<p>${A.guestOutHint}</p>` : ''}${button(me.guest ? A.guestOut : A.out, 'out')}</div>`, 'angosta');
  form('nombre', async v => { await data.session.rename(v.displayName); me = data.session.me; header(); say(A.saved); });
  form('guardar', async v => { me = await data.session.signUp({name: me.name, email: v.email.trim(), password: v.password}); render(); say(A.kept); });
  actions = {async out() { const {clearMapLibraries, confirmDiscardMapLibraries} = await import('./map-library.js'); if (!confirmDiscardMapLibraries()) return; clearMapLibraries(); for (const f of leave.splice(0)) f(); if (data.kind !== 'firebase') { await data.session.signOut(); to('inicio'); say(A.signedOut); return; }
    // Al salir se borra la copia local y la página arranca limpia.
    busy = true; screen(`<p class="espera">${S.loading}</p>`); await data.session.signOut(); history.replaceState(null, '', '#inicio'); location.reload(); }};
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
  const {mountMapLibrary} = await import('./map-library.js'), {playStore} = await import('./play-session.js'), {fs, db, auth: door} = data.raw || {}; if (!fs) { screen(`<div class="cabeza"><h1>${S.table.maps}</h1><p>${S.table.mapsTrial}</p></div>`, 'angosta'); return; }
  const uid = me.uid, verify = () => campaignAccess({uid, campaignId: id, currentUid: () => ticket === epoch && door.currentUser?.uid === uid ? uid : null, readCampaign: cid => fs.getDocFromServer(fs.doc(db, 'campaigns', cid))});
  try {
    const context = await verify(); if (ticket !== epoch) return; screen('<section class="map-library"></section>', 'mapas');
    const store = playStore(fs, db, () => door.currentUser?.uid === uid ? uid : null);
    const stop = await mountMapLibrary({element: $('.map-library'), context, campaignName: context.name, verify, onError: () => {}, workspaceId, publish: context.rulesetId === 'legacy' ? async (doc, mapId, validate) => { await verify(); await store.publish(doc, context, mapId, validate); await verify(); location.hash = 'jugar/' + id; } : null});
    if (ticket !== epoch) stop(); else { stopMaps = stop; if (workspaceId) { history.replaceState(null, '', '#mapas/' + id); mapsHash = location.hash; } }
  } catch (error) { if (ticket === epoch) screen(`<div class="cabeza"><h1>${S.table.maps}</h1><p>${esc(cartridgeError(error))}</p></div>`, 'angosta'); }
}
async function room(ticket, id) {
  const {mountGameRoom} = await import('./game-room.js'), {playStore} = await import('./play-session.js'), {fs, db, auth: door} = data.raw; if (ticket !== epoch) return; screen('<section class="game-room"></section>', 'mapas');
  const stop = await mountGameRoom({element: $('.game-room'), store: playStore(fs, db, () => door.currentUser?.uid || null), campaignId: id, isCurrent: () => ticket === epoch && door.currentUser?.uid === me?.uid}); if (ticket !== epoch) stop(); else leave.push(stop);
}

// ---- camino
function header() {
  const [route, id] = location.hash.slice(1).split('/'), deep = ['mapas', 'jugar'].includes(route);
  nav.innerHTML = me ? (deep ? link(S.table.back, '#mesa/' + id, 'vuelve', 'atras') : route && !['partidas', 'inicio'].includes(route) ? link(S.games.back, '#partidas', 'vuelve', 'atras') : '') + link(me.name || S.account.title, '#cuenta', 'yo') : route && route !== 'inicio' && route !== 'entrar' ? link(S.home.back, '#inicio', 'vuelve', 'atras') : link(S.home.account, '#acceso', 'yo');
}
async function render() {
  if (stopMaps) { if (stopMaps() === false) { history.replaceState(null, '', mapsHash || '#partidas'); return; } stopMaps = null; }
  const ticket = ++epoch; for (const f of leave.splice(0)) f(); closePlay(); actions = {}; mapsHash = location.hash; document.title = S.title; header();
  const [route, id, more] = location.hash.slice(1).split('/'), valid = /^[A-Za-z0-9]{2,24}$/.test(id || '');
  const inside = ['partidas', 'nueva', 'mesa', 'dm', 'sala', 'mapas', 'jugar', 'cuenta', 'perfil'].includes(route);
  if (route === 'entrar') { if (me) { kept.number = onlyDigits(id); games(); $('#otra').open = true; } else home(onlyDigits(id)); }
  else if (['registro', 'acceso', 'recuperar'].includes(route)) { if (me && !me.guest) { location.hash = 'partidas'; return; } auth(route); }
  else if (inside && !me) { kept.next = location.hash.slice(1); if (!data && !broken) screen(`<p class="espera">${S.loading}</p>`); else { auth(route === 'nueva' ? 'registro' : 'acceso'); } }
  else if (route === 'nueva') { if (me.guest) { kept.next = 'nueva'; auth('registro'); } else newGame(); }
  else if (['mesa', 'dm', 'sala'].includes(route) && valid) table(id, more);
  else if (route === 'mapas' && valid) await maps(ticket, id, more); else if (route === 'jugar' && valid) await room(ticket, id);
  else if (route === 'cuenta' || route === 'perfil') account(); else if (me) games(); else home();
  if (ticket === epoch) { app.setAttribute('aria-busy', 'false'); scrollTo(0, 0); }
}
addEventListener('hashchange', () => { say(); void render(); });
addEventListener('offline', () => say(S.errors.offline, {bad: true, stay: true})); addEventListener('online', () => say(S.errors.back));

async function start() {
  $('#footer').textContent = S.footer;
  // El inicio se dibuja sin esperar a Firebase: escribir el número no depende de la red.
  if (['', 'inicio', 'entrar'].includes(location.hash.slice(1).split('/')[0])) void render(); else screen(`<p class="espera">${S.loading}</p>`);
  try {
    if (window.LUMEN_DATOS) data = await window.LUMEN_DATOS();
    else { if (!configured) throw Error('NO_SERVICE'); const local = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('emulador'); data = await (await import('./datos-firebase.js')).openFirebase(local ? {...firebaseConfig, projectId: 'demo-lumen'} : firebaseConfig, {emulator: local}); }
    let known; data.session.watch((next, error) => { if (error) return fail(error); const id = next?.uid || null, first = known === undefined, changed = id !== known; known = id; me = next; if (busy) { header(); return; } if (first ? (next || !['', 'inicio', 'entrar'].includes(location.hash.slice(1).split('/')[0])) : changed) void render(); else header(); });
  } catch (error) { broken = true; void render(); say(S.errors.service, {bad: true, stay: true}); console.error('[Lumen]', error); }
}
void start();
