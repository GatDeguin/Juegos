# BRAVA · Segunda vuelta de pruebas

[Jugar en Punta Aguja](https://gatdeguin.github.io/Juegos/Brava.html) · [Biblioteca](https://gatdeguin.github.io/Juegos/)

El objetivo fue que se vea y se sienta cuándo los dedos rozan la ola. Las capturas muestran el mismo instante de una trayectoria controlada, nueve segundos después de empezar.

| Tercera persona | POV |
| --- | --- |
| ![Surfista dentro del tubo](tubo.jpg) | ![Roce de la mano y estela](pov.jpg) |

## Cambios comprobados

- La aproximación anterior del contacto fallaba al abrirse la ola. Ahora se busca la primera intersección con la pared que usa la malla. Se contrastan 32 puntos de ocho secciones con una tolerancia de 0,1 mm en la superficie matemática. El detalle visual del agua y la forma de los dedos siguen siendo aproximados.
- La altura de la muñeca modifica el alcance, la palma acompaña la inclinación de la pared y el roce deja espuma. Se ajustaron el puño, el equilibrio del cuerpo y la recepción. La pintura de la tabla se dibuja en cinco grupos en vez de cien.
- Un gesto sostenido de la mano izquierda alterna la cámara una vez hasta bajar la mano. Al interrumpirse el seguimiento se congela el avance y, si la pérdida continúa, se pausa. Se ensayaron una muestra atrasada, la salida del cuadro, el permiso denegado y el cambio a teclado.
- La repetición permite guardar una foto o el tramo de ocho segundos con mayor aumento de puntaje. El archivo contiene únicamente el lienzo del juego. La duración de la grabación en el navegador depende de la velocidad con que se renderiza.

## Resultados

En Chrome 159 sobre Windows, con una GeForce RTX 3060 Ti y un lienzo de 1280 × 720, se calentó la escena y se midieron tres series de 135 cuadros en cada versión. Tanto la referencia como la versión final dieron 16,7 ms de mediana y 16,8 ms en el percentil 95. Ningún cuadro de esas series superó 33,3 ms. Los doce cambios de vista de la versión final tardaron como máximo 16,8 ms por cuadro.

En la prueba con video sintético y MediaPipe en CPU, el percentil 95 desde que el juego recibió la pose hasta dibujar el cuadro fue de 16,3 ms en ambas versiones, web y autónoma. Quedan fuera de esa medición la captura física y la inferencia. Falta validar la comodidad de los gestos con una persona y una webcam real.

| Recorrido de 45 s | Mejor roce continuo | Líneas perfectas | Aéreos aterrizados |
| --- | ---: | ---: | ---: |
| Interior | 3,37 s | 3 | 3 |
| Corrección de rumbo | 0,70 s | 0 | 3 |
| Sin extender la mano | 0 s | 0 | 3 |

Los 2701 estados de la simulación, desde el inicio hasta la llegada, coincidieron al comparar una partida con cinco cambios de cámara y otra sin cambios.

## Reproducción local

Con las dependencias del repositorio y Google Chrome instalados, ejecutá los comandos desde la raíz.

```sh
node tools/build.mjs
node tools/test-brava.mjs
node tools/brava-rsi.mjs verificacion
node tools/test-menu.mjs
```

El último comando comprueba la biblioteca de doce juegos con tres estilos de menú, teclado, mando simulado y pantalla táctil. Para generar el clip de demostración de ocho segundos a 1080p y 30 fps, ejecutá `node tools/brava-clip.mjs` con FFmpeg disponible. La silueta de la esquina identifica la entrada simulada.
