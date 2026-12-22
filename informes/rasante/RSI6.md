# RASANTE · RSI 6

## Qué se comparó

La referencia es la compilación local que ya incluía el salto desde La Aguja y la cordillera 3D, posterior a RSI 5. Para comparar se usaron la misma semilla, el mismo piloto y la misma trayectoria. Todas las imágenes salen del juego en WebGL.

| Antes | Ahora |
|---|---|
| ![Entrada al arco anterior](antes-rsi6.jpg) | ![Arco de la nueva versión](arco-rsi6.jpg) |

[El mismo instante desde el casco](casco-rsi6.jpg)

![Secuencia reducida del vuelo](tomas-rsi6.jpg)

## Decisiones por vuelta

| Qué se veía | Cambio probado | Qué se conservó |
|---|---|---|
| La entrada al glaciar parecía un túnel liso. | Aumentar el relieve lejos de la línea de vuelo. | Crestas talladas por capas y una cornisa sobre las dos rutas. Se corrigió la junta del arco y se prolongó el apoyo derecho hasta el fondo. |
| Las primeras grietas brillaban aun en las sombras. | Separar hielo profundo, escarcha y fisuras. | Un mapa generado con semilla fija, con fracturas más suaves en la sombra y pequeñas burbujas. |
| El agua lateral parecía una franja estática. | Relacionar el tiempo de caída con la raíz de la distancia vertical. | Láminas con turbulencia y gotas que se separan. En Las Lengas los rápidos siguen el relieve del suelo. |
| Se confundían las manos y el borde del traje. | Separar dedos, nudillos y muñeca. | Guantes y costuras con relieve, tensión de las celdas y una posición de seguimiento más alta. |
| Los bordes se veían igual al acelerar. | Calcular la exposición según la profundidad y la velocidad proyectada. | En alta se usa un paso HDR si la GPU lo admite. El centro de la trayectoria y el cuerpo cercano quedan protegidos. En baja se omite esta pasada. El modo estable y la preferencia de movimiento reducido eliminan el barrido. |
| Los FPS ocultaban una demora del seguimiento. | Comparar lecturas y tiempo hasta el render en seis pasadas alternadas. | En navegadores compatibles se transfiere el cuadro de video al detector local. Si falla, se vuelve a ImageBitmap. Se conserva la hora del cuadro y se descartan instrucciones vencidas. |

## Pruebas de juego

- Un vuelo de 4 km en Chrome con teclado automatizado terminó en 77,875 s, con 227 km/h de máxima, 184 m de racha rasante y sin choques. La partida de teclado de referencia mantuvo el paso interior y los 34,35 cm de margen mínimo.
- Las cuatro trayectorias deterministas, las dos líneas de 4 km con poses simuladas a 5° y 17° y los 16 ensayos de la guía con demoras de 0 a 300 ms completaron el recorrido.
- Se compararon 18 vistas, 15 momentos o ángulos del despegue y 18 instantes de la apertura. En 24 puntos adicionales de ambas rutas, el mayor desplazamiento del horizonte al cambiar de cámara fue 0,00230 en coordenadas normalizadas. El peor error medio de repetición fue 0,00012 por canal en una escala de 0 a 255.
- Pasaron la calibración con MediaPipe, la pérdida y recuperación de señal, el cambio a teclado con apagado de cámara, la revancha, la órbita y la exportación. Las poses provinieron de tres imágenes generadas. Falta validar la respuesta de extremo a extremo con una persona y una webcam real.
- El montaje local de 12 segundos usa la trayectoria de la simulación y el audio sintetizado del juego. Se verificaron el MP4 a 1280 × 720, la decodificación de dos canales de audio y una vista previa muda de 360 píxeles de ancho.

## Cómo repetir el ciclo

Desde la raíz del proyecto, elegí un nombre nuevo y congelá la compilación antes de editar.

```sh
node tools/rasante-rsi.mjs --baseline ciclo7
```

Después de cada hipótesis, ejecutá la comparación completa.

```sh
node tools/rasante-rsi.mjs --compare ciclo7
```

