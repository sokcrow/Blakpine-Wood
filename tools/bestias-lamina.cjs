'use strict';
// Lámina de una criatura: de frente, de lado, tres cuartos y en movimiento. Usa juego/mundo/bestias.html.
// node tools/bestias-lamina.cjs <id> <salida.png> [simple | skin=fuego]
const path = require('node:path'), fs = require('node:fs'), {chromium} = require('playwright');
const [kind = 'giant-spider', out = kind + '.png', mode] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({args: ['--allow-file-access-from-files', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  const page = await browser.newPage({viewport: {width: 400, height: 300}, deviceScaleFactor: 2}), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('file://' + path.resolve(__dirname, '../juego/mundo/bestias.html') + '?lamina&k=' + kind + (mode ? '&' + mode : ''));
  await page.addStyleTag({content: 'header,footer{display:none}'});
  const shots = await page.evaluate(async () => {
    const H = rig.parts.tris, d = Bestias.def(rig.kind), out = [];
    const tile = async (label, view, {r = d.view || 4.6 + d.height * 1.7, h = cam.h, up = .24, man = false} = {}) => { person.visible = man; person.position.set(-(d.radius + .8), 0, dist); const R = r; camera.position.set(R * Math.sin(view), h + R * up, dist + R * Math.cos(view)); camera.lookAt(man ? -.45 : 0, h, dist); ground.position.z = Math.floor(dist); if (renderer.isSoftRenderer) await new Promise(ok => setTimeout(ok, 450)); renderer.render(scene, camera); out.push([label, renderer.domElement.toDataURL()]); };
    const run = secs => { for (let t = 0; t < secs; t += 1 / 60) advance(1 / 60); if (renderer.isSoftRenderer) { for (let i = 0; i < 3; i++) advance(.08); } };
    const act = (name, u) => { walking = false; rig.play('levantar'); run(2.2); rig.play(name); run(Bestias.def(rig.kind).actions[name].T * u); };
    run(1.2);
    await tile('De frente (con persona de 1,75 m)', 0, {man: true, up: .10, r: (d.view || 4.6 + d.height * 1.7) + 1.8}); await tile('De lado', Math.PI / 2, {man: false, up: .08}); await tile('Tres cuartos', .75); await tile('Desde arriba', .01, {up: 1.25, r: (d.view || 4.6 + d.height * 1.7) * .85});
    walking = true; run(1.3); await tile('Caminar 1', Math.PI / 2, {up: .18}); run(.16); await tile('Caminar 2', Math.PI / 2, {up: .18}); run(.16); await tile('Caminar 3', .75);
    walking = false; run(1.5);
    act('atacar', .30); await tile('Atacar: toma impulso', 1.15, {up: .16}); act('atacar', .56); await tile('Atacar: pega', 1.15, {up: .16});
    act('golpe', .22); await tile('Recibe un golpe', .9); act('caer', .45); await tile('Cae', .75); act('caer', 1); run(1); await tile('Caída', .75);
    return out;
  });
  const sheet = await browser.newPage({viewport: {width: 1200, height: 100}, deviceScaleFactor: 2});
  await sheet.setContent('<body style="margin:0;background:#14181d;font:14px system-ui;color:#f6eddb;display:grid;grid-template-columns:repeat(4,300px)">' + shots.map(([l, src]) => `<figure style="margin:0;position:relative"><img src="${src}" style="width:300px;display:block"><figcaption style="position:absolute;left:8px;top:6px">${l}</figcaption></figure>`).join(''));
  await sheet.screenshot({path: out, fullPage: true}); await browser.close();
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log(out);
})();
