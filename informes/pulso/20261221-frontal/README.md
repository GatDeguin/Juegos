# Pulso · Boxeo de frente

[Comparador con tres repeticiones](index.html) · [Jugar](https://gatdeguin.github.io/Juegos/Pulso.html) · [Pruebas reproducibles y videos fuente](../../../tools/pulso-rsi/README.md)

La revisión parte de [2033f30](https://github.com/GatDeguin/Juegos/commit/2033f30293ea249cc64c373a69d425e66fe6c553). Los cambios se aplican al control 3D, al gimnasio y al ring. Se conserva el esquema de entradas anterior para las repeticiones guardadas.

## Qué se siente en el primer minuto

Conectá la webcam en Boxeo 3D. Mantené la guardia con ambos codos visibles. En Bolsa libre, probá un recto izquierdo suave al centro, recogé el puño y alterná con una derecha. Los indicadores inferiores de la cámara comparan la extensión de los dos brazos. Mirá si el guante acompaña el final del recorrido y si el saco sigue oscilando cuando ya recogiste la mano. No hace falta trabar el codo ni acercarte a la pantalla. En combate, probá variar la altura para evitar la guardia. Un contacto contra un guante o un antebrazo cuenta como bloqueo.

## Resultados medidos

Se revisaron 2258 cuadros de seis videos públicos. Hay tres cortes de la misma sesión de Yaroslav Shuraev. Para los cinco tramos con anotaciones se marcaron a mano 69 rectos hacia la cámara y la mano que los ejecuta. Se conservaron los golpes que ocurren antes de terminar la calibración. La última toma de 14 golpes se reservó hasta cerrar los ajustes de seguimiento y potencia. Comparte protagonista y escenario con la primera.

| Video y tramo | Extensión anterior → nueva | Bolsa | Ring, incluido bloqueo |
| --- | ---: | ---: | ---: |
| 8477582, 0–12 s, 11 golpes | 2 → 11 | 2 → 8 | 2 → 9 |
| 4806559, 0–12 s, 18 golpes | 4 → 11 | 2 → 2 | 6 → 7 |
| 8472362, 0–14 s, 15 golpes | 11 → 14 | 4 → 10 | 8 → 12 |
| 8477582, 17–29 s, 11 golpes | 2 → 8 | 0 → 7 | 0 → 8 |
| 8477582, 30–42 s, 14 golpes reservados | 3 → 12 | 1 → 8 | 1 → 9 |
| **Total** | **22 → 56** | **9 → 35** | **17 → 45** |

**Cómo leer la prueba.** MediaPipe procesó los cuadros en el worker local. Se conservaron sus observaciones y se reprodujeron con la misma entrada a la física de ambas versiones. La extensión es la distancia hacia delante entre hombro y centro del guante virtual, con un umbral de 540 mm en ±4 cuadros. La coincidencia de contacto exige la mano correcta en ±5 cuadros, con un evento por marca. El saco conserva su movimiento. Se inicia el rival de práctica con la guardia abierta y puede reaccionar a los contactos.

- En el ring hubo 15 impactos limpios, 24 contactos con el guante y 6 con el antebrazo dentro de esas ventanas. El resto incluye golpes cortos, contactos fuera de tiempo y pérdidas de seguimiento. No se asigna daño por reconocer un gesto.
- En los intervalos de control sin rectos se pasó de dos contactos a cero. Quedaron 6 contactos de bolsa y 8 de ring sin una marca de recto coincidente. Los videos incluyen ganchos y otros movimientos sin anotar. No se puede deducir una tasa global de falsos positivos.
- En las cinco secuencias, 20 de 38 contactos combinados alcanzaban el máximo de potencia. Con la nueva transferencia fueron 4 de 94. Se redujo la saturación. Falta una medición física de referencia para evaluar la fuerza real.
- El límite de 3 mm de error de longitud de los segmentos del brazo se excedió 70 veces en la versión previa y ninguna en la nueva. Es una comprobación interna del esqueleto virtual.
- Se distinguió el alcance de la adquisición. En el video de combinaciones rápidas solo hubo dos brazos disponibles en 188 de 300 cuadros. En el primerísimo primer plano 9944379 la calibración no pudo completarse. La cámara móvil 9944393 y las diagonales 8402115 se usaron para comprobar estabilidad y límites. No se puntuaron como rectos frontales.

[Lecturas anteriores](antes.json) · [Lecturas nuevas](despues.json) · [Definición de los tramos](../../../tools/pulso-rsi/clips.mjs)

## Decisiones y descartes

1. Al extender el puño hacia el lente, la profundidad del modelo podía disminuir. La primera combinación de tamaño aparente, antebrazo y codo exageró dos rectos cortos en la prueba sintética. Se descartó.
2. Se incorporó la proyección vertical del antebrazo. Los dos golpes cortos volvieron a quedar en el aire. Diez de los once rectos del primer clip superaron el umbral.
3. Se corrigió el retroceso del torso inducido por caderas recortadas, la rotación y los golpes oblicuos. Se conservó la trayectoria lateral. El primer clip alcanzó once extensiones.
4. Se corrigió el punto de vista que dejaba ver extremos de hombros en el gimnasio, se separaron los guantes al juntarlos y se protegió el cierre de cámara cuando faltaba el panel de teclas.
5. Se reconstruyó el codo cuando se pierde brevemente la muñeca y sigue avanzando el hombro. Antes el segmento se alargaba.
6. Se amortiguó el segundo pico de alcance en la recogida. Se descubrió una regresión en una toma inicialmente reservada, que pasó al grupo de desarrollo.
7. El impulso ahora usa la continuidad de la velocidad, conservando el barrido físico. Rechazar toda profundidad negativa durante oclusiones eliminaba un golpe legítimo de control.
8. Se acotó el rechazo a inversiones contradictorias y se distinguió una guardia en retirada del avance real del puño. Una retención indiscriminada de 82 ms reducía contactos legítimos. Se eligió una recuperación condicionada de hasta 68 ms. Luego se evaluó un tramo nuevo.

## Auditoría visual

Un evaluador independiente clasificó tres capturas del combate sin interfaz como videojuego antes de la revisión de Blender. Detectó cejas muy marcadas, expresión rígida, piel de tono uniforme, contorno del pelo, espalda demasiado redondeada, siluetas repetidas del público, luces simétricas, costuras y reflejos regulares. Las luces y los guantes se ven más cerca desde la cámara del jugador. La piel recibe oclusión aproximada de los guantes, con cambios de iluminación en las órbitas y las mejillas.

El comparador usa los modelos del juego en ejecución, con cámara frontal y lateral, misma entrada y guardia de práctica. Los fragmentos se reinician y se muestran a media velocidad. Los datos de la tabla corresponden a recorridos completos. El material original de terceros, las muestras crudas, las capturas con previsualización de webcam y los videos personales no se distribuyen.

## Guantes y ajuste del antebrazo

Se conservó la escala del guante de Vega y se reconstruyeron el cuerpo, el pulgar y la muñequera en Blender 5.3. Los tres componentes originales de Pulso siguen usando la misma transformación que la mano. La versión final ocupa 17.780 triángulos, distribuidos en 8.496, 2.488 y 6.796 respectivamente. El GLB se convierte de mm a m al cargar. La revisión independiente encontró 9.602 normales válidas, ninguna cara invertida o degenerada y las 260 islas conectadas por contacto. Blender confirmó que no hay piezas fuera de las envolventes ni uniones abiertas. La inspección de Node contó cuatro cruces de triángulos más en cada unión que Blender. Ambas comprobaciones coinciden en qué piezas se tocan.

En la primera comparación ciega, dos evaluadores prefirieron el cuero pero empataron en calce. El conjunto obtuvo 7 y 6,3 sobre 10. La costura quedaba interrumpida sobre los nudillos y el puño dejaba una zona oscura muy amplia. Se cerró la costura sobre la malla deformada, se corrigió la tapa del ribete y se redujo el saliente del pulgar. Se incorporaron tres vueltas de venda. En primera persona se estrechó el antebrazo bajo la venda. La adaptación del rival se aplica en el extremo del puño.

Se entregaron cuatro pares de imágenes a dos evaluadores nuevos, en orden inverso entre sí y sin identificar las versiones. Se exigía preferencia por la nueva en cuero y calce, 7 o más en conjunto y 6 o más en cada criterio. La prueba aisló la segunda etapa visual. El control ya incluye las mejoras de seguimiento de este ciclo y usa el guante anterior.

| Evaluador y serie | Conjunto | Silueta | Material | Costuras | Integración |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 · Q, control | 5,5 | 6,5 | 5,5 | 4,5 | 5,5 |
| 1 · H, final | 7,0 | 6,5 | 7,0 | 7,5 | 7,0 |
| 2 · Q, control | 5,6 | 6,7 | 5,8 | 4,5 | 5,4 |
| 2 · H, final | 7,3 | 6,8 | 7,2 | 8,0 | 7,2 |

Ambos eligieron H por el cuero y el calce. Ambos clasificaron las dos series como **videojuego**. Quedan por mejorar la forma esférica del acolchado rojo en el cuadro 33, la regularidad de las vendas en el 57 y el 82 y el aspecto del rostro, el pelo y la tribuna. Se aprobó la mejora relativa del guante. Sigue pendiente la credibilidad fotográfica de la escena.

| Cuadro | Control | Final |
| --- | --- | --- |
| 33 | [Q33](control-33.jpg) | [H33](guantes-33.jpg) |
| 40 | [Q40](control-40.jpg) | [H40](guantes-40.jpg) |
| 57 | [Q57](control-57.jpg) | [H57](guantes-57.jpg) |
| 82 | [Q82](control-82.jpg) | [H82](guantes-82.jpg) |

## Rendimiento de la escena

[Seis lecturas originales](rendimiento.jsonl). Chrome en Windows, Direct3D 11, GeForce RTX 3060 Ti y 1280 × 720. Mismo tramo de 8477582 con 25 muestras por segundo, avance a pasos de 60 Hz, semilla 7331 y cámara lateral de práctica. Se alternó el orden de las versiones. Hubo 3,6 segundos de calentamiento por pasada y al menos 20 segundos reales medidos en cada una. Se reprodujeron las observaciones guardadas, con la inferencia de MediaPipe excluida del ensayo gráfico.

| Versión | FPS medios | p50 | p95 | p99 | 1000 / p99 | Peor cuadro de las tres pasadas |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2033f30 | 58,91 | 16,7 ms | 19,9 ms | 27,9 ms | 35,8 FPS | 241,4 ms |
| Actual | 59,80 | 16,7 ms | 19,1 ms | 22,8 ms | 43,9 FPS | 102,2 ms |

Para cada percentil se informa la mediana de las tres pasadas. En la segunda pasada de cada versión aparecieron picos. La nueva tuvo p99 de 18,5, 34,8 y 22,8 ms. Las tres de referencia dieron 21,7, 54,2 y 27,9 ms. Hay variación suficiente como para evitar atribuir una ganancia de velocidad al cambio gráfico. No se detectó un deterioro repetido de más del 5 % en los tiempos de cuadro. El pico de 102 ms exige otra medición aislada con trazas de CPU y GPU. No se evaluaron otras placas ni consumo de batería.

## Pruebas de juego y cámara

[Abrir el comparador en el navegador](https://gatdeguin.github.io/Juegos/pulso/20261221-frontal/) · [Registro técnico de la sesión](sesion.json) · [Descarga independiente](https://github.com/GatDeguin/Juegos/releases/download/pulso-frontal/Pulso.html).

La prueba de cierre inicial agotó el tiempo al intentar pulsar Inicio tras la revancha. Se esperó el avance de la bolsa en la segunda partida y se seleccionó el control visible. Se repitió el ciclo entero. Pasaron la compilación, los controles de regresión, la calibración, el cierre de cámara, el combate, la bolsa libre, el ejercicio, la pausa, los resultados, la revancha y el regreso al ring. La prueba sintética cubrió seis técnicas, defensas, esquivas, pérdida y recuperación de la señal a 12, 20, 30, 60 y 120 Hz. La reproducción con teclado y control 3D resultó determinista a 30, 60 y 120 Hz de presentación.

En Chrome se sirvió el video 8477582 como una cámara de 640 × 360 a 25 Hz. Se configuró la guardia en el segundo 1,15 y se reprodujo hasta el segundo 11,9. La tabla indica muestras recibidas, acciones de ataque, impactos puntuados y demora desde la marca de tiempo de la muestra hasta su ingreso en el control. La demora no mide el recorrido físico desde el sensor hasta la pantalla.

| Escenario | Muestras | Ataques | Impactos | Mediana | p95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Gimnasio web local | 158 | 10 | 8 | 54,3 ms | 108,1 ms |
| Rival activo | 176 | 6 | 2 | 47,2 ms | 81,4 ms |
| Práctica con apertura | 189 | 9 | 4 | 45,1 ms | 72,7 ms |
| Gimnasio offline sin red | 170 | 8 | 7 | 48,6 ms | 104,8 ms |

Los conteos varían con los cuadros que llegan al detector y el movimiento del rival. Se verificó el cierre de los streams. No se usó una webcam física. Se escucharon las salidas grabadas del gimnasio y del ring. Se distinguen el paso del guante sin contacto, el golpe y la campana. Los picos de la captura del bus de juego fueron −19,4 y −15,6 dBFS respectivamente. No se cambió la mezcla. La prueba en Chrome sin ventana no verifica sincronía acústica en parlantes reales.

La matriz de seguimiento no cubre toda la campaña, todos los dispositivos ni todas las condiciones de iluminación. El avatar aún puede fallar con codos recortados y guantes que tapan la cara. La siguiente hipótesis es ponderar por separado las observaciones de hombro y codo según su continuidad en el borde del encuadre. Hay que probarla con otra persona y otros dos fondos, aumentar la cobertura de 4806559 sin perder rectos ni crear contactos de reposo, y verificar tramos nuevos reservados. Para la imagen, el siguiente control debería comparar el rostro, la dirección de la mirada y la unión entre tronco y pantalón en los mismos tres encuadres.

El archivo de la sesión usa los cuatro tramos de desarrollo para la decisión y deja fuera la reserva. Por eso los acumulados en `metrics` difieren de los totales de los cinco tramos. Los archivos de referencia y las entradas del jugador se conservan separados del juego.
