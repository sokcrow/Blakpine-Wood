# Lumen: identidad e interfaz

Identidad aprobada por Sok el 19 nov 2026: **negro y dorado, el emblema original y su propio arte**. Esta versión (26 dic 2026) conserva eso y cambia cómo se usa. Si algo nuevo no cabe en estas reglas, se cambia la regla aquí primero.

## La idea: la vela y el libro

La portada de Lumen es una vela encendida frente a un libro abierto. De ahí sale todo:

- **La luz dice qué importa.** Una partida con la mesa encendida se ve a color y con flama; apagada, queda a oscuras. No hay etiquetas de estado de colores.
- **El papel es donde se escribe y se decide.** La hoja del libro, clara y con tinta oscura, lleva el número de partida y los formularios. Máximo una hoja por pantalla.
- **El listón rojo marca lo tuyo.** Sale de los separadores del libro. Se usa para «Diriges» y para lo que está elegido. Para nada más.
- **La cuña** del pie de la L es la punta del botón principal. Solo la lleva la acción principal.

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

## Botones y formularios

- Mínimo 52 px de alto. Una sola acción dorada por zona; las demás son oscuras o texto subrayado.
- El botón dice lo que pasa: «Encender la mesa y entrar», no «Continuar».
- El error sale junto al campo, dice qué pasó y cómo arreglarlo, y el cursor va a ese campo.
- Primero se hace y luego se ofrece **Deshacer**. No se pregunta «¿estás seguro?» por algo que tiene regreso.

## Palabras

Una para cada cosa: **partida** (no campaña), **número de partida** (no invitación ni código), **mesa** encendida o apagada (no sala ni sesión), **dirigir** y **jugar**, **puerta** abierta o cerrada. De tú. Nada de Firebase, reglas, índices, cartuchos ni membresías en pantalla. Todos los textos viven en `strings.js` y una prueba lo cuida.

## Lo que no va

Letras espaciadas en mayúsculas, numeritos 01/02/03, rombos y estrellitas (✧ ◆ ✥), marcos dobles dorados, tarjetas iguales en fila, emojis como íconos, brillos, todo centrado, texto que repite el título. Tampoco botones que todavía no hacen nada.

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

## Cómo está hecho

- `app.js` pantallas; `strings.js` textos; `datos-firebase.js` lo único que habla con Firebase; `datos-prueba.js` lo mismo guardado en el aparato (página de prueba).
- `number-model.js` número de 8 dígitos; `sala-directa.js` conecta los aparatos entre sí (WebRTC) y usa Firestore solo para el saludo.
- `juego/mundo/mesa.html` abre el motor que ya existe con el mapa, el personaje y la sala de la partida. No modifica el motor.
- La sesión se recuerda en el aparato (antes era por pestaña): sin eso, quien entra sin correo perdería su lugar al cerrar. En un aparato prestado se cierra sesión, y al hacerlo se borra la copia local.
- Los mapas de Blakpine Wood siguen con su editor, su publicación y su sala de antes.

## Arte

Originales de Sok, en `assets/`: `lumen-logo.webp` (emblema), `lumen-hero.webp` (imgur c0Cf2Yc), `mode-dnd.webp` (8xZm7SO), `mode-blakpine.webp` (UBTsf5O), `mode-moon.webp` (SQSSary). `assets/lugares/` son capturas del propio motor al atardecer. Moon System es una ciudad industrial, no una luna, y todavía no se juega.
