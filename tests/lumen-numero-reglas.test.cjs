// Reglas del número de partida, contra el emulador (FIRESTORE_EMULATOR_HOST). Nunca contra rol-serv.
const {test, before, after, beforeEach} = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const on = !!process.env.FIRESTORE_EMULATOR_HOST, it = (name, run) => test(name, {skip: !on}, run);
let sdk, kit, env; const cid = 'c'.repeat(20), other = 'd'.repeat(20), NUM = '48271936';
const db = (uid, guest = false) => uid ? env.authenticatedContext(uid, {firebase: {sign_in_provider: guest ? 'anonymous' : 'password'}}).firestore() : env.unauthenticatedContext().firestore();
const at = (d, ...p) => sdk.doc(d, ...p), now = () => sdk.serverTimestamp(), ahead = days => sdk.Timestamp.fromMillis(Date.now() + days * 864e5);
const camp = (owner, number = NUM, more = {}) => ({ownerId: owner, name: 'La mina', ruleset: 'dnd', status: 'active', createdAt: now(), updatedAt: now(), number, ...more});
const seat = (uid, code, more = {}) => ({userId: uid, role: 'member', status: 'active', joinedAt: now(), inviteCode: code, removedAt: null, name: 'Ana', ...more});
const ticket = (owner, more = {}) => ({campaignId: cid, ownerId: owner, name: 'La mina', openUntil: ahead(7), createdAt: now(), ...more});
function open(d, owner, {c = cid, number = NUM, extra = {}, tick = {}, omit = false} = {}) { const b = sdk.writeBatch(d); b.set(at(d, 'campaigns', c), camp(owner, number, extra)); b.set(at(d, 'campaigns', c, 'members', owner), {...seat(owner, null), role: 'dm', name: 'Oscar'}); if (!omit) b.set(at(d, 'numbers', number), ticket(owner, {campaignId: c, ...tick})); return b.commit(); }
before(async () => { if (!on) return; sdk = require('firebase/firestore'); kit = require('@firebase/rules-unit-testing'); sdk.setLogLevel('error'); env = await kit.initializeTestEnvironment({projectId: 'demo-lumen-numero', firestore: {rules: fs.readFileSync(path.join(__dirname, '../firestore.rules'), 'utf8')}}); });
after(async () => env?.cleanup()); beforeEach(async () => { if (on) await env.clearFirestore(); });
const ok = p => kit.assertSucceeds(p), no = p => kit.assertFails(p);

