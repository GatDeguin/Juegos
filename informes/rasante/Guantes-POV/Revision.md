# RASANTE · Manos en primera persona

[Comparar 11 escenas](https://github.com/GatDeguin/Juegos/releases/download/rasante-guantes-pov/Rasante-POV.zip) · [Ver 12 segundos del vuelo](https://github.com/GatDeguin/Juegos/releases/download/rasante-guantes-pov/Guantes-POV.mp4) · [Jugar](https://gatdeguin.github.io/Juegos/Rasante.html) · [Modelo editable](Rasante.blend)

## Cómo se hizo

Se mantuvo el diseño aprobado de la cámara de casco, con mangas en el color del piloto y guantes grafito. Se partió de la edición local de RASANTE RSI 13. El proyecto usa la herramienta de Blender por piezas existente en tools/rasante-blender. En el archivo de Blender, ocultá 30_glove para inspeccionar la combinación 40_hand y 50_sleeve en su posición compartida. 30_glove corresponde a la vista externa. Las tres unidades comparten el espacio de articulación y jamás se dibujan superpuestas durante la partida. La iluminación, el movimiento y los materiales finales se aplican en WebGL.

El guante de cerca tiene 18.416 triángulos y la manga 9.401 tras la exportación. El juego comparte las mallas entre ambos brazos. Los 513.330 bytes adicionales de pov.json contienen geometría, identificadores de dedos y oclusión ambiental precalculada. La vista de casco usa cuatro mallas para ambas extremidades. El motor mezcla tela, cuero y goma, cambia el brillo en la cascada y reutiliza la luz del terreno para los reflejos fríos. El color de la manga sigue a Cóndor, Puma y Zorro.

## Comprobación

- La unión se revisó en cinco poses. Entre las muestras de dedos expuestos, la separación mínima fue de 4,38 mm. Se descartaron cinco caras de área nula al redondear a 0,1 mm. Quedan 15 aristas abiertas en esas tapas y cuatro caras diminutas con normales discordantes en reposo, de hasta 0,145 mm². No se apreciaron agujeros a la distancia de juego.
- Se corrigieron una reflexión doble en el puño, el recorte en el giro y la posición al mover la cabeza. El movimiento se calcula a partir de la simulación. La webcam lee postura y mirada, sin seguir cada dedo.
- Se verificaron los dos puntos de vista, 48 ángulos de repetición, controles con señales simuladas, tres colores y capturas de ventanas de escritorio, verticales y panorámicas. Se revisó el video decodificado de 12,01 s con audio estéreo. Las pruebas de continuidad cubrieron cuatro secuencias de 120 cuadros.
- En Chrome con RTX 3060 Ti, calidad alta y 1280 × 720, se midió una pasada de 20 segundos en POV por versión desde los 1200 m, tras 76 cuadros de calentamiento. Ambas dieron 60 FPS, p95 de 16,8 ms y cero refrescos perdidos. La memoria JavaScript aproximada pasó de 123 a 131 MB. No se midió VRAM ni se usó una webcam física.
- Las dos últimas revisiones visuales a ciegas de agentes calificaron la plausibilidad del conjunto con 6,5 y 7 sobre 10. El objetivo de 7 de ambos quedó pendiente. Los pliegues mejoraron y el reflejo del hielo integra mejor las manos. La rigidez de las falanges, el pulgar y el meñique parcialmente oculto siguen siendo pistas de render. Ninguna evaluación equivale a una prueba con jugadores.
- Las mediciones se hicieron sobre la copia local con los recursos existentes y Blender sin servicios pagos. El [paquete de esta edición](https://github.com/GatDeguin/Juegos/releases/tag/rasante-guantes-pov) incluye el juego sin conexión y el visor.

## Repetir la prueba

Desde la raíz del proyecto, con Blender disponible y las dependencias del juego instaladas, se puede ejecutar la siguiente secuencia. El comparador utiliza la copia previa preservada en qa/rasante/guantes/base.html.

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' -b --factory-startup --python-exit-code 1 -P tools/rasante-blender/build.py
node tools/rasante.mjs
node tools/test-rasante-pov.mjs --before
node tools/test-rasante-pov.mjs
node tools/bench-rasante-session.mjs --pov --before
node tools/bench-rasante-session.mjs --pov
node tools/rasante-clip.mjs --pov
```
