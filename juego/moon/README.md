# Moon System en 3D (prueba)

Combate del Moon System sobre el motor 3D de Lumen, visto desde un solo personaje: tres héroes contra tres bandidos, solo cuerpo a cuerpo. Cada jugador lleva a uno, el DM a los bandidos, y los lugares libres van en automático. Va aparte del combate tipo D&D de Lumen y no lo cambia. Tampoco usa Firebase.

- `../rules/moon-system/fh-moon-batalla.js`: las reglas. `resuelve(estado, planes)` devuelve el turno entero ya decidido. Con la misma semilla y los mismos planes sale lo mismo en cualquier aparato.
- `../rules/moon-system/fh-moon-banda.js`: quiénes pelean, con sus puntos, skills, ropa y arma.
- `fh-moon-mesa.js`: varios aparatos en la misma pelea. Cada quien manda solo lo que eligió y si ya está listo; el turno lo calcula cada aparato. Usa la sala de claude.ai (la página privada debe declarar `room: {}`), o ninguna para jugar solo. Quien se desconecta va en automático; a quien tarda se le esperan 30 s desde el primer Listo.
- `fh-moon-escena.js`: mueve cuerpos y cámara. `RITMO` tiene todos los tiempos; `MAPA`, el lugar.
- `fh-moon-lienzo.js`: la interfaz. El medio heptágono de vida, la ranura de siete lados sobre la cabeza y el menú de tinta copian las formas de `combat/source/combat-v073-live.html` de Luminos. `fh-moon-iconos.js` y `iconos/`: todas las imágenes, para cambiarlas en un solo lugar.
- `fh-moon-sonido.js`: sonidos hechos con el sintetizador del navegador. No hay grabaciones.
- `motor/fh-personajes.js`: copia del Motor de personajes del 26 dic 2026 (sus notas llegan a la 2.46). Lumen sigue con la suya.
- `armar-pagina.mjs <salida>`: junta la página. Prueba de reglas: `node --test tests/moon-batalla.test.cjs tests/moon-mesa.test.cjs`.

Los iconos de armas y skills vienen del repo de Luminos (`Assets/Icons`). Monedas, pecados y estados son dibujos propios, porque en Luminos apuntan a páginas ajenas. No hay arte ni audio de Limbus. Letra: Bebas Kai (Dharma Type, licencia SIL OFL 1.1).
