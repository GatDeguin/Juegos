# Tiempos de cuadro · Arcade en casa

En cada celda figura la versión anterior seguida de la actual. Se toma la mediana de tres pasadas independientes por versión, salvo **pico**, que conserva el peor intervalo de las tres. Las filas con asterisco corresponden a la repetición de control. Todas las pasadas, incluidas las que dieron resultados peores, se detallan al pie.

| Juego | FPS | p50 ms | p95 ms | p99 ms | 1 % bajo FPS | Pico ms | Carga ms |
|---|---|---|---|---|---|---|---|
| Pulso Boxing | 60,00 → 59,35 | 16,70 → 16,70 | 16,80 → 16,80 | 16,80 → 16,80 | 59,26 → 28,73 | 116,50 → 233,20 | 669,00 → 2128,00 |
| Vector Zero | 59,95 → 59,70 | 16,70 → 16,70 | 16,80 → 16,80 | 16,80 → 16,80 | 54,84 → 39,79 | 150,00 → 166,60 | 322,00 → 318,00 |
| Vuelo Salvaje | 59,85 → 59,85 | 16,70 → 16,70 | 16,80 → 16,80 | 16,80 → 16,80 | 47,62 → 47,52 | 283,40 → 350,00 | 223,00 → 256,00 |
| Tenis POV * | 59,85 → 59,35 | 16,70 → 16,70 | 16,80 → 16,80 | 16,80 → 16,80 | 47,75 → 28,80 | 299,90 → 283,30 | 1621,00 → 1569,00 |
| Tiro Libre | 50,25 → 48,06 | 16,70 → 16,70 | 33,40 → 33,40 | 50,00 → 50,00 | 11,37 → 10,91 | 483,40 → 499,90 | 6737,00 → 7134,00 |
| Golf Serrano * | 59,75 → 59,80 | 16,70 → 16,70 | 16,80 → 16,80 | 16,80 → 16,80 | 42,13 → 44,74 | 233,20 → 233,30 | 2350,00 → 2337,00 |
| Feria Nocturna | 60,00 → 59,95 | 16,70 → 16,70 | 16,80 → 16,80 | 16,80 → 16,80 | 59,46 → 55,00 | 17,10 → 33,40 | 322,00 → 253,00 |
| Esgrima | 60,00 → 60,00 | 16,70 → 16,70 | 16,80 → 16,80 | 16,80 → 16,80 | 59,20 → 59,23 | 33,30 → 33,30 | 3500,00 → 3588,00 |
| Desnivel | 58,40 → 60,00 | 16,70 → 16,70 | 16,80 → 16,80 | 17,10 → 16,80 | 16,29 → 59,35 | 566,80 → 16,90 | 437,00 → 319,00 |
| FILO | 60,00 → 60,00 | 16,70 → 16,70 | 16,80 → 16,80 | 16,80 → 16,80 | 59,29 → 59,41 | 18,40 → 33,30 | 228,00 → 240,00 |
| BRAVA | 55,43 → 60,00 | 16,70 → 16,70 | 16,80 → 16,80 | 17,00 → 16,80 | 6,84 → 59,38 | 1000,10 → 17,00 | 311,00 → 281,00 |
| RASANTE | 59,95 → 59,60 | 16,70 → 16,70 | 16,80 → 16,80 | 16,80 → 16,80 | 54,79 → 35,74 | 133,40 → 316,80 | 268,00 → 231,00 |

## Método

Chrome 159.0.8154.110 en Windows con NVIDIA GeForce RTX 3060 Ti y ANGLE D3D11. Ventana de 1280 × 720, cámara desactivada, opciones gráficas de fábrica incluidas las adaptativas. Se abre un contexto nuevo sin conexión por pasada. Se ingresa al juego, se dejan 2,1 segundos o 3,6 en las escenas más pesadas de snowboard, esgrima, surf y bicicleta y se envían las mismas entradas de arranque durante una ventana de al menos 20 segundos reales. No se graba video durante la medición. No todas las compilaciones de materiales terminan antes de comenzar. El primer remate forma parte del recorrido.

