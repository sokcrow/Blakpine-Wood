'use strict';
// Source-of-truth is the audited CJS until a separate integration is authorized.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const src=path.join(__dirname,'hex-party-exploration-coverage.cjs'),dst=path.join(__dirname,'../juego/mundo/fh-mundo-hex-coverage.js');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function generate(){
 const bytes=fs.readFileSync(src),raw=bytes.toString('utf8').replace(/\r\n/g,'\n'),start=raw.indexOf('// Pure measurement ONLY'),end=raw.indexOf('module.exports='),exp=raw.match(/^module\.exports=(\{[^\n]+\});$/m);
 assert.ok(start>=0&&end>start&&exp);const body=raw.slice(start,end);assert.ok(!/\brequire\s*\(/.test(body));
 return "// Generated from tools/hex-party-exploration-coverage.cjs SHA256 "+sha(bytes)+". Do not hand edit.\n(function(root,factory){\n 'use strict';\n const api=factory();\n if(typeof module==='object'&&module.exports)module.exports=api;\n else root.FHMundoHexCoverage=api;\n})(typeof globalThis==='object'?globalThis:this,function(){\n 'use strict';\n"+body+"return Object.freeze("+exp[1]+");\n});\n";
}
if(require.main===module){const expected=generate();if(process.argv.includes('--check'))assert.equal(fs.readFileSync(dst,'utf8').replace(/\r\n/g,'\n'),expected);else fs.writeFileSync(dst,expected,{flag:'wx'});console.log(sha(Buffer.from(expected)));}module.exports={generate};
