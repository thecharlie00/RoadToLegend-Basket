# Informe 42 · Mascota 5.6 y retos de equipamiento (calco del fútbol)

Se analizaron `pets.js`, `pet-sim.js`, `pet-items.js`, `pet-world.js`, `pet-props.js`, `pet-audio.js`, `look56.js`, `ui-gear.js` y `gx-chal.js` de *Camino a la Leyenda*. El aspecto (look56: piel, pelo, barba, celebración; todo lo que se lleva puesto es equipamiento) y el vestidor ya estaban calcados. Faltaban la mascota 5.6 y los retos que desbloquean equipamiento.

## Mascota (src/domain/pet.js, src/render/petvox.js, src/platform/petaudio.js)
- **Tiempo real:** seis necesidades que bajan por horas. Tope de 72 h, suelo en ausencias largas, reloj atrasado sin efecto. Duerme de noche o agotada y te echa de menos si pasas más de 20 h sin verla. Ya no hay «3 cuidados por semana».
- **Personalidad y gustos** de la semilla: zona de caricia favorita y odiada (6 zonas), juguete y comida favoritos, estilo que le encanta y que le fastidia (7 etiquetas). Se descubren jugando y aparecen en la Ficha.
- **Vínculo con rendimientos decrecientes** en el día.
- **Trucos con dominio (19):** básicos, de baloncesto y especiales por vínculo. Pides el truco y lo premias a tiempo (3 s, caricia o chuche). Se necesita práctica en días distintos y lo no practicado se olvida un poco, con un suelo. Racha de fallos que ayuda en silencio.
- **Accesorios:** 58 en 8 huecos (se añaden espalda y cola), con rareza y etiquetas. Escaparate diario de 6 piezas que se pagan con estilo. Reacción ❤️/😒 al probarlas. Premios por concursos y por la carrera (anillo, MVP, All-Star).
- **Decoración de su rincón:** cama, comederos, canasta, póster, alfombra… y trofeos de concurso, visibles en el modelo vóxel.
- **Paseos:** 4 rutas que se abren paseando, 2,5 h de descanso y sucesos (chuches, dinero, accesorio, fans, charcos que manchan).
- **Concursos de estilo** (tema del día) **o de trucos** (sus 3 mejores). Inscripción, 5 rivales, 20 h de espera y premios por categoría.
- **Interfaz sin cifras:** estado en palabras, corazones de vínculo, seis pestañas (Casa, Trucos, Salir, Vestidor, Tienda, Ficha) y premio flotante sobre la barra inferior.
- **Vóxel:** sueño (ojos cerrados y zetas), barro, brillo, corazones al acertar en sus gustos, piezas de espalda/cola/patas y decoración.
- **Sonidos sintetizados** con voz por especie y volumen propio.
- **Respuesta inmediata:** la acción se aplica en la página con la misma lógica del motor y se guarda diferida (1,5 s, o al pasar a segundo plano).
- **Partidas antiguas:** se migran sin perder nombre, vínculo, accesorios ni trucos (aprendidos → dominados).

## Retos (src/domain/gear.js, vestidor)
18 retos (14 de jugador y 4 de entrenador) que usan las cifras de la carrera: partidos, puntos, asistencias, rebotes, tapones, robos, victorias, fama, media, All-Star, MVP, títulos y temporadas.

Al superarlos:
- Dan 4 de material.
- Abren una pieza exclusiva en la tienda o regalan un accesorio raro a la mascota.
- Avisan en el buzón y en el vestidor.

Pruebas: unitarias de mascota y retos (`tests/phase12-pets-voxel.test.js`) y navegador (escenario «Pet»).
