/* Entrada del paquete: en un hilo aparte atiende pedidos; en la página deja el taller a la mano. */
import * as Taller from './taller.js';
import {OPTIONS} from './motor/character.js';

const inWorker = typeof document === 'undefined' && typeof self !== 'undefined' && typeof self.postMessage === 'function';
if (inWorker) {
  const shop = Taller.create({makeCanvas: size => new OffscreenCanvas(size, size)});
  self.onmessage = ({data}) => {
    const {id, act, key, name} = data;
    try {
      if (act === 'drop') { shop.drop(key); return; }
      const out = act === 'clip' ? shop.clip(key, name) : act === 'guia' ? shop.guide(data.profile) : shop.actor(key, data);
      const moved = Taller.buffers(out); if (out?.canvas) { out.image = out.canvas.transferToImageBitmap(); delete out.canvas; moved.push(out.image); }
      self.postMessage({id, out}, moved);
    } catch (error) { self.postMessage({id, error: String(error?.message || error)}); }
  };
  self.postMessage({ready: true});
} else globalThis.FHPersonajes = Object.freeze({...Taller, OPTIONS});
