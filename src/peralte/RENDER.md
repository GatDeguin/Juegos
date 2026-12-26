# Peralte · Renderizado del descenso

[Abrí Peralte](../../docs/Peralte.html) en Chrome o Edge. Para generar las dos versiones y comprobar el audio, consultá [Sonido y pruebas](SONIDO.md).

La comparación de las islas incluye seis tramos y un aumento de 3×. En la bahía se ven de cerca las dos laderas de las islas, sus entrantes y las sombras de las crestas. El relieve y las sombras se calculan al iniciar la partida. La bruma depende de la altura y de la distancia al corredor.

## Qué mirar

En el comparador del pino de la primera puerta podés seguir el tronco desde la aproximación hasta que sale del cuadro. La vista de 3,83 s muestra el relieve de la corteza. En la de 2,89 s se ve la sombra de la bifurcación sobre la ruta. Solo este pino usa la malla curva y el mapa de normales de `trunk.js`.

| Tramo | Efecto | Implementación |
| --- | --- | --- |
| Primera puerta | Asfalto, líneas y roca | `surfaces.js` genera las texturas con ruido multiescala y celdas de Worley. El material PBR usa color, normales, rugosidad y oclusión. `headland.js` modela el acantilado como una pared continua de arenisca. Las capas y las juntas de Voronoi determinan el relieve. La pared tiene un material propio, independiente de las rocas del mar. |
| Banquina y cipreses | Tallos y hojas al viento | `world.js` y `surfaces.js` agrupan pastos, piedras, arbustos y copas en instancias de GPU. El recorte alfa y el movimiento también se aplican a las sombras. La luz que atraviesa hojas se aproxima con transmisión difusa para superficies delgadas. |
| Galerías | Sombras y haces solares | `world.js` proyecta sombras direccionales con filtrado PCF. `film.js` integra densidad de niebla por altura y ruido 3D en diez pasos. Consulta el mapa de sombras para ocluir los rayos solares. |
| Cielo | Nubes y luz ambiental | `atmosphere.js` traza rayos en un campo volumétrico de dieciséis muestras. Calcula el cielo al iniciar y reutiliza la radiancia con una deriva suave. Las descargas lejanas tienen ramificaciones fractales. |
| Todo el descenso | Luz indirecta, contacto y brillos | El entorno prefiltrado y un rebote difuso en espacio de pantalla aproximan la iluminación global. `film.js` añade oclusión de contacto y bloom a luces y señales emisivas antes de la curva fílmica ACES. |
| Costa y llegada | Océano y boyas | `ocean.js` suma cinco ondas de Gerstner. Las boyas se orientan con la normal del mismo campo. El jacobiano controla la espuma. Dos escalas de normales animadas y una tercera de fondo modulan los reflejos. La reflexión planar usa una cámara espejada con recorte en el nivel del mar y una selección de objetos costeros. |
| Aguas bajas | Fondo y espuma de orilla | La distancia al perfil de la costa estima la profundidad. El agua absorbe luz por canal, con cáusticas procedurales y mezcla de Fresnel. |
| Puertas y choques | Tela y fragmentos | `dynamics.js` simula la tela a 60 Hz con integración de Verlet, restricciones de longitud y un borde fijo. Las celdas de Voronoi generan fragmentos con trayectorias independientes. El polen y las chispas se animan en la GPU. |
| Giros y frenada | Guantes y brazos | `rider.js` resuelve la cinemática inversa de hombro, codo y muñeca. En `gloves.js` cada dedo tiene su propia curva y longitud. La GPU interpola las poses al girar, agacharse y frenar. |

El modo de movimiento reducido desactiva partículas y relámpagos y atenúa el balanceo. En equipos lentos se baja la resolución interna y la frecuencia de actualización del reflejo. El visor conserva la resolución de los controles y del marcador.
