/* Deriva Negra — sprites provisionales dibujados por código.
 * Se usan si un PNG de /assets no carga, y la herramienta tools/generar-sprites.cjs
 * los exporta como PNG con transparencia para que puedan reemplazarse. */
(function (g) {
  'use strict';
  const DN = g.DN = g.DN || {};
  const TAU = Math.PI * 2;

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }

  // ---------- Tripulantes (128×128) ----------
  const CHAR_STYLE = {
    comandante: { suit: '#2f6fa8', hi: '#4fb3ff', emblem: 'star' },
    ingeniero:  { suit: '#a8662a', hi: '#ffb347', emblem: 'gear' },
    medica:     { suit: '#2c8a5a', hi: '#7dffb0', emblem: 'cross' },
    guardia:    { suit: '#8f2b2b', hi: '#ff5a5a', emblem: 'shield' },
    navegante:  { suit: '#6a3fa0', hi: '#c48bff', emblem: 'compass' }
  };
  function emblem(ctx, kind, x, y, r, col) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = r * 0.22;
    if (kind === 'star') {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const rad = i % 2 ? r * 0.45 : r; ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
      ctx.closePath(); ctx.fill();
    } else if (kind === 'gear') {
      for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * TAU / 8); ctx.fillRect(-r * 0.18, -r, r * 0.36, r * 0.5); ctx.restore(); }
      circle(ctx, 0, 0, r * 0.62); ctx.fill(); ctx.fillStyle = '#111'; circle(ctx, 0, 0, r * 0.25); ctx.fill();
    } else if (kind === 'cross') {
      ctx.fillRect(-r * 0.28, -r, r * 0.56, r * 2); ctx.fillRect(-r, -r * 0.28, r * 2, r * 0.56);
    } else if (kind === 'shield') {
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.85, -r * 0.6); ctx.lineTo(r * 0.7, r * 0.35); ctx.lineTo(0, r); ctx.lineTo(-r * 0.7, r * 0.35); ctx.lineTo(-r * 0.85, -r * 0.6); ctx.closePath(); ctx.fill();
    } else if (kind === 'compass') {
      circle(ctx, 0, 0, r * 0.9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -r * 0.8); ctx.lineTo(r * 0.25, 0); ctx.lineTo(0, r * 0.8); ctx.lineTo(-r * 0.25, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function drawCharacter(ctx, key, S) {
    const st = CHAR_STYLE[key] || CHAR_STYLE.comandante;
    const c = S / 2;
    ctx.save();
    // base de ficha
    const bg = ctx.createRadialGradient(c, c * 0.8, S * 0.05, c, c, S * 0.5);
    bg.addColorStop(0, '#2a3340'); bg.addColorStop(1, '#0b0f15');
    circle(ctx, c, c, S * 0.47); ctx.fillStyle = bg; ctx.fill();
    ctx.save(); circle(ctx, c, c, S * 0.44); ctx.clip();
    // hombros / traje
    ctx.fillStyle = st.suit;
    ctx.beginPath(); ctx.ellipse(c, S * 0.98, S * 0.42, S * 0.34, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.ellipse(c - S * 0.12, S * 0.86, S * 0.12, S * 0.06, -0.4, 0, TAU); ctx.fill();
    // cuello
    ctx.fillStyle = '#39424d'; ctx.fillRect(c - S * 0.09, S * 0.58, S * 0.18, S * 0.1);
    // casco
    const hg = ctx.createLinearGradient(c - S * 0.2, S * 0.2, c + S * 0.2, S * 0.62);
    hg.addColorStop(0, '#dfe6ee'); hg.addColorStop(1, '#7d8794');
    circle(ctx, c, S * 0.42, S * 0.2); ctx.fillStyle = hg; ctx.fill();
    // visor
    const vg = ctx.createLinearGradient(c, S * 0.32, c, S * 0.52);
    vg.addColorStop(0, st.hi); vg.addColorStop(1, '#0a1622');
    rr(ctx, c - S * 0.15, S * 0.34, S * 0.3, S * 0.14, S * 0.07); ctx.fillStyle = vg; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; rr(ctx, c - S * 0.11, S * 0.355, S * 0.08, S * 0.03, S * 0.015); ctx.fill();
    // emblema en el pecho
    emblem(ctx, st.emblem, c, S * 0.82, S * 0.07, st.hi);
    ctx.restore();
    // aro
    circle(ctx, c, c, S * 0.455); ctx.lineWidth = S * 0.045; ctx.strokeStyle = st.hi; ctx.stroke();
    circle(ctx, c, c, S * 0.485); ctx.lineWidth = S * 0.02; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.stroke();
    ctx.restore();
  }

  // ---------- Intrusos (128×128) ----------
  function drawMonster(ctx, type, S) {
    const c = S / 2;
    ctx.save();
    if (type === 'larva') {
      ctx.translate(c, c); ctx.rotate(-0.5);
      for (let i = 4; i >= 0; i--) {
        const x = -S * 0.28 + i * S * 0.13, r = S * (0.1 + 0.02 * (i === 4 ? 1 : 0)) * (1 - Math.abs(i - 2) * 0.08);
        const gr = ctx.createRadialGradient(x - r * 0.3, -r * 0.3, r * 0.1, x, 0, r);
        gr.addColorStop(0, '#f2e7c9'); gr.addColorStop(1, '#8c7a52');
        circle(ctx, x, 0, r); ctx.fillStyle = gr; ctx.fill();
        ctx.strokeStyle = '#4b3f26'; ctx.lineWidth = S * 0.012; ctx.stroke();
      }
      ctx.fillStyle = '#3a0d0d'; circle(ctx, S * 0.28, 0, S * 0.045); ctx.fill();
      ctx.strokeStyle = '#8c7a52'; ctx.lineWidth = S * 0.02;
      ctx.beginPath(); ctx.moveTo(S * 0.3, -S * 0.06); ctx.lineTo(S * 0.4, -S * 0.12); ctx.moveTo(S * 0.3, S * 0.06); ctx.lineTo(S * 0.4, S * 0.12); ctx.stroke();
    } else {
      const big = type === 'queen';
      const k = big ? 1.12 : 0.92;
      ctx.translate(c, c);
      // cola
      ctx.strokeStyle = big ? '#2a0f33' : '#16202a'; ctx.lineWidth = S * 0.05 * k; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, S * 0.12); ctx.bezierCurveTo(S * 0.2, S * 0.3, -S * 0.15, S * 0.38, S * 0.05, S * 0.46); ctx.stroke();
      ctx.fillStyle = big ? '#5d1f6e' : '#3e5568';
      ctx.beginPath(); ctx.moveTo(S * 0.05, S * 0.43); ctx.lineTo(S * 0.11, S * 0.49); ctx.lineTo(S * 0.0, S * 0.5); ctx.closePath(); ctx.fill();
      // patas
      ctx.strokeStyle = big ? '#3a1446' : '#22303c'; ctx.lineWidth = S * 0.035 * k;
      [-1, 1].forEach(function (sd) {
        for (let i = 0; i < 3; i++) {
          const y = -S * 0.06 + i * S * 0.1;
          ctx.beginPath(); ctx.moveTo(sd * S * 0.08, y);
          ctx.lineTo(sd * S * 0.27 * k, y - S * 0.08); ctx.lineTo(sd * S * 0.36 * k, y + S * 0.06); ctx.stroke();
        }
      });
      // cuerpo
      const bg = ctx.createRadialGradient(-S * 0.04, -S * 0.08, S * 0.02, 0, 0, S * 0.24 * k);
      bg.addColorStop(0, big ? '#b14ac9' : '#7aa0b8'); bg.addColorStop(1, big ? '#2a0f33' : '#121a22');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.ellipse(0, S * 0.02, S * 0.12 * k, S * 0.2 * k, 0, 0, TAU); ctx.fill();
      // cabeza alargada
      const hg = ctx.createLinearGradient(0, -S * 0.42, 0, -S * 0.1);
      hg.addColorStop(0, big ? '#e07af5' : '#a9c6d8'); hg.addColorStop(1, big ? '#3a1446' : '#1b2630');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.ellipse(0, -S * 0.25 * k, S * 0.085 * k, S * 0.17 * k, 0, 0, TAU); ctx.fill();
      if (big) {
        ctx.fillStyle = '#7b2a90';
        ctx.beginPath(); ctx.moveTo(-S * 0.2, -S * 0.2); ctx.lineTo(0, -S * 0.5); ctx.lineTo(S * 0.2, -S * 0.2); ctx.lineTo(0, -S * 0.3); ctx.closePath(); ctx.fill();
      }
      // espinas dorsales
      ctx.fillStyle = big ? '#f0b7ff' : '#cfe3ef';
      for (let i = 0; i < 4; i++) { circle(ctx, 0, -S * 0.08 + i * S * 0.06, S * 0.012 * k); ctx.fill(); }
      // ojos / fauces
      ctx.fillStyle = '#ff2a2a';
      circle(ctx, -S * 0.03, -S * 0.3 * k, S * 0.014); ctx.fill(); circle(ctx, S * 0.03, -S * 0.3 * k, S * 0.014); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- Iconos (96×96) ----------
  function drawIcon(ctx, key, S) {
    const c = S / 2;
    ctx.save();
    switch (key) {
      case 'fire': {
        const fl = function (x, y, w, h, col) {
          ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y + h);
          ctx.bezierCurveTo(x - w, y + h * 0.6, x - w * 0.3, y + h * 0.3, x, y);
          ctx.bezierCurveTo(x + w * 0.3, y + h * 0.3, x + w, y + h * 0.6, x, y + h); ctx.fill();
        };
        fl(c, S * 0.08, S * 0.38, S * 0.84, '#ff4b1f'); fl(c, S * 0.3, S * 0.25, S * 0.62, '#ffa31a'); fl(c, S * 0.52, S * 0.13, S * 0.4, '#fff07a');
        break;
      }
      case 'malf': {
        ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = S * 0.05;
        ctx.beginPath(); ctx.moveTo(c, S * 0.08); ctx.lineTo(S * 0.94, S * 0.88); ctx.lineTo(S * 0.06, S * 0.88); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1a1a1a';
        ctx.beginPath(); ctx.moveTo(S * 0.55, S * 0.3); ctx.lineTo(S * 0.38, S * 0.58); ctx.lineTo(S * 0.5, S * 0.58); ctx.lineTo(S * 0.44, S * 0.8); ctx.lineTo(S * 0.63, S * 0.5); ctx.lineTo(S * 0.51, S * 0.5); ctx.closePath(); ctx.fill();
        break;
      }
      case 'noise': {
        circle(ctx, c, c, S * 0.3); ctx.fillStyle = '#ffd400'; ctx.fill();
        ctx.lineWidth = S * 0.05; ctx.strokeStyle = '#3a2f00'; ctx.stroke();
        ctx.strokeStyle = '#ffd400'; ctx.lineWidth = S * 0.045;
        [0.4, 0.48].forEach(function (r) { ctx.beginPath(); ctx.arc(c, c, S * r, -0.6, 0.6); ctx.stroke(); ctx.beginPath(); ctx.arc(c, c, S * r, Math.PI - 0.6, Math.PI + 0.6); ctx.stroke(); });
        ctx.fillStyle = '#3a2f00'; ctx.font = 'bold ' + Math.round(S * 0.36) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', c, c + S * 0.02);
        break;
      }
      case 'slime': {
        ctx.fillStyle = 'rgba(140,255,60,0.85)';
        ctx.beginPath(); ctx.moveTo(S * 0.15, S * 0.3);
        ctx.bezierCurveTo(S * 0.3, S * 0.05, S * 0.7, S * 0.1, S * 0.85, S * 0.3);
        ctx.lineTo(S * 0.82, S * 0.62); ctx.quadraticCurveTo(S * 0.78, S * 0.9, S * 0.72, S * 0.62);
        ctx.lineTo(S * 0.55, S * 0.66); ctx.quadraticCurveTo(S * 0.5, S * 0.98, S * 0.44, S * 0.66);
        ctx.lineTo(S * 0.28, S * 0.62); ctx.quadraticCurveTo(S * 0.22, S * 0.8, S * 0.18, S * 0.6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; circle(ctx, S * 0.38, S * 0.3, S * 0.06); ctx.fill();
        break;
      }
      case 'corpse': {
        ctx.translate(c, c); ctx.rotate(0.6);
        ctx.fillStyle = 'rgba(120,0,0,0.6)'; ctx.beginPath(); ctx.ellipse(S * 0.06, S * 0.05, S * 0.36, S * 0.22, 0.3, 0, TAU); ctx.fill();
        ctx.fillStyle = '#5b6470'; rr(ctx, -S * 0.12, -S * 0.3, S * 0.24, S * 0.5, S * 0.08); ctx.fill();
        ctx.fillRect(-S * 0.24, -S * 0.22, S * 0.1, S * 0.3); ctx.fillRect(S * 0.14, -S * 0.22, S * 0.1, S * 0.3);
        ctx.fillRect(-S * 0.1, S * 0.18, S * 0.08, S * 0.22); ctx.fillRect(S * 0.02, S * 0.18, S * 0.08, S * 0.22);
        ctx.fillStyle = '#c7ced6'; circle(ctx, 0, -S * 0.38, S * 0.1); ctx.fill();
        ctx.strokeStyle = '#7a0000'; ctx.lineWidth = S * 0.04; ctx.beginPath(); ctx.moveTo(-S * 0.06, -S * 0.1); ctx.lineTo(S * 0.06, S * 0.05); ctx.moveTo(S * 0.06, -S * 0.1); ctx.lineTo(-S * 0.06, S * 0.05); ctx.stroke();
        break;
      }
      case 'doorOpen': case 'doorClosed': case 'doorBroken': {
        ctx.fillStyle = '#2b3138'; rr(ctx, S * 0.08, S * 0.08, S * 0.84, S * 0.84, S * 0.12); ctx.fill();
        ctx.strokeStyle = '#ffcc00'; ctx.lineWidth = S * 0.06; ctx.stroke();
        if (key === 'doorClosed') {
          ctx.fillStyle = '#9aa7b4'; ctx.fillRect(S * 0.18, S * 0.18, S * 0.31, S * 0.64); ctx.fillRect(S * 0.51, S * 0.18, S * 0.31, S * 0.64);
          ctx.fillStyle = '#ff3b3b'; circle(ctx, c, c, S * 0.08); ctx.fill();
        } else if (key === 'doorOpen') {
          ctx.fillStyle = '#9aa7b4'; ctx.fillRect(S * 0.16, S * 0.18, S * 0.1, S * 0.64); ctx.fillRect(S * 0.74, S * 0.18, S * 0.1, S * 0.64);
          ctx.fillStyle = '#39ff88'; circle(ctx, c, c, S * 0.08); ctx.fill();
        } else {
          ctx.fillStyle = '#6d7782';
          ctx.beginPath(); ctx.moveTo(S * 0.18, S * 0.18); ctx.lineTo(S * 0.45, S * 0.2); ctx.lineTo(S * 0.36, S * 0.5); ctx.lineTo(S * 0.48, S * 0.82); ctx.lineTo(S * 0.18, S * 0.82); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(S * 0.82, S * 0.18); ctx.lineTo(S * 0.6, S * 0.22); ctx.lineTo(S * 0.68, S * 0.48); ctx.lineTo(S * 0.56, S * 0.82); ctx.lineTo(S * 0.82, S * 0.82); ctx.closePath(); ctx.fill();
        }
        break;
      }
      case 'pod': {
        const gr = ctx.createLinearGradient(0, S * 0.1, 0, S * 0.9);
        gr.addColorStop(0, '#e9eef3'); gr.addColorStop(1, '#78838f');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(c, c, S * 0.26, S * 0.42, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#4fb3ff'; ctx.beginPath(); ctx.ellipse(c, S * 0.36, S * 0.14, S * 0.12, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.moveTo(c - S * 0.12, S * 0.86); ctx.lineTo(c, S * 0.99); ctx.lineTo(c + S * 0.12, S * 0.86); ctx.fill();
        break;
      }
      case 'egg': {
        const gr = ctx.createRadialGradient(c - S * 0.08, c - S * 0.1, S * 0.02, c, c, S * 0.34);
        gr.addColorStop(0, '#d7f0a8'); gr.addColorStop(1, '#3b4d1d');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(c, c, S * 0.26, S * 0.34, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#1f2a0e'; ctx.lineWidth = S * 0.03;
        ctx.beginPath(); ctx.moveTo(c - S * 0.2, c - S * 0.06); ctx.quadraticCurveTo(c, c - S * 0.18, c + S * 0.2, c - S * 0.06); ctx.stroke();
        break;
      }
      case 'hidden': drawHiddenRoom(ctx, S, S * 0.63); break;
      default: break;
    }
    ctx.restore();
  }

  // ---------- Salas (392×248) ----------
  function floor(ctx, W, H, tint) {
    const gr = ctx.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, tint[0]); gr.addColorStop(1, tint[1]);
    rr(ctx, 4, 4, W - 8, H - 8, 18); ctx.fillStyle = gr; ctx.fill();
    ctx.save(); rr(ctx, 4, 4, W - 8, H - 8, 18); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 2;
    for (let x = 0; x < W; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let x = 16; x < W; x += 32) for (let y = 16; y < H; y += 32) { circle(ctx, x, y, 1.6); ctx.fill(); }
    ctx.restore();
    rr(ctx, 4, 4, W - 8, H - 8, 18); ctx.lineWidth = 6; ctx.strokeStyle = '#59636e'; ctx.stroke();
    rr(ctx, 10, 10, W - 20, H - 20, 14); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.stroke();
  }
  function hazard(ctx, x, y, w, h) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = '#ffcc00'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#1b1b1b';
    for (let i = -h; i < w + h; i += 16) { ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i + 8, y); ctx.lineTo(x + i + 8 - h, y + h); ctx.lineTo(x + i - h, y + h); ctx.fill(); }
    ctx.restore();
  }
  function glow(ctx, x, y, r, col) {
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function consoleBox(ctx, x, y, w, h, screen) {
    ctx.fillStyle = '#20262d'; rr(ctx, x, y, w, h, 6); ctx.fill();
    ctx.fillStyle = screen; rr(ctx, x + 5, y + 5, w - 10, h * 0.55, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 4; i++) ctx.fillRect(x + 9, y + 9 + i * 6, (w - 18) * (0.4 + ((i * 37) % 50) / 100), 2);
  }
  function drawHiddenRoom(ctx, W, H) {
    floor(ctx, W, H, ['#1a1f26', '#0d1014']);
    ctx.fillStyle = 'rgba(255,204,0,0.15)';
    hazard(ctx, 14, H - 26, W - 28, 12);
    ctx.fillStyle = 'rgba(200,210,220,0.25)'; ctx.font = 'bold ' + Math.round(H * 0.45) + 'px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', W / 2, H / 2);
  }

  const ROOM_ART = {
    hibernacion: function (ctx, W, H) {
      floor(ctx, W, H, ['#1d3047', '#0f1a28']);
      for (let i = 0; i < 4; i++) {
        const x = 40 + i * 82;
        glow(ctx, x + 22, H / 2, 46, 'rgba(79,179,255,0.35)');
        ctx.fillStyle = '#c9d6e2'; rr(ctx, x, 46, 44, H - 92, 20); ctx.fill();
        ctx.fillStyle = 'rgba(79,179,255,0.75)'; rr(ctx, x + 7, 58, 30, H - 116, 14); ctx.fill();
      }
    },
    cabina: function (ctx, W, H) {
      floor(ctx, W, H, ['#22314a', '#101826']);
      ctx.fillStyle = '#05080d'; ctx.beginPath(); ctx.moveTo(W - 20, 30); ctx.lineTo(W - 20, H - 30); ctx.lineTo(W - 90, H - 60); ctx.lineTo(W - 90, 60); ctx.fill();
      ctx.fillStyle = '#fff'; for (let i = 0; i < 14; i++) { circle(ctx, W - 30 - ((i * 23) % 55), 50 + ((i * 41) % (H - 100)), 1.4); ctx.fill(); }
      consoleBox(ctx, W - 190, 40, 80, 60, '#1f8cff'); consoleBox(ctx, W - 190, H - 100, 80, 60, '#1f8cff');
      ctx.fillStyle = '#39424d'; circle(ctx, 120, H / 2, 30); ctx.fill(); circle(ctx, 120, H / 2, 18); ctx.fillStyle = '#20262d'; ctx.fill();
    },
    motor: function (n) {
      return function (ctx, W, H) {
        floor(ctx, W, H, ['#3a2a1a', '#17110a']);
        glow(ctx, W / 2, H / 2, 110, 'rgba(255,140,40,0.35)');
        ctx.fillStyle = '#4a525b'; circle(ctx, W / 2, H / 2, 78); ctx.fill();
        ctx.fillStyle = '#1b1f24'; circle(ctx, W / 2, H / 2, 62); ctx.fill();
        ctx.save(); ctx.translate(W / 2, H / 2);
        for (let i = 0; i < 10; i++) { ctx.rotate(TAU / 10); ctx.fillStyle = '#8c959f'; ctx.beginPath(); ctx.moveTo(8, -6); ctx.lineTo(58, -16); ctx.lineTo(58, 2); ctx.lineTo(8, 6); ctx.fill(); }
        ctx.fillStyle = '#ff8c28'; circle(ctx, 0, 0, 14); ctx.fill(); ctx.restore();
        hazard(ctx, 20, 16, 70, 12); hazard(ctx, W - 90, H - 28, 70, 12);
        ctx.fillStyle = '#ffcc00'; ctx.font = 'bold 40px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(String(n), 24, H - 24);
      };
    },
    generador: function (ctx, W, H) {
      floor(ctx, W, H, ['#2f2a12', '#141206']);
      for (let i = 0; i < 3; i++) {
        const x = 70 + i * 100;
        glow(ctx, x, H / 2, 50, 'rgba(255,230,80,0.3)');
        ctx.fillStyle = '#59636e'; rr(ctx, x - 30, 50, 60, H - 100, 10); ctx.fill();
        ctx.fillStyle = '#ffe14d'; rr(ctx, x - 14, 64, 28, H - 128, 8); ctx.fill();
      }
      ctx.fillStyle = '#ff2a2a'; circle(ctx, W - 40, 40, 14); ctx.fill();
    },
    comunicaciones: function (ctx, W, H) {
      floor(ctx, W, H, ['#16323a', '#0a171b']);
      consoleBox(ctx, 30, 40, 110, 70, '#19c3a5'); consoleBox(ctx, 30, H - 110, 110, 70, '#19c3a5');
      ctx.strokeStyle = '#9aa7b4'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(W - 110, H / 2 + 20, 60, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W - 110, H / 2 + 20); ctx.lineTo(W - 110, H / 2 - 40); ctx.stroke();
      glow(ctx, W - 110, H / 2 - 40, 40, 'rgba(25,195,165,0.6)');
    },
    almacen: function (ctx, W, H) {
      floor(ctx, W, H, ['#2b2f25', '#12140f']);
      const crate = function (x, y, s) { ctx.fillStyle = '#7a6440'; ctx.fillRect(x, y, s, s); ctx.strokeStyle = '#3e3220'; ctx.lineWidth = 4; ctx.strokeRect(x, y, s, s); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + s, y + s); ctx.moveTo(x + s, y); ctx.lineTo(x, y + s); ctx.stroke(); };
      crate(40, 40, 60); crate(110, 50, 48); crate(50, 120, 54); crate(W - 120, 60, 70); crate(W - 170, H - 100, 56); crate(W - 100, H - 90, 50);
    },
    armeria: function (ctx, W, H) {
      floor(ctx, W, H, ['#331b1b', '#170b0b']);
      for (let i = 0; i < 5; i++) {
        const x = 40 + i * 66;
        ctx.fillStyle = '#20262d'; ctx.fillRect(x, 36, 46, H - 72);
        ctx.fillStyle = '#8c959f'; ctx.fillRect(x + 18, 50, 10, H - 100); ctx.fillRect(x + 10, H / 2, 26, 10);
      }
      glow(ctx, W / 2, 20, 80, 'rgba(255,60,60,0.35)');
    },
    urgencias: function (ctx, W, H) {
      floor(ctx, W, H, ['#e6edf2', '#9aa7b4']);
      ctx.fillStyle = '#c9d6e2'; rr(ctx, 40, 50, 120, 60, 10); ctx.fill(); rr(ctx, 40, H - 110, 120, 60, 10); ctx.fill();
      ctx.fillStyle = '#ffffff'; rr(ctx, 46, 56, 40, 48, 8); ctx.fill(); rr(ctx, 46, H - 104, 40, 48, 8); ctx.fill();
      ctx.fillStyle = '#e63946'; ctx.fillRect(W - 110, H / 2 - 40, 30, 80); ctx.fillRect(W - 135, H / 2 - 15, 80, 30);
    },
    cirugia: function (ctx, W, H) {
      floor(ctx, W, H, ['#cfe0e6', '#7f98a3']);
      glow(ctx, W / 2, H / 2, 100, 'rgba(255,255,255,0.7)');
      ctx.fillStyle = '#5b6470'; rr(ctx, W / 2 - 80, H / 2 - 30, 160, 60, 12); ctx.fill();
      ctx.fillStyle = '#d0f0ff'; rr(ctx, W / 2 - 74, H / 2 - 24, 148, 48, 10); ctx.fill();
      ctx.strokeStyle = '#39424d'; ctx.lineWidth = 6;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) { ctx.beginPath(); ctx.moveTo(W / 2 + d[0] * 60, H / 2 + d[1] * 20); ctx.lineTo(W / 2 + d[0] * 110, H / 2 + d[1] * 80); ctx.stroke(); });
    },
    laboratorio: function (ctx, W, H) {
      floor(ctx, W, H, ['#1f2a3a', '#0d121a']);
      ctx.fillStyle = '#39424d'; ctx.fillRect(30, 30, W - 60, 40); ctx.fillRect(30, H - 70, W - 60, 40);
      const cols = ['#7dffb0', '#c48bff', '#ffb347', '#4fb3ff'];
      for (let i = 0; i < 6; i++) { glow(ctx, 60 + i * 55, 50, 18, cols[i % 4] + '88'); ctx.fillStyle = cols[i % 4]; rr(ctx, 52 + i * 55, 36, 16, 28, 6); ctx.fill(); }
      consoleBox(ctx, W / 2 - 50, H / 2 - 28, 100, 56, '#7dffb0');
    },
    nido: function (ctx, W, H) {
      floor(ctx, W, H, ['#1d2412', '#0a0d05']);
      ctx.fillStyle = 'rgba(80,110,30,0.55)';
      for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(40 + (i * 53) % (W - 60), 40 + (i * 71) % (H - 70), 40, 26, i, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = 'rgba(160,200,90,0.35)'; ctx.lineWidth = 3;
      for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(10 + i * 34, 10); ctx.quadraticCurveTo(W / 2, H / 2, W - 10 - i * 20, H - 10); ctx.stroke(); }
    },
    duchas: function (ctx, W, H) {
      floor(ctx, W, H, ['#2a4752', '#122229']);
      for (let i = 0; i < 4; i++) {
        const x = 50 + i * 85;
        ctx.fillStyle = 'rgba(160,220,255,0.18)'; rr(ctx, x - 26, 40, 52, H - 80, 8); ctx.fill();
        ctx.fillStyle = '#c9d6e2'; circle(ctx, x, 60, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(160,220,255,0.6)'; ctx.lineWidth = 2;
        for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(x + k * 5, 72); ctx.lineTo(x + k * 9, H - 50); ctx.stroke(); }
      }
    },
    evac: function (letter) {
      return function (ctx, W, H) {
        floor(ctx, W, H, ['#3a3320', '#17140c']);
        hazard(ctx, 14, 14, W - 28, 14); hazard(ctx, 14, H - 28, W - 28, 14);
        ctx.fillStyle = '#20262d'; circle(ctx, W / 2, H / 2, 58); ctx.fill();
        ctx.strokeStyle = '#ffcc00'; ctx.lineWidth = 6; ctx.stroke();
        ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(0.9, 0.9); ctx.translate(-48, -48); drawIcon(ctx, 'pod', 96); ctx.restore();
        ctx.fillStyle = '#ffcc00'; ctx.font = 'bold 44px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(letter, 28, H - 40);
      };
    }
  };
  ROOM_ART.motor1 = ROOM_ART.motor(1); ROOM_ART.motor2 = ROOM_ART.motor(2); ROOM_ART.motor3 = ROOM_ART.motor(3);
  ROOM_ART.evacA = ROOM_ART.evac('A'); ROOM_ART.evacB = ROOM_ART.evac('B');

  function drawRoom(ctx, type, W, H) { (ROOM_ART[type] || drawHiddenRoom)(ctx, W, H); }

  // Catálogo completo para la exportación: [grupo, clave, ancho, alto, ruta]
  function catalog() {
    const A = DN.ASSETS, out = [];
    Object.keys(A.characters).forEach(function (k) { out.push(['characters', k, 128, 128, A.characters[k]]); });
    Object.keys(A.monsters).forEach(function (k) { out.push(['monsters', k, 128, 128, A.monsters[k]]); });
    Object.keys(A.icons).forEach(function (k) { out.push(k === 'hidden' ? ['rooms', 'hidden', 392, 248, A.icons[k]] : ['icons', k, 96, 96, A.icons[k]]); });
    Object.keys(A.rooms).forEach(function (k) { out.push(['rooms', k, 392, 248, A.rooms[k]]); });
    return out;
  }
  function render(group, key, W, H) {
    const cv = (g.document ? g.document.createElement('canvas') : null);
    if (!cv) return null;
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    if (group === 'characters') drawCharacter(ctx, key, W);
    else if (group === 'monsters') drawMonster(ctx, key, W);
    else if (group === 'icons') drawIcon(ctx, key, W);
    else if (group === 'rooms') { if (key === 'hidden') drawHiddenRoom(ctx, W, H); else drawRoom(ctx, key, W, H); }
    return cv;
  }

  DN.SpriteGen = { catalog: catalog, render: render, drawCharacter: drawCharacter, drawMonster: drawMonster, drawIcon: drawIcon, drawRoom: drawRoom };
})(typeof window !== 'undefined' ? window : globalThis);
