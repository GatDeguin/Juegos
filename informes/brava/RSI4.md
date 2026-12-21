# BRAVA · Agarrá la tabla en el aire

[Jugar en Punta Aguja](https://gatdeguin.github.io/Juegos/Brava.html) · [Biblioteca](https://gatdeguin.github.io/Juegos/) · [Vuelta anterior](RSI3.md)

![El surfista agarra el canto con la mano derecha al despegar de la rampa](cine-rsi4.jpg)

En la rampa, estirá las piernas para despegar. Extendé la derecha y mantenela un momento mientras el surfista agarra la tabla. Volvé a flexionar las rodillas para amortiguar la caída. Con teclado, soltá **Espacio**, mantené **M** y volvé a presionar **Espacio** antes de tocar el agua. En pantalla táctil usá **Bajar** y **Mano**.

## El mismo salto desde las dos cámaras

Las dos versiones recibieron la misma secuencia de controles simulados. En la primera fila se ve el cambio de postura a los 15,27 s. En la segunda, una décima de segundo después, se ve dónde apoya la mano y cómo continúa el océano detrás de la cresta.

| Versión anterior | Cuarta vuelta |
| --- | --- |
| ![Aéreo anterior en tercera persona](aereo-antes-rsi4.jpg) | ![El surfista baja el tronco y agarra el canto](aereo-ahora-rsi4.jpg) |
| ![POV anterior con el borde de la superficie visible](pov-antes-rsi4.jpg) | ![POV del agarre con el agua hasta el horizonte](pov-ahora-rsi4.jpg) |

- El agarre se confirma al mantener la palma en el canto durante nueve pasos seguidos de la simulación, equivalentes a 0,15 s. Una recepción limpia suma 350 puntos por el multiplicador de la cadena. Un toque fugaz o una caída dejan el bonus en cero.
- La espuma sigue las posiciones anteriores de la tabla. Conserva la curva del giro, se interrumpe durante el vuelo y se ensancha donde aterrizás.
- **Mejores 8 s** tiene en cuenta el puntaje, el roce y el aterrizaje. **Cine** alterna el plano exterior con el POV del tubo. **C** devuelve el control de la cámara sin cambiar la preferencia de la próxima partida. Con movimiento reducido, Cine empieza desactivado.
- Podés revisar la repetición a **0,5×**. **Guardar 8 s** vuelve a velocidad normal y exporta solo la escena 3D, sin sonido, controles ni imagen de la webcam. La disponibilidad y el formato dependen del navegador.

## Pruebas

| Prueba | Resultado |
| --- | --- |
| Misma ola con y sin cambios de cámara | Los 2.701 estados coincidieron en Chrome. |
| Recorrido de referencia con agarre | Tres líneas perfectas y tres agarres. La trayectoria, velocidad, altura, roce y recepciones coincidieron con el recorrido sin agarre. |
| Tecla mantenida desde antes del salto | Un solo bonus por aterrizaje en las rutas normal, difícil y exterior. |
| Montaje de referencia | El tramo va de 34,40 a 42,40 s. Se vuelve a tercera persona antes del salto y quedan 0,40 s de espuma después de tocar el agua. |
| Repetición en pantalla angosta | Se comprobaron los controles y el redibujado al cambiar entre 320 × 640, 390 × 844 y 844 × 390 con la repetición pausada. |
| Entrada de cámara | MediaPipe procesó video simulado en las versiones web y sin conexión. Se probaron calibración, gestos, pérdida de señal, permiso denegado y cierre de la pista. |

En Chrome 159 con una GeForce RTX 3060 Ti a 1280 × 720, las tres series de 135 cuadros dieron una mediana de 16,7 ms y un percentil 95 de 16,8 ms, igual que en la versión anterior. Ningún cuadro de esas series superó 33,3 ms. Estas mediciones corresponden al render del recorrido, sin inferencia de pose.

### Reproducir

Desde la raíz, con las dependencias instaladas y Chrome disponible, ejecutá lo siguiente.

```sh
node tools/brava.mjs
node tools/test-brava-grab.mjs
node tools/test-brava-agua.mjs
node tools/test-brava.mjs
node tools/brava-rsi.mjs rsi4
node tools/brava-clip.mjs --ola
```

El último comando usa FFmpeg y genera un clip de 12 s en 1080p con una pose simulada. Para regenerar las dos vistas previas del menú, agregá `--portadas` al comando de `brava-rsi.mjs`.

La mano se ancla al canto por la palma. En el plano bajo, la tabla todavía puede tapar parte de los dedos. La próxima prueba es medir la colocación de las yemas desde el costado y repetir el gesto con una webcam física. Las pruebas de esta vuelta usaron entradas sintéticas.
