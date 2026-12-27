# Lumen: identidad e interfaz

Identidad aprobada por Sok el 19 nov 2026: **negro y dorado, el emblema original y su propio arte**. Esta versión (26 dic 2026) conserva eso y cambia cómo se usa. Si algo nuevo no cabe en estas reglas, se cambia la regla aquí primero.

## La idea: la vela y el libro

La portada de Lumen es una vela encendida frente a un libro abierto. De ahí sale todo:

- **La luz dice qué importa.** Una partida con la mesa encendida se ve a color y con flama; apagada, queda a oscuras. No hay etiquetas de estado de colores.
- **El papel es donde se escribe y se decide.** La hoja del libro, clara y con tinta oscura, lleva el número de partida y los formularios. Máximo una hoja por pantalla.
- **El listón rojo marca lo tuyo.** Sale de los separadores del libro. Se usa para «Diriges» y para lo que está elegido. Para nada más.
- **La hoja** del emblema, cóncava atrás y en punta adelante, es la forma de los botones. Dorada, solo la acción principal de la pantalla; las demás van oscuras con filo dorado.
- **La rueda** sale del aro que rodea la vela en el emblema y de los ventanales de la portada: un rosetón que gira. Se usa para elegir entre pocas cosas que tienen imagen.

## Color

| Nombre | Valor | Para qué |
|---|---|---|
| noche | `#0b0907` | fondo |
| madera / madera alta | `#1a120b` / `#2a1d11` | renglones y botones secundarios |
| oro / oro alto | `#d9ad61` / `#f4d493` | acción principal / títulos y enlaces |
| marfil / humo | `#f3e7cf` / `#c9b694` | texto / texto secundario |
| papel / tinta | `#ead4a4` / `#1d130b` | la hoja y lo escrito en ella |
| listón | `#9c2f20` | lo tuyo, lo elegido |

Los colores son planos. El único degradado es la luz sobre el papel y la sombra que deja leer sobre una ilustración.

## Letra

- **Grenze Gotisch 600** para títulos, nombres de partida y el número: gótica que se lee, prima de la L del emblema. Nunca en párrafos ni en botones.
- **Alegreya Sans 500 y 800** para todo lo demás. Texto de 18 px, nada por debajo de 16. Botones a 18 px en 800.
- Van dentro del sitio (`assets/letras/`, licencia OFL), sin pedirle nada a otra página. Mayúscula solo al inicio.

## Ruedas y movimiento

| Pieza | Dónde | Archivo |
|---|---|---|
| Rosetón | qué se juega, mis partidas, a qué juegan, dónde empieza la sesión | `rueda.js` |
| Ruletas del número | escribir el número y enseñarlo | `cifras.js` |
| Ruleta de personajes | antes de entrar al mapa | `juego/mundo/mesa.js` |
| La mecha | cómo va la conexión: de tu vela a la de quien dirige | `mecha.js` |
| La luz se abre | al cambiar de pantalla, desde donde se tocó | `app.js`, `portal.css` |
| Chispas y resplandor | solo en la portada | `lumbre.js` |

- Toda rueda se usa con el dedo, con un toque, con flechas de teclado y con lector de pantalla. Debajo hay botones de opción o desplazamiento normal del navegador.
- Solo se mueven `transform` y `opacity`. Nada se anima para retrasar: lo que se toca responde enseguida.
- Con «reducir movimiento» encendido en el aparato, las ruedas saltan a su lugar y lo demás se queda quieto.
- Lo que se mueve solo es el fuego. Si algo se mueve, está vivo: una mesa puesta, una conexión en camino.

## Botones y formularios

- Mínimo 48 px de alto, los principales 56. Una sola acción dorada por zona; las demás son oscuras o texto subrayado.
- El botón dice lo que pasa: «Encender la mesa y entrar», no «Continuar».
- El error sale junto al campo, dice qué pasó y cómo arreglarlo, y el cursor va a ese campo.
- Primero se hace y luego se ofrece **Deshacer**. No se pregunta «¿estás seguro?» por algo que tiene regreso.

## Palabras

Una para cada cosa: **partida** (no campaña), **número de partida** (no invitación ni código), **mesa** encendida o apagada (no sala ni sesión), **dirigir** y **jugar**, **puerta** abierta o cerrada. De tú. Nada de Firebase, reglas, índices, cartuchos ni membresías en pantalla. Todos los textos viven en `strings.js` y una prueba lo cuida.

## Lo que no va

Letras espaciadas en mayúsculas, numeritos 01/02/03, rombos y estrellitas (✧ ◆ ✥), marcos dobles dorados, tarjetas iguales en fila, rectángulos cafés como botones, emojis como íconos, brillos, todo centrado, texto que repite el título. Tampoco botones que todavía no hacen nada.

## Preguntas para cada pantalla nueva

