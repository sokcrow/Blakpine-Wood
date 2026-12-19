/* Deriva Negra — combate de los tripulantes contra intrusos. */
(function (g) {
  'use strict';
  const DN = g.DN = g.DN || {};
  const I = function () { return DN.Intruders; };

  function roll(G, faces, kind) {
    const r = faces[Math.floor(G.rand() * faces.length)];
    G.fx('dice', { die: kind, face: r });
    return r;
  }

  // Disparo con arma: consume 1 bala y tira el dado de combate
  function shoot(G, p, it) {
    p.ammo -= 1;
    const face = roll(G, G.cfg.combatDie, 'combate');
    const name = I().TYPES[it.type].name;
    G.fx('shot', { room: p.room });
    if (face === 'fallo' || (face === 'pequeña' && it.type !== 'larva')) {
      G.log(G.pname(p) + ' dispara a ' + name + ' y falla (' + face + ').');
      return 'miss';
    }
    const dmg = face === 'doble' ? 2 : 1;
    G.log(G.pname(p) + ' dispara a ' + name + ': ¡' + (dmg === 2 ? 'impacto doble' : 'impacto') + '!');
    return I().damage(G, it, dmg, p);
  }

  function aimed(G, p, it) {
    p.ammo -= 1;
    G.fx('shot', { room: p.room });
    G.log(G.pname(p) + ' realiza un disparo certero contra ' + I().TYPES[it.type].name + '.');
    return I().damage(G, it, 1, p);
  }

  // Cuerpo a cuerpo: siempre contamina; si falla, herida grave
  function melee(G, p, it) {
    G.giveContamination(p);
    const knife = p.items.indexOf('cuchillo') !== -1;
    const faces = knife ? ['fallo', 'impacto', 'impacto', 'impacto', 'impacto', 'impacto'] : G.cfg.meleeDie;
    const face = roll(G, faces, 'cuerpo a cuerpo');
    const name = I().TYPES[it.type].name;
    if (face === 'fallo') {
      G.log(G.pname(p) + ' forcejea con ' + name + ' y falla.', { kind: 'danger' });
      if (p.status === 'active') G.woundSerious(p, 'Cuerpo a cuerpo');
      return 'miss';
    }
    G.log(G.pname(p) + ' golpea a ' + name + ' cuerpo a cuerpo.');
    return I().damage(G, it, 1, p);
  }

  DN.Combat = { shoot: shoot, aimed: aimed, melee: melee, roll: roll };
})(typeof window !== 'undefined' ? window : globalThis);
