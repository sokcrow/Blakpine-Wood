/* Deriva Negra — misiones secretas (empresa y personales) y su evaluación final. */
(function (g) {
  'use strict';
  const DN = g.DN = g.DN || {};

  // check(G, p) se evalúa al final; la supervivencia se exige aparte
  const MISSIONS = {
    senal:     { set: 'empresa', name: 'Señal de auxilio', text: 'Envía una señal de emergencia desde Comunicaciones (cualquiera puede enviarla).',
                 check: function (G) { return G.s.ship.signalSent; } },
    nido:      { set: 'empresa', name: 'Erradicar el nido', text: 'Destruye todos los huevos del nido o abate a la Matriarca.',
                 check: function (G) { return G.s.ship.eggs === 0 || G.s.ship.queenKilled; } },
    desvio:    { set: 'empresa', name: 'Desvío corporativo', text: 'La nave NO debe llegar a la Tierra (rumbo distinto, motores rotos o destruida).',
                 check: function (G) { return !G.shipReachesEarth(); } },
    purga:     { set: 'empresa', name: 'Protocolo de purga', text: 'La nave debe ser destruida (autodestrucción o explosión).',
                 check: function (G) { return G.s.ship.destroyed; } },
    cazador:   { set: 'empresa', name: 'Espécimen', text: 'Abate personalmente a un Acechador o a la Matriarca.',
                 check: function (G, p) { return p.kills && (p.kills.adult + p.kills.queen) > 0; } },
    datos:     { set: 'empresa', name: 'Datos del laboratorio', text: 'Realiza al menos un análisis en el Laboratorio.',
                 check: function (G, p) { return !!p.labAnalysis; } },

    venganza:  { set: 'personal', name: 'Cuentas pendientes', text: 'Tu objetivo no debe sobrevivir.', needsTarget: true,
                 check: function (G, p, m) { const t = G.player(m.target); return !t || !t.survived; } },
    tierra:    { set: 'personal', name: 'Volver a casa', text: 'La nave debe llegar a la Tierra.',
                 check: function (G) { return G.shipReachesEarth(); } },
    capsula:   { set: 'personal', name: 'Abandonar la nave', text: 'Sobrevive escapando en una cápsula.',
                 check: function (G, p) { return p.escaped; } },
    sueno:     { set: 'personal', name: 'Sueño profundo', text: 'Sobrevive dentro de una cápsula de hibernación.',
                 check: function (G, p) { return p.hibernated; } },
    limpio:    { set: 'personal', name: 'Sangre limpia', text: 'Termina sin larva y sin cartas de contaminación infectadas.',
                 check: function (G, p) { return !p.larva && !G.allCards(p).some(function (c) { return c.kind === 'contam' && c.infected; }); } }
  };

  function deal(G) {
    const solo = G.s.players.length === 1;
    const empresa = DN.Cards.shuffle(Object.keys(MISSIONS).filter(function (k) { return MISSIONS[k].set === 'empresa'; }), G.rand);
    let personal = Object.keys(MISSIONS).filter(function (k) { return MISSIONS[k].set === 'personal'; });
    if (solo) personal = personal.filter(function (k) { return !MISSIONS[k].needsTarget; });
    else personal.push('venganza'); // dos copias en partidas multijugador
    personal = DN.Cards.shuffle(personal, G.rand);
    G.s.players.forEach(function (p, i) {
      const a = { key: empresa[i % empresa.length] };
      const b = { key: personal[i % personal.length] };
      if (MISSIONS[b.key].needsTarget) {
        const others = G.s.players.filter(function (q) { return q.id !== p.id; });
        b.target = others[Math.floor(G.rand() * others.length)].id;
      }
      p.missionOptions = [a, b];
      p.mission = null;
    });
  }

  function describe(G, m) {
    if (!m) return null;
    const d = MISSIONS[m.key];
    let text = d.text;
    if (m.target) { const t = G.player(m.target); text = 'Tu objetivo, ' + (t ? t.name : '?') + ', no debe sobrevivir.'; }
    return { key: m.key, set: d.set, name: d.name, text: text, target: m.target || null };
  }

  DN.Missions = { MISSIONS: MISSIONS, deal: deal, describe: describe };
})(typeof window !== 'undefined' ? window : globalThis);
