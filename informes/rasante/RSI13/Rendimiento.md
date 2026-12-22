# Mediciones del vuelo

Chrome 159.0.8154.113 · ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Ti (0x00002489) Direct3D11 vs_5_0 ps_5_0, D3D11). Calidad alta, 1280 × 720, sincronización a 60 Hz.

RSI 12 es la referencia local previa. RSI 13 es el paquete final. En cada tramo el juego dibujó 76 cuadros de calentamiento. Luego se midieron al menos 20 segundos de trayectoria con cambios de cámara. Los percentiles y la media se calcularon sobre los intervalos de requestAnimationFrame. El 1 % bajo se calcula como la inversa de la media del 1 % de intervalos más largos. Una pérdida es un refresco esperado que no llegó dentro de su intervalo, redondeado a 60 Hz.

| Versión | Desde (m) | Pasada | s | FPS | 1 % bajo | p50 ms | p95 ms | p99 ms | Pico ms | Pérdidas | Hilo % | JS MB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 12 | 240 | 1 | 20,00 | 60,00 | 59,5 | 16,7 | 16,8 | 16,8 | 16,8 | 0 | 13,2 | 103 |
| 12 | 1170 | 1 | 20,00 | 60,00 | 59,5 | 16,7 | 16,8 | 16,8 | 16,8 | 0 | 14,2 | 103 |
| 12 | 2980 | 1 | 20,00 | 60,00 | 59,5 | 16,7 | 16,8 | 16,8 | 16,8 | 0 | 15,3 | 103 |
| 12 | 240 | 2 | 20,00 | 60,00 | 59,5 | 16,7 | 16,8 | 16,8 | 16,8 | 0 | 12,1 | 103 |
| 12 | 1170 | 2 | 20,00 | 60,00 | 59,5 | 16,7 | 16,8 | 16,8 | 16,8 | 0 | 14,1 | 103 |
| 12 | 2980 | 2 | 20,00 | 60,00 | 59,5 | 16,7 | 16,8 | 16,8 | 16,8 | 0 | 13,9 | 103 |
| 12 | 240 | 3 | 20,00 | 60,00 | 59,5 | 16,7 | 16,8 | 16,8 | 16,8 | 0 | 11,8 | 103 |
| 12 | 1170 | 3 | 20,00 | 60,00 | 59,5 | 16,7 | 16,8 | 16,8 | 17,0 | 0 | 14,4 | 103 |
| 12 | 2980 | 3 | 20,00 | 60,00 | 59,5 | 16,7 | 16,8 | 16,8 | 16,8 | 0 | 15,0 | 103 |
| 13 | 240 | 1 | 20,00 | 60,00 | 59,5 | 16,7 | 16,8 | 16,8 | 16,8 | 0 | 12,3 | 103 |
| 13 | 1170 | 1 | 20,00 | 60,00 | 59,5 | 16,7 | 16,8 | 16,8 | 16,8 | 0 | 14,1 | 103 |
| 13 | 2980 | 1 | 20,00 | 60,00 | 59,5 | 16,7 | 16,8 | 16,8 | 16,9 | 0 | 16,5 | 103 |
| 13 | 240 | 2 | 20,00 | 60,00 | 59,5 | 16,7 | 16,8 | 16,8 | 16,8 | 0 | 12,7 | 103 |
| 13 | 1170 | 2 | 20,00 | 60,00 | 59,5 | 16,7 | 16,8 | 16,8 | 16,8 | 0 | 14,3 | 103 |
| 13 | 2980 | 2 | 20,00 | 60,00 | 59,5 | 16,7 | 16,7 | 16,8 | 16,8 | 0 | 14,3 | 103 |
| 13 | 240 | 3 | 20,00 | 60,00 | 59,5 | 16,7 | 16,8 | 16,8 | 16,8 | 0 | 12,4 | 103 |
| 13 | 1170 | 3 | 20,00 | 60,00 | 59,5 | 16,7 | 16,7 | 16,8 | 16,8 | 0 | 14,0 | 103 |
| 13 | 2980 | 3 | 20,00 | 60,00 | 59,5 | 16,7 | 16,8 | 16,8 | 16,8 | 0 | 14,5 | 103 |

240 m corresponde al granito, 1170 m incluye el Ojo de Hielo y el espejo, 2980 m cubre lengas y llegada. La ocupación del hilo principal se estima con TaskDuration de Chrome e incluye calentamiento. JS MB es el montón JavaScript aproximado, con redondeo del navegador. No hay telemetría de VRAM, tiempo de GPU ni consumo total del proceso.

RSI 12 produjo 10800 cuadros en 180,01 s. Media de 60,00 FPS, pico de 17,0 ms, hilo principal al 13,8 % y hasta 103 MB de JS. Preparar el motor y volver al menú tardó 5,05 s en una carga.

RSI 13 produjo 10800 cuadros en 180,01 s. Media de 60,00 FPS, pico de 16,9 ms, hilo principal al 13,9 % y hasta 103 MB de JS. Preparar el motor y volver al menú tardó 4,88 s en una carga.

## Seguimiento corporal

Prueba corta independiente en el mismo equipo, con una imagen de control a través de un flujo de video sintético. El modelo MediaPipe se ejecutó en el navegador. La edad representa el tiempo desde la marca de la entrada hasta el primer cuadro que consume una lectura nueva. La medición excluye sensor, pantalla y reacción humana.

| Versión | Seguimiento | Cuadros | FPS | p95 ms | Lecturas/s | Edad p50 ms | Edad p95 ms |
|---|---|---:|---:|---:|---:|---:|---:|
| 12 | Apagado | 226 | 60,00 | 16,8 | — | — | — |
| 12 | Activado | 226 | 60,00 | 16,8 | 28,7 | 36,0 | 53,1 |
| 13 | Apagado | 226 | 60,00 | 16,8 | — | — | — |
| 13 | Activado | 226 | 60,00 | 16,8 | 29,5 | 35,8 | 53,6 |

## Identidad de los archivos

| Paquete | SHA-256 |
|---|---|
| Base local | 2386b02102b2b052a303ee1f827821acba22f04c0d829ab2386b9f26e4684411 |
| Rasante-Offline.html | 61b6ca27bae932f3012fd928b746de4bcc379032c951b02f59e25141347b6e58 |
| docs/Rasante.html | 9cd918dd2fcd9ae2f551a844d4043b0a1d1588c8ec1d92fdad0d81e3086d5f8b |
| Antes.mp4 | f0474bd0748d209997cd62103ae0fb1b5f51575d0bfb5429dc47a5e1d67c663b |
| Ahora.mp4 | 3b95d4b44e80c97944bfc9d664549b8ac05df7d2d78ad90bfdc35eb45568d674 |
| Vuelo.mp4 | f3baedbd940c4aab6fd38e115f38483c197e867226e26ff73ae1595f1905b169 |

Los archivos A-performance.json y B-performance.json contienen intervalos de cuadro. Los archivos A-pose.json y B-pose.json conservan las mediciones de seguimiento. Los manifiestos de video vinculan cada secuencia con su compilación.
