/* Resúmenes propios en español de los conjuros del SRD 5.1 (Wizards of the Coast LLC), CC BY 4.0.
   https://creativecommons.org/licenses/by/4.0/
   Solo explican: la resolución vive en FHDndSpellActions, FHDndBuffs y FHDndMagic. */
(function (root, factory) {
  const common = typeof module === 'object' && module.exports, api = factory(common ? require('./fh-dnd-creature-spell-reference.js') : root.FHDndCreatureSpellReference); if (common) module.exports = api; root.FHDndSpellHelp = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (reference) {
  'use strict';
  const TEXT = Object.fromEntries(`
acid-splash|Una burbuja de ácido contra una criatura, o dos que estén juntas. Salvan Destreza o reciben 1d6.
aid|Hasta tres aliados suben 5 su máximo de PG y sus PG actuales durante 8 horas.
alarm|Te avisa si alguien entra en la zona que elijas. Dura 8 horas.
alter-self|Cambias de aspecto, respiras bajo el agua o te salen garras. Hasta 1 hora con concentración.
animal-friendship|Una bestia que te vea te toma por alguien de confianza durante 24 horas. Salva Sabiduría.
animal-shapes|Transformas a las criaturas voluntarias que quieras en bestias. Hasta 24 horas con concentración.
animate-objects|Hasta diez objetos cobran vida y te obedecen durante 1 minuto con concentración.
antilife-shell|Ninguna criatura viva puede cruzar el círculo de 10 pies que te rodea.
antimagic-field|A 10 pies de ti la magia deja de funcionar mientras te concentres.
antipathy-sympathy|Un lugar u objeto atrae o ahuyenta a la clase de criatura que nombres durante 10 días.
arcane-eye|Creas un ojo invisible que se mueve por donde le digas y te muestra lo que ve.
arcane-hand|Una mano enorme golpea, agarra, empuja o te protege durante 1 minuto con concentración.
arcane-lock|Cierras con magia una puerta o un cofre. Solo pasan quienes tú digas.
arcane-sword|Una espada de energía ataca por ti: 3d10 de fuerza en cada turno, con tu acción adicional.
arcanists-magic-aura|Falseas lo que revela la magia sobre una criatura o un objeto durante 24 horas.
astral-projection|Tú y hasta ocho compañeros viajan al plano astral mientras sus cuerpos esperan dormidos.
augury|Preguntas si algo que harás en los próximos 30 minutos traerá bien, mal, ambas cosas o nada.
awaken|Das inteligencia y habla a una bestia o una planta. Te aprecia durante 30 días.
beacon-of-hope|Tus aliados tienen ventaja al salvar Sabiduría y contra la muerte, y toda cura les da el máximo.
black-tentacles|Tentáculos llenan 20 pies de suelo: apresan y golpean con 3d6. Salva Destreza.
blink|Al final de cada turno puedes desaparecer a otro plano y volver al empezar el siguiente.
burning-hands|Un cono de llamas de 15 pies. 3d6 de fuego; salvar Destreza lo deja en la mitad.
call-lightning|Una nube lanza un rayo por turno donde señales: 3d10. Salvar Destreza lo deja en la mitad.
chain-lightning|Un rayo de 10d8 salta a tres blancos más. Salvar Destreza lo deja en la mitad.
chill-touch|Una mano fantasmal inflige 1d8 necrótico y no deja curarse al blanco hasta tu próximo turno.
circle-of-death|Una esfera de 60 pies de energía negativa: 8d6. Salvar Constitución lo deja en la mitad.
clone|Creas un cuerpo de reserva que despierta si la criatura original muere.
color-spray|Luces que ciegan a quienes tengan menos PG, hasta sumar 6d10 PG.
commune-with-nature|La naturaleza te cuenta tres cosas del terreno: agua, plantas, criaturas o edificios cercanos.
comprehend-languages|Entiendes cualquier idioma que oigas o leas tocando el texto, durante 1 hora.
compulsion|Quienes fallen al salvar Sabiduría caminan hacia donde les ordenes.
conjure-fey|Llamas a una criatura feérica que pelea de tu lado hasta 1 hora con concentración.
contact-other-plane|Haces cinco preguntas a una mente de otro plano. Si no salvas Inteligencia, te lastima.
contingency|Dejas preparado un conjuro que se lanza solo cuando pase lo que describas.
continual-flame|Una llama que no quema alumbra para siempre un objeto.
control-water|Mueves el agua: la separas, la desbordas, cambias su curso o haces un remolino.
create-or-destroy-water|Creas o haces desaparecer 10 galones de agua, o lluvia, o niebla.
darkvision|Quien toques ve en la oscuridad hasta 60 pies durante 8 horas.
delayed-blast-fireball|Una perla crece y estalla cuando dejes de concentrarte: 12d6 de fuego o más.
demiplane|Abres una puerta a un cuarto vacío de otro plano durante 1 hora.
detect-magic|Sientes la magia a 30 pies y ves su aura y su escuela, hasta 10 minutos.
detect-poison-and-disease|Sientes venenos, criaturas venenosas y enfermedades a 30 pies.
divine-word|Una palabra ensordece, ciega, aturde o mata según los PG que le queden a cada enemigo.
dominate-beast|Una bestia obedece tus órdenes hasta 1 minuto con concentración. Salva Sabiduría.
earthquake|La tierra tiembla, derriba cada turno y abre grietas. Alcanza 100 pies.
eldritch-blast|Un rayo de 1d10 de fuerza. Lanzas más rayos en los niveles 5, 11 y 17.
enhance-ability|Quien toques tiene ventaja en las pruebas de una característica hasta 1 hora.
enthrall|Quienes te escuchen y no salven Sabiduría notan peor a los demás durante 1 minuto.
etherealness|Pasas al plano etéreo hasta 8 horas: ves lo de aquí, pero nadie te toca.
expeditious-retreat|Corres como acción adicional en cada turno, hasta 10 minutos con concentración.
eyebite|Con la mirada duermes, asustas o enfermas a una criatura por turno. Salva Sabiduría.
fabricate|Conviertes materia prima en un objeto del mismo material.
faithful-hound|Un perro invisible vigila un lugar, ladra a los extraños y muerde: 4d8.
false-life|Ganas 1d4 + 4 PG temporales durante 1 hora.
fear|Quienes estén en un cono de 30 pies sueltan lo que llevan y huyen. Salva Sabiduría.
feeblemind|Inflige 4d6 psíquico y deja la Inteligencia y el Carisma del blanco en 1. Salva Inteligencia.
find-familiar|Un espíritu con forma de animal pequeño te sirve, explora y ve por ti.
find-steed|Un espíritu fiel te sirve de montura y pelea contigo.
find-traps|Sabes si hay trampas a la vista y qué clase de peligro son, no dónde están.
find-the-path|Conoces el camino más corto a un lugar que hayas visto, hasta por 1 día.
fire-storm|Llamas en las formas que dibujes: 7d10 de fuego. Salvar Destreza lo deja en la mitad.
flame-blade|Una hoja de fuego en tu mano: 3d6 al golpear con tu acción.
flaming-sphere|Una bola de fuego que mueves con tu acción adicional: 2d6 a quien toque. Salva Destreza.
flesh-to-stone|El blanco queda sujeto y puede volverse de piedra. Salva Constitución.
floating-disk|Un disco flotante te sigue y carga hasta 500 libras durante 1 hora.
forbiddance|Nadie entra por magia al lugar protegido, y las criaturas que elijas se dañan al cruzarlo.
forcecage|Encierra a quien elijas durante 1 hora. Entre los barrotes pasan flechas y conjuros.
foresight|Quien toques ve venir todo: ventaja en sus tiradas y desventaja para quien lo ataque, 8 horas.
freezing-sphere|Un globo de frío estalla en 60 pies: 10d6. Salvar Constitución lo deja en la mitad.
gate|Abres un portal a un punto exacto de otro plano, y puedes llamar a alguien por su nombre.
gentle-repose|Un cadáver no se descompone ni puede volverse muerto viviente durante 10 días.
giant-insect|Vuelves gigantes a unos insectos que te obedecen hasta 10 minutos con concentración.
glibness|En tus pruebas de Carisma puedes cambiar el dado por un 15 durante 1 hora.
glyph-of-warding|Escondes una runa que estalla (5d8) o suelta un conjuro cuando pase lo que digas.
grease|El suelo se vuelve resbaladizo en 10 pies y tira a quien no salve Destreza.
guards-and-wards|Proteges un edificio con niebla, puertas cerradas, telarañas y pasillos que confunden.
gust-of-wind|Un viento de 60 pies empuja, frena y se lleva las nubes. Lo giras cada turno.
hallow|Consagras un lugar: ciertos seres no entran, y le añades un efecto que elijas.
hallucinatory-terrain|Un terreno natural parece, suena y huele como otro durante 24 horas.
heal|Curas 70 PG y quitas la ceguera, la sordera y las enfermedades.
healing-word|Con una palabra curas 1d4 más tu modificador a 60 pies, como acción adicional.
hellish-rebuke|Cuando te dañan, respondes con llamas: 2d10. Salvar Destreza lo deja en la mitad.
hideous-laughter|El blanco se ríe tanto que cae y no puede actuar. Salva Sabiduría.
holy-aura|Tus aliados cercanos salvan con ventaja y es más difícil golpearlos, 1 minuto.
hypnotic-pattern|Unas luces dejan embobados a quienes las miran en 30 pies. Salva Sabiduría.
illusory-script|Escribes un mensaje que solo entiende quien tú digas durante 10 días.
imprisonment|Encierras para siempre a una criatura. Salva Sabiduría.
incendiary-cloud|Una nube ardiente que se mueve: 10d8 de fuego. Salvar Destreza lo deja en la mitad.
instant-summons|Un objeto marcado aparece en tu mano cuando rompes su zafiro.
irresistible-dance|El blanco baila sin parar: le cuesta atacar y es fácil golpearlo.
jump|Quien toques salta el triple durante 1 minuto.
knock|Abres una cerradura, un pestillo o una atadura. El golpe se oye a 300 pies.
locate-animals-or-plants|Sabes en qué dirección y a qué distancia está un animal o una planta, hasta 5 millas.
locate-creature|Sientes en qué dirección está alguien que conoces, hasta 1000 pies.
magic-circle|Un círculo impide el paso a la clase de criatura que elijas durante 1 hora.
magic-jar|Tu alma pasa a una joya y desde ahí intenta ocupar otro cuerpo. Salva Carisma.
magic-mouth|Un objeto dice tu mensaje cuando pase lo que describas.
magic-weapon|Un arma se vuelve mágica: +1 a impactar y al daño hasta 1 hora.
magnificent-mansion|Abres la puerta a una mansión con comida y sirvientes durante 24 horas.
mass-cure-wounds|Curas 3d8 más tu modificador a hasta seis criaturas.
mass-heal|Repartes 700 PG entre los heridos que veas, y quitas enfermedades, ceguera y sordera.
mass-healing-word|Curas 1d4 más tu modificador a hasta seis criaturas, como acción adicional.
mass-suggestion|Hasta doce criaturas siguen un consejo razonable durante 24 horas. Salva Sabiduría.
maze|Mandas al blanco a un laberinto. Sale con una prueba de Inteligencia de CD 20.
meld-into-stone|Te metes en una piedra con todo tu equipo hasta 8 horas.
message|Susurras a alguien a 120 pies, y solo esa persona te oye y te responde.
meteor-swarm|Caen cuatro meteoros: 20d6 de fuego y 20d6 contundente. Salvar Destreza lo deja en la mitad.
mirage-arcane|Una milla de terreno parece y se siente distinta durante 10 días.
mislead|Te haces invisible y dejas un doble que hace y dice lo que quieras.
misty-step|Apareces en un sitio libre que veas a 30 pies.
modify-memory|Cambias lo que alguien recuerda de las últimas 24 horas. Salva Sabiduría.
moonbeam|Un rayo de luna que puedes mover: 2d10 radiante. Salvar Constitución lo deja en la mitad.
move-earth|Das nueva forma a la tierra, la arena o el barro de una zona de 40 pies.
passwall|Abres un pasillo en una pared durante 1 hora.
phantasmal-killer|El blanco ve su peor miedo: queda asustado y sufre 4d10 por turno. Salva Sabiduría.
phantom-steed|Un caballo casi real te lleva a 100 pies por turno durante 1 hora.
planar-ally|Pides ayuda a un ser de otro plano, que pondrá un precio.
planar-binding|Obligas a un ser de otro plano a servirte 24 horas. Salva Carisma.
plant-growth|La maleza frena a quien cruce, o las cosechas rinden el doble durante un año.
poison-spray|Una nube de veneno a 10 pies: 1d12. Salva Constitución.
polymorph|Conviertes a una criatura en una bestia hasta 1 hora con concentración. Salva Sabiduría.
prayer-of-healing|Tras 10 minutos de rezo curas 2d8 más tu modificador a hasta seis criaturas.
prismatic-spray|Siete rayos de colores en un cono de 60 pies, cada uno con un efecto distinto.
prismatic-wall|Un muro de siete colores que ciega de cerca y casi mata a quien lo cruce. A los tuyos no.
private-sanctum|Nadie puede espiar ni aparecer por magia en el lugar protegido durante 24 horas.
programmed-illusion|Una ilusión con sonido aparece cuando pase lo que describas.
project-image|Un doble tuyo aparece lejos: ves, oyes y hablas a través de él.
protection-from-energy|Quien toques resiste ácido, frío, fuego, rayo o trueno hasta 1 hora.
protection-from-evil-and-good|A quien toques le atacan con desventaja demonios, espíritus y muertos vivientes, y no lo encantan.
purify-food-and-drink|Quitas el veneno y la enfermedad de la comida y la bebida de una zona.
regenerate|Curas 4d8 + 15 y 1 PG por turno durante 1 hora. Los miembros perdidos vuelven a crecer.
reincarnate|Alguien muerto hace menos de 10 días vuelve en un cuerpo nuevo de raza al azar.
resilient-sphere|Encierras a una criatura en una esfera que nada atraviesa. Salva Destreza.
resistance|Quien toques suma 1d4 a una salvación.
reverse-gravity|En 50 pies, todos caen hacia arriba; cuando acaba, caen al suelo.
revivify|Alguien muerto hace menos de 1 minuto vuelve con 1 PG.
rope-trick|Una cuerda lleva a un escondite invisible donde caben ocho durante 1 hora.
scorching-ray|Tres rayos de 2d6 de fuego, contra uno o varios blancos.
secret-chest|Escondes un cofre en otro plano y lo llamas cuando quieras.
see-invisibility|Ves lo invisible y lo etéreo durante 1 hora.
seeming|Cambias el aspecto de todas las criaturas que quieras durante 8 horas.
sending|Mandas 25 palabras a alguien que conozcas, esté donde esté, y puede contestar.
sequester|Escondes a una criatura u objeto: queda invisible, sin poder ser hallado.
shapechange|Tomas la forma de otra criatura y puedes cambiarla mientras te concentres.
shatter|Un estallido en 10 pies: 3d8 de trueno. Salvar Constitución lo deja en la mitad.
silent-image|Creas una imagen sin sonido de hasta 15 pies que puedes mover.
simulacrum|Haces de nieve un doble de alguien que obedece y tiene la mitad de sus PG.
sleet-storm|Aguanieve en 40 pies: no se ve, el suelo resbala y cuesta concentrarse.
slow|Hasta seis criaturas se mueven y actúan a medias. Salva Sabiduría.
speak-with-dead|Un cadáver contesta cinco preguntas con lo que sabía en vida.
speak-with-plants|Las plantas te cuentan lo que pasó cerca el último día y te dejan pasar.
spider-climb|Quien toques camina por paredes y techos hasta 1 hora.
spike-growth|El suelo se llena de púas en 20 pies: 2d4 por cada 5 pies que se camine.
stinking-cloud|Un gas en 20 pies hace perder la acción a quien no salve Constitución.
stone-shape|Das la forma que quieras a un trozo de piedra de hasta 5 pies.
storm-of-vengeance|Una tormenta enorme lanza trueno, ácido, rayos, granizo y viento, turno a turno.
sunbeam|Un rayo de sol de 60 pies: 6d8 radiante y ciega. Lo repites en cada turno.
sunburst|Una explosión de luz de 60 pies: 12d6 radiante y ciega. Salva Constitución.
symbol|Escondes una runa con un efecto terrible que salta cuando pase lo que digas.
telepathic-bond|Hasta ocho criaturas hablan con la mente a cualquier distancia durante 1 hora.
teleportation-circle|Abres un portal a un círculo permanente cuyos signos conozcas.
tiny-hut|Una cúpula de 10 pies protege a tu grupo del clima y de los extraños durante 8 horas.
transport-via-plants|Entras en una planta grande y sales por otra que conozcas.
tree-stride|Entras en un árbol y sales por otro igual a menos de 500 pies.
true-polymorph|Conviertes una criatura u objeto en otra cosa. Si aguantas 1 hora, puede ser para siempre.
true-resurrection|Devuelves la vida a alguien muerto hace hasta 200 años.
true-strike|Tienes ventaja en tu primer ataque contra ese blanco en tu próximo turno.
unseen-servant|Una fuerza invisible hace tareas sencillas para ti durante 1 hora.
vampiric-touch|Tocas e infliges 3d6 necrótico, y te curas la mitad.
wall-of-ice|Un muro de hielo: 10d6 de frío a quien lo reciba. Salvar Destreza lo deja en la mitad.
wall-of-stone|Levantas un muro de piedra. Si te concentras 10 minutos, se queda para siempre.
wall-of-thorns|Un muro de espinas: 7d8 al aparecer y al cruzarlo. Salva Destreza.
warding-bond|Quien toques gana +1 a CA y salvaciones y resiste el daño; tú recibes ese mismo daño.
water-walk|Hasta diez criaturas caminan sobre el agua durante 1 hora.
web|Telarañas en un cubo de 20 pies sujetan a quien no salve Destreza.
weird|Cada enemigo en 30 pies ve su peor miedo: asustado y 4d10 por turno. Salva Sabiduría.
wind-wall|Un muro de viento: 3d8, y desvía flechas, gases y criaturas pequeñas.
wish|Copias cualquier conjuro de nivel 8 o menos, o pides un deseo y el DM decide cómo se cumple.
word-of-recall|Tú y hasta cinco compañeros vuelven al santuario que hayas preparado.
`.trim().split('\n').map(l => { const i = l.indexOf('|'); return [l.slice(0, i), l.slice(i + 1)]; }));
  // La consulta de criaturas usa metros; la mesa cuenta en pies.
  const feet = t => t.replace(/(\d+(?:,\d+)?) (?:m|metros)(?![\p{L}\d])/gu, (_, n) => Math.round(Number(n.replace(',', '.')) / 1.5) * 5 + ' pies');
  const full = id => TEXT[id] || (reference?.effects?.[id] ? feet(reference.effects[id]) : '');
  // Para la lista: la primera frase; si es larga, se corta en una palabra entera.
  function brief(id, max = 92) { const t = full(id); if (!t) return ''; const first = t.match(/^.*?[.:](?=\s|$)/u)?.[0].replace(/[.:]$/, '') || t; return first.length <= max ? first : first.slice(0, max).replace(/\s+\S*$/, '').replace(/[,;]$/, '') + '…'; }
  return Object.freeze({full, brief, ids: Object.freeze(Object.keys(TEXT))});
});
