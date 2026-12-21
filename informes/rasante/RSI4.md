# RASANTE · Hielo, velocidad y control de hombros

[Jugar](https://gatdeguin.github.io/Juegos/Rasante.html) · [Volver a la biblioteca](https://gatdeguin.github.io/Juegos/) · [Ciclo anterior](RSI3.md)

Para probar los cambios, entrá al **Ojo de Hielo**. Alineá los hombros con la guía punteada y mantené cada postura hasta que la barra se complete. Probá un giro corto y volvé al centro. Si cambiás de posición, elegí **P → Recalibrar** para conservar el vuelo. Para reducir el movimiento, activá **Horizonte fijo** en la pausa.

## El mismo instante en el arco

| Versión anterior | Tercera persona | POV |
| --- | --- | --- |
| [![Arco original](antes-rsi4.jpg)](antes-rsi4.jpg) | [![Aristas de hielo y roca húmeda](arco-rsi4.jpg)](arco-rsi4.jpg) | [![Vista desde el casco](casco-rsi4.jpg)](casco-rsi4.jpg) |

Las capturas usan el mismo estado de vuelo a 1.652 m. El hielo filtra la luz en las grietas y la roca refleja el amanecer. El primer ensayo iluminaba demasiado el fondo de la grieta. Al concentrar el brillo en las aristas altas se recuperó la sombra bajo el piloto. Las costuras siguen la deformación del traje al girar y recoger los brazos.

[![Reflejo del traje sobre el espejo de hielo](espejo-rsi4.jpg)](espejo-rsi4.jpg)

La velocidad del piloto determina el ángulo de cámara, el desplazamiento de las partículas y el desenfoque de las texturas cercanas en la periferia. El sonido, cuando se activa, sigue el lado de la pared y cambia al aproximarse y alejarse. Se mantuvieron la física a 120 Hz, las colisiones y los récords. La opción de movimiento reducido del sistema también limita los efectos.

## Pruebas del control

Las siguientes mediciones usan posturas sintéticas. La inversión del traje se mide desde la entrada del contragiro hasta que el alabeo cruza el centro. Incluye la inercia simulada del traje. La tasa de entrada es de 30 Hz.

| Caso | Antes | Ahora |
| --- | ---: | ---: |
| Calibración sin manos con 5° a cada lado | Incompleta | Completa |
| Invertir de +17° a −17° | 141,7 ms | 125 ms |
| Giro provocado por una lectura aislada de 28° desde el centro | 47 % | 16 % |
| Picada provocada por una única lectura con manos recogidas | 33 % | 0 % |

El control toma la mediana de cada postura, limita los saltos desde el centro y exige dos lecturas consecutivas para iniciar la picada. La prueba de recorrido completó los 4 km sin choques por el arco y por el exterior, con 5° y 17°, ruido angular y 200 ms de demora añadida. En otra pasada con teclado automatizado, Chrome completó el valle en 77,90 s a una máxima de 227 km/h.

## Fluidez y límites

GeForce RTX 3060 Ti, 1280 × 720 efectivos, calidad alta, vista de seguimiento y casco, fantasma activo e interfaz oculta. Tres pares de pasadas alternadas en Chrome 159 mantuvieron 60 fps con y sin seguimiento. Edge 159 también sostuvo 60 fps. Un pico de latencia del detector en una de las primeras pasadas motivó una prueba continua y el descarte de lecturas antiguas.

En la prueba continua se repitió seis veces la misma trayectoria con MediaPipe y video sintético. La latencia de la tabla va desde el envío del cuadro al detector hasta el render que consume la lectura.

| Chrome 159 | Antes | Ahora |
| --- | ---: | ---: |
| Mediana / percentil 95 de los intervalos de render | 16,7 / 16,8 ms | 16,7 / 16,8 ms |
| Mediana / percentil 95 de latencia del detector al render | 36,2 / 37,2 ms | 35,9 / 52,5 ms |
| Lecturas por segundo | 29,7 | 28,8 |
| Mayor intervalo entre lecturas | 50,1 ms | 66,8 ms |

La cola de latencia empeoró en esta comparación. La mejora del contragiro se midió por separado. Queda pendiente medir el tiempo desde el gesto físico hasta la pantalla con una persona frente a una cámara real. La prueba de visión usa tres imágenes generadas y un cuadro negro para verificar calibración, giro, pérdida de señal, recuperación, recalibración, vista previa oculta y cierre de la cámara.

## Repetir las pruebas

```sh
node tools/rasante.mjs
node tools/test-rasante-turn.mjs
node tools/test-rasante-vision.mjs --web
node tools/test-rasante-light.mjs
node tools/test-rasante-framing.mjs
node tools/test-rasante-vuelo.mjs
node tools/test-rasante-rematch.mjs --video
node tools/bench-rasante.mjs --ghost --continuous
node tools/rasante-clip.mjs --rsi4
```

Para comparar con la revisión `f18620e`, compilala en otro directorio y copiá su archivo autónomo a `qa/rasante/rsi4/base.html`. Usá `--before` en la prueba de iluminación y la variable `RASANTE_BUILD` en la de rendimiento. El clip MP4 de 12 segundos se genera en `qa/rasante/rsi4/` a partir de la [partida de teclado](teclas.json), sin imagen de cámara.
