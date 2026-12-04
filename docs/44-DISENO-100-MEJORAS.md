# Informe 44 · Diseño de las 100 mejoras (Carrera+)

Diseño completo de las 100 ideas propuestas el 4-12-2026 y cómo se aplican en el juego. Cada idea indica:
- su **estado de partida**: ya existía, se amplía o es nueva;
- las **reglas y fórmulas**;
- **dónde se ve**;
- **cómo se prueba**.

Reglas de siempre:
- Sin conexión.
- Sin dinero real ni azar de pago.
- Determinista con la semilla de la partida.
- Textos en 5 idiomas.
- Clubes, ligas y copas reales sin escudos.

## Arquitectura común
- **`src/domain/plus.js`:** registro de bloques. Cada bloque guarda sus datos en `state.plus.<bloque>` y puede engancharse en estos puntos:
  - `week`: paso de semana;
  - `game`: tras cada partido tuyo, con la línea de StatsBook;
  - `season`: cierre de temporada;
  - `event`: relevo, retirada…;
  - `mods`: modificadores para el próximo partido;
  - `ops`: acciones del jugador;
  - `view`: tarjetas para la interfaz.
- **Modificadores de partido:** `plusAttrs` (tu jugador) y `plusTeam` (tu club, o rivales concretos) entran en `Player.toMatchPlayer` y `Season.teamBonus`. El tope conjunto es de **±6 por atributo**, como el equipamiento: rendimientos decrecientes.
- **Interfaz:** pestaña **Carrera+** dentro de YO (`src/ui/views/plus.js`).
  - Un selector por bloques y tarjetas genéricas: título, subtítulo, filas, barra, lista y acciones.
  - Cada tarjeta trae solo claves de texto y datos; los valores enumerados se traducen (`tr`).
  - Arriba se ven los efectos que tendrá tu próximo partido.
- **Avisos:** buzón con `type: 'plus'` y la clave `plus.n.<bloque>.<suceso>`.
- **Acciones:** `Career.plusOp(state, { op: 'bloque.accion', ... })` → worker `career.plus`.
- **Pruebas:** `tests/plus.test.js`, en modo estricto (`PLUS_STRICT`).
  - Las carreras con la misma semilla dan el mismo resultado.
  - Se puede guardar y validar.
  - Todas las claves de las tarjetas existen en los 5 idiomas.
  - Hay pruebas específicas para cada bloque.

## Bloque 1 · Dinastías (`plus-dynasty.js`)
Partía de Familia y Dinastías (`family.js`, `career-world.js`): pareja, hijos y relevo jugando con tu hijo o hija con un legado de calidad inicial.

1. **Dinastía familiar (amplía).**
   - Al tomar el relevo, el heredero recibe:
     - el apellido de la familia (nombre propio + apellido);
     - el 30 % de la fama de la leyenda (`life.fame`);
     - los genes y la presión del apellido.
   - La casa (bloque Vida) vive en `state.plus` y pasa intacta a la siguiente generación.
   - Prueba: heredero con apellido, fama ≥ 18 con 60 de origen, genes y presión.
2. **Árbol genealógico (nueva).**
   - Tarjeta con cada generación (nombre, temporadas, títulos, último club; si pasó a entrenador) y la actual.
3. **Rasgos hereditarios (nueva).**
   - Dos genes salen del juego de la leyenda, ordenados por peso:

     | Gen | Peso |
     |---|---|
     | anotador | puntos por partido |
     | visión | asistencias × 2,2 |
     | envergadura | rebotes × 1,6 |
     | ganador | títulos × 4 + 1 |
     | muro | 2 |

   - Con un 25 % sale un gen sorpresa (muelles, motor, mano mágica, de hierro, sangre fría).
   - Cada gen da **+2** a sus dos atributos en partido.
4. **Presión del apellido (nueva).**
   - Valor inicial: `puntuación de la leyenda / 5` (tope 70). Baja 0,4 por semana.
   - Se espera `6 + presión/8` puntos por partido.
   - Si superas lo esperado en 5 o más puntos: fama +1 y la presión baja en 2.
   - Tres partidos por debajo: moral −1 y aviso.
