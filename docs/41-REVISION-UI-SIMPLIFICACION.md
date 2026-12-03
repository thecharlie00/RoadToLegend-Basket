# 41 · Revisión de interfaz y simplificación (punto de vista de diseño UI)

Fecha: noviembre de 2026. Revisión de todo el juego a 360 px en modo jugador y entrenador.

**Cómo se hizo:**
- Una auditoría automática (`tools/ui_audit.mjs`) recorre cada pantalla, mide su carga (altura, tarjetas, botones, textos pequeños, objetivos táctiles, desbordes) y pulsa cada botón, anotando los errores.
- `tools/ui_shots.mjs` hace capturas puntuales.
- Las ayudas de la batería del navegador se comparten en `tools/smoke-helpers.mjs`.

## Principios aplicados

1. **Una pantalla, una idea.** Arriba lo que pide acción; lo demás, a un toque.
2. **Índices en lugar de muros de tarjetas.** YO pasa de 24 tarjetas (más de 11.000 px con todo abierto) a una ficha y un índice.
3. **Un único desplegable de «más»** por pantalla, con un título claro.
4. **Listas legibles en móvil** en lugar de tablas de 7 columnas que partían los nombres letra a letra.
5. **Errores en lenguaje de persona**, nunca mensajes técnicos del motor.
6. **Volver siempre en el mismo sitio**, grande (44 px) y con el nombre de a dónde vuelves.
7. **Las herramientas internas fuera del menú principal** (Laboratorio y censo de ligas, en Ajustes › Avanzado).

## Cambios por pantalla

| Pantalla | Antes | Ahora |
|---|---|---|
| **YO (jugador)** | 24 tarjetas y 12 desplegables, unos 11.200 px con todo abierto | Tu ficha (con «Celebrar»), el Vestidor con sus iconos y un índice: Talentos, Estadísticas, Entrenar, Vida fuera de la pista, Trofeos y Aspecto. 886 px |
| **YO (entrenador)** | 19 tarjetas, unos 7.000 px; plantilla en una tabla ilegible | Ficha compacta, Vestidor, plantilla como lista (★ para el quinteto, media, edad, moral y carga), táctica e índice. Unos 2.100 px |
| **Estadísticas** (nueva) | Repartidas por YO | Temporada, atributos con su explicación, partido a partido en lista, mapa de tiro y progresión |
| **Entrenar** (nueva) | Prácticas y minijuegos mezclados | Minijuegos primero (dificultad en una fila); prácticas en un desplegable |
| **Vida fuera de la pista** (nueva) | Repartida por YO | Agente, patrocinador, fama, familia, mascota y prensa |
| **Trofeos** (nueva) | Al fondo de YO | Pantalla propia |
| **INICIO** | 12 o más tarjetas visibles (crónica, foco, pretemporada, movimiento firma, temporada con 5 medidores, familia, informe del rival, redes…) | Qué pasa ahora, lo que pide acción (resultado de tu decisión, resumen, playoffs, ofertas), próximo partido, último partido y guía. Todo lo demás, en «Novedades y más» |
| **Botón Jugar** | «JUGAR vs NOMBRE MUY LARGO» que no cabía y se desplazaba | «Jugar ▶» con el rival en una segunda línea |
| **LIGA** | Clasificación, carrera por los premios, resultados, épocas, noticias del mundo, cambiar de liga y pedir traspaso, todo abierto | Clasificación, carrera por los premios, resultados, rival, copa y premios; lo demás en «Cambiar de club y otras ligas» |
| **MÁS** | 15 mosaicos, con duplicados de YO y herramientas internas | 10: sin Vestidor ni Aspecto (están en YO), sin Laboratorio ni el censo de ligas (en Ajustes › Avanzado) |
| **Tienda** | Más de 8.000 px con todas las piezas en fila | Ofertas de la semana y catálogo plegado por ranuras («2 de 6 tuyas»); la explicación y la ropa de estilo, plegadas |
| **Talentos** | 6 árboles abiertos, más de 4.300 px | Árboles plegados con sus puntos; se abre el que interesa |
| **Editor** | Un «Guardar» por cada club (18 botones) | Un único «Guardar cambios» fijo abajo |
| **Mascota** | 11 fichas con precios cortados | Solo nombres; detalle de la elegida debajo; exóticas plegadas |

## Fallos arreglados

- **Noticias con variables sin rellenar:** se veía «Torneo de verano: {place}.º puesto».
- **Desplegables:** se recordaban por posición, así que abrir uno en una pantalla abría el que ocupaba el mismo sitio en otra. Ahora se recuerdan por pantalla y título.
- **Partido a partido:** la columna del rival se partía letra a letra.
- **Directiva:** mostraba «70.19999999999999» (decimales sin redondear).
- **Plantilla del entrenador:** la tabla partía nombres y cabeceras («P O S», «Me di a»).
- **Contrato:** decía «1 años» y «€/$». Ahora: «Contrato: 277.251 € al año · 1 temporada».
- **Errores técnicos en inglés** («Error: not enough style», «Error: empty save»). Ahora hay 42 mensajes traducidos a 5 idiomas y un mensaje genérico para el resto.
- **Ropa de estilo:** se podía pulsar «Comprar» sin estilo suficiente; ahora el botón sale desactivado.
- **Importar partida:** «Previsualizar» sin texto pegado daba un error; ahora explica qué hacer.
- **Volver:** Talentos y Vestidor no tenían botón; y desde Laboratorio, Tienda o los minijuegos se volvía a MÁS en lugar de a su pantalla de origen. Ahora cada pantalla vuelve a la suya, también con el botón atrás del móvil.
- **Selectores de país y liga** que se salían de la tarjeta.
- **Pie de MÁS:** «Clasificació-n» partido en dos líneas.

## Pendiente (siguiente tanda)

- Cambiar el aspecto o la ropa tarda unos 2 s. No viene del motor (el resumen se calcula en 2 ms), sino de enviar el estado completo (unos 1,1 MB) al trabajador y guardarlo en cada toque. Habría que guardar por lotes o enviar solo los cambios.
- Momentos históricos: un icono por década en lugar de la misma bola en cada fila.
