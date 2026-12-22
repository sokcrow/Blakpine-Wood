/* Blakpine Wood — guiones del DM para la historia viva. Exclusivo del modo D&D. Puro.
 * El DM rellena frases («vio…», «en…», «para…») y de ahí salen los diálogos, las pistas y los
 * finales. Aquí viven las formas de historia, sus textos, las ideas listas y la limpieza de lo
 * escrito; quién hace qué y cuándo lo sigue decidiendo FHDndStory.
 *
 *   secret   alguien oculta algo y alguien lo vio
 *   dispute  dos personas quieren cosas opuestas y el pueblo toma partido
 *   threat   algo se acerca: hay quien avisa y hay quien no lo cree */
(function (root, factory) { const node = typeof module === 'object' && module.exports, api = factory(node ? require('./fh-dnd-story-text.js') : root.FHDndStoryText, node ? require('./fh-dnd-tongues.js') : root.FHDndTongues); if (node) module.exports = api; root.FHDndStoryScript = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function (words, Tongues) {
  'use strict';
  const VERSION = 1, LIMIT = 6;
  const KINDS = {
    secret: {title: 'Un secreto', icon: '🤫', help: 'Alguien oculta algo y alguien lo vio.'},
    dispute: {title: 'Una disputa', icon: '⚖️', help: 'Dos personas quieren cosas opuestas.'},
    threat: {title: 'Una amenaza', icon: '🐺', help: 'Algo se acerca y no todos lo creen.'}
  };

  /* ---------- quién pelea ---------- */
  // [hasta nivel, ficha del culpable, quienes lo acompañan]
  const GROUPS = {
    alone: {title: 'Pelea por su cuenta', many: 'enemigos', rows: [[2, 'thug', []], [4, 'veteran', []], [7, 'gladiator', []], [10, 'assassin', []], [20, 'archmage', []]]},
    undead: {title: 'Muertos vivientes', many: 'los muertos', rows: [[2, 'acolyte', ['zombie', 'zombie']], [4, 'cult-fanatic', ['skeleton', 'zombie']], [7, 'cult-fanatic', ['ghoul', 'skeleton', 'skeleton']], [10, 'cult-fanatic', ['wight', 'ghoul', 'ghoul']], [14, 'mage', ['wight', 'wight']], [20, 'archmage', ['wight', 'wight', 'ghast']]]},
    bandits: {title: 'Bandidos', many: 'los bandidos', rows: [[2, 'scout', ['bandit', 'bandit']], [4, 'thug', ['bandit', 'thug']], [7, 'bandit-captain', ['thug', 'bandit', 'bandit']], [10, 'bandit-captain', ['veteran', 'thug', 'thug']], [14, 'gladiator', ['veteran', 'veteran']], [20, 'assassin', ['gladiator', 'veteran', 'veteran']]]},
    cult: {title: 'Una secta', many: 'los encapuchados', rows: [[2, 'acolyte', ['cultist', 'cultist']], [4, 'cult-fanatic', ['cultist', 'cultist']], [7, 'cult-fanatic', ['cult-fanatic', 'cultist', 'cultist']], [10, 'mage', ['cult-fanatic', 'cult-fanatic']], [14, 'mage', ['cult-fanatic', 'cult-fanatic', 'cult-fanatic']], [20, 'archmage', ['mage', 'cult-fanatic']]]},
    wolves: {title: 'Lobos', many: 'los lobos', rows: [[2, 'scout', ['wolf', 'wolf']], [4, 'druid', ['wolf', 'wolf']], [7, 'druid', ['dire-wolf', 'dire-wolf', 'wolf']], [10, 'druid', ['winter-wolf', 'dire-wolf', 'dire-wolf']], [20, 'werewolf-hybrid', ['winter-wolf', 'winter-wolf', 'winter-wolf']]]},
    goblins: {title: 'Goblins y orcos', many: 'los goblins', rows: [[2, 'scout', ['goblin', 'goblin']], [4, 'thug', ['hobgoblin', 'goblin', 'goblin']], [7, 'bandit-captain', ['orc', 'orc', 'hobgoblin']], [10, 'gladiator', ['ogre', 'orc', 'orc']], [20, 'gladiator', ['ogre', 'ogre', 'ogre']]]},
    spiders: {title: 'Arañas gigantes', many: 'las arañas', rows: [[2, 'scout', ['giant-wolf-spider', 'giant-wolf-spider']], [4, 'druid', ['giant-spider', 'giant-wolf-spider']], [7, 'druid', ['giant-spider', 'giant-spider', 'giant-spider']], [10, 'druid', ['phase-spider', 'phase-spider', 'giant-spider']], [20, 'mage', ['phase-spider', 'phase-spider', 'phase-spider']]]},
    fiends: {title: 'Demonios', many: 'los demonios', rows: [[2, 'acolyte', ['dretch', 'dretch']], [4, 'cult-fanatic', ['imp', 'dretch']], [7, 'cult-fanatic', ['bearded-devil', 'imp']], [10, 'mage', ['bearded-devil', 'hell-hound']], [20, 'archmage', ['barbed-devil', 'barbed-devil']]]}
  };
  // Sin acompañantes propios en una amenaza no habría nada que llegara.
  const muster = (group, level) => { const rows = (GROUPS[group] || GROUPS.undead).rows; return rows.find(r => level <= r[0]) || rows.at(-1); };
  const raiders = (group, level) => { const row = muster(group === 'alone' ? 'bandits' : group, level)[2]; return row.length < 3 ? row.concat(row[0]) : row; };

  /* ---------- el formulario ---------- */
  const F = (key, type, label, lead, sample, extra) => ({key, type, label, lead, sample, ...extra});
  const FOE_CHOICES = Object.entries(GROUPS).map(([id, g]) => [id, g.title]);
  const FIELDS = {
    secret: [
      F('title', 'text', 'Título', '', 'El molino de noche', {optional: true, note: 'El jugador lo verá en su diario.'}),
      F('villain', 'person', '¿Quién oculta algo?'), F('truth', 'text', '¿Qué hace en secreto?', 'Esa persona…', 'vende el grano del pueblo a unos bandidos'), F('motive', 'text', '¿Para qué lo hace?', 'Para…', 'pagar la deuda de su hermana'),
      F('nature', 'choice', '¿Qué hay detrás?', '', '', {choices: [['evil', 'Maldad'], ['grief', 'Necesidad'], ['guardian', 'Protege a los demás']]}),
      F('witness', 'person', '¿Quién vio algo?'), F('seen', 'text', '¿Qué vio?', 'Vio…', 'a alguien cargar sacos sin luz'), F('place', 'text', '¿Dónde fue?', 'En…', 'el molino'),
      F('leader', 'person', '¿Quién decide en el pueblo?'), F('reaction', 'choice', 'Si lo descubren…', '', '', {choices: [['fight', 'Pelea'], ['yield', 'Se entrega'], ['flee', 'Huye']]}), F('foes', 'choice', '¿Con quién pelea?', '', '', {choices: FOE_CHOICES, when: s => s.reaction === 'fight'})
    ],
    dispute: [
      F('title', 'text', 'Título', '', 'El pozo viejo', {optional: true, note: 'El jugador lo verá en su diario.'}),
      F('issue', 'text', '¿Por qué discuten?', 'Por…', 'el agua del pozo viejo'), F('witness', 'person', 'Una parte'), F('wantA', 'text', '¿Qué quiere?', 'Quiere…', 'abrirlo para todo el pueblo'), F('villain', 'person', 'La otra parte'), F('wantB', 'text', '¿Qué quiere?', 'Quiere…', 'cobrar por cada cubo'),
      F('right', 'choice', '¿Quién tiene razón de verdad?', '', '', {choices: [['a', 'La primera parte'], ['b', 'La otra parte'], ['both', 'Las dos, a medias']]}), F('place', 'text', '¿Dónde hay pruebas?', 'En…', 'el archivo del templo'),
      F('leader', 'person', '¿Quién decide en el pueblo?'), F('violent', 'choice', '¿Puede acabar en pelea?', '', '', {choices: [['no', 'No'], ['yes', 'Sí, quien pierda no lo acepta']]}), F('foes', 'choice', '¿Con quién pelea?', '', '', {choices: FOE_CHOICES, when: s => s.violent === 'yes'})
    ],
    threat: [
      F('title', 'text', 'Título', '', 'Aullidos en la linde', {optional: true, note: 'El jugador lo verá en su diario.'}),
      F('foes', 'choice', '¿Qué se acerca?', '', '', {choices: FOE_CHOICES.filter(c => c[0] !== 'alone')}), F('witness', 'person', '¿Quién da el aviso?'), F('seen', 'text', '¿Qué vio?', 'Vio…', 'huellas del tamaño de un plato'), F('place', 'text', '¿Dónde fue?', 'En…', 'la linde del bosque'),
      F('villain', 'person', '¿Quién dice que no pasa nada?'), F('leader', 'person', '¿Quién decide en el pueblo?')
    ]
  };
  // Idioma de quien vio algo (o de la primera parte). Sin módulo de idiomas, la casilla no aparece.
  const TONGUE = Tongues ? [F('tongue', 'choice', '¿Habla un idioma que nadie entiende?', '', '', {choices: [['none', 'No, habla como todos'], ...Tongues.CHOICES.map(id => [id, 'Solo habla ' + Tongues.name(id)])], note: 'Si no eliges a nadie, llega alguien de fuera.'})] : [];
  const TONGUED = g => g?.tongue && g.tongue !== 'none' ? g.tongue : null;
  const COMMON = [
    F('spot', 'choice', '¿Dónde quedan las pistas?', '', '', {choices: [['around', 'A las afueras'], ['here', 'Cerca de mi personaje']]}), F('starts', 'choice', '¿Cuándo empieza?', '', '', {choices: [['now', 'Ahora'], ['night', 'Al anochecer'], ['after', 'Cuando termine otra']]}),
    F('clues', 'list', 'Pistas (si las dejas vacías, las pone el Director)', '', 'Hay harina en las botas de Bruno', {optional: true, max: 4})
  ];
  const fields = kind => { const l = FIELDS[kind] || [], i = l.findIndex(f => f.key === 'witness'); return l.slice(0, i + 1).concat(l.length ? TONGUE : [], l.slice(i + 1), COMMON); };

  /* ---------- limpiar lo que escribe el DM ---------- */
  const squash = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f{}«»]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim();
  const lower = s => s.replace(/^(\p{Lu})(?=\p{Ll}|\s)/u, c => c.toLowerCase());
  // Quita el arranque que el formulario ya pone («vio», «para», «en»…) y el punto final.
  const phrase = (v, lead, keep = false) => { let s = squash(v, 160).replace(/[.;,:…]+$/, '').replace(lead, ''); return keep && !/^(el|la|los|las|un|una|unos|unas|su|sus|mi|al|a)\s/i.test(s) ? s : lower(s); };
  const LEAD = {truth: /^(que\s+)?/i, motive: /^(para|por)\s+/i, seen: /^(que\s+)?(vio|vi|ve)\s+/i, place: /^en\s+/i, issue: /^por\s+/i, wantA: /^(que\s+)?quiere\s+/i, wantB: /^(que\s+)?quiere\s+/i};
  // De «pagar la deuda de su hermana» a «pagar la deuda de mi hermana»: lo dice quien lo hace.
  const mine = s => String(s || '').replace(/\bsus\b/gi, 'mis').replace(/\bsu\b/gi, 'mi').replace(/([aeiéí]r)se(lo|la|los|las)?\b/gi, '$1me$2').replace(/\bse\b(?=\s+(ha|han|había|hizo|fue)\b)/gi, 'me').replace(/\bél mismo\b|\bella misma\b/gi, 'mí');
  function normalize(raw) {
    const kind = KINDS[raw?.kind] ? raw.kind : 'secret', s = {version: VERSION, kind};
    for (const f of fields(kind)) {
      const v = raw?.[f.key];
      if (f.type === 'choice') s[f.key] = f.choices.some(c => c[0] === v) ? v : f.key === 'foes' ? kind === 'threat' ? 'wolves' : 'bandits' : f.choices[0][0];
      else if (f.type === 'person') s[f.key] = typeof v === 'string' && v ? v.slice(0, 90) : null;
      else if (f.type === 'list') s[f.key] = (Array.isArray(v) ? v : []).map(t => squash(t, 180)).filter(Boolean).slice(0, f.max);
      else s[f.key] = f.key === 'title' ? squash(v, 48) : phrase(v, LEAD[f.key], f.key === 'place' || f.key === 'issue');
    }
    if (raw?.after) s.after = String(raw.after).slice(0, 60);
    if (!s.title) s.title = s.place || s.issue ? cap(words.tidy('Lo de ' + (kind === 'dispute' ? s.issue : s.place))).slice(0, 48) : KINDS[kind].title;
    return s;
  }
  const cap = s => s.replace(/^\p{Ll}/u, c => c.toUpperCase());
  // Lo que falta para poder empezar, en palabras.
  function problems(raw) {
    const s = normalize(raw), out = fields(s.kind).filter(f => f.type === 'text' && !f.optional && !s[f.key]).map(f => ({key: f.key, text: 'Falta: ' + f.label})), who = ['witness', 'villain', 'leader'].filter(k => s[k]);
    who.forEach((k, i) => { if (who.slice(0, i).some(j => s[j] === s[k])) out.push({key: k, text: 'Una misma persona no puede tener dos papeles.'}); }); return out;
  }
  const slots = g => ({q: g.seen || '', Q: g.seen ? g.place && !g.seen.toLowerCase().includes(g.place.toLowerCase()) ? g.seen + ' en ' + g.place : g.seen : '', d: g.truth || '', k: g.motive || '', K: mine(g.motive), i: g.issue || '', A: g.wantA || '', B: g.wantB || '', X: mine(g.wantA), Y: mine(g.wantB), g: GROUPS[g.foes]?.many || 'los enemigos'});
  const topic = g => cap(words.tidy('lo de ' + (g.kind === 'dispute' ? g.issue : g.place)));

  /* ---------- lo que dice la gente ---------- */
  const GREET = ['¿Vienes de lejos, {h}? Aquí de noche se cierra con tranca.', 'Cara nueva. Bienvenida la compañía, {h}.', '¿Buscas posada, {h}? La sopa es mala, pero caliente.', '{h}, si te hablan de lo de {p}, yo no me meto.'];
  const FACT = ['¿Supiste? {o}', 'Oye, {b}: {o}', '{o} Te lo cuento como me lo contaron.', 'No se habla de otra cosa. {o}'];
  const PACKS = {
    secret: {
      tell: ['Te juro que vi {Q}.', '{b}, escúchame. Vi {Q}. No me lo estoy inventando.', 'Fue {t}. Vi {Q}.', 'No bebí nada, {b}. Vi {Q}.'], tellProof: ['Mira esto, lo encontré en {p}. ¿Ahora me crees?', 'Traje pruebas, {b}. Esto estaba en {p}.', 'Esto no es un cuento. Tócalo, si quieres.'],
      tellName: ['Fue {s}, {b}. No tengo ninguna duda.', '{s} estaba ahí. Nos miramos un segundo.', 'No me mires así: {s} no es quien crees.'], tellShy: ['Yo… bueno, igual no era nada. Pero vi algo en {p}.', 'Sé cómo suena. Por eso casi no te lo digo.'],
      askHelp: ['¡Oye, {h}! Tú vienes de fuera, a ti sí te van a creer. Vi {Q}.', '{h}, espera. Necesito que alguien me crea: vi {Q}.', 'Ayúdame, {h}. Algo pasa en {p} y aquí nadie quiere oírlo.'], found: ['¡Lo sabía! Aquí hay algo.', 'Aquí está. Con esto no podrán reírse.'], notFound: ['Nada. Ni una marca.', 'Alguien limpió esto. Alguien sabía que yo vendría.'],
      believe: ['Te creo. Eso explica muchas cosas.', 'Tienes la cara de quien lo vio de verdad. ¿Qué hacemos?', 'Ya me parecía raro lo de {p}.', 'Entonces hay que hablar con {l}.'], unsure: ['No sé qué pensar, {w}.', 'Raro sí es. Pero habrá una explicación.', 'Tráeme algo que pueda ver y hablamos.'],
      laugh: ['Deja la sidra, {w}.', 'Ja. ¿Y qué más viste?', '¿En {p}? Anda ya, {w}.', 'Otra vez con eso. Ve a descansar.'], laughAt: ['¿Tú también, {h}?', 'Ja. Se ve que acabas de llegar, {h}.', 'Eso te lo contó {w}, ¿verdad? Me lo imaginaba.', 'Llevo aquí toda la vida, {h}. En {p} nunca pasa nada.'],
      deny: ['¿{w}? Pobre alma, duerme fatal. No le hagas caso, {b}.', 'Yo pasé por {p} {t} y no había nada raro.', '{b}, tú tienes más cabeza que eso.', 'Pregúntate qué gana {w} contando esas cosas.'], slip: ['Yo no estaba ahí esa noche… digo, ¿qué noche?', 'En {p} no hay nada que ver. Nada. ¿Por qué lo preguntas?', '¿Esto? Es… de la cocina.'],
      threaten: ['Bonita noche, {w}. Sería una pena que te perdieras por {p}.', 'Sigues hablando, {w}. Curioso. Yo en tu lugar pararía.', 'Olvida lo que viste, {w}. Es un consejo. El primero y el último.'], warn: ['Por favor, {w}. Deja lo de {p}. No sabes en qué te metes.', 'Si te digo que te alejes de {p}, es por ti. Créeme eso, al menos.'],
      court: ['Un gusto, {h}. La gente aquí se aburre y se inventa cosas. No les hagas caso.', '{h}, se nota que eres de fiar. Si alguien te habla de {p}, ven conmigo primero.', 'Alguien con tus talentos podría ganar mucho siendo discreto, {h}.'], greet: GREET, fact: FACT,
      gossipYes: ['Oye, {b}: vieron {Q}. {x}', '¿Supiste lo de {p}? {w} vio {Q}. {x}', 'Yo no me acercaría a {p}. {x}'], gossipNo: ['{w} anda contando cuentos otra vez.', '{w} necesita dormir. Y los demás, silencio.', 'No le sigas la corriente a {w}, por favor.'],
      exposedEvil: ['Está bien. Fui yo. ¿Y qué van a hacer?', 'Ya me cansé de sonreírles. Quiero {K}, y ustedes estorban.'], exposedGrief: ['No quería hacerle daño a nadie. Solo quería {K}.', 'Sí, fui yo. No encontré otra forma de {K}.'], exposedGuardian: ['No entienden nada. Lo hago para {K}.', '¿Querían la verdad? Alguien tenía que hacerlo, para {K}.'],
      scream: ['¡Auxilio! ¡Alguien!', '¡Déjame! ¡Auxilio!'], redeemed: ['Nadie me había ofrecido otra salida, {h}. La tomo.', 'Está bien. Lo dejo hoy mismo, y repararé lo que pueda.'], guide: ['Te lo marco: ahí, y ahí. Yo no pienso volver.', 'Mira bien en {p}. Y no digas que te lo conté yo.'],
      after: {vindicated: ['{w} lo dijo desde el principio.', 'Le debo una disculpa a {w}. Todos se la debemos.'], redeemed: ['{v} está cumpliendo su palabra. Por ahora.', 'Raro, ¿no? Dormimos mejor que nunca.'], pact: ['{w} se fue sin despedirse. Qué cosas.', 'Ya nadie habla de {p}. Mejor así.'], silenced: ['¿Has visto a {w}? No abre la puerta desde anoche.', 'Todo está demasiado en calma.'], guardian: ['Resulta que {v} nos cuidaba desde siempre.', 'Y yo pensando mal de {v}…'], fled: ['La casa de {v} amaneció vacía. Ni la cama deshizo.', 'Al menos ya sabemos que {w} no mentía.']}
    },
    dispute: {
      tell: ['{b}, piénsalo: solo quiero {X}.', 'Lo de {i} es sencillo. Quiero {X}, y {v} no me deja.', 'Siempre igual con {i}. ¿Te parece justo, {b}?'], tellProof: ['Mira esto, {b}. ¿Ahora quién tiene razón?', 'Traje pruebas. Estaban en {p}.'], tellName: ['{b}, {v} solo piensa en {B}. ¿Y los demás qué?'], tellShy: ['No me gusta pedir, {b}. Pero necesito que me apoyes.'],
      askHelp: ['{h}, tú vienes de fuera: juzga tú. Quiero {X}, y {v} quiere {B}.', '¡Oye, {h}! Aquí ya nadie es neutral. ¿Me escuchas un momento? Es por {i}.'], seek: ['Las palabras se las lleva el viento. En {p} tiene que haber algo.'], found: ['¡Aquí está! Que lo lea quien quiera.'], notFound: ['Nada. Tanto polvo para nada.'],
      afraid: ['Hoy no quiero hablar de eso.', 'Mejor otro día, ¿sí?'], believe: ['Tienes razón. Cuenta conmigo.', 'Visto así, es lo justo.', 'Se lo diré a {l}.'], unsure: ['No sé. Cada parte tiene algo de razón.', 'Déjame pensarlo.', 'No me hagas elegir entre ustedes.'], laugh: ['No me metas en eso.', '¿Otra vez con {i}? Qué cansancio.', 'Con todo respeto, {w}: no.'], laughAt: ['Tú no sabes cómo son las cosas aquí, {h}.', 'Te mandó {w}, ¿verdad?'],
      deny: ['{b}, no te dejes llevar. Quiero {Y}, y nos conviene a todos.', '{w} cuenta solo su mitad de la historia.', 'Si {w} se sale con la suya, mañana nos arrepentimos.'], discredit: ['¿{w}? Pregunta cuántos tratos ha cumplido.', '{w} habla de justicia cuando le conviene, {b}.'], slip: ['Bueno, el papel dice otra cosa… digo, ¿qué papel?'],
      threaten: ['Se me acaba la paciencia, {w}.', 'La próxima vez no vengo a hablar, {w}.'], warn: ['{w}, todavía podemos arreglarlo entre nosotros.', 'No quiero pelear contigo, {w}. Pero no voy a ceder.'], defy: ['Di lo que quieras, {v}. No me muevo.', '¿Eso es una amenaza, {v}? Qué pena.'], cower: ['Está bien, está bien. Hoy no digo más.'],
      court: ['{h}, seguro ya te fueron con el cuento. Escúchame a mí también: solo quiero {Y}.', 'No te pongas de un lado sin oír los dos, {h}. Quiero {Y}. Nada más.'], greet: ['¿Vienes de lejos, {h}? Llegas en mal momento: aquí se discute por {i}.', 'Cara nueva. Bienvenida la compañía, {h}.', '{h}, si te preguntan por {i}, di que no sabes nada.'], fact: FACT,
      nod: ['Eso pensaba yo.', 'Tiene sentido.', 'Pues sí, visto así…'], frown: ['No me convences.', 'Hablas mucho y respondes poco.', 'Eso no fue lo que pregunté.'], gossipYes: ['Yo estoy con {w} en lo de {i}.', '{w} solo quiere {A}. No es tanto pedir.'], gossipNo: ['{v} tiene razón en lo de {i}.', 'Si fuera por {w}, esto sería un desastre.'], gossipAsk: ['¿Y tú con quién estás? ¿Con {w} o con {v}?'],
      assembly: ['Se acabó. Hoy se decide lo de {i}, aquí y delante de todos.'], rulingA: ['He oído bastante. Se hará como pide {w}.', 'Que así sea: gana {w}. Y no quiero oír más de {i}.'], rulingB: ['He oído bastante. Se hará como pide {v}.', 'Que así sea: gana {v}. Y no quiero oír más de {i}.'], accordYes: ['Con eso puedo vivir. Si {o} también acepta, claro.', 'Está bien, {h}. Cedo un poco. Que ceda también {o}.'], accordNo: ['No. Ceder es perder, {h}.', 'Bonitas palabras. Que empiece {o}.'], accord: ['Hecho. Y que nadie diga que no se puede hablar.'], angry: ['¿Así? Entonces se arregla a golpes.', 'No acepto esa decisión. Ni hoy ni nunca.'], guide: ['Si hay papeles, están en {p}.'], scream: ['¡Auxilio! ¡Alguien!'], calm: ['Gracias por escuchar sin gritar. Ya nadie lo hace.'], calmNo: ['Ahora no. Déjame.'],
      after: {sideA: ['{w} ya tiene lo que quería. A ver cuánto dura la paz.', '{v} no saluda desde aquel día.'], sideB: ['{v} se salió con la suya.', '{w} ya ni pasa por la plaza.'], accord: ['Se dieron la mano. Yo lo vi, y todavía no lo creo.', 'Quién diría que se podía hablar de {i} sin gritos.']}
    },
    threat: {
      tell: ['Vienen {g}, {b}. Vi {Q}.', '{b}, hay que cerrar las puertas. Vi {Q}.', 'Te lo juro: vi {Q}. Y no era lo único.'], tellProof: ['Mira esto: estaba en {p}. ¿Te parece poca cosa?', 'Traje pruebas, {b}. Y cada noche están más cerca.'], tellShy: ['Ojalá me equivoque. Pero vi algo en {p}.', 'Sé cómo suena. Por eso casi no te lo digo.'], tellName: ['Vienen {g}, {b}. Y {v} no quiere verlo.'],
      askHelp: ['¡Oye, {h}! ¿Sabes pelear? Vi {Q}, y aquí nadie quiere prepararse.', '{h}, espera. Vienen {g} y a mí no me hacen caso.'], seek: ['Tengo que enseñarles algo. Vuelvo a {p}.'], found: ['Esto es de hoy. Están más cerca.', '¡Lo sabía! Que vengan a verlo.'], notFound: ['Nada. Pero siguen ahí, lo sé.'],
      believe: ['Habrá que prepararse.', 'Voy por algo que corte.', 'Hay que decírselo a {l}, ya.'], unsure: ['¿Y si es otra falsa alarma?', 'Puede ser. Puede que no.', 'Tráeme algo que pueda ver y hablamos.'], laugh: ['Un día {g} te van a quitar el sueño, {w}.', 'Sería el viento, {w}.', 'Otra vez con eso. Ve a descansar.'], laughAt: ['¿Tú también, {h}?', 'Aquí nunca ha pasado nada, {h}. Nunca.', 'Eso te lo contó {w}, ¿verdad?'],
      deny: ['No pasa nada, {b}. {w} se asusta de su sombra.', 'Llevo años aquí y nunca ha venido nada.', 'Si cerramos por cada susto, nadie come, {b}.'], discredit: ['La última vez {w} nos tuvo toda la noche en vela por un gato.', 'Yo quiero mucho a {w}, pero no se puede vivir con miedo.'], slip: ['Bueno… algo sí oí. Pero no quiero que cunda el pánico.'], warn: ['{w}, deja de asustar a la gente.', 'Por favor, {w}. Hay niños escuchando.'], threaten: ['{w}, ya basta.'], defy: ['Cuando vengan, {v}, me vas a dar la razón.'], cower: ['Está bien. Ya no digo nada.'],
      court: ['{h}, no les sigas la corriente. Aquí lo único peligroso es el aburrimiento.', 'Seguro que ya te hablaron de {p}, {h}. Son cuentos para no trabajar.'], greet: ['¿Vienes de lejos, {h}? ¿Viste algo raro en el camino?', 'Cara nueva. Bienvenida la compañía, {h}.', '{h}, ¿esa ropa aguanta un golpe? Por preguntar.'], fact: FACT, nod: ['Eso pensaba yo.', 'Mejor así. Bastante hay que hacer.'], frown: ['Ojalá tengas razón. Yo atranco la puerta igual.', 'Eso no me tranquiliza.'],
      gossipYes: ['Oye, {b}: vienen {g}. {x}', '{w} vio {Q}. {x}', 'Yo no me acercaría a {p}. {x}'], gossipNo: ['{w} anda asustando a la gente otra vez.', 'Ni {g} ni nada. Miedo, eso es todo.'], assembly: ['¡Todos aquí! Cierren puertas y saquen lo que tengan. Esta vez le creemos a {w}.'], scream: ['¡Ya están aquí!', '¡Vienen! ¡Vienen por todos lados!'], guide: ['Te lo marco. Ve con luz y no vayas despacio.', 'Mira en {p}. Y vuelve antes de que oscurezca.'],
      after: {held: ['Si no nos preparamos, hoy no lo contamos.', '{v} ya no dice nada. Mejor.'], saved: ['Nadie hizo caso a {w}. Nadie. Y míranos.', 'Si no es por {h}, hoy no hay pueblo.'], overrun: ['Aún huele a humo.', '{w} nos lo dijo. Y nos reímos.']}
    }
  };
  const DETAIL = [['', 'Eso me contaron.', 'Y no fue la primera vez.'], ['Dicen que hay más gente metida.', 'Mi prima jura que fue peor.', 'Y que se oían voces.'], ['¡Y que hubo sangre! O eso dicen.', 'Dicen que ya pasó en otro pueblo.', 'Eso trae desgracia, acuérdate.']];

  /* ---------- pistas que pone el Director si el DM no escribe las suyas ---------- */
  const AUTO = {
    secret: g => [{icon: 'survival', skill: 'survival', dc: 11, title: 'Huellas', text: 'Alguien viene aquí a menudo: siempre de noche y siempre con prisa.'}, {icon: 'investigation', skill: 'investigation', dc: 13, title: 'Algo fuera de lugar', text: {evil: 'Esto no fue un descuido. Lo planearon con calma.', grief: 'Quien hizo esto tenía miedo. Hay señales de que quiso parar.', guardian: 'Todo está puesto para que nadie se acerque… por su bien.'}[g.nature], tells: true}, {icon: 'perception', skill: 'perception', dc: 12, title: 'Un trozo de tela', text: 'Se enganchó al pasar. Es del mismo color que la ropa de {v}.', points: true}, {icon: 'history', skill: 'history', dc: 12, title: 'Una nota a medio quemar', text: 'Es la letra de {v}. Solo se lee: «…para {K}».', points: true}],
    dispute: g => [{icon: 'history', skill: 'history', dc: 11, title: 'Una marca antigua', text: 'Esta pelea por {i} viene de lejos: la empezaron otros.'}, {icon: 'investigation', skill: 'investigation', dc: 13, title: 'Un papel con sello', text: {a: 'El sello es bueno. Le da la razón a {w}.', b: 'El sello es bueno. Le da la razón a {v}.', both: 'El sello es bueno. Dice que es de las dos partes.'}[g.right], points: true, tells: true}, {icon: 'insight', skill: 'insight', dc: 12, title: 'Una carta sin enviar', text: '{v} la escribió y no se atrevió a mandarla: «Si {w} me lo pidiera bien, hablaríamos».'}, {icon: 'perception', skill: 'perception', dc: 12, title: 'Tierra removida', text: 'Alguien quiso esconder algo sobre {i} y se arrepintió a medias.'}],
    threat: () => [{icon: 'survival', skill: 'survival', dc: 11, title: 'Rastros frescos', text: 'Pasaron por aquí hace unas horas. Son varios y van hacia las casas.', points: true}, {icon: 'investigation', skill: 'investigation', dc: 12, title: 'Un escondite', text: 'Llevan días vigilando el pueblo desde aquí.', points: true}, {icon: 'nature', skill: 'nature', dc: 12, title: 'Demasiado silencio', text: 'No queda ni un animal cerca. Algo los espantó.'}, {icon: 'medicine', skill: 'medicine', dc: 12, title: 'Sangre seca', text: 'No es de animal. Alguien ya se cruzó con {g}.', points: true}]
  };
  const SKILLS = ['investigation', 'perception', 'survival', 'history'];
  const clues = g => { const auto = AUTO[g.kind](g); if (!g.clues.length) return auto; return g.clues.map((text, i) => ({icon: SKILLS[i % 4], skill: SKILLS[i % 4], dc: 12, title: 'Una pista', text, points: true, own: true})).concat(auto.slice(0, Math.max(0, 3 - g.clues.length))); };

  /* ---------- finales ---------- */
  const ENDINGS = {
    secret: {
      vindicated: ['{w} tenía razón', '{v} cayó y se supo todo: {v} {d}. Nadie vuelve a dudar de {w}.'], redeemed: ['Otra salida', '{v} lo deja y promete reparar el daño. {w} por fin duerme.'], pact: ['Un favor en la oscuridad', 'Guardaste el secreto de {v}. {w} se marcha sin que nadie le crea. Alguien te debe un favor.'],
      silenced: ['Nadie quiso escuchar', 'Nadie le creyó a {w}, y ya no está para insistir. {v} sigue como si nada.'], guardian: ['La razón de {v}', 'Era verdad que {v} {d}. Pero lo hacía para {k}, y ahora el pueblo le ayuda.'], fled: ['Una casa vacía', '{v} se fue antes del amanecer. Ya todos saben lo que hacía: {v} {d}.'],
      lost: ['{w} tenía razón', '{v} cayó y se supo todo. {w} no vivió para oír las disculpas; ahora la plaza lleva su nombre.'], late: ['Nadie quiso escuchar', 'Todos lo vieron, pero tarde. {v} se llevó a {w}. Nadie habla de otra cosa… en voz baja.'], left: ['Nadie quiso escuchar', '{w} hizo su bolsa y se fue del pueblo. Lo de {p} sigue ocurriendo.']
    },
    dispute: {sideA: ['Se hizo como pedía {w}', 'El pueblo decidió sobre {i}: {w} consigue {A}. {v} no dice nada, y eso pesa más que un grito.'], sideB: ['Se hizo como pedía {v}', 'El pueblo decidió sobre {i}: {v} consigue {B}. {w} se va a casa sin mirar atrás.'], accord: ['Un apretón de manos', '{w} y {v} cedieron un poco cada parte. Lo de {i} se acabó sin vencedores, y sin enemigos.']},
    threat: {held: ['El pueblo resistió', 'Vinieron {g} y encontraron las puertas cerradas y a la gente en pie. {w} no presume, pero sonríe.'], saved: ['Por muy poco', 'Vinieron {g} y nadie estaba listo, salvo tú. {w} avisó, y ahora todos lo saben.'], overrun: ['Nadie quiso escuchar', 'Vinieron {g} y se llevaron lo que quisieron. {w} avisó. Nadie quiso escuchar.']}
  };
  const RIGHT = {sideA: {b: ' Pero la prueba decía otra cosa, y alguien lo sabe.'}, sideB: {a: ' Pero la prueba decía otra cosa, y alguien lo sabe.'}};
  const XP = {silenced: 40, late: 40, left: 40, overrun: 40, sideA: 80, sideB: 80};
  function ending(g, id, ctx, variant) { const row = ENDINGS[g.kind][variant || id] || ENDINGS[g.kind][id]; const f = t => words.fill(t, ctx); return {title: f(row[0]), text: f(row[1] + (RIGHT[id]?.[g.right] && ctx.proved ? RIGHT[id][g.right] : '')), xp: XP[variant || id] ?? 150}; }

  /* ---------- ideas listas ---------- */
  const IDEAS = [
    {kind: 'secret', title: 'El molino de noche', truth: 'vende el grano del pueblo a unos bandidos', motive: 'pagar la deuda de su familia', nature: 'grief', seen: 'a alguien cargar sacos sin luz', place: 'el molino', reaction: 'yield', foes: 'bandits'},
    {kind: 'secret', title: 'Voces bajo el altar', truth: 'reúne a una secta bajo el altar', motive: 'conseguir el poder de su maestro', nature: 'evil', seen: 'a varios encapuchados bajar con velas', place: 'el templo viejo', reaction: 'fight', foes: 'cult'},
    {kind: 'secret', title: 'La puerta tapiada', truth: 'mantiene encerrada a una criatura bajo su casa', motive: 'que no le haga daño a nadie', nature: 'guardian', seen: 'a alguien dejar comida ante una puerta tapiada', place: 'el sótano de la posada', reaction: 'yield', foes: 'alone'},
    {kind: 'secret', title: 'El nombre prestado', truth: 'vive con el nombre de otra persona', motive: 'quedarse con las tierras', nature: 'evil', seen: 'un retrato quemado con la cara recortada', place: 'la casa grande', reaction: 'flee', foes: 'alone'},
    {kind: 'dispute', title: 'El pozo viejo', issue: 'el agua del pozo viejo', wantA: 'abrirlo para todo el pueblo', wantB: 'cobrar por cada cubo', right: 'a', place: 'el archivo del templo', violent: 'no', foes: 'bandits'},
    {kind: 'dispute', title: 'La tierra del medio', issue: 'la tierra del medio', wantA: 'sembrarla esta temporada', wantB: 'dejarla para su ganado', right: 'both', place: 'los mojones del camino', violent: 'yes', foes: 'alone'},
    {kind: 'dispute', title: 'La campana rota', issue: 'la campana rota', wantA: 'fundirla para hacer arados', wantB: 'arreglarla aunque cueste una fortuna', right: 'b', place: 'el campanario', violent: 'no', foes: 'cult'},
    {kind: 'threat', title: 'Aullidos en la linde', foes: 'wolves', seen: 'huellas del tamaño de un plato', place: 'la linde del bosque'},
    {kind: 'threat', title: 'Humo en la loma', foes: 'goblins', seen: 'tres hogueras apagarse a la vez', place: 'la loma'},
    {kind: 'threat', title: 'Palabras de lejos', tongue: 'primordial', foes: 'fiends', seen: 'el agua volverse negra', place: 'el manantial'},
    {kind: 'dispute', title: 'El martillo ajeno', tongue: 'dwarvish', issue: 'el martillo de la forja', wantA: 'llevárselo a su familia', wantB: 'quedárselo porque lo pagó', right: 'both', place: 'la forja', violent: 'no', foes: 'bandits'},
    {kind: 'threat', title: 'Hilos en el puente', foes: 'spiders', seen: 'un caballo entero envuelto en seda', place: 'el puente viejo'}
  ];
  const idea = (random = Math.random, not = []) => { const free = IDEAS.filter(i => !not.includes(i.title)), list = free.length ? free : IDEAS; return normalize(list[Math.min(list.length - 1, Math.floor(random() * list.length))]); };

  // Tres frases de muestra con lo escrito hasta ahora: el DM ve al momento si suena bien.
  function preview(raw, name = {}) {
    // Lo que falta por escribir suena con el ejemplo de su casilla.
    const g = normalize(raw); for (const f of fields(g.kind)) if (f.type === 'text' && !g[f.key]) g[f.key] = f.sample; const ctx = {a: '', b: name.leader || 'Berta', w: name.witness || 'Hilario', v: name.villain || 'Nerea', s: name.villain || 'Nerea', l: name.leader || 'Berta', h: name.hero || 'forastero', p: g.place || '…', t: 'anoche', o: '', f: name.witness || 'Hilario', ...slots(g)}, pack = PACKS[g.kind];
    for (const k of Object.keys(ctx)) if (ctx[k] === '' && 'qQdkKiABXYp'.includes(k)) ctx[k] = '…'; const say = t => words.fill(t, ctx);
    return g.kind === 'secret' ? [{who: ctx.w, text: say(pack.tell[0])}, {who: ctx.v, text: say(pack['exposed' + {evil: 'Evil', grief: 'Grief', guardian: 'Guardian'}[g.nature]][g.nature === 'evil' ? 1 : 0])}, {who: '', text: say('Al final se sabrá: {v} {d}.')}]
      : g.kind === 'dispute' ? [{who: ctx.w, text: say(pack.tell[1])}, {who: ctx.v, text: say(pack.deny[0])}, {who: ctx.l, text: say(pack.assembly[0])}] : [{who: ctx.w, text: say(pack.tell[0])}, {who: ctx.v, text: say(pack.deny[0])}, {who: ctx.l, text: say(pack.assembly[0])}];
  }
  for (const [id, pack] of Object.entries(PACKS)) words.PACKS[id] = pack; words.DETAILS.secret = words.DETAILS.threat = DETAIL;
  return Object.freeze({VERSION, LIMIT, KINDS, GROUPS, FIELDS, fields, normalize, problems, slots, topic, mine, clues, ending, muster, raiders, TONGUED, IDEAS, idea, preview, PACKS, ENDINGS});
});
