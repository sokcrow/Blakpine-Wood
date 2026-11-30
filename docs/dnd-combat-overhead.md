# Animación de HP propio

El HUD presenta únicamente los datos del personaje propio. No modifica HP ni reglas de daño/curación.

Daño y curación duran 1,2 segundos: primera fase de 450 ms y seguimiento de 750 ms. Al recibir daño, el rojo pasa inmediatamente al HP actual, el blanco conserva el HP previo durante 450 ms y se contrae hasta el rojo durante 750 ms. Los golpes consecutivos actualizan el destino sin reiniciar el comienzo. Tras curar, el verde alcanza el HP curado en 450 ms y el rojo lo sigue durante 750 ms. Las capas transitorias se ocultan al terminar.

El HP temporal usa la misma escala: temporal / HP máximo, con saturación visual al 100 %. El azul ocupa toda la altura y recubre parcial o totalmente el HP normal. Su cifra reemplaza a la normal dentro de la barra (por ejemplo, «20 TEMP»); no hay cifra flotante. Por encima del máximo sigue mostrándose la cantidad real aunque la cobertura esté completa. Al llegar a cero vuelve HP / HP máximo. El resumen accesible conserva ambos valores reales.

El temporal tiene su propio rastro azul claro y el mismo ritmo de 450 + 750 ms, tanto si pierde como si recibe puntos. Sus cambios no reinician las animaciones del HP normal, ni curar HP restaura temporal. La barra refleja la expiración cuando las reglas ponen el temporal a cero; esta entrega no añade un sistema de descansos ni convierte esperar ocho horas en un descanso largo.

FHDndCombat.absorbDamage calcula de forma pura la absorción y el sobrante, sin mutar fichas: 8 temporales y 10 de daño consumen 8 temporales y 2 HP. evaluate usa ese desglose para daño contra jugadores y derrota por HP real. Los escritores mantienen la responsabilidad de aplicar el resultado. La demo usa el mismo cálculo; el motor jugable sigue limitado al blanco de entrenamiento, sin añadir combate enemigo.

Las transiciones tienen requestAnimationFrame solo mientras estén activas. Las cifras nuevas y la posición entran por update(). Ocultar/cerrar cancela la animación y elimina datos visibles. Cambiar HP máximo o usar movimiento reducido evita transiciones inconsistentes.

Las pruebas cubren duración común, daño consecutivo/sin nuevas actualizaciones, absorción y sobrante, temporal por debajo/encima del máximo, retorno de la cifra normal, curación con temporal, privacidad y cancelación al ocultar/cerrar.
