# BRAVA · Manos y cresta

[Jugar en Punta Aguja](https://gatdeguin.github.io/Juegos/Brava.html) · [Biblioteca](https://gatdeguin.github.io/Juegos/) · [Versión anterior](RSI5.md)

En la tercera fila se ve el cambio más grande. Al rozar la pared de la ola, el puño de neopreno ocultaba los dedos. La cámara ahora sigue el alcance del brazo y la estela nace de las yemas que tocan el agua. El salto permite ver el otro lado de la cresta.

| [Versión anterior](https://github.com/GatDeguin/Juegos/commit/d19bf22a8122ff23239999965018ec1c2ca2a3d4) | Sexta vuelta |
| --- | --- |
| ![Giro anterior](base-giro-rsi6.jpg) | ![Rocío que sale del labio de la ola](giro-rsi6.jpg) |
| ![Tubo anterior en tercera persona](base-tubo-rsi6.jpg) | ![Entrada al tubo con el codo más bajo](tubo-rsi6.jpg) |
| ![Roce anterior en primera persona](base-roce-rsi6.jpg) | ![Yemas y estela en primera persona](roce-rsi6.jpg) |
| ![Aéreo anterior en primera persona](base-agarre-rsi6.jpg) | ![Agarre y reverso de la cresta](agarre-rsi6.jpg) |
| ![Recepción anterior](base-caida-rsi6.jpg) | ![La cresta continúa hacia el mar tras el aterrizaje](caida-rsi6.jpg) |

Las capturas proceden del juego en Chrome con los mismos controles simulados y en los mismos instantes. Estos cuatro recortes amplían las manos en el giro, el roce en POV, el salto y el roce en tercera persona.

![Primeros planos de las manos del surfista](manos-rsi6.jpg)

## Del modelo al juego

La palma se modeló en Blender 5.3. Una malla cerrada de 3.701 vértices y 7.398 triángulos une muñeca, nudillos, almohadillas y piel entre los dedos. El juego usa la misma malla para las dos manos. Cada vértice sigue hasta cuatro huesos. Las falanges y las uñas se articulan por separado. La revisión de los primeros planos llevó a bajar el relieve de los tendones de 2,6 a 1,15 mm y a cerrar la base de cada dedo.

Al pasar la mano por el agua se calcula la distancia de cada yema a la pared local. La flexión cambia con la pendiente. Durante el salto el pulgar se opone a los otros cuatro dedos por debajo del canto de la tabla.

La cresta tiene un borde redondeado, una cara trasera y tramos que se adelantan y caen a distintas velocidades. Al desprenderse las gotas conservan la posición de emisión y siguen su propia trayectoria. Se guarda la distancia recorrida durante los últimos 28 pasos para reconstruir la nube aunque se salte a otro punto de la repetición.

## Medición

- En 729 pasos de roce, la yema más profunda se situó entre 1,77 y 2,90 mm bajo la superficie matemática. Se aproxima cada yema con un radio de 8 mm. El centro de la palma se mantuvo a 48 mm o más, redondeando al milímetro.
- En 99 pasos de agarre completo por cámara, las cuatro yemas quedaron arriba del canto y el pulgar debajo. Las pruebas se repitieron en POV y tercera persona.
- De 1.500 muestras de la cresta seguidas durante tres fotogramas, 1.367 conservaron una aceleración vertical de −9,81 m/s² con tolerancia de 0,01 m/s². La cohorte incluye gotas que vuelven a nacer durante la medición.
- Coincidieron los recorridos y puntajes de las cuatro partidas de 45 segundos. Se compararon 18 capturas por versión y se comprobó la estabilidad al volver al mismo instante de la repetición.
- Chrome, RTX 3060 Ti, 1280 × 720. La mediana del percentil 95 fue de 16,8 ms por fotograma en ambas versiones, con tres tandas de 135 fotogramas cada una. En la nueva versión un fotograma superó 33,3 ms. El resultado depende del equipo.

## Reproducción

El juego ya incluye la malla compactada. Para regenerarla desde [las medidas](../../tools/brava-hand/parts.json) y [el modelo paramétrico](../../tools/brava-hand/palm.py) se puede ejecutar lo siguiente desde la raíz del proyecto con Blender 5.3 en el PATH.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/brava-hand/palm.py -- qa/brava/modelo --blend
node tools/brava-hand/pack.mjs qa/brava/modelo/palm.json
```

Para generar otra comparación, usar un nombre de carpeta nuevo en cada vuelta.

```sh
node tools/brava.mjs
node tools/brava-loop.mjs d19bf22 revision-manos
node tools/brava-rsi.mjs revision-camaras
node tools/test-brava.mjs
```

La evaluación usó entradas simuladas. Falta probar una persona frente a una webcam física. La espuma y el labio se calculan con una superficie paramétrica y partículas. La forma del tubo sigue siendo regular y la presión de los dedos durante el agarre se aprecia poco desde lejos. El resultado conserva rasgos de una escena 3D.