Se registran los intervalos de requestAnimationFrame. Los FPS se calculan con todos los intervalos, incluidos los largos. La tasa del 1 % bajo es 1000 dividido por el promedio del 1 % de intervalos más largos de cada pasada. La estimación de cuadros omitidos redondea cada intervalo a sus períodos de 60 Hz. Carga cuenta desde el inicio de la navegación hasta el evento load. No mide el instante del primer control. La memoria es el tamaño aproximado del heap JS al final, no la memoria gráfica. Las dimensiones indican el primer búfer WebGL detectado. Los datos no miden fotones presentados, latencia de dispositivo ni utilización directa de CPU o GPU.

En la primera tanda se ejecutaron también pruebas de otras páginas. No se bloqueó la frecuencia de GPU ni la carga de procesos del equipo. La simulación usa azar y los recorridos pueden divergir. Se midió la apertura de una partida por título. Quedan por repetir el resto de las pistas, los perfiles gráficos y los recorridos con seguimiento en hardware real. En las carpetas de cada título están los JSON con los intervalos. Para repetir, ejecutar desde el repositorio con los HTML locales ya generados, por ejemplo `node tools/estudio.mjs qa/otra-muestra bench fi,te .`.

## Control de apertura

Se repitieron por separado las aperturas con cambio de mediana mayor al 5 %. Cada versión se abrió tres veces sin conexión en contextos nuevos, alternando el orden. Se mide hasta load, antes de que necesariamente termine la preparación visual. Esta medición no usa la ventana de 20 segundos de las pruebas de juego.

| Juego | Anterior en ms | Actual en ms | Mediana ms | Bytes del HTML |
|---|---|---|---|---|
| Pulso Boxing | 2174, 691, 689 | 692, 730, 704 | 691 → 704 | 27258679 → 27259142 |
| Vuelo Salvaje | 472, 252, 230 | 234, 235, 228 | 252 → 234 | 27236338 → 27236946 |
| FILO | 418, 225, 218 | 212, 227, 225 | 225 → 225 | 29039281 → 29040051 |
| Tiro Libre | 17221, 6708, 6872 | 7222, 6762, 6712 | 6872 → 6762 | 73190509 → 73190975 |

## Estabilidad y revisión

La base son los archivos y las pasadas archivadas al cierre de e676be9. Los controles de tenis y golf se volvieron a medir con ambas versiones en esta sesión. En la primera tanda hubo procesos de navegador simultáneos. En tenis se repitió la caída inicial de FPS bajo esa carga, sin reproducir la misma magnitud en el control. El pico aislado de golf superó un segundo en la primera tanda. Estas diferencias no permiten atribuir por sí solas una causa al motor. Los intervalos y el 1 % bajo importan aun cuando la mediana se aproxima a 60 FPS. Las pausas de Tiro Libre siguen siendo un límite de esta entrega.

- Tenis POV pasó de 59,85 a 48,50 FPS en la primera tanda, con máximos de 283,30 y 366,70 ms. La repetición dio 59,85 → 59,35 FPS y 299,90 → 283,30 ms de máximo.
- Golf Serrano pasó de 59,80 a 59,70 FPS en la primera tanda, con máximos de 66,60 y 1200,10 ms. La repetición dio 59,75 → 59,80 FPS y 233,20 → 233,30 ms de máximo.

- Pulso Boxing supera el 5 % en tiempo de carga en la tanda principal.
- Vuelo Salvaje supera el 5 % en tiempo de carga en la tanda principal.
- Tiro Libre supera el 5 % en tiempo de carga en la tanda principal.
- FILO supera el 5 % en tiempo de carga en la tanda principal.

La duración de carga varía con caché y contención del equipo. Se informa por separado de los percentiles de cuadro. Un 95.º percentil bajo puede coexistir con una pausa al estrenar un material. Consultar el máximo y la secuencia de intervalos, especialmente en Tiro Libre.

## Todas las pasadas

