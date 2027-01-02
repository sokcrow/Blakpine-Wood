/* Dados a la vista: 4d6 sin el más bajo para las características y el dado de vida al subir de nivel.
 * Tres tiradas como máximo: dos se pueden repetir y la tercera queda fija. */
(function(root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const api = factory(root, node ? require('../rules/dnd/fh-dnd-ability-methods.js') : root.FHDndAbilityMethods);
  if (node) module.exports = api; else root.FHMundoDados = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function(root, AM) {
  'use strict';
  const MAX = 3, KEY = 'lumen.dados', ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'], {floor, max, min, random} = Math;
  const die = (sides, luck = random) => 1 + floor(luck() * sides);
  const isRoll = (r, count, sides) => !!r && Number.isInteger(r.n) && r.n >= 1 && r.n <= MAX && Array.isArray(r.dice) && r.dice.length === count && r.dice.every(v => Number.isInteger(v) && v >= 1 && v <= sides);
  const locked = r => !!r && r.n >= MAX;
  /* Una tirada más sobre la anterior. Lo que ya quedó fijo no se vuelve a tirar. */
  const again = (r, count, sides, luck = random) => locked(r) ? r : {n: (r?.n || 0) + 1, dice: Array.from({length: count}, () => die(sides, luck))};
  const score = r => AM.result(r.dice);
  const clean = v => Object.fromEntries(ABILITIES.filter(k => isRoll(v?.[k], 4, 6)).map(k => [k, {n: v[k].n, dice: v[k].dice.slice()}]));
  const points = v => Object.fromEntries(ABILITIES.map(k => [k, isRoll(v?.[k], 4, 6) ? score(v[k]).value : 10]));

  /* Lo tirado se apunta aparte: cerrar el panel o recargar no regala tiradas. */
  const memory = new Map();
  const box = {
    all() { try { const v = JSON.parse(root.localStorage.getItem(KEY)); if (v && typeof v === 'object') return v; } catch { /* sin almacén */ } return Object.fromEntries(memory); },
    get(k) { return this.all()[k] || null; },
    set(k, v) { const a = this.all(); if (v) a[k] = v; else delete a[k]; memory.clear(); for (const [x, y] of Object.entries(a)) memory.set(x, y); try { root.localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* dura lo que la partida */ } }
  };

  /* PG. El mundo calcula el promedio fijo en cada nivel; los niveles tirados suman o restan su diferencia. */
  function hpExtra(h, level, sides, mod) {
    const kept = h?.making?.hp; if (!kept || kept.classId !== h.classId || !kept.rolls) return 0;
    let n = 0; for (let l = 2; l <= level; l++) { const r = kept.rolls[l]; if (Number.isInteger(r) && r >= 1 && r <= sides) n += max(1, r + mod) - max(1, floor(sides / 2) + 1 + mod); }
    return n;
  }
  /* La misma vida del mundo (D.vida), con los dados que el personaje tiró. */
  function vida(D, h, saved = null) {
    const me = D.vida(h, saved), extra = hpExtra(h, me.sheet.level, me.sheet.hitDie, D.mod(me.sheet.con));
    if (extra) { me.max = max(1, me.max + extra); me.hp = Number.isFinite(saved?.hp) ? max(0, min(me.max, floor(saved.hp))) : me.max; }
    return me;
  }

  /* La mesa de dados. title, sides, count (4: se quita el más bajo), bonus, why (de dónde sale el bono), floor (mínimo del total), unit,
   * roll (lo ya tirado o null), rolled(nueva), done(). Devuelve el elemento para ponerlo en el panel. */
  function table({doc, title, sides, count, bonus = 0, why = '', least = null, unit = '', roll = null, rolled, done}) {
    const el = (tag, cls, txt) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (txt !== undefined) n.textContent = String(txt); return n; };
    const button = (text, go, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = go; return b; };
    const still = root.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true, wait = ms => still ? 0 : ms;
    const out = el('div', 'm-dice'), head = el('h3', '', title), tray = el('div', 'm-tray'), sum = el('div', 'm-sum'), note = el('p', 'm-help'), acts = el('div', 'm-row m-acts');
    note.setAttribute('role', 'status');
    const chip = el('span', 'm-plus'), total = el('strong', 'm-total'), word = el('small');
    sum.append(chip, total, word);
    const dice = Array.from({length: count}, () => { const d = el('span', `m-die m-d${sides}`); d.setAttribute('aria-hidden', 'true'); return d; }); tray.append(...dice);
    const face = (d, v) => { d.textContent = ''; if (sides === 6) { d.dataset.v = v; for (let i = 0; i < 9; i++) d.append(el('i')); } else d.append(el('b', '', v)); };
    const sign = n => n < 0 ? '−' + -n : '+' + n;
    const value = r => count > 1 ? score(r).value : r.dice[0], final = r => least === null ? value(r) + bonus : max(least, value(r) + bonus);
    let now = roll;
    function settle(r, animate) {
      const low = count > 1 ? score(r).discardIndex : -1;
      dice.forEach((d, i) => { face(d, r.dice[i]); d.classList.remove('rueda'); d.classList.toggle('fuera', i === low); });
      const base = value(r), end = final(r);
      total.textContent = base; note.textContent = ''; word.textContent = count > 1 ? 'sin el dado más bajo' : `salió en el d${sides}`;
      const land = () => { total.textContent = end; total.classList.add('golpe'); word.textContent = (bonus ? `${base} ${bonus < 0 ? '−' : '+'} ${Math.abs(bonus)}${why ? ' ' + why : ''}` : count > 1 ? 'sin el dado más bajo' : `salió en el d${sides}`) + (end !== base + bonus ? ` · mínimo ${end}` : '') + (unit ? ` · ${unit}` : ''); ask(); };
      if (!bonus || !animate) { chip.className = 'm-plus'; chip.textContent = ''; return land(); }
      chip.textContent = `${sign(bonus)}${why ? ' ' + why : ''}`; chip.className = 'm-plus sale';
      root.setTimeout(() => { chip.className = 'm-plus sale baja'; root.setTimeout(() => { chip.className = 'm-plus'; land(); }, wait(420)); }, wait(750));
    }
    function throwIt() {
      now = {n: (now?.n || 0) + 1, dice: Array.from({length: count}, () => die(sides))}; rolled(now); // se apunta antes de verse: salir no la borra
      acts.replaceChildren(); note.textContent = 'Rodando…'; head.textContent = `${title} · tirada ${now.n} de ${MAX}`; total.textContent = '…'; total.classList.remove('golpe'); word.textContent = ''; chip.className = 'm-plus'; chip.textContent = '';
      dice.forEach(d => { d.classList.remove('fuera'); d.classList.add('rueda'); });
      const spin = still ? 0 : root.setInterval(() => dice.forEach(d => face(d, die(sides))), 90);
      root.setTimeout(() => { if (spin) root.clearInterval(spin); settle(now, true); }, wait(1100));
    }
    function warn() {
      note.textContent = 'La tercera tirada queda fija: no se puede cambiar, aunque salga más baja.'; note.classList.add('m-alerta');
      acts.replaceChildren(button(`Me quedo con ${final(now)}`, done, 'main'), button('Tirar y dejarla fija', () => { note.classList.remove('m-alerta'); throwIt(); }));
    }
    function ask() {
      note.classList.remove('m-alerta');
      if (!now) { note.textContent = 'Tienes 3 tiradas: las dos primeras puedes repetirlas, la tercera queda fija.'; acts.replaceChildren(button('Volver', done), button(`Tirar ${count > 1 ? count + 'd' + sides : 'el d' + sides}`, throwIt, 'main')); return; }
      if (locked(now)) { note.textContent = 'Esta tirada ya quedó fija.'; acts.replaceChildren(button('Listo', done, 'main')); return; }
      const left = MAX - 1 - now.n; note.textContent = left ? `Puedes repetir: queda ${left} gratis y después una última, que queda fija.` : 'Ya usaste las gratis. La siguiente queda fija.';
      acts.replaceChildren(button('Tirar otra vez', () => now.n === MAX - 1 ? warn() : throwIt()), button(`Me quedo con ${final(now)}`, done, 'main'));
    }
    out.append(head, tray, sum, note, acts);
    if (now) { head.textContent = `${title} · tirada ${now.n} de ${MAX}`; settle(now, false); } else { dice.forEach(d => face(d, sides === 6 ? 6 : sides)); total.textContent = '—'; ask(); }
    return out;
  }

  return Object.freeze({MAX, ABILITIES, die, again, locked, isRoll, score, clean, points, box, hpExtra, vida, table});
});
