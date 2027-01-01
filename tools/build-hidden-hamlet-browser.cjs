'use strict';
// Generated artefact only. Source CJS is authoritative until migration approval.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const src=path.join(__dirname,'hex-hidden-hamlet-probability.cjs'),dst=path.join(__dirname,'../juego/mundo/fh-mundo-hidden-hamlet-probability.js'),dep=path.join(__dirname,'../juego/mundo/fh-mundo-settlement-policy.js');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function generate(){
 const rawBytes=fs.readFileSync(src),raw=rawBytes.toString('utf8').replace(/\r\n/g,'\n'),start=raw.indexOf('const ranges='),end=raw.indexOf('module.exports='),exp=raw.match(/^module\.exports=(\{[^\n]+\});$/m);
 assert.ok(start>0&&end>start&&exp);assert.ok(raw.slice(0,start).includes("const {classify,selectHexCandidates}=require('./villa-hybrid-hex-settlement-rules.cjs');"));assert.equal(sha(fs.readFileSync(dep)),'7c38d0a184843949b1284bf6bb59f1c54d67b5aef1606e9250b067f0eaa8f47f');const body=raw.slice(start,end);assert.ok(!/\brequire\s*\(/.test(body));
 return "// Generated from tools/hex-hidden-hamlet-probability.cjs SHA256 "+sha(rawBytes)+". Do not hand edit.\n// HOST-ONLY policy: never pass hidden site data or host manifest to player.\n// Injected authority and persistent authenticated seed must be behind trusted host boundary.\n(function(root,factory){\n 'use strict';\n if(typeof module==='object'&&module.exports)module.exports=factory(require('./fh-mundo-settlement-policy.js'));\n else root.FHMundoHiddenHamletProbability=factory(root.FHMundoSettlementPolicy);\n})(typeof globalThis==='object'?globalThis:this,function(policy){\n 'use strict';\n if(!policy||typeof policy.classify!=='function'||typeof policy.selectHexCandidates!=='function')throw Error('settlement_policy_dependency_required');\n const {classify,selectHexCandidates}=policy;\n"+body+"return Object.freeze("+exp[1]+");\n});\n";
}
if(require.main===module){const out=generate();if(process.argv.includes('--check'))assert.equal(fs.readFileSync(dst,'utf8').replace(/\r\n/g,'\n'),out);else fs.writeFileSync(dst,out,{flag:'wx'});console.log(sha(Buffer.from(out)));}module.exports={generate};
