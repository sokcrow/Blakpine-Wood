const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const N = require('../juego/rules/dnd/fh-dnd-npc.js');
const B = require('../juego/rules/dnd/fh-dnd-bestiary.js');
const P = require('../juego/rules/dnd/fh-dnd-participants.js');

test('normaliza la ficha: exige especie y nombre, limpia y recorta', () => {
  assert.equal(N.normalize({bestiaryId: 'commoner'}), null);
  assert.equal(N.normalize({name: 'Bram'}), null);
  assert.equal(N.normalize({bestiaryId: 'Commoner<x>', name: 'Bram'}), null);
  const n = N.normalize({bestiaryId: 'commoner', name: '  Bram\n el tendero ', relation: 'raro', color: '#AABBCC', greeting: 'Hola', dmNote: 'Debe dinero', role: 'villager', extra: 1});
  assert.deepEqual(n, {version: 1, bestiaryId: 'commoner', relation: 'neutral', name: 'Bram el tendero', color: '#aabbcc', greeting: 'Hola', dmNote: 'Debe dinero', role: 'villager'});
  assert.equal(N.normalize({bestiaryId: 'commoner', name: 'x'.repeat(90)}).name.length, 40);
  assert.equal(N.normalize({bestiaryId: 'commoner', name: 'Bram', color: 'red', role: 'boss'}).color, undefined);
});

test('los marcadores salen de los objetos con NPC y usan un id válido para el bestiario', () => {
  const items = [
    {id: 'mostrador_1', type: 'table', x: 2, y: 3, dndNpc: {bestiaryId: 'commoner', name: 'Bram'}},
    {id: 'zona', type: 'room', x: 0, y: 0, w: 4, h: 2, dndNpc: {bestiaryId: 'guard', name: 'Ilse', relation: 'ally'}},
    {id: 'silla', type: 'chair', x: 1, y: 1},
    {id: 'roto', type: 'chair', x: 1, y: 1, dndNpc: {bestiaryId: 'guard'}}];
  const s = N.spots(items, 0, 1.524);
  assert.equal(s.length, 2);
  assert.equal(s[0].id, 'npc-mostrador-1'); assert.match(s[0].id, /^[A-Za-z0-9-]{1,80}$/);
  assert.equal(s[0].itemId, 'mostrador_1');
  assert.ok(Math.abs(s[0].x - 2 * 1.524) < 1e-9 && Math.abs(s[0].z - 3 * 1.524) < 1e-9);
  assert.ok(Math.abs(s[1].x - 2 * 1.524) < 1e-9 && Math.abs(s[1].z - 1 * 1.524) < 1e-9, 'una zona usa su centro');
});

test('placeAll copia la ficha pública y la nota del DM y no duplica', () => {
  const world = {canOccupy: p => !(Math.abs(p.x) < .3 && Math.abs(p.z) < .3)};
  const place = (s, {id, species, relation, position}) => {
    const next = JSON.parse(JSON.stringify(s));
    next.actors[id] = {bestiaryId: species, hp: 4, mapParticipant: {version: 1, position, relation, instanceId: id}};
    return next;
  };
  const isFree = (p, s) => world.canOccupy(p) && !Object.values(s.actors).some(a => a.mapParticipant && Math.hypot(a.mapParticipant.position.x - p.x, a.mapParticipant.position.z - p.z) < .9);
  const list = N.spots([{id: 'm', type: 'table', x: 0, y: 0, dndNpc: {bestiaryId: 'commoner', name: 'Bram', greeting: 'Bienvenido', dmNote: 'Es espía', color: '#112233', role: 'villager'}}], 0, 1);
  const r = N.placeAll({actors: {}}, list, {place, isFree});
  assert.equal(r.placed, 1);
  const a = r.state.actors['npc-m'];
  assert.ok(a && world.canOccupy(a.mapParticipant.position), 'busca un punto libre junto al objeto');
  assert.deepEqual(a.npc, {version: 1, name: 'Bram', sourceItem: 'm', color: '#112233', greeting: 'Bienvenido', dmNote: 'Es espía'});
  assert.deepEqual(a.life, {role: 'villager', tag: 'bram'});
  assert.deepEqual(N.publicView(a), {name: 'Bram', color: '#112233', greeting: 'Bienvenido'});
  assert.equal(N.publicView(a).dmNote, undefined, 'los jugadores no reciben la nota del DM');
  assert.equal(N.dmView(a).dmNote, 'Es espía');
  assert.equal(N.label(a, {commoner: 'Plebeyo'}), 'Bram');
  assert.equal(N.label({bestiaryId: 'commoner'}, {commoner: 'Plebeyo'}), 'Plebeyo');
  const again = N.placeAll(r.state, list, {place, isFree});
  assert.equal(again.placed, 0); assert.equal(again.skipped, 1);
  const dead = JSON.parse(JSON.stringify(r.state)); dead.actors['npc-m'].hp = 0;
  assert.equal(N.placeAll(dead, list, {place, isFree}).placed, 0, 'un NPC caído no reaparece');
});

test('respeta el límite de criaturas del motor', () => {
  const actors = {};
  for (let i = 0; i < 24; i++) actors['c' + i] = {mapParticipant: {position: {floor: 0, x: 100 + i * 3, z: 0}}};
  const list = N.spots([{id: 'm', type: 'table', x: 0, y: 0, dndNpc: {bestiaryId: 'commoner', name: 'Bram'}}], 0, 1);
  const r = N.placeAll({actors}, list, {place: () => { throw Error('no'); }, isFree: () => true});
  assert.equal(r.placed, 0); assert.equal(r.skipped, 1);
});

