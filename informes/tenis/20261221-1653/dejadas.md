# Tenis POV · Cómo llegar a una dejada

[Jugá en el navegador](https://gatdeguin.github.io/Juegos/Tenis.html?v=eca77059) · [Descargá Tenis](https://github.com/GatDeguin/Juegos/releases/download/tenis-red/Tenis-Offline.html)

Calibrá de frente, con los hombros y la cintura en cuadro. Al ver **Pelota corta**, acercate un paso a la webcam y sostené esa posición. Mové la raqueta hacia el aro antes del segundo pique. Después volvé a tu posición inicial para recuperar el fondo. Con **V** podés ver al avatar mientras lo probás.

## La misma pelota y el mismo movimiento

La pelota picaba a 2,20 m de la red y volvía a picar a 3,45 m. Antes, incluso con el máximo avance, el centro de la raqueta se quedaba a 5,99 m. Ahora puede llegar hasta 0,82 m de la red. En esta jugada el avatar alcanzó a pegarle a 2,64 m y la devolución cruzó al otro lado.

| Tiempo desde el golpe del rival | Antes | Ahora |
| --- | --- | --- |
| 1,02 s · Avance | ![Avance anterior](antes-102.jpg) | ![Avance actual](ahora-102.jpg) |
| 1,51 s · Contacto | ![Fuera de alcance](antes-151.jpg) | ![Drive junto a la red](ahora-151.jpg) |
| 1,79 s · Devolución | ![Pelota aún en el campo propio](antes-179.jpg) | ![Pelota en el campo rival](ahora-179.jpg) |

Capturas del juego en Chrome a 1280 × 720 con las mismas entradas simuladas y cámara de seguimiento. La prueba arranca desde el fondo, en cemento, con ayuda activa, sin viento y con un aumento del 16 % en la escala corporal detectada. La cámara acompaña al avatar.

## Qué cambió

- El avance usa el ancho de hombros y, cuando la cintura es visible, la altura del torso. Si se pierde el seguimiento, el avatar detiene su avance.
- Con el aro activado, un paso inicia la carrera. El juego calcula dónde frenar según el efecto y el pique. El jugador sigue controlando la posición lateral y la altura de la raqueta.
- El contacto sigue siendo válido cuando el efecto cortado hace que la pelota retroceda después del primer pique. Las devoluciones asistidas desde abajo de la cinta salen con más ángulo.
- El avance manual con la rueda también llega a la red. Al empezar un nuevo saque, el sacador vuelve al fondo.

## Verificación

Con `ONLY=te` y `TENIS_CORTAS=1`, ejecutá `node tools/test.mjs`. La prueba inyecta posturas simuladas en el control de Tenis. Combina cuatro posiciones de origen, tres profundidades, tres superficies y 30, 60 y 120 Hz de simulación de cuadros. En las 108 jugadas asistidas hubo contacto y el simulador de trayectoria proyectó un primer pique válido del lado contrario. No equivale a una tasa de acierto para una persona.

También se probaron la mano izquierda, el lado opuesto, tiros laterales, detección a 12 Hz sin caderas visibles, un golpe centrado y otro descentrado sin ayuda, reposo, pérdida de señal y reacción tardía. En una prueba aparte se usó MediaPipe con video simulado para verificar la calibración, el avance y el regreso al fondo. Falta validarlo con una persona frente a una webcam física.
