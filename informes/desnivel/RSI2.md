# Desnivel · Praga | Vueltas 13 a 24

[Jugar en el navegador](https://gatdeguin.github.io/Juegos/Desnivel.html) · [Biblioteca](https://gatdeguin.github.io/Juegos/)

![El mismo salto en tercera persona y desde el casco, antes y después](salto-rsi2.jpg)

En el metro 750, la rueda trasera se separa del techo del tranvía. Desde el casco se distingue mejor dónde termina el puente y empieza la recepción. En las dos versiones se reprodujeron las mismas 8.450 entradas de simulación. Coincidieron los estados físicos de los 26 encuadres comparados, incluidos velocidad, posición, tiempo, inclinación y caídas.

## Decisiones por vuelta

| Vuelta | Cambio comprobado | Caso adicional y decisión |
| --- | --- | --- |
| 13 | Los gestos para cambiar de pantalla y pausar requieren muestras recientes hasta completar el tiempo. Una imagen congelada ya no completa el gesto. | A 15, 30 y 60 Hz se puede mantener la orden y repetirla al volver al centro. Pasaron 15 de 15 casos frente a 10. |
| 14 | Una lectura aislada de la muñeca desde el centro daba 62 % de giro a 30 Hz. Ahora da 11,4 %. | Limitamos la primera muestra brusca. El contragiro sigue respondiendo en dos y el giro sostenido supera 78 % en tres. Pasaron 24 de 24 frente a 12. |
| 15 | Una falsa salida de un solo cuadro bloqueaba el siguiente salto. Ahora el bloqueo empieza al confirmar el impulso. | Con ruido seguido de dos saltos, se detectaron ambos a tres frecuencias. Pasaron 6 de 6 frente a 3. |
| 16 | La calibración explica si faltan pies, manos o distancia. Descartamos coordenadas de profundidad inválidas antes de calcular el giro. | La pose válida se conserva. Los seis casos incluyen una muñeca fuera de cuadro y un tobillo oculto. |
| 17 | En el metro 742 se podía atravesar la pared de la rampa y subir 1,36 m en un paso. El cambio vertical ahora es inferior a 3 cm. | Se puede elegir carril antes de que se separen las superficies. En ambos sentidos y tras recuperar el último control pasaron 9 de 9 casos frente a 5. |
| 18 | La señal pintada anticipa el puente izquierdo y el salto derecho. La pared lateral tiene franjas. | Interrumpimos la línea discontinua donde cruzaba las letras. Probamos el desvío sin saltar. |
| 19 | La cámara desciende durante el vuelo y deja ver el horizonte. El casco mira un poco más hacia la recepción. | Descartamos el primer ángulo porque alineaba la torre con el casco. Revisamos salida, punto alto y descenso. |
| 20 | El tranvía tiene franjas, marcos, costillas en el techo y el cartel de la línea 17. | Abrimos cuatro grados el campo de visión en tercera persona en el punto alto. Desde el casco la rueda aún cubre parte del tranvía. |
| 21 | Añadimos cornisas, bajantes, jardineras y faroles con relieve. | Revisamos 607, 744, 750 y el lateral en repetición. La torre queda desplazada hacia la derecha. |
| 22 | Adoquines más oscuros y barreras con flechas distinguen la recepción del puente de madera. | Se conserva la superficie física. Revisamos ambas cámaras en 762, 772 y 787. |
| 23 | El ciclista compensa con el torso en vuelo. La cámara acompaña de cerca el aterrizaje y la cubierta levanta polvo. | El efecto se calcula a partir del impacto, sin guardar partículas y sin tapar el casco. Es sutil en pantallas pequeñas. |
| 24 | El detector recibe avisos de fotogramas y evita dibujar la vista oculta. Un temporizador independiente detecta video congelado. | Probamos la alternativa por temporizador y el cierre de la pista. Con video sintético se detectaron tres saltos, uno por impulso, y ninguno al frenar. |

## Qué se midió

En total pasaron 75 pruebas numéricas previas y 60 nuevas de postura, gestos y física. Las 60 nuevas pasaron de 31 aciertos iniciales a 60. Se sumaron nueve situaciones de salto y dos variantes del ciclo de captura. La prueba de teclado en tiempo real recorrió 1.280 m en 71,325 s, con cambio de vista y cero caídas. El piloto a paso fijo terminó en 71,500 s por el salto y 73,125 s por el puente.

En Chrome 159, RTX 3060 Ti, calidad alta a 1280 × 720, se alternaron tres pasadas por versión y modo en los metros 696 a 791. Los tiempos representan la mediana de cada grupo de tres. Los cuadros lentos se cuentan sobre el total del grupo.

| Entrada | Mediana antes → después | Percentil 95 antes → después | Cuadros de más de 33,3 ms |
| --- | --- | --- | --- |
| Teclado | 16,7 → 16,7 ms | 16,8 → 16,8 ms | 4 de 869 → 3 de 872 |
| Teclado y detector con video sintético | 16,7 → 16,7 ms | 16,8 → 16,8 ms | 3 de 876 → 4 de 873 |

Con el detector, la espera desde la llegada de una postura hasta la lectura por el juego pasó de 8,0 a 4,3 ms. El procesamiento de la imagen hasta recibir la postura se mantuvo alrededor de 30 ms. Se recibieron 316 resultados en las tres pasadas finales frente a 375 con el sondeo anterior. La fuente sintética generaba un cuadro cada 42 ms. No se midió cuántas imágenes distintas se procesaban antes. No hay evidencia de una mejora de la frecuencia de detección ni de la latencia física total.

Las pruebas usaron controles simulados, video sintético con el detector MediaPipe y perfiles de navegador separados. Se verificaron las ediciones web y autónoma en Chrome y Edge, pérdida de postura, permiso denegado, interrupción de la pista, continuación manual, controles multitáctiles y rotación. **La validación con una persona y una cámara física sigue pendiente.** La próxima prueba es repetir giros, diez frenadas y diez saltos con diferentes luces y distancias.

## Reproducción

Con las dependencias instaladas y Chrome disponible, ejecutá estos comandos en la raíz del proyecto. Para repetir la prueba de navegador en Edge, asigná el valor `msedge` a la variable de entorno `CHANNEL`.

~~~powershell
node tools/build.mjs
node tools/test-desnivel.mjs --physics
node tools/test-desnivel-gestos.mjs
node tools/test-desnivel-rsi.mjs
node tools/test-desnivel-salto.mjs
node tools/test-desnivel-camara.mjs
node tools/test-desnivel.mjs
node tools/test-desnivel-tactil.mjs
node tools/test-menu.mjs
node tools/desnivel-tiempo-real.mjs
node tools/desnivel-capturas.mjs actual 720t 735p 744t 750p 750t 755t 768p 772t 787p
~~~
