#!/usr/bin/env node
/* Vuelve a tomar las fotos de la ropa doblada (../doblado.webp). Hay que correrlo al cambiar una prenda del ropero o el Motor de personajes.
 *   node juego/mundo/herramientas/doblar-ropa.cjs      (necesita playwright con Chromium) */
'use strict';
const {chromium} = require('playwright'), http = require('node:http'), fs = require('node:fs'), path = require('node:path'), ROOT = path.join(__dirname, '../../..'), OUT = path.join(__dirname, '../doblado.webp'), TYPE = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css'};
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(ROOT, path.normalize(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, {'content-type': TYPE[path.extname(q.url.split('?')[0])] || 'application/octet-stream'}); r.end(e ? '' : d); })).listen(0, '127.0.0.1'); await new Promise(ok => server.once('listening', ok));
  const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']}), page = await browser.newPage({viewport: {width: 900, height: 600}});
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}/juego/mundo/index.html?mapa=odhar`); await page.waitForFunction(() => window.FHMundo?.me && window.FHMundo.doblez, null, {timeout: 60000}); page.setDefaultTimeout(0);
    const data = await page.evaluate(async () => { const W = window.FHMundo, D = window.FHMundoDoblez, S = D.SHEET, c = document.createElement('canvas'); c.width = S.cols * S.cell; c.height = S.rows * S.cell; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; for (const id of D.IDS) { if (!await W.doblez.ask(id)) throw Error('Sin prenda: ' + id); g.drawImage(W.view.icon(W.doblez.exhibit(id), 1, 1, S.cell * 2), ...D.cell(id), S.cell); } return c.toDataURL('image/webp', .88); });
    if (!data.startsWith('data:image/webp')) throw Error('Este navegador no guarda webp'); fs.writeFileSync(OUT, Buffer.from(data.split(',')[1], 'base64')); console.log(OUT, fs.statSync(OUT).size);
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
