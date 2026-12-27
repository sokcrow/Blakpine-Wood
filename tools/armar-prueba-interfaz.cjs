/* Junta la interfaz nueva y el motor en una carpeta, para subirla como página privada de prueba (sin Firebase).
 * Uso: node tools/armar-prueba-interfaz.cjs <carpeta vacía> */
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), out = process.argv[2]; if (!out) throw Error('Falta la carpeta de salida');
const put = (file, body) => { const to = path.join(out, file); fs.mkdirSync(path.dirname(to), {recursive: true}); fs.writeFileSync(to, body); }, read = f => fs.readFileSync(path.join(root, f)), text = f => read(f).toString('utf8');
let files = 0; const copy = (from, to = from) => { put(to, read(from)); files++; };
// El portal va en la raíz.
for (const f of ['strings.js', 'number-model.js', 'profile-model.js', 'campaign-model.js', 'iconos.js', 'rueda.js', 'cifras.js', 'lumbre.js', 'mecha.js', 'libro.js', 'hilo.js', 'saludo.js', 'mesa-viva.js', 'datos.js', 'datos-prueba.js', 'prueba.js', 'prueba.css', 'portal.css', 'cartridge-access.js', 'cartridge-strings.js', 'cartridge.js', 'map-library.js', 'cartridge-recovery.js', 'editor-workspace-model.js', 'play-strings.js']) copy('portal/' + f, f);
put('config.js', '// La página de prueba no lleva los datos de Firebase.\nexport const firebaseConfig = {}, configured = false;\n'); put('app.js', text('portal/app.js').replaceAll('../juego/', './juego/').replaceAll('../index.html', './index.html'));
(function assets(dir) { for (const e of fs.readdirSync(path.join(root, 'portal', dir), {withFileTypes: true})) { const f = dir + '/' + e.name; if (e.isDirectory()) assets(f); else if (!/\.txt$/.test(f)) copy('portal/' + f, f); } })('assets');
put('index.html', text('portal/index.html').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, '').replace('<title>Lumen</title>', '<title>Lumen · Interfaz nueva</title>\n<meta name="claude:search" content="Prueba de la interfaz de Lumen, una mesa virtual de rol gratis: entrar con número de partida, abrir y dirigir partidas, encender la mesa y pasar al mapa en 3D. Negro y dorado, con una vela y un libro. Guarda solo en el aparato.">').replace('<link rel="stylesheet" href="./portal.css">', '<link rel="stylesheet" href="./portal.css">\n<link rel="stylesheet" href="./prueba.css">').replace('src="./app.js"', 'src="./prueba.js"'));
// El motor conserva su lugar.
const seen = new Set(['juego/personajes/fh-personajes.js', 'juego/mundo/mesa.js']);
put('juego/mundo/mesa.html', text('juego/mundo/mesa.html').replace(/(src|href)="([^":?]+)\?[^"]*"/g, '$1="$2"')); for (const m of text('juego/mundo/mesa.html').matchAll(/(?:src|href)="([^":?]+\.(?:js|css))/g)) seen.add(path.posix.normalize('juego/mundo/' + m[1]));
for (const f of seen) if (!f.endsWith('.css')) copy(f); for (const f of ['mesa.css', 'fh-mundo.css']) put('juego/mundo/' + f, text('juego/mundo/' + f).replaceAll('../../portal/', '../../'));
put('juego/mundo/pantalla.html', text('juego/mundo/pantalla.html').replace('../../portal/index.html', '../../index.html'));
console.log(files + ' archivos en ' + out);
