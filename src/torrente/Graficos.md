# Gráficos y simulación de Torrente

Para ver todos los efectos, activá **Ajustes → Trazado de rayos en el agua** y dejá desmarcada **Gráficos ligeros**. El trazado viene activado de fábrica. El juego usa WebGL 2 y ajusta la resolución a la velocidad del dispositivo. **Reducir movimiento** suaviza la cámara y quita las gotas y el desenfoque del lente. Las olas y el control por postura continúan funcionando.

## Qué mirar en el descenso

| Dónde | Qué cambia | Implementación |
| --- | --- | --- |
| Rápidos del Cóndor | Las crestas se comprimen, generan espuma y levantan primero un lado del gomón. | `waves.mjs`, `water.js`, `world.js` |
| Orillas y cascadas | El viento dobla la hierba. Los huecos entre las ramas dejan pasar la luz hasta la niebla. | `land.js`, `lighting.js`, `lens.js` |
| Boyas y meta | Las banderas se deforman desde el borde sujeto al mástil. Las boyas luminosas conservan visibilidad en las grutas. | `cloth.js`, `raft.js` |
| Al remar | El codo acompaña a la muñeca. La luz revela la trama del guante y del traje. | `paddle.js`, `lighting.js` |
| Lago Espejo y Lago Austral | El bosque y las nubes se reflejan en las ondas. El color cambia con el espesor del agua. | `air.js`, `water.js`, `rays.js`, `world.js` |
| Caverna del Hielo, entre 1340 y 1490 m | Los bloques de la bóveda tienen distintos espesores. Se ven vetas y bordes con luz transmitida. | `ice.js` |
| Saltos | El gomón queda libre en el aire. Cuando toca el agua, vuelven las fuerzas de flotación, sube el rocío y se moja el lente. | `course.mjs`, `waves.mjs`, `world.js`, `lens.js` |

## Agua y movimiento

- Cuatro ondas Gerstner desplazan la superficie vertical y horizontalmente. El determinante del jacobiano horizontal marca las zonas de compresión. La espuma suma ese dato a la altura de la cresta, los remolinos detrás de las rocas y la turbulencia de los saltos.
- El gomón mide la altura de las ondas largas y las crestas estacionarias en cinco puntos, dos a proa, dos a popa y uno en la quilla. La compresión, el cabeceo y el balanceo se integran junto con la carrera a 120 Hz. Al perder apoyo, el casco continúa por inercia y vuelve a caer por gravedad. El detalle fino de la superficie se calcula en la GPU.
- La velocidad, la pendiente del río, el cabeceo y el movimiento vertical al despegar determinan la parábola del salto. La gravedad es de 9,81 m/s². La velocidad del indicador incluye la componente vertical en el aire. Al tocar la primera ola, la velocidad de entrada respecto a la pendiente local determina la pérdida de velocidad horizontal, la compresión y el impulso que levanta el agua. La cámara anticipa el borde, sigue la caída con un pequeño retardo y recupera el horizonte al rebotar.
- Una textura procedural periódica combina siete octavas de ruido y guarda derivadas y variaciones de grano. El shader anima normales a tres escalas. Los reflejos usan una cámara espejada en el plano local del río, con Fresnel y destellos solares.
- La profundidad estimada a partir del cauce, las rocas y las orillas determina la absorción de cada canal mediante la ley de Beer-Lambert. Las cáusticas en el fondo son una aproximación procedural. El shader aproxima la dispersión subsuperficial en las crestas, el follaje y el hielo.
- La presión sobre cada tubo levanta una lámina de agua que se desarma en gotas. El salpicón deja un frente de espuma que viaja con la corriente. En la GPU las gotas de la proa y las rocas siguen arcos balísticos. La longitud del destello depende de la velocidad proyectada sobre la cámara. La niebla de las cascadas, las olas y los golpes mojan el tubo y el lente. Las gotas refractan la imagen, resbalan y se van secando. Se preserva el centro para apuntar entre boyas.
- El brazo usa cinemática inversa de dos segmentos con límites de alcance. El detector de la webcam inicia la palada y elige el sentido del giro. La animación calcula la posición del codo. La tela usa integración Verlet a 90 Hz con restricciones de longitud y diagonales.

