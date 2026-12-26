# Apogeo · Misión ISS

[Jugá en el navegador](https://gatdeguin.github.io/Juegos/Apogeo.html) o descargá el [HTML autónomo](../../docs/Apogeo.html) y abrilo en Chrome o Edge con aceleración gráfica y WebGL 2. El archivo contiene el juego, la estación, los sonidos, el seguimiento de manos y los mapas. Funciona sin conexión. Al servirlo desde un sitio, usá HTTPS o localhost para poder solicitar la cámara.

## El primer vuelo

En **Jugar con webcam**, aceptá el permiso de video. Poné una mano abierta en el centro de la imagen. Juntá el pulgar y el índice medio segundo y abrí la mano cuando aparezca la estación. Movela como si te miraras al espejo. La mira sigue la base del índice para que puedas cerrar la pinza sin que salte. Con poca luz, apoyá el brazo y mantené la mano entera dentro del cuadro.

Apuntá al aro naranja hasta que se ponga verde y mantené la pinza para avanzar. Soltá al llegar. En cada puesto hay una reserva nueva de oxígeno. Si te quedás sin oxígeno, podés reintentar ese puesto. La pérdida de la mano y el modo de vista libre detienen el consumo.

| Puesto | Maniobra |
| --- | --- |
| S3 · Energía solar | Sostené la pinza sobre cada interruptor marcado. Soltá entre acciones. |
| Columbus · Refrigeración | Sujetá cada mando, arrastralo hasta la franja verde y mantenelo ahí. |
| Kibō · Comunicaciones | Arrastrá cada conector al número correspondiente hasta que encienda el testigo. |
| P3 · Sellado | Seguí el aro a lo largo de la fisura. Podés retomar donde paraste. Mantené la pinza sobre TEST para verificar la presión. |

**Sin cámara** permite hacer las mismas maniobras con clic, toque o flechas y Espacio. **Esc** abre la pausa para cambiar de control o recalibrar la cámara. **V** activa y desactiva la vista libre. Usá **M** para el sonido y **F** para la pantalla completa.

El **Paseo orbital** permite girar alrededor de la estación sin límite de tiempo. Arrastrá con el mouse o el dedo, usá las flechas o activá la webcam y arrastrá con la pinza. La rueda y el gesto de pellizcar la pantalla acercan la vista. Las teclas **1 a 4** cambian la iluminación, **5** abre **Amerizaje**, **H** oculta el visor y **Esc** vuelve a la portada.

En **Amerizaje** podés rodear la cápsula de regreso, verla flotar desde la costa o mirar el agua desde arriba. Es una escena de exploración opcional. Cada entorno conserva su ángulo y distancia de cámara al alternar entre ellos.

## Plan de vuelo y sonido

La campaña incluye las cuatro reparaciones. En **Práctica** elegí cualquier puesto. En **Duelo** dos personas compiten por turnos en un mismo puesto. Configurá nombre, mano y banda del traje. En cada turno se puede calibrar la webcam o elegir otro control. Gana el mayor puntaje. Si se agota la reserva en el duelo, ese turno vale cero.

Cada puesto entrega 600 puntos más hasta 400 según el oxígeno restante. Soltar antes de completar una acción resta 35 puntos. La dificultad modifica el margen de puntería, la reserva y el puntaje. Los récords se separan por perfil, modalidad, dificultad y puesto. Para evitar el balanceo del visor, activá **Cámara estable**. En pantallas grandes, **Económica** reduce la cantidad de píxeles que se calculan por cuadro.

La música instrumental y la respiración originales se crearon con Sound y se integraron en bucles con fundidos. Web Audio combina el aire del traje, impulsos, cierres, válvulas, interferencias del arco y avisos. La música baja mientras reparás y vuelve al recuperar el sistema. Probá con auriculares. El plan de vuelo y la pausa tienen controles independientes para música y efectos. **C** guarda una foto PNG de la escena. **R** inicia o detiene un clip de hasta 30 segundos con sonido del juego. También podés usar los botones del visor.

## Qué se simula

Las capturas se tomaron directamente en el navegador. Podés ver la [aproximación de día](capturas/dia.jpg), el [paseo con auroras](capturas/aurora.jpg), el [panel de Kibō](capturas/kibo.jpg), la [soldadura en P3](capturas/soldadura.jpg) y el [amerizaje](capturas/amerizaje.jpg).

| Dónde mirar | Técnica |
| --- | --- |
| Horizonte de la Tierra | El cielo combina cartas estelares con estrellas procedurales, auroras animadas y dispersión atmosférica. Un trazado por pasos a través de una capa esférica integra la densidad de nubes y la bruma volumétrica que disminuye con la altura. La cobertura satelital se modula con ruido tridimensional. |
| Guantes y paneles | Materiales PBR con mapas procedurales de normales, rugosidad y oclusión. La luz rasante usa Fresnel. La transmisión de luz en la tela y las hojas se aproxima con iluminación envolvente y contraluz. El brazo usa cinemática inversa de dos segmentos y deforma la manga al alcanzar el objetivo. |
| Iluminación | Sombras direccionales suavizadas por filtrado PCF. La iluminación indirecta se aproxima con un mapa de entorno prefiltrado y luz hemisférica según el lado iluminado de la Tierra. La oclusión ambiental se calcula en espacio de pantalla. |
| Visor | El procesado combina brillo de fuentes emisivas a dos escalas, rayos solares en espacio de pantalla y mapeo tonal fílmico ACES. El texto y la mira se dibujan después de estos efectos. |
| Reparaciones | Arcos eléctricos por subdivisión fractal, rotura del revestimiento en celdas de Voronoi y partículas de soldadura animadas en la GPU. Las celdas se aplanan a medida que avanza el cordón. |
| Mar | Seis ondas de Gerstner desplazan la superficie. Sus derivadas dan las normales animadas y la compresión del agua para la espuma, mediante el determinante del jacobiano. Una segunda cámara genera el reflejo planar. La profundidad estimada controla la absorción y las cáusticas procedurales sobre la arena. |
| Cápsula y costa | Doce muestras de las olas calculan el empuje vertical, el cabeceo y el balanceo con amortiguación. El banderín se mueve con integración de Verlet y restricciones de longitud. El pasto y las piedras se dibujan por instancias en la GPU. Las hojas usan recorte alfa y viento animado. |

Las aproximaciones están pensadas para tiempo real en el navegador. La iluminación indirecta y la dispersión subsuperficial son aproximadas. El reflejo usa el nivel medio del agua y las olas lo distorsionan. En equipos con pantalla táctil como puntero principal, poca memoria o texturas máximas pequeñas se reducen las muestras de nubes, la resolución de los mapas y la densidad de la escena costera. Ese perfil también desactiva la oclusión en pantalla y el suavizado multimuestreo. Cuando WebGL no ofrece un búfer de color de coma flotante, se usa uno de 8 bits.

## Privacidad y simulación

MediaPipe procesa el video en un Worker local. La vista de calibración muestra la imagen espejada. El juego cierra el flujo al salir, cambiar a control manual o finalizar la misión. Los nombres, los ajustes y los récords se guardan en este navegador si permite el almacenamiento local. Las fotos y videos usan exclusivamente la vista 3D y el audio del juego. No se pide acceso al micrófono.

El recorrido de aproximación es guiado. La configuración de la estación corresponde al modelo artístico de la NASA. Los tiempos, el oxígeno, los procedimientos, la escala aparente de la Luna, la órbita y la intensidad de las auroras se adaptaron al juego. Las lecturas de la portada son ilustrativas.

## Reconstrucción y pruebas

Con las dependencias de este repositorio instaladas, ejecutá desde la raíz

```sh
node tools/apogeo.mjs
node tools/apogeo-sim.mjs
node tools/test-apogeo.mjs
node tools/apogeo-modes.mjs
```

El primer comando escribe las ediciones autónomas de la raíz y de docs. Agregá --web para escribir solo docs. La prueba usa Chrome, una cámara virtual, Playwright y una sesión sin red. Las capturas quedan en .work/apogeo/qa. El código y los recursos son independientes de la portada general de la colección.

## Recursos y créditos

- [ISS · NASA Visualization Technology Applications and Development](https://science.nasa.gov/resource/international-space-station-3d-model/). Se conservaron las mallas del GLB y se optimizaron las texturas. Los puestos, la instrumentación y los guantes se construyen con geometría propia.
- [Black Marble 2016 · NASA Earth Observatory](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/). Joshua Stevens, datos VIIRS de Suomi NPP de Miguel Román, NASA GSFC. El mapa global se combina con la intensidad de la tesela C1 en escala de grises. El recorte de 0°–48° E y 20°–44° N se guarda en `luces.jpg` a 7680 × 3840. El juego atenúa las luces bajo nubes y cerca del horizonte, y modula los centros urbanos saturados para conservar textura.
- [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/) y [Deep Star Maps 2020](https://svs.gsfc.nasa.gov/4851/) de NASA Scientific Visualization Studio, Ernie Wright. Se convirtió la carta estelar a JPEG para el navegador.
- [Solar System Scope](https://www.solarsystemscope.com/textures/). Earth Day Map y Earth Clouds en 8K con iluminación, sombras y capas de detalle propias. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Three.js, MediaPipe Hand Landmarker y Archivo de la colección local.
- [Ilustración de portada](assets/portada.png) generada con la herramienta integrada de ImageGen. Se usa solo en el menú.

### Instrucción de la portada

Create a breathtaking ultra-photoreal premium cinematic video game key art photograph. Ultra wide landscape 16:9 2560x1440 edge-to-edge with absolutely NO typography, no graphics, no UI. The shot is from space at low Earth orbit. A bold foreground hero astronaut floating OUTSIDE the ISS in a realistic brilliantly sunlit white EVA spacesuit with a mirror gold reflective visor, THREE-QUARTER profile facing left, chest, one richly detailed arm with a small red stripe and bulky PLSS backpack, tiny metal tools and brilliant fine textile detail. Anonymous inside solid opaque helmet. Beautiful curved dark gold visor reflecting the white solar arrays and blue horizon with tiny sun glint. Dramatic raking sunlight from left highlights the suit with gorgeous precision, deep blue shadow and a few warm orange touches. Astronaut is STRICTLY in the RIGHTmost 45% of frame, large with top of helmet at 15% from top and visor centered at x=73%, y=38%, torso cut off at the bottom and arm reaching left towards an ISS handrail at bottom center. Highly photographic tiny details of ISS metallic trusses and gold gridded solar panels in the far right background. A dramatic curved diagonal atmosphere of the Earth crosses BEHIND the astronaut, swooping from bottom left near y=90% to middle right at y=36%. Gorgeous vivid electric blue rim, a point of sun just cresting horizon near center-right, hints of wispy aqua northern lights, detailed white wispy cloud patterns over dark ocean and tiny warm clusters of city lights. The LEFT half above the low horizon is very dark deep blue-black VACANT OUTER SPACE scattered with subtle small sharp white stars, black negative quiet copy space on the entire left. Majestic sense of scale, IMAX clarity, subtle lens flares, sharp natural light and contrast like a real orbital photograph, AAA space simulator, no painting. No text, no words, no watermark, no prominent brands, no frame.
