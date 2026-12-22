# BRAVA · Cómo responde el agua

[Jugar](https://gatdeguin.github.io/Juegos/Brava.html) · [Avatar](AVATAR.md) · [Caídas](CAIDAS.md) · [Iluminación](RSI12.md) · [Versión anterior](https://github.com/GatDeguin/Juegos/commit/5a51614d6ba3b32cfa5e9e259fe374a8256fce40)

## Tres maniobras para probar

1. **Giro y tubo.** Incliná el torso hacia la pared. El canto que carga más peso desplaza más agua. Al entrar al tubo, bajá la cadera y extendé la mano. Retirala sin cambiar de dirección y mirá cómo se deshace el rastro. Con teclado usá las flechas, Espacio y M. Cambiá de cámara con C.
2. **Salto.** Soltá la flexión en la primera rampa y volvé a flexionar antes de aterrizar. Las ondas de la salida siguen viajando durante el salto. Al volver al agua, la posición y el ángulo de la tabla determinan por dónde sale el rocío.
3. **Caída.** Entrá de pie al tubo. La espuma nace donde cae el cuerpo y la tabla avanza por separado. Elegí **Ver caída** y tocá **0,5×** para ver la entrada en el agua desde cada cámara.

| Misma maniobra | Versión anterior | Actual |
| --- | --- | --- |
| Pared en POV | ![Roce anterior](agua/antes-roce.jpg) | ![El rastro sigue en la pared](agua/ahora-roce.jpg) |
| Recepción | ![Recepción anterior](agua/antes-aterrizaje.jpg) | ![Agua expulsada por los cantos](agua/ahora-aterrizaje.jpg) |
| Caída | ![Espuma anterior](agua/antes-caida.jpg) | ![Impacto en el punto de entrada](agua/ahora-caida.jpg) |

## Qué se simula

El oleaje de fondo combina tres trenes de ondas con direcciones y longitudes distintas. La frecuencia de cada uno depende de su longitud y de la profundidad efectiva. La superficie visible y los cuatro puntos de apoyo de la tabla usan la misma función. La inclinación de la tabla depende de las diferencias de altura entre proa y cola y entre los cantos. Cuando despega, esa influencia disminuye.

Una malla local de 76 × 94 celdas de 12,5 cm resuelve las perturbaciones de altura a 30 pasos por segundo. La presión de los cantos, el golpe de la cresta y la entrada del cuerpo redistribuyen agua. La corriente transversal transporta las burbujas y la espuma pierde densidad con el tiempo. El render interpola dos estados de la superficie. Para retroceder en una repetición se reconstruye la malla a partir del historial de contactos.

La ola grande sigue una superficie paramétrica y la perturbación local usa una aproximación lineal de aguas someras. La espuma, las gotas y las láminas del labio se modelan por separado. La reacción de la tabla al oleaje de fondo se calcula antes de añadir las ondas locales de su propia estela. El juego conserva las reglas, las rutas de control y la puntuación.

## Pruebas

En el ensayo de un único impacto sobre agua quieta, la perturbación avanzó a 2,14 m/s para una capa efectiva de 47 cm. Es una medida de la onda local del ensayo. La espuma integrada bajó de 0,344 a 0,010 m² entre los pasos 8 y 120. Antes de alcanzar el borde absorbente, la variación neta de volumen permaneció por debajo de 0,000001 m³. La prueba también compara los mapas de altura y aire obtenidos al reproducir de corrido y al saltar en el tiempo.

Con Chrome y una RTX 3060 Ti a 1280 × 720, tres recorridos de 20 segundos dieron 59,95, 60 y 60 fps. El percentil 95 fue 16,8 ms en los tres y el máximo fue 33,3 ms. [Registro anterior](agua/base.json) · [Registro actual](agua/final.json). Las pruebas de webcam usan video simulado y las de formato vertical usan una ventana de navegador.

```sh
node tools/brava.mjs
node tools/test-brava-hidrodinamica.mjs
node tools/test-brava-contacto.mjs
node tools/test-brava-caida.mjs qa/brava/caidas-agua
node tools/brava-loop.mjs 5a51614 comparacion-agua
node tools/brava-bench.mjs docs/Brava.html qa/brava/agua.json
node tools/test-brava.mjs
```
