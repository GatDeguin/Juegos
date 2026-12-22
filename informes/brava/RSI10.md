# BRAVA · Cómo se sostiene el surfista dentro del tubo

[Jugar en Punta Aguja](https://gatdeguin.github.io/Juegos/Brava.html) · [Biblioteca](https://gatdeguin.github.io/Juegos/) · [Ronda anterior](RSI9.md) · [Posturas](postura-rsi10.json) · [Comparación de las tomas](serie-rsi10.json)

En el primer tubo, seguí la rodilla trasera desde la entrada hasta el roce con la ola. En el salto, mirá cuánto horizonte sigue a la vista al agarrar la tabla. Las dos columnas muestran la misma partida y el mismo instante a 1280 × 720.

| [RSI 9](https://github.com/GatDeguin/Juegos/commit/9dc28ecd86ed0849f906a79fbaea42b9c1923da1) | RSI 10 |
| --- | --- |
| ![Postura anterior](base-tubo-rsi10.jpg) | ![La pelvis absorbe el giro y se flexionan ambas piernas](tubo-rsi10.jpg) |
| ![Cresta anterior](base-roce-rsi10.jpg) | ![Borde de la lámina y espuma en POV](roce-rsi10.jpg) |
| ![Aéreo anterior](base-aereo-rsi10.jpg) | ![Apoyo de ambas piernas al agarrar el canto](aereo-rsi10.jpg) |
| ![La cámara anterior miraba hacia el canto](base-salto-pov-rsi10.jpg) | ![Agarre sin perder de vista el horizonte](salto-pov-rsi10.jpg) |
| ![Último tubo anterior](base-tercero-rsi10.jpg) | ![Último tubo con la cámara más baja](tercero-rsi10.jpg) |

## Dónde quedaba la rodilla

La animación conservaba el largo de ambas piernas, pero en ciertas flexiones la rodilla trasera quedaba por debajo del tobillo. Para detectarlo se midió la posición de la articulación en el sistema de coordenadas de la tabla. Cada recorrido dura 45 segundos y aporta 2.701 muestras, contando la inicial.

| Recorrido | Rodilla trasera bajo el tobillo en RSI 9 | En RSI 10 | Altura mínima actual sobre el plano de la tabla |
| --- | ---: | ---: | ---: |
| Con agarre | 1.404 | 0 | 30,7 cm |
| Normal | 1.399 | 0 | 30,7 cm |
| Difícil | 1.403 | 0 | 30,2 cm |
| Reserva | 1.406 | 0 | 30,8 cm |

La pelvis compensa la inclinación de la tabla. La dirección de flexión de cada rodilla gira con su pie. La cabeza conserva su propia amortiguación. Una primera prueba transmitía golpes de la tabla a la cabeza y se descartó.

El [perfil de Blender](../../tools/brava-leg) tiene 29 secciones de 32 puntos. La malla en reposo aporta los volúmenes de cuádriceps, rótula, gemelos y tendón de Aquiles. El juego refleja el perfil, lo une a la cadera y lo flexiona según la postura. La prueba automática verifica el movimiento de ambas piernas, la continuidad del traje y el apoyo en la tabla. En las cuatro rutas se mantuvieron el recorrido y el puntaje.

## La salida de la ola

La presión cambia a lo largo de la cresta. Algunas secciones se deshacen antes de llegar al fondo. La caída de la lámina combina la curva del tubo con una trayectoria de gravedad y el rocío sigue el borde. En 1.999 cruces con la superficie de base, el error vertical máximo del cálculo interno fue de 0,48 mm. La espuma y la refracción son aproximaciones visuales.

El comparador analiza diez secuencias de 24 cuadros por versión. **Ver menor apertura** selecciona el instante con menos píxeles cálidos cerca del horizonte en los tubos. Es una ayuda para revisar el encuadre de este atardecer. El color cambia con la luz, de modo que la medida no equivale al área física de la salida.

**Revisar cambio local** amplía la región con el mayor cambio de brillo respecto de los dos cuadros vecinos. Se revisaron 60 recortes y ocho encuadres de salida. La tabla muestra el percentil 99 de esas variaciones locales, en niveles sobre 255.

| Secuencia | 3ª anterior | 3ª actual | POV anterior | POV actual |
| --- | ---: | ---: | ---: | ---: |
| Entrada | 21,72 | 21,50 | 23,95 | 24,83 |
| Roce | 21,77 | 21,30 | 26,16 | 24,13 |
| Salto y recepción | 17,79 | 18,23 | 26,11 | 20,32 |
| Segundo tubo | 23,14 | 21,58 | 29,52 | 27,84 |
| Último tubo | 22,22 | 22,52 | 23,56 | 21,75 |

El valor bajó en siete secuencias. En las otras tres subió entre 0,30 y 0,88 niveles. La medición incluye los reflejos que se desplazan y los objetos que cruzan el cuadro.

## Rendimiento y pruebas

La primera variante tardó 33,3 ms frente a 17 ms en la mediana del percentil 95. Se descartó el recorte duro de la espuma, se simplificaron las muestras del agua y se precalcularon las funciones de la malla regular. El bucle contrasta esos valores con el cálculo directo y conserva el límite de rendimiento original.

En la comparación final con Chrome y una RTX 3060 Ti, las tres tandas de 135 intervalos dieron un percentil 95 de 16,8 ms en ambas versiones a 720p. Se probaron la edición web y la autónoma con entrada simulada de video, el cierre de la cámara, la grabación con y sin audio, la repetición y los 13 enlaces de la biblioteca. El comparador se verificó a 1280 y 390 píxeles de ancho.

## Reproducir

Usá un nombre nuevo para la carpeta de comparación.

```sh
node tools/brava.mjs
node tools/brava-loop.mjs 9dc28ec revision-postura
node tools/brava-posture.mjs
node tools/test-brava.mjs
node tools/test-menu.mjs
```

En `qa/brava/revision-postura/`, abrí `comparar.html` o `ciega.html`. Podés cargar una referencia de video local en la prueba a ciegas. Los videos de 12 segundos se generan aparte con `node tools/brava-clip.mjs --ola --duo` y FFmpeg. Para regenerar el perfil con Blender 5.3, ejecutá el siguiente comando y copiá el `leg.json` resultante a `src/brava/` antes de compilar.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/brava-leg/10_leg.py -- qa/brava/pierna --views
```

## Límites

Todavía se perciben pliegues pronunciados en la cadera durante el salto y cierta regularidad en la pared de la ola. Las pruebas de geometría y brillo ayudan a encontrar errores de la simulación. Quedan pendientes una sesión ante una webcam física y una prueba de percepción con personas frente a filmaciones reales.
