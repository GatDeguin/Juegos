# Nácar · Guía de efectos

En la primera inmersión, mirá hacia el borde superior para ver las olas desde abajo. Seguí las manchas de luz de la arena hasta la sombra del primer arco. Al pasar por la primera perla, fijate en la brazada y en cómo el guante se cierra sobre la perla. Cerca de la segunda perla hay una boya a la izquierda y una medusa a la derecha.

| Dónde se ve | Cómo se genera | Código |
| --- | --- | --- |
| Arena, roca y coral | Ruido periódico en varias escalas y celdas de Voronoi generan las texturas. Un mapa guarda las normales, la altura y la rugosidad. La altura desplaza vértices del fondo. | [patterns.js](patterns.js), [reef.js](reef.js), [water.js](water.js) |
| Reflejos en roca, aletas y medusas | Materiales PBR con distribución GGX, reflejo de Fresnel y luz de borde. La transmisión de luz a contraluz aproxima la dispersión subsuperficial de los tejidos finos. | [water.js](water.js) |
| Arcos y piedras | Sombras direccionales suavizadas con ocho muestras, oclusión ambiental en espacio de pantalla y un rebote difuso aproximado a partir del color y la profundidad del mapa de sombras. | [optics.js](optics.js) |
| Superficie | Cinco ondas de Gerstner, normales animadas y espuma según la compresión local calculada con el determinante del jacobiano. Una cámara reflejada en el plano medio del mar dibuja el arrecife. | [surface.js](surface.js), [optics.js](optics.js) |
| Cielo a través del agua | Refracción hacia un cielo procedural con nubes calculadas recorriendo nueve muestras de una capa de ruido tridimensional. | [surface.js](surface.js) |
| Agua e iluminación del fondo | Absorción por canal según distancia y profundidad, cáusticas animadas y niebla más densa junto al fondo. Los haces volumétricos se integran en 16 pasos hasta la primera superficie opaca. | [water.js](water.js), [optics.js](optics.js) |
| Algas y partículas | Instancias en GPU, hojas recortadas por alfa y raíces fijas. El movimiento de las partículas en suspensión se calcula en el shader de vértices. | [reef.js](reef.js), [treasure.js](treasure.js) |
| Burbujas ambientales | Las burbujas grandes se aplanan y oscilan al subir. Cada píxel visible calcula la reflexión y la refracción en las dos caras de la burbuja a partir del color y la profundidad de la escena. Fuera del encuadre se aproxima el reflejo con la luz del agua. Los tanques turquesa transfieren hasta un 10 % de la capacidad en 1,2 segundos mientras continúa el consumo. | [bubbles.js](bubbles.js), [optics.js](optics.js), [treasure.js](treasure.js) |
| Boyas y banderas | La altura del oleaje determina la fuerza de flotación. La corriente deforma una malla de tela con integración de Verlet y restricciones de longitud y flexión. | [markers.js](markers.js) |
| Guantes | Cada dedo articulado resuelve dos ángulos por cinemática inversa a partir del objetivo de su punta. | [diver.js](diver.js) |
| Perlas | El ángulo de la mirada y pequeñas variaciones de espesor cambian el color del nácar. El brillo recibe las sombras y cáusticas del arrecife. El reflejo de la arena se aproxima con el mapa de luz existente y el de la superficie con las olas. | [pearl.js](pearl.js) |
| Perlas y medusas | La perla pasa del arrecife al guante y acompaña el giro de la muñeca. Pulsos de luz sobre ramificaciones fractales en las medusas. El brillo emisivo se difumina antes del mapeo tonal fílmico ACES. | [diver.js](diver.js), [treasure.js](treasure.js), [optics.js](optics.js) |

## El cofre de las nueve perlas

Al alcanzar la última perla se detienen el cronómetro, el consumo de aire y el puntaje del recorrido. El cofre se apoya sobre la arena frente al buzo, incluso si pasó de largo alguna perla. Para soltar el candado, arrastrá tres veces hacia abajo. Levantá la tapa arrastrando hacia arriba. También podés hacer un clic, un toque o pulsar **Espacio** o **A** del mando en cada paso. Con la webcam, bajá la cabeza y volvé al centro entre tirones. Levantala para abrir.

La herramienta se mueve con el esfuerzo. Cada tirón afloja el arco y desprende escamas de óxido. La última rotura deja caer el candado al fondo. La mano sigue el borde de la tapa durante el giro de las bisagras. La madera, el bronce y el óxido se calculan en coordenadas locales para que el desgaste acompañe a cada pieza. Las monedas comparten una malla y se dibujan por instancias. Las nueve perlas del tesoro usan el mismo material que las del recorrido.

## Sonido y gestos

La música original y las grabaciones sintéticas del arrecife y del regulador se decodifican al tocar un control de sonido o iniciar la partida. Cada capa tiene su propio nivel. En Web Audio la profundidad atenúa los agudos, el esfuerzo y la reserva de aire cambian la frecuencia respiratoria y el paso por los arcos agrega una cola estéreo. La dirección y la distancia afectan los avisos de medusas y recargas. El cambio de tono en función de la velocidad radial está exagerado para ser audible. La mezcla se limita antes del altavoz y de la grabación.

La cámara solicita exclusivamente video. El detector procesa cada imagen en un trabajador local. Se toman el centro de la nariz y el ancho del rostro para calcular desplazamientos relativos a la calibración. Un filtro adaptativo, una zona muerta y dos umbrales de impulso reducen los falsos movimientos. La pérdida prolongada congela la partida. Al cambiar de persona, salir del juego o esconder la pestaña se cierra el flujo. Los archivos que guarda el jugador contienen el lienzo 3D y, para los videos, la mezcla del juego cuando está habilitada.

## Rendimiento y comprobación

Los perfiles definen máximos de resolución y detalle. También se respeta el tamaño físico de la pantalla.

| Perfil | Píxeles | Sombras | Niebla por eje | Reflejo por eje | MSAA máximo |
| --- | ---: | ---: | ---: | ---: | ---: |
| Eco | 518 400 | 640 | 1/3 | 1/6 | 0 |
| Medio | 921 600 | 1024 | 1/2 | 1/4 | 0 |
| Alto | 1 750 000 | 1536 | 1/2 | 1/3 | 2 |
| Ultra | 3 686 400 | 2048 | 1/2 | 1/2 | 4 |

El juego prepara las ocho secciones del arrecife en uno o dos trabajadores y solicita la compilación asíncrona de los programas de GPU mientras se ve la portada. En la roca y las colonias de coral, dos listas de triángulos comparten los mismos vértices. La vista principal usa la malla detallada en las secciones cercanas y la reducida a partir de 24 metros hacia delante. Los reflejos y las sombras usan la malla reducida. El resplandor se calcula a un cuarto de resolución por eje. Sin la extensión de color flotante de WebGL 2, el juego usa color de 8 bits y los brillos tienen menos rango.

Desde la raíz del proyecto, `node tools/nacar.mjs` genera las dos copias autónomas. `node tools/test-nacar.mjs --web` prueba la versión de la biblioteca sin conexión, con un flujo de cámara simulado que pasa por el detector facial local.

Para verificar el candado a distintas frecuencias, ejecutá `node tools/nacar-cofre.mjs`. Con Chrome y Playwright, `node tools/nacar-cofre-web.mjs docs/Nacar.html` comprueba el arrastre táctil, los toques, el mando simulado y el teclado. `node tools/nacar-check.mjs` cubre también los turnos y la clasificación.
