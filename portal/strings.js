// Todo lo que se lee en la página. Una palabra para cada cosa: partida, número, mesa, dirigir, jugar.
// Nada de Firebase, reglas, servidores ni cartuchos: eso no le toca a quien juega.
export const S = Object.freeze({
  title: 'Lumen', brand: 'Lumen', loading: 'Un momento…',
  footer: 'Lumen, Lienzo Unificado de Mundos, Escenas y Narrativas. Gratis, hecho para jugar con tus amigos.',
  home: {
    back: 'Inicio',
    lead: 'La mesa de rol de tu grupo, en el celular o en la PC.',
    have: '¿Te pasaron un número?', number: 'Número de partida', who: '¿Cómo te llamas?', whoHint: 'Así te verá tu grupo.', enter: 'Entrar a la partida', free: 'Sin correo y sin contraseña.',
    host: 'Yo voy a dirigir', hostText: 'Abre una partida, pásale su número a tu grupo y enciende la mesa.', open: 'Abrir una partida', account: 'Entrar con mi cuenta',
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
    title: 'Mis partidas', back: 'Mis partidas', host: 'La diriges tú', play: dm => dm ? `Dirige ${dm}` : 'Juegas', openMine: 'Abrir mi partida', openTheirs: 'Ir a la mesa', enterNow: 'La mesa está puesta: entrar', here: 'Mesa puesta', lit: 'Mesa encendida', unlit: 'Mesa apagada',
    people: n => n === 1 ? '1 jugador' : `${n} jugadores`, nobody: 'Todavía sin jugadores', another: 'Entrar con otro número', anotherText: 'Escribe el número que te pasaron.', create: 'Abrir una partida', createText: 'Dirige la tuya y pásale el número a tu grupo.',
    emptyTitle: 'Tu primera partida', empty: 'Entra con el número que te pasaron o abre la tuya.', forget: 'Quitar de mi lista', forgot: name => `Quité «${name}» de tu lista.`, trunk: 'En el baúl', takeOut: 'Sacar del baúl', tookOut: name => `«${name}» está de vuelta.`,
    bring: 'Abrir una partida guardada', brought: name => `«${name}» ya está en este aparato.`, copied: n => n === 1 ? 'Traje a este aparato la partida que ya dirigías.' : `Traje a este aparato las ${n} partidas que ya dirigías.`
  },
  create: {title: 'Abrir una partida', name: '¿Cómo se llama?', nameExample: 'La última guardia', game: '¿A qué van a jugar?', action: 'Abrir la partida', after: 'Se guarda en este aparato y te damos su número.', needAccount: 'Para dirigir hace falta una cuenta: así tu número es siempre tuyo.'},
  // Los pasos para llegar a la mesa de otra persona. Cada uno dice qué pasa y qué sigue.
  join: {
    you: 'Tú', dm: 'Quien dirige', retry: 'Volver a intentar', other: 'Usar otro número', leave: 'Dejar de esperar',
    buscando: () => ['Buscando la mesa…', ''], tocando: dm => [`Tocando en la mesa de ${dm}…`, ''], conectando: () => ['Conectando los dos aparatos…', 'Van directo uno con otro, sin nadie en medio.'],
    espera: dm => [`${dm} tiene la puerta cerrada.`, 'Ya le avisamos que llegaste. En cuanto te abra, entras.'], ausente: dm => [`${dm} todavía no pone la mesa.`, 'Deja esta página abierta: entras solo cuando llegue.'],
    'no-contesta': dm => [`${dm} no contesta.`, 'Quizá cerró su página o se quedó sin internet. Seguimos intentando.'], cortada: () => ['Se cortó la conexión.', 'Volviendo a entrar. No pierdes tu lugar ni tu personaje.'],
    fallo: () => ['Tu red y la de quien dirige no se dejan conectar.', 'Pasa con algunos datos móviles. Prueben que uno de los dos se cambie a wifi, o a los datos del otro, y vuelve a intentar.'],
    'otra-pestana': () => ['Abriste esta mesa en otro lado.', 'Solo puedes estar en ella desde una pestaña o un aparato a la vez.'],
    'sin-red': () => ['Este aparato no tiene internet.', 'En cuanto regrese, volvemos a intentar.'], 'no-existe': () => ['Ese número ya no es de ninguna mesa.', 'Quien dirige pudo haberlo cambiado. Pídele el nuevo.'], 'otra-persona': () => ['Ese número ahora es de otra persona.', 'No es la mesa a la que entrabas. Pide el número nuevo antes de entrar.'],
    no: () => ['No puedes entrar a esta mesa.', 'Solo quien dirige puede abrirte.'], llena: () => ['La mesa está llena.', 'Caben doce jugadores a la vez. Intenta cuando alguien salga.'], dentro: dm => [`Ya estás en la mesa de ${dm}.`, '']
  },
  table: {
    back: 'La mesa', sheetsTrial: 'El creador de hojas no viene en esta página de prueba.', mapsTrial: 'En esta página de prueba no se abren los mapas de Blakpine Wood.',
    number: 'Número de partida', share: 'Pasar el número', copy: 'Copiar', copied: 'Número copiado.', shareText: (name, number, url) => `Entra a «${name}» en Lumen. Número de partida: ${number}\n${url}`,
    doorOpen: 'Puerta abierta.', doorOpenHint: 'Quien tenga el número entra solo.', doorShut: 'Puerta cerrada.', doorShutHint: 'Quien llegue nuevo toca y tú decides. Tu grupo entra como siempre.', openDoor: 'Abrir la puerta', shutDoor: 'Cerrar la puerta',
    knocks: name => `${name} quiere entrar`, let: 'Dejar entrar', refuse: 'Ahora no', arrived: name => `${name} llegó a la mesa.`, left: name => `${name} salió.`,
    where: '¿Dónde empieza la sesión?', light: 'Encender la mesa y entrar', enter: 'Entrar al mapa', dim: 'Apagar la mesa', dimmed: 'Mesa apagada. Lo que hizo cada quien queda guardado en su aparato.', stay: 'La mesa sigue puesta mientras no cierres esta página.',
    isLit: place => `Encendida en ${place}`, waiting: dm => `Falta que ${dm} encienda la mesa.`, waitingHint: 'Deja esta página abierta: el botón aparece solo.', dm: 'Quien dirige', laying: 'Poniendo la mesa…', laid: 'Mesa puesta. Tu grupo ya puede llegar.', offline: 'Sin internet: tu grupo no puede entrar ahora. Seguimos intentando.',
    elsewhere: 'Esta partida está abierta en otro lado.', elsewhereHint: 'Solo puede dirigirse desde un aparato a la vez.', bring: 'Dirigir desde aquí',
    hero: 'Tu personaje', noHero: 'Lo eliges al entrar al mapa.', changeHero: 'Cambiar de personaje', saved: 'Tu avance se guarda en este aparato.',
    group: 'Quiénes están', alone: 'Todavía no llega nadie. Pásales el número.', leads: 'dirige', you: 'tú', away: 'no ha llegado', remove: 'Sacar', removed: name => `${name} ya no está. Cerré la puerta para que no vuelva con otro nombre.`, restore: 'Regresar', restored: name => `${name} puede volver.`, out: 'Afuera',
    settings: 'Ajustes de la partida', name: 'Nombre de la partida', saveName: 'Guardar nombre', nameSaved: 'Nombre guardado.', newNumber: 'Cambiar el número', newNumberHint: 'El de antes deja de servir. Quien esté en la mesa recibe el nuevo; a los demás hay que pasárselo.', numberChanged: 'Este es el número nuevo.', numberTaken: 'Tu número anterior ya no estaba libre. Este es el nuevo: pásaselo a tu grupo.',
    file: 'Guardar en un archivo', fileHint: 'La partida vive en este aparato. Guarda una copia por si lo cambias o borras los datos del navegador.', fileSaved: 'Copia guardada en tus descargas.', archive: 'Guardar en el baúl', archiveHint: 'Deja de aparecer en Mis partidas. No se borra.', archived: 'Partida guardada en el baúl.', undo: 'Deshacer',
    sheets: 'Hojas de personaje completas', maps: 'Tus mapas', mapsHint: 'Elige el mapa en Tus mapas y tócale «Jugar este mapa». La mesa se enciende sola.', gone: 'Esa partida no está en este aparato.', goneHint: 'Si la diriges desde otro, ábrela allá o tráela en un archivo.'
  },
  account: {
    title: 'Tu cuenta', name: 'Tu nombre', save: 'Guardar nombre', saved: 'Nombre guardado.', out: 'Cerrar sesión', signedOut: 'Sesión cerrada.', visible: 'Tu grupo ve tu nombre. Tu correo no se le enseña a nadie.', where: 'Lumen solo guarda tu cuenta. Tus partidas, personajes y mapas están en este aparato.',
    guestTitle: 'Guarda tu lugar', guest: 'Entraste solo con tu nombre. Con un correo y una contraseña puedes dirigir tus propias partidas y volver a ser tú si este aparato te olvida.', keep: 'Guardar mi lugar', kept: 'Listo. Ya tienes cuenta y sigues siendo la misma persona en tus mesas.', guestOut: 'Salir y soltar mi lugar', guestOutHint: 'Para volver vas a necesitar el número otra vez.'
  },
  auth: {
    login: 'Entrar con mi cuenta', loginAction: 'Entrar', signup: 'Hacer mi cuenta', signupAction: 'Hacer mi cuenta', reset: 'Nueva contraseña', resetAction: 'Mandarme el correo', resetSent: 'Si ese correo tiene cuenta, en unos minutos te llega cómo poner otra contraseña. Revisa también los no deseados.',
    email: 'Correo', password: 'Contraseña', passwordHint: 'Mínimo 8 letras o números.', name: '¿Cómo te llamas?', show: 'Ver', hide: 'Ocultar', toSignup: 'No tengo cuenta', toLogin: 'Ya tengo cuenta', forgot: 'Olvidé mi contraseña', local: 'Este aparato te recuerda. Si es prestado, cierra sesión al terminar.', first: 'Primero entra con tu cuenta.'
  },
  errors: {
    ticketShape: 'El número lleva 8 dígitos. Revisa si falta o sobra alguno.', ticket: 'Ese número no es de ninguna mesa. Revísalo con quien te lo pasó.',
    file: 'Ese archivo no es una partida de Lumen, o está dañado. No se cambió nada.', fileNewer: 'Ese archivo es de una versión más nueva de Lumen. Recarga la página y vuelve a abrirlo.', noRoom: 'Ya no hay espacio en este aparato. Borra algo o baja tus partidas en un archivo.',
    name: 'Tu nombre lleva de 3 a 32 letras, sin los signos < y >.', game: 'Ponle un nombre a la partida, de hasta 80 letras.', offline: 'No hay conexión. Tus partidas siguen aquí; para juntarte con tu grupo hace falta internet.', back: 'De vuelta en línea.', network: 'No se pudo conectar. Revisa tu internet y vuelve a tocar el botón.',
    denied: 'No tienes permiso para hacer eso.', emailUsed: 'Ese correo ya tiene cuenta. Entra con ella.', email: 'Ese correo no se ve bien. Revisa que tenga @ y punto.', weak: 'Esa contraseña es muy corta. Usa al menos 8 letras o números.', login: 'El correo o la contraseña no coinciden.', many: 'Fueron muchos intentos seguidos. Espera unos minutos.', guestOff: 'Por ahora hace falta una cuenta para entrar. Tu número se queda escrito.',
    service: 'No se pudo abrir el servicio de cuentas. Recorrer el mundo por tu cuenta sí funciona.', other: 'Algo no salió. Vuelve a intentarlo; si sigue igual, recarga la página.', retry: 'Recargar'
  }
});
