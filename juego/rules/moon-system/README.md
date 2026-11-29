# Moon System: duelo de entrenamiento

Prototipo aislado, no un modo publicado. Para probarlo, desde la raíz:
`python3 -m http.server 8000 --bind 127.0.0.1` y abrir
`http://127.0.0.1:8000/tests/fixtures/moon-duel.html`.
Las pruebas del núcleo se ejecutan con `node --test tests/moon-duel.test.cjs`.

## Alcance

Dos combatientes de ejemplo, HP, SP, nivel ofensivo (OF) y defensivo (DF).
Se puede atacar, levantar guardia o esperar. El alcance se consulta a la
arena por una función inyectada; en la demo es 3 m. La arena 2D no es el
motor de mapas 3D y no se reutiliza como simulación espacial. El blanco
representa un rival de práctica con HP, no la unidad indestructible del
juego. Fuera de la práctica, el mundo compartido deberá ser quien autorice
rango y visibilidad y aplique los efectos. La demo no guarda, no usa red
para su estado y no registra un adaptador público.

## Reglas del prototipo

- Cada técnica tiene poder base y una lista ordenada de monedas normales.
  Cara aplica el valor de la moneda; cruz no lo aplica. La probabilidad
  de cara es `50 + SP` %, con SP entre −45 y 45. No hay tirada de acierto,
  salvaciones, razas, clases ni recursos de los otros modos.
- Cuando dos ataques son válidos, se enfrentan. Cada intercambio relanza
  las monedas activas y suma al mayor OF `floor(abs(OF A - OF B) / 3)`.
  El perdedor pierde su primera moneda restante; el empate no quita monedas.
  El ganador se determina al agotar las monedas del rival, o el choque se
  cierra sin daño si no se resuelve en 99 intercambios. Ganar aporta
  `10 + intercambios` SP con el límite ya descrito.
- El ganador tira sus monedas restantes de nuevo; sin oposición, el
  atacante usa todas directamente. Cada moneda genera un impacto con el
  poder acumulado hasta esa moneda. En este subconjunto neutral, se aplica
  `max(0, floor(poder * (1 + delta / (abs(delta) + 25) + bonoChoque)))`,
  donde delta = OF del atacante − DF del defensor. El bono es cero sin
  choque; con choque, `0.03 + 0.03 * intercambios`.
- Guardia usa la misma tirada de poder para obtener un escudo de esa ronda.
  El escudo absorbe primero; el resto baja el HP. El ataque termina cuando
  cae el objetivo.
- El HUD solo presenta previsiones y eventos. No tira ni aplica daño por
  su cuenta. No calcula probabilidades de ganar un choque.

Se tomó como base el subconjunto de monedas normales, OF/DF, guardia y
SP del [motor Luminos](https://github.com/sokcrow/Luminos-Character-Maker/blob/5b637d28832121e5ba2d7fd5f271b429deed5239/js/combatEngine.js)
y como referencia de interfaz su
[HUD de combate](https://github.com/sokcrow/Luminos-Character-Maker/blob/5b637d28832121e5ba2d7fd5f271b429deed5239/docs/combat-phase4-hud-motion.md).
Esta implementación no importa código, UI, datos ni assets de otros juegos.
No abarca monedas inquebrantables, estados mentales, críticos, resistencias,
afinidades ni lógica de alcance, visibilidad o navegación del mapa real.