Las variantes `--visual` y `--performance` permiten repetir solo una parte. El comparador interactivo se crea en `informes/rasante/` y las mediciones quedan en `qa/rasante/ciclo7/`. El modo de rendimiento alterna la referencia y el candidato tres veces. En cada pasada mide primero sin seguimiento y después con seguimiento. Devuelve un error si la mediana con seguimiento pierde más del 5 % de FPS o del 10 % de lecturas, o si suben más de un 12 % el tiempo de cuadro p95 o de un 20 % la demora mediana.

La revisión visual sigue siendo humana. Compará el arco al derecho y por fuera, sin indicadores y a tamaño de celular. Revisá los cortes al casco, los reflejos y las manos. Para juzgar si se confunde con una filmación, haría falta una prueba a ciegas con tomas reales comparables y observadores independientes. Las mediciones de rendimiento y continuidad no acreditan esa equivalencia.

Para generar otro montaje con audio, ejecutá `node tools/rasante-clip.mjs --tour --sound`. El archivo de revisión queda en `qa/rasante/rsi6/Rasante.mp4`.

## Rendimiento medido

Chrome 159 en Windows con GeForce RTX 3060 Ti, 1280 × 720, calidad alta y rival visible. El banco recorre muestras fijas del Ojo de Hielo después del calentamiento. La tabla recoge las pasadas con seguimiento de pose a partir de video simulado de 30 Hz. Cada medición tiene una pasada adicional sin seguimiento, a 60 fps en los seis casos.

| Pasada | FPS | Cuadro p95 en ms | Pose por segundo | Demora mediana en ms | Demora p95 en ms |
|---|---:|---:|---:|---:|---:|
| Base 1 | 60 | 16,8 | 18,8 | 55,1 | 92,9 |
| Nueva 1 | 60 | 16,8 | 27,9 | 55,7 | 87,2 |
| Base 2 | 60 | 16,8 | 21,2 | 55,2 | 57,8 |
| Nueva 2 | 60 | 16,8 | 30,0 | 55,7 | 72,5 |
| Base 3 | 59,2 | 16,8 | 19,6 | 55,7 | 77,1 |
| Nueva 3 | 60 | 16,8 | 24,4 | 69,0 | 103,4 |

La mediana de lecturas por segundo de las tres pasadas subió de 19,6 a 27,9. La mediana de las demoras centrales pasó de 55,2 a 55,7 ms. Son tiempos desde la marca de la muestra hasta el envío del cuadro al motor. La nueva versión conserva la marca de llegada si hay una muestra en espera y puede incluir ese tiempo en la demora. El percentil 95 empeoró en dos pares. La cámara física, su exposición, el monitor y la respuesta humana quedan fuera de esta medición.

Antes del cambio en el envío de video hubo una tanda con seguimiento de 23,6 a 21 lecturas por segundo y una demora de 39 a 55 ms. En aquella tanda también hubo una pasada sin seguimiento de 40,5 fps en la candidata. El primer intento de repetir la prueba se interrumpió al vencer la espera de 26 segundos durante la calibración de la base. Se registró por separado. La carga variable impide atribuir toda la diferencia a un único cambio.

El comparador local ofrece siete escenas. En «Comparar a ciegas» distribuye ambas versiones al azar a izquierda y derecha de cada escena y muestra las preferencias al terminar. Se puede abrir directamente en ese modo agregando `#prueba` a la ruta del archivo. Los votos quedan en memoria hasta finalizar la ronda y nunca se envían.

En una comprobación independiente del transporte, el primer intento web agotó 12 s de espera entre la tercera postura y el inicio del vuelo. La repetición mantuvo los mismos límites. La prueba web pasó con 338 cuadros directos y cero copias. Al simular un navegador sin VideoFrame, la versión sin conexión pasó con 323 cuadros ImageBitmap y cero directos. En ambas se simularon la interrupción, la vuelta al centro, la recalibración y el apagado del flujo. Queda pendiente estudiar los arranques intermitentes bajo carga.