1. ¿Puede esta persona hacer esto? Si no, el botón no sale.
2. ¿Qué hace el sistema por su cuenta? Lo que se pueda deducir no se pregunta.
3. ¿Hace falta un permiso? Ver y entrar a lo propio, nunca. Solo se pregunta por lo que no tiene regreso.
4. ¿Cuántas lecturas cuesta? Se escucha un documento en vez de recargar listas.

## Recorrido

| Quién | Camino |
|---|---|
| Llega con un número | Inicio: número y nombre → la mesa → **Entrar al mapa** → elige personaje. Sin correo |
| Dirige | **Abrir una partida**: nombre y juego → aparece el número → **Pasar el número** → **Encender la mesa y entrar** |
| Regresa | Mis partidas, con la encendida hasta arriba → un toque |

## Dónde vive cada cosa

Lumen no tiene servidor. **El aparato de quien dirige es el servidor de su partida.**

| Dónde | Qué guarda |
|---|---|
| Aparato de quien dirige | La partida completa: nombre, gente, personajes, hojas, mapa en juego (`libro.js`, `mapa-publicado.js`). Se puede bajar en un archivo y abrir en otro aparato |
| Aparato de quien juega | A qué mesas ha entrado, su personaje y su avance en el mapa |
| Firebase, cuentas | Correo, contraseña (cifrada por Firebase) y nombre |
| Firebase, base de datos | Solo el saludo, en `mesas/{número}`: a quién le toca el número y si la mesa está puesta. El papelito de quien toca va dirigido a quien dirige en ese momento, así que un dueño nuevo del número no puede leerlo; se borra al conectarse, a los pocos minutos si esa persona se fue, y al levantar la mesa |

### El camino de una conexión

1. Quien dirige abre su partida: `hostLine` pone la mesa en `mesas/{número}` y la renueva cada cinco minutos. A los doce sin renovarse, las reglas la dan por levantada.
2. Quien juega escribe el número: `guestLine` deja un papelito con su nombre y su oferta de conexión. Solo lo leen esa persona y quien dirige.
3. El aparato de quien dirige decide (`gate` en `mesa-viva.js`): pasa, espera, no o llena. Si pasa, contesta y los dos quedan unidos directo (WebRTC).
4. Todo lo demás va por ese hilo. Los jugadores no se conectan entre ellos: quien dirige recibe y reparte, y pone el nombre de cada quien.

### De quién se desconfía

De todos. Lo que llega por un hilo se mide, se cuenta y se revisa antes de usarse (`hilo.js`, `mesa-viva.js`), en los dos lados. Nadie puede ponerse el nombre de quien dirige, firmar por otro, cambiar una hoja ajena o revisada, ni volver con otro nombre después de que lo sacaron. Un jugador recuerda de quién era el número: si cambia de dueño, no se conecta. Pruebas: `tests/lumen-mesa-reglas`, `lumen-mesa-viva` y `lumen-linea`.

Lo que queda abierto, a sabiendas:

- Algunas redes no se dejan unir directo. El segundo intento va por el relevo (`relevo.js` y `relevo/worker.js`, en Cloudflare, plan gratis). Si tampoco, la página lo dice.
- Alguien con mala fe puede gastar la cuota diaria gratis de Firebase. No cuesta dinero, pero ese día no se podría entrar. Se cierra con App Check.
- Quien dirige y cada jugador conocen la dirección de internet del otro, como en cualquier llamada directa.

## Cómo está hecho

- `app.js` pantallas; `strings.js` textos; `datos.js` lo que las pantallas pueden pedir; `armar.js` lo une con Firebase; `datos-prueba.js` lo mismo con gente de mentira (página de prueba).
- `cuentas.js` cuentas; `saludo.js` lo único que escribe en Firestore; `linea.js` la conexión; `hilo.js` los mensajes; `mesa-viva.js` la mesa; `libro.js` lo guardado.
- `juego/mundo/mesa.html` abre el motor que ya existe con el mapa, el personaje y la sala de la partida. No modifica el motor.
- La sesión se recuerda en el aparato. En uno prestado se cierra sesión.
- Los mapas de Blakpine Wood siguen con su editor. Al jugarlos viajan por la línea directa, ya no pasan por Firebase.
- Las reglas de `campaigns`, `invitations` y `profiles` son de la página anterior y se retiran cuando se reemplace. Las partidas que alguien dirigía ahí se copian a su aparato la primera vez que entra; allá no se borra nada.

## Arte

Originales de Sok, en `assets/`: `lumen-logo.webp` (emblema), `lumen-hero.webp` (imgur c0Cf2Yc), `mode-dnd.webp` (8xZm7SO), `mode-blakpine.webp` (UBTsf5O), `mode-moon.webp` (SQSSary). `assets/lugares/` son capturas del propio motor al atardecer. Moon System es una ciudad industrial, no una luna, y todavía no se juega.
