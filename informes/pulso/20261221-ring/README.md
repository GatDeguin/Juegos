# Pulso Boxing · Contacto espacial

21 de diciembre de 2026 · Base `9b6fa0a`

## Qué cambia en el ring

En Boxeo 3D cada puño tiene un recorrido propio. El primer contacto con el guante, antebrazo, cabeza o torso decide qué se golpea. El rival fija el blanco al extender el brazo. Moverse antes le deja tiempo para corregir la puntería. Salir a tiempo deja pasar el puño. Si el golpe sigue a la altura del pecho, apartar solamente la cabeza no protege el torso.

El modelo combina la pose corporal y la posición de los nudillos cuando la detección de la mano coincide con la muñeca. Estima la profundidad con una sola cámara. Las velocidades se calculan con el tiempo de captura. El ángulo de entrada, la componente de velocidad contra la superficie, el giro y el avance del tronco modulan el daño. Los valores de potencia son unidades de juego. Los puntos de contacto también ubican partículas y sonido.

## Pruebas reproducibles

- `node tools/test-boxeo.mjs` pasó con los seis ataques rivales. Dos pruebas llegan a la misma posición final del guante. El guante que cruza a tiempo intercepta el recto y el que ya estaba fuera de la línea deja pasar el golpe. También se verificaron la defensa con antebrazo, un guante detrás del rostro, ataques cortos y desviados, esquiva tardía, bloqueo unilateral, recogida, pérdida y recuperación de la mano, el gancho y el uppercut.
- Se inyectaron puntos sintéticos a 12, 20, 30, 60 y 120 Hz. El combate con paso fijo reprodujo el mismo resultado a 30, 60 y 120 Hz de presentación simulada, tanto con teclado como con datos espaciales. Son pruebas de consistencia, no mediciones de FPS.
- `node tools/test-hands.mjs` pasó las pruebas de filtrado y descarte de datos vencidos.
- `node tools/build.mjs --pulso` y `node tools/test-pulso-ring.mjs` permiten repetir la compilación y la prueba en Chrome. Las versiones web local y autónoma sin red iniciaron el modelo MediaPipe con una fuente de video simulada. La segunda parte inyectó trayectorias conocidas entre el seguimiento y la simulación. El juego registró un contragolpe a la cabeza, un bloqueo con un guante y una esquiva sin daño. Las teclas de ataque y defensa se mantuvieron en cero. Al perder la imagen se detuvo el reloj y al recuperarla continuó. Al salir se liberó el flujo de video.
- El paquete de la biblioteca pasó la comprobación de integridad. Respecto del paquete anterior, solo cambió `Pulso.html`.

## Capturas de la prueba

El juego renderizó estas vistas en Chrome. El recuadro de cámara corresponde a la fuente de prueba. Los movimientos de combate se inyectaron por separado.

![Recto al rostro en primera persona](contacto.jpg)

![Intercepción del recto con un guante en tercera persona](bloqueo.jpg)

![El guante del rival pasa junto a la cabeza](esquiva.jpg)

## Límites y siguiente prueba

La profundidad es una estimación monocular. Las colisiones usan esferas y cápsulas móviles. Hay que contrastar el alcance y la oclusión de puños con jugadores reales en distintas guardias, distancias y condiciones de luz. No se usó una webcam física. La repetición guarda solo la geometría normalizada del combate, junto con las órdenes clásicas si las hubo. El video queda fuera de la repetición.
