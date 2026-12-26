## Sonido de Punta Dorada

El juego carga el contexto Web Audio al iniciar la partida o probar el volumen. El archivo original de ruedas y el golpe del eje se generaron para Peralte con Sound. `rodaje.wav` contiene una edición mono de 5,6 segundos a 24 kHz. El motor superpone 320 ms para cerrar el bucle, separa los dos ejes y reutiliza un golpe seco en juntas y choques. Las demás capas se sintetizan en el navegador. No se necesita una conexión durante el descenso.

El volumen se guarda en el navegador. La repetición reconstruye la mezcla desde los estados de la partida. Si el navegador admite WebM, MediaRecorder y la salida de audio del juego, el video incluye sonido estéreo. Si el audio se silenció o el volumen se fijó en cero, se exporta sin pista de audio. La cámara nunca solicita el micrófono.

## Compilación y verificación

Desde la raíz del repositorio, con las dependencias instaladas, ejecutá lo siguiente.

```sh
node tools/peralte.mjs
node tools/test-peralte-audio.mjs
node tools/test-peralte.mjs
node tools/test-peralte.mjs --web
```

La prueba de sonido genera una mezcla de control en `qa/peralte/audio/mezcla.wav` y verifica nivel, silencio y estéreo. La prueba de cámara utiliza un video simulado y el detector local.
