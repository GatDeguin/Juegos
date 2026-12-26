# Efectos de Pulso Boxing

El banco `pulso-fx.mp3` se preparó para Pulso a partir de cuatro tomas originales generadas con OpenAI Sound. Contiene cuatro impactos en cuero, una campana, un eslabón, ambiente de tribuna, aplausos, ovación, silbido y ambiente del muelle. No contiene música.

Se recortaron los ataques, se ajustaron los niveles y se cruzaron los extremos de los ambientes para que puedan repetirse. El banco estéreo está codificado a 48 kHz y 128 kb/s. Los tiempos de cada fragmento están en `src/puerto/sound.js`. Si se cambia el banco, hay que revisar el primer transitorio y los puntos de corte.

`node tools/build.mjs --pulso` incorpora el banco al HTML, incluso en la versión sin conexión. El juego decodifica los efectos en el contexto de audio compartido y mantiene síntesis de respaldo.

Para probarlo en Chrome con Playwright, ejecutá `node tools/pulso-rsi/sonido.mjs web` y `node tools/pulso-rsi/sonido.mjs local --offline --music`. Las pruebas graban la salida del juego en `qa/pulso-sonido/` y comprueban el saco, el ring, la pausa, los controles de volumen y una ráfaga de impactos. No requieren micrófono ni webcam.
