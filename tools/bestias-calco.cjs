'use strict';
// Las cuatro vistas de una lámina (frente, perfil, espalda y tres cuartos), para compararla con la referencia.
// node tools/bestias-calco.cjs <id> <salida.png> [referencia.png]
const path = require('node:path'), fs = require('node:fs'), {chromium} = require('playwright');
const [kind, out = kind + '.png', ref] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({args: ['--allow-file-access-from-files', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  const page = await browser.newPage({viewport: {width: 768, height: 512}}), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('file://' + path.resolve(__dirname, '../juego/mundo/bestias.html') + '?lamina&k=' + kind);
  await page.addStyleTag({content: 'header,footer{display:none}'});
  const shots = await page.evaluate(async () => {
    ground.visible = false; person.visible = false; renderer.setClearColor(0x767676); renderer.setPixelRatio(1); renderer.setSize(768, 512);
    for (let t = 0; t < 1.5; t += 1 / 60) advance(1 / 60);
    const box = new THREE.Box3(), v = new THREE.Vector3(), out = [];
    rig.node.updateMatrixWorld(true); rig.parts.rig.lods[0].geo && rig.parts.rig.pose();
    const L = rig.parts.rig.lods[0], low = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    // caja del cuerpo ya posado
    const m = L.m, bones = rig.parts.rig.bones, rest = L.mesh.skeleton.boneInverses, M = bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, rest[i]));
    for (let i = 0; i < m.n; i++) { v.fromArray(m.pos, i * 3).applyMatrix4(M[m.w2[i] > .5 ? m.bone2[i] : m.bone[i]]); box.expandByPoint(v); }
    const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), h = Math.max(s.y * 1.12, Math.max(s.x, s.z) * 1.12 / 1.5), cam = new THREE.OrthographicCamera(-h * .75, h * .75, h / 2, -h / 2, .1, 60);
    for (const [a, up] of [[0, .10], [Math.PI / 2, .06], [Math.PI, .10], [.72, .20]]) { cam.position.set(c.x + 6 * Math.sin(a), c.y + 6 * up, c.z + 6 * Math.cos(a)); cam.lookAt(c.x, c.y, c.z); renderer.render(scene, cam); out.push(renderer.domElement.toDataURL()); }
    return out;
  });
  const sheet = await browser.newPage({viewport: {width: ref ? 1536 : 768, height: 100}});
  const grid = '<div style="display:grid;grid-template-columns:repeat(2,384px);align-content:start">' + shots.map(s => `<img src="${s}" width=384 height=256>`).join('') + '</div>';
  await sheet.setContent('<body style="margin:0;display:flex;background:#222">' + (ref ? `<img src="data:image/png;base64,${fs.readFileSync(ref).toString('base64')}" width=768 style="align-self:flex-start">` : '') + grid);
  await sheet.screenshot({path: out, fullPage: true}); await browser.close();
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
})();
