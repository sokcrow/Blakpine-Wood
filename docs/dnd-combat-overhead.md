# Animación de HP propio

El HUD presenta únicamente los datos del personaje propio. No modifica HP ni reglas de daño/curación.

Al recibir daño, el rojo pasa inmediatamente al HP actual. El blanco conserva el HP previo durante 2 segundos y se contrae hasta el rojo durante 0,5 segundos. Los golpes consecutivos dentro de esa animación actualizan su destino sin reiniciar la espera original. Al alcanzar el rojo se oculta la capa blanca.

Tras una curación, el verde alcanza la cantidad curada en 250 ms; el rojo lo sigue entre los 300 y 750 ms. Al terminar se oculta la capa verde. Cambiar el HP máximo o usar movimiento reducido evita transiciones inconsistentes.

La transición tiene su propio requestAnimationFrame mientras está activa: una actualización de HP basta para que termine, aunque no lleguen más actualizaciones del motor. Las cifras nuevas y la posición del personaje siguen entrando por update(). No hay bucle adicional cuando está en reposo. Ocultar o cerrar el HUD cancela la animación y elimina sus datos visibles.

Las pruebas cubren daño sin actualizaciones posteriores, golpes consecutivos, un nuevo golpe tras finalizar la transición, curación verde → rojo, privacidad y cancelación al ocultar/cerrar.
