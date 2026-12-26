// Todo lo que se lee en la página. Una palabra para cada cosa: partida, número, mesa, dirigir, jugar.
// Nada de Firebase, reglas, índices ni cartuchos: eso no le toca a quien juega.
export const S = Object.freeze({
  title: 'Lumen', brand: 'Lumen', loading: 'Un momento…',
  footer: 'Lumen, Lienzo Unificado de Mundos, Escenas y Narrativas. Gratis, hecho para jugar con tus amigos.',
  home: {
    back: 'Inicio',
    lead: 'La mesa de rol de tu grupo, en el celular o en la PC.',
    have: '¿Te pasaron un número?', number: 'Número de partida', who: '¿Cómo te llamas?', whoHint: 'Así te verá tu grupo.', enter: 'Entrar a la partida', free: 'Sin correo y sin contraseña.',
    host: 'Yo voy a dirigir', hostText: 'Abre una partida, pásale su número a tu grupo y enciende la mesa.', open: 'Abrir una partida', account: 'Entrar con mi cuenta',
    playable: 'Qué se juega', solo: 'Recorrerlo por mi cuenta', map: 'Hacer un mapa'
  },
  modes: {
    dnd: {name: 'Dungeons & Dragons', text: 'Quinta edición. Un fuerte de montaña, una villa junto al río y un puerto, con vecinos que tienen su propia rutina.'},
    legacy: {name: 'Blakpine Wood', text: 'Horror en el presente. Tú haces los mapas, piso por piso.'},
    'moon-system': {name: 'Moon System', text: 'Una ciudad industrial donde las peleas se deciden con monedas. Todavía no se puede jugar.'}
  },
  places: {
    odhar: {name: 'Beinn Odhar', text: 'Fuerte de montaña, camino al paso del Hjalrok'},
    villa: {name: 'Vado del Sauce', text: 'Villa junto al río, con plaza y mercado'},
    puerto: {name: 'Puerto costero', text: 'Muelle, barco mercante y caballos'}
  },
  games: {
    title: 'Mis partidas', back: 'Mis partidas', host: 'Diriges', play: 'Juegas', lit: 'Mesa encendida', unlit: 'Mesa apagada',
    another: 'Entrar a otra partida', create: 'Abrir una partida',
    emptyTitle: 'Tu primera partida', empty: 'Aquí van a quedar las partidas que diriges y en las que juegas. Entra con un número o abre la tuya.'
  },
  create: {title: 'Abrir una partida', name: '¿Cómo se llama?', nameExample: 'La última guardia', game: '¿A qué van a jugar?', action: 'Abrir la partida', after: 'Al abrirla te damos el número para tu grupo.', needAccount: 'Para dirigir hace falta una cuenta. Así tu partida no se pierde si cambias de aparato.'},
  table: {
    back: 'La mesa', sheetsTrial: 'Aquí van las hojas que haga cada quien. En esta página de prueba no se guardan.', mapsTrial: 'En esta página de prueba no se abren los mapas de Blakpine Wood.',
    number: 'Número de partida', share: 'Pasar el número', copy: 'Copiar', copied: 'Número copiado.', shareText: (name, number, url) => `Entra a «${name}» en Lumen. Número de partida: ${number}\n${url}`,
    doorOpen: until => `Puerta abierta hasta el ${until}.`, doorOpenHint: 'Quien tenga el número puede entrar.', doorShut: 'Puerta cerrada.', doorShutHint: 'Tu grupo sigue entrando; nadie nuevo puede.', openDoor: 'Abrir la puerta', shutDoor: 'Cerrar la puerta',
    where: '¿Dónde empieza la sesión?', light: 'Encender la mesa y entrar', enter: 'Entrar al mapa', dim: 'Apagar la mesa', dimmed: 'Mesa apagada. Lo que hizo cada quien queda guardado en su aparato.',
    isLit: place => `La mesa está encendida en ${place}.`, waiting: dm => `${dm} todavía no enciende la mesa.`, waitingHint: 'Deja esta página abierta: el botón aparece solo.', dm: 'Quien dirige',
    hero: 'Tu personaje', noHero: 'Lo eliges al entrar al mapa.', changeHero: 'Cambiar de personaje', saved: 'Tu avance se guarda en este aparato.',
    group: 'Quiénes están', alone: 'Todavía no entra nadie. Pásales el número.', leads: 'dirige', you: 'tú', remove: 'Sacar', removed: name => `${name} ya no está en la partida.`, restore: 'Regresar', restored: name => `${name} está de vuelta.`, out: 'Afuera',
    settings: 'Ajustes de la partida', name: 'Nombre de la partida', saveName: 'Guardar nombre', nameSaved: 'Nombre guardado.', newNumber: 'Cambiar el número', newNumberHint: 'El de antes deja de servir. Quien ya entró se queda.', numberChanged: 'Este es el número nuevo.', archive: 'Guardar en el baúl', archiveHint: 'Deja de aparecer en Mis partidas, para ti y para tu grupo.', archived: 'Partida guardada en el baúl.', undo: 'Deshacer',
    sheets: 'Hojas de personaje completas', maps: 'Tus mapas', mapsHint: 'Elige el mapa en Tus mapas y tócale «Jugar este mapa». La mesa se enciende sola.', gone: 'Esta partida ya no está disponible para ti.', goneHint: 'Puede que la hayan guardado, o que quien dirige te haya sacado.'
  },
  account: {
    title: 'Tu cuenta', name: 'Tu nombre', save: 'Guardar nombre', saved: 'Nombre guardado.', out: 'Cerrar sesión', signedOut: 'Sesión cerrada.', visible: 'Tu grupo ve tu nombre. Tu correo no se le enseña a nadie.',
    guestTitle: 'Guarda tu lugar', guest: 'Entraste solo con tu nombre, así que tus partidas viven en este aparato. Pon un correo y una contraseña para abrirlas en cualquier otro.', keep: 'Guardar mi lugar', kept: 'Listo. Ya puedes entrar con tu correo desde otro aparato.', guestOut: 'Salir y soltar mi lugar', guestOutHint: 'Para volver vas a necesitar el número otra vez.'
  },
  auth: {
    login: 'Entrar con mi cuenta', loginAction: 'Entrar', signup: 'Hacer mi cuenta', signupAction: 'Hacer mi cuenta', reset: 'Nueva contraseña', resetAction: 'Mandarme el correo', resetSent: 'Si ese correo tiene cuenta, en unos minutos te llega cómo poner otra contraseña. Revisa también los no deseados.',
    email: 'Correo', password: 'Contraseña', passwordHint: 'Mínimo 8 letras o números.', name: '¿Cómo te llamas?', show: 'Ver', hide: 'Ocultar', toSignup: 'No tengo cuenta', toLogin: 'Ya tengo cuenta', forgot: 'Olvidé mi contraseña', local: 'Este aparato te recuerda. Si es prestado, cierra sesión al terminar.', first: 'Primero entra con tu cuenta.'
  },
  errors: {
    ticketShape: 'El número lleva 8 dígitos. Revisa si falta o sobra alguno.', ticket: 'Ese número no abre ninguna partida ahora. Revísalo, o pídele a quien dirige que abra la puerta.', removed: 'Quien dirige te sacó de esta partida. Solo esa persona puede regresarte.',
    name: 'Tu nombre lleva de 3 a 32 letras, sin los signos < y >.', game: 'Ponle un nombre a la partida, de hasta 80 letras.', offline: 'No hay conexión. Lo que ves es lo último que se guardó aquí.', back: 'De vuelta en línea.', network: 'No se pudo conectar. Revisa tu internet y vuelve a tocar el botón.',
    denied: 'No tienes permiso para hacer eso en esta partida.', emailUsed: 'Ese correo ya tiene cuenta. Entra con ella.', email: 'Ese correo no se ve bien. Revisa que tenga @ y punto.', weak: 'Esa contraseña es muy corta. Usa al menos 8 letras o números.', login: 'El correo o la contraseña no coinciden.', many: 'Fueron muchos intentos seguidos. Espera unos minutos.', guestOff: 'Por ahora hace falta una cuenta para entrar. Tu número se queda escrito.',
    tableOff: 'La mesa se apagó. Espera a que quien dirige la encienda.', service: 'No se pudo abrir el servicio de cuentas. Recorrer el mundo por tu cuenta sí funciona.', list: 'No se pudo cargar toda tu lista. Se vuelve a intentar sola.', other: 'Algo no salió. Vuelve a intentarlo; si sigue igual, recarga la página.', retry: 'Recargar'
  }
});
// «jueves 2 de enero»: el día se entiende sin contar.
export const day = ms => new Intl.DateTimeFormat('es-MX', {weekday: 'long', day: 'numeric', month: 'long'}).format(ms);
