# Pulso Boxing · Combates en el ring

21 de diciembre de 2026 · [Jugar en el navegador](https://gatdeguin.github.io/Juegos/Pulso.html) · [Versión sin conexión](https://github.com/GatDeguin/Juegos/releases/tag/pulso-rival) · [Punto de partida](https://github.com/GatDeguin/Juegos/commit/4eb6e14b5f2ee664972e3eb1788a01ef9cccadc9)

![Bloqueo con guardia alta en vista de tribuna, antes y después](comparacion-tribuna.jpg)

## Qué probar en el primer minuto

Elegí **Arcade**. Mirá dónde están los guantes rojos. Tirale un golpe arriba con **J** o **K** cuando se esté cubriendo la cara. Probá enseguida las costillas con **N** o **M**. Escuchá cómo cambia el sonido y fijate si el cuerpo se pliega. Repetí una altura, esperá a que ajuste la guardia y cambiá de nivel. La respuesta es probabilística. El tutorial y el sparring con un ataque fijo conservan sus pautas de práctica.

Con **Webcam → Boxeo 3D**, calibrá en guardia con los puños, los codos y la cabeza visibles. Dejá espacio alrededor y mantené los movimientos cortos. Para un recto, avanzá un puño y recobrá la guardia. Para un gancho, describí un arco lateral hacia el centro. Para un ascendente, iniciá el recorrido debajo del objetivo. Para defenderte, interponé un guante o un antebrazo, o sacá la cabeza de la línea del golpe. Si el rival retrocede, esperá que entre de nuevo. No hace falta acercarse a la pantalla.

## Evidencia del juego

![Contacto en primera persona, antes y después](comparacion.jpg)

| Intercambio | Qué observar |
| --- | --- |
| [Mentón en primera persona](menton.webm) | Extensión, contacto, rotación y vuelta a la guardia. |
| [Golpe al cuerpo](cuerpo.webm) | Flexión, pérdida de aire simulada y recuperación del apoyo. |
| [Bloqueo y cambio de nivel](guardia.webm) | Retroceso del brazo que cubre y segundo golpe desde tribuna. |

Los videos muestran dos ejecuciones del juego con las mismas entradas de teclado y el reloj avanzado de a un paso. Se fijaron el rival, su guardia inicial y el ataque de práctica para aislar cada respuesta. Cada video tiene 63 cuadros, 1604 × 494 y 24 FPS. Están al 40 % de la velocidad de juego y sin audio. La [muestra de audio](ring.wav) reproduce por separado los efectos del motor de sonido para un bloqueo, un golpe alto y uno al cuerpo a velocidad normal. Se verificó la reproducción de los cuatro archivos.

Más capturas de Chrome en [la versión anterior](antes.jpg), [primera persona](primera-persona.jpg), [tribuna](tribuna.jpg), [guardia alta](guardia.jpg), [respuesta del rival](intercambio.jpg), [cuenta](caida.jpg) y [pantalla vertical](vertical.jpg).

## Cambios en el combate

- **Anatomía.** El torso, la cara y los brazos usan una malla con esqueleto de 14 huesos e influencias ponderadas. Los 18 rivales comparten una base con variaciones de volumen, mandíbula, nariz, tez, pelo y colores. Los codos siguen a las muñecas y los hombros. Se incorporaron parpadeos, respiración, apertura de labios, rubor local y transpiración. [Procedencia CC0 y reconstrucción de recursos](../../../src/props/ring.md).
- **Movimiento.** El rival pasa el peso de un pie al otro, abre el ángulo, recoge el pie de atrás y mueve el tronco al cargar o esquivar. Las piernas se flexionan sobre una superficie continua. La preparación del ataque y el regreso a guardia se ven en ambas cámaras. Los ejercicios de desplazamiento y defensa de [England Boxing](https://www.englandboxing.org/wp-content/uploads/2026/02/EB_Boxing-Coaching-Handbook-Part-1_09_02_26.pdf#page=86) sirvieron como referencia.
- **Decisiones.** El rival acumula evidencia reciente de tu mano, altura y presión con una demora dependiente de la dificultad. Observa la guardia al decidir. Puede ajustar la cobertura, salir por un costado, acortar su siguiente serie por fatiga o contraatacar después de bloquear. La cámara 3D permite salir de una trayectoria ya iniciada. Una contra limpia puede cortar la combinación pendiente.
- **Contacto.** En 3D intervienen la velocidad relativa, dirección, punto de contacto, orientación de la superficie y transferencia del torso. Con teclado se usan parámetros de cada técnica. Doce componentes amortiguadas reparten la reacción entre cabeza, torso, base y brazos. La guardia hace retroceder el brazo alcanzado, un contacto descentrado puede girar el rostro y un golpe a las costillas afecta la resistencia. La simulación avanza a 60 pasos por segundo.
- **Presentación.** El ring usa guantes de cuero y antebrazos del entrenamiento, luces cálidas y frías, lona con textura y sombras de contacto. El golpe dispara una respuesta de cámara, pequeñas gotas y sonido de acuerdo con el contacto. Se conservaron el gimnasio para la bolsa y la simulación anterior para las repeticiones guardadas sin la marca de la nueva versión.

## Pruebas

| Verificación | Resultado |
| --- | --- |
| `node tools/build.mjs --pulso` | Generó el HTML web y el autónomo con malla y mapas incorporados. |
| `node tools/test-pulso-duel.mjs` | Pasaron lateralidad, velocidad, altura, bloqueo, demora, amortiguación, cuenta y recuperación. En 18 encuentros simulados de hasta 2400 pasos hubo 443 bloqueos y 101 ataques sin contacto. Nunca se levantaron los dos pies juntos en la simulación de pasos. |
| Decisiones controladas del mismo rival | En 1000 planes por condición, abrió arriba 973 veces ante exposición alta y 344 ante exposición baja. Con resistencia 10 cortó las 1000 series en el primer golpe. Es una prueba de sensibilidad a entradas extremas, no una frecuencia esperada en una pelea. |
| `node tools/test-boxeo.mjs` y `--duel` | Las repeticiones con teclado y 3D coincidieron a 30, 60 y 120 Hz. Se simularon capturas a 12, 20, 30, 60 y 120 Hz, oclusión y pérdida. |
| `node tools/test-pulso-ring.mjs` | Pasaron el HTML web local y el autónomo. MediaPipe se ejecutó con video sintético. Se inyectaron trayectorias 3D controladas para aislar golpe, bloqueo y esquiva. Se comprobaron pausa por pérdida, recuperación y cierre de la cámara. |
| `node tools/test-pulso-gym.mjs`, `test-bolsa.mjs`, `test-pulso-impact.mjs` y `test-hands.mjs` | Pasaron el gimnasio, la pausa, ambos modos de bolsa, la amortiguación y los controles de manos. |
| Chrome con escenas de prueba | Se verificaron las matrices de los 18 esqueletos, derribo, cuenta, vuelta al combate, 1360 × 765, 390 × 844 y 844 × 390. La cuenta se provocó reduciendo la salud del rival. Son ventanas de escritorio, sin celular ni webcam física. |
| Distribución sin conexión | El ZIP pasó la verificación de integridad. Se compararon los nombres y los bytes de cada entrada con la distribución anterior. Solo cambió Pulso.html. |

## Rendimiento

Chrome a 1280 × 720, GeForce RTX 3060 Ti, vista de tribuna. Tres pasadas alternadas por versión de al menos 20 segundos reales después de 3,6 segundos de calentamiento. Rival, semilla y ataque fijos. Alternancia de manos y alturas cada 35 pasos, con guardia intercalada. Las cifras son las medianas de cada métrica entre corridas salvo el máximo, que es el peor cuadro de las tres.

| Versión | FPS | p50 en ms | p95 en ms | p99 en ms | Máximo en ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 4eb6e14 | 60,00 | 16,7 | 18,1 | 19,1 | 20,9 |
| Ring actualizado | 59,99 | 16,8 | 18,1 | 20,3 | 24,9 |

Se midió el intervalo entre callbacks de animación. No mide el tiempo de GPU aislado ni la latencia de la cámara. En una [pasada intermedia](medicion-intermedia.jsonl) el p99 subió de 18,9 a 20,1 ms. Se limitó la actualización del color por vértice a la zona variable de la cara. También cambiaron las piernas y las sombras de contacto, así que no se puede atribuir el resultado final a un único factor. La variación final del p99 fue de 6,3 %. Sigue por encima del umbral de 5 %. Para aislar el costo conviene medir por separado el esqueleto, el envío de vértices y los mapas de sombras. El ensayo no permite generalizar a teléfonos ni a otros equipos. [Datos finales](mediciones.jsonl). Para repetirlo, ejecutá `node tools/bench-pulso-impact.mjs --ring` en un checkout con el commit base disponible.

## Memoria del ciclo y observaciones visuales

El cambio de anatomía se aplicó al combate. Se mantuvo la estética previa en menús y escenas narrativas. Las comparaciones no usan fondos de video, conceptos ni reemplazos de la escena jugable.

| Hallazgo y prioridad | Causa y decisión | Cómo verificar y costo previsto |
| --- | --- | --- |
| 1. Alta · El golpe en [la versión anterior](antes.jpg) quedaba oculto por chispas. | Se retiró la ráfaga genérica del combate nuevo. La respuesta local y el sudor hacen visible la dirección. | Avanzar [mentón](menton.webm) cuadro a cuadro. Costo bajo. |
| 2. Alta · Un guante bajo seguía cubriendo el mentón en 3D. | El volumen de contacto quedaba alto. Se alinearon la guardia y su representación. | Con guardia baja, dirigir un recto a la cara. Costo bajo. |
| 3. Alta · Frente a un bloqueo cruzado retrocedía el brazo equivocado. | La mano que golpeaba se usaba para inferir el brazo receptor. Se guarda el lado del contacto. | Cruzar los antebrazos en 3D y comparar los dos lados. Costo bajo. |
| 4. Alta · Algunas series continuaban con el rival exhausto. | Había repertorios sin golpes sueltos. El presupuesto de resistencia limita la cantidad y permite cortar la serie tras una contra. | Repetir el ensayo de 1000 decisiones. Costo bajo. |
| 5. Alta · La [rodilla](tribuna.jpg) parecía articulada en piezas. | Se descartaron los tres volúmenes superpuestos. La nueva superficie sigue muslo, rótula y pantorrilla. | Inspeccionar el paso y la flexión durante la caída. Costo moderado de actualización de vértices. |
| 6. Alta · Un guante quedaba separado del piso durante la [cuenta](caida.jpg). | Se descartó la rotación rígida de la guardia. Se proyectan las manos sobre la lona al caer y se refuerza la sombra por proximidad. | Revisar el apoyo de guantes y botas al terminar la caída. Costo bajo. |
| 7. Media · Los bordes dorados atravesaban la tela en [tribuna](tribuna.jpg). | Ahora los pliegues y el borde comparten vértices. El cinturón tiene un perfil continuo. | Comparar posiciones de rodilla adelantada y retrasada. Costo bajo. |
| 8. Media · El rostro quedaba tapado durante la transición a la cuenta. | La cámara bajaba inmediatamente. El descenso sigue la rotación de la cadera. | Observar la cara al comienzo de la caída y al levantar al rival. Costo bajo. |
| 9. Media · La piel resultaba uniforme y luego demasiado brillante. | Se conservaron la textura base y el detalle de poros. Se corrigió la lectura de rugosidad para evitar reflejos aceitosos. | Observar hombros y frente al principio y al final del asalto. Costo moderado. |

Dos revisiones independientes clasificaron las tres tomas que recibió cada una como **videojuego**. La primera señaló articulaciones, rigidez de pelo y botas, iluminación simétrica y un guante aparentemente suspendido. Tras las correcciones, la segunda destacó la guardia, las rodillas y el contacto visual del guante con el suelo. Persisten codos angulosos, antebrazos simétricos, pelo compacto, poca deformación visible del torso y dudas sobre el apoyo de la espalda. Las botas, las proporciones vistas en escorzo y la repetición del público también delatan la estilización.

La caída tiene una transición y apoyos dirigidos por código. No se simulan todos los tejidos ni un cuerpo pasivo completo. La energía de los impactos es un modelo jugable. La cámara monocular estima profundidad y los números del motor no representan mediciones físicas del jugador.

**Próxima hipótesis.** Un apoyo calculado en sacro, escápulas y nuca debería reducir la separación aparente de la espalda sin endurecer el giro. Probar en ambas orientaciones, con derribos laterales y frontales, midiendo la distancia de esos tres puntos a la lona y comparando los tiempos de cuadro con la misma secuencia.

### Identificación de la entrega

| Archivo | SHA-256 |
| --- | --- |
| Web | `06ec04fa23a8114c421880ed0e458bcae03f27c1e4c78ca3cacef63cab3e351f` |
| HTML autónomo | `6923f42135c243541b7032d57dde645013afe0f53655ba081bae0f68e1a14039` |
| ZIP | `64fd3f8f11f784a9beccd67f85b73e3a1cd419c02d483bc9d70150f7f7c1fc62` |
