// Prueba de humo en Chromium: solitario, modo local con cortina y P2P real (Host + invitado).
// Uso: node tests/navegador.test.cjs
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const root = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };

const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

async function drive(pages, steps) {
  for (let i = 0; i < steps; i++) {
    let acted = false;
    for (const p of pages) {
      if (await p.isVisible('#curtain:not(.hidden)')) { await p.click('#curtain-btn'); acted = true; break; }
      if (await p.isVisible('#modal:not(.hidden) #m-pass')) { await p.click('#m-pass'); acted = true; break; }
      if (await p.isVisible('#modal:not(.hidden) .mission')) { await p.click('#modal .mission >> nth=0'); acted = true; break; }
      if (await p.isVisible('#modal:not(.hidden) #m-yes')) { await p.click('#m-yes'); acted = true; break; }
      if (await p.isVisible('#modal:not(.hidden) #m-board')) return 'end';
      const btns = await p.$$('#actions button[data-b]');
      if (btns.length) { await btns[(i * 7) % btns.length].click(); acted = true; break; }
    }
    await pages[0].waitForTimeout(acted ? 60 : 250);
  }
  return 'ok';
}

(async () => {
  await new Promise(r => server.listen(0, r));
  const url = 'http://localhost:' + server.address().port + '/index.html';
  const browser = await chromium.launch();
  const errs = [];
  const watch = (name, p) => { p.on('pageerror', e => errs.push(name + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(name + ': ' + m.text()); }); };
  try {
    // Solitario
    const solo = await browser.newPage(); watch('solo', solo);
    await solo.goto(url);
    await solo.click('text=Jugar en solitario'); await solo.click('#local-start');
    await drive([solo], 60);
    const r = await solo.evaluate(() => DN.App.game.s.round);
    assert(r >= 1, 'la partida en solitario no avanza');
    console.log('✔ solitario (ronda ' + r + ')');

    // Local con cortina
    const loc = await browser.newPage(); watch('local', loc);
    await loc.goto(url);
    await loc.click('text=Jugar localmente'); await loc.selectOption('#local-count', '2'); await loc.click('#local-start');
    assert(await loc.isVisible('#curtain:not(.hidden)'), 'falta la cortina inicial');
    await drive([loc], 60);
    console.log('✔ local con cortina');

    // P2P
    const A = await browser.newPage(); const B = await browser.newPage(); watch('host', A); watch('invitado', B);
    await A.goto(url); await B.goto(url);
    await A.click('text=Crear partida'); await A.fill('#host-name', 'Ana'); await A.click('#host-invite');
    await A.waitForSelector('.invite textarea[readonly]');
    const offer = await A.inputValue('.invite textarea[readonly]');
    await B.click('text=Unirse a partida'); await B.fill('#join-name', 'Beto'); await B.fill('#join-offer', offer); await B.click('#join-make');
    await B.waitForFunction(() => document.getElementById('join-answer').value.length > 10);
    await A.fill('.invite .ans', await B.inputValue('#join-answer')); await A.click('.invite .b-conn');
    await B.waitForSelector('#join-lobby:not(.hidden)', { timeout: 20000 });
    await B.click('#join-ready');
    await A.waitForFunction(() => /2 jugadores/.test(document.getElementById('host-start').textContent) && !document.getElementById('host-start').disabled);
    await A.click('#host-start');
    await B.waitForSelector('#screen-game.active');
    await drive([A, B], 80);
    const hv = await A.evaluate(() => DN.App.game.s.logN);
    const gv = await B.evaluate(() => ({ me: DN.UI.view.me, hasHand: !!DN.UI.view.private, otherHand: DN.UI.view.players.some(p => 'hand' in p) }));
    assert.strictEqual(gv.me, 'p2'); assert(gv.hasHand); assert(!gv.otherHand, 'la vista del invitado expone manos ajenas');
    console.log('✔ P2P (registro del Host: ' + hv + ' entradas)');

    assert.deepStrictEqual(errs, [], 'errores en consola:\n' + errs.join('\n'));
    console.log('OK');
  } finally {
    await browser.close(); server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
