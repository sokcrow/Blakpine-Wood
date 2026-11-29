# Creador guiado y reglas D&D

## Base y alcance implementado

Base: **SRD 5.2.1 / reglas 2024**. El creador nuevo genera fichas **base de nivel 1**
mediante seis pasos: clase, origen, características, competencias, defensa/ataque
y revisión. El nombre es el único campo de texto obligatorio. Los demás usan
selecciones, casillas y valores derivados.

Incluye catálogo de 12 clases, 9 especies y 4 trasfondos del SRD. Calcula los DG de
clase, PG iniciales con CON, aumento de PG del enano, velocidad base de especie,
competencias de clase/trasfondo, habilidad adicional humana, pericia del pícaro,
bonificación por competencia, CA y perfil de un ataque seleccionado. La defensa
sin armadura del bárbaro y del monje es una alternativa a la armadura, sin sumar
fórmulas. El monje puede usar DES y su dado marcial d6 en nivel 1.

**No es todavía un creador exhaustivo de todos los rasgos de D&D.** Las acciones
de clase/especie, linajes, dotes, elección y lanzamiento de conjuros, equipo
inicial completo, subclases, progresión y multiclase requieren catálogos y
resolutores adicionales. Se registran referencias y un inventario explícito de
funciones pendientes en `features.creation`, y la interfaz muestra ese alcance.
No se aplican conjuros ni bonificaciones de rasgos no implementados de forma
silenciosa. No se mezclan mecánicas 2014 o reglas particulares de Luminos.

Las fichas existentes se seleccionan sin recalcular ni sobrescribir sus valores.
La edición avanzada de campaña conserva niveles 1–20, campos personalizados,
rasgos y JSON anteriores. El asistente no reduce de nivel una ficha guardada.
El registro continúa en `fh_dnd_characters_v1`, con el contrato de ficha y guardado
v1 existente. `features.creation` es metadato opcional, no una nueva versión del
mapa ni del sobre de guardado.

## Una definición por regla

| Archivo | Responsabilidad |
| --- | --- |
| `juego/rules/dnd/fh-dnd-rules.js` | Catálogos inmutables, DG, CA, PB y métodos de atributos |
| `juego/rules/dnd/fh-dnd-rules-strings.js` | Nombres, ayuda, alias visibles y glosario en español |
| `juego/rules/dnd/fh-dnd-creator-model.js` | Validación de elecciones y construcción de ficha base |
| `juego/assets/fh-dnd-guided-creator.js` | Recorrido y resumen; delega reglas y persistencia |
| `juego/assets/fh-dnd-character-manager.js` | Registro, selección y edición avanzada compatible |

`FHDndSheet.modifier` y `proficiency` delegan al módulo de reglas. El combate
conserva los resultados previos y ahora acepta dados de PG opcionales para
monstruos. Los textos del glosario se reutilizan en el creador y en Estado.

## API para mandar a llamar

```js
FHDndRules.term('Hit Die'); // id: hit-dice; variantes: player-class, monster-size
FHDndRules.term('AC');      // id: armor-class; CA es un alias del mismo término
FHDndRules.term('Proficiency Bonus'); // id: proficiency

FHDndRules.playerHitDice({
  classId: 'fighter', level: 5, constitution: 14, method: 'fixed'
}); // hp 44; d10, 5 dados. Progresión monoclase, no resolver multiclase.

FHDndRules.proficiencyFor({level: 5, mode: 'expertise'}); // 6
FHDndRules.proficiencyFor({level: 5, mode: 'half'});      // 1
FHDndRules.proficiencyFor({challengeRating: 0.25});      // 2

FHDndRules.armorClass({armorId: 'plate', dexterity: 8, shield: true}); // 20
FHDndRules.armorClass({mode: 'monk', dexterity: 16, wisdom: 16});     // 16

FHDndRules.monsterHitDice({
  size: 'medium', count: 2, constitution: 12, method: 'average'
}); // 2d8 + 2, PG 11
```

Variantes de competencia: ninguna, entrenada, pericia y media competencia. El
nivel o el VD determina la bonificación base; no se suman competencia y pericia.
Las fracciones de VD admitidas son 1/8, 1/4 y 1/2; el resto son enteros 0–30.

Variantes de CA: armadura/básica, bárbaro, monje, armadura de mago y CA natural
fija. Los métodos que exigen no llevar armadura rechazan una armadura simultánea;
el monje rechaza el escudo. No se agregan fórmulas entre sí. La interfaz de creación
sólo ofrece las fórmulas propias de la clase y su entrenamiento básico.

DG de jugadores: máximo inicial, incremento fijo o tiradas aportadas y validadas
para niveles posteriores. DG de monstruos: tamaño, cantidad, CON por dado y media
o tiradas aportadas. `FHDndCombat.combatant({hitDice, abilities})` deriva los PG,
guarda la fórmula y comprueba su coherencia al cargar. Los NPC anteriores sin DG
conservan su comportamiento. **No se ha añadido todavía un editor visual de enemigos**
ni se sustituye su IA por seleccionar dados.

## Comprobaciones

- `tests/dnd-creator-rules.test.cjs`: 432 combinaciones de clase/especie/trasfondo,
  elecciones inválidas, pericia, CA, DG, VD y persistencia de monstruos.
- Pruebas existentes de combate, reloj, guardado y documentos del motor.
- `tests/fixtures/dnd-creator-preview.html`: interfaz real con almacenamiento
  volátil, sin tocar personajes del usuario; permite comprobar los seis pasos.

## Trabajo necesario para el creador completo

1. Catálogo de rasgos con requisitos y elecciones por nivel; subclases y linajes.
2. Dotes de origen y sus elecciones, herramientas, idiomas y equipo de inicio.
3. Conjuros por clase/nivel, espacios, preparación y validación de requisitos.
4. Progresión y multiclase con reservas de DG separadas, cambios derivados y
   preservación de recursos gastados.
5. Editor de enemigos que consuma los mismos contratos, sin duplicar sus fórmulas.
6. Automatizaciones de esos rasgos en el motor, cada una con pruebas propias.

## Procedencia

Fuente oficial: https://www.dndbeyond.com/srd y SRD 5.2.1 en español/inglés.

Esta obra incluye material procedente del documento de referencia del sistema
5.2.1 (“SRD 5.2.1”) de Wizards of the Coast LLC, disponible en
https://www.dndbeyond.com/srd. La licencia sobre el SRD 5.2.1 se concede de acuerdo
con la licencia internacional de atribución/reconocimiento 4.0 de Creative Commons,
disponible en https://creativecommons.org/licenses/by/4.0/legalcode.
