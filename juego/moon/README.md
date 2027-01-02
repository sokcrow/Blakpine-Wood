# Moon System en 3D (prueba)

Combate del Moon System sobre el motor 3D de Lumen, visto desde un solo personaje: tres héroes contra tres bandidos, solo cuerpo a cuerpo. Cada jugador lleva a uno, el DM a los bandidos, y los lugares libres van en automático. Va aparte del combate tipo D&D de Lumen y no lo cambia. Tampoco usa Firebase.

- `../rules/moon-system/fh-moon-batalla.js`: las reglas. `resuelve(estado, planes)` devuelve el turno entero ya decidido. Con la misma semilla y los mismos planes sale lo mismo en cualquier aparato.
- `../rules/moon-system/fh-moon-banda.js`: quiénes pelean, con sus puntos, skills, ropa y arma.
- `fh-moon-mesa.js`: varios aparatos en la misma pelea. Cada quien manda solo lo que eligió y si ya está listo; el turno lo calcula cada aparato. Usa la sala de claude.ai (la página privada debe declarar `room: {}`), o ninguna para jugar solo. Quien se desconecta va en automático; a quien tarda se le esperan 30 s desde el primer Listo.
- `fh-moon-escena.js`: mueve cuerpos y cámara. `RITMO` tiene todos los tiempos; `MAPA`, el lugar.
- Sitios: nadie vuelve a su formación. Cada quien se queda donde terminó su choque (`arma` y `trasTurnos` en `fh-moon-escena.js`); salen de los eventos del turno, así que son iguales en todos los aparatos, también para quien entra a media pelea.
- `fh-moon-lienzo.js`: la interfaz. El medio heptágono de vida, la ranura de siete lados sobre la cabeza y el menú de tinta copian las formas de `combat/source/combat-v073-live.html` de Luminos. `fh-moon-iconos.js` y `iconos/`: todas las imágenes, para cambiarlas en un solo lugar.
- `fh-moon-sonido.js`: sonidos hechos con el sintetizador del navegador. No hay grabaciones.
- `motor/fh-personajes.js`: copia del Motor de personajes del 26 dic 2026 (sus notas llegan a la 2.46). Lumen sigue con la suya.
- `armar-pagina.mjs <salida>`: junta la página. Prueba de reglas: `node --test tests/moon-batalla.test.cjs tests/moon-mesa.test.cjs`.

Iconos. Salen del repo de Luminos (`Assets/Icons` y `Assets/Images/Buttons`), achicados: armas y skills, guardia y esquiva, SKILLS, VIEW, el retrato de cada personaje y el de la victoria. Son dibujos propios los siete pecados, los tres tipos de daño y las monedas, porque en Luminos son enlaces a imágenes de Limbus. No hay arte ni audio de Limbus. Para cambiar cualquiera: poner `iconos/<nombre>.webp` y agregar el nombre a `ARCHIVOS` en `fh-moon-iconos.js`.

Dónde va cada uno, según `combat-v073-live.html`: el heptágono de la skill lleva el color y el sello de su pecado; junto al nombre, el tipo de daño; a la derecha, monedas y cuánto suma cada una; en los estados, potencia a la izquierda del icono y cuenta a la derecha; en el choque, el poder va dentro del heptágono y abajo se dice qué moneda pega y qué deja. Letra: Bebas Kai (Dharma Type, licencia SIL OFL 1.1).

## Guardia, pronóstico y sanidad baja

- El escudo de la guardia se gasta con cualquier ataque del turno (y con la quemadura) y se quita al empezar el siguiente.
- Pronóstico: Dominante desde 90 %, Favorable desde 60, Parejo desde 40, Difícil desde 10 y Perdido por debajo.
- Baja moral: aviso desde -30 de sanidad, sin penalización. El pánico sigue en -45. El -30 es nuestro: la wiki dice que cambia según la unidad.

## Los iconos que da Sok

Cada uno es un archivo en `iconos/suyos/`, `.webp` o `.png` y sin fondo, con este nombre:

- Estados: `bleed`, `burn`, `rupture`, `sinking`, `tremor`, `poise`, `charge`, `bind`
- Pecados: `wrath`, `lust`, `sloth`, `gluttony`, `gloom`, `pride`, `envy`
- Daño: `slash`, `pierce`, `blunt`
- Monedas: `heads`, `tails`, `heads-inverse`, `tails-inverse`
- Irrompibles: `unbreakable-heads`, `unbreakable-tails`, `unbreakable-cracked-heads`, `unbreakable-cracked-tails`

## Monedas irrompibles

Una skill con `irrompible: true` (hoy Sentencia y Ajuste de cuentas) no pierde sus monedas al chocar: se agrietan. Las agrietadas no cuentan en las vueltas que siguen del choque. Si la skill gana, pegan primero; si pierde, pegan después del golpe del ganador, salvo que su dueño caiga o quede aturdido. Una agrietada suma 1 con cara, no su poder normal. Sale de resúmenes de la wiki de Limbus (Battles, Coin Boost & Coin Drop); no se pudo abrir la página desde la sesión que lo hizo. No hay Excision Coins.

Se arma la página otra vez y ya salen. Mientras falte uno de estado, en su lugar va el nombre; de los demás, el dibujo que ya estaba.
