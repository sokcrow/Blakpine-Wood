/* El hilo que traza los poblados y levanta sus casas mientras tú caminas. Ver fh-mundo-poblado-sitio. */
'use strict';
self.FHMundoRutina = {DAY: 1440, ACTS: {}, day: l => l};
const obras = new Map(); let S = null;
const obra = s => { let o = obras.get(s.id); if (!o) { o = S.traza(s); obras.clear(); obras.set(s.id, o); } return o; };
self.onmessage = ({data: q}) => {
  if (q.modulos) { importScripts(...q.modulos); S = self.FHMundoPobladoSitio; return; }
  try {
    if (q.que === 'lugar' || q.que === 'abajo') { const r = q.que === 'lugar' ? S.arma(obra(q.sitio), q.sitio, q.i) : S.abajo(obra(q.sitio), q.sitio); self.postMessage({n: q.n, r}, [r.lugar.land.malla.Y.buffer, r.lugar.land.malla.tone.buffer]); }
    else if (q.que === 'gente') self.postMessage({n: q.n, r: S.gente(obra(q.sitio), q.x, q.z, q.r, q.minuto, q.tope)});
    else if (q.que === 'pieza') { const r = S.pieza(obra(q.sitio), q.sitio, q.k, q.adentro, q.plana); self.postMessage({n: q.n, r}, [...new Set(S.bultos(r))]); }
  } catch (e) { self.postMessage({n: q.n, error: String(e?.stack || e).slice(0, 400)}); }
};
