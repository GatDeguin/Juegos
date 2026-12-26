# Peralte · Renderizado del descenso

[Abrí Peralte](../../docs/Peralte.html) en Chrome o Edge. Para generar las dos versiones y comprobar el audio, consultá [Sonido y pruebas](SONIDO.md).

La comparación de las islas incluye seis tramos y un aumento de 3×. En la bahía se ven de cerca las dos laderas de las islas, sus entrantes y las sombras de las crestas. El relieve y las sombras se calculan al iniciar la partida. La bruma depende de la altura y de la distancia al corredor.

## Caídas y repetición

Un golpe frontal fuerte contra un cono o una salida lateral rápida inicia una caída. Un roce leve conserva el control. La animación dura 2,42 segundos de carrera y después hay 1,45 segundos de protección. La vista Estable y la preferencia de movimiento reducido mantienen nivelado el horizonte. Al recuperar el control, pausá y elegí **Ver última caída** para reproducirla o guardar el WebM. La repetición guarda datos de la simulación y excluye el video de la cámara.

### Contacto con la calzada

La carrera mantiene la cámara en primera persona. Al elegir **Ver última caída**, la repetición cambia al plano exterior durante el golpe. **Ver POV** y **Ver exterior** vuelven a arrancar la toma con el ángulo elegido. El video usa ese ángulo.

El ragdoll activo de `ragdoll.js` integra trece masas a 120 Hz. Las restricciones unen cabeza, hombros, caderas, codos, palmas, rodillas y pies. Las fuerzas de protección extienden los brazos, ceden al aterrizar y levantan el torso al perder velocidad. La trayectoria global sobre la pista, el vuelo de la tabla y la vuelta al juego se calculan por separado. La colisión del cuerpo se resuelve en el plano local de la ruta. No hay colisiones de cada miembro con las barandas ni entre extremidades.

En `impact.js`, cada protector apoya su base en el triángulo real de asfalto o pintura alcanzado por un rayo vertical. Los dedos usan una pose de apoyo compartida. Cada contacto dispara el sonido del lado correspondiente. La repetición conserva la historia de posiciones durante la vida de la caída.

Para verificar las dos direcciones, la postura, los tiempos de contacto y el rebobinado, ejecutá `node tools/test-peralte-ragdoll.mjs`.

### La bahía

`bay.js` genera dos cordones montañosos, terrazas sobre el relieve de las islas y parapentes con celdas y líneas de suspensión. El relieve y los pueblos se incluyen en la reflexión del agua. Las flores usan el mismo atlas de instancias de la banquina.

## Ray tracing

**Modos y ajustes → Ray tracing** guarda la preferencia en el navegador. El reflejo del asfalto húmedo combina el material PBR con un rayo de un rebote en coordenadas de mundo. El shader WebGL2 de `rays.js` recorre una jerarquía de cajas en la GPU. Usa representaciones simplificadas de la costa, árboles, baranda, carteles de paso y galería, y prueba por separado los conos próximos y la tabla suelta. El alcance es de 39 m y los rayos que no encuentran geometría consultan el cielo. La escena principal sigue rasterizada.

**Activado** añade un rayo hacia el sol para comprobar la iluminación del objeto reflejado. **Automático** usa ambos rayos en Alta calidad, solo reflexión en Adaptativos y desactiva los rayos en Eco o si la escala adaptativa baja de 70 %. **Desactivado** conserva el sombreado original.

Para probar los impactos y la exportación en Chrome ejecutá `node tools/test-peralte-caidas.mjs`. El argumento `--sim` prueba solo la física.

## Qué mirar

Al girar, el tablón de 98 cm se inclina sobre los bujes y las ruedas de 75 mm permanecen apoyadas. En una recta, frená solo y después repetí la maniobra mientras girás. La orientación combina trayectoria y derrape. El freno y la dirección comparten el agarre disponible. El peralte de la calzada ayuda a sostener la curva.

El perfil de la madera y las medidas están en `longboard.js`. La lija, los laminados y las fijaciones se generan en `deck.js`. Los ejes y las ruedas de `trucks.js` se mueven por separado. Para conservar la perspectiva del casco, `sunlight.js` transforma la posición de la tabla y el corredor al espacio de la pista antes de consultar las sombras. La simulación de `route.js` avanza en pasos de 1/120 s y `replay.js` interpola esas poses.

La prueba `node tools/test-peralte-tabla.mjs` comprueba el contacto con la calzada, la simetría del frenado y la respuesta a 30, 60 y 120 Hz.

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