5. **Puntuación y rangos (nueva).**
   - Por leyenda: títulos × 30 + premios × 12 + temporadas × 3 + puntos/200 + (pico − 60) × 1,5.
   - La generación actual cuenta además los MVP, los All-Star (× 12) y las copas (× 10).
   - Rangos: Familia de barrio (0), Apellido conocido (60), Familia ilustre (150), Saga histórica (300), Dinastía legendaria (550) y Realeza del baloncesto (900).
   - Barra hasta el siguiente rango.
6. **Sala de trofeos familiar (nueva).**
   - Al cerrar cada temporada se anotan las ligas, copas, MVP, All-Star y medallas nuevas con su año, generación y nombre.
   - Guarda hasta 80; la tarjeta muestra los 12 últimos.
7. **Mentor familiar (nueva).**
   - Si hay una leyenda anterior, eliges una faceta por temporada: tiro, interior, dirección, defensa, físico o cabeza.
   - Cada semana acumula 0,12 por atributo de la faceta (+1 al llegar a 1, tope +3 por atributo y temporada).
   - Mientras dura da **+1** en partido.
8. **Dinastía de club (nueva).**
   - Tres títulos de liga seguidos dan el estatus de dinastía:
     - fama +5;
     - +6 de confianza de la directiva si entrenas;
     - +1 de liderazgo y clutch para tu equipo.
   - Los 3 rivales más fuertes reciben +2 en defensa exterior e interior y +1 en lectura mientras dure.
9. **Club de la familia (nueva).**
   - Jugar en el último club de una leyenda da:
     - +1 de afición cada 6 semanas;
     - +1 de moral cada 4 semanas;
     - +1 de liderazgo de equipo.
   - Camisetas retiradas: una leyenda con 6 o más temporadas y algún título ve retirado su número en su último club. Lo anuncia el buzón y queda en la tarjeta del club.
10. **Sucesos de dinastía (nueva).**
    - El primer partido contra el antiguo club de la familia: moral +2.
    - La leyenda en la grada (a partir de la 3.ª generación, el primer partido en casa de cada temporada): +1 de clutch.
    - El récord familiar de puntos cae: fama +3.
    - El primer título de cada generación nueva.
    - Todos se guardan en «Historia de la saga».

## Bloque 2 · Partido (`plus-match.js`)
Partía del directo con decisiones (tiempos muertos, faltas tácticas), la Jugada Maestra, las rachas en la prensa y las velocidades de reproducción. El motor de partido no se toca: las decisiones llegan como modificadores del próximo partido y lo que ocurre se lee de la línea de StatsBook y de los eventos.

11. **Jugadas de pizarra (nueva).**
    - Cuernos (poste, pase), Floppy (triple, media), Ascensor (triple, velocidad) y Alley-oop (mate, salto).
    - Dan +1 en ambos atributos para el equipo.
    - El dominio sube 6 por partido; a partir de 50 da +1 más en el primer atributo.
12. **Defensas (nueva).**

    | Defensa | Efecto |
    |---|---|
    | Individual | defensa exterior +1 |
    | Zona 2-3 | defensa interior +2, exterior −1 |
    | Zona 3-2 | exterior +1, interior +1, rebote defensivo −1 |
    | Presión | robo +2, resistencia −1 |

    - Cada rival tiene un estilo determinista: rápido, lento, interior o triples.
    - La defensa que lo contrarresta da +1 de lectura: individual contra el rápido, presión contra el lento, 2-3 contra el interior y 3-2 contra el triplista.
13. **Faltas (nueva).**
    - Prudente: defensa exterior −1.
    - Normal: sin efecto.
    - Agresivo: robo y tapón +1, con un 20 % de problemas de faltas por partido (moral −1).
14. **Charla previa (amplía los tiempos muertos).** Dura un solo partido:
    - motivadora: liderazgo y clutch +1 al equipo;
    - táctica: lectura +2 al equipo;
    - tranquila: tiro libre y clutch +1 para ti.
15. **Racha (nueva).**
    - Se compara cada partido con tu media de la temporada: ±6 puntos.
    - Dos partidos calientes dan tiro +1 y clutch +1; tres, tiro +2. Aviso en el buzón.
    - Dos fríos dan tiro −1.
16. **Finales de infarto (nueva).**
    - Partidos decididos por 3 puntos o menos; los 8 últimos, con un contador.
    - Ganar uno da fama +1 y aviso en el buzón.
