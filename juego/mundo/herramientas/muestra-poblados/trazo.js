/* Hace el trazo aparte, para que la pantalla no se trabe. */
'use strict'; importScripts(...new URL(self.location.href).searchParams.get('m').split(','));
self.onmessage = e => { const {n, type, seed, kind} = e.data, K = FHMundoPoblado.TYPES[type], t0 = performance.now(); try { const plan = FHMundoPoblado.plan({type, seed, terrain: TerrenoMuestra.make(kind, seed, K.spaces > 2 ? 2 : 1)}); self.postMessage({n, plan, ms: performance.now() - t0}); } catch (x) { self.postMessage({n, error: String(x.message)}); } };
