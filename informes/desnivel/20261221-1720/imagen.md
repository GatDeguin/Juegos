# Desnivel · Praga al atardecer

[Jugá la bajada](https://gatdeguin.github.io/Juegos/Desnivel.html?v=8be46124) · [Compará siete escenas](https://gatdeguin.github.io/Juegos/desnivel/praga.html) · [Descargá el video de cuatro tramos](https://github.com/GatDeguin/Juegos/releases/download/desnivel-luz/Desnivel-Praga-Comparacion.mp4)

Elegí **Calidad · Alta**, **3.ª persona** y **Practicar salto**. Acelerá con la flecha hacia arriba y saltá con Espacio cuando aparezca el aviso. Repetí la práctica en POV con C. Mirá el relieve del manubrio y cómo se iluminan los guantes al salir al sol. En la carrera entera fijate en las sombras bajo las bóvedas de la ribera.

| [Versión anterior](https://github.com/GatDeguin/Juegos/commit/d8b3d8c9598bdbf33854d393fe046f9d186b3f38) | Nueva versión |
|---|---|
| ![Antes del cambio](../../../docs/desnivel/antes-750t.jpg) | ![Mismo estado físico y nueva cámara](../../../docs/desnivel/praga-750t.jpg) |
| ![Bóvedas originales](../../../docs/desnivel/antes-948p.jpg) | ![Piedra y reflejos](../../../docs/desnivel/praga-948p.jpg) |

[17 capturas anteriores](antes.jpg) · [17 capturas nuevas](ahora.jpg) · [Mediciones completas](rendimiento.json)

## Qué cambió

- El cielo HDR de [Poly Haven](https://polyhaven.com/a/belfast_sunset_puresky) ilumina el equipo y las calles. Se reutiliza la copia CC0 de la biblioteca. En Alta con soporte de color flotante se suman oclusión por profundidad, luz filtrada por edificios, brillo de altas luces, respuesta de color y barrido periférico según la velocidad. Ligera usa un camino de dibujo directo.
- Las juntas y zonas pulidas de los adoquines reflejan distinto. Hay desgaste irregular en madera, metal, piedra, revoques y tejas. Se incorporaron geranios, herrería, buhardillas, enredaderas y detalles del reloj y las luminarias.
- El casco, el dorsal integrado en la camiseta, mangas, rodilleras, calzado, guantes y componentes de la bici ganaron detalle. La cámara de seguimiento está más cerca del suelo y desplazada a un costado.
- Se usaron como referencias de postura, luz y escala el [descenso urbano por Praga de Red Bull](https://www.redbull.com/cz-cs/mtb-tomas-slavik-top-lokace-praha-video-backstage) y [fotografías de la ciudad](https://www.patrykbieganski.com/praga-najwieksze-atrakcje-co-zobaczyc-w-weekend/). La [dirección de arte original](../../../propuestas/desnivel/Prompt.md) orientó la comparación. Las imágenes y el video se capturaron en el juego con controles simulados. El video sin audio compara 278 pares de cuadros a 30 fps.

## Rendimiento y pruebas

Chrome con RTX 3060 Ti a 1280 × 720, calidad Alta y teclado simulado. Tres pasadas por versión, cada una con tres tramos de 20 segundos tras 44 cuadros de calentamiento. Se alternó de casco a seguimiento a los nueve segundos. Son intervalos entre cuadros en el navegador. No incluyen la preparación inicial ni el costo de la webcam.

| Tramo | FPS anteriores | FPS actuales | Mayor intervalo antes → ahora |
|---|---|---|---|
| Mirador | 59,60–59,65 | 60,00 | 116,5 → 16,9 ms |
| Tejados | 60,00 | 59,95–60,00 | 16,9 → 33,2 ms |
| Ribera | 59,85–59,90 | 59,90–59,95 | 66,6 → 50,0 ms |

La mediana fue de 16,7 ms y el percentil 95 de 16,8 ms en todas las pruebas. El percentil 99 llegó a 16,9 ms. Los cuadros de más de 34 ms bajaron de nueve a uno. Quedó un pico de 50 ms en la ribera. Para reproducir cada pasada, ejecutá `node tools/desnivel-luz.mjs qa/desnivel/medicion docs/Desnivel.html` desde la raíz. El HTML web creció de 7,68 a 9,30 MB.

Se verificaron 8.450 entradas y 17 estados físicos idénticos, ambos caminos sin caídas, teclado, controles táctiles emulados, repetición, práctica, exportación, dos niveles gráficos, cámara simulada con MediaPipe, permiso denegado y liberación de la cámara. El comparador se probó a 1280 y 390 píxeles de ancho. No se probó una webcam física ni un teléfono real.

## Qué se descartó y qué queda

Se descartaron la iluminación excesiva que hacía parecer plástico el pantalón y la posición inicial de las mangas que tapaba las manos. La compilación anticipada por sí sola dejó pausas de hasta 233 ms. Dibujar una muestra de cada material antes de largar evitó que se repitieran en esos puntos. La geometría de las prendas se hizo directamente en Three.js para conservar la animación del corredor.

La escena todavía se reconoce como un videojuego. Hay repetición de árboles y espectadores, algunas fachadas tienen poco relieve y el horizonte es panorámico. La próxima prueba debería comparar árboles volumétricos cercanos y espectadores con movimiento independiente en la llegada, midiendo la silueta al girar la cámara y el costo en los cuadros más lentos.
