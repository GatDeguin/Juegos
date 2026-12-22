# RASANTE · RSI 7

[Jugar en el navegador](https://gatdeguin.github.io/Juegos/Rasante.html) · [Abrir la biblioteca](https://gatdeguin.github.io/Juegos/) · [Descargar el juego, el video de 12 s y el comparador de nueve escenas](https://github.com/GatDeguin/Juegos/releases/tag/rasante-rsi7)

## Ojo de Hielo

A los 1.652 m del vuelo se ve la aguja iluminada por el hueco del arco. Ambas imágenes salen de WebGL con idéntica trayectoria, semilla, resolución y cámara. La referencia es la compilación local de [RSI 6](RSI6.md). La comparación separa los cambios de esta vuelta de los que ya existían antes de publicar.

| Antes | Ahora |
|---|---|
| ![RSI 6 en tercera persona](antes-rsi7.jpg) | ![RSI 7 en tercera persona](arco-rsi7.jpg) |

![Paso por el arco desde el casco](casco-rsi7.jpg)

## Qué cambió en el vuelo

- Las montañas del fondo cortaban el barranco en la segunda caída. Ahora ceden espacio a los acantilados próximos. Las orillas tienen depósitos de roca y la espuma se desplaza sobre un cauce fijo.
- En la nieve y en los pasos de roca se distinguía poco el relieve a la altura de los brazos. Una textura de pendientes y concavidades calculada al iniciar da volumen a los estratos. La luz cálida atraviesa las zonas del glaciar orientadas hacia arriba.
- La primera prueba de sombras marcó aristas detrás de la cascada. El oscurecimiento de contacto se atenúa entre 5 y 19 m. El resplandor de las altas luces se filtra a un sexto del ancho y del alto antes del mapeo de tonos. La calidad ligera evita esos pasos.
- La biblioteca alterna dos vistas capturadas a los 1.650,08 m. La preferencia de movimiento reducido mantiene la portada fija.

## Equipo y postura

Blender 5.3 generó una carcasa con visor y bisagras, un contenedor con correas y hebillas, y un guante con protecciones y puño. El control de las tres piezas en su posición de montaje registró cero objetos sueltos y cero piezas fuera de su volumen. El exportador descarta seis triángulos que pierden su superficie al redondear posiciones a 0,1 mm.

| Pieza | Triángulos en Blender | Triángulos por malla en el juego |
|---|---:|---:|
| Casco y visor | 4.696 | 4.691 |
| Contenedor | 3.856 | 3.856 |
| Guante compartido | 4.732 | 4.731 |

El movimiento de los dedos depende del giro, la apertura de los brazos y el despliegue. La simulación de vuelo conserva sus pasos de 1/120 s. La medición de proximidad usa la envolvente del traje y no sigue cada falange.

![Doce vistas de la órbita del equipo](equipo-rsi7.jpg)

Dos evaluaciones visuales independientes con agentes dieron 8/10 al conjunto final en su contexto de juego web. Se siguen percibiendo dedos agrupados, una mentonera angulosa y poca separación entre mochila y casco en algunas vistas traseras. Las puntuaciones son orientativas. No hubo una prueba con observadores humanos frente a filmaciones reales.

## Verificación


- El recorrido de 4 km y el tramo de 780 m pasan por dentro y por fuera del arco con cero choques en la trayectoria de control. También se reprodujeron 16 recorridos con demoras de reacción de hasta 300 ms.
- Se revisaron 18 encuadres fijos, 18 instantes de la apertura, 15 del salto y una órbita de 48 vistas. El cambio de cámara conservó la postura de los dedos. En 24 puntos la desviación normalizada máxima del punto de fuga fue 0,00230. En la prueba de exposición, como máximo el 0,114 % de los píxeles superó una luminancia de 250 sobre 255.
- En el segundo barranco, bajo las botas, se mide la mediana de la desviación estándar del canal verde en bloques de 8 × 8 píxeles. Subió de 2,61 a 8,47. Este control detecta si reaparece la zona plana. Por sí solo no mide el realismo.
- Una prueba de cadencia reprodujo la pérdida del cuadro de 166 ms cuando el de 133 ms se enviaba a los 152 ms. Se corrigió el límite de frecuencia tomando la marca de captura. Si se acumulan varias imágenes, se usa la más reciente y se omiten las que ya superan los 190 ms.
- La inferencia de pose utilizó un flujo local de prueba. Pasaron 230 envíos directos en la versión web y 323 por ImageBitmap en la versión portátil, además de la pérdida de señal, el regreso al centro, la recalibración y el cierre de la cámara. No se probó una webcam física.

![Vuelo a 360 píxeles de ancho por toma](tomas-rsi7.jpg)

## Rendimiento

El banco alterna tres pasadas de cada versión a 1280 × 720, calidad alta, con un rival fantasma. Cada pasada incluye una serie sin seguimiento y otra con un flujo simulado de 30 Hz. Se midió en Chrome 159 y una GeForce RTX 3060 Ti. La demora va desde la muestra de video hasta el envío de la imagen del juego al motor. Quedan fuera la cámara física, la exposición y la pantalla.

Antes de corregir la cadencia, la mediana de las tres pasadas con seguimiento bajó de 19,4 a 16,7 lecturas por segundo. La mediana de las demoras centrales pasó de 71,8 a 87,4 ms. La carga varió entre pasadas. Esos resultados motivaron una nueva prueba de la cola y otra comparación completa.


La tabla compara la referencia A y la versión corregida B. Los tiempos de cuadro y de pose de las últimas cuatro columnas corresponden a la serie con seguimiento.

| Pasada | FPS sin pose | FPS con pose | Cuadro p95 (ms) | Poses/s | Demora p50 (ms) | Demora p95 (ms) |
|---|---:|---:|---:|---:|---:|---:|
| A1 | 60 | 59 | 16,8 | 10,4 | 104,2 | 144,3 |
| B1 | 56,5 | 60 | 16,8 | 12,2 | 94,1 | 154,3 |
| A2 | 57,2 | 59,7 | 16,9 | 5,8 | 106,5 | 186,2 |
| B2 | 59,7 | 60 | 16,8 | 14,9 | 88,9 | 156,1 |
| A3 | 58 | 60 | 16,9 | 13,5 | 90,8 | 141,4 |
| B3 | 55,8 | 60 | 16,8 | 12,7 | 90,2 | 155,2 |

Las medianas de las pasadas con seguimiento fueron 59,7 y 60 fps. La frecuencia de pose fue de 10,4 y 12,7 lecturas/s y las demoras centrales fueron 104,2 y 90,2 ms. El equipo comparte recursos con otros procesos. La dispersión entre pasadas impide atribuir esos cambios de tiempo exclusivamente al código.

## Cómo repetirlo

1. La geometría ya está incluida. Para regenerarla con Blender 5.3 ejecutá `blender -b --factory-startup --python-exit-code 1 -P tools/rasante-blender/build.py`. Genera las mallas y una escena editable en `.work/rasante/blender/RASANTE.blend`.
2. Antes de hacer cambios ejecutá `node tools/rasante-rsi.mjs --baseline prueba8`. Cada referencia necesita un nombre nuevo. Después, `node tools/rasante-rsi.mjs --compare prueba8` alterna las mediciones y genera el comparador.
3. Usá `node tools/rasante.mjs` para generar las dos ediciones, `node tools/rasante-portada.mjs` para las vistas de biblioteca y `node tools/test-menu.mjs` para recorrer los enlaces. El clip se obtiene con `node tools/rasante-clip.mjs --tour --sound`.
