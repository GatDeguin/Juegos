# Controles de combate y acceso de Arcade

## Pulso Boxing

![Práctica de Pulso con video de prueba](pulso.jpg)

Con una webcam al frente, calibrá en guardia y probá la práctica en primera persona. Tirar un recto, cerrar un arco corto hacia el centro o subir desde el pecho activa técnicas diferentes. Hay que recoger la mano antes de repetir. La altura define rostro o cuerpo. La técnica y la rapidez estimada modifican la preparación, el gasto y el daño en el sistema de combate. Se mantiene el cálculo de aperturas, contragolpes y bloqueos del juego.

MediaPipe procesa video local. El trabajador de postura entrega 33 puntos y coordenadas tridimensionales estimadas. La cabeza y la cadera intervienen en las esquivas. Los hombros, codos y muñecas guían ambos guantes. La medición de los dedos y la cara sigue disponible en paralelo. Las repeticiones conservan las acciones y la técnica, sin grabar el cuerpo ni el video. La profundidad se infiere de una sola vista y puede fallar por oclusión. Se puede volver al control por círculos desde el menú de cámara.

Se probaron señales sintéticas de 12, 20, 30, 60 y 120 Hz con `node tools/test-boxeo.mjs`. El navegador ejecutó la edición portátil sin red y la web con video simulado, procesó los 33 puntos y los dos brazos y entró en el combate. También se inyectaron acciones de defensa y ataque para comprobar su llegada al motor. La ausencia de señal dejó el control en reposo.

## Esgrima

![Asalto con cámara simulada](esgrima.jpg)

La guardia inicial se calibra con el codo flexionado. El fondo con el brazo requiere avance sostenido en más de una muestra. Al perder los nudillos se conserva una referencia de antebrazo y hombro. Si el rival queda fuera de distancia, mantener la extensión más de 0,56 s permite avanzar. La asistencia angular se atenúa al salir de la línea del peto. La punta comparte posición con el contacto físico. La colisión sigue decidiendo si hay tocado.

Se probaron seis ejes, diestros y zurdos, movimientos a 12, 24, 30 y 60 Hz, pérdida de señal, recuperación, extensión sin nudillos y vuelta a guardia en `tools/test-esgrima.mjs`. Se corrigió una compresión transitoria de la hoja tras cambiar de guardia. Con la CPU contenida para medir la distancia, se simularon 24 extensiones con el mismo perfil de brazo a 30 Hz. Se registró el primer contacto del jugador con el peto.

| Distancia | Derecha en línea | Izquierda en línea | Derecha desviada 31 cm | Izquierda desviada 31 cm |
|---|---|---|---|---|
| 1,95 m | — | Sí | Sí | — |
| 2,05 m | Sí | Sí | — | — |
| 2,12 m | Sí | Sí | — | — |
| 2,20 m | Sí | Sí | — | — |
| 2,28 m | Sí | Sí | — | — |
| 2,40 m | Sí | — | — | — |

A muy corta distancia quedó un contacto durante el desplazamiento lateral y una estocada alineada sin contacto. En el extremo largo la mano izquierda quedó corta. Esta muestra describe una secuencia concreta con el rival a distancia controlada. No permite predecir un porcentaje de aciertos en juego libre.

## Biblioteca

El acceso de pantalla de inicio usa una versión cuadrada de la A de Arcade, con sus franjas de neón y fondo opaco. Se generaron PNG de 180 y 64 píxeles desde `src/arcade-ios.svg`. El menú pasó las pruebas de enlaces, estilos, teclado, mando simulado y navegación táctil en Chrome. Las pruebas de cámara usaron video simulado a partir de la guía de postura de Desnivel. Queda validar los movimientos en personas y la instalación en un iPhone físico.
