// Ataques y uso normal de las reglas de la mesa, contra el emulador (FIRESTORE_EMULATOR_HOST). Nunca contra rol-serv.
const {test, before, after, beforeEach} = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const on = !!process.env.FIRESTORE_EMULATOR_HOST, it = (name, run) => test(name, {skip: !on}, run);
let sdk, kit, env; const N = '48271936', word = 'a'.repeat(16), other = 'b'.repeat(16), cid = 'c'.repeat(20);
const db = (uid, guest = false) => uid ? env.authenticatedContext(uid, {firebase: {sign_in_provider: guest ? 'anonymous' : 'password'}}).firestore() : env.unauthenticatedContext().firestore();
const at = (d, ...p) => sdk.doc(d, ...p), now = () => sdk.serverTimestamp(), ok = p => kit.assertSucceeds(p), no = p => kit.assertFails(p);
const mesa = (host, more = {}) => ({host, name: 'La mina', dm: 'Oscar', open: true, clave: word, at: now(), ...more}), toque = (more = {}) => ({name: 'Ana', turno: word, offer: 'v=0', para: 'dm', at: now(), ...more});
const put = (d, n, v) => sdk.setDoc(at(d, 'mesas', n), v), knock = (d, uid, v = toque(), n = N) => sdk.setDoc(at(d, 'mesas', n, 'toques', uid), v);
const old = async (n, v, ms) => env.withSecurityRulesDisabled(c => sdk.setDoc(sdk.doc(c.firestore(), 'mesas', n), {...v, at: sdk.Timestamp.fromMillis(Date.now() - ms)}));
before(async () => { if (!on) return; sdk = require('firebase/firestore'); kit = require('@firebase/rules-unit-testing'); sdk.setLogLevel('silent'); env = await kit.initializeTestEnvironment({projectId: 'demo-lumen-mesa', firestore: {rules: fs.readFileSync(path.join(__dirname, '../firestore.rules'), 'utf8')}}); });
after(async () => env?.cleanup()); beforeEach(async () => { if (on) await env.clearFirestore(); });

