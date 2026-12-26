// El saludo: lo único que Lumen escribe en Firestore. Un aviso por mesa puesta y un papelito por persona que toca.
// No hay partidas, personajes ni mapas aquí. Las reglas están en firestore.rules (mesas/{número}/toques/{persona}).
export const word = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
/* rest: {base, token()} para el último aviso al cerrar la página, cuando la conexión normal ya no alcanza a salir. */
export function greeting({fs, db, uid, rest = null}) {
  let token = '';
  const mesa = n => fs.doc(db, 'mesas', n), toque = (n, who = uid) => fs.doc(db, 'mesas', n, 'toques', who), denied = e => /permission-denied/.test(e?.code || '');
  const seen = v => v && {host: String(v.host || ''), name: String(v.name || ''), dm: String(v.dm || ''), open: v.open === true, clave: String(v.clave || ''), at: v.at?.toMillis?.() || Date.now()};
  return {
    // null: ese número no es de nadie.
    async look(n) { const s = await fs.getDocFromServer(mesa(n)); return s.exists() ? seen(s.data()) : null; },
    watch: (n, change, fail) => fs.onSnapshot(mesa(n), {includeMetadataChanges: true}, s => { if (!s.metadata.fromCache && !s.metadata.hasPendingWrites) change(s.exists() ? seen(s.data()) : null); }, fail),
    // Pone o renueva la mesa. false: el número es de otra persona.
    async put(n, {name, dm, open, clave}) { try { await fs.setDoc(mesa(n), {host: uid, name: open ? name : '', dm: open ? dm : '', open, clave, at: fs.serverTimestamp()}); if (rest) rest.token().then(t => { token = t; }, () => {}); return true; } catch (e) { if (denied(e)) return false; throw e; } },
    // who: papelitos que quedaron. Van en otro aviso: si uno ya no estaba, la mesa se levanta igual.
    wave(n, clave, who = []) {
      if (!token) return; const name = rest.base.replace(/^https?:\/\/[^/]+\/v1\//, '') + '/mesas/' + n, s = v => ({stringValue: v});
      const send = writes => void fetch(rest.base + ':commit', {method: 'POST', keepalive: true, headers: {authorization: 'Bearer ' + token, 'content-type': 'application/json'}, body: JSON.stringify({writes})}).catch(() => {});
      send([{update: {name, fields: {host: s(uid), name: s(''), dm: s(''), open: {booleanValue: false}, clave: s(clave)}}, updateTransforms: [{fieldPath: 'at', setToServerValue: 'REQUEST_TIME'}]}]);
      if (who.length) send(who.map(uid => ({delete: name + '/toques/' + uid})));
    },
    free: n => fs.deleteDoc(mesa(n)),
    // Tocar a quien dirige (para). false: la mesa no está puesta, o ya es de otra persona.
    async knock(n, {name, turno, offer, para}) { try { await fs.setDoc(toque(n), {name, turno, offer, para, at: fs.serverTimestamp()}); return true; } catch (e) { if (denied(e)) return false; throw e; } },
    heard: (n, change, fail) => fs.onSnapshot(toque(n), s => { const v = s.data(); if (v?.state) change({state: String(v.state), answer: typeof v.answer === 'string' ? v.answer : '', de: String(v.de || '')}); }, fail),
    leave: (n, who) => fs.deleteDoc(toque(n, who)).catch(() => {}),
    // kept: los papelitos que siguen puestos, de quién y con qué turno.
    knocks: (n, change, fail, kept = () => {}) => { let first = true; return fs.onSnapshot(fs.query(fs.collection(db, 'mesas', n, 'toques'), fs.where('para', '==', uid), fs.limit(40)), s => { const early = first; first = false; kept(new Map(s.docs.map(d => [d.id, String(d.data().turno || '')]))); for (const c of s.docChanges()) { if (c.type === 'removed') continue; const v = c.doc.data(); if (!v.state) change({uid: c.doc.id, name: String(v.name || ''), turno: String(v.turno || ''), offer: String(v.offer || ''), early}); } }, fail); },
    reply: (n, who, {state, de, answer}) => fs.updateDoc(toque(n, who), {state, de, ...(answer && {answer})}).catch(e => { if (!/not-found/.test(e?.code || '')) throw e; })
  };
}