17. **Prórrogas (nueva).** Se detectan por los eventos del quinto periodo en adelante: carga +6 y apunte en el registro.
18. **Ritmo del rival (nueva).** Lo da el estilo de la idea 12, que se ve en «Próximo rival».
19. **Duelos (nueva).** Tus puntos contra los del máximo anotador rival, partido a partido. Guarda hasta 12 rivales con su balance.
20. **Revisión arbitral (nueva).**
    - Puedes aceptar las decisiones o pedir revisión.
    - Pedirla da +1 de lectura al equipo.
    - En partidos ajustados (5 puntos o menos), un 55 % de acierto: moral +1, o −1 si falla.
21. **Ambiente (nueva).**
    - Hirviendo (playoffs o derbi en casa): clutch +1 al equipo.
    - Hostil (derbi fuera): clutch −1.
    - Apagado (tramo final y en la parte baja de la tabla): liderazgo −1.
    - Derbi: misma ciudad o los dos más fuertes de la liga.
22. **Viajes (nueva).** Dos partidos seguidos fuera: resistencia −2 y velocidad −1.
23. **Calendario apretado (nueva).**
    - Una semana de cada seis.
    - Dosificar: tiro −1 y resistencia +2 en el partido, carga −10.
    - Darlo todo: carga +8 (más riesgo de lesión en el motor).
24. **Partidos especiales (nueva).**
    - Homenaje, despedida de una leyenda o benéfico: un 6 % de probabilidad por semana, con aviso.
    - Homenaje y despedida: liderazgo +1.
    - Benéfico: fama +2 y afición +1 después del partido.
25. **Solo mis jugadas (nueva).** En el directo, con la opción activada, las posesiones en las que no participas (o las del rival, si entrenas) pasan al instante.

## Bloque 3 · Entrenamiento y progreso (`plus-train.js`)
Partía del botón Entrenar (con foco), la práctica, los minijuegos, la carga y la fatiga, y el declive por edad de `Player.develop`. Todo el progreso nuevo es gradual: acumula fracciones y sube +1 entero, y nunca pasa del potencial.

26. **Plan semanal (nueva).** Cada atributo del plan acumula 0,18 por semana.

    | Plan | Atributos | Carga | Forma |
    |---|---|---|---|
    | Equilibrado | media, pase, defensa exterior, resistencia | 0 | 0 |
    | Tiro | cerca, media, triple, libre | +3 | −1 |
    | Físico | velocidad, aceleración, salto, fuerza | +8 | −3 |
    | Táctica | lectura, visión, defensa exterior e interior | +1 | 0 |
    | Recuperación | ninguno | −12 | +6 |

    - Si entrenas, el plan da +1 a sus dos primeros atributos para el equipo.
27. **Campus de verano (nueva).**
    - Solo en las semanas 0 a 2 y una vez por verano; cuesta 3.000 €.
    - Tiro (triple, media), pívots (poste, rebote ofensivo), bases (manejo, pase) o físico (salto, velocidad).
    - Da +1 en dos atributos y +40 de experiencia.
28. **Forma (nueva).**
    - Va de 0 a 100 y empieza en 60.
    - Cada semana se le suma la forma del plan.
    - La acción de la semana también cuenta: descanso +6, entrenar −3, jugar −1.
    - Sueño estricto y dieta de atleta suman +1 cada uno.
    - Pico (80 o más): velocidad y resistencia +1. Bache (menos de 30): −1.
29. **Dieta y sueño (nueva).**
    - La dieta de atleta (150 €/semana; vuelve a la normal si no hay dinero) da durabilidad +1.
    - El sueño estricto da resistencia +1 y moral −1 cada 4 semanas.
30. **Entrenar con un compañero (nueva).**
    - Una sesión por semana: química +12 con ese compañero (guarda hasta 6) y +0,3 de lectura.
    - Con química media de 60 o más, el equipo gana pase +1.
31. **Análisis de vídeo (nueva).** Tras cada partido se busca un punto débil:

    | Punto débil | Condición |
    |---|---|
    | Triple | menos del 25 % con 4 o más intentos |
    | Finalización | menos del 35 % en tiros de campo con 8 o más intentos |
    | Rebote | ala-pívot o pívot con menos de 4 en 20 minutos |
    | Dirección | base con menos de 3 asistencias en 20 minutos |

    - Si aceptas el plan, durante 3 semanas ese atributo acumula 0,35 por semana.