test('con el bestiario y el mapa real de participantes, el NPC entra como criatura D&D', () => {
  const S = require('../juego/rules/dnd/fh-dnd-sheet.js'), C = require('../juego/rules/dnd/fh-dnd-combat.js');
  const world = {canOccupy: () => true};
  const list = N.spots([{id: 'mostrador_1', type: 'table', x: 0, y: 0, dndNpc: {bestiaryId: 'commoner', name: 'Bram', relation: 'ally', dmNote: 'Es espía'}}], 0, 1.524);
  const r = N.placeAll(C.initialState(S.createPilot()), list, {place: (s, row) => P.place(s, row, world), isFree: () => true});
  assert.equal(r.placed, 1);
  const a = P.participant(r.state, 'npc-mostrador-1');
  assert.ok(a, 'el mapa de participantes reconoce al NPC');
  assert.equal(a.bestiaryId, 'commoner'); assert.equal(a.mapParticipant.relation, 'ally'); assert.ok(a.hp > 0);
  assert.equal(N.label(a, {}), 'Bram');
  const A = require('../juego/rules/dnd/fh-dnd-save-adapter.js');
  const saved = JSON.parse(JSON.stringify(A.capture({dnd: r.state}, {}).rules.data));
  assert.ok(A.validateRulesetState(saved), 'el guardado D&D acepta la ficha del NPC');
  assert.equal(JSON.stringify(saved).includes('"name":"Bram"'), true, 'el nombre sobrevive al guardado');
});

test('el motor carga el módulo NPC antes del motor D&D y el editor lo carga en el inspector', () => {
  const hook = fs.readFileSync(path.join(__dirname, '../juego/core/fh-multimode-save-hook.js'), 'utf8');
  assert.ok(hook.indexOf("'rules/dnd/fh-dnd-npc.js'") > 0 && hook.indexOf("'rules/dnd/fh-dnd-npc.js'") < hook.indexOf("'rules/dnd/fh-dnd-engine.js'"));
  assert.match(hook, /npcSpots:\(\)=>window\.FHDndNpc\?window\.FHDndNpc\.spots\(/);
  const index = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  assert.ok(index.indexOf('fh-dnd-npc.js') > 0 && index.indexOf('fh-dnd-npc.js') < index.indexOf('fh-dnd-npc-editor.js'));
  const engine = fs.readFileSync(path.join(__dirname, '../juego/rules/dnd/fh-dnd-engine.js'), 'utf8');
  assert.match(engine, /function placeMapNpcs\(/);
  assert.match(engine, /FHDndNpc\?\.publicView\(a\)/, 'el mapa dibuja solo la vista pública');
});

test('sin conocerlo se ve su oficio o su aspecto; el nombre llega al preguntarlo', () => {
  const who = (bestiaryId, name, extra = {}) => ({bestiaryId, npc: {version: 1, name, ...extra}}), names = {bugbear: 'Osgo'};
  for (const [a, seen, phrase] of [[who('commoner', 'Marta la tabernera'), 'Tabernera', 'Una tabernera'], [who('guard', 'Guardia Tomás'), 'Guardia', 'Un guardia'], [who('commoner', 'Bruno'), 'Aldeano', 'Un aldeano'], [who('commoner', 'Nerea'), 'Aldeana', 'Una aldeana'], [who('commoner', 'Viejo Hilario'), 'Anciano', 'Un anciano'], [who('commoner', 'Hrolda del Norte', {languages: ['giant']}), 'Forastera', 'Una forastera'], [who('commoner', 'Rulfo', {trade: 'Velero'}), 'Velero', 'Un velero'], [who('bugbear', 'Jefe Cojo'), 'Osgo', 'Osgo']]) {
    assert.equal(N.seenAs(a, names), seen); assert.equal(N.someone(a, names), phrase); a.npc.met = true; assert.equal(N.seenAs(a, names), a.npc.name); assert.equal(N.someone(a, names), a.npc.name);
  }
  assert.equal(N.describe({...who('commoner', 'Lope'), life: {trade: 'smithy'}}).text, 'Herrero'); assert.equal(N.seenAs({bestiaryId: 'bugbear'}, names), 'Osgo');
  assert.match(N.introduce(who('guard', 'Guardia Tomás')), /Tomás/); assert.doesNotMatch(N.introduce(who('guard', 'Guardia Tomás')), /Guardia/);
  assert.equal(N.normalize({bestiaryId: 'commoner', name: 'Ana', trade: ' Partera '}).trade, 'Partera');
});
test('el diario y los avisos no revelan nombres que el personaje no sabe', () => {
  const h = {bestiaryId: 'commoner', npc: {version: 1, name: 'Hilario'}}, m = {bestiaryId: 'commoner', npc: {version: 1, name: 'Marta la tabernera'}}, b = {bestiaryId: 'guard', npc: {version: 1, name: 'Berta', met: true}}, all = [h, m, b];
  assert.equal(N.veil('Hilario no cree a Marta. ¡Hilario pide auxilio! Berta va a casa de Hilario.', all), 'El aldeano no cree a la tabernera. ¡El aldeano pide auxilio! Berta va a casa del aldeano.');
  assert.deepEqual(N.mentions('Eso contó Hilario.', all), [h]); h.npc.heard = true; assert.equal(N.veil('Hilario duda.', all), 'Hilario duda.'); assert.equal(N.seenAs(h), 'Aldeano', 'le suena el nombre, pero no sabe que es él');
});
