# RASANTE · Del salto al lago

El lago tiene relieve en las orillas, islas y agua en movimiento. Las nubes pasan a distintas distancias y un solo sol ilumina la llegada. El fondo más lejano conserva la panorámica original, proyectada sobre una cúpula. El agua usa un reflejo aproximado del sol y el hielo del espejo conserva su reflejo plano.

| Mismo punto de llegada | 2,5 segundos desde la apertura |
|---|---|
| ![Antes](antes-rsi5.jpg) | ![Ahora](lago-rsi5.jpg) |

| Tercera persona | Cámara del casco |
|---|---|
| ![Arco](arco-rsi5.jpg) | ![POV](casco-rsi5.jpg) |

[Detalle del visor y el reflejo sobre el hielo](visor-rsi5.jpg)

## Qué cambia al volar

- El giro toma fuerza con la velocidad. Con el traje inclinado se pierde sustentación y aumenta la resistencia. Recoger los brazos permite ganar velocidad y abrirlos amortigua la salida de la picada. Se conserva la asistencia vertical que sigue el perfil del valle.
- El cálculo de proximidad gira con el piloto y sigue las manos cuando se pliegan las alas. La cámara lenta interpola entre pasos de la simulación, excepto al chocar o cambiar de punto de control.
- El traje, la mochila, la visera, la cornisa y las botas tienen detalles nuevos. Las sombras, la nieve y las vetas cambian con la pendiente y la luz. La calidad baja desactiva las sombras dinámicas.
- La vela de 16 celdas sale de la mochila, mantiene las líneas unidas al arnés y acompaña el balanceo del cuerpo. Es una secuencia automática de 3,6 s al final del vuelo largo.

## Comprobaciones

| Prueba | Resultado |
|---|---|
| Ruta del arco y ruta exterior, control determinista | 15,033 s en Ojo de Hielo y 77,825 s en el valle. Cuatro vuelos sin impacto. |
| Picada en la entrada del Ojo | 14,700 s sin impacto. |
| [Partida de teclado original](teclas.json) | Se reprodujeron las 1.816 entradas. Esta versión llega en el paso 1.813 y descarta las tres restantes. Tiempo de 15,108 s y margen de 34,35 cm frente a los 15,133 s y 31,48 cm anteriores. [Estado esperado](vuelo-rsi5.json). |
| Simulación a 120 Hz | En las trayectorias medidas, la diferencia máxima entre la velocidad calculada y la distancia por paso fue 0,0064 m/s. Se verificó la trayectoria del guante derecho con una transformación 3D independiente. |
| Control y repetición | Cuatro vuelos de 4 km con hombros simulados a 5° y 17°. La guía completó 16 recorridos con demoras de 0 a 300 ms. Pasaron revancha, captura en órbita, reproducción cuadro a cuadro y exportación. |
| Navegadores | Chrome y Edge, versiones web y sin conexión. Se probaron calibración e interrupción de seguimiento con MediaPipe y tres imágenes generadas. La biblioteca conservó los doce accesos. |
| Imagen | 18 escenas de referencia y 18 instantes del despliegue. También se probaron la óptica con movimiento reducido y el cambio de calidad. |

## Rendimiento y límites

En Chrome 159, con una RTX 3060 Ti a 1280 × 720 y calidad alta, las seis pasadas de referencia por el Ojo con fantasma dieron 60 fps. Tres usaron un flujo de video simulado a 30 Hz. En estas últimas, el 95 % de los cuadros se presentó en 16,8 ms o menos. La mediana desde la marca de tiempo de la muestra hasta el envío del cuadro fue 36,4 ms y el percentil 95 fue 53,2 ms. Se midieron entre 28,1 y 29,7 lecturas por segundo, con un intervalo máximo de 83,3 ms.

Estas mediciones corresponden a un tramo fijo en ese equipo. Queda pendiente medir la respuesta de una webcam física, la exposición del sensor y el rendimiento en GPU integrada. Los dos clips locales duran 12 s, son mudos y no muestran al jugador. El recorrido largo es un montaje con controles programados. El del Ojo reproduce la partida de teclado.

## Reproducción local

Desde la carpeta del proyecto, con las dependencias instaladas, ejecutá los comandos siguientes. Las capturas y los videos se generan en `qa/rasante/`.

```sh
node tools/rasante.mjs
node tools/test-rasante-glide.mjs
node tools/test-rasante.mjs
node tools/test-rasante-horizon.mjs
node tools/test-rasante-horizon.mjs --canopy
node tools/test-rasante-vuelo.mjs
node tools/test-rasante-vision.mjs --web
node tools/bench-rasante.mjs --ghost
node tools/rasante-clip.mjs --tour
node tools/rasante-clip.mjs --replay
```
