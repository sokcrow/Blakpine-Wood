// Exporta los sprites provisionales (dibujados por código en js/spritegen.js)
// como PNG con transparencia en /assets. Uso: node tools/generar-sprites.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent('<!DOCTYPE html><html><body></body></html>');
  for (const f of ['js/config.js', 'js/spritegen.js']) await page.addScriptTag({ content: fs.readFileSync(path.join(root, f), 'utf8') });
  const out = await page.evaluate(() => DN.SpriteGen.catalog().map(([grp, key, w, h, file]) => ({ file, data: DN.SpriteGen.render(grp, key, w, h).toDataURL('image/png') })));
  for (const { file, data } of out) {
    const dest = path.join(root, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, Buffer.from(data.split(',')[1], 'base64'));
  }
  console.log('Sprites exportados:', out.length);
  await browser.close();
})();
