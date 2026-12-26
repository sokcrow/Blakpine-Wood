// Todo lo que la página lee o escribe en Firebase pasa por aquí. Las pantallas no conocen Firestore.
// El mismo juego de funciones lo tiene datos-prueba.js, que guarda solo en el aparato.
import {makeNumber, readTicket, DOOR_DAYS, isLit} from './number-model.js';
import {cleanDisplayName, visibleDisplayName} from './profile-model.js';
import {campaignName, availableRuleset} from './campaign-model.js';
import {isWaitingLobby, isJoinedParticipant} from './lobby-model.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.3.0/';
const KNOWN = 'lumen-portal.partidas.';

const own = () => { try { return globalThis.localStorage; } catch { return null; } };

export async function openFirebase(config, {emulator = false} = {}) {
  const [app, auth, fs] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(SDK + 'firebase-' + n + '.js')));
  const instance = app.initializeApp(config);
  // La copia local hace que Mis partidas abra al instante y no vuelva a cobrar lecturas de lo que no cambió.
  const db = fs.initializeFirestore(instance, {localCache: fs.persistentLocalCache({tabManager: fs.persistentMultipleTabManager()})});
  const door = auth.getAuth(instance);
  if (emulator) { auth.connectAuthEmulator(door, 'http://127.0.0.1:9099', {disableWarnings: true}); fs.connectFirestoreEmulator(db, '127.0.0.1', 8080); }
  return firebaseData({authSdk: auth, auth: door, fs, db});
}

