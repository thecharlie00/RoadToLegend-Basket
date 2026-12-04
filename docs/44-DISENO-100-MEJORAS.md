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
