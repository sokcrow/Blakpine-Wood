// Todo lo que se lee en la página. Una palabra para cada cosa: partida, número, dirigir, jugar. Una partida se crea una vez; está abierta mientras quien dirige la tiene en pantalla, y en juego desde que toca Empezar a jugar.
// Nada de Firebase, reglas, servidores ni cartuchos: eso no le toca a quien juega.
export const S = Object.freeze({
  title: 'Lumen', brand: 'Lumen', loading: 'Un momento…',
  footer: 'Lumen, Lienzo Unificado de Mundos, Escenas y Narrativas. Gratis, hecho para jugar con tus amigos.',
  home: {
    back: 'Inicio',
    lead: 'La mesa de rol de tu grupo, en el celular o en la PC.',
    have: '¿Te pasaron un número?', number: 'Número de partida', who: '¿Cómo te llamas?', whoHint: 'Así te verá tu grupo.', enter: 'Entrar a la partida', free: 'Sin correo y sin contraseña.',
    host: 'Yo voy a dirigir', hostText: 'Crea una partida, pásale su número a tu grupo y empiecen a jugar.', open: 'Crear una partida', account: 'Entrar con mi cuenta',
    playable: 'Qué se juega', solo: 'Recorrerlo por mi cuenta', map: 'Hacer un mapa', soon: 'Todavía no se puede jugar'
  },
  modes: {
    dnd: {name: 'Dungeons & Dragons', text: 'Quinta edición. Un fuerte de montaña, una villa junto al río y un puerto, con vecinos que tienen su propia rutina.'},
    legacy: {name: 'Blakpine Wood', text: 'Horror en el presente. Tú haces los mapas, piso por piso.'},
    'moon-system': {name: 'Moon System', text: 'Una ciudad industrial donde las peleas se deciden con monedas.'}
  },
  places: {
    odhar: {name: 'Beinn Odhar', text: 'Fuerte de montaña, camino al paso del Hjalrok'},
    villa: {name: 'Vado del Sauce', text: 'Villa junto al río, con plaza y mercado'},
    puerto: {name: 'Puerto costero', text: 'Muelle, barco mercante y caballos'}
  },
  wheel: {left: 'Girar a la izquierda', right: 'Girar a la derecha'},
  games: {
    title: 'Mis partidas', back: 'Mis partidas', host: 'La diriges tú', play: dm => dm ? `Dirige ${dm}` : 'Juegas', openMine: 'Abrir mi partida', openTheirs: 'Ir a la partida', enterNow: 'Entrar, ya está abierta', here: 'Abierta', lit: 'En juego',
    people: n => n === 1 ? '1 jugador' : `${n} jugadores`, nobody: 'Todavía sin jugadores', another: 'Entrar con otro número', anotherText: 'Escribe el número que te pasaron.', create: 'Crear una partida', createText: 'Dirige la tuya y pásale el número a tu grupo.',
    emptyTitle: 'Tu primera partida', empty: 'Entra con el número que te pasaron o abre la tuya.', forget: 'Quitar de mi lista', forgot: name => `Quité «${name}» de tu lista.`, trunk: 'En el baúl', takeOut: 'Sacar del baúl', tookOut: name => `«${name}» está de vuelta.`,
    bring: 'Abrir una partida guardada', brought: name => `«${name}» ya está en este aparato.`, copied: n => n === 1 ? 'Traje a este aparato la partida que ya dirigías.' : `Traje a este aparato las ${n} partidas que ya dirigías.`
  },
  create: {title: 'Crear una partida', name: '¿Cómo se llama?', nameExample: 'La última guardia', game: '¿A qué van a jugar?', action: 'Crear la partida', after: 'Se guarda en este aparato. Enseguida te damos su número.', needAccount: 'Para dirigir hace falta una cuenta: así tu número es siempre tuyo.'},
  // Los pasos para llegar a la partida de otra persona. Cada uno dice qué pasa y qué sigue.
  join: {
    you: 'Tú', dm: 'Quien dirige', retry: 'Volver a intentar', other: 'Usar otro número', leave: 'Dejar de esperar',
    buscando: () => ['Buscando la partida…', ''], tocando: dm => [`Avisándole a ${dm} que llegaste…`, ''], conectando: () => ['Conectando los dos aparatos…', 'Primero se intenta directo, de un aparato al otro.'], desvio: () => ['Buscando otro camino…', 'Sus redes no se dejaron unir directo. Esto tarda unos segundos más.'],
    espera: dm => [`${dm} tiene la puerta cerrada.`, 'Ya le avisamos que llegaste. En cuanto te abra, entras.'], ausente: dm => [`${dm} todavía no abre la partida.`, 'Deja esta página abierta: en cuanto la abra, entras sin tocar nada.'],
    'no-contesta': dm => [`${dm} no contesta.`, 'Quizá está en otra app o se quedó sin internet. Deja esta página abierta: en cuanto regrese, entras sin tocar nada.'],
    lejos: dm => [`${dm} salió un momento de Lumen.`, 'Deja esta página abierta: en cuanto regrese, sigues sin tocar nada.'], cortada: () => ['Se cortó la conexión.', 'Volviendo a entrar. No pierdes tu lugar ni tu personaje.'],
    fallo: () => ['No se pudo conectar con quien dirige.', 'Recarguen Lumen los dos y vuelve a intentar. Si sigue igual, prueben que uno se cambie de red: de datos a wifi, o al revés.'],
    'otra-pestana': () => ['Abriste esta partida en otro lado.', 'Solo puedes estar en ella desde una pestaña o un aparato a la vez.'],
    'sin-red': () => ['Este aparato no tiene internet.', 'En cuanto regrese, volvemos a intentar.'], 'no-existe': () => ['Ese número ya no es de ninguna partida.', 'Quien dirige pudo haberlo cambiado. Pídele el nuevo.'], 'otra-persona': () => ['Ese número ahora es de otra persona.', 'No es la partida a la que entrabas. Pide el número nuevo antes de entrar.'],
    no: () => ['No puedes entrar a esta partida.', 'Solo quien dirige puede abrirte.'], llena: () => ['La partida está llena.', 'Caben doce jugadores a la vez. Intenta cuando alguien salga.'], dentro: dm => [`Ya estás en la partida de ${dm}.`, '']
  },
  table: {
    back: 'La partida', sheetsTrial: 'El creador de hojas no viene en esta página de prueba.', mapsTrial: 'En esta página de prueba no se abren los mapas de Blakpine Wood.',
    number: 'Número de partida', pass: 'Pasa el número', passHint: 'En el celular, tu grupo solo puede entrar mientras tienes Lumen a la vista. Manda el número y regresa aquí.', share: 'Mandarlo', copy: 'Copiar', copied: 'Número copiado.', shareText: (name, number, url) => `Entra a «${name}» en Lumen. Número de partida: ${number}\n${url}`,
    doorOpen: 'Puerta abierta.', doorOpenHint: 'Quien tenga el número entra directo.', doorShut: 'Puerta cerrada.', doorShutHint: 'Quien llegue nuevo toca y tú decides. Tu grupo entra como siempre.', openDoor: 'Abrir la puerta', shutDoor: 'Cerrar la puerta',
    knocks: name => `${name} quiere entrar`, let: 'Dejar entrar', refuse: 'Ahora no', arrived: name => `${name} llegó a la partida.`, left: name => `${name} salió.`,
    where: '¿Dónde empieza la sesión?', begin: 'Elige dónde empiezan', light: 'Empezar a jugar', anytime: 'No tienes que esperar a nadie: tu grupo puede entrar antes o después.', came: names => names.length === 1 ? `Ya llegó ${names[0]}.` : `Ya llegaron ${names.slice(0, -1).join(', ')} y ${names.at(-1)}.`, enter: 'Entrar al mapa', dim: 'Terminar por hoy', dimmed: 'Terminaron por hoy. Lo que hizo cada quien queda guardado en su aparato.',
    isLit: place => `En juego en ${place}`, waiting: dm => `Ya estás en la partida. Falta que ${dm} empiece el juego.`, waitingHint: 'Deja esta página abierta: aquí mismo aparece el botón para entrar al mapa.', dm: 'Quien dirige', laying: 'Abriendo la partida…', laid: 'Abierta. Todavía no empiezan a jugar.', offline: 'Sin internet: tu grupo no puede entrar ahora. Seguimos intentando.',
    elsewhere: 'Esta partida está abierta en otro lado.', elsewhereHint: 'Solo puede dirigirse desde un aparato a la vez.', bring: 'Dirigir desde aquí',
    hero: 'Tu personaje', noHero: 'Lo eliges al entrar al mapa.', changeHero: 'Cambiar de personaje', saved: 'Tu avance se guarda en este aparato.',
    group: 'Quiénes están', alone: 'Todavía no llega nadie. Pásales el número.', leads: 'dirige', you: 'tú', away: 'no ha llegado', remove: 'Sacar', removed: name => `${name} ya no está. Cerré la puerta para que no vuelva con otro nombre.`, restore: 'Regresar', restored: name => `${name} puede volver.`, out: 'Afuera',
    settings: 'Ajustes de la partida', name: 'Nombre de la partida', saveName: 'Guardar nombre', nameSaved: 'Nombre guardado.', newNumber: 'Cambiar el número', newNumberHint: 'El de antes deja de servir. Quien esté en la partida recibe el nuevo; a los demás hay que pasárselo.', numberChanged: 'Este es el número nuevo.', numberTaken: 'Tu número anterior ya no estaba libre. Este es el nuevo: pásaselo a tu grupo.',
    file: 'Guardar en un archivo', fileHint: 'La partida vive en este aparato. Guarda una copia por si lo cambias o borras los datos del navegador.', fileSaved: 'Copia guardada en tus descargas.', archive: 'Guardar en el baúl', archiveHint: 'Deja de aparecer en Mis partidas. No se borra.', archived: 'Partida guardada en el baúl.', undo: 'Deshacer',
    sheets: 'Hojas de personaje completas', maps: 'Tus mapas', mapsHint: 'Elige el mapa en Tus mapas y tócale «Jugar este mapa». La partida empieza en ese momento.', gone: 'Esa partida no está en este aparato.', goneHint: 'Si la diriges desde otro, ábrela allá o tráela en un archivo.'
  },
  account: {
    title: 'Tu cuenta', name: 'Tu nombre', save: 'Guardar nombre', saved: 'Nombre guardado.', out: 'Cerrar sesión', signedOut: 'Sesión cerrada.', visible: 'Tu grupo ve tu nombre. Tu correo no se le enseña a nadie.', where: 'Lumen solo guarda tu cuenta. Tus partidas, personajes y mapas están en este aparato.',
    guestTitle: 'Guarda tu lugar', guest: 'Entraste solo con tu nombre. Con un correo y una contraseña puedes dirigir tus propias partidas y volver a ser tú si este aparato te olvida.', keep: 'Guardar mi lugar', kept: 'Listo. Ya tienes cuenta y sigues siendo la misma persona en tus partidas.', guestOut: 'Salir y soltar mi lugar', guestOutHint: 'Para volver vas a necesitar el número otra vez.'
  },
  auth: {
    login: 'Entrar con mi cuenta', loginAction: 'Entrar', signup: 'Hacer mi cuenta', signupAction: 'Hacer mi cuenta', reset: 'Nueva contraseña', resetAction: 'Mandarme el correo', resetSent: 'Si ese correo tiene cuenta, en unos minutos te llega cómo poner otra contraseña. Revisa también los no deseados.',
    email: 'Correo', password: 'Contraseña', passwordHint: 'Mínimo 8 letras o números.', name: '¿Cómo te llamas?', show: 'Ver', hide: 'Ocultar', toSignup: 'No tengo cuenta', toLogin: 'Ya tengo cuenta', forgot: 'Olvidé mi contraseña', local: 'Este aparato te recuerda. Si es prestado, cierra sesión al terminar.', first: 'Primero entra con tu cuenta.'
  },
  errors: {
    ticketShape: 'El número lleva 8 dígitos. Revisa si falta o sobra alguno.', ticket: 'Ese número no es de ninguna partida. Revísalo con quien te lo pasó.',
    file: 'Ese archivo no es una partida de Lumen, o está dañado. No se cambió nada.', fileNewer: 'Ese archivo es de una versión más nueva de Lumen. Recarga la página y vuelve a abrirlo.', noRoom: 'Ya no hay espacio en este aparato. Borra algo o baja tus partidas en un archivo.',
    name: 'Tu nombre lleva de 3 a 32 letras, sin los signos < y >.', game: 'Ponle un nombre a la partida, de hasta 80 letras.', offline: 'No hay conexión. Tus partidas siguen aquí; para juntarte con tu grupo hace falta internet.', back: 'De vuelta en línea.', network: 'No se pudo conectar. Revisa tu internet y vuelve a tocar el botón.',
    denied: 'No tienes permiso para hacer eso.', emailUsed: 'Ese correo ya tiene cuenta. Entra con ella.', email: 'Ese correo no se ve bien. Revisa que tenga @ y punto.', weak: 'Esa contraseña es muy corta. Usa al menos 8 letras o números.', login: 'El correo o la contraseña no coinciden.', many: 'Fueron muchos intentos seguidos. Espera unos minutos.', guestOff: 'Por ahora hace falta una cuenta para entrar. Tu número se queda escrito.',
    service: 'No se pudo abrir el servicio de cuentas. Recorrer el mundo por tu cuenta sí funciona.', other: 'Algo no salió. Vuelve a intentarlo; si sigue igual, recarga la página.', retry: 'Recargar'
  }
});
