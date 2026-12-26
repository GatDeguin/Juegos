# Gráficos y simulación de Torrente

Para ver todos los efectos, dejá desmarcada la opción **Ajustes → Gráficos ligeros**. El juego usa WebGL 2 y ajusta la resolución a la velocidad del dispositivo. **Reducir movimiento** suaviza la cámara y quita las gotas y el desenfoque del lente. Las olas y el control por postura continúan funcionando.

## Qué mirar en el descenso

| Dónde | Qué cambia | Implementación |
| --- | --- | --- |
| Rápidos del Cóndor | Las crestas se comprimen, generan espuma y levantan primero un lado del gomón. | `waves.mjs`, `water.js`, `world.js` |
| Orillas y cascadas | El viento dobla la hierba. Los huecos entre las ramas dejan pasar la luz hasta la niebla. | `land.js`, `lighting.js`, `lens.js` |
| Boyas y meta | Las banderas se deforman desde el borde sujeto al mástil. Las boyas luminosas conservan visibilidad en las grutas. | `cloth.js`, `raft.js` |
| Al remar | El codo acompaña a la muñeca. La luz revela la trama del guante y del traje. | `paddle.js`, `lighting.js` |
| Lago Espejo y Lago Austral | El bosque y las nubes se reflejan en las ondas. El color cambia con el espesor del agua. | `air.js`, `water.js`, `world.js` |
| Caverna del Hielo, entre 1340 y 1490 m | Los bloques de la bóveda tienen distintos espesores. Se ven vetas y bordes con luz transmitida. | `ice.js` |
| Saltos | El gomón queda libre en el aire. Cuando toca el agua, vuelven las fuerzas de flotación, sube el rocío y se moja el lente. | `course.mjs`, `world.js`, `lens.js` |

## Agua y movimiento

- Cuatro ondas Gerstner desplazan la superficie vertical y horizontalmente. El determinante del jacobiano horizontal marca las zonas de compresión. La espuma suma ese dato a la altura de la cresta, los remolinos detrás de las rocas y la turbulencia de los saltos.
- El mismo espectro alimenta cuatro muestras de altura en la proa y la popa. Un sistema de resortes amortiguados calcula elevación, cabeceo y balanceo. La espuma fina y las ondulaciones pequeñas quedan en el shader. La dirección de carrera, los choques y los tiempos se integran por separado a 120 Hz.
- Una textura procedural periódica combina siete octavas de ruido y guarda derivadas y variaciones de grano. El shader anima normales a tres escalas. Los reflejos usan una cámara espejada en el plano local del río, con Fresnel y destellos solares.
- La profundidad estimada a partir del cauce, las rocas y las orillas determina la absorción de cada canal mediante la ley de Beer-Lambert. Las cáusticas en el fondo son una aproximación procedural. El shader aproxima la dispersión subsuperficial en las crestas, el follaje y el hielo.
- El rocío y las salpicaduras siguen trayectorias balísticas en la GPU. La longitud del destello en la proa depende de la velocidad proyectada sobre la cámara.
- El brazo usa cinemática inversa de dos segmentos con límites de alcance. El detector de la webcam inicia la palada y elige el sentido del giro. La animación calcula la posición del codo. La tela usa integración Verlet a 90 Hz con restricciones de longitud y diagonales.

## Luz, detalle y rendimiento

- Un mapa de sombras direccionales de 1536 × 1536 filtra nueve muestras por punto. También registra normales y flujo difuso para aproximar un rebote local de iluminación indirecta sobre rocas y gomón. La luz hemisférica completa la iluminación ambiental.
- La oclusión ambiental en espacio de pantalla (SSAO) y la niebla volumétrica se calculan a media resolución. Diez muestras entre el ojo y la superficie consultan la sombra del sol para formar haces de luz. La bruma de fondo se atenúa según la altura.
- El cielo procedural conserva la silueta de las montañas del panorama. Las nubes se calculan mediante marcha de rayos sobre un campo de densidad que se desplaza con el viento.
- La roca combina desplazamiento de vértices, normales triplanares y humedad. Los herrajes y el equipo usan materiales PBR de Three.js. El neopreno tiene mapas procedurales de normales, rugosidad y oclusión. Árboles, arbustos, hierba y gotas reutilizan geometría mediante instancias en GPU. El recorte alfa de los árboles también se aplica a su sombra.
- Las fracturas Voronoi se forman al recortar y extruir 710 celdas sobre la bóveda. Son bloques fijos. Las vetas luminosas usan ruido fractal en cuatro escalas.
- La imagen lineal combina bloom sobre zonas emisivas y reflejos, curva fílmica ACES y salida sRGB. Si el navegador permite buffers de color flotante se usa HDR de 16 bits por canal.
- Con carga sostenida el motor baja primero la resolución. En el modo ligero se omiten la cámara de reflejo, las sombras dinámicas, el rebote local, las nubes volumétricas, el antialiasing por multimuestreo, la SSAO, los haces, el bloom y los efectos del lente. Se conservan la curva de color, el cielo de fondo, la niebla por altura, el oleaje y la simulación física.
