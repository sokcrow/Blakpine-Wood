# Moon System: duelo de entrenamiento

Vista experimental dentro del motor 3D de Blakpine, sin publicarla como un
reglamento seleccionable en campañas.

1. Desde la raíz, ejecutar `python3 -m http.server 8000 --bind 127.0.0.1`.
2. Abrir `http://127.0.0.1:8000/index.html?editor=1&moon-duel=1`.
3. Importar un mapa normal con punto de inicio y un blanco de entrenamiento.
   Para una prueba reproducible se puede importar
   `forest-horror/maps/DEMO_DnD_Iluminacion.json`: el nombre es histórico,
   no se activa D&D. No se necesita ningún formato de mapa nuevo.
4. Abrir **Mundos y combate → Moon · Duelo 3D de prueba**. En el motor, abrir
   **Moon · Duelo de entrenamiento**. Alejarse o interponer una pared para
   comprobar que el motor rechaza una acción antes de tirar monedas.

## Frontera y pruebas

El editor pasa su mapa y usa su vista 3D normal: misma cuadrícula,
colisiones, carga, movimiento y luz. El blanco se obtiene del registro 3D
del motor y la posición del jugador de su simulación. Al resolver se
consulta piso, alcance (dos celdas), visibilidad y contacto físico.
La consulta ignora el collider del blanco, no los muros, puertas, ni
otros objetos. El blanco usa HP de práctica en Moon sin alterar el mapa,
el muñeco indestructible ni partidas guardadas. No se inicia el combate
Legacy ni se usan fichas de otro modo. El HUD no añade trabajo por cuadro.

- Núcleo: `node --test tests/moon-duel.test.cjs tests/moon-stagger-acceptance.test.cjs`.
- WebGL real: con Playwright/Chromium disponible y el repo servido,
  ejecutar `node tests/moon-duel-3d-browser.cjs`. Verifica Moon en el mismo mapa en dos tamaños, con su
  configuración de render, el duelo, el bloqueo espacial y el movimiento nativo. El tiempo de CPU/GPU
  con Chromium por software sirve como diagnóstico, no equivale a un móvil.
- El portal actual autoriza publicación y unión para `legacy`; vigila
  versiones del mapa y pertenencia a la sala, no sincroniza el duelo Moon.
  Esta vista no crea un servidor ni declara el online validado.

## Criterio de aceptación para la siguiente fase online

Extender el flujo de sala existente, no levantar un segundo juego. Reusar la
carga del mapa fijada por su versión y la movilidad del motor. Acordar antes
la autoridad de sesión y la fuente autorizada de posiciones. Enviar
intenciones con identidad, ronda y versión; resolver monedas y cambios de
HP/SP una sola vez en esa autoridad. Replicar resultados por evento, no por
frame, y permitir reconstruir la ronda desde un estado confirmado. Los
clientes no escriben HP/SP ni recalculan tiradas recibidas.

Con dos cuentas y dos clientes, sobre el mismo mapa, medir p50/p95 de
confirmación (intención a resultado visible en cada cliente), diferencia de
tiempo entre ambos, mensajes y bytes por ronda, tiempo por cuadro p95 y
replicación después de reconexión. Repetir el mismo recorrido con y sin Moon,
primero con emuladores y latencia artificial, después en una PC y un teléfono
reales. Probar duplicados, orden invertido, movimiento antes de confirmar y
que ambos clientes terminen en la misma ronda con los mismos HP/SP. No usar el
FPS local como sustituto de esa prueba, ni habilitar el modo público sin ella.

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
  poder acumulado hasta esa moneda. Se aplica
  `floor(max(0,poder) * bloqueEstático * bloqueDinámico)` para calcular
  el daño previo a la aplicación. El bloque
  estático suma resistencias, OF/DF y `0.03 * intercambios` antes de limitar
  a cero. El bloque dinámico combina los aportes de daño causado y recibido
  en un único porcentaje (100% sin modificadores).
- Al aplicar un impacto confirmado, si el daño después de las defensas y
  modificadores es menor que 1, sube a 1 HP de daño. El mínimo no se aplica
  al choque, a una esquiva ni a un ataque bloqueado. El ataque termina
  cuando cae el objetivo.
