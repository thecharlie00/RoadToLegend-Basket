# Informe 43 · Rendimiento y animaciones

Se midió con `tools/perf_probe.mjs` (360 px, Chromium sin GPU) y con perfiles de CPU por pantalla.

## Rendimiento

### Guardado
Antes, cada guardado calculaba la suma de control de la partida (≈1,1 MB) hasta cinco veces: al crear el sobre, al validarlo, al guardarlo, al revisar la copia anterior y al listar las ranuras.

Ahora:
- El sobre recién creado se marca como de confianza y no se vuelve a comprobar.
- La copia de seguridad de lo que escribimos nosotros mismos se hace sin volver a analizarla.
- La lista de partidas lee una ficha corta por ranura en vez de abrir cada partida.

`persistCareer`: 284 ms → 65–86 ms.

### Lienzos 3D
Cada repintado de pantalla destruía y volvía a crear los contextos WebGL (avatar, mascota, escena, directo, minijuegos, partido). Cada creación costaba 250–500 ms y dejaba un fotograma en negro. El del avatar ni siquiera se liberaba, así que se podía agotar el límite de contextos del navegador.

Ahora el `<canvas>` se conserva entre repintados (`keepCanvas`) y solo se libera al salir de su pantalla. En la prueba de 6 acciones de mascota, celebrar y cambiar de pestaña se crean 3 contextos, en vez de uno por repintado.

### Bucles de animación
Los modelos 3D usaban `setTimeout` a 11–25 fps, con saltos irregulares. Ahora usan `requestAnimationFrame`:
- Limitado a 30 fps (60 al celebrar).
- Una sola cadena por modelo.
- No dibuja si el lienzo está fuera de la vista.

### Estado «trabajando»
Antes cada toque repintaba toda la pantalla dos veces y los botones parpadeaban apagados. Ahora la barra de carga y los botones apagados solo aparecen si la acción tarda más de 160 ms.

### Brillos infinitos
El botón de tiro de los minijuegos y el premio de la mascota animaban `box-shadow`, que obliga a repintar en cada fotograma. Ahora usan un pseudoelemento con opacidad, que mueve solo el compositor.

## Animaciones
- **Mascota:** respira (más hondo dormida) y parpadea; salta y suelta corazones al acertar en sus gustos.
- **Mascota y dinero:** los premios y gastos de la mascota muestran la cifra flotante, como el resto del juego.
- **Movimiento reducido:** todo lo nuevo lo respeta (ajuste del juego y del sistema).

## Pendiente
Cada acción del motor sigue enviando la partida entera al worker: 35–60 ms en escritorio y más en móviles modestos. Mantener la partida dentro del worker sería la siguiente mejora grande.
