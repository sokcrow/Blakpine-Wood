'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),{createHash}=require('node:crypto');
const content=fs.readFileSync('juego/rules/dnd/fh-dnd-damage-ui.js','utf8');
const originals={
 "acid": "efa08287d453aaa2ca39f10647954e1a45cfa5e36448de6ed534b1c9283dfa8a",
 "cold": "5b75ff39fb5b0d1cba7e46cd56dc42fa45200ad349e7349686c623de0f57c115",
 "fire": "274334e48e0dcf6dd703918b9e32937796434866a8108cd44944798ed94054d7",
 "force": "c89e6edd63ccfc7254b339c655d6bc7372ad30e50f4329b235e909f44f6b3e41",
 "lightning": "ac96281e4232519293cec83ce7636941d24cb1ddf558e4b89d30e52a22cad087",
 "necrotic": "c6b8c8074e64a9b974368c370316b2124938eb5543fce52c386d3190d020bc17",
 "poison": "38217dab5933ecf181f920a1f1c2a3a78be0f39419462825e69be645086a0f68",
 "psychic": "66c44ec5d36bdd6c602f423ceea194cb94661bc6bc176c44c4df85cb4a5197a4",
 "radiant": "5b0c23d54e4cf95273f41912bce0a5d0206a20ca5c7eab1e52e26eb97e64dff2",
 "thunder": "2aadf814b89e0f1d69698de67e49bcdd0ad84816ee2720930dd68f9717edc0a9"
};
test('las diez imágenes publicadas son los PNG originales y no hay iconos sustitutos',()=>{
 const sandbox={URL,document:{currentScript:{src:'https://example.test/Blakpine-Wood/juego/rules/dnd/fh-dnd-damage-ui.js?v=test'}}};
 vm.runInNewContext(content,sandbox);
 const ui=sandbox.FHDndDamageUI;
 assert.deepEqual(Object.keys(ui.catalog).sort(),Object.keys(originals));
 for(const [id,sha] of Object.entries(originals)){
  const bytes=fs.readFileSync('juego/assets/dnd-icons/damage/'+id+'.png');
  assert.equal(createHash('sha256').update(bytes).digest('hex'),sha,id);
  assert.equal(ui.original(id),'https://example.test/Blakpine-Wood/juego/assets/dnd-icons/damage/'+id+'.png');
  assert.ok(ui.catalog[id][1].length>10,id);
 }
 for(const id of ['slashing','piercing','bludgeoning','constructor','../acid'])assert.equal(ui.original(id),null,id);
 assert.equal(ui.name('lightning'),'Rayo');
});
test('carga D&D antes de las superficies y no en el visor Moon aislado',()=>{
 const workbench=fs.readFileSync('juego/dnd-workbench.html','utf8');
 const hook=fs.readFileSync('juego/core/fh-multimode-save-hook.js','utf8');
 const moon=fs.readFileSync('juego/rules/moon-system/fh-moon-preview-hook.js','utf8');
 assert.ok(workbench.indexOf('fh-dnd-damage-ui.js')<workbench.indexOf('fh-dnd-encounter-ui.js'));
 assert.ok(hook.indexOf('fh-dnd-damage-ui.js')<hook.indexOf('fh-dnd-engine.js'));
 assert.doesNotMatch(moon,/fh-dnd-damage-ui/);
});
