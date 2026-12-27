/* Junta en una carpeta los archivos de juego/mundo/juntos.html, para subirlos como página privada.
 * Uso: node tools/armar-prueba-juntos.cjs <carpeta vacía>. La página queda como index.html y las demás conservan su lugar. */
'use strict';
const fs = require('fs'), path = require('path'), base = path.join(__dirname, '..', 'juego'), out = process.argv[2]; if (!out) throw Error('Falta la carpeta de salida');
const page = fs.readFileSync(path.join(base, 'mundo/juntos.html'), 'utf8'), files = new Set(['personajes/fh-personajes.js']);
const html = page.replace(/(src|href)="([^":?]+)(?:\?[^"]*)?"/g, (all, attr, file) => { if (!/\.(js|css)$/.test(file)) return all; const rel = path.posix.normalize('mundo/' + file); files.add(rel); return `${attr}="${rel}"`; }).replace("new URL('../personajes/", "new URL('personajes/");
fs.mkdirSync(out, {recursive: true}); fs.writeFileSync(path.join(out, 'index.html'), html);
for (const f of files) { const to = path.join(out, f); fs.mkdirSync(path.dirname(to), {recursive: true}); if (f === 'mundo/fh-mundo.css') fs.writeFileSync(to, fs.readFileSync(path.join(base, f), 'utf8').replaceAll('../../portal/assets/letras/', '../letras/')); else fs.copyFileSync(path.join(base, f), to); }
for (const f of fs.readdirSync(path.join(base, '../portal/assets/letras')).filter(f => f.endsWith('.woff2'))) { const to = path.join(out, 'letras', f); fs.mkdirSync(path.dirname(to), {recursive: true}); fs.copyFileSync(path.join(base, '../portal/assets/letras', f), to); }
console.log(JSON.stringify({files: files.size + 1, bytes: ['index.html', ...files].reduce((n, f) => n + fs.statSync(path.join(out, f)).size, 0)}));
