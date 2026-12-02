/* Etiquetas originales en español del catálogo; no contienen las descripciones editoriales. */
(function(root,factory){const n=typeof module==='object'&&module.exports;const api=factory(n?require('./fh-dnd-race-strings.js'):root.FH_DND_RACE_TEXT,n?require('./fh-dnd-feat-strings.js'):root.FH_DND_FEAT_TEXT,typeof module==='object'&&module.exports?require('./fh-dnd-extra-spell-strings.js'):root.FH_DND_EXTRA_SPELL_TEXT);if(n)module.exports=api;else root.FH_DND_CONTENT_TEXT=api;})(globalThis,function(R,F,E){
 const pairs=text=>Object.fromEntries(text.trim().split('\n').map(line=>line.split('|')));
 const spellNames={...R.spellNames,...F.spells,...E,...pairs(`
acid-arrow|Flecha ácida
aid|Auxilio
alter-self|Alterar el propio aspecto
animal-messenger|Mensajero animal
animal-shapes|Formas de animal
animate-dead|Animar a los muertos
animate-objects|Animar objetos
antilife-shell|Caparazón antivida
antimagic-field|Campo antimagia
antipathy-sympathy|Antipatía/simpatía
arcane-eye|Ojo arcano
arcane-hand|Mano arcana
arcane-sword|Espada arcana
arcanists-magic-aura|Aura mágica del arcanista
astral-projection|Proyección astral
augury|Augurio
awaken|Despertar
banishment|Destierro
barkskin|Piel de corteza
beacon-of-hope|Faro de esperanza
bestow-curse|Lanzar maldición
black-tentacles|Tentáculos negros
blade-barrier|Barrera de cuchillas
blight|Marchitar
blindness-deafness|Ceguera/sordera
blink|Intermitencia
blur|Contorno borroso
call-lightning|Llamar al relámpago
calm-emotions|Calmar emociones
chain-lightning|Relámpago en cadena
circle-of-death|Círculo de muerte
clairvoyance|Clairvidencia
clone|Clon
cloudkill|Nube aniquiladora
commune|Comunión
commune-with-nature|Comunión con la naturaleza
compulsion|Compulsión
cone-of-cold|Cono de frío
confusion|Confusión
conjure-animals|Conjurar animales
conjure-celestial|Conjurar celestial
conjure-elemental|Conjurar elemental
conjure-fey|Conjurar feérico
conjure-minor-elementals|Conjurar elementales menores
conjure-woodland-beings|Conjurar seres del bosque
contact-other-plane|Contactar con otro plano
contagion|Contagio
contingency|Contingencia
continual-flame|Llama permanente
control-water|Controlar agua
control-weather|Controlar el clima
counterspell|Contrahechizo
create-food-and-water|Crear comida y agua
create-undead|Crear muertos vivientes
create-or-destroy-water|Crear o destruir agua
creation|Creación
darkvision|Visión en la oscuridad
daylight|Luz del día
death-ward|Guarda contra la muerte
delayed-blast-fireball|Bola de fuego de explosión retardada
demiplane|Semiplano
detect-evil-and-good|Detectar el bien y el mal
detect-poison-and-disease|Detectar venenos y enfermedades
dimension-door|Puerta dimensional
disintegrate|Desintegrar
dispel-evil-and-good|Disipar el bien y el mal
divination|Adivinación
divine-favor|Favor divino
divine-word|Palabra divina
dominate-beast|Dominar bestia
dominate-monster|Dominar monstruo
dominate-person|Dominar persona
dream|Sueño
earthquake|Terremoto
eldritch-blast|Descarga sobrenatural
enhance-ability|Potenciar característica
entangle|Enmarañar
enthrall|Cautivar
etherealness|Excursión etérea
eyebite|Mirada penetrante
fabricate|Fabricar
faithful-hound|Mastín fiel
fear|Miedo
feeblemind|Debilidad mental
find-familiar|Encontrar familiar
find-steed|Encontrar corcel
find-traps|Encontrar trampas
find-the-path|Encontrar el camino
finger-of-death|Dedo de la muerte
fire-shield|Escudo de fuego
fire-storm|Tormenta de fuego
fireball|Bola de fuego
flame-strike|Descarga flamígera
flaming-sphere|Esfera de llamas
flesh-to-stone|De la carne a la piedra
fly|Volar
fog-cloud|Nube de oscurecimiento
forbiddance|Prohibición
forcecage|Jaula de fuerza
foresight|Presciencia
freedom-of-movement|Libertad de movimiento
freezing-sphere|Esfera congelante
gaseous-form|Forma gaseosa
gate|Portal
geas|Geas
gentle-repose|Dulce descanso
giant-insect|Insecto gigante
glibness|Labia
globe-of-invulnerability|Globo de invulnerabilidad
glyph-of-warding|Glifo custodio
goodberry|Buenas bayas
greater-invisibility|Invisibilidad mejorada
greater-restoration|Restablecimiento mayor
guardian-of-faith|Guardián de la fe
guards-and-wards|Guardas y custodias
gust-of-wind|Ráfaga de viento
hallow|Consagrar
hallucinatory-terrain|Terreno alucinatorio
harm|Dañar
haste|Acelerar
heal|Sanar
heat-metal|Calentar metal
heroes-feast|Festín de héroes
hideous-laughter|Risa repulsiva
hold-monster|Inmovilizar monstruo
hold-person|Inmovilizar persona
holy-aura|Aura sagrada
hypnotic-pattern|Patrón hipnótico
ice-storm|Tormenta de hielo
imprisonment|Cautiverio
incendiary-cloud|Nube incendiaria
insect-plague|Plaga de insectos
instant-summons|Invocaciones instantáneas
irresistible-dance|Danza irresistible
knock|Apertura
legend-lore|Conocimiento de leyendas
lesser-restoration|Restablecimiento menor
lightning-bolt|Relámpago
locate-animals-or-plants|Localizar animales o plantas
locate-creature|Localizar criatura
locate-object|Localizar objeto
mage-armor|Armadura de mago
magic-circle|Círculo mágico
magic-jar|Receptáculo mágico
magic-missile|Proyectil mágico
magic-mouth|Boca mágica
magic-weapon|Arma mágica
magnificent-mansion|Mansión magnífica
major-image|Imagen mayor
mass-cure-wounds|Curar heridas en masa
mass-heal|Sanar en masa
mass-healing-word|Palabra de curación en masa
mass-suggestion|Sugestión en masa
maze|Laberinto
meld-into-stone|Fundirse con la piedra
meteor-swarm|Lluvia de meteoritos
mind-blank|Mente en blanco
mirage-arcane|Espejismo arcano
mirror-image|Imagen múltiple
mislead|Engañar
modify-memory|Modificar recuerdo
moonbeam|Rayo de luna
move-earth|Mover la tierra
nondetection|Indetectable
passwall|Pasamuros
phantasmal-killer|Asesino fantasmal
phantom-steed|Corcel fantasmal
planar-ally|Aliado planar
planar-binding|Atadura planar
plane-shift|Desplazamiento entre planos
plant-growth|Crecimiento vegetal
polymorph|Polimorfar
power-word-kill|Palabra de poder: matar
power-word-stun|Palabra de poder: aturdir
prayer-of-healing|Plegaria de curación
prismatic-spray|Rociada prismática
prismatic-wall|Muro prismático
private-sanctum|Sanctasanctórum privado
programmed-illusion|Ilusión programada
project-image|Proyectar imagen
protection-from-energy|Protección contra la energía
protection-from-evil-and-good|Protección contra el bien y el mal
protection-from-poison|Protección contra el veneno
purify-food-and-drink|Purificar comida y bebida
raise-dead|Alzar a los muertos
ray-of-enfeeblement|Rayo debilitador
regenerate|Regenerar
reincarnate|Reencarnar
remove-curse|Levantar maldición
resilient-sphere|Esfera elástica
resurrection|Resurrección
reverse-gravity|Invertir la gravedad
revivify|Revivir
rope-trick|Truco de la cuerda
scorching-ray|Rayo abrasador
scrying|Escudriñar
secret-chest|Cofre oculto
see-invisibility|Ver invisibilidad
seeming|Apariencia
sending|Enviar mensaje
sequester|Secuestrar
shapechange|Cambiar de forma
shatter|Estallar
silence|Silencio
simulacrum|Simulacro
sleet-storm|Tormenta de aguanieve
slow|Lentitud
speak-with-dead|Hablar con los muertos
speak-with-plants|Hablar con las plantas
spider-climb|Trepar cual arácnido
spike-growth|Crecimiento espinoso
spirit-guardians|Guardianes espirituales
spiritual-weapon|Arma espiritual
stinking-cloud|Nube apestosa
stone-shape|Moldear la piedra
stoneskin|Piel pétrea
storm-of-vengeance|Tormenta de venganza
sunbeam|Rayo solar
sunburst|Explosión solar
symbol|Símbolo
telekinesis|Telequinesis
telepathic-bond|Vínculo telepático
teleport|Teletransporte
teleportation-circle|Círculo de teletransporte
thunderwave|Onda atronadora
time-stop|Detener el tiempo
tiny-hut|Pequeña choza
tongues|Don de lenguas
transport-via-plants|Viajar mediante plantas
tree-stride|Zancada arbórea
true-polymorph|Polimorfar verdadero
true-resurrection|Resurrección verdadera
true-seeing|Visión veraz
unseen-servant|Sirviente invisible
vampiric-touch|Toque vampírico
vicious-mockery|Burla dañina
wall-of-fire|Muro de fuego
wall-of-force|Muro de fuerza
wall-of-ice|Muro de hielo
wall-of-stone|Muro de piedra
wall-of-thorns|Muro de espinas
warding-bond|Vínculo protector
water-breathing|Respirar bajo el agua
water-walk|Caminar sobre el agua
web|Telaraña
weird|Némesis
wind-walk|Caminar por el viento
wind-wall|Muro de viento
wish|Deseo
word-of-recall|Palabra de regreso
zone-of-truth|Zona de verdad
`)};
 return {spellNames,resources:{'favored-foe':'Oponente predilecto','natures-veil':'Velo de la naturaleza',tireless:'Incansable','harness-divine-power':'Servirse del poder divino',rage:'Furia','bardic-inspiration':'Inspiración bárdica','channel-divinity':'Canalizar divinidad','wild-shape':'Forma salvaje','second-wind':'Tomar aliento','action-surge':'Acción súbita',indomitable:'Indomable',ki:'Ki','lay-on-hands':'Imposición de manos','divine-sense':'Sentidos divinos','sorcery-points':'Puntos de hechicería','arcane-recovery':'Recuperación arcana','flash-of-genius':'Destello de genio','healing-light':'Luz sanadora','emboldening-bond':'Vínculo envalentonador','tides-of-chaos':'Mareas del caos',bladesong:'Canto de la hoja'},classFeatures:'Rasgos de clase',classScope:'Los valores permanentes, espacios y recursos de esta ficha se calculan. Las capacidades condicionadas al entorno y rasgos narrativos requieren la decisión del DM.',attacksPerAction:n=>n+' ataques por acción de Atacar',spellDc:'CD de conjuros',pact:'Don del pacto',pacts:{blade:'Pacto de la Espada',chain:'Pacto de la Cadena',tome:'Pacto del Tomo',talisman:'Pacto del Talismán'},metamagic:'Metamagias de clase',invocations:'Invocaciones sobrenaturales',arcanum:'Arcanum místico',secrets:'Secretos mágicos',armorKinds:{light:'Armaduras ligeras',medium:'Armaduras medias',heavy:'Armaduras pesadas',shield:'Escudos'},culture:'Idiomas y competencias de origen',standardCulture:'Conservar el aprendizaje de mi origen',tashaCulture:'Personalizar con Tasha',replaceLanguage:'Idioma de origen',replaceProficiency:'Sustituir competencia',keepProficiency:'Conservar',cultureHelp:'Cada cambio sustituye una competencia. Las habilidades siguen siendo habilidades; herramientas y armas sencillas no se convierten en armas marciales.',levelUp:'Subir de nivel',search:'Buscar conjuro',bookHelp:'Los seis primeros conjuros del libro son de nivel 1. Añade después dos por cada nivel de mago, en el orden en que los aprendiste.',draconicDefense:'Resistencia dracónica: 13 + DES',level:'Nivel',subclass:'Especialización',subclassBook:'Libro de la especialización',futureSubclass:n=>'La especialización se elige en el nivel '+n+'.',hpMethod:'Puntos de golpe al subir',fixedHp:'Valor fijo',rolledHp:'Tirada de dados',hpRoll:n=>'Dado de golpe del nivel '+n,advancement:'Mejora al subir de nivel',asi:'Aumentar características',feat:'Elegir una dote',asiAttribute:'Característica con +1',artisan:'Herramienta de artesano',classCantrips:'Trucos de clase',classSpells:'Conjuros de clase',spellbook:'Libro de conjuros',prepared:'Conjuros preparados',classMagic:'Tu magia',style:'Estilo de combate de clase',extraExpertise:'Pericias adicionales',capacity:'Capacidades de clase',rest:'Recursos y descanso',slots:n=>'Espacios de nivel '+n,preparedCount:n=>'Elige '+n+' conjuros distintos.',catalog:'Biblioteca de D&D',classLevel:'Nivel de clase',source:'Fuente',schools:{abjuration:'Abjuración',conjuration:'Conjuración',divination:'Adivinación',enchantment:'Encantamiento',evocation:'Evocación',illusion:'Ilusión',necromancy:'Nigromancia',transmutation:'Transmutación'},classes:{artificer:'Artífice'},classCopy:{artificer:'Inventa, prepara magia y canaliza tus conjuros a través de herramientas.'},
 optionalTitle:'Rasgos opcionales de Tasha',optionalHelp:'Elige los rasgos que permita tu DM. Una sustitución retira el rasgo original; las acciones condicionadas requieren resolución del DM.',optionalNames:{"primal-knowledge": "Conocimiento primigenio", "instinctive-pounce": "Salto instintivo", "magical-inspiration": "Inspiración mágica", "bardic-versatility": "Versatilidad bárdica", "eldritch-versatility": "Versatilidad sobrenatural", "harness-divine-power-cleric": "Servirse del poder divino", "cantrip-versatility-cleric": "Versatilidad de trucos", "blessed-strikes": "Golpes benditos", "wild-companion": "Compañero salvaje", "cantrip-versatility-druid": "Versatilidad de trucos", "deft-explorer": "Explorador hábil", "favored-foe": "Oponente predilecto", "ranger-focus": "Canalizador mágico", "primal-awareness": "Conciencia primigenia", "martial-versatility-ranger": "Versatilidad marcial", "natures-veil": "Velo de la naturaleza", "primal-companion": "Compañero primigenio", "martial-versatility-fighter": "Versatilidad marcial", "sorcerous-versatility": "Versatilidad hechicera", "magical-guidance": "Guía mágica", "cantrip-formulas": "Fórmulas de trucos", "dedicated-weapon": "Arma propia", "ki-fueled-attack": "Ataque potenciado con ki", "quickened-healing": "Curación acelerada", "focused-aim": "Golpes certeros", "harness-divine-power-paladin": "Servirse del poder divino", "martial-versatility-paladin": "Versatilidad marcial", "steady-aim": "Puntería certera"},optionalCopy:{"primal-knowledge": "Aprendes una habilidad de bárbaro en nivel 3 y otra en nivel 10.", "instinctive-pounce": "Al entrar en furia puedes desplazarte hasta la mitad de tu velocidad. El DM valida este movimiento.", "magical-inspiration": "El dado de inspiración puede aumentar una tirada de daño o curación de un conjuro según sus condiciones.", "bardic-versatility": "En niveles de mejora puedes cambiar un truco o una pericia, con las restricciones de este rasgo.", "eldritch-versatility": "En niveles de mejora puedes revisar opciones del pacto o magia conforme al rasgo.", "harness-divine-power-cleric": "Gasta Canalizar divinidad para recuperar un espacio de nivel permitido; el uso tiene su propio límite por descanso largo.", "cantrip-versatility-cleric": "En niveles de mejora puedes sustituir un truco de clérigo.", "blessed-strikes": "Sustituye Golpe divino o Lanzamiento potente por el daño radiante adicional condicionado de este rasgo.", "wild-companion": "Puedes gastar Forma salvaje para convocar un familiar feérico de duración limitada.", "cantrip-versatility-druid": "En niveles de mejora puedes sustituir un truco de druida.", "deft-explorer": "Sustituye Explorador nato: pericia, dos idiomas y mejoras de movimiento e Incansable al progresar.", "favored-foe": "Sustituye Enemigo predilecto: marca con concentración, daño adicional limitado por turno y usos por competencia.", "ranger-focus": "Permite emplear un canalizador druídico para la magia de explorador.", "primal-awareness": "Sustituye Percepción primigenia por cinco conjuros de exploración obtenidos al progresar.", "martial-versatility-ranger": "En niveles de mejora puedes sustituir tu estilo de combate por otro permitido.", "natures-veil": "Sustituye Esconderse a plena vista por invisibilidad breve con usos por competencia.", "primal-companion": "El Señor de las Bestias sustituye su compañero por una bestia primigenia dirigida por el jugador.", "martial-versatility-fighter": "En niveles de mejora puedes sustituir estilo o maniobra conforme a tus rasgos.", "sorcerous-versatility": "En niveles de mejora puedes sustituir una metamagia o un truco de hechicero.", "magical-guidance": "Puedes gastar un punto de hechicería para repetir una prueba de característica fallida.", "cantrip-formulas": "Tras un descanso largo puedes sustituir un truco de mago usando tu libro.", "dedicated-weapon": "Un arma competente válida puede convertirse en arma de monje tras un descanso. Requiere confirmación del DM.", "ki-fueled-attack": "Permite un ataque adicional como acción adicional al gastar ki como parte de tu acción.", "quickened-healing": "Gasta dos puntos de ki para curarte con tu dado marcial y competencia.", "focused-aim": "Tras fallar un ataque puedes gastar de uno a tres puntos de ki para mejorar la tirada.", "harness-divine-power-paladin": "Gasta Canalizar divinidad para recuperar un espacio de nivel permitido, con límite propio por descanso largo.", "martial-versatility-paladin": "En niveles de mejora puedes sustituir tu estilo de combate por otro permitido.", "steady-aim": "Obtienes ventaja en un ataque con acción adicional si no te has movido y renuncias al movimiento del turno."},optionalSkills:'Habilidades de rasgo opcional',optionalExpertise:'Pericia de Explorador hábil',optionalLanguages:'Idioma de Explorador hábil',
 invocationNames:{"agonizing-blast": "Descarga agonizante", "book-of-ancient-secrets": "Libro de secretos ancestrales", "eldritch-spear": "Lanza sobrenatural", "eyes-of-the-rune-keeper": "Ojos del guardián de las runas", "repelling-blast": "Descarga repelente", "thief-of-five-fates": "Ladrón de los cinco destinos", "voice-of-the-chain-master": "Voz del amo de la cadena", "mire-the-mind": "Enfangar la mente", "one-with-shadows": "Uno con las sombras", "sign-of-ill-omen": "Signo del mal presagio", "thirsting-blade": "Filo sediento", "bewitching-whispers": "Susurros hechizadores", "dreadful-word": "Palabra terrible", "sculptor-of-flesh": "Escultor de carne", "ascendant-step": "Paso ascendente", "minions-of-chaos": "Esbirros del caos", "otherworldly-leap": "Salto de otro mundo", "whispers-of-the-grave": "Susurros de la tumba", "lifedrinker": "Bebedor de vida", "chains-of-carceri": "Cadenas de Carceri", "master-of-myriad-forms": "Maestro de las formas innumerables", "visions-of-distant-realms": "Visiones de reinos lejanos", "witch-sight": "Visión brujeril"},tome:'Trucos del Pacto del Tomo',
 innate:'Uso de magia de origen',ritual:'Ritual',
 errors:{DND_TASHA_CULTURE_INVALID:'Revisa los idiomas y sustituciones: conserva la cantidad, evita duplicados y respeta el tipo de competencia.',DND_PROGRESSION_INVALID:'Revisa el nivel y las elecciones de progresión.',DND_PROGRESSION_ASI:'Completa cada mejora de nivel sin superar el límite de 20.',DND_SUBCLASS_REQUIRED:'Elige una especialización de tu clase disponible a este nivel.',DND_CLASS_CHOICES:'Completa las elecciones de tu clase.',DND_CLASS_SPELLS:'Revisa la cantidad, nivel y lista de tus conjuros.',DND_CLASS_EXPERTISE:'Elige las pericias adicionales entre habilidades que ya dominas.',DND_LEVEL_ROLLS:'Introduce un dado de golpe válido por cada nivel posterior al primero.'}
 };
});
