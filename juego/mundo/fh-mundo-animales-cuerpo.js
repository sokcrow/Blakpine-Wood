/* Lumen · los animales de granja: cuerpo, pisada y gestos. La malla y los huesos vienen de tools/animales/esculpir.py.
 * Quien decide qué hace cada uno es fh-mundo-animales; aquí solo se ve. Un gesto es un grupo de canales (cuello, quijada, patas…) y los gestos se mezclan:
 * nada salta de una pose a otra. Los pies se clavan en el suelo y dan el paso cuando les toca, así que nunca patinan ni al girar en su lugar. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('../assets/vendor/three.min.js') : root.THREE, node ? require('./fh-mundo-animales-malla.js') : root.FHMundoAnimalesMalla));
  if (node) module.exports = api;
  root.FHMundoAnimalesCuerpo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE, MALLA) {
  'use strict';
  const {sin, cos, abs, min, max, hypot, atan2, asin, acos, sqrt, exp, PI, floor} = Math, TAU = PI * 2, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), sat = v => clamp(v), ease = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k, arc = (u, a, b) => u <= a || u >= b ? 0 : sin(PI * (u - a) / (b - a)), turn = (a, b) => atan2(sin(b - a), cos(b - a));
  function luck(text) { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ h >>> 15, h | 1); h ^= h + Math.imul(h ^ h >>> 7, h | 61); return ((h ^ h >>> 14) >>> 0) / 4294967296; }; }
  // ---- colores. Cada zona pintada es un número; cada animal trae su propio pelaje.
  const ZONES = ['pelo', 'mancha', 'mancha2', 'hocico', 'pezuna', 'cuerno', 'punta', 'ojo', 'brillo', 'oreja', 'mecha', 'ubre', 'cresta', 'pico', 'pata', 'cola', 'calceta'];
  const coat = (o, base) => ({...base, ...o}), COW = {hocico: '#c98f84', pezuna: '#4b3a33', cuerno: '#e2d3b1', punta: '#5b4a3e', ojo: '#1a1110', brillo: '#fff6e6', oreja: '#d79f92', ubre: '#e0a697'};
  const COATS = {
    vaca: [coat({pelo: '#f0e4cf', mancha: '#8e4a2b', mancha2: '#8e4a2b', calceta: '#f0e4cf', mecha: '#f4ead8'}, COW), coat({pelo: '#a8613a', mancha: '#8c4b2c', mancha2: '#f0e2ca', calceta: '#ead9bd', mecha: '#5b2f1f'}, COW), coat({pelo: '#efe9dd', mancha: '#3a3230', mancha2: '#efe9dd', calceta: '#efe9dd', mecha: '#3a3230'}, COW), coat({pelo: '#d2a670', mancha: '#c0905a', mancha2: '#ead3ac', calceta: '#f1e3c6', mecha: '#7a5233'}, COW)],
    toro: [coat({pelo: '#4c322a', calceta: '#33211d', mecha: '#241614', hocico: '#8b746b', oreja: '#6b4038', cuerno: '#dccba6', punta: '#2c2320'}, COW), coat({pelo: '#6d2f20', calceta: '#4c2018', mecha: '#35160f', hocico: '#b98a7c', oreja: '#a5614f'}, COW)],
    cerdo: [{pelo: '#e9a897', mancha: '#e9a897', mancha2: '#e9a897', hocico: '#d98376', pezuna: '#6b4a42', ojo: '#1a1110', brillo: '#fff6e6', oreja: '#cf7f72'}, {pelo: '#e6ab98', mancha: '#4a3936', mancha2: '#4a3936', hocico: '#d2877a', pezuna: '#4a3634', ojo: '#1a1110', brillo: '#fff6e6', oreja: '#a8655c'}, {pelo: '#8f5a41', mancha: '#8f5a41', mancha2: '#6f4331', hocico: '#b9786a', pezuna: '#3c2a26', ojo: '#1a1110', brillo: '#fff6e6', oreja: '#b37565'}],
    gallina: [['#b4592c', '#c9793a', '#8f4222', '#5a2b1c'], ['#f2ead8', '#f7f1e3', '#e2d5bd', '#cfc0a5'], ['#3b3532', '#8a5a34', '#2c2725', '#1f2a2a'], ['#d9a25a', '#e9be7c', '#c08742', '#6d4a2b'], ['#8b8580', '#a9a29a', '#736d69', '#4c4846']].map(([pelo, mancha, mancha2, cola]) => ({pelo, mancha, mancha2, cola, ojo: '#1a1110', brillo: '#fff6e6', cresta: '#c9372f', pico: '#e3a441', pata: '#dca04a'}))
  };
  /* Cómo anda cada especie: [metros por zancada, parte del tiempo en el suelo, cuánto levanta el pie] al paso y corriendo, y en qué momento entra cada pata.
   * Vaca y cerdo mueven la pata de atrás y luego la mano del mismo lado; al correr van por diagonales. */
  const CAST = {
    vaca: {walk: [1.12, .66, .085], run: [1.62, .46, .17], fast: 2.3, order: [.25, .75, 0, .5], dash: [.5, 0, 0, .5], big: 1, r: .56, lie: .455, nod: .055, bob: .012, roll: .022, heavy: 1, graze: [.045, 1.18], trough: [.50, .78], drink: [.36, .92]},
    toro: {walk: [1.20, .67, .085], run: [1.80, .45, .18], fast: 2.5, order: [.25, .75, 0, .5], dash: [.5, 0, 0, .5], big: 1.1, r: .62, lie: .490, nod: .048, bob: .015, roll: .030, heavy: 1.25, graze: [.045, 1.15], trough: [.50, .75], drink: [.36, .90]},
    cerdo: {walk: [.54, .60, .042], run: [.90, .42, .085], fast: 1.35, order: [.25, .75, 0, .5], dash: [.5, 0, 0, .5], big: .6, r: .32, lie: .185, nod: .050, bob: .008, roll: .030, heavy: .45, graze: [.030, .62], trough: [.13, .55], drink: [.13, .58]},
    gallina: {walk: [.27, .60, .034], run: [.52, .40, .060], fast: .75, order: [0, .5], dash: [0, .5], big: .24, r: .15, lie: .105, nod: 0, bob: .004, roll: .05, heavy: .05}
  };
  const SIDE = [-1, 1, -1, 1];

  /* ---- gestos: qué hace el cuerpo en cada cosa. t: segundos desde que empezó; u: 0 a 1 si dura un tiempo fijo (T).
   * nk, pk, hk: cuello, nuca y cabeza hacia abajo; ny, py, hy hacia un lado; jaw: abre la boca; mh: a qué altura va el hocico y mw cuánto manda eso; ha: inclinación de la cara ahí.
   * lie: echado, de 0 a 1; side: de costado; f0..f3: dobla cada pata; l0z… mueve cada pie. */
  const chew = (t, v = 1) => ({jaw: .10 * v * (.5 + .5 * sin(t * 7.6)), hr: .035 * v * sin(t * 7.6), hy: .012 * v * cos(t * 7.6)});
  const bite = (t, v = 1) => { const u = (t * 1.15) % 1; return {jaw: .22 * v * arc(u, .05, .5), hk: .10 * v * arc(u, .45, .9), nk: -.05 * v * arc(u, .5, .95), hy: .05 * v * sin(t * 1.9)}; };
  const big = {
    quieta: {loop: t => ({nk: .06 + .015 * sin(t * .7)})},
    rumia: {loop: t => { const u = (t % 9) / 9, swallow = arc(u, .90, 1); return {nk: .10 - .10 * swallow, ...(u < .90 ? chew(t) : {}), earP: .1}; }},
    pasta: {loop: (t, c) => { const sweep = sin(t * .55) * .34; return {mh: c.graze[0], mw: 1, ha: c.graze[1], ny: sweep * .6, py: sweep * .4, ...bite(t), l0z: .10, l1z: -.09}; }, soft: 1.1},
    come: {loop: (t, c) => { const u = (t % 5.5) / 5.5, up = arc(u, .66, 1); return {mh: c.trough[0] + .16 * up, mw: 1, ha: c.trough[1] - .2 * up, ...(u < .62 ? bite(t, 1.1) : chew(t, 1.3)), ny: .12 * sin(t * .8)}; }, soft: .8},
    bebe: {loop: (t, c) => { const u = (t % 7) / 7, up = arc(u, .80, 1), suck = (1 - ease(0, .2, up)) * (.5 + .5 * sin(t * 6.4)); return {mh: c.drink[0] + .17 * up, mw: 1, ha: c.drink[1] - .22 * up, jaw: .05 * suck + .05 * up, nk: -.02 * suck, pk: .025 * suck, earP: -.15 * suck}; }, soft: .9},
    echada: {loop: t => ({lie: 1, nk: .02, ...((t % 11) < 9.6 ? chew(t, .9) : {}), earP: .12}), soft: 2.6},
    duerme: {loop: (t, c, s) => ({lie: 1, ny: .95 * s, py: .85 * s, hy: .55 * s, nk: .42, pk: .18, hk: .30, lid: 1, earP: .35}), soft: 2.6},
    muge: {T: 2.6, at: u => { const k = ease(0, .22, u) * (1 - ease(.78, 1, u)); return {nk: -.34 * k, pk: -.12 * k, hk: -.34 * k, jaw: .36 * ease(.16, .30, u) * (1 - ease(.68, .82, u)) * (.9 + .1 * sin(u * 60)), ribs: .05 * arc(u, 0, .3) - .05 * arc(u, .3, .9), earP: .3 * k, tail: .12 * k}; }},
    lame: {T: 4.6, at: (u, t, s) => { const k = ease(0, .24, u) * (1 - ease(.80, 1, u)), lick = k * sin(t * 6.5); return {ny: 1.02 * k * s, py: .80 * k * s, hy: .50 * k * s, sy: .10 * k * s, nk: .12 * k, hk: .20 * k + .09 * lick, jaw: .12 * k * (.5 + .5 * sin(t * 6.5))}; }},
    sacude: {T: 1.3, at: (u, t) => { const k = arc(u, .05, .95); return {hr: .34 * k * sin(t * 21), nk: .10 * k, earP: .5 * k * sin(t * 21), jaw: .05 * k}; }},
    patea: {T: 1.1, at: (u, t, s) => { const k = arc(u, .1, .7), i = s < 0 ? 2 : 3; return {[`l${i}y`]: .17 * k, [`l${i}z`]: .12 * k, roll: -.02 * k * s}; }},
    rasca: {T: 3.2, at: (u, t, s) => { const k = ease(0, .25, u) * (1 - ease(.8, 1, u)), i = s < 0 ? 2 : 3; return {[`l${i}y`]: (.30 + .05 * sin(t * 15)) * k, [`l${i}z`]: .52 * k, [`l${i}x`]: .05 * s * k, ny: .85 * k * s, py: .75 * k * s, hy: .3 * k * s, nk: .40 * k, roll: -.05 * k * s}; }},
    escarba: {T: 1.5, at: (u, t, s) => { const i = s < 0 ? 0 : 1, up = arc(u, .02, .42), back = ease(.30, .62, u) * (1 - ease(.78, 1, u)), fw = ease(.02, .25, u) * (1 - ease(.30, .55, u)); return {[`l${i}y`]: .16 * up, [`l${i}z`]: .26 * fw - .30 * back, nk: .44, pk: .16, hk: .18, y: -.02 * up, roll: .03 * up * -s, tail: .15, dust: u > .32 && u < .62 ? 1 : 0}; }, soft: .35},
    encara: {loop: (t, c, s) => ({nk: .46 + .02 * sin(t * 1.6), pk: .20, hk: .24, hy: .10 * sin(t * .8), ny: .06 * sin(t * .8), earP: -.45, ribs: .03 * sin(t * 3.4), jaw: .03 * (.5 + .5 * sin(t * 3.4)), tail: .18}), soft: .6}
  };
  const pig = {
    quieta: {loop: t => ({nk: .10 + .02 * sin(t * .9), snout: .5 + .5 * sin(t * 9)})},
    rumia: {loop: t => ({nk: .22, hy: .16 * sin(t * 1.1), hk: .08 * sin(t * 2.3)})},
    pasta: {loop: (t, c) => { const u = (t % 2.1) / 2.1, push = arc(u, .1, .62), fling = arc(u, .60, .92); return {mh: c.graze[0] - .02 * push + .07 * fling, mw: 1, ha: c.graze[1] + .18 * push - .42 * fling, ny: .22 * sin(t * .7), py: .15 * sin(t * .7 + .4), z: .025 * push, hr: .08 * sin(t * 2.3), jaw: .08 * fling, earP: .15 * fling, dust: fling > .6 ? 1 : 0}; }, soft: .6},
    come: {loop: (t, c) => ({mh: c.trough[0] + .012 * sin(t * 9), mw: 1, ha: c.trough[1], jaw: .20 * (.5 + .5 * sin(t * 11)), ny: .16 * sin(t * 1.3), hr: .05 * sin(t * 5)}), soft: .5},
    bebe: {loop: (t, c) => ({mh: c.drink[0], mw: 1, ha: c.drink[1], jaw: .07 * (.5 + .5 * sin(t * 8)), nk: .02 * sin(t * 8)}), soft: .6},
    echada: {loop: t => ({lie: 1, nk: .16, hk: .10, earP: .1 * sin(t * .8)}), soft: 1.8},
    duerme: {loop: (t, c, s) => ({lie: 1, side: s, nk: .05, hk: -.05, lid: 1, ribs: .03 * sin(t * 1.5), l3z: .012 * max(0, sin(t * 6)) * max(0, sin(t * .5) - .8) * 20}), soft: 2.2},
    revuelca: {T: 7, at: (u, t) => { const k = ease(.0, .22, u) * (1 - ease(.80, 1, u)), r = sin(t * 2.3) * k; return {lie: k, side: .62 * k * (r > 0 ? 1 : -1) * ease(0, 1, abs(r)), ny: .25 * r, hk: -.15 * k, f0: 0, kick: k * (.5 + .5 * sin(t * 9)), dust: k > .8 && abs(r) > .7 ? 1 : 0}; }, soft: .5},
    sienta: {loop: t => ({sit: 1, nk: -.02 + .03 * sin(t * .6), hy: .12 * sin(t * .43)}), soft: 1.1},
    muge: {T: 1.2, at: (u, t) => { const k = arc(u, 0, 1); return {nk: -.12 * k, hk: -.16 * k, jaw: .24 * k * (.6 + .4 * sin(t * 26)), ribs: .03 * k * sin(t * 26)}; }},
    olfatea: {T: 2.8, at: (u, t) => { const k = ease(0, .2, u) * (1 - ease(.8, 1, u)); return {nk: -.16 * k, hk: -.20 * k + .05 * k * sin(t * 12), hy: .30 * k * sin(t * 1.4), ny: .1 * k * sin(t * 1.4), snout: k}; }},
    sacude: {T: 1.1, at: (u, t) => { const k = arc(u, .05, .95); return {hr: .30 * k * sin(t * 26), earP: .6 * k * sin(t * 26), roll: .05 * k * sin(t * 26 + 1)}; }},
    rasca: {T: 2.6, at: (u, t, s) => { const k = ease(0, .2, u) * (1 - ease(.82, 1, u)); return {roll: (.05 + .05 * sin(t * 9)) * k * s, x: .02 * sin(t * 9) * k, nk: -.05 * k, lid: k > .6 ? 1 : 0}; }}
  };
  const beat = x => { const q = sin(x); return q > 0 ? q : q * .75; }; // sube despacio y baja con golpe
  const peck = (t, rate) => { const n = floor(t * rate), u = t * rate - n, q = ((n * 7919) % 11) / 11; return q < .22 ? 0 : arc(u, .18, .62); };
  const hen = {
    quieta: {loop: t => ({crop: .0})},
    rumia: {loop: t => ({})},
    pasta: {loop: (t, c, s) => { const k = peck(t, 2.2); return {lean: .55 + .20 * k, nk: .62 + .55 * k, pk: .35 + .25 * k, hk: -.45 - .30 * k, jaw: .30 * arc((t * 2.2) % 1, .1, .5)}; }, soft: .22},
    come: {loop: t => { const k = peck(t, 2.9); return {lean: .55 + .20 * k, nk: .62 + .55 * k, pk: .35 + .25 * k, hk: -.45 - .30 * k, jaw: .32 * arc((t * 2.9) % 1, .1, .5)}; }, soft: .2},
    bebe: {loop: t => { const u = (t % 3.2) / 3.2, d = ease(0, .12, u) * (1 - ease(.26, .40, u)), up = ease(.38, .52, u) * (1 - ease(.84, 1, u)); return {lean: .42 * d - .10 * up, nk: .85 * d - .18 * up, pk: .45 * d - .20 * up, hk: -.40 * d - .62 * up, jaw: .22 * up * (.5 + .5 * sin(t * 16))}; }, soft: .25},
    escarba: {T: 2.5, at: (u, t, s) => { const a = arc(u, .02, .17), b = arc(u, .17, .32), c = arc(u, .32, .47), look = ease(.52, .64, u) * (1 - ease(.94, 1, u)), k = peck(t, 3); const rake = (v, w) => ({y: .030 * v, z: -.075 * v + .035 * w}); const A = rake(a + c, 0), B = rake(b, 0); return {lean: .10 + .52 * look, l0y: A.y, l0z: A.z, l1y: B.y, l1z: B.z, x: .010 * (b - a - c), nk: look * (.60 + .5 * k), pk: look * (.35 + .2 * k), hk: look * (-.42 - .3 * k), roll: .05 * (a + c - b), z: -.03 * look, dust: (a + b + c) > .5 ? 1 : 0}; }, soft: .18},
    echada: {loop: t => ({lie: 1, nk: -.02}), soft: .9},
    duerme: {loop: (t, c, s) => ({lie: 1, nk: -.55, pk: -.35, hk: 1.05, lid: 1, puff: .5 + .1 * sin(t * 1.3)}), soft: 1.6},
    revuelca: {T: 7.5, at: (u, t) => { const k = ease(0, .12, u) * (1 - ease(.86, .95, u)), b = (t % 1.9) / 1.9, fl = arc(b, .1, .55); return {lie: k, roll: .30 * k * sin(t * 1.65), wing: k * (.30 + .55 * fl * abs(sin(t * 19))), tip: .5 * k * fl, puff: k, nk: .22 * k, ny: .4 * k * sin(t * 1.65), lid: k > .8 && b > .7 ? 1 : 0, dust: k > .8 && fl > .4 ? 1 : 0}; }, soft: .5},
    acicala: {T: 4.2, at: (u, t, s) => { const k = ease(0, .18, u) * (1 - ease(.84, 1, u)), n = sin(t * 15) * k * (sin(t * 2.1) > -.2 ? 1 : 0); return {ny: 1.5 * k * s, py: .9 * k * s, hy: .5 * k * s, nk: .30 * k, pk: .25 * k, hk: .35 * k + .10 * n, jaw: .2 * abs(n), wing: .22 * k}; }},
/* Aletear: se para alta, saca el pecho, bate fuerte y remata sacudiéndose. */
    aletea: {T: 2.2, solo: 1, at: (u, t) => { const k = ease(.02, .16, u) * (1 - ease(.74, .88, u)), b = beat(t * 33), e = arc(u, .84, 1); return {lean: -.62 * k, nk: -.10 * k, hk: .30 * k, wing: k * (.75 + .95 * b), tip: k * (.55 - .75 * beat(t * 33 - .9)), y: k * (.016 + .010 * b), tailY: .25 * e * sin(t * 32), roll: .13 * e * sin(t * 32), puff: .8 * e}; }},
    /* Vuelito: se agacha, brinca a aletazos con las patas colgando y cae doblando las piernas. */
    vuela: {T: 1.5, solo: 1, at: (u, t) => { const d = arc(u, 0, .18), k = ease(.12, .22, u) * (1 - ease(.76, .90, u)), h = sin(PI * clamp((u - .15) / .65)), c = arc(u, .76, 1), b = beat(t * 40), y = .24 * max(0, h); return {y: y - .035 * d - .035 * c, l0y: max(0, y - .022), l1y: max(0, y - .030), l0z: -.030 * h, l1z: -.045 * h, lean: -.30 * k + .25 * d + .18 * c, nk: -.15 * k + .2 * c, wing: k * (.70 + 1.0 * b) + .3 * c, tip: k * (.55 - .8 * beat(t * 40 - .9)), dust: u > .78 && u < .84 ? 1 : 0}; }},
    /* Estirarse: un ala y la pata del mismo lado, despacio, hacia atrás. */
    estira: {T: 3, at: (u, t, s) => { const k = ease(.02, .34, u) * (1 - ease(.70, .96, u)), i = s < 0 ? 0 : 1; return {[s < 0 ? 'wl' : 'wr']: .62 * k, tl: .9 * k, [`l${i}y`]: .030 * k, [`l${i}z`]: -.085 * k, lean: .12 * k, roll: -.10 * k * s, nk: -.06 * k, tailY: .22 * k * s}; }, soft: .4},
    muge: {T: 1.3, at: (u, t) => { const k = arc(u, 0, 1); return {wing: .22 * k * (.6 + .4 * beat(t * 26)), lean: -.12 * k, nk: -.22 * k, hk: .05 * k, jaw: .55 * k * max(0, sin(u * PI * 7)), puff: .2 * k}; }},
    sacude: {T: 1, at: (u, t) => { const k = arc(u, 0, 1); return {roll: .16 * k * sin(t * 30), puff: k, tailY: .4 * k * sin(t * 30), wing: k * (.30 + .25 * beat(t * 30)), tip: .2 * k}; }}
  };
  const GESTURES = {vaca: big, toro: big, cerdo: pig, gallina: hen};
  // Lo que se les escapa estando quietos, con cuánta frecuencia. El resto lo manda la cabeza (fh-mundo-animales).
  const TICS = {vaca: {lame: 1, sacude: .8, patea: 1.2, rasca: .35, muge: .3}, toro: {sacude: 1, patea: .8, lame: .5, muge: .4}, cerdo: {sacude: .8, olfatea: 2, muge: 1.2, rasca: .8}, gallina: {acicala: .9, sacude: .7, aletea: 1.5, vuela: .45, estira: .8, muge: .5}};
  const TICABLE = new Set(['quieta', 'rumia', 'echada', 'sienta']);

  // ---- la malla de cada especie se descifra una vez y la comparten todos los suyos
  const bytes = s => typeof atob === 'function' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : new Uint8Array(Buffer.from(s, 'base64')), shared = new Map(), painted = new Map();
  function stock(kind) {
    if (shared.has(kind)) return shared.get(kind); const d = MALLA[kind], i16 = new Int16Array(bytes(d.p).buffer), pos = new Float32Array(i16.length), nrm = Float32Array.from(new Int8Array(bytes(d.o).buffer), v => v / 127), W = new Float32Array(d.n * 4), B = new Uint16Array(d.n * 4), b = bytes(d.b), w = bytes(d.w);
    for (let i = 0; i < pos.length; i++) pos[i] = i16[i] / 32767 * d.amp; for (let i = 0; i < d.n; i++) for (let j = 0; j < 3; j++) { B[i * 4 + j] = b[i * 3 + j]; W[i * 4 + j] = w[i * 3 + j] / 255; }
    const A = (a, n) => new THREE.BufferAttribute(a, n), o = {pos: A(pos, 3), normal: A(nrm, 3), ink: A(Float32Array.from(bytes(d.k), v => v / 255), 1), skinIndex: A(B, 4), skinWeight: A(W, 4), index: A(new Uint16Array(bytes(d.i).buffer), 1), zone: bytes(d.c), bones: d.huesos.map(([name, up, ...at]) => ({name, up, at})), n: d.n}; o.by = Object.fromEntries(o.bones.map((v, i) => [v.name, i])); shared.set(kind, o); return o;
  }
  function paint(kind, k, flat) {
    const key = kind + k + (flat ? 'f' : ''); if (painted.has(key)) return painted.get(key); const S = stock(kind), coat = COATS[kind][k % COATS[kind].length], C = ZONES.map(z => { const c = new THREE.Color(coat[z] || '#ffffff'); return flat ? c : c.convertSRGBToLinear(); }), a = new Float32Array(S.n * 3);
    for (let i = 0; i < S.n; i++) { const c = C[S.zone[i]]; let l = 1; if (flat) { const n = S.normal.array; l = n[i * 3] * .45 + n[i * 3 + 1] * .8 + n[i * 3 + 2] * .39 > 0 ? 1 : .72; } a[i * 3] = c.r * l; a[i * 3 + 1] = c.g * l; a[i * 3 + 2] = c.b * l; } const at = new THREE.BufferAttribute(a, 3); painted.set(key, at); return at;
  }
  const SKIN = 'mat4 fhS=skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ;fhNo=mat3(modelMatrix)*(fhS*vec4(normal,0.)).xyz;';
  // Uno por animal: así la luz de cada lugar lo tiñe a él solo. El programa de la tarjeta es el mismo para todos.
  function materials(flat) {
    if (flat) return {flat: new THREE.MeshBasicMaterial({vertexColors: true})};
    const skin = new THREE.MeshBasicMaterial({vertexColors: true, skinning: true}), ink = new THREE.MeshBasicMaterial({skinning: true, side: THREE.BackSide});
    skin.onBeforeCompile = s => { s.vertexShader = 'varying vec3 fhNo;\n' + s.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + SKIN); s.fragmentShader = 'varying vec3 fhNo;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat fhL=dot(normalize(fhNo),vec3(.45,.80,.39));diffuseColor.rgb*=mix(vec3(.60,.52,.60),vec3(1.),smoothstep(-.02,.03,fhL))*(1.+.16*smoothstep(.80,.84,fhL));'); }; skin.customProgramCacheKey = () => 'granja';
    ink.onBeforeCompile = s => { s.vertexShader = 'attribute float _ink;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position+normal*_ink*clamp(length((modelViewMatrix*(boneMatX*vec4(position,1.))).xyz)*.0018,.0035,.06);'); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vec3(.017,.010,.007);'); }; ink.customProgramCacheKey = () => 'granja-tinta';
    return {skin, ink, shade: new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, skinning: true})};
  }

  // ---- ángulos de una pata vista de lado: dos tramos que llegan a un punto; bend dice hacia dónde se dobla.
  const at2 = (a, b) => atan2(a[2] - b[2], a[1] - b[1]);
  /* Un animal. o: {kind, coat, seed, size, flat, floorAt(x, z) → altura}. step(dt, s) con s: {x, z, yaw, act, seen: {far, turn}, far: metros a la cámara, tired}. */
  function create(o) {
    const kind = o.kind, c = CAST[kind], S = stock(kind), N = S.bones.length, r = luck(o.seed ?? kind), flat = !!o.flat, hens = kind === 'gallina', legs = hens ? [0, 1] : [0, 1, 2, 3], size = o.size || 1, G = GESTURES[kind], floorAt = o.floorAt || (() => 0);
    const group = new THREE.Group(); group.scale.setScalar(size); const bones = S.bones.map(b => { const n = new THREE.Bone(); n.name = b.name; return n; }), rest = S.bones.map(b => b.at); S.bones.forEach((b, i) => { const up = b.up >= 0 ? rest[b.up] : [0, 0, 0]; bones[i].position.set(b.at[0] - up[0], b.at[1] - up[1], b.at[2] - up[2]); (b.up >= 0 ? bones[b.up] : group).add(bones[i]); }); const I = S.by, home = bones.map(b => b.position.clone());
    group.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(bones, rest.map(p => new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]))), M = materials(flat), geo = new THREE.BufferGeometry(); geo.setIndex(S.index); geo.setAttribute('normal', S.normal); geo.setAttribute('color', paint(kind, o.coat || 0, flat)); let mesh, rim = null, soft = null;
    if (flat) { soft = new THREE.BufferAttribute(new Float32Array(S.pos.array), 3); soft.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', soft); mesh = new THREE.Mesh(geo, M.flat); mesh.onBeforeRender = () => {}; }
    else { geo.setAttribute('position', S.pos); geo.setAttribute('_ink', S.ink); geo.setAttribute('skinIndex', S.skinIndex); geo.setAttribute('skinWeight', S.skinWeight); const eye = new THREE.Matrix4(); mesh = new THREE.SkinnedMesh(geo, M.skin); mesh.bind(skeleton, eye); mesh.bindMode = 'detached'; mesh.bindMatrixInverse.identity(); mesh.customDepthMaterial = M.shade; mesh.castShadow = true; rim = new THREE.SkinnedMesh(geo, M.ink); rim.bind(skeleton, eye); rim.bindMode = 'detached'; rim.bindMatrixInverse.identity(); rim.frustumCulled = false; }
    /* La malla sale en coordenadas del mundo (los huesos ya traen la posición), así que cuelga sin moverse. */
    mesh.frustumCulled = false; const node = new THREE.Group(); node.add(group, mesh); if (rim) node.add(rim); mesh.matrixAutoUpdate = false; if (rim) rim.matrixAutoUpdate = false;
    // medidas de las patas
    const LEG = legs.map(i => { const e = i % 2 ? 'R' : 'L', front = !hens && i < 2, n = front ? ['FUp', 'FLow', 'FHoof'] : hens || i > 1 ? ['Thigh', 'Shin', 'Cannon', 'Hoof'] : [], id = n.map(k => I[k + e]), p = id.map(k => rest[k]), a = front ? 0 : 1, l1 = hypot(p[a + 1][1] - p[a][1], p[a + 1][2] - p[a][2]), l2 = hypot(p[a + 2][1] - p[a + 1][1], p[a + 2][2] - p[a + 1][2]); return {i, e, front, id, p, a, l1, l2, r1: at2(p[a], p[a + 1]), r2: at2(p[a + 1], p[a + 2]), foot: p[a + 2], toes: I['Toes' + e], x: 0, z: 0, y: 0, up: false, u: 0, fx: 0, fz: 0, set: false}; });
    const hipZ = hens ? 0 : rest[I.ThighL][2], armZ = hens ? 0 : rest[I.FUpL][2], long = hens ? .1 : armZ - hipZ;
    const live = [], P = {}, me = {kind, node, group, mesh, rim, act: 'quieta', speed: 0, dust: 0, size, stride: 0, run: 0, get doing() { return tic?.name || me.act; }, gestures: Object.keys(G), eyes: [0, 0, 0]};
    let t = r() * 30, dist = r(), px = null, pz = 0, pyaw = 0, vx = 0, vz = 0, vyaw = 0, tic = null, wait = 2 + r() * 8, lid = 0, blink = r() * 4, lastTic = '', lx = 0, ly = 0, tx = 0, ty = 0, tv = 0, swat = 2 + r() * 6, swing = 0, side = r() < .5 ? -1 : 1, age = 0, gy = null, tilt = 0, hold = 0, due = 0, painted_ = 0; const ears = [0, 1].map(() => ({x: 0, y: 0, X: 0, Y: 0, t: r() * 2})), pace = .88 + r() * .24;
    const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), v2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), rot = (name, x, y = 0, z = 0) => { const b = bones[I[name]]; if (b) b.quaternion.setFromEuler(eu.set(x, y, z, 'YXZ')); };
    // Qué gesto manda ahora. Los de duración fija se montan sobre el de fondo y se van solos.
    function gesture(name, once) { const g = G[name] || G.quieta; if (!once) { const top = live.find(l => !l.once && !l.out); if (top?.name === name) return; for (const l of live) if (!l.once) { l.out = true; l.fade = g.soft || .5; } const old = live.find(l => l.name === name && !l.once); if (old) { old.out = false; old.side = r() < .5 ? -1 : 1; return; } live.push({name, g, t: g.T ? 0 : r() * 40, w: live.length ? 0 : 1, soft: g.soft || .5, side: r() < .5 ? -1 : 1}); } else { const l = {name, g, t: 0, w: 1, once: true, side: r() < .5 ? -1 : 1, soft: g.soft || .3}; live.push(l); tic = l; } }
    /* Corta lo que esté haciendo de una vez, sin salto, para pedirle otra cosa. */
    me.calm = () => { if (tic) { tic.out = true; tic = null; } };
    me.play = name => { const g = G[name]; if (!g) return false; if (g.T) { if (tic) return false; gesture(name, true); } else { me.act = name; gesture(name); } return true; };
    function mixup(dt) {
      for (const k in P) P[k] = 0; let sum = 0, mhw = 0;
      for (let i = live.length - 1; i >= 0; i--) { const l = live[i]; l.t += dt; if (l.once) { if (l.out) l.w -= dt / .25; if (l.t >= l.g.T || l.w <= 0) { live.splice(i, 1); if (tic === l) tic = null; continue; } } else { l.w = clamp(l.w + (l.out ? -dt / (l.fade || l.soft) : dt / l.soft)); if (l.out && l.w <= 0) { live.splice(i, 1); continue; } sum += l.k = l.w * l.w * (3 - 2 * l.w); } }
      // Un gesto de cuerpo entero (solo) calla lo de fondo mientras dura: nadie aletea con el pico en el suelo.
      const mute = tic?.g.solo ? ease(0, .12, tic.t / tic.g.T) * (1 - ease(.88, 1, tic.t / tic.g.T)) : 0; for (const l of live) { const p = l.once ? l.g.at(l.t / l.g.T, l.t, l.side) : l.g.loop ? l.g.loop(l.t * pace, c, l.side) : l.g.at((l.t / l.g.T) % 1, l.t, l.side), w = l.once ? l.w : l.k / max(sum, 1e-6) * (1 - mute); for (const k in p) if (k === 'mh' || k === 'ha') P[k] = (P[k] || 0) + p[k] * w * (p.mw ?? 1); else P[k] = (P[k] || 0) + p[k] * w; } if (P.mw > .001) { P.mh /= P.mw; P.ha /= P.mw; } return P;
    }
    /* Pisada: cada pie está clavado en un punto del mundo. Le toca levantarse según lo andado y cae adelante, donde va a quedar el cuerpo. */
    function steps(dt, s, v_, spin) {
      const run = ease(c.fast * .6, c.fast, v_), cyc = mix(c.walk[0], c.run[0], run) * size * mix(.62, 1, sat(v_ / (c.walk[0] * .5))), duty = mix(c.walk[1], c.run[1], run), H = mix(c.walk[2], c.run[2], run) * size, sn = sin(s.yaw), cs = cos(s.yaw), go = v_ + abs(spin) * c.r * .55; me.run = run; me.stride += ((go > .03 ? 1 : 0) - me.stride) * min(1, dt * 5); dist += go * dt / cyc; const dur = clamp((1 - duty) * cyc / max(go, .02), hens ? .10 : .20, hens ? .26 : .62); let busy = 0; for (const L of LEG) if (L.up) busy++;
      for (const L of LEG) {
        const off = mix(c.order[L.i], c.dash[L.i], run > .5 ? 1 : 0), ph = ((dist + off) % 1 + 1) % 1, hx = L.foot[0] * size, hz = L.foot[2] * size, rx = s.x + hx * cs + hz * sn, rz = s.z - hx * sn + hz * cs;
        if (!L.set) { L.x = rx; L.z = rz; L.set = true; L.up = false; } const ex = rx - L.x, ez = rz - L.z, gap = hypot(ex, ez), far = (hens ? .10 : .42 * c.big) * size;
        if (!L.up) { const go_ = go > .03 && ph > duty && !(L.ph > duty) || gap > far && busy < LEG.length / 2 || go <= .03 && gap > (hens ? .018 : .05 * c.big) * size && !busy; if (go_) { L.up = true; L.u = 0; L.fx = L.x; L.fz = L.z; busy++; } } L.ph = ph;
        if (L.up) { const d = go > .03 ? dur : hens ? .18 : .34; L.u = min(1, L.u + dt / d); const lead = go > .03 ? (1 - L.u) * d + duty * cyc / max(go, .05) / 2 : 0, cap = min(1, far * 1.5 / max(.001, v_ * lead)), yaw = s.yaw + spin * min(lead, .5), nx = s.x + vx * lead * cap + hx * cos(yaw) + hz * sin(yaw), nz = s.z + vz * lead * cap - hx * sin(yaw) + hz * cos(yaw), k = ease(0, 1, L.u); L.x = mix(L.fx, nx, k); L.z = mix(L.fz, nz, k); L.lift = H * sin(PI * L.u ** .8) * (go > .03 ? 1 : .5); if (L.u >= 1) { L.up = false; L.lift = 0; } } else L.lift = 0; L.y = floorAt(L.x, L.z);
      }
    }
    // Lleva el pie de una pata a su lugar. fold: cuánto manda la pose doblada.
    function leg(L, f, fs, kick) {
      const top = bones[L.id[L.a]], first = bones[L.id[0]], parent = first.parent, inv = m4.copy(parent.matrixWorld).invert(); v.set(L.x, L.y, L.z).applyMatrix4(m4.copy(group.matrixWorld).invert()); v.y += L.lift / size; v.x += (P[`l${L.i}x`] || 0) * (L.e === 'L' ? 1 : 1); v.y += P[`l${L.i}y`] || 0; v.z += P[`l${L.i}z`] || 0; const foot = v, air = L.lift / size + (P[`l${L.i}y`] || 0);
      // la pezuña pisa plana; el menudillo va justo encima
      const roll = L.up ? .55 * sin(PI * min(1, L.u * 1.35)) * (1 - ease(.75, 1, L.u)) : 0, hoofTilt = (L.up ? roll + .25 * air / (.1 * c.big) * (1 - L.u) : 0) + min(.9, 3.2 * (P[`l${L.i}y`] || 0) / c.big), pastern = L.p[L.a + 2], drop = pastern[1]; foot.y += drop; foot.z += pastern[2] - L.foot[2] + drop * sin(hoofTilt) * .5;
      const ground = group.matrixWorld, up = v2.setFromMatrixPosition(first.matrixWorld).applyMatrix4(m4.copy(ground).invert()); let hx = up.x, hy = up.y, hz = up.z; const lean = atan2(foot.x - hx, hy - foot.y), dy = hypot(hy - foot.y, foot.x - hx) * (hy > foot.y ? 1 : -1); let ty_ = -dy, tz = foot.z - hz;
      // muslo: acompaña un poco y luego resuelven los otros dos tramos
      let a0 = 0, oy = 0, oz = 0; if (L.a) { const rz = pastern[2] - L.p[0][2], ry = pastern[1] - L.p[0][1], sw = atan2(tz, dy) - atan2(rz, -ry), sq = sat(1 - hypot(ty_, tz) / hypot(rz, ry)); a0 = -sw * .55 - sq * (hens ? 1.1 : 1.0); const k = cos(a0), s_ = sin(a0), py = L.p[1][1] - L.p[0][1], pz_ = L.p[1][2] - L.p[0][2]; oy = py * k - pz_ * s_; oz = py * s_ + pz_ * k; }
      const gy_ = ty_ - oy, gz = tz - oz, D = clamp(hypot(gy_, gz), abs(L.l1 - L.l2) + .002, (L.l1 + L.l2) * .9995), A = acos(clamp((L.l1 * L.l1 + D * D - L.l2 * L.l2) / (2 * L.l1 * D), -1, 1)), base = atan2(-gz, -gy_), sgn = L.front ? -1 : 1, d1 = base + sgn * A; const ky = -cos(d1) * L.l1, kz = -sin(d1) * L.l1, d2 = atan2(-(gz - kz), -(gy_ - ky)); let a1 = turn(L.r1, d1), a2 = turn(L.r2, d2), a3 = hoofTilt;
      if (f || fs) { const F = L.front ? [-1.12, 1.62, 1.95] : hens ? [a0, a1, a2] : kind === 'cerdo' ? [-.55, -.10 + .4, -1.35, -1.2] : [-.42, -.02 + .46, -1.52, -1.35], Z = L.front ? [-.25 - .35 * kick, -.10 - .2 * kick, .1] : [-.15, -.30 + .3 * kick, .0, .1], b = L.front ? [0, 1, 2] : [0, 1, 2, 3], g = 1 - f - abs(fs), full = L.front ? [a1, a2, a3] : [a0, a1, a2, a3]; const out = b.map(i => full[i] * g + F[i] * f + Z[i] * abs(fs)); if (L.front) [a1, a2, a3] = out; else [a0, a1, a2, a3] = out; }
      const side_ = (1 - f) * (1 - abs(fs)) * lean + f * (L.front ? .0 : .20 * (L.e === 'R' ? 1 : -1)), body = q2.setFromRotationMatrix(m4.extractRotation(parent.matrixWorld)).premultiply(gq), set = (b, x, z) => { q.setFromEuler(eu.set(x, 0, z, 'ZXY')); return q; };
      // giros: el primero respecto al cuerpo; los demás, respecto al anterior
      let prev = body.clone(), list = L.front ? [a1, a2, a3] : [a0, a1, a2, a3]; const level = f + abs(fs); list.forEach((a, i) => { const b = bones[L.id[i]]; if (!b) return; if (hens && i === 3) return; const abs_ = set(b, a, i === list.length - 1 ? side_ * (1 - ease(0, .5, air / .1)) * .2 : side_).clone(); if (level) { const withBody = bodyQ.clone().multiply(abs_); abs_.slerp(withBody, sat(level)); } b.quaternion.copy(prev).invert().multiply(abs_); prev = abs_; });
      if (hens) { const b = bones[L.id[3]], curl = sat(air / .03) * (L.up ? 1 - ease(.6, 1, L.u) : 1); const abs_ = q.setFromEuler(eu.set(curl * .9, 0, 0)).clone(); b.quaternion.copy(prev).invert().multiply(abs_); if (L.toes) bones[L.toes].quaternion.setFromEuler(eu.set(curl * .6, 0, 0)); }
    }
    const gq = new THREE.Quaternion(), bodyQ = new THREE.Quaternion();
    me.step = (dt, s) => {
      dt = clamp(dt, 0, .25); age += dt; due += dt; const every = s.far > 42 ? .2 : s.far > 26 ? .07 : s.far > 14 ? .03 : 0; if (due < every && px !== null) return; dt = min(due, .25); due = 0; t += dt;
      if (px === null || hypot(s.x - px, s.z - pz) > 2.5) { px = s.x; pz = s.z; pyaw = s.yaw; vx = vz = 0; for (const L of LEG) L.set = false; gy = null; } const k = dt > 0 ? 1 - exp(-dt * 14) : 0, ivx = dt > 0 ? (s.x - px) / dt : 0, ivz = dt > 0 ? (s.z - pz) / dt : 0; vx += (ivx - vx) * k; vz += (ivz - vz) * k; const spin = dt > 0 ? turn(pyaw, s.yaw) / dt : 0; vyaw += (spin - vyaw) * k; const oldSpeed = me.speed; me.speed = hypot(vx, vz); px = s.x; pz = s.z; pyaw = s.yaw; const moving = me.speed > .05;
      if (s.act !== me.act || !live.length) { me.act = s.act || 'quieta'; gesture(G[me.act] && !G[me.act].T ? me.act : 'quieta'); if (G[me.act]?.T && !tic) gesture(me.act, true); } else if (G[me.act]?.T && !tic && s.again !== false) gesture(me.act, true);
      // tics: nunca dos animales a la vez, porque cada quien trae su propia suerte
      if (moving) { wait = max(wait, 1.5); if (tic && !['muge', 'encara', 'vuela', 'aletea'].includes(tic.name)) { tic.t = max(tic.t, tic.g.T * .8); } } else if (!tic && (TICABLE.has(me.act) || hens && me.act === 'pasta') && (wait -= dt) <= 0) { const T = TICS[kind], calm = me.act === 'echada' ? ['muge', 'sacude', 'acicala', 'olfatea'] : null, names = Object.keys(T).filter(n => n !== lastTic && (!calm || calm.includes(n))); let u = r() * names.reduce((a, n) => a + T[n], 0); const pick = names.find(n => (u -= T[n]) <= 0) || names[0]; if (pick) { lastTic = pick; gesture(pick, true); me.said = pick === 'muge'; } wait = hens ? 3 + r() * 8 : 5 + r() * 14; }
      mixup(dt); const g = P, lie = g.lie || 0, sit = g.sit || 0, sd = g.side || 0; me.dust = g.dust || 0;
      steps(dt, s, me.speed, vyaw);
      // suelo: altura media y pendiente bajo el cuerpo
      const sn = sin(s.yaw), cs = cos(s.yaw), a = floorAt(s.x + sn * armZ * size, s.z + cs * armZ * size), b = hens ? a : floorAt(s.x + sn * hipZ * size, s.z + cs * hipZ * size), slope = hens ? 0 : atan2(a - b, long * size), y0 = s.y ?? (hens ? a : mix(b, a, -hipZ / long)); gy = gy === null ? y0 : gy + (y0 - gy) * (1 - exp(-dt * 12)); tilt += (slope - tilt) * (1 - exp(-dt * 7)); group.position.set(s.x, gy, s.z); group.rotation.set(0, s.yaw, 0); gq.setFromEuler(eu.set(0, -s.yaw, 0));
      const walk = me.stride * sat(me.speed / (c.walk[0] * .35)), run = me.run, ph = dist * TAU, sf = hens ? lie : ease(0, .55, lie), sh = hens ? lie : ease(.42, 1, lie), accel = clamp((me.speed - oldSpeed) / max(dt, .01), -4, 4); hold += (accel - hold) * (1 - exp(-dt * 5));
      // tronco
      const D = c.lie, df = D * sf, dh = D * sh + (sit ? (rest[I.ThighL][1] - .15) * .78 * sit : 0), pitch0 = hens ? (g.lean || 0) : atan2(df - dh, long), wob = sin(t * .83) * .5 + sin(t * 1.37 + 2) * .5, bob = walk * (c.bob * cos(ph * 2) * (1 + run) - c.bob * .6) + run * (hens ? .008 : .035 * c.big) * sin(ph * (hens ? 2 : 1) * 1), rollW = walk * c.roll * sin(ph) * (1 - run * .5);
      const breath = sin(t * (kind === 'gallina' ? 3.1 : kind === 'cerdo' ? 2.1 : 1.5) * (1 + 1.2 * run + (s.tired || 0) * .6)), pel = bones[I.Pelvis], along = hens ? 0 : -rest[I.Pelvis][2] + hipZ;
      pel.position.set((g.x || 0) + walk * c.roll * .5 * sin(ph) * c.big + (sd ? 0 : 0), rest[I.Pelvis][1] - (hens ? df : dh) + bob + (g.y || 0) - tilt * 0, rest[I.Pelvis][2] + (g.z || 0) - (sd ? 0 : 0)); if (!hens) pel.position.y += sin(-tilt) * 0;
      const rollAll = (g.roll || 0) + rollW + sd * 1.36 + (kind === 'vaca' || kind === 'toro' ? .09 * sh * side : 0); if (sd) pel.position.y = mix(pel.position.y, .235, abs(sd)); rot('Pelvis', pitch0 - tilt - hold * .012 * (hens ? 3 : 1) + run * .05 * sin(ph) * (hens ? 0 : 1) + (sit ? -.0 : 0), walk * .035 * sin(ph) * (1 - run) + clamp(vyaw, -1, 1) * -.02, rollAll);
      if (!hens) { rot('Spine', (g.sp || 0) - run * .09 * sin(ph + .6) + breath * .004, (g.sy || 0) + clamp(vyaw, -1.4, 1.4) * .09 - walk * .03 * sin(ph), -rollW * .8); } const puff = g.puff || 0, br = breath * (hens ? .018 : .012) + (g.ribs || 0); if (bones[I.Ribs]) bones[I.Ribs].scale.set(1 + br * 2 + puff * .16, 1 + br * .8 + puff * .10, 1 + puff * .05);
      // mirada: voltea hacia quien se acerca, con la cabeza y no con el cuerpo
      const sees = s.seen && !lie * 1 + (lie && s.seen ? 1 : 0) && s.seen.far < (hens ? 3.5 : 7) && abs(s.seen.turn) < 2 && !(g.mw > .4) && !(g.lid > .5), want = sees ? clamp(s.seen.turn, -1.15, 1.15) : 0; lx += (want - lx) * (1 - exp(-dt * (hens ? 9 : 2.8))); const nod = walk * c.nod * sin(ph * 2 + .7) * (1 - run * .4), turnY = lx + clamp(vyaw, -1.2, 1.2) * .22 + (moving ? 0 : .03 * wob);
      let nk = (g.nk || 0) + nod + tilt * .5 + breath * .006 - pitch0 * (hens ? 1 : .75) + run * (hens ? .35 : .10), pk = (g.pk || 0) - nod * .3, hk = (g.hk || 0) - nod * .5 - pitch0 * (hens ? 0 : .25) - run * (hens ? .25 : .12), ny = (g.ny || 0) + turnY * .38, py = (g.py || 0) + turnY * .32, hy = (g.hy || 0) + turnY * .30;
      if (hens) { /* la cabeza se queda quieta en el aire mientras el cuerpo avanza, y luego sale de golpe hacia adelante */ const u = ((dist * 2) % 1 + 1) % 1, hz = u < .68 ? 1 - 2 * u / .68 : -1 + 2 * ease(.68, 1, u), A = walk * .30 * (1 - run * .7); nk += A * hz; pk -= A * .25 * hz; hk -= A * .75 * hz; /* mira con un ojo y luego con el otro */ if (!moving && !(g.lid > .3) && !(abs(g.lean || 0) > .3)) { if ((ty -= dt) <= 0) { ty = .5 + r() * 2.2; tx = (r() - .5) * 1.7; tv = (r() - .5) * .35; } } else { tx *= .9; tv *= .9; } const f = 1 - exp(-dt * 22); swing += (tx - swing) * f; tilt_ += (tv - tilt_) * f; py += swing * .35; hy += swing * .65; hk += tilt_; }
      rot('Neck', nk, ny, 0); rot('Poll', pk, py, 0); rot('Head', hk, hy, (g.hr || 0) + lx * .06 + wob * .01); group.updateMatrixWorld(true);
      // Si el gesto pide el hocico a cierta altura, el cuello baja lo que haga falta y, si no alcanza, se inclina el pecho.
      if (g.mw > .01) reach(g, s, nk, pk, ny, py, hy);
      rot('Jaw', g.jaw || 0);
      // orejas, párpados y cola
      if (!hens) ears.forEach((e, i) => { e.t -= dt; if (e.t <= 0) { const u = r(); e.t = u < .28 ? .08 + r() * .1 : .6 + r() * 3.2; e.X = u < .28 ? -.5 : r() * .3 - .15; e.Y = r() * .7 - .25; } const w = 1 - exp(-dt * (e.X < -.4 ? 28 : 10)); e.x += (e.X - e.x) * w; e.y += (e.Y - e.y) * w; const m = i ? 1 : -1; rot(i ? 'EarR' : 'EarL', (g.earP || 0) * .6 + e.x * .6 + run * .25, (e.y + (sees ? -.25 : 0)) * m * .7, -((g.earP || 0) * .5 + e.x * .5 + walk * .06 * sin(ph * 2)) * m); });
      blink -= dt; if (blink < -.13) blink = r() < .2 ? .14 : 1.4 + r() * 4; const want_ = max(g.lid > .5 ? 1 : 0, blink < 0 ? 1 : 0); lid += (want_ - lid) * min(1, dt * 26); for (const [n, m] of [['LidL', -1], ['LidR', 1]]) { const bn = bones[I[n]]; if (bn) bn.position.x = home[I[n]].x + m * lid * (hens ? .0115 : .046 * (kind === 'cerdo' ? .58 : 1)); }
      if (hens) { rot('Tail0', -(g.lean || 0) * .25 - .1 * walk * sin(ph * 2) - (lie ? .15 : 0), (g.tailY || 0) + .03 * wob, 0); const fl_ = max(run * (.45 + .55 * (s.fear || 0)), s.flap || 0), run_ = fl_ * (.55 + .60 * beat(t * 32)), w0 = g.wing || 0; for (const [e, m, one] of [['L', -1, g.wl], ['R', 1, g.wr]]) { const w = w0 + (one || 0); rot('Wing' + e, -.1 * w, -m * .62 * min(1.3, w + run_), m * (w + run_) * 1.0); { const k = 1 + .38 * min(1, w + run_); bones[I['Wing' + e]].scale.set(1, 1 + (k - 1) * .6, k); } rot('Tip' + e, 0, -m * .45 * min(1.2, w + run_), m * ((g.tip || 0) + (one ? g.tl || 0 : 0) + fl_ * (.3 - .4 * beat(t * 32 - .9))) * .6); } }
      else { /* la cola cuelga y se mece; cada tanto espanta una mosca */ swat -= dt; if (swat <= 0) { swat = (me.act === 'duerme' ? 20 : 4) + r() * 9; tv = 1.1; ty = r() < .5 ? -1 : 1; } tv = max(0, tv - dt); const fl = tv > 0 ? arc(1 - tv / 1.1, 0, 1) * sin(tv * 11) * ty : 0, base = (g.tail || 0) + run * .55 + .02 * wob; if (kind === 'cerdo') { rot('Tail0', -.2 * run, .5 * sin(t * (6 + 5 * run)) * (.2 + sat(tv) + walk * .5), 0); rot('Tail1', 0, .3 * sin(t * 6 + 1) * (.2 + sat(tv)), 0); } else for (let i = 0; i < 4; i++) rot('Tail' + i, (i ? -.25 : 1) * base + (i ? .02 * sin(t * 1.1 + i) : 0), 0, fl * [.30, .55, .65, .5][i] + walk * .05 * sin(ph - i * .7) - rollAll * (i === 0 ? .8 : 0) - sd * 0); if (lie > .5 && kind !== 'cerdo') rot('Tail1', .10, 0, 1.3 * side * lie); }
      bodyQ.setFromRotationMatrix(m4.extractRotation(pel.matrixWorld)).premultiply(gq); pel.updateMatrixWorld(true);
      // echado: las manos se doblan primero; al levantarse, primero sube la grupa
      for (const L of LEG) leg(L, hens ? 0 : (L.front ? ease(.45, 1, sf) : max(ease(.5, 1, sh), ease(.6, 1, sit))) * (1 - abs(sd)), hens ? 0 : sd * ease(.5, 1, lie), g.kick || 0);
      group.updateMatrixWorld(true); v.setFromMatrixPosition(bones[I.Head].matrixWorld); me.eyes = [v.x, v.y, v.z];
      if (flat && (painted_ += dt) > .08) { painted_ = 0; bake(); } if (rim) { const near = s.far < 34; if (rim.visible !== near) rim.visible = near; }
    };
    let tilt_ = 0, sink = 0, yield_ = 1;
    function reach(g, s, nk, pk, ny, py, hy) {
      const w = g.mw, N = bones[I.Neck], H = bones[I.Head], tip = [0, c.tip ??= tipOf(), 0]; v.setFromMatrixPosition(N.matrixWorld); const fx_ = s.x + sin(s.yaw + ny + py) * (armZ + .55 * c.big) * size, fz_ = s.z + cos(s.yaw + ny + py) * (armZ + .55 * c.big) * size, wet = o.water?.(fx_, fz_), dry = floorAt(fx_, fz_), river = wet > dry - .05, fy = river ? wet : dry, mh = river ? .03 : g.mh, ny0 = (v.y - fy) / size, len = hypot(rest[I.Head][1] - rest[I.Neck][1], rest[I.Head][2] - rest[I.Neck][2]), up0 = atan2(rest[I.Head][1] - rest[I.Neck][1], rest[I.Head][2] - rest[I.Neck][2]), face = c.face, a0 = atan2(face[0], face[1]), fl = hypot(...face), head = g.ha + (g.hk || 0), muzzle = fl * sin(a0 - head), base = mh - muzzle, give = clamp((ny0 - base) / (len * .93), 1, 1.5), sn = clamp((base - ny0) / (len * give), -.93, .99), need = asin(sn), miss = base - ny0 - len * give * sn, abs_ = up0 - need;
      sink += (min(0, miss) - sink) * .25; /* al bajar la cabeza el cuello da de sí un poco, como en la vida real */ yield_ += (1 + (give - 1) * w - yield_) * .25; for (const n of ['Poll', 'Head']) bones[I[n]].position.copy(home[I[n]]).multiplyScalar(yield_); const P0 = eu.setFromQuaternion(q.setFromRotationMatrix(m4.extractRotation(N.parent.matrixWorld)).premultiply(gq), 'YXZ').x; rot('Neck', mix(nk, abs_ - P0 - pk * .5 + (g.nk || 0), w), ny, 0); rot('Poll', pk, py, 0); rot('Head', mix(g.hk || 0, head - abs_ - pk * .5, w), hy, g.hr || 0);
      if (sink < -.005) { const sp = bones[I.Spine], x = atan2(-sink, long * .9) * w; sp.quaternion.multiply(q.setFromEuler(eu.set(x, 0, 0))); N.quaternion.premultiply(q.setFromEuler(eu.set(-x * .6, 0, 0))); } group.updateMatrixWorld(true);
    }
    function tipOf() { const H = rest[I.Head], p = S.pos.array; let z = -9, y = 0; for (let i = 0; i < S.n; i++) if (p[i * 3 + 2] > z) { z = p[i * 3 + 2]; y = p[i * 3 + 1]; } c.face = [y - .03 * c.big - H[1], z - H[2]]; return 1; }
    // Vista sencilla, sin tarjeta gráfica: la piel se calcula aquí.
    const mats = flat ? bones.map(() => new THREE.Matrix4()) : null; function bake() { bones.forEach((b, i) => mats[i].multiplyMatrices(b.matrixWorld, skeleton.boneInverses[i])); const p = S.pos.array, si = S.skinIndex.array, sw = S.skinWeight.array, o_ = soft.array; for (let i = 0; i < S.n; i++) { let x = 0, y = 0, z = 0; const a = p[i * 3], b = p[i * 3 + 1], d = p[i * 3 + 2]; for (let j = 0; j < 3; j++) { const w = sw[i * 4 + j]; if (!w) continue; const e = mats[si[i * 4 + j]].elements; x += w * (e[0] * a + e[4] * b + e[8] * d + e[12]); y += w * (e[1] * a + e[5] * b + e[9] * d + e[13]); z += w * (e[2] * a + e[6] * b + e[10] * d + e[14]); } o_[i * 3] = x; o_[i * 3 + 1] = y; o_[i * 3 + 2] = z; } soft.needsUpdate = true; geo.computeBoundingSphere(); }
    me.reset = () => { px = null; }; me.where = name => { const b = bones[I[name]]; if (!b) return null; v.setFromMatrixPosition(b.matrixWorld); return [v.x, v.y, v.z]; }; me.legs = LEG; me.pose = P; me.bones = bones;
    me.dispose = () => { node.parent?.remove(node); geo.dispose(); skeleton.dispose?.(); for (const m of Object.values(M)) m.dispose(); }; return me;
  }
  return {create, luck, COATS, CAST, GESTURES, TICS, stock, ZONES};
});
