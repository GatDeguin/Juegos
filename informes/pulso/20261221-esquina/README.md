# Pulso Boxing · La esquina

[Jugar](https://gatdeguin.github.io/Juegos/Pulso.html) · [Comparar seis momentos y tres repeticiones](https://gatdeguin.github.io/Juegos/pulso/20261221-esquina/) · [Descargar el juego autónomo](https://github.com/GatDeguin/Juegos/releases/download/pulso-esquina/Pulso.html) · [Leer el prompt específico de boxeo](PROMPT.md)

El cambio jugable más claro aparece cuando una mano sale un instante del encuadre durante la calibración. El juego puede reunir observaciones útiles a ambos lados de esa pérdida. En las tomas con golpes rápidos recuperó contactos que antes ocurrían mientras seguía esperando la guardia. Los dos evaluadores de la entrega eligieron la nueva imagen y la identificaron como videojuego.

![Cámara lateral durante la práctica](ahora.jpg)

## Primer minuto

1. En el gimnasio elegí bolsa y cámara. Dejá a la vista cabeza, hombros, codos y puños. Mantené la guardia un momento con la luz de frente. Si la imagen se recorta, retrocedé hasta que entren ambos brazos. Hay controles alternativos.
2. Lanzá un jab corto y después un recto adelantando ligeramente el hombro. Recuperá la guardia entre intentos. Probá uno al centro y otro rozando un costado del saco. Compará contacto, desplazamiento y sonido. No hace falta golpear con fuerza ni acercarse al equipo.
3. En combate alterná altura y lado. Probá repetir el jab y mirá hacia dónde se desplaza el rival. La práctica con ataque fijo sirve para ensayar un bloqueo o una esquiva sin cambios de estrategia. Cubrite interponiendo guantes o antebrazos, o desplazá la cabeza fuera de la trayectoria. En la vista lateral mirá rodilla, bota y apoyo. En primera persona escuchá la diferencia entre cuero, bloqueo e impacto limpio.

Para el gancho, describí un arco corto con el codo flexionado. Para el ascendente, partí algo más abajo de la guardia y subí el puño. La cámara estima profundidad. Con una sola vista puede confundir la extensión hacia el lente con una oclusión. No se midió la fuerza muscular real.

## Punto de partida y referencias

Se partió de [4a057b4](https://github.com/GatDeguin/Juegos/commit/4a057b44fd009ab636cbb9468d15d26d73e4bbee), con el mismo Pulso de [26880b6](https://github.com/GatDeguin/Juegos/commit/26880b6ebb8b33b2917e40e24fa8b18eb05d67e9). Se conservan los guantes, la proyección de los brazos, la bolsa y el sistema de golpes de ese ciclo. La carpeta del ciclo anterior queda intacta. Las veinte imágenes conceptuales corresponden a FILO. No se encontró una serie equivalente aprobada para Pulso.

Como referencias de iluminación y forma se consultaron [fotografía de ring de Los Angeles Times](https://www.latimes.com/sports/story/2019-11-26/andrew-cancio-released-golden-boy-critical-comments-fight-loss) y [la secuencia de combate de BoxingScene](https://www.boxingscene.com/articles/photos-mario-barrios-punishes-yordenis-ugas-over-twelve-rounds). Como contexto de movimiento y diseño se usaron el [manual de England Boxing](https://www.englandboxing.org/wp-content/uploads/2026/02/EB_Boxing-Coaching-Handbook-Part-1_09_02_26.pdf#page=73) y [Undisputed](https://www.playundisputed.com/features). Se buscó contraste entre piel y tela, apoyo de pies, repliegue y luz alta de cuadrilátero. No se incorporaron sus imágenes ni personajes. [Fuentes de los seis videos reales y preparación](../../../tools/pulso-rsi/README.md). Los videos de prueba quedan fuera de la descarga y de Pages.

## Registro de iteraciones y descartes

1. **Entrada.** El borrado completo ante una sola muñeca ausente demoraba la calibración. Ahora se conservan hasta 620 ms de muestras con escala y centro estables. Hacen falta cinco observaciones válidas y 320 ms. Se probó la expiración después de una ausencia larga y el caso intermitente. El método no rellena el recorrido ausente con un golpe.
2. **Equipo de ring.** Se construyeron tres piezas originales con Blender 5.3, [código y cotas](../../../tools/pulso-kit), [archivo editable](../../../src/props/esquina.blend) y [binario empaquetado](../../../src/props/esquina.bin). Una cintura de 5456 triángulos, una pernera de 4160 y una bota de 3596. El juego reutiliza las dos últimas por lado. Los 13 212 triángulos únicos ocupan 173 900 bytes con posiciones, normales, índices y pigmentos. El acabado depende del tipo de superficie.
3. **Luz y cuerpo.** Se modificaron la pose del tronco, la mirada, el cambio de color de mejillas y el brillo de zonas de sudor. Se descartó una capa de luz que cortaba el hombro de Vega. Se amplió el encuadre lateral y se retiró un indicador circular que competía con el golpe. Cambiar de cámara no reinicia el combate.
4. **Platea.** Cuatro filas escalonadas con variación de físico, pelo y ropa. Un solo dibujo por instancias para esta capa. La reacción se propaga según el golpe y su bloqueo. Se atenuó el exceso de protagonismo del público. La capa se desactiva en calidad mínima y en gimnasio.
5. **Lectura rival.** Los combates nuevos toman muestras de cabeza, distancia y altura de la guardia cada cuatro pasos de simulación. El rival decide tras un retardo, memoriza patrones recientes, cambia el lado de salida y considera presión y cansancio. Se mantuvo el comportamiento anterior al reproducir partidas sin la nueva opción. Tutorial y práctica fija conservan sus restricciones.
6. **Audio.** La incidencia del contacto regula el roce, el impulso cambia el peso grave, el bloqueo recorta el cuerpo del golpe y el público reacciona a golpes limpios fuertes. Se escuchó la salida Web Audio capturada con el video de entrada silenciado. Es un bus del juego. El registro no mide el conjunto de altavoces, auriculares o buses del sistema.
7. **Calce y proporciones.** El primer control a ciegas señaló cintura rígida, corte de pantorrilla y reflejos repetidos. Se corrigió la altura de cadera de la representación, el perfil de la pierna, la tensión del elástico, los cordones y el sesgo del tejido. El segundo control volvió a señalar la repetición del brillo.
8. **Movimiento extremo.** Se descartó la piel con cortes perpendiculares a la tibia. En una flexión profunda se detectaron 1227 pares de caras de piel que se cruzaban. Con secciones ordenadas entre el bajo del pantalón y la boca de la bota, el mismo ensayo dio cero. Se moduló la rugosidad del satén y se volvieron a capturar los dos puntos de vista.

[Control geométrico final](control-a-secciones.json). En guardia, esquiva y caída, seis piernas examinadas, no se detectaron cruces de la piel con el exterior del satén ni con las botas. Hay 445 pares en forro, 554 en la tapa interna y 418 en la cintura, estos últimos cubiertos por las perneras. Quedan normales opuestas en caras puntuales, hasta 21 por pernera y 4 por bota. No se verificaron todas las poses posibles.

## Seguimiento y contacto

Resultados deterministas con las mismas detecciones guardadas de MediaPipe. Se reutilizaron 2258 cuadros en ocho tramos de seis videos. Cinco tramos contienen 69 golpes anotados, 14 de ellos en el tramo reservado. Cada contacto debe coincidir con el lado y estar a cinco cuadros o menos de la anotación. Cada evento se empareja una sola vez. La extensión se mide desde el hombro del avatar en una ventana de cuatro cuadros a cada lado. Se probaron bolsa y rival fijo por separado.

| Tramo | Cuadros con dos brazos | Extensiones ≥54 cm | Bolsa | Ring | Limpios en ring |
| --- | ---: | ---: | ---: | ---: | ---: |
| 8477582 | 292 → 292 | 11/11 | 8 → 8 | 9 → 9 | 3 → 3 |
| 4806559 | 188 → 232 | 11/18 | 2 → 7 | 7 → 10 | 1 → 4 |
| 8472362 | 292 → 300 | 14/15 | 10 → 10 | 12 → 14 | 3 → 4 |
| 8477582 b | 292 → 292 | 8/11 | 7 → 7 | 8 → 8 | 3 → 3 |
| 8477582 c, reserva | 292 → 292 | 12/14 | 8 → 8 | 9 → 9 | 5 → 5 |
| Total anotado | 1356 → 1408 | 56/69 en ambas | 35 → 40 | 45 → 50 | 15 → 19 |

Los otros 31 contactos del ring fueron defensas. Contacto no implica daño. El aumento de cobertura proviene de la calibración en dos tomas, sin aumento de la extensión contabilizada ni mejora del tramo reservado. Los tres clips comparativos de la toma 8477582 conservan la trayectoria. La diferencia de seguimiento se ve en la tabla de los otros dos videos.

Hubo cero contactos en las ventanas de reposo marcadas. Fuera de ellas hubo eventos sin pareja. La toma 9944393 con cámara móvil dio un contacto en bolsa sin anotación para confirmarlo. El recorte extremo 9944379 sigue sin permitir una guardia fiable en 264 cuadros. Por eso no se informa una precisión global de detección. [Mediciones anteriores](scores-inicio.json) · [Mediciones de la entrega](scores-esquina.json).

## Dictámenes visuales y objeciones

En cada ronda dos observadores nuevos revisaron a ciegas cuatro pares de imágenes, en orden inverso entre sí. Reconocieron el juego como tal en las tres rondas. Ambos prefirieron cada revisión frente a la base. No se evaluó preferencia directa entre versiones intermedias. Las puntuaciones finales de conjunto fueron 7,5 y 7 en ropa, 8 y 7,5 en calzado. El encuadre anterior tapa los pies en parte, lo que reduce la confianza en esa comparación. El objetivo de distinguir las prendas se alcanzó. La escena completa sigue lejos de confundirse con una foto.

[Antes](antes.jpg) · [Ahora](ahora.jpg) · [Contacto en primera persona](guardia.jpg). Los identificadores corresponden al selector del [comparador](https://gatdeguin.github.io/Juegos/pulso/20261221-esquina/). Los costos son estimaciones cualitativas del trabajo por cuadro. No son mediciones por efecto.

| Nº | Vista y defecto | Causa y acción | Prioridad / costo | Comprobación y estado |
| --- | --- | --- | --- | --- |
| 1 | Lateral 40, puntera sin volumen legible | Horma simple, se modelaron suela y capellada | Alta / bajo | Comparar a tamaño completo. Resuelto en esas poses |
| 2 | Lateral 82, pantalón acampanado | Pieza única, se separaron las perneras | Alta / medio | Observar separación al flexionar. Corregido |
| 3 | Lateral 40, pantalón atraviesa la rodilla | Anclaje desplazado, se vinculó el bajo a la posición del fémur | Alta / medio | Inspección de caras y silueta. Corregido en las pruebas |
| 4 | Esquiva profunda, pliegue de piel invertido | Corte perpendicular al hueso, se ordenaron las secciones | Alta / bajo | Control de intersección. Corregido en las pruebas |
| 5 | Guardia, gemelo atraviesa el botín | El tubo no seguía la caña inclinada. Se igualaron los centros | Alta / bajo | Seis piernas, cero cruces con la bota |
| 6 | Lateral 40, luz corta el hombro | Profundidad del haz mal resuelta. Se corrigió el plano | Alta / bajo | Comparar con la revisión intermedia. Corregido |
| 7 | Lateral 82, elástico rígido | Espesor constante, se ajustó la curva lumbar | Media / bajo | Menos separación, falta deformación lateral |
| 8 | Lateral 40, brillo cuadriculado rojo | Pliegues regulares, se alteraron el sesgo y la rugosidad | Media / bajo | Aún se repiten los pliegues en las vistas laterales |
| 9 | Lateral 82, salto tonal debajo del cinturón azul | Normales de piezas independientes. Reconciliar las tangentes de la unión | Media / bajo | Pendiente en el plano de espalda |
| 10 | Lateral 40, caña ancha | Holgura del perfil elíptico. Adaptar la boca a la flexión | Media / bajo | Ver de costado en movimiento. Parcial |
| 11 | Lateral 40, cordones uniformes | Recorrido simétrico, se varió el tono | Baja / bajo | Faltan presiones asimétricas y terminación |
| 12 | POV 82, poca compresión del guante | La carcasa conserva el volumen durante el choque | Alta / medio | Falta medir la deformación de la espuma por lado y verificar el contacto cuadro a cuadro |
| 13 | POV 33, pelo en bloque | Casquete sin mechones finos. Probar grupos de fibras en el contorno | Alta / medio | Pendiente en la sien a contraluz |
| 14 | POV 33, piel uniforme | Escala de poros y color local. Se añadieron variaciones por sudor y esfuerzo | Alta / medio | Falta detalle de textura en primer plano |
| 15 | Lateral 82, hombros muy anchos | Pesos del esqueleto al cruzar los brazos. Incorporar correctivos de escápula | Alta / medio | Revisar silueta de ambos hombros. Pendiente |
| 16 | POV 40, mirada rígida | El desplazamiento de ojos no mueve todo el párpado. Vincular iris y borde palpebral | Media / bajo | La mirada sigue al rival de forma parcial |
| 17 | POV 57, caras del público repetidas | Instancias de geometría simple. Se variaron pelo, postura y latencia | Media / medio | Persisten siluetas repetidas detrás de las cuerdas |
| 18 | Ambas cámaras, cartel y barras identifican el juego | HUD informativo. Evaluar reducción opcional en repetición | Baja / bajo | Se conserva por legibilidad en combate |
| 19 | Esquiva y caída, algunas normales se invierten | Cizallamiento en extremos. Recalcular las normales conflictivas | Media / medio | Medido en geometría, no se confirmó un defecto visible en todas las poses |

![Guantes durante una defensa](guardia.jpg)

## Cómo repetir la evaluación

Con las [dependencias y videos preparados](../../../tools/pulso-rsi/README.md), guardá los resultados locales en la carpeta indicada por `VIDEO_QA`. Para el par de versiones conservá la entrada, las anotaciones y el trabajador de seguimiento. `inicio` identifica aquí el ejecutable anterior y `esquina` la entrega. Usá etiquetas nuevas si repetís el ciclo.

```sh
node tools/pulso-rsi/cycle.mjs inicio
# Aplicar el cambio en revisión
node tools/pulso-rsi/cycle.mjs esquina inicio
node tools/pulso-rsi/stills.mjs inicio esquina
node tools/pulso-rsi/compare.mjs inicio esquina
node tools/pulso-rsi/bench.mjs 26880b6ebb8b33b2917e40e24fa8b18eb05d67e9 banco
```

Para aislar el cambio de presentación, las fotos usan la misma entrada corporal congelada y el mismo rival en ambas compilaciones. El comparador de movimiento usa la reconstrucción de cada versión. Las secuencias están reiniciadas para inspección y reproducidas a media velocidad por defecto. No sustituyen escenas del juego. Para repetir la cámara virtual en un HTML archivado, definí `QA_BUILD` con la etiqueta, `TAG` con el nombre de salida y ejecutá `node tools/pulso-rsi/live.mjs ring`. El video se reproduce localmente, sin micrófono. Se comprueba que se detengan todas las pistas.

## Medición de rendimiento y alcance

Se usó Chrome en Windows con una RTX 3060 Ti y Direct3D 11, a 1280 × 720, vista lateral y semilla 7331. Se precalentó 3,6 s. Se alternaron tres tramos por versión de al menos 20 s reales. La entrada es la repetición programada de muestras de la toma 8477582. Aquí no se corre la inferencia de MediaPipe. Se midieron intervalos de presentación del navegador. [Las seis pasadas](rendimiento.jsonl) conservan el orden real.

| Versión | FPS promedio | p50 ms | p95 ms | p99 ms | Peor intervalo ms | 1000/p99 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Inicial | 59,98 | 16,7 | 17,6 | 18,6 | 37,1 | 53,8 |
| Esquina | 59,94 | 16,7 | 18,6 | 23,0 | 80,6 | 43,5 |

Los FPS son el promedio de los tres promedios. Los percentiles y su inversa son medianas entre pasadas. La última columna es una aproximación de rendimiento de cola, sin promediar el 1 % de cuadros más lentos. El peor intervalo es el máximo de las tres. La última pasada nueva registró 17,6 ms en p99, pero las dos primeras fueron más lentas. La mediana p95 empeoró 5,7 % y la p99 23,7 %. No se puede prometer una cadencia constante.

Para investigar los picos se corrieron [otras seis pasadas con instrumentación](perfil.jsonl). Se puede repetir el comando de rendimiento con otra etiqueta y `--profile`. La mediana de CPU para actualizar ambos boxeadores y sus sombras pasó de 0,7 a 1,3 ms por cuadro. En esa tanda el p95 de presentación pasó de 17,9 a 17,5 ms y el p99 de 18,7 a 18,1 ms. El aumento del costo de pose es medible, pero su magnitud no explica por sí sola todos los picos de la primera tanda. El campo `missed` cuenta los intervalos de más de 25 ms y `steps` incluye el calentamiento.

### Cámara virtual y audio

La [prueba de video con la cámara simulada](camara.json) sí ejecuta MediaPipe en Chrome. La reproducción captura video local a 640 × 360 y 25 Hz. La demora va desde la marca temporal de captura a la recepción de la muestra corporal. No incluye el tiempo físico de exposición de una webcam, la llegada de luz al monitor o la reacción humana.

| Recorrido | Muestras | Mediana ms | p95 ms |
| --- | ---: | ---: | ---: |
| Ring anterior, primera pasada | 212 | 37,7 | 60,5 |
| Ring nuevo, primera pasada | 185 | 43,2 | 75,5 |
| Bolsa nueva, con codificación de comparaciones | 97 | 94,6 | 191,9 |
| Guardia abierta | 151 | 57,4 | 111,9 |
| Bolsa sin red | 197 | 40,7 | 65,3 |
| Ring anterior, repetición sin codificación simultánea | 199 | 38,7 | 60,5 |
| Ring nuevo, repetición sin codificación simultánea | 187 | 44,7 | 76,4 |
| Bolsa nueva, repetición sin codificación simultánea | 166 | 48,8 | 97,4 |

La carga concurrente explica parte de la variación. Persiste una diferencia de unos 6 ms en la mediana del ring y 15,9 ms en el p95 de la repetición. Las pasadas con cámara corren en tiempo real y pierden cuadros distintos. En la repetición aislada el ring anterior computó cuatro golpes limpios y la nueva versión uno. Es una señal de riesgo para combinaciones rápidas. El aumento de contactos de la prueba determinista no se trasladó de forma uniforme a la ejecución en vivo. El recuento con rival fijo mide una pregunta distinta de la experiencia ante una defensa en movimiento.

En la salida de audio capturada la media y el máximo del ring anterior fueron −39,4 y −16,0 dBFS. En la entrega dieron −39,6 y −17,1 dBFS. En la bolsa, −40,7 y −21,0 dBFS. No hubo picos de saturación digital en esa salida. La duración de cada toma y los instantes de impacto varían.

## Cobertura y próxima hipótesis

El [registro del ciclo](session-esquina.json) contiene las etapas automáticas. La marca de candidato técnico usa sólo los 55 golpes de ajuste. La tabla completa también informa los 14 reservados. Se probaron alcance, gesto, reposo, golpe, defensa, bloqueo, esquiva, pérdida y reaparición de las manos, trayectoria entre cuadros, bolsa, calibración, práctica, combate, pausa del gimnasio, modo objetivo, cámara lateral, primera persona y bolsa sin red. Los ensayos de captura sintética abarcan 12, 20, 30, 60 y 120 Hz. La reproducción de teclado y seguimiento se verificó a 30, 60 y 120 Hz. También se probaron las decisiones de los 18 oponentes, la memoria diferida y el reinicio al caer. Las fotos y clips son del juego ejecutándose.

No hubo prueba con cámara física ni sesión humana de boxeo. No se certificaron todos los teléfonos, mandos, condiciones de luz, resoluciones, campaña completa o partidas prolongadas. Tampoco se midió el uso total de memoria, la potencia de GPU o el tiempo de carga en una conexión móvil.

El siguiente ensayo debería mantener los mismos puntos de contacto y trasladar la deformación del satén y las botas a la GPU, comparando por separado los tiempos de pose y la demora de cámara. Aceptar el cambio si baja el p95 de video sin perder impactos en las tomas difíciles ni reintroducir cruces exteriores. En paralelo, registrar más rectos con diferentes distancias y manos ocluidas. Para realismo visual, priorizar escápulas, pelo por mechones y compresión de la espuma del guante antes de aumentar otra vez la densidad del público.

### Identificación de la entrega

| Archivo | SHA-256 |
| --- | --- |
| Web | `ada5f7b4bd137d8ddd79ddbe37cfa1d0ac6da51b7ecd40fcd7f17635df306355` |
| HTML autónomo, 29 010 968 bytes | `e136dc22a918e7be24de48ff5809cbf4d94e8717351ac2c6d0da979d90fb834d` |
| Trabajador de seguimiento | `fabc5bce0a38d8cc96b40436a300e2e4e9b6245ad86afa35a59af6171c4e9bc8` |
