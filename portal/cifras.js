// Las ruletas del número: ocho tambores que giran hasta su cifra. El campo de verdad está encima, así que se escribe, se pega y se borra como siempre.
import {onlyDigits, showNumber} from './number-model.js';
const drum = '<span class="tira">' + ['&nbsp;', ...'0123456789'].map(c => `<i>${c}</i>`).join('') + '</span>';
export const drums = () => `<span class="cifras" aria-hidden="true">${Array.from({length: 8}, (_, i) => `<span class="tambor${i === 4 ? ' corte' : ''}">${drum}</span>`).join('')}</span>`;
export function setDrums(el, value, {at = -1} = {}) { const n = onlyDigits(value), strips = el.querySelectorAll('.tira'); el.querySelectorAll('.tambor').forEach((t, i) => t.classList.toggle('aqui', i === at)); strips.forEach((s, i) => { s.style.setProperty('--n', n[i] === undefined ? 0 : Number(n[i]) + 1); s.style.transitionDelay = at < 0 ? i * 45 + 'ms' : '0ms'; }); }
export function numberInput(input) {
  const el = input.parentElement.querySelector('.cifras'), end = () => { const l = input.value.length; try { input.setSelectionRange(l, l); } catch { /* no todos lo permiten */ } };
  const draw = () => { const n = onlyDigits(input.value); setDrums(el, n, {at: document.activeElement === input ? Math.min(7, n.length) : 8}); };
  const read = () => { const link = input.value.match(/#entrar\/([0-9]{8})\b/); const v = showNumber(link ? link[1] : input.value); if (v !== input.value) input.value = v; end(); draw(); };
  input.addEventListener('input', read); for (const e of ['focus', 'click', 'blur']) input.addEventListener(e, () => { end(); draw(); }); el.classList.add('quieto'); draw(); requestAnimationFrame(() => el.classList.remove('quieto'));
}
export function numberShow(el, value) { el.classList.add('quieto'); setDrums(el, ''); el.offsetWidth; el.classList.remove('quieto'); requestAnimationFrame(() => setDrums(el, value)); }
