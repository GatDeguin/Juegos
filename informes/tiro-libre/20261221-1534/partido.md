# Tiro Libre · La segunda jugada

Ciclo del 21 de diciembre de 2026 sobre [d21a7de](https://github.com/GatDeguin/Juegos/commit/d21a7deb072898a660e5caf429015af0869a8a05). [Jugar](https://gatdeguin.github.io/Juegos/tiro-libre.html) · [Descargas](https://github.com/GatDeguin/Juegos/releases/tag/tiro-libre-continuidad)

## Probalo en un minuto

1. Entrá con cámara y elegí un tiro libre o un centro. Apuntá con una mano y hacé una patada corta al aire. Para probar sin cámara, usá las flechas y soltá Espacio al llegar al verde.
2. Seguí la pelota cuando el arquero dé rebote. La barrera se abre después del salto, un atacante disputa el balón y los demás buscan el segundo palo y el pase atrás. La jugada también puede terminar en un despeje o en otra intervención del arquero.
3. En el resultado elegí **Ver jugada**. Con **N** avanzás de contacto en contacto. Con **K** detenés el video y con **A** cambiás la cámara.
4. Con la webcam encendida, levantá ambas manos a la altura de la cara. El botón **Continuar** se llena en 0,55 segundos de detección continua. Podés hacerlo también con el video detenido. Bajá las manos para volver a habilitar el gesto antes de confirmar otro turno. También funcionan Enter, Espacio, el botón y la patada.
5. Con auriculares, bajá **Tribunas y bombos** para aislar pisadas, frenadas, piques y guantes. Volvé a subirlo para escuchar la llegada de las dos cabeceras y cómo cambia el ambiente entre la carrera, el remate y la repetición.

## Qué cambió en la cancha

- El detector usa ambas muñecas y ambos hombros. Mide la altura en relación con el ancho aparente de los hombros. Una interrupción superior a 210 ms o una muñeca poco visible reinicia la carga. La pausa general bloquea el gesto. El análisis se mantiene local.
- Antes, algunos cuerpos recibían una corrección vertical del torso después de resolver los brazos. Ahora los jugadores de campo tienen proporciones estables para muslos, tibias, pelvis, tronco, hombros, brazos y pies. Las longitudes se usan al calcular las articulaciones, incluido el pie que sale a cortar.
- Las carreras consideran el espacio de frenado, el cruce previsto con otros jugadores, la carga en el apoyo y el giro de pelvis y hombros. En una segunda pasada se redujo el alcance frontal del brazo para flexionar mejor el codo y se ajustaron la carrera del ejecutante y la salida sobre el antepié.
- Después del primer contacto hay nuevas carreras, coberturas y hasta cinco intervenciones intencionales de los jugadores de campo. El pase atrás exige ángulo cerrado, compañero disponible y corredor libre. Una barrida de colisión determina si el pie alcanzó la pelota. El arquero necesita tiempo para levantarse, volver a leer y atajar.
- Los rebotes disputados pueden superar el corte anterior de 4,5 segundos y extender el vuelo hasta 7,6 segundos. La posesión del arquero, el cruce de línea o una pelota sin disputa terminan la acción. Se conserva una única anotación por tiro.
- El estadio reutiliza [grabaciones con licencia CC0](../../../docs/tiro-audio/CREDITOS.md). Cada cabecera tiene panorama, retardo y respuesta en frecuencia propios. La intensidad visual y sonora del público comparte una estimación del peligro según trayectoria, cercanía al arco y rebotes. La repetición reduce el ambiente para escuchar los contactos.

## Evidencia

| Antes | Después |
| --- | --- |
| ![Carrera de la versión anterior](antes.jpg) | ![Carrera con contrarrotación y flexión de codo](carrera.jpg) |

Capturas de partidas ejecutadas en Chrome. Se repitieron las entradas de teclado y el recorrido. La posición sorteada, el momento del fotograma y la calidad adaptativa pueden variar.

![Repetición con el gesto a medio completar y puntos de cámara simulados](manos.jpg)

## Control de calidad

- `node tools/test-tiro-jugada.mjs` cubre el gesto entre 10 y 120 Hz, la recuperación tras una interrupción, una línea de pase libre y la misma línea con marca, los tiempos entre toques, el límite de la jugada y los cambios de dirección.
- `node tools/test-tiro-marcha.mjs` a 30, 60 y 120 Hz verificó el apoyo y las carreras del modelo. Registró menos de 1 mm de deslizamiento horizontal del punto de apoyo en los recorridos rectos medidos. Este ensayo mide el objetivo de animación, no los píxeles del botín.
- `node tools/test-tiro-fisica.mjs` verificó 84 vuelos y 378 remates con variaciones de masa y presión, además de contactos, agarre, red, viento, rodadura y rebotes.
- `node tools/test-tiro-lectura.mjs`, `node tools/test-tiro-encuadres.mjs` y `node tools/test-tiro-luz.mjs` verificaron lectura, marcas, tiros, encuadres y las tres luces de entorno.
- `node tools/test-tiro-audio.mjs` renderizó la mezcla estéreo con Web Audio en Chrome. El pico absoluto fue 0,802 sobre 1 y ambos canales dieron cero en silencio. Con la cancha en silencio, el nivel RMS de la tribuna fue 0,014 y 0,015 en carrera, 0,028 y 0,035 en peligro y 0,005 y 0,005 en repetición. Se escucharon las muestras de control con pisada, dos remates, pique, red y gol.
- `node tools/test-tiro-partido.mjs` recorrió una copa de 14 jugadas, la revancha, seis perfiles y diez secuencias de pies. Hubo una atajada seguida de un despeje y una punta de dedos seguida de pique, contrarremate y gol. Sobre 36 envíos de la prueba de mallas hubo cuatro desvíos defensivos y 32 remates con una distancia absoluta máxima de 5,72 mm entre la superficie objetivo y la pelota en el instante del contacto.
- En la prueba de cámara, la primera grabación de ensayo terminaba antes de que concluyera la secuencia de oclusiones. Se incluyó el tiempo posterior al resultado antes de activar la repetición. Se verificó el salto durante la reproducción y con el video detenido, una sola mano, pérdida de visibilidad, interrupción de la cámara y que sostener el gesto no saltee el turno siguiente.

Se usaron puntos sintéticos de MediaPipe para probar el camino completo desde la recepción de una pose hasta el cambio de turno. Queda probar la detección en una cámara física, con otras distancias, luz y encuadres. El pase atrás se probó con escenarios controlados. La evaluación de audio corresponde al render digital.

## Rendimiento en Chrome

Equipo con RTX 3060 Ti, Chrome 159.0.8154.110 a 1280 × 720. Se ejecutó `node tools/estudio.mjs CARPETA bench tl` con el HTML portátil de cada versión, calidad automática y la misma secuencia de teclado. Cada pasada incluye 2,1 segundos de espera previa y 20 segundos reales medidos. Los percentiles y el máximo se expresan en milisegundos. El 1 % bajo se calcula como 1000 dividido por la media del 1 % de cuadros más lentos. La memoria corresponde al heap JS que informa el navegador.

| Pasada | FPS | p50 | p95 | p99 | Máx. | 1 % bajo | Duración (ms) | Carga (ms) | JS (MiB) | Errores |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Antes 1 | 48,25 | 16,7 | 33,4 | 50 | 483,3 | 7,3 | 20001 | 17164 | 289,9 | 0 |
| Antes 2 | 47,25 | 16,7 | 33,4 | 50 | 366,8 | 10,0 | 20001 | 6791 | 289,9 | 0 |
| Antes 3 | 51,2 | 16,7 | 33,4 | 50 | 133,4 | 15,3 | 20001 | 6686 | 307,1 | 0 |
| Final 1 | 48,3 | 16,7 | 33,4 | 50 | 500 | 7,2 | 20001 | 17157 | 307,1 | 0 |
| Final 2 | 47,85 | 16,7 | 33,4 | 50 | 366,6 | 10,5 | 20001 | 6740 | 347,1 | 0 |
| Final 3 | 49,3 | 16,7 | 33,4 | 50 | 133,3 | 15,4 | 20001 | 6791 | 307,1 | 0 |

El promedio pasó de 48,9 a 48,5 FPS y los percentiles permanecieron iguales. La primera pasada ya tenía una pausa al llegar al primer golpe alrededor de los 1,6 s. En la versión final llegó a 500 ms. Se mantuvo el ajuste de calidad automático. Queda aislar con una traza de CPU y GPU cuánto se debe a la primera aparición de materiales transparentes de la pelota y cuánto al cálculo del contacto. La prueba siguiente debería precargar esos materiales por separado y medir el mismo recorrido. No se alcanzaron 60 FPS sostenidos en este ensayo.

## Distribución

La versión portátil se generó con el mismo empaquetador que la web. El archivo de los doce juegos se verificó por lectura y comparación de bytes. El menú y los otros once juegos son idénticos a los de Arcade RSI 2.

| Archivo | SHA-256 |
|---|---|
| Web | `ac09ffe5c5e3e95ed08069c42192a2bfcab060fb55a0990099cbb741225d1bc2` |
| Tiro-Libre-Offline.html | `9d1fb239650b19e72377c6c9ef77f1f24de64d5bfcb6d176a8a3a8ecf67d2e3d` |
| Juegos-Arcade-Tiro-Libre-Offline.zip | `e0fd282d4de84b672ba8d886a2b35530d2ee2ac7bfcaf14e1775943b63430c1f` |
