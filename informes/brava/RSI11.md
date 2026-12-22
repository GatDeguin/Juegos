# BRAVA • La salida del agua

[Jugar](https://gatdeguin.github.io/Juegos/Brava.html) · [Biblioteca](https://gatdeguin.github.io/Juegos/) · [Prompt de surf](PROMPT-SURF.md) · [Auditoría de 42 hallazgos](RSI11/auditoria.md) · [Referencia jugable anterior](https://github.com/GatDeguin/Juegos/commit/1a2011150c4cb90a346c27ea94c9cf0180550e27)

En esta ronda el cambio más visible aparece en el primer aéreo. La cámara se queda más cerca de la superficie y se abre un espacio entre las quillas y la cresta. El agua conserva parte del impulso de la tabla y cae detrás. En POV se ve el antebrazo siguiendo la línea del canto. Al volver al agua se escucha primero la tabla y después el rocío.

![Aéreo en Punta Aguja](RSI11/ahora-10.jpg)

## Qué probar en 45 segundos

1. Activá el parlante en el inicio. En **Personalizar** podés cambiar la tabla, elegir hasta cuatro surfistas o probar **Sudestada**. Para una primera ola usá Atardecer. Con cámara, quedate centrado dos segundos. En **Sentado** basta con encuadrar hombros y cadera. **Zurdo** cambia la mano de entrada. El avatar mantiene el mismo lado de la ola.
2. En los primeros segundos, incliná el torso hacia la izquierda con decisión durante medio segundo y volvé a la derecha. El **cutback** exige desplazamiento y recuperación. Da 260 puntos por el multiplicador y suma velocidad una vez por serie. Con teclado usá las flechas.
3. Hacia el segundo 6 subí hacia la derecha. Bajá la cadera o los hombros en modo sentado. Extendé la mano elegida para rozar el agua. Con teclado usá Espacio y M. El objetivo es mantener tres segundos dentro y uno de roce continuo. Levantá la otra mano medio segundo o pulsá C para cambiar de cámara.
4. Entre los segundos 13 y 15 volvé a comprimirte y enderezate en la rampa. En el aire mantené el alcance para el agarre. Flexioná antes de tocar el agua. Con teclado soltá Espacio, mantené M y volvé a apretar Espacio. En pantalla táctil usá Bajar y Mano. En mando estándar usá stick izquierdo, A y X.
5. Al terminar abrí **Mejores 8 s**. Probá Cine, cámara lenta, Foto y Guardar 8 s. La vista previa de la webcam queda fuera de la exportación. Con movimiento reducido el montaje automático arranca apagado. En los turnos hay una ola por persona, sin reintentos de tramo. Una caída vale cero. Los empates en puntos se resuelven por líneas perfectas y se admite empate final.

![Sesión de cuatro jugadores](RSI11/turnos.jpg)

## Mismo control, mismo instante

| Maniobra | Versión anterior | Versión nueva |
|---|---|---|
|Tubo · seguimiento|![Antes](RSI11/antes-4.jpg)|![Después](RSI11/ahora-4.jpg)|
|Roce · POV|![Antes](RSI11/antes-5.jpg)|![Después](RSI11/ahora-5.jpg)|
|Vuelo · seguimiento|![Antes](RSI11/antes-10.jpg)|![Después](RSI11/ahora-10.jpg)|
|Agarre · POV|![Antes](RSI11/antes-11.jpg)|![Después](RSI11/ahora-11.jpg)|
|Recepción|![Antes](RSI11/antes-12.jpg)|![Después](RSI11/ahora-12.jpg)|

Los videos muestran a la izquierda la versión anterior y a la derecha la nueva. Cada par tiene 24 muestras de WebGL a 15 cuadros por segundo y dura 1,6 s. Son recortes sin audio para comparar el movimiento.

[Entrada](RSI11/par-0.mp4) · [Roce en POV](RSI11/par-3.mp4) · [Aéreo en tercera](RSI11/par-4.mp4) · [Aéreo en POV](RSI11/par-5.mp4) · [Segundo tubo](RSI11/par-7.mp4) · [Último tubo](RSI11/par-9.mp4)

## Ocho pasadas sobre la misma ola

| Pasada | Problema y cambio conservado | Prueba o descarte |
|---|---|---|
|1 · Control corporal|La cámara exigía ver rodillas y usar la derecha. Se separaron centro, flexión sentada, alcance y mano de cámara.|Puntos sin rodillas y perfiles reflejados. Una señal interrumpida no completa el gesto de cambio.|
|2 · Maniobra|Se agregó el cutback con recorrido lateral, inversión de canto, plazo de 1,52 s y recuperación real.|La oscilación leve no suma. Misma posición, velocidad y puntos con entrega simulada a 30, 60 y 120 Hz.|
|3 · Competencia local|De una a cuatro personas, tablas, control, nueva calibración por turno, clasificación y revancha.|Una caída, una ola completa con 35.370 puntos, salida de repetición sin duplicar resultados y vuelta a la primera persona de la lista.|
|4 · Rompiente y viento|Queda una cresta activa sobre la rampa. El mar alternativo modifica ráfagas, deriva, reflejos, rocío y luz.|Se descartó la deriva que esquivaba el tubo sin intervención. Es el mismo lugar con otras condiciones.|
|5 · Salto y cuerpo|Se agregó drenaje desde la cola, arco de gotas, codo más bajo, corrección de rodilla, traje, quillas y arrastre de correa.|La primera descarga tapaba la altura del salto. Se ajustó energía y altura de cámara. Se conservaron la palma, pierna y almohadilla ya modeladas en Blender.|
|6 · Sonido|Ataque de roce, descarga al despegar, agarre, cambio de canto y doble golpe de cubierta. El viento ocupa el espacio al desaparecer la fricción.|Escucha de ambas mezclas. Para el clip final, pico lineal 0,892, RMS 0,148 y diferencia estéreo RMS 0,068 antes de codificar.|
|7 · Entorno y acceso|Aves articuladas a distancia, lente menos lechosa, ajustes de material, Auto, Eco y Alta. En Eco se dibuja al 70 % por dimensión y se omite la lente.|Se corrigió el acceso a Inicio que solapaba la acción con cuatro inscripciones. Se comprobó el ancho interno de 896 px con pantalla de 1280.|
|8 · Segunda crítica y correcciones|El agua sube sobre el canto trasero, cada gota conserva su semilla y la correa responde al arrastre según la orientación de la tabla. Se acotó la carga de partículas.|Se descartó el exceso de agua que cortaba la almohadilla. Una prueba con carga mostró avance de 11 pasos por una detección demorada. Se pasó a medir desde la captura y exigir continuidad para retomar. La prueba web y offline pasó tras el cambio.|

![Sudestada con tabla jade](RSI11/sudestada.jpg)

## Rendimiento observado

Chrome 159 en Windows con RTX 3060 Ti, WebGL 2, 1280 × 720, tres segundos de calentamiento y tres tandas de 20 s por versión. Se dibujó el mismo historial de controles en ambas cámaras. La cámara física y la codificación de video quedan fuera de esta medición. Los percentiles son intervalos entre cuadros. El 1 % bajo se calcula con la media del 1 % de intervalos más lentos. Los intervalos perdidos se estiman contra 60 Hz.

| Versión y tanda | fps | p50 / p95 / p99 en ms | 1 % bajo | Perdidos | Envío p95 en ms | Tareas del hilo | GPU del equipo | Heap JS en MiB |
|---|---:|---|---:|---:|---:|---:|---:|---:|
|[Anterior](RSI11/base.json) 1|59,95|16,7 / 16,8 / 16,9|54,30|1|11,6|55,75 %|27 %|53,2|
|Anterior 2|59,70|16,7 / 16,8 / 16,9|39,62|6|11,3|52,09 %|33 %|42,8|
|Anterior 3|59,70|16,7 / 16,8 / 16,9|39,63|6|12,0|53,06 %|29 %|35,1|
|[Nueva](RSI11/final.json) 1|59,85|16,7 / 16,8 / 16,9|47,51|3|11,1|51,51 %|30 %|45,3|
|Nueva 2|59,90|16,7 / 16,8 / 16,8|51,00|2|10,0|51,52 %|30 %|47,9|
|Nueva 3|60,00|16,7 / 16,8 / 16,8|59,35|0|10,0|50,77 %|37 %|35,4|

La candidata intermedia tuvo dos tandas con p95 de envío de 14,2 ms. Se limitó la transferencia de partículas a la parte activa y se reutilizó un término de la ola por sección. En las tandas nuevas no se repitió esa regresión. La carga externa también varió. El primer dibujo medido pasó de 3,52 a 3,94 s. Es una única muestra por versión, con compilación de shaders, y sigue siendo un punto a mejorar. Los porcentajes del hilo son una aproximación por tiempo de tareas de Chrome. La GPU corresponde al equipo entero y la memoria es una muestra del heap, sin memoria de video.

El ajuste posterior a la marca temporal de cámara se verificó aparte. Con video sintético y MediaPipe real, captura a envío de dibujo dio p50/p95 de 50,0/83,1 ms en web local con 90 muestras y 50,6/134,6 ms sin conexión con 75. Esto excluye sensor físico y presentación en pantalla.

## Cobertura y límites

- Cuatro recorridos de 2.700 pasos conservaron posición, velocidad, altura, contacto, puntaje y resultado frente a la versión anterior. La ruta normal completó tres líneas, la difícil llegó con roce máximo de 0,75 s y la de reserva llegó sin roce. El nuevo cutback tiene su propia prueba.
- Se revisaron 18 pares fijos y diez pares en movimiento. Se probaron repeticiones fuera de orden y exposición al cambiar de vista. Hubo 729 muestras de contacto de dedos, holgura mínima de palma de 4,8 cm y cero pérdidas en 2.511 muestras de canto mojado. La simulación de gotas midió una aceleración vertical de −9,81 m/s².
- Pruebas en Chrome con teclado, puntero sobre controles táctiles, video generado, cambio de cámara, pausa, reinicio, caída, final, foto, grabación, silencio, pérdida de pose, permiso denegado, desconexión, reconexión y cambio de jugador. Se simularon tamaños móviles. Falta validar un teléfono, una webcam física con personas distintas y un mando físico.
- No apareció un conjunto de 20 conceptos aprobados. Se conservó la versión jugable anterior como referencia. Las [dos](RSI11/lectura.md) [lecturas iniciales](RSI11/optica.md) y las [dos](RSI11/lectorA.md) [de la candidata](RSI11/lectorB.md) siguen identificando síntesis. La mano durante el agarre, la transición de muslo a cadera, las esquinas de la abertura y la espuma sobre la cola todavía restan credibilidad. El agua usa una superficie paramétrica y partículas con gravedad. La interacción hidrodinámica y la iluminación del material siguen siendo aproximaciones.

## Cómo reproducir la evaluación

Desde la raíz, con las dependencias del proyecto y Chrome instalados, usá un nombre nuevo de carpeta para cada sesión. El comparador se genera en `qa/brava/<sesión>/comparar.html`. Las pruebas de webcam usan el recurso local de posturas. La compilación genera `Brava-Offline.html` con el detector y sus modelos incluidos.

```sh
node tools/brava.mjs
node tools/test-brava-sesion.mjs
node tools/test-brava-turnos.mjs
node tools/test-brava.mjs
node tools/brava-loop.mjs 1a20111 nueva-sesion
node tools/brava-bench.mjs docs/Brava.html qa/brava/medicion.json
node tools/test-menu.mjs
```

**Próxima hipótesis.** La esquina del techo en la última salida y la lámina del lado izquierdo delatan el tubo incluso sin el surfista. Probar subdivisión local por curvatura y velocidades distintas en el borde interior y exterior. Descartar el cambio si tapa la salida en alguna de las tres series, rompe la distancia de las yemas a la pared, aumenta más del 5 % el p95 repetido o los jueces siguen señalando el mismo borde al comparar secuencias anónimas.
