# BRAVA · La luz dentro del tubo

[Jugar en el navegador](https://gatdeguin.github.io/Juegos/Brava.html) · [Biblioteca](https://gatdeguin.github.io/Juegos/) · [Objetivo de diseño](PROMPT-SURF.md) · [Versión anterior](RSI11.md)

![El primer tubo en tercera persona](RSI12/ahora-4.jpg)

## Una ola para ver el cambio

Elegí **Atardecer** y entrá en tercera persona. Incliná el cuerpo hacia la pared y flexioná al entrar al tubo, cerca del segundo 6. Mirá el reflejo turquesa sobre el hombro derecho. El brazo se recoge al subir. Al extender la mano, las yemas desplazan una línea de gotas en la pared. Cambiá a POV con **C** o levantá la mano libre medio segundo.

Con teclado, usá las flechas para dirigir, **Espacio** para bajar y **M** para extender la mano. Cerca del segundo 14 soltá Espacio en la rampa y mantené M para agarrar la tabla. Flexioná antes de caer. Al terminar, abrí **Mejores 8 s** y recorré el salto cuadro a cuadro. Para probar la misma iluminación con cielo cubierto, elegí **Sudestada** en **Personalizar**.

## La misma trayectoria con dos versiones

Capturas directas de la simulación. Las columnas comparten controles, instante de juego y cámara. La referencia es [883e036](https://github.com/GatDeguin/Juegos/commit/883e0365b4c616292f440ef7d4b3f5e25343e0bb).

| Momento | RSI 11 | RSI 12 |
| --- | --- | --- |
| Tubo | ![Tubo anterior](RSI12/antes-4.jpg) | ![Luz filtrada sobre el traje](RSI12/ahora-4.jpg) |
| Roce en POV | ![Roce anterior](RSI12/antes-5.jpg) | ![Reflejo y gotas junto a la mano](RSI12/ahora-5.jpg) |
| Aéreo | ![Salto anterior](RSI12/antes-10.jpg) | ![Contraluz del salto](RSI12/ahora-10.jpg) |
| Agarre en POV | ![Agarre anterior](RSI12/antes-11.jpg) | ![Reflejo en la resina](RSI12/ahora-11.jpg) |
| Salida | ![Salida anterior](RSI12/antes-12.jpg) | ![Aire en la estela](RSI12/ahora-12.jpg) |

## Qué cambió en el juego

- **Exposición.** La escena se compone en un búfer lineal de 16 bits por canal. El mapa de profundidad atenúa los haces de sol y refuerza las sombras de contacto. Tres escalas de difusión suavizan los reflejos intensos. La exposición depende del encierro de la ola y del clima, de modo que retroceder en una repetición conserva la luz de cada instante.
- **Superficies mojadas.** El traje, la piel y la tabla reflejan distintas franjas del horizonte según la orientación de cada superficie. Las ondulaciones pequeñas rompen el reflejo del sol. El agua con burbujas transmite menos luz que la pared limpia.
- **Giros.** Una lámina tridimensional sigue la presión y el recorrido reciente del canto. Su borde se deshace en gotas. La espuma pierde densidad gradualmente detrás de la cola.
- **Postura.** El hombro se abre al acercarse a la pared y la muñeca se alinea con el antebrazo. El gesto de roce sigue alcanzando el agua. En los 948 pasos de aproximación de la prueba, las muestras de la manga y de los dedos conservaron un margen horizontal de al menos 17 cm y 18 cm, respectivamente.

| Aproximación al tubo | Sudestada |
| --- | --- |
| ![Brazo recogido antes de extenderlo](RSI12/entrada.jpg) | ![Reflejos fríos en la tabla y el agua](RSI12/sudestada.jpg) |

## Pruebas y límites

Three.js y WebGL 2 siguen siendo el motor y la API gráfica. Unreal es la referencia estética. Los haces y las sombras de contacto se calculan con datos visibles en pantalla. El fondo distante sigue siendo panorámico y en primer plano se aprecia la animación de los dedos. La imagen final es SDR. En equipos sin soporte para el búfer de color flotante se usa la composición SDR. **Eco** reduce la resolución.

En Chrome sobre una RTX 3060 Ti a 1280 × 720, la [repetición de 45 segundos](RSI12/luz.json) completó seis cambios de cámara a 59,97 fps de media y 16,8 ms en el percentil 95. Alta, Eco y la ruta sin búfer flotante completaron los tres agarres sin errores de WebGL. El resultado de este equipo no predice el de un teléfono.

[La versión anterior](RSI12/base.json) hizo tres pasadas de 20 segundos a 60 fps. La [primera serie actual](RSI12/final.json) dio 60, 59,4 y 60 fps con un pico de 200,1 ms en la segunda pasada. En una [segunda serie](RSI12/repeticion.json), las tres pasadas dieron 60 fps y el cuadro más lento duró 17 ms. La pausa no se reprodujo.

Se verificaron 729 muestras de contacto de los dedos y 2.511 muestras del canto en el agua. La sesión completa cubrió cuatro turnos, caída, revancha, Sudestada y cambios de tamaño. Las pruebas web y sin conexión usaron entrada de video simulada. Falta evaluar una webcam física y dispositivos móviles reales.

### Cómo repetir la prueba

Desde la raíz del repositorio, con las dependencias de desarrollo y Chrome disponibles, ejecutá las siguientes órdenes. La herramienta de comparación usa el historial de Git. Elegí un directorio nuevo para cada ronda.

```sh
node tools/brava.mjs
node tools/brava-loop.mjs 883e036 rsi12-revision
node tools/test-brava-ola.mjs
node tools/test-brava-sesion.mjs
node tools/test-brava-luz.mjs qa/brava/luz --ola
node tools/brava-bench.mjs docs/Brava.html qa/brava/tiempos.json
node tools/test-brava.mjs
node tools/test-brava-turnos.mjs qa/brava/turnos
node tools/test-menu.mjs
```
