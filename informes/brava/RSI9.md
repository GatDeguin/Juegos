# BRAVA · Dónde rompe la ola

[Jugar en Punta Aguja](https://gatdeguin.github.io/Juegos/Brava.html) · [Biblioteca](https://gatdeguin.github.io/Juegos/) · [Ronda anterior](RSI8.md) · [Mediciones](serie-rsi9.json)

En el giro, mirá a la derecha del faro. La cresta pierde altura al alejarse del surfista. Al entrar al tubo, la parte delgada del labio deja pasar el color del cielo. La espuma rebota donde el agua que cae se encuentra con la superficie. El viento arrastra las gotas más finas desde lo alto de la cresta.

| [Versión anterior](https://github.com/GatDeguin/Juegos/commit/4c787ce047749a5af970c2dd20cd365201d59b6b) | Novena ronda |
| --- | --- |
| ![Giro en RSI 8](base-giro-rsi9.jpg) | ![La rompiente pierde altura en la distancia](giro-rsi9.jpg) |
| ![Tubo en RSI 8](base-tubo-rsi9.jpg) | ![Luz transmitida y rebote en la base de la cortina](tubo-rsi9.jpg) |
| ![Roce en RSI 8](base-roce-rsi9.jpg) | ![Salida del tubo desde la tabla](roce-rsi9.jpg) |
| ![Aéreo en RSI 8](base-aereo-rsi9.jpg) | ![Apoyo trasero y caída de la correa al despegar](aereo-rsi9.jpg) |

Las capturas provienen del juego a 1280 × 720 con la misma secuencia de controles. Durante las pruebas se descartó una variante que ocultaba la cresta al abrir la curva demasiado pronto.

## Apoyo y movimiento

El apoyo trasero se construyó en Blender 5.3 con tres paneles de goma, dos canales, un arco y un tope elevado. La geometría exportada tiene 3.996 vértices y 7.980 triángulos. El juego agrega el relieve de la goma y su respuesta a la luz.

Las primeras revisiones mostraron que el cabo cruzaba el empeine y que el pie quedaba demasiado adelante. Al corregir la postura, la prueba de contacto detectó que el talón quedaba sobre una ranura. Se desplazó el pie 12 mm hacia el centro de la pieza lateral y se amplió la zona de apoyo. Se midió la distancia desde la planta hasta los triángulos de la pieza empaquetada. Seis vértices del talón y 53 del antepié quedaron a menos de 1 mm de la superficie.

La correa sale de la tobillera y se curva sobre la cola. Se resuelve de nuevo en cada instante de la repetición. La desviación máxima frente a su longitud de 1,71 m fue de 0,36 mm en 2.701 estados. La geometría de las rodillas y las costuras del traje responden a la flexión.

## Pruebas de la ola

- Se midieron 2.002 intersecciones de la lámina con el oleaje de base. El error vertical máximo al resolver la curva fue de 0,46 mm. Es una medida del cálculo geométrico interno. El material agrega ondas pequeñas en la GPU.
- Se mantuvieron la trayectoria, los contactos, las recepciones y los puntajes en cuatro recorridos de 45 segundos. La prueba de repetición volvió al mismo punto después de cambiar de cámara y saltar a otro tramo.
- En Chrome con una RTX 3060 Ti, la mediana de los percentiles 95 de tres tandas de 135 intervalos por versión fue de 16,8 ms. Los videos externos se codificaron por separado.
- Se probaron las versiones web y sin conexión con una entrada de video simulada, el registro de la repetición con y sin audio y el cierre de las pistas. Se verificaron las dos portadas animadas y los 13 enlaces de la biblioteca.

## Cómo encontrar cambios bruscos de luz

El comparador analiza 144 cuadros por versión en seis secuencias. Divide cada imagen de 640 × 360 en 192 regiones de 40 × 30 píxeles. Si el brillo medio de una región sale del intervalo de sus dos cuadros vecinos, registra la distancia al límite más cercano. Así se pueden encontrar destellos pequeños que apenas cambian el promedio de toda la pantalla.

La tabla muestra el percentil 99 de esas variaciones locales, en niveles de brillo sobre 255. Un objeto que atraviesa el encuadre también cambia la medida. Conviene mirar los recortes antes de modificar la iluminación.

| Tramo | 3ª anterior | 3ª actual | POV anterior | POV actual |
| --- | ---: | ---: | ---: | ---: |
| Entrada | 24,43 | 21,72 | 25,30 | 23,95 |
| Roce | 22,76 | 21,77 | 26,18 | 26,16 |
| Salto y recepción | 18,23 | 17,79 | 25,16 | 26,10 |

En el salto aumentó la variación en POV. En el pico de esa secuencia se ve pasar la franja clara de la tabla al elevar la punta. En los demás tramos se ven reflejos móviles y espuma.

## Cómo reproducir el bucle

Elegí una carpeta de salida nueva y usá Chrome con WebGL 2.

```sh
node tools/brava.mjs
node tools/brava-loop.mjs 4c787ce revision-rompiente
node tools/test-brava.mjs
node tools/test-menu.mjs
```

1. Abrí `qa/brava/revision-rompiente/ciega.html` para comparar las tomas en orden aleatorio o contrastar un video local de referencia.
2. En `comparar.html`, elegí **En movimiento** y **Revisar cambio local**. La ampliación muestra la región seleccionada antes, durante y después del cambio en ambas versiones.
3. Para preparar las dos versiones del video de 12 segundos con FFmpeg instalado, ejecutá `node tools/brava-clip.mjs --ola --duo`.

El apoyo se puede regenerar con los [archivos de Blender](../../tools/brava-tail). Las posiciones y la forma se definen en `parts.json`.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/brava-tail/10_traction.py -- qa/brava/tail --blend
node tools/brava-tail/pack.mjs qa/brava/tail/traction.json
node tools/test-brava-ola.mjs
```

## Límites

La animación sigue siendo reconocible como una simulación, en particular en la regularidad del tubo y la postura de las piernas. La refracción y el rocío son aproximaciones en tiempo real. Se verificaron las herramientas de comparación con capturas del juego. Quedan por hacer la prueba de percepción con personas y filmaciones reales y una sesión ante una webcam física.
