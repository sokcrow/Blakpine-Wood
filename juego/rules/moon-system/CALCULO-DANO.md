# Moon: cálculo de daño y frontera con estados

## Ruta activa por moneda

1. Tirar con el SP actual y acumular el poder de la moneda.
2. Calcular el bloque estático: `max(0, 1 + nivel + choque + físico + afinidad)`.
   El nivel es `(OF−DF)/(abs(OF−DF)+25)`. El bono OF contra OF que decide un
   choque no se suma al poder de daño. El bono de daño del choque es
   `0.03 × intercambios`, o cero sin choque. No se agrega un +3% inicial.
3. Multiplicar el poder no negativo por el bloque estático y por
   `max(0, (100 + dañoCausadoPct + dañoRecibidoPct) / 100)`.
   Los dos porcentajes son puntos porcentuales con signo y se suman en el
   mismo bloque: +50% causado y −30% recibido dan ×1.20, no ×1.05.
   Redondear hacia abajo para obtener el daño calculado, que sí puede ser 0.
4. Solo al aplicar un impacto confirmado, fijar un mínimo de 1 sobre el
   daño ya modificado. Si hay Shield de Guard, se descuenta primero de
   ese escudo y solo el excedente se aplica al HP disponible. Un ataque
   bloqueado por el mapa o esquivado por Evade no impacta.
5. Si hubo pérdida de HP sin derrota, registrar los nuevos umbrales de
   Stagger antes de procesar la siguiente moneda. El HUD del motor 3D
   presenta lo que devuelve el núcleo sin recalcularlo.

Las técnicas Moon pueden elegir un tipo físico y una afinidad independientes.
El defensor configura una tabla de coeficientes para cada eje. Un dato
ausente es neutro (`1`); `0` es un dato explícito, no inmunidad. Se aceptan
coeficientes de `0` a `3`: si son menores que `1`, el término es
`(coeficiente−1)/2`; si no, es `coeficiente−1`. Un cero resta 50 puntos
porcentuales al bloque aditivo. No hay un tope global ×2: aquí se toma como
referencia la ruta por moneda de Luminos, no su helper genérico. Los tipos
y afinidades del duelo de entrenamiento son datos de ejemplo, no un catálogo.

Stagger activo sustituye **solo** el coeficiente físico por 2, 2.5 o 3,
según los umbrales cruzados hasta ese punto; afinidad y DF siguen operando.
Lo aplica la siguiente moneda, incluso dentro de la misma técnica. Cuando
se recupera, vuelve a usar su tabla física sin perder el registro de
umbrales ya cruzados. El golpe que cruza el umbral no se recalcula.

Por ejemplo, dos monedas de poder 10 contra un blanco en 80/100 HP,
con todo neutro y un umbral en 70%, dejan 70 y 50 HP en ese orden.
Con poder 30, OF 15, DF 10, dos intercambios y coeficientes 0.5 y
1.5, el daño pasa de 36 sin resistencias a 44 con ellas.

## Pendiente antes de conectar estados

La [reconstrucción técnica de Limbus](https://blog.limbus.wiki/docs/damage_formula/)
describe bloques estático y dinámico y dos clases de ajustes fijos. No es
una fórmula oficial publicada por Project Moon. Moon separa el bloque
dinámico del daño que se aplica al confirmar el impacto. Quedan por validar con casos
reproducibles los detalles de redondeo y el orden de los ajustes fijos. Todavía no
se conectan críticos, pasivas, efectos de estado ni catálogos de otro modo.

## Segunda fase: solo estados del alcance acordado

- Protección aporta un modificador a la reducción, no una segunda barra de
  guardia. Confirmar operaciones con varios modificadores y su consumo.
- Ruptura genera daño fijo por impacto; debe tener un solo dueño. La fuente
  Luminos tiene tanto un añadido por nombre en el cálculo como una regla
  reactiva de HP, por lo que no se deben portar ambos caminos a Moon.
- Sinking modifica SP por impacto. Definir aparte el comportamiento en
  el límite inferior de SP sin tomar reglas del modo D&D.
- Tremor Burst modifica umbrales restantes de Stagger; no contabilizarlo
  como daño base ni confundirlo con cada impacto.

No se importan estados personalizados de Luminos. Los valores, excepciones y
orden de disparo finales de esta fase no quedan aprobados por este documento.
Las comprobaciones deberán incluir un impacto reducido al mínimo, varios impactos,
el cruce de más de un umbral y la derrota antes del siguiente impacto.

Referencias de código propio: [daño por moneda](https://github.com/sokcrow/Luminos-Character-Maker/blob/5b637d28832121e5ba2d7fd5f271b429deed5239/js/combatEngine.js#L2188),
[aplicación a HP y guardia](https://github.com/sokcrow/Luminos-Character-Maker/blob/5b637d28832121e5ba2d7fd5f271b429deed5239/js/combatEngine.js#L2294),
[catálogo de estados](https://github.com/sokcrow/Luminos-Character-Maker/blob/5b637d28832121e5ba2d7fd5f271b429deed5239/js/status-library.js#L18).
