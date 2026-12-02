# Rasgos de criaturas: referencia interna y alcance

La interfaz de combate usa ahora resúmenes breves y rangos; las fuentes y descripciones extensas de este documento se mantienen como referencia interna. La conexión de acciones, enfermedades, reloj y diario se describe en `dnd-creature-combat-journal.md`. Los apartados siguientes documentan el estado anterior de #277 y su procedencia.

La primera integración (#276) conservaba 551 registros de rasgos, pero mostraba una ayuda genérica para muchos de ellos. «Resolución del DM» no explicaba al DM qué hacer. Esta corrección sustituye esa ayuda por reglas completas en español y una referencia de procedencia por registro.

## Información disponible

Las 334 fichas mantienen sus 551 apariciones y 152 familias de rasgos. Cada aparición tiene nombre, descripción y procedencia. La descripción pertenece a la criatura concreta: por ejemplo, la mirada del basilisco conserva CD 12 y la de la medusa CD 14. No se reutiliza un resumen genérico que pierda esos parámetros.

Se incorporó el texto del SRD 5.1 oficial en español. La correspondencia entre fichas inglesas y españolas se contrastó con PG y las seis características; los títulos de rasgos se emparejaron explícitamente. Los objetos de saga nocturna son una adaptación del registro inglés enlazado. Los tres rasgos adicionales del enjambre de arañas usan las reglas equivalentes de araña gigante con el sujeto adaptado; están identificados como adaptación.

Cada ficha distingue regla de automatización. Un texto completo no implica ejecución completa. La interfaz muestra «Efecto aún no automatizado» cuando corresponde, junto con la regla que permite resolverlo. Anfibio se identifica como capacidad pasiva sin tirada. Los rasgos conectados parcialmente al combate conservan sus límites explícitos.

## Aboleth

- **Anfibio:** respira dentro y fuera del agua. No requiere salvación.
- **Nube mucosa:** solo se activa estando el aboleth bajo el agua y cuando otra criatura lo toca o le impacta cuerpo a cuerpo desde 1,5 m o menos. El DM confirma esas condiciones en el control. El motor tira CON CD 14; si falla, tira 1d4 horas y guarda una enfermedad que limita la respiración al agua. No aplica el estado envenenado ni daño inmediato. No detecta contactos, geometría, inmunidades a enfermedades concedidas por capacidades todavía no integradas ni asfixia.
- La duración se conserva en el guardado, descuenta 6 segundos por ronda completa y puede avanzar con el control de una hora de juego cuando no hay un turno activo. No usa tiempo de reloj ni tiempo offline. Una exposición repetida conserva la mayor duración restante, sin sumar duraciones del mismo efecto.
- **Telepatía inquisitiva:** si una criatura se comunica telepáticamente con el aboleth y este puede verla, conoce sus mayores deseos. No requiere tirada. El deseo lo establece quien interpreta a la criatura; el sistema no lo inventa. No hay lectura de pensamientos irrestricta.
- La ficha incluye el texto completo de sus acciones y acciones legendarias. Los botones de ataque ejecutan impacto y daño directo de cola/tentáculo. El ácido 1d12 de la enfermedad del tentáculo ya no se aplica al impacto, incluso al cargar un actor antiguo que lo tenga en su lista de daño.

**Pendiente en el aboleth:** enfermedad del tentáculo y su progresión, restricción de curación, ácido periódico, Esclavizar, ejecución agrupada del ataque múltiple y acciones legendarias. Sus reglas están disponibles, pero esos efectos todavía no se ejecutan automáticamente. Nube mucosa y la enfermedad del tentáculo son efectos distintos.

## Automatización anterior conservada

Siguen conectadas 18 familias del bloque anterior (132 apariciones): resistencias e inmunidad mágicas, resistencia legendaria, evasión, regeneración, Implacable, Fortaleza de muerto viviente, absorciones, armas mágicas/angelicales/infernales, manada, frenesí, sensibilidad/debilidad solar y enjambre. Dos familias (4 apariciones), Bruto y Armas abrasadoras, tienen su daño ya incluido. No se suman otra vez.

Estas etiquetas describen las operaciones conectadas, no la automatización completa de cada monstruo. Las condiciones espaciales se confirman. Percepción, transformación, otras pruebas y efectos que no tienen un control conectado siguen pendientes. Los rasgos de personaje se abordarán después de criaturas.

Daño, defensas y salvaciones siguen usando el cálculo compartido. La resistencia legendaria se decide tras fallar y consume un uso solo si se acepta. Regeneración sigue ligada a inicios de turno válidos. Los turnos conservan su orden y fase. No se agregan geometría, IA ni multijugador.

## Guardado y arquitectura

Los efectos respiratorios son opcionales. Los guardados anteriores siguen válidos. Se validan versión, restricción y duración de la enfermedad tanto en personajes como en criaturas, junto con los saldos y turnos existentes. Las operaciones rechazan revisiones antiguas, objetivos ausentes, condiciones no confirmadas y peticiones repetidas; no mutan el estado de entrada.

Las reglas permanecen en los módulos de combate/bestiario y los textos en el archivo de strings. El mapa conserva `forest-horror-map-v1`. No cambian el HUD de HP/CA, Legacy/Moon, colisiones, sprites, permisos de Firebase ni workflows.

## Fuente y atribución

[SRD 5.1 oficial en español](https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1_ES.pdf), páginas 282–437. Las referencias visibles enlazan la página de cada regla. Se conserva el sistema 2014/5.1; no se mezclan las reglas distintas del SRD 5.2.

Esta obra incluye materiales extraídos del Documento de referencia del sistema 5.1 (“SRD 5.1”) de Wizards of the Coast LLC, que está disponible en https://dnd.wizards.com/es/resources/systems-reference-document. El SRD 5.1 tiene la licencia Creative Commons Atribución/Reconocimiento 4.0 Licencia Pública Internacional, que está disponible en https://creativecommons.org/licenses/by/4.0/legalcode.es.

Los datos mecánicos normalizados y la adaptación de los objetos de saga nocturna proceden de `5e-bits/5e-database`, `src/2014/en/5e-SRD-Monsters.json`, blob `4193e12e8be65e3c97da4787f5591233c4333111`. El registro de saga nocturna enlaza también su referencia de API.

This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.

## Verificación

- 35/35 pruebas específicas de rasgos, conjuros y bestiario aprobadas. Incluyen cobertura de las 551 referencias, diferencias basilisco/medusa, condiciones y resultados de Nube mucosa, duración, repetición, guardado y restauración con ficha del creador, y el daño inmediato del tentáculo en fichas nuevas y antiguas.
- Batería D&D/portal: 273/274 aprobadas antes de añadir la última prueba de restauración. El único fallo es la aserción previa del catálogo opcional en `tests/dnd-medieval-editor-catalog.test.cjs`; no está relacionado con esta corrección.
- Sintaxis y `git diff --check` aprobados.
- Revisión A (reglas, validación, persistencia, entradas y límites): PASS para los comportamientos descritos y probados. Revisión B (reglas compartidas, separación de textos y compatibilidad): PASS en este alcance. NEEDS WORK en los efectos no automatizados enumerados arriba; la presencia de su texto no se presenta como ejecución del motor.
- Chrome sobre el commit publicado: primer aboleth con los tres textos y enlaces a la página 282; control rechaza contacto sin inmersión con un mensaje específico. Con contacto confirmado, trol falla y queda limitado a respirar bajo el agua durante 4 horas. Tras recargar conserva 240 minutos; avanzar una hora muestra 180 minutos sin alterar sus PG. Se retiró también el aviso genérico superior del catálogo que todavía decía «resolución del DM» para todos los rasgos.
