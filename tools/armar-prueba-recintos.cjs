/* Junta el motor y la muestra de recintos (criptas, sótanos y minas) en una carpeta, para subirla como página privada.
 * Uso: node tools/armar-prueba-recintos.cjs <carpeta vacía> */
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), out = process.argv[2]; if (!out) throw Error('Falta la carpeta de salida');
const put = (file, body) => { const to = path.join(out, file); fs.mkdirSync(path.dirname(to), {recursive: true}); fs.writeFileSync(to, body); }, read = f => fs.readFileSync(path.join(root, f)), html = read('juego/mundo/index.html').toString('utf8'), dir = 'juego/mundo/', seen = new Set(['juego/personajes/fh-personajes.js']);
const list = [...html.matchAll(/<script src="([^"?]+)(?:\?[^"]*)?"( [^>]*)?><\/script>/g)].map(m => m[1]).filter(f => f !== 'fh-mundo-arranque.js'); list.splice(list.indexOf('fh-mundo-juego.js'), 0, 'fh-mundo-encuentros.js', 'fh-mundo-recintos.js', 'fh-mundo-plano.js', 'fh-mundo-trampas.js');
// Todo el motor va junto en un archivo, en su carpeta de siempre: desde ahí pide los cuerpos de las criaturas.
put(dir + 'motor.js', list.map(f => read(path.posix.normalize(dir + f)).toString('utf8')).join('\n;\n')); for (const f of fs.readdirSync(path.join(root, dir))) if (/^fh-mundo-bestias-.*\.js$/.test(f)) seen.add(dir + f);
for (const f of seen) put(f, read(f)); put('muestra.js', read('tools/recintos-muestra.js')); for (const f of fs.readdirSync(path.join(root, 'portal/assets/letras'))) if (/woff2$/.test(f)) put('portal/assets/letras/' + f, read('portal/assets/letras/' + f)); put(dir + 'fh-mundo.css', read(dir + 'fh-mundo.css'));
for (const f of fs.readdirSync(path.join(root, dir))) if (/\.(webp|png|glb)$/.test(f)) { put(f, read(dir + f)); put(dir + f, read(dir + f)); } // unas se piden junto a la página y otras junto al motor
const body = html.slice(html.indexOf('<main'), html.indexOf('</main>') + 7).replace('Preparando el campo…', 'Preparando…'), src = '<script src="./juego/mundo/motor.js"></script>';
put('index.html', `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<title>Lumen · Bajo tierra</title>
<meta name="claude:search" content="Muestra de los mapas subterráneos de Lumen, una mesa virtual de rol: criptas, sótanos de mansión y minas hechos por semilla. Se escoge lugar, tamaño y semilla, se ve el plano y se recorre en 3D con los controles del juego. Fondo oscuro con letras doradas. Un generador de mazmorras para caminar por dentro.">
<link rel="stylesheet" href="./juego/mundo/fh-mundo.css">
<style>html,body{margin:0;height:100%;background:#0b0907}</style>
</head>
<body>
${body}
<script>window.FHPersonajesURL=new URL('./juego/personajes/fh-personajes.js',document.baseURI).href;</script>
${src}
<script src="./muestra.js"></script>
</body>
</html>
`); console.log('Listo en', out);
