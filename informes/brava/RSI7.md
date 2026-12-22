# BRAVA · Cómo cambia el tubo en movimiento

[Jugar en Punta Aguja](https://gatdeguin.github.io/Juegos/Brava.html) · [Biblioteca](https://gatdeguin.github.io/Juegos/) · [Ronda anterior](RSI6.md) · [Mediciones](serie-rsi7.json)

El labio de la ola se estira en una lámina fina antes de romperse en gotas. La primera ola es más cerrada, la segunda deja más espacio para girar y la tercera levanta el techo del tubo. Con el sonido activado se escucha cómo la rompiente pasa de derecha a izquierda y cómo cambia el ruido de los cantos al salir del agua.

| [Versión anterior](https://github.com/GatDeguin/Juegos/commit/3dc95640dcda54476c739295bfe1ec2855753ee6) | Séptima ronda |
| --- | --- |
| ![Giro anterior](base-giro-rsi7.jpg) | ![Giro y cambio de apoyo](giro-rsi7.jpg) |
| ![Tubo anterior en tercera persona](base-tubo-rsi7.jpg) | ![La cresta cae en láminas y espuma](tubo-rsi7.jpg) |
| ![Roce anterior en POV](base-roce-rsi7.jpg) | ![Roce visto desde la tabla](roce-rsi7.jpg) |
| ![Aéreo anterior](base-aereo-rsi7.jpg) | ![Flexión de caderas y hombro al agarrar el canto](aereo-rsi7.jpg) |

Las imágenes salen de WebGL a 1280 × 720 con la misma secuencia de controles. La comparación local también permite ver tres fragmentos en movimiento en ambas cámaras.

## Qué se midió

Se compararon 144 cuadros por versión repartidos entre entrada, roce y salto. En cada fragmento se midieron 24 imágenes a 640 × 360 con un intervalo de cuatro pasos de simulación. La tabla muestra la proporción media de píxeles con al menos un canal RGB en 253 o más sobre 255. Es un indicador de exposición. Una imagen más oscura también puede bajar este valor, por eso se controlan el brillo y el detalle local por separado.

| Momento | Tercera persona anterior | Tercera persona actual | POV anterior | POV actual |
| --- | ---: | ---: | ---: | ---: |
| Entrada | 8,27 % | 2,51 % | 4,76 % | 1,59 % |
| Roce | 6,98 % | 2,30 % | 4,90 % | 1,57 % |
| Salto y recepción | 10,66 % | 1,95 % | 5,46 % | 1,69 % |

- Los cuatro recorridos de 45 segundos conservaron trayectorias y puntajes. El comparador comprueba la repetición al volver al mismo instante y señala el mayor cambio de color entre cuadros consecutivos de cada fragmento.
- En Chrome con una RTX 3060 Ti, la mediana de los percentiles 95 de tres tandas de 135 fotogramas fue de 16,8 ms por fotograma en ambas versiones. Se alternó el orden de las mediciones. Las lecturas de imágenes y la codificación de video se hicieron fuera de esas tandas.
- El traje comparte una malla desde el cuello hasta ambos tobillos. Los codos se flexionan dentro de mangas continuas. Se midieron los desplazamientos de los vértices durante 2.701 estados y se comprobó que el talón y el antepié apoyaran sobre la tabla. Las pruebas de roce y agarre se mantuvieron.
- En el centro de la ola, el ancho entre la pared y el labio fue de 4,12, 4,67 y 4,23 m a los 9, 22 y 35 segundos respectivamente en el recorrido con agarre.
- La prueba del navegador verificó la grabación con y sin sonido, la liberación de las pistas y los controles por video simulado. La pista de audio procede del juego. La cámara se solicita sin micrófono.

## Cómo repetir el bucle

Desde la raíz, con las dependencias instaladas y Chrome disponible, elegí una carpeta de comparación nueva para conservar los resultados anteriores.

```sh
node tools/brava.mjs
node tools/brava-loop.mjs 3dc9564 revision-ola
node tools/brava-rsi.mjs revision-vistas
node tools/test-brava.mjs
node tools/test-menu.mjs
```

Abrí `qa/brava/revision-ola/comparar.html` y elegí **En movimiento**. Podés cambiar de cámara, recorrer cada fragmento cuadro a cuadro y arrastrar el divisor para ver las diferencias. Revisá especialmente las uniones del traje, el contacto de la mano y la continuidad del labio de la ola.

Para grabar una demostración limpia de 12 segundos con sonido estéreo se necesita FFmpeg en el PATH.

```sh
node tools/brava-clip.mjs --ola --limpio
```

Al omitir `--limpio` se incluye un esquema de la postura simulada. Usá la variable de entorno `BRAVA_CLIP` para asignar un nombre de MP4 distinto a cada copia.

## Qué queda por validar

La espuma sigue un modelo paramétrico, el horizonte usa una textura y el surfista tiene animación procedural. La escena aún se reconoce como un videojuego, sobre todo en la repetición de los reflejos lejanos y en el movimiento de los hombros. Queda probar el control ante una webcam física y comparar la percepción de movimiento con filmaciones reales.