- Counter básico se prepara como respuesta. Si el ataque entrante válido
  se resuelve y el defensor sigue vivo, sin Stagger y con alcance/visión,
  responde una sola vez con un ataque sin oposición. Espera a todos los
  impactos de la técnica entrante; no da SP de choque ni encadena Counters.
- Guard básico tira antes de la primera moneda del ataque entrante. Su
  poder genera Shield: el daño ya calculado (incluido el mínimo) se resta
  del Shield primero; solo el excedente baja HP. El resto del Shield vence
  en el límite de turno y no se transfiere a la siguiente ronda.
- Evade tira tras cada moneda entrante mientras sigue activo. Si gana o
  empata, no hay impacto ni daño. Si falla, el golpe entra y ya no vuelve
  a tirar en ese turno. Guard y Evade de práctica usan una moneda, con +1
  poder por cada tres puntos completos de ventaja de DF sobre OF.
- Clashable Counter intercepta un ataque válido con un choque si hay
  alcance. Usa OF para el choque del Counter; la Guardia que choca usa DF. Si gana, ataca con las monedas activas; si pierde, no se añade
  Counter básico. Solo puede responder con sus Unbreakable agrietadas.
- Una Unbreakable que pierde un intercambio sale de las tiradas del choque.
  Si pierde el choque completo y sigue en condiciones de actuar, su dueño
  vuelve a tirar las agrietadas después de la habilidad ganadora, en
  su orden original. Cara suma +1 o −1 según el signo original; cruz no
  cambia el poder. Si gana el choque, usa únicamente las monedas activas.
  No se encadenan respuestas. Las reacciones respetan las reglas espaciales.
- Clashable Guard no crea Shield. Si gana, su Poder final de choque
  sube los umbrales pendientes de Stagger en unidades de HP, sin golpear;
  si uno queda por encima del HP actual, el Stagger impide una réplica
  agrietada. Si pierde, vuelve a tirar su moneda agrietada antes de la
  técnica agresora, sin sumar el bono del choque por DF/OF. Su Poder
  reduce el Poder de cada impacto entrante antes de calcular daño, sin
  que la reducción se vuelva a acumular entre monedas.
- Quedan fuera múltiples ranuras, Excision y otras variantes.
  Referencia: [habilidades de Limbus](https://limbuscompany.wiki.gg/wiki/Skills)
  y [choques](https://limbuscompany.wiki.gg/wiki/Battles#Clash).
- Stagger tiene umbrales de HP por unidad. Si un impacto con daño efectivo
  deja a la unidad viva en o por debajo de uno o más umbrales nuevos, los
  marca una sola vez y cancela su acción de la siguiente ronda. Cruzar un
  nuevo umbral durante esa ronda renueva Stagger. La demo usa 70% y 40%
  como datos de ejemplo, no como balance universal. Mientras está activo, Stagger sustituye el término físico a partir
  de la moneda siguiente, conservando afinidad y OF/DF.
- El HUD solo presenta previsiones y eventos. No tira ni aplica daño por
  su cuenta. No calcula probabilidades de ganar un choque.

Se tomó como base el subconjunto de monedas normales, OF/DF y
SP del [motor Luminos](https://github.com/sokcrow/Luminos-Character-Maker/blob/5b637d28832121e5ba2d7fd5f271b429deed5239/js/combatEngine.js)
y como referencia de interfaz su
[HUD de combate](https://github.com/sokcrow/Luminos-Character-Maker/blob/5b637d28832121e5ba2d7fd5f271b429deed5239/docs/combat-phase4-hud-motion.md).
Esta implementación no importa código, UI, datos ni assets de otros juegos.
No abarca pánico o pérdidas adicionales de SP, críticos, efectos de estado adicionales
ni autoridades de ronda online. El rango y la visibilidad se consultan al motor;
Moon no implementa navegación propia.

El detalle del daño y la separación con los efectos de estado están en [CALCULO-DANO.md](CALCULO-DANO.md).