| Juego | Tanda | N | Carga ms | Tiempo ms | Cuadros | FPS | p50 | p95 | p99 | 1 % bajo | >25 ms | Omitidos est. | Pico ms | JS MiB | Búfer |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Pulso Boxing | antes | 1 | 2135 | 20001 | 1191 | 59,55 | 16,70 | 16,80 | 16,80 | 34,12 | 2 | 9 | 116,50 | 23,37 | 1280×720 |
| Pulso Boxing | antes | 2 | 665 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,29 | 0 | 0 | 17,00 | 23,37 | 1280×720 |
| Pulso Boxing | antes | 3 | 669 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,26 | 0 | 0 | 16,90 | 23,37 | 1280×720 |
| Pulso Boxing | final | 1 | 2128 | 20001 | 1196 | 59,80 | 16,70 | 16,80 | 16,80 | 44,66 | 1 | 4 | 83,20 | 22,03 | 1280×720 |
| Pulso Boxing | final | 2 | 2186 | 20001 | 1187 | 59,35 | 16,70 | 16,80 | 16,80 | 28,73 | 5 | 13 | 100,00 | 23,37 | 1280×720 |
| Pulso Boxing | final | 3 | 729 | 20001 | 1139 | 56,95 | 16,70 | 16,80 | 33,30 | 10,91 | 19 | 61 | 233,20 | 23,37 | 1280×720 |
| Vector Zero | antes | 1 | 336 | 20001 | 1186 | 59,30 | 16,70 | 16,80 | 16,80 | 27,54 | 2 | 14 | 150,00 | 19,55 | 1280×720 |
| Vector Zero | antes | 2 | 322 | 20001 | 1199 | 59,95 | 16,70 | 16,80 | 16,80 | 54,89 | 1 | 1 | 33,30 | 16,31 | 1280×720 |
| Vector Zero | antes | 3 | 298 | 20001 | 1199 | 59,95 | 16,70 | 16,80 | 16,80 | 54,84 | 1 | 1 | 33,30 | 16,31 | 1280×720 |
| Vector Zero | final | 1 | 318 | 20001 | 1186 | 59,30 | 16,70 | 16,80 | 16,80 | 27,60 | 2 | 14 | 166,60 | 17,36 | 1280×720 |
| Vector Zero | final | 2 | 310 | 20001 | 1199 | 59,95 | 16,70 | 16,80 | 16,80 | 55,00 | 1 | 1 | 33,40 | 16,31 | 1280×720 |
| Vector Zero | final | 3 | 379 | 20001 | 1194 | 59,70 | 16,70 | 16,80 | 16,80 | 39,79 | 1 | 6 | 116,50 | 17,36 | 1280×720 |
| Vuelo Salvaje | antes | 1 | 223 | 20001 | 1174 | 58,70 | 16,70 | 16,80 | 16,80 | 18,89 | 3 | 26 | 283,40 | 19,55 | 1280×720 |
| Vuelo Salvaje | antes | 2 | 236 | 20001 | 1197 | 59,85 | 16,70 | 16,80 | 16,80 | 47,62 | 1 | 3 | 66,70 | 19,55 | 1280×720 |
| Vuelo Salvaje | antes | 3 | 219 | 20001 | 1197 | 59,85 | 16,70 | 16,80 | 16,80 | 47,64 | 2 | 3 | 50,10 | 16,31 | 1280×720 |
| Vuelo Salvaje | final | 1 | 309 | 20001 | 1168 | 58,40 | 16,70 | 16,80 | 16,80 | 16,31 | 5 | 32 | 350,00 | 18,41 | 1280×720 |
| Vuelo Salvaje | final | 2 | 256 | 20001 | 1197 | 59,85 | 16,70 | 16,80 | 16,80 | 47,52 | 1 | 3 | 66,70 | 19,55 | 1280×720 |
| Vuelo Salvaje | final | 3 | 244 | 20001 | 1197 | 59,85 | 16,70 | 16,80 | 16,80 | 47,69 | 1 | 3 | 66,70 | 19,55 | 1280×720 |
| Tenis POV | antes | 1 | 2523 | 20001 | 1171 | 58,55 | 16,70 | 16,80 | 16,80 | 17,55 | 6 | 29 | 283,30 | 202,18 | 1280×720 |
| Tenis POV | antes | 2 | 1555 | 20001 | 1198 | 59,90 | 16,70 | 16,80 | 16,80 | 51,11 | 1 | 2 | 50,00 | 214,58 | 1280×720 |
| Tenis POV | antes | 3 | 1560 | 20001 | 1197 | 59,85 | 16,70 | 16,80 | 16,80 | 47,77 | 2 | 3 | 49,90 | 214,58 | 1280×720 |
| Tenis POV | final | 1 | 2249 | 20001 | 851 | 42,55 | 16,70 | 33,40 | 49,90 | 6,67 | 283 | 349 | 366,70 | 202,18 | 1024×576 |
| Tenis POV | final | 2 | 2049 | 20001 | 1026 | 51,30 | 16,70 | 33,40 | 33,50 | 14,33 | 150 | 174 | 200,10 | 368,12 | 1280×720 |
| Tenis POV | final | 3 | 1713 | 20001 | 970 | 48,50 | 16,70 | 33,40 | 50,10 | 10,52 | 185 | 230 | 250,00 | 347,14 | 1088×612 |
| Tenis POV | control/antes | 1 | 2594 | 20001 | 1155 | 57,75 | 16,70 | 16,80 | 33,30 | 14,99 | 21 | 45 | 299,90 | 179,29 | 1280×720 |
| Tenis POV | control/antes | 2 | 1621 | 20001 | 1197 | 59,85 | 16,70 | 16,80 | 16,80 | 47,75 | 2 | 3 | 49,90 | 202,18 | 1280×720 |
| Tenis POV | control/antes | 3 | 1559 | 20001 | 1197 | 59,85 | 16,70 | 16,80 | 16,80 | 47,77 | 2 | 3 | 50,00 | 214,58 | 1280×720 |
| Tenis POV | control/final | 1 | 2567 | 20001 | 1160 | 58,00 | 16,70 | 16,80 | 16,80 | 13,83 | 5 | 40 | 283,30 | 202,18 | 1280×720 |
| Tenis POV | control/final | 2 | 1569 | 20001 | 1187 | 59,35 | 16,70 | 16,80 | 16,90 | 28,80 | 12 | 13 | 49,90 | 202,18 | 1280×720 |
| Tenis POV | control/final | 3 | 1538 | 20001 | 1197 | 59,85 | 16,70 | 16,80 | 16,80 | 47,73 | 2 | 3 | 50,00 | 202,18 | 1280×720 |
| Tiro Libre | antes | 1 | 16213 | 20001 | 993 | 49,65 | 16,70 | 33,40 | 50,10 | 6,89 | 119 | 207 | 483,40 | 326,16 | 1280×720 |
| Tiro Libre | antes | 2 | 6710 | 20001 | 1005 | 50,25 | 16,70 | 33,40 | 50,00 | 11,37 | 147 | 195 | 333,50 | 347,14 | 1280×720 |
| Tiro Libre | antes | 3 | 6737 | 20001 | 1031 | 51,55 | 16,70 | 33,40 | 50,00 | 15,34 | 137 | 169 | 133,40 | 307,08 | 1280×720 |
| Tiro Libre | final | 1 | 17937 | 20001 | 986 | 49,30 | 16,70 | 33,40 | 50,00 | 10,00 | 159 | 214 | 499,90 | 326,16 | 1280×720 |
| Tiro Libre | final | 2 | 6687 | 20018 | 962 | 48,06 | 16,70 | 33,40 | 50,00 | 10,91 | 190 | 239 | 333,20 | 307,08 | 1280×720 |
| Tiro Libre | final | 3 | 7134 | 20001 | 944 | 47,20 | 16,70 | 33,40 | 50,10 | 13,62 | 205 | 256 | 150,00 | 347,14 | 1280×720 |
| Golf Serrano | antes | 1 | 2397 | 20001 | 1193 | 59,65 | 16,70 | 16,80 | 16,80 | 37,74 | 4 | 7 | 66,50 | 98,23 | 1280×720 |
| Golf Serrano | antes | 2 | 2368 | 20001 | 1196 | 59,80 | 16,70 | 16,80 | 16,80 | 44,73 | 2 | 4 | 50,00 | 124,93 | 1280×720 |
| Golf Serrano | antes | 3 | 2449 | 20001 | 1196 | 59,80 | 16,70 | 16,80 | 16,80 | 44,58 | 2 | 4 | 66,60 | 124,93 | 1280×720 |
| Golf Serrano | final | 1 | 2382 | 20601 | 1143 | 55,48 | 16,70 | 16,80 | 16,80 | 6,85 | 7 | 93 | 1200,10 | 110,63 | 1280×720 |
| Golf Serrano | final | 2 | 4092 | 20001 | 1194 | 59,70 | 16,70 | 16,80 | 16,80 | 39,81 | 2 | 6 | 83,50 | 124,93 | 1280×720 |
| Golf Serrano | final | 3 | 2386 | 20001 | 1195 | 59,75 | 16,70 | 16,80 | 16,80 | 42,15 | 2 | 5 | 66,50 | 117,30 | 1280×720 |
| Golf Serrano | control/antes | 1 | 2554 | 20001 | 1183 | 59,15 | 16,70 | 16,80 | 16,90 | 24,75 | 4 | 17 | 233,20 | 92,89 | 1280×720 |
| Golf Serrano | control/antes | 2 | 2350 | 20001 | 1195 | 59,75 | 16,70 | 16,80 | 16,80 | 42,13 | 2 | 5 | 66,60 | 132,56 | 1280×720 |
| Golf Serrano | control/antes | 3 | 2341 | 20001 | 1197 | 59,85 | 16,70 | 16,80 | 16,80 | 47,60 | 1 | 3 | 66,70 | 98,23 | 1280×720 |
| Golf Serrano | control/final | 1 | 2498 | 20001 | 1180 | 59,00 | 16,70 | 16,80 | 16,80 | 22,44 | 5 | 20 | 233,30 | 117,30 | 1280×720 |
| Golf Serrano | control/final | 2 | 2337 | 20001 | 1196 | 59,80 | 16,70 | 16,80 | 16,80 | 44,74 | 2 | 4 | 50,00 | 103,95 | 1280×720 |
| Golf Serrano | control/final | 3 | 2336 | 20001 | 1196 | 59,80 | 16,70 | 16,80 | 16,80 | 44,79 | 2 | 4 | 49,90 | 103,95 | 1280×720 |
| Feria Nocturna | antes | 1 | 327 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,46 | 0 | 0 | 16,90 | 1745,22 | 1280×720 |
| Feria Nocturna | antes | 2 | 322 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,44 | 0 | 0 | 17,10 | 1850,13 | 1280×720 |
| Feria Nocturna | antes | 3 | 235 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,46 | 0 | 0 | 16,90 | 1850,13 | 1280×720 |
| Feria Nocturna | final | 1 | 568 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,26 | 0 | 0 | 17,20 | 1745,22 | 1280×720 |
| Feria Nocturna | final | 2 | 253 | 20001 | 1199 | 59,95 | 16,70 | 16,80 | 16,80 | 54,97 | 1 | 1 | 33,40 | 1850,13 | 1280×720 |
| Feria Nocturna | final | 3 | 242 | 20001 | 1199 | 59,95 | 16,70 | 16,80 | 16,80 | 55,00 | 1 | 1 | 33,30 | 1850,13 | 1280×720 |
| Esgrima | antes | 1 | 3574 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,20 | 0 | 0 | 16,90 | 82,40 | 1280×720 |
| Esgrima | antes | 2 | 3500 | 20001 | 1199 | 59,95 | 16,70 | 16,80 | 16,90 | 54,74 | 1 | 1 | 33,30 | 68,86 | 1280×720 |
| Esgrima | antes | 3 | 3478 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,46 | 0 | 0 | 16,90 | 77,63 | 1280×720 |
| Esgrima | final | 1 | 3588 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,23 | 0 | 0 | 16,90 | 82,40 | 1280×720 |
| Esgrima | final | 2 | 3510 | 20001 | 1197 | 59,85 | 16,70 | 16,80 | 16,80 | 47,71 | 3 | 3 | 33,30 | 61,04 | 1280×720 |
| Esgrima | final | 3 | 3685 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,49 | 0 | 0 | 16,90 | 77,63 | 1280×720 |
| Desnivel | antes | 1 | 477 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 58,42 | 0 | 0 | 20,10 | 68,86 | 1280×720 |
| Desnivel | antes | 2 | 429 | 20001 | 1105 | 55,25 | 16,70 | 16,80 | 33,30 | 7,06 | 17 | 95 | 566,80 | 61,04 | 1280×720 |
| Desnivel | antes | 3 | 437 | 20001 | 1168 | 58,40 | 16,70 | 16,80 | 17,10 | 16,29 | 7 | 32 | 216,70 | 68,86 | 1280×720 |
| Desnivel | final | 1 | 319 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,41 | 0 | 0 | 16,90 | 82,40 | 1280×720 |
| Desnivel | final | 2 | 292 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,35 | 0 | 0 | 16,90 | 77,63 | 1280×720 |
| Desnivel | final | 3 | 323 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,20 | 0 | 0 | 16,90 | 77,63 | 1280×720 |
| FILO | antes | 1 | 228 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 58,68 | 0 | 0 | 18,40 | 48,07 | 1280×720 |
| FILO | antes | 2 | 247 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,41 | 0 | 0 | 16,90 | 45,20 | 1280×720 |
| FILO | antes | 3 | 221 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,29 | 0 | 0 | 17,10 | 48,07 | 1280×720 |
| FILO | final | 1 | 307 | 20001 | 1198 | 59,90 | 16,70 | 16,80 | 16,80 | 50,87 | 2 | 2 | 33,30 | 42,63 | 1280×720 |
| FILO | final | 2 | 240 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,41 | 0 | 0 | 16,90 | 51,02 | 1280×720 |
| FILO | final | 3 | 240 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,52 | 0 | 0 | 16,80 | 48,07 | 1280×720 |
| BRAVA | antes | 1 | 272 | 20368 | 1129 | 55,43 | 16,70 | 16,80 | 17,00 | 6,84 | 9 | 93 | 1000,00 | 16,31 | 1280×720 |
| BRAVA | antes | 2 | 338 | 20001 | 1198 | 59,90 | 16,70 | 16,80 | 16,90 | 50,87 | 1 | 2 | 49,60 | 16,31 | 1280×720 |
| BRAVA | antes | 3 | 311 | 20351 | 808 | 39,70 | 16,70 | 16,80 | 33,20 | 1,28 | 10 | 413 | 1000,10 | 16,31 | 1280×720 |
| BRAVA | final | 1 | 290 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,32 | 0 | 0 | 17,00 | 16,31 | 1280×720 |
| BRAVA | final | 2 | 260 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,52 | 0 | 0 | 16,80 | 18,41 | 1280×720 |
| BRAVA | final | 3 | 281 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 59,38 | 0 | 0 | 16,90 | 16,31 | 1280×720 |
| RASANTE | antes | 1 | 298 | 20001 | 1193 | 59,65 | 16,70 | 16,80 | 16,80 | 37,30 | 1 | 7 | 133,40 | 51,02 | 1280×720 |
| RASANTE | antes | 2 | 224 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 17,00 | 56,66 | 0 | 0 | 21,30 | 54,17 | 1280×720 |
| RASANTE | antes | 3 | 268 | 20001 | 1199 | 59,95 | 16,70 | 16,80 | 16,80 | 54,79 | 1 | 1 | 33,30 | 54,17 | 1280×720 |
| RASANTE | final | 1 | 215 | 20001 | 1192 | 59,60 | 16,70 | 16,80 | 16,80 | 35,74 | 1 | 8 | 150,10 | 61,04 | 1280×720 |
| RASANTE | final | 2 | 236 | 20001 | 1200 | 60,00 | 16,70 | 16,80 | 16,80 | 58,39 | 0 | 0 | 18,70 | 61,04 | 1280×720 |
| RASANTE | final | 3 | 231 | 20001 | 1074 | 53,70 | 16,70 | 16,80 | 66,60 | 6,35 | 35 | 126 | 316,80 | 51,02 | 1280×720 |
