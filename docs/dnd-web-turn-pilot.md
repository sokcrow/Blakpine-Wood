# D&D: piloto de reacciones y Apresado

Implementación en el modo D&D de Blakpine. No cambia el Bestiario de consulta, la geometría neutral, la verticalidad, Moon ni Legacy.

## Dos reglas, no una salvación al recibir Telaraña

- Araña gigante **SRD 5.1 / 2014**: en su turno Telaraña hace un ataque +5 contra CA, con alcance normal de 30 ft y largo de 60 ft. Sigue el criterio de impacto de Blakpine. La acción se gasta incluso al fallar, y la araña gasta la Telaraña hasta sacar 5–6 al comenzar un turno propio. El adaptador 3D mide el alcance y la línea geométrica; no traspasa pisos ni ofrece todavía reglas de iluminación para este ataque.
- Un impacto aplica Apresado si no hay inmunidad, sin daño. Apresado bloquea el movimiento voluntario y da desventaja en los ataques propios y salvaciones de Destreza; los ataques contra ese objetivo tienen ventaja. La desventaja y ventaja se cancelan si se dan juntas.
- La víctima puede gastar su acción de turno en una **prueba de Fuerza CD 12** (sin añadir competencia de Atletismo). Fallar no retira la condición ni devuelve la acción. El HUD Estado ofrece el botón de escape cuando hay Telaraña. El guardado conserva la atadura al editar la ficha. La condición de otro efecto no desaparece con la telaraña.
- Queda por representar la telaraña como objeto destructible con CA, PG y defensas. Este piloto ofrece la vía de escape por Fuerza, no la destrucción del objeto.

[Referencia 2014 de Araña gigante](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/monster-stat-blocks-g).

## Reacción

El turno guarda qué actores ya gastaron una reacción. Una reacción puede gastarse fuera del turno propio, pero no se recupera al empezar otro actor ni por cambiar de ronda: se recupera al inicio del turno propio. Se rechaza repetir la misma operación, gastar otra reacción o gastar sin un actor capaz de actuar. Los guardados anteriores siguen siendo válidos. Es la base para asociar un disparador y un efecto a cada dote; **no** habilita aún Centinela, Segunda oportunidad, Escudo ni ataques de oportunidad. [Reglas 2014 de reacciones](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/combat#Reactions).

## Prueba 3D

El navegador abre el mapa de demostración en el motor 3D D&D real con ficha provisional. Para situar a la araña piloto, la prueba vincula su ficha al ID de un marcador existente (geometría provisional de maniquí). No se publica un enemigo que patrulle ni una criatura que el jugador pueda atacar físicamente. El piloto activa un turno de prueba, tira Telaraña con la posición del marcador, comprueba la restricción, verifica que la reacción vuelve en el turno propio y usa el botón de Fuerza para recuperar el movimiento. No se usa una arena 2D ni se actúa en partidas de usuarios.
