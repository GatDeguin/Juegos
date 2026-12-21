# Pulso Boxing · Alcance y calibración de Boxeo 3D

21 de diciembre de 2026 · [Jugar](https://gatdeguin.github.io/Juegos/Pulso.html) · [Descargar](https://github.com/GatDeguin/Juegos/releases/tag/pulso-alcance) · [Versión anterior](https://github.com/GatDeguin/Juegos/commit/054dbbcd16fa4db6528317e970b5f6fb53e93059)

![El mismo recto de derecha antes y después](comparacion.jpg)

## Cómo probarlo

1. Abrí **Webcam** con **Boxeo 3D**. Permití el video y ponete de frente, con cabeza, hombros, codos y puños a la vista. Quedate en guardia mientras se calibra.
2. Cuando aparezca **Seguimiento 3D listo**, adelantá una mano y recogela. Repetí con la otra. Las dos barras debajo del video indican la extensión estimada desde cada hombro. El dorado indica mucha extensión. El contacto depende de la distancia, la trayectoria y la guardia del rival.
3. Entrá en **Sparring**. Buscá un hueco con un recto y después probá a otra altura. Fijate en el pulgar y el giro del antebrazo. Para cubrirte, interponé el guante o el antebrazo. Hacé movimientos cortos y dejá espacio libre alrededor.
4. Si cambiás de posición o de distancia, elegí **Recalibrar**. Para volver al control por zonas, seleccioná **Usar círculos**. Con **Apagar cámara** volvés al modo manual.

[Calibración](calibracion.jpg) · [Vista vertical](vertical.jpg) · [Guardia](guardia.jpg) · [Recto en primera persona](recto.jpg) · [Bloqueo](bloqueo.jpg)

## Qué fallaba y cómo se corrigió

| Problema | Cambio y comprobación |
| --- | --- |
| Al cubrir la cara, algunas estimaciones invertían el orden de los hombros y ubicaban el guante detrás del torso. | Se conserva la referencia del torso durante una oclusión breve y se corrige la inversión del conjunto. Un cruce de muñecas por sí solo conserva la identidad de las manos. |
| Un giro podía parecer un paso hacia atrás. | Se contrasta el ancho de los hombros con la longitud proyectada del torso cuando se ven las caderas. |
| La profundidad se comprimía durante un recto hacia el lente. | Se combinan las coordenadas de MediaPipe, el acortamiento aparente de los segmentos del brazo y el movimiento de una pequeña región alrededor de cada puño. Se usa la postura inicial como referencia. |
| Se perdía el brazo completo al ocultarse el codo. | La cinemática inversa calcula el codo con la muñeca visible. Se toleran hasta 90 ms de pérdida de un puño. Una interrupción general prolongada reinicia el cálculo de velocidad. |
| El guante se retiraba o marcaba un fallo antes de llegar. | Se limita el salto de una muestra, se exige una retirada para cerrar un fallo y se comparan las trayectorias de ambos cuerpos durante el mismo intervalo. Al bloquear, el brazo vuelve a flexionarse en el punto de contacto. |
| Pulgares invertidos y rotación distinta según el punto de vista. | Cada mano se define en el espacio del boxeador. La muñeca sigue el antebrazo y el dorso gira al extenderse. El mismo cálculo se usa en primera persona y tribuna. |
| La cámara aprendía las zonas clásicas incluso en 3D. | Se separaron los modos. En 3D se comprueban la postura y ambos brazos, se ocultan botones de ataque, defensa y teclas, y se recupera la opción de jugar cuando vuelve el seguimiento. |

La [documentación de Pose Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Web) describe las coordenadas de imagen y las coordenadas tridimensionales relativas a las caderas. El alcance sigue siendo una estimación monocular. El brazo virtual usa 32,6 cm para la parte superior y 39,1 cm del codo al centro del guante, con límites de flexión y extensión. Son proporciones del avatar. La rotación de la muñeca es inferida. El seguimiento local no guarda el video del jugador.

## Evidencia y pruebas

Se animó un [boxeador de prueba](entrada-sintetica.jpg) en WebGL. Se procesaron siete secuencias de 64 imágenes de 640 × 480 con el detector de postura del proyecto. La [prueba de alcance](../../../tools/test-pulso-reach.mjs) reproduce los puntos y el movimiento estimado, con un blanco abierto reiniciado para cada mano. Los datos de prueba son sintéticos. Se usaron para ajustar y volver a comprobar el modelo, por lo que no miden la precisión con personas reales.

| Movimiento | Anterior | Actual |
| --- | --- | --- |
| 10 rectos altos en 5 encuadres | 0 contactos | 10 contactos en la cabeza |
| 2 golpes bajos | 1 bloqueo y 1 sin contacto | 1 al cuerpo y 1 al guante |
| 2 movimientos de alcance corto | 0 contactos | 0 contactos |

Los videos reproducen las mismas entradas en ambas versiones, cuadro por cuadro, a velocidad reducida y sin audio. Se comprobaron 63 cuadros de 1604 × 494 en cada uno.

- [Recto de derecha](derecha.webm)
- [Recto de izquierda desde tribuna](izquierda.webm)
- [Golpe bajo](cuerpo.webm)

También se probó una serie sin reiniciar el blanco entre manos. La primera conectó y la segunda encontró la guardia. En la versión anterior ambas se perdían. Se descartó una primera estimación que adelantaba las dos manos al ocultarse la cara y otra que convertía un cierre de guardia en un recto.

### Verificación reproducible

- `node tools/test-pulso-reach.mjs` verifica la identidad de cada mano, la longitud articular, los pulgares, el seguimiento parcial y las 14 trayectorias.
- `node tools/test-boxeo.mjs --duel --tracked` verifica seis ataques, defensa, esquiva y entradas a 12, 20, 30, 60 y 120 Hz. La reproducción con teclado y 3D coincidió a 30, 60 y 120 Hz. También se probaron las variantes anteriores.
- `node tools/test-pulso-calibration.mjs` y `node tools/test-pulso-ring.mjs` se probaron en Chrome con video simulado, web local y HTML autónomo. Se comprobaron permiso denegado, reintento, pérdida y recuperación, cierre del dispositivo, cambio de controles, combate y bolsa. El ensayo de colisiones del navegador inyecta movimientos normalizados después de calibrar.
- Pasaron también `test-bolsa.mjs`, `test-pulso-impact.mjs`, `test-pulso-duel.mjs` y `test-hands.mjs`. En el ZIP se verificaron la integridad y la igualdad con la biblioteca anterior salvo Pulso.html.

## Rendimiento y límites

En Chrome, 1280 × 720, GeForce RTX 3060 Ti, vista de tribuna, se alternaron tres pasadas de al menos 20 segundos por versión. Cada una tuvo 3,6 segundos de calentamiento con la misma serie de posiciones de MediaPipe. Se midieron los intervalos entre cuadros. Las cifras representan la mediana entre las tres pasadas y el peor cuadro registrado.

| Versión | FPS | p50 en ms | p95 en ms | p99 en ms | Máximo en ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 054dbbc | 60,00 | 16,7 | 17,9 | 20,1 | 25,8 |
| Alcance 3D | 60,00 | 16,7 | 17,4 | 21,1 | 26,0 |

[Registro de cuadros](mediciones.jsonl). Se usó un ejercicio con la guardia activa para medir fluidez. La repetición alta quedó bloqueada en ese ejercicio. En una comprobación aparte se registraron cuatro ataques altos y cuatro bloqueos del rival. Esta medición incluye la reconstrucción a partir de puntos ya detectados y el dibujo del juego. No mide el tiempo de captura, la inferencia de MediaPipe ni el análisis de píxeles.

No hubo una prueba con una persona frente a una webcam física. Una sola vista puede confundir un puño tapado con una retirada. La próxima prueba recomendada es contrastar golpes cortos y largos de varias personas con una vista lateral sincronizada, midiendo por separado el error de extensión y el tiempo entre la imagen y el contacto.

El HTML web, el autónomo y el ZIP se generaron desde las fuentes de este ciclo. La biblioteca descargable conserva los demás juegos.