it('Abrir: la partida, su lugar de DM y su número quedan juntos o no queda nada', async () => {
  await no(open(db('x', true), 'x')); await no(open(db('dm'), 'dm', {omit: true})); await no(open(db('dm'), 'dm', {tick: {campaignId: other}})); await no(open(db('dm'), 'dm', {tick: {openUntil: ahead(30)}}));
  await no(open(db('dm'), 'dm', {number: '1234'})); await no(open(db('dm'), 'dm', {tick: {name: 'Otro nombre'}})); await ok(open(db('dm'), 'dm'));
  // Un número que ya es de alguien no se puede pisar.
  await no(open(db('otro'), 'otro', {c: other})); await ok(open(db('otro'), 'otro', {c: other, number: '11112222'}));
});
it('Con el número se lee solo el número; la partida, su gente y la lista siguen cerradas', async () => {
  await open(db('dm'), 'dm'); const x = db('extra', true);
  const s = await ok(sdk.getDoc(at(x, 'numbers', NUM))); assert.deepEqual(Object.keys(s.data()).sort(), ['campaignId', 'createdAt', 'name', 'openUntil', 'ownerId']);
  await no(sdk.getDoc(at(x, 'numbers', '00000000'))); await no(sdk.getDocs(sdk.collection(x, 'numbers'))); await no(sdk.getDoc(at(x, 'campaigns', cid))); await no(sdk.getDocs(sdk.collection(x, 'campaigns')));
  await no(sdk.getDocs(sdk.collection(x, 'campaigns', cid, 'members'))); await no(sdk.getDocs(sdk.collection(x, 'campaigns', cid, 'seats'))); await no(sdk.getDoc(at(db(null), 'numbers', NUM)));
});
it('Entrar: pide el número vigente, y solo para uno mismo y como jugador', async () => {
  await open(db('dm'), 'dm'); const a = db('ana', true), mine = at(a, 'campaigns', cid, 'members', 'ana');
  await no(sdk.setDoc(mine, seat('ana', '99999999'))); await no(sdk.setDoc(mine, seat('ana', null))); await no(sdk.setDoc(mine, seat('ana', NUM, {role: 'dm'}))); await no(sdk.setDoc(at(a, 'campaigns', cid, 'members', 'beto'), seat('beto', NUM))); await no(sdk.setDoc(mine, seat('ana', NUM, {name: ''})));
  await ok(sdk.setDoc(mine, seat('ana', NUM))); await ok(sdk.getDoc(at(a, 'campaigns', cid))); await ok(sdk.getDocs(sdk.collection(a, 'campaigns', cid, 'members')));
  await no(sdk.updateDoc(at(a, 'campaigns', cid), {name: 'Mía', updatedAt: now()})); await no(sdk.updateDoc(at(a, 'campaigns', cid), {table: {open: true, map: 'odhar', since: now()}, updatedAt: now()}));
  // Un número no abre otra partida.
  await open(db('otro'), 'otro', {c: other, number: '11112222'}); await no(sdk.setDoc(at(a, 'campaigns', other, 'members', 'ana'), seat('ana', NUM)));
});
it('Puerta: cerrada no se ve ni deja entrar; quien ya estaba sigue; solo el DM la mueve', async () => {
  const d = db('dm'); await open(d, 'dm'); const a = db('ana', true); await sdk.setDoc(at(a, 'campaigns', cid, 'members', 'ana'), seat('ana', NUM)); await no(sdk.updateDoc(at(a, 'numbers', NUM), {openUntil: ahead(1)}));
  await ok(sdk.updateDoc(at(d, 'numbers', NUM), {openUntil: ahead(-.001)})); const b = db('beto', true); await no(sdk.getDoc(at(b, 'numbers', NUM))); await no(sdk.setDoc(at(b, 'campaigns', cid, 'members', 'beto'), seat('beto', NUM)));
  await ok(sdk.getDoc(at(d, 'numbers', NUM))); await ok(sdk.getDoc(at(a, 'campaigns', cid))); await ok(sdk.updateDoc(at(d, 'numbers', NUM), {openUntil: ahead(7)})); await no(sdk.updateDoc(at(d, 'numbers', NUM), {campaignId: other}));
});
it('Cambiar el número: el viejo deja de servir en el mismo golpe', async () => {
  const d = db('dm'); await open(d, 'dm'); await no(sdk.deleteDoc(at(d, 'numbers', NUM))); await no(sdk.updateDoc(at(d, 'campaigns', cid), {number: '55556666', updatedAt: now()}));
  const b = sdk.writeBatch(d); b.update(at(d, 'campaigns', cid), {number: '55556666', updatedAt: now()}); b.set(at(d, 'numbers', '55556666'), ticket('dm')); b.delete(at(d, 'numbers', NUM)); await ok(b.commit());
  await no(sdk.setDoc(at(db('ana', true), 'campaigns', cid, 'members', 'ana'), seat('ana', NUM))); await ok(sdk.setDoc(at(db('ana', true), 'campaigns', cid, 'members', 'ana'), seat('ana', '55556666')));
});
it('Sacar y regresar: solo el DM; quien salió no vuelve con el número', async () => {
  const d = db('dm'); await open(d, 'dm'); const a = db('ana', true), mine = at(a, 'campaigns', cid, 'members', 'ana'); await sdk.setDoc(mine, seat('ana', NUM)); await sdk.setDoc(at(db('beto', true), 'campaigns', cid, 'members', 'beto'), seat('beto', NUM));
  await no(sdk.updateDoc(at(a, 'campaigns', cid, 'members', 'beto'), {status: 'removed', removedAt: now()})); await ok(sdk.updateDoc(at(d, 'campaigns', cid, 'members', 'ana'), {status: 'removed', removedAt: now()}));
  await no(sdk.getDoc(at(a, 'campaigns', cid))); await no(sdk.updateDoc(mine, {status: 'active', removedAt: null})); await no(sdk.setDoc(mine, seat('ana', NUM))); await ok(sdk.updateDoc(at(d, 'campaigns', cid, 'members', 'ana'), {status: 'active', removedAt: null})); await ok(sdk.getDoc(at(a, 'campaigns', cid)));
});
it('Cada quien cambia su nombre y su personaje, y nada más', async () => {
  await open(db('dm'), 'dm'); const a = db('ana', true), mine = at(a, 'campaigns', cid, 'members', 'ana'); await sdk.setDoc(mine, seat('ana', NUM));
  await ok(sdk.updateDoc(mine, {name: 'Anita', hero: '{"name":"Edda"}'})); await no(sdk.updateDoc(mine, {role: 'dm'})); await no(sdk.updateDoc(mine, {hero: 'x'.repeat(8001)})); await no(sdk.updateDoc(at(a, 'campaigns', cid, 'members', 'dm'), {name: 'Hack'})); await no(sdk.updateDoc(at(db('dm'), 'campaigns', cid, 'members', 'ana'), {hero: '{}'}));
});
it('Encender la mesa: solo el DM, y solo en un lugar que existe', async () => {
  const d = db('dm'); await open(d, 'dm'); const c = at(d, 'campaigns', cid); await ok(sdk.updateDoc(c, {table: {open: true, map: 'villa', since: now()}, updatedAt: now()})); await no(sdk.updateDoc(c, {table: {open: true, map: 'marte', since: now()}, updatedAt: now()})); await no(sdk.updateDoc(c, {ownerId: 'ana', updatedAt: now()}));
});
it('Saludo entre aparatos: solo entre gente de la partida; nadie lee ni firma el de otro', async () => {
  await open(db('dm'), 'dm'); const a = db('ana', true), x = db('extra', true), peer = 'a'.repeat(16); await sdk.setDoc(at(a, 'campaigns', cid, 'members', 'ana'), seat('ana', NUM));
  await ok(sdk.setDoc(at(a, 'campaigns', cid, 'seats', 'ana'), {peer, at: now()})); await no(sdk.setDoc(at(a, 'campaigns', cid, 'seats', 'dm'), {peer, at: now()})); await no(sdk.setDoc(at(x, 'campaigns', cid, 'seats', 'extra'), {peer, at: now()})); await ok(sdk.getDocs(sdk.collection(db('dm'), 'campaigns', cid, 'seats')));
  const sig = (from, to) => ({from, to, a: peer, b: peer, kind: 'offer', sdp: 'v=0', at: now()}), all = d => sdk.collection(d, 'campaigns', cid, 'signals'); await ok(sdk.setDoc(at(a, 'campaigns', cid, 'signals', 's1'), sig('ana', 'dm'))); await no(sdk.setDoc(at(a, 'campaigns', cid, 'signals', 's2'), sig('dm', 'ana'))); await no(sdk.setDoc(at(x, 'campaigns', cid, 'signals', 's3'), sig('extra', 'dm')));
  await ok(sdk.getDocs(sdk.query(all(db('dm')), sdk.where('to', '==', 'dm')))); await no(sdk.getDocs(all(a))); await no(sdk.getDocs(sdk.query(all(x), sdk.where('to', '==', 'extra')))); await ok(sdk.deleteDoc(at(db('dm'), 'campaigns', cid, 'signals', 's1')));
});
it('Las partidas de antes, sin número ni mesa, siguen funcionando', async () => {
  const d = db('dm'), b = sdk.writeBatch(d), {number, ...old} = camp('dm'); b.set(at(d, 'campaigns', cid), old); b.set(at(d, 'campaigns', cid, 'members', 'dm'), {userId: 'dm', role: 'dm', status: 'active', joinedAt: now(), inviteCode: null, removedAt: null}); await ok(b.commit());
  const code = 'A'.repeat(48); await ok(sdk.setDoc(at(d, 'invitations', code), {campaignId: cid, createdBy: 'dm', createdAt: now(), expiresAt: ahead(6), revoked: false})); await ok(sdk.setDoc(at(db('ana'), 'campaigns', cid, 'members', 'ana'), {userId: 'ana', role: 'member', status: 'active', joinedAt: now(), inviteCode: code, removedAt: null}));
  const n = sdk.writeBatch(d); n.update(at(d, 'campaigns', cid), {number: NUM, updatedAt: now()}); n.set(at(d, 'numbers', NUM), ticket('dm')); await ok(n.commit());
});
it('Mis partidas: la consulta de lugares propios devuelve solo los propios', async () => {
  await open(db('dm'), 'dm'); const a = db('ana', true); await sdk.setDoc(at(a, 'campaigns', cid, 'members', 'ana'), seat('ana', NUM)); const s = await ok(sdk.getDocs(sdk.query(sdk.collectionGroup(a, 'members'), sdk.where('userId', '==', 'ana')))); assert.equal(s.size, 1); await no(sdk.getDocs(sdk.collectionGroup(a, 'members')));
});
