/* El que levanta zonas mientras tú caminas. */
'use strict'; self.FHMundoRutina = {DAY: 1440, ACTS: {}, day: l => l}; importScripts(...new URL(self.location.href).searchParams.get('m').split(',')); let O = null;
const send = (id, list, more = {}) => self.postMessage({id, list, ...more}, list.flatMap(q => [q.p.buffer, q.n.buffer, q.c.buffer]));
self.onmessage = e => { const q = e.data; if (q.plan) { O = ObraPoblado.start(q.plan, TerrenoMuestra.make(...q.land)); const r = O.relief(); self.postMessage({relief: r}, [r.H.buffer]); send('comarca', O.country()); return; } const t = performance.now(), list = O.build(q.k, q.level); send(q.id, list, {k: q.k, level: q.level, ms: performance.now() - t}); };
