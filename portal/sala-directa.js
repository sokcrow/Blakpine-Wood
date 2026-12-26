/* La sala de una partida: conecta los aparatos entre sí, sin servidor en medio (WebRTC).
 * Firebase solo presenta a los aparatos: quién está y el saludo de cada par. Los pasos, golpes y puertas van de aparato a aparato.
 * Ofrece las mismas funciones que pide juego/mundo/fh-mundo-juntos.js: emit, on, presence, peers, onPeers, connected y onConnection. */
const ICE = [{urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302']}], LIMIT = 16000, STALE = 6 * 3600e3;
const word = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');

export function directRoom({fs, db, campaignId, uid, ice = ICE, Peer = globalThis.RTCPeerConnection}) {
  const mine = word(), at = (...p) => fs.doc(db, 'campaigns', campaignId, ...p), all = n => fs.collection(db, 'campaigns', campaignId, n);
  const links = new Map(), kinds = new Map(), watchers = new Set(), lines = new Set(), offs = []; let own = {}, live = false, shut = false, people = [], timers = new Set();
  const self = () => ({peer: mine, sameTab: true, kind: 'viewer', presence: own});
  const row = l => ({peer: l.peer, sameTab: false, kind: 'viewer', presence: l.presence});
  const roster = () => [self(), ...[...links.values()].filter(l => l.open).map(l => l.row ||= row(l))];
  const tell = (joined = [], left = []) => { people = roster(); for (const w of watchers) w({peers: people, joined, left}); };
  const wire = v => { if (v === live) return; live = v; for (const f of lines) f(v); };
  const post = (l, o) => { if (l.channel?.readyState !== 'open' || l.channel.bufferedAmount > 1e6) return; l.channel.send(JSON.stringify(o)); };
  const drop = l => { if (links.get(l.uid) !== l) return; links.delete(l.uid); clearTimeout(l.timer); l.pc.close(); if (l.open) tell([], [l.row || row(l)]); };

  function plug(l, channel) {
    l.channel = channel;
    channel.onopen = () => { l.open = true; clearTimeout(l.timer); post(l, {p: own, all: 1}); tell([l.row = row(l)]); };
    channel.onclose = () => drop(l);
    channel.onmessage = e => {
      if (typeof e.data !== 'string' || e.data.length > LIMIT) return; let o; try { o = JSON.parse(e.data); } catch { return; }
      if (o.p && typeof o.p === 'object') { const next = o.all ? {} : {...l.presence}; for (const k in o.p) if (o.p[k] === null) delete next[k]; else next[k] = o.p[k]; l.presence = next; l.row = row(l); tell(); }
      else if (typeof o.k === 'string') for (const f of kinds.get(o.k) || []) f({peer: l.peer, sameTab: false, kind: 'viewer', data: o.d});
    };
  }
  function link(who, peer) {
    const old = links.get(who); if (old) { if (old.peer === peer) return old; drop(old); }
    const l = {uid: who, peer, presence: {}, open: false, row: null, pc: new Peer({iceServers: ice}), channel: null}; links.set(who, l);
    l.pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(l.pc.connectionState)) drop(l); };
    // Si en este rato no se logró, se suelta para que el siguiente aviso lo vuelva a intentar.
    l.timer = setTimeout(() => { if (!l.open) drop(l); }, 25000); return l;
  }
  // El saludo viaja en un solo documento, ya con todas las rutas: dos escrituras por pareja y nada más.
  const settled = pc => new Promise(done => { if (pc.iceGatheringState === 'complete') return done(); const t = setTimeout(done, 2500); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } }; });
  const send = (l, kind) => fs.setDoc(fs.doc(all('signals')), {from: uid, to: l.uid, a: mine, b: l.peer, kind, sdp: l.pc.localDescription.sdp, at: fs.serverTimestamp()});
  async function call(who, peer) { if (links.get(who)?.peer === peer) return; const l = link(who, peer); plug(l, l.pc.createDataChannel('lumen')); await l.pc.setLocalDescription(await l.pc.createOffer()); await settled(l.pc); if (links.get(who) === l) await send(l, 'offer'); }
  async function answer(s) { const l = link(s.from, s.a); if (l.pc.remoteDescription) return; l.pc.ondatachannel = e => plug(l, e.channel); await l.pc.setRemoteDescription({type: 'offer', sdp: s.sdp}); await l.pc.setLocalDescription(await l.pc.createAnswer()); await settled(l.pc); if (links.get(s.from) === l) await send(l, 'answer'); }

  const ready = (async () => {
    // Llama quien tiene la palabra menor, así nunca se cruzan dos llamadas de la misma pareja.
    offs.push(fs.onSnapshot(fs.query(all('signals'), fs.where('to', '==', uid)), s => {
      for (const c of s.docChanges()) { if (c.type !== 'added') continue; const v = c.doc.data(); fs.deleteDoc(c.doc.ref).catch(() => {}); if (v.b !== mine) continue; const l = links.get(v.from);
        if (v.kind === 'offer') answer(v).catch(() => {}); else if (l?.peer === v.a && !l.pc.remoteDescription) l.pc.setRemoteDescription({type: 'answer', sdp: v.sdp}).catch(() => {}); }
    }, () => wire(false)));
    await fs.setDoc(at('seats', uid), {peer: mine, at: fs.serverTimestamp()});
    const seats = new Map(); const greet = () => { if (shut) return; for (const [who, v] of seats) if (who !== uid && Date.now() - v.at < STALE && mine < v.peer) call(who, v.peer).catch(() => {}); };
    offs.push(fs.onSnapshot(all('seats'), s => { seats.clear(); for (const d of s.docs) seats.set(d.id, {peer: d.data().peer, at: d.data().at?.toMillis?.() || Date.now()}); for (const l of [...links.values()]) if (seats.get(l.uid)?.peer !== l.peer) drop(l); greet(); wire(true); }, () => wire(false)));
    timers.add(setInterval(greet, 12000));
  })();
  const bye = () => { if (!shut) fs.deleteDoc(at('seats', uid)).catch(() => {}); };
  globalThis.addEventListener?.('pagehide', bye);

  return {
    ready, id: mine, connected: () => live, peers: () => people,
    on(kind, f) { if (!kinds.has(kind)) kinds.set(kind, new Set()); kinds.get(kind).add(f); return () => kinds.get(kind).delete(f); },
    onPeers(f) { watchers.add(f); queueMicrotask(() => { if (watchers.has(f)) f({peers: roster(), joined: roster(), left: []}); }); return () => watchers.delete(f); },
    onConnection(f) { lines.add(f); queueMicrotask(() => f(live)); return () => lines.delete(f); },
    async emit(k, d) { for (const l of links.values()) post(l, {k, d}); },
    async presence(patch) { const next = {...own}; for (const k in patch) if (patch[k] === null) delete next[k]; else next[k] = patch[k]; own = next; for (const l of links.values()) post(l, {p: patch}); },
    close() { if (shut) return; bye(); shut = true; globalThis.removeEventListener?.('pagehide', bye); for (const t of timers) clearInterval(t); for (const off of offs) off(); for (const l of [...links.values()]) drop(l); }
  };
}
