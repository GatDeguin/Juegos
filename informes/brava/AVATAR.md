# BRAVA · El surfista

[Jugar en el navegador](https://gatdeguin.github.io/Juegos/Brava.html) · [Agua](AGUA.md) · [Caídas](CAIDAS.md)

Al terminar un recorrido, elegí la mejor jugada y activá **Cine**. Al salir del tubo, la cámara acompaña al surfista de costado durante casi dos segundos. En la partida, **C** alterna entre POV y tercera persona.

![Salida del tubo en modo Cine](avatar/cine.jpg)

| Maniobra | [Versión anterior](https://github.com/GatDeguin/Juegos/commit/f025924e149b6528812690f2d901ffde03bd00c5) | Avatar actual |
| --- | --- | --- |
| Giro | ![Giro anterior](avatar/antes-395.jpg) | ![Los hombros siguen la inclinación del pecho](avatar/ahora-395.jpg) |
| Salto | ![Salto anterior](avatar/antes-921.jpg) | ![La mano cierra sobre el canto al flexionar el tronco](avatar/ahora-921.jpg) |

## Movimiento y aspecto

La cabeza es una malla original de Blender de 8.944 vértices y 17.860 triángulos. La mirada anticipa el giro y busca el aterrizaje. El surfista parpadea y cierra los ojos al caer. Los mechones se desplazan con la inclinación, el viento relativo y la recepción. Los paneles del neopreno acompañan la rotación de los hombros.

En un salto con agarre, el surfista baja el pecho y adelanta el hombro para alcanzar el canto. Cuando la ola se aleja, el tronco acompaña a la mano. En POV se conserva el encuadre específico de los antebrazos. Ambas vistas usan los mismos puntos de contacto de las yemas con la ola y la tabla.

![Roce de los dedos con el agua](avatar/pov.jpg)

## Verificación

La prueba del avatar recorrió 10.804 estados de cuatro partidas. La distancia entre hombro y muñeca en tercera persona llegó a 59,1 cm. En los 99 fotogramas de agarre completo alcanzó 53,1 cm. Se registraron 1.332 fotogramas de roce. La prueba también retrocede en una repetición y comprueba la posición de las manos, la cabeza, los párpados y el pelo.

Las cuatro trayectorias y las puntuaciones coincidieron con la versión anterior. En la prueba comparativa de tres pasadas por versión, la mediana del percentil 95 de duración de cuadro fue de 16,8 ms en ambas. [Datos de la comparación](avatar/pruebas.json). La webcam se probó mediante video simulado y el formato móvil en una ventana de navegador.

La animación facial se concentra en la mirada y los párpados. La expresión de la boca es fija. En planos cercanos todavía se distinguen mechones individuales y el brillo del neopreno es más uniforme que el de una prenda real.

## Reproducir

Se necesita Blender 5.3 para regenerar la cabeza. La compilación del juego usa la malla ya incluida en el repositorio. El archivo binario guarda posiciones en décimas de milímetro, color sRGB por vértice e índices de 16 bits.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/brava-head/10_head.py -- qa/brava/rsi15/build
node -e "const fs=require('fs');fs.writeFileSync('src/brava/head.json',JSON.stringify(fs.readFileSync('qa/brava/rsi15/build/head.bin').toString('base64'))+'\n')"
node tools/brava.mjs
node tools/test-brava-avatar.mjs
node tools/brava-loop.mjs f025924 comparacion-avatar
node tools/test-brava-caida.mjs qa/brava/pruebas-avatar
node tools/test-brava.mjs
```
