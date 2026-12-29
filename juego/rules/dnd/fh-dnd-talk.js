/* Blakpine Wood — la charla: cada NPC arma lo que dice con su alma (FHDndSoul), sus estadísticas y lo que pasa a su alrededor. Exclusivo del modo D&D. Puro y sin DOM.
 *
 * No hay diálogos escritos de principio a fin. Aquí hay ideas sueltas por tema (a favor, en contra, preguntas) y una gramática; quien habla escoge la idea y la dice a su modo:
 *   el DIRECTOR ve qué tienen en común dos personas y les sopla un tema; · la OPINIÓN sale del oficio, los rasgos y el ideal; · la FORMA, de su temperamento, INT y CAR; · lo que NOTA, de su SAB.
 * El que contesta responde a esa idea: la apoya, la discute, pregunta por qué o cambia de tema si le incomoda. Todos recuerdan de qué hablaron, con quién y qué tan bien se cayeron. */
(function (root, factory) { const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('./fh-dnd-soul.js') : root.FHDndSoul)); if (node) module.exports = api; root.FHDndTalk = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function (Soul) {
  'use strict';
  const {min, max, floor, abs, round} = Math, clamp = (v, a, b) => max(a, min(b, v)), cap = s => s.replace(/^([¿¡«…\s]*)(\p{L})/u, (_, a, b) => a + b.toUpperCase()), mod = Soul.mod;

  /* TEMAS. n: cómo se nombra. si/no: ideas a favor y en contra, oraciones completas en minúscula; tras «|», a quién le salen naturales (oficio, trasfondo o rasgo).
   * yo: experiencias en primera persona. q: preguntas que piden una experiencia. fin: consejo o cierre. {o}: o/a según quien habla. */
  const T = {
    lluvia: {n: 'la lluvia', si: ['esta agua le hacía falta al campo|campesino', 'la lluvia limpia las calles mejor que nosotros', 'con lluvia el río trae más peces|ribereno', 'no hay nada como oír llover desde adentro|paciente sonador', 'cuando llueve se llena la posada|posadero comerciante'], no: ['con esta agua no se vende nada|comerciante mercado', 'la humedad se mete en los huesos|soldado grunon', 'si sigue así se van a pudrir las raíces|campesino', 'el lodo no deja pasar las carretas|callejero andariego', 'mi techo ya tiene más goteras que tejas|vecino'], yo: ['ayer dejé la ropa tendida y ya ves', 'me tocó correr con la capa en la cabeza', 'de {nino} salía a brincar en los charcos'], q: ['¿Y tu techo aguanta?|por ahora aguanta|gotea justo encima de la cama', '¿Te agarró afuera?|alcancé a meterme|me empapó hasta los huesos'], fin: ['métete, que te vas a enfermar', 'guarda lo que tengas afuera']},
    calor: {n: 'el calor', si: ['con este sol se seca pronto el grano|campesino', 'el calor saca a la gente a la plaza|comerciante parlanchin', 'el agua del río está buena|ribereno'], no: ['con este calor el pescado no llega a la tarde|ribereno comerciante', 'junto al horno esto es un infierno|artesano', 'con la armadura puesta uno se cuece|soldado', 'los animales ni se levantan|campesino', 'con este calor no se puede ni pensar'], yo: ['anoche dormí en el piso, del calor', 'ya me acabé dos jarras de agua'], q: ['¿Cómo aguantas?|a la sombra y sin moverme mucho|ya no aguanto, para qué te miento', '¿Pudiste dormir?|con la ventana abierta, sí|di vueltas toda la noche'], fin: ['busca la sombra', 'toma agua']},
    frio: {n: 'el frío', si: ['el frío guarda mejor la carne|comerciante campesino', 'con frío se antoja el guiso|gloton posadero', 'el frío mata las plagas|campesino'], no: ['se me entumen las manos y así no hay oficio|artesano', 'las noches de guardia se hacen eternas|soldado', 'la leña ya cuesta lo que no vale|cuentachiles vecino', 'los viejos lo pasan mal|maternal devoto'], yo: ['anoche dormí con las botas puestas', 'traigo dos camisas y ni así'], q: ['¿Tienes leña?|me alcanza para la semana|me quedan dos palos', '¿Cómo pasaste la noche?|bien, con dos mantas|tiritando'], fin: ['abrígate', 'arrímate al fuego']},
    noche: {n: 'la noche', si: ['de noche por fin se oye uno pensar|callado sonador', 'las estrellas nunca me han fallado|andariego ribereno', 'de noche refresca y se camina mejor|andariego'], no: ['de noche hasta los gatos parecen gente|miedoso soldado', 'nada bueno anda suelto a estas horas|desconfiado vecino', 'la noche se hace larga cuando uno espera|soldado nostalgico'], yo: ['anoche oí pasos y no me asomé', 'una vez me perdí a dos calles de mi casa, de lo oscuro que estaba'], q: ['¿No te da cosa andar a esta hora?|ya me acostumbré|sí, por eso camino rápido', '¿Oíste algo anoche?|nada, ni los perros|unos pasos, y luego nada'], fin: ['vete por donde haya luz', 'cierra bien la puerta']},
    comida: {n: 'la comida', si: ['el pan recién salido arregla cualquier día|panadera gloton', 'el guiso de la posada levanta muertos|gloton posadero', 'comer en compañía sabe mejor|maternal comunidad', 'un buen queso no necesita nada más|granjera gloton', 'el pescado de hoy todavía brincaba|pescador', 'con ajo todo mejora|panadera posadero', 'la fruta sabe mejor cuando es de temporada|frutera campesino', 'un caldo quita penas|maternal devoto'], no: ['últimamente el guiso trae más agua que carne|grunon cuentachiles', 'cada vez se come menos por lo mismo|cuentachiles vecino', 'con el estómago vacío nadie piensa|callejero gloton', 'el pan de ayer ya lo venden como de hoy|desconfiado franco', 'comer con prisa es no comer|paciente', 'la sal está más cara que la carne|cuentachiles comerciante'], yo: ['hoy apenas probé un pedazo de pan', 'mi abuela hacía una sopa que todavía sueño', 'una vez comí tres platos y me ofrecieron trabajo por lástima', 'quemé el desayuno y me lo comí igual', 'ayer cambié una herramienta vieja por un queso'], q: ['¿Ya comiste?|ya, y repetí|todavía no, y se me nota', '¿Qué se te antoja?|algo caliente, con pan|lo que sea, pero ya'], fin: ['no te vayas sin comer algo', 'guárdame un plato']},
    trabajo: {n: 'el trabajo', si: ['el trabajo bien hecho se nota desde lejos|artesano oficio', 'mientras haya qué hacer, uno no se oxida|trabajador', 'prefiero cansarme que aburrirme|trabajador valiente', 'un oficio es lo único que no te pueden quitar|artesano oficio', 'da gusto terminar algo y quedarse viéndolo|artesano paciente', 'madrugando sale todo|metodico campesino'], no: ['trabajo sobra; lo que falta es quien pague|cuentachiles callejero', 'uno se parte el lomo y al otro día está igual|grunon campesino', 'ya no salen aprendices que aguanten|artesano nostalgico', 'las manos ya no me dan para tanto|campesino artesano', 'lo urgente nunca deja hacer lo importante|metodico noble', 'el que sabe hacer algo termina haciéndolo para todos|generoso artesano', 'a veces quisiera sentarme y ya|flojo soldado'], yo: [], q: ['¿Cómo va el trabajo?|va saliendo|atrasado, como siempre', '¿Mucho que hacer?|lo justo|más del que me cabe en el día', '¿Y te alcanza el día?|si madrugo, sí|nunca'], fin: ['no te mates trabajando', 'mañana será otro día']},
    dinero: {n: 'el dinero', si: ['moneda guardada, moneda que trabaja|cuentachiles', 'esta temporada no me quejo|comerciante', 'al que cobra justo le vuelven a comprar|cortes comerciante', 'con poco se vive, si se sabe repartir|generoso devoto', 'una deuda pagada pesa menos que una pluma|honor', 'el que ahorra duerme|cuentachiles metodico'], no: ['todo sube menos lo que uno gana|vecino grunon', 'el dinero se va antes de calentarse en la bolsa|callejero campesino', 'los impuestos llegan más puntuales que el sol|comerciante sarcastico', 'por dinero se pelean hasta los hermanos|devoto nostalgico', 'prestar es perder dos veces: el dinero y al amigo|franco desconfiado', 'los que más tienen son los que más tardan en pagar|callejero artesano'], yo: ['ayer conté mis monedas dos veces y salió menos', 'una vez encontré una pieza de plata y la devolví. Todavía me arrepiento', 'se me cayó una moneda en el pozo y casi me aviento', 'me pagaron con un pollo y no me quejé'], q: ['¿Y a ti te alcanza?|me alcanza, sin lujos|me alcanza hasta la mitad', '¿Cómo van las cuentas?|cuadran|mejor ni las miro'], fin: ['cuida tu bolsa', 'no prestes lo que no puedas perder']},
    mercado: {n: 'el mercado', si: ['hoy hay buena fruta|frutera gloton', 'en el mercado se entera uno de todo|curioso parlanchin', 'aquí todavía se puede regatear|cuentachiles comerciante', 'da gusto ver la plaza con gente|alegre vecino', 'una buena canasta se arma por la mañana|metodico vecino', 'los de fuera traen cosas que uno ni conocía|curioso sonador', 'si preguntas con modales, te bajan el precio|cortes'], no: ['ya no se consigue nada a buen precio|cuentachiles grunon', 'hay más mirones que compradores|comerciante', 'con tanto empujón no se puede ni escoger|callado noble', 'pesan con el dedo en la balanza|desconfiado', 'todo se parece y nada es lo que buscas|noble sarcastico', 'se tarda uno más en saludar que en comprar|trabajador callado'], yo: ['fui por sal y volví con todo menos sal', 'regateé media mañana por un nabo'], q: ['¿Encontraste algo bueno?|algo, si buscas al fondo|nada que valga lo que piden', '¿Has comprado algo?|lo de siempre, y a buen precio|no, me fui antes de enojarme'], fin: ['ve temprano, que se acaba', 'cuenta el cambio']},
    familia: {n: 'la familia', si: ['la familia es lo único que no se vende|familia', 'una casa con ruido es una casa viva|maternal', 'los míos me sacan de quicio, pero son los míos|franco bromista'], no: ['la familia es la que más pide|cuentachiles sarcastico', 'uno cría hijos para que se vayan|nostalgico', 'hay parientes que es mejor tener lejos|callejero franco'], yo: ['mi abuelo decía que hablar solo cuenta como compañía', 'en mi casa éramos siete y dos cucharas'], q: ['¿Cómo está tu gente?|bien, dando guerra|ahí van, unos días mejor que otros', '¿Y los tuyos?|todos completos, que ya es mucho|lejos, casi todos'], fin: ['salúdame a tu gente', 'no los dejes esperando']},
    fe: {n: 'el templo', si: ['las velas no resuelven nada, pero acompañan|devoto sonador', 'en el templo nadie te pregunta cuánto traes|callejero comunidad', 'rezar es como afilar: hay que hacerlo seguido|artesano devoto', 'las Tres Llamas nunca se han apagado aquí|supersticioso devoto'], no: ['las Llamas alumbran, pero no pagan|cuentachiles sarcastico', 'hay quien reza mucho y ayuda poco|franco desconfiado', 'uno le habla al cielo y contesta la goma del zapato|bromista'], yo: ['encendí una vela por alguien que ya no está', 'me quedé dormid{o} en la última plegaria', 'fui por una vela y me quedé toda la tarde', 'pedí una cosa y me llegó otra, y ni modo'], q: ['¿Hace cuánto que no pasas por el templo?|pasé hace poco|tanto que ya me da pena', '¿Tú crees que alguien nos oye?|quiero creer que sí|si nos oyen, no contestan'], fin: ['que las Llamas te acompañen', 'enciende una vela por mí']},
    rio: {n: 'el río', si: ['el río baja manso estos días|ribereno', 'el agua siempre sabe por dónde ir|paciente sonador', 'sin el río aquí no habría pueblo|comunidad vecino', 'en la orilla de arena se sale fácil|ribereno'], no: ['el río da, pero también cobra|ribereno nostalgico', 'por el agua te vas río abajo; mejor el puente|campesino', 'el agua de noche no perdona|soldado miedoso', 'cada año se come un pedazo de orilla|campesino'], yo: ['ayer se me fue una trucha así de grande', 'una vez me caí con todo y botas'], q: ['¿Has ido al muelle?|sí, y estaba tranquilo|no, y con ese lodo ni ganas', '¿Sabes nadar?|lo suficiente para volver|como una piedra'], fin: ['cruza por el puente', 'no te metas donde no veas el fondo']},
    campo: {n: 'el campo', si: ['el trigo viene parejo|campesino', 'la tierra buena se huele|campesino paciente', 'el campo no miente|tierra'], no: ['este año la tierra dio más piedras que nabos|campesino grunon', 'los pájaros comen antes que uno|campesino bromista', 'dependemos de una nube|campesino desconfiado'], yo: ['ya abrí tres surcos y me faltan cuatro|campesino', 'encontré una herradura vieja arando|campesino', 'una vez ayudé en la cosecha y no me pude mover en tres días', 'de {nino} robaba nabos y me los comía crudos'], q: ['¿Cómo viene la cosecha?|viene pareja|viene flaca', '¿Ya sembraron?|casi todo|nos falta la mitad'], fin: ['no le quites el ojo a los surcos', 'reza por agua, pero poquita']},
    guardia: {n: 'la guardia', si: ['desde que hay ronda duermo mejor|vecino miedoso', 'una puerta bien cuidada ahorra diez peleas|soldado ley', 'la guardia hace lo que puede con lo que tiene|cortes comunidad', 'da gusto ver una lanza derecha en la puerta|vecino comerciante', 'con guardias que te conocen se vive tranquilo|vecino comunidad'], no: ['la guardia llega cuando ya no hay nada que ver|sarcastico callejero', 'somos pocos para tanta muralla|soldado', 'revisan al que carga y dejan pasar al que manda|callejero franco', 'pagan tarde y piden pronto|soldado grunon', 'de noche hay esquinas que nadie revisa|desconfiado miedoso', 'una lanza no espanta al hambre|devoto generoso'], yo: ['anoche conté los pasos de la ronda desde la cama|vecino comerciante artesano', 'una vez me pararon por traer una pala|campesino callejero vecino'], q: ['¿Todo tranquilo?|tranquilo, gatos y carretas|demasiado tranquilo, y eso no me gusta', '¿Has visto algo raro?|nada fuera de lo común|sombras, pero sombras siempre hay'], fin: ['si ves algo, grita', 'no te metas en líos']},
    camino: {n: 'los caminos', si: ['en el camino se conoce a la gente de verdad|andariego', 'uno vuelve distinto de cualquier viaje|sonador andariego', 'detrás de cada loma hay otra historia|curioso', 'viajar ligero es viajar contento|andariego', 'al que camina siempre le cuentan algo|curioso parlanchin'], no: ['los caminos ya no son lo que eran|nostalgico comerciante', 'sin escolta no llega ni una carta|comerciante soldado', 'para ver lodo no hace falta ir tan lejos|sarcastico vecino', 'las botas cuestan más que el viaje|cuentachiles', 'afuera nadie sabe tu nombre|vecino maternal'], yo: ['una vez llegué hasta Ardgarth con un solo par de botas|andariego soldado comerciante', 'nunca he pasado de la última loma|vecino campesino artesano', 'dormí en un granero con tres cabras y una condesa|andariego soldado callejero'], q: ['¿Hasta dónde has llegado?|más lejos de lo que pensaba|no muy lejos, la verdad', '¿Te irías de aquí?|algún día, quién sabe|a estas alturas, ya no'], fin: ['si sales, lleva cuerda', 'vuelve antes de que oscurezca']},
    fiesta: {n: 'la posada', si: ['un trago después del trabajo no le hace mal a nadie|alegre callejero', 'ahí se arreglan más pleitos que en la guardia|posadero soldado', 'una canción mala con amigos suena buena|bromista gozo'], no: ['ahí se queda lo que muchos ganan|cuentachiles devoto', 'hay quien entra a saludar y sale a rastras|sarcastico posadero', 'con tanto ruido no hay quien platique|callado'], yo: ['la última vez perdí a los dados y gané una cabra', 'anoche me fui temprano, lo juro'], q: ['¿Vas a pasar por la posada?|un rato, si me guardan silla|hoy no, me conozco', '¿Qué tal la posada anoche?|llena y con música|no fui, y por lo que oí hice bien'], fin: ['luego brindamos', 'no te quedes hasta tarde']},
    pasado: {n: 'los viejos tiempos', si: ['antes la gente se saludaba por su nombre|nostalgico', 'de lo que duele también se aprende|paciente soldado', 'los viejos sabían cosas que ya nadie pregunta|curioso nostalgico', 'uno se hace de lo que ya pasó|metodico honor'], no: ['lo pasado, pasado|franco callado', 'la gente recuerda solo lo que le conviene|sarcastico desconfiado', 'antes también había hambre, solo que éramos jóvenes|franco grunon'], yo: [], q: ['¿Te acuerdas de cómo era esto antes?|claro, y no lo cambio por nada|me acuerdo, y no quiero volver', '¿Extrañas algo de antes?|a la gente, más que nada|poco, la verdad'], fin: ['hay que mirar para adelante', 'un día te cuento completo']},
    sueno: {n: 'el cansancio', si: ['dormir es lo único que sigue siendo gratis|cuentachiles bromista', 'una siesta arregla más que un médico|flojo paciente'], no: ['ya no duermo como antes|nostalgico', 'el día empieza antes que uno|trabajador panadera'], yo: ['anoche no pegué ojo', 'me quedé dormid{o} de pie'], q: ['¿Dormiste bien?|como un tronco|dormí mal y poco'], fin: ['vete a descansar', 'hoy acuéstate temprano']},
    susto: {n: 'lo que pasó', si: ['por suerte nadie salió herido|alegre devoto', 'la guardia anduvo lista|soldado vecino'], no: ['todavía me tiemblan las manos', 'esto antes no pasaba aquí|nostalgico vecino', 'un día de estos va a pasar algo peor|desconfiado miedoso'], yo: ['yo me metí detrás de un barril', 'oí el grito y se me cayó todo'], q: ['¿Estás bien?|sí, solo fue el susto|todavía no se me pasa', '¿Viste quién fue?|de lejos, nada más|no, me agaché'], fin: ['no andes sol{o}', 'respira']},
    gente: {n: 'la gente', si: ['en este pueblo todavía se echa una mano|comunidad maternal', 'aquí, el que menos tiene es el que más presta|callejero generoso', 'la gente es buena cuando no tiene prisa|paciente', 'los niños de aquí ya saludan solos|maternal vecino', 'uno se cae y salen tres a levantarlo|comunidad alegre', 'con un «buen día» se abren muchas puertas|cortes comerciante', 'la gente de río no presume, pero cumple|ribereno'], no: ['aquí todos saben tu vida antes que tú|callado sarcastico', 'la gente habla mucho y ayuda poco|franco desconfiado', 'cada vez hay más caras que no conozco|vecino desconfiado', 'prometen el lunes y se olvidan el martes|metodico grunon', 'cuando hay que cargar algo, todos traen prisa|callejero trabajador', 'se fijan más en los zapatos que en la cara|callejero sarcastico', 'todo mundo opina y nadie barre|artesano trabajador'], yo: ['ayer me saludaron tres que ni conozco', 'hoy me pidieron un favor y ya van tres', 'un señor me contó su vida entera por preguntarle la hora', 'la vecina me regaló un pan y no supe qué decir'], q: ['¿Qué has oído?|nada que valga la pena repetir|puras quejas', '¿A quién has visto?|a los de siempre|a nadie, y no me hizo falta'], fin: ['no creas todo lo que oigas', 'saluda, que no cuesta']}
  };
  // Lo que trae entre manos cada oficio: sale al hablar del trabajo. Todas en primera persona y ciertas para ese oficio.
  const WORK = {
    guardia: ['conté las mismas piedras de la muralla toda la ronda', 'me toca la puerta y no me puedo ni sentar', 'hoy revisé tres carretas y un pato'], posadero: ['tengo guiso para veinte y sillas para doce', 'se me acaba la cerveza antes que la gente', 'llevo desde temprano detrás de la barra'], panadera: ['encendí el horno cuando todavía estaba oscuro', 'la masa hoy no quiso subir a la primera', 'ya van dos hornadas'], herrero: ['tengo un encargo de herraduras que no acaba', 'el fuego hoy anda caprichoso', 'afilé seis cuchillos y me corté con el mío'],
    tendera: ['estoy contando otra vez los frascos de aceite', 'todos preguntan por la cuerda y nadie la compra', 'acomodé el estante y ya no encuentro nada'], frutera: ['las peras hay que venderlas antes de mañana', 'me manosean las manzanas y se van sin comprar', 'hoy traje la canasta más llena que ayer'], pescador: ['hoy picaron poquitos, pero gordos', 'se me enredó el hilo dos veces', 'el río anduvo callado toda la mañana'], granjera: ['el queso ya está en su punto', 'ordeñé, sembré y todavía no es mediodía', 'saqué más piedras que nabos'], granjero: ['tengo surcos a medio abrir', 'el horcón ya pide mango nuevo', 'moví heno hasta que me dolió el pelo'],
    monja: ['ya cambié las velas del altar', 'barrí el templo y volvieron a entrar con lodo', 'vino gente a pedir por la cosecha'], cargador: ['llevo la espalda hecha nudo', 'descargué doce cajas y nadie dijo gracias', 'en el muelle siempre falta una mano'], noble: ['tengo tres cartas sin contestar', 'me la paso oyendo quejas de linderos', 'hoy me tocó sonreír más de la cuenta'], exploradora: ['corrí los techos dos veces antes de comer', 'estoy midiendo un brinco nuevo entre dos tejados', 'se me aflojó una bota a media carrera'], costurera: ['llevo tres dobladillos y me faltan cinco', 'se me perdió la aguja buena', 'nadie se queda quieto para tomarle medidas'], tejedora: ['ya llevo medio telar', 'la lana vino llena de nudos', 'me duelen los dedos de tanto hilo'], carpintera: ['me falta lijar una puerta', 'la madera vino torcida', 'traigo aserrín hasta en las cejas'], cestera: ['el mimbre hoy se me quebró dos veces', 'hice una canasta y ya la apartaron'], aguador: ['ya di seis vueltas al pozo', 'la cubeta pesa más de regreso'], recadera: ['traigo cuatro recados y se me olvidó uno', 'hoy ya crucé el pueblo tres veces'],
    barrendera: ['barro aquí y se ensucia allá', 'ya saqué dos costales de hojas'], lavandera: ['tengo las manos arrugadas de tanta agua', 'la ropa no se me seca con este aire'], buhonera: ['hoy vendí dos peines y un espejo', 'cargo más de lo que vendo'], mensajera: ['traigo una carta y no encuentro la casa', 'me gasté las suelas esta semana'], lenadora: ['partí leña desde que amaneció', 'el hacha ya pide filo'], jornalera: ['me pagan por día y el día no acaba', 'moví heno toda la mañana'], aprendiz: ['me mandaron por clavos y se me olvidó de cuáles', 'hoy solo me regañaron dos veces'], arriera: ['las mulas amanecieron tercas', 'el camino está lleno de lodo'], albanila: ['me falta media barda', 'la mezcla se me secó antes de tiempo'],
    aldeana: ['ya traje agua del pozo dos veces', 'la casa no se limpia sola', 'dejé la olla en el fuego']
  };
  const kinTrade = t => ({guardia: 'guardia', posadera: 'posadero', panadero: 'panadera', herrera: 'herrero', tendero: 'tendera', frutero: 'frutera', pescadora: 'pescador', monje: 'monja', cargadora: 'cargador', explorador: 'exploradora', aldeano: 'aldeana', sastre: 'costurera', tejedor: 'tejedora', carpintero: 'carpintera', cestero: 'cestera', aguadora: 'aguador', recadero: 'recadera', barrendero: 'barrendera', lavandero: 'lavandera', buhonero: 'buhonera', mensajero: 'mensajera', 'leñador': 'lenadora', 'leñadora': 'lenadora', jornalero: 'jornalera', arriero: 'arriera', 'albañil': 'albanila', 'albañila': 'albanila'}[t] || t);
  // Lo que se está haciendo o se va a hacer, sacado de la rutina de verdad.
  const DOING = {duerme: 'dormir', come: 'comer', bebe: 'tomar algo en la posada', descansa: 'sentarme un rato', oye: 'rezar un poco', platica: 'sentarme en la plaza', vende: 'atender el puesto', forja: 'darle al yunque', amasa: 'amasar', cava: 'trabajar la tierra', pesca: 'pescar', reza: 'hacer mis plegarias', cuida: 'cuidar el templo', carga: 'cargar', entrena: 'entrenar', compra: 'hacer unas compras', guardia: 'hacer guardia', ronda: 'hacer mi ronda', corre: 'correr por los techos', casa: 'meterme a mi casa'};
  // Para el jugador: lo que su clase o su origen tienen en común con la gente.
  const HERO = {fighter: {guardia: 3, trabajo: 1, pasado: 1}, barbarian: {camino: 2, comida: 2, fiesta: 2}, rogue: {noche: 2, dinero: 2, gente: 1}, wizard: {pasado: 2, noche: 1, camino: 1}, cleric: {fe: 3, gente: 1}, paladin: {fe: 2, guardia: 2}, ranger: {camino: 3, campo: 1, rio: 1}, druid: {campo: 3, lluvia: 2, rio: 1}, bard: {fiesta: 3, gente: 2}, monk: {fe: 2, trabajo: 1}, sorcerer: {familia: 1, noche: 1}, warlock: {noche: 2, pasado: 1}, artificer: {trabajo: 3, mercado: 1}};
  const del = s => s.replace(/(^|\s)de el /g, '$1del ');
  const PRESSING = {lluvia: 1, calor: 1, frio: 1, noche: 1, susto: 1, sueno: 1};

  // El trasfondo es el único origen registrado. Las afinidades se derivan al hablar.
  function personality(p, c = {}, t = Soul.read(p.soul).temper) {
    const unit = x => clamp((x + 3) / 6, 0, 1);
    const tags = [kinTrade(String(p.oficio || '').toLowerCase()), p.soul.back].filter(Boolean);
    const traits = {
      formalidad: unit((t.amable - t.directo) / 2),
      agresividad: unit((t.directo - t.amable) / 2),
      supersticion: p.soul.traits.includes('supersticioso') ? unit(t.cree) : 0,
      codicia: unit(t.codicia)
    };
    const mood = ['fastidiado', 'alegre', 'triste', 'enojo', 'feliz'].includes(c.mood) ? c.mood : 'neutral';
    return {tags, traits, mood};
  }

  function select(lines, profile, random, recent = []) {
    const {tags = [], traits, mood} = profile ?? {};
    const unit = value => Number.isFinite(value) && value >= 0 && value <= 1;
    const isMap = map => map !== null && typeof map === 'object' && !Array.isArray(map);
    const validMap = (map, valid) => isMap(map) && Object.values(map).every(valid);
    if (!validMap(traits, unit) || !Array.isArray(tags)) return null;
    const counts = new Map();
    for (const line of lines) {
      const id = line?.id;
      if (typeof id === 'string' && id.trim()) counts.set(id, (counts.get(id) || 0) + 1);
    }
    const eligible = [], last = recent.slice(-4);
    for (const line of lines) {
      if (counts.get(line?.id) !== 1) continue;
      const {req = {}, weights = {}, base = 1, mood: bonuses = {}} = line;
      if (!Number.isFinite(base) || base < 0 || !validMap(weights, Number.isFinite) ||
          !validMap(bonuses, Number.isFinite) || !isMap(req)) continue;
      if (req.tag !== undefined && !tags.includes(req.tag)) continue;
      if (req.mood !== undefined && req.mood !== mood) continue;
      const {min = {}, max = {}} = req;
      if (!validMap(min, unit) || !validMap(max, unit)) continue;
      if (!Object.entries(min).every(([k, limit]) => traits[k] >= limit)) continue;
      if (!Object.entries(max).every(([k, limit]) => traits[k] <= limit)) continue;
      let score = base + (bonuses[mood] ?? 0);
      for (const [k, weight] of Object.entries(weights)) score += (traits[k] ?? 0) * weight;
      if (Number.isFinite(score) && score > 0) eligible.push({line, score});
    }
    if (!eligible.length) return null;
    const fresh = eligible.filter(({line}) => !last.includes(line.id));
    const pool = fresh.length ? fresh : eligible;
    let total = pool.reduce((sum, item) => sum + item.score, 0);
    if (!Number.isFinite(total)) {
      const largest = pool.reduce((best, item) => max(best, item.score), 0);
      total = 0;
      for (const item of pool) {
        item.score /= largest;
        total += item.score;
      }
    }
    const draw = random();
    if (!Number.isFinite(draw) || draw < 0 || draw >= 1) return null;
    let roll = draw * total;
    for (const {line, score} of pool) {
      roll -= score;
      if (roll < 0) return line;
    }
    return pool[pool.length - 1].line;
  }

  const greetings = [
    {id: 'bien', text: 'Bienvenid{O}. ¿Necesitas algo?', req: {min: {formalidad: .6}}, weights: {formalidad: 2}},
    {id: 'seco', text: '¿Sí?', req: {max: {formalidad: .4}}, weights: {agresividad: 2}, mood: {fastidiado: 1}},
    {id: 'prisa', text: 'Di rápido o déjame seguir.', req: {mood: 'fastidiado'}, weights: {agresividad: 1}},
    {id: 'forja', text: 'Buenas. El fuego hoy anda caprichoso.', req: {tag: 'herrero'}, weights: {supersticion: 1}}
  ];

  /* mind({...}): el estado que se guarda entre partidas. people: [{id, name, oficio, fem, soul, ...}]. minute: del juego. */
  function create({people, saved = null, random = Math.random, first = p => String(p.name || '').split(',')[0].replace(/^(Hermana|Hermano|Fray|Sor)\s+/, '')}) {
    const mem = {pairs: {}, used: {}, told: {}, ...(saved || {})}, cache = new Map(), pick = l => l[min(l.length - 1, floor(random() * l.length))], chance = v => random() < v;
    const nick = p => first(p).split(' ')[0], by = id => people.find(p => p.id === id), key = (a, b) => [a, b].sort().join('|'), trade = p => kinTrade(String(p.oficio || '').toLowerCase());
    const of = p => { if (!p.soul) return null; const c = cache.get(p.id); if (c && c.soul === p.soul) return c.read; const read = Soul.read(p.soul); cache.set(p.id, {soul: p.soul, read}); return read; };
    const pair = (a, b) => mem.pairs[key(a, b)] ||= {like: 0, n: 0, last: null, topics: {}}, liking = (a, b) => clamp((mem.pairs[key(a, b)]?.like || 0) + kinship(by(a), by(b)), -5, 6);
    function kinship(a, b) { if (!a || !b) return 0; if (a.home && a.home === b.home && !(a.watch && b.watch)) return 3; if (a.watch && b.watch) return 2; if (trade(a) === trade(b)) return 1; return 0; }
    const sex = (s, p, q = null) => s.replace(/\{o\}/g, p.fem ? 'a' : 'o').replace(/\{nino\}/g, p.fem ? 'niña' : 'niño').replace(/\{O\}/g, q?.fem ? 'a' : 'o');
    // Lo ya dicho no se repite pronto.
    const note = (id, k) => { const l = mem.used[id] ||= []; l.push(k); if (l.length > 26) l.shift(); }, fresh = (id, k) => !(mem.used[id] || []).includes(k);

    // ---- qué piensa
    const tags = p => [p.soul.back, trade(p), ...p.soul.traits, p.soul.ideal, p.soul.flaw, ...(of(p).temper.alegre > 1 ? ['alegre'] : [])];
    const split = s => { const [text, who = ''] = s.split('|'); return {text, who: who.split(' ').filter(Boolean)}; };
    /* De −1 a 1. Primero pesa de qué vive y cómo es (qué ideas del tema le son propias); luego su humor. Estable: no cambia de parecer cada vez. */
    function stance(p, topic) { const t = T[topic], mine = tags(p), own = l => l.reduce((n, s) => n + split(s).who.filter(w => mine.includes(w)).length, 0), base = own(t.si) - own(t.no), r = Soul.dice(p.id + '·' + topic)() - .5; return clamp(base * .4 + of(p).temper.alegre * .12 + r * .6 + (mem.sway?.[p.id + topic] || 0), -1, 1) || .1; }
    // Las ideas recientes solo compiten si se agotaron las frescas.
    function idea(p, topic, side, skip = []) {
      const list = (side === 'yo' ? [...T[topic].yo, ...(topic === 'trabajo' ? WORK[trade(p)] || [] : []), ...(topic === 'pasado' ? Soul.BACKS[p.soul.back].past : [])] : T[topic][side]).map(split), mine = tags(p);
      const unused = {score: -Infinity}, used = {score: -Infinity};
      for (const o of list) {
        const k = o.who.filter(w => mine.includes(w)).length;
        if (skip.includes(o.text) || side === 'yo' && o.who.length && !k) continue;
        const group = fresh(p.id, o.text) ? unused : used;
        const score = (o.who.length ? k ? 1.6 + k : -1.2 : .6) + random() * 1.1;
        if (score > group.score) { group.score = score; group.text = o.text; }
      }
      const best = unused.text ? unused : used;
      if (!best.text) return side === 'yo' ? idea(p, topic, stance(p, topic) >= 0 ? 'si' : 'no', skip) : skip.length ? idea(p, topic, side) : null; // un oficio sin frases propias opina, no se queda mudo
      note(p.id, best.text); return best.text;
    }
    // Pregunta de un tema y cómo le va de verdad a quien contesta: su hambre, su sueño, su susto; si no, su humor.
    function query(topic, p, w) { const [q, good, bad] = pick(T[topic].q).split('|'), n = p.mind?.day?.needs, state = topic === 'comida' ? n && n.hambre < .5 : topic === 'sueno' ? n && n.sueno < .6 : topic === 'susto' ? n && n.calma < .5 : undefined, well = state === undefined ? stance(p, topic) + of(p).temper.alegre * .15 + (random() - .5) * .8 > 0 : state; return {q, a: well ? good : bad}; }
    // Lo suyo de verdad: vínculo o ideal si van con el tema y hay confianza.
    function personal(p, topic, like, done = []) { const [, bond, bt, ask] = Soul.BONDS[p.soul.bond], [, ideal, it] = Soul.IDEALS[p.soul.ideal]; if (bt === topic && like >= ask && fresh(p.id, bond) && !done.includes(bond)) { note(p.id, bond); return bond; } if (it === topic && fresh(p.id, ideal) && !done.includes(ideal)) { note(p.id, ideal); return ideal; } return null; }

    // ---- cómo lo dice
    function call(p, q, like) { // cómo se dirige al otro
      if (!q) return ''; const t = of(p).temper, old = q.soul && p.soul.age - q.soul.age; if (q.hero) return like >= 3 && q.met ? q.name : t.amable >= 2 && p.soul.age > 45 ? (q.fem ? 'hija' : 'hijo') : t.amable <= -2 ? (q.fem ? 'forastera' : 'forastero') : ''; if (p.watch && q.watch) return nick(q); if (p.soul.back === 'devoto' && q.soul?.back !== 'devoto' && chance(.4)) return q.fem ? 'hermana' : 'hermano';
      if (trade(q) === 'noble' && kinship(p, q) < 2 && t.directo < 2) return q.fem ? 'señora' : 'señor'; if (old > 24 && t.amable > 0) return q.fem ? 'muchacha' : 'muchacho'; if (like >= 2 && t.alegre > 0 && chance(.35)) return q.fem ? 'comadre' : 'compadre'; return trade(q) === 'monja' ? 'hermana ' + nick(q) : nick(q);
    }
    function voice(p) { const t = of(p).temper, i = mod(p.soul.scores.int), c = mod(p.soul.scores.cha); return {t, wise: i >= 2, plain: i <= -1, charm: c >= 1, curt: t.habla <= -2, chatty: t.habla >= 2}; }
    // Un sello personal, de vez en cuando. Sale de los rasgos, no al azar entre todos.
    function tic(p) { const v = voice(p), l = []; for (const t of p.soul.traits) l.push(...({bromista: ['Je.', 'No te rías.'], grunon: ['Bah.', 'Qué remedio.'], supersticioso: ['Toco madera.', 'Que las Llamas no me oigan.'], fanfarron: ['Y mira que yo sé de esto.', 'Pregúntale a cualquiera.'], sarcastico: ['Qué sorpresa, ¿no?', 'Una maravilla.'], nostalgico: ['Ya no es como antes.'], desconfiado: ['Pero yo no dije nada.', 'Eso queda entre nosotros.'], miedoso: ['Digo, no sé.'], maternal: ['Y come algo, ¿sí?'], terco: ['Y de ahí no me mueven.'], parlanchin: ['Pero ya me callo.', 'Y eso que te cuento lo corto.'], sonador: ['A veces me quedo pensando en eso.'], metodico: ['Las cosas como son.'], gloton: ['Ya me dio hambre.'], timido: ['Perdón, hablo de más.'], franco: ['Lo digo como es.'], paciente: ['Todo a su tiempo.']}[t] || [])); if (v.t.fe >= 3) l.push('Gracias a las Llamas.'); const ok = l.filter(x => fresh(p.id, x)); if (!ok.length) return ''; const x = pick(ok); note(p.id, x); return x; }
    // Una idea dicha como afirmación. how: abre | apoya | discute | porque | cuenta
    function utter(p, clause, how, who = '') {
      const v = voice(p), t = v.t, w = who && chance(.55) ? who : '', o = []; const add = (f, k = 1) => { for (let i = 0; i < k; i++) o.push(f); }, C = sex(clause, p), W = w ? ', ' + w : '';
      if (how === 'abre') { add(`${C}${W}.`, 2); if (t.directo >= 2) add(`Te lo digo de una vez: ${C}.`), add(`La verdad${W}: ${C}.`); else if (t.directo <= -1) add(`No sé si te parezca${W}, pero ${C}.`), add(`Yo diría que ${C}.`); if (v.wise) add(`Si uno se fija, ${C}.`), add(`Lo he pensado${W}: ${C}.`); if (v.plain) add(`Pues ${C}${W}.`, 2); if (t.alegre >= 2) add(`¡${C}${W}!`); if (t.alegre <= -2) add(`Para variar, ${C}.`), add(`Ya se sabe: ${C}.`); if (v.chatty) add(`Fíjate${W}, ${C}.`, 2), add(`Justo venía pensando que ${C}.`); if (w) add(`${w}, ${C}.`); }
      if (how === 'apoya') { add(`Sí, ${C}.`); add(`Eso sí${W}. Y ${C}.`); if (t.alegre >= 1) add(`¡Eso mismo${W}! Y además ${C}.`); if (v.curt) return cap(`Sí. ${cap(C)}.`); if (v.wise) add(`Así es${W}, y se entiende: ${C}.`); if (t.amable >= 2) add(`Tienes razón${W}: ${C}.`, 2); if (v.plain) add(`Ajá. Y ${C}.`); if (t.orgullo >= 2) add(`Eso digo yo siempre. Y ${C}.`); }
      if (how === 'discute') { add(`No sé${W}. ${cap(C)}.`); add(`Puede ser, pero ${C}.`); if (t.directo >= 2) add(`Qué va${W}. ${cap(C)}.`, 2); if (t.amable >= 2) add(`Te entiendo${W}, aunque ${C}.`, 2); if (t.orgullo >= 2) add(`Ahí te equivocas${W}: ${C}.`); if (v.wise) add(`Depende de cómo se vea: ${C}.`); if (v.curt) return cap(`No. ${cap(C)}.`); if (t.alegre >= 2) add(`Ja, eso dices tú. Pero ${C}.`); }
      if (how === 'creo') { add(`${C}.`, 2); if (!v.curt) add(`Yo siempre digo que ${C}.`), add(`Para mí${W}, ${C}.`); if (t.orgullo >= 1) add(`Apréndete esto: ${C}.`); }
      if (how === 'corto') { add(`${C}${W}.`, 2); if (t.alegre >= 1) add(`Pues ${C}.`); if (t.directo >= 2) add(`La verdad, ${C}.`); }
      if (how === 'cuenta') { add(`${C}.`, 2); if (!v.curt) add(`Mira${W}: ${C}.`), add(`Yo, por ejemplo: ${C}.`); if (t.orgullo >= 2) add(`Esta no la vas a creer: ${C}.`); if (t.habla <= -1) add(`Pues… ${C}.`); }
      if (how === 'oye') { if (v.curt) return cap(`${C}.`); add(`Me imagino${W}. ${cap(C)}.`); add(`Ya veo. ${cap(C)}.`); if (t.alegre >= 1) add(`Ja. ${cap(C)}.`); if (t.amable >= 2) add(`Qué cosas${W}. ${cap(C)}.`, 2); if (t.alegre <= -1) add(`Pues sí. ${cap(C)}.`); }
      if (how === 'porque') { add(`Lo digo porque ${C}.`); add(`Es que ${C}.`, 2); if (v.wise) add(`La razón es simple: ${C}.`); if (v.curt) return cap(`${C}.`); }
      return cap(pick(o));
    }
    const tail = (p, s, k = .22) => { const v = voice(p); if (v.curt || !chance(k + (v.chatty ? .12 : 0))) return s; const x = tic(p); return x ? s + ' ' + x : s; };

    // ---- el Director: mira a los dos y a su alrededor, y sopla temas en común. Al más listo le llegan más opciones; escoge el que más le va.
    function common(a, b, w = {}) {
      const A = of(a)?.topics || {}, B = b.hero ? HERO[b.classId] || {camino: 2} : of(b)?.topics || {}, P = mem.pairs[key(a.id, b.id)], out = [];
      for (const topic in T) { const x = A[topic] || 0, y = B[topic] || 0; if (x < 0) continue; let s = min(x, y) * 1.5 + (x + y) * .35, why = x > 0 && y > 0 ? 'a los dos les importa' : x > 0 ? `le importa a ${first(a)}` : `le importa a ${b.hero ? 'quien pregunta' : first(b)}`;
        if (PRESSING[topic]) { const now = topic === 'lluvia' ? w.storm : topic === 'calor' ? w.temp > 29 : topic === 'frio' ? w.temp < 4 : topic === 'noche' ? w.night : topic === 'susto' ? w.scare : w.tired; if (!now) continue; s += topic === 'susto' ? 6 : 1.6; why = 'está pasando ahora'; } if (topic === 'fiesta' && w.inn) { s += 1.5; why = 'están en la posada'; } if (topic === 'comida' && w.hungry) { s += 2.5; why = `${first(a)} tiene hambre`; }
        if (!b.hero && trade(a) === trade(b) && topic === 'trabajo') { s += 2; why = 'tienen el mismo oficio'; } if (!b.hero && a.home && a.home === b.home && topic === 'familia') { s += 2; why = 'son de la misma casa'; } const ago = P?.topics[topic]; if (ago !== undefined) { const d = abs((w.minute || 0) - ago); if (d < 720) s -= 5 * (1 - d / 720); } if (topic === 'gente') s *= .55; if ((mem.lately || []).includes(topic)) s -= 1.6; if (s > .4) out.push({topic, s, why, shared: x > 0 && y > 0}); }
      return out.sort((p, q) => q.s - p.s);
    }
    function theme(a, b, w) { const l = common(a, b, w).slice(0, 2 + max(0, mod(a.soul.scores.int))); if (!l.length) return {topic: 'gente', why: 'no hay nada mejor', s: 0}; const A = of(a).topics; return l.map(o => ({...o, s: o.s + (A[o.topic] || 0) * .4 + random() * 1.6})).sort((p, q) => q.s - p.s)[0]; }

    /* La charla completa entre dos (y un tercero que se mete). Devuelve [{id, text}] y por qué se dio.
     * w: {minute, storm, night, temp, scare, hungry, tired, inn, doing(p) -> {act, next}, third} */
    function chat(a, b, w = {}) {
      if (!a.soul || !b.soul) return null; const P = pair(a.id, b.id), {topic, why} = w.topic ? {topic: w.topic, why: 'lo pidió el Director'} : theme(a, b, w), out = [], like = () => liking(a.id, b.id), put = (p, text, kind = 'yo') => out.push({id: p.id, text, kind}), va = voice(a), vb = voice(b), Bt = of(b).topics, name = call(a, b, like()), back = call(b, a, like()), sa = stance(a, topic), sb = stance(b, topic), side = s => s >= 0 ? 'si' : 'no', done = [];
      const say = (p, clause, how, who) => { done.push(clause); return utter(p, clause, how, who); }, turns = clamp(round(2 + (va.t.habla + vb.t.habla) * .45 + like() * .25 + random() * 1.6), 2, 7), again = P.last && P.last.topic === topic && abs((w.minute || 0) - P.last.minute) < 4320;
      // 1. abre: con una pregunta si es curioso, con lo que hace, o con lo que piensa
      const hi = P.last && abs((w.minute || 0) - P.last.minute) < 60 || va.curt ? '' : like() <= -2 ? '' : pick([`${cap(name || nick(b))}, `, `${cap(name || nick(b))}, `, 'Oye, ', va.t.alegre > 0 ? '¡Qué tal! ' : 'Mira, ']); let asked = false; const lead = s => hi ? cap(hi) + (/[.!] $/.test(hi) ? cap(s) : s.replace(/^([¿¡]?)(\p{Lu})(?=\p{Ll}|\s)/u, (m, q, c) => q + (people.some(p => s.startsWith(first(p))) ? c : c.toLowerCase()))) : cap(s);
      if (again && chance(.6)) { const c = idea(a, topic, side(sa)); if (!c) return null; put(a, tail(a, cap(`Sigo pensando en lo que hablamos: ${sex(done[done.push(c) - 1], a)}.`))); }
      else if (va.t.curioso + va.t.amable * .5 + random() * 2 > 1.6) { asked = query(topic, b, w); put(a, lead(asked.q), 'q'); }
      else { const own = topic === 'trabajo' && chance(.5), c = idea(a, topic, own ? 'yo' : side(sa)); if (!c) return null; put(a, tail(a, lead(say(a, c, 'abre', ''))), own ? 'yo' : 'op'); }
      // 2. contesta a eso
      const dodge = (Bt[topic] || 0) < 0; if (dodge) { put(b, pick([`Mejor hablemos de otra cosa${back ? ', ' + back : ''}.`, 'De eso no me preguntes.', vb.t.directo > 1 ? 'No quiero hablar de eso.' : 'Ah, eso… nada, nada.'])); P.like -= .1; if (turns > 2) put(a, va.t.amable > 0 ? 'Como quieras. Aquí ando.' : va.t.curioso > 1 ? 'Qué raro te pusiste.' : 'Bueno, bueno.'); return wrap(); }
      const agree = sa * sb > 0, last = () => out[out.length - 1], how = p => last().kind !== 'op' ? 'oye' : stance(p, topic) * stance(by(last().id), topic) > 0 ? 'apoya' : 'discute';
      // Lo suyo se cuenta; una opinión apoya o discute la que acaba de oír.
      const add = (p, to, name) => { const c = personal(p, topic, like(), done); if (c) { put(p, tail(p, say(p, c, c === Soul.IDEALS[p.soul.ideal][1] ? 'creo' : 'cuenta', name)), 'yo'); if (c === Soul.BONDS[p.soul.bond][1]) tell(to, p, c); return true; } const own = T[topic].yo.length && last().kind !== 'q' && chance(.3), d = idea(p, topic, own ? 'yo' : side(stance(p, topic)), done); if (!d) return false; const h = how(p); put(p, tail(p, say(p, d, own ? 'cuenta' : h, name)), own ? 'yo' : 'op'); return true; };
      if (asked) { const more = !vb.curt && (personal(b, topic, like(), done) || (vb.t.habla > 0 || chance(.4)) && idea(b, topic, side(sb))); let text = utter(b, asked.a, vb.curt ? 'porque' : 'corto', back); if (more) { done.push(more); text += ' ' + cap(sex(more, b)) + '.'; if (more === Soul.BONDS[b.soul.bond][1]) tell(a, b, more); } put(b, tail(b, text), more ? 'op' : 'yo'); if (turns > 2) add(a, b, name); }
      else add(b, a, back) || put(b, vb.curt ? 'Mm.' : 'Pues sí.', 'yo');
      // 3. sigue mientras haya ganas: pide razones, cuenta lo suyo, se mete un tercero
      let step = 0; while (out.length < turns && step++ < 6) {
        const heard = last(), who = heard.id === a.id ? b : heard.id === b.id ? a : chance(.5) ? a : b, other = who === a ? b : a, v = voice(who), n = call(who, other, like()), third = w.third;
        if (third && !out.some(l => l.id === third.id) && (of(third).topics[topic] || 0) > 0) { if (add(third, by(heard.id), '')) continue; }
        if (heard.id === other.id && heard.kind === 'op' && v.t.curioso > 0 && !out.some(l => l.kind === 'por') && chance(.55)) { const c = personal(other, topic, like(), done) || idea(other, topic, T[topic].yo.length ? 'yo' : side(stance(other, topic)), done); if (c) { put(who, pick(['¿Y eso?', '¿Por qué lo dices?', `¿Tú crees${n ? ', ' + n : ''}?`]), 'por'); put(other, tail(other, say(other, c, 'porque', '')), 'yo'); if (c === Soul.BONDS[other.soul.bond][1]) tell(who, other, c); continue; } }
        if (!add(who, other, n)) break;
      }
      // 4. cierra con lo que de verdad va a hacer
      if (out.length > 2 && chance(.6)) { const p = by(out[out.length - 1].id) === a ? b : a, next = w.doing?.(p)?.next, t = DOING[next] && chance(.6) ? pick([`Bueno, me voy a ${DOING[next]}.`, `Te dejo, voy a ${DOING[next]}.`, `Ya es hora de ${DOING[next]}. Luego seguimos.`]) : cap(sex(pick(T[topic].fin), b === p ? a : b)) + '.'; put(p, t); }
      return wrap(agree);
      function wrap(ok = false) { (mem.lately ||= []).push(topic); if (mem.lately.length > 4) mem.lately.shift(); P.n++; P.like = clamp(P.like + (ok ? .25 : va.t.orgullo + vb.t.orgullo > 3 ? -.3 : .05) + (va.t.amable + vb.t.amable) * .03, -5, 5); P.topics[topic] = w.minute || 0; P.last = {topic, minute: w.minute || 0}; if (!ok && sa * sb < 0) { const x = va.charm ? b : vb.charm ? a : null; if (x) { const s = mem.sway ||= {}; s[x.id + topic] = clamp((s[x.id + topic] || 0) + (x === b ? sa : sb) * .15, -.8, .8); } } return {lines: out.map(({id, text}) => ({id, text})), topic, name: T[topic].n, why}; }
    }
    // Lo que alguien confió de sí mismo lo sabe quien lo oyó; un chismoso lo repite.
    function tell(to, about, what) { const l = mem.told[to.id] ||= []; if (l.some(x => x.about === about.id && x.what === what)) return; l.push({about: about.id, what}); if (l.length > 6) l.shift(); }
    // Hablar de alguien que no está: lo que se dice de su modo de ser, según qué tan bien le cae.
    function gossip(a, b, near = []) {
      const here = [a.id, b.id, ...near]; if (!a.soul || !b.soul || of(a).temper.habla < 0 && a.soul.flaw !== 'chismoso') return null; const l = people.filter(c => c.soul && c.day && !here.includes(c.id) && abs(liking(a.id, c.id)) + kinship(a, c) > .2); if (!l.length) return null; const c = pick(l), like = liking(a.id, c.id), t = pick(c.soul.traits), seen = Soul.TRAITS[t][1], n = first(c), good = Soul.TRAITS[t][2]; if (!fresh(a.id, n + t)) return null; note(a.id, n + t);
      const kind = (good.amable || 0) + (good.valor || 0) + (good.alegre || 0) + (good.orden || 0) >= 1, warm = like > 0, yb = liking(b.id, c.id), vb = voice(b), out = [{id: a.id, text: cap(warm ? kind ? pick([`¿Has visto a ${n}? ${cap(seen)}, y se agradece.`, `Me cae bien ${n}: ${seen}.`]) : pick([`${n} ${seen}, pero tiene buen corazón.`, `Ay, ${n}: ${seen}. Y ni así me enojo.`]) : pick([`¿Ya viste cómo anda ${n}? ${cap(seen)}.`, `Yo no digo nada, pero ${n} ${seen}.`]))}];
      out.push({id: b.id, text: vb.curt ? yb >= 0 ? 'Es buena gente.' : 'Ya sé.' : yb * like >= 0 && (yb !== 0 || !warm) ? pick([`Siempre ha sido así, ${call(b, a, liking(a.id, b.id)) || first(a)}.`, warm ? 'Hacen falta más así.' : 'Y no va a cambiar.', 'No me digas nada, ya sé.']) : pick([`A mí me parece buena gente.`, vb.t.directo > 1 ? `No hables de ${n} si no está.` : 'Tendrá sus razones.', 'Yo no me meto.'])}); const s = (mem.told[a.id] || []).find(x => x.about === c.id); if (s && a.soul.flaw === 'chismoso') out.push({id: a.id, text: `Y te digo más: algo le preocupa en su casa. ${pick(['Pero yo no te dije.', 'Que no salga de aquí.'])}`});
      pair(b.id, c.id).like = clamp(pair(b.id, c.id).like + (warm ? .1 : -.1), -5, 5); pair(a.id, b.id).last = {topic: 'gente', minute: pair(a.id, b.id).last?.minute || 0}; return {lines: out, topic: 'gente', name: n, why: `los dos conocen a ${n}`};
    }
    // Una noticia pasa de boca en boca: cada quien la abre a su manera y el otro la cree, la duda o se asusta.
    function news(a, b, fact) {
      const {t, chatty} = voice(a), w = of(b)?.temper || {}, x = String(fact.text);
      const src = fact.from?.[a.id], source = src && by(src), sn = source && first(source);
      const scary = /asalt|colg|no volvió|arma|escondid|fiebre|leva/i.test(x);
      const tell = liking(a.id, b.id), hear = liking(b.id, a.id);
      const lead = sn ? `me contó ${sn} que ` : 'dicen que ';
      const open = [
        {id: 'origen', text: lead, base: 3},
        {id: 'breve', text: sn ? `Dice ${sn} que ` : 'Oí que ', weights: {agresividad: 1}},
        {id: 'duda', text: 'No me consta, pero ' + lead, base: t.cree <= -2 ? 6 : 0},
        {id: 'pregunta', text: '¿Ya supiste? ' + cap(lead), base: t.cree > -2 && (chatty || t.curioso >= 2) ? 5 : 0},
        {id: 'alarma', text: 'Esto me inquieta. ' + cap(lead), base: scary && t.valor <= -1 ? 5 : 0},
        {id: 'distancia', text: 'Solo te digo que ' + lead, base: max(0, -tell)},
        {id: 'confianza', text: (scary ? 'Me preocupa esto. ' + cap(lead) : 'Oye, ' + lead), base: max(0, tell)}
      ];
      const doubt = hear <= -2 ? '¿Y por qué habría de creerte?' : hear >= 2 ? '¿Tú cómo lo comprobarías?' : '¿Y tú lo viste?';
      const question = hear <= -2 ? '¿Y tú de dónde sacas eso?' : hear >= 2 ? 'Cuéntame más, ¿qué te dijeron?' : '¿Y qué más te dijeron?';
      const replies = [
        {id: 'neutral', text: scary ? 'Qué inquietud.' : 'Pues qué cosas.'},
        {id: 'duda', text: (scary ? 'Qué miedo. ' : '') + doubt, base: w.cree <= -2 ? 6 : 0},
        {id: 'curiosidad', text: scary ? '¿Dónde pasó eso?' : question, base: w.cree > -2 && w.curioso >= 2 ? 6 : 0},
        {id: 'miedo', text: 'Ay, no. Eso me asusta.', base: scary && w.valor <= -1 ? 6 : 0},
        {id: 'valor', text: 'Alguien debería ir a ver.', base: scary && w.valor >= 2 ? 4 : 0},
        {id: 'alegria', text: 'Ja, este mundo no se cansa.', base: !scary && w.alegre >= 2 ? 3 : 0},
        {id: 'fe', text: 'Las Llamas nos guarden.', base: w.fe >= 2 ? 3 : 0},
        {id: 'breve', text: 'Mm.', base: w.habla <= -2 ? 3 : 0},
        {id: 'amable', text: 'Gracias por avisarme.', base: w.amable >= 2 ? 3 : 0},
        {id: 'distancia', text: '¿Y por qué me lo dices a mí?', base: max(0, -hear)},
        {id: 'confianza', text: scary ? '¿Estás bien?' : '¿Tú qué piensas?', base: max(0, hear)}
      ];
      const opener = select(open, personality(a, {}, t), random) || open[0];
      const reply = select(replies, b.soul ? personality(b, {}, w) : null, random) || replies[0];
      pair(a.id, b.id).like += .05;
      return [{id: a.id, text: cap(opener.text) + x}, {id: b.id, text: reply.text}];
    }

    // ---- con el jugador. hero: {name, fem, classId}; c: {ok, tense, night, storm, wet, tired, armed, lantern, minute, met, doing}
    const HID = 'jugador', bond = id => mem.pairs[key(HID, id)]?.like || 0, warm = (id, n) => { const P = pair(HID, id); P.like = clamp(P.like + n, -5, 5); return P.like; }, H = (hero, id) => ({...hero, id: HID, hero: true, met: (mem.pairs[key(HID, id)]?.n || 0) > 1});
    // El primer saludo: lo tenso manda; luego lo que nota (SAB), si ya te conoce, y su humor.
    function greet(p, hero, c = {}) {
      const v = voice(p), t = v.t, P = pair(HID, p.id), like = P.like, h = H(hero, p.id), n = call(p, h, like), N = n ? ', ' + n : '', sees = mod(p.soul.scores.wis), o = []; P.n++;
      if (c.tense) o.push(...(p.watch ? ['Guarda eso. Ahora.', 'Las manos donde las vea.'] : t.valor >= 2 ? ['¿Qué buscas con eso en la mano?', 'Inténtalo y verás.'] : t.valor <= -1 ? ['¡No me hagas nada!', 'Llévate lo que quieras, pero baja eso.'] : t.alegre >= 2 ? ['Uy, guarda eso antes de que alguien estornude.', 'Bonito fierro. ¿Lo bajas?'] : ['No me gusta cómo sostienes eso.', 'Primero guarda el arma y luego platicamos.']));
      else if (!c.ok) o.push(...(v.curt ? ['¿Qué?', 'Ahora no.'] : t.amable >= 2 ? [`Disculpa${N}, me agarras en mal momento.`, 'Ahorita no puedo, perdóname.'] : t.directo >= 2 ? ['No tengo tiempo para ti.', 'Di rápido o déjame seguir.'] : t.amable <= -1 ? ['¿Se te ofrece algo?', '¿Otra vez tú?'].slice(0, P.n > 1 ? 2 : 1) : [`Estoy ocupad{o}${N}.`, 'Luego, ¿sí?']));
      else {
        if (sees >= 1 && c.wet) o.push(`Vienes empapad{O}${N}. Sécate antes de que te dé algo.`, `¿Te caíste al agua${N}?`); else if (sees >= 1 && c.tired) o.push(`Tienes cara de no haber dormido${N}.`); else if (sees >= 2 && c.armed) o.push('Caminas como quien sabe usar lo que trae al cinto.');
        if (!o.length && !(P.n > 2 && abs(like) >= 1)) {
          const rng = random === Math.random ? Soul.dice(p.id + '·saludo·' + P.n) : random;
          const line = select(greetings, personality(p, c, t), rng, P.greetings);
          if (line) {
            P.greetings = [...(P.greetings || []).slice(-3), line.id];
            o.push(line.text);
          }
        }
        if (!o.length) { if (P.n > 2 && like >= 1) o.push(`¡Otra vez por aquí${N}!`, `Me alegra verte${N}.`, ...(P.last && T[P.last.topic] ? [del(`Me quedé pensando en lo que hablamos de ${T[P.last.topic].n}.`)] : [])); else if (P.n > 2 && like <= -1) o.push('Tú de nuevo.', '¿Y ahora qué?'); else o.push(...(v.curt ? ['Buenas.', '¿Sí?'] : t.amable >= 2 ? [`Bienvenid{O}${N}. ¿Necesitas algo?`, `Pásale${N}, no muerdo.`] : t.curioso >= 2 ? [`Cara nueva. ¿De dónde vienes${N}?`, '¿Y tú qué andas buscando?'] : t.alegre >= 2 ? [`¡Buenas${N}! Llegas justo cuando me aburría.`] : t.cree <= -2 ? ['No te había visto. ¿Qué quieres?'] : [c.night ? 'Buenas noches.' : 'Buen día.', `Dime${N}.`])); }
        if (!v.curt && chance(.45)) { const d = c.doing?.act; if (d && WORK[trade(p)] && !['duerme', 'come', 'bebe', 'platica'].includes(d)) o.splice(0, o.length, pick(o) + ' ' + cap(sex(idea(p, 'trabajo', 'yo'), p)) + '.'); }
      }
      return cap(sex(pick(o), p, hero));
    }
    // De qué se puede hablar con él ahora: lo que el Director ve en común, y lo que la confianza permite.
    function subjects(p, hero, w = {}) { const l = common(p, H(hero, p.id), w).filter(o => !['susto', 'sueno'].includes(o.topic)).slice(0, 2), out = l.map(o => ({id: 'tema:' + o.topic, title: del('Hablar de ' + T[o.topic].n), why: o.why})); out.push({id: 'hoy', title: '¿Qué haces hoy?'}); if (bond(p.id) >= 1) out.push({id: 'pasado', title: '¿De dónde vienes?'}); if (bond(p.id) >= 2) out.push({id: 'pena', title: '¿Qué te preocupa?'}); return out; }
    // El turno del jugador: 'tema:x' | 'si' | 'no' | 'porque' | 'hoy' | 'pasado' | 'pena'. Devuelve {text, topic?, open: puede seguir el tema}.
    function reply(p, hero, what, c = {}) {
      const v = voice(p), t = v.t, h = H(hero, p.id), P = pair(HID, p.id), like = P.like, n = call(p, h, like), S = s => sex(s, p, hero), done = c.said || (c.said = []), think = (topic, how) => { const x = idea(p, topic, stance(p, topic) >= 0 ? 'si' : 'no', done); if (!x) return null; done.push(x); return utter(p, x, how, n); };
      if (what.startsWith('tema:')) { const topic = what.slice(5); if (!T[topic]) return null; if ((of(p).topics[topic] || 0) < 0) return {text: 'De eso prefiero no hablar.', topic: null}; const say = [think(topic, 'abre')], more = personal(p, topic, like, done) || (t.habla >= 1 || like >= 2 ? idea(p, topic, 'yo') : null); if (more) { done.push(more); say.push(utter(p, more, 'cuenta', '')); } P.topics[topic] = c.minute || 0; P.last = {topic, minute: c.minute || 0}; warm(p.id, .15); return {text: S(tail(p, say.filter(Boolean).join(' ') || 'Ya te dije lo que pienso.')), topic, open: true}; }
      const topic = P.last?.topic; if ((what === 'si' || what === 'no' || what === 'porque') && T[topic]) {
        if (what === 'porque') { const x = personal(p, topic, like + 1, done); if (x) done.push(x); const text = x ? utter(p, x, 'porque', '') : think(topic, 'porque'); warm(p.id, t.curioso > 0 || t.habla > 0 ? .3 : .1); return {text: S(text || 'Porque sí. Así lo veo yo.'), topic, open: !!text && done.length < 5}; }
        if (what === 'si') { warm(p.id, t.cree <= -2 ? .15 : .4); const x = t.cree <= -2 ? 'No me des la razón nomás por dármela.' : v.curt ? 'Bien.' : t.alegre >= 2 ? `¡Por fin alguien que entiende${n ? ', ' + n : ''}!` : t.orgullo >= 2 ? 'Claro. Casi siempre la tengo.' : pick(['Me alegra no ser {el_unico} que lo piensa.', `Ya ves${n ? ', ' + n : ''}.`]).replace('{el_unico}', p.fem ? 'la única' : 'el único'); return {text: S(x), topic: null}; }
        const calm = t.directo >= 2 || t.curioso >= 2 || t.amable >= 2; warm(p.id, calm ? .2 : t.orgullo >= 2 ? -.6 : -.15); const x = calm ? (y => y && cap(y) + '.')(idea(p, topic, stance(p, topic) >= 0 ? 'si' : 'no', done)) : think(topic, 'discute'); return {text: S((calm ? pick(['Se vale. ', 'Me gusta que lo digas de frente. ']) : t.orgullo >= 2 ? '¿Y tú qué vas a saber? ' : '') + (x || 'Cada quien con lo suyo.')), topic, open: !calm && !!x && done.length < 5};
      }
      if (what === 'hoy') { const d = c.doing || {}, a = DOING[d.act], b = d.next !== d.act && DOING[d.next], bits = []; if (a) bits.push(v.curt ? cap(a) + '.' : pick([`Ahora me toca ${a}.`, `Pues aquí: ${a}, como todos los días.`])); const w = a && !v.curt && chance(.5) && idea(p, 'trabajo', 'yo'); if (w && !['duerme', 'come'].includes(d.act)) bits.push(cap(w) + '.'); if (b) bits.push(d.at ? `A eso de las ${d.at} me toca ${b}.` : `Luego, ${b}.`); warm(p.id, .1); return {text: S(bits.join(' ') || 'Lo de siempre.'), topic: null}; }
      if (what === 'pasado') { if (of(p).avoid === 'pasado' && like < 3) return {text: 'De por ahí. ¿Qué más da?', topic: null}; const x = Soul.BACKS[p.soul.back].past; warm(p.id, .25); return {text: S(tail(p, utter(p, x[floor(Soul.dice(p.id + 'pasado')() * x.length)], 'cuenta', '') + (like >= 2 ? ' ' + cap(Soul.IDEALS[p.soul.ideal][1]) + '.' : ''))), topic: null}; }
      if (what === 'pena') { const [, x, , ask] = Soul.BONDS[p.soul.bond]; if (like < ask) return {text: S(t.amable > 0 ? 'Nada que tú puedas arreglar. Pero gracias por preguntar.' : 'Mis cosas son mis cosas.'), topic: null}; warm(p.id, .5); (mem.told[HID] ||= []).some(o => o.about === p.id) || mem.told[HID].push({about: p.id, what: x}); return {text: S(`${pick(['Ya que preguntas: ', 'No se lo cuento a cualquiera: ', 'Mira, '])}${x}.`), topic: null, secret: true}; }
      return null;
    }
    // Dar el nombre, o no, también es cosa de carácter.
    function name(p, ok) { const {t, curt} = voice(p), n = nick(p); if (ok) return curt ? `${n}.` : t.orgullo >= 2 ? `${n}. Seguro ya oíste de mí.` : t.amable >= 2 ? `Soy ${n}, para lo que necesites.` : t.alegre >= 2 ? `${n}. Y no se vale hacer rimas.` : `Me llamo ${n}.`; return p.watch ? 'Guardia. Con eso te basta.' : t.valor <= -1 ? 'Prefiero no decirlo, si no te molesta.' : t.directo >= 2 ? '¿Y para qué quieres saber?' : t.amable >= 2 ? 'Ay, mejor otro día.' : 'Todavía no nos conocemos tanto.'; }
    /* Atender a quien mira la mercancía. what: 'mira', 'vende', 'nofia' o 'adios'; o: {thing, price, left, k}. El mismo producto se ofrece distinto según quién lo vende. */
    function sell(p, what, o = {}) {
      const {t, curt, charm} = voice(p), P = cap(o.price || ''), N = cap(o.thing || ''), k = o.k ?? 1, few = o.left === 1 ? 'Es lo último que queda.' : o.left <= 3 ? 'Quedan pocos.' : '';
      if (what === 'vende') return pick(curt ? ['Hecho.', 'Bien.'] : t.amable >= 2 ? ['Que te sirva mucho.', 'Llévatelo con cuidado.', 'Gracias. Vuelve cuando quieras.'] : t.alegre >= 2 ? ['¡Vendido!', 'Buena mano la tuya para escoger.'] : ['Hecho. Es tuyo.', 'Gracias.', 'Aquí tienes tu cambio.']);
      if (what === 'nofia') return pick(t.amable >= 2 ? [`No te alcanza. Cuesta ${o.price}.`, 'Ay, no puedo fiarte.'] : ['Aquí no se fía.', `Cuesta ${o.price}, ni una menos.`]);
      if (what === 'adios') return pick(curt ? ['Como quieras.'] : ['Míralo con calma.', 'Aquí sigue, por si te decides.', 'Sin prisa.']);
      const say = [k > 1 ? `Guarda eso y hablamos de precio. Así, ${o.price}.` : curt ? `${P}.` : t.orgullo >= 2 ? `${N}. No vas a hallar mejor. ${P}.` : t.directo >= 2 ? `${N}, ${o.price}. ¿Lo llevas?` : pick([`${N}. Cuesta ${o.price}.`, `Buen ojo. ${P}.`, `Eso sale en ${o.price}.`])];
      if (k < 1) say.push(charm ? 'Para ti, con rebaja.' : 'Te lo dejo más barato.'); if (few && (t.directo >= 0 || charm)) say.push(few); return say.join(' ');
    }
    // Cuánto cuesta leerle el carácter (Perspicacia): sube si es reservado o buen actor.
    const veil = p => clamp(10 + mod(p.soul.scores.cha) - floor(of(p).temper.habla / 2) - floor(max(0, bond(p.id)) / 2) + (p.soul.flaw === 'miente' ? 2 : 0), 5, 20);
    return {chat, gossip, news, greet, name, sell, subjects, reply, common, theme, stance, liking, bond, warm, veil, voice, read: of, idea, known: () => mem.told[HID] || [], save: () => JSON.parse(JSON.stringify(mem))};
  }
  return {create, personality, select, TOPICS: T, WORK, DOING, HERO};
});
