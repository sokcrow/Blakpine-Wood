/* Lumen · mundo sin cuadrícula — el trato con la gente: qué sabes de cada quien, lo que se oye al pasar, platicar, y el tiempo que todo eso toma.
 * El jugador solo ve oficios («Herrero», «Monja», «Guardia») hasta que alguien le dice su nombre. Lo que un vecino piensa o necesita solo lo ve el DM. */
(function (root) {
  'use strict';
  const {hypot, max, min, floor, abs, round, PI} = Math;
  function create(c) {
    const store = c.store || (()=>{ try { return root.localStorage; } catch { return null; } })();
    const {doc, hud, el, say, people, map, place, sky, market, N, S, drawer, tag, sobre} = c, Cabeza = root.FHMundoCabeza, Mente = root.FHMundoMente, Tiempo = root.FHMundoTiempo, KEY = `lumen.${tag}.trato`, saved = (() => { try { return JSON.parse(store.getItem(KEY)) || {}; } catch { return {}; } })();
    // Cada quien nace con su alma y se guarda aquí: la próxima vez es la misma persona.
    const Soul = root.FHDndSoul, souls = saved.souls || {}; for (const p of c.folk || people) if (p.oficio && !p.target) Soul.attach(p, {saved: souls[p.id] || p.soul});
    const census = c.folk || people, charla = root.FHDndTalk.create({people: census, saved: saved.charla, first: Mente.first}), read = saved.leidos || {};
    const book = saved.book || {}, tiempo = Tiempo.create({saved: saved.tiempo}), log = []; let dm = !!saved.dm, danger = 0, open = null, crumbs = 0, fresh = 0, friends = 0, cool = {}; const me = () => c.me();
    const note = t => { log.unshift(t); log.length = min(log.length, 14); }, label = p => Mente.label(p, book), someone = p => Mente.someone(p, book), veil = t => Mente.veil(t, census, book), first = Mente.first;
    const keep = () => { try { store.setItem(KEY, JSON.stringify({book, dm, tiempo: tiempo.save(), rumor: rumor?.save(), souls: Object.fromEntries((c.folk || people).filter(p => p.soul).map(p => [p.id, p.soul])), charla: charla.save(), leidos: read})); } catch {} };

    // ---- voces ambientales proyectadas sobre la escena. Se paginan las frases largas.
    const bubbles = [0, 1, 2, 3].map(() => { const n = el('p', 'm-say'), b = {n, p: null, left: 0, list: [], at: 0}; n.hidden = true; n.onclick = () => b.list.length > 1 && leaf(b, (b.at + 1) % b.list.length); hud.prepend(n); return b; });
    function leaf(b, i) { b.n.hidden = true; b.at = i; b.left = Cabeza.readTime(b.list[i]); const more = b.list.length > 1; b.n.replaceChildren(...(b.who ? [el('small', '', b.who)] : []), el('span', '', b.list[i]), ...(more ? [el('i', '', `${i + 1} de ${b.list.length}`)] : [])); b.n.classList.toggle('sigue', more); const n = b.list[i].length; b.n.style.setProperty('--ancho', `${round(min(300, max(96, 21 * Math.sqrt(n) + 56)))}px`); }
    const free_ = p => bubbles.find(b => b.p === p) || bubbles.find(b => !b.p) || bubbles.filter(b => !mine_(b.p)).sort((a, b) => a.left - b.left)[0];
    function fill(p, text, who = '') { const b = free_(p); b.p = p; b.who = who; b.list = Cabeza.pages(text, 120); leaf(b, 0); return b; }
    const audible = (p, r) => { const m = me(); return !!m && N.hears(place.space, {w: m}, {at: N.eye(p), r}); };
    function bubble(p, text, r = 8) { const m = me(); if (!m || !p.w || hypot(p.w.pos[0] - m.pos[0], p.w.pos[2] - m.pos[2]) > 17) return false; const ok = mine_(p) || audible(p, r), b = fill(p, ok ? text : '…'); b.n.classList.toggle('far', !ok); if (ok) for (const n of Mente.overhear(text, census, book)) { fresh = 1; note(`El jugador oyó el nombre de ${n}.`); } return ok; }
    // Quien te habla con otra hoja abierta (la tienda, la guardia, quien te cierra el paso): su globo también se queda hasta que la hoja se cierra.
    let held = null, speechOwner = null; const mine_ = p => !!p && (p === open?.p || p === held); function hold(p, text) { held = p; bubble(p, text, 12); speechOwner = 'held'; c.tell?.(p.id, label(p), text); }
    /* Lo que un vecino le contesta a un compañero. Los vecinos son de cada aparato: si el tuyo está junto a él, habla desde su cabeza; si anda en otro lado, el globo sale frente a tu compañero, con el oficio de quien lo dijo. */
    const echoes = new Map();
    function heard(a, s) {
      const old = echoes.get(a); if (old) { echoes.delete(a); for (const b of bubbles) if (b.p === old && !mine_(b.p)) b.left = min(b.left, 1.2); } if (!s || !a.w || !me()) return; const m = me(), at = a.w.pos; if (hypot(at[0] - m.pos[0], at[2] - m.pos[2]) > 12) return;
      const own = people.find(p => p.id === s.id && p.w && !mine_(p) && hypot(p.w.pos[0] - at[0], p.w.pos[2] - at[2]) < 4), f = [Math.sin(a.w.yaw), Math.cos(a.w.yaw)], p = own || {known: true, echo: a, b: {height: 1.7}, w: {pos: [at[0] + f[0] * 1.2, at[1], at[2] + f[1] * 1.2]}}; if (!N.hears(place.space, {w: m}, {at: own ? N.eye(own) : [p.w.pos[0], at[1] + 1.6, p.w.pos[2]], r: 9})) return;
      echoes.set(a, p); const b = fill(p, s.text, own ? '' : s.who); b.n.classList.remove('far'); for (const n of Mente.overhear(s.text, census, book)) { fresh = 1; note(`El jugador oyó el nombre de ${n}.`); }
    }
    // Lo que se dice en voz alta por oficio (relevos, compras) o porque algo pasó contigo.
    function voice(p, text, tone = 'voz') { const heard = bubble(p, text, tone === 'voz' ? 7 : 26); if (tone !== 'voz' && heard) say(`${label(p)}: «${text}»`, tone, {quiet: true}); }
    const rumor = map.guiones && root.FHMundoRumor ? root.FHMundoRumor.create({people: census, guiones: map.guiones, news: map.news || [], saved: saved.rumor, line: (id, text) => { const p = people.find(q => q.id === id); if (p) { p.b?.feel?.('feliz', .8); bubble(p, text); } }, note, talk: charla}) : null;

    // ---- platicar
    let hero = null, turn = null, follow = null, writing = null;
    function releaseTalk() { if (open) { if (speechOwner === 'dialogue') { speechOwner = null; c.tell?.(null); } for (const b of bubbles) if (b.p === open.p && !(held === open.p && speechOwner === 'held')) { b.p = null; b.n.hidden = true; } } open = null; follow = null; writing = null; }
    function close() { releaseTalk(); drawer.hidden = true; drawer.classList.remove('talk', 'm-dialogue'); }
    function talk(p) {
      if (p.mind.asleep) return say(`${label(p)} duerme.`, 'ya', {short: 'Duerme'}); const armed = c.bare() && !c.focus(), v = Mente.prudent(p, 'platica', {armed}); c.turnTo(p.w.pos); p.chat = 5; sky.pass(1);
      const r = N.talk(p, {drawn: c.bare(), focus: c.focus(), mod: c.sheet().persuasion, roll: c.sway ? c.sway(p, 'persuasion') : c.roll()}), st = c.state?.() || {}; hero = c.hero(); turn = {said: [], minute: sky.view.minute || 0, doing: rumor?.doing(p)};
      if (p.soul) {
        const feeling = p.b?.feeling;
        const mood = ['feliz', 'triste', 'enojo'].includes(feeling) ? feeling : 'neutral';
        r.text = charla.greet(p, hero, {...turn, mood, ok: r.ok, tense: r.tense, night: sky.view.night > .6, wet: st.wet, tired: st.tired, armed: st.armed});
      }
      if (p.shop) p.deal = {k: r.tense ? 1.2 : r.ok ? .9 : 1, day: floor((sky.view.minute || 0) / 1440)}; p.b.feel(r.ok ? 'feliz' : r.tense ? 'enojo' : 'triste', 1.8); note(`${first(p)}: ${v.why}; Persuasión ${r.total} contra CD ${r.dc}.`); say(`Persuasión: ${r.total} contra CD ${r.dc}.`, r.ok ? 'good' : 'bad', {die: {n: r.total, dc: r.dc, ok: r.ok, name: 'Persuasión'}});
      if (!v.ok && !r.ok) { bubble(p, r.text, 12); return say(`${label(p)}: «${r.text}»`, 'bad', {quiet: true}); } open = {p, r, asked: {}}; follow = null;
      open.posada = !!c.recepcion?.(p);
      show(open.posada ? '' : `«${r.text}»`);
    }
    function dialogueLine(text, cls = '') {
      const line = el('p', cls);
      // Los datos reconocibles se resaltan sin interpretar el contenido como HTML.
      const details = /(^|[^\p{L}\p{N}])((?:\d{1,2}:\d{2})|(?:\d+(?:[.,]\d+)?(?:\s*%|\s+(?:po|pp|pc|horas?|días?|minutos?|litros?|raciones?|monedas?)(?:\s+de\s+(?:oro|plata|cobre))?))|(?:cuarto(?:s)?(?: de lujo| común)?|llaves?|encargos?|posada|mercado|cuartel|muelle|almacén|herrería|mediodía|medianoche|amanecer|anochecer))(?![\p{L}\p{N}])/giu;
      function appendDetails(part) {
        let cursor = 0;
        for (const match of part.matchAll(details)) {
          const start = match.index + match[1].length;
          line.append(part.slice(cursor, start), el('mark', '', match[2]));
          cursor = start + match[2].length;
        }
        line.append(part.slice(cursor));
      }
      const name = typeof map.name === 'string' ? map.name.trim() : '';
      let cursor = 0;
      if (name && map.known !== false && name !== map.id && /\p{L}/u.test(name) && !name.includes('_')) {
        const literal = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const placeName = new RegExp('(?<![\\p{L}\\p{M}\\p{N}_])' + literal + '(?![\\p{L}\\p{M}\\p{N}_])', 'gu');
        for (const match of text.matchAll(placeName)) {
          appendDetails(text.slice(cursor, match.index));
          line.append(el('mark', '', match[0]));
          cursor = match.index + name.length;
        }
      }
      appendDetails(text.slice(cursor));
      return line;
    }
    function show(text, small = '') {
      const hospedaje = c.recepcion?.(open.p);
      if (open.posada && hospedaje && !text) text = '«' + hospedaje.saludo + '»';
      const {p, r} = open;
      const head = el('header'), x = el('button', 'm-dialogue-close', '✕');
      const cut = text.startsWith('«') ? text.lastIndexOf('»') + 1 : 0;
      const speech = cut ? text.slice(1, cut - 1).replace(/» «/g, ' ') : '';
      const rest = text.slice(cut).trim(), list = el('div', 'm-dialogue-options');
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', 'Respuestas');
      x.type = 'button';
      x.setAttribute('aria-label', 'Terminar la plática');
      x.onclick = close;
      if (speech && open.last !== text) {
        open.last = text;
        bubble(p, speech, 12);
        speechOwner = 'dialogue'; c.tell?.(p.id, label(p), speech);
      }
      head.append(el('h2', '', label(p)), x);
      const words = el('div', 'm-dialogue-copy');
      const visibleText = [speech, rest, small || read[p.id]?.join(' ')].filter(Boolean).join(' ');
      const pages = Cabeza.pages(visibleText, 126);
      const add = (t, help, f) => {
        const b = el('button', '', t);
        b.type = 'button';
        if (help) b.title = help;
        b.onclick = f;
        list.append(b);
      };
      if (hospedaje && open.posada) {
        for (const opcion of hospedaje.opciones) add(opcion.nombre, '', () => show('«' + opcion.hacer() + '»'));
        add('Conversar', '', () => { open.posada = false; show('«' + r.text + '»'); });
        add('Despedirse', '', close);
        return paint();
      }
      if (hospedaje && !follow && !open.deal) add('Hospedaje', '', () => { open.posada = true; show(''); });
      const J = c.jobs?.(), deal = open.deal; if (deal) { for (const o of deal) add(o.name, '', () => { open.deal = null; const t = o.f(); sky.pass(1); keep(); if (t) show(/«/.test(t) ? t : `«${t}»`); }); add('Otra cosa', '', () => { open.deal = null; show(text, small); }); add('Adiós', '', close); return paint(); }
      if (p.soul && follow) { add('Pienso igual', '', () => chat(p, 'si')); add('No lo veo así', '', () => chat(p, 'no')); add('¿Por qué?', '', () => chat(p, 'porque')); add('Otra cosa', '', () => { follow = null; show(text, small); }); add('Adiós', '', close); return paint(); }
      if (p.watch && c.denuncia?.()) add('Denunciar el robo', '', () => show('«' + c.denuncia(p) + '»'));
      if (J) { for (const j of J.ready(p.id)) add('Entregar ' + J.thing(j), '', () => { const t = J.deliver(j); if (t) show(t); }); if (J.has(p.id)) add('¿Hay trabajo?', '', () => { const o = J.ask(p.id); open.deal = o.options; show(`«${o.text}»`); }); }
      if (!hospedaje && market && p.shop && p.mind.selling && c.closet?.(p)) add('Ver ropa y armaduras', '', () => { drawer.classList.remove('talk'); open = null; p.chat = 8; drawer.hidden = true; c.closet(p, true); });
      if (market && p.shop === 'herreria' && !open.asked.armas) add('¿Quién hace armaduras?', '', () => { open.asked.armas = true; show(armorer()); });
      if (!Mente.met(p, book)) add('¿Cómo te llamas?', '', () => ask(p)); if (!hospedaje && market && p.shop && p.mind.selling) add(p.shop === 'herreria' ? 'Herramientas y reparaciones' : p.shop === 'almacen' ? 'Comercio y abasto' : 'Vender lo que traes', '', () => { drawer.classList.remove('talk'); open = null; p.chat = 8; c.trade(p, r); });
      if (p.soul) { const l = charla.subjects(p, hero, {...turn, storm: sky.view.fall > .3, night: sky.view.night > .6, temp: sky.view.temp}).filter(o => !open.asked[o.id]), mine = l.filter(o => !o.id.startsWith('tema:')); for (const o of [...l.filter(o => o.id.startsWith('tema:')), ...mine.slice(-1)]) add(o.title, '', () => chat(p, o.id)); if (!read[p.id] && Object.keys(open.asked).length) add('Fijarte en cómo es', 'Perspicacia', () => gaze(p)); }
      if (rumor) { const own = rumor.options(p.id).slice(0, 3); if (!own.some(o => o.verb === 'rumors')) add('¿Qué se oye por ahí?', '', () => hearsay(p)); for (const o of own) add(veil(o.title), o.help, () => pick(p, o)); } add('Adiós', '', close); paint();
      function armorer() {
const at = k => Object.values(market.shops).find(v => v.craft === k), go = [[at('armero'), 'medias y pesadas'], [at('curtidor'), 'cuero'], [at('peletero'), 'pieles'], [at('sastre'), 'acolchadas']].filter(v => v[0]).map(([s, what]) => `${s.name}, ${what}`), own = at('herrero') ? 'Yo, anillas y cota de malla. ' : '';
        return `«${own}${go.length ? 'También ' + go.join('; ') + '. ' : ''}${at('armero') ? 'Lo que no tengan, se encarga a tu medida.' : 'Armero no hay aquí: está en Beinn Odhar.'}»`;
      }
      function paint() {
        drawer.className = 'm-panel talk m-dialogue';
        drawer.setAttribute('aria-label', 'Plática con ' + label(p));
        drawer.removeAttribute('aria-modal');
        const copy = el('div', 'm-dialogue-line'), advance = el('button', 'm-dialogue-next');
        const announcement = el('p', 'm-sordo');
        announcement.setAttribute('role', 'status');
        words.setAttribute('aria-hidden', 'true');
        advance.type = 'button';
        const sequence = writing = {speaker: p, index: 0, elapsed: 0, done: false, parts: [], count: 0,
          render, complete, resize};
        copy.append(head, words, announcement, advance);
        const rail = el('div', 'm-dialogue-rail');
        rail.append(list);
        drawer.replaceChildren(copy, rail);
        drawer.hidden = false;
        copy.onclick = e => { if (!e.target.closest('button')) advancePage(); };
        advance.onclick = advancePage;
        // Mantener una única flecha con teclado, ratón y pantalla táctil.
        const options = Array.from(list.children);
        // Dejar la última respuesta visible completa y señalar las que siguen.
        function more() {
          rail.classList.toggle('more', !list.hidden && list.scrollHeight > list.clientHeight + list.scrollTop + 1);
        }
        list.onscroll = more;
        function showOptions() {
          advance.hidden = true;
          list.hidden = false;
          list.style.removeProperty('--alto');
          list.scrollTop = 0;
          const limit = list.clientHeight;
          let height = 0;
          for (const item of options) {
            const bottom = item.offsetTop + item.offsetHeight + 2;
            if (bottom > limit) break;
            height = bottom;
          }
          if (height) list.style.setProperty('--alto', height + 'px');
          select(options[0]);
          options[0]?.focus({preventScroll: true});
          more();
        }
        function select(b) {
          if (!options.includes(b)) return;
          for (const item of options) item.classList.toggle('is-current', item === b);
        }
        list.addEventListener('focusin', e => select(e.target));
        list.onpointermove = e => {
          if (e.pointerType === 'mouse' && options.includes(e.target)) e.target.focus({preventScroll: true});
        };
        list.onkeydown = e => {
          if (!['ArrowUp','ArrowDown'].includes(e.key)) return;
          e.preventDefault();
          const i = options.indexOf(e.target) + (e.key === 'ArrowUp' ? -1 : 1);
          options[(i + options.length) % options.length].focus();
        };
        list.hidden = true;
        startPage();
        if (!advance.hidden) advance.focus({preventScroll: true});
        if (doc.fonts?.status === 'loading') doc.fonts.ready.then(() => { if (writing === sequence) resize(); });

        // Medir la fuente y el ancho reales. Al girar el teléfono, solo partir
        // el texto pendiente, sin repetir una página que el jugador ya leyó.
        function fit() {
          const i = sequence.index, text = pages[i] || '';
          sequence.width = root.innerWidth;
          sequence.height = root.innerHeight;
          const limit = parseFloat(root.getComputedStyle(words).lineHeight) * 3 + 1;
          function fits(s) {
            const line = dialogueLine(s);
            words.replaceChildren(line);
            return line.offsetHeight <= limit;
          }
          if (fits(text)) return 0;
          const letters = Array.from(text);
          let lo = 1, hi = letters.length;
          while (lo + 1 < hi) {
            const mid = (lo + hi) >> 1;
            if (fits(letters.slice(0, mid).join(''))) lo = mid;
            else hi = mid;
          }
          const part = letters.slice(0, lo).join('');
          const cut = part.lastIndexOf(' ');
          const end = cut > 0 ? cut : part.length;
          const rest = text.slice(end).trimStart();
          pages.splice(i, 1, text.slice(0, end).trimEnd(), rest);
          return letters.length - Array.from(rest).length;
        }
        function resize() {
          const done = sequence.done, elapsed = sequence.elapsed, count = sequence.rendered;
          // Keep the typewriter clock and cursor relative to the original page.
          let consumed = fit();
          while (consumed && sequence.pageStart + consumed <= count) {
            sequence.pageStart += consumed;
            sequence.index++;
            consumed = fit();
          }
          startPage(true);
          sequence.elapsed = elapsed;
          if (!sequence.done && (done || count >= sequence.count)) complete();
          else if (!sequence.done) render(count);
        }

        function startPage(measured = false) {
          if (!measured) fit();
          const text = pages[sequence.index] || '';
          const line = dialogueLine(text);
          words.replaceChildren(line);
          announcement.textContent = text;
          sequence.parts = [];
          if (!measured) sequence.pageStart = 0;
          sequence.count = sequence.pageStart;
          sequence.elapsed = 0;
          sequence.done = false;
          sequence.rendered = -1;
          for (const node of Array.from(line.childNodes)) {
            const content = Array.from(node.textContent);
            const author = node.nodeType === 3 ? el('span') : node;
            const shown = doc.createTextNode('');
            const waiting = el('span', 'm-dialogue-unwritten', content.join(''));
            if (author !== node) node.replaceWith(author);
            author.replaceChildren(shown, waiting);
            sequence.parts.push({shown, waiting, content, start: sequence.count});
            sequence.count += content.length;
          }
          list.hidden = true;
          rail.classList.remove('more');
          advance.hidden = false;
          advance.textContent = '';
          advance.setAttribute('aria-label', 'Completar la página');
          if (sequence.count === sequence.pageStart || root.matchMedia?.('(prefers-reduced-motion: reduce)').matches) complete();
          else render(sequence.pageStart);
        }
        function render(count) {
          if (sequence.rendered === count) return;
          sequence.rendered = count;
          for (const part of sequence.parts) {
            const end = max(0, min(part.content.length, count - part.start));
            if (end === part.end) continue;
            part.end = end;
            part.shown.data = part.content.slice(0, end).join('');
            part.waiting.textContent = part.content.slice(end).join('');
          }
        }
        function complete() {
          render(sequence.count);
          sequence.done = true;
          if (sequence.index + 1 < pages.length) {
            advance.textContent = 'Seguir';
            advance.setAttribute('aria-label', 'Página siguiente');
          } else showOptions();
        }
        function advancePage() {
          if (writing !== sequence) return;
          if (!sequence.done) complete();
          else if (sequence.index + 1 < pages.length) {
            sequence.index++;
            startPage();
          }
        }
      }
    }
    // Seguir la plática: el motor arma la respuesta con su alma, y lo que dices cambia cuánto confía en ti.
    function chat(p, what) { open.asked[what] = true; sky.pass(what.length > 3 ? 2 : 1); const a = charla.reply(p, hero, what, turn); if (!a) return close(); follow = a.open ? a.topic : null; note(`${first(p)} confía ${charla.bond(p.id).toFixed(1)} en el jugador.`); keep(); show(`«${a.text}»`); }
    // Perspicacia: cuanto mejor la mirada, más se le nota.
    function gaze(p) { open.asked.gaze = true; read[p.id] = []; const d = c.roll(), total = d + floor(((hero.wis ?? 10) - 10) / 2), dc = charla.veil(p), ok = d === 20 || d > 1 && total >= dc; say(`Perspicacia: ${total} contra CD ${dc}.`, ok ? 'good' : 'bad', {die: {n: total, dc, ok, name: 'Perspicacia'}}); if (ok) read[p.id] = Soul.glimpse(p.soul, d === 20 ? 10 : total - dc); keep(); show(ok ? read[p.id].join(' ') : 'No le sacas nada con la mirada.'); }
    function ask(p) {
      const st = open.asked; sky.pass(1); if (st.name) return show('«Ya te dije que no.»'); const good = open.r.ok || c.roll() + c.sheet().persuasion >= N.difficulty(p, {drawn: c.bare(), focus: c.focus()}) - 3; if (!good) { st.name = true; return show(`«${charla.name(p, false)}»`); }
      const was = book[p.id]; book[p.id] = 'trato'; keep(); show(`«${charla.name(p, true)}»`, was === 'oido' ? 'Ya habías oído ese nombre. Ahora sabes de quién es.' : `Ahora sabes cómo se llama: ${p.oficio.toLowerCase()}.`);
    }
    function hearsay(p) { sky.pass(2); const t = open.asked.news ? null : rumor.gossip(p.id); open.asked.news = true; if (!t) return show('«Nada que no sepas ya.»'); const x = 'Dicen que ' + t; Mente.overhear(x, census, book); show(`«${x}»`); }
    function pick(p, o) {
      let roll = null, extra = {}; const mod = {persuasion: c.sheet().persuasion}[o.skill] ?? max(0, c.sheet().persuasion - 1); sky.pass(o.skill ? 3 : 2); if (o.skill) { const d = c.sway ? c.sway(p, o.skill) : c.roll(), dc = rumor.dc(p.id, o.verb), total = d + mod; roll = {total, dc, ok: d === 20 || d > 1 && total >= dc}; extra = {success: roll.ok, natural: d, margin: total - dc}; }
      const out = rumor.choose(p.id, o.verb, extra), lines = out.lines.filter(l => l.id === p.id).map(l => l.text); for (const t of lines) for (const n of Mente.overhear(t, census, book)) note(`El jugador oyó el nombre de ${n}.`); const SKILL = {persuasion: 'Persuasión', insight: 'Perspicacia', deception: 'Engaño', intimidation: 'Intimidación'}[o.skill] || 'Tirada'; if (roll) say(`${SKILL}: ${roll.total} contra CD ${roll.dc}.`, roll.ok ? 'good' : 'bad', {die: {n: roll.total, dc: roll.dc, ok: roll.ok, name: SKILL}}); if (lines[0] && !open) bubble(p, lines[0], 12); keep(); if (open) show(lines.map(t => `«${t}»`).join(' ') || veil(out.notes[0] || '') || '«…»', lines.length ? veil(out.notes.join(' ')) : '');
    }

    // ---- lo que la gente vio de ti se cuenta después
    const zone = pos => { let best = null, d = 1e9; for (const [n, x, z] of map.signs || []) { const k = hypot(x - pos[0], z - pos[2]); if (k < d) { d = k; best = n; } } return best ? best.toLowerCase().replace(/ «.*»/, '') : 'la calle'; };
    function seen(p, kind) { const now = sky.game.clock.minutes, k = kind + p.id; if (cool[k] !== undefined && abs(now - cool[k]) < 45) return false; cool[k] = now; const at = zone(me().pos); rumor?.tell(kind === 'arma' ? `hay un forastero con el arma en la mano, cerca de ${/^(puerta|plaza|posada|panadería|herrería|tienda|muralla|orilla|granja)/.test(at) ? 'la ' : 'el '}${at}.` : `alguien anda a escondidas cerca de ${/^(puerta|plaza|posada|panadería|herrería|tienda|muralla|orilla|granja)/.test(at) ? 'la ' : 'el '}${at}.`, [p.id]); return true; }
    // ¿Es prudente meterse? Quien no vigila mejor avisa, y solo si hay guardia cerca.
    function react(p, {armed, sneaking}) {
      if (p.watch || !(armed || sneaking) || !seen(p, armed ? 'arma' : 'sigilo')) return; const m = me(), guard = people.find(q => q.watch && q.w && q.mind && !q.mind.asleep && hypot(q.w.pos[0] - p.w.pos[0], q.w.pos[2] - p.w.pos[2]) < 14), v = Mente.prudent(p, 'avisa', {armed, sneaking, guard: !!guard, far: hypot(p.w.pos[0] - m.pos[0], p.w.pos[2] - m.pos[2]) > 6});
      if (v.ok) { voice(p, armed ? '¡Guardia! ¡Trae un arma!' : '¡Guardia! Ahí hay alguien.', 'bad'); guard.mind.hear({at: [...p.w.pos], r: 14, what: 'grito'}); guard.heed = {at: [...p.w.pos], t: 3}; } else bubble(p, armed ? 'Mejor me voy por otro lado.' : 'Yo no vi nada.', 6); note(`${first(p)} te vio ${armed ? 'armado' : 'a escondidas'}: ${v.ok ? 'avisa' : 'se calla'} (${v.why}).`);
    }

    // ---- tiempo
    const span = Tiempo.span; function busy(what, minutes) { if (danger > .5) { say('No es momento: hay peligro cerca.', 'bad', {short: 'Peligro cerca'}); return false; } const t = tiempo.begin(what, minutes); close(); say(tiempo.players.size > 1 ? `${t.name}: ${span(t.left)}. El tiempo corre más aprisa para todos.` : `${t.name}: ${span(t.left)}.`); return true; }
    const I = root.FHMundoMarco, plate = el('button', 'm-busy'); plate.type = 'button'; plate.hidden = true; plate.onclick = () => { const t = tiempo.stop(); if (t) say(`Dejas de ${t.what === 'espera' ? 'esperar' : t.what === 'faena' ? 'trabajar' : t.what === 'viste' ? 'cambiarte' : 'descansar'}. Te faltaban ${span(t.left)}.`); }; hud.append(plate);
    function pals(n, b) { friends = n; for (let i = 1; i <= 4; i++) { const id = 'p' + i; if (i > n) { tiempo.leave(id); continue; } tiempo.join(id); if (i <= b) { if (!tiempo.task(id)) tiempo.begin('largo', 480, id); } else tiempo.stop(id); } }
    // Devuelve los minutos del juego que pasan en este paso.
    function flow(dt) {
      danger = c.peril?.() || people.some(p => p.mind?.chasing) ? 1 : max(0, danger - dt / 6); tiempo.danger = danger; const mine = tiempo.task(), m = me(); if (mine && (danger > .5 || m && m.speed > .8)) { tiempo.stop(); if (!mine.pace && mine.what !== 'sueno') say(danger > .5 ? 'Algo te interrumpe.' : `Dejas de ${mine.what === 'espera' ? 'esperar' : mine.what === 'faena' ? 'trabajar' : mine.what === 'viste' ? 'cambiarte' : 'descansar'}.`, danger > .5 ? 'bad' : '', {short: danger > .5 ? 'Interrumpido' : ''}); }
      const r = tiempo.step(dt); for (const d of r.done) { if (d.id === tiempo.me) ['sueno', 'faena', 'viste'].includes(d.what) || say(`${d.name}: terminado. Son las ${sky.view.clock}.`, 'good', {short: `${d.name} · listo`}); else tiempo.begin('largo', 480, d.id); } const t = tiempo.task(); plate.hidden = !t || !!t.pace; if (t) { const w = span(t.left); if (plate.dataset.w !== t.name + w) { plate.dataset.w = t.name + w; plate.replaceChildren(I.icon(doc, 'reloj'), w, I.icon(doc, 'cerrar')); plate.setAttribute('aria-label', `${t.name}: faltan ${w}. Toca para dejarlo.`); } } return r.minutes;
    }
    const world = () => { const m = me(); return {minute: (sky.view.minute || 0), me: m, danger: danger > .5, armed: c.bare() && !c.focus(), storm: sky.view.fall > .3, night: sky.view.night > .6, temp: sky.view.temp, near: p => m ? hypot(p.w.pos[0] - m.pos[0], p.w.pos[2] - m.pos[2]) : 1e9}; };
    let soldout = 0;
    function step(dt) {
      if (rumor && !sky.view.moving) rumor.step(dt, world()); if (open) { const p = open.p, m = me(); if (drawer.hidden || !drawer.classList.contains('m-dialogue')) releaseTalk(); else if (!m || !p.w || hypot(p.w.pos[0] - m.pos[0], p.w.pos[2] - m.pos[2]) > 3.6 || p.mind.chasing) close(); else p.chat = max(p.chat, 1.5); }
      if (writing && open && (writing.width !== root.innerWidth || writing.height !== root.innerHeight)) writing.resize();
      if (writing && open?.p === writing.speaker && !writing.done) {
        writing.elapsed += dt;
        const count = floor(writing.elapsed * 44);
        if (count >= writing.count) writing.complete();
        else writing.render(count);
      }
      if ((crumbs += dt) > 15) { crumbs = 0; keep(); if (rumor && market) for (const id in market.shops) { const s = market.shops[id], g = Object.keys(s.stock).find(k => s.stock[k] === 0), who = people.find(p => p.shop === id); if (g && who) rumor.tell(`ya no queda ${S.GOODS[g].name.toLowerCase()} hasta mañana.`, [who.id]); } }
      if (held && !hud.querySelector(':scope>.m-panel:not([hidden])')) { if (speechOwner === 'held') { speechOwner = null; c.tell?.(null); } for (const b of bubbles) if (b.p === held) b.left = max(b.left, 1.5); held = null; }
      // En tu plática, lo último que te dijeron se queda hasta que contestas.
      for (const b of bubbles) if (b.p && (b.left -= dt) <= 0) { if (b.at < b.list.length - 1) leaf(b, b.at + 1); else if (mine_(b.p) || [...echoes.values()].includes(b.p)) b.left = .5; else b.p = null; }
    }
    // El director conserva el nombre y el estado en su lista de vecinos.
    const state = p => p.mind.day ? `${first(p)} · ${p.mind.does}, ${Mente.feels(p, p.mind.day.needs)}` : first(p);
    function draw() {
      const top = p => [p.w.pos[0], p.w.pos[1] + (p.w.rest ? p.w.rest.seat.kind === 'acuesta' ? .9 : p.b.height * .8 : p.b.height) + .2, p.w.pos[2]];
      for (const b of [...bubbles].sort((a, b) => Number(mine_(b.p)) - Number(mine_(a.p)))) {
        const mine = mine_(b.p), w = b.p?.echo?.w;
        if (w) b.p.w.pos = [w.pos[0] + Math.sin(w.yaw) * 1.2, w.pos[1], w.pos[2] + Math.cos(w.yaw) * 1.2];
        if (!b.p?.w || b.p === open?.p && !drawer.hidden || !(mine || b.p.known)) {
          b.n.hidden = true;
          continue;
        }
        const lingering = mine || [...echoes.values()].includes(b.p);
        const opacity = (lingering ? 1 : min(1, b.left / .32)) * (b.n.classList.contains('far') ? .72 : 1);
        b.n.style.opacity = opacity.toFixed(2);
        sobre.over(b.n, b.p.w.height ? N.eye(b.p) : top(b.p), mine, true);
      }
    }
    // Lo que ve el DM: qué trae cada quien en la cabeza, qué se rumora de verdad y qué les sopla el Director.
    function dmView() {
      const box = el('div', 'm-dm'), v = rumor?.dmView(), ul = (t, l) => { if (!l.length) return; box.append(el('h3', '', t)); const u = el('ul', 'm-can'); for (const x of l) u.append(el('li', '', x)); box.append(u); }; if (v) ul('El rumor de verdad', [v.truth, ...v.labels.map((n, i) => `${n}: ${[v.tracks.truth, v.tracks.cover, v.tracks.exposure][i] ?? 0}`)]);
      const B = c.bienes?.();
      if (B?.cases?.length) ul('Denuncias del cuartel', B.cases.filter(v => v.state !== 'marca').map(v => {
        const owner = census.find(p => p.id === v.owner);
        return (owner?.name || v.owner) + ' · ' + v.state + (v.proof ? ' · mercancía reconocida' : v.witness ? ' · testigo directo' : ' · sin autor identificado');
      }));
      if (B) ul('Bolsa, arcón y lo que cree que le falta', Object.values(B.all).map(o => { const p = (c.folk || people).find(q => q.id === o.id); return p && `${first(p)}: trae ${S.coins(o.bolsa)}, guarda ${S.coins(o.arca)}. ${p.shop ? '' : 'Compraría: ' + ((B.wants(p) || []).slice(0, 3).map(g => S.GOODS[g].name.toLowerCase()).join(', ') || 'nada') + '.'}`; }).filter(Boolean));
      if (c.hogar) ul('Agua y comida en casa', Object.values(c.hogar.homes).filter(h => !h.sola).map(h => `${map.shops?.[h.id]?.name || (census.find(p => p.home === h.id) ? 'Casa de ' + first(census.find(p => p.home === h.id)) : h.id)}: tinaja ${c.hogar.say(h.id)} (${Math.round(h.agua)} litros)${h.fuera ? ', alguien fue por agua' : ''}; ${h.comida.length} de comida${h.comida.some(f => f.sal) ? ', parte en sal' : ''}.`)); ul('De qué platican', (rumor?.themes || []).map(t => `${t.who.map(id => first(census.find(p => p.id === id) || {name:id})).join(' y ')}: ${t.name} (${t.why}).`)); ul('El Director sopla', [...(v?.hints || []).slice(0, 4).map(h => `A ${h.to}: ${h.text}`), ...people.filter(p => p.mind?.day?.own).map(p => `${first(p)} cambia de planes: ${Mente.feels(p, p.mind.day.needs)}.${p.mind.day.own.hints[0] ? ' ' + p.mind.day.own.hints[0] : ''}`)]); ul('Quién te recuerda', people.filter(p => p.mind?.memory).map(p => { const m = p.mind.memory, O = root.FHMundoOjos; return `${first(p)} te vio hace ${O.say(m.ago)}; se le olvida en ${O.say(m.left)}.`; })); ul('Últimas decisiones', log.slice(0, 8)); if (map.settlement) { const E = root.FHMundoEirden, config = map.settlement, local = census.filter(p => p.day), active = local.filter(p => p.w).length, lines = [`Censo del centro: ${local.length} vecinos, ${active} con cuerpo; ${place.houses.length} edificios.`]; if (E.REALMS[config.realm] && (!config.kind || E.SIZES[config.kind])) { const w = E.settle(config.people, config); lines.push(`${w.name} de ${w.people} habitantes: ${w.houses} casas, ${w.stalls} puestos, ${w.guards} guardias (${w.watch} por turno) y ${w.levy} en leva.`, `Come ${w.food} kg y bebe ${w.water.toLocaleString('es')} litros al día.`); } else lines.push(`${config.people} habitantes del asentamiento; aún no hay datos económicos del reino ${config.realm}.`); ul('El lugar, según Eirden', lines); } return box;
    }
    // El DM puede volver a tirar el alma de alguien; se guarda en el momento.
    function reroll(p) { Soul.attach(p, {seed: p.id + Math.random()}); delete read[p.id]; keep(); }
    return {note, book, tiempo, rumor, charla, reroll, label, someone, veil, voice, bubble, hold, heard, talk, react, seen, flow, step, draw, busy, pals, dmView, close, keep, state, get friends() { return friends; }, get busyPals() { return [...tiempo.players].filter(([k, v]) => k !== tiempo.me && v).length; }, get dm() { return dm; }, set dm(v) { dm = !!v; keep(); }, get danger() { return danger; }, get talking() { return open?.p || held; }, get interlocutor() { return open?.p.w && !drawer.hidden && drawer.classList.contains('m-dialogue') ? open.p : null; }, get speaking() { return writing && !writing.done && open?.p === writing.speaker && !drawer.hidden && drawer.classList.contains('m-dialogue') ? open.p : null; }};
  }
  root.FHMundoTrato = Object.freeze({create});
})(typeof globalThis !== 'undefined' ? globalThis : this);
