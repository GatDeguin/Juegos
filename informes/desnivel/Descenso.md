# Desnivel · Descenso

[Dirección y consigna adaptada](../../propuestas/desnivel/Prompt-Descenso.md) · [Jugar en la biblioteca](https://gatdeguin.github.io/Juegos/Desnivel.html)

## Qué probar en el primer minuto

En el mapa de Praga elegí **Cámara estable** y **Practicar salto**. La izquierda evita la rampa. Por la derecha, acelerá antes del tranvía y saltá cuando aparezca el aviso. Mirá la recepción en tercera persona. Volvé a probar en POV, frená antes de la madera y seguí el índice sobre la maneta. En la repetición usá la vista lateral y media velocidad. El botón de cámara también funciona con C.

- **De pie**. Mostrá el cuerpo entero, sostené ambos puños al frente un segundo y usalos como manubrio. Flexioná un poco para acelerar, llevá el torso atrás para frenar y saltá para despegar.
- **Sentado**. En calibración cambiá la postura. Mantené visibles cadera, hombros y puños. Adelantá el torso para acelerar. Para saltar bajá ambos puños y devolvelos al centro en un gesto rápido, sin llegar a la posición de pausa. Conservá el giro y el freno.
- **Sin cámara**. Flechas o WASD, espacio para saltar y Esc para pausar. En pantalla táctil hay botones de conducción.
- **Copa local**. Elegí de dos a cuatro pilotos y completá una bajada por turno. Con cámara, cada piloto se vuelve a calibrar. Se comparte el dispositivo. Los tiempos empatados comparten puesto. La tabla y los nombres duran una sesión. La revancha vacía los tiempos de la copa. El récord individual sigue separado.

## Memoria de las ocho pasadas

Se tomó como base la compilación local Relieve con el casco D17 exportado de Blender. Los cambios de Relieve y del casco también forman parte de esta entrega respecto de la versión publicada previa. Se conservaron el recorrido, los controles iniciales, la repetición, las marcas personales y el modelo de carrera. La prueba sigue siendo una contrarreloj. La competencia es por tiempos, sin rivales virtuales en pista.

| Pasada | Observación e hipótesis | Cambio retenido y prueba |
|---|---|---|
| 01 | El observador vio placas luminosas aun en sombra. Faltaba leer la superficie y la fijación. | Pintura, bordes gastados, fijaciones y menor saturación. Revisión a 61 m, en el jardín y bajo las bóvedas. |
| 02 | La mano y la potencia se leían como bloques. La frenada necesitaba una respuesta visible. | Índice y maneta articulados, piezas de la potencia y guante. Inspección de la escalinata y el arco. |
| 03 | En tercera persona la ropa estaba demasiado quieta y la rueda aterrizaba sin señal física suficiente. | Transferencia sobre la horquilla, oscilación del tejido y polvo al contacto. Pruebas de postura, encuadre y contacto. |
| 04 | Faltaba vida cerca de la trazada. | Hojas y confeti en un lote de instancias, con tiempo de carrera reproducible. Reacción escalonada de la tribuna. Las personas lejanas siguen siendo planas. |
| 05 | Un salto de pie exigía tener los tobillos en cuadro. | Postura sentada, impulso de ambos puños y bloqueo por pérdida o pausa. Entradas a 12, 20, 30 y 60 Hz. |
| 06 | El contacto sonaba parecido en materiales distintos. La primera mezcla tapaba la rueda. | Juntas, rodadura, resonancia, campana e impacto. Se descartó el freno más fuerte. El pico final de la muestra estéreo fue 0,510 sobre 1. |
| 07 | El balanceo dificultaba seguir la línea. Faltaba una devolución al terminar. | Cámara estable optativa y consejo de técnica con recepciones alineadas. La vista deportiva permanece disponible. |
| 08 | Compartir un único récord mezclaba jugadores. | Copa por turnos con nombres como texto, empates y revancha. Se probó la salida, la repetición y la liberación de la cámara entre pilotos. |

## Rendimiento

Chrome 159.0.8154.113, GeForce RTX 3060 Ti, Direct3D 11, calidad alta, 1280 × 720. Tres pasadas por versión, tres ventanas de 20 segundos reales cada una, 44 cuadros previos de calentamiento por ventana y cambio de POV a tercera persona a los nueve segundos. El banco avanza a posiciones programadas sobre el mismo recorrido. Se midió el intervalo entre cuadros del navegador. No equivale a cronometrar la GPU.

| Tramo | FPS medios antes → ahora | p50 / p95 / p99 actuales en ms | FPS del 1 % más lento antes → ahora | Máximo actual en ms |
|---|---|---|---|---|
| 0–361 m | 57,77 → 59,93 | 16,7 / 16,8 / 16,8 | 16,42 → 51,06 | 50,1 |
| 483–844 m | 59,80 → 59,83 | 16,7 / 16,8 / 16,8 | 44,18 → 44,79 | 83,1 |
| 897–1258 m | 59,83 → 59,87 | 16,7 / 16,8 / 16,8 | 50,85 → 50,98 | 66,4 |

Los percentiles y el 1 % lento son medianas de tres pasadas. El 1 % lento usa la inversa del tiempo medio del centésimo más lento. La media global fue de 59,13 a 59,88 FPS. Hubo 16 y 4 cuadros superiores a 34 ms, con 157 y 22 intervalos de refresco perdidos estimados a 60 Hz, respectivamente. La base tuvo pausas aisladas de hasta 567 ms en Mirador. Con carga externa sin aislar, el cambio de máximos no prueba un efecto causal. El p95 se mantuvo en 16,8 ms. No hubo una degradación repetida superior al 5 % en ese indicador.

La mediana del heap de JS al final de las ventanas subió de 32,4 a 37,0 MiB, muy sensible a la recolección de basura. La fracción de tiempo del hilo principal en tareas pasó de 0,28 a 0,24 y el tiempo aproximado de arranque hasta preparar la medición de 3,95 a 2,99 s. Esas cifras no miden toda la CPU ni la memoria gráfica. Queda pendiente medir dispositivos físicos de bajo consumo.

## Lectura visual

La simulación conservó 8.450 pasos y 37 estados iguales entre las dos versiones, sin caídas. En la batería histórica de 14 pares, la distancia tonal media respecto del concepto pasó de 9,83 a 10,07. La distancia espacial media quedó en 27,71. En 61t, 310t, 399p, 607t, 774t, 1098t y 751s aumentaron ambas distancias. Son comparaciones de histogramas y regiones, sensibles al encuadre. No sustentan una mejora global de parecido. Se conservaron cambios por su respuesta al pilotaje y por el detalle local. La prueba histórica usa la salida del pasaje a 399 m. El visor de veinte incluye una toma adicional en la frenada de entrada a 374 m.

Se respetaron los veinte conceptos como referencias. Portada, mapa y resultados usan arte fijo. Las tomas de carrera corresponden al render interactivo. Se usaron las referencias de evento y la galería enlazadas en el prompt. No se pudo verificar directamente el video original de YouTube. La pista de Praga es una interpretación propia.

Dos agentes independientes recibieron seis fotogramas sin HUD cada uno y sin conocer el objetivo de la comparación. Uno vio la base y otro la versión final. Ambos clasificaron sus seis imágenes como videojuego. Son observaciones de modelos sobre imágenes fijas, sin una muestra de jugadores humanos. Persisten el contraste de las flechas, la rigidez de los dedos, las uniones de ramas y la repetición de fachadas. La [auditoría de 64 observaciones](Auditoria-Descenso.md) separa correcciones, compromisos y pendientes. La cámara de casco sigue mostrando menos rueda delantera en la bajada que la referencia. El salto sí conserva la lectura del cruce en las dos vistas.

## Webcam y respuesta

Se usó un flujo de video sintético de 640 × 480 a 24 Hz con una figura fija, MediaPipe real en un trabajador de CPU y entradas programadas en el salto. El cronómetro del video empieza al solicitar el fotograma y termina con la respuesta del detector. Otra medición cuenta desde la llegada de la pose hasta el siguiente consumo por la simulación. Estas ventanas cortas, de unos cinco segundos por pasada, complementan las pruebas de veinte segundos de render. No miden el tiempo total desde el movimiento de una persona.

| Orden y versión | Frecuencia de poses en Hz | Detector p50 / p95 en ms | Consumo p50 / p95 en ms |
|---|---|---|---|
| Alternando A y B, base | 22,1 | 31,3 / 37,4 | 3,3 / 14,1 |
| Alternando A y B, final | 20,9 | 31,5 / 40,3 | 3,3 / 13,8 |
| Alternando B y A, base | 13,8 | 38,8 / 63,0 | 9,7 / 15,1 |
| Alternando B y A, final | 14,0 | 41,5 / 62,5 | 9,6 / 13,8 |

Medianas de tres pasadas por fila. El p95 del detector empeoró más del 5 % en la primera serie. Al invertir el orden, ambas versiones sufrieron más variación y no se repitió la diferencia en el mismo sentido. En una pasada final el p95 del detector llegó a 182,9 ms. Una preparación previa venció antes de empezar la serie inversa, se reinició la prueba y se añadió diagnóstico previo a la medición. El modelo y el trabajador no cambiaron. El procesamiento de postura sentada es posterior al detector. No hay evidencia suficiente para atribuir el pico a un cambio concreto. Falta repetir con cámara física, recursos aislados y movimiento real.

## Pruebas y reproducción

La ruta programada por la rampa tardó 71,500 s y por el puente 73,125 s. La partida local con reloj del navegador y eventos de teclado completó 1.280 m en 71,325 s sin caídas, con cambio de vista en el salto. Se probaron también baja calidad, recuperación de cámara, modo sin conexión, multitáctil, rotación, pausa, calibración, práctica, récord, empates, repetición, foto, exportación de ocho segundos y biblioteca de trece juegos. No hubo prueba física con la webcam del usuario. Los videos exportados son silenciosos. La muestra de audio es independiente.

Para repetir el proceso local se necesitan las dependencias del proyecto y las referencias originales en `propuestas/desnivel/capturas`. Los juegos distribuidos funcionan sin esa carpeta. El directorio local `qa/desnivel/rsi/pulso` guarda la base, pasos 01 a 08, compilaciones, mediciones, video, comparador y los informes ciegos. Los comandos de captura deben usar un identificador nuevo al iniciar otra serie para no sobrescribir la anterior.

1. Compilar con `node tools/desnivel.mjs`. Usar `node tools/desnivel-cartel.mjs` antes de recompilar si cambian las vistas de la tarjeta.
2. Asignar un nombre nuevo a `DESNIVEL_CICLO`. Usar `node tools/desnivel-fidelidad.mjs base` antes de editar y `node tools/desnivel-fidelidad.mjs final` al terminar.
3. Ejecutar `node tools/desnivel-luz.mjs CARPETA CARPETA/Desnivel.html high 3` para ambas carpetas. Probar `node tools/desnivel-rendimiento.mjs --camara` y repetir con `--reverse`, con `DESNIVEL_BASE` apuntando al archivo offline anterior y `DESNIVEL_QA` al destino con barra final.
4. Generar las parejas con `node tools/desnivel-secuencias.mjs CICLO base final` y el visor con `node tools/desnivel-veinte.mjs CICLO base final`. Abrir `Comparar.html` en la raíz del ciclo. Verificar los gestos sentados y la copa con `node tools/test-desnivel-sentado.mjs` y `node tools/test-desnivel-copa.mjs`.
5. Probar `node tools/desnivel-tiempo-real.mjs`. Después de publicar, ejecutar de nuevo con `--publicado` para verificar el HTML contra el disco, los enlaces del menú y la partida remota.

## Próxima hipótesis

Ensayar señalización física sólo en decisiones de ruta y cantos discontinuos con soportes. Reservar las bóvedas y los últimos metros como control. Repetir la evaluación ciega sin HUD y comparar también errores de orientación, caídas y tiempos de cuadro. Descartar el cambio si reduce la capacidad de anticipar la trayectoria. Para la cámara, registrar por separado espera del fotograma, transferencia al trabajador e inferencia en una toma real.
