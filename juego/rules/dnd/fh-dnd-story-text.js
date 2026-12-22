/* Blakpine Wood — lo que dice la gente en la historia viva. Exclusivo del modo D&D.
 * Las frases se arman con lo que pasó de verdad (quién, dónde, cuándo, quién lo contó, qué tan
 * deformado llegó y si le creyeron). No inventa hechos: solo pone palabras a los de FHDndStory. */
(function (root, factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; root.FHDndStoryText = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // {a} quien habla · {b} quien escucha · {w} testigo · {v} culpable · {s} sospechoso · {n} cuántos muertos · {p} lugar · {t} cuándo · {f} quién se lo contó · {x} detalle añadido por el rumor · {h} forastero
  const LINES = {
    // Testigo
    tell: ['Te juro que los vi {t}: {n} caminando en {p}, y alguien los guiaba.', '{b}, escúchame. {t} había {n} en {p}. No respiraban.', 'No bebí nada. {n}, en {p}. Y una voz les daba órdenes.', 'Olía a tierra abierta. {n}, {b}. Los conté dos veces.'],
    tellProof: ['Mira esto, lo encontré en {p}. ¿Ahora me crees?', 'Traje pruebas: huellas que arrastran los pies. Ven a {p} y verás.', 'Esto no es un cuento, {b}. Tócalo: es ceniza de tumba.'],
    tellName: ['Fue {s}. Reconocí la voz, {b}.', '{s} estaba ahí, con las manos en alto. Los muertos le obedecían.', 'No me mires así: {s} no es quien crees.'],
    tellShy: ['Yo… bueno, igual no era nada. Pero vi algo en {p}.', 'Sé cómo suena. Por eso casi no te lo digo.'],
    askHelp: ['¡Oye, {h}! Tú vienes de fuera, a ti sí te van a creer. ¡Hay muertos andando en {p}!', '{h}, espera. Necesito que alguien me crea. Vi {n} en {p}.', 'Ayúdame, {h}. Aquí todos piensan que perdí la cabeza.'],
    seek: ['Si no me creen a mí, creerán a sus ojos. Vuelvo a {p}.', 'Tiene que quedar algo en {p}. Una huella, lo que sea.'],
    found: ['¡Lo sabía! Esto lo dejaron ellos.', 'Aquí está. Con esto no podrán reírse.'], notFound: ['Nada. La lluvia, el viento… nada.', 'Alguien barrió esto. Alguien sabía que yo vendría.'],
    afraid: ['No… no vi nada. Déjalo.', 'Mejor hablamos otro día, ¿sí?', 'No pronuncies eso aquí.'],
    // Respuestas de quien escucha
    believe: ['Que los dioses nos cuiden… te creo.', 'Eso explica los ruidos de anoche.', 'Tienes la cara de quien lo vio de verdad. ¿Qué hacemos?', 'Voy a atrancar la puerta. Y a contarlo.'],
    unsure: ['No sé qué pensar, {w}.', 'Raro sí es. Pero, ¿muertos?', 'Tráeme algo que pueda ver y hablamos.'],
    laugh: ['¿Muertos? Muerto de sueño estás tú, {w}.', 'Ja. ¿Y también volaban?', 'Deja la sidra, {w}.', 'Otra vez con eso. Ve a descansar.'],
    laughAt: ['¿Muertos? ¿Tú también, {h}?', 'Ja. Se ve que acabas de llegar, {h}.', 'Eso te lo contó {w}, ¿verdad? Me lo imaginaba.', 'Llevo aquí toda la vida, {h}. En ese bosque solo hay ciervos.'],
    // Culpable
    deny: ['¿{w}? Pobre alma, no duerme desde el invierno. Eran leñadores, {b}.', 'Yo pasé por {p} {t}. Había niebla y dos ciervos. Nada más.', 'Muertos que andan… {b}, tú tienes más cabeza que eso.', 'Pregúntate qué gana {w} asustando a la gente.'],
    discredit: ['{w} me debe dinero, ¿sabías? Ahora inventa cosas para que no se lo recuerde.', 'No quería decirlo, pero {w} habla solo por las noches.', 'La última vez fue un lobo del tamaño de una casa. ¿Te acuerdas, {b}?'],
    slip: ['Eran solo tres… digo, seguro eran ciervos.', 'En {p} nadie cava a esa hora. Quiero decir… eso imagino.', '¿Mis manos? Es ceniza. Del horno.'],
    threaten: ['Bonita noche, {w}. Sería una pena que te perdieras en {p}.', 'Los muertos no cuentan historias, {w}. Tú sigues contándolas. Curioso.', 'Olvida lo que viste y dormirás. No lo olvides, y no dormirás solo.'],
    warn: ['Por favor, {w}. No vuelvas a {p}. No sabes lo que hay debajo.', 'Si te digo que te alejes de {p}, es por ti. Créeme eso, al menos.'],
    defy: ['No me asustas. Y ahora sé que fuiste tú, {v}.', '¿Por qué te importa tanto lo que vi, {v}?'], cower: ['Está bien. No vi nada.', 'Ya… ya entendí.'],
    court: ['Un gusto, {h}. La gente aquí se aburre y ve fantasmas. No les hagas caso.', '{h}, se nota que eres de fiar. Si alguien te habla de muertos, ven conmigo primero.', 'Alguien con tus talentos podría ganar mucho siendo discreto, {h}.'],
    lost: ['No entiendo ni una palabra.', '¿Alguien sabe qué dice?', 'Lo siento, no hablo tu idioma.'],
    plea: ['¡Por favor, {h}! Alguien tiene que escucharme. Es importante.', '¿Tú sí me entiendes, {h}? Llevo todo el día hablando y nadie me hace caso.', 'Espera, {h}, no te vayas. Tengo que contarte algo.'],
    greet: ['¿Vienes de lejos, {h}? Aquí de noche se cierra con tranca.', 'Cara nueva. Bienvenida la compañía, {h}.', '{h}, si oyes cosas del bosque, no hagas mucho caso. O sí. No sé.', '¿Buscas posada, {h}? La sopa es mala, pero caliente.', 'Oye, {h}, ¿tú crees en los muertos que andan?'],
    nod: ['Eso pensaba yo.', 'Ya decía yo que era raro.', 'Tienes razón. Pobre {w}.'], frown: ['Hmm. ¿Y tú qué hacías por {p} {t}?', 'Hablas demasiado para no saber nada, {v}.', 'Eso no fue lo que me preguntaste, {v}…'],
    // Chismes
    gossipYes: ['Oye, {b}: {f} dice que hay {n} en {p}. {x}', '¿Supiste? Muertos. {n}. En {p}. {x}', 'Yo no me acercaría a {p}. {x}'],
    gossipNo: ['{w} anda contando cuentos otra vez.', 'Que si muertos, que si voces… {w} necesita dormir.', 'No le sigas la corriente a {w}, por favor.'],
    gossipName: ['Yo solo digo que {s} nunca está en casa de noche.', 'Vi barro negro en la puerta de {s}. Saca tus cuentas.', 'Si alguien aquí guarda un secreto, es {s}.'],
    gossipAsk: ['¿Tú qué piensas de lo de {w}?', '¿Oíste algo raro {t}?'],
    ok: ['¿En serio?', 'No me digas.', 'Se lo voy a contar a todos.', 'Mejor cierro temprano.'], meh: ['Si tú lo dices…', 'Ajá.', 'No me metas en eso.'],
    small: ['Va a llover. Me duele la rodilla.', 'El pan subió otra vez.', '¿Viste a las cabras? Andan inquietas.', 'Mañana hay que arreglar esa cerca.', 'Hace días que no canta un solo pájaro del lado del bosque.', 'Prefiero el invierno. Al menos es honesto.'],
    smallBack: ['Siempre dices lo mismo.', 'Ya se arreglará.', 'Será.', 'Y lo que falta.'],
    // Sobre lo que hizo el jugador
    deedAttack: ['Cuidado con {h}. Le pegó a {o} sin aviso.', '{h} golpeó a {o}. Yo lo vi.'], deedKill: ['{h} mató a {o}. A {o}. ¿Quién sigue?', 'No le des la espalda a {h}. {o} lo hizo y ya no está.'],
    deedHero: ['{h} peleó por nosotros. Eso no se olvida.', 'Si no es por {h}, hoy enterraríamos a alguien.'], deedWrong: ['{h} acusó a {o} sin pruebas. Qué vergüenza.'], deedMagic: ['{h} le hizo un hechizo a {o}. Yo guardaría distancia.', 'Dicen que {h} se mete en la cabeza de la gente.'], deedPact: ['{h} y {v} andan muy amigos, ¿no crees?'],
    // Desenlaces
    assembly: ['¡A la plaza! ¡Todos! Hoy se aclara esto.', 'Basta de murmullos. {s}, da la cara.'], assemblySafe: ['No hay pruebas suficientes. Vuelvan a sus casas.', '¿Ven? Humo. Solo humo.'],
    exposedEvil: ['Ya me cansé de sonreírles. ¡Levántense, mis callados!', '¿Querían muertos? Les faltaba verlos de cerca.'],
    exposedGrief: ['¡No quería asustar a nadie! Solo… solo quería oír su voz otra vez.', 'La enterré en {p}. Cada noche la llamo. Y cada noche contestan otros.'],
    exposedGuardian: ['¡Los estoy conteniendo! Si dejo de cantarles, despiertan todos.', 'Mi familia los vigila desde hace cien años. No los levanto: los duermo.'],
    verdict: ['Nadie dice nada, así que lo digo yo: {v}, te vas hoy.', 'No te haremos daño, {v}. Pero aquí ya no puedes quedarte.'],
    scream: ['¡Auxilio! ¡Están aquí!', '¡Suéltenme! ¡Alguien, por favor!'],
    redeemed: ['Que trabajen por los vivos, entonces. Los campos, el puente… nadie más tendrá que partirse la espalda.', 'Nadie me había ofrecido otra salida, {h}. La tomo.'],
    pact: ['Un trato es un trato, {h}. Yo sigo en paz y tú ganas un favor de alguien que no olvida.', 'Sabía que eras gente práctica.'],
    refusedPact: ['Lástima. Me caías bien.', 'Entonces ya sabes demasiado, {h}.'], refusedGood: ['¿Bueno? ¿Yo? Llegas veinte años tarde.', 'Hablas bonito, {h}. No alcanza.'],
    forced: ['¡Está bien, está bien! ¡Fui yo! Pero no sabes por qué…'], standFirm: ['No me asustas, {h}. He visto cosas peores antes del desayuno.'],
    calm: ['Gracias. Hacía días que nadie me hablaba así. Pregunta lo que quieras.'], calmNo: ['No puedo. Me están escuchando.'],
    guide: ['Te lo marco: ahí, y ahí. Yo no pienso volver de noche.', 'Mira junto a {p}. No toques la ceniza.'],
    after: {vindicated: ['Yo lo dije. ¡Yo lo dije!', 'Le debo una disculpa a {w}. Todos se la debemos.'], redeemed: ['Todavía me da escalofríos verlos cargar trigo… pero cargan bien.', 'Raro, ¿no? Dormimos mejor que nunca.'], pact: ['{w} se fue sin despedirse. Qué cosas.', 'Ya nadie habla del bosque. Mejor así.'], silenced: ['¿Has visto a {w}? No abre la puerta desde anoche.', 'El bosque está demasiado callado.'], guardian: ['Resulta que {v} nos cuidaba desde siempre.', 'Ahora le dejamos pan en la puerta. Para que no falte a cantar.'], fled: ['La casa de {v} amaneció vacía. Ni la cama deshizo.', 'Al menos ya sabemos que {w} no mentía.']}
  };
  const DETAIL = [['', 'Y olía a tumba.', 'Eso me contaron.'], ['Dicen que uno llevaba corona.', 'Y que cantaban.', 'Les brillaban los ojos de verde.'], ['¡Y uno era más alto que la torre!', 'Dicen que ya se comieron tres vacas.', 'Mañana vienen por los niños, eso oí.']];
  const COUNT = [['tres muertos', 'tres cadáveres', 'tres difuntos'], ['media docena de muertos', 'seis o siete muertos'], ['una docena de muertos', 'un ejército de muertos', 'veinte muertos por lo menos']];
  // Otros guiones traen sus propias frases; lo que no traen sale de LINES.
  const PACKS = {}, DETAILS = {};
  const tidy = s => String(s).replace(/\s+/g, ' ').replace(/ ([.,!?])/g, '$1').replace(/(?<!\p{L})([aA]) el(?!\p{L})/gu, '$1l').replace(/(?<!\p{L})([dD]e) el(?!\p{L})/gu, '$1l').replace(/ y (?=I[^aeo]|Hi[^e])/g, ' e ').trim();
  function fill(line, v) { return tidy(line.replace(/\{(\w)\}/g, (_, k) => v[k] ?? '')).replace(/^([¡¿]?)(\p{Ll})/u, (_, a, b) => a + b.toUpperCase()).replace(/([.!?…] [¡¿]?)(\p{Ll})/gu, (m, a, b) => /…/.test(a) ? m : a + b.toUpperCase()); }
  function say(kind, ctx = {}, random = Math.random, used = null, pack = null) {
    const own = PACKS[pack], pool = kind.startsWith('after:') ? (own?.after || LINES.after)[kind.slice(6)] : own?.[kind] || LINES[kind], aside = l => l.includes('{l}') && (ctx.l === ctx.a || ctx.l === ctx.b); if (!pool) return '';
    // No repetir la misma frase mientras queden otras.
    const fresh = pool.filter((l, i) => !aside(l) && !used?.includes(kind + i)); if (used && !fresh.length) for (let i = used.length - 1; i >= 0; i--) if (used[i].replace(/\d+$/, '') === kind) used.splice(i, 1);
    const list = fresh.length ? fresh : pool.some(l => !aside(l)) ? pool.filter(l => !aside(l)) : pool, line = list[Math.min(list.length - 1, Math.floor(random() * list.length))]; if (used) { used.push(kind + pool.indexOf(line)); if (used.length > 90) used.splice(0, used.length - 90); }
    const d = Math.max(0, Math.min(2, ctx.distort || 0)), pick = a => a[Math.min(a.length - 1, Math.floor(random() * a.length))];
    return fill(line, {...ctx, n: pick(COUNT[d]), x: pick((DETAILS[pack] || DETAIL)[d])});
  }
  return Object.freeze({LINES, PACKS, DETAILS, say, fill, tidy});
});