32. **Segunda juventud (nueva).**
    - Cuidado del cuerpo = 40 + dieta (25) + sueño (20) + semanas de descanso (hasta 15).
    - A partir de 30 años, con 70 o más: velocidad y resistencia +1, con aviso.
    - Se pierde si baja de 55.
33. **Cambio de posición (nueva).** Cada dos temporadas: cambia la posición y recalcula la media; lectura −1 durante 8 semanas.
34. **Medallas de rol (nueva).** Se calculan cada semana con los números de la temporada (8 partidos o más); hasta 3 a la vez, cada una +1:

    | Medalla | Condición | Atributos |
    |---|---|---|
    | Especialista defensivo | robos + tapones ≥ 2,2 por partido | robo, defensa exterior |
    | Sexto hombre | menos de 24 minutos y 10 o más puntos | clutch |
    | Francotirador | 3 triples o más por partido al 40 % | triple |
    | Dueño del tablero | 8 rebotes o más | rebotes |
    | General de pista | 6 asistencias o más | pase, visión |
    | Hombre de hierro | 95 % de los partidos jugados | resistencia, durabilidad |

35. **Récords personales (nueva).**
    - Tu mejor partido en puntos, rebotes, asistencias, robos, tapones y triples, con rival y año.
    - Aviso en el buzón cuando se bate uno de 5 o más.

## Bloque 4 · Entrenador y club (`plus-club.js`)
Partía de:
- las finanzas del club (`finance.js`): pabellón, instalaciones de entrenamiento, cantera y servicio médico (niveles 0–5), precio de las entradas, objetivo de la directiva y juego limpio financiero;
- el mercado y el cuerpo técnico (`market.js`): asistente, fisio y ojeador;
- la copa juvenil (`world.js`).

Las acciones de este bloque son solo para entrenadores; las ideas 44 y 45 también se ven como jugador.

36. **Cantera (nueva).**
    - Cuatro promesas por temporada, de 15 a 17 años.
    - Media 34–43 + 2 × nivel de la instalación de cantera; techo media + 18–40.
    - Crecen 0,2 por semana × presupuesto × (1 + 0,15 × instalación), × 1,3 con la filosofía de cantera.
    - Desde los 16 suben al primer equipo con contrato.
    - Los mayores de 17 salen al cambiar de temporada.
37. **Ojeadores (amplía).**
    - Un informe por semana de los 3 mejores del próximo rival, con una horquilla de ±9/6/4/2 según el nivel del ojeador (0–3).
    - El desvío es aleatorio, así que la media real puede estar en cualquier punto del margen.
38. **Presupuesto (nueva).**

    | Prioridad | Efecto |
    |---|---|
    | Equilibrado | 10 % de probabilidad semanal de +1 para los jóvenes de 22 años o menos |
    | Fichajes | cantera × 0,7 |
    | Cantera | cantera × 1,6 |
    | Médicos y desarrollo | 15 % de +1 para los jóvenes y −6 de carga semanal para toda la plantilla |

39. **Instalaciones (amplía).** Con nivel 3 o más, entrenamiento da +1 de resistencia y servicio médico +1 de durabilidad al equipo; la cantera mejora las promesas.
40. **Staff ampliado (amplía).** Se cobra por semanas de la caja del club:
    - psicólogo (90.000 €): clutch +1 y moral del míster +1 cada 3 semanas;
    - entrenador de tiro (120.000 €): triple y media +1;
    - analista (100.000 €): lectura +1.
41. **Confianza de la junta y ultimátum (amplía el objetivo de la directiva).**
    - Valor de 0 a 100: +1,5 por victoria y −1,5 por derrota; +0,5 si vas en el puesto objetivo, −0,8 si no.
    - Por debajo de 25 llega un ultimátum: 3 victorias en 5 partidos.
    - Cumplirlo: +15 de confianza del míster. Fallarlo: −15.
42. **Filosofía (nueva).** Una por temporada:
    - juego rápido: velocidad y aceleración +1;
    - defensa: defensa exterior e interior +1;
    - cantera: crecimiento × 1,3 y +2 de confianza por cada promesa que subes;
    - estrellas: liderazgo y clutch +1.
