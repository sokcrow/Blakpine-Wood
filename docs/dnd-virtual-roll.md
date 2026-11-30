# Tiradas manuales D&D

Las acciones existentes de habilidad, salvación y ataque de entrenamiento abren un dado virtual. Preparar o cancelar no consume azar, daño ni tiempo de acción. Al pulsar **Tirar D20**, se ve un giro de 1 segundo de un icosaedro tridimensional, con 20 caras triangulares numeradas. La rotación no consume azar. Después el motor resuelve una sola tirada con sus reglas actuales; se muestra la cara real y su ecuación durante 1,2 segundos antes del aviso sobre la cabeza. Cancelar antes de resolver no consume la acción. Después de resolver, el botón pasa a Cerrar: ya no se cancela la acción aplicada. El diálogo no calcula un resultado alternativo. Con movimiento reducido se omiten giro y espera.

El diálogo presenta el modificador total (característica y competencia/pericia cuando corresponda), CD pública y porcentaje exacto. El color varía continuamente entre rojo (0 %), amarillo (50 %) y verde (100 %). Ventaja/desventaja se incluyen cuando la llamada de la prueba las proporciona. El diálogo no añade nuevas fuentes de bonificadores ni detecta condiciones todavía no implementadas.

`FHDndRules.d20Success` y `d20Chance` comparten la condición de éxito. Las habilidades y salvaciones comparan total con CD; ataques conservan 1 natural fallido y 20 natural exitoso. La probabilidad enumera resultados posibles, sin consumir el generador aleatorio.

Las dificultades desconocidas no se presentan ni se usan para mostrar porcentajes que revelen CA de criaturas. Solo el Training Dummy actual tiene dificultad de práctica pública. El diálogo revalida revisión, ataque y disponibilidad al confirmar. Si el recurso del dado no está cargado en el navegador, no se hace una tirada automática como sustituto.

El resultado propio dura 3,8 segundos sobre la cabeza: dado centrado por sí mismo sobre el personaje, con total y desglose debajo. El fondo es negro y el contorno blanco antes de resolver; después el contorno presenta un brillo en movimiento verde con ÉXITO o rojo con FALLO. Aparece aunque la barra de vida esté oculta. Se retira al quedar fuera de pantalla y se limpia al cerrar la sesión. El nombre decorativo de la barra se elimina; nombre y ficha siguen disponibles en Estado.

Mientras el diálogo está abierto se bloquea el movimiento; Escape cancela, Tab conserva el foco y al cerrarlo se restaura el foco. Al solicitar una tirada desde Estado se cierra ese panel para poder ver al personaje tras resolverla.

No añade combate contra enemigos, IA, pruebas automáticas de puertas/trampas ni condiciones: conecta las acciones ya disponibles. No cambia el esquema de mapa ni el de guardado.

La vista `tests/fixtures/dnd-combat-overhead-preview.html` usa el motor y los módulos reales con datos de ejemplo en memoria. No escribe fichas ni partidas.

El dado usa geometría 3D, perspectiva, profundidad, descarte de caras traseras y sombreado, dibujados en Canvas 2D sin añadir contextos WebGL ni dependencias. Las caras opuestas suman 21. Al resolver se orienta la cara natural obtenida hacia la cámara; el total con modificadores queda en la ecuación. No es una transformación CSS de una figura plana.
