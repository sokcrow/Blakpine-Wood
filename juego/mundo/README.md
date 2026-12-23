# El mundo de Lumen (motor de mapa sin cuadrícula)

Prueba en vivo: `juego/mundo/index.html`. Todo se mide en metros. Lo que se ve, lo que se toca y lo que tapa la vista sale de la misma pieza: no hay casillas ni mapas de colisión aparte.

| Archivo | Qué hace |
|---|---|
| `fh-mundo-forma.js` | Piezas sólidas (caja, poste, viga, roca, prisma), espacio, rayos, suelo, techo y empujes |
| `fh-mundo-paso.js` | Caminar, saltar, pasar, trepar, colgarse, escalar, agacharse, equilibrio y sigilo |
| `fh-mundo-cuerpo.js` | Pies y manos que se acomodan (IK) sobre la animación del Motor de personajes |
| `fh-mundo-lugar.js` | Terreno, casas y cosas a partir de una lista de datos |
| `fh-mundo-vista.js` | Dibujo, vista del personaje, carga por visión, casas que se abren, cámara |
| `fh-mundo-campo.js` | Datos del campo de pruebas: 14 zonas con letrero |
| `fh-mundo-juego.js` | Controles, botones, panel y letreros |

## Un mapa es una lista

```js
{name: 'Aldea', spawn: [0, 0], land: {size: 60, seed: 3, wave: .5, marks: [{kind: 'camino', w: 2, points: [[0, -20], [0, 20]]}]},
 things: [{kind: 'casa', x: 6, z: 4, yaw: .3, w: 7, d: 5, floors: 2, seed: 1, doors: [{side: 2, at: .5}], windows: [{side: 1, at: .5}]},
          {kind: 'fence', points: [[-3, 2], [-6, 5]]}, {kind: 'tree', x: -8, z: 0, h: 6, seed: 2}], signs: [], people: []}
```

## Reglas

- Salto largo: tantos pies como la Fuerza; salto alto: 3 + modificador. Sin carrera, la mitad (reglas 2014).
- Lo que llega al pecho se pasa o se sube sin tirar. Lo que alcanzan las manos se trepa. Lo demás pide salto o de dónde agarrarse.
- Escalar es Atletismo: escalera 0, hiedra y red 5, tronco y roca 10, muro 15, casi liso 20. Si 10 + Atletismo alcanza, no se tira; si no, una tirada por pared. (Las CD son de la casa: el manual las deja al DM.)
- Caída: 1d6 por cada 10 pies.
- La Destreza da soltura: hace más ágil el paso, el trepar y el equilibrio.
- Sigilo: agachado, con la mitad del cuerpo cubierta o entre pasto alto, hay ventaja automática. Media cobertura +2 y tres cuartos +5 de CA se informan aparte. (La ventaja es regla de la casa.)

## Vista

Un abanico de 256 rayos desde los ojos decide qué se carga. Lo ya cargado que dejas de ver se suelta después; el terreno no visto queda en penumbra. Los troncos delgados no tapan.