43. **Cesiones (nueva).**
    - Jóvenes de 21 años o menos, solo con una plantilla de más de 10 jugadores.
    - Juegan en otro club de la liga y en cada partido tienen un 35 % de +1 en un atributo, siempre por debajo de su potencial.
    - Vuelven al cerrar la temporada, con aviso.
44. **Estadísticas avanzadas (nueva).** Con los partidos de la temporada (StatsBook):
    - tiro efectivo: eFG% = (TC + 0,5 × T3) / intentos;
    - tiro real aproximado: TS% ≈ puntos / (2 × intentos), porque no hay tiros libres registrados;
    - valoración: puntos + rebotes + asistencias + robos + tapones − fallos;
    - ± medio del equipo;
    - uso: tiros por 48 minutos.
45. **Simulador de rotaciones (nueva).**
    - Minutos estimados de los 10 primeros (240 en total), con titulares marcados.
    - Rotación corta: liderazgo +1 y resistencia −1.
    - Rotación larga: resistencia +1 y clutch −1.

## Bloque 5 · Competiciones (`plus-comps.js`)
46. **Copa nacional (existía, `cup.js`).** Eliminatoria a partido único a mitad de liga, con sorteo en directo. Se amplía con el palmarés de torneos.
47. **Competición europea (nueva fuera del Modo Épocas, que ya tenía las copas de cada época).**
    - Se clasifica en la semana 1 un club de primera división europea que esté entre los 4 mejores de su liga por nivel: los dos primeros juegan la Euroliga y el 3.º y el 4.º la Eurocup. Aviso en el buzón.
    - Grupo de 4 con clubes reales de otras ligas europeas, con un nivel del tuyo ±3.
    - Seis jornadas, en las semanas 4, 8, 12, 16, 20 y 24. Las tres primeras se juegan en casa.
    - Final Four para los 2 primeros: semifinal en la semana 28 y final en la 30.
    - Probabilidad de ganar: logística sobre la fuerza (la media de los 8 mejores + 0,3 × los modificadores de equipo de Carrera+), con ±2 por jugar en casa o fuera y escala 5.
    - Cada victoria da fama +1 y cada jornada suma carga +4.
    - El título suma un trofeo, fama +6 y entra en la sala de trofeos familiar.
48. **Supercopa (nueva).** Si ganaste liga o copa, en la semana 1 de la temporada siguiente juegas contra el club más fuerte del resto. Ganarla da fama +2 y suma un trofeo.
49. **Gira de pretemporada (amplía el torneo de verano).** Una por verano (semanas 0–2):

    | Destino | Afición | Fama | Dinero |
    |---|---|---|---|
    | Asia | +2 | +2 | 3.000 € |
    | América | +1 | +2 | 2.500 € |
    | Europa | +1 | +1 | 1.500 € |

    - Si entrenas, el club cobra 20 veces esa cantidad.
    - Carga +10 para toda la plantilla.
50. **Concursos del All-Star (existían como minijuegos jugables de triples y mates).** Cuentan en el palmarés.
51. **Partido de novatos (nueva).**
    - En el parón del All-Star (mitad de la temporada regular).
    - Requisitos: como mucho 2 temporadas, 23 años o menos y media de 55 o más.
    - Puntos = media/5 + 0–12. MVP con 20 o más: fama +3; si no, fama +1.
52. **Liga de verano (nueva).**
    - Jugadores de 24 años o menos, en verano: +1 en dos atributos (siempre por debajo del potencial), +5 de confianza del entrenador y fama +1.
    - Si entrenas, van todos tus jóvenes de 23 años o menos.
53. **Circuito 3×3 (nueva).**
    - Tres torneos por verano.
    - Puesto según media + 0–18: 88 o más = 1.º, 80 = 2.º, 72 = 3.º, 64 = 5.º; por debajo, 8.º.
    - Puntos 100/60/30/10/2 y premios de 1.500/800/300 €. Fama +1 por podio.
54. **Juegos Olímpicos (existían como «Juegos de Verano» en `national.js`).** Las medallas cuentan en el palmarés.
55. **Ascensos y descensos (existían en `playoffs.js`).** Ascenso directo y playoff de ascenso; sin cambios.

