# Moon: cálculo de daño y frontera con estados

## Lo comprobado hoy en la rama

Poder acumulado de la moneda → modificador de nivel OF del atacante contra
DF del blanco → bono de choque → redondeo al entero inferior y mínimo cero
→ absorción por guardia → HP perdido → prueba de umbrales de Stagger.
El HUD del motor 3D puede mostrar el desglose de una moneda sin recalcularla.
El bono OF contra OF del choque no se suma al poder con el que se causa daño.

## Matriz para completar el núcleo

| Fase | Referencia propia (Luminos) | Decisión pendiente para Moon |
| --- | --- | --- |
| Términos del daño | Nivel OF/DF, resistencia física, resistencia de afinidad, crítico y bono de choque se suman al bloque base en la ruta por moneda. | Qué categorías de daño y afinidades jugarán en Moon; no copiar catálogos ni incluir crítico por defecto. |
| Stagger | La ruta por moneda reemplaza la resistencia física durante Stagger; no reemplaza la afinidad ni DF. Tiene valores 2 / 2.5 / 3 antes de incorporar otros términos. | Si Moon adopta esta progresión. Por ahora Stagger solo cancela la próxima acción. |
| Modificadores | El porcentaje ofensivo y la reducción defensiva se aplican antes de redondear. Los añadidos fijos y el escudo se manejan en etapas separadas en el código actual. | Añadir entradas numéricas al núcleo antes de conectar efectos concretos, y validar los límites y el orden. |
| Aplicación | La ruta por moneda y el helper genérico de Luminos no imponen los mismos topes. La ruta por moneda también tiene un valor por defecto que puede esconder una resistencia física o de afinidad igual a 0. | No mezclar ambas rutas. Elegir el tratamiento de 0 y si hay tope, con ejemplos de borde. |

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
Las comprobaciones deberán incluir un impacto absorbido, varios impactos,
el cruce de más de un umbral y la derrota antes del siguiente impacto.

Referencias de código propio: [daño por moneda](https://github.com/sokcrow/Luminos-Character-Maker/blob/5b637d28832121e5ba2d7fd5f271b429deed5239/js/combatEngine.js#L2188),
[aplicación a HP y guardia](https://github.com/sokcrow/Luminos-Character-Maker/blob/5b637d28832121e5ba2d7fd5f271b429deed5239/js/combatEngine.js#L2294),
[catálogo de estados](https://github.com/sokcrow/Luminos-Character-Maker/blob/5b637d28832121e5ba2d7fd5f271b429deed5239/js/status-library.js#L18).

## Sondas numéricas de comparación

Se ejecutaron ambas calculadoras con OF/DF inyectados y un solo impacto,
sin cuadrícula ni flanqueo. Con poder 30, OF 15 y DF 10, sin choque ni
resistencias, ambas dan 35. Con dos intercambios y resistencias físicas
0.5 y de afinidad 1.5, Luminos da 45 y Moon, que no incluye resistencias,
da 37. En ese mismo caso, con dos cargas de Protección representadas en
la entrada defensiva, Luminos da 36. En un caso neutro de poder 10,
Stagger I devuelve 20 en Luminos y 10 en Moon. Estas sondas explican la
diferencia; no fijan los números del modo nuevo.