it('Poner la mesa: con cuenta, a nombre propio y con lo justo', async () => {
  const d = db('dm'); await no(put(db('x', true), N, mesa('x'))); await no(put(db(null), N, mesa('dm'))); await no(put(d, N, mesa('otro'))); await no(put(d, '1234', mesa('dm'))); await no(put(d, N, mesa('dm', {name: 'x'.repeat(81)}))); await no(put(d, N, mesa('dm', {name: '<b>hola</b>'}))); await no(put(d, N, mesa('dm', {extra: 'x'.repeat(9e5)}))); await no(put(d, N, mesa('dm', {at: sdk.Timestamp.fromMillis(Date.now() + 864e5)}))); await no(put(d, N, mesa('dm', {clave: 'corta'})));
  await ok(put(d, N, mesa('dm'))); await ok(put(d, N, mesa('dm', {open: false, name: ''})));
});
it('Hacerse pasar por quien dirige: el número ajeno no se pisa, ni apagado; se libera a los seis meses', async () => {
  await put(db('dm'), N, mesa('dm', {open: false})); const x = db('ladron'); await no(put(x, N, mesa('ladron'))); await no(sdk.updateDoc(at(x, 'mesas', N), {host: 'ladron', at: now()})); await no(sdk.deleteDoc(at(x, 'mesas', N)));
  await no(sdk.updateDoc(at(db('dm'), 'mesas', N), {host: 'ladron', at: now()})); await old('11112222', mesa('dm'), 170 * 864e5); await no(put(x, '11112222', mesa('ladron'))); await old('11112222', mesa('dm'), 181 * 864e5); await ok(put(x, '11112222', mesa('ladron'))); await ok(sdk.deleteDoc(at(db('dm'), 'mesas', N)));
});
it('Ver: con el número exacto sí; la lista de mesas y la de quienes tocan, no', async () => {
  await put(db('dm'), N, mesa('dm')); const x = db('x', true); await ok(sdk.getDoc(at(x, 'mesas', N))); assert.equal((await ok(sdk.getDoc(at(x, 'mesas', '00000000')))).exists(), false); await no(sdk.getDoc(at(db(null), 'mesas', N)));
  await no(sdk.getDocs(sdk.collection(x, 'mesas'))); await no(sdk.getDocs(sdk.query(sdk.collection(x, 'mesas'), sdk.where('open', '==', true), sdk.limit(1)))); await no(sdk.getDocs(sdk.query(sdk.collection(x, 'mesas', N, 'toques'), sdk.limit(5)))); await no(sdk.getDocs(sdk.collectionGroup(x, 'toques')));
});
it('Tocar: solo a nombre propio, una vez por persona y con la mesa puesta', async () => {
  const a = db('ana', true); await no(knock(a, 'ana')); await put(db('dm'), N, mesa('dm')); await no(knock(a, 'beto')); await no(knock(db(null), 'ana')); await no(knock(a, 'ana', toque({name: ''}))); await no(knock(a, 'ana', toque({name: 'x'.repeat(33)}))); await no(knock(a, 'ana', toque({offer: 'x'.repeat(8001)}))); await no(knock(a, 'ana', toque({basura: 1}))); await no(knock(a, 'ana', toque({state: 'pasa'})));
  await ok(knock(a, 'ana')); await ok(knock(a, 'ana', toque({turno: other}))); await put(db('dm'), N, mesa('dm', {open: false})); await no(knock(a, 'ana')); await old(N, mesa('dm'), 13 * 60e3); await no(knock(a, 'ana')); await old(N, mesa('dm'), 11 * 60e3); await ok(knock(a, 'ana'));
});
it('Contestar: solo quien dirige; nadie se abre la puerta solo ni lee el saludo de otro', async () => {
  const d = db('dm'), a = db('ana', true), b = db('beto', true), ref = x => at(x, 'mesas', N, 'toques', 'ana'); await put(d, N, mesa('dm')); await knock(a, 'ana');
  await no(sdk.getDoc(ref(b))); await no(sdk.updateDoc(ref(b), {state: 'pasa', answer: 'v=0', de: word})); await no(sdk.updateDoc(ref(a), {state: 'pasa', answer: 'v=0', de: word})); await no(sdk.updateDoc(ref(db('otroDM')), {state: 'no', de: word})); await no(sdk.deleteDoc(ref(b)));
  await no(sdk.updateDoc(ref(d), {name: 'Otro', state: 'pasa', de: word})); await no(sdk.updateDoc(ref(d), {state: 'quizá', de: word})); await no(sdk.updateDoc(ref(d), {state: 'pasa', de: word, answer: 'x'.repeat(8001)})); await ok(sdk.updateDoc(ref(d), {state: 'pasa', answer: 'v=0', de: word})); await ok(sdk.getDoc(ref(a)));
  const mine = (w, uid, ...q) => sdk.getDocs(sdk.query(sdk.collection(w, 'mesas', N, 'toques'), sdk.where('para', '==', uid), ...q)); await no(sdk.getDocs(sdk.query(sdk.collection(d, 'mesas', N, 'toques'), sdk.limit(40)))); await no(mine(d, 'dm')); assert.equal((await ok(mine(d, 'dm', sdk.limit(40)))).size, 1); await ok(sdk.deleteDoc(ref(a))); await knock(a, 'ana'); await ok(sdk.deleteDoc(ref(d)));
});
it('El número cambia de dueño: el nuevo no lee el saludo que dejaron para el anterior', async () => {
  const d = db('dm'), x = db('nuevo'), a = db('ana', true), ref = w => at(w, 'mesas', N, 'toques', 'ana'), list = (w, uid) => sdk.getDocs(sdk.query(sdk.collection(w, 'mesas', N, 'toques'), sdk.where('para', '==', uid), sdk.limit(40)));
  await put(d, N, mesa('dm')); await no(knock(a, 'ana', toque({para: 'nuevo'}))); await ok(knock(a, 'ana')); await ok(sdk.deleteDoc(at(d, 'mesas', N))); await ok(put(x, N, mesa('nuevo')));
  await no(sdk.getDoc(ref(x))); await no(list(x, 'dm')); assert.equal((await ok(list(x, 'nuevo'))).size, 0); await no(sdk.updateDoc(ref(x), {state: 'pasa', de: word})); await no(sdk.deleteDoc(ref(x))); await no(knock(a, 'ana')); await ok(knock(a, 'ana', toque({para: 'nuevo'}))); await ok(sdk.getDoc(ref(x))); await no(sdk.getDoc(ref(d))); await ok(sdk.deleteDoc(ref(x)));
});
it('Lo de antes: un invitado sin correo no alcanza nada; una cuenta nueva no puede llenar el espacio', async () => {
  const d = db('dm'), x = db('x', true), o = db('otro'), c = cid.replaceAll('c', 'z'); await env.withSecurityRulesDisabled(async k => { const f = k.firestore(); await sdk.setDoc(sdk.doc(f, 'campaigns', cid), {ownerId: 'dm', name: 'Vieja', ruleset: 'legacy', status: 'active', createdAt: sdk.Timestamp.fromMillis(Date.parse('2026-11-20')), updatedAt: sdk.Timestamp.now()}); await sdk.setDoc(sdk.doc(f, 'profiles', 'dm'), {displayName: 'Oscar', updatedAt: sdk.Timestamp.now()}); });
  await no(sdk.getDoc(at(x, 'profiles', 'dm'))); await no(sdk.setDoc(at(x, 'profiles', 'x'), {displayName: 'Intruso', updatedAt: now()})); await no(sdk.getDoc(at(x, 'campaigns', cid))); await no(sdk.getDoc(at(x, 'invitations', 'A'.repeat(48)))); await no(sdk.setDoc(at(x, 'campaigns', c), {ownerId: 'x', name: 'x', ruleset: 'dnd', status: 'active', createdAt: now(), updatedAt: now()}));
  await ok(sdk.setDoc(at(o, 'campaigns', c), {ownerId: 'otro', name: 'x', ruleset: 'legacy', status: 'active', createdAt: now(), updatedAt: now()})); const chunk = (w, id) => sdk.setDoc(at(w, 'campaigns', id, 'worldReleases', '11111111-1111-4111-a111-111111111111', 'chunks', '0'), {data: 'AAAA'}); await no(chunk(o, c)); await ok(chunk(d, cid)); await ok(sdk.getDoc(at(o, 'profiles', 'dm')));
  for (const p of [['numbers', N], ['campaigns', cid, 'seats', 'dm'], ['campaigns', cid, 'signals', 's']]) { await no(sdk.setDoc(at(d, ...p), {a: 1})); await no(sdk.getDoc(at(d, ...p))); }
});
it('Fuera de lo aprobado no se lee ni se escribe nada', async () => { const d = db('dm'); for (const p of [['usuarios', 'dm'], ['mesas', N, 'otra', 'x'], ['partidas', 'x']]) { await no(sdk.setDoc(at(d, ...p), {a: 1})); await no(sdk.getDoc(at(d, ...p))); } });
