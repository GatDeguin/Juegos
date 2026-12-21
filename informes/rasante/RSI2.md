# RASANTE · Segunda vuelta RSI

[Jugar en la biblioteca](https://gatdeguin.github.io/Juegos/) · [Abrir el juego](https://gatdeguin.github.io/Juegos/Rasante.html)

![Entrada al Ojo de Hielo en tercera persona](arco-rsi2.jpg)

## Cambios y resultados

Problema observado | Cambio | Cómo se comprobó
---|---|---
Al acercarse al pilar, el aviso fijo se apagaba antes de terminar el giro. | La guía estima dónde se nivelarán las alas al soltar el giro. Indica el lado, cuándo nivelar y cómo recuperar el centro. Se puede desactivar en la pausa. | Un controlador de prueba que solo lee los avisos completó 16 recorridos sin choques. Se combinaron ambas rutas, dos recorridos y cuatro demoras entre 0 y 300 ms. La física sigue aceptando cualquier maniobra.
La calibración aceptaba fragmentos de postura separados por pérdidas de señal. Al desaparecer una muñeca, quedaba una orden de picada de 0,71 sobre 1. | La calibración exige mantener la postura. Perder una muñeca cancela la orden de picada y el giro sigue a los hombros. Se limpia el estado del filtro tras una interrupción. | Con la misma señal sintética, el progreso parcial vuelve a cero, la orden de picada cae a cero y el centro recuperado no conserva alabeo previo.
El reloj era la única marca guardada. | Cada recorrido recuerda por separado el tiempo, la menor separación y el tramo continuo más largo a menos de dos metros de la superficie. Hay medio segundo de margen para descartar el tramo anterior a un impacto. | Se probó una segunda partida más lenta pero más cercana al terreno, una colisión y un salto entre controles. La racha de referencia de la práctica alcanzó 192,6 m.
Las bandas cambiaban de brazo en POV y el pie salía del cuadro en curvas cerradas. | Se corrigieron las mangas, el encuadre en curva, la luz del glaciar y las estelas. Se sumaron el agua a la izquierda y el sonido de la apertura del paracaídas. | Las 1.816 entradas de [la toma de referencia](teclas.json) reprodujeron el mismo estado final. El reloj y la posición coinciden tras cambiar de cámara.
La repetición solo permitía grabar video. | Foto descarga el cuadro actual en PNG, sin indicadores ni cámara personal. | Se comprobó la descarga tras una bajada completa y el regreso a la portada con las marcas guardadas.

![Racha de vuelo sobre el espejo de hielo](racha-rsi2.jpg)

## Pruebas de la versión

- **Descenso en tiempo real con teclado automatizado.** 4 km en 77,90 s, sin choques, 227 km/h de velocidad máxima y 186 m de racha. Se verificaron el arco, las dos vistas, el paracaídas, la repetición y los resultados en 1280 × 720, 390 × 844 y 844 × 390.
- **Rendimiento del Ojo de Hielo.** NVIDIA RTX 3060 Ti, Direct3D 11, calidad alta a 1280 × 720. Tres pasadas por condición en orden alternado tras calentar la escena. Chrome 159 y Edge 159 promediaron 60 fps con y sin seguimiento. En los cuatro casos, el intervalo mediano de cuadro fue 16,7 ms y el p95 fue 16,8 ms. La prueba recorre estados fijos sin HUD ni captura. Con MediaPipe, la mediana desde la muestra de video al envío del render fue de 35,9 ms en Chrome y 36,5 ms en Edge.
- **Webcam.** La entrada fue un flujo local de imágenes generadas con tres posturas y un cuadro negro. El detector real de MediaPipe completó la calibración, el giro, la pausa por ausencia, el retorno al centro y el cambio a teclado. Faltan la validación con una persona frente a una cámara física y la medición de latencia de extremo a extremo.
- **Biblioteca.** Se comprobó la portada en las ediciones web y offline, los estilos, el teclado, la interacción táctil y el mando simulado. Se ejecutaron las pruebas generales del repositorio.

## Para repetir las pruebas

Desde la raíz del proyecto con Node, las dependencias del repositorio y Chrome instalados, ejecutá los comandos que correspondan. En PowerShell podés seleccionar Edge con `$env:CHANNEL='msedge'`.

```powershell
npm.cmd run build
node tools/test-rasante.mjs
node tools/test-rasante-rsi.mjs
node tools/test-rasante-vuelo.mjs
node tools/test-rasante-vision.mjs
node tools/test-rasante-vision.mjs --web
node tools/bench-rasante.mjs
node tools/rasante-clip.mjs --replay
node tools/test-menu.mjs
npm.cmd test
```

Las capturas y el MP4 local de doce segundos se escriben en `qa/rasante/rsi2/`. El video reproduce entradas de teclado automatizadas y no incluye audio ni datos de cámara.
