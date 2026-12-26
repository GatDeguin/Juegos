# Pulso Boxing · Platea

`platea.webp` reúne 16 rostros ficticios de adultos en una cuadrícula de 4 × 4. El material se generó para Pulso con OpenAI ImageGen y se redujo a 512 × 512 píxeles en formato WebP. No se usaron fotografías de espectadores ni imágenes de la webcam.

`src/ringside.js` proyecta cada retrato solo en la parte frontal de la cabeza tridimensional. El pelo, la indumentaria, las extremidades, los asientos y la animación se generan en el juego. El orden de las celdas, de izquierda a derecha y de arriba abajo, corresponde a los índices de piel y pelo de la función `section`.

`node tools/build.mjs --pulso` incluye el atlas en las versiones web y sin conexión.
