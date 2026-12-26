// Las cuentas: lo único que Firebase guarda de una persona. El nombre va en la cuenta misma; no hay perfiles que otros puedan leer.
import {cleanDisplayName, visibleDisplayName} from './profile-model.js';
const SDK = 'https://www.gstatic.com/firebasejs/13.3.0/';
export async function openFirebase(config, {emulator = false} = {}) {
  const [app, auth, fs] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(SDK + 'firebase-' + n + '.js')));
  const instance = app.initializeApp(config), db = fs.getFirestore(instance), door = auth.getAuth(instance);
  if (emulator) { auth.connectAuthEmulator(door, 'http://127.0.0.1:9099', {disableWarnings: true}); fs.connectFirestoreEmulator(db, '127.0.0.1', 8080); }
  const rest = {base: (emulator ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com') + '/v1/projects/' + config.projectId + '/databases/(default)/documents', token: () => door.currentUser.getIdToken()};
  return {authSdk: auth, auth: door, fs, db, rest};
}
export function accounts({authSdk, auth}) {
  let user = null; const me = () => user && {uid: user.uid, name: visibleDisplayName(user.displayName, ''), guest: user.isAnonymous, email: user.email || ''};
  async function rename(value) { const name = cleanDisplayName(value); await authSdk.updateProfile(user || auth.currentUser, {displayName: name}); user = auth.currentUser; return name; }
  return {
    get me() { return me(); }, watch: change => authSdk.onAuthStateChanged(auth, next => { user = next; change(me()); }, error => change(null, error)),
    async signUp({name, email, password}) {
      const wanted = cleanDisplayName(name);
      // Un invitado que hace su cuenta conserva sus lugares: es la misma persona con otra llave.
      if (user?.isAnonymous) { await authSdk.linkWithCredential(user, authSdk.EmailAuthProvider.credential(email, password)); await auth.currentUser.getIdToken(true); }
      else await authSdk.createUserWithEmailAndPassword(auth, email, password);
      user = auth.currentUser; await rename(wanted); return me();
    },
    async signIn({email, password}) { await authSdk.signInWithEmailAndPassword(auth, email, password); user = auth.currentUser; return me(); },
    async guest(name) { const wanted = cleanDisplayName(name); await authSdk.signInAnonymously(auth); user = auth.currentUser; await rename(wanted); return me(); },
    rename,
    // Sin dirección de regreso: así el correo sale aunque la página no esté dada de alta en Firebase.
    reset: email => authSdk.sendPasswordResetEmail(auth, email), async signOut() { await authSdk.signOut(auth); user = null; }
  };
}
// Las partidas que la versión anterior guardaba en Firebase: se leen una vez para copiarlas a este aparato. No se cambia ni se borra nada allá.
export async function before({fs, db}, uid) {
  const s = await fs.getDocs(fs.query(fs.collection(db, 'campaigns'), fs.where('ownerId', '==', uid)));
  return s.docs.map(d => ({id: d.id, name: d.data().name, ruleset: d.data().ruleset, created: d.data().createdAt?.toMillis?.() || 0, active: d.data().status === 'active'})).filter(g => g.active);
}
