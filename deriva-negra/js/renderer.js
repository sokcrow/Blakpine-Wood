/* Deriva Negra — renderizado del tablero en Canvas 2D.
 * Solo lee vistas (nunca modifica la lógica). */
(function (g) {
  'use strict';
  const DN = g.DN = g.DN || {};
  const B = DN.Board;
  const TAU = Math.PI * 2;

  // ---------- Carga de imágenes con respaldo procedural ----------
  const Images = {};
  function sprite(group, key, w, h) {
    const id = group + ':' + key;
    if (Images[id]) return Images[id].ready ? Images[id].src : Images[id].fallback;
    const entry = { ready: false, src: null, fallback: DN.SpriteGen.render(group === 'icons' && key === 'hidden' ? 'rooms' : group, key, w, h) };
    Images[id] = entry;
    const map = group === 'rooms' && key === 'hidden' ? DN.ASSETS.icons : DN.ASSETS[group];
    const path = map && map[key];
    if (path && typeof Image !== 'undefined') {
      const img = new Image();
      img.onload = function () { entry.src = img; entry.ready = true; };
      img.src = path;
    }
    return entry.fallback;
  }
  function preload() {
    Object.keys(DN.ASSETS.characters).forEach(function (k) { sprite('characters', k, 128, 128); });
    Object.keys(DN.ASSETS.monsters).forEach(function (k) { sprite('monsters', k, 128, 128); });
    Object.keys(DN.ASSETS.rooms).forEach(function (k) { sprite('rooms', k, 392, 248); });
    Object.keys(DN.ASSETS.icons).forEach(function (k) { if (k === 'hidden') sprite('rooms', 'hidden', 392, 248); else sprite('icons', k, 96, 96); });
  }

  function Renderer(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.view = null;
    this.selected = null;
    this.highlight = [];
    this.pos = {};           // posiciones mostradas de fichas (interpolación)
    this.floaters = [];      // textos flotantes
    this.dice = null;        // dado visible
    this.flashes = [];
    this.shake = 0;
    this.stars = [];
    for (let i = 0; i < 160; i++) this.stars.push({ x: Math.random() * B.WIDTH, y: Math.random() * B.HEIGHT, r: Math.random() * 1.4 + 0.2, a: Math.random() });
    this.speed = 1;
    this.last = performance.now();
    preload();
    const self = this;
    this.resize();
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(function () { self.resize(); }).observe(canvas.parentElement);
    else g.addEventListener('resize', function () { self.resize(); });
    function loop(t) { self.frame(t); g.requestAnimationFrame(loop); }
    g.requestAnimationFrame(loop);
  }
  const R = Renderer.prototype;

  R.resize = function () {
    const box = this.cv.parentElement.getBoundingClientRect();
    const dpr = Math.min(g.devicePixelRatio || 1, 2);
    const w = Math.max(200, box.width), h = Math.max(150, box.height);
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    const sc = Math.min(w / B.WIDTH, h / B.HEIGHT);
    this.scale = sc * dpr; this.ox = (w - B.WIDTH * sc) / 2 * dpr; this.oy = (h - B.HEIGHT * sc) / 2 * dpr;
    this.cssScale = sc; this.cssOx = (w - B.WIDTH * sc) / 2; this.cssOy = (h - B.HEIGHT * sc) / 2;
  };
  R.toLogical = function (clientX, clientY) {
    const r = this.cv.getBoundingClientRect();
    return { x: (clientX - r.left - this.cssOx) / this.cssScale, y: (clientY - r.top - this.cssOy) / this.cssScale };
  };
  R.roomAt = function (clientX, clientY) {
    const p = this.toLogical(clientX, clientY);
    const hw = B.ROOM_W / 2 + 6, hh = B.ROOM_H / 2 + 6;
    return B.slotIds.find(function (k) { const s = B.SLOTS[k]; return Math.abs(p.x - s.x) <= hw && Math.abs(p.y - s.y) <= hh; }) || null;
  };

  R.setView = function (v) { this.view = v; };
  R.float = function (room, text, color) {
    const s = room && B.SLOTS[room];
    this.floaters.push({ x: s ? s.x : B.WIDTH / 2, y: s ? s.y - 30 : B.HEIGHT / 2, text: text, color: color || '#fff', t: 0, life: 1.8 });
  };
  R.showDice = function (kind, face) { this.dice = { kind: kind, face: face, t: 0, life: 1.6 }; };
  R.flash = function (room, color) { this.flashes.push({ room: room, color: color, t: 0, life: 0.6 }); };
  R.doShake = function (n) { this.shake = Math.max(this.shake, n); };

  // Posición objetivo de cada ficha dentro de su sala
  R.targets = function () {
    const v = this.view, out = {};
    if (!v) return out;
    const byRoom = {};
    v.players.forEach(function (p) {
      if (p.status === 'escaped') return;
      (byRoom[p.room] = byRoom[p.room] || { p: [], i: [] }).p.push(p);
    });
    v.intruders.forEach(function (i) { (byRoom[i.room] = byRoom[i.room] || { p: [], i: [] }).i.push(i); });
    Object.keys(byRoom).forEach(function (room) {
      const s = B.SLOTS[room], grp = byRoom[room];
      const np = grp.p.length, ni = grp.i.length;
      const ps = np > 4 ? 36 : 44;
      grp.p.forEach(function (p, k) {
        const x = s.x - (np - 1) * (ps + 2) / 2 + k * (ps + 2);
        out[p.id] = { x: x, y: s.y - (ni ? 24 : 6), r: ps / 2 };
      });
      const is = ni > 4 ? 34 : 46;
      grp.i.forEach(function (it, k) {
        const x = s.x - (ni - 1) * (is + 2) / 2 + k * (is + 2);
        out[it.id] = { x: x, y: s.y + (np ? 30 : 6), r: is / 2 };
      });
    });
    return out;
  };

  R.frame = function (t) {
    const dt = Math.min(0.05, (t - this.last) / 1000) * this.speed;
    this.last = t;
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05070b'; ctx.fillRect(0, 0, this.cv.width, this.cv.height);
    let sx = 0, sy = 0;
    if (this.shake > 0) { sx = (Math.random() - 0.5) * this.shake * 14; sy = (Math.random() - 0.5) * this.shake * 14; this.shake = Math.max(0, this.shake - dt * 2); }
    ctx.setTransform(this.scale, 0, 0, this.scale, this.ox + sx * this.scale, this.oy + sy * this.scale);
    this.drawBackground(t);
    if (!this.view) return;
    this.drawCorridors();
    this.drawRooms(t);
    this.drawTokens(dt, t);
    this.drawEffects(dt);
  };

  R.drawBackground = function (t) {
    const ctx = this.ctx;
    this.stars.forEach(function (s) {
      ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(t / 1500 + s.a * 10));
      ctx.fillStyle = '#cfe3ff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
    });
    ctx.globalAlpha = 1;
    // casco de la nave
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(20, 60); ctx.lineTo(1150, 40); ctx.quadraticCurveTo(1395, 150, 1395, 450);
    ctx.quadraticCurveTo(1395, 750, 1150, 860); ctx.lineTo(20, 840); ctx.closePath();
    const gr = ctx.createLinearGradient(0, 0, 0, B.HEIGHT);
    gr.addColorStop(0, '#121924'); gr.addColorStop(0.5, '#0d131b'); gr.addColorStop(1, '#121924');
    ctx.fillStyle = gr; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#26303c'; ctx.stroke();
    ctx.restore();
  };

  R.corridorGeom = function (c) {
    const a = B.SLOTS[c.a], b = B.SLOTS[c.b];
    return { ax: a.x, ay: a.y, bx: b.x, by: b.y, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, ang: Math.atan2(b.y - a.y, b.x - a.x) };
  };

  R.drawCorridors = function () {
    const ctx = this.ctx, v = this.view, self = this;
    B.CORRIDORS.forEach(function (c) {
      const gm = self.corridorGeom(c);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#2a333e'; ctx.lineWidth = 26;
      ctx.beginPath(); ctx.moveTo(gm.ax, gm.ay); ctx.lineTo(gm.bx, gm.by); ctx.stroke();
      ctx.strokeStyle = '#151b23'; ctx.lineWidth = 16;
      ctx.beginPath(); ctx.moveTo(gm.ax, gm.ay); ctx.lineTo(gm.bx, gm.by); ctx.stroke();
      ctx.setLineDash([10, 12]); ctx.strokeStyle = 'rgba(79,179,255,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(gm.ax, gm.ay); ctx.lineTo(gm.bx, gm.by); ctx.stroke();
      ctx.setLineDash([]);
    });
    // número, puerta y ruido (encima de salas se dibujan después; aquí en el centro del pasillo)
  };

  R.drawCorridorMarks = function () {
    const ctx = this.ctx, v = this.view, self = this;
    B.CORRIDORS.forEach(function (c) {
      const gm = self.corridorGeom(c);
      const door = v.doors[c.id];
      // insignia con el número
      ctx.fillStyle = '#0b0f15'; ctx.beginPath(); ctx.arc(gm.mx, gm.my, 13, 0, TAU); ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffcc00'; ctx.stroke();
      ctx.fillStyle = '#ffcc00'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(c.num), gm.mx, gm.my + 1);
      if (door !== 'open') {
        const k = door === 'closed' ? 'doorClosed' : 'doorBroken';
        const px = gm.mx + Math.cos(gm.ang) * 30, py = gm.my + Math.sin(gm.ang) * 30;
        ctx.drawImage(sprite('icons', k, 96, 96), px - 15, py - 15, 30, 30);
      }
      if (v.noise[c.id]) {
        const nx = gm.mx - Math.sin(gm.ang) * 22 - Math.cos(gm.ang) * 22, ny = gm.my + Math.cos(gm.ang) * 22 - Math.sin(gm.ang) * 22;
        const pulse = 1 + 0.12 * Math.sin(performance.now() / 200);
        ctx.drawImage(sprite('icons', 'noise', 96, 96), nx - 14 * pulse, ny - 14 * pulse, 28 * pulse, 28 * pulse);
      }
    });
  };

  R.drawRooms = function (t) {
    const ctx = this.ctx, v = this.view, self = this;
    const W = B.ROOM_W, H = B.ROOM_H;
    B.slotIds.forEach(function (k) {
      const s = B.SLOTS[k], r = v.rooms[k];
      const x = s.x - W / 2, y = s.y - H / 2;
      const img = r.type ? sprite('rooms', r.type, 392, 248) : sprite('rooms', 'hidden', 392, 248);
      ctx.drawImage(img, x, y, W, H);
      if (!r.explored && r.type) { ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x + 4, y + 4, W - 8, H - 8); }
      // resaltes
      const hl = self.highlight.indexOf(k) !== -1;
      if (hl) {
        ctx.save(); ctx.strokeStyle = 'rgba(57,255,136,' + (0.55 + 0.35 * Math.sin(t / 220)) + ')'; ctx.lineWidth = 5;
        ctx.strokeRect(x + 1, y + 1, W - 2, H - 2); ctx.restore();
      }
      if (self.selected === k) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.strokeRect(x - 3, y - 3, W + 6, H + 6); }
      // etiqueta
      ctx.fillStyle = 'rgba(5,8,12,0.78)'; ctx.fillRect(x + 6, y + 6, W - 12, 20);
      ctx.fillStyle = r.type ? '#e8eef5' : '#7d8794'; ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(r.type ? B.ROOM_TYPES[r.type].name.toUpperCase() : 'SIN EXPLORAR', x + 12, y + 16);
      // marcadores
      let mx = x + W - 10;
      const mark = function (key) { mx -= 26; ctx.drawImage(sprite('icons', key, 96, 96), mx, y + 28, 24, 24); };
      if (r.fire) { glowRect(ctx, x, y, W, H, 'rgba(255,90,30,' + (0.18 + 0.1 * Math.sin(t / 150)) + ')'); mark('fire'); }
      if (r.malf) mark('malf');
      if (r.corpse) ctx.drawImage(sprite('icons', 'corpse', 96, 96), x + 8, y + H - 46, 40, 40);
      else if (r.corpseBody) { ctx.globalAlpha = 0.45; ctx.drawImage(sprite('icons', 'corpse', 96, 96), x + 8, y + H - 46, 40, 40); ctx.globalAlpha = 1; }
      if (r.items) { chip(ctx, x + W - 34, y + H - 26, '📦' + r.items); }
      if (r.type === 'nido' && r.explored) {
        for (let e = 0; e < v.ship.eggs; e++) ctx.drawImage(sprite('icons', 'egg', 96, 96), x + 10 + e * 18, y + 30, 20, 20);
      }
      if ((r.type === 'evacA' || r.type === 'evacB')) {
        const seats = v.ship.pods[k];
        chip(ctx, x + W - 92, y + H - 26, (v.ship.podsUnlocked ? '🔓 ' : '🔒 ') + seats + ' plazas');
      }
    });
    this.drawCorridorMarks();
  };
  function glowRect(ctx, x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(x + 4, y + 4, w - 8, h - 8); }
  function chip(ctx, x, y, text) {
    ctx.font = '600 12px system-ui, sans-serif';
    const w = ctx.measureText(text).width + 10;
    ctx.fillStyle = 'rgba(5,8,12,0.8)'; ctx.fillRect(x, y, w, 18);
    ctx.fillStyle = '#ffd400'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, x + 5, y + 9);
  }

  R.drawTokens = function (dt, t) {
    const ctx = this.ctx, v = this.view, self = this;
    const tg = this.targets();
    const speed = DN.CONFIG.tokenSpeed;
    Object.keys(tg).forEach(function (id) {
      const target = tg[id];
      let p = self.pos[id];
      if (!p) { p = self.pos[id] = { x: target.x, y: target.y }; }
      const dx = target.x - p.x, dy = target.y - p.y, d = Math.hypot(dx, dy);
      const step = speed * dt;
      if (d <= step || d < 0.5) { p.x = target.x; p.y = target.y; } else { p.x += dx / d * step; p.y += dy / d * step; }
      p.r = target.r;
    });
    Object.keys(this.pos).forEach(function (id) { if (!tg[id]) delete self.pos[id]; });
    // intrusos
    v.intruders.forEach(function (it) {
      const p = self.pos[it.id]; if (!p) return;
      const wob = Math.sin(t / 300 + it.id.length) * 2;
      ctx.save();
      ctx.fillStyle = 'rgba(200,0,0,0.25)'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
      ctx.drawImage(sprite('monsters', it.type, 128, 128), p.x - p.r * 1.25, p.y - p.r * 1.25 + wob, p.r * 2.5, p.r * 2.5);
      if (it.wounds) {
        ctx.fillStyle = '#b00000'; ctx.beginPath(); ctx.arc(p.x + p.r * 0.8, p.y - p.r * 0.8, 9, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(it.wounds), p.x + p.r * 0.8, p.y - p.r * 0.8 + 1);
      }
      ctx.restore();
    });
    // jugadores
    v.players.forEach(function (pl) {
      const p = self.pos[pl.id]; if (!p) return;
      ctx.save();
      if (pl.status === 'dead') ctx.globalAlpha = 0.35;
      if (pl.id === v.turn && !v.ended) {
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 + 0.4 * Math.sin(t / 200)) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 5, 0, TAU); ctx.stroke();
      }
      ctx.drawImage(sprite('characters', pl.char, 128, 128), p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      if (pl.status === 'hibernating') {
        ctx.fillStyle = 'rgba(79,179,255,0.45)'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Zz', p.x, p.y);
      }
      if (pl.status === 'dead') {
        ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ff2a2a'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(p.x - p.r * 0.6, p.y - p.r * 0.6); ctx.lineTo(p.x + p.r * 0.6, p.y + p.r * 0.6);
        ctx.moveTo(p.x + p.r * 0.6, p.y - p.r * 0.6); ctx.lineTo(p.x - p.r * 0.6, p.y + p.r * 0.6); ctx.stroke();
      }
      if (pl.slime && pl.status === 'active') ctx.drawImage(sprite('icons', 'slime', 96, 96), p.x + p.r * 0.4, p.y + p.r * 0.2, 16, 16);
      ctx.restore();
    });
  };

  R.drawEffects = function (dt) {
    const ctx = this.ctx, self = this;
    this.flashes = this.flashes.filter(function (f) {
      f.t += dt; const s = B.SLOTS[f.room]; if (!s) return false;
      ctx.fillStyle = f.color; ctx.globalAlpha = Math.max(0, 1 - f.t / f.life) * 0.6;
      ctx.fillRect(s.x - B.ROOM_W / 2, s.y - B.ROOM_H / 2, B.ROOM_W, B.ROOM_H); ctx.globalAlpha = 1;
      return f.t < f.life;
    });
    this.floaters = this.floaters.filter(function (f) {
      f.t += dt;
      const a = Math.max(0, 1 - f.t / f.life);
      ctx.globalAlpha = a; ctx.font = 'bold 20px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(f.text, f.x, f.y - f.t * 30);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y - f.t * 30);
      ctx.globalAlpha = 1;
      return f.t < f.life;
    });
    if (this.dice) {
      const d = this.dice; d.t += dt;
      const a = d.t < 0.2 ? d.t / 0.2 : Math.max(0, 1 - (d.t - 1.1) / 0.5);
      const rolling = d.t < 0.45;
      const cx = B.WIDTH / 2, cy = 46;
      ctx.save(); ctx.globalAlpha = a;
      ctx.translate(cx, cy); if (rolling) ctx.rotate(Math.sin(d.t * 40) * 0.25);
      ctx.fillStyle = '#e8eef5'; ctx.strokeStyle = '#ffcc00'; ctx.lineWidth = 4;
      roundRect(ctx, -170, -30, 340, 60, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#101418'; ctx.font = 'bold 22px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const faces = { ruido: DN.CONFIG.noiseDie, combate: DN.CONFIG.combatDie, 'cuerpo a cuerpo': DN.CONFIG.meleeDie }[d.kind] || [d.face];
      const shown = rolling ? faces[Math.floor(d.t * 30) % faces.length] : d.face;
      ctx.fillText('🎲 ' + d.kind + ': ' + String(shown).toUpperCase(), 0, 1);
      ctx.restore();
      if (d.t > d.life) this.dice = null;
    }
    void self;
  };
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  DN.Renderer = Renderer;
  DN.sprite = sprite;
})(typeof window !== 'undefined' ? window : globalThis);