## Bloque 6 · Vida y relaciones (`plus-life.js`)
Partía de:
- el agente (estrella 10 % / familiar 5 % / tú mismo), con comisión y efecto en las ofertas;
- la pareja e hijos con felicidad (`family.js`);
- el patrocinio;
- los rumores de la red social.

56. **Agente con personalidad (amplía).**
    - Lealtad de 0 a 100 (empieza en 70). Baja cada semana: −0,8 el agente estrella y −0,3 el familiar.
    - Por debajo de 20, un 15 % de traición por semana: se queda el 8 % de tu dinero y la lealtad vuelve a 45.
    - Invitarle a cenar cuesta 500 € y da +20 de lealtad.
    - Despedirle te deja negociando a ti.
57. **Pareja (amplía).** Una cita por semana (200 €): felicidad +8 y moral +1. Es la base de la dinastía.
58. **Amigos de la infancia (nueva).**
    - Tres amigos con nombre de tu país y amistad 60.
    - Un 10 % semanal de que te pidan un favor: entradas, un préstamo, un acto benéfico o una camiseta (0–1.500 €).
    - Ayudar: amistad +15 y moral +1. Negarte: amistad −12.
59. **Exigencias del patrocinador (amplía).** Cada 8 semanas llega una exigencia:
    - un acto: ir da 1.500 €, fama +1, moral −1 y carga +5; no ir cuesta 1.000 €;
    - un rendimiento: 12 puntos de media en 4 partidos. Cumplirlo da 2.000 €; fallarlo, −1.500 € y fama −1.
60. **Línea de ropa (nueva).**
    - Con 40 de fama y 20.000 €.
    - Vende cada semana fama × 12 × (1 + 0,15 × colecciones).
    - Cada colección nueva cuesta 8.000 €.
61. **Reputación por ciudad (nueva).**
    - De −50 a +50 por ciudad: +0,8 por victoria y −0,3 por derrota en el club de esa ciudad. Marcharte resta 15 en la ciudad que dejas.
    - Ídolo (30 o más): liderazgo +1. Te pitan (−20 o menos): clutch −1.
62. **Casa propia (nueva).**

    | Casa | Precio | Carga semanal | Moral cada 4 semanas |
    |---|---|---|---|
    | Piso | 40.000 € | −1 | — |
    | Chalet | 150.000 € | −2 | +1 |
    | Mansión | 600.000 € | −3 | +2 |

    - Se hereda en la dinastía porque vive en `state.plus`.
63. **Vacaciones (nueva).** Una por verano: playa (2.500 €, moral +5), montaña (2.000 €, +4) o tu pueblo (500 €, +3). Felicidad de la pareja +10.
64. **Rumores de fichaje (amplía).**
    - Con media de 70 o más, un 8 % semanal de rumor con un grande de tu liga; dura 3 semanas.
    - Desmentirlo: confianza del entrenador +3 y afición +1.
    - Dejarlo correr: fama +2 y confianza −5.
65. **Documental (nueva).**
    - Al retirarte se produce un documental con 4 capítulos: orígenes, ascenso (puntos por partido), gloria (títulos) y adiós en tu último club.
    - Guarda hasta 6 (uno por generación) y avisa en el buzón.

## Bloque 7 · Mascota (`plus-pet.js`, `pet.js`, `petvox.js`)
Partía de la mascota 5.6 (informe 42).

66. **Segunda mascota (nueva).**
    - Perro, gato, conejo, hámster, tortuga o pez.
    - La amistad empieza en 30 y sube +4 por semana si la principal está contenta (+1 si no).
    - Con amistad de 50 o más, la principal gana +3 de diversión por semana.
67. **Camadas (nueva).**
    - Requisitos: misma especie, amistad de 70 o más, la principal adulta o mayor y la segunda con una temporada o más.
    - Nacen 2 o 3 crías con el pelaje de la madre o uno al azar.
    - Quedarte una sustituye a la segunda mascota, que pasa al recuerdo familiar.
    - Darlas a familias de fans: afición +1 por cada una.
68. **Mascota oficial del club (nueva).** En los partidos de casa, si está contenta (ánimo de 55 o más): clutch +1 para el equipo y afición +1 cada 3 semanas.
69. **Minijuegos (nueva).**
    - Atrapa balones (personalidad activa, energía 15) y circuito de obstáculos (curiosa, energía 20). Uno al día.
    - Puntuación = 30 + faceta × 40 + vínculo × 0,2 + 0–20.
    - Da estilo (puntuación/25) y, con 80 o más, una chuche. Guarda el récord.
