# Pulso Boxing · El peso del saco

21 de diciembre de 2026 · [Jugar](https://gatdeguin.github.io/Juegos/Pulso.html) · [Descargar](https://github.com/GatDeguin/Juegos/releases/tag/pulso-impacto)

Entrá en **Entrenamiento → Bolsa pesada → Bolsa libre**. Con Boxeo 3D, calibrá en guardia. Hacé un toque corto, recogé la mano y tirá un recto al centro. Variá el ritmo para encontrar la bolsa mientras se aleja y mientras vuelve. Probá un gancho que roce el costado y después dejá el guante adelante para amortiguar el regreso. Usá movimientos controlados y dejá espacio libre. Con teclado, J y K apuntan arriba, N y M abajo. La trayectoria de esos cuatro golpes está predefinida.

![Comparación de un recto con la misma entrada](comparacion.jpg)

[Guardia anterior](antes.jpg) · [Guardia actual](guardia.jpg) · [Contacto](contacto.jpg) · [Perfil](lateral.jpg) · [Pantalla vertical](vertical.jpg)

### Tres secuencias del juego

[Recto](recto.webm) · [Dos golpes bajos](abajo.webm) · [Combinación de perfil](perfil.webm) · [Muestra de audio](cuero.wav)

Los videos comparan el [gimnasio anterior](https://github.com/GatDeguin/Juegos/commit/80e0be315084876bfb903b4fb3f61e4420a268ef) a la izquierda con la nueva versión a la derecha. Dos instancias de Pulso avanzan un paso de combate por cuadro con idénticas entradas y se reproducen a 24 cuadros por segundo, al 40 % de la velocidad normal. Cada secuencia contiene 63 cuadros sin audio. El WAV separado registra la salida de efectos de Pulso con tres impulsos de prueba a velocidad normal. El pico de la señal mono fue 0,119 sobre 1 a 48 kHz.

### Qué cambió

1. El modelo anterior imponía un rebote al cruzar los 25,5 cm. Ahora se integra un cuerpo de 40 kg suspendido por el extremo superior. La inclinación depende de la altura de contacto. La fricción transversal hace girar el saco. La tensión mantiene la distancia al anclaje con cuatro pasos por cuadro de simulación, a 240 Hz.
2. El choque usa la velocidad relativa de ambas superficies y estima el aporte del torso. El impulso se distribuye en ocho pasos, unos 33 ms. Los contactos consecutivos conservan su propia huella de compresión en la superficie. Un guante quieto con cámara puede frenar el regreso sin dar puntos.
3. Se reemplazaron chispas y destellos por polvo, deformación y una breve reacción de cámara. El modo de movimiento reducido elimina esa reacción y el polvo del golpe. El sonido combina ataque de cuero, cuerpo grave, roce y pequeños ruidos de herraje retardados.
4. Guantes originales hechos en Blender, con 10.512 triángulos por unidad, palma, pulgar, pliegues, ribetes y costuras. Se reimportó el GLB para comprobar sus tres secciones. El brazo en primera persona usa una malla continua que sigue el codo. La vista exterior conserva el cuerpo estilizado de Vega y usa los guantes nuevos durante el entrenamiento.
5. La sala tiene dos vistas urbanas propias, atardecer, ventilador, cañerías, afiches, casilleros y desgaste. Las marcas de puntería son discretas en libre y se resaltan en precisión. Se descartó la primera malla de brazo con el borde del hombro abierto y se corrigió la diferencia de guantes entre cámaras.

### Mediciones de simulación

| Prueba al centro | Desplazamiento máximo | Compresión de referencia | Primer máximo |
|---|---:|---:|---:|
| Toque a 1,5 m/s | 2,91 cm | 1,46 cm | 0,50 s |
| Recto a 4 m/s | 7,70 cm | 3,89 cm | 0,50 s |
| Recto a 6 m/s | 11,48 cm | 5,40 cm | 0,50 s |

Con un recto a 4 m/s y velocidad del saco de 0,54 m/s, el impulso normal calculado pasó de 11,60 N·s cuando se alejaba a 15,22 N·s cuando venía hacia el puño. En 600 contactos sintéticos a lo largo de tres minutos de simulación, la excursión máxima fue 32,88 cm.

Son parámetros de diseño. La webcam estima trayectorias y el marcador usa una escala de 0 a 100. El saco virtual carece de resistencia física para el brazo real. Como referencias de escala y de conceptos se consultaron el [saco de TITLE](https://www.titleboxing.com/collections/heavy-bags/products/title-classic-challenger-heavy-bag) y el [estudio de Walilko y colaboradores](https://pubmed.ncbi.nlm.nih.gov/16183766/). El estudio se refiere a un blanco cefálico y no calibra este saco.

### Rendimiento y validación

Chrome, Windows, RTX 3060 Ti, ANGLE D3D11, ventana 1280 × 720, misma configuración inicial y secuencia J M K N cada 42 pasos. Tres tramos de más de 20 segundos por versión tras calentamiento, 34 impactos por recorrido incluyendo el calentamiento. Se registraron intervalos de requestAnimationFrame sin webcam. La medición precede al último ajuste de apoyo pasivo exclusivo de la cámara.

| Mediana de cada métrica | Anterior | Nueva |
|---|---:|---:|
| FPS | 60,02 | 60,01 |
| P50 | 16,8 ms | 16,7 ms |
| P95 | 18,5 ms | 18,5 ms |
| P99 | 21,2 ms | 21,6 ms |
| Peor cuadro de las tres pasadas | 28,8 ms | 34,8 ms |

[Registro](mediciones.jsonl) · [Prueba reproducible](../../../tools/bench-pulso-impact.mjs). El campo low es 1000 dividido por P99. Los picos merecen seguimiento, especialmente en GPU integrada.

- Compilación web y autónoma con `node tools/build.mjs --pulso`.
- Pruebas físicas en `tools/test-pulso-impact.mjs`, `tools/test-bolsa.mjs`, `tools/test-boxeo.mjs` y `tools/test-hands.mjs`. Incluyen fallos por alcance, amortiguación, giro, apoyo, secuencia de 16 aciertos y reproducción a 30, 60 y 120 Hz.
- Chrome automatizado con `tools/test-pulso-gym.mjs`. Entrenamiento libre, precisión, pausa, reinicio, marca personal y regreso al ring en web local y archivo autónomo. La prueba táctil emulada registró los cuatro golpes.
- MediaPipe recibió video sintético. Se inyectó una trayectoria de prueba sobre el flujo activo para comprobar el acierto, la pérdida de señal, la pausa del reloj, la recuperación y la liberación de cámara. Queda por probar la sensación de apoyo y el alcance con personas y cámaras físicas.
- El ZIP completo pasó la prueba de integridad y la comparación entrada por entrada contra el lanzamiento de gimnasio. Solo cambió Pulso.html.

### Para el siguiente ciclo

La deformación del relleno es local y las cadenas se representan mediante una suspensión equivalente. La luz proyectada en el piso está pintada y la ciudad usa capas en los ventanales. El siguiente ensayo debería contrastar en video el primer retorno, la inclinación y el tiempo de recuperación con un saco real de masa conocida, además de revisar los cuadros lentos con una GPU integrada.
