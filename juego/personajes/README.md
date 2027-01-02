# Personajes 3D de Lumen

Los personajes salen del «Motor de personajes» de Sok. `motor/` es una copia tal cual de sus módulos: no se edita aquí. Cuando él cambie su motor, se copian otra vez los archivos y se empaqueta. Versión actual: 2.50. Sus huesos de ayuda (cadera, rodilla, regazo, punta de dedos) se reparten entre los de siempre en `taller.js`, porque el juego también mueve el cuerpo por su cuenta.

## Piezas

- `azar.js`: decide el aspecto. `roll(perfil)` da siempre lo mismo para el mismo nombre. Sortea cara, pelo, piel y colores dentro de lo que cabe según especie, clase u oficio; la armadura, el arma y el escudo son los que lleva de verdad. Solo usa ropa de época.
- `ajuar.js`: los conjuntos medievales por capas: camisa, jubón o coleto, la armadura del kit, y encima sobrevesta, banda, faldón o esclavina. `HABIT` dice cuáles usa cada oficio. `pictured()` acomoda la ropa de una ficha hecha con imagen.
- `candado.js`: lo que se permite dentro del juego (`ALLOWED`). `lock()` pasa por TODA ficha: la sorteada, la del creador y la pegada. Una prenda nueva del motor no aparece aquí hasta que se agrega a su lista.
- `taller.js`: arma malla, huesos, animaciones y retrato.
- `entrada.js`: corre el taller en un hilo aparte, o en la página si el navegador no lo permite.
- `fh-personajes.js`: el paquete que carga el juego. **No se edita**: se genera.
- La cara va aparte, como en el motor: `taller.js` manda la capa y 12 gestos (parpadeo, miradas, dolor, enojo, risa…). `body.feel("dolor", 1)` hace un gesto; `body.closed(true)` cierra los ojos. Sin gráficos 3D, la cara va pintada.
- `../rules/dnd/fh-dnd-actors.js`: los pone en el mapa y elige qué animación toca.

## Volver a empaquetar

Después de tocar `azar.js`, `ajuar.js`, `candado.js`, `taller.js`, `entrada.js` o `motor/`:

    ESBUILD=/ruta/a/esbuild sh juego/personajes/empaquetar.sh

Luego sube la etiqueta de versión de los archivos, para que los navegadores no usen el anterior.

## Quién lo usa

- Héroes de las 13 clases, NPC y 91 criaturas con cuerpo de persona (`BEINGS` en `azar.js`, `BODIES` en `fh-dnd-actors.js`).
- Bestias, dragones, cienos y demás formas siguen con su ficha: el motor solo hace humanoides.
- A la vez, hasta 14 cuerpos en pantallas pequeñas y 26 en grandes; se visten los más cercanos y el resto sigue con su ficha.

## Quién decide qué

- El motor de personajes solo hace a la persona: cuerpo, cara, pelo y prendas.
- El reglamento (D&D u otro) dice qué lleva: manda en el perfil `armorId`, `weaponId`, `shield`, y si quiere `style` (un conjunto) y `tint` (número de paleta).
- El juego lo mueve. La armadura siempre es la del kit: ni un conjunto ni una imagen regalan una coraza.

## Aspecto del héroe

«Más → Aspecto» sortea otro, vuelve a las fichas o acepta la ficha que copia el Motor de personajes en Exportar. Si esa ficha no trae arma, toma la del héroe. Se guarda en ese navegador (`lumen.aspecto.<nombre>`).

## Revisar los golpes

`?lento=1` en la dirección hace lentos los ataques para mirarlos.