70. **Diario (nueva).** Una línea por semana según su expresión (feliz, a gusto, inquieta, cansada, triste o dormida); se ven las 8 últimas.
71. **Veterinario (nueva).** Un chequeo por temporada (250 €): vínculo +2 y un consejo según su necesidad principal. Nunca enferma ni muere.
72. **Exposiciones (existían).** Concursos local, comarcal y nacional de estilo o trucos; sin cambios.
73. **Accesorios de temporada (nueva en `pet.js`).**
    - Gorro de Papá Noel (diciembre y enero), calabaza (octubre), flotador (julio y agosto) y bufanda de invierno (enero y febrero).
    - En su mes ocupan el último hueco del escaparate diario.
74. **Envejecimiento visible (nueva).**
    - Las mascotas mayores tienen canas en el hocico y la cabeza (vóxel).
    - Desbloquean el «Truco de abuelo» (dificultad 0,9), solo para mayores.
75. **Recuerdo en la dinastía (nueva).** Al tomar el relevo, la mascota (y la segunda) quedan en «Mascotas de la familia» con su generación y su edad. La mascota principal sigue con el heredero.

## Bloque 8 · Personalización y estética (`plus-style.js` + `voxel.js`, `arcade3d.js`, `live.js`, `app.js`)
Partía del aspecto (piel, 14 peinados, barba, 9 celebraciones), el vestidor con equipamiento visible en el avatar 3D y el visor de partidos.

76. **Celebración combinada (nueva).**
    - Cinco parejas de gestos: señalar + músculo, shimmy + corona, gafas + saludo, silencio + corazón, arquero + señalar.
    - El avatar hace los dos gestos seguidos en 2,6 s (1,3 s cada uno).
77. **Tatuajes (nueva).**
    - Estrella (50 partidos), brazalete (120 partidos) y manga (5 temporadas).
    - Se dibujan en el brazo de tiro del avatar 3D.
78. **Peinados de época (nueva).**
    - Mullet (2 temporadas), flat top de los 90 (4), rizos de los 80 (6) y afro de los 70 con cinta (50 de fama).
    - Tienen modelo vóxel propio.
79. **Camisetas retro (nueva).** Al ganar a un club, 1 de cada 8 veces te llevas su camiseta clásica (una por club), con aviso en el buzón.
80. **Pista de casa (nueva).** El suelo de los minijuegos 3D: parqué, noche, azul o asfalto.
81. **Cromos (nueva).**

    | Cromo | Rareza |
    |---|---|
    | De cada temporada | común |
    | Partido de 30 puntos o más | raro |
    | All-Star | raro |
    | Relevo | raro |
    | Título de liga | épico |
    | Título europeo | épico |
    | MVP | legendario |

    - Guarda hasta 60. Nunca se compran.
82. **Temas de la interfaz (nueva).** Clásico, noche (azul profundo) y retro (morado con neón): `data-uitheme` en `<html>` con los tokens de color redefinidos.
83. **Cámara del directo (nueva).** Retransmisión, línea de fondo o cenital: se ajusta el ojo de la cámara del directo 3D.
84. **Jugada de la semana (nueva).**
    - De cada partido, tu acción más difícil: triple, mate (bandeja difícil en la zona restringida) o tapón.
    - Se prefieren las del último cuarto y las de menor probabilidad. Guarda las 8 últimas.
85. **Modo cine (nueva).**
    - Al ganar la liga se guarda la repetición de la final.
    - Solo la última, porque cada repetición pesa unos 160 KB en el guardado.
    - «Revivir» la abre en el visor de partidos.

## Bloque 9 · Ritmo y retención (`plus-meta.js` + `reminders.js`)
Partía de los logros, la Temporada Viva (foco de jornada y crónicas), los recordatorios locales opcionales de Android y los Momentos.

86. **Calendario de eventos (nueva).** Cada temporada, por semanas de juego:

    | Semana | Evento | Efecto |
    |---|---|---|
    | 15 | Partido de Navidad | fama +1, afición +1 |
    | 17 | Año Nuevo | moral +2 |
    | 26 | Fiesta de primavera | afición +1 |
    | 33 | Último partido en casa | fama +1 |

    - Todos avisan en el buzón.
