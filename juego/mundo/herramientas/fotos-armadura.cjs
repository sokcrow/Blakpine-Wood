#!/usr/bin/env node
/* Vuelve a tomar las fotos de las armaduras (../armaduras.webp). Hay que correrlo al cambiar fh-mundo-arnes o el Motor de personajes.
 *   node juego/mundo/herramientas/fotos-armadura.cjs      (necesita playwright con Chromium) */
'use strict';
const {chromium} = require('playwright'), http = require('node:http'), fs = require('node:fs'), path = require('node:path'), ROOT = path.join(__dirname, '../../..'), OUT = path.join(__dirname, '../armaduras.webp'), TYPE = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css'};
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(ROOT, path.normalize(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, {'content-type': TYPE[path.extname(q.url.split('?')[0])] || 'application/octet-stream'}); r.end(e ? '' : d); })).listen(0, '127.0.0.1'); await new Promise(ok => server.once('listening', ok));
  const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']}), page = await browser.newPage({viewport: {width: 900, height: 600}});
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}/juego/mundo/index.html?mapa=odhar`); await page.waitForFunction(() => window.FHMundo?.me, null, {timeout: 60000}); page.setDefaultTimeout(0); page.on('console', m => console.log(m.text().slice(0, 200)));
    const data = await page.evaluate(async () => {
      const W = window.FHMundo, Ar = window.FHMundoArnes, T = window.THREE, S = Ar.SHEET, shop = window.FHDndActors.workshop({win: window}), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = S.cols * S.cell; c.height = S.rows * S.cell; g.imageSmoothingQuality = 'high'; W.view.frame = () => {}; /* el mundo no se dibuja mientras tanto */
      // Las mallas que son de cada pieza; las demás no salen en su foto.
      const OWN = {casco: /casco|Almófar|Cubrenuca/i, piernas: /^(Calzas|Quijotes|Rodilleras|Grebas|Adorno de piernas|Polainas|Correas de pierna)/, guantes: /^(Codales|Brazales|Guantel|Guantes|Avambrazos|Correas de brazo|Mangas de)/, botas: /^Calzado/}, E = window.FHMundoEquipo, who = {seed: 'arnes', again: 0, name: 'arnes', classId: 'fighter', speciesId: 'human', subraceId: '', body: 'masc', armorId: 'none', weaponId: null, shield: false}, ask = async o => { const key = 'foto' + Math.random(), D = await shop.ask({act: 'actor', key, live: false, size: 1024, clips: [], ...o}, () => 9); shop.drop(key); return D; }, plain = (await ask({profile: who})).spec;
      for (const p of Ar.PICS) {
        const {slot, id} = p, chest = slot === 'pecho', D = await ask(chest ? {profile: {...who, armorId: id}} : {spec: E.cover({...plain, arnes: {pecho: null, casco: null, piernas: null, guantes: null, botas: null, [slot]: id}})}), keep = n => chest ? n !== 'Barba' && !['piernas', 'guantes', 'casco'].some(s => OWN[s].test(n)) : OWN[slot].test(n); console.log(slot, id);
        // De los guantes, uno solo y con su mano: la mano es parte del cuerpo y se escoge cara por cara.
        const G = D.geometry, hand = f => /^(Hand|Finger|Thumb|Index|Middle|Ring|Pinky)/.test(D.bones[G.bones[f * 16]]?.name || '') && G.weights[f * 16] > 120, right = f => G.position[f * 12] + G.position[f * 12 + 6] > 0; let f0 = 0; const parts = D.parts.flatMap(q => { const from = f0; f0 += q.n; return slot !== 'guantes' ? [keep(q.name) ? chest ? q : {...q, name: 'Peto'} : {...q, name: 'cuerpo'}] : Array.from({length: q.n}, (_, i) => ({...q, n: 1, name: right(from + i) && (keep(q.name) || q.name === 'Cuerpo' && hand(from + i)) ? 'Peto' : 'cuerpo'})); });
        const o = window.FHMundoPrenda.build(T, {...D, parts, ...(slot === 'guantes' && {spec: {...D.spec, armor: {...D.spec.armor, chest: 'placas'}}})}, {where: slot === 'guantes' ? 'orden' : 'soporte', /* el guante, tal como está el brazo: colgado se le dobla la mano */ parts: ['peto', 'resto'], room: null}), b = new T.Box3().setFromObject(o.group), size = b.max.clone().sub(b.min).toArray(), box = new T.Group(); o.group.position.copy(b.min).add(b.max).multiplyScalar(-.5); box.add(o.group);
        const pic = W.view.icon({box, size, long: Math.max(size[0], size[2]), tall: size[1], free() { o.dispose?.(); }}, 3, 3, 200); if (!pic) throw Error('Sin foto: ' + slot + ' ' + id);
        // El pecho, solo de la cintura para arriba. Se recorta a lo que tiene dibujo y se aclara el cuero, que en lo oscuro se pierde.
        const w = pic.width, h = pic.height, trim = H => { const d = pic.getContext('2d').getImageData(0, 0, w, H).data; let a = w, b = H, e = 0, f = 0; for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 20) { a = Math.min(a, x); e = Math.max(e, x); b = Math.min(b, y); f = Math.max(f, y); } return [a, b, e - a + 1, f - b + 1]; };
        const all = trim(h), top = chest ? trim(Math.round(all[1] + all[3] * .6)) : all, k = S.cell * .94 / Math.max(top[2], top[3]), [X, Y] = Ar.cell(p); g.filter = /leather|cuero/.test(id) ? 'brightness(1.7)' : 'none'; g.drawImage(pic, ...top, X + (S.cell - top[2] * k) / 2, Y + (S.cell - top[3] * k) / 2, top[2] * k, top[3] * k);
      }
      return c.toDataURL('image/webp', .86);
    });
    if (!data.startsWith('data:image/webp')) throw Error('Este navegador no guarda webp'); fs.writeFileSync(OUT, Buffer.from(data.split(',')[1], 'base64')); console.log(OUT, fs.statSync(OUT).size);
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
