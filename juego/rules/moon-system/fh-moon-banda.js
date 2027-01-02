/* Moon System: quiénes pelean en la prueba «Emboscada en el camino». Solo datos: nombres, puntos, skills y ropa se cambian aquí.
 * perfil es la ficha que recibe el Motor de personajes: él pone cuerpo, ropa y arma. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('./fh-moon-batalla.js') : root.FHMoonBatalla));
  if (node) module.exports = api;
  root.FHMoonBanda = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Batalla) {
  'use strict';
  const {skill} = Batalla;
  const HEROES = [
    {id: 'bruna', nombre: 'Bruna', arma: 'Espada', nivel: 35, of: 38, df: 36, vida: 105, puntos: {vigor: 1, reflejos: 2, temple: 1, ingenio: 1, presencia: 3}, res: {corte: .5, punta: 1, golpe: 1.5}, defensa: 'guard',
      skills: [skill('b1', 'Corte de guardia', 1, 'medias', 'corte', 'orgullo', [], {usar: [['poise', 3, 2]], icono: 'espada'}), skill('b2', 'Tajo cruzado', 2, 'medias', 'corte', 'gula', [['bleed', 1, 1]], {icono: 'hoja'}), skill('b3', 'Sentencia', 3, 'pocas', 'corte', 'orgullo', [['rupture', 2, 1]], {usar: [['poise', 4, 2]], icono: 'mandoble', irrompible: true})],
      perfil: {name: 'Bruna', seed: 'moon-bruna-4', classId: 'fighter', speciesId: 'human', armorId: 'scale-mail', weaponId: 'longsword', body: 'atleta'}},
    {id: 'korgan', nombre: 'Korgan', arma: 'Hacha', nivel: 35, of: 36, df: 34, vida: 118, puntos: {vigor: 3, reflejos: 0, temple: 2, ingenio: 1, presencia: 2}, res: {corte: 1, punta: 1.5, golpe: .5}, defensa: 'guard',
      skills: [skill('k1', 'Hachazo', 1, 'pocas', 'corte', 'ira', [['bleed', 2, 2]], {icono: 'hacha'}), skill('k2', 'Tala', 2, 'inversas', 'golpe', 'pereza', [['tremor', 2, 1]], {icono: 'cabeza'}), skill('k3', 'Leñador', 3, 'inversas', 'golpe', 'ira', [['tremor', 2, 1], ['explota', 0, 0]], {icono: 'furia'})],
      perfil: {name: 'Korgan', seed: 'Korgan', classId: 'barbarian', speciesId: 'half-orc', armorId: 'none', weaponId: 'greataxe'}},
    {id: 'nim', nombre: 'Nim', arma: 'Estoque', nivel: 35, of: 37, df: 35, vida: 84, puntos: {vigor: 0, reflejos: 3, temple: 1, ingenio: 3, presencia: 1}, res: {corte: 1, punta: .5, golpe: 1}, defensa: 'evade',
      skills: [skill('n1', 'Punzada', 1, 'muchas', 'punta', 'envidia', [['rupture', 1, 1]], {icono: 'daga'}), skill('n2', 'Finta', 2, 'medias', 'punta', 'melancolia', [['sinking', 2, 1]], {icono: 'ojo'}), skill('n3', 'Lluvia de estocadas', 3, 'muchas', 'punta', 'envidia', [['rupture', 1, 1]], {icono: 'precision'})],
      perfil: {name: 'Nim', seed: 'Nim', classId: 'rogue', speciesId: 'elf', armorId: 'leather', weaponId: 'rapier'}}
  ];
  const RIVALES = [
    {id: 'cuervo', nombre: 'El Cuervo', arma: 'Cimitarra', jefe: true, nivel: 34, of: 40, df: 39, vida: 152, puntos: {vigor: 2, reflejos: 2, temple: 1, ingenio: 1, presencia: 2}, res: {corte: 1, punta: 1.5, golpe: 1}, defensa: 'evade',
      skills: [skill('c1', 'Tajo sucio', 1, 'medias', 'corte', 'lujuria', [['bleed', 1, 1]], {icono: 'espada'}), skill('c2', 'Corte a la bolsa', 2, 'muchas', 'corte', 'envidia', [['bleed', 1, 1]], {icono: 'hoja'}), skill('c3', 'Ajuste de cuentas', 3, 'pocas', 'corte', 'orgullo', [['bleed', 3, 1]], {icono: 'mandoble', irrompible: true})],
      perfil: {seed: 'cuervo-2', beingId: 'bandit-captain'}},
    {id: 'mazo', nombre: 'Mazo', arma: 'Maza', nivel: 31, of: 36, df: 37, vida: 123, puntos: {vigor: 3, reflejos: 0, temple: 0, ingenio: 1, presencia: 0}, res: {corte: 1, punta: 1, golpe: .5}, defensa: 'guard',
      skills: [skill('m1', 'Mazazo', 1, 'pocas', 'golpe', 'pereza', [['tremor', 2, 1]], {icono: 'maza'}), skill('m2', 'Rompehuesos', 2, 'inversas', 'golpe', 'ira', [['bind', 0, 1]], {icono: 'puas'})],
      perfil: {seed: 'mazo-1', beingId: 'thug'}},
    {id: 'zurda', nombre: 'La Zurda', arma: 'Cimitarra', nivel: 31, of: 37, df: 36, vida: 106, puntos: {vigor: 0, reflejos: 2, temple: 0, ingenio: 2, presencia: 0}, res: {corte: 1.5, punta: 1, golpe: 1}, defensa: 'evade',
      skills: [skill('z1', 'Asalto', 1, 'medias', 'corte', 'gula', [['bleed', 1, 1]], {icono: 'espada'}), skill('z2', 'Por la espalda', 2, 'pocas', 'corte', 'melancolia', [['sinking', 3, 1]], {icono: 'hoja'})],
      perfil: {seed: 'zurda-3', beingId: 'bandit'}}
  ];
  return {HEROES, RIVALES};
});
