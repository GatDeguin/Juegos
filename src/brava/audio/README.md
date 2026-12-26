# Sonido de BRAVA

Los tres efectos se generaron con Sound para BRAVA. Se editaron y codificaron en MP3 estéreo a 32 kHz. La compilación los incluye en el HTML, tanto en GitHub Pages como en la versión sin conexión. El micrófono de la webcam no interviene en la mezcla.

- **Rompiente**. Dos lecturas desfasadas de la misma ola siguen la pared y la espuma. El fundido de 840 ms une los extremos de cada vuelta. Dentro del tubo se suman dos reflexiones cortas.
- **Inmersión**. Los roces, los giros y los aterrizajes usan recortes con distintas envolventes. En la caída, la velocidad de entrada controla el impacto. El filtrado y las burbujas siguen el momento en que cada cámara cruza la superficie.
- **Trueno**. El reloj de la descarga en Sudestada también controla el retardo del trueno. En cada una de las cuatro descargas cambia la distancia simulada.

El botón del parlante guarda la preferencia del jugador. El juego arranca silenciado en la primera visita. La partida y la exportación comparten el grafo de Web Audio de `../sound.js`.

Desde la raíz del repositorio, ejecutá `node tools/test-brava-audio.mjs` con Chrome instalado para comprobar los niveles, el estéreo, los tiempos de inmersión y de tormenta, la pausa y los saltos en la repetición. La prueba funciona sin red ni permisos de cámara.
