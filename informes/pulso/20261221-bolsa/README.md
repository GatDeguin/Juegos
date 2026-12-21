# Pulso Boxing · Bolsa pesada

21 de diciembre de 2026 · Base `54f8452`

Entrá en **Entrenamiento → Bolsa pesada**. En Bolsa libre, el entrenamiento dura hasta que lo terminás desde la pausa. En Precisión, buscá el aro iluminado con la mano indicada durante 60 segundos. El reloj empieza con el primer golpe. El récord solo se guarda al completar el desafío.

## Qué se siente

La bolsa se mueve con cada impacto. Si se aleja en pleno balanceo, tu siguiente golpe puede quedar corto. Un golpe descentrado la hace girar. El blanco se mueve y se hunde con la superficie. La lectura de potencia de 0 a 100 sirve para comparar impactos dentro del juego.

Los puños 3D de la webcam y las trayectorias de los controles clásicos pasan por la misma detección de contacto. La simulación de péndulo y torsión utiliza el paso de 60 Hz del combate. La puntuación de Precisión comprueba la mano y la distancia al centro sobre la superficie de la bolsa, descontando giro e inclinación. La racha suma puntos adicionales y se corta tras un error o 2,5 segundos sin acertar.

## Pruebas

- `node tools/build.mjs --pulso` compiló la página y el HTML autónomo.
- `node tools/test-bolsa.mjs` comprobó los cuatro controles, la retracción del guante, el balanceo, la torsión, los fallos laterales y de alcance, 16 aciertos seguidos, el fin del desafío a los 3.600 pasos y el guardado separado de récords. También probó trayectorias simuladas a 15, 20, 30 y 60 Hz.
- `node tools/test-boxeo.mjs` y `node tools/test-hands.mjs` pasaron las pruebas de combate y seguimiento.
- En Chrome, la versión local y la versión sin conexión registraron golpes altos y bajos. Se verificaron la pausa, el resumen, la repetición de la práctica, el cambio de vista y la salida. Para probar la pantalla final en el navegador se adelantó el reloj. La prueba de simulación recorrió los 60 segundos completos.
- En la emulación táctil de Chrome entraron cuatro golpes con cuatro toques. Se revisaron vistas de 390 × 844 y 844 × 390.
- MediaPipe detectó los 33 puntos de pose con una fuente simulada. Después se inyectó un recto controlado al nivel de la pose normalizada. Se verificó que el reloj se detuviera al perder la imagen y que la recuperación no duplicara el golpe. No se utilizó una cámara física ni se midió fuerza real.
- La verificación de integridad del ZIP identificó un único cambio respecto de la edición anterior, `Pulso.html`.

## Capturas del juego en Chrome

![Precisión con teclado](precision.jpg)

![Impacto con trayectoria simulada](impacto.jpg)

![Vista lateral](lateral.jpg)

![Resumen de práctica libre](resumen.jpg)

[Ver la vista táctil vertical](movil.jpg)
