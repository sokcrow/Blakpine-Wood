/* Fichas de criaturas: un símbolo reconocible, el color de su bando y su tamaño real sobre la mesa. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHDndTokens = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // Orden importante: gana la primera coincidencia con el id del bestiario.
  const BY_ID = [
    [/dragon-turtle/, '🐢'], [/triceratops/, '🦏'], [/death-dog/, '🐺'], [/owlbear|owl/, '🦉'], [/zombie/, '🧟'], [/half-red-dragon|knight|guard$|veteran|gladiator|hobgoblin/, '🛡️'], [/dragon|wyvern|drake|behir/, '🐉'],
    [/goblin|bugbear|kobold/, '👺'], [/\borc\b|^orc|ogre|troll|giant$|ettin|cyclops|oni|grimlock/, '👹'],
    [/skeleton|lich|death/, '💀'], [/ghoul|ghast|wight|mummy/, '🧟'], [/ghost|specter|wraith|shadow|will-o/, '👻'], [/vampire/, '🧛'],
    [/giant-bat|^bat|swarm-of-bats|stirge|cloaker|darkmantle/, '🦇'], [/rat|weasel|quipper-rat/, '🐀'], [/spider|ettercap|drider/, '🕷️'], [/scorpion/, '🦂'],
    [/bear(?!ded)/, '🐻'], [/werewolf|wolf|worg|mastiff|jackal|hyena|gnoll|dog|hound/, '🐺'], [/weretiger|tiger/, '🐯'], [/lion|manticore|sphinx|griffon|chimera|lamia/, '🦁'],
    [/panther|cat$|^cat/, '🐈'], [/wereboar|boar/, '🐗'], [/snake|naga|couatl|yuan/, '🐍'], [/crocodile/, '🐊'], [/lizard|basilisk|salamander/, '🦎'], [/toad|frog/, '🐸'],
    [/shark|killer-whale/, '🦈'], [/quipper|merfolk|sahuagin|merrow|plesio/, '🐟'], [/octopus|kraken|aboleth|roper|grick|otyugh/, '🐙'], [/crab|chuul/, '🦀'], [/sea-horse/, '🐠'],
    [/eagle|hawk|vulture|raven|roc|hippogriff|axe-beak|harpy|vrock|cockatrice/, '🦅'], [/wasp|beetle|insect|centipede|ankheg|remorhaz|rust/, '🪲'], [/worm/, '🪱'],
    [/unicorn|pegasus/, '🦄'], [/horse|pony|mule|nightmare|centaur/, '🐎'], [/deer|elk/, '🦌'], [/goat|satyr/, '🐐'], [/minotaur|gorgon|camel/, '🐂'], [/elephant|mammoth/, '🐘'], [/rhino/, '🦏'], [/tyrannosaurus|tarrasque|bulette/, '🦖'], [/ape|baboon/, '🦍'], [/badger/, '🦡'],
    [/fire|magma|magmin|azer|efreeti/, '🔥'], [/ice|frost/, '❄️'], [/water|steam/, '🌊'], [/air|djinni|invisible|dust/, '🌪️'], [/earth|stone|gargoyle|xorn|clay/, '🪨'],
    [/golem|armor|homunculus|shield-guardian/, '🤖'], [/sword|rug/, '🗡️'], [/pudding|ooze|jelly|cube|slime/, '🟢'], [/shrub|tree|treant|mound/, '🌳'], [/fungus|shrieker/, '🍄'],
    [/hag/, '🧙'], [/mage|archmage|druid/, '🧙'], [/priest|acolyte|cult/, '🕯️'], [/bandit|thug|spy|assassin|scout/, '🥷'], [/berserker|tribal/, '🪓'], [/noble/, '👑'], [/commoner/, '🧑‍🌾'], [/drow|dryad|sprite|elf/, '🧝'], [/mimic/, '📦'], [/medusa/, '🐍'], [/hydra/, '🐉']
  ];
  const BY_TYPE = {aberration: '👁️', beast: '🐾', celestial: '😇', construct: '🤖', dragon: '🐉', elemental: '🌀', fey: '🧚', fiend: '😈', giant: '👹', humanoid: '🧑', monstrosity: '👾', ooze: '🟢', plant: '🌿', undead: '💀'};
  const SCALE = {tiny: .62, small: .85, medium: 1, large: 1.45, huge: 2, gargantuan: 2.6};
  function glyph(species, type) {
    const id = String(species || '').toLowerCase();
    for (const [test, mark] of BY_ID) if (test.test(id)) return mark;
    return BY_TYPE[String(type || '').toLowerCase()] || (/swarm/.test(String(type)) ? '🐝' : '🧑');
  }
  // Cada vecino con su cara, siempre la misma, para distinguirlos en la plaza.
  const FOLK = ['🧑‍🌾', '🧑‍🍳', '🧓', '🧑‍🔧', '🧑‍🦰', '🧑‍🏭', '🧑‍🦱', '🧑‍🎨', '🧑‍🦳', '🧑‍🏫'];
  const faceOf = row => { if (row?.species !== 'commoner' || !row.id) return glyph(row?.species, row?.type); let n = 7; for (const c of String(row.name || row.id)) n = (n * 31 + c.codePointAt(0)) >>> 0; return FOLK[n % FOLK.length]; };
  const scale = size => SCALE[String(size || 'medium').toLowerCase()] || 1;
  const hex = n => '#' + Number(n).toString(16).padStart(6, '0');

  function picture(doc, mark, color) {
    const c = doc.createElement('canvas'); c.width = c.height = 192; const g = c.getContext('2d');
    g.beginPath(); g.arc(96, 96, 88, 0, 7); g.fillStyle = '#1b130b'; g.fill(); g.lineWidth = 13; g.strokeStyle = color; g.stroke();
    g.lineWidth = 3; g.strokeStyle = 'rgba(255,240,205,.55)'; g.beginPath(); g.arc(96, 96, 79, 0, 7); g.stroke();
    g.font = '104px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(mark, 96, 104);
    return c;
  }
  const keyOf = row => [faceOf(row), row.species, row.relation, row.color || '', row.size || '', row.spectral === true].join('|');
  /* Ficha de pie: base del color del bando y retrato que siempre mira a la cámara. */
  function build(THREE, doc, row, colors) {
    const tone = row.color ? parseInt(row.color.slice(1), 16) : colors[row.relation] || colors.neutral, k = scale(row.size), ghost = row.spectral === true, group = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.34 * k, .38 * k, .07, 20), new THREE.MeshLambertMaterial({color: ghost ? 0x8bd8ff : tone, transparent: ghost, opacity: ghost ? .58 : 1, depthTest: !ghost}));
    base.position.y = .035; group.add(base);
    const map = new THREE.CanvasTexture(picture(doc, faceOf(row), hex(ghost ? 0x8bd8ff : tone)));
    const face = new THREE.Sprite(new THREE.SpriteMaterial({map, transparent: true, opacity: ghost ? .6 : 1, depthTest: !ghost, alphaTest: .05}));
    face.scale.set(.95 * k, .95 * k, 1); face.position.y = .1 + .5 * k; if (ghost) face.renderOrder = 20; group.add(face);
    group.userData.token = keyOf(row); group.userData.top = .2 + k;
    return group;
  }
  function dispose(group) { group.parent?.remove(group); group.traverse(o => { o.geometry?.dispose?.(); o.material?.map?.dispose?.(); o.material?.dispose?.(); }); }
  return {glyph, faceOf, scale, build, dispose, keyOf};
});
