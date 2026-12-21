# RASANTE · La revancha del Ojo de Hielo

[Jugar en la biblioteca](https://gatdeguin.github.io/Juegos/Rasante.html) · [Vuelta anterior](RSI2.md)

Completá un vuelo sin chocar ni volver a un control. Al repetir el recorrido, el piloto celeste sigue tu mejor trayectoria limpia. El reloj compara tiempos en el mismo punto de la pista. Un valor negativo en verde indica que vas ganando. **G** muestra u oculta el fantasma.

La primera marca se genera a partir de esta versión. Los récords anteriores se conservan. Cada recorrido guarda en el navegador su propia trayectoria a 20 Hz, sin imágenes, puntos del cuerpo ni entradas de control. Si el almacenamiento está bloqueado, la trayectoria dura hasta que se cierre o recargue la página.

## Dos pilotos en la curva

El primer prototipo del duelo perdía al rival detrás del traje amarillo. La vista de seguimiento ahora se desplaza suavemente según la distancia y el rumbo de ambos pilotos. Las tres capturas corresponden al mismo paso físico, a 1.605 m del inicio del valle.

| Cámara centrada | Seguimiento ajustado | Desde el casco |
| --- | --- | --- |
| [![El traje tapa al rival](antes-rsi3.jpg)](antes-rsi3.jpg) | [![Rival visible junto al ala derecha](despues-rsi3.jpg)](despues-rsi3.jpg) | [![Vista del arco y del fantasma desde el casco](casco-rsi3.jpg)](casco-rsi3.jpg) |

La prueba dibuja cada toma dos veces, con el rival y sin él, conservando la cámara. Cuenta los píxeles que cambian de forma apreciable en una región de 170 × 170 alrededor del rival. En las dos rutas, a 1.605 y 1.615 m, la cámara centrada dejó **0 píxeles** visibles del fantasma. Con el ajuste quedaron entre **1.035 y 1.146**. La prueba también revisa la entrada a la curva, donde un primer ajuste basado solo en el rumbo del jugador perdía visibilidad.

## Repetición y clip

- **Mejor paso** vuelve al instante de mayor proximidad. **O** pausa y habilita la órbita. Arrastrá para girar, acercate con la rueda o dos dedos y avanzá con las flechas. **Foto** descarga el cuadro en PNG sin interfaz ni webcam.
- En **Clip 12 s**, la posición del piloto determina los cortes del Ojo de Hielo. La cámara pasa al casco antes del arco, vuelve al traje, gira sobre el reflejo y termina junto a la cascada. El juego permite descargar un WebM. Se verificó además una exportación local MP4 de 360 cuadros a 1280 × 720 con controles de teclado automatizados.

## Qué se midió

- En Chrome se completaron dos vuelos, con una recarga intermedia. El primero duró 14,675 s y el segundo 15,167 s. El resultado mostró **+0,49 s**. El recorrido de 4 km terminó en 77,90 s sin choques. Se probaron el cambio a POV, el reinicio, la reproducción cuadro a cuadro y las descargas. Se revisó también el diseño a 390 × 844.
- En las dos trayectorias de prueba, el error máximo de posición al interpolar el fantasma frente a la simulación a 120 Hz fue de 8,45 mm. El error temporal quedó por debajo de 0,71 ms. Los archivos serializados ocuparon unos 12 kB en la práctica y 60 kB en el valle.
- La prueba de rendimiento usó una GeForce RTX 3060 Ti, calidad alta, 1280 × 720 efectivos y la misma trayectoria sin interfaz. Se alternaron tres pasadas por condición. En Chrome 159 y Edge 159, con el fantasma visible, se midieron **60 fps** con y sin seguimiento. Los intervalos entre cuadros fueron de 16,7 ms en la mediana y 16,8 ms en el percentil 95. La versión anterior en Chrome dio el mismo resultado.
- Con seguimiento, desde la entrega de la imagen al detector hasta el render, la mediana y el percentil 95 fueron de 37,0 y 38,9 ms en Chrome y de 37,3 y 38,7 ms en Edge. Se utilizó MediaPipe con imágenes generadas. Se verificaron calibración, giro, pérdida de seguimiento, recuperación y cambio a teclado. Queda pendiente medir la respuesta de una persona con webcam física de extremo a extremo.

## Cómo reproducir la comparación

Desde la raíz del repositorio, con las dependencias instaladas y Chrome disponible, ejecutá los siguientes comandos en orden. El ensayo de revancha genera la toma que usa el exportador.

```sh
node tools/rasante.mjs
node tools/test-rasante-ghost.mjs
node tools/test-rasante-framing.mjs --before
node tools/test-rasante-framing.mjs
node tools/test-rasante-rematch.mjs --video
node tools/rasante-clip.mjs --duel
node tools/bench-rasante.mjs --ghost
```

Las capturas y el clip quedan en `qa/rasante/rsi3/`. El siguiente ensayo debería medir cuánto se distingue al rival en pantallas angostas, donde el juego reduce el desplazamiento lateral de la cámara.