87. **Logros ocultos (nueva).**
    - Ocho, con pistas crípticas: 33 puntos exactos, ganar por un punto, 7 triples, ganar sin anotar, dos mascotas, la mansión, gira y vacaciones, tercera generación.
    - Cada uno da 10 de estilo.
88. **Récords de la liga (nueva).**
    - Tu mejor partido y tu mejor media de temporada en cada liga.
    - Se comparan con un récord histórico de diseño estable por liga: 44–57 puntos en un partido y 24–31 de media.
    - Aviso si lo superas.
89. **Desafíos de carrera (nueva).** Uno opcional por carrera: un solo club 5 temporadas, una temporada sin descansar o 20 puntos de media. Al cumplirlo: fama +5 y estilo +30.
90. **Modo hardcore (nueva).** Solo al empezar e irreversible: carga +3 por semana y durabilidad −1. No hay recarga que bloquear porque el guardado ya es automático.
91. **Racha diaria generosa (nueva).**
    - Recompensa de estilo de 3 + días seguidos (máximo 20).
    - Cada día perdido resta 1 a la racha en vez de ponerla a cero.
    - Se guarda la mejor racha.
92. **Resumen anual (nueva).** Al cerrar cada temporada: partidos, victorias y derrotas, puntos por partido, mejor partido y dinero ganado. Guarda los 10 últimos.
93. **Comparador con la leyenda del club (nueva).** Leyenda ficticia y estable por club (nombre generado, 3.000–12.000 puntos, 8–16 temporadas), con tu porcentaje de su total. Sin personas reales.
94. **Diario del vestuario (nueva).** Una anécdota cada dos semanas con nombres de tus compañeros: bromas, música, cumpleaños, cartas, discurso, comida, novatada o vídeo.
95. **Notificaciones locales (existían, `reminders.js`).** Se añade el aviso de la recompensa diaria a las 22 h, respetando las horas de silencio.

## Bloque 10 · Accesibilidad y calidad (`plus-a11y.js`, `a11y.js`, `speech.js`, `live.js`, `app.js`)
Partía del tamaño de letra, los colores para daltonismo, el alto contraste, el movimiento reducido, la vibración, el audio, la exportación e importación con sobre verificado y la copia anterior en cada guardado.

96. **Modo zurdo (nueva).**
    - Ajuste `lefty` que pone la clase `lefty` en `<html>`.
    - Se espejan la barra inferior, las velocidades del directo, las filas de botones y las acciones de Carrera+, y el aviso de premio de la mascota pasa a la izquierda.
97. **Lectura por voz (nueva).**
    - Ajuste `speech`, apagado por defecto. Usa Web Speech API con la voz del sistema y funciona sin conexión si hay voces instaladas.
    - Lee el resultado (victoria o derrota y por cuánto), los logros y los títulos.
    - Sin voz disponible, el ajuste aparece desactivado.
98. **Velocidad de simulación (amplía).** Se añade ×8 (1.900 décimas de partido por segundo) a la pausa, ×1, ×2 y ×4.
99. **Copias automáticas (amplía la copia por guardado).**
    - Al primer guardado de cada temporada nueva, la app guarda una copia aparte en la ranura «<ranura>-auto», que se carga desde Partidas.
    - Va fuera de la partida para no engordar el guardado.
    - «Exportar partida» descarga el archivo con un toque (o lo comparte en Android).
100. **Glosario (nueva).** 20 términos explicados en 5 idiomas: bloqueo y continuación, ±, eFG%, TS%, zona, presión, clutch, pérdida, canasta y adicional, reloj de posesión, zona pintada, aislamiento, alley-oop, cuatro abierto, sexto hombre, novato, play-in, sobre la bocina, DNP y draft.

## Verificación
- Pruebas unitarias de cada bloque en `tests/plus.test.js` (modo estricto):
  - partidas deterministas y validables;
  - claves en 5 idiomas;
  - reglas y límites (una vez por semana, temporada o verano; requisitos; errores).
- Prueba de navegador: pantalla Carrera+ con todos los bloques, acciones reales y sin errores de consola.
