// Junta la página del Moon System en una carpeta lista para abrir: node juego/moon/armar-pagina.mjs <salida>
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const aqui=path.dirname(fileURLToPath(import.meta.url)),juego=path.dirname(aqui),out=path.resolve(process.argv[2]||'dist-moon');
let html=fs.readFileSync(path.join(aqui,'index.html'),'utf8');const pon=(de,a)=>{fs.mkdirSync(path.dirname(path.join(out,a)),{recursive:true});fs.copyFileSync(de,path.join(out,a));},lista=[];
html=html.replace(/(src|href)="([^"#:]+)"/g,(_,k,f)=>{const de=path.resolve(aqui,f),a=path.relative(juego,de);pon(de,a);lista.push(a);return `${k}="${a}"`;}).replace("'motor/fh-personajes.js","'moon/motor/fh-personajes.js").replace('<script src="moon/fh-moon-juego.js"></script>','<script src="moon/fh-moon-juego.js"></script>\n<script>window.FHMoonBase = \'moon/iconos/\';</script>');
pon(path.join(aqui,'motor/fh-personajes.js'),'moon/motor/fh-personajes.js');pon(path.join(aqui,'letras/BebasKai.ttf'),'moon/letras/BebasKai.ttf');for(const f of fs.readdirSync(path.join(aqui,'iconos')))pon(path.join(aqui,'iconos',f),'moon/iconos/'+f);
fs.writeFileSync(path.join(out,'index.html'),html);console.log(lista.length+' archivos en '+out);
