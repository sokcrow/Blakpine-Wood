# Moon System en 3D (prueba)

Combate del Moon System sobre el motor 3D de Lumen: tres héroes contra tres bandidos, solo cuerpo a cuerpo. Va aparte del combate tipo D&D de Lumen y no lo cambia. Tampoco usa Firebase.

- `../rules/moon-system/fh-moon-batalla.js`: las reglas. `resuelve(estado, planes)` devuelve el turno entero ya decidido. Con la misma semilla y los mismos planes sale lo mismo en cualquier aparato.
- `../rules/moon-system/fh-moon-banda.js`: quiénes pelean, con sus puntos, skills, ropa y arma.
- `fh-moon-escena.js`: mueve cuerpos y cámara. `RITMO` tiene todos los tiempos; `MAPA`, el lugar.
- `fh-moon-lienzo.js`: la interfaz. `fh-moon-iconos.js` y `iconos/`: todas las imágenes, para cambiarlas en un solo lugar.
- `fh-moon-sonido.js`: sonidos hechos con el sintetizador del navegador. No hay grabaciones.
- `motor/fh-personajes.js`: copia del Motor de personajes del 26 dic 2026 (sus notas llegan a la 2.46). Lumen sigue con la suya.
- `armar-pagina.mjs <salida>`: junta la página. Prueba de reglas: `node --test tests/moon-batalla.test.cjs`.

Los iconos de armas y skills vienen del repo de Luminos (`Assets/Icons`). Monedas, pecados y estados son dibujos propios, porque en Luminos apuntan a páginas ajenas. No hay arte ni audio de Limbus. Letra: Bebas Kai (Dharma Type, licencia SIL OFL 1.1).
