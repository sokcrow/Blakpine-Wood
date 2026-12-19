# Deriva Negra

Juego de mesa digital de supervivencia, misiones secretas y traición a bordo de una nave infestada.
De 1 a 5 jugadores, en el navegador, sin instalaciones, cuentas, bases de datos ni servidores propios.

> Juego original (nombre, tripulación, criaturas, textos y arte propios) inspirado en las mecánicas
> del género de supervivencia espacial semicooperativa descritas en el documento de diseño.

## Cómo abrirlo

Es una web estática: abre `deriva-negra/index.html` desde cualquier servidor HTTP
(por ejemplo GitHub Pages: `https://sokcrow.github.io/Blakpine-Wood/deriva-negra/` una vez fusionado en `main`).
También funciona abriendo el archivo directamente, salvo la carga de los PNG en algunos navegadores
(si fallan, el juego usa los mismos sprites dibujados por código).

Para probar en local:

```bash
cd deriva-negra
python3 -m http.server 8000   # y abre http://localhost:8000
```

## Modos

| Modo | Descripción |
|---|---|
| Jugar en solitario | Un tripulante. Se excluyen misiones que exigen la muerte de otro jugador. |
| Jugar localmente | 2–5 jugadores en un dispositivo. Entre turnos aparece una cortina que oculta la mano, las misiones y lo que cada uno sabe. |
| Crear partida (Host) | El navegador del Host ejecuta todas las reglas, el azar y el guardado. Crea un código de invitación por jugador. |
| Unirse a partida | Pega el código del Host, genera una respuesta y devuélvesela. Se conecta por WebRTC DataChannel. |

### Conexión P2P sin servidor

1. Host: **Crear partida → Crear invitación** y envía el código (chat, correo…).
2. Invitado: **Unirse a partida**, pega el código, **Generar respuesta** y envía la respuesta al Host.
3. Host: pega la respuesta y pulsa **Conectar**. Cuando todos estén «listos», **Iniciar partida**.

Solo se usa un servidor STUN público para descubrir direcciones; no hay servidor de partidas.
Algunas redes (NAT simétrico, redes corporativas o móviles) impiden la conexión directa: en ese caso haría
falta un servidor TURN (configurable en `js/config.js → iceServers`).

Cada jugador recibe solo la información pública y la suya privada. La partida se guarda en IndexedDB
del Host tras cada acción; si se corta, el Host puede **Reanudar** y usar **⏏ → Invitar o reconectar**
para que los demás vuelvan a sus asientos (se asignan por nombre).

## Reglas implementadas

- Mazo personal de 10 cartas (7 básicas + 3 especiales del tripulante), mano de 5, 2 acciones por intervención, se pasa para terminar la ronda.
- Costes: moverse 1, usar sala 2 (inspeccionar 1), disparar 1 + bala, cuerpo a cuerpo 1, buscar 1, puerta 1, apagar fuego 1, reparar 2, objetos 0.
- 16 salas (7 fijas, 9 aleatorias ocultas con marcador de exploración: objetos, fuego, avería, baba o nada).
- Pasillos numerados 1–4, dado de ruido (números, peligro y silencio), marcadores de ruido amarillos y encuentros.
- Bolsa de intrusos (vacía, larva, acechador, matriarca) con número de sorpresa y ataque sorpresa.
- Combate con dado, cartas de resistencia ocultas (incluida la retirada), cuerpo a cuerpo con contaminación, ataques al huir.
- Heridas leves/graves con penalización por parte del cuerpo (opcional), muerte con la cuarta grave.
- Contaminación, escáner, larva, infección mortal, Laboratorio, Cirugía y Duchas.
- Misiones secretas de empresa y personales; se elige una en el primer encuentro (la partida se pausa).
- Fase de la nave: reloj, autodestrucción, ataques, fuego, evento, movimiento de intrusos, efecto, bolsa y fin.
- Límite de 8 fuegos y 8 averías (el noveno destruye la nave), cápsulas desbloqueadas con la primera muerte (o con la autodestrucción), hibernación en la zona azul, motores y rumbo ocultos.
- Final: salto, motores, coordenadas, contaminación y misiones, con pantalla de resultados y causas de muerte.

Los valores no definidos en el diseño original (costes extra, bolsa, cartas de ataque, eventos, objetos…) son
propuestas de balance y están en `js/config.js` y en los módulos de datos.

## Estructura

```
index.html, styles.css
js/config.js      Parámetros y rutas de sprites
js/board.js       Salas, posiciones, pasillos y numeración
js/cards.js       Cartas de acción, especiales, objetos y contaminación
js/players.js     Tripulantes, heridas y penalizaciones
js/intruders.js   Bolsa, ataques, resistencia y movimiento de intrusos
js/combat.js      Disparo y cuerpo a cuerpo
js/events.js      Cartas de evento
js/missions.js    Misiones secretas
js/game.js        Motor de reglas (estado JSON, acciones legales, vistas filtradas)
js/spritegen.js   Sprites provisionales dibujados por código
js/renderer.js    Tablero en Canvas 2D
js/network.js     WebRTC DataChannel con señalización manual
js/ui.js          Paneles, mano, modales y sonido sintetizado
js/main.js        Menús, modos, lobby y guardado
assets/           PNG reemplazables (personajes, monstruos, salas, iconos)
tools/generar-sprites.cjs   Regenera los PNG provisionales
tests/            Simulación de reglas y prueba en navegador
```

La lógica (`game.js` y módulos de datos) no toca el DOM: se ejecuta igual en Node para las pruebas.

## Reemplazar el arte

Sustituye cualquier PNG de `assets/` manteniendo el nombre (o cambia la ruta en `DN.ASSETS` de `js/config.js`).
Tamaños de referencia: fichas 128×128, salas 392×248, iconos 96×96, con transparencia.
Los PNG actuales son provisionales, dibujados por código (`js/spritegen.js`); para regenerarlos:

```bash
node deriva-negra/tools/generar-sprites.cjs
```

Los efectos de sonido se sintetizan con WebAudio. Para usar archivos propios, añade
`DN.ASSETS.audio = { attack: 'assets/audio/ataque.mp3', ... }` (nombres: click, move, dice, noise, spawn,
attack, shot, kill, death, alarm, turn, explosion, door).

## Pruebas

```bash
node deriva-negra/tests/sim.test.cjs        # 400 partidas simuladas con acciones legales aleatorias
node deriva-negra/tests/navegador.test.cjs  # Chromium: solitario, local con cortina y P2P real
```
