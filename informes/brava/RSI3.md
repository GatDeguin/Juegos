# BRAVA · Agua y movimiento

[Jugar en Punta Aguja](https://gatdeguin.github.io/Juegos/Brava.html) · [Biblioteca](https://gatdeguin.github.io/Juegos/) · [Prueba anterior](RSI2.md)

Las dos columnas muestran la misma entrada de controles a los nueve segundos. La vista POV sigue la tabla desde arriba y deja ver las dos manos. En tercera persona, la cámara se aleja del labio cuando el surfista toma la línea exterior.

| Segunda vuelta | Tercera vuelta |
| --- | --- |
| ![Tubo anterior](tubo.jpg) | ![Tubo con cresta al trasluz y estela](tubo-rsi3.jpg) |
| ![POV anterior](pov.jpg) | ![POV con la mano derecha en el agua](pov-rsi3.jpg) |

![Giro de la tabla en el aire](aereo-rsi3.jpg)

## Qué cambió

- La cresta cambia de altura y se proyecta hacia delante antes de caer. El borde de la malla y las partículas comparten el perfil del labio. La luz del atardecer se refleja en la superficie y atraviesa las zonas delgadas de la ola.
- El oleaje bajo la proa y la cola determina la inclinación de la tabla. El giro genera un abanico de agua y la recepción levanta espuma en los dos bordes.
- El tronco se deforma entre cadera y hombros. Rodillas y codos se articulan con cinemática inversa. El surfista recoge las piernas en el aéreo, gira la tabla y amortigua la recepción.
- La portada de la biblioteca alterna dos tomas reales del juego al quedar seleccionada. La opción de movimiento reducido conserva la ilustración fija.

El agua es una superficie paramétrica con sombreado y partículas en tiempo real. La mano usa un punto de contacto aproximado. En algunas posturas se ve una pequeña separación entre los dedos y el agua.

## Pruebas

La comparación de movimiento a 60 pasos por segundo detectó dos saltos en las versiones intermedias. En la trayectoria interior la mano avanzaba hasta 40,1 cm en un solo paso y la tabla giraba de golpe 20,4° al llegar al borde derecho. Al limitar la velocidad de extensión y amortiguar el rumbo, los máximos quedaron en 14,1 cm y 6,1° en esa trayectoria. El mayor avance de mano en los tres recorridos fue de 14,5 cm. El recorrido interior completó las tres líneas perfectas. Los tres recorridos terminaron con tres aterrizajes, y los 2701 estados coincidieron con y sin cambios de cámara.

En Chrome 159, Windows, GeForce RTX 3060 Ti, a 1280 × 720, cada medición usó 45 cuadros de calentamiento y tres series de 135 cuadros. La referencia y la versión final registraron una mediana de 16,7 ms y un percentil 95 de 16,8 ms en las tres series, sin cuadros por encima de 33,3 ms. Se descartó una segunda pasada de render para reflejar al personaje porque en una serie el percentil 95 subió a 33,4 ms.

Con MediaPipe y video simulado, la segunda medición web registró entre 16,9 y 17,3 ms en el percentil 95 de tiempo de cuadro. Desde la recepción de la pose hasta dibujarla, el percentil 95 fue de 16,8 ms en esa medición y de 93,3 ms en la primera, con otras pruebas corriendo. Esas cifras excluyen la captura del sensor y la inferencia. Falta medir con una webcam física.

## Reproducir

Usá Chrome con WebGL 2 y las dependencias instaladas. El último comando requiere FFmpeg y produce una toma de doce segundos a 1080p con control de pose simulado.

```sh
node tools/build.mjs
node tools/test-brava-agua.mjs
node tools/test-brava.mjs
node tools/brava-rsi.mjs control
node tools/test-menu.mjs
node tools/brava-clip.mjs --ola
```

Para regenerar las dos vistas de la portada usá `node tools/brava-rsi.mjs control --portadas` y volvé a compilar la biblioteca.
