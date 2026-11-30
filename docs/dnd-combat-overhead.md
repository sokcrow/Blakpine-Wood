# Animación de HP propio

El HUD presenta únicamente los datos del personaje propio. No modifica HP ni reglas de daño/curación.

Daño y curación duran 1,2 segundos: primera fase de 450 ms y seguimiento de 750 ms. Al recibir daño, el rojo pasa inmediatamente al HP actual, el blanco conserva el HP previo durante 450 ms y se contrae hasta el rojo durante 750 ms. Los golpes consecutivos actualizan el destino sin reiniciar el comienzo. Tras curar, el verde alcanza el HP curado en 450 ms y el rojo lo sigue durante 750 ms. Las capas transitorias se ocultan al terminar.

El HP temporal usa la misma escala: temporal / HP máximo, con saturación visual al 100 %. El azul ocupa toda la altura y recubre parcial o totalmente el HP normal. Su cifra reemplaza a la normal dentro de la barra (por ejemplo, «20 TEMP»); no hay cifra flotante. Por encima del máximo sigue mostrándose la cantidad real aunque la cobertura esté completa. Al llegar a cero vuelve HP / HP máximo. El resumen accesible conserva ambos valores reales.

El temporal tiene su propio rastro azul claro y el mismo ritmo de 450 + 750 ms, tanto si pierde como si recibe puntos. Sus cambios no reinician las animaciones del HP normal, ni curar HP restaura temporal. La barra refleja la expiración cuando las reglas ponen el temporal a cero; esta entrega no añade un sistema de descansos ni convierte esperar ocho horas en un descanso largo.

FHDndCombat.absorbDamage calcula de forma pura la absorción y el sobrante, sin mutar fichas: 8 temporales y 10 de daño consumen 8 temporales y 2 HP. evaluate usa ese desglose para daño contra jugadores y derrota por HP real. Los escritores mantienen la responsabilidad de aplicar el resultado. La demo usa el mismo cálculo; el motor jugable sigue limitado al blanco de entrenamiento, sin añadir combate enemigo.

Las transiciones tienen requestAnimationFrame solo mientras estén activas. Las cifras nuevas y la posición entran por update(). Ocultar/cerrar cancela la animación y elimina datos visibles. Cambiar HP máximo o usar movimiento reducido evita transiciones inconsistentes.

Las pruebas cubren duración común, daño consecutivo/sin nuevas actualizaciones, absorción y sobrante, temporal por debajo/encima del máximo, retorno de la cifra normal, curación con temporal, privacidad y cancelación al ocultar/cerrar.

## Objetivo y números de daño (2026-11-30)

El combate de esta campaña usa la variante solicitada: el total de ataque debe
**superar** la CA. Empatar falla. Se conservan 1/20 naturales y las salvaciones y
pruebas siguen usando alcanzar la CD. El cálculo SRD compartido admite la opción
`strictArmorClass`; combate D&D y porcentaje de impacto la activan juntos.

`fh-dnd-target-feedback.js` recibe una proyección pública: porcentaje de vida o,
si se autoriza expresamente, PG conocidos. No recibe CA secreta. Solo deduce límites
por totales y resultados observados: fallo X implica CA > X−1, impacto X implica
CA < X. Un fallo 15 y un impacto 16 acotan CA 15 y retiran el signo. Los naturales
1/20 no aportan información de CA. La deducción es local y temporal; una contradicción
reinicia las observaciones porque la CA puede haber cambiado.

Los fallos muestran únicamente Fallo en gris sobre el atacado. Los impactos muestran
el daño aplicado, con trayectoria breve de salto y desvanecimiento; blanco para daño
físico, con brillo azul si el ataque declara `magical:true`. La marca se conserva
desde el arma al resultado; no se infiere por su nombre. El color de otros tipos
está centralizado en el presentador. Sin posición proyectable se oculta el efecto.
Los efectos no capturan clics; el indicador de CA permite tooltip por ratón, toque
y teclado. Hay límite de 24 efectos y limpieza al cerrar.

El hook del motor proyecta el blanco real de entrenamiento y su puerto aporta la
vida. El muñeco continúa indestructible con 1/1 y 100%; no simula perder vida en el
mapa. La demo `tests/fixtures/dnd-target-preview.html` usa un combatiente de ejemplo
de 40 PG, la evaluación de combate real y su absorción de daño para comprobar
porcentajes decrecientes. Esto no añade criaturas o IA al mapa.
