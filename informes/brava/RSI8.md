# BRAVA · El agua bajo la tabla

[Jugar](https://gatdeguin.github.io/Juegos/Brava.html) · [Biblioteca](https://gatdeguin.github.io/Juegos/) · [Ronda anterior](RSI7.md) · [Mediciones](serie-rsi8.json)

En el giro hacia la pared, el canto derecho se hunde y lanza un abanico de gotas. El izquierdo se despega y deja de generar espuma. Cuando la tabla despega por completo, las gotas que ya salieron siguen cayendo. Para ver el cambio, seguí la estela junto al pie trasero en la primera fila.

| [Versión anterior](https://github.com/GatDeguin/Juegos/commit/9c0bacefe37c70ea511c85c43900d353a1145287) | Octava ronda |
| --- | --- |
| ![Giro anterior](base-giro-rsi8.jpg) | ![Giro con carga sobre el canto derecho](giro-rsi8.jpg) |
| ![Tubo anterior en POV](base-roce-rsi8.jpg) | ![Reflejos del sol y roce en POV](roce-rsi8.jpg) |
| ![Grab anterior](base-aereo-rsi8.jpg) | ![Grab con rotación de cadera y caída de la correa](aereo-rsi8.jpg) |
| ![Recepción anterior](base-recepcion-rsi8.jpg) | ![Primer contacto con el agua](recepcion-rsi8.jpg) |

Las capturas son del juego en Chrome a 1280 × 720 con los mismos controles. Las ondas producidas por el viento cambian la inclinación de la superficie que refleja el cielo. La tabla, el apoyo de los pies y el origen de las gotas comparten el mismo perfil. El agua recibe la sombra del surfista. Al girar, las caderas siguen a la tabla mientras los hombros anticipan la salida.

## Qué se comprobó

- Se repitieron cuatro recorridos de 45 segundos a 60 pasos por segundo. Coincidieron las posiciones, los contactos, los saltos y los puntajes con la versión anterior. En Chrome con una RTX 3060 Ti, la mediana del percentil 95 de tres tandas de 135 cuadros fue de 16,8 ms en ambas versiones.
- En el recorrido con agarre hubo al menos un punto de apoyo en los 2.511 pasos sobre el agua. Se probaron 50 puntos de los cantos por paso. A más de 17 cm de altura se registraron 9.000 puntos secos y ninguna emisión nueva. Se siguieron 274 gotas a intervalos de medio paso y se comprobó su aceleración vertical de −9,81 m/s².
- Las pruebas de las manos incluyeron 729 contactos con la pared y 99 cuadros de agarre en cada cámara. Se probaron la detección de postura con video simulado, las versiones web y sin conexión, la grabación con y sin sonido y la liberación de las pistas.
- Se compararon 144 imágenes en movimiento por versión, con controles de exposición, detalle y saltos entre cuadros. La tabla muestra la fracción media de píxeles con al menos un canal en 253 o más sobre 255. Este dato sirve para detectar pérdida de detalle en los blancos.

| Secuencia | 3ª anterior | 3ª actual | POV anterior | POV actual |
| --- | ---: | ---: | ---: | ---: |
| Entrada | 2,51 % | 2,21 % | 1,59 % | 1,49 % |
| Roce | 2,30 % | 1,98 % | 1,57 % | 1,46 % |
| Salto y recepción | 1,95 % | 1,65 % | 1,69 % | 1,55 % |

## Cómo repetir la comparación

Usá una carpeta de salida nueva para conservar los resultados anteriores.

```sh
node tools/brava.mjs
node tools/brava-loop.mjs 9c0bace revision-cantos
node tools/test-brava.mjs
node tools/test-menu.mjs
```

1. Abrí `qa/brava/revision-cantos/ciega.html` antes de mirar el comparador. Los seis pares aparecen en orden aleatorio. Cada versión aparece tres veces a cada lado. Se puede marcar un empate y anotar qué detalle influyó en cada elección. El JSON guarda la referencia y la huella de la compilación.
2. En `comparar.html`, reproducí el fragmento que llamó la atención. Recorré los cuadros con el deslizador y cambiá de cámara. Revisá si la espuma se adelanta a la tabla, si las yemas atraviesan el agua o si el cuerpo cambia de postura de golpe.
3. Para contrastar con una filmación, elegí un video local de surf con encuadre y maniobra similares en la prueba a ciegas. Otra persona puede evaluar el par sin conocer el orden. Ambas tomas duran 1,6 segundos, sin sonido, a 640 × 360 y 15 cuadros por segundo. La referencia se procesa en el navegador.

## Exportación

La repetición interpola la pose entre pasos de física. Para los MP4 de demostración se renderizan ocho instantes por cuadro durante 1/240 de segundo y se promedian en luz lineal. Así se mantiene legible la mano en movimiento. Esta operación se hace durante la exportación externa. El botón del juego graba los mejores ocho segundos en tiempo real.

Con FFmpeg en el PATH, este comando genera dos videos de 12 segundos en 1080p con audio estéreo, uno limpio y otro con el esquema de la postura simulada.

```sh
node tools/brava-clip.mjs --ola --duo
```

Se comprobó la integración de color con un cálculo independiente en 58.827 muestras de canal por cámara. El error absoluto medio fue de 0,23 niveles sobre 255 en el tubo y 0,16 durante el aéreo.

## Límites

La ola es una superficie animada, el horizonte usa una textura y la postura es procedural. La regularidad de la pared y la flexión de las articulaciones todavía delatan la simulación. Se comprobó el funcionamiento de la prueba a ciegas con datos de ensayo y se descartaron esas respuestas. Faltan evaluaciones humanas con filmaciones de referencia y una prueba con una webcam física.