## Caídas al agua y regreso a bordo

Un choque fuerte contra la orilla o una roca dispara una recuperación automática de 2,24 segundos. Para probarla en Contrarreloj, mantené la flecha derecha desde la largada y soltala al golpear la orilla. La inercia lleva la cámara por encima del tubo libre, el agua cubre el lente, se atenúan las frecuencias altas y se oyen burbujas. El jugador busca la cuerda con ambas manos y vuelve a bordo. La dirección se recupera gradualmente antes de volver a remar.

La secuencia de brazos usa cinemática inversa de dos segmentos y tres articulaciones por dedo largo. La cámara, las manos, el ascenso de la línea de agua y el filtro de audio siguen el tiempo de simulación. La inmersión visual combina la posición tridimensional de la cámara con refracción, absorción y burbujas en pantalla. Con **Reducir movimiento** se conservan la física y el tiempo de recuperación sin desplazar la cámara fuera del gomón.

En los saltos normales, el jugador se prepara para el contacto según el tiempo de caída restante. Los guantes se apoyan sobre los tubos y el torso se inclina al recibir el golpe. Los roces suaves y el aterrizaje normal de las cascadas no disparan una caída al río.

## Trazado de rayos en el agua

El modo de detalle alto usa un shader híbrido de WebGL 2. A menos de 65 m, lanza un rayo por reflexión desde la superficie hacia el mapa de profundidad de la cámara espejada. Busca una intersección con hasta 14 pasos y la precisa con cinco subdivisiones. Donde falta información o el rayo sale de la vista usa el reflejo plano o el cielo.

Los rayos refractados y los de sombra intersectan volúmenes elipsoidales que aproximan hasta cuatro rocas cercanas y el par de boyas de la próxima puerta. También se comprueba la reflexión de las boyas. Las intersecciones modifican la longitud que recorre la luz en el agua, la absorción y las sombras. El resto de la escena se rasteriza. El método no exige hardware RTX y no calcula iluminación global por trazado de caminos.

En **Práctica → Lago Espejo**, pausá antes de la roca y compará el agua con el trazado encendido y apagado. **Gráficos ligeros** lo desactiva y conserva la preferencia para cuando vuelvas al modo completo. Ante carga sostenida, la calidad adaptativa también puede suspenderlo.

## Luz, detalle y rendimiento

- Un mapa de sombras direccionales de 1536 × 1536 filtra nueve muestras por punto. También registra normales y flujo difuso para aproximar un rebote local de iluminación indirecta sobre rocas y gomón. La luz hemisférica completa la iluminación ambiental.
- La oclusión ambiental en espacio de pantalla (SSAO) y la niebla volumétrica se calculan a media resolución. Diez muestras entre el ojo y la superficie consultan la sombra del sol para formar haces de luz. La bruma de fondo se atenúa según la altura.
- El cielo procedural conserva la silueta de las montañas del panorama. Las nubes se calculan mediante marcha de rayos sobre un campo de densidad que se desplaza con el viento.
- La roca combina desplazamiento de vértices, normales triplanares y humedad. Los herrajes y el equipo usan materiales PBR de Three.js. El neopreno tiene mapas procedurales de normales, rugosidad y oclusión. Árboles, arbustos, hierba y gotas reutilizan geometría mediante instancias en GPU. El recorte alfa de los árboles también se aplica a su sombra.
- Las fracturas Voronoi se forman al recortar y extruir 710 celdas sobre la bóveda. Son bloques fijos. Las vetas luminosas usan ruido fractal en cuatro escalas.
- La imagen lineal combina bloom sobre zonas emisivas y reflejos, curva fílmica ACES y salida sRGB. Si el navegador permite buffers de color flotante se usa HDR de 16 bits por canal.
- Con carga sostenida el motor baja primero la resolución. En el modo ligero se omiten el trazado de rayos, la cámara de reflejo, las sombras dinámicas, el rebote local, las nubes volumétricas, el antialiasing por multimuestreo, la SSAO, los haces, el bloom y los efectos del lente. Se conservan la curva de color, el cielo de fondo, la niebla por altura, el oleaje y la simulación física.