export function firebaseData({authSdk, auth, fs, db, store = own()}) {
  let user = null;
  const at = (...path) => fs.doc(db, ...path), stamp = () => fs.serverTimestamp(), uid = () => { if (!user) throw Error('SESSION_REQUIRED'); return user.uid; };
  const until = (days = DOOR_DAYS) => fs.Timestamp.fromMillis(Date.now() + days * 864e5);
  const me = () => user && {uid: user.uid, name: visibleDisplayName(user.displayName, ''), guest: user.isAnonymous, email: user.email || ''};
  // Partidas donde este aparato ya entró: si el índice de Firebase falta, la lista no se queda vacía.
  const known = () => { try { return JSON.parse(store.getItem(KNOWN + user.uid) || '[]').filter(v => typeof v === 'string'); } catch { return []; } };
  const know = (id, keep = true) => { try { store.setItem(KNOWN + user.uid, JSON.stringify([...new Set([...known().filter(v => v !== id), ...(keep ? [id] : [])])].slice(-60))); } catch { /* sin almacén se sigue igual */ } };

  async function setName(value) {
    const name = cleanDisplayName(value);
    await authSdk.updateProfile(user || auth.currentUser, {displayName: name});
    user = auth.currentUser;
    // Solo el nombre: ni correo ni contraseña salen de la cuenta. Si las reglas aún no lo permiten, el nombre propio ya quedó.
    await fs.setDoc(at('profiles', user.uid), {displayName: name, updatedAt: stamp()}).catch(() => {});
    return name;
  }
  const session = {
    get me() { return me(); },
    watch(change) { return authSdk.onAuthStateChanged(auth, next => { user = next; change(me()); }, error => change(null, error)); },
    async signUp({name, email, password}) {
      const wanted = cleanDisplayName(name);
      // Un invitado que hace su cuenta conserva sus partidas: es la misma persona con otra llave.
      if (user?.isAnonymous) { await authSdk.linkWithCredential(user, authSdk.EmailAuthProvider.credential(email, password)); await auth.currentUser.getIdToken(true); }
      else await authSdk.createUserWithEmailAndPassword(auth, email, password);
      user = auth.currentUser; await setName(wanted); return me();
    },
    async signIn({email, password}) { await authSdk.signInWithEmailAndPassword(auth, email, password); user = auth.currentUser; return me(); },
    async guest(name) { const wanted = cleanDisplayName(name); await authSdk.signInAnonymously(auth); user = auth.currentUser; await setName(wanted); return me(); },
    rename: setName,
    // Sin dirección de regreso: así el correo sale aunque la página no esté dada de alta en Firebase.
    reset: email => authSdk.sendPasswordResetEmail(auth, email),
    async signOut() { try { store.removeItem(KNOWN + user?.uid); } catch { /* nada que borrar */ } await authSdk.signOut(auth); user = null; await fs.terminate(db); await fs.clearIndexedDbPersistence(db).catch(() => {}); }
  };

  const entry = (id, c) => ({id, name: c.name, ruleset: c.ruleset, active: c.status === 'active', mine: c.ownerId === user?.uid, ownerId: c.ownerId, number: c.number || null, table: c.table || null, lit: isLit(c.table), created: c.createdAt?.toMillis?.() || Date.now()});

  /* Mis partidas: una consulta de lo que diriges, una de dónde estás y una lectura por partida ajena. Se quedan escuchando, así que nadie pulsa «Actualizar». */
  function list(change) {
    const mine = new Map(), theirs = new Map(), offs = new Map(), who = uid(); let bits = 0, trouble = null, alive = true;
    const tell = () => { if (alive && bits === 3) change({games: [...mine.values(), ...theirs.values()].filter(g => g.active).sort((a, b) => b.lit - a.lit || b.created - a.created), trouble}); };
    const ready = bit => { bits |= bit; tell(); };
    const follow = id => { if (mine.has(id) || offs.has(id)) return; offs.set(id, fs.onSnapshot(at('campaigns', id), s => { if (s.exists() && s.data().ownerId !== who) theirs.set(id, entry(id, s.data())); else theirs.delete(id); tell(); }, () => { theirs.delete(id); know(id, false); tell(); })); };
    const a = fs.onSnapshot(fs.query(fs.collection(db, 'campaigns'), fs.where('ownerId', '==', who)), s => { mine.clear(); for (const d of s.docs) mine.set(d.id, entry(d.id, d.data())); ready(1); }, e => { trouble = e; ready(1); });
    const b = fs.onSnapshot(fs.query(fs.collectionGroup(db, 'members'), fs.where('userId', '==', who)), s => {
      const ids = s.docs.filter(d => d.data().role === 'member' && d.data().status === 'active').map(d => d.ref.parent.parent.id);
      for (const [id, off] of offs) if (!ids.includes(id)) { off(); offs.delete(id); theirs.delete(id); }
      ids.forEach(follow); ready(2);
    }, e => { if (!/failed-precondition/.test(e.code)) trouble = e; known().forEach(follow); ready(2); });
    return () => { alive = false; a(); b(); for (const off of offs.values()) off(); };
  }

  // Escribe la partida, su lugar de DM y su número de un jalón: o queda todo o no queda nada.
  async function withNumber(write) {
    for (let turn = 0; ; turn++) { const number = makeNumber(); try { await write(number); return number; } catch (error) { if (turn >= 2 || !/permission-denied/.test(error?.code || '')) throw error; } }
  }
  async function create({name, ruleset}) {
    if (user?.isAnonymous) throw Error('ACCOUNT_REQUIRED');
    const title = campaignName(name), rules = availableRuleset(ruleset), who = uid(), ref = fs.doc(fs.collection(db, 'campaigns'));
    await withNumber(number => {
      const batch = fs.writeBatch(db), now = stamp();
      batch.set(ref, {ownerId: who, name: title, ruleset: rules, status: 'active', createdAt: now, updatedAt: now, number});
      batch.set(at('campaigns', ref.id, 'members', who), {userId: who, role: 'dm', status: 'active', joinedAt: now, inviteCode: null, removedAt: null, name: me().name || 'DM'});
      batch.set(at('numbers', number), {campaignId: ref.id, ownerId: who, name: title, openUntil: until(), createdAt: now});
      return batch.commit();
    });
    return ref.id;
  }
  // Con el número solo se alcanza a leer el nombre de la partida. Lo demás se abre al quedar dentro.
  async function join(value) {
    const ticket = readTicket(value), who = uid(), kind = ticket.kind === 'number' ? 'numbers' : 'invitations';
    let found; try { found = await fs.getDocFromServer(at(kind, ticket.value)); } catch (error) { throw /permission-denied/.test(error?.code || '') ? Error('TICKET_CLOSED') : error; }
    if (!found.exists()) throw Error('TICKET_CLOSED');
    const id = found.data().campaignId, seat = at('campaigns', id, 'members', who), old = await fs.getDocFromServer(seat);
    if (old.exists()) { if (old.data().status !== 'active') throw Error('REMOVED'); }
    else await fs.setDoc(seat, {userId: who, role: 'member', status: 'active', joinedAt: stamp(), inviteCode: ticket.value, removedAt: null, name: me().name || 'Jugador'}).catch(error => { throw /permission-denied/.test(error?.code || '') ? Error('TICKET_CLOSED') : error; });
    know(id); return id;
  }

  /* Una partida abierta: su documento y quién está. Las de Blakpine escuchan además su sala y su mapa publicado, que ya existían. */
  function watch(id, change) {
    const who = uid(), state = {game: null, members: null, lobby: undefined, play: undefined, seats: null, problem: null}, offs = []; let alive = true, extra = false;
    const tell = () => {
      if (!alive || !state.game && !state.problem) return; const g = state.game;
      if (g?.ruleset === 'legacy') { const on = isWaitingLobby(state.lobby) && state.play?.status === 'open' && state.play.roomId === state.lobby.roomId; g.lit = on; g.map = on; }
      change({...state, me: state.members?.find(m => m.uid === who) || null});
    };
    const stop = () => { alive = false; for (const off of offs.splice(0)) off(); };
    const fail = error => { if (!alive) return; stop(); change({...state, game: null, problem: error}); };
    offs.push(fs.onSnapshot(at('campaigns', id), s => {
      if (!s.exists()) { if (!s.metadata.fromCache) fail(Error('NO_GAME')); return; }
      state.game = entry(id, s.data());
      if (!extra && state.game.ruleset === 'legacy') { extra = true; offs.push(fs.onSnapshot(at('campaigns', id, 'lobby', 'current'), v => { state.lobby = v.data() || null; tell(); }, () => {}), fs.onSnapshot(at('campaigns', id, 'playSession', 'current'), v => { state.play = v.data() || null; tell(); }, () => {})); }
      tell();
    }, fail));
    offs.push(fs.onSnapshot(fs.collection(db, 'campaigns', id, 'members'), s => { state.members = s.docs.map(d => ({uid: d.id, dm: d.data().role === 'dm', active: d.data().status === 'active', name: visibleDisplayName(d.data().name, ''), hero: hero(d.data().hero), joined: d.data().joinedAt?.toMillis?.() || 0})).sort((a, b) => b.dm - a.dm || a.joined - b.joined); names(state.members, tell); tell(); }, fail));
    // El lugar propio se escucha aparte: a quien sacan se le corta la lista, pero su lugar sí le avisa.
    offs.push(fs.onSnapshot(at('campaigns', id, 'members', who), s => { if (s.exists() ? s.data().status !== 'active' : !s.metadata.fromCache) fail(Error('REMOVED')); }, () => {}));
    return stop;
  }
  const hero = text => { try { const h = JSON.parse(text); return h && typeof h.name === 'string' ? h : null; } catch { return null; } };
  // Quien entró antes de esta versión no tiene su nombre en la mesa: se lee una vez de su perfil.
  const profiles = new Map();
  function names(members, tell) { for (const m of members) if (!m.name) { if (profiles.has(m.uid)) m.name = profiles.get(m.uid); else { profiles.set(m.uid, 'Jugador sin nombre'); fs.getDoc(at('profiles', m.uid)).then(s => { m.name = visibleDisplayName(s.data()?.displayName, 'Jugador sin nombre'); profiles.set(m.uid, m.name); tell(); }, () => {}); } } }

  const patch = (id, change) => fs.updateDoc(at('campaigns', id), {...change, updatedAt: stamp()});
  const actions = {
    // Encender también renueva la puerta: quien juega cada semana no vuelve a pensar en ella.
    async light(game, map) { const batch = fs.writeBatch(db); batch.update(at('campaigns', game.id), {table: {open: true, map, since: stamp()}, updatedAt: stamp()}); await batch.commit(); if (game.number) { const n = await door(game.number); if (n > Date.now()) await fs.updateDoc(at('numbers', game.number), {openUntil: until()}); } },
    async dim(game) {
      if (game.ruleset === 'legacy') return fs.updateDoc(at('campaigns', game.id, 'lobby', 'current'), {status: 'closed', updatedAt: stamp()});
      return patch(game.id, {table: {...game.table, open: false}});
    },
    async rename(game, value) { const name = campaignName(value), batch = fs.writeBatch(db); batch.update(at('campaigns', game.id), {name, updatedAt: stamp()}); if (game.number) batch.update(at('numbers', game.number), {name}); await batch.commit(); },
    archive: (game, on = true) => patch(game.id, {status: on ? 'archived' : 'active'}),
    openDoor: (game, on) => fs.updateDoc(at('numbers', game.number), {openUntil: on ? until() : fs.Timestamp.fromMillis(Date.now() - 1000)}),
    async newNumber(game) { return withNumber(number => { const batch = fs.writeBatch(db); batch.update(at('campaigns', game.id), {number, updatedAt: stamp()}); batch.set(at('numbers', number), {campaignId: game.id, ownerId: uid(), name: game.name, openUntil: until(), createdAt: stamp()}); if (game.number) batch.delete(at('numbers', game.number)); return batch.commit(); }); },
    remove: (game, who) => fs.updateDoc(at('campaigns', game.id, 'members', who), {status: 'removed', removedAt: stamp()}),
    restore: (game, who) => fs.updateDoc(at('campaigns', game.id, 'members', who), {status: 'active', removedAt: null}),
    seatHero: (game, h) => fs.updateDoc(at('campaigns', game.id, 'members', uid()), {hero: JSON.stringify(h)}),
    seatName: (game, name) => fs.updateDoc(at('campaigns', game.id, 'members', uid()), {name}),
    // Los mapas de Blakpine piden estar apuntado en la sala. Antes era un botón más; ahora va dentro de «Entrar».
    async sitDown(game) {
      const room = (await fs.getDocFromServer(at('campaigns', game.id, 'lobby', 'current'))).data(); if (!isWaitingLobby(room)) throw Error('TABLE_OFF');
      const seat = at('campaigns', game.id, 'lobbyParticipants', uid()), old = await fs.getDocFromServer(seat);
      if (!isJoinedParticipant(old.data(), room.roomId)) await fs.setDoc(seat, {userId: uid(), roomId: room.roomId, state: 'joined', updatedAt: stamp()});
    }
  };
  // Hasta cuándo está abierta la puerta, en milisegundos. Solo la lee quien dirige.
  async function door(number) { try { return (await fs.getDoc(at('numbers', number))).data()?.openUntil?.toMillis?.() || 0; } catch { return 0; } }
  function watchDoor(number, change) { return fs.onSnapshot(at('numbers', number), s => change(s.data()?.openUntil?.toMillis?.() || 0), () => change(0)); }

  return {kind: 'firebase', session, list, create, join, watch, watchDoor, ...actions, raw: {fs, db, auth}};
}
