/* Deriva Negra — multijugador P2P con WebRTC DataChannel.
 * Señalización manual: el Host genera un código de oferta por invitado, el
 * invitado lo pega y devuelve un código de respuesta. No hay servidor propio. */
(function (g) {
  'use strict';
  const DN = g.DN = g.DN || {};

  // ---------- Codificación compacta de SDP ----------
  async function encode(desc) {
    const json = JSON.stringify({ t: desc.type, s: desc.sdp });
    const bytes = new TextEncoder().encode(json);
    if (typeof CompressionStream !== 'undefined') {
      try {
        const cs = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
        const buf = new Uint8Array(await new Response(cs).arrayBuffer());
        return 'DN1.' + b64(buf);
      } catch (e) { /* sin compresión */ }
    }
    return 'DN0.' + b64(bytes);
  }
  async function decode(code) {
    const txt = String(code || '').trim().replace(/\s+/g, '');
    const kind = txt.slice(0, 4);
    const bytes = unb64(txt.slice(4));
    let json;
    if (kind === 'DN1.') {
      if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador no puede leer códigos comprimidos.');
      const ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      json = await new Response(ds).text();
    } else if (kind === 'DN0.') json = new TextDecoder().decode(bytes);
    else throw new Error('El código no es válido.');
    const o = JSON.parse(json);
    return { type: o.t, sdp: o.s };
  }
  function b64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s); }
  function unb64(str) { const s = atob(str); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; }

  function waitIce(pc, ms) {
    return new Promise(function (resolve) {
      if (pc.iceGatheringState === 'complete') return resolve();
      const done = function () { if (pc.iceGatheringState === 'complete') { pc.removeEventListener('icegatheringstatechange', done); resolve(); } };
      pc.addEventListener('icegatheringstatechange', done);
      setTimeout(resolve, ms || 5000);
    });
  }
  function newPC() { return new RTCPeerConnection({ iceServers: DN.CONFIG.iceServers }); }

  // ---------- Host ----------
  function HostNet(handlers) {
    this.peers = {}; // id -> { pc, dc, state }
    this.h = handlers; // { onMessage(peerId, msg), onState(peerId, state) }
    this.n = 0;
  }
  HostNet.prototype.createInvite = async function () {
    const id = 'g' + (++this.n) + Math.random().toString(36).slice(2, 6);
    const pc = newPC();
    const dc = pc.createDataChannel('deriva', { ordered: true });
    const peer = this.peers[id] = { id: id, pc: pc, dc: dc, state: 'esperando' };
    this.wire(peer);
    await pc.setLocalDescription(await pc.createOffer());
    await waitIce(pc);
    return { id: id, code: await encode(pc.localDescription) };
  };
  HostNet.prototype.wire = function (peer) {
    const self = this;
    const set = function (st) { peer.state = st; if (self.h.onState) self.h.onState(peer.id, st); };
    peer.dc.onopen = function () { set('conectado'); };
    peer.dc.onclose = function () { set('desconectado'); };
    peer.dc.onmessage = function (e) { try { self.h.onMessage(peer.id, JSON.parse(e.data)); } catch (err) { console.warn(err); } };
    peer.pc.onconnectionstatechange = function () {
      if (peer.pc.connectionState === 'failed') set('fallo');
      if (peer.pc.connectionState === 'disconnected') set('desconectado');
    };
  };
  HostNet.prototype.acceptAnswer = async function (id, code) {
    const peer = this.peers[id];
    if (!peer) throw new Error('Invitación desconocida');
    const desc = await decode(code);
    if (desc.type !== 'answer') throw new Error('Ese código no es una respuesta de invitado.');
    await peer.pc.setRemoteDescription(desc);
    peer.state = 'conectando';
    if (this.h.onState) this.h.onState(id, 'conectando');
  };
  HostNet.prototype.send = function (id, msg) {
    const p = this.peers[id];
    if (p && p.dc && p.dc.readyState === 'open') p.dc.send(JSON.stringify(msg));
  };
  HostNet.prototype.drop = function (id) {
    const p = this.peers[id]; if (!p) return;
    try { p.dc.close(); p.pc.close(); } catch (e) { /* ya cerrado */ }
    delete this.peers[id];
  };
  HostNet.prototype.close = function () { Object.keys(this.peers).forEach(this.drop.bind(this)); };

  // ---------- Invitado ----------
  function GuestNet(handlers) { this.h = handlers; this.pc = null; this.dc = null; }
  GuestNet.prototype.acceptOffer = async function (code) {
    const desc = await decode(code);
    if (desc.type !== 'offer') throw new Error('Ese código no es una invitación del Host.');
    const self = this;
    const pc = this.pc = newPC();
    pc.ondatachannel = function (e) {
      self.dc = e.channel;
      self.dc.onopen = function () { if (self.h.onOpen) self.h.onOpen(); };
      self.dc.onclose = function () { if (self.h.onClose) self.h.onClose(); };
      self.dc.onmessage = function (ev) { try { self.h.onMessage(JSON.parse(ev.data)); } catch (err) { console.warn(err); } };
    };
    pc.onconnectionstatechange = function () { if (pc.connectionState === 'failed' && self.h.onClose) self.h.onClose(); };
    await pc.setRemoteDescription(desc);
    await pc.setLocalDescription(await pc.createAnswer());
    await waitIce(pc);
    return encode(pc.localDescription);
  };
  GuestNet.prototype.send = function (msg) { if (this.dc && this.dc.readyState === 'open') this.dc.send(JSON.stringify(msg)); };
  GuestNet.prototype.close = function () { try { if (this.dc) this.dc.close(); if (this.pc) this.pc.close(); } catch (e) { /* ya cerrado */ } };

  DN.Net = { HostNet: HostNet, GuestNet: GuestNet, encode: encode, decode: decode, supported: typeof RTCPeerConnection !== 'undefined' };
})(typeof window !== 'undefined' ? window : globalThis);
